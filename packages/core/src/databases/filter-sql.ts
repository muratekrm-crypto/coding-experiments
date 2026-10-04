import { Prisma } from '@nexus/db';
import {
  SORTABLE_TYPES,
  type DatabaseFilter,
  type DatabasePropertyLike,
  type DatabaseSort,
  type SelectOption,
} from '@nexus/shared';

/*
 * Compiles database-view filters and sorts to SQL over `database_rows.values` (JSONB).
 * Semantics are defined by the reference implementation in
 * packages/shared/src/domain/database.ts; every branch here mirrors one there.
 * All user input (property ids, values) is bound as parameters — never interpolated.
 */

const v = (propId: string) => Prisma.sql`r."values" -> ${propId}`;
const t = (propId: string) => Prisma.sql`r."values" ->> ${propId}`;
const typeOf = (propId: string) => Prisma.sql`jsonb_typeof(r."values" -> ${propId})`;

function isEmpty(propId: string): Prisma.Sql {
  return Prisma.sql`(${v(propId)} IS NULL OR ${v(propId)} = 'null'::jsonb OR ${v(propId)} = '""'::jsonb OR ${v(propId)} = '[]'::jsonb)`;
}

export function filterSql(filter: DatabaseFilter, prop: DatabasePropertyLike): Prisma.Sql {
  const p = prop.id;
  if (filter.op === 'is_empty') return isEmpty(p);
  if (filter.op === 'is_not_empty') return Prisma.sql`NOT ${isEmpty(p)}`;
  const value = filter.value;
  switch (prop.type) {
    case 'TEXT':
    case 'URL': {
      const q = typeof value === 'string' ? value : '';
      const text = Prisma.sql`lower(CASE WHEN ${typeOf(p)} = 'string' THEN ${t(p)} ELSE '' END)`;
      switch (filter.op) {
        case 'contains':
          return Prisma.sql`(NOT ${isEmpty(p)} AND strpos(${text}, lower(${q})) > 0)`;
        case 'not_contains':
          return Prisma.sql`(${isEmpty(p)} OR strpos(${text}, lower(${q})) = 0)`;
        case 'eq':
          return Prisma.sql`(NOT ${isEmpty(p)} AND ${text} = lower(${q}))`;
        case 'neq':
          return Prisma.sql`(${isEmpty(p)} OR ${text} <> lower(${q}))`;
        case 'starts_with':
          return Prisma.sql`(NOT ${isEmpty(p)} AND starts_with(${text}, lower(${q})))`;
        default:
          return Prisma.sql`FALSE`;
      }
    }
    case 'NUMBER': {
      const n = typeof value === 'number' ? value : 0;
      const num = Prisma.sql`(${t(p)})::numeric`;
      const isNum = Prisma.sql`${typeOf(p)} = 'number'`;
      switch (filter.op) {
        case 'eq':
          return Prisma.sql`(${isNum} AND ${num} = ${n}::numeric)`;
        case 'neq':
          return Prisma.sql`(${typeOf(p)} IS DISTINCT FROM 'number' OR ${num} <> ${n}::numeric)`;
        case 'gt':
          return Prisma.sql`(${isNum} AND ${num} > ${n}::numeric)`;
        case 'gte':
          return Prisma.sql`(${isNum} AND ${num} >= ${n}::numeric)`;
        case 'lt':
          return Prisma.sql`(${isNum} AND ${num} < ${n}::numeric)`;
        case 'lte':
          return Prisma.sql`(${isNum} AND ${num} <= ${n}::numeric)`;
        default:
          return Prisma.sql`FALSE`;
      }
    }
    case 'SELECT': {
      const isStr = Prisma.sql`${typeOf(p)} = 'string'`;
      switch (filter.op) {
        case 'eq':
          return Prisma.sql`(${isStr} AND ${t(p)} = ${String(value ?? '')})`;
        case 'neq':
          return Prisma.sql`(${typeOf(p)} IS DISTINCT FROM 'string' OR ${t(p)} <> ${String(value ?? '')})`;
        case 'in': {
          const list = Array.isArray(value) ? value.map(String) : [];
          return Prisma.sql`(${isStr} AND ${t(p)} = ANY (${list}::text[]))`;
        }
        default:
          return Prisma.sql`FALSE`;
      }
    }
    case 'MULTI_SELECT':
    case 'PERSON': {
      const target =
        typeof value === 'string' ? (prop.type === 'PERSON' ? value.toLowerCase() : value) : '';
      const contains = Prisma.sql`(${typeOf(p)} = 'array' AND ${v(p)} ? ${target})`;
      if (filter.op === 'contains') return contains;
      if (filter.op === 'not_contains') return Prisma.sql`NOT ${contains}`;
      return Prisma.sql`FALSE`;
    }
    case 'DATE': {
      const target = typeof value === 'string' ? value.slice(0, 10) : '';
      const day = Prisma.sql`left(${t(p)}, 10) COLLATE "C"`;
      const isStr = Prisma.sql`${typeOf(p)} = 'string'`;
      const cmp = (op: string) =>
        Prisma.sql`(${isStr} AND ${day} ${Prisma.raw(op)} ${target} COLLATE "C")`;
      switch (filter.op) {
        case 'eq':
          return cmp('=');
        case 'before':
          return cmp('<');
        case 'after':
          return cmp('>');
        case 'on_or_before':
          return cmp('<=');
        case 'on_or_after':
          return cmp('>=');
        default:
          return Prisma.sql`FALSE`;
      }
    }
    case 'CHECKBOX':
      return Prisma.sql`((${v(p)} IS NOT NULL AND ${v(p)} = 'true'::jsonb) = ${value === true})`;
  }
}

