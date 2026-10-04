import { isUniqueViolation, type Prisma } from '@nexus/db';
import { topic, type TeamRole } from '@nexus/shared';
import type { TeamDto, TeamMemberDto } from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, teamVisibilityWhere } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { AlreadyExistsError, ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { recordEvent, transact } from '../events.js';
import { iso, isoOrNull, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { recordActivity } from './activity.js';
import { audit } from './audit.js';
import { createWorkflowWithStates, templateStates } from './orgs.js';

const TEAM_SELECT = {
  id: true,
  name: true,
  key: true,
  description: true,
  icon: true,
  color: true,
  visibility: true,
  archivedAt: true,
  createdAt: true,
  workflowId: true,
  _count: { select: { members: true } },
} as const;

type TeamRow = Prisma.TeamGetPayload<{ select: typeof TEAM_SELECT }>;

function teamDto(t: TeamRow, viewerRole: TeamRole | null): TeamDto {
  return {
    id: t.id,
    name: t.name,
    key: t.key,
    description: t.description,
    icon: t.icon,
    color: t.color,
    visibility: t.visibility,
    archivedAt: isoOrNull(t.archivedAt),
    createdAt: iso(t.createdAt),
    memberCount: t._count.members,
    viewerRole,
    workflowId: t.workflowId,
  };
}

/** Loads a team by id or key, enforcing read access (hidden → 404). */
export async function loadTeam(deps: CoreDeps, ctx: OrgContext, idOrKey: string) {
  const isKey = /^[A-Za-z][A-Za-z0-9]{1,6}$/.test(idOrKey);
  const team = await deps.db.team.findFirst({
    where: {
      organizationId: ctx.orgId,
      ...(isKey ? { key: idOrKey.toUpperCase() } : { id: idOrKey }),
    },
    select: TEAM_SELECT,
  });
  if (!team) throw new NotFoundError('Team');
  assertCan(ctx.principal, 'read', { kind: 'team', team: teamAttrs(team) }, 'Team');
  return team;
}

export async function listTeams(
  deps: CoreDeps,
  ctx: OrgContext,
  opts: { includeArchived?: boolean } = {},
): Promise<TeamDto[]> {
  const rows = await deps.db.team.findMany({
    where: {
      ...teamVisibilityWhere(ctx.principal),
      ...(opts.includeArchived ? {} : { archivedAt: null }),
    },
    orderBy: [{ name: 'asc' }],
    select: TEAM_SELECT,
  });
  return rows.map((t) => teamDto(t, ctx.principal.teams.get(t.id) ?? null));
}

export async function getTeam(deps: CoreDeps, ctx: OrgContext, idOrKey: string): Promise<TeamDto> {
  const team = await loadTeam(deps, ctx, idOrKey);
  return teamDto(team, ctx.principal.teams.get(team.id) ?? null);
}

export async function createTeam(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    key: string;
    description?: string | undefined;
    icon?: string | null | undefined;
    color?: string | undefined;
    visibility: 'PUBLIC' | 'PRIVATE';
  },
): Promise<TeamDto> {
  assertCan(ctx.principal, 'create', { kind: 'team' }, 'Team');
  const team = await transact(deps.db, async (tx, uow) => {
    const states = await templateStates(tx, ctx.orgId);
    const { workflowId } = await createWorkflowWithStates(
      tx,
      ctx.orgId,
      `${input.name} workflow`,
      false,
      states,
    );
    let created;
    try {
      created = await tx.team.create({
        data: {
          organizationId: ctx.orgId,
          name: input.name,
          key: input.key,
          description: input.description ?? null,
          icon: input.icon ?? null,
          ...(input.color ? { color: input.color } : {}),
          visibility: input.visibility,
          workflowId,
          createdById: ctx.principal.userId,
        },
        select: TEAM_SELECT,
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError(`Team key ${input.key} is already in use`, { field: 'key' });
      throw err;
    }
    await tx.teamMembership.create({
      data: {
        organizationId: ctx.orgId,
        teamId: created.id,
        userId: ctx.principal.userId,
        role: 'LEAD',
      },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'team',
      entityId: created.id,
      action: 'team.created',
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'team.created',
      entityType: 'team',
      entityId: created.id,
      payload: { name: input.name, key: input.key },
    });
    if (created.visibility === 'PUBLIC') {
      uow.afterCommit(() =>
        deps.realtime.publish(topic('org', ctx.orgId), {
          type: 'team.created',
          orgId: ctx.orgId,
          actorId: ctx.actor.userId,
          at: iso(deps.now()),
          data: { teamId: created.id },
        }),
      );
    }
    return { ...created, _count: { members: 1 } };
  });
  await deps.realtime.control({
    type: 'authz.changed',
    orgId: ctx.orgId,
    userIds: [ctx.principal.userId],
  });
  deps.search.indexEntity(ctx.orgId, 'TEAM', team.id).catch(() => undefined);
  return teamDto(team, 'LEAD');
}

export async function updateTeam(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  input: {
    name?: string | undefined;
    key?: string | undefined;
    description?: string | null | undefined;
    icon?: string | null | undefined;
    color?: string | undefined;
    visibility?: 'PUBLIC' | 'PRIVATE' | undefined;
  },
): Promise<TeamDto> {
  const team = await loadTeam(deps, ctx, idOrKey);
  assertCan(ctx.principal, 'update', { kind: 'team', team: teamAttrs(team) }, 'Team');
  const updated = await transact(deps.db, async (tx) => {
    let row;
    try {
      row = await tx.team.update({
        where: { id: team.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.key !== undefined ? { key: input.key } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        },
        select: TEAM_SELECT,
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError(`Team key ${input.key} is already in use`, { field: 'key' });
      throw err;
    }
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of ['name', 'key', 'visibility'] as const) {
      if (input[k] !== undefined && input[k] !== team[k])
        changes[k] = { from: team[k], to: input[k] };
    }
    if (Object.keys(changes).length) {
      await recordActivity(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        entityType: 'team',
        entityId: team.id,
        action: 'team.updated',
        changes,
      });
    }
    if (input.visibility && input.visibility !== team.visibility) {
      await audit(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        action: 'team.visibility_changed',
        targetType: 'team',
        targetId: team.id,
        metadata: { from: team.visibility, to: input.visibility },
      });
    }
    return row;
  });
  if (input.visibility && input.visibility !== team.visibility) {
    // Subscriptions to this team's events must be re-authorized.
    await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: 'all' });
  }
  if (input.key || input.name) {
    deps.search.indexEntity(ctx.orgId, 'TEAM', team.id).catch(() => undefined);
    if (input.key) deps.search.reindexOrganization(ctx.orgId).catch(() => undefined);
  }
  return teamDto(updated, ctx.principal.teams.get(team.id) ?? null);
}

