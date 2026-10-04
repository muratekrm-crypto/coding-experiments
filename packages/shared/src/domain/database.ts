import { z } from 'zod';
import { LIMITS, type DatabasePropertyType } from '../constants.js';
import { isDateOnly } from '../utils/dates.js';

/*
 * Airtable/Notion-style database pages.
 *
 * Row values live in a JSONB object keyed by property id. This module defines the
 * per-type value rules and a reference (in-memory) implementation of view filters and
 * sorts. The server compiles the same filter language into SQL
 * (`packages/core/src/databases/filter-sql.ts`); a differential property-based test
 * asserts both implementations return identical rows in identical order.
 */

export const COLOR_TOKENS = [
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
] as const;

export const selectOptionSchema = z.strictObject({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,36}$/),
  name: z.string().trim().min(1).max(100),
  color: z.enum(COLOR_TOKENS),
});
export type SelectOption = z.infer<typeof selectOptionSchema>;

const selectConfig = z
  .strictObject({ options: z.array(selectOptionSchema).max(LIMITS.selectOptionsMax).default([]) })
  .superRefine((cfg, ctx) => {
    const ids = new Set<string>();
    cfg.options.forEach((o, i) => {
      if (ids.has(o.id))
        ctx.addIssue({
          code: 'custom',
          path: ['options', i, 'id'],
          message: 'Duplicate option id',
        });
      ids.add(o.id);
    });
  });

export const propertyConfigSchemas = {
  TEXT: z.strictObject({}),
  NUMBER: z.strictObject({
    format: z.enum(['number', 'percent', 'currency']).default('number'),
    precision: z.int().min(0).max(6).optional(),
  }),
  SELECT: selectConfig,
  MULTI_SELECT: selectConfig,
  DATE: z.strictObject({ includeTime: z.boolean().default(false) }),
  CHECKBOX: z.strictObject({}),
  PERSON: z.strictObject({}),
  URL: z.strictObject({}),
} satisfies Record<DatabasePropertyType, z.ZodType>;

export interface DatabasePropertyLike {
  id: string;
  type: DatabasePropertyType;
  config: Record<string, unknown>;
}

export function parsePropertyConfig(
  type: DatabasePropertyType,
  config: unknown,
): Record<string, unknown> {
  return propertyConfigSchemas[type].parse(config ?? {}) as Record<string, unknown>;
}

