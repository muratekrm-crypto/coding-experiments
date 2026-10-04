import { and, count, eq, inArray, isNull, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { decodeCursor, isUuid } from '@nexus/shared';
import type { Action } from '@nexus/shared/authz';
import type { projectsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import { authorize, loadProject, type ProjectAccess } from '../../authz/resources';
import { AppError, NotFoundError } from '../../lib/errors';
import { countsByKey, emptyCounts, toProgress } from './progress';

type Progress = projectsContract.Progress;
type ProjectRef = projectsContract.ProjectRef;

/** Internal helpers shared by the projects module's services. */

export type ProjectRow = typeof schema.projects.$inferSelect;

export const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

export function unique<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

/**
 * Row-lock the project for the rest of the transaction. `FOR NO KEY UPDATE` serializes project
 * writers (edits, milestone reorders, health sync, delete) without blocking inserts of rows
 * that merely reference the project (issues, comments). A project deleted concurrently is gone
 * once the lock is granted, so the caller gets a clean 404.
 */
export async function lockProject(
  tx: Executor,
  org: OrgContext,
  projectId: string,
): Promise<ProjectRow> {
  const [row] = await tx
    .select()
    .from(schema.projects)
    .where(and(eq(schema.projects.id, projectId), eq(schema.projects.organizationId, org.id)))
    .for('no key update')
    .limit(1);
  if (!row) throw new NotFoundError('Project');
  return row;
}

export function assertActive(project: Pick<ProjectRow, 'archivedAt'>): void {
  if (project.archivedAt)
    throw new AppError('unprocessable', 'Project is archived; unarchive it first', {
      reason: 'archived',
    });
}

/**
 * Authorize `action` on the project and lock it (inside `tx`). Archived projects are read-only
 * unless `allowArchived` is set (archive / unarchive / delete).
 */
export async function loadForWrite(
  tx: Executor,
  org: OrgContext,
  projectId: string,
  action: Action = 'update',
  options: { allowArchived?: boolean } = {},
): Promise<{ access: ProjectAccess; project: ProjectRow }> {
  const access = await loadProject(tx, org, projectId);
  authorize(org, action, access.resource, 'Project');
  const project = await lockProject(tx, org, projectId);
  if (!options.allowArchived) assertActive(project);
  return { access, project };
}

/** Read access to a project (404 when hidden or from another organization). */
export async function loadForRead(
  db: Executor,
  org: OrgContext,
  projectId: string,
): Promise<ProjectAccess> {
  const access = await loadProject(db, org, projectId);
  authorize(org, 'read', access.resource, 'Project');
  return access;
}

/** All linked team ids (unfiltered) — for domain event payloads, never for responses. */
export async function linkedTeamIds(db: Executor, projectId: string): Promise<string[]> {
  const rows = await db
    .select({ teamId: schema.projectTeams.teamId })
    .from(schema.projectTeams)
    .where(eq(schema.projectTeams.projectId, projectId));
  return rows.map((r) => r.teamId);
}

export async function projectMemberIds(db: Executor, projectId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: schema.projectMembers.userId })
    .from(schema.projectMembers)
    .where(eq(schema.projectMembers.projectId, projectId));
  return rows.map((r) => r.userId);
}

// ------------------------------------------------------------------------- keyset paging

/**
 * Timestamp sort keys are carried in cursors as text with microsecond precision: a JS Date
 * (milliseconds) would truncate Postgres timestamps and make page boundaries skip or repeat rows.
 */
