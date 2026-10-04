import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { DAY_MS, QUOTAS, type AssignableOrgRole, type OrgRole } from '@nexus/shared';
import { type AccountInvitation, type Invitation } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize, loadTeam } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import {
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  ValidationError,
} from '../../lib/errors';
import { randomToken, sha256Hex } from '../../lib/crypto';
import { assertQuota, lockQuotaScope } from '../../lib/quota';
import type { OrgContext } from '../../http/route';
import type { Principal } from '../../auth/principal';
import { assertMembershipQuota, getOrg, settingsOf } from './service';

/**
 * Invitations: created by members allowed to invite, accepted through the emailed token or, for
 * signed-in people with a verified address, from their account.
 */

type InvitationRow = typeof schema.invitations.$inferSelect;

function toInvitationDto(
  row: InvitationRow,
  inviter: { id: string; name: string } | null,
  now: Date,
): Invitation {
  return {
    id: row.id,
    email: row.email,
    role: row.role as AssignableOrgRole,
    status: row.expiresAt <= now ? 'expired' : 'pending',
    invitedBy: inviter,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    lastSentAt: row.lastSentAt.toISOString(),
    sendCount: row.sendCount,
  };
}

async function inviteContext(ctx: AppContext, org: OrgContext, role: AssignableOrgRole) {
  const row = await getOrg(ctx.db, org.id);
  const settings = settingsOf(row);
  return {
    row,
    settings,
    resource: {
      kind: 'invitation' as const,
      inviteRole: role,
      allowMemberInvites: settings.allowMemberInvites,
    },
  };
}

export async function listInvitations(ctx: AppContext, org: OrgContext): Promise<Invitation[]> {
  const { resource } = await inviteContext(ctx, org, 'member');
  authorize(org, 'read', resource, 'Organization');
  const rows = await ctx.db
    .select({ inv: schema.invitations, inviterId: schema.users.id, inviterName: schema.users.name })
    .from(schema.invitations)
    .leftJoin(schema.users, eq(schema.users.id, schema.invitations.invitedById))
    .where(
      and(
        eq(schema.invitations.organizationId, org.id),
        isNull(schema.invitations.acceptedAt),
        isNull(schema.invitations.revokedAt),
      ),
    )
    .orderBy(asc(schema.invitations.createdAt))
    .limit(500);
  const now = ctx.clock.now();
  return rows.map((r) =>
    toInvitationDto(r.inv, r.inviterId ? { id: r.inviterId, name: r.inviterName! } : null, now),
  );
}

function inviteUrl(ctx: AppContext, token: string): string {
  return `${ctx.env.APP_URL.replace(/\/$/, '')}/invite?token=${encodeURIComponent(token)}`;
}

export async function createInvitation(
  ctx: AppContext,
  org: OrgContext,
  principal: Principal,
  actor: EventActor,
  input: { email: string; role: AssignableOrgRole; teamIds: string[] },
  meta: RequestMeta,
): Promise<Invitation> {
  const { row, settings, resource } = await inviteContext(ctx, org, input.role);
  authorize(org, 'create', resource, 'Organization');
  const domain = input.email.split('@')[1] ?? '';
  if (settings.allowedEmailDomains.length > 0 && !settings.allowedEmailDomains.includes(domain)) {
    throw new ValidationError(
      `Invitations are restricted to: ${settings.allowedEmailDomains.join(', ')}`,
      [{ path: 'body.email', message: 'Domain not allowed' }],
    );
  }
  const [existingMember] = await ctx.db
    .select({ id: schema.memberships.id })
    .from(schema.memberships)
    .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .where(
      and(
        eq(schema.memberships.organizationId, org.id),
        sql`lower(${schema.users.email}) = ${input.email}`,
      ),
    )
    .limit(1);
  if (existingMember) throw new ConflictError('This person is already a member', 'already_exists');

  if (input.teamIds.length > 0) {
    const teams = await ctx.db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(
        and(
          eq(schema.teams.organizationId, org.id),
          inArray(schema.teams.id, input.teamIds),
          isNull(schema.teams.archivedAt),
        ),
      );
    if (teams.length !== new Set(input.teamIds).size) throw new NotFoundError('Team');
    // Accepting the invitation adds the invitee to these teams: the inviter must be allowed to
    // add members to each of them (same rule as POST /teams/:id/members), otherwise a member
    // could invite a second account of their own into a private team they cannot see.
    for (const team of teams) {
      const { ctx: teamCtx } = await loadTeam(ctx.db, org, team.id);
      authorize(org, 'administer', { kind: 'team', team: teamCtx }, 'Team');
    }
  }

  const token = randomToken(32);
  const now = ctx.clock.now();
  try {
    return await inTransaction(ctx, async (tx, hooks) => {
      await lockQuotaScope(tx, 'invitations', org.id);
      await assertQuota(
        tx,
        schema.invitations,
        and(
          eq(schema.invitations.organizationId, org.id),
          isNull(schema.invitations.acceptedAt),
          isNull(schema.invitations.revokedAt),
        ),
        QUOTAS.pendingInvitationsPerOrg,
        'pending invitations per organization',
      );
      const [inv] = await tx
        .insert(schema.invitations)
        .values({
          organizationId: org.id,
          email: input.email,
          role: input.role,
          teamIds: [...new Set(input.teamIds)],
          invitedById: principal.userId,
          tokenHash: sha256Hex(token),
          expiresAt: new Date(now.getTime() + settings.invitationTtlDays * DAY_MS),
          lastSentAt: now,
          createdAt: now,
        })
        .returning();
      await ctx.email.queue(tx, hooks, {
        to: input.email,
        template: 'invitation',
        locale: settings.defaultLocale,
        data: {
          inviterName: principal.name,
          orgName: row.name,
          url: inviteUrl(ctx, token),
          role: input.role,
          expiresDays: settings.invitationTtlDays,
        },
        organizationId: org.id,
      });
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'invitation.created',
        targetType: 'invitation',
        targetId: inv!.id,
        metadata: { email: input.email, role: input.role },
        request: meta,
      });
      await emit(tx, 'invitation.created', {
        organizationId: org.id,
        aggregateType: 'invitation',
        aggregateId: inv!.id,
        actor,
        payload: { email: input.email, role: input.role },
      });
      return toInvitationDto(inv!, { id: principal.userId, name: principal.name }, now);
    });
  } catch (err) {
    if (isUniqueViolation(err, 'invitations_open_key')) {
      throw new ConflictError(
        'An invitation is already pending for this email; resend it instead',
        'already_exists',
      );
    }
    throw err;
  }
}

