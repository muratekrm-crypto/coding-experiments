import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { TeamRole } from '@nexus/shared';
import { requiredScope, scopeAllows } from '@nexus/shared/authz';
import { projectsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import {
  assertMembers,
  authorize,
  loadTeam,
  readableTeamIds,
  type TeamRow,
} from '../../authz/resources';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors';
import {
  emitProjectUpdated,
  loadForRead,
  loadForWrite,
  publishProject,
  recordProjectActivity,
  revalidateUsers,
  unique,
} from './common';
import {
  affectsNonTeamMembers,
  readersWithChangedAccess,
  type LinkedTeam,
  type Reader,
} from './reach';

const pt = schema.projectTeams;
const pm = schema.projectMembers;

type TeamRef = { id: string; name: string; key: string; icon: string | null; color: string | null };
type UserRef = { id: string; name: string; avatarUrl: string | null };

/** Linked teams the caller can read, by name. */
export async function teamsOf(
  db: Executor,
  org: OrgContext,
  readableTeams: readonly string[],
  projectId: string,
): Promise<TeamRef[]> {
  if (readableTeams.length === 0) return [];
  const t = schema.teams;
  return db
    .select({ id: t.id, name: t.name, key: t.key, icon: t.icon, color: t.color })
    .from(pt)
    .innerJoin(t, eq(t.id, pt.teamId))
    .where(
      and(
        eq(pt.organizationId, org.id),
        eq(pt.projectId, projectId),
        inArray(pt.teamId, [...readableTeams]),
      ),
    )
    .orderBy(sql`lower(${t.name})`, asc(t.id));
}

/** Explicit project members, by name. */
export async function membersOf(
  db: Executor,
  org: OrgContext,
  projectId: string,
): Promise<UserRef[]> {
  const u = schema.users;
  return db
    .select({ id: u.id, name: u.name, avatarUrl: u.avatarUrl })
    .from(pm)
    .innerJoin(u, eq(u.id, pm.userId))
    .where(and(eq(pm.organizationId, org.id), eq(pm.projectId, projectId)))
    .orderBy(sql`lower(${u.name})`, asc(u.id))
    .limit(1_000);
}

export async function listTeams(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
): Promise<TeamRef[]> {
  await loadForRead(ctx.db, org, projectId);
  return teamsOf(ctx.db, org, await readableTeamIds(ctx.db, org), projectId);
}

export async function listMembers(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
): Promise<UserRef[]> {
  await loadForRead(ctx.db, org, projectId);
  return membersOf(ctx.db, org, projectId);
}

const toLinked = (team: Pick<TeamRow, 'id' | 'visibility' | 'archivedAt'>): LinkedTeam => ({
  id: team.id,
  visibility: team.visibility,
  archived: team.archivedAt !== null,
});

async function linkedTeams(
  tx: Executor,
  org: OrgContext,
  projectId: string,
): Promise<LinkedTeam[]> {
  const t = schema.teams;
  const rows = await tx
    .select({ id: t.id, visibility: t.visibility, archivedAt: t.archivedAt })
    .from(pt)
    .innerJoin(t, eq(t.id, pt.teamId))
    .where(and(eq(pt.organizationId, org.id), eq(pt.projectId, projectId)));
  return rows.map(toLinked);
}

/**
 * Users whose read access changes when `changed` is linked/unlinked (before → after). The
 * candidates are the team's members, plus every org member when the change can affect people
 * outside the team; the shared policy then decides for each candidate.
 */
async function readersAffected(
  tx: Executor,
  org: OrgContext,
  projectId: string,
  changed: LinkedTeam,
  before: readonly LinkedTeam[],
  after: readonly LinkedTeam[],
): Promise<string[]> {
  const tm = schema.teamMembers;
  const ms = schema.memberships;
  const inTeam = await tx
    .select({ userId: tm.userId })
    .from(tm)
    .where(and(eq(tm.organizationId, org.id), eq(tm.teamId, changed.id)));
  const broad = affectsNonTeamMembers(changed, before, after);
  if (!broad && inTeam.length === 0) return [];
  const members = await tx
    .select({ userId: ms.userId, role: ms.role })
    .from(ms)
    .where(
      and(
        eq(ms.organizationId, org.id),
        broad
          ? undefined
          : inArray(
              ms.userId,
              inTeam.map((r) => r.userId),
            ),
      ),
    );
  if (members.length === 0) return [];
  const userIds = members.map((r) => r.userId);
  const teamIds = unique([...before, ...after].map((t) => t.id));
  const [teamRoles, projectMembers] = await Promise.all([
    tx
      .select({ userId: tm.userId, teamId: tm.teamId, role: tm.role })
      .from(tm)
      .where(
        and(
          eq(tm.organizationId, org.id),
          inArray(tm.teamId, teamIds),
          inArray(tm.userId, userIds),
        ),
      ),
    tx
      .select({ userId: pm.userId })
      .from(pm)
      .where(and(eq(pm.organizationId, org.id), eq(pm.projectId, projectId))),
  ]);
  const rolesByUser = new Map<string, Map<string, TeamRole>>();
  for (const r of teamRoles) {
    const m = rolesByUser.get(r.userId) ?? new Map<string, TeamRole>();
    m.set(r.teamId, r.role);
    rolesByUser.set(r.userId, m);
  }
  const explicit = new Set(projectMembers.map((r) => r.userId));
  const readers: Reader[] = members.map((r) => ({
    userId: r.userId,
    role: r.role,
    isProjectMember: explicit.has(r.userId),
    teamRoles: rolesByUser.get(r.userId) ?? new Map(),
  }));
  return readersWithChangedAccess(readers, before, after);
}

/** Load a team the caller can read (404 otherwise, including other organizations' teams). */
export async function readableTeam(
  tx: Executor,
  org: OrgContext,
  teamId: string,
): Promise<TeamRow> {
  const { team, ctx } = await loadTeam(tx, org, teamId);
  authorize(org, 'read', { kind: 'team', team: ctx }, 'Team');
  return team;
}

export async function addTeam(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  teamId: string,
): Promise<TeamRef[]> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    const team = await readableTeam(tx, org, teamId);
    if (team.archivedAt)
      throw new AppError('unprocessable', 'Archived teams cannot be linked to projects', {
        reason: 'archived',
      });
    const before = await linkedTeams(tx, org, projectId);
    if (before.some((t) => t.id === teamId)) return; // already linked: idempotent
    if (before.length >= projectsContract.PROJECT_TEAMS_MAX)
      throw new AppError(
        'unprocessable',
        `A project can belong to at most ${projectsContract.PROJECT_TEAMS_MAX} teams`,
        { reason: 'limit' },
      );
    const inserted = await tx
      .insert(pt)
      .values({ projectId, teamId, organizationId: org.id })
      .onConflictDoNothing()
      .returning({ teamId: pt.teamId });
    if (inserted.length === 0) return; // already linked: idempotent
    const changed = toLinked(team);
    const affected = await readersAffected(tx, org, projectId, changed, before, [
      ...before,
      changed,
    ]);
    await recordProjectActivity(tx, org, actor, projectId, 'team_added', {
      team: { from: null, to: team.name },
    });
    await emitProjectUpdated(tx, org, actor, project, ['teamIds']);
    publishProject(ctx, hooks, org, actor, projectId, 'project.teams_changed', { projectId });
    revalidateUsers(ctx, hooks, org, affected);
  });
  return teamsOf(ctx.db, org, await readableTeamIds(ctx.db, org), projectId);
}

