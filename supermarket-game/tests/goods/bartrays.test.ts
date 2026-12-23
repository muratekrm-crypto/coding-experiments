/** The cards that bars stand in: src/render/goods/bartrays.ts. */
import { describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import { furniture, packages, products } from '../../src/data/index';
import { lookOf, named, trayOf } from '../../src/render/goods/shapes';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods } from './workshop';

const BAR = 'perlman_nut_bar';

function shopWith(kind: 'wall_shelf' | 'corner_shelf') {
  const sim = startPreset('slice', { shop: { ...bareShop, furniture: [{ kind, x: 3, z: -4, rot: 1 }] } });
  const piece = Object.values(sim.state.shop.furniture)[0]!;
  const slot = piece.slots[0]![0]!;
  const packing = slotPacking(kind, 0, BAR);
  return { sim, piece, slot, packing, shop: openGoods(sim) };
}

describe('cards for bars', () => {
  it('stand under every column, and go when the slot is empty or gets something else', () => {
    const { slot, packing, shop } = shopWith('wall_shelf');
    const count = () => shop.goods.barTrays.count;
    expect(count()).toBe(0);
    Object.assign(slot, { product: BAR, count: packing.capacity, pulled: 0 });
    shop.show();
    expect(count()).toBe(packing.columns);
    slot.count = 1;
    shop.rest(1);
    expect(count()).toBe(packing.columns);
    slot.count = 0;
    shop.rest(1);
    expect(count()).toBe(0);
    Object.assign(slot, { product: 'fennimore_breakfast_tea', count: 3 });
    shop.rest(1);
    expect(count()).toBe(0);
    Object.assign(slot, { product: BAR, count: 5 });
    shop.rest(1);
    shop.goods.reset();
    expect(count()).toBe(0);
  });

  it('fit between two columns and on the board, with every bar inside', () => {
    const { w, d } = packages.get('bar');
    for (const { id, levels = [] } of furniture.all) {
      levels.forEach((level, i) => {
        // Racks for cartons have none.
        if (!level.slots) return;
        const { capacity, columns, places } = slotPacking(id, i, BAR);
        if (!capacity) return;
        const xs = [...new Set(places.map(({ x }) => x))].toSorted((a, b) => a - b);
        for (let k = 1; k < columns; k++) expect(xs[k]! - xs[k - 1]!).toBeGreaterThan(0.1552);
        expect(0.1552).toBeGreaterThan(w + 0.004);
        expect(Math.min(...places.map(({ z }) => z)) - d / 2 - 0.004).toBeGreaterThan(-level.d);
      });
    }
  });

  it('have colours for everything that is a bar, and only for that', () => {
    expect(products.all.filter(({ id }) => trayOf(id)).map(({ id }) => id)).toEqual(products.all.filter((one) => one.package === 'bar').map(({ id }) => id));
  });
});

describe('looks', () => {
  it('are only given to products that exist', () => {
    for (const id of named()) expect(() => lookOf(id)).not.toThrow();
  });
});
