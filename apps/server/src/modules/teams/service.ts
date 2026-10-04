import { and, asc, count, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  QUOTAS,
  WORKFLOW_STATE_TYPES,
  decodeCursor,
  encodeCursor,
  type OrgRole,
  type TeamRole,
  type Visibility,
} from '@nexus/shared';
import { canLeadTeam } from '@nexus/shared/authz';
import type { teamsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { diffFields, recordActivity } from '../../events/activity';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import {
  allowed,
  authorize,
  loadTeam,
  roleOf,
  teamCtxOf,
  type TeamRow,
} from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { assertQuota, lockQuotaScope } from '../../lib/quota';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { createDefaultWorkflow } from '../organizations/provision';
import { lockAndLoadTeam, teamRoom, userRoom } from './shared';

type IssueCounts = teamsContract.IssueCounts;
type Team = teamsContract.Team;
type TeamMember = teamsContract.TeamMember;

const TEAM_CONSTRAINT_MESSAGES: Record<string, string> = {
  teams_org_key_key: 'A team with this key already exists',
  teams_org_name_key: 'A team with this name already exists',
};

/** Map unique violations on the team's key / name to 409s with friendly messages. */
function mapTeamConflict(err: unknown): unknown {
  for (const [constraint, message] of Object.entries(TEAM_CONSTRAINT_MESSAGES)) {
    if (isUniqueViolation(err, constraint)) return new ConflictError(message, 'already_exists');
  }
  return err;
}

// ----------------------------------------------------------------------------------- DTOs

export function emptyIssueCounts(): IssueCounts {
  return Object.fromEntries(WORKFLOW_STATE_TYPES.map((t) => [t, 0])) as IssueCounts;
}

export async function memberCounts(
  db: Executor,
  orgId: string,
  teamIds: readonly string[],
): Promise<Map<string, number>> {
  if (teamIds.length === 0) return new Map();
  const rows = await db
    .select({ teamId: schema.teamMembers.teamId, n: count() })
    .from(schema.teamMembers)
    .where(
      and(
        eq(schema.teamMembers.organizationId, orgId),
        inArray(schema.teamMembers.teamId, [...teamIds]),
      ),
    )
    .groupBy(schema.teamMembers.teamId);
  return new Map(rows.map((r) => [r.teamId, Number(r.n)]));
}

/** Non-archived issues per (team, workflow state type). */
export async function issueCounts(
  db: Executor,
  orgId: string,
  teamIds: readonly string[],
): Promise<Map<string, IssueCounts>> {
  const out = new Map<string, IssueCounts>();
  if (teamIds.length === 0) return out;
  const rows = await db
    .select({ teamId: schema.issues.teamId, type: schema.workflowStates.type, n: count() })
    .from(schema.issues)
    .innerJoin(schema.workflowStates, eq(schema.workflowStates.id, schema.issues.stateId))
    .where(
      and(
        eq(schema.issues.organizationId, orgId),
        inArray(schema.issues.teamId, [...teamIds]),
        isNull(schema.issues.archivedAt),
      ),
    )
    .groupBy(schema.issues.teamId, schema.workflowStates.type);
  for (const r of rows) {
    const counts = out.get(r.teamId) ?? emptyIssueCounts();
    counts[r.type] = Number(r.n);
    out.set(r.teamId, counts);
  }
  return out;
}

async function toTeamDtos(
  db: Executor,
  orgId: string,
  rows: ReadonlyArray<{ team: TeamRow; myRole: TeamRole | null }>,
): Promise<Team[]> {
  const ids = rows.map((r) => r.team.id);
  const [members, issues] = await Promise.all([
    memberCounts(db, orgId, ids),
    issueCounts(db, orgId, ids),
  ]);
  return rows.map(({ team, myRole }) => ({
    id: team.id,
    name: team.name,
    key: team.key,
    description: team.description,
    icon: team.icon,
    color: team.color,
    visibility: team.visibility,
    archivedAt: team.archivedAt?.toISOString() ?? null,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
    memberCount: members.get(team.id) ?? 0,
    myRole,
    issueCounts: issues.get(team.id) ?? emptyIssueCounts(),
  }));
}

/** Blank descriptions are stored as NULL (one representation for "no description"). */
const blankToNull = (v: string | null | undefined): string | null =>
  v === undefined || v === null || v.trim() === '' ? null : v;

const teamSnapshot = (t: Pick<TeamRow, 'id' | 'name' | 'key'>) => ({
  id: t.id,
  name: t.name,
  key: t.key,
});

// ---------------------------------------------------------------------------------- teams

/** Teams the caller can read (with the caller's team role), name order. */
export async function listVisibleTeams(
  ctx: Pick<AppContext, 'db'>,
  org: OrgContext,
  query: { includeArchived: boolean; mine: boolean },
): Promise<Array<{ team: TeamRow; myRole: TeamRole | null }>> {
  const rows = await ctx.db
    .select({ team: schema.teams, myRole: schema.teamMembers.role })
    .from(schema.teams)
    .leftJoin(
      schema.teamMembers,
      and(
        eq(schema.teamMembers.teamId, schema.teams.id),
        eq(schema.teamMembers.userId, org.subject.userId),
      ),
    )
    .where(
      and(
        eq(schema.teams.organizationId, org.id),
        query.includeArchived ? undefined : isNull(schema.teams.archivedAt),
        query.mine ? sql`${schema.teamMembers.userId} IS NOT NULL` : undefined,
      ),
    )
    .orderBy(sql`lower(${schema.teams.name})`, asc(schema.teams.id));
  return rows.filter((r) =>
    allowed(org, 'read', { kind: 'team', team: teamCtxOf(r.team, r.myRole) }),
  );
}

export async function listTeams(
  ctx: AppContext,
  org: OrgContext,
  query: { includeArchived: boolean; mine: boolean },
): Promise<Team[]> {
  return toTeamDtos(ctx.db, org.id, await listVisibleTeams(ctx, org, query));
}

export async function getTeam(ctx: AppContext, org: OrgContext, teamId: string): Promise<Team> {
  const { team, ctx: teamCtx } = await loadTeam(ctx.db, org, teamId);
  authorize(org, 'read', { kind: 'team', team: teamCtx }, 'Team');
  const [dto] = await toTeamDtos(ctx.db, org.id, [{ team, myRole: teamCtx.teamRole }]);
  return dto!;
}

export async function createTeam(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: {
    name: string;
    key: string;
    description?: string | null;
    icon?: string | null;
    color?: string | null;
    visibility: Visibility;
  },
): Promise<Team> {
  authorize(org, 'create', { kind: 'teamCollection' }, 'Team');
  const creatorId = org.subject.userId;
  try {
    const team = await inTransaction(ctx, async (tx, hooks) => {
      await lockQuotaScope(tx, 'teams', org.id);
      await assertQuota(
        tx,
        schema.teams,
        eq(schema.teams.organizationId, org.id),
        QUOTAS.teamsPerOrg,
        'teams per organization',
      );
      const [row] = await tx
        .insert(schema.teams)
        .values({
          organizationId: org.id,
          name: input.name,
          key: input.key,
          description: blankToNull(input.description),
          icon: input.icon ?? null,
          color: input.color ?? null,
          visibility: input.visibility,
          createdById: creatorId,
        })
        .returning();
      const created = row!;
      await tx
        .insert(schema.teamMembers)
        .values({ teamId: created.id, userId: creatorId, organizationId: org.id, role: 'lead' });
      await createDefaultWorkflow(tx, org.id, created.id);
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'team',
        entityId: created.id,
        action: 'created',
        teamId: created.id,
      });
      await emit(tx, 'team.created', {
        organizationId: org.id,
        aggregateType: 'team',
        aggregateId: created.id,
        actor,
        payload: { team: teamSnapshot(created) },
      });
      hooks.afterCommit(async () => {
        // A brand-new team is only known to its creator (and admins, who refetch on navigation);
        // publishing to the org room would leak private team names to guests.
        await ctx.realtime.publish([userRoom(creatorId)], {
          type: 'team.created',
          orgId: org.id,
          actorId: creatorId,
          data: { team: teamSnapshot(created) },
        });
        await ctx.realtime.control({ type: 'revalidate', userId: creatorId, orgId: org.id });
      });
      return created;
    });
    const [dto] = await toTeamDtos(ctx.db, org.id, [{ team, myRole: 'lead' }]);
    return dto!;
  } catch (err) {
    throw mapTeamConflict(err);
  }
}

