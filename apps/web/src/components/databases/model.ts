import { isValidDateOnly, type DatabasePropertyType } from '@nexus/shared';
import { databasesContract as c } from '@nexus/shared/contracts';

/**
 * Pure database UI logic: filter / sort state ↔ API query and view config, per-type cell
 * parsing and formatting, column ordering, and the optimistic board / row cache updates.
 */

export type DatabaseProperty = c.DatabaseProperty;
export type DatabaseView = c.DatabaseView;
export type DatabaseRow = c.DatabaseRow;
export type Database = c.Database;
export type Board = c.Board;
export type FilterOp = c.FilterOp;
export type CellValue = string | number | boolean | string[];
export type CellInput = CellValue | null;
export type GroupKey = string | boolean | null;

export interface ViewFilter {
  propertyId: string;
  op: FilterOp;
  value?: string | number | boolean | string[] | null;
}
export interface ViewSort {
  propertyId: string;
  direction: 'asc' | 'desc';
}
export interface QueryState {
  filters: ViewFilter[];
  filterMatch: 'all' | 'any';
  sorts: ViewSort[];
}

/** The effective type for filtering (the title property filters like text). */
export const filterTypeOf = (
  p: Pick<DatabaseProperty, 'type' | 'isTitle'>,
): DatabasePropertyType => (p.isTitle ? 'text' : p.type);

export const opsFor = (p: Pick<DatabaseProperty, 'type' | 'isTitle'>): readonly FilterOp[] =>
  c.FILTER_OPS_BY_TYPE[filterTypeOf(p)];

export const isValueless = (op: FilterOp) => c.VALUELESS_FILTER_OPS.includes(op);
export const isListOp = (op: FilterOp) => c.LIST_FILTER_OPS.includes(op);

/** A new filter on `prop` with its first operator and a value of the right shape. */
export function newFilter(prop: DatabaseProperty): ViewFilter {
  const op = opsFor(prop)[0]!;
  return { propertyId: prop.id, op, value: defaultFilterValue(prop, op) };
}

export function defaultFilterValue(prop: DatabaseProperty, op: FilterOp): ViewFilter['value'] {
  if (isValueless(op)) return undefined;
  if (isListOp(op)) return [];
  if (filterTypeOf(prop) === 'checkbox') return true;
  return null;
}

/** Change the operator, keeping the value when its shape still fits. */
export function withOp(filter: ViewFilter, prop: DatabaseProperty, op: FilterOp): ViewFilter {
  if (isValueless(op)) return { propertyId: filter.propertyId, op };
  const wasList = isListOp(filter.op);
  const nowList = isListOp(op);
  let value = filter.value;
  if (isValueless(filter.op)) value = defaultFilterValue(prop, op);
  else if (wasList && !nowList) value = Array.isArray(value) ? (value[0] ?? null) : null;
  else if (!wasList && nowList) value = typeof value === 'string' && value ? [value] : [];
  return { propertyId: filter.propertyId, op, value };
}

/** Whether the server would accept the filter (incomplete filters are not sent / saved). */
export function isFilterComplete(filter: ViewFilter, prop: DatabaseProperty | undefined): boolean {
  if (!prop || !opsFor(prop).includes(filter.op)) return false;
  if (isValueless(filter.op)) return true;
  const v = filter.value;
  switch (filterTypeOf(prop)) {
    case 'text':
    case 'url':
      return typeof v === 'string' && v.trim() !== '';
    case 'number':
      return typeof v === 'number' && Number.isFinite(v);
    case 'date':
      return typeof v === 'string' && isValidDateOnly(v);
    case 'checkbox':
      return typeof v === 'boolean';
    case 'select':
    case 'multi_select':
    case 'person':
      return isListOp(filter.op)
        ? Array.isArray(v) && v.length > 0
        : typeof v === 'string' && v !== '';
  }
}

