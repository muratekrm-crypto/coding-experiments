import { and, count, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import {
  PRIORITY_LABELS,
  DAY_MS,
  WORKFLOW_STATE_TYPES,
  addDays,
  isValidTimeZone,
  todayInTimeZone,
  weekdayOf,
  type IssuePriority,
  type WorkflowStateType,
} from '@nexus/shared';
import type { dashboardsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import {
  authorize,
  loadProject,
  loadTeam,
  readableProjectCondition,
  readableTeamIds,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';

type GroupBy = dashboardsContract.IssueAnalyticsGroupBy;
type IssueAnalytics = dashboardsContract.IssueAnalytics;
type Group = IssueAnalytics['groups'][number];

/**
 * Analytics over issues. Every query is restricted to the caller's readable teams (and the
 * org), so counts never include private-team issues the caller cannot open. Optional team /
 * project filters must themselves be readable (404 otherwise).
 */

const i = schema.issues;
const ws = schema.workflowStates;
const OPEN_STATE_TYPES: WorkflowStateType[] = ['backlog', 'unstarted', 'started'];
const STATE_TYPE_LABELS: Record<WorkflowStateType, string> = {
  backlog: 'Backlog',
  unstarted: 'Unstarted',
  started: 'Started',
  completed: 'Completed',
  canceled: 'Canceled',
};
const PRIORITY_ORDER = [1, 2, 3, 4, 0];

export interface IssueFilterInput {
  teamId?: string;
  projectId?: string;
  stateTypes?: WorkflowStateType[];
  priorities?: number[];
  assigneeId?: string;
  labelIds?: string[];
}

interface Scope {
  /** Every team the caller can read (project readability depends on all of them). */
  readableTeams: string[];
  /** Teams the query covers (readable teams, or the single filtered team). */
  teams: string[];
}

async function resolveScope(
  ctx: AppContext,
  org: OrgContext,
  filters: { teamId?: string; projectId?: string },
): Promise<Scope> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  if (filters.teamId) {
    const team = await loadTeam(ctx.db, org, filters.teamId);
    authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
  }
  if (filters.projectId) {
    const project = await loadProject(ctx.db, org, filters.projectId);
    authorize(org, 'read', project.resource, 'Project');
  }
  const readableTeams = await readableTeamIds(ctx.db, org);
  return { readableTeams, teams: filters.teamId ? [filters.teamId] : readableTeams };
}

function assigneeCondition(org: OrgContext, assigneeId: string | undefined): SQL | undefined {
  if (!assigneeId) return undefined;
  if (assigneeId === 'none') return isNull(i.assigneeId);
  return eq(i.assigneeId, assigneeId === 'me' ? org.subject.userId : assigneeId);
}

/** WHERE clause shared by issue counts and the overview (non-archived issues ⋈ workflow_states). */
function issueConditions(org: OrgContext, scope: Scope, f: IssueFilterInput): SQL {
  return and(
    eq(i.organizationId, org.id),
    inArray(i.teamId, scope.teams),
    isNull(i.archivedAt),
    f.projectId ? eq(i.projectId, f.projectId) : undefined,
    f.stateTypes?.length ? inArray(ws.type, f.stateTypes) : undefined,
    f.priorities?.length ? inArray(i.priority, f.priorities) : undefined,
    assigneeCondition(org, f.assigneeId),
    f.labelIds?.length
      ? sql`EXISTS (SELECT 1 FROM ${schema.issueLabels} WHERE ${schema.issueLabels.issueId} = ${i.id} AND ${inArray(schema.issueLabels.labelId, f.labelIds)})`
      : undefined,
  )!;
}

export async function issueCounts(
  ctx: AppContext,
  org: OrgContext,
  query: IssueFilterInput & { groupBy: GroupBy },
): Promise<IssueAnalytics> {
  const scope = await resolveScope(ctx, org, query);
  if (scope.teams.length === 0) return { groupBy: query.groupBy, total: 0, groups: [] };
  const where = issueConditions(org, scope, query);

  const [totalRow] = await ctx.db
    .select({ n: count() })
    .from(i)
    .innerJoin(ws, eq(ws.id, i.stateId))
    .where(where);
  const total = Number(totalRow?.n ?? 0);
  const groups = total === 0 ? [] : await groupCounts(ctx, org, scope, where, query.groupBy);
  return { groupBy: query.groupBy, total, groups };
}

async function groupCounts(
  ctx: AppContext,
  org: OrgContext,
  scope: Scope,
  where: SQL,
  groupBy: GroupBy,
): Promise<Group[]> {
  const n = count();
  const db = ctx.db;
  const byCount = (a: Group, b: Group) => b.count - a.count || a.label.localeCompare(b.label);
  switch (groupBy) {
    case 'state': {
      const rows = await db
        .select({ id: ws.id, name: ws.name, color: ws.color, teamKey: schema.teams.key, n })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .innerJoin(schema.teams, eq(schema.teams.id, i.teamId))
        .where(where)
        .groupBy(ws.id, ws.name, ws.color, schema.teams.key);
      // States are per team: qualify names when several teams contribute.
      const multiTeam = new Set(rows.map((r) => r.teamKey)).size > 1;
      return rows
        .map((r) => ({
          key: r.id,
          label: multiTeam ? `${r.teamKey} · ${r.name}` : r.name,
          count: Number(r.n),
          color: r.color,
        }))
        .sort(byCount);
    }
    case 'stateType': {
      const rows = await db
        .select({ type: ws.type, n })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .where(where)
        .groupBy(ws.type);
      return rows
        .map((r) => ({
          key: r.type,
          label: STATE_TYPE_LABELS[r.type],
          count: Number(r.n),
          color: null,
        }))
        .sort((a, b) => WORKFLOW_STATE_TYPES.indexOf(a.key) - WORKFLOW_STATE_TYPES.indexOf(b.key));
    }
    case 'priority': {
      const rows = await db
        .select({ priority: i.priority, n })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .where(where)
        .groupBy(i.priority);
      return rows
        .map((r) => ({
          key: String(r.priority),
          label: PRIORITY_LABELS[r.priority as IssuePriority] ?? String(r.priority),
          count: Number(r.n),
          color: null,
        }))
        .sort(
          (a, b) => PRIORITY_ORDER.indexOf(Number(a.key)) - PRIORITY_ORDER.indexOf(Number(b.key)),
        );
    }
    case 'assignee': {
      const rows = await db
        .select({ id: i.assigneeId, name: schema.users.name, n })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .leftJoin(schema.users, eq(schema.users.id, i.assigneeId))
        .where(where)
        .groupBy(i.assigneeId, schema.users.name);
      return rows
        .map((r) => ({
          key: r.id,
          label: r.id ? (r.name ?? 'Unknown user') : 'Unassigned',
          count: Number(r.n),
          color: null,
        }))
        .sort(byCount);
    }
    case 'team': {
      const t = schema.teams;
      const rows = await db
        .select({ id: t.id, name: t.name, color: t.color, n })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .innerJoin(t, eq(t.id, i.teamId))
        .where(where)
        .groupBy(t.id, t.name, t.color);
      return rows
        .map((r) => ({ key: r.id, label: r.name, count: Number(r.n), color: r.color }))
        .sort(byCount);
    }
    case 'label': {
      const l = schema.labels;
      const il = schema.issueLabels;
      const rows = await db
        .select({ id: l.id, name: l.name, color: l.color, n: sql<number>`count(DISTINCT ${i.id})` })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .leftJoin(il, eq(il.issueId, i.id))
        .leftJoin(l, eq(l.id, il.labelId))
        .where(where)
        .groupBy(l.id, l.name, l.color);
      return rows
        .map((r) => ({
          key: r.id,
          label: r.id ? (r.name ?? '') : 'No label',
          count: Number(r.n),
          color: r.color,
        }))
        .sort(byCount);
    }
    case 'project': {
      const p = schema.projects;
      // An issue can sit in a project the caller cannot read (e.g. linked only to a private
      // team): it is counted, but under an anonymous "restricted" bucket.
      const rows = await db
        .select({
          projectId: i.projectId,
          visibleId: p.id,
          name: p.name,
          color: p.color,
          n,
        })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .leftJoin(p, and(eq(p.id, i.projectId), readableProjectCondition(org, scope.readableTeams)))
        .where(where)
        .groupBy(i.projectId, p.id, p.name, p.color);
      const groups = new Map<string, Group>();
      for (const r of rows) {
        const key = r.projectId === null ? null : r.visibleId ? r.visibleId : 'restricted';
        const label =
          key === null ? 'No project' : key === 'restricted' ? 'Restricted project' : r.name!;
        const mapKey = key ?? '';
        const existing = groups.get(mapKey);
        if (existing) existing.count += Number(r.n);
        else groups.set(mapKey, { key, label, count: Number(r.n), color: r.color ?? null });
      }
      return [...groups.values()].sort(byCount);
    }
  }
}

// ------------------------------------------------------------------------------- throughput

export async function throughput(
  ctx: AppContext,
  org: OrgContext,
  query: { weeks: number; teamId?: string; projectId?: string },
): Promise<dashboardsContract.Throughput> {
  const scope = await resolveScope(ctx, org, query);
  const now = ctx.clock.now().toISOString();
  // Weeks are ISO weeks (Monday 00:00) in UTC; created/completed instants are bucketed with
  // date_trunc on the UTC wall clock. Archived issues still count: they were created/completed.
  const teamFilter = scope.teams.length
    ? sql`i.team_id = ANY(${sql.param(scope.teams)}::uuid[])`
    : sql`false`;
  const result = await ctx.db.execute(sql`
    WITH bounds AS (
      SELECT date_trunc('week', ${now}::timestamptz AT TIME ZONE 'UTC') AS current_week
    ), weeks AS (
      SELECT generate_series(
               b.current_week - (${query.weeks - 1} * interval '1 week'),
               b.current_week,
               interval '1 week') AS week_start
      FROM bounds b
    ), range AS (
      SELECT (min(week_start) AT TIME ZONE 'UTC') AS since FROM weeks
    ), scoped AS (
      SELECT i.created_at, i.completed_at
      FROM issues i, range r
      WHERE i.organization_id = ${org.id}
        AND ${teamFilter}
        ${query.projectId ? sql`AND i.project_id = ${query.projectId}` : sql``}
        AND (i.created_at >= r.since OR i.completed_at >= r.since)
    ), created AS (
      SELECT date_trunc('week', created_at AT TIME ZONE 'UTC') AS wk, count(*)::int AS n
      FROM scoped GROUP BY 1
    ), completed AS (
      SELECT date_trunc('week', completed_at AT TIME ZONE 'UTC') AS wk, count(*)::int AS n
      FROM scoped WHERE completed_at IS NOT NULL GROUP BY 1
    )
    SELECT to_char(w.week_start, 'YYYY-MM-DD') AS week_start,
           to_char(w.week_start, 'IYYY-"W"IW') AS iso_week,
           coalesce(c.n, 0) AS created,
           coalesce(d.n, 0) AS completed
    FROM weeks w
    LEFT JOIN created c ON c.wk = w.week_start
    LEFT JOIN completed d ON d.wk = w.week_start
    ORDER BY w.week_start`);
  const weeks = result.rows.map((r) => ({
    weekStart: String(r.week_start),
    isoWeek: String(r.iso_week),
    created: Number(r.created),
    completed: Number(r.completed),
  }));
  return {
    weeks,
    totals: {
      created: weeks.reduce((s, w) => s + w.created, 0),
      completed: weeks.reduce((s, w) => s + w.completed, 0),
    },
  };
}

// --------------------------------------------------------------------------------- overview

/** Monday..Sunday (ISO week) containing `today`. */
export function isoWeekBounds(today: string): { weekStart: string; weekEnd: string } {
  const weekStart = addDays(today, -((weekdayOf(today) + 6) % 7));
  return { weekStart, weekEnd: addDays(weekStart, 6) };
}

export async function overview(
  ctx: AppContext,
  org: OrgContext,
  query: { teamId?: string; projectId?: string; assigneeId?: string },
): Promise<dashboardsContract.Overview> {
  const scope = await resolveScope(ctx, org, query);
  const [user] = await ctx.db
    .select({ timezone: schema.users.timezone })
    .from(schema.users)
    .where(eq(schema.users.id, org.subject.userId))
    .limit(1);
  const timeZone = user && isValidTimeZone(user.timezone) ? user.timezone : 'UTC';
  const now = ctx.clock.now();
  const today = todayInTimeZone(timeZone, now);
  const { weekStart, weekEnd } = isoWeekBounds(today);
  const empty = { openIssues: 0, dueThisWeek: 0, overdue: 0, completedLast7Days: 0 };
  if (scope.teams.length === 0) return { ...empty, timeZone, today, weekStart, weekEnd };

  const open = inArray(ws.type, OPEN_STATE_TYPES);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const [row] = await ctx.db
    .select({
      openIssues: sql<number>`count(*) FILTER (WHERE ${open})`,
      dueThisWeek: sql<number>`count(*) FILTER (WHERE ${open} AND ${i.dueDate} >= ${today} AND ${i.dueDate} <= ${weekEnd})`,
      overdue: sql<number>`count(*) FILTER (WHERE ${open} AND ${i.dueDate} < ${today})`,
      completedLast7Days: sql<number>`count(*) FILTER (WHERE ${ws.type} = 'completed' AND ${i.completedAt} >= ${weekAgo.toISOString()}::timestamptz)`,
    })
    .from(i)
    .innerJoin(ws, eq(ws.id, i.stateId))
    .where(issueConditions(org, scope, query));
  return {
    openIssues: Number(row?.openIssues ?? 0),
    dueThisWeek: Number(row?.dueThisWeek ?? 0),
    overdue: Number(row?.overdue ?? 0),
    completedLast7Days: Number(row?.completedLast7Days ?? 0),
    timeZone,
    today,
    weekStart,
    weekEnd,
  };
}
