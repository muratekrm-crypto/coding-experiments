/** The outline: around the unit a hand would take next, a slot, or a whole display. */
import { Matrix4 } from 'three';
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

  it('goes behind the carton in both hands, what is in it, and the flat ones under the arm', () => {
    const sim = startPreset('slice', { bot: true, shop: { ...bareShop, cartons: [{ product: TINS, x: 4, z: -4, open: true }] } });
    const { shop: { cartons }, player: { hands } } = sim.state;
    const carton = Object.values(cartons)[0]!;
    hands.left = { kind: 'cards', count: 3 };
    sim.do({ type: 'carton.take', carton: carton.id });
    const shop = openGoods(sim);
    const marks = () => ({ cards: shop.drawn('cartons').map(({ mark }) => mark), goods: shop.goods.crowd.bunches.flatMap((bunch) => posesOf(bunch).map((_, i) => bunch.parts.all.lists.iLook[i * 4]!)) });
    shop.offer.hold(new Matrix4().setPosition(3, 1, -3.4), new Matrix4().setPosition(3, 1, -4));
    shop.rest(0.5);
    // Four flaps, the print in front and a body, and three flat ones.
    expect(marks().cards).toHaveLength(9);
    expect(marks().goods.length).toBeGreaterThan(3);
    expect([...marks().cards, ...marks().goods].every((mark) => mark < -100)).toBe(true);
    // Down on the floor it is a thing like any other.
    hands.left = null;
    shop.do({ type: 'carton.put', x: 3, z: -4.5, heading: 0 });
    shop.offer.hold(null);
    shop.rest(1);
    expect([...marks().cards, ...marks().goods].every((mark) => mark === 0)).toBe(true);
    shop.offer.mark({ carton: carton.id });
    shop.show();
    expect(marks().cards).toEqual([1, 1, 1, 1, 1, 1]);
  });
});

describe('the print on the front of an open carton', () => {
  it('goes into the board while the flap that hangs before it in the hands says the same', () => {
    const sim = startPreset('slice', { bot: true, shop: { ...bareShop, cartons: [{ product: TINS, x: 3, z: -4.5, open: true }] } });
    const carton = Object.values(sim.state.shop.cartons)[0]!;
    const shop = openGoods(sim);
    /** Metres between the board and its print, the only two of its six parts that have their middle at its foot. */
    const depth = () => {
      const parts = shop.drawn('cartons');
      const foot = Math.min(...parts.map(({ y }) => y));
      const [board, print, ...others] = parts.filter(({ y }) => y < foot + 0.1);
      expect(others).toEqual([]);
      return Math.hypot(board!.x - print!.x, board!.y - print!.y, board!.z - print!.z);
    };
    shop.rest(0.5);
    expect(depth()).toBeCloseTo(0, 5);
    shop.do({ type: 'carton.take', carton: carton.id });
    shop.offer.hold(new Matrix4().setPosition(3, 1, -3.4), new Matrix4().setPosition(3, 1, -4));
    shop.rest(0.5);
    expect(depth()).toBeGreaterThan(0.001);
    shop.do({ type: 'carton.put', x: 3, z: -4.5, heading: 0 });
    shop.offer.hold(null);
    shop.rest(1);
    expect(depth()).toBeCloseTo(0, 5);
  });
});