function optionIds(prop: DatabasePropertyLike): string[] {
  const options = (prop.config['options'] as SelectOption[] | undefined) ?? [];
  return options.map((o) => o.id);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ValueResult = { ok: true; value: unknown } | { ok: false; message: string };

/**
 * Validates and normalizes a cell value. `null` always clears the cell.
 * PERSON values are checked for shape here; membership is verified by the server.
 */
export function validatePropertyValue(prop: DatabasePropertyLike, value: unknown): ValueResult {
  if (value === null || value === undefined) return { ok: true, value: null };
  switch (prop.type) {
    case 'TEXT':
      if (typeof value !== 'string') return { ok: false, message: 'Expected text' };
      if (value.length > 10_000) return { ok: false, message: 'Text is too long' };
      return { ok: true, value: value.length === 0 ? null : value };
    case 'NUMBER':
      if (typeof value !== 'number' || !Number.isFinite(value))
        return { ok: false, message: 'Expected a finite number' };
      if (Math.abs(value) > 1e15) return { ok: false, message: 'Number is out of range' };
      return { ok: true, value };
    case 'SELECT':
      if (typeof value !== 'string' || !optionIds(prop).includes(value))
        return { ok: false, message: 'Unknown option' };
      return { ok: true, value };
    case 'MULTI_SELECT': {
      if (!Array.isArray(value) || value.length > LIMITS.selectOptionsMax)
        return { ok: false, message: 'Expected a list of options' };
      const ids = optionIds(prop);
      const out: string[] = [];
      for (const v of value) {
        if (typeof v !== 'string' || !ids.includes(v))
          return { ok: false, message: 'Unknown option' };
        if (!out.includes(v)) out.push(v);
      }
      return { ok: true, value: out.length === 0 ? null : out };
    }
    case 'DATE': {
      if (typeof value !== 'string') return { ok: false, message: 'Expected a date' };
      if (prop.config['includeTime'] === true) {
        const t = Date.parse(value);
        if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || Number.isNaN(t))
          return { ok: false, message: 'Expected an ISO date-time' };
        return { ok: true, value: new Date(t).toISOString() };
      }
      if (!isDateOnly(value)) return { ok: false, message: 'Expected YYYY-MM-DD' };
      return { ok: true, value };
    }
    case 'CHECKBOX':
      if (typeof value !== 'boolean') return { ok: false, message: 'Expected true or false' };
      return { ok: true, value };
    case 'PERSON': {
      if (!Array.isArray(value) || value.length > 50)
        return { ok: false, message: 'Expected a list of people' };
      const out: string[] = [];
      for (const v of value) {
        if (typeof v !== 'string' || !UUID.test(v)) return { ok: false, message: 'Invalid person' };
        const id = v.toLowerCase();
        if (!out.includes(id)) out.push(id);
      }
      return { ok: true, value: out.length === 0 ? null : out };
    }
    case 'URL': {
      if (typeof value !== 'string' || value.length > 2048)
        return { ok: false, message: 'Expected a URL' };
      try {
        const u = new URL(value);
        if (u.protocol !== 'http:' && u.protocol !== 'https:')
          return { ok: false, message: 'Only http(s) URLs are allowed' };
      } catch {
        return { ok: false, message: 'Expected a URL' };
      }
      return { ok: true, value };
    }
  }
}

// ---------------------------------------------------------------------------
// Filters & sorts
// ---------------------------------------------------------------------------

export const FILTER_OPS_BY_TYPE: Readonly<Record<DatabasePropertyType, readonly string[]>> = {
  TEXT: ['contains', 'not_contains', 'eq', 'neq', 'starts_with', 'is_empty', 'is_not_empty'],
  URL: ['contains', 'not_contains', 'eq', 'neq', 'starts_with', 'is_empty', 'is_not_empty'],
  NUMBER: ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'is_empty', 'is_not_empty'],
  SELECT: ['eq', 'neq', 'in', 'is_empty', 'is_not_empty'],
  MULTI_SELECT: ['contains', 'not_contains', 'is_empty', 'is_not_empty'],
  DATE: ['eq', 'before', 'after', 'on_or_before', 'on_or_after', 'is_empty', 'is_not_empty'],
  CHECKBOX: ['eq'],
  PERSON: ['contains', 'not_contains', 'is_empty', 'is_not_empty'],
};

export const SORTABLE_TYPES: ReadonlySet<DatabasePropertyType> = new Set([
  'TEXT',
  'URL',
  'NUMBER',
  'SELECT',
  'DATE',
  'CHECKBOX',
]);

export const databaseFilterSchema = z.strictObject({
  propertyId: z.uuid(),
  op: z.enum([
    'contains',
    'not_contains',
    'eq',
    'neq',
    'starts_with',
    'gt',
    'gte',
    'lt',
    'lte',
    'in',
    'before',
    'after',
    'on_or_before',
    'on_or_after',
    'is_empty',
    'is_not_empty',
  ]),
  value: z
    .union([
      z.string().max(2048),
      z.number(),
      z.boolean(),
      z.null(),
      z.array(z.string().max(64)).max(100),
    ])
    .optional(),
});
export type DatabaseFilter = z.infer<typeof databaseFilterSchema>;

export const databaseSortSchema = z.strictObject({
  propertyId: z.uuid(),
  direction: z.enum(['asc', 'desc']),
});
export type DatabaseSort = z.infer<typeof databaseSortSchema>;

