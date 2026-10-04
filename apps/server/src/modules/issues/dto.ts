import { and, count, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  formatIssueIdentifier,
  type IssuePriority,
  type OrgRole,
  type WorkflowStateType,
} from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { readableProjectConditionFor, type IssueRow } from '../../authz/resources';
import type { IssueSnapshotPayload } from '../../events/catalog';
import { relationDirection } from './logic';

type Issue = issuesContract.Issue;
type IssueRelation = issuesContract.IssueRelation;
type IssueSummary = issuesContract.IssueSummary;

/**
 * Issue DTO assembly. Every loader is batched over a page of issues (no N+1) and filters
 * cross-references (parent, relations, sub-issue counts) to teams the viewer can read, so a
 * public issue never reveals titles from a private team.
 */

type StateRow = { id: string; name: string; type: WorkflowStateType; color: string };
type TeamRef = { id: string; key: string; name: string };
type UserRef = { id: string; name: string; avatarUrl: string | null };
type ProjectRef = { id: string; name: string; icon: string | null; color: string | null };

export interface Viewer {
  userId: string;
  /** Org role: decides which projects are readable (project / milestone references). */
  role: OrgRole;
  readableTeamIds: ReadonlySet<string>;
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
const uniq = <T>(xs: Iterable<T | null | undefined>): T[] =>
  [...new Set(xs)].filter((x): x is T => x !== null && x !== undefined);

async function byId<T extends { id: string }>(rows: Promise<T[]>): Promise<Map<string, T>> {
  return new Map((await rows).map((r) => [r.id, r]));
}

async function loadStates(db: Executor, ids: string[]): Promise<Map<string, StateRow>> {
  if (ids.length === 0) return new Map();
  const ws = schema.workflowStates;
  return byId(
    db
      .select({ id: ws.id, name: ws.name, type: ws.type, color: ws.color })
      .from(ws)
      .where(inArray(ws.id, ids)),
  );
}

async function loadTeams(db: Executor, ids: string[]): Promise<Map<string, TeamRef>> {
  if (ids.length === 0) return new Map();
  const t = schema.teams;
  return byId(db.select({ id: t.id, key: t.key, name: t.name }).from(t).where(inArray(t.id, ids)));
}

async function loadUsers(db: Executor, ids: string[]): Promise<Map<string, UserRef>> {
  if (ids.length === 0) return new Map();
  const u = schema.users;
  return byId(
    db.select({ id: u.id, name: u.name, avatarUrl: u.avatarUrl }).from(u).where(inArray(u.id, ids)),
  );
}

/** Labels per issue, in name order. */
async function loadIssueLabels(
  db: Executor,
  orgId: string,
  issueIds: string[],
): Promise<Map<string, Array<{ id: string; name: string; color: string }>>> {
  const out = new Map<string, Array<{ id: string; name: string; color: string }>>();
  if (issueIds.length === 0) return out;
  const rows = await db
    .select({
      issueId: schema.issueLabels.issueId,
      id: schema.labels.id,
      name: schema.labels.name,
      color: schema.labels.color,
    })
    .from(schema.issueLabels)
    .innerJoin(schema.labels, eq(schema.labels.id, schema.issueLabels.labelId))
    .where(
      and(
        eq(schema.issueLabels.organizationId, orgId),
        inArray(schema.issueLabels.issueId, issueIds),
      ),
    )
    .orderBy(sql`lower(${schema.labels.name})`, schema.labels.id);
  for (const r of rows) {
    const list = out.get(r.issueId) ?? [];
    list.push({ id: r.id, name: r.name, color: r.color });
    out.set(r.issueId, list);
  }
  return out;
}

/** Minimal references (identifier, title, state) for issues the viewer can read. */
async function loadIssueRefs(
  db: Executor,
  orgId: string,
  ids: string[],
  viewer: Viewer,
): Promise<Map<string, IssueRelation['issue']>> {
  const out = new Map<string, IssueRelation['issue']>();
  if (ids.length === 0) return out;
  const i = schema.issues;
  const rows = await db
    .select({
      id: i.id,
      number: i.number,
      title: i.title,
      teamId: i.teamId,
      teamKey: schema.teams.key,
      stateId: schema.workflowStates.id,
      stateName: schema.workflowStates.name,
      stateType: schema.workflowStates.type,
      stateColor: schema.workflowStates.color,
    })
    .from(i)
    .innerJoin(schema.teams, eq(schema.teams.id, i.teamId))
    .innerJoin(schema.workflowStates, eq(schema.workflowStates.id, i.stateId))
    .where(and(eq(i.organizationId, orgId), inArray(i.id, ids)));
  for (const r of rows) {
    if (!viewer.readableTeamIds.has(r.teamId)) continue;
    out.set(r.id, {
      id: r.id,
      identifier: formatIssueIdentifier(r.teamKey, r.number),
      title: r.title,
      state: { id: r.stateId, name: r.stateName, type: r.stateType, color: r.stateColor },
    });
  }
  return out;
}

export async function loadSubIssueCounts(
  db: Executor,
  orgId: string,
  parentIds: string[],
  viewer: Viewer,
): Promise<Map<string, { total: number; completed: number }>> {
  const out = new Map<string, { total: number; completed: number }>();
  const readable = [...viewer.readableTeamIds];
  if (parentIds.length === 0 || readable.length === 0) return out;
  const i = schema.issues;
  const rows = await db
    .select({
      parentId: i.parentId,
      total: count(),
      completed: sql<number>`count(*) FILTER (WHERE ${schema.workflowStates.type} IN ('completed', 'canceled'))`,
    })
    .from(i)
    .innerJoin(schema.workflowStates, eq(schema.workflowStates.id, i.stateId))
    .where(
      and(
        eq(i.organizationId, orgId),
        inArray(i.parentId, parentIds),
        isNull(i.archivedAt),
        inArray(i.teamId, readable),
      ),
    )
    .groupBy(i.parentId);
  for (const r of rows) {
    if (r.parentId) out.set(r.parentId, { total: Number(r.total), completed: Number(r.completed) });
  }
  return out;
}

/** Summaries for a page of issues, preserving input order. */
export async function toIssueSummaries(
  db: Executor,
  orgId: string,
  rows: readonly IssueRow[],
  viewer: Viewer,
): Promise<IssueSummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const projects = schema.projects;
  const milestones = schema.milestones;
  // Sequential on purpose: `db` may be a transaction (one client, no concurrent queries).
  const states = await loadStates(db, uniq(rows.map((r) => r.stateId)));
  const teams = await loadTeams(db, uniq(rows.map((r) => r.teamId)));
  const users = await loadUsers(db, uniq(rows.flatMap((r) => [r.assigneeId, r.creatorId])));
  const labels = await loadIssueLabels(db, orgId, ids);
  // A readable issue can belong to a project the viewer cannot read (e.g. a project of a private
  // team): such references are reported as null, like GraphQL does, so names never leak.
  const readableProject = readableProjectConditionFor(viewer.role, viewer.userId, [
    ...viewer.readableTeamIds,
  ]);
  const projectIds = uniq(rows.map((r) => r.projectId));
  const projectMap = projectIds.length
    ? await byId(
        db
          .select({
            id: projects.id,
            name: projects.name,
            icon: projects.icon,
            color: projects.color,
          })
          .from(projects)
          .where(
            and(
              eq(projects.organizationId, orgId),
              inArray(projects.id, projectIds),
              readableProject,
            ),
          ),
      )
    : new Map<string, ProjectRef>();
  const milestoneIds = uniq(rows.map((r) => r.milestoneId));
  const milestoneMap = milestoneIds.length
    ? await byId(
        db
          .select({ id: milestones.id, name: milestones.name })
          .from(milestones)
          .innerJoin(projects, eq(projects.id, milestones.projectId))
          .where(
            and(
              eq(milestones.organizationId, orgId),
              inArray(milestones.id, milestoneIds),
              readableProject,
            ),
          ),
      )
    : new Map<string, { id: string; name: string }>();
  const parents = await loadIssueRefs(db, orgId, uniq(rows.map((r) => r.parentId)), viewer);
  const subCounts = await loadSubIssueCounts(db, orgId, ids, viewer);

