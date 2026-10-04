import { isUniqueViolation, Prisma, type DbOrTx } from '@nexus/db';
import {
  buildPage,
  dateOnlyToUtcDate,
  keyBetween,
  utcDateToDateOnly,
  type Page,
  type ProjectHealth,
  type ProjectStatus,
} from '@nexus/shared';
import { richTextToPlainText, type RichTextDoc } from '@nexus/shared/rich-text';
import type { MilestoneDto, ProjectDto, ProjectUpdateDto } from '@nexus/shared/schemas';
import {
  accessibleTeamIds,
  assertCan,
  canDo,
  projectAttrs,
  projectVisibilityWhere,
  teamAttrs,
  TEAM_ATTR_SELECT,
} from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import {
  AlreadyExistsError,
  NotFoundError,
  ValidationError,
  VersionConflictError,
} from '../errors.js';
import { realtimeEvent, recordEvent, transact } from '../events.js';
import { readCursor } from '../pagination.js';
import {
  asJson,
  dateOnlyOrNull,
  iso,
  isoOrNull,
  userSummary,
  USER_SUMMARY_SELECT,
} from '../presenters.js';
import { diffFields, listEntityActivity, recordActivity } from './activity.js';

const PROJECT_SELECT = {
  id: true,
  name: true,
  description: true,
  icon: true,
  color: true,
  status: true,
  health: true,
  leadId: true,
  startDate: true,
  targetDate: true,
  createdAt: true,
  updatedAt: true,
  archivedAt: true,
  completedAt: true,
  canceledAt: true,
  deletedAt: true,
  sortOrder: true,
  version: true,
  createdById: true,
  lead: { select: { user: { select: USER_SUMMARY_SELECT } } },
  teams: { select: { teamId: true, team: { select: TEAM_ATTR_SELECT } } },
  members: { select: { userId: true } },
} as const;

type ProjectRow = Prisma.ProjectGetPayload<{ select: typeof PROJECT_SELECT }>;

export interface Progress {
  total: number;
  completed: number;
  started: number;
  canceled: number;
  percent: number;
}

/** Issue counts per project by state type — one grouped query for any number of projects. */
/** Issue completion per project (canceled issues are excluded from the denominator). */
export async function progressFor(
  db: DbOrTx,
  orgId: string,
  projectIds: string[],
): Promise<Map<string, Progress>> {
  const out = new Map<string, Progress>();
  if (projectIds.length === 0) return out;
  const rows = await db.$queryRaw<{ project_id: string; type: string; n: bigint }[]>(Prisma.sql`
    SELECT i.project_id, ws.type::text AS type, count(*) AS n
      FROM issues i
      JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
     WHERE i.organization_id = ${orgId}::uuid AND i.project_id = ANY (${projectIds}::uuid[]) AND i.deleted_at IS NULL
     GROUP BY i.project_id, ws.type`);
  for (const id of projectIds)
    out.set(id, { total: 0, completed: 0, started: 0, canceled: 0, percent: 0 });
  for (const r of rows) {
    const p = out.get(r.project_id) as Progress;
    const n = Number(r.n);
    p.total += n;
    if (r.type === 'COMPLETED') p.completed += n;
    else if (r.type === 'STARTED') p.started += n;
    else if (r.type === 'CANCELED') p.canceled += n;
  }
  for (const p of out.values()) {
    const denominator = p.total - p.canceled;
    p.percent = denominator > 0 ? Math.round((p.completed / denominator) * 1000) / 10 : 0;
  }
  return out;
}

function projectDto(p: ProjectRow, progress: Progress): ProjectDto {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    icon: p.icon,
    color: p.color,
    status: p.status,
    health: p.health,
    lead: userSummary(p.lead?.user),
    memberIds: p.members.map((m) => m.userId),
    teamIds: p.teams.map((t) => t.teamId),
    startDate: dateOnlyOrNull(p.startDate),
    targetDate: dateOnlyOrNull(p.targetDate),
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
    archivedAt: isoOrNull(p.archivedAt),
    completedAt: isoOrNull(p.completedAt),
    progress,
    version: p.version,
  };
}

function attrsOf(p: ProjectRow) {
  return projectAttrs({
    leadId: p.leadId,
    createdById: p.createdById,
    teams: p.teams,
    members: p.members,
  });
}

