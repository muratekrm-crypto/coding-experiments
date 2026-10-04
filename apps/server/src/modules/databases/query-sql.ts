import { createHash } from 'node:crypto';
import { and, or, sql, type SQL } from 'drizzle-orm';
import { decodeBase64Url, encodeBase64Url, isUuid, isValidDateOnly } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { PropertyDef } from './model';
import type { Filter, FilterMatch, Sort } from './view-config';

/**
 * Compiles validated filters / sorts into SQL over the `values` jsonb column.
 *
 * Every user-supplied value (property ids, option ids, filter operands, cursor keys) is a bound
 * parameter with an explicit cast; only fixed operator tokens are spliced into the statement.
 * Cell expressions are type-aware and total: a value of the wrong JSON type reads as empty
 * (`jsonb_typeof` guards) so a cast can never fail at query time.
 *
 * Semantics (mirrored by the in-memory reference implementation in the tests):
 *  - text / url / title: comparisons are case-insensitive (lower()); empty = missing or "".
 *  - negative operators (neq, not_contains, not_in) match empty cells.
 *  - checkbox: a missing cell is unchecked (false).
 *  - sorting: empty values last in both directions; text sorts by the lower-cased first
 *    DATABASE_TEXT_SORT_PREFIX characters in code-point order (COLLATE "C"); select sorts by option
 *    order, multi_select by its best (lowest-ordered) option, person by display name; the row's
 *    manual position and then its id break ties.
 */

const r = schema.databaseRows;

export type KeyKind = 'text' | 'number' | 'date' | 'bool' | 'int';

export interface SortKey {
  /** ORDER BY / comparison expression. */
  expr: SQL;
  /** Expression selected to build the cursor (same value as `expr`, JSON-friendly). */
  select: SQL;
  kind: KeyKind;
  desc: boolean;
  nullable: boolean;
}

// ---------------------------------------------------------------------- cell expressions

const cell = (p: PropertyDef): SQL => sql`(${r.values} -> ${p.id}::text)`;
const cellText = (p: PropertyDef): SQL => sql`(${r.values} ->> ${p.id}::text)`;
const typeIs = (p: PropertyDef, t: 'string' | 'number' | 'array'): SQL =>
  sql`jsonb_typeof(${cell(p)}) = ${t}::text`;

/** Text value or NULL when empty. */
export function textExpr(p: PropertyDef): SQL {
  if (p.isTitle) return sql`NULLIF(${r.title}, '')`;
  return sql`(CASE WHEN ${typeIs(p, 'string')} THEN NULLIF(${cellText(p)}, '') END)`;
}

export function numberExpr(p: PropertyDef): SQL {
  return sql`(CASE WHEN ${typeIs(p, 'number')} THEN (${cellText(p)})::float8 END)`;
}

export function dateExpr(p: PropertyDef): SQL {
  return sql`(CASE WHEN ${typeIs(p, 'string')} THEN (${cellText(p)})::date END)`;
}

/** Never NULL: missing = unchecked. */
export function checkedExpr(p: PropertyDef): SQL {
  return sql`COALESCE(${cell(p)} = 'true'::jsonb, false)`;
}

/** select option id / person user id, or NULL. */
export function scalarExpr(p: PropertyDef): SQL {
  return sql`(CASE WHEN ${typeIs(p, 'string')} THEN ${cellText(p)} END)`;
}

/** multi_select ids as a jsonb array (never NULL; empty array when unset). */
export function multiExpr(p: PropertyDef): SQL {
  return sql`(CASE WHEN ${typeIs(p, 'array')} THEN ${cell(p)} ELSE '[]'::jsonb END)`;
}

// ---------------------------------------------------------------------------------- filters

const pos = (cond: SQL): SQL => sql`COALESCE(${cond}, false)`;
const neg = (cond: SQL): SQL => sql`NOT COALESCE(${cond}, false)`;
const jsonList = (v: unknown): string => JSON.stringify(Array.isArray(v) ? v : []);