export async function setTeamArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  archived: boolean,
): Promise<TeamDto> {
  const team = await loadTeam(deps, ctx, idOrKey);
  assertCan(ctx.principal, 'administer', { kind: 'team', team: teamAttrs(team) }, 'Team');
  const row = await transact(deps.db, async (tx) => {
    const r = await tx.team.update({
      where: { id: team.id },
      data: { archivedAt: archived ? deps.now() : null },
      select: TEAM_SELECT,
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'team',
      entityId: team.id,
      action: archived ? 'team.archived' : 'team.unarchived',
    });
    return r;
  });
  deps.search.indexEntity(ctx.orgId, 'TEAM', team.id).catch(() => undefined);
  return teamDto(row, ctx.principal.teams.get(team.id) ?? null);
}

/** Permanently deletes a team and all of its issues. Requires typing the team key. */
export async function deleteTeam(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  confirmKey: string,
): Promise<void> {
  const team = await loadTeam(deps, ctx, idOrKey);
  assertCan(ctx.principal, 'delete', { kind: 'team', team: teamAttrs(team) }, 'Team');
  if (confirmKey.toUpperCase() !== team.key)
    throw new ValidationError('Type the team key to confirm', [
      { path: ['confirmKey'], message: 'Does not match' },
    ]);
  const remaining = await deps.db.team.count({
    where: { organizationId: ctx.orgId, archivedAt: null, id: { not: team.id } },
  });
  if (remaining === 0) throw new ConflictError('An organization needs at least one active team');
  await transact(deps.db, async (tx) => {
    const workflowId = team.workflowId;
    await tx.team.delete({ where: { id: team.id } });
    await tx.workflow.delete({ where: { id: workflowId } });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'team.deleted',
      targetType: 'team',
      targetId: team.id,
      metadata: { key: team.key, name: team.name },
    });
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: 'all' });
  deps.search.reindexOrganization(ctx.orgId).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Team members
