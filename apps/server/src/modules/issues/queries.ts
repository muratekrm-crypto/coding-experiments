import {
  and,
  count,
  countDistinct,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  decodeCursor,
  diffInDays,
  encodeCursor,
  isUuid,
  parseIssueIdentifier,
  type CursorValue,
} from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { authorize, loadTeam, type IssueRow, issueColumns } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { ValidationError } from '../../lib/errors';
import { escapeLike } from '../organizations/service';
import { toIssueSummaries, type Viewer } from './dto';
import { viewerOf } from './internal';
import { isValidCursorKey, NO_DUE_ASC, NO_DUE_DESC } from './logic';

type IssueCounts = issuesContract.IssueCounts;
type IssueFilters = issuesContract.IssueFilters;
type IssueGroupBy = issuesContract.IssueGroupBy;
type IssueSort = issuesContract.IssueSort;
type IssueSummary = issuesContract.IssueSummary;
type ListIssuesQuery = issuesContract.ListIssuesQuery;

/**
 * Issue lists, grouped counts and the calendar. Every query is restricted to the
 * organization AND to the teams the caller can read (`readableTeamIds`); an explicitly
 * requested team the caller cannot read is a 404, like every other access path.
 */

const i = schema.issues;

async function scope(ctx: AppContext, org: OrgContext, teamId: string | undefined) {
  const viewer = await viewerOf(ctx.db, org);
  if (teamId) {
    const team = await loadTeam(ctx.db, org, teamId);
    authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
  }
  const teamIds = teamId ? [teamId] : [...viewer.readableTeamIds];
  return { viewer, teamIds };
}

function filterConditions(org: OrgContext, f: IssueFilters, teamIds: string[]): SQL[] {
  const me = org.subject.userId;
  const conds: (SQL | undefined)[] = [eq(i.organizationId, org.id), inArray(i.teamId, teamIds)];
  if (!f.includeArchived) conds.push(isNull(i.archivedAt));
  if (f.stateIds?.length) conds.push(inArray(i.stateId, f.stateIds));
  if (f.stateTypes?.length)
    conds.push(
      inArray(
        i.stateId,
        sql`(SELECT ws.id FROM ${schema.workflowStates} ws WHERE ws.organization_id = ${org.id} AND ws.type IN (${sql.join(
          f.stateTypes.map((t) => sql`${t}`),
          sql`, `,
        )}))`,
      ),
    );
  if (f.assigneeId === 'none') conds.push(isNull(i.assigneeId));
  else if (f.assigneeId) conds.push(eq(i.assigneeId, f.assigneeId === 'me' ? me : f.assigneeId));
  if (f.creatorId) conds.push(eq(i.creatorId, f.creatorId === 'me' ? me : f.creatorId));
  if (f.projectId === 'none') conds.push(isNull(i.projectId));
  else if (f.projectId) conds.push(eq(i.projectId, f.projectId));
  if (f.milestoneId) conds.push(eq(i.milestoneId, f.milestoneId));
  if (f.labelIds?.length)
    conds.push(
      sql`EXISTS (SELECT 1 FROM ${schema.issueLabels} il WHERE il.issue_id = ${i.id} AND il.label_id IN (${sql.join(
        f.labelIds.map((id) => sql`${id}::uuid`),
        sql`, `,
      )}))`,
    );
  if (f.priorities?.length) conds.push(inArray(i.priority, f.priorities));
  if (f.parentId === 'none') conds.push(isNull(i.parentId));
  else if (f.parentId) conds.push(eq(i.parentId, f.parentId));
  if (f.dueFrom) conds.push(gte(i.dueDate, f.dueFrom));
  if (f.dueTo) conds.push(lte(i.dueDate, f.dueTo));
  if (f.q) conds.push(searchCondition(org.id, f.q));
  return conds.filter((c): c is SQL => c !== undefined);
}

/** Title substring (trigram index) or identifier ("ENG-42") / bare number ("42"). */
function searchCondition(orgId: string, q: string): SQL {
  const parts: SQL[] = [ilike(i.title, `%${escapeLike(q)}%`)];
  const ident = parseIssueIdentifier(q);
  if (ident) {
    parts.push(
      and(
        eq(i.number, ident.number),
        sql`${i.teamId} IN (SELECT t.id FROM ${schema.teams} t WHERE t.organization_id = ${orgId} AND t.key = ${ident.teamKey})`,
      )!,
    );
  } else if (/^\d{1,9}$/.test(q)) {
    parts.push(eq(i.number, Number(q)));
  }
  return or(...parts)!;
}

// --------------------------------------------------------------------------------- sorting

interface SortSpec {
  /** Sort expression (ties broken by id in the same direction). */
  expr: SQL;
  /** The expression rendered for the cursor (exact round trip). */
  keyText: SQL<string>;
  parseKey: (text: string) => CursorValue;
  /** The cursor value bound with the column's type. */
  param: (k: CursorValue) => SQL;
}