function textFilter(t: SQL, f: Filter): SQL {
  const v = sql`lower(${String(f.value ?? '')}::text)`;
  const lt = sql`lower(${t})`;
  switch (f.op) {
    case 'eq':
      return pos(sql`${lt} = ${v}`);
    case 'neq':
      return neg(sql`${lt} = ${v}`);
    case 'contains':
      return pos(sql`strpos(${lt}, ${v}) > 0`);
    case 'not_contains':
      return neg(sql`strpos(${lt}, ${v}) > 0`);
    case 'starts_with':
      return pos(sql`starts_with(${lt}, ${v})`);
    case 'ends_with':
      return pos(sql`right(${lt}, char_length(${v})) = ${v}`);
    case 'is_empty':
      return sql`${t} IS NULL`;
    case 'is_not_empty':
      return sql`${t} IS NOT NULL`;
    default:
      throw new Error(`unsupported text operator ${f.op}`);
  }
}

function compare(expr: SQL, op: string, operand: SQL): SQL {
  return pos(sql`${expr} ${sql.raw(op)} ${operand}`);
}

const RANGE_OPS: Partial<Record<Filter['op'], string>> = {
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  before: '<',
  after: '>',
  on_or_before: '<=',
  on_or_after: '>=',
};

function orderedFilter(expr: SQL, operand: SQL, f: Filter): SQL {
  if (f.op === 'is_empty') return sql`${expr} IS NULL`;
  if (f.op === 'is_not_empty') return sql`${expr} IS NOT NULL`;
  if (f.op === 'eq') return compare(expr, '=', operand);
  if (f.op === 'neq') return neg(sql`${expr} = ${operand}`);
  const op = RANGE_OPS[f.op];
  if (!op) throw new Error(`unsupported operator ${f.op}`);
  return compare(expr, op, operand);
}

/** Compile one validated filter. */
export function filterSql(p: PropertyDef, f: Filter): SQL {
  const type = p.isTitle ? 'text' : p.type;
  switch (type) {
    case 'text':
    case 'url':
      return textFilter(textExpr(p), f);
    case 'number':
      return orderedFilter(numberExpr(p), sql`${Number(f.value ?? 0)}::float8`, f);
    case 'date':
      return orderedFilter(dateExpr(p), sql`${String(f.value ?? '')}::date`, f);
    case 'checkbox': {
      const operand = sql`${f.value === true}::boolean`;
      return f.op === 'neq'
        ? sql`${checkedExpr(p)} <> ${operand}`
        : sql`${checkedExpr(p)} = ${operand}`;
    }
    case 'select':
    case 'person': {
      const s = scalarExpr(p);
      switch (f.op) {
        case 'eq':
          return pos(sql`${s} = ${String(f.value)}::text`);
        case 'neq':
          return neg(sql`${s} = ${String(f.value)}::text`);
        case 'in':
          return pos(sql`jsonb_exists(${jsonList(f.value)}::jsonb, ${s})`);
        case 'not_in':
          return neg(sql`jsonb_exists(${jsonList(f.value)}::jsonb, ${s})`);
        case 'is_empty':
          return sql`${s} IS NULL`;
        case 'is_not_empty':
          return sql`${s} IS NOT NULL`;
        default:
          throw new Error(`unsupported operator ${f.op}`);
      }
    }
    case 'multi_select': {
      const m = multiExpr(p);
      switch (f.op) {
        case 'contains':
          return sql`jsonb_exists(${m}, ${String(f.value)}::text)`;
        case 'not_contains':
          return sql`NOT jsonb_exists(${m}, ${String(f.value)}::text)`;
        case 'contains_any':
          return sql`jsonb_exists_any(${m}, ARRAY(SELECT jsonb_array_elements_text(${jsonList(f.value)}::jsonb)))`;
        case 'contains_all':
          return sql`(${m} @> ${jsonList(f.value)}::jsonb)`;
        case 'is_empty':
          return sql`jsonb_array_length(${m}) = 0`;
        case 'is_not_empty':
          return sql`jsonb_array_length(${m}) > 0`;
        default:
          throw new Error(`unsupported operator ${f.op}`);
      }
    }
  }
}