export async function loadProject(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  db: DbOrTx = deps.db,
): Promise<ProjectRow> {
  const project = await db.project.findFirst({
    where: { id, organizationId: ctx.orgId, deletedAt: null },
    select: PROJECT_SELECT,
  });
  if (!project) throw new NotFoundError('Project');
  assertCan(ctx.principal, 'read', { kind: 'project', project: attrsOf(project) }, 'Project');
  return project;
}

export async function listProjects(
  deps: CoreDeps,
  ctx: OrgContext,
  q: {
    teamIds?: string[] | undefined;
    statuses?: ProjectStatus[] | undefined;
    includeArchived: boolean;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<ProjectDto>> {
  const teamIds = await accessibleTeamIds(deps.db, ctx.principal);
  const cursor = readCursor(q.cursor, 2);
  const rows = await deps.db.project.findMany({
    where: {
      AND: [
        projectVisibilityWhere(ctx.principal, teamIds),
        { deletedAt: null },
        q.includeArchived ? {} : { archivedAt: null },
        q.teamIds?.length ? { teams: { some: { teamId: { in: q.teamIds } } } } : {},
        q.statuses?.length ? { status: { in: q.statuses } } : {},
        cursor
          ? {
              OR: [
                { sortOrder: { gt: cursor[0] as string } },
                { sortOrder: cursor[0] as string, id: { gt: cursor[1] as string } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    take: q.limit + 1,
    select: PROJECT_SELECT,
  });
  const page = buildPage(rows, q.limit, (r) => [r.sortOrder, r.id]);
  const progress = await progressFor(
    deps.db,
    ctx.orgId,
    page.data.map((p) => p.id),
  );
  return {
    pageInfo: page.pageInfo,
    data: page.data.map((p) => projectDto(p, progress.get(p.id) as Progress)),
  };
}

export async function getProject(deps: CoreDeps, ctx: OrgContext, id: string): Promise<ProjectDto> {
  const project = await loadProject(deps, ctx, id);
  const progress = await progressFor(deps.db, ctx.orgId, [project.id]);
  return projectDto(project, progress.get(project.id) as Progress);
}

async function assertTeamsReadable(db: DbOrTx, ctx: OrgContext, teamIds: readonly string[]) {
  if (teamIds.length === 0) return;
  const teams = await db.team.findMany({
    where: { organizationId: ctx.orgId, id: { in: [...new Set(teamIds)] } },
    select: TEAM_ATTR_SELECT,
  });
  if (
    teams.length !== new Set(teamIds).size ||
    teams.some((t) => !canDo(ctx.principal, 'read', { kind: 'team', team: teamAttrs(t) }))
  ) {
    throw new ValidationError('Unknown team', [
      { path: ['teamIds'], message: 'One or more teams do not exist' },
    ]);
  }
}

async function assertMembers(db: DbOrTx, orgId: string, userIds: readonly string[], field: string) {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  const count = await db.membership.count({
    where: { organizationId: orgId, userId: { in: unique } },
  });
  if (count !== unique.length)
    throw new ValidationError('Unknown member', [
      { path: [field], message: 'One or more people are not members of this organization' },
    ]);
}

function lifecycleForStatus(
  status: ProjectStatus,
  now: Date,
): { completedAt: Date | null; canceledAt: Date | null } {
  return {
    completedAt: status === 'COMPLETED' ? now : null,
    canceledAt: status === 'CANCELED' ? now : null,
  };
}

export async function createProject(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    description?: RichTextDoc | undefined;
    icon?: string | null | undefined;
    color?: string | undefined;
    status: ProjectStatus;
    leadId?: string | null | undefined;
    memberIds: string[];
    teamIds: string[];
    startDate?: string | null | undefined;
    targetDate?: string | null | undefined;
  },
): Promise<ProjectDto> {
  assertCan(ctx.principal, 'create', { kind: 'project' }, 'Project');
  const id = await transact(deps.db, async (tx, uow) => {
    await assertTeamsReadable(tx, ctx, input.teamIds);
    await assertMembers(
      tx,
      ctx.orgId,
      [...input.memberIds, ...(input.leadId ? [input.leadId] : [])],
      'memberIds',
    );
    const last = await tx.project.findFirst({
      where: { organizationId: ctx.orgId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    const project = await tx.project.create({
      data: {
        organizationId: ctx.orgId,
        name: input.name,
        ...(input.description
          ? {
              description: asJson(input.description),
              descriptionText: richTextToPlainText(input.description),
            }
          : {}),
        icon: input.icon ?? null,
        ...(input.color ? { color: input.color } : {}),
        status: input.status,
        leadId: input.leadId ?? null,
        startDate: input.startDate ? dateOnlyToUtcDate(input.startDate) : null,
        targetDate: input.targetDate ? dateOnlyToUtcDate(input.targetDate) : null,
        sortOrder: keyBetween(last?.sortOrder ?? null, null),
        createdById: ctx.principal.userId,
        ...lifecycleForStatus(input.status, deps.now()),
      },
      select: { id: true },
    });
    if (input.teamIds.length)
      await tx.projectTeam.createMany({
        data: [...new Set(input.teamIds)].map((teamId) => ({
          organizationId: ctx.orgId,
          projectId: project.id,
          teamId,
        })),
      });
    if (input.memberIds.length)
      await tx.projectMember.createMany({
        data: [...new Set(input.memberIds)].map((userId) => ({
          organizationId: ctx.orgId,
          projectId: project.id,
          userId,
        })),
      });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'project',
      entityId: project.id,
      action: 'project.created',
      metadata: { name: input.name },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'project.created',
      entityType: 'project',
      entityId: project.id,
      payload: { name: input.name, teamIds: input.teamIds },
    });
    const event = realtimeEvent(
      'project.created',
      ctx.orgId,
      ctx.actor.userId,
      { projectId: project.id },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`org:${ctx.orgId}`, event));
    return project.id;
  });
  return getProject(deps, ctx, id);
}

export async function updateProject(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    description?: RichTextDoc | undefined;
    icon?: string | null | undefined;
    color?: string | undefined;
    status?: ProjectStatus | undefined;
    health?: ProjectHealth | null | undefined;
    leadId?: string | null | undefined;
    teamIds?: string[] | undefined;
    startDate?: string | null | undefined;
    targetDate?: string | null | undefined;
    expectedVersion?: number | undefined;
  },
): Promise<ProjectDto> {
  const project = await loadProject(deps, ctx, id);
  const attrs = attrsOf(project);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrs }, 'Project');
  // Changing who leads or which teams see the project changes access: administrative.
  if (input.leadId !== undefined || input.teamIds !== undefined)
    assertCan(ctx.principal, 'administer', { kind: 'project', project: attrs }, 'Project');
  if (input.expectedVersion !== undefined && input.expectedVersion !== project.version)
    throw new VersionConflictError(project.version);
  const start = input.startDate !== undefined ? input.startDate : dateOnlyOrNull(project.startDate);
  const target =
    input.targetDate !== undefined ? input.targetDate : dateOnlyOrNull(project.targetDate);
  if (start && target && start > target)
    throw new ValidationError('Target date must not precede the start date', [
      { path: ['targetDate'], message: 'Before start date' },
    ]);

  await transact(deps.db, async (tx, uow) => {
    if (input.teamIds) await assertTeamsReadable(tx, ctx, input.teamIds);
    if (input.leadId) await assertMembers(tx, ctx.orgId, [input.leadId], 'leadId');
    const data: Prisma.ProjectUncheckedUpdateManyInput = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? {
            description: asJson(input.description),
            descriptionText: richTextToPlainText(input.description),
          }
        : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.health !== undefined ? { health: input.health } : {}),
      ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
      ...(input.startDate !== undefined
        ? { startDate: input.startDate ? dateOnlyToUtcDate(input.startDate) : null }
        : {}),
      ...(input.targetDate !== undefined
        ? { targetDate: input.targetDate ? dateOnlyToUtcDate(input.targetDate) : null }
        : {}),
      ...(input.status !== undefined && input.status !== project.status
        ? { status: input.status, ...lifecycleForStatus(input.status, deps.now()) }
        : {}),
      version: { increment: 1 },
    };
    const res = await tx.project.updateMany({
      where: { id, version: project.version, deletedAt: null },
      data,
    });
    if (res.count !== 1) {
      const current = await tx.project.findUnique({ where: { id }, select: { version: true } });
      throw new VersionConflictError(current?.version ?? project.version + 1);
    }
    if (input.teamIds) {
      await tx.projectTeam.deleteMany({ where: { projectId: id } });
      if (input.teamIds.length)
        await tx.projectTeam.createMany({
          data: [...new Set(input.teamIds)].map((teamId) => ({
            organizationId: ctx.orgId,
            projectId: id,
            teamId,
          })),
        });
    }
    const before = {
      name: project.name,
      status: project.status,
      health: project.health,
      leadId: project.leadId,
      startDate: dateOnlyOrNull(project.startDate),
      targetDate: dateOnlyOrNull(project.targetDate),
      teamIds: project.teams.map((t) => t.teamId).sort(),
    };
    const changes = diffFields(
      before,
      { ...input, ...(input.teamIds ? { teamIds: [...input.teamIds].sort() } : {}) },
      ['name', 'status', 'health', 'leadId', 'startDate', 'targetDate', 'teamIds'],
    );
    if (input.description !== undefined) changes['description'] = { from: null, to: null };
    if (Object.keys(changes).length) {
      await recordActivity(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        entityType: 'project',
        entityId: id,
        action: 'project.updated',
        changes,
      });
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'project.updated',
        entityType: 'project',
        entityId: id,
        payload: { changes },
      });
    }
    const event = realtimeEvent(
      'project.updated',
      ctx.orgId,
      ctx.actor.userId,
      { projectId: id, changedFields: Object.keys(changes) },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all([
        deps.realtime.publish(`project:${id}`, event),
        deps.realtime.publish(`org:${ctx.orgId}`, event),
      ]).then(() => undefined),
    );
  });
  if (input.teamIds || input.leadId !== undefined)
    await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds: 'all' });
  return getProject(deps, ctx, id);
}