function sortSpec(sort: IssueSort, order: 'asc' | 'desc'): SortSpec {
  switch (sort) {
    case 'updatedAt':
    case 'createdAt': {
      const col = sort === 'updatedAt' ? i.updatedAt : i.createdAt;
      return {
        expr: sql`${col}`,
        // Microsecond precision: JS Dates would truncate and break keyset comparisons.
        keyText: sql<string>`to_char(${col} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        parseKey: (t) => t,
        param: (k) => sql`${k}::timestamptz`,
      };
    }
    case 'priority': {
      const expr = sql`(CASE WHEN ${i.priority} = 0 THEN 5 ELSE ${i.priority} END)`;
      return {
        expr,
        keyText: sql<string>`${expr}::text`,
        parseKey: Number,
        param: (k) => sql`${k}::int`,
      };
    }
    case 'dueDate': {
      const sentinel = order === 'asc' ? NO_DUE_ASC : NO_DUE_DESC;
      const expr = sql`coalesce(${i.dueDate}, ${sentinel}::date)`;
      return {
        expr,
        keyText: sql<string>`to_char(${expr}, 'YYYY-MM-DD')`,
        parseKey: (t) => t,
        param: (k) => sql`${k}::date`,
      };
    }
    case 'sortOrder':
      return {
        expr: sql`${i.sortOrder}`,
        keyText: sql<string>`${i.sortOrder}::text`,
        parseKey: Number,
        param: (k) => sql`${k}::float8`,
      };
    case 'number':
      return {
        expr: sql`${i.number}`,
        keyText: sql<string>`${i.number}::text`,
        parseKey: Number,
        param: (k) => sql`${k}::int`,
      };
  }
}

/** Keyset condition for `query.cursor` (400 when malformed or issued for another sort). */
function cursorCondition(query: ListIssuesQuery, spec: SortSpec): SQL | undefined {
  if (!query.cursor) return undefined;
  const cursor = decodeCursor(query.cursor);
  if (!cursor || !isValidCursorKey(query.sort, cursor.k) || !/^[0-9a-f-]{36}$/i.test(cursor.id))
    throw new ValidationError('Invalid cursor', [
      { path: 'query.cursor', message: 'Invalid or mismatched cursor' },
    ]);
  const cmp = query.order === 'asc' ? sql`>` : sql`<`;
  return sql`(${spec.expr}, ${i.id}) ${cmp} (${spec.param(cursor.k)}, ${cursor.id}::uuid)`;
}

/** One page of issue rows, each with the cursor that resumes the list right after it. */
export interface IssueRowPage {
  rows: Array<{ issue: IssueRow; cursor: string }>;
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

const EMPTY_ROW_PAGE: IssueRowPage = { rows: [], pageInfo: { nextCursor: null, hasMore: false } };

function rowPage(
  fetched: ReadonlyArray<{ issue: IssueRow; key: string }>,
  limit: number,
  spec: SortSpec,
): IssueRowPage {
  const hasMore = fetched.length > limit;
  const rows = fetched.slice(0, limit).map((r) => ({
    issue: r.issue,
    cursor: encodeCursor({ k: spec.parseKey(r.key), id: r.issue.id }),
  }));
  return {
    rows,
    pageInfo: { hasMore, nextCursor: hasMore ? (rows.at(-1)?.cursor ?? null) : null },
  };
}

/**
 * The issue list as rows (REST assembles summaries from it; GraphQL resolves fields lazily).
 * Restricted to the organization and the caller's readable teams.
 */
export async function listIssueRows(
  ctx: AppContext,
  org: OrgContext,
  query: ListIssuesQuery,
): Promise<IssueRowPage & { viewer: Viewer }> {
  const { viewer, teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0) return { ...EMPTY_ROW_PAGE, viewer };

  const spec = sortSpec(query.sort, query.order);
  const conds = filterConditions(org, query, teamIds);
  const after = cursorCondition(query, spec);
  if (after) conds.push(after);
  const dir = query.order === 'asc' ? sql`ASC` : sql`DESC`;
  const rows = await ctx.db
    .select({ issue: issueColumns, key: spec.keyText })
    .from(i)
    .where(and(...conds))
    .orderBy(sql`${spec.expr} ${dir}`, sql`${i.id} ${dir}`)
    .limit(query.limit + 1);
  return { ...rowPage(rows, query.limit, spec), viewer };
}

export async function listIssues(
  ctx: AppContext,
  org: OrgContext,
  query: ListIssuesQuery,
): Promise<{ data: IssueSummary[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const { viewer, rows, pageInfo } = await listIssueRows(ctx, org, query);
  return {
    data: await toIssueSummaries(
      ctx.db,
      org.id,
      rows.map((r) => r.issue),
      viewer,
    ),
    pageInfo,
  };
}

/** Columns a batched issue list can be partitioned by (a team's, project's or parent's issues). */
export type IssuePartition = 'teamId' | 'projectId' | 'parentId';

/**
 * The same list as `listIssueRows` for several partitions at once — one query with
 * row_number() per partition (GraphQL nested connections, e.g. every team's first 5 issues).
 * Filters, ordering, cursor rules and readable-team restriction are identical; a cursor applies
 * to every partition.
 */
export async function listIssueRowsByPartition(
  ctx: AppContext,
  org: OrgContext,
  query: ListIssuesQuery,
  by: IssuePartition,
  partitionIds: readonly string[],
): Promise<Map<string, IssueRowPage>> {
  const out = new Map<string, IssueRowPage>(partitionIds.map((id) => [id, EMPTY_ROW_PAGE]));
  const ids = [...new Set(partitionIds)].filter(isUuid);
  const { teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0 || ids.length === 0) return out;

  const spec = sortSpec(query.sort, query.order);
  const column = i[by];
  const conds = [...filterConditions(org, query, teamIds), inArray(column, ids)];
  const after = cursorCondition(query, spec);
  if (after) conds.push(after);
  const dir = query.order === 'asc' ? sql`ASC` : sql`DESC`;
  const ranked = ctx.db
    .select({
      id: i.id,
      partitionId: sql<string>`${column}`.as('partition_id'),
      key: spec.keyText.as('sort_key'),
      rn: sql<number>`row_number() OVER (PARTITION BY ${column} ORDER BY ${spec.expr} ${dir}, ${i.id} ${dir})`.as(
        'rn',
      ),
    })
    .from(i)
    .where(and(...conds))
    .as('ranked');
  const rows = await ctx.db
    .select({
      issue: issueColumns,
      partitionId: ranked.partitionId,
      key: ranked.key,
      rn: ranked.rn,
    })
    .from(ranked)
    .innerJoin(i, eq(i.id, ranked.id))
    .where(lte(ranked.rn, query.limit + 1))
    .orderBy(ranked.partitionId, ranked.rn);
  const grouped = new Map<string, Array<{ issue: IssueRow; key: string }>>();
  for (const r of rows) {
    const list = grouped.get(r.partitionId) ?? [];
    list.push({ issue: r.issue, key: r.key });
    grouped.set(r.partitionId, list);
  }
  for (const [id, list] of grouped) out.set(id, rowPage(list, query.limit, spec));
  return out;
}

// ---------------------------------------------------------------------------------- counts

export async function countIssues(
  ctx: AppContext,
  org: OrgContext,
  query: IssueFilters & { groupBy: IssueGroupBy },
): Promise<IssueCounts> {
  const { teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0) return { groupBy: query.groupBy, data: [], total: 0 };
  const where = and(...filterConditions(org, query, teamIds));

  let rows: Array<{ key: string | null; count: number }>;
  if (query.groupBy === 'label') {
    const il = schema.issueLabels;
    rows = await ctx.db
      .select({ key: sql<string | null>`${il.labelId}::text`, count: countDistinct(i.id) })
      .from(i)
      .leftJoin(il, eq(il.issueId, i.id))
      .where(where)
      .groupBy(il.labelId);
  } else {
    const column = {
      state: sql<string | null>`${i.stateId}::text`,
      assignee: sql<string | null>`${i.assigneeId}::text`,
      priority: sql<string | null>`${i.priority}::text`,
      project: sql<string | null>`${i.projectId}::text`,
    }[query.groupBy];
    rows = await ctx.db
      .select({ key: column, count: count() })
      .from(i)
      .where(where)
      .groupBy(column);
  }
  const [total] = await ctx.db.select({ n: count() }).from(i).where(where);
  return {
    groupBy: query.groupBy,
    data: rows
      .map((r) => ({ key: r.key, count: Number(r.count) }))
      .sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key))),
    total: Number(total?.n ?? 0),
  };
}

// -------------------------------------------------------------------------------- calendar

const CALENDAR_MAX_DAYS = 366;
const CALENDAR_LIMIT = 500;

export async function calendarIssues(
  ctx: AppContext,
  org: OrgContext,
  query: { from: string; to: string; teamId?: string; assigneeId?: string; projectId?: string },
): Promise<{ data: IssueSummary[]; truncated: boolean }> {
  if (diffInDays(query.to, query.from) > CALENDAR_MAX_DAYS)
    throw new ValidationError(`The range may span at most ${CALENDAR_MAX_DAYS} days`, [
      { path: 'query.to', message: 'Range too large' },
    ]);
  const { viewer, teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0) return { data: [], truncated: false };
  const conds = filterConditions(
    org,
    {
      dueFrom: query.from,
      dueTo: query.to,
      assigneeId: query.assigneeId,
      projectId: query.projectId,
    },
    teamIds,
  );
  const rows = await ctx.db
    .select(issueColumns)
    .from(i)
    .where(and(...conds, sql`${i.dueDate} IS NOT NULL`))
    .orderBy(i.dueDate, sql`(CASE WHEN ${i.priority} = 0 THEN 5 ELSE ${i.priority} END)`, i.id)
    .limit(CALENDAR_LIMIT + 1);
  return {
    data: await toIssueSummaries(ctx.db, org.id, rows.slice(0, CALENDAR_LIMIT), viewer),
    truncated: rows.length > CALENDAR_LIMIT,
  };
}
