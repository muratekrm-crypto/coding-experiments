/**
 * Dashboard grid layout math (pure): a 12-column grid where widgets are rectangles
 * (x, y, w, h in grid cells). Layouts are kept *vertically compacted* — every widget floats up
 * as far as it can — and collision-free. A moved or resized widget wins: whatever it overlaps
 * is pushed down, then the layout is compacted again.
 *
 * Moving down past a neighbour swaps the two (the neighbour rises into the vacated space);
 * otherwise compaction would immediately pull the moved widget back up.
 */
export const GRID_COLUMNS = 12;
export const GRID_MAX_H = 24;
export const GRID_MAX_Y = 999;
export const GRID_MIN_W = 2;
export const GRID_MIN_H = 2;

export interface GridItem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function overlaps(a: GridItem, b: GridItem): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function collides(a: GridItem, b: GridItem): boolean {
  return a.id !== b.id && overlaps(a, b);
}

/** Keep an item inside the grid (size first, then position). */
export function clampItem(item: GridItem, minW = GRID_MIN_W, minH = GRID_MIN_H): GridItem {
  const w = clamp(Math.round(item.w), Math.min(minW, GRID_COLUMNS), GRID_COLUMNS);
  const h = clamp(Math.round(item.h), Math.min(minH, GRID_MAX_H), GRID_MAX_H);
  return {
    ...item,
    w,
    h,
    x: clamp(Math.round(item.x), 0, GRID_COLUMNS - w),
    y: clamp(Math.round(item.y), 0, GRID_MAX_Y),
  };
}

/** Reading order: top to bottom, then left to right (DOM order, narrow screens). */
export function readingOrder<T extends GridItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.y - b.y || a.x - b.x || (a.id < b.id ? -1 : 1));
}

/** First row below every item. */
export function bottom(items: readonly GridItem[]): number {
  return items.reduce((max, i) => Math.max(max, i.y + i.h), 0);
}

/**
 * Float every item up as far as possible (in reading order); items that overlap an already
 * placed one are pushed below it. Returns items in the input order.
 */
export function compact<T extends GridItem>(items: readonly T[]): T[] {
  const placed: T[] = [];
  for (const item of readingOrder(items)) {
    let y = item.y;
    while (y > 0 && !placed.some((p) => overlaps({ ...item, y: y - 1 }, p))) y -= 1;
    for (;;) {
      const hit = placed.filter((p) => overlaps({ ...item, y }, p));
      if (!hit.length) break;
      y = Math.max(...hit.map((p) => p.y + p.h));
    }
    placed.push({ ...item, y });
  }
  const byId = new Map(placed.map((p) => [p.id, p]));
  return items.map((i) => byId.get(i.id)!);
}

/** Resolve collisions with `fixedId` keeping its position, then compact. */
export function resolve<T extends GridItem>(items: readonly T[], fixedId: string): T[] {
  const fixed = items.find((i) => i.id === fixedId);
  if (!fixed) return compact(items);
  const placed: T[] = [fixed];
  for (const item of readingOrder(items.filter((i) => i.id !== fixedId))) {
    let y = item.y;
    for (;;) {
      const hit = placed.filter((p) => overlaps({ ...item, y }, p));
      if (!hit.length) break;
      y = Math.max(...hit.map((p) => p.y + p.h));
    }
    placed.push({ ...item, y });
  }
  const byId = new Map(placed.map((p) => [p.id, p]));
  return compact(items.map((i) => byId.get(i.id)!));
}

/** Place `id` at (x, y) (clamped) and re-layout. */
export function moveTo<T extends GridItem>(
  items: readonly T[],
  id: string,
  x: number,
  y: number,
): T[] {
  const item = items.find((i) => i.id === id);
  if (!item) return [...items];
  const target = clampItem({ ...item, x, y }, 1, 1) as T;
  if (target.x === item.x && target.y === item.y) return [...items];
  let next = items.map((i) => (i.id === id ? target : i));
  if (target.y > item.y) {
    // Moving down: neighbours below that are now overlapped rise into the vacated space.
    const lifted = next.filter((o) => collides(o, target) && o.y > item.y);
    if (lifted.length) {
      const ids = new Set(lifted.map((o) => o.id));
      const liftedBottom = Math.max(...lifted.map((o) => item.y + o.h));
      next = next.map((o) =>
        ids.has(o.id)
          ? { ...o, y: item.y }
          : o.id === id
            ? { ...o, y: Math.max(target.y, liftedBottom) }
            : o,
      );
    }
  }
  return resolve(next, id);
}

export function moveBy<T extends GridItem>(
  items: readonly T[],
  id: string,
  dx: number,
  dy: number,
): T[] {
  const item = items.find((i) => i.id === id);
  return item ? moveTo(items, id, item.x + dx, item.y + dy) : [...items];
}

/** Resize `id` (clamped to the grid and the minimum size; x/y stay) and re-layout. */
export function resizeTo<T extends GridItem>(
  items: readonly T[],
  id: string,
  w: number,
  h: number,
): T[] {
  const item = items.find((i) => i.id === id);
  if (!item) return [...items];
  const width = clamp(Math.round(w), GRID_MIN_W, GRID_COLUMNS - item.x);
  const height = clamp(Math.round(h), GRID_MIN_H, GRID_MAX_H);
  if (width === item.w && height === item.h) return [...items];
  return resolve(
    items.map((i) => (i.id === id ? { ...i, w: width, h: height } : i)),
    id,
  );
}

export function resizeBy<T extends GridItem>(
  items: readonly T[],
  id: string,
  dw: number,
  dh: number,
): T[] {
  const item = items.find((i) => i.id === id);
  return item ? resizeTo(items, id, item.w + dw, item.h + dh) : [...items];
}

/**
 * Add an item at the first free spot (top to bottom, left to right) where it fits; at the
 * bottom-left when the grid has no gap wide enough.
 */
export function appendItem<T extends GridItem>(items: readonly T[], item: T): T[] {
  const sized = clampItem({ ...item, x: 0, y: 0 }) as T;
  const end = bottom(items);
  for (let y = 0; y <= end; y++) {
    for (let x = 0; x + sized.w <= GRID_COLUMNS; x++) {
      const candidate = { ...sized, x, y };
      if (!items.some((o) => collides(candidate, o))) return compact([...items, candidate]);
    }
  }
  return compact([...items, { ...sized, y: end }]);
}

/** True when no two items overlap and all are inside the grid. */
export function isValidLayout(items: readonly GridItem[]): boolean {
  for (const a of items) {
    if (a.x < 0 || a.y < 0 || a.w < 1 || a.h < 1 || a.x + a.w > GRID_COLUMNS) return false;
    for (const b of items) if (collides(a, b)) return false;
  }
  return true;
}
