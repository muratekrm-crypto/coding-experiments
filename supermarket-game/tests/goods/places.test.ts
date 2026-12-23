/** Every unit stands where the simulation says it stands: src/shared/packing.ts. */
import { describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { furniture, packages, products } from '../../src/data/index';
import type { FurnitureKind, PackageId, ProductId } from '../../src/data/types';
import { headingOfTurn } from '../../src/shared/heading';
import { takenPlaces } from '../../src/shared/packing';
import { insideOf } from '../../src/sim/state/shop';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods, posesOf } from './workshop';

/** A product in every package that anything is sold in, and a shelf it fits on. */
const cases = packages.all.flatMap(({ id }): [PackageId, ProductId, FurnitureKind, number][] => {
  const product = products.all.find((one) => one.package === id);
  if (!product) return [];
  for (const kind of ['wall_shelf', ...furniture.all.map((one) => one.id)] as FurnitureKind[]) {
    const levels = furniture.get(kind).levels ?? [];
    const level = levels.findIndex((_, i) => slotPacking(kind, i, product.id).capacity > 0);
    if (level >= 0 ) return [[id, product.id, kind, level]];
  }
  return [];
});

describe('units in a slot', () => {
  it('are tested in every package something is sold in', () => {
    const used = new Set(products.all.map((one) => one.package));
    expect([...used].filter((id) => !cases.some(([tested]) => tested === id))).toEqual([]);
  });

  it.each(cases)('%s: %s on %s, board %i', (id, product, kind, level) => {
    const spec = packages.get(id);
    const packing = slotPacking(kind, level, product);
    for (const [rot, pulled] of [[0, 0], [1, 1], [3, Math.min(3, packing.capacity - 1)]] as const) {
      const count = Math.max(1, Math.floor((packing.capacity - pulled) * (rot === 0 ? 1 : 0.7)));
      const sim = startPreset('slice', { shop: { ...bareShop, furniture: [{ kind, x: 3, z: -4, rot }] } });
      const piece = Object.values(sim.state.shop.furniture)[0]!;
      Object.assign(piece.slots[level]![0]!, { product, count, pulled });
      const { goods } = openGoods(sim);
      const view = goods.slots.get(`${piece.id}:${level}:0`)!;
      const { front } = view.place;
      const [sin, cos] = [Math.sin(headingOfTurn(rot)), Math.cos(headingOfTurn(rot))];
      const wanted = takenPlaces(packing, pulled, count).map((place) => packing.places[place]!);
      expect(goods.counts.shelf).toBe(count);

      const poses = posesOf(view.bunch);
      expect(poses.length).toBeGreaterThan(0);
      for (const { x, y, z, qx, qy, qz, qw } of poses) {
        // Back into the slot, where the packing counts from the middle of the front edge.
        const [dx, dz] = [x - front.x, z - front.z];
        const own = { x: cos * dx - sin * dz, y: y - front.y, z: sin * dx + cos * dz };
        const near = Math.min(...wanted.map((place) => Math.hypot(place.x - own.x, place.y - own.y, place.z - own.z)));
        // A hand puts nothing down more exactly than this.
        expect(near).toBeLessThan(0.0035);
        // It looks out of the shelf, a few degrees to the side at most, and leans back if it is a bag.
        const ahead = { x: 2 * (qx * qz + qw * qy), y: 2 * (qy * qz - qw * qx), z: 1 - 2 * (qx * qx + qy * qy) };
        const turned = Math.atan2(cos * ahead.x - sin * ahead.z, sin * ahead.x + cos * ahead.z);
        expect(Math.abs(turned)).toBeLessThan(((spec.round ? 8 : 3) * Math.PI) / 180 + 1e-6);
        expect(Math.asin(ahead.y)).toBeCloseTo(packing.lean, 5);
      }
    }
  });
});

describe('units in a carton', () => {
  it('lie on the last places of its packing, however many are left', () => {
    const product = 'fennimore_breakfast_tea';
    const sim = startPreset('slice', { shop: { ...bareShop, furniture: [], cartons: [{ product, x: 3, z: -4, heading: 0.4, open: true }] } });
    const carton = Object.values(sim.state.shop.cartons)[0]!;
    const { places, capacity } = insideOf(carton);
    for (let count = capacity; count > 0; count--) {
      carton.count = count;
      const { goods } = openGoods(sim);
      expect(goods.counts.carton).toBe(count);
      const bunch = goods.crowd.bunches.find((one) => one.product === product);
      const poses = posesOf(bunch);
      const lying = places.slice(-count);
      // All that can be seen from above, and nothing where nothing is.
      const tops = new Set(lying.map(({ x, z }) => `${x.toFixed(3)} ${z.toFixed(3)}`));
      expect(poses.length).toBeGreaterThanOrEqual(tops.size);
      for (const pose of poses) {
        const [dx, dz] = [pose.x - 3, pose.z + 4];
        const own = { x: Math.cos(0.4) * dx - Math.sin(0.4) * dz, z: Math.sin(0.4) * dx + Math.cos(0.4) * dz };
        expect(lying.some(({ x, y, z }) => Math.hypot(x - own.x, y - pose.y, z - own.z) < 0.001)).toBe(true);
      }
    }
  });
});
