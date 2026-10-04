import { isUniqueViolation, type Prisma, type Tx } from '@nexus/db';
import type { AssignableRole, Locale } from '@nexus/shared';
import type { InvitationDto, InvitationPreview } from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../authz.js';
import type { Actor, OrgContext } from '../context.js';
import { randomToken, sha256Hex } from '../crypto.js';
import type { CoreDeps } from '../deps.js';
import {
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  RateLimitError,
  ValidationError,
} from '../errors.js';
import { recordEvent, transact } from '../events.js';
import { iso, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { RATE_LIMITS } from '../rate-limit.js';
import { audit } from './audit.js';

/*
 * Invitations: single-use links (hashed at rest), expiring after 7 days, resendable
 * (rotating the token so old emails stop working) and revocable. A partial unique
 * index guarantees one pending invitation per (org, email), so double-clicking
 * "Invite" or two admins inviting the same person concurrently cannot produce two.
 */

export const INVITATION_TTL_DAYS = 7;
const RESEND_COOLDOWN_MS = 60_000;

const INVITATION_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  expiresAt: true,
  lastSentAt: true,
  sendCount: true,
  invitedById: true,
  invitedBy: { select: USER_SUMMARY_SELECT },
} as const;

function invitationDto(r: {
  id: string;
  email: string;
  role: InvitationDto['role'];
  status: InvitationDto['status'];
  createdAt: Date;
  expiresAt: Date;
  lastSentAt: Date;
  sendCount: number;
  invitedBy: { id: string; name: string; avatarUrl: string | null } | null;
}): InvitationDto {
  return {
    id: r.id,
    email: r.email,
    role: r.role,
    status: r.status,
    invitedBy: userSummary(r.invitedBy),
    createdAt: iso(r.createdAt),
    expiresAt: iso(r.expiresAt),
    lastSentAt: iso(r.lastSentAt),
    sendCount: r.sendCount,
  };
}

async function sendInvitationEmail(
  deps: CoreDeps,
  input: {
    to: string;
    token: string;
    orgId: string;
    orgName: string;
    inviterName: string;
    role: string;
    message?: string | null | undefined;
    locale: Locale;
  },
) {
  try {
    await deps.email.send({
      to: input.to,
      locale: input.locale,
      orgId: input.orgId,
      template: 'invitation',
      data: {
        inviterName: input.inviterName,
        orgName: input.orgName,
        role: input.role,
        url: `${deps.config.appUrl}/invite/${input.token}`,
        message: input.message ?? undefined,
      },
    });
  } catch (err) {
    deps.logger.warn({ err }, 'invitation email could not be sent');
  }
}