/** Org members who lose read access when a team becomes private (not on the team, not admins). */
async function usersLosingAccess(db: Executor, orgId: string, teamId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: schema.memberships.userId })
    .from(schema.memberships)
    .leftJoin(
      schema.teamMembers,
      and(
        eq(schema.teamMembers.teamId, teamId),
        eq(schema.teamMembers.userId, schema.memberships.userId),
      ),
    )
    .where(
      and(
        eq(schema.memberships.organizationId, orgId),
        inArray(schema.memberships.role, ['member', 'viewer']),
        isNull(schema.teamMembers.userId),
      ),
    );
  return rows.map((r) => r.userId);
}

export async function updateTeam(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  input: {
    name?: string;
    key?: string;
    description?: string | null;
    icon?: string | null;
    color?: string | null;
    visibility?: Visibility;
  },
  meta: RequestMeta,
): Promise<Team> {
  try {
    const { team, myRole } = await inTransaction(ctx, async (tx, hooks) => {
      const { team: current, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'update');
      authorize(org, 'update', { kind: 'team', team: teamCtx }, 'Team');
      const normalized =
        input.description !== undefined
          ? { ...input, description: blankToNull(input.description) }
          : input;
      const changes = diffFields(current, normalized, [
        'name',
        'key',
        'description',
        'icon',
        'color',
        'visibility',
      ]);
      const changedFields = Object.keys(changes);
      if (changedFields.length === 0) return { team: current, myRole: teamCtx.teamRole };

      const patch = Object.fromEntries(changedFields.map((f) => [f, changes[f]!.to]));
      const [updated] = await tx
        .update(schema.teams)
        .set(patch)
        .where(and(eq(schema.teams.id, current.id), eq(schema.teams.organizationId, org.id)))
        .returning();
      if (changes.key) {
        // Old identifiers ("OLD-42") in links, notifications and commits keep resolving.
        await tx
          .insert(schema.teamKeyAliases)
          .values({ organizationId: org.id, key: current.key, teamId: current.id })
          .onConflictDoUpdate({
            target: [schema.teamKeyAliases.organizationId, schema.teamKeyAliases.key],
            set: { teamId: current.id, createdAt: sql`now()` },
          });
      }
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'team',
        entityId: current.id,
        action: 'updated',
        changes,
        teamId: current.id,
      });
      await emit(tx, 'team.updated', {
        organizationId: org.id,
        aggregateType: 'team',
        aggregateId: current.id,
        actor,
        payload: { team: teamSnapshot(updated!), changedFields },
      });
      let revoked: string[] = [];
      if (changes.visibility) {
        await recordAudit(tx, {
          organizationId: org.id,
          actor,
          action: 'team.visibility_changed',
          targetType: 'team',
          targetId: current.id,
          metadata: { from: current.visibility, to: input.visibility },
          request: meta,
        });
        if (input.visibility === 'private')
          revoked = await usersLosingAccess(tx, org.id, current.id);
      }
      hooks.afterCommit(async () => {
        await ctx.realtime.publish([teamRoom(current.id)], {
          type: 'team.updated',
          orgId: org.id,
          actorId: org.subject.userId,
          data: { team: teamSnapshot(updated!), changedFields },
        });
        for (const userId of revoked)
          await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
      });
      return { team: updated!, myRole: teamCtx.teamRole };
    });
    const [dto] = await toTeamDtos(ctx.db, org.id, [{ team, myRole }]);
    return dto!;
  } catch (err) {
    throw mapTeamConflict(err);
  }
}

