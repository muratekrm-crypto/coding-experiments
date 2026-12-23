import { describe, expect, it } from 'vitest';
import { furniture, packages } from '../../src/data/index';
import type { PackageSpec } from '../../src/data/types';
import { nextPlace, pack, packCarton, slotSpace, takenPlaces, type Packing, type Place, type Space } from '../../src/shared/packing';

/** Every kind of slot in the catalogue, and a few that nobody sells. */
const slots: [string, Space][] = [
  ...furniture.all.flatMap((piece) =>
    (piece.levels ?? []).filter(({ slots: count }) => count).map((level, i): [string, Space] => [`${piece.id} ${i}`, slotSpace(level)]),
  ),
  ['wide and low', { w: 0.94, d: 0.43, h: 0.16 }],
  ['narrow and deep', { w: 0.24, d: 0.9, h: 0.34 }],
  ['a letter box', { w: 0.3, d: 0.05, h: 0.05 }],
];

type Shape = [x: number, y: number][];

/** The four corners of a unit seen from the side (z, y), leaned back like the renderer does it. */
function sideOf({ d, h }: PackageSpec, { y, z }: Place, lean: number): Shape {
  return ([[-d / 2, 0], [d / 2, 0], [d / 2, h], [-d / 2, h]] as Shape).map(([depth, up]) => [
    z + depth * Math.cos(lean) - up * Math.sin(lean),
    y + depth * Math.sin(lean) + up * Math.cos(lean),
  ]);
}

/** Separating axis test for two rectangles of the same tilt. */
function cut(a: Shape, b: Shape, lean: number): boolean {
  return [[Math.cos(lean), Math.sin(lean)], [-Math.sin(lean), Math.cos(lean)]].every(([ax = 0, ay = 0]) => {
    const along = (shape: Shape) => shape.map(([x, y]) => x * ax + y * ay);
    return Math.min(Math.max(...along(a)), Math.max(...along(b))) - Math.max(Math.min(...along(a)), Math.min(...along(b))) > 1e-6;
  });
}

function expectNoOverlap(item: PackageSpec, { places, lean }: Packing): void {
  const sides = places.map((place) => sideOf(item, place, lean));
  places.forEach((a, i) => {
    places.slice(i + 1).forEach((b, k) => {
      const apart = Math.abs(a.x - b.x) >= item.w - 1e-9 || !cut(sides[i] as Shape, sides[i + 1 + k] as Shape, lean);
      if (!apart) throw new Error(`${item.id}: places ${i} and ${i + 1 + k} overlap`);
    });
  });
}

