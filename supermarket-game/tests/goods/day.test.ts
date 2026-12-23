/** Half a day of trade in a hurry: whatever is done, the picture has what the state has, and nothing stays behind. */
import { describe, expect, it } from 'vitest';
import { countState } from '../../src/render/goods/counts';
import type { ProductId } from '../../src/data/types';
import { chance, createRng, int, pick, range } from '../../src/shared/rng';
import { slotId } from '../../src/sim/state/shop';
import type { Command } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { describeOnce, SIM } from '../lib/once.mjs';
import { openGoods, posesOf, type GoodsShop } from './workshop';

const HALF_A_DAY = 5000;

/** What people and the player do with goods, without much sense. */
function something({ sim }: GoodsShop, dice: ReturnType<typeof createRng>): Command {
  const { shop, bodies, player } = sim.state;
  const pieces = Object.values(shop.furniture);
  const shelves = pieces.filter(({ slots }) => slots.length > 0);
  const slotOf = (test: (slot: { product: ProductId | null; count: number }) => boolean): string => {
    const fitting = shelves.flatMap((piece) => piece.slots.flatMap((level, l) => level.flatMap((slot, i) => (test(slot) ? [slotId(piece.id, l, i)] : []))));
    return fitting.length > 0 ? pick(dice, fitting) : slotId(shelves[0]!.id, 0, 0);
  };
  const cartons = Object.values(shop.cartons);
  const { right, left } = player.hands;
  const held = right?.kind === 'carton' ? shop.cartons[right.carton] : undefined;
  const by = pick(dice, [0, ...Object.keys(bodies).map(Number)]);
  const spot = { x: range(dice, 0.5, 7), z: range(dice, -9, 0) };
  if (left?.kind === 'cards' && chance(dice, 0.3)) return { type: 'cards.drop' };
  if (held && chance(dice, 0.6)) {
    if (!held.open) return { type: 'carton.open' };
    if (held.count === 0) return { type: 'carton.flatten' };
    return chance(dice, 0.7) ? { type: 'slot.pour', slot: slotOf((slot) => slot.count === 0 || slot.product === held.product) } : { type: 'carton.put', ...spot, heading: range(dice, 0, 6) };
  }
  const makers: (() => Command)[] = [
    () => ({ type: 'slot.take', slot: slotOf(({ count }) => count > 0), by, into: chance(dice, 0.8) ? 'basket' : 'hand', count: int(dice, 1, 3) }),
    () => ({ type: 'slot.take', slot: slotOf(({ count }) => count > 0), by, into: 'basket', count: 1 }),
    () => ({ type: 'slot.putBack', slot: slotOf(({ count }) => count < 9), by }),
    () => ({ type: 'slot.sweep', slot: slotOf(({ count }) => count > 0) }),
    () => ({ type: 'slot.face', slot: slotOf(({ count }) => count > 0) }),
    () => ({ type: 'slot.swap', a: slotOf(({ count }) => count > 0), b: slotOf(() => true) }),
    () => ({ type: 'goods.discard', what: 'all', slot: slotOf(({ count }) => count > 0) }),
    () => ({ type: 'carton.take', carton: pick(dice, cartons)?.id ?? 0 }),
    () => ({ type: 'carton.put', ...spot, heading: range(dice, 0, 6) }),
    () => ({ type: 'carton.store', place: slotId(pick(dice, pieces).id, int(dice, 0, 3), int(dice, 0, 1)) }),
    () => ({ type: 'price.set', product: pick(dice, ['vob_garden_peas', 'millrace_sugar'] as ProductId[]), price: int(dice, 10, 50) * 5 }),
    () => ({ type: 'body.place', body: { role: 'staff', ...spot, hands: { left: { kind: 'basket', goods: [] }, right: null } } }),
    () => ({ type: 'furniture.move', piece: pick(dice, shelves).id, ...spot, rot: 0 }),
  ];
  return pick(dice, makers)();
}

const inView = ({ goods }: GoodsShop) => {
  const { shelf, cartons, carton, cards } = goods.counts;
  return { shelf, cartons, carton, cards };
};
const inState = ({ sim }: GoodsShop) => {
  const { shelf, cartons, carton, cards } = countState(sim.state);
  return { shelf, cartons, carton, cards };
};

describeOnce('half a day of trade', [...SIM, 'src/game', 'src/label', 'src/render', 'tests/goods', 'tests/render'], () => {
  it.each([1, 2])('ends with the goods of the state on the screen, and with nothing else (seed %i)', (seed) => {
    const dice = createRng(seed, 'trade');
    const shop = openGoods(startPreset('week2', { bot: true, seed, cash: 500_000 }));
    const done = new Map<string, number>();
    for (let tick = 0; tick < HALF_A_DAY; tick++) {
      shop.sim.tick();
      // Several things in one tick, as with a full shop at a fast pace.
      while (chance(dice, 0.12)) {
        const command = something(shop, dice);
        if (shop.sim.do(command).ok) done.set(command.type, (done.get(command.type) ?? 0) + 1);
      }
      shop.hear();
      if (tick % 3 === 0) {
        shop.show(0.1);
        expect(inView(shop), `tick ${tick}`).toEqual(inState(shop));
      }
    }
    // It did not only stand about.
    expect(Object.keys(Object.fromEntries(done)).length).toBeGreaterThan(10);

    shop.rest(3);
    expect(inView(shop)).toEqual(inState(shop));
    expect(shop.goods.hands.flying).toBe(0);
    // A picture made anew from the same state keeps just as much, and shows everything in the same places.
    const { sim } = shop;
    const anew = openGoods(sim);
    anew.eye.copy(shop.eye);
    anew.show();
    shop.show();
    const { layers: used, ...kept } = shop.kept();
    const { layers: needed, ...fresh } = anew.kept();
    expect(kept).toEqual(fresh);
    expect(used! - needed!).toBeLessThan(12);
    for (const [name, view] of anew.goods.slots.all) {
      const round = (one: ReturnType<typeof posesOf>) => one.map(({ x, y, z, qy }) => [x, y, z, qy].map((value) => value.toFixed(4)).join(' ')).toSorted();
      expect(round(posesOf(shop.goods.slots.get(name)!.bunch)), name).toEqual(round(posesOf(view.bunch)));
    }
  });
});

describe('another shop', () => {
  it('leaves nothing of the first one', () => {
    const shop = openGoods(startPreset('week2'));
    const other = startPreset('slice');
    shop.goods.reset();
    shop.goods.follow(other, 1);
    const { shelf, carton, cartons } = countState(other.state);
    expect(shop.goods.counts).toMatchObject({ shelf, carton, cartons });
    shop.goods.reset();
    expect(shop.goods.crowd.bunches).toHaveLength(0);
  });
});
