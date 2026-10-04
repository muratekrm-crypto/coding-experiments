import { and, asc, desc, eq, ilike, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import {
  compareDateOnly,
  decodeCursor,
  encodeCursor,
  extractPlainText,
  isUuid,
  LIMITS,
  type ProjectStatus,
  type RichTextDoc,
} from '@nexus/shared';
import type { projectsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { diffFields } from '../../events/activity';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import {
  allowed,
  assertMembers,
  authorize,
  loadProject,
  readableProjectCondition,
  readableTeamIds,
  type ProjectAccess,
} from '../../authz/resources';
import { AppError, ValidationError } from '../../lib/errors';
import { escapeLike } from '../organizations/service';
import {
  emitProjectUpdated,
  iso,
  LISTED_PROJECT_FIELDS,
  loadForRead,
  loadForWrite,
  olderThan,
  progressBy,
  progressOr,
  projectReaderRooms,
  publishProject,
  realtimeSnapshot,
  recordProjectActivity,
  revalidateUsers,
  timestampCursor,
  timestampKey,
  unique,
  type ProjectRow,
} from './common';
import { dependenciesOf } from './dependencies';
import { membersOf, readableTeam, teamsOf } from './membership';
import { milestonesOf } from './milestones';

type Project = projectsContract.Project;
type ProjectDetail = projectsContract.ProjectDetail;
type ListQuery = projectsContract.ListProjectsQuery;
type Lead = { id: string; name: string; avatarUrl: string | null } | null;

const p = schema.projects;
const u = schema.users;

/** Fields whose changes are recorded in the project's activity history. */
const TRACKED_FIELDS = ['name', 'status', 'leadId', 'startDate', 'targetDate'] as const;

const leadSelect = { id: u.id, name: u.name, avatarUrl: u.avatarUrl };

function toProject(
  row: ProjectRow,
  lead: Lead,
  teamIds: string[],
  progress: Project['progress'],
): Project {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    status: row.status,
    health: row.health,
    leadId: row.leadId,
    lead: lead?.id ? lead : null,
    startDate: row.startDate,
    targetDate: row.targetDate,
    teamIds,
    progress,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: iso(row.archivedAt),
    completedAt: iso(row.completedAt),
  };
}

/** Readable linked team ids for a page of projects. */
export async function teamIdsByProject(
  db: Executor,
  org: OrgContext,
  readableTeams: readonly string[],
  projectIds: readonly string[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (projectIds.length === 0 || readableTeams.length === 0) return out;
  const pt = schema.projectTeams;
  const rows = await db
    .select({ projectId: pt.projectId, teamId: pt.teamId })
    .from(pt)
    .where(
      and(
        eq(pt.organizationId, org.id),
        inArray(pt.projectId, [...projectIds]),
        inArray(pt.teamId, [...readableTeams]),
      ),
    )
    .orderBy(asc(pt.teamId));
  for (const r of rows) out.set(r.projectId, [...(out.get(r.projectId) ?? []), r.teamId]);
  return out;
}

// ------------------------------------------------------------------------------------ list

interface Ordering {
  key: SQL<string>;
  orderBy: SQL[];
  after: (cursor: { k: string; id: string }) => SQL;
  cursor: (raw: string | undefined) => { k: string; id: string } | null;
}

function orderingFor(sort: ListQuery['sort']): Ordering {
  if (sort === 'name') {
    const key = sql<string>`lower(${p.name})`;
    return {
      key,
      orderBy: [asc(key), asc(p.id)],
      after: (c) => sql`(lower(${p.name}), ${p.id}) > (${c.k}, ${c.id}::uuid)`,
      cursor: (raw) => {
        const c = decodeCursor(raw);
        return c && typeof c.k === 'string' && isUuid(c.id) ? { k: c.k, id: c.id } : null;
      },
    };
  }
  const column = sort === 'created' ? p.createdAt : p.updatedAt;
  return {
    key: timestampKey(column),
    orderBy: [desc(column), desc(p.id)],
    after: (c) => olderThan(column, p.id, c),
    cursor: timestampCursor,
  };
}

/** One page of project rows (with lead and per-row cursor) — shared by REST and GraphQL. */
export interface ProjectRowPage {
  rows: Array<{ project: ProjectRow; lead: Lead; cursor: string }>;
  pageInfo: { nextCursor: string | null; hasMore: boolean };
  /** The caller's readable team ids (computed for the visibility filter). */
  readableTeams: string[];
}

export async function listProjectRows(
  ctx: AppContext,
  org: OrgContext,
  query: ListQuery,
): Promise<ProjectRowPage> {
  // Per-project visibility is applied in SQL; this checks org access and API key read scope.
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const readable = await readableTeamIds(ctx.db, org);
  // Filtering by a team the caller cannot see must not reveal which projects it is linked to.
  if (query.teamId && !readable.includes(query.teamId))
    return { rows: [], pageInfo: { nextCursor: null, hasMore: false }, readableTeams: readable };
  const ordering = orderingFor(query.sort);
  const cursor = ordering.cursor(query.cursor);
  const rows = await ctx.db
    .select({ project: p, lead: leadSelect, sortKey: ordering.key })
    .from(p)
    .leftJoin(u, eq(u.id, p.leadId))
    .where(
      and(
        eq(p.organizationId, org.id),
        readableProjectCondition(org, readable),
        query.includeArchived ? undefined : isNull(p.archivedAt),
        query.status && query.status.length > 0 ? inArray(p.status, query.status) : undefined,
        query.leadId ? eq(p.leadId, query.leadId) : undefined,
        query.teamId
          ? sql`EXISTS (SELECT 1 FROM ${schema.projectTeams} pt WHERE pt.project_id = ${p.id} AND pt.team_id = ${query.teamId}::uuid)`
          : undefined,
        query.q ? ilike(p.name, `%${escapeLike(query.q)}%`) : undefined,
        cursor ? ordering.after(cursor) : undefined,
      ),
    )
    .orderBy(...ordering.orderBy)
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit).map((r) => ({
    project: r.project,
    lead: r.lead,
    cursor: encodeCursor({ k: r.sortKey, id: r.project.id }),
  }));
  return {
    rows: page,
    pageInfo: { hasMore, nextCursor: hasMore ? (page.at(-1)?.cursor ?? null) : null },
    readableTeams: readable,
  };
}

export async function listProjects(
  ctx: AppContext,
  org: OrgContext,
  query: ListQuery,
): Promise<{ data: Project[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const { rows, pageInfo, readableTeams } = await listProjectRows(ctx, org, query);
  const ids = rows.map((r) => r.project.id);
  const [teamIds, progress] = await Promise.all([
    teamIdsByProject(ctx.db, org, readableTeams, ids),
    progressBy(ctx.db, org, readableTeams, 'project', ids),
  ]);
  return {
    data: rows.map((r) =>
      toProject(
        r.project,
        r.lead,
        teamIds.get(r.project.id) ?? [],
        progressOr(progress, r.project.id),
      ),
    ),
    pageInfo,
  };
}

// ---------------------------------------------------------------------------------- detail

async function detailOf(
  db: Executor,
  org: OrgContext,
  access: ProjectAccess,
): Promise<ProjectDetail> {
  const project = access.project;
  const readable = await readableTeamIds(db, org);
  const [lead, teams, members, milestones, dependencies, progress] = await Promise.all([
    project.leadId
      ? db
          .select(leadSelect)
          .from(u)
          .where(eq(u.id, project.leadId))
          .limit(1)
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
    teamsOf(db, org, readable, project.id),
    membersOf(db, org, project.id),
    milestonesOf(db, org, readable, project.id),
    dependenciesOf(db, org, readable, project.id),
    progressBy(db, org, readable, 'project', [project.id]),
  ]);
  return {
    ...toProject(
      project,
      lead,
      teams.map((t) => t.id),
      progressOr(progress, project.id),
    ),
    description: project.description,
    teams,
    members,
    milestones,
    dependencies,
    permissions: {
      canUpdate: project.archivedAt === null && allowed(org, 'update', access.resource),
      canDelete: allowed(org, 'delete', access.resource),
    },
  };
}

export async function getProject(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
): Promise<ProjectDetail> {
  return detailOf(ctx.db, org, await loadForRead(ctx.db, org, projectId));
}

// ---------------------------------------------------------------------------------- create

const descriptionText = (doc: RichTextDoc | null | undefined) =>
  extractPlainText(doc, LIMITS.descriptionTextMax);

const completedAtFor = (status: ProjectStatus, current: Date | null, now: Date) =>
  status === 'completed' ? (current ?? now) : null;

export async function createProject(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: projectsContract.CreateProjectInput,
): Promise<ProjectDetail> {
  authorize(org, 'create', { kind: 'projectCollection' }, 'Project');
  const teamIds = unique(input.teamIds);
  // The creator and the lead are always explicit members, so they keep access to the project
  // even when it belongs only to teams they are not part of.
  const memberIds = unique([
    org.subject.userId,
    ...(input.leadId ? [input.leadId] : []),
    ...input.memberIds,
  ]);
  const id = await inTransaction(ctx, async (tx, hooks) => {
    for (const teamId of teamIds) {
      const team = await readableTeam(tx, org, teamId);
      if (team.archivedAt)
        throw new AppError('unprocessable', 'Archived teams cannot be linked to projects', {
          reason: 'archived',
        });
    }
    await assertMembers(tx, org.id, memberIds);
    const now = ctx.clock.now();
    const [row] = await tx
      .insert(p)
      .values({
        organizationId: org.id,
        name: input.name,
        description: input.description ?? null,
        descriptionText: descriptionText(input.description),
        icon: input.icon ?? null,
        color: input.color ?? null,
        status: input.status,
        leadId: input.leadId ?? null,
        startDate: input.startDate ?? null,
        targetDate: input.targetDate ?? null,
        createdById: org.subject.userId,
        completedAt: completedAtFor(input.status, null, now),
      })
      .returning();
    const project = row!;
    if (teamIds.length > 0) {
      await tx
        .insert(schema.projectTeams)
        .values(
          teamIds.map((teamId) => ({ projectId: project.id, teamId, organizationId: org.id })),
        );
    }
    await tx
      .insert(schema.projectMembers)
      .values(
        memberIds.map((userId) => ({ projectId: project.id, userId, organizationId: org.id })),
      );
    await recordProjectActivity(tx, org, actor, project.id, 'created', {
      name: { from: null, to: project.name },
      status: { from: null, to: project.status },
    });
    await emit(tx, 'project.created', {
      organizationId: org.id,
      aggregateType: 'project',
      aggregateId: project.id,
      actor,
      payload: {
        project: { id: project.id, name: project.name, leadId: project.leadId, teamIds },
      },
    });
    // Nobody is subscribed to the new project's room yet: notify the rooms whose readers can
    // read it (linked teams) and the explicit members personally.
    hooks.afterCommit(() =>
      ctx.realtime.publish(
        [
          ...teamIds.map((t) => formatRoom('team', t)),
          ...memberIds.map((m) => formatRoom('user', m)),
        ],
        {
          type: 'project.created',
          orgId: org.id,
          actorId: actor.id,
          data: { project: realtimeSnapshot(project) },
        },
      ),
    );
    return project.id;
  });
  return getProject(ctx, org, id);
}

// ---------------------------------------------------------------------------------- update

export async function updateProject(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  input: projectsContract.UpdateProjectInput,
): Promise<ProjectDetail> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    const startDate = input.startDate !== undefined ? input.startDate : project.startDate;
    const targetDate = input.targetDate !== undefined ? input.targetDate : project.targetDate;
    if (startDate && targetDate && compareDateOnly(startDate, targetDate) > 0) {
      throw new ValidationError('Target date must be on or after the start date', [
        {
          path: input.targetDate !== undefined ? 'body.targetDate' : 'body.startDate',
          message: `Conflicts with the ${input.targetDate !== undefined ? 'start' : 'target'} date`,
        },
      ]);
    }
    if (input.leadId) await assertMembers(tx, org.id, [input.leadId]);

    const patch: Partial<typeof p.$inferInsert> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) {
      patch.description = input.description;
      patch.descriptionText = descriptionText(input.description);
    }
    if (input.icon !== undefined) patch.icon = input.icon;
    if (input.color !== undefined) patch.color = input.color;
    if (input.status !== undefined) {
      patch.status = input.status;
      patch.completedAt = completedAtFor(input.status, project.completedAt, ctx.clock.now());
    }
    if (input.leadId !== undefined) patch.leadId = input.leadId;
    if (input.startDate !== undefined) patch.startDate = input.startDate;
    if (input.targetDate !== undefined) patch.targetDate = input.targetDate;
    if (Object.keys(patch).length === 0) return;

    const [updated] = await tx
      .update(p)
      .set(patch)
      .where(and(eq(p.id, projectId), eq(p.organizationId, org.id)))
      .returning();
    const after = updated!;

    let newMember = false;
    if (after.leadId && after.leadId !== project.leadId) {
      const added = await tx
        .insert(schema.projectMembers)
        .values({ projectId, userId: after.leadId, organizationId: org.id })
        .onConflictDoNothing()
        .returning({ userId: schema.projectMembers.userId });
      newMember = added.length > 0;
    }

    const changes = diffFields(project, after, TRACKED_FIELDS);
    if (Object.keys(changes).length > 0)
      await recordProjectActivity(tx, org, actor, projectId, 'updated', changes);
    const changedFields = (Object.keys(patch) as Array<keyof typeof patch>).filter(
      (k) => k !== 'descriptionText' && JSON.stringify(project[k]) !== JSON.stringify(after[k]),
    );
    if (changedFields.length > 0) await emitProjectUpdated(tx, org, actor, after, changedFields);
    // Renames (and other listed fields) also refresh project pickers outside the project.
    const listed = changedFields.some((f) => LISTED_PROJECT_FIELDS.has(f));
    publishProject(
      ctx,
      hooks,
      org,
      actor,
      projectId,
      'project.updated',
      { project: realtimeSnapshot(after), changedFields },
      listed ? await projectReaderRooms(tx, org, projectId) : [],
    );
    if (newMember && after.leadId) revalidateUsers(ctx, hooks, org, [after.leadId]);
  });
  return getProject(ctx, org, projectId);
}