export async function createInvitations(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    emails: string[];
    role: AssignableRole;
    teamIds: string[];
    message?: string | undefined;
  },
): Promise<{ created: InvitationDto[]; skipped: { email: string; reason: string }[] }> {
  assertCan(ctx.principal, 'create', { kind: 'invitation', role: input.role }, 'Invitation');
  const rl = await deps.rateLimiter.consume(
    RATE_LIMITS.invites,
    `${ctx.orgId}:${ctx.principal.userId}`,
    input.emails.length,
  );
  if (!rl.allowed) throw new RateLimitError(rl.retryAfterSeconds);

  const org = await deps.db.organization.findUniqueOrThrow({
    where: { id: ctx.orgId },
    select: { name: true, settings: true },
  });
  const settings = (org.settings ?? {}) as { allowedEmailDomains?: string[] };
  const allowedDomains = settings.allowedEmailDomains ?? [];

  // Teams must belong to this org and be visible to the inviter.
  const teamIds = [...new Set(input.teamIds)];
  if (teamIds.length) {
    const teams = await deps.db.team.findMany({
      where: { organizationId: ctx.orgId, id: { in: teamIds } },
      select: TEAM_ATTR_SELECT,
    });
    if (
      teams.length !== teamIds.length ||
      teams.some((t) => !canDo(ctx.principal, 'read', { kind: 'team', team: teamAttrs(t) }))
    ) {
      throw new ValidationError('Unknown team', [
        { path: ['teamIds'], message: 'One or more teams do not exist' },
      ]);
    }
  }

  const inviter = await deps.db.user.findUniqueOrThrow({
    where: { id: ctx.principal.userId },
    select: { name: true, locale: true },
  });
  const created: InvitationDto[] = [];
  const skipped: { email: string; reason: string }[] = [];
  const toSend: { email: string; token: string }[] = [];
  const now = deps.now();

  // Normalize defensively (the API schema already lowercases): de-duplication and the
  // one-pending-invitation rule compare exact strings.
  for (const email of [...new Set(input.emails.map((e) => e.trim().toLowerCase()))]) {
    const domain = email.split('@')[1] ?? '';
    if (allowedDomains.length > 0 && !allowedDomains.includes(domain)) {
      skipped.push({ email, reason: 'domain_not_allowed' });
      continue;
    }
    const existingMember = await deps.db.membership.findFirst({
      where: { organizationId: ctx.orgId, user: { email } },
      select: { id: true },
    });
    if (existingMember) {
      skipped.push({ email, reason: 'already_member' });
      continue;
    }
    const token = randomToken(32);
    try {
      const row = await transact(deps.db, async (tx) => {
        const inv = await tx.invitation.create({
          data: {
            organizationId: ctx.orgId,
            email,
            role: input.role,
            tokenHash: sha256Hex(token),
            teamIds,
            message: input.message ?? null,
            invitedById: ctx.principal.userId,
            expiresAt: new Date(now.getTime() + INVITATION_TTL_DAYS * 86_400_000),
          },
          select: INVITATION_SELECT,
        });
        await audit(tx, {
          orgId: ctx.orgId,
          actor: ctx.actor,
          action: 'invitation.created',
          targetType: 'invitation',
          targetId: inv.id,
          metadata: { email, role: input.role },
        });
        return inv;
      });
      created.push(invitationDto(row));
      toSend.push({ email, token });
    } catch (err) {
      if (isUniqueViolation(err, 'invitations_one_pending_per_email')) {
        skipped.push({ email, reason: 'already_invited' });
        continue;
      }
      throw err;
    }
  }
  for (const s of toSend) {
    await sendInvitationEmail(deps, {
      to: s.email,
      token: s.token,
      orgId: ctx.orgId,
      orgName: org.name,
      inviterName: inviter.name,
      role: input.role,
      message: input.message,
      locale: inviter.locale as Locale,
    });
  }
  return { created, skipped };
}

export async function listInvitations(
  deps: CoreDeps,
  ctx: OrgContext,
  status?: InvitationDto['status'],
): Promise<InvitationDto[]> {
  assertCan(ctx.principal, 'read', { kind: 'invitation' }, 'Invitations');
  const rows = await deps.db.invitation.findMany({
    where: { organizationId: ctx.orgId, ...(status ? { status } : { status: 'PENDING' }) },
    orderBy: { createdAt: 'desc' },
    take: 500,
    select: INVITATION_SELECT,
  });
  const now = deps.now();
  return rows.map((r) =>
    invitationDto({
      ...r,
      status: r.status === 'PENDING' && r.expiresAt <= now ? 'EXPIRED' : r.status,
    }),
  );
}

async function loadInvitation(deps: CoreDeps, ctx: OrgContext, id: string) {
  const inv = await deps.db.invitation.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: { ...INVITATION_SELECT, message: true },
  });
  if (!inv) throw new NotFoundError('Invitation');
  return inv;
}