describe.each(packages.all.map((item): [string, PackageSpec] => [item.id, item]))('%s', (_, item) => {
  it('stays inside every slot', () => {
    for (const [name, slot] of slots) {
      const { places, lean, capacity, columns, rows, layers } = pack(slot, item);
      expect(places, name).toHaveLength(capacity);
      expect(columns * rows * layers, name).toBe(capacity);
      for (const place of places) {
        expect(Math.abs(place.x) + item.w / 2, name).toBeLessThanOrEqual(slot.w / 2 + 1e-9);
        for (const [z, y] of sideOf(item, place, lean)) {
          expect(z, name).toBeLessThanOrEqual(1e-9);
          expect(z, name).toBeGreaterThanOrEqual(-slot.d - 1e-9);
          expect(y, name).toBeGreaterThanOrEqual(-1e-9);
          expect(y, name).toBeLessThanOrEqual(slot.h + 1e-9);
        }
      }
    }
  });

  it('never overlaps itself', () => {
    for (const [, slot] of slots) expectNoOverlap(item, pack(slot, item));
  });

  it('leaves no room for another column, row or layer', () => {
    for (const [name, slot] of slots) {
      const { columns, rows, layers, lean, capacity } = pack(slot, item);
      if (capacity === 0) {
        // Too large by itself, not only together with a neighbour.
        const height = item.h * Math.cos(lean) + item.d * Math.sin(lean);
        const depth = item.d * Math.cos(lean) + item.h * Math.sin(lean);
        expect(item.w > slot.w || depth > slot.d || height > slot.h - 0.01, name).toBe(true);
        continue;
      }
      expect((columns + 1) * item.w + columns * 0.004, name).toBeGreaterThan(slot.w);
      expect((rows + 1) * (item.d + 0.004 + (item.apart ?? 0)), name).toBeGreaterThan(slot.d - item.h * Math.sin(lean));
      expect(layers === item.stack || (layers + 1) * item.h > slot.h - 0.01, name).toBe(true);
    }
  });

  it('is numbered from the front, from left to right, from the top', () => {
    for (const [name, slot] of slots) {
      const { places } = pack(slot, item);
      places.slice(1).forEach((place, i) => {
        const before = places[i] as Place;
        const further = before.z - place.z;
        const right = place.x - before.x;
        const lower = before.y - place.y;
        const inOrder = further > 1e-6 || (Math.abs(further) < 1e-6 && (right > 1e-6 || (Math.abs(right) < 1e-6 && lower > 1e-6)));
        expect(inOrder, `${name}, place ${i + 1}`).toBe(true);
      });
    }
  });

  it('fits into its carton', () => {
    for (const units of [1, 6, 8, 10, 12, 20, 24]) {
      const carton = packCarton(item, units);
      expect(carton.capacity).toBeGreaterThanOrEqual(units);
      expectNoOverlap(item, carton);
      for (const { x, y, z } of carton.places) {
        expect(Math.abs(x) + item.w / 2).toBeLessThan(carton.w / 2);
        expect(Math.abs(z) + item.d / 2).toBeLessThan(carton.d / 2);
        expect(y).toBeGreaterThan(0);
        expect(y + item.h).toBeLessThan(carton.h);
      }
    }
  });
});

describe.each(['tin', 'pot', 'milk_carton'] as const)('taking and pouring: %s', (id) => {
  const item = packages.get(id);
  const packing = pack({ w: 0.47, d: 0.43, h: 0.34 }, item);
  const { places, capacity } = packing;
  const inOrder = (taken: number[]) => taken.toSorted((a, b) => a - b);
  const isUnder = (low: Place, high: Place) =>
    Math.abs(low.x - high.x) < 1e-9 && Math.abs(low.z - high.z) < 1e-9 && Math.abs(low.y + item.h - high.y) < 1e-9;
  const everyState = Array.from({ length: capacity + 1 }, (_, pulled) =>
    Array.from({ length: capacity - pulled + 1 }, (__, count): [number, number] => [pulled, count]),
  ).flat();

  it('never leaves a unit in the air, whatever was pulled and poured', () => {
    for (const [pulled, count] of everyState) {
      const taken = takenPlaces(packing, pulled, count);
      expect(new Set(taken).size).toBe(count);
      expect(taken.every((i) => i >= pulled && i < capacity)).toBe(true);
      const standing = taken.map((i) => places[i] as Place);
      expect(standing.every((unit) => unit.y < 1e-9 || standing.some((other) => isUnder(other, unit)))).toBe(true);
    }
  });

  it('puts a poured unit where it is seen afterwards, and moves no other', () => {
    for (const [pulled, count] of everyState) {
      const next = nextPlace(packing, pulled, count);
      if (pulled + count === capacity) expect(next).toBe(-1);
      else expect(inOrder(takenPlaces(packing, pulled, count + 1))).toEqual(inOrder([...takenPlaces(packing, pulled, count), next]));
    }
  });

  it('gives the first unit to a customer, and moves no other', () => {
    for (const [pulled, count] of everyState) {
      if (count > 0) expect(takenPlaces(packing, pulled + 1, count - 1)).toEqual(takenPlaces(packing, pulled, count).slice(1));
    }
  });
});

it('holds five by four tins, two high', () => {
  expect(pack({ w: 0.47, d: 0.43, h: 0.34 }, packages.get('tin'))).toMatchObject({ columns: 5, rows: 4, layers: 2, capacity: 40, lean: 0 });
});