  return rows.map((r) => {
    const team = teams.get(r.teamId)!;
    const state = states.get(r.stateId)!;
    return {
      id: r.id,
      identifier: formatIssueIdentifier(team.key, r.number),
      number: r.number,
      title: r.title,
      priority: r.priority as IssuePriority,
      estimate: r.estimate,
      dueDate: r.dueDate,
      startDate: r.startDate,
      sortOrder: r.sortOrder,
      team,
      state,
      assignee: r.assigneeId ? (users.get(r.assigneeId) ?? null) : null,
      creator: r.creatorId ? (users.get(r.creatorId) ?? null) : null,
      labels: labels.get(r.id) ?? [],
      project: r.projectId ? (projectMap.get(r.projectId) ?? null) : null,
      milestone: r.milestoneId ? (milestoneMap.get(r.milestoneId) ?? null) : null,
      parent: r.parentId ? (parents.get(r.parentId) ?? null) : null,
      subIssues: subCounts.get(r.id) ?? { total: 0, completed: 0 },
      customFields: r.customFields ?? {},
      isRecurring: r.recurrence !== null,
      version: r.version,
      startedAt: iso(r.startedAt),
      completedAt: iso(r.completedAt),
      canceledAt: iso(r.canceledAt),
      archivedAt: iso(r.archivedAt),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

/** Relations of one issue, as seen from it, restricted to readable counterparts. */
async function loadRelations(
  db: Executor,
  orgId: string,
  issueId: string,
  viewer: Viewer,
): Promise<IssueRelation[]> {
  const r = schema.issueRelations;
  const rows = await db
    .select({ id: r.id, issueId: r.issueId, relatedIssueId: r.relatedIssueId, type: r.type })
    .from(r)
    .where(
      and(eq(r.organizationId, orgId), or(eq(r.issueId, issueId), eq(r.relatedIssueId, issueId))),
    )
    .orderBy(r.createdAt, r.id);
  const views = rows.map((row) => ({ id: row.id, ...relationDirection(row, issueId) }));
  const refs = await loadIssueRefs(db, orgId, uniq(views.map((v) => v.otherId)), viewer);
  return views.flatMap((v) => {
    const issue = refs.get(v.otherId);
    return issue ? [{ id: v.id, type: v.direction, issue }] : [];
  });
}

/** Full issue DTO (detail view). */
export async function toIssueDto(
  db: Executor,
  orgId: string,
  row: IssueRow,
  viewer: Viewer,
): Promise<Issue> {
  const s = schema.issueSubscribers;
  const [summary] = await toIssueSummaries(db, orgId, [row], viewer);
  const relations = await loadRelations(db, orgId, row.id, viewer);
  const [watchers] = await db
    .select({
      n: count(),
      me: sql<boolean>`coalesce(bool_or(${s.userId} = ${viewer.userId}), false)`,
    })
    .from(s)
    .where(and(eq(s.organizationId, orgId), eq(s.issueId, row.id)));
  return {
    ...summary!,
    description: row.description ?? null,
    recurrence: row.recurrence
      ? { rule: row.recurrence.rule, nextDate: row.recurrence.nextDate }
      : null,
    relations,
    watcherCount: Number(watchers?.n ?? 0),
    isWatching: Boolean(watchers?.me),
  };
}

// ------------------------------------------------------------------------------ snapshots

/** Event payload snapshot (ids + small display values; never the description). */
export function snapshotOf(
  row: IssueRow,
  team: { key: string },
  state: { name: string; type: WorkflowStateType },
  labelIds: readonly string[],
): IssueSnapshotPayload {
  return {
    id: row.id,
    identifier: formatIssueIdentifier(team.key, row.number),
    title: row.title,
    teamId: row.teamId,
    stateId: row.stateId,
    stateType: state.type,
    stateName: state.name,
    priority: row.priority as IssuePriority,
    assigneeId: row.assigneeId,
    creatorId: row.creatorId,
    projectId: row.projectId,
    labelIds: [...labelIds].sort(),
    estimate: row.estimate,
    dueDate: row.dueDate,
    parentId: row.parentId,
  };
}

/** Load team/state/labels for a snapshot of a row (inside the caller's transaction). */
export async function loadSnapshot(
  db: Executor,
  orgId: string,
  row: IssueRow,
): Promise<IssueSnapshotPayload> {
  const [team] = await db
    .select({ key: schema.teams.key })
    .from(schema.teams)
    .where(eq(schema.teams.id, row.teamId))
    .limit(1);
  const [state] = await db
    .select({ name: schema.workflowStates.name, type: schema.workflowStates.type })
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.id, row.stateId))
    .limit(1);
  const labelRows = await db
    .select({ labelId: schema.issueLabels.labelId })
    .from(schema.issueLabels)
    .where(
      and(eq(schema.issueLabels.organizationId, orgId), eq(schema.issueLabels.issueId, row.id)),
    );
  return snapshotOf(
    row,
    team!,
    state!,
    labelRows.map((l) => l.labelId),
  );
}
