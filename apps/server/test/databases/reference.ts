/**
 * Independent in-memory reference implementation of the database query semantics (the test
 * oracle for the SQL compiler). Written from the documented rules, not from the SQL:
 *  - text/url/title compare case-insensitively; '' / missing is empty
 *  - neq / not_contains / not_in match empty cells; missing checkbox = unchecked
 *  - sorting: empties last in both directions; text by lower-cased first 100 chars (code
 *    unit order); select by option order; multi_select by its lowest option index; person by
 *    lower-cased name; then position asc, then id asc.
 */
export type RefType =
  'text' | 'number' | 'select' | 'multi_select' | 'date' | 'checkbox' | 'person' | 'url';

export interface RefProp {
  id: string;
  type: RefType;
  isTitle: boolean;
  optionIds: string[];
}

export interface RefRow {
  id: string;
  title: string;
  values: Record<string, unknown>;
  position: number;
}

export interface RefFilter {
  propertyId: string;
  op: string;
  value?: unknown;
}

export interface RefSort {
  propertyId: string;
  direction: 'asc' | 'desc';
}

const lower = (s: string) => s.toLowerCase();

function textOf(row: RefRow, p: RefProp): string | null {
  const v = p.isTitle ? row.title : row.values[p.id];
  return typeof v === 'string' && v !== '' ? v : null;
}

function scalarOf(row: RefRow, p: RefProp): string | null {
  const v = row.values[p.id];
  return typeof v === 'string' ? v : null;
}

function multiOf(row: RefRow, p: RefProp): string[] {
  const v = row.values[p.id];
  return Array.isArray(v) ? (v as string[]) : [];
}

function numberOf(row: RefRow, p: RefProp): number | null {
  const v = row.values[p.id];
  return typeof v === 'number' ? v : null;
}

export function matches(row: RefRow, p: RefProp, f: RefFilter): boolean {
  const type = p.isTitle ? 'text' : p.type;
  switch (type) {
    case 'text':
    case 'url': {
      const t = textOf(row, p);
      const v = lower(String(f.value));
      switch (f.op) {
        case 'eq':
          return t !== null && lower(t) === v;
        case 'neq':
          return !(t !== null && lower(t) === v);
        case 'contains':
          return t !== null && lower(t).includes(v);
        case 'not_contains':
          return !(t !== null && lower(t).includes(v));
        case 'starts_with':
          return t !== null && lower(t).startsWith(v);
        case 'ends_with':
          return t !== null && lower(t).endsWith(v);
        case 'is_empty':
          return t === null;
        case 'is_not_empty':
          return t !== null;
      }
      break;
    }
    case 'number':
    case 'date': {
      const x: number | string | null = type === 'number' ? numberOf(row, p) : scalarOf(row, p);
      const v = f.value as number | string;
      if (f.op === 'is_empty') return x === null;
      if (f.op === 'is_not_empty') return x !== null;
      if (f.op === 'neq') return !(x !== null && x === v);
      if (x === null) return false;
      switch (f.op) {
        case 'eq':
          return x === v;
        case 'gt':
        case 'after':
          return x > v;
        case 'gte':
        case 'on_or_after':
          return x >= v;
        case 'lt':
        case 'before':
          return x < v;
        case 'lte':
        case 'on_or_before':
          return x <= v;
      }
      break;
    }
    case 'checkbox': {
      const checked = row.values[p.id] === true;
      return f.op === 'eq' ? checked === f.value : checked !== f.value;
    }
    case 'select':
    case 'person': {
      const s = scalarOf(row, p);
      const list = Array.isArray(f.value) ? (f.value as string[]) : [];
      switch (f.op) {
        case 'eq':
          return s !== null && s === f.value;
        case 'neq':
          return !(s !== null && s === f.value);
        case 'in':
          return s !== null && list.includes(s);
        case 'not_in':
          return !(s !== null && list.includes(s));
        case 'is_empty':
          return s === null;
        case 'is_not_empty':
          return s !== null;
      }
      break;
    }
    case 'multi_select': {
      const m = multiOf(row, p);
      const list = Array.isArray(f.value) ? (f.value as string[]) : [];
      switch (f.op) {
        case 'contains':
          return m.includes(String(f.value));
        case 'not_contains':
          return !m.includes(String(f.value));
        case 'contains_any':
          return list.some((x) => m.includes(x));
        case 'contains_all':
          return list.every((x) => m.includes(x));
        case 'is_empty':
          return m.length === 0;
        case 'is_not_empty':
          return m.length > 0;
      }
      break;
    }
  }
  throw new Error(`reference: unsupported ${type} ${f.op}`);
}

type Key = string | number | boolean | null;

function sortKey(row: RefRow, p: RefProp, userNames: ReadonlyMap<string, string>): Key {
  const type = p.isTitle ? 'text' : p.type;
  switch (type) {
    case 'text':
    case 'url': {
      const t = textOf(row, p);
      return t === null ? null : lower(t.slice(0, 100));
    }
    case 'number':
      return numberOf(row, p);
    case 'date':
      return scalarOf(row, p);
    case 'checkbox':
      return row.values[p.id] === true;
    case 'select': {
      const s = scalarOf(row, p);
      const i = s === null ? -1 : p.optionIds.indexOf(s);
      return i < 0 ? null : i;
    }
    case 'multi_select': {
      const idx = multiOf(row, p)
        .map((id) => p.optionIds.indexOf(id))
        .filter((i) => i >= 0);
      return idx.length === 0 ? null : Math.min(...idx);
    }
    case 'person': {
      const s = scalarOf(row, p);
      const name = s === null ? undefined : userNames.get(s);
      return name === undefined ? null : lower(name.slice(0, 100));
    }
  }
}

function cmp(a: Key, b: Key): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function evaluate(
  rows: readonly RefRow[],
  props: ReadonlyMap<string, RefProp>,
  filters: readonly RefFilter[],
  match: 'all' | 'any',
  sorts: readonly RefSort[],
  userNames: ReadonlyMap<string, string>,
): RefRow[] {
  const keep = rows.filter((row) => {
    if (filters.length === 0) return true;
    const results = filters.map((f) => matches(row, props.get(f.propertyId)!, f));
    return match === 'all' ? results.every(Boolean) : results.some(Boolean);
  });
  return [...keep].sort((a, b) => {
    for (const s of sorts) {
      const p = props.get(s.propertyId)!;
      const ka = sortKey(a, p, userNames);
      const kb = sortKey(b, p, userNames);
      // Empties stay last regardless of direction.
      if (ka === null || kb === null) {
        const c = cmp(ka, kb);
        if (c !== 0) return c;
        continue;
      }
      const c = cmp(ka, kb);
      if (c !== 0) return s.direction === 'desc' ? -c : c;
    }
    if (a.position !== b.position) return a.position < b.position ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Group membership for board counts (reference). */
export function groupKeys(row: RefRow, p: RefProp): Array<string | boolean | null> {
  if (p.type === 'checkbox') return [row.values[p.id] === true];
  if (p.type === 'multi_select') {
    const m = multiOf(row, p);
    return m.length === 0 ? [null] : [...new Set(m)];
  }
  return [scalarOf(row, p)];
}
