/** From the shop to boxes and panels. No kind of furniture is known by name, so all of them are tried. */
import { describe, expect, it } from 'vitest';
import { furniture } from '../../src/data/index';
import { fromHalf, toHalf } from '../../src/render/light/harmonics';
import { createPlanner, fullness } from '../../src/render/light/plan';
import { createScene, OPEN, SOLID, THING, type Things } from '../../src/render/light/scene';
import { houseOf, piece, planFor, shopOf } from './lab';

/** The ten numbers of each thing. */
const each = (things: Things) => Array.from({ length: things.length / THING }, (_, i) => [...things.subarray(i * THING, (i + 1) * THING)]);

const empty = () => ({ ...shopOf('slice'), furniture: {}, cartons: {} });

describe('the plan', () => {
  it('has something for every kind that stands on the floor, and nothing for what only hangs there', () => {
    const plain = planFor(empty()).things.length;
    for (const { id, stands, levels, w, d } of furniture.all) {
      const { things } = planFor({ ...empty(), furniture: { 1: piece(id, 4, -3) } });
      const added = each(things.subarray(plain));
      if (levels || stands === 'floor' || stands === 'wall') expect(added.length, id).toBeGreaterThan(0);
      else expect(added, id).toEqual([]);
      for (const box of added) {
        expect(box.every(Number.isFinite), id).toBe(true);
        expect(box[0]!, id).toBeGreaterThanOrEqual(4 - w / 2 - 0.001);
        expect(box[5]!, id).toBeLessThanOrEqual(-3 + d / 2 + 0.001);
      }
    }
  });

  it('turns with the piece: a wall shelf has its back to the wall', () => {
    const { things } = planFor({ ...empty(), furniture: { 1: piece('wall_shelf', 0.25, -3, 1) } });
    const upright = each(things).filter((box) => box[0] === box[3]);
    expect(upright.length).toBeGreaterThan(0);
    for (const box of upright) expect(box[0]).toBeLessThan(0.1);
  });

  it('notices other goods and cartons, but not a single tin', () => {
    const shop = shopOf('slice');
    const planner = createPlanner();
    planner.plan(houseOf(shop), shop);
    const slot = Object.values(shop.furniture).flatMap(({ slots }) => slots.flat()).find(({ count }) => count === 40)!;
    expect(planner.hasOtherStock(shop)).toBe(false);
    slot.count = 39;
    expect(planner.hasOtherStock(shop)).toBe(false);
    slot.count = 5;
    expect(planner.hasOtherStock(shop)).toBe(true);
    // A plan that keeps what has not changed is the same as a new one.
    expect(planner.plan(houseOf(shop), shop)).toEqual(planFor(shop));
    expect(planner.hasOtherStock(shop)).toBe(false);
    // One carton on the floor is nothing to a room, a stack is.
    const [one, other] = Object.values(shop.cartons);
    const at = { where: 'floor', x: 4, z: -2, heading: 0 } as const;
    one!.at = { ...at, y: 0 };
    other!.at = { ...at, x: 5, y: 0 };
    planner.plan(houseOf(shop), shop);
    one!.at = { ...at, y: 0, z: -3 };
    expect(planner.hasOtherStock(shop)).toBe(false);
    other!.at = { ...at, y: 0.31, z: -3 };
    expect(planner.hasOtherStock(shop)).toBe(true);
  });

  it('sees stock as empty, a few, half or full', () => {
    const shelf = piece('wall_shelf', 4, -5.75);
    const slot = shelf.slots[0]![0]!;
    const seen = [0, 3, 20, 40].map((count) => {
      Object.assign(slot, { product: 'osk_garden_peas', count });
      return fullness(shelf, 0, 0);
    });
    expect(seen[0]).toBe(0);
    expect(seen).toEqual(seen.toSorted((a, b) => a - b));
    expect(new Set(seen).size).toBe(4);
  });

  it('leaves the walls between rooms solid and the passages open', () => {
    const plan = planFor(shopOf('full_shop'));
    const { size: [nx, ny], kind } = createScene(plan);
    const at = (x: number, y: number, z: number) => kind[(Math.floor((z - plan.z) / 0.25) * ny + Math.floor((y + 0.05) / 0.19)) * nx + Math.floor((x - plan.x) / 0.25)];
    expect(at(8.2, 1, -3)).toBe(OPEN);
    expect(at(8.2, 2.9, -3)).toBe(SOLID);
    expect(at(8.2, 1, -0.5)).toBe(SOLID);
  });
});

describe('half floats', () => {
  it('come back as they were, but for a thousandth', () => {
    for (const value of [0, 1, -1, 0.001, 0.0371, 2.5, -13.37, 999.4]) expect(Math.abs(fromHalf(toHalf(value)) - value)).toBeLessThanOrEqual(Math.abs(value) / 1000);
    expect(fromHalf(toHalf(1e-7))).toBe(0);
  });
});