export async function resendInvitation(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<InvitationDto> {
  const inv = await loadInvitation(deps, ctx, id);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'invitation', role: inv.role, invitedById: inv.invitedById },
    'Invitation',
  );
  if (inv.status !== 'PENDING') throw new ConflictError('Only pending invitations can be resent');
  const now = deps.now();
  if (now.getTime() - inv.lastSentAt.getTime() < RESEND_COOLDOWN_MS)
    throw new RateLimitError(
      Math.ceil((RESEND_COOLDOWN_MS - (now.getTime() - inv.lastSentAt.getTime())) / 1000),
    );
  const token = randomToken(32);
  const updated = await transact(deps.db, async (tx) => {
    // Conditional update: a concurrent revoke/accept wins and the resend becomes a no-op.
    const res = await tx.invitation.updateMany({
      where: { id, organizationId: ctx.orgId, status: 'PENDING' },
      data: {
        tokenHash: sha256Hex(token),
        lastSentAt: now,
        sendCount: { increment: 1 },
        expiresAt: new Date(now.getTime() + INVITATION_TTL_DAYS * 86_400_000),
      },
    });
    if (res.count !== 1) throw new ConflictError('Only pending invitations can be resent');
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'invitation.resent',
      targetType: 'invitation',
      targetId: id,
    });
    return tx.invitation.findUniqueOrThrow({ where: { id }, select: INVITATION_SELECT });
  });
  const [org, inviter] = await Promise.all([
    deps.db.organization.findUniqueOrThrow({ where: { id: ctx.orgId }, select: { name: true } }),
    deps.db.user.findUniqueOrThrow({
      where: { id: ctx.principal.userId },
      select: { name: true, locale: true },
    }),
  ]);
  await sendInvitationEmail(deps, {
    to: inv.email,
    token,
    orgId: ctx.orgId,
    orgName: org.name,
    inviterName: inviter.name,
    role: inv.role,
    message: inv.message,
    locale: inviter.locale as Locale,
  });
  return invitationDto(updated);
}

export async function revokeInvitation(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const inv = await loadInvitation(deps, ctx, id);
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'invitation', role: inv.role, invitedById: inv.invitedById },
    'Invitation',
  );
  await transact(deps.db, async (tx) => {
    const res = await tx.invitation.updateMany({
      where: { id, organizationId: ctx.orgId, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: deps.now() },
    });
    if (res.count !== 1) throw new ConflictError('Only pending invitations can be revoked');
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'invitation.revoked',
      targetType: 'invitation',
      targetId: id,
      metadata: { email: inv.email },
    });
  });
}

/** Public preview for the invitation landing page. */
export async function previewInvitation(deps: CoreDeps, token: string): Promise<InvitationPreview> {
  const inv = await deps.db.invitation.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      status: true,
      expiresAt: true,
      role: true,
      email: true,
      organization: { select: { name: true, slug: true, icon: true, deletedAt: true } },
      invitedBy: { select: { name: true } },
    },
  });
  if (!inv || inv.status !== 'PENDING' || inv.expiresAt <= deps.now() || inv.organization.deletedAt)
    throw new GoneError('This invitation is invalid, expired, or was revoked');
  return {
    orgName: inv.organization.name,
    orgSlug: inv.organization.slug,
    orgIcon: inv.organization.icon,
    inviterName: inv.invitedBy?.name ?? null,
    role: inv.role,
    email: inv.email,
    expiresAt: iso(inv.expiresAt),
  };
}

/**
 * Accepts an invitation inside an existing transaction. The invitation's email must
 * match the account's email: possession of the link alone is not enough to join.
 */
const ACCEPT_SELECT = {
  id: true,
  organizationId: true,
  email: true,
  role: true,
  status: true,
  expiresAt: true,
  teamIds: true,
  invitedById: true,
  organization: { select: { slug: true, deletedAt: true } },
} as const;

type AcceptableInvitation = Prisma.InvitationGetPayload<{ select: typeof ACCEPT_SELECT }>;

/** Accepts an invitation by the emailed token (the token proves receipt of the email). */
export async function acceptInvitationForUser(
  deps: CoreDeps,
  tx: Tx,
  token: string,
  user: { userId: string; email: string },
  actor: Actor,
): Promise<{ orgId: string; orgSlug: string }> {
  const inv = await tx.invitation.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: ACCEPT_SELECT,
  });
  return acceptLoadedInvitation(deps, tx, inv, user, actor);
}