/** Archive (read-only, hidden from default lists) or restore a team. Idempotent. */
export async function setTeamArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  archived: boolean,
  meta: RequestMeta,
): Promise<Team> {
  const { team, myRole } = await inTransaction(ctx, async (tx, hooks) => {
    const { team: current, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'update');
    authorize(org, 'delete', { kind: 'team', team: teamCtx }, 'Team');
    if ((current.archivedAt !== null) === archived)
      return { team: current, myRole: teamCtx.teamRole };
    const [updated] = await tx
      .update(schema.teams)
      .set({ archivedAt: archived ? ctx.clock.now() : null })
      .where(and(eq(schema.teams.id, current.id), eq(schema.teams.organizationId, org.id)))
      .returning();
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: archived ? 'team.archived' : 'team.unarchived',
      targetType: 'team',
      targetId: current.id,
      metadata: { key: current.key, name: current.name },
      request: meta,
    });
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'team',
      entityId: current.id,
      action: archived ? 'archived' : 'unarchived',
      teamId: current.id,
    });
    await emit(tx, 'team.updated', {
      organizationId: org.id,
      aggregateType: 'team',
      aggregateId: current.id,
      actor,
      payload: { team: teamSnapshot(updated!), changedFields: ['archivedAt'] },
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([teamRoom(current.id)], {
        type: 'team.updated',
        orgId: org.id,
        actorId: org.subject.userId,
        data: {
          team: teamSnapshot(updated!),
          changedFields: ['archivedAt'],
          archivedAt: updated!.archivedAt?.toISOString() ?? null,
        },
      }),
    );
    return { team: updated!, myRole: teamCtx.teamRole };
  });
  const [dto] = await toTeamDtos(ctx.db, org.id, [{ team, myRole }]);
  return dto!;
}