export async function removeTeam(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  teamId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    const team = await readableTeam(tx, org, teamId);
    const before = await linkedTeams(tx, org, projectId);
    // A project without teams is visible to the whole workspace: removing the only team, when
    // that team is private, would publish a private project instead of narrowing access.
    if (team.visibility === 'private' && before.length === 1 && before[0]!.id === teamId)
      throw new AppError(
        'unprocessable',
        'This private team is the project’s only team; removing it would make the project visible to the whole workspace. Link another team first.',
        { reason: 'visibility_widening' },
      );
    const removed = await tx
      .delete(pt)
      .where(and(eq(pt.organizationId, org.id), eq(pt.projectId, projectId), eq(pt.teamId, teamId)))
      .returning({ teamId: pt.teamId });
    if (removed.length === 0) throw new NotFoundError('Team');
    const changed = toLinked(team);
    const affected = await readersAffected(
      tx,
      org,
      projectId,
      changed,
      before,
      before.filter((t) => t.id !== teamId),
    );
    await recordProjectActivity(tx, org, actor, projectId, 'team_removed', {
      team: { from: team.name, to: null },
    });
    await emitProjectUpdated(tx, org, actor, project, ['teamIds']);
    publishProject(ctx, hooks, org, actor, projectId, 'project.teams_changed', { projectId });
    revalidateUsers(ctx, hooks, org, affected);
  });
}

export async function addMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  userId: string,
): Promise<UserRef[]> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    await assertMembers(tx, org.id, [userId]);
    const inserted = await tx
      .insert(pm)
      .values({ projectId, userId, organizationId: org.id })
      .onConflictDoNothing()
      .returning({ userId: pm.userId });
    if (inserted.length === 0) return; // already a member: idempotent
    await recordProjectActivity(tx, org, actor, projectId, 'member_added', {
      member: { from: null, to: userId },
    });
    await emitProjectUpdated(tx, org, actor, project, ['memberIds']);
    publishProject(ctx, hooks, org, actor, projectId, 'project.members_changed', { projectId });
    revalidateUsers(ctx, hooks, org, [userId]);
  });
  return membersOf(ctx.db, org, projectId);
}

/** Remove a member. Anyone who can read the project may remove themselves (leave). */
export async function removeMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  userId: string,
): Promise<void> {
  const self = userId === org.subject.userId;
  // Leaving needs only read access to the project, but it is still a write: an API key must
  // carry the projects write scope, exactly as for removing someone else.
  const scopes = org.subject.scopes;
  if (self && scopes && !scopeAllows(scopes, requiredScope('update', 'project')))
    throw new ForbiddenError('The API key does not have the required scope');
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId, self ? 'read' : 'update', {
      allowArchived: self,
    });
    // Invariant: the lead is always an explicit member (keeps their access to the project).
    if (project.leadId === userId)
      throw new AppError(
        'unprocessable',
        'The project lead cannot be removed; change the lead first',
        {
          reason: 'is_lead',
        },
      );
    const removed = await tx
      .delete(pm)
      .where(and(eq(pm.organizationId, org.id), eq(pm.projectId, projectId), eq(pm.userId, userId)))
      .returning({ userId: pm.userId });
    if (removed.length === 0) throw new NotFoundError('Member');
    await recordProjectActivity(
      tx,
      org,
      actor,
      projectId,
      self ? 'member_left' : 'member_removed',
      {
        member: { from: userId, to: null },
      },
    );
    await emitProjectUpdated(tx, org, actor, project, ['memberIds']);
    publishProject(ctx, hooks, org, actor, projectId, 'project.members_changed', { projectId });
    revalidateUsers(ctx, hooks, org, [userId]);
  });
}