export async function setProjectMembers(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  memberIds: string[],
): Promise<ProjectDto> {
  const project = await loadProject(deps, ctx, id);
  assertCan(ctx.principal, 'administer', { kind: 'project', project: attrsOf(project) }, 'Project');
  await transact(deps.db, async (tx) => {
    await assertMembers(tx, ctx.orgId, memberIds, 'memberIds');
    await tx.projectMember.deleteMany({ where: { projectId: id } });
    if (memberIds.length)
      await tx.projectMember.createMany({
        data: [...new Set(memberIds)].map((userId) => ({
          organizationId: ctx.orgId,
          projectId: id,
          userId,
        })),
      });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'project',
      entityId: id,
      action: 'project.members_changed',
      changes: { members: { from: project.members.map((m) => m.userId), to: memberIds } },
    });
  });
  await deps.realtime.control({
    type: 'authz.changed',
    orgId: ctx.orgId,
    userIds: [...new Set([...memberIds, ...project.members.map((m) => m.userId)])],
  });
  return getProject(deps, ctx, id);
}

export async function setProjectArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  archived: boolean,
): Promise<ProjectDto> {
  const project = await loadProject(deps, ctx, id);
  assertCan(ctx.principal, 'administer', { kind: 'project', project: attrsOf(project) }, 'Project');
  await transact(deps.db, async (tx) => {
    await tx.project.update({
      where: { id },
      data: { archivedAt: archived ? deps.now() : null, version: { increment: 1 } },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'project',
      entityId: id,
      action: archived ? 'project.archived' : 'project.unarchived',
    });
  });
  return getProject(deps, ctx, id);
}