/** Filters ready for the API: complete ones only, value omitted for valueless operators. */
export function completeFilters(
  filters: readonly ViewFilter[],
  props: ReadonlyMap<string, DatabaseProperty>,
): Array<{ propertyId: string; op: FilterOp; value?: CellValue }> {
  return filters
    .filter((f) => isFilterComplete(f, props.get(f.propertyId)))
    .map((f) =>
      isValueless(f.op)
        ? { propertyId: f.propertyId, op: f.op }
        : { propertyId: f.propertyId, op: f.op, value: f.value as CellValue },
    );
}

/** Sorts on known properties, one per property. */
export function cleanSorts(
  sorts: readonly ViewSort[],
  props: ReadonlyMap<string, DatabaseProperty>,
): ViewSort[] {
  const seen = new Set<string>();
  return sorts.filter((s) => {
    if (!props.has(s.propertyId) || seen.has(s.propertyId)) return false;
    seen.add(s.propertyId);
    return true;
  });
}

export function queryStateOf(view: Pick<DatabaseView, 'config'>): QueryState {
  return {
    filters: view.config.filters.map((f) => ({ ...f })),
    filterMatch: view.config.filterMatch,
    sorts: view.config.sorts.map((s) => ({ ...s })),
  };
}

/**
 * Query-string parameters for GET …/rows and …/board. The (possibly unsaved) local state is
 * sent inline so it overrides the view's saved filters and sorts.
 */
export function toQueryParams(
  viewId: string | null,
  state: QueryState,
  props: ReadonlyMap<string, DatabaseProperty>,
): Record<string, string> {
  const params: Record<string, string> = {};
  if (viewId) params.viewId = viewId;
  params.filters = JSON.stringify(completeFilters(state.filters, props));
  params.filterMatch = state.filterMatch;
  params.sorts = JSON.stringify(cleanSorts(state.sorts, props));
  return params;
}

/** The part of a view config PATCH that persists the query state. */
export type ViewConfigPatch = {
  filters: ReturnType<typeof completeFilters>;
  filterMatch: 'all' | 'any';
  sorts: ViewSort[];
};

export function toViewConfigPatch(
  state: QueryState,
  props: ReadonlyMap<string, DatabaseProperty>,
): ViewConfigPatch {
  return {
    filters: completeFilters(state.filters, props),
    filterMatch: state.filterMatch,
    sorts: cleanSorts(state.sorts, props),
  };
}

/** Parse the query state back from parameters (round trip; used by tests and deep links). */
export function fromQueryParams(params: Record<string, string>): QueryState {
  const parse = <T>(s: string | undefined, fallback: T): T => {
    if (!s) return fallback;
    try {
      return JSON.parse(s) as T;
    } catch {
      return fallback;
    }
  };
  return {
    filters: parse<ViewFilter[]>(params.filters, []),
    filterMatch: params.filterMatch === 'any' ? 'any' : 'all',
    sorts: parse<ViewSort[]>(params.sorts, []),
  };
}

/** Stable key of the effective query (for query caching). */
export function queryKeyOf(
  state: QueryState,
  props: ReadonlyMap<string, DatabaseProperty>,
): string {
  return JSON.stringify(toViewConfigPatch(state, props));
}

// --------------------------------------------------------------------------- columns

/** Properties in display order (title first, then the view's order, then by position). */
export function orderedProperties(
  props: readonly DatabaseProperty[],
  config: Pick<DatabaseView['config'], 'propertyOrder'>,
): DatabaseProperty[] {
  const order = new Map(config.propertyOrder.map((id, i) => [id, i]));
  return [...props].sort((a, b) => {
    if (a.isTitle !== b.isTitle) return a.isTitle ? -1 : 1;
    const oa = order.get(a.id);
    const ob = order.get(b.id);
    if (oa !== undefined && ob !== undefined) return oa - ob;
    if (oa !== undefined) return -1;
    if (ob !== undefined) return 1;
    return a.position - b.position;
  });
}

export function visibleProperties(
  props: readonly DatabaseProperty[],
  config: Pick<DatabaseView['config'], 'propertyOrder' | 'hiddenPropertyIds'>,
): DatabaseProperty[] {
  const hidden = new Set(config.hiddenPropertyIds);
  return orderedProperties(props, config).filter((p) => p.isTitle || !hidden.has(p.id));
}