// ----------------------------------------------------------------------- archive / unarchive

export async function setArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  archived: boolean,
): Promise<ProjectDetail> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId, 'update', { allowArchived: true });
    if ((project.archivedAt !== null) === archived) return; // idempotent
    const [updated] = await tx
      .update(p)
      .set({ archivedAt: archived ? ctx.clock.now() : null })
      .where(and(eq(p.id, projectId), eq(p.organizationId, org.id)))
      .returning();
    await recordProjectActivity(tx, org, actor, projectId, archived ? 'archived' : 'unarchived');
    await emitProjectUpdated(tx, org, actor, updated!, ['archivedAt']);
    publishProject(
      ctx,
      hooks,
      org,
      actor,
      projectId,
      archived ? 'project.archived' : 'project.unarchived',
      { project: realtimeSnapshot(updated!) },
      await projectReaderRooms(tx, org, projectId),
    );
  });
  return getProject(ctx, org, projectId);
}

// ---------------------------------------------------------------------------------- delete

/**
 * Hard delete (requires typing the project name). Milestones, updates, links and
 * dependencies cascade; issues stay and lose their project/milestone (FK ON DELETE SET NULL).
 */
export async function deleteProject(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  confirmName: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadProject(tx, org, projectId);
    authorize(org, 'delete', access.resource, 'Project');
    const [project] = await tx
      .select()
      .from(p)
      .where(and(eq(p.id, projectId), eq(p.organizationId, org.id)))
      .for('update')
      .limit(1);
    if (!project) return; // deleted concurrently: the outcome the caller asked for
    if (confirmName.normalize('NFC').trim() !== project.name)
      throw new ValidationError('Type the project name to confirm deletion', [
        { path: 'body.confirmName', message: 'Does not match the project name' },
      ]);
    const teamIds = access.teamIds;
    // Read before the links cascade away with the project.
    const readerRooms = await projectReaderRooms(tx, org, projectId);
    await tx.delete(p).where(and(eq(p.id, projectId), eq(p.organizationId, org.id)));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'project.deleted',
      targetType: 'project',
      targetId: projectId,
      metadata: { name: project.name, teamIds },
      request: meta,
    });
    await emit(tx, 'project.deleted', {
      organizationId: org.id,
      aggregateType: 'project',
      aggregateId: projectId,
      actor,
      payload: { project: { id: projectId, name: project.name } },
    });
    publishProject(
      ctx,
      hooks,
      org,
      actor,
      projectId,
      'project.deleted',
      { projectId },
      readerRooms,
    );
  });
}