/** Soft delete (trash). Issues keep their project reference until the purge job runs. */
export async function deleteProject(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const project = await loadProject(deps, ctx, id);
  assertCan(ctx.principal, 'delete', { kind: 'project', project: attrsOf(project) }, 'Project');
  await transact(deps.db, async (tx, uow) => {
    const res = await tx.project.updateMany({
      where: { id, deletedAt: null },
      data: { deletedAt: deps.now(), version: { increment: 1 } },
    });
    if (res.count === 0) return;
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'project',
      entityId: id,
      action: 'project.deleted',
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'project.deleted',
      entityType: 'project',
      entityId: id,
      payload: { name: project.name },
    });
    const event = realtimeEvent(
      'project.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { projectId: id },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all([
        deps.realtime.publish(`project:${id}`, event),
        deps.realtime.publish(`org:${ctx.orgId}`, event),
      ]).then(() => undefined),
    );
  });
}

export async function restoreProject(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<ProjectDto> {
  const project = await deps.db.project.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: PROJECT_SELECT,
  });
  if (!project) throw new NotFoundError('Project');
  assertCan(ctx.principal, 'delete', { kind: 'project', project: attrsOf(project) }, 'Project');
  await deps.db.project.update({
    where: { id },
    data: { deletedAt: null, version: { increment: 1 } },
  });
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'project',
    entityId: id,
    action: 'project.restored',
  });
  return getProject(deps, ctx, id);
}