export const databaseViewConfigSchema = z.strictObject({
  conjunction: z.enum(['and', 'or']).default('and'),
  filters: z.array(databaseFilterSchema).max(20).default([]),
  sorts: z.array(databaseSortSchema).max(5).default([]),
  hiddenPropertyIds: z.array(z.uuid()).max(LIMITS.databasePropertiesMax).default([]),
  propertyOrder: z.array(z.uuid()).max(LIMITS.databasePropertiesMax).default([]),
  propertyWidths: z.record(z.uuid(), z.int().min(40).max(1200)).default({}),
  groupByPropertyId: z.uuid().nullable().default(null),
});
export type DatabaseViewConfig = z.infer<typeof databaseViewConfigSchema>;

export type FilterValidation = { ok: true } | { ok: false; message: string };

export function validateFilter(
  filter: DatabaseFilter,
  prop: DatabasePropertyLike | undefined,
): FilterValidation {
  if (!prop) return { ok: false, message: 'Unknown property' };
  if (!FILTER_OPS_BY_TYPE[prop.type].includes(filter.op)) {
    return { ok: false, message: `Operator ${filter.op} is not valid for ${prop.type}` };
  }
  const needsValue = filter.op !== 'is_empty' && filter.op !== 'is_not_empty';
  if (!needsValue) return { ok: true };
  const v = filter.value;
  switch (prop.type) {
    case 'NUMBER':
      return typeof v === 'number' && Number.isFinite(v)
        ? { ok: true }
        : { ok: false, message: 'Expected a number' };
    case 'CHECKBOX':
      return typeof v === 'boolean'
        ? { ok: true }
        : { ok: false, message: 'Expected true or false' };
    case 'SELECT':
      if (filter.op === 'in')
        return Array.isArray(v) ? { ok: true } : { ok: false, message: 'Expected a list' };
      return typeof v === 'string' ? { ok: true } : { ok: false, message: 'Expected an option' };
    case 'DATE':
      return typeof v === 'string' && (isDateOnly(v) || !Number.isNaN(Date.parse(v)))
        ? { ok: true }
        : { ok: false, message: 'Expected a date' };
    default:
      return typeof v === 'string' ? { ok: true } : { ok: false, message: 'Expected text' };
  }
}

export interface RowLike {
  id: string;
  position: string;
  values: Record<string, unknown>;
}

