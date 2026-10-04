import type { SelectOption } from '@nexus/shared';

/*
 * Pure board logic for database boards (grouping rows into columns and what a drag
 * from one column to another does to the grouped value). Kept free of React so it can
 * be unit-tested exhaustively.
 */

export const NONE = '__none';

export type GroupType = 'SELECT' | 'MULTI_SELECT' | 'PERSON' | 'CHECKBOX';

export const GROUPABLE_TYPES: ReadonlySet<string> = new Set([
  'SELECT',
  'MULTI_SELECT',
  'PERSON',
  'CHECKBOX',
]);

export interface GroupProperty {
  id: string;
  type: GroupType;
  options: readonly SelectOption[];
}

export interface BoardColumnDef {
  key: string;
  option: SelectOption | null;
  /** PERSON columns: the member's user id. */
  userId: string | null;
}

/** Column keys a row value belongs to (multi-valued properties appear in several). */
export function columnKeysOf(group: GroupProperty, value: unknown): string[] {
  switch (group.type) {
    case 'CHECKBOX':
      return [value === true ? 'true' : 'false'];
    case 'SELECT': {
      const known = typeof value === 'string' && group.options.some((o) => o.id === value);
      return [known ? (value as string) : NONE];
    }
    case 'MULTI_SELECT': {
      const ids = Array.isArray(value)
        ? (value as unknown[]).filter(
            (v): v is string => typeof v === 'string' && group.options.some((o) => o.id === v),
          )
        : [];
      return ids.length ? ids : [NONE];
    }
    case 'PERSON': {
      const ids = Array.isArray(value)
        ? (value as unknown[]).filter((v): v is string => typeof v === 'string')
        : [];
      return ids.length ? ids : [NONE];
    }
  }
}

/** Columns in display order: options (or people present, or unchecked/checked), then "none". */
export function boardColumns(
  group: GroupProperty,
  values: readonly unknown[],
  memberOrder: readonly string[],
): BoardColumnDef[] {
  switch (group.type) {
    case 'CHECKBOX':
      return [
        { key: 'false', option: null, userId: null },
        { key: 'true', option: null, userId: null },
      ];
    case 'SELECT':
    case 'MULTI_SELECT':
      return [
        ...group.options.map((o) => ({ key: o.id, option: o, userId: null })),
        { key: NONE, option: null, userId: null },
      ];
    case 'PERSON': {
      const present = new Set<string>();
      for (const v of values) for (const k of columnKeysOf(group, v)) present.add(k);
      present.delete(NONE);
      const ordered = [
        ...memberOrder.filter((id) => present.has(id)),
        ...[...present].filter((id) => !memberOrder.includes(id)).sort(),
      ];
      return [
        ...ordered.map((id) => ({ key: id, option: null, userId: id })),
        { key: NONE, option: null, userId: null },
      ];
    }
  }
}

/**
 * The grouped value after moving a card from column `from` to column `to`. Single-valued
 * properties take the target; multi-valued ones swap the source value for the target.
 * Returns `undefined` when nothing changes.
 */
export function moveValue(
  group: GroupProperty,
  current: unknown,
  from: string,
  to: string,
): unknown {
  if (from === to) return undefined;
  switch (group.type) {
    case 'CHECKBOX':
      return to === 'true';
    case 'SELECT':
      return to === NONE ? null : to;
    case 'MULTI_SELECT':
    case 'PERSON': {
      const list = Array.isArray(current)
        ? (current as unknown[]).filter((v): v is string => typeof v === 'string')
        : [];
      const without = list.filter((v) => v !== from);
      const next = to === NONE || without.includes(to) ? without : [...without, to];
      return next.length ? next : null;
    }
  }
}

/**
 * Neighbours for a card dropped into an ordered column, as the keys to place it between.
 * `overId` is the card it was dropped on (null: dropped on the column itself, i.e. the
 * end). Returns null when the drop leaves the order unchanged.
 */
export function dropNeighbours<T extends { id: string; position: string }>(
  column: readonly T[],
  movingId: string,
  overId: string | null,
): { before: string | null; after: string | null } | null {
  const from = column.findIndex((r) => r.id === movingId);
  const without = column.filter((r) => r.id !== movingId);
  let index = overId === null ? without.length : without.findIndex((r) => r.id === overId);
  if (index < 0) index = without.length;
  if (from >= 0 && overId !== null) {
    // Moving down within the column lands after the card it is dropped on.
    const to = column.findIndex((r) => r.id === overId);
    if (to > from) index += 1;
    if (from === index) return null;
  }
  if (from >= 0 && overId === null && from === column.length - 1) return null;
  return { before: without[index - 1]?.position ?? null, after: without[index]?.position ?? null };
}