// ----------------------------------------------------------------------------- membership

export async function listTeamMembers(
  ctx: AppContext,
  org: OrgContext,
  teamId: string,
  query: { cursor?: string; limit: number },
): Promise<{ data: TeamMember[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const { ctx: teamCtx } = await loadTeam(ctx.db, org, teamId);
  authorize(org, 'read', { kind: 'team', team: teamCtx }, 'Team');
  const cursor = decodeCursor(query.cursor);
  const tm = schema.teamMembers;
  const u = schema.users;
  const sortName = sql<string>`lower(${u.name})`;
  const rows = await ctx.db
    .select({
      userId: u.id,
      name: u.name,
      avatarUrl: u.avatarUrl,
      role: tm.role,
      orgRole: schema.memberships.role,
      joinedAt: tm.createdAt,
      sortName,
    })
    .from(tm)
    .innerJoin(u, eq(u.id, tm.userId))
    .innerJoin(
      schema.memberships,
      and(
        eq(schema.memberships.organizationId, tm.organizationId),
        eq(schema.memberships.userId, tm.userId),
      ),
    )
    .where(
      and(
        eq(tm.organizationId, org.id),
        eq(tm.teamId, teamId),
        cursor && typeof cursor.k === 'string'
          ? or(gt(sortName, cursor.k), and(eq(sortName, cursor.k), gt(u.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(sortName, asc(u.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => ({
      userId: r.userId,
      name: r.name,
      avatarUrl: r.avatarUrl,
      role: r.role,
      orgRole: r.orgRole,
      joinedAt: r.joinedAt.toISOString(),
    })),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortName, id: last.userId }) : null,
    },
  };
}

async function memberDto(tx: Executor, orgId: string, teamId: string, userId: string) {
  const [row] = await tx
    .select({
      userId: schema.users.id,
      name: schema.users.name,
      avatarUrl: schema.users.avatarUrl,
      role: schema.teamMembers.role,
      orgRole: schema.memberships.role,
      joinedAt: schema.teamMembers.createdAt,
    })
    .from(schema.teamMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.teamMembers.userId))
    .innerJoin(
      schema.memberships,
      and(
        eq(schema.memberships.organizationId, schema.teamMembers.organizationId),
        eq(schema.memberships.userId, schema.teamMembers.userId),
      ),
    )
    .where(
      and(
        eq(schema.teamMembers.organizationId, orgId),
        eq(schema.teamMembers.teamId, teamId),
        eq(schema.teamMembers.userId, userId),
      ),
    )
    .limit(1);
  if (!row) throw new NotFoundError('Team member');
  return { ...row, joinedAt: row.joinedAt.toISOString() } satisfies TeamMember;
}

function assertCanLead(orgRole: OrgRole): void {
  if (!canLeadTeam(orgRole))
    throw new AppError('unprocessable', 'Guests and viewers cannot lead a team', {
      reason: 'invalid_target',
    });
}

/** Side effects shared by every membership change. */
function afterMembershipChange(
  ctx: AppContext,
  org: OrgContext,
  hooks: { afterCommit(fn: () => Promise<void> | void): void },
  teamId: string,
  userId: string,
  type: 'team.member_added' | 'team.member_removed' | 'team.member_updated',
  data: Record<string, unknown>,
): void {
  hooks.afterCommit(async () => {
    await ctx.realtime.publish([teamRoom(teamId), userRoom(userId)], {
      type,
      orgId: org.id,
      actorId: org.subject.userId,
      data: { teamId, userId, ...data },
    });
    await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
  });
}

async function insertMember(
  ctx: AppContext,
  tx: Executor,
  hooks: { afterCommit(fn: () => Promise<void> | void): void },
  org: OrgContext,
  actor: EventActor,
  team: TeamRow,
  userId: string,
  role: TeamRole,
  meta: RequestMeta,
): Promise<TeamMember> {
  const inserted = await tx
    .insert(schema.teamMembers)
    .values({ teamId: team.id, userId, organizationId: org.id, role })
    .onConflictDoNothing()
    .returning({ userId: schema.teamMembers.userId });
  if (inserted.length === 0)
    throw new ConflictError('This person is already a member of the team', 'already_exists');
  const self = userId === org.subject.userId;
  await recordAudit(tx, {
    organizationId: org.id,
    actor,
    action: 'team.member_added',
    targetType: 'team',
    targetId: team.id,
    metadata: { userId, role, self },
    request: meta,
  });
  await recordActivity(tx, {
    organizationId: org.id,
    actor,
    entityType: 'team',
    entityId: team.id,
    action: self ? 'joined' : 'member_added',
    changes: { member: { from: null, to: userId } },
    teamId: team.id,
  });
  afterMembershipChange(ctx, org, hooks, team.id, userId, 'team.member_added', { role });
  return memberDto(tx, org.id, team.id, userId);
}

export async function addTeamMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  input: { userId: string; role: TeamRole },
  meta: RequestMeta,
): Promise<TeamMember> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    authorize(org, 'administer', { kind: 'team', team: teamCtx }, 'Team');
    const targetRole = await roleOf(tx, org.id, input.userId);
    if (!targetRole) throw new NotFoundError('User');
    if (input.role === 'lead') assertCanLead(targetRole);
    return insertMember(ctx, tx, hooks, org, actor, team, input.userId, input.role, meta);
  });
}