// ---------------------------------------------------------------------------

export async function listTeamMembers(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
): Promise<TeamMemberDto[]> {
  const team = await loadTeam(deps, ctx, idOrKey);
  const rows = await deps.db.teamMembership.findMany({
    where: { teamId: team.id },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    select: {
      role: true,
      createdAt: true,
      membership: { select: { user: { select: USER_SUMMARY_SELECT } } },
    },
  });
  return rows.map((r) => ({
    user: userSummary(r.membership.user) as NonNullable<ReturnType<typeof userSummary>>,
    role: r.role,
    joinedAt: iso(r.createdAt),
  }));
}

export async function addTeamMember(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  input: { userId: string; role: TeamRole },
): Promise<TeamMemberDto[]> {
  const team = await loadTeam(deps, ctx, idOrKey);
  const self = input.userId === ctx.principal.userId;
  const ref = { kind: 'team' as const, team: teamAttrs(team) };
  // Admins/leads may add anyone; others may only self-join public teams.
  if (!canDo(ctx.principal, 'administer', ref))
    assertCan(ctx.principal, self && input.role === 'MEMBER' ? 'join' : 'administer', ref, 'Team');
  const member = await deps.db.membership.findUnique({
    where: { organizationId_userId: { organizationId: ctx.orgId, userId: input.userId } },
    select: { role: true },
  });
  if (!member) throw new NotFoundError('Member');
  if (input.role === 'LEAD' && (member.role === 'GUEST' || member.role === 'VIEWER')) {
    throw new ValidationError('Guests and viewers cannot lead a team', [
      { path: ['role'], message: 'Not allowed for this member' },
    ]);
  }
  await transact(deps.db, async (tx) => {
    try {
      await tx.teamMembership.create({
        data: {
          organizationId: ctx.orgId,
          teamId: team.id,
          userId: input.userId,
          role: input.role,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new AlreadyExistsError('Already a member of this team');
      throw err;
    }
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'team',
      entityId: team.id,
      action: 'team.member_added',
      metadata: { userId: input.userId, role: input.role },
    });
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [input.userId] });
  return listTeamMembers(deps, ctx, team.id);
}

export async function updateTeamMember(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  userId: string,
  role: TeamRole,
): Promise<TeamMemberDto[]> {
  const team = await loadTeam(deps, ctx, idOrKey);
  assertCan(ctx.principal, 'administer', { kind: 'team', team: teamAttrs(team) }, 'Team');
  const member = await deps.db.membership.findUnique({
    where: { organizationId_userId: { organizationId: ctx.orgId, userId } },
    select: { role: true },
  });
  if (role === 'LEAD' && (member?.role === 'GUEST' || member?.role === 'VIEWER')) {
    throw new ValidationError('Guests and viewers cannot lead a team', [
      { path: ['role'], message: 'Not allowed for this member' },
    ]);
  }
  const res = await deps.db.teamMembership.updateMany({
    where: { teamId: team.id, userId },
    data: { role },
  });
  if (res.count === 0) throw new NotFoundError('Team member');
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'team',
    entityId: team.id,
    action: 'team.member_role_changed',
    metadata: { userId, role },
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [userId] });
  return listTeamMembers(deps, ctx, team.id);
}

export async function removeTeamMember(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrKey: string,
  userId: string,
): Promise<void> {
  const team = await loadTeam(deps, ctx, idOrKey);
  if (userId !== ctx.principal.userId)
    assertCan(ctx.principal, 'administer', { kind: 'team', team: teamAttrs(team) }, 'Team');
  await transact(deps.db, async (tx) => {
    const res = await tx.teamMembership.deleteMany({ where: { teamId: team.id, userId } });
    if (res.count === 0) throw new NotFoundError('Team member');
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'team',
      entityId: team.id,
      action: 'team.member_removed',
      metadata: { userId },
    });
  });
  await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: [userId] });
}