/** Move a property one step left/right within the view's display order. */
export function reorderedIds(
  ordered: readonly DatabaseProperty[],
  id: string,
  delta: -1 | 1,
): string[] | null {
  const ids = ordered.map((p) => p.id);
  const i = ids.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  if (ordered[j]!.isTitle || ordered[i]!.isTitle) return null;
  [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  return ids;
}

// ------------------------------------------------------------------------- cell values

export type ParseResult = { ok: true; value: CellInput } | { ok: false; error: ParseError };
export type ParseError = 'number' | 'url' | 'date';

const NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const GROUPED_RE = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;

/** Parse text typed into a text / number / url / date cell. Blank input clears the cell. */
export function parseCellInput(type: DatabasePropertyType, raw: string): ParseResult {
  const s = raw.trim();
  if (type === 'text') return { ok: true, value: raw.trim() === '' ? null : raw };
  if (s === '') return { ok: true, value: null };
  switch (type) {
    case 'number': {
      let t = s.replace(/[\s%]/g, '');
      if (GROUPED_RE.test(t)) t = t.replace(/,/g, '');
      if (!NUMBER_RE.test(t)) return { ok: false, error: 'number' };
      const n = Number(t);
      if (!Number.isFinite(n)) return { ok: false, error: 'number' };
      return { ok: true, value: Object.is(n, -0) ? 0 : n };
    }
    case 'url': {
      const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
      try {
        const u = new URL(withScheme);
        if ((u.protocol !== 'http:' && u.protocol !== 'https:') || !u.hostname.includes('.'))
          return { ok: false, error: 'url' };
        return { ok: true, value: withScheme };
      } catch {
        return { ok: false, error: 'url' };
      }
    }
    case 'date':
      return isValidDateOnly(s) ? { ok: true, value: s } : { ok: false, error: 'date' };
    default:
      return { ok: true, value: s };
  }
}

/** Text shown in an inline text editor for the current value. */
export function editableText(prop: DatabaseProperty, value: CellValue | undefined): string {
  if (value === undefined || value === null) return '';
  if (prop.type === 'number' && typeof value === 'number') return String(value);
  return typeof value === 'string' ? value : '';
}

export function isEmptyCell(value: CellValue | undefined): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    value === false ||
    (Array.isArray(value) && value.length === 0)
  );
}

export interface FormatContext {
  locale: string;
  memberName: (userId: string) => string | undefined;
  formatCalendarDate: (date: string) => string;
}