const RESEND_COOLDOWN_MS = 60_000;

export async function resendInvitation(
  ctx: AppContext,
  org: OrgContext,
  principal: Principal,
  actor: EventActor,
  invitationId: string,
  meta: RequestMeta,
): Promise<Invitation> {
  return inTransaction(ctx, async (tx, hooks) => {
    const [inv] = await tx
      .select()
      .from(schema.invitations)
      .where(
        and(
          eq(schema.invitations.id, invitationId),
          eq(schema.invitations.organizationId, org.id),
          isNull(schema.invitations.acceptedAt),
          isNull(schema.invitations.revokedAt),
        ),
      )
      .for('update')
      .limit(1);
    if (!inv) throw new NotFoundError('Invitation');
    const { row, settings, resource } = await inviteContext(
      ctx,
      org,
      inv.role as AssignableOrgRole,
    );
    authorize(org, 'update', resource, 'Invitation');
    const now = ctx.clock.now();
    if (now.getTime() - inv.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
      throw new ConflictError('This invitation was sent less than a minute ago');
    }
    const token = randomToken(32);
    const [updated] = await tx
      .update(schema.invitations)
      .set({
        tokenHash: sha256Hex(token),
        expiresAt: new Date(now.getTime() + settings.invitationTtlDays * DAY_MS),
        lastSentAt: now,
        sendCount: inv.sendCount + 1,
      })
      .where(eq(schema.invitations.id, inv.id))
      .returning();
    await ctx.email.queue(tx, hooks, {
      to: inv.email,
      template: 'invitation',
      locale: settings.defaultLocale,
      data: {
        inviterName: principal.name,
        orgName: row.name,
        url: inviteUrl(ctx, token),
        role: inv.role,
        expiresDays: settings.invitationTtlDays,
      },
      organizationId: org.id,
    });
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'invitation.resent',
      targetType: 'invitation',
      targetId: inv.id,
      metadata: { email: inv.email },
      request: meta,
    });
    return toInvitationDto(updated!, { id: principal.userId, name: principal.name }, now);
  });
}

export async function revokeInvitation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  invitationId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx) => {
    const [inv] = await tx
      .select()
      .from(schema.invitations)
      .where(
        and(
          eq(schema.invitations.id, invitationId),
          eq(schema.invitations.organizationId, org.id),
          isNull(schema.invitations.acceptedAt),
          isNull(schema.invitations.revokedAt),
        ),
      )
      .for('update')
      .limit(1);
    if (!inv) throw new NotFoundError('Invitation');
    const { resource } = await inviteContext(ctx, org, inv.role as AssignableOrgRole);
    authorize(org, 'delete', resource, 'Invitation');
    await tx
      .update(schema.invitations)
      .set({ revokedAt: ctx.clock.now() })
      .where(eq(schema.invitations.id, inv.id));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'invitation.revoked',
      targetType: 'invitation',
      targetId: inv.id,
      metadata: { email: inv.email },
      request: meta,
    });
  });
}

