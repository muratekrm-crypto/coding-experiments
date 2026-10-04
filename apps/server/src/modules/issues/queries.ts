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
  parseIssueIdentifier,
  type CursorValue,
} from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { authorize, loadTeam } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { ValidationError } from '../../lib/errors';
import { escapeLike } from '../organizations/service';
import { toIssueSummaries } from './dto';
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

export async function listIssues(
  ctx: AppContext,
  org: OrgContext,
  query: ListIssuesQuery,
): Promise<{ data: IssueSummary[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const { viewer, teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0) return { data: [], pageInfo: { nextCursor: null, hasMore: false } };

  const spec = sortSpec(query.sort, query.order);
  const conds = filterConditions(org, query, teamIds);
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor);
    if (!cursor || !isValidCursorKey(query.sort, cursor.k) || !/^[0-9a-f-]{36}$/i.test(cursor.id))
      throw new ValidationError('Invalid cursor', [
        { path: 'query.cursor', message: 'Invalid or mismatched cursor' },
      ]);
    const cmp = query.order === 'asc' ? sql`>` : sql`<`;
    conds.push(sql`(${spec.expr}, ${i.id}) ${cmp} (${spec.param(cursor.k)}, ${cursor.id}::uuid)`);
  }
  const dir = query.order === 'asc' ? sql`ASC` : sql`DESC`;
  const rows = await ctx.db
    .select({ issue: i, key: spec.keyText })
    .from(i)
    .where(and(...conds))
    .orderBy(sql`${spec.expr} ${dir}`, sql`${i.id} ${dir}`)
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: await toIssueSummaries(
      ctx.db,
      org.id,
      page.map((r) => r.issue),
      viewer,
    ),
    pageInfo: {
      hasMore,
      nextCursor:
        hasMore && last ? encodeCursor({ k: spec.parseKey(last.key), id: last.issue.id }) : null,
    },
  };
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
  query: { from: string; to: string; teamId?: string; assigneeId?: string },
): Promise<{ data: IssueSummary[]; truncated: boolean }> {
  if (diffInDays(query.to, query.from) > CALENDAR_MAX_DAYS)
    throw new ValidationError(`The range may span at most ${CALENDAR_MAX_DAYS} days`, [
      { path: 'query.to', message: 'Range too large' },
    ]);
  const { viewer, teamIds } = await scope(ctx, org, query.teamId);
  if (teamIds.length === 0) return { data: [], truncated: false };
  const conds = filterConditions(
    org,
    { dueFrom: query.from, dueTo: query.to, assigneeId: query.assigneeId },
    teamIds,
  );
  const rows = await ctx.db
    .select()
    .from(i)
    .where(and(...conds, sql`${i.dueDate} IS NOT NULL`))
    .orderBy(i.dueDate, sql`(CASE WHEN ${i.priority} = 0 THEN 5 ELSE ${i.priority} END)`, i.id)
    .limit(CALENDAR_LIMIT + 1);
  return {
    data: await toIssueSummaries(ctx.db, org.id, rows.slice(0, CALENDAR_LIMIT), viewer),
    truncated: rows.length > CALENDAR_LIMIT,
  };
}