function isEmptyValue(v: unknown): boolean {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

/**
 * Simple (1:1, context-free) lowercase per code point — the mapping PostgreSQL's lower()
 * applies under C.UTF-8. Plain toLowerCase() differs for 'İ' (→ 'i̇', two code points)
 * and word-final 'Σ' (→ 'ς'), which would make client and server filters disagree.
 */
export function simpleLower(s: string): string {
  let out = '';
  for (const ch of s) out += ch === '\u0130' ? 'i' : ch.toLowerCase();
  return out;
}

const lower = simpleLower;

/** Reference semantics for a single filter. Kept in lockstep with filter-sql.ts. */
export function rowMatchesFilter(
  row: RowLike,
  filter: DatabaseFilter,
  prop: DatabasePropertyLike,
): boolean {
  const raw = row.values[prop.id];
  if (filter.op === 'is_empty') return isEmptyValue(raw);
  if (filter.op === 'is_not_empty') return !isEmptyValue(raw);
  const v = filter.value;
  switch (prop.type) {
    case 'TEXT':
    case 'URL': {
      const text = typeof raw === 'string' ? raw : '';
      const q = typeof v === 'string' ? v : '';
      switch (filter.op) {
        case 'contains':
          return !isEmptyValue(raw) && lower(text).includes(lower(q));
        case 'not_contains':
          return isEmptyValue(raw) || !lower(text).includes(lower(q));
        case 'eq':
          return !isEmptyValue(raw) && lower(text) === lower(q);
        case 'neq':
          return isEmptyValue(raw) || lower(text) !== lower(q);
        case 'starts_with':
          return !isEmptyValue(raw) && lower(text).startsWith(lower(q));
        default:
          return false;
      }
    }
    case 'NUMBER': {
      if (typeof raw !== 'number') return filter.op === 'neq';
      const n = v as number;
      switch (filter.op) {
        case 'eq':
          return raw === n;
        case 'neq':
          return raw !== n;
        case 'gt':
          return raw > n;
        case 'gte':
          return raw >= n;
        case 'lt':
          return raw < n;
        case 'lte':
          return raw <= n;
        default:
          return false;
      }
    }
    case 'SELECT': {
      const s = typeof raw === 'string' ? raw : null;
      switch (filter.op) {
        case 'eq':
          return s !== null && s === v;
        case 'neq':
          return s === null || s !== v;
        case 'in':
          return s !== null && Array.isArray(v) && v.includes(s);
        default:
          return false;
      }
    }
    case 'MULTI_SELECT':
    case 'PERSON': {
      const arr = Array.isArray(raw) ? (raw as unknown[]) : [];
      const target = prop.type === 'PERSON' && typeof v === 'string' ? v.toLowerCase() : v;
      if (filter.op === 'contains') return arr.includes(target);
      if (filter.op === 'not_contains') return !arr.includes(target);
      return false;
    }
    case 'DATE': {
      // All date comparisons are by UTC calendar day (first 10 chars of the ISO value).
      if (typeof raw !== 'string' || typeof v !== 'string') return false;
      const day = raw.slice(0, 10);
      const target = v.slice(0, 10);
      switch (filter.op) {
        case 'eq':
          return day === target;
        case 'before':
          return day < target;
        case 'after':
          return day > target;
        case 'on_or_before':
          return day <= target;
        case 'on_or_after':
          return day >= target;
        default:
          return false;
      }
    }
    case 'CHECKBOX':
      return (raw === true) === (v === true);
  }
}

export function rowMatchesView(
  row: RowLike,
  config: Pick<DatabaseViewConfig, 'conjunction' | 'filters'>,
  props: ReadonlyMap<string, DatabasePropertyLike>,
): boolean {
  const active = config.filters.filter((f) => props.has(f.propertyId));
  if (active.length === 0) return true;
  const results = active.map((f) =>
    rowMatchesFilter(row, f, props.get(f.propertyId) as DatabasePropertyLike),
  );
  return config.conjunction === 'or' ? results.some(Boolean) : results.every(Boolean);
}

function sortKey(row: RowLike, prop: DatabasePropertyLike): string | number | null {
  const raw = row.values[prop.id];
  if (isEmptyValue(raw)) return null;
  switch (prop.type) {
    case 'TEXT':
    case 'URL':
      return typeof raw === 'string' ? lower(raw) : null;
    case 'NUMBER':
      return typeof raw === 'number' ? raw : null;
    case 'DATE':
      return typeof raw === 'string' ? raw : null;
    case 'CHECKBOX':
      return raw === true ? 1 : 0;
    case 'SELECT': {
      const idx = optionIds(prop).indexOf(raw as string);
      return idx === -1 ? null : idx;
    }
    default:
      return null;
  }
}

function compareKeys(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const sa = String(a);
  const sb = String(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

/**
 * Sorts rows by the view's sorts; empty values always last; ties broken by manual
 * position then id (both byte-order, matching `COLLATE "C"`).
 */
export function sortRows<T extends RowLike>(
  rows: readonly T[],
  sorts: readonly DatabaseSort[],
  props: ReadonlyMap<string, DatabasePropertyLike>,
): T[] {
  const active = sorts.filter((s) => {
    const p = props.get(s.propertyId);
    return p !== undefined && SORTABLE_TYPES.has(p.type);
  });
  return [...rows].sort((a, b) => {
    for (const s of active) {
      const prop = props.get(s.propertyId) as DatabasePropertyLike;
      const ka = sortKey(a, prop);
      const kb = sortKey(b, prop);
      if (ka === null && kb === null) continue;
      if (ka === null) return 1;
      if (kb === null) return -1;
      const c = compareKeys(ka, kb);
      if (c !== 0) return s.direction === 'asc' ? c : -c;
    }
    if (a.position !== b.position) return a.position < b.position ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