export async function projectActivity(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  q: { limit: number; cursor?: string | undefined },
) {
  await loadProject(deps, ctx, id);
  return listEntityActivity(deps, ctx.orgId, id, q);
}

// ---------------------------------------------------------------------------
// Milestones
// ---------------------------------------------------------------------------

async function milestonesWithProgress(db: DbOrTx, projectId: string): Promise<MilestoneDto[]> {
  const rows = await db.milestone.findMany({
    where: { projectId },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
  const counts = await db.$queryRaw<
    { milestone_id: string; total: bigint; completed: bigint }[]
  >(Prisma.sql`
    SELECT i.milestone_id, count(*) AS total, count(*) FILTER (WHERE ws.type = 'COMPLETED') AS completed
      FROM issues i JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
     WHERE i.project_id = ${projectId}::uuid AND i.milestone_id IS NOT NULL AND i.deleted_at IS NULL
     GROUP BY i.milestone_id`);
  const byId = new Map(counts.map((c) => [c.milestone_id, c]));
  return rows.map((m) => ({
    id: m.id,
    projectId: m.projectId,
    name: m.name,
    description: m.description,
    targetDate: dateOnlyOrNull(m.targetDate),
    sortOrder: m.sortOrder,
    progress: {
      total: Number(byId.get(m.id)?.total ?? 0),
      completed: Number(byId.get(m.id)?.completed ?? 0),
    },
  }));
}

export async function listMilestones(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
): Promise<MilestoneDto[]> {
  await loadProject(deps, ctx, projectId);
  return milestonesWithProgress(deps.db, projectId);
}

export async function createMilestone(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
  input: { name: string; description?: string | undefined; targetDate?: string | null | undefined },
): Promise<MilestoneDto[]> {
  const project = await loadProject(deps, ctx, projectId);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrsOf(project) }, 'Project');
  const last = await deps.db.milestone.findFirst({
    where: { projectId },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  await deps.db.milestone.create({
    data: {
      organizationId: ctx.orgId,
      projectId,
      name: input.name,
      description: input.description ?? null,
      targetDate: input.targetDate ? dateOnlyToUtcDate(input.targetDate) : null,
      sortOrder: keyBetween(last?.sortOrder ?? null, null),
    },
  });
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'project',
    entityId: projectId,
    action: 'milestone.created',
    metadata: { name: input.name },
  });
  return milestonesWithProgress(deps.db, projectId);
}

async function loadMilestone(deps: CoreDeps, ctx: OrgContext, id: string) {
  const m = await deps.db.milestone.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: { id: true, projectId: true },
  });
  if (!m) throw new NotFoundError('Milestone');
  const project = await loadProject(deps, ctx, m.projectId);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrsOf(project) }, 'Project');
  return m;
}

export async function updateMilestone(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    description?: string | null | undefined;
    targetDate?: string | null | undefined;
    sortOrder?: string | undefined;
  },
): Promise<MilestoneDto[]> {
  const m = await loadMilestone(deps, ctx, id);
  await deps.db.milestone.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.targetDate !== undefined
        ? { targetDate: input.targetDate ? dateOnlyToUtcDate(input.targetDate) : null }
        : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
  return milestonesWithProgress(deps.db, m.projectId);
}

export async function deleteMilestone(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const m = await loadMilestone(deps, ctx, id);
  await deps.db.milestone.delete({ where: { id } });
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'project',
    entityId: m.projectId,
    action: 'milestone.deleted',
  });
}

// ---------------------------------------------------------------------------
// Dependencies
// ---------------------------------------------------------------------------