export async function joinTeam(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  meta: RequestMeta,
): Promise<TeamMember> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    authorize(org, 'join', { kind: 'team', team: teamCtx }, 'Team');
    return insertMember(ctx, tx, hooks, org, actor, team, org.subject.userId, 'member', meta);
  });
}

export async function updateTeamMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  userId: string,
  role: TeamRole,
  meta: RequestMeta,
): Promise<TeamMember> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    authorize(org, 'administer', { kind: 'team', team: teamCtx }, 'Team');
    const [membership] = await tx
      .select({ role: schema.teamMembers.role, orgRole: schema.memberships.role })
      .from(schema.teamMembers)
      .innerJoin(
        schema.memberships,
        and(
          eq(schema.memberships.organizationId, schema.teamMembers.organizationId),
          eq(schema.memberships.userId, schema.teamMembers.userId),
        ),
      )
      .where(
        and(
          eq(schema.teamMembers.organizationId, org.id),
          eq(schema.teamMembers.teamId, team.id),
          eq(schema.teamMembers.userId, userId),
        ),
      )
      .for('update', { of: schema.teamMembers })
      .limit(1);
    if (!membership) throw new NotFoundError('Team member');
    if (membership.role !== role) {
      if (role === 'lead') assertCanLead(membership.orgRole);
      await tx
        .update(schema.teamMembers)
        .set({ role })
        .where(
          and(
            eq(schema.teamMembers.organizationId, org.id),
            eq(schema.teamMembers.teamId, team.id),
            eq(schema.teamMembers.userId, userId),
          ),
        );
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'team.lead_changed',
        targetType: 'team',
        targetId: team.id,
        metadata: { userId, from: membership.role, to: role },
        request: meta,
      });
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'team',
        entityId: team.id,
        action: 'member_role_changed',
        changes: { [`member:${userId}`]: { from: membership.role, to: role } },
        teamId: team.id,
      });
      afterMembershipChange(ctx, org, hooks, team.id, userId, 'team.member_updated', { role });
    }
    return memberDto(tx, org.id, team.id, userId);
  });
}

/**
 * Remove a member (team managers) or leave (userId = caller). Leaving is allowed even from an
 * archived team: it only reduces the caller's own access.
 */
export async function removeTeamMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  teamId: string,
  userId: string,
  meta: RequestMeta,
): Promise<void> {
  const self = userId === org.subject.userId;
  await inTransaction(ctx, async (tx, hooks) => {
    const { team, ctx: teamCtx } = await lockAndLoadTeam(tx, org, teamId, 'share');
    if (self) {
      authorize(org, 'read', { kind: 'team', team: teamCtx }, 'Team');
      if (teamCtx.teamRole === null)
        throw new AppError('unprocessable', 'You are not a member of this team', {
          reason: 'invalid_target',
        });
    } else {
      authorize(org, 'administer', { kind: 'team', team: teamCtx }, 'Team');
    }
    const removed = await tx
      .delete(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.organizationId, org.id),
          eq(schema.teamMembers.teamId, team.id),
          eq(schema.teamMembers.userId, userId),
        ),
      )
      .returning({ role: schema.teamMembers.role });
    if (removed.length === 0) throw new NotFoundError('Team member');
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'team.member_removed',
      targetType: 'team',
      targetId: team.id,
      metadata: { userId, role: removed[0]!.role, self },
      request: meta,
    });
    await recordActivity(tx, {
      organizationId: org.id,
      actor,
      entityType: 'team',
      entityId: team.id,
      action: self ? 'left' : 'member_removed',
      changes: { member: { from: userId, to: null } },
      teamId: team.id,
    });
    afterMembershipChange(ctx, org, hooks, team.id, userId, 'team.member_removed', {});
  });
}