async function findOpenInvitation(db: Executor, token: string) {
  const [row] = await db
    .select({ inv: schema.invitations, org: schema.organizations, inviterName: schema.users.name })
    .from(schema.invitations)
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.invitations.organizationId))
    .leftJoin(schema.users, eq(schema.users.id, schema.invitations.invitedById))
    .where(eq(schema.invitations.tokenHash, sha256Hex(token)))
    .limit(1);
  return row ?? null;
}

export async function previewInvitation(
  ctx: AppContext,
  token: string,
  principal: Principal | null,
) {
  const row = await findOpenInvitation(ctx.db, token);
  if (!row || row.org.deletedAt || row.inv.revokedAt || row.inv.acceptedAt)
    throw new GoneError('This invitation is no longer valid');
  if (row.inv.expiresAt <= ctx.clock.now())
    throw new GoneError('This invitation has expired; ask for a new one');
  return {
    organization: { id: row.org.id, name: row.org.name, slug: row.org.slug, icon: row.org.icon },
    email: row.inv.email,
    role: row.inv.role as AssignableOrgRole,
    invitedByName: row.inviterName,
    expiresAt: row.inv.expiresAt.toISOString(),
    emailMatches: principal ? principal.email.toLowerCase() === row.inv.email : null,
  };
}

type AcceptedInvitation = { organizationId: string; slug: string; role: OrgRole };

/**
 * Accept an invitation row already locked FOR UPDATE by the caller — the single acceptance
 * path for the emailed-token flow and the account flow: validity (not revoked / accepted /
 * expired, organization still exists), email match, membership quota, team and #general
 * membership, audit entry, `member.joined` event and realtime notice.
 */
async function acceptLockedInvitation(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  principal: Principal,
  inv: InvitationRow | undefined,
  meta: RequestMeta,
  via: 'token' | 'account',
): Promise<AcceptedInvitation> {
  const now = ctx.clock.now();
  if (!inv || inv.revokedAt || inv.acceptedAt)
    throw new GoneError('This invitation is no longer valid');
  if (inv.expiresAt <= now) throw new GoneError('This invitation has expired; ask for a new one');
  const org = await getOrg(tx, inv.organizationId).catch(() => {
    throw new GoneError('This invitation is no longer valid');
  });
  if (principal.email.toLowerCase() !== inv.email) {
    throw new ForbiddenError(
      `This invitation was sent to ${inv.email}. Sign in with that address to accept it.`,
    );
  }
  const [existing] = await tx
    .select({ role: schema.memberships.role })
    .from(schema.memberships)
    .where(
      and(
        eq(schema.memberships.organizationId, org.id),
        eq(schema.memberships.userId, principal.userId),
      ),
    )
    .limit(1);
  let role: OrgRole = existing?.role ?? (inv.role as OrgRole);
  if (!existing) {
    await assertMembershipQuota(tx, principal.userId);
    await tx
      .insert(schema.memberships)
      .values({ organizationId: org.id, userId: principal.userId, role: inv.role });
    role = inv.role as OrgRole;
    const teams = inv.teamIds.length
      ? await tx
          .select({ id: schema.teams.id })
          .from(schema.teams)
          .where(
            and(
              eq(schema.teams.organizationId, org.id),
              inArray(schema.teams.id, inv.teamIds),
              isNull(schema.teams.archivedAt),
            ),
          )
      : [];
    if (teams.length) {
      await tx
        .insert(schema.teamMembers)
        .values(
          teams.map((t) => ({
            teamId: t.id,
            userId: principal.userId,
            organizationId: org.id,
            role: 'member' as const,
          })),
        )
        .onConflictDoNothing();
    }
    // Join the org-wide public channels named "general" so new members land somewhere.
    const general = await tx
      .select({ id: schema.channels.id })
      .from(schema.channels)
      .where(
        and(
          eq(schema.channels.organizationId, org.id),
          eq(schema.channels.type, 'public'),
          eq(schema.channels.name, 'general'),
          isNull(schema.channels.archivedAt),
        ),
      )
      .limit(1);
    if (general[0] && role !== 'guest') {
      await tx
        .insert(schema.channelMembers)
        .values({ channelId: general[0].id, userId: principal.userId, organizationId: org.id })
        .onConflictDoNothing();
    }
  }
  await tx
    .update(schema.invitations)
    .set({ acceptedAt: now, acceptedById: principal.userId })
    .where(eq(schema.invitations.id, inv.id));
  if (via === 'token') {
    // Possession of the emailed token proves control of the mailbox.
    await tx
      .update(schema.users)
      .set({ emailVerifiedAt: now })
      .where(and(eq(schema.users.id, principal.userId), isNull(schema.users.emailVerifiedAt)));
  }
  await recordAudit(tx, {
    organizationId: org.id,
    actor: { type: 'user', id: principal.userId },
    action: 'invitation.accepted',
    targetType: 'invitation',
    targetId: inv.id,
    metadata: { role, via },
    request: meta,
  });
  if (!existing) {
    await emit(tx, 'member.joined', {
      organizationId: org.id,
      aggregateType: 'member',
      aggregateId: principal.userId,
      actor: { type: 'user', id: principal.userId },
      payload: { userId: principal.userId, role, invitedById: inv.invitedById },
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([`org:${org.id}`], {
        type: 'member.joined',
        orgId: org.id,
        actorId: principal.userId,
        data: { userId: principal.userId, name: principal.name, role },
      }),
    );
  }
  return { organizationId: org.id, slug: org.slug, role };
}

/** Accept with the token from the invitation email (the signed-in email must match). */
export async function acceptInvitation(
  ctx: AppContext,
  principal: Principal,
  token: string,
  meta: RequestMeta,
): Promise<AcceptedInvitation> {
  return inTransaction(ctx, async (tx, hooks) => {
    const [inv] = await tx
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.tokenHash, sha256Hex(token)))
      .for('update')
      .limit(1);
    return acceptLockedInvitation(ctx, tx, hooks, principal, inv, meta, 'token');
  });
}