export function formatNumber(
  value: number,
  config: DatabaseProperty['config'],
  locale: string,
): string {
  try {
    if (config.numberFormat === 'currency')
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: config.currency ?? 'USD',
      }).format(value);
    if (config.numberFormat === 'percent')
      return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)}%`;
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 10 }).format(value);
  } catch {
    return String(value);
  }
}

/** Plain-text rendering of a cell (accessible names, board cards, previews). */
export function formatCellText(
  prop: DatabaseProperty,
  value: CellValue | undefined,
  ctx: FormatContext,
): string {
  if (isEmptyCell(value)) return '';
  switch (prop.type) {
    case 'text':
    case 'url':
      return String(value);
    case 'number':
      return typeof value === 'number' ? formatNumber(value, prop.config, ctx.locale) : '';
    case 'date':
      return typeof value === 'string' && isValidDateOnly(value)
        ? ctx.formatCalendarDate(value)
        : '';
    case 'checkbox':
      return value === true ? '✓' : '';
    case 'select':
      return optionOf(prop, value as string)?.name ?? '';
    case 'multi_select':
      return (Array.isArray(value) ? value : [])
        .map((id) => optionOf(prop, id)?.name)
        .filter(Boolean)
        .join(', ');
    case 'person':
      return typeof value === 'string' ? (ctx.memberName(value) ?? '') : '';
  }
}

export function optionOf(prop: DatabaseProperty, id: string) {
  return prop.config.options?.find((o) => o.id === id);
}

/** Cell value of a row for a property (the title property reads the row title). */
export function cellOf(row: DatabaseRow, prop: DatabaseProperty): CellValue | undefined {
  if (prop.isTitle) return row.title;
  return row.values[prop.id];
}

/** Optimistic row after a cell edit. */
export function withCell(row: DatabaseRow, prop: DatabaseProperty, value: CellInput): DatabaseRow {
  if (prop.isTitle) return { ...row, title: typeof value === 'string' ? value.trim() : '' };
  const values = { ...row.values };
  if (value === null || (prop.type === 'checkbox' && value === false)) {
    if (prop.type === 'checkbox') values[prop.id] = false;
    else delete values[prop.id];
  } else values[prop.id] = value;
  return { ...row, values };
}

/** Body for PATCH …/rows/:id for one cell. */
export function cellPatch(prop: DatabaseProperty, value: CellInput) {
  if (prop.isTitle) return { title: typeof value === 'string' ? value : '' };
  return { values: { [prop.id]: value } };
}

// -------------------------------------------------------------------------------- board

export const isGroupable = (p: DatabaseProperty) =>
  !p.isTitle && (c.GROUPABLE_PROPERTY_TYPES as readonly string[]).includes(p.type);

/** Group keys a row belongs to for a group-by property. */
export function groupKeysOf(row: DatabaseRow, prop: DatabaseProperty): GroupKey[] {
  const v = row.values[prop.id];
  switch (prop.type) {
    case 'checkbox':
      return [v === true];
    case 'multi_select':
      return Array.isArray(v) && v.length > 0 ? [...v] : [null];
    default:
      return typeof v === 'string' && v !== '' ? [v] : [null];
  }
}

/** The `groupKey` query parameter for a group. */
export const groupKeyParam = (key: GroupKey): string => (key === null ? 'null' : String(key));

export const sameKey = (a: GroupKey, b: GroupKey) => a === b;

/** New cell value when a card moves from group `from` to group `to`. */
export function valueForGroupMove(
  prop: DatabaseProperty,
  current: CellValue | undefined,
  from: GroupKey,
  to: GroupKey,
): CellInput {
  switch (prop.type) {
    case 'checkbox':
      return to === true;
    case 'multi_select': {
      const list = Array.isArray(current) ? current.filter((id) => id !== from) : [];
      if (to === null) return null;
      const next = list.includes(to as string) ? list : [...list, to as string];
      return next.length > 0 ? next : null;
    }
    default:
      return to === null ? null : (to as string);
  }
}

/**
 * Optimistic board after moving `row` from group `from` to group `to` (the row gets
 * `newRow`'s values). Counts follow; a multi-select row already in the target group is only
 * removed from the source group.
 */
export function moveCard(
  board: Board,
  rowId: string,
  from: GroupKey,
  to: GroupKey,
  newRow: DatabaseRow,
): Board {
  if (sameKey(from, to)) return board;
  return {
    ...board,
    groups: board.groups.map((g) => {
      if (sameKey(g.key, from)) {
        const had = g.rows.some((r) => r.id === rowId);
        return {
          ...g,
          rows: g.rows.filter((r) => r.id !== rowId),
          count: had || g.count > 0 ? Math.max(0, g.count - 1) : g.count,
        };
      }
      if (sameKey(g.key, to)) {
        if (g.rows.some((r) => r.id === rowId))
          return { ...g, rows: g.rows.map((r) => (r.id === rowId ? newRow : r)) };
        return { ...g, rows: [newRow, ...g.rows], count: g.count + 1 };
      }
      return { ...g, rows: g.rows.map((r) => (r.id === rowId ? newRow : r)) };
    }),
  };
}

/** Replace a row everywhere it appears in a board (realtime / edits). */
export function patchBoardRow(board: Board, row: DatabaseRow): Board {
  return {
    ...board,
    groups: board.groups.map((g) =>
      g.rows.some((r) => r.id === row.id)
        ? { ...g, rows: g.rows.map((r) => (r.id === row.id ? row : r)) }
        : g,
    ),
  };
}
