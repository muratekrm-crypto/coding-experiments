import { and, eq, inArray, isNotNull, isNull, sql, type SQL } from 'drizzle-orm';
import { isUuid } from '@nexus/shared';
import { type databasesContract as c } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { AppError, NotFoundError, ValidationError, type FieldIssue } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import {
  assertCanRead,
  byId,
  loadProperties,
  throwIfIssues,
  toRowDto,
  type DatabaseAccess,
} from './access';
import type { PropertyDef } from './model';
import {
  checkedExpr,
  decodeRowCursor,
  encodeRowCursor,
  filtersSql,
  groupSql,
  keysetSql,
  multiExpr,
  orderBySql,
  orderingHash,
  scalarExpr,
  sortKeys,
  type KeyValue,
} from './query-sql';
import {
  defaultViewConfig,
  readViewConfig,
  sanitizeViewConfig,
  validateFilters,
  validateGroupBy,
  validateSorts,
  type Filter,
  type FilterInput,
  type FilterMatch,
  type Sort,
} from './view-config';

const r = schema.databaseRows;

interface EffectiveQuery {
  props: PropertyDef[];
  map: Map<string, PropertyDef>;
  filters: Filter[];
  filterMatch: FilterMatch;
  sorts: Sort[];
  groupByPropertyId: string | null;
}

/** Combine the (optional) view's saved config with inline overrides, validated. */
async function resolveQuery(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
  q: {
    viewId?: string;
    filters?: FilterInput[];
    filterMatch?: FilterMatch;
    sorts?: Sort[];
  },
): Promise<EffectiveQuery> {
  const props = await loadProperties(ctx.db, org, access.database.id);
  const map = byId(props);
  let config = defaultViewConfig();
  if (q.viewId) {
    const [view] = await ctx.db
      .select({ config: schema.databaseViews.config })
      .from(schema.databaseViews)
      .where(
        and(
          eq(schema.databaseViews.id, q.viewId),
          eq(schema.databaseViews.databaseId, access.database.id),
          eq(schema.databaseViews.organizationId, org.id),
        ),
      )
      .limit(1);
    if (!view) throw new NotFoundError('View');
    config = sanitizeViewConfig(readViewConfig(view.config), map);
  }
  const issues: FieldIssue[] = [];
  let filters = config.filters;
  if (q.filters !== undefined) {
    const res = validateFilters(map, q.filters, 'query.filters');
    filters = res.filters;
    issues.push(...res.issues);
  }
  let sorts = config.sorts;
  if (q.sorts !== undefined) {
    const res = validateSorts(map, q.sorts, 'query.sorts');
    sorts = res.sorts;
    issues.push(...res.issues);
  }
  throwIfIssues(issues, 'Invalid query');
  return {
    props,
    map,
    filters,
    filterMatch: q.filterMatch ?? config.filterMatch,
    sorts,
    groupByPropertyId: config.groupByPropertyId,
  };
}

function resolveGroupProp(map: ReadonlyMap<string, PropertyDef>, id: string, path: string) {
  const res = validateGroupBy(map, id);
  if (!res.ok) throwIfIssues([{ path, message: res.message }], 'Invalid query');
  return (res as { ok: true; prop: PropertyDef }).prop;
}

/** Parse a group key from the query string for the given group-by property. */
function parseGroupKey(p: PropertyDef, raw: string): string | boolean | null {
  const bad = () =>
    new ValidationError('Invalid query', [{ path: 'query.groupKey', message: 'Unknown group' }]);
  if (p.type === 'checkbox') {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    throw bad();
  }
  if (raw === 'null') return null;
  const key = raw.toLowerCase();
  if (p.type === 'person') {
    if (!isUuid(key)) throw bad();
    return key;
  }
  if (!p.options.some((o) => o.id === key)) throw bad();
  return key;
}

export async function queryRows(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
  q: c.QueryRowsInput,
): Promise<{ data: c.DatabaseRow[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  assertCanRead(org, access);
  const eff = await resolveQuery(ctx, org, access, q);
  let groupCondition: SQL | undefined;
  if (q.groupKey !== undefined) {
    const groupId = q.groupByPropertyId ?? eff.groupByPropertyId;
    if (!groupId)
      throwIfIssues(
        [{ path: 'query.groupByPropertyId', message: 'A group key needs a group-by property' }],
        'Invalid query',
      );
    const prop = resolveGroupProp(eff.map, groupId!, 'query.groupByPropertyId');
    groupCondition = groupSql(prop, parseGroupKey(prop, q.groupKey));
  }

  const keys = sortKeys(eff.map, eff.sorts);
  const hash = orderingHash(eff.sorts, eff.map);
  let keyset: SQL | undefined;
  if (q.cursor) {
    const cursor = decodeRowCursor(q.cursor, hash, keys);
    if (!cursor)
      throw new ValidationError('Invalid query', [
        { path: 'query.cursor', message: 'Invalid or expired cursor' },
      ]);
    keyset = keysetSql(keys, cursor.values, cursor.id);
  }

  const rows = await ctx.db
    .select({
      row: r,
      keys: sql<KeyValue[]>`json_build_array(${sql.join(
        keys.map((k) => k.select),
        sql`, `,
      )})`,
    })
    .from(r)
    .where(
      and(
        eq(r.organizationId, org.id),
        eq(r.databaseId, access.database.id),
        q.archived ? isNotNull(r.archivedAt) : isNull(r.archivedAt),
        filtersSql(eff.map, eff.filters, eff.filterMatch),
        groupCondition,
        keyset,
      ),
    )
    .orderBy(...orderBySql(keys))
    .limit(q.limit + 1);

  const hasMore = rows.length > q.limit;
  const page = rows.slice(0, q.limit);
  const last = page.at(-1);
  return {
    data: page.map((x) => toRowDto(x.row, eff.props)),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeRowCursor(hash, last.keys, last.row.id) : null,
    },
  };
}