export const timestampKey = (column: AnyColumn): SQL<string> =>
  sql<string>`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

const TIMESTAMP_KEY_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

/** Decode a cursor for a timestamp-keyed sort; malformed cursors restart from the first page. */
export function timestampCursor(raw: string | undefined): { k: string; id: string } | null {
  const c = decodeCursor(raw);
  if (!c || typeof c.k !== 'string' || !TIMESTAMP_KEY_RE.test(c.k) || !isUuid(c.id)) return null;
  return { k: c.k, id: c.id };
}

/** Rows strictly after the cursor in `(column DESC, id DESC)` order. */
export const olderThan = (column: AnyColumn, id: AnyColumn, cursor: { k: string; id: string }) =>
  sql`(${column}, ${id}) < (${cursor.k}::timestamptz, ${cursor.id}::uuid)`;

// ------------------------------------------------------------------------------- progress

const EMPTY_PROGRESS = toProgress(emptyCounts());

export const progressOr = (map: ReadonlyMap<string | null, Progress>, id: string): Progress =>
  map.get(id) ?? EMPTY_PROGRESS;

/**
 * Issue progress per project or per milestone. Counts only non-archived issues in teams the
 * caller can read (`readableTeams`), so totals never reveal private teams' work.
 */
export async function progressBy(
  db: Executor,
  org: OrgContext,
  readableTeams: readonly string[],
  by: 'project' | 'milestone',
  ids: readonly string[],
): Promise<Map<string | null, Progress>> {
  if (ids.length === 0 || readableTeams.length === 0) return new Map();
  const i = schema.issues;
  const key = by === 'project' ? i.projectId : i.milestoneId;
  const rows = await db
    .select({ key, type: schema.workflowStates.type, n: count() })
    .from(i)
    .innerJoin(schema.workflowStates, eq(schema.workflowStates.id, i.stateId))
    .where(
      and(
        eq(i.organizationId, org.id),
        inArray(key, [...ids]),
        isNull(i.archivedAt),
        inArray(i.teamId, [...readableTeams]),
      ),
    )
    .groupBy(key, schema.workflowStates.type);
  const out = new Map<string | null, Progress>();
  for (const [k, counts] of countsByKey(rows)) out.set(k, toProgress(counts));
  return out;
}

// ------------------------------------------------------------------------------------ DTOs

export function toProjectRef(
  row: Pick<ProjectRow, 'id' | 'name' | 'icon' | 'color' | 'status' | 'archivedAt'>,
): ProjectRef {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    status: row.status,
    archived: row.archivedAt !== null,
  };
}

/** Small realtime snapshot (no rich text) so clients can patch caches without refetching. */
export function realtimeSnapshot(row: ProjectRow) {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    status: row.status,
    health: row.health,
    leadId: row.leadId,
    startDate: row.startDate,
    targetDate: row.targetDate,
    archivedAt: iso(row.archivedAt),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// --------------------------------------------------------------------------- side effects

/**
 * Publish to the project's room after commit (readers of the room can read the project), plus
 * `extraRooms` (see projectReaderRooms).
 */
export function publishProject(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  type: string,
  data: unknown,
  extraRooms: readonly string[] = [],
): void {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('project', projectId), ...extraRooms], {
      type,
      orgId: org.id,
      actorId: actor.id,
      data,
    }),
  );
}

/**
 * Project fields shown outside the project's own pages (project pickers, lists, team pages).
 * Changing one — or archiving, restoring or deleting the project — is announced to the
 * project's readers outside its room too (projectReaderRooms), so their pickers refresh.
 */
export const LISTED_PROJECT_FIELDS: ReadonlySet<string> = new Set([
  'name',
  'icon',
  'color',
  'status',
]);

/**
 * Rooms whose readers can all read the project, besides its own room: the linked teams' rooms
 * and the explicit members' personal rooms (the audience `project.created` is announced to;
 * nobody subscribes to the room of a project they do not have open).
 */
export async function projectReaderRooms(
  db: Executor,
  org: OrgContext,
  projectId: string,
): Promise<string[]> {
  const teams = await db
    .select({ teamId: schema.projectTeams.teamId })
    .from(schema.projectTeams)
    .where(
      and(
        eq(schema.projectTeams.organizationId, org.id),
        eq(schema.projectTeams.projectId, projectId),
      ),
    );
  const members = await db
    .select({ userId: schema.projectMembers.userId })
    .from(schema.projectMembers)
    .where(
      and(
        eq(schema.projectMembers.organizationId, org.id),
        eq(schema.projectMembers.projectId, projectId),
      ),
    );
  return [
    ...teams.map((t) => formatRoom('team', t.teamId)),
    ...members.map((m) => formatRoom('user', m.userId)),
  ];
}

/** Ask the gateway to re-authorize these users' subscriptions after commit. */
export function revalidateUsers(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  userIds: readonly string[],
): void {
  if (userIds.length === 0) return;
  hooks.afterCommit(async () => {
    for (const userId of unique(userIds))
      await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
  });
}

/** Domain event for any change other modules may care about (webhooks, automations). */
export async function emitProjectUpdated(
  tx: Executor,
  org: OrgContext,
  actor: EventActor,
  project: Pick<ProjectRow, 'id' | 'name' | 'leadId'>,
  changedFields: string[],
): Promise<void> {
  await emit(tx, 'project.updated', {
    organizationId: org.id,
    aggregateType: 'project',
    aggregateId: project.id,
    actor,
    payload: {
      project: {
        id: project.id,
        name: project.name,
        leadId: project.leadId,
        teamIds: await linkedTeamIds(tx, project.id),
      },
      changedFields,
    },
  });
}

export function recordProjectActivity(
  tx: Executor,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  action: string,
  changes: Record<string, { from: unknown; to: unknown }> = {},
  entity: { type: 'project' | 'milestone'; id: string } = { type: 'project', id: projectId },
): Promise<void> {
  return recordActivity(tx, {
    organizationId: org.id,
    actor,
    entityType: entity.type,
    entityId: entity.id,
    action,
    changes,
    projectId,
  });
}
