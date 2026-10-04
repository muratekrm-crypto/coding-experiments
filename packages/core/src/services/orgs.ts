import { advisoryXactLock, isUniqueViolation, Prisma, type Tx } from '@nexus/db';
import {
  DEFAULT_WORKFLOW_STATES,
  LIMITS,
  slugFromName,
  withSlugSuffix,
  type AssignableRole,
  type Page,
} from '@nexus/shared';
import type { MemberDto, OrgDto, OrgSettings } from '@nexus/shared/schemas';
import { assertCan, parseOrgSettings } from '../authz.js';
import type { Actor, OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { AlreadyExistsError, NotFoundError, ValidationError } from '../errors.js';
import { recordEvent, transact } from '../events.js';
import { buildPage } from '@nexus/shared';
import { readCursor } from '../pagination.js';
import { iso } from '../presenters.js';
import { audit } from './audit.js';

/** Creates a workflow (with states) for a team or as the org template. */
export async function createWorkflowWithStates(
  tx: Tx,
  orgId: string,
  name: string,
  isTemplate: boolean,
  states: readonly {
    name: string;
    type: (typeof DEFAULT_WORKFLOW_STATES)[number]['type'];
    color: string;
    isDefault: boolean;
  }[],
): Promise<{ workflowId: string; stateIds: string[] }> {
  const workflow = await tx.workflow.create({
    data: { organizationId: orgId, name, isTemplate },
    select: { id: true },
  });
  const stateIds: string[] = [];
  for (const [position, s] of states.entries()) {
    const row = await tx.workflowState.create({
      data: {
        organizationId: orgId,
        workflowId: workflow.id,
        name: s.name,
        type: s.type,
        color: s.color,
        position,
        isDefault: s.isDefault,
      },
      select: { id: true },
    });
    stateIds.push(row.id);
  }
  return { workflowId: workflow.id, stateIds };
}

/** States to seed a new team's workflow with: the org template, or the defaults. */
export async function templateStates(tx: Tx, orgId: string) {
  const template = await tx.workflow.findFirst({
    where: { organizationId: orgId, isTemplate: true },
    select: {
      states: {
        orderBy: { position: 'asc' },
        select: { name: true, type: true, color: true, isDefault: true },
      },
    },
  });
  return template && template.states.length > 0 ? template.states : DEFAULT_WORKFLOW_STATES;
}

async function uniqueSlug(tx: Tx, base: string): Promise<string> {
  let slug = base;
  for (let n = 2; n < 1000; n++) {
    const taken = await tx.organization.findUnique({ where: { slug }, select: { id: true } });
    if (!taken) return slug;
    slug = withSlugSuffix(base, n);
  }
  throw new AlreadyExistsError('Could not allocate a unique URL for this organization');
}

export async function createOrganization(
  deps: CoreDeps,
  actor: Actor,
  input: { name: string; slug?: string | undefined; icon?: string | null | undefined },
): Promise<{ id: string; slug: string }> {
  const userId = actor.userId;
  if (!userId) throw new ValidationError('A user is required to create an organization');
  const result = await transact(deps.db, async (tx) => {
    let slug: string;
    if (input.slug) {
      const taken = await tx.organization.findUnique({
        where: { slug: input.slug },
        select: { id: true },
      });
      if (taken) throw new AlreadyExistsError('This URL is already taken', { field: 'slug' });
      slug = input.slug;
    } else {
      slug = await uniqueSlug(tx, slugFromName(input.name));
    }
    let org;
    try {
      org = await tx.organization.create({
        data: {
          name: input.name,
          slug,
          icon: input.icon ?? null,
          settings: parseOrgSettings({}) as Prisma.InputJsonValue,
        },
        select: { id: true, slug: true },
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError('This URL is already taken', { field: 'slug' });
      throw err;
    }
    await tx.membership.create({ data: { organizationId: org.id, userId, role: 'OWNER' } });
    await createWorkflowWithStates(tx, org.id, 'Default workflow', true, DEFAULT_WORKFLOW_STATES);

    // A new organization is immediately usable: one team, a space and default channels.
    const { workflowId } = await createWorkflowWithStates(
      tx,
      org.id,
      'General workflow',
      false,
      DEFAULT_WORKFLOW_STATES,
    );
    const team = await tx.team.create({
      data: {
        organizationId: org.id,
        name: 'General',
        key: 'GEN',
        workflowId,
        createdById: userId,
        icon: '🧭',
      },
      select: { id: true },
    });
    await tx.teamMembership.create({
      data: { organizationId: org.id, teamId: team.id, userId, role: 'LEAD' },
    });
    await tx.space.create({
      data: { organizationId: org.id, name: 'Workspace', icon: '📚', createdById: userId },
    });
    for (const name of ['general', 'random']) {
      const channel = await tx.channel.create({
        data: {
          organizationId: org.id,
          type: 'PUBLIC',
          name,
          nameKey: name,
          topic:
            name === 'general'
              ? 'Company-wide announcements and work-based matters'
              : 'Non-work banter',
          createdById: userId,
        },
        select: { id: true },
      });
      await tx.channelMember.create({
        data: { organizationId: org.id, channelId: channel.id, userId, role: 'OWNER' },
      });
    }
    await audit(tx, {
      orgId: org.id,
      actor,
      action: 'org.created',
      targetType: 'organization',
      targetId: org.id,
    });
    await recordEvent(tx, org.id, actor, {
      type: 'org.created',
      entityType: 'organization',
      entityId: org.id,
      payload: { name: input.name, slug },
    });
    return org;
  });
  await deps.search
    .reindexOrganization(result.id)
    .catch((err: unknown) => deps.logger.warn({ err }, 'initial search index failed'));
  return result;
}

export function orgDto(
  org: {
    id: string;
    name: string;
    slug: string;
    icon: string | null;
    createdAt: Date;
    settings: unknown;
  },
  viewerRole: OrgDto['viewerRole'],
  memberCount: number,
): OrgDto {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    icon: org.icon,
    createdAt: iso(org.createdAt),
    settings: parseOrgSettings(org.settings),
    viewerRole,
    memberCount,
  };
}

export async function getOrganization(deps: CoreDeps, ctx: OrgContext): Promise<OrgDto> {
  const org = await deps.db.organization.findFirst({ where: { id: ctx.orgId, deletedAt: null } });
  if (!org) throw new NotFoundError('Organization');
  const memberCount = await deps.db.membership.count({ where: { organizationId: ctx.orgId } });
  return orgDto(org, ctx.principal.role, memberCount);
}

/** Resolves an organization id from its slug for a member (null = not found/not a member). */
export async function orgIdForSlug(
  deps: CoreDeps,
  slug: string,
  userId: string,
): Promise<string | null> {
  const row = await deps.db.membership.findFirst({
    where: { userId, organization: { slug, deletedAt: null } },
    select: { organizationId: true },
  });
  return row?.organizationId ?? null;
}

export async function updateOrganization(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name?: string | undefined;
    slug?: string | undefined;
    icon?: string | null | undefined;
    settings?: Partial<OrgSettings> | undefined;
  },
): Promise<OrgDto> {
  assertCan(ctx.principal, 'update', { kind: 'organization' }, 'Organization');
  await transact(deps.db, async (tx) => {
    const current = await tx.organization.findFirst({ where: { id: ctx.orgId, deletedAt: null } });
    if (!current) throw new NotFoundError('Organization');
    const settings = input.settings
      ? parseOrgSettings({ ...parseOrgSettings(current.settings), ...input.settings })
      : undefined;
    try {
      await tx.organization.update({
        where: { id: ctx.orgId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(settings ? { settings: settings as Prisma.InputJsonValue } : {}),
        },
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError('This URL is already taken', { field: 'slug' });
      throw err;
    }
    const fields = Object.keys(input).filter((k) => input[k as keyof typeof input] !== undefined);
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'org.settings_updated',
      targetType: 'organization',
      targetId: ctx.orgId,
      metadata: {
        fields,
        ...(input.slug !== undefined && input.slug !== current.slug
          ? { previousSlug: current.slug, slug: input.slug }
          : {}),
      },
    });
  });
  return getOrganization(deps, ctx);
}

export async function deleteOrganization(
  deps: CoreDeps,
  ctx: OrgContext,
  confirmSlug: string,
): Promise<void> {
  assertCan(ctx.principal, 'delete', { kind: 'organization' }, 'Organization');
  await transact(deps.db, async (tx) => {
    const org = await tx.organization.findFirst({
      where: { id: ctx.orgId, deletedAt: null },
      select: { slug: true },
    });
    if (!org) throw new NotFoundError('Organization');
    if (org.slug !== confirmSlug)
      throw new ValidationError('Type the organization URL to confirm', [
        { path: ['confirmSlug'], message: 'Does not match' },
      ]);
    await tx.organization.update({
      where: { id: ctx.orgId },
      data: { deletedAt: deps.now(), deletedById: ctx.actor.userId },
    });
    await tx.webhookEndpoint.updateMany({
      where: { organizationId: ctx.orgId },
      data: { enabled: false, disabledReason: 'organization deleted' },
    });
    // Kept at account level (organization_id = null) so it survives the purge.
    await audit(tx, {
      orgId: null,
      actor: ctx.actor,
      action: 'org.deleted',
      targetType: 'organization',
      targetId: ctx.orgId,
      metadata: { slug: org.slug },
    });
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: 'all' });
}

export async function transferOwnership(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { userId: string; confirmSlug: string },
): Promise<void> {
  await transact(deps.db, async (tx) => {
    await advisoryXactLock(tx, `org-owner:${ctx.orgId}`);
    const org = await tx.organization.findFirst({
      where: { id: ctx.orgId, deletedAt: null },
      select: { slug: true },
    });
    if (!org) throw new NotFoundError('Organization');
    if (org.slug !== input.confirmSlug)
      throw new ValidationError('Type the organization URL to confirm', [
        { path: ['confirmSlug'], message: 'Does not match' },
      ]);
    // Re-read roles inside the lock: the caller's role may have changed concurrently.
    // Sequential on purpose: queries on one transaction connection must not overlap.
    const me = await tx.membership.findUnique({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId: ctx.principal.userId } },
      select: { role: true },
    });
    const target = await tx.membership.findUnique({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId: input.userId } },
      select: { role: true },
    });
    if (!target) throw new NotFoundError('Member');
    assertCan(
      { ...ctx.principal, role: me?.role ?? ctx.principal.role },
      'administer',
      { kind: 'member', target: { userId: input.userId, role: target.role } },
      'Member',
    );
    // Demote first: the partial unique index allows only one OWNER at any instant.
    await tx.membership.update({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId: ctx.principal.userId } },
      data: { role: 'ADMIN' },
    });
    await tx.membership.update({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId: input.userId } },
      data: { role: 'OWNER' },
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'org.ownership_transferred',
      targetType: 'user',
      targetId: input.userId,
      metadata: { from: ctx.principal.userId },
    });
  });
  await deps.realtime.control({
    type: 'authz.changed',
    orgId: ctx.orgId,
    userIds: [ctx.principal.userId, input.userId],
  });
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function listMembers(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    search?: string | undefined;
    roles?: OrgDto['viewerRole'][] | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<MemberDto>> {
  assertCan(ctx.principal, 'read', { kind: 'member' }, 'Members');
  const cursor = readCursor(q.cursor, 2);
  const where: Prisma.MembershipWhereInput = {
    organizationId: ctx.orgId,
    ...(q.roles && q.roles.length ? { role: { in: q.roles } } : {}),
    ...(q.search
      ? {
          user: {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              // Guests cannot search by email (directory harvesting).
              ...(ctx.principal.role !== 'GUEST'
                ? [{ email: { contains: q.search, mode: 'insensitive' as const } }]
                : []),
            ],
          },
        }
      : {}),
    ...(cursor
      ? {
          OR: [
            { createdAt: { gt: new Date(cursor[0] as string) } },
            { createdAt: new Date(cursor[0] as string), id: { gt: cursor[1] as string } },
          ],
        }
      : {}),
  };
  const rows = await deps.db.membership.findMany({
    where,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: Math.min(q.limit, LIMITS.pageSizeMax * 3) + 1,
    select: {
      id: true,
      role: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, avatarUrl: true, timezone: true } },
    },
  });
  const hideEmail = ctx.principal.role === 'GUEST';
  const page = buildPage(rows, q.limit, (r) => [iso(r.createdAt), r.id]);
  return {
    pageInfo: page.pageInfo,
    data: page.data.map((r) => ({
      userId: r.user.id,
      name: r.user.name,
      email: hideEmail ? null : r.user.email,
      avatarUrl: r.user.avatarUrl,
      role: r.role,
      joinedAt: iso(r.createdAt),
      timezone: hideEmail ? null : r.user.timezone,
    })),
  };
}

