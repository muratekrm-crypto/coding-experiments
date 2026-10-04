import DataLoader from 'dataloader';
import { and, asc, count, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { isUuid, sortWorkflowStates, type TeamRole } from '@nexus/shared';
import type {
  commentsContract,
  issuesContract,
  labelsContract,
  projectsContract,
  teamsContract,
} from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import type { AppContext } from '../context';
import {
  readableProjectCondition,
  type IssueRow,
  type ProjectRow,
  type TeamRow,
  issueColumns,
} from '../authz/resources';
import type { OrgContext } from '../http/route';
import { listThreadsForTargets, type ThreadPage } from '../modules/comments/service';
import { loadSubIssueCounts, type Viewer } from '../modules/issues/dto';
import { relationDirection } from '../modules/issues/logic';
import {
  listIssueRowsByPartition,
  type IssuePartition,
  type IssueRowPage,
} from '../modules/issues/queries';
import { progressBy, progressOr } from '../modules/projects/common';
import { teamIdsByProject } from '../modules/projects/service';
import { toLabelDto } from '../modules/teams/labels';
import { emptyIssueCounts, issueCounts, memberCounts } from '../modules/teams/service';

/**
 * Per-request DataLoaders. Every list field of the schema resolves its references through these,
 * so a page of N objects costs a constant number of queries (one batch per loader), independent
 * of N. Org loaders are created per (request, organization); every query is tenant-scoped with
 * `organization_id = org.id` and visibility filters mirror the REST services (readable teams).
 */

export type UserRef = { id: string; name: string; avatarUrl: string | null };
export type WorkflowStateRow = typeof schema.workflowStates.$inferSelect;
export type MilestoneRow = typeof schema.milestones.$inferSelect;
/** Label DTO (same shape as REST) tagged with its organization for nested resolution. */
export type LabelSource = labelsContract.Label & { organizationId: string };
export type IssueRelationRef = {
  id: string;
  type: issuesContract.IssueRelationDirection;
  otherId: string;
};
export type SubIssueCounts = { total: number; completed: number };
export type Progress = projectsContract.Progress;
export type TeamIssueCounts = teamsContract.IssueCounts;

/** Query shapes accepted by the batched connection loaders (validated REST query objects). */
export type IssueListQuery = issuesContract.ListIssuesQuery;
export type CommentListQuery = commentsContract.ListCommentsQuery;

export interface IssueConnectionKey {
  by: IssuePartition;
  id: string;
  query: IssueListQuery;
}

export interface CommentConnectionKey {
  issueId: string;
  query: CommentListQuery;
}

const MAX_BATCH = 500;

/** Stable cache/batch key for a validated query object (keys sorted). */
function queryKey(query: object): string {
  return JSON.stringify(
    Object.entries(query)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function uniqueUuids(keys: readonly string[]): string[] {
  return [...new Set(keys)].filter(isUuid);
}

/** Loader of rows by primary key (missing / foreign rows resolve to null). */
function byId<T extends { id: string }>(
  fetch: (ids: string[]) => Promise<T[]>,
): DataLoader<string, T | null> {
  return new DataLoader<string, T | null>(
    async (keys) => {
      const ids = uniqueUuids(keys);
      const rows = ids.length > 0 ? await fetch(ids) : [];
      const map = new Map(rows.map((r) => [r.id, r]));
      return keys.map((k) => map.get(k) ?? null);
    },
    { maxBatchSize: MAX_BATCH },
  );
}

/** Loader of a value per key computed from one bulk lookup returning a Map. */
function byKey<V>(
  fetch: (ids: string[]) => Promise<ReadonlyMap<string, V>>,
  fallback: () => V,
): DataLoader<string, V> {
  return new DataLoader<string, V>(
    async (keys) => {
      const ids = uniqueUuids(keys);
      const map = ids.length > 0 ? await fetch(ids) : new Map<string, V>();
      return keys.map((k) => map.get(k) ?? fallback());
    },
    { maxBatchSize: MAX_BATCH },
  );
}

/** Progress of a project/milestone without readable issues. */
const emptyProgress = (): Progress => progressOr(new Map(), '');

function groupBy<T>(rows: readonly T[], keyOf: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const list = out.get(key);
    if (list) list.push(row);
    else out.set(key, [row]);
  }
  return out;
}

/** Org-independent loaders (users are global rows; ids always come from tenant-scoped rows). */
export function createUserLoader(db: Executor): DataLoader<string, UserRef | null> {
  const u = schema.users;
  return byId((ids) =>
    db.select({ id: u.id, name: u.name, avatarUrl: u.avatarUrl }).from(u).where(inArray(u.id, ids)),
  );
}

export interface ScopeHandle {
  readonly org: OrgContext;
  viewer(): Promise<Viewer>;
}

export function createOrgLoaders(app: AppContext, scope: ScopeHandle) {
  const db = app.db;
  const org = scope.org;
  const orgId = org.id;
  const readableTeams = async () => [...(await scope.viewer()).readableTeamIds];

  const issue = byId<IssueRow>((ids) =>
    db
      .select(issueColumns)
      .from(schema.issues)
      .where(and(eq(schema.issues.organizationId, orgId), inArray(schema.issues.id, ids))),
  );

  const team = byId<TeamRow>((ids) =>
    db
      .select()
      .from(schema.teams)
      .where(and(eq(schema.teams.organizationId, orgId), inArray(schema.teams.id, ids))),
  );

  /** The caller's role in each team (null when not a member). */
  const teamRole = byKey<TeamRole | null>(
    async (ids) => {
      const tm = schema.teamMembers;
      const rows = await db
        .select({ teamId: tm.teamId, role: tm.role })
        .from(tm)
        .where(
          and(
            eq(tm.organizationId, orgId),
            eq(tm.userId, org.subject.userId),
            inArray(tm.teamId, ids),
          ),
        );
      return new Map(rows.map((r) => [r.teamId, r.role]));
    },
    () => null,
  );

  const teamMemberCount = byKey(
    (ids) => memberCounts(db, orgId, ids),
    () => 0,
  );
  const teamIssueCounts = byKey((ids) => issueCounts(db, orgId, ids), emptyIssueCounts);

  const ws = schema.workflowStates;
  const state = byId<WorkflowStateRow>((ids) =>
    db
      .select()
      .from(ws)
      .where(and(eq(ws.organizationId, orgId), inArray(ws.id, ids))),
  );
  const teamStates = byKey<WorkflowStateRow[]>(
    async (ids) => {
      const rows = await db
        .select()
        .from(ws)
        .where(and(eq(ws.organizationId, orgId), inArray(ws.teamId, ids)));
      // Same order as the REST workflow listing (state type group, position, name).
      return groupBy(sortWorkflowStates(rows), (r) => r.teamId);
    },
    () => [],
  );

  const l = schema.labels;
  const labelSource = (row: typeof l.$inferSelect): LabelSource => ({
    ...toLabelDto(row),
    organizationId: row.organizationId,
  });
  /** Labels usable in each team (org-wide + the team's own), archived included; name order. */
  const teamLabels = byKey<LabelSource[]>(
    async (ids) => {
      const rows = await db
        .select()
        .from(l)
        .where(and(eq(l.organizationId, orgId), or(isNull(l.teamId), inArray(l.teamId, ids))))
        .orderBy(sql`lower(${l.name})`, asc(l.id));
      return new Map(
        ids.map((teamId) => [
          teamId,
          rows.filter((r) => r.teamId === null || r.teamId === teamId).map(labelSource),
        ]),
      );
    },
    () => [],
  );

  /** Labels of each issue, name order (same ordering as the REST issue DTO). */
  const issueLabels = byKey<LabelSource[]>(
    async (ids) => {
      const il = schema.issueLabels;
      const rows = await db
        .select({ issueId: il.issueId, label: l })
        .from(il)
        .innerJoin(l, eq(l.id, il.labelId))
        .where(and(eq(il.organizationId, orgId), inArray(il.issueId, ids)))
        .orderBy(sql`lower(${l.name})`, asc(l.id));
      const grouped = groupBy(rows, (r) => r.issueId);
      return new Map([...grouped].map(([id, list]) => [id, list.map((r) => labelSource(r.label))]));
    },
    () => [],
  );

  /** Projects the caller can read (others resolve to null, like a missing row). */
  const project = byId<ProjectRow>(async (ids) => {
    const p = schema.projects;
    return db
      .select()
      .from(p)
      .where(
        and(
          eq(p.organizationId, orgId),
          inArray(p.id, ids),
          readableProjectCondition(org, await readableTeams()),
        ),
      );
  });
  /** Readable linked team ids per project. */
  const projectTeamIds = byKey<string[]>(
    async (ids) => teamIdsByProject(db, org, await readableTeams(), ids),
    () => [],
  );
  const projectProgress = byKey<Progress>(async (ids) => {
    const progress = await progressBy(db, org, await readableTeams(), 'project', ids);
    return new Map(ids.map((id) => [id, progressOr(progress, id)]));
  }, emptyProgress);
  const milestoneProgress = byKey<Progress>(async (ids) => {
    const progress = await progressBy(db, org, await readableTeams(), 'milestone', ids);
    return new Map(ids.map((id) => [id, progressOr(progress, id)]));
  }, emptyProgress);

  const m = schema.milestones;
  const milestone = byId<MilestoneRow>((ids) =>
    db
      .select()
      .from(m)
      .where(and(eq(m.organizationId, orgId), inArray(m.id, ids))),
  );
  const projectMilestones = byKey<MilestoneRow[]>(
    async (ids) => {
      const rows = await db
        .select()
        .from(m)
        .where(and(eq(m.organizationId, orgId), inArray(m.projectId, ids)))
        .orderBy(asc(m.position), asc(m.createdAt), asc(m.id));
      return groupBy(rows, (r) => r.projectId);
    },
    () => [],
  );

  const subIssueCounts = byKey<SubIssueCounts>(
    async (ids) => loadSubIssueCounts(db, orgId, ids, await scope.viewer()),
    () => ({ total: 0, completed: 0 }),
  );

  /** Live (not deleted) comments per issue, replies included. */
  const commentCount = byKey<number>(
    async (ids) => {
      const c = schema.comments;
      const rows = await db
        .select({ issueId: c.issueId, n: count() })
        .from(c)
        .where(and(eq(c.organizationId, orgId), inArray(c.issueId, ids), isNull(c.deletedAt)))
        .groupBy(c.issueId);
      return new Map(rows.flatMap((r) => (r.issueId ? [[r.issueId, Number(r.n)] as const] : [])));
    },
    () => 0,
  );

  /** Relations of each issue as seen from it (counterpart visibility is checked by resolvers). */
  const relations = byKey<IssueRelationRef[]>(
    async (ids) => {
      const r = schema.issueRelations;
      const rows = await db
        .select({ id: r.id, issueId: r.issueId, relatedIssueId: r.relatedIssueId, type: r.type })
        .from(r)
        .where(
          and(
            eq(r.organizationId, orgId),
            or(inArray(r.issueId, ids), inArray(r.relatedIssueId, ids)),
          ),
        )
        .orderBy(asc(r.createdAt), asc(r.id));
      return new Map(
        ids.map((id) => [
          id,
          rows
            .filter((row) => row.issueId === id || row.relatedIssueId === id)
            .map((row) => {
              const view = relationDirection(row, id);
              return { id: row.id, type: view.direction, otherId: view.otherId };
            }),
        ]),
      );
    },
    () => [],
  );

  /** Nested issue connections (a team's / project's / parent's issues), one query per batch. */
  const issueConnection = new DataLoader<IssueConnectionKey, IssueRowPage, string>(
    async (keys) => {
      const groups = groupBy(keys, (k) => `${k.by}|${queryKey(k.query)}`);
      const results = new Map<string, IssueRowPage>();
      for (const [group, list] of groups) {
        const first = list[0]!;
        const pages = await listIssueRowsByPartition(
          app,
          org,
          first.query,
          first.by,
          list.map((k) => k.id),
        );
        for (const k of list) results.set(`${group}|${k.id}`, pages.get(k.id)!);
      }
      return keys.map((k) => results.get(`${k.by}|${queryKey(k.query)}|${k.id}`)!);
    },
    { cacheKeyFn: (k) => `${k.by}|${queryKey(k.query)}|${k.id}`, maxBatchSize: MAX_BATCH },
  );

  /** Nested comment connections of issues, one query (plus replies/reactions) per batch. */
  const commentConnection = new DataLoader<CommentConnectionKey, ThreadPage, string>(
    async (keys) => {
      const groups = groupBy(keys, (k) => queryKey(k.query));
      const results = new Map<string, ThreadPage>();
      for (const [group, list] of groups) {
        const pages = await listThreadsForTargets(
          app,
          org,
          'issue',
          list.map((k) => k.issueId),
          list[0]!.query,
        );
        for (const k of list) results.set(`${group}|${k.issueId}`, pages.get(k.issueId)!);
      }
      return keys.map((k) => results.get(`${queryKey(k.query)}|${k.issueId}`)!);
    },
    { cacheKeyFn: (k) => `${queryKey(k.query)}|${k.issueId}`, maxBatchSize: MAX_BATCH },
  );

  return {
    issue,
    team,
    teamRole,
    teamMemberCount,
    teamIssueCounts,
    state,
    teamStates,
    teamLabels,
    issueLabels,
    project,
    projectTeamIds,
    projectProgress,
    milestoneProgress,
    milestone,
    projectMilestones,
    subIssueCounts,
    commentCount,
    relations,
    issueConnection,
    commentConnection,
  };
}

export type OrgLoaders = ReturnType<typeof createOrgLoaders>;