/** AND / OR of the compiled filters (undefined when there are none). */
export function filtersSql(
  props: ReadonlyMap<string, PropertyDef>,
  filters: readonly Filter[],
  match: FilterMatch,
): SQL | undefined {
  const parts = filters.flatMap((f) => {
    const p = props.get(f.propertyId);
    return p ? [filterSql(p, f)] : [];
  });
  if (parts.length === 0) return undefined;
  return match === 'any' ? or(...parts) : and(...parts);
}

// ------------------------------------------------------------------------------------ groups

/** Membership condition of a board group (`key` null = the "no value" group). */
export function groupSql(p: PropertyDef, key: string | boolean | null): SQL {
  switch (p.type) {
    case 'checkbox':
      return key === true ? checkedExpr(p) : sql`NOT ${checkedExpr(p)}`;
    case 'multi_select':
      return key === null
        ? sql`jsonb_array_length(${multiExpr(p)}) = 0`
        : sql`jsonb_exists(${multiExpr(p)}, ${String(key)}::text)`;
    default:
      return key === null
        ? sql`${scalarExpr(p)} IS NULL`
        : pos(sql`${scalarExpr(p)} = ${String(key)}::text`);
  }
}

// ------------------------------------------------------------------------------------- sorts

const UUID_PATTERN =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

function optionIndexMap(p: PropertyDef): string {
  return JSON.stringify(Object.fromEntries(p.options.map((o, i) => [o.id, i])));
}

function textKey(t: SQL): SQL {
  return sql`(lower(left(${t}, ${c.DATABASE_TEXT_SORT_PREFIX}::int)) COLLATE "C")`;
}

export function sortKeyFor(p: PropertyDef, direction: 'asc' | 'desc'): SortKey {
  const desc = direction === 'desc';
  const type = p.isTitle ? 'text' : p.type;
  switch (type) {
    case 'text':
    case 'url': {
      const e = textKey(textExpr(p));
      return { expr: e, select: e, kind: 'text', desc, nullable: true };
    }
    case 'number': {
      const e = numberExpr(p);
      return { expr: e, select: e, kind: 'number', desc, nullable: true };
    }
    case 'date': {
      const e = dateExpr(p);
      return {
        expr: e,
        select: sql`to_char(${e}, 'YYYY-MM-DD')`,
        kind: 'date',
        desc,
        nullable: true,
      };
    }
    case 'checkbox': {
      const e = checkedExpr(p);
      return { expr: e, select: e, kind: 'bool', desc, nullable: false };
    }
    case 'select': {
      const e = sql`((${optionIndexMap(p)}::jsonb ->> ${scalarExpr(p)}))::int`;
      return { expr: e, select: e, kind: 'int', desc, nullable: true };
    }
    case 'multi_select': {
      const e = sql`(SELECT min((${optionIndexMap(p)}::jsonb ->> e.id)::int) FROM jsonb_array_elements_text(${multiExpr(p)}) AS e(id))`;
      return { expr: e, select: e, kind: 'int', desc, nullable: true };
    }
    case 'person': {
      const s = scalarExpr(p);
      const name = sql`(SELECT u.name FROM ${schema.users} u WHERE u.id = (CASE WHEN ${s} ~ ${UUID_PATTERN}::text THEN ${s}::uuid END))`;
      const e = textKey(name);
      return { expr: e, select: e, kind: 'text', desc, nullable: true };
    }
  }
}

const POSITION_KEY: SortKey = {
  expr: sql`${r.position}`,
  select: sql`${r.position}`,
  kind: 'number',
  desc: false,
  nullable: false,
};