/** The caller's current email if it is verified (account invitations require it), else null. */
async function verifiedEmailOf(db: Executor, userId: string): Promise<string | null> {
  const [user] = await db
    .select({ email: schema.users.email, verifiedAt: schema.users.emailVerifiedAt })
    .from(schema.users)
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .limit(1);
  return user?.verifiedAt ? user.email.toLowerCase() : null;
}

const ACCOUNT_INVITATIONS_LIMIT = 50;

/**
 * Pending invitations addressed to the caller's email: open (not accepted / revoked),
 * unexpired, for live organizations the caller does not belong to yet. Without a verified
 * email the list is empty — anyone can register an address they do not control, and only a
 * verified address proves the invitations are theirs (the emailed token proves it by itself).
 */
export async function listAccountInvitations(
  ctx: AppContext,
  principal: Principal,
): Promise<AccountInvitation[]> {
  const email = await verifiedEmailOf(ctx.db, principal.userId);
  if (!email) return [];
  const i = schema.invitations;
  const o = schema.organizations;
  const m = schema.memberships;
  const rows = await ctx.db
    .select({
      inv: i,
      org: { id: o.id, name: o.name, slug: o.slug, icon: o.icon },
      inviterId: schema.users.id,
      inviterName: schema.users.name,
    })
    .from(i)
    .innerJoin(o, eq(o.id, i.organizationId))
    .leftJoin(schema.users, eq(schema.users.id, i.invitedById))
    .where(
      and(
        eq(i.email, email),
        isNull(i.acceptedAt),
        isNull(i.revokedAt),
        gt(i.expiresAt, ctx.clock.now()),
        isNull(o.deletedAt),
        sql`NOT EXISTS (SELECT 1 FROM ${m} WHERE ${m.organizationId} = ${i.organizationId} AND ${m.userId} = ${principal.userId})`,
      ),
    )
    .orderBy(desc(i.createdAt), asc(i.id))
    .limit(ACCOUNT_INVITATIONS_LIMIT);
  return rows.map((r) => ({
    id: r.inv.id,
    organization: r.org,
    role: r.inv.role as AssignableOrgRole,
    invitedBy: r.inviterId ? { id: r.inviterId, name: r.inviterName! } : null,
    expiresAt: r.inv.expiresAt.toISOString(),
    createdAt: r.inv.createdAt.toISOString(),
  }));
}

/**
 * Accept one of the caller's invitations by id (no emailed token). Requires a verified email
 * (403 otherwise); an invitation addressed to someone else is a 404 (no existence leak); then
 * the same checks and effects as the token flow (410 when revoked, accepted or expired).
 */
export async function acceptAccountInvitation(
  ctx: AppContext,
  principal: Principal,
  invitationId: string,
  meta: RequestMeta,
): Promise<AcceptedInvitation> {
  return inTransaction(ctx, async (tx, hooks) => {
    const email = await verifiedEmailOf(tx, principal.userId);
    if (!email)
      throw new ForbiddenError('Verify your email address to accept invitations', {
        reason: 'email_not_verified',
      });
    const [inv] = await tx
      .select()
      .from(schema.invitations)
      .where(and(eq(schema.invitations.id, invitationId), eq(schema.invitations.email, email)))
      .for('update')
      .limit(1);
    if (!inv) throw new NotFoundError('Invitation');
    // The principal's email may predate a just-confirmed change: compare against the row read here.
    return acceptLockedInvitation(ctx, tx, hooks, { ...principal, email }, inv, meta, 'account');
  });
}
