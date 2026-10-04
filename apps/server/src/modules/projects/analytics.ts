import { and, count, eq, inArray, isNull, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { addDays, todayInTimeZone } from '@nexus/shared';
import type { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import type { OrgContext } from '../../http/route';
import { readableTeamIds } from '../../authz/resources';
import { ValidationError } from '../../lib/errors';
import { loadForRead } from './common';
import { countsByKey, emptyCounts, toProgress } from './progress';
import { weekSeries } from './weeks';

type ProjectAnalytics = projectsContract.ProjectAnalytics;
type StateTypeCounts = projectsContract.StateTypeCounts;

const i = schema.issues;
const ws = schema.workflowStates;

/** Postgres SQLSTATE 22023 (invalid_parameter_value) — e.g. a time zone it does not know. */
function isInvalidParameter(err: unknown): boolean {
  for (let cur: unknown = err, depth = 0; cur && depth < 4; depth++) {
    if (typeof cur === 'object' && (cur as { code?: unknown }).code === '22023') return true;
    cur = (cur as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Issue analytics for one project, restricted to issues in teams the caller can read.
 *
 * Weekly series: weeks start on Monday 00:00 in `timeZone`. Bucketing happens in Postgres on
 * the local calendar date (`instant AT TIME ZONE tz`), and the week list comes from the same
 * calendar arithmetic in JS, so empty weeks are filled with zeros.
 */
export async function projectAnalytics(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
  query: { weeks: number; timeZone: string },
): Promise<ProjectAnalytics> {
  await loadForRead(ctx.db, org, projectId);
  const readable = await readableTeamIds(ctx.db, org);
  const series = weekSeries(todayInTimeZone(query.timeZone, ctx.clock.now()), query.weeks);
  const empty: ProjectAnalytics = {
    projectId,
    weeks: query.weeks,
    timeZone: query.timeZone,
    progress: toProgress(emptyCounts()),
    byStateType: emptyCounts(),
    byAssignee: [],
    weekly: series.map((weekStart) => ({ weekStart, created: 0, completed: 0 })),
  };
  if (readable.length === 0) return empty;

  const inScope = and(
    eq(i.organizationId, org.id),
    eq(i.projectId, projectId),
    inArray(i.teamId, readable),
  );
  const first = series[0]!;
  const end = addDays(series.at(-1)!, 7); // exclusive
  const tz = query.timeZone;
  const localDate = (column: AnyColumn): SQL => sql`(${column} AT TIME ZONE ${tz})::date`;
  /** Monday of the local week, as YYYY-MM-DD. Grouped by ordinal: the tz is a bind parameter. */
  const weekOf = (column: AnyColumn): SQL<string> =>
    sql<string>`to_char(date_trunc('week', ${column} AT TIME ZONE ${tz}), 'YYYY-MM-DD')`;
  const inWindow = (column: AnyColumn): SQL =>
    sql`${localDate(column)} >= ${first}::date AND ${localDate(column)} < ${end}::date`;

  let rows: [
    Array<{ key: string | null; type: keyof StateTypeCounts; n: number }>,
    Array<{ week: string; n: number }>,
    Array<{ week: string; n: number }>,
  ];
  try {
    rows = await Promise.all([
      ctx.db
        .select({ key: i.assigneeId, type: ws.type, n: count() })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .where(and(inScope, isNull(i.archivedAt)))
        .groupBy(i.assigneeId, ws.type),
      ctx.db
        .select({ week: weekOf(i.createdAt), n: count() })
        .from(i)
        .where(and(inScope, inWindow(i.createdAt)))
        .groupBy(sql`1`),
      ctx.db
        .select({ week: weekOf(i.completedAt), n: count() })
        .from(i)
        .innerJoin(ws, eq(ws.id, i.stateId))
        .where(
          and(
            inScope,
            eq(ws.type, 'completed'),
            sql`${i.completedAt} IS NOT NULL`,
            inWindow(i.completedAt),
          ),
        )
        .groupBy(sql`1`),
    ]);
  } catch (err) {
    if (isInvalidParameter(err))
      throw new ValidationError('Unknown time zone', [
        { path: 'query.timeZone', message: 'Unknown time zone' },
      ]);
    throw err;
  }
  const [byAssigneeRows, createdRows, completedRows] = rows;

  const byState = emptyCounts();
  for (const r of byAssigneeRows) byState[r.type] += Number(r.n);

  const perAssignee = [...countsByKey(byAssigneeRows)]
    .map(([assigneeId, counts]) => ({ assigneeId, progress: toProgress(counts) }))
    .filter((a) => a.progress.total > 0);
  const assigneeIds = perAssignee.flatMap((a) => (a.assigneeId ? [a.assigneeId] : []));
  const users =
    assigneeIds.length === 0
      ? []
      : await ctx.db
          .select({
            id: schema.users.id,
            name: schema.users.name,
            avatarUrl: schema.users.avatarUrl,
          })
          .from(schema.users)
          .where(inArray(schema.users.id, assigneeIds));
  const userById = new Map(users.map((u) => [u.id, u]));
  const byAssignee = perAssignee
    .map((a) => ({
      assignee: a.assigneeId ? (userById.get(a.assigneeId) ?? null) : null,
      total: a.progress.total,
      completed: a.progress.completed,
      started: a.progress.started,
    }))
    .sort(
      (x, y) =>
        y.total - x.total ||
        // Unassigned last among equals, then by name for a stable order.
        Number(x.assignee === null) - Number(y.assignee === null) ||
        (x.assignee?.name ?? '').localeCompare(y.assignee?.name ?? '') ||
        (x.assignee?.id ?? '').localeCompare(y.assignee?.id ?? ''),
    );

  const created = new Map(createdRows.map((r) => [r.week, Number(r.n)]));
  const completed = new Map(completedRows.map((r) => [r.week, Number(r.n)]));
  return {
    ...empty,
    progress: toProgress(byState),
    byStateType: byState,
    byAssignee,
    weekly: series.map((weekStart) => ({
      weekStart,
      created: created.get(weekStart) ?? 0,
      completed: completed.get(weekStart) ?? 0,
    })),
  };
}