export async function listProjectDependencies(deps: CoreDeps, ctx: OrgContext, projectId: string) {
  await loadProject(deps, ctx, projectId);
  const teamIds = await accessibleTeamIds(deps.db, ctx.principal);
  const rows = await deps.db.projectDependency.findMany({
    where: {
      projectId,
      dependsOn: { AND: [projectVisibilityWhere(ctx.principal, teamIds), { deletedAt: null }] },
    },
    select: {
      id: true,
      projectId: true,
      dependsOnProjectId: true,
      createdAt: true,
      dependsOn: { select: { name: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    projectId: r.projectId,
    dependsOnProjectId: r.dependsOnProjectId,
    dependsOnProjectName: r.dependsOn.name,
    createdAt: iso(r.createdAt),
  }));
}

export async function addProjectDependency(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
  dependsOnProjectId: string,
) {
  const project = await loadProject(deps, ctx, projectId);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrsOf(project) }, 'Project');
  await loadProject(deps, ctx, dependsOnProjectId);
  if (projectId === dependsOnProjectId)
    throw new ValidationError('A project cannot depend on itself', [
      { path: ['dependsOnProjectId'], message: 'Same project' },
    ]);
  const cycle = await deps.db.$queryRaw<{ found: boolean }[]>(Prisma.sql`
    WITH RECURSIVE chain(id, depth) AS (
      SELECT depends_on_project_id, 1 FROM project_dependencies WHERE project_id = ${dependsOnProjectId}::uuid
      UNION
      SELECT d.depends_on_project_id, c.depth + 1 FROM project_dependencies d JOIN chain c ON d.project_id = c.id WHERE c.depth < 50
    ) SELECT EXISTS (SELECT 1 FROM chain WHERE id = ${projectId}::uuid) AS found`);
  if (cycle[0]?.found)
    throw new ValidationError('This would create a dependency cycle', [
      { path: ['dependsOnProjectId'], message: 'Cycle detected' },
    ]);
  try {
    await deps.db.projectDependency.create({
      data: {
        organizationId: ctx.orgId,
        projectId,
        dependsOnProjectId,
        createdById: ctx.principal.userId,
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new AlreadyExistsError('This dependency already exists');
    throw err;
  }
  await recordActivity(deps.db, {
    orgId: ctx.orgId,
    actor: ctx.actor,
    entityType: 'project',
    entityId: projectId,
    action: 'project.dependency_added',
    metadata: { dependsOnProjectId },
  });
  return listProjectDependencies(deps, ctx, projectId);
}

export async function removeProjectDependency(
  deps: CoreDeps,
  ctx: OrgContext,
  dependencyId: string,
): Promise<void> {
  const dep = await deps.db.projectDependency.findFirst({
    where: { id: dependencyId, organizationId: ctx.orgId },
    select: { projectId: true },
  });
  if (!dep) throw new NotFoundError('Dependency');
  const project = await loadProject(deps, ctx, dep.projectId);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrsOf(project) }, 'Project');
  await deps.db.projectDependency.delete({ where: { id: dependencyId } });
}

// ---------------------------------------------------------------------------
// Project updates (status posts)
// ---------------------------------------------------------------------------

const UPDATE_SELECT = {
  id: true,
  projectId: true,
  body: true,
  health: true,
  createdAt: true,
  editedAt: true,
  authorId: true,
  author: { select: USER_SUMMARY_SELECT },
} as const;

function updateDto(
  u: Prisma.ProjectUpdateGetPayload<{ select: typeof UPDATE_SELECT }>,
): ProjectUpdateDto {
  return {
    id: u.id,
    projectId: u.projectId,
    author: userSummary(u.author),
    body: u.body,
    health: u.health,
    createdAt: iso(u.createdAt),
    editedAt: isoOrNull(u.editedAt),
  };
}

export async function listProjectUpdates(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
): Promise<ProjectUpdateDto[]> {
  await loadProject(deps, ctx, projectId);
  const rows = await deps.db.projectUpdate.findMany({
    where: { projectId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: UPDATE_SELECT,
  });
  return rows.map(updateDto);
}

export async function postProjectUpdate(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
  input: { body: RichTextDoc; health: ProjectHealth },
): Promise<ProjectUpdateDto> {
  const project = await loadProject(deps, ctx, projectId);
  assertCan(ctx.principal, 'update', { kind: 'project', project: attrsOf(project) }, 'Project');
  const row = await transact(deps.db, async (tx, uow) => {
    const u = await tx.projectUpdate.create({
      data: {
        organizationId: ctx.orgId,
        projectId,
        authorId: ctx.principal.userId,
        body: asJson(input.body),
        bodyText: richTextToPlainText(input.body),
        health: input.health,
      },
      select: UPDATE_SELECT,
    });
    await tx.project.update({
      where: { id: projectId },
      data: { health: input.health, version: { increment: 1 } },
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'project',
      entityId: projectId,
      action: 'project.update_posted',
      metadata: { health: input.health },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'project.update_posted',
      entityType: 'project',
      entityId: projectId,
      payload: {
        updateId: u.id,
        projectName: project.name,
        health: input.health,
        recipients: [
          ...new Set([
            ...(project.leadId ? [project.leadId] : []),
            ...project.members.map((m) => m.userId),
          ]),
        ],
        excerpt: richTextToPlainText(input.body).slice(0, 280),
      },
    });
    const event = realtimeEvent(
      'project.update_posted',
      ctx.orgId,
      ctx.actor.userId,
      { projectId, update: updateDto(u) },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`project:${projectId}`, event));
    return u;
  });
  return updateDto(row);
}

export async function deleteProjectUpdate(
  deps: CoreDeps,
  ctx: OrgContext,
  updateId: string,
): Promise<void> {
  const u = await deps.db.projectUpdate.findFirst({
    where: { id: updateId, organizationId: ctx.orgId, deletedAt: null },
    select: { projectId: true, authorId: true },
  });
  if (!u) throw new NotFoundError('Project update');
  const project = await loadProject(deps, ctx, u.projectId);
  if (u.authorId !== ctx.principal.userId)
    assertCan(
      ctx.principal,
      'administer',
      { kind: 'project', project: attrsOf(project) },
      'Project update',
    );
  await deps.db.projectUpdate.update({ where: { id: updateId }, data: { deletedAt: deps.now() } });
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export async function projectAnalytics(
  deps: CoreDeps,
  ctx: OrgContext,
  projectId: string,
  days = 30,
) {
  const project = await loadProject(deps, ctx, projectId);
  const since = new Date(deps.now().getTime() - days * 86_400_000);
  const [series, byAssignee, byState] = await Promise.all([
    deps.db.$queryRaw<{ day: Date; scope: bigint; completed: bigint }[]>(Prisma.sql`
      SELECT d.day::date AS day,
             -- Canceled work leaves the scope (matching progress, which excludes it).
             count(i.id) FILTER (WHERE i.created_at < d.day + interval '1 day'
                                   AND (i.canceled_at IS NULL OR i.canceled_at >= d.day + interval '1 day')) AS scope,
             count(i.id) FILTER (WHERE i.completed_at < d.day + interval '1 day') AS completed
        FROM generate_series(${since}::date, ${deps.now()}::date, interval '1 day') AS d(day)
        LEFT JOIN issues i ON i.project_id = ${projectId}::uuid AND i.deleted_at IS NULL
       GROUP BY d.day ORDER BY d.day`),
    deps.db.$queryRaw<
      { user_id: string | null; name: string | null; total: bigint; completed: bigint }[]
    >(Prisma.sql`
      SELECT i.assignee_id AS user_id, u.name, count(*) AS total, count(*) FILTER (WHERE ws.type = 'COMPLETED') AS completed
        FROM issues i
        JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
        LEFT JOIN users u ON u.id = i.assignee_id
       WHERE i.project_id = ${projectId}::uuid AND i.deleted_at IS NULL
       GROUP BY i.assignee_id, u.name ORDER BY total DESC LIMIT 20`),
    progressFor(deps.db, ctx.orgId, [projectId]),
  ]);
  return {
    projectId: project.id,
    burnup: series.map((s) => ({
      date: utcDateToDateOnly(new Date(s.day)),
      scope: Number(s.scope),
      completed: Number(s.completed),
    })),
    byAssignee: byAssignee.map((r) => ({
      userId: r.user_id,
      name: r.name ?? 'Unassigned',
      total: Number(r.total),
      completed: Number(r.completed),
    })),
    progress: byState.get(projectId),
  };
}
