/** What is not drawn cannot be seen: rays from everywhere in front of a shelf never meet a unit that was left out. */
import { describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { furniture, packages, products } from '../../src/data/index';
import type { ProductId } from '../../src/data/types';
import { pack, takenPlaces } from '../../src/shared/packing';
import { createRng, int, pick, range } from '../../src/shared/rng';
import { NOTHING, PANEL, RANK, sightOf } from '../../src/render/goods/sight';

const KIND = 'wall_shelf';
const sold = products.all.filter(({ id }) => slotPacking(KIND, 1, id).capacity > 0).map(({ id }) => id);

interface Box {
  low: [number, number, number];
  high: [number, number, number];
}

/** How far along the ray it meets the box; Infinity if never. */
function meets(from: number[], way: number[], { low, high }: Box): number {
  let [enters, leaves] = [0, Infinity];
  for (let k = 0; k < 3; k++) {
    const [a, b] = [((low[k] as number) - from[k]!) / way[k]!, ((high[k] as number) - from[k]!) / way[k]!];
    enters = Math.max(enters, Math.min(a, b));
    leaves = Math.min(leaves, Math.max(a, b));
  }
  return enters <= leaves ? enters : Infinity;
}

describe('light in a slot', () => {
  it('gets past the fold of a bag and the neck of a bottle', () => {
    const room = { w: 0.5, d: 0.5, h: 0.32, left: NOTHING, right: NOTHING };
    const item = { w: 0.114, h: 0.2, d: 0.085, stack: 1 };
    const packing = pack(room, item);
    const taken = takenPlaces(packing, 0, packing.capacity);
    const covers = (shoulder?: number) => sightOf(packing, shoulder === undefined ? item : { ...item, shoulder }, taken, room);
    const [block, bag] = [covers(), covers(0.16)];
    // The first row stands free either way, those behind it are covered up to where the bag before them grows narrower.
    expect(block.units.filter(({ cover }) => cover <= 0)).toHaveLength(packing.columns);
    expect(bag.units.filter(({ cover }) => cover <= 0)).toHaveLength(packing.columns);
    expect(Math.max(...block.units.map(({ cover }) => cover))).toBeCloseTo(0.2);
    expect(Math.max(...bag.units.map(({ cover }) => cover))).toBeCloseTo(0.16);
    // What one can see does not change with it.
    expect(bag.units.map(({ place, rank }) => [place, rank])).toEqual(block.units.map(({ place, rank }) => [place, rank]));
  });
});

describe('sight into a slot', () => {
  it('reaches nothing that is left out, from wherever one looks', () => {
    const dice = createRng(4, 'sight');
    let [rays, met] = [0, 0];
    /** Metres behind the front edge. */
    const missed: number[] = [];
    for (let round = 0; round < 120; round++) {
      const product = pick(dice, sold) as ProductId;
      const level = pick(dice, [0, 1, 2, 3].filter((one) => slotPacking(KIND, one, product).capacity > 0));
      const board = furniture.get(KIND).levels![level]!;
      const [packing, spec] = [slotPacking(KIND, level, product), packages.get(products.get(product).package)];
      // Bags lean, and their boxes would have to lean too.
      if (packing.lean > 0) continue;
      const pulled = int(dice, 0, Math.min(8, packing.capacity - 1));
      const count = int(dice, 1, packing.capacity - pulled);
      const w = board.w / (board.slots ?? 1);
      const taken = takenPlaces(packing, pulled, count);
      const [left, right] = [pick(dice, [PANEL, NOTHING]), pick(dice, [PANEL, NOTHING])];
      const sight = sightOf(packing, spec, taken, { w, d: board.d, h: board.h, left, right });
      expect(sight.units.map(({ place }) => place).toSorted((a, b) => a - b)).toEqual(taken.toSorted((a, b) => a - b));

      const boxes = sight.units.map(({ place, rank }) => {
        const { x, y, z } = packing.places[place]!;
        return { rank, low: [x - spec.w / 2, y, z - spec.d / 2], high: [x + spec.w / 2, y + spec.h, z + spec.d / 2] } as Box & { rank: number };
      });
      for (let i = 0; i < 400; i++) {
        // From outside, through the opening of the slot. Whoever is close sees more between two boxes than anybody afar.
        const from = [range(dice, -1.6, 1.6), range(dice, -0.6, 1.4), range(dice, 0.25, 3)];
        const through = [range(dice, -w / 2, w / 2), range(dice, 0, board.h), 0];
        const way = through.map((value, k) => value - from[k]!);
        rays++;
        let [first, best] = [null as (typeof boxes)[number] | null, Infinity];
        for (const box of boxes) {
          const far = meets(from, way, box);
          if (far < best) [first, best] = [box, far];
        }
        if (!first) continue;
        met++;
        if (first.rank === RANK.hidden) missed.push(-from[2]! - way[2]! * best);
      }
    }
    expect(met).toBeGreaterThan(rays / 3);
    // Hair lines in the dark: through a gap between two boxes, or over all tops and right under the board.
    expect(missed.length / met).toBeLessThan(0.0005);
    expect(Math.min(...missed)).toBeGreaterThan(0.15);
  });
});