export function whereSql(
  filters: readonly DatabaseFilter[],
  conjunction: 'and' | 'or',
  props: ReadonlyMap<string, DatabasePropertyLike>,
): Prisma.Sql {
  const parts = filters
    .filter((f) => props.has(f.propertyId))
    .map((f) => filterSql(f, props.get(f.propertyId) as DatabasePropertyLike));
  if (parts.length === 0) return Prisma.sql`TRUE`;
  return Prisma.sql`(${Prisma.join(parts, conjunction === 'or' ? ' OR ' : ' AND ')})`;
}

function sortKeySql(prop: DatabasePropertyLike): Prisma.Sql {
  const p = prop.id;
  switch (prop.type) {
    case 'TEXT':
    case 'URL':
      return Prisma.sql`(CASE WHEN ${typeOf(p)} = 'string' THEN lower(NULLIF(${t(p)}, '')) END) COLLATE "C"`;
    case 'NUMBER':
      return Prisma.sql`(CASE WHEN ${typeOf(p)} = 'number' THEN (${t(p)})::numeric END)`;
    case 'DATE':
      return Prisma.sql`(CASE WHEN ${typeOf(p)} = 'string' THEN NULLIF(${t(p)}, '') END) COLLATE "C"`;
    case 'CHECKBOX':
      return Prisma.sql`(CASE WHEN ${v(p)} = 'true'::jsonb THEN 1 WHEN ${v(p)} = 'false'::jsonb THEN 0 END)`;
    case 'SELECT': {
      const options = ((prop.config['options'] as SelectOption[] | undefined) ?? []).map(
        (o) => o.id,
      );
      return Prisma.sql`(array_position(${options}::text[], ${t(p)}) - 1)`;
    }
    default:
      return Prisma.sql`NULL`;
  }
}

export function orderBySql(
  sorts: readonly DatabaseSort[],
  props: ReadonlyMap<string, DatabasePropertyLike>,
): Prisma.Sql {
  const parts: Prisma.Sql[] = [];
  for (const s of sorts) {
    const prop = props.get(s.propertyId);
    if (!prop || !SORTABLE_TYPES.has(prop.type)) continue;
    parts.push(
      Prisma.sql`${sortKeySql(prop)} ${Prisma.raw(s.direction === 'desc' ? 'DESC' : 'ASC')} NULLS LAST`,
    );
  }
  parts.push(Prisma.sql`r.position COLLATE "C" ASC`, Prisma.sql`r.id ASC`);
  return Prisma.join(parts, ', ');
}