type GroupKey = string | boolean | null;
const keyOf = (k: GroupKey): string => (k === null ? '\u0000' : String(k));

/**
 * Board: rows grouped by a select / multi_select / checkbox / person property, with exact
 * per-group counts and the first `limitPerGroup` rows of each group (view filters and sorts
 * apply). A multi_select row appears in each of its options' groups. More rows of one group:
 * GET …/rows with groupByPropertyId + groupKey.
 */
export async function board(
  ctx: AppContext,
  org: OrgContext,
  access: DatabaseAccess,
  q: c.BoardQueryInput,
): Promise<c.Board> {
  assertCanRead(org, access);
  const eff = await resolveQuery(ctx, org, access, q);
  const groupId = q.groupByPropertyId ?? eff.groupByPropertyId;
  if (!groupId) throw new AppError('unprocessable', 'Choose a property to group the board by');
  const prop = resolveGroupProp(eff.map, groupId, 'query.groupByPropertyId');

  const lateral =
    prop.type === 'multi_select'
      ? sql`LEFT JOIN LATERAL jsonb_array_elements_text(${multiExpr(prop)}) AS g(key) ON true`
      : sql`LEFT JOIN LATERAL (SELECT ${prop.type === 'checkbox' ? checkedExpr(prop) : scalarExpr(prop)} AS key) AS g ON true`;
  const where = and(
    eq(r.organizationId, org.id),
    eq(r.databaseId, access.database.id),
    isNull(r.archivedAt),
    filtersSql(eff.map, eff.filters, eff.filterMatch),
  );
  const keys = sortKeys(eff.map, eff.sorts);

  const counts = await ctx.db.execute<{ key: GroupKey; n: number }>(sql`
    SELECT g.key AS key, count(*)::int AS n
    FROM ${r} ${lateral}
    WHERE ${where}
    GROUP BY g.key`);
  const firstRows = await ctx.db.execute<{ key: GroupKey; id: string }>(sql`
    SELECT t.key, t.id FROM (
      SELECT g.key AS key, ${r.id} AS id,
             row_number() OVER (PARTITION BY g.key ORDER BY ${sql.join(orderBySql(keys), sql`, `)}) AS rn
      FROM ${r} ${lateral}
      WHERE ${where!}
    ) t
    WHERE t.rn <= ${q.limitPerGroup}::int
    ORDER BY t.rn`);

  const ids = [...new Set(firstRows.rows.map((x) => x.id))];
  const rowById = new Map(
    ids.length === 0
      ? []
      : (
          await ctx.db
            .select()
            .from(r)
            .where(and(eq(r.organizationId, org.id), inArray(r.id, ids)))
        ).map((row) => [row.id, toRowDto(row, eff.props)] as const),
  );
  const countByKey = new Map(counts.rows.map((x) => [keyOf(x.key), Number(x.n)]));
  const rowsByKey = new Map<string, c.DatabaseRow[]>();
  for (const x of firstRows.rows) {
    const dto = rowById.get(x.id);
    if (!dto) continue;
    const list = rowsByKey.get(keyOf(x.key)) ?? [];
    list.push(dto);
    rowsByKey.set(keyOf(x.key), list);
  }

  let groupKeys: GroupKey[];
  if (prop.type === 'checkbox') groupKeys = [false, true];
  else if (prop.type === 'person') {
    const people = counts.rows
      .map((x) => x.key)
      .filter((k): k is string => typeof k === 'string' && isUuid(k));
    const users =
      people.length === 0
        ? []
        : await ctx.db
            .select({ id: schema.users.id, name: schema.users.name })
            .from(schema.users)
            .where(inArray(schema.users.id, people));
    const nameOf = new Map(users.map((u) => [u.id, u.name.toLowerCase()]));
    people.sort((a, b) => {
      const na = nameOf.get(a) ?? '';
      const nb = nameOf.get(b) ?? '';
      return na < nb ? -1 : na > nb ? 1 : a < b ? -1 : a > b ? 1 : 0;
    });
    groupKeys = [null, ...people];
  } else groupKeys = [null, ...prop.options.map((o) => o.id)];

  return {
    groupByPropertyId: prop.id,
    groups: groupKeys.map((key) => {
      const n = countByKey.get(keyOf(key)) ?? 0;
      const rows = rowsByKey.get(keyOf(key)) ?? [];
      return { key, count: n, rows, hasMore: n > rows.length };
    }),
  };
}
