/** The outline: around the unit a hand would take next, a slot, or a whole display. */
import { describe, expect, it } from 'vitest';
import type { ProductId } from '../../src/data/types';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { openGoods, posesOf } from './workshop';

const TINS: ProductId = 'vob_garden_peas';

function shelf() {
  const sim = startPreset('slice', { bot: true, shop: { ...bareShop, furniture: [{ kind: 'wall_shelf', x: 3, z: -5.75, rot: 0, goods: { '1:0': [TINS, 12], '2:1': [TINS, 7] } }] } });
  const shop = openGoods(sim);
  const { id } = Object.values(sim.state.shop.furniture)[0]!;
  /** Places of the marked units in the world, slot by slot. */
  const marked = () => shop.goods.crowd.bunches.map((bunch) => posesOf(bunch).filter((_, i) => bunch.parts.all.lists.iLook[i * 4] === 1));
  return { shop, id, slot: `${id}:1:0`, marked };
}

describe('the outline', () => {
  it('is around the unit that is taken next, and goes on to the one after it', () => {
    const { shop, slot, marked } = shelf();
    shop.offer.mark({ slot, part: 'front' });
    shop.show();
    const [first] = marked().flat();
    expect(marked().flat()).toHaveLength(1);
    const [event] = shop.do({ type: 'slot.take', slot, into: 'hand' });
    const stood = shop.goods.slots.get(slot)!;
    shop.show();
    const [next] = marked()[shop.goods.crowd.bunches.indexOf(stood.bunch!)]!;
    expect(event).toMatchObject({ type: 'slot.taken', places: [0] });
    // From the upper tin of the left stack to the one below it.
    expect([next!.x, next!.z].map((value) => value.toFixed(2))).toEqual([first!.x, first!.z].map((value) => value.toFixed(2)));
    expect(next!.y).toBeLessThan(first!.y - 0.05);
  });

  it('is around all of a slot, all of a display, or nothing', () => {
    const { shop, id, slot, marked } = shelf();
    const counts = () => marked().map(({ length }) => length);
    shop.offer.mark({ slot, part: 'all' });
    shop.show();
    expect(counts().filter((count) => count > 0)).toHaveLength(1);
    shop.offer.mark({ display: id });
    shop.show();
    expect(counts().every((count) => count > 0)).toBe(true);
    shop.offer.mark({ display: 999 });
    shop.show();
    expect(counts()).toEqual([0, 0]);
    shop.offer.mark({ slot: 'nowhere', part: 'all' });
    shop.show();
    shop.offer.mark(null);
    shop.show();
    expect(shop.goods.crowd.bunches.some(({ isMarked }) => isMarked)).toBe(false);
  });

  it('goes behind whatever the player holds', () => {
    const { shop } = shelf();
    const markOf = (kind: 'hand' | 'till') => {
      const before = new Set(shop.goods.crowd.bunches);
      shop.offer.unit(TINS, kind, true);
      return shop.goods.crowd.bunches.find((bunch) => !before.has(bunch))!.parts.all.lists.iLook[0]!;
    };
    expect(markOf('hand')).toBeLessThan(-100);
    expect(markOf('till')).toBe(0);
  });
});
