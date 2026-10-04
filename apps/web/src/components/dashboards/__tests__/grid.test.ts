import { describe, expect, it } from 'vitest';
import {
  GRID_COLUMNS,
  GRID_MAX_H,
  GRID_MIN_H,
  GRID_MIN_W,
  appendItem,
  bottom,
  clampItem,
  collides,
  compact,
  isValidLayout,
  moveBy,
  moveTo,
  readingOrder,
  resizeBy,
  resizeTo,
  resolve,
  type GridItem,
} from '../grid';

const item = (id: string, x: number, y: number, w: number, h: number): GridItem => ({
  id,
  x,
  y,
  w,
  h,
});
const pos = (items: GridItem[], id: string) => {
  const i = items.find((x) => x.id === id)!;
  return [i.x, i.y, i.w, i.h];
};

/** Deterministic PRNG (mulberry32) for randomized invariant checks. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1));

function randomLayout(r: () => number, n: number): GridItem[] {
  let items: GridItem[] = [];
  for (let i = 0; i < n; i++) {
    const w = int(r, 2, 8);
    items = appendItem(items, item(`w${i}`, int(r, 0, 12 - w), 0, w, int(r, 2, 5)));
  }
  return items;
}

const isCompacted = (items: GridItem[]) =>
  items.every((i) => i.y === 0 || items.some((o) => collides({ ...i, y: i.y - 1 }, o)));

describe('collisions and clamping', () => {
  it('detects overlap but not touching edges', () => {
    expect(collides(item('a', 0, 0, 4, 2), item('b', 3, 1, 2, 2))).toBe(true);
    expect(collides(item('a', 0, 0, 4, 2), item('b', 4, 0, 2, 2))).toBe(false);
    expect(collides(item('a', 0, 0, 4, 2), item('b', 0, 2, 4, 2))).toBe(false);
    expect(collides(item('a', 0, 0, 4, 2), item('a', 0, 0, 4, 2))).toBe(false);
  });

  it('clamps size and position into the grid', () => {
    expect(clampItem(item('a', 11, -3, 6, 40))).toEqual(item('a', 6, 0, 6, GRID_MAX_H));
    expect(clampItem(item('a', -2, 1.4, 0, 0))).toEqual(item('a', 0, 1, GRID_MIN_W, GRID_MIN_H));
    expect(clampItem(item('a', 0, 0, 20, 3))).toEqual(item('a', 0, 0, GRID_COLUMNS, 3));
  });
});

describe('compaction', () => {
  it('floats items up without passing through others', () => {
    const out = compact([item('a', 0, 3, 4, 2), item('b', 0, 9, 4, 2), item('c', 6, 5, 4, 2)]);
    expect(pos(out, 'a')).toEqual([0, 0, 4, 2]);
    expect(pos(out, 'b')).toEqual([0, 2, 4, 2]);
    expect(pos(out, 'c')).toEqual([6, 0, 4, 2]);
  });

  it('resolves overlaps by pushing later items down and keeps input order', () => {
    const out = compact([item('b', 0, 1, 4, 2), item('a', 0, 0, 4, 2)]);
    expect(out.map((i) => i.id)).toEqual(['b', 'a']);
    expect(pos(out, 'a')).toEqual([0, 0, 4, 2]);
    expect(pos(out, 'b')).toEqual([0, 2, 4, 2]);
  });

  it('resolve keeps the fixed item in place and pushes the rest', () => {
    const out = resolve([item('a', 0, 0, 6, 2), item('m', 2, 0, 4, 3)], 'm');
    expect(pos(out, 'm')).toEqual([2, 0, 4, 3]);
    expect(pos(out, 'a')).toEqual([0, 3, 6, 2]);
  });
});

describe('moving', () => {
  const stack = () => [item('a', 0, 0, 4, 2), item('b', 0, 2, 4, 3), item('c', 4, 0, 4, 2)];

  it('moving up past a neighbour swaps them', () => {
    const out = moveBy(stack(), 'b', 0, -1);
    expect(pos(out, 'b')).toEqual([0, 0, 4, 3]);
    expect(pos(out, 'a')).toEqual([0, 3, 4, 2]);
  });

  it('moving down past a neighbour swaps them', () => {
    const out = moveBy(stack(), 'a', 0, 1);
    expect(pos(out, 'b')).toEqual([0, 0, 4, 3]);
    expect(pos(out, 'a')).toEqual([0, 3, 4, 2]);
  });

  it('moving down with nothing below is a no-op (gravity)', () => {
    const items = stack();
    expect(moveBy(items, 'c', 0, 1)).toEqual(items);
  });

  it('moving sideways into a neighbour pushes it below', () => {
    const out = moveBy([item('a', 0, 0, 4, 2), item('c', 4, 0, 4, 2)], 'a', 1, 0);
    expect(pos(out, 'a')).toEqual([1, 0, 4, 2]);
    expect(pos(out, 'c')).toEqual([4, 2, 4, 2]);
  });

  it('respects the left/right/top bounds', () => {
    const items = [item('a', 0, 0, 4, 2), item('z', 8, 0, 4, 2)];
    expect(moveBy(items, 'a', -1, 0)).toEqual(items);
    expect(moveBy(items, 'a', 0, -1)).toEqual(items);
    expect(moveBy(items, 'z', 1, 0)).toEqual(items);
    expect(pos(moveTo(items, 'a', 50, 0), 'a')).toEqual([8, 0, 4, 2]);
  });

  it('ignores unknown ids', () => {
    const items = stack();
    expect(moveBy(items, 'nope', 1, 0)).toEqual(items);
    expect(resizeBy(items, 'nope', 1, 0)).toEqual(items);
  });
});

describe('resizing', () => {
  it('grows into neighbours (they move down) and shrinking lets items below rise', () => {
    const items = [item('a', 0, 0, 4, 2), item('b', 0, 2, 4, 2), item('c', 4, 0, 4, 2)];
    const wider = resizeBy(items, 'a', 1, 0);
    expect(pos(wider, 'a')).toEqual([0, 0, 5, 2]);
    expect(pos(wider, 'c')).toEqual([4, 2, 4, 2]);
    const taller = resizeBy(items, 'a', 0, 2);
    expect(pos(taller, 'b')).toEqual([0, 4, 4, 2]);
    const shorter = resizeBy(taller, 'a', 0, -2);
    expect(pos(shorter, 'b')).toEqual([0, 2, 4, 2]);
  });

  it('clamps to the minimum size, the right edge and the maximum height', () => {
    const items = [item('a', 6, 0, 4, 2)];
    expect(resizeBy(items, 'a', -5, -5)).toEqual(items.map((i) => ({ ...i, w: 2, h: 2 })));
    expect(pos(resizeBy(items, 'a', 5, 0), 'a')).toEqual([6, 0, 6, 2]);
    expect(resizeBy(resizeTo(items, 'a', 6, 2), 'a', 1, 0)).toEqual(resizeTo(items, 'a', 6, 2));
    expect(pos(resizeTo(items, 'a', 4, 99), 'a')).toEqual([6, 0, 4, GRID_MAX_H]);
  });
});

describe('adding', () => {
  it('places new widgets at the first free spot that fits', () => {
    const out = appendItem([item('a', 0, 0, 6, 3)], item('n', 0, 0, 6, 2));
    expect(pos(out, 'n')).toEqual([6, 0, 6, 2]);
    const gap = appendItem([item('a', 0, 0, 4, 3), item('b', 8, 0, 4, 1)], item('n', 0, 0, 4, 2));
    expect(pos(gap, 'n')).toEqual([4, 0, 4, 2]);
    const tooNarrow = appendItem(
      [item('a', 0, 0, 4, 3), item('b', 8, 0, 4, 1)],
      item('n', 0, 0, 6, 2),
    );
    expect(pos(tooNarrow, 'n')).toEqual([4, 1, 6, 2]);
  });

  it('goes below everything when the grid is full width', () => {
    const out = appendItem([item('a', 0, 0, 12, 2)], item('n', 5, 9, 4, 2));
    expect(pos(out, 'n')).toEqual([0, 2, 4, 2]);
    expect(bottom(out)).toBe(4);
    expect(isValidLayout(out)).toBe(true);
  });
});

describe('invariants (randomized, seeded)', () => {
  it('every keyboard operation keeps the layout valid and compacted', () => {
    const ops: Array<[number, number, 'move' | 'resize']> = [
      [-1, 0, 'move'],
      [1, 0, 'move'],
      [0, -1, 'move'],
      [0, 1, 'move'],
      [-1, 0, 'resize'],
      [1, 0, 'resize'],
      [0, -1, 'resize'],
      [0, 1, 'resize'],
    ];
    for (let seed = 1; seed <= 60; seed++) {
      const r = rng(seed);
      let items = randomLayout(r, int(r, 1, 8));
      expect(isValidLayout(items)).toBe(true);
      for (let step = 0; step < 40; step++) {
        const target = items[int(r, 0, items.length - 1)]!.id;
        const [dx, dy, kind] = ops[int(r, 0, ops.length - 1)]!;
        const before = items.find((i) => i.id === target)!;
        items = kind === 'move' ? moveBy(items, target, dx, dy) : resizeBy(items, target, dx, dy);
        const after = items.find((i) => i.id === target)!;
        expect(isValidLayout(items), `seed ${seed} step ${step}`).toBe(true);
        expect(isCompacted(items), `seed ${seed} step ${step}`).toBe(true);
        expect(after.w).toBeGreaterThanOrEqual(GRID_MIN_W);
        expect(after.h).toBeGreaterThanOrEqual(GRID_MIN_H);
        if (kind === 'move') expect([after.w, after.h]).toEqual([before.w, before.h]);
      }
    }
  });

  it('reading order sorts by row, then column', () => {
    const ordered = readingOrder([
      item('c', 6, 2, 2, 2),
      item('b', 4, 0, 2, 2),
      item('a', 0, 0, 2, 2),
    ]);
    expect(ordered.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
});
