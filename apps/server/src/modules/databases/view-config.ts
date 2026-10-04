import { isUuid, isValidDateOnly, type DatabaseViewType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';
import type { FieldIssue } from '../../lib/errors';
import type { PropertyDef } from './model';

/**
 * Pure view-configuration logic: semantic validation of filters / sorts / layout settings
 * against a database's properties, and sanitization after the properties change.
 */

export type FilterOp = c.FilterOp;
export type FilterValue = string | number | boolean | string[];
export type FilterMatch = (typeof c.FILTER_MATCHES)[number];
export type SortDirection = (typeof c.SORT_DIRECTIONS)[number];

export interface Filter {
  propertyId: string;
  op: FilterOp;
  value?: FilterValue;
}

/** Unvalidated filter (from a request or a stored config). */
export interface FilterInput {
  propertyId: string;
  op: FilterOp;
  value?: unknown;
}

export interface Sort {
  propertyId: string;
  direction: SortDirection;
}

export interface ViewConfig {
  filters: Filter[];
  filterMatch: FilterMatch;
  sorts: Sort[];
  hiddenPropertyIds: string[];
  propertyOrder: string[];
  columnWidths: Record<string, number>;
  groupByPropertyId: string | null;
}

export function defaultViewConfig(): ViewConfig {
  return {
    filters: [],
    filterMatch: 'all',
    sorts: [],
    hiddenPropertyIds: [],
    propertyOrder: [],
    columnWidths: {},
    groupByPropertyId: null,
  };
}

const GROUPABLE = new Set<string>(c.GROUPABLE_PROPERTY_TYPES);
export const isGroupable = (p: PropertyDef): boolean => !p.isTitle && GROUPABLE.has(p.type);

/** The operator set of a property (the title property behaves as text). */
export function opsFor(p: PropertyDef): readonly FilterOp[] {
  return c.FILTER_OPS_BY_TYPE[p.isTitle ? 'text' : p.type];
}

type FilterResult = { ok: true; filter: Filter } | { ok: false; message: string };

function idList(raw: unknown, valid: (id: string) => boolean, what: string): string[] | string {
  if (!Array.isArray(raw) || raw.length === 0) return `Expected a non-empty list of ${what}`;
  const ids: string[] = [];
  for (const v of raw) {
    if (typeof v !== 'string') return `Expected a list of ${what}`;
    const id = v.toLowerCase();
    if (!valid(id)) return `Unknown ${what.replace(/s$/, '')}`;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** Validate one filter against its property; returns the normalized filter. */
export function validateFilter(prop: PropertyDef | undefined, input: FilterInput): FilterResult {
  if (!prop) return { ok: false, message: 'Unknown property' };
  const base = { propertyId: prop.id, op: input.op };
  if (!opsFor(prop).includes(input.op))
    return { ok: false, message: `Operator "${input.op}" is not valid for this property type` };
  if (c.VALUELESS_FILTER_OPS.includes(input.op)) {
    if (input.value !== undefined && input.value !== null)
      return { ok: false, message: 'This operator takes no value' };
    return { ok: true, filter: base };
  }
  const v: unknown = input.value;
  const type = prop.isTitle ? 'text' : prop.type;
  switch (type) {
    case 'text':
    case 'url': {
      if (typeof v !== 'string' || v.trim() === '')
        return { ok: false, message: 'Expected a non-empty string' };
      return { ok: true, filter: { ...base, value: v.normalize('NFC') } };
    }
    case 'number':
      return typeof v === 'number' && Number.isFinite(v)
        ? { ok: true, filter: { ...base, value: Object.is(v, -0) ? 0 : v } }
        : { ok: false, message: 'Expected a finite number' };
    case 'date':
      return typeof v === 'string' && isValidDateOnly(v)
        ? { ok: true, filter: { ...base, value: v } }
        : { ok: false, message: 'Expected a YYYY-MM-DD date' };
    case 'checkbox':
      return typeof v === 'boolean'
        ? { ok: true, filter: { ...base, value: v } }
        : { ok: false, message: 'Expected a boolean' };
    case 'select':
    case 'multi_select': {
      const known = new Set(prop.options.map((o) => o.id));
      if (c.LIST_FILTER_OPS.includes(input.op)) {
        const ids = idList(v, (id) => known.has(id), 'options');
        return typeof ids === 'string'
          ? { ok: false, message: ids }
          : { ok: true, filter: { ...base, value: ids } };
      }
      return typeof v === 'string' && known.has(v.toLowerCase())
        ? { ok: true, filter: { ...base, value: v.toLowerCase() } }
        : { ok: false, message: 'Unknown option' };
    }
    case 'person': {
      if (c.LIST_FILTER_OPS.includes(input.op)) {
        const ids = idList(v, isUuid, 'user ids');
        return typeof ids === 'string'
          ? { ok: false, message: ids }
          : { ok: true, filter: { ...base, value: ids } };
      }
      return typeof v === 'string' && isUuid(v)
        ? { ok: true, filter: { ...base, value: v.toLowerCase() } }
        : { ok: false, message: 'Expected a user id' };
    }
  }
}

export function validateFilters(
  props: ReadonlyMap<string, PropertyDef>,
  filters: readonly FilterInput[],
  path: string,
): { filters: Filter[]; issues: FieldIssue[] } {
  const issues: FieldIssue[] = [];
  const out: Filter[] = [];
  filters.forEach((f, i) => {
    const r = validateFilter(props.get(f.propertyId.toLowerCase()), f);
    if (r.ok) out.push(r.filter);
    else issues.push({ path: `${path}.${i}`, message: r.message });
  });
  return { filters: out, issues };
}

export function validateSorts(
  props: ReadonlyMap<string, PropertyDef>,
  sorts: readonly Sort[],
  path: string,
): { sorts: Sort[]; issues: FieldIssue[] } {
  const issues: FieldIssue[] = [];
  const out: Sort[] = [];
  sorts.forEach((s, i) => {
    const id = s.propertyId.toLowerCase();
    if (!props.has(id))
      issues.push({ path: `${path}.${i}.propertyId`, message: 'Unknown property' });
    else if (out.some((o) => o.propertyId === id))
      issues.push({ path: `${path}.${i}.propertyId`, message: 'Duplicate sort property' });
    else out.push({ propertyId: id, direction: s.direction });
  });
  return { sorts: out, issues };
}

function validateIdList(
  props: ReadonlyMap<string, PropertyDef>,
  ids: readonly string[],
  path: string,
  issues: FieldIssue[],
): string[] {
  const out: string[] = [];
  ids.forEach((raw, i) => {
    const id = raw.toLowerCase();
    if (!props.has(id)) issues.push({ path: `${path}.${i}`, message: 'Unknown property' });
    else if (out.includes(id)) issues.push({ path: `${path}.${i}`, message: 'Duplicate property' });
    else out.push(id);
  });
  return out;
}

export function validateGroupBy(
  props: ReadonlyMap<string, PropertyDef>,
  id: string,
): { ok: true; prop: PropertyDef } | { ok: false; message: string } {
  const prop = props.get(id.toLowerCase());
  if (!prop) return { ok: false, message: 'Unknown property' };
  if (!isGroupable(prop))
    return { ok: false, message: 'Group by a select, multi-select, checkbox or person property' };
  return { ok: true, prop };
}

export type ViewConfigPatch = Partial<{
  filters: FilterInput[];
  filterMatch: FilterMatch;
  sorts: Sort[];
  hiddenPropertyIds: string[];
  propertyOrder: string[];
  columnWidths: Record<string, number>;
  groupByPropertyId: string | null;
}>;

/**
 * Apply a config patch (top-level keys replace stored ones) and validate the result against
 * the properties. Board views require a groupable group-by property.
 */
export function validateViewConfig(
  patch: ViewConfigPatch,
  base: ViewConfig,
  viewType: DatabaseViewType,
  props: ReadonlyMap<string, PropertyDef>,
  path: string,
): { config: ViewConfig; issues: FieldIssue[] } {
  const issues: FieldIssue[] = [];
  const config: ViewConfig = { ...base };
  if (patch.filters !== undefined) {
    const r = validateFilters(props, patch.filters, `${path}.filters`);
    config.filters = r.filters;
    issues.push(...r.issues);
  }
  if (patch.filterMatch !== undefined) config.filterMatch = patch.filterMatch;
  if (patch.sorts !== undefined) {
    const r = validateSorts(props, patch.sorts, `${path}.sorts`);
    config.sorts = r.sorts;
    issues.push(...r.issues);
  }
  if (patch.hiddenPropertyIds !== undefined)
    config.hiddenPropertyIds = validateIdList(
      props,
      patch.hiddenPropertyIds,
      `${path}.hiddenPropertyIds`,
      issues,
    );
  if (patch.propertyOrder !== undefined)
    config.propertyOrder = validateIdList(
      props,
      patch.propertyOrder,
      `${path}.propertyOrder`,
      issues,
    );
  if (patch.columnWidths !== undefined) {
    const widths: Record<string, number> = {};
    for (const [raw, width] of Object.entries(patch.columnWidths)) {
      const id = raw.toLowerCase();
      if (!props.has(id))
        issues.push({ path: `${path}.columnWidths.${raw}`, message: 'Unknown property' });
      else widths[id] = width;
    }
    config.columnWidths = widths;
  }
  if (patch.groupByPropertyId !== undefined) {
    if (patch.groupByPropertyId === null) config.groupByPropertyId = null;
    else {
      const r = validateGroupBy(props, patch.groupByPropertyId);
      if (r.ok) config.groupByPropertyId = r.prop.id;
      else issues.push({ path: `${path}.groupByPropertyId`, message: r.message });
    }
  }
  if (viewType === 'board' && config.groupByPropertyId === null && issues.length === 0)
    issues.push({
      path: `${path}.groupByPropertyId`,
      message: 'Board views need a group-by property',
    });
  return { config, issues };
}

/**
 * Drop everything a property change made invalid: references to deleted properties, filters
 * whose operator/value no longer fits the property (removed options — list filters keep their
 * remaining options), every filter on a retyped property, and group-by on a no-longer-groupable
 * property.
 * Sorts stay valid across type changes (every type is sortable).
 */
export function sanitizeViewConfig(
  config: ViewConfig,
  props: ReadonlyMap<string, PropertyDef>,
  /** A property whose type changed: its filters are dropped (their meaning changed). */
  retypedPropertyId?: string,
): ViewConfig {
  const filters: Filter[] = [];
  for (const f of config.filters) {
    const prop = props.get(f.propertyId);
    if (!prop || prop.id === retypedPropertyId) continue;
    let candidate: FilterInput = f;
    if (Array.isArray(f.value) && prop.type !== 'person') {
      const known = new Set(prop.options.map((o) => o.id));
      const kept = f.value.filter((id) => known.has(id));
      if (kept.length === 0) continue;
      candidate = { ...f, value: kept };
    }
    const r = validateFilter(prop, candidate);
    if (r.ok) filters.push(r.filter);
  }
  const has = (id: string) => props.has(id);
  const groupProp = config.groupByPropertyId ? props.get(config.groupByPropertyId) : undefined;
  return {
    filters,
    filterMatch: config.filterMatch,
    sorts: config.sorts.filter((s) => has(s.propertyId)),
    hiddenPropertyIds: config.hiddenPropertyIds.filter(has),
    propertyOrder: config.propertyOrder.filter(has),
    columnWidths: Object.fromEntries(Object.entries(config.columnWidths).filter(([id]) => has(id))),
    groupByPropertyId: groupProp && isGroupable(groupProp) ? groupProp.id : null,
  };
}

/** Read a stored (jsonb) config defensively, filling defaults. */
export function readViewConfig(raw: unknown): ViewConfig {
  const parsed = c.viewConfigSchema.partial().safeParse(raw ?? {});
  const d = defaultViewConfig();
  if (!parsed.success) return d;
  const v = parsed.data;
  return {
    filters: (v.filters ?? []).map((f) => ({
      propertyId: f.propertyId,
      op: f.op,
      ...(f.value !== undefined && f.value !== null ? { value: f.value } : {}),
    })),
    filterMatch: v.filterMatch ?? d.filterMatch,
    sorts: v.sorts ?? d.sorts,
    hiddenPropertyIds: v.hiddenPropertyIds ?? d.hiddenPropertyIds,
    propertyOrder: v.propertyOrder ?? d.propertyOrder,
    columnWidths: v.columnWidths ?? d.columnWidths,
    groupByPropertyId: v.groupByPropertyId ?? null,
  };
}