async function acceptLoadedInvitation(
  deps: CoreDeps,
  tx: Tx,
  inv: AcceptableInvitation | null,
  user: { userId: string; email: string },
  actor: Actor,
): Promise<{ orgId: string; orgSlug: string }> {
  const now = deps.now();
  if (!inv || inv.status !== 'PENDING' || inv.expiresAt <= now || inv.organization.deletedAt)
    throw new GoneError('This invitation is invalid, expired, or was revoked');
  if (inv.email !== user.email.toLowerCase())
    throw new ForbiddenError(`This invitation was sent to a different email address`, {
      reason: 'invitation.email_mismatch',
    });

  const claimed = await tx.invitation.updateMany({
    where: { id: inv.id, status: 'PENDING' },
    data: { status: 'ACCEPTED', acceptedAt: now, acceptedById: user.userId },
  });
  if (claimed.count !== 1) throw new GoneError('This invitation was already used');

  const existing = await tx.membership.findUnique({
    where: { organizationId_userId: { organizationId: inv.organizationId, userId: user.userId } },
    select: { id: true },
  });
  if (!existing) {
    const m = await tx.membership.create({
      data: {
        organizationId: inv.organizationId,
        userId: user.userId,
        role: inv.role,
        invitedById: inv.invitedById,
      },
      select: { id: true },
    });
    const teams = await tx.team.findMany({
      where: { organizationId: inv.organizationId, id: { in: inv.teamIds }, archivedAt: null },
      select: { id: true },
    });
    for (const t of teams) {
      await tx.teamMembership.create({
        data: {
          organizationId: inv.organizationId,
          teamId: t.id,
          userId: user.userId,
          role: 'MEMBER',
        },
      });
    }
    // Everyone except guests joins the default public channels.
    if (inv.role !== 'GUEST') {
      const channels = await tx.channel.findMany({
        where: {
          organizationId: inv.organizationId,
          type: 'PUBLIC',
          nameKey: { in: ['general', 'random'] },
          archivedAt: null,
        },
        select: { id: true },
      });
      for (const c of channels) {
        await tx.channelMember.upsert({
          where: { channelId_userId: { channelId: c.id, userId: user.userId } },
          create: { organizationId: inv.organizationId, channelId: c.id, userId: user.userId },
          update: {},
        });
      }
    }
    // The outbox event also drives search indexing of the new member (after commit).
    await recordEvent(tx, inv.organizationId, actor, {
      type: 'member.added',
      entityType: 'member',
      entityId: m.id,
      payload: { userId: user.userId, role: inv.role },
    });
  }
  await audit(tx, {
    orgId: inv.organizationId,
    actor,
    action: 'invitation.accepted',
    targetType: 'invitation',
    targetId: inv.id,
    metadata: { role: inv.role, alreadyMember: Boolean(existing) },
  });
  return { orgId: inv.organizationId, orgSlug: inv.organization.slug };
}

/**
 * Accepts a pending invitation from inside the app (no emailed token). Allowed only for
 * a signed-in user whose *verified* email is the invited address.
 */
export async function acceptInvitationById(
  deps: CoreDeps,
  invitationId: string,
  actor: Actor,
): Promise<{ orgId: string; orgSlug: string }> {
  if (!actor.userId) throw new ForbiddenError('Sign in to accept this invitation');
  const userId = actor.userId;
  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true },
  });
  if (!user.emailVerifiedAt)
    throw new ForbiddenError('Verify your email address to accept invitations', {
      reason: 'invitation.email_unverified',
    });
  const result = await transact(deps.db, async (tx) => {
    const inv = await tx.invitation.findFirst({
      where: { id: invitationId, email: user.email },
      select: ACCEPT_SELECT,
    });
    // Someone else's invitation is indistinguishable from a missing one.
    if (!inv) throw new NotFoundError('Invitation');
    return acceptLoadedInvitation(deps, tx, inv, { userId, email: user.email }, actor);
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: result.orgId, userIds: [userId] });
  return result;
}

export async function acceptInvitation(
  deps: CoreDeps,
  token: string,
  actor: Actor,
): Promise<{ orgId: string; orgSlug: string }> {
  if (!actor.userId) throw new ForbiddenError('Sign in to accept this invitation');
  const user = await deps.db.user.findUniqueOrThrow({
    where: { id: actor.userId },
    select: { email: true },
  });
  const userId = actor.userId;
  const result = await transact(deps.db, async (tx) => {
    const r = await acceptInvitationForUser(deps, tx, token, { userId, email: user.email }, actor);
    // The link was delivered to this address, which proves control of it.
    await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: deps.now() } });
    return r;
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: result.orgId, userIds: [userId] });
  return result;
}