/** User sorts followed by the implicit (position) key; `id` is always the final tie-breaker. */
export function sortKeys(
  props: ReadonlyMap<string, PropertyDef>,
  sorts: readonly Sort[],
): SortKey[] {
  const keys = sorts.flatMap((s) => {
    const p = props.get(s.propertyId);
    return p ? [sortKeyFor(p, s.direction)] : [];
  });
  return [...keys, POSITION_KEY];
}

export function orderBySql(keys: readonly SortKey[]): SQL[] {
  return [
    ...keys.map((k) => sql`${k.expr} ${sql.raw(k.desc ? 'DESC' : 'ASC')} NULLS LAST`),
    sql`${r.id} ASC`,
  ];
}

// -------------------------------------------------------------------------------- keyset

export type KeyValue = string | number | boolean | null;

function typed(k: SortKey, v: KeyValue): SQL {
  switch (k.kind) {
    case 'text':
      return sql`${v}::text`;
    case 'number':
      return sql`${v}::float8`;
    case 'date':
      return sql`${v}::date`;
    case 'bool':
      return sql`${v}::boolean`;
    case 'int':
      return sql`${v}::int`;
  }
}

/** Rows strictly after (values…, id) in the (keys…, id ASC) order, with NULLS LAST everywhere. */
export function keysetSql(keys: readonly SortKey[], values: readonly KeyValue[], id: string): SQL {
  const equal = (j: number) =>
    sql`${keys[j]!.expr} IS NOT DISTINCT FROM ${typed(keys[j]!, values[j]!)}`;
  const disjuncts: SQL[] = [];
  keys.forEach((k, i) => {
    const v = values[i]!;
    if (v === null) return; // nothing sorts strictly after an empty value (empties are last)
    const cmp = sql`${k.expr} ${sql.raw(k.desc ? '<' : '>')} ${typed(k, v)}`;
    const after = k.nullable ? sql`(${cmp} OR ${k.expr} IS NULL)` : cmp;
    disjuncts.push(and(...keys.slice(0, i).map((_, j) => equal(j)), after)!);
  });
  disjuncts.push(and(...keys.map((_, j) => equal(j)), sql`${r.id} > ${id}::uuid`)!);
  return sql`(${or(...disjuncts)!})`;
}

// -------------------------------------------------------------------------------- cursors

/** Identifies the ordering a cursor belongs to (a cursor from another sort is rejected). */
export function orderingHash(
  sorts: readonly Sort[],
  props: ReadonlyMap<string, PropertyDef>,
): string {
  const spec = sorts.map((s) => [s.propertyId, s.direction, props.get(s.propertyId)?.type ?? '']);
  return createHash('sha256').update(JSON.stringify(spec)).digest('base64url').slice(0, 12);
}

export function encodeRowCursor(hash: string, values: readonly KeyValue[], id: string): string {
  return encodeBase64Url(JSON.stringify({ h: hash, v: values, id }));
}

function validKeyValue(k: SortKey, v: unknown): v is KeyValue {
  if (v === null) return k.nullable;
  switch (k.kind) {
    case 'text':
      return typeof v === 'string' && v.length <= c.DATABASE_TEXT_SORT_PREFIX * 2;
    case 'number':
      return typeof v === 'number' && Number.isFinite(v);
    case 'date':
      return typeof v === 'string' && isValidDateOnly(v);
    case 'bool':
      return typeof v === 'boolean';
    case 'int':
      return typeof v === 'number' && Number.isInteger(v);
  }
}

/** Decode and validate a cursor against the current ordering; null when unusable. */
export function decodeRowCursor(
  raw: string,
  hash: string,
  keys: readonly SortKey[],
): { values: KeyValue[]; id: string } | null {
  const json = decodeBase64Url(raw);
  if (json === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { h, v, id } = parsed as { h?: unknown; v?: unknown; id?: unknown };
  if (h !== hash || typeof id !== 'string' || !isUuid(id) || !Array.isArray(v)) return null;
  if (v.length !== keys.length || !v.every((value, i) => validKeyValue(keys[i]!, value)))
    return null;
  return { values: v as KeyValue[], id };
}