export async function updateMemberRole(
  deps: CoreDeps,
  ctx: OrgContext,
  userId: string,
  role: AssignableRole,
): Promise<MemberDto> {
  const result = await transact(deps.db, async (tx) => {
    // Serialize concurrent edits of the same membership (two admins changing it at once).
    const locked = await tx.$queryRaw<{ role: OrgDto['viewerRole'] }[]>(
      Prisma.sql`SELECT role FROM memberships WHERE organization_id = ${ctx.orgId}::uuid AND user_id = ${userId}::uuid FOR UPDATE`,
    );
    const current = locked[0];
    if (!current) throw new NotFoundError('Member');
    assertCan(
      ctx.principal,
      'update',
      { kind: 'member', target: { userId, role: current.role }, grantRole: role },
      'Member',
    );
    if (current.role === role) return { from: current.role, changed: false };
    await tx.membership.update({
      where: { organizationId_userId: { organizationId: ctx.orgId, userId } },
      data: { role },
    });
    if (role === 'VIEWER' || role === 'GUEST') {
      // Read-only and guest members cannot lead teams.
      await tx.teamMembership.updateMany({
        where: { organizationId: ctx.orgId, userId, role: 'LEAD' },
        data: { role: 'MEMBER' },
      });
    }
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'member.role_changed',
      targetType: 'user',
      targetId: userId,
      metadata: { from: current.role, to: role },
    });
    return { from: current.role, changed: true };
  });
  if (result.changed)
    await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [userId] });
  const member = await deps.db.membership.findUniqueOrThrow({
    where: { organizationId_userId: { organizationId: ctx.orgId, userId } },
    select: {
      role: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, avatarUrl: true, timezone: true } },
    },
  });
  return {
    userId,
    name: member.user.name,
    email: member.user.email,
    avatarUrl: member.user.avatarUrl,
    role: member.role,
    joinedAt: iso(member.createdAt),
    timezone: member.user.timezone,
  };
}

export async function removeMember(deps: CoreDeps, ctx: OrgContext, userId: string): Promise<void> {
  await transact(deps.db, async (tx) => {
    const locked = await tx.$queryRaw<{ id: string; role: OrgDto['viewerRole'] }[]>(
      Prisma.sql`SELECT id, role FROM memberships WHERE organization_id = ${ctx.orgId}::uuid AND user_id = ${userId}::uuid FOR UPDATE`,
    );
    const target = locked[0];
    if (!target) throw new NotFoundError('Member');
    assertCan(
      ctx.principal,
      'delete',
      { kind: 'member', target: { userId, role: target.role } },
      'Member',
    );
    await tx.membership.delete({ where: { id: target.id } });
    const self = userId === ctx.principal.userId;
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: self ? 'member.left' : 'member.removed',
      targetType: 'user',
      targetId: userId,
      metadata: { role: target.role },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'member.removed',
      entityType: 'member',
      entityId: target.id,
      payload: { userId, role: target.role },
    });
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [userId] });
}
