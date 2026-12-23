/** Every reason for which the shop refuses something, once at least. A refused command changes nothing and says nothing. */
import { describe, expect, it } from 'vitest';
import { bareShop } from '../../src/test/fullshop';
import type { StartCarton, StartPiece } from '../../src/data/types';
import { createSim } from '../../src/sim/kernel';
import type { NewGame, ReasonCode, Sim } from '../../src/sim/types';
import { HOUR } from '../../src/shared/calendar';
import { roomInSlot } from '../../src/sim/systems/slots';
import { cartonOf, goTo, must, pieceOf, refused, withOutside } from './shop-helpers';

const PEAS = 'osk_garden_peas';
const TEA = 'fennimore_breakfast_tea';

/** Dot's counter and what the test needs. The player plays without walking unless told otherwise. */
function shopWith({ furniture = [], cartons = [], ...game }: { furniture?: StartPiece[]; cartons?: StartCarton[] } & Partial<NewGame> = {}): Sim {
  const shop = { ...bareShop, furniture: [...bareShop.furniture, ...furniture], cartons };
  return createSim({ seed: 1, bot: true, shop, ...game }, { systems: withOutside });
}

const shelf: StartPiece = { kind: 'wall_shelf', x: 1.5, z: -5.75, goods: { '0:0': [PEAS, 40], '0:1': [PEAS, 10, 5], '1:0': [TEA, 6] } };
/** Slots of that shelf, which is number 3. */
const [full, half, tea, empty] = ['3:0:0', '3:0:1', '3:1:0', '3:2:0'] as const;
const carton = (product: string, x: number, z: number, more: { y?: number; count?: number; open?: boolean } = {}): StartCarton => ({ product, x, z, ...more });

/** A shop with that shelf in which the player holds an open carton of peas. */
function holding(product = PEAS, open = true): Sim {
  const sim = shopWith({ furniture: [shelf], cartons: [carton(product, 3, -3, { open })] });
  must(sim, { type: 'carton.take', carton: cartonOf(sim, product).id });
  return sim;
}

const cases = {
  not_found() {
    const sim = holding();
    refused(sim, { type: 'furniture.move', piece: 99, x: 1, z: 1, rot: 0 }, 'not_found');
    refused(sim, { type: 'furniture.buy', kind: 'throne' as 'wall_shelf', x: 1.5, z: -3, rot: 0 }, 'not_found');
    refused(sim, { type: 'slot.pour', slot: '3:9:0' }, 'not_found');
    refused(sim, { type: 'carton.store', place: '3:0:0' }, 'not_found');
    refused(sim, { type: 'price.set', product: 'moon_cheese', price: 50 }, 'not_found');
    refused(sim, { type: 'price.set', product: TEA, price: 50, slot: full }, 'not_found');
    refused(sim, { type: 'carton.take', carton: 1, by: 77 }, 'not_found');
    refused(sim, { type: 'room.use', room: 'loft', use: 'sales' }, 'not_found');
  },
  bad_value() {
    const sim = holding();
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: NaN, z: -3, rot: 0 }, 'bad_value');
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 2.5, z: -5.75, rot: 0, colours: ['tomato', 'tomato'] }, 'bad_value');
    refused(sim, { type: 'slot.pour', slot: half, count: 1.5 }, 'bad_value');
    refused(sim, { type: 'slot.take', slot: half, count: 2 }, 'bad_value');
    refused(sim, { type: 'price.set', product: PEAS, price: 83 }, 'bad_value');
    refused(sim, { type: 'price.rule', department: 'groceries', rule: { percent: 500, rounding: 5 } }, 'bad_value');
    refused(sim, { type: 'order.write', product: PEAS, cartons: -1 }, 'bad_value');
  },
  nothing_to_do() {
    const sim = shopWith({ furniture: [shelf, { kind: 'pendant_lamp', x: 2.25, z: -2.25 }] });
    refused(sim, { type: 'furniture.move', piece: 3, x: 1.5, z: -5.75, rot: 0 }, 'nothing_to_do');
    refused(sim, { type: 'furniture.switch', piece: 4, on: true }, 'nothing_to_do');
    refused(sim, { type: 'furniture.switch', piece: 3, on: false }, 'nothing_to_do');
    refused(sim, { type: 'furniture.paint', piece: 3, colours: [...pieceOf(sim, 'wall_shelf').colours] }, 'nothing_to_do');
    refused(sim, { type: 'room.use', room: 'shop', use: 'storage' }, 'nothing_to_do');
    refused(sim, { type: 'room.paint', room: 'shop', wall: 'paint_oat' }, 'nothing_to_do');
    refused(sim, { type: 'front.paint', front: 'as_found' }, 'nothing_to_do');
    refused(sim, { type: 'slot.face', slot: full }, 'nothing_to_do');
    refused(sim, { type: 'slot.swap', a: full, b: full }, 'nothing_to_do');
    refused(sim, { type: 'slot.reserve', slot: empty, product: null }, 'nothing_to_do');
    refused(sim, { type: 'goods.discard', slot: full, what: 'spoiled' }, 'nothing_to_do');
    refused(sim, { type: 'price.set', product: PEAS, price: 80 }, 'nothing_to_do');
    refused(sim, { type: 'price.set', product: PEAS, price: null }, 'nothing_to_do');
    refused(sim, { type: 'price.rule', department: 'groceries', rule: null }, 'nothing_to_do');
    refused(sim, { type: 'order.write', product: PEAS, cartons: 0 }, 'nothing_to_do');
    refused(sim, { type: 'order.clear' }, 'nothing_to_do');
    refused(sim, { type: 'order.repeat' }, 'nothing_to_do');
  },

  /* furniture and rooms */
  not_for_sale() {
    const sim = shopWith();
    refused(sim, { type: 'furniture.buy', kind: 'dots_counter', x: 3, z: -3, rot: 0 }, 'not_for_sale');
    refused(sim, { type: 'furniture.sell', piece: pieceOf(sim, 'dots_counter').id }, 'not_for_sale');
  },
  holds_goods() {
    const sim = shopWith({ furniture: [shelf, { kind: 'storage_rack', x: 5, z: -9.25 }], cartons: [{ product: PEAS, rack: 3, level: 0, index: 0 }] });
    refused(sim, { type: 'furniture.sell', piece: 3 }, 'holds_goods');
    refused(sim, { type: 'furniture.sell', piece: 4 }, 'holds_goods');
  },
  already_ours: () => refused(shopWith({ cash: 1e6 }), { type: 'room.buy', room: 'back' }, 'already_ours'),
  not_connected: () => refused(shopWith({ cash: 1e6 }), { type: 'room.buy', room: 'corner' }, 'not_connected'),
  not_enough_money() {
    const sim = shopWith({ cash: 700 });
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 1.5, z: -5.75, rot: 0 }, 'not_enough_money');
    refused(sim, { type: 'room.buy', room: 'tailor' }, 'not_enough_money');
    must(sim, { type: 'order.write', product: PEAS, cartons: 1 });
    // The goods alone would be 660, but there is the fee.
    refused(sim, { type: 'order.send' }, 'not_enough_money');
    refused(sim, { type: 'order.express', product: PEAS }, 'not_enough_money');
  },
  wrong_phase() {
    const sim = shopWith({ cash: 1e6 });
    must(sim, { type: 'shop.open' });
    refused(sim, { type: 'room.buy', room: 'tailor' }, 'wrong_phase');
  },
  outside() {
    const sim = holding();
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 10, z: -3, rot: 0 }, 'outside');
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 3, z: 1.5, rot: 0 }, 'outside');
    // Half in the wall.
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 3, z: -6, rot: 0 }, 'outside');
    refused(sim, { type: 'carton.put', x: 10, z: -3, heading: 0 }, 'outside');
    refused(sim, { type: 'carton.put', x: 3, z: 5, heading: 0 }, 'outside');
  },
  off_grid: () => refused(shopWith(), { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 3.25, z: -3, rot: 0 }, 'off_grid'),
  needs_wall() {
    const sim = shopWith({ cash: 1e6 });
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 1.5, z: -3.25, rot: 0 }, 'needs_wall');
    refused(sim, { type: 'furniture.buy', kind: 'wall_clock', x: 1.75, z: -3.25, rot: 0 }, 'needs_wall');
    // Turned away from the wall, and in front of the window.
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 1.5, z: -5.75, rot: 2 }, 'needs_wall');
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 2.5, z: -0.25, rot: 2 }, 'needs_wall');
    // Where the wall to the tailor's shop is gone.
    must(sim, { type: 'room.buy', room: 'tailor' });
    refused(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 7.75, z: -3, rot: 3 }, 'needs_wall');
  },
  needs_ceiling() {
    const sim = shopWith();
    must(sim, { type: 'room.buy', room: 'terrace' });
    refused(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 3.25, z: 1.25, rot: 0 }, 'needs_ceiling');
  },
  blocks_door() {
    const sim = holding();
    refused(sim, { type: 'furniture.buy', kind: 'basket_stack', x: 6.75, z: -0.75, rot: 0 }, 'blocks_door');
    refused(sim, { type: 'carton.put', x: 6.5, z: 1, heading: 0.4 }, 'blocks_door');
  },
  furniture_in_the_way() {
    const sim = holding();
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 5, z: -4, rot: 0 }, 'furniture_in_the_way');
    refused(sim, { type: 'carton.put', x: 6, z: -4, heading: 0 }, 'furniture_in_the_way');
    must(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 2.25, z: -2.25, rot: 0 });
    refused(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 2.25, z: -2.25, rot: 1 }, 'furniture_in_the_way');
    // A clock hangs above a shelf and beside a lamp, but not in another clock. A shelf fits below it.
    must(sim, { type: 'furniture.buy', kind: 'wall_clock', x: 3.75, z: -5.75, rot: 0 });
    must(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 3.75, z: -5.75, rot: 0 });
    must(sim, { type: 'furniture.buy', kind: 'wall_shelf', x: 3.5, z: -5.75, rot: 0 });
    refused(sim, { type: 'furniture.buy', kind: 'wall_clock', x: 3.75, z: -5.75, rot: 0 }, 'furniture_in_the_way');
    // A shelf leans on the wall that would have to come down.
    for (const leaning of [{ kind: 'wall_shelf' as const, x: 7.75, z: -3, rot: 3 as const }, { kind: 'wall_clock' as const, x: 7.75, z: -3.25, rot: 3 as const }]) {
      const rich = shopWith({ cash: 1e6, furniture: [leaning] });
      refused(rich, { type: 'room.buy', room: 'tailor' }, 'furniture_in_the_way');
    }
  },
  carton_in_the_way: () => refused(shopWith({ cartons: [carton(PEAS, 3, -3)] }), { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 3, z: -3, rot: 0 }, 'carton_in_the_way'),
  somebody_there() {
    const sim = shopWith({ bot: false });
    refused(sim, { type: 'furniture.buy', kind: 'basket_stack', x: 6.25, z: -1.25, rot: 0 }, 'somebody_there');
    must(sim, { type: 'test.enter', x: 2, z: -3 });
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 2, z: -3, rot: 0 }, 'somebody_there');
  },
  blocks_way() {
    // A row that almost reaches the counter leaves one way to the shelf behind it.
    const row = (x: number): StartPiece => ({ kind: 'low_aisle_shelf', x, z: -3.5 });
    const sim = shopWith({ furniture: [shelf, { kind: 'basket_stack', x: 7.75, z: -3.75 }, ...[0.5, 1.5, 2.5, 3.5].map(row)] });
    refused(sim, { type: 'furniture.buy', kind: 'low_aisle_shelf', x: 4.5, z: -3.5, rot: 0 }, 'blocks_way');
    // An empty corner may be closed, but not with somebody in it.
    const corner = shopWith({ furniture: [{ kind: 'aisle_end', x: 0.5, z: -4.75 }] });
    const { id } = must(corner, { type: 'test.enter', x: 0.5, z: -5.5 });
    refused(corner, { type: 'furniture.buy', kind: 'aisle_end', x: 1.25, z: -5.5, rot: 1 }, 'blocks_way');
    must(corner, { type: 'test.leave', body: id });
    must(corner, { type: 'furniture.buy', kind: 'aisle_end', x: 1.25, z: -5.5, rot: 1 });
  },

  /* slots */
  out_of_reach() {
    const sim = shopWith({ bot: false, furniture: [shelf], cartons: [carton(PEAS, 5.5, -1.5)] });
    refused(sim, { type: 'slot.take', slot: full }, 'out_of_reach');
    refused(sim, { type: 'price.set', product: PEAS, price: 90, slot: full }, 'out_of_reach');
    must(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id });
    refused(sim, { type: 'carton.put', x: 1, z: -4, heading: 0 }, 'out_of_reach');
    goTo(sim, full);
    refused(sim, { type: 'slot.face', slot: half, by: must(sim, { type: 'test.enter', x: 7, z: -3 }).id }, 'out_of_reach');
  },
  wrong_storage() {
    // All goods we have so far stand on open shelves; a rack is for cartons.
    const sim = shopWith({ furniture: [{ kind: 'storage_rack', x: 5, z: -9.25 }] });
    const slot = { product: null, count: 0, pulled: 0, batches: [] };
    expect(roomInSlot({ piece: pieceOf(sim, 'storage_rack'), level: 0, index: 0, slot }, PEAS)).toBe('wrong_storage');
  },
  other_product() {
    const sim = holding();
    refused(sim, { type: 'slot.pour', slot: tea }, 'other_product');
    refused(sim, { type: 'slot.sweep', slot: tea }, 'other_product');
    refused(sim, { type: 'slot.reserve', slot: tea, product: PEAS }, 'other_product');
  },
  does_not_fit() {
    const sim = shopWith({ furniture: [shelf] });
    refused(sim, { type: 'slot.fill', slot: empty, product: PEAS, count: 41 }, 'does_not_fit');
  },
  slot_full: () => refused(holding(), { type: 'slot.pour', slot: full }, 'slot_full'),
  slot_empty() {
    const sim = shopWith({ furniture: [shelf] });
    refused(sim, { type: 'slot.take', slot: empty }, 'slot_empty');
    refused(sim, { type: 'slot.sweep', slot: empty }, 'slot_empty');
    refused(sim, { type: 'goods.discard', slot: empty }, 'slot_empty');
  },
  no_basket: () => refused(shopWith({ furniture: [shelf] }), { type: 'slot.take', slot: full, into: 'basket' }, 'no_basket'),

  /* cartons */
  carton_closed() {
    const sim = holding(PEAS, false);
    refused(sim, { type: 'slot.pour', slot: half }, 'carton_closed');
    refused(sim, { type: 'slot.sweep', slot: half }, 'carton_closed');
  },
  carton_empty() {
    const sim = holding();
    must(sim, { type: 'slot.pour', slot: half });
    refused(sim, { type: 'slot.pour', slot: half }, 'carton_empty');
  },
  carton_full: () => refused(holding(), { type: 'slot.sweep', slot: full }, 'carton_full'),
  hands_full() {
    const sim = shopWith({ furniture: [shelf], cartons: [carton(PEAS, 3, -3), carton(TEA, 4, -3)] });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id });
    refused(sim, { type: 'carton.take', carton: cartonOf(sim, TEA).id }, 'hands_full');
    refused(sim, { type: 'slot.take', slot: full }, 'hands_full');
    refused(sim, { type: 'slot.face', slot: half }, 'hands_full');
    refused(sim, { type: 'slot.swap', a: full, b: tea }, 'hands_full');
    refused(sim, { type: 'goods.discard', slot: full }, 'hands_full');
  },
  nothing_in_hands() {
    const sim = shopWith({ furniture: [shelf] });
    refused(sim, { type: 'slot.pour', slot: half }, 'nothing_in_hands');
    refused(sim, { type: 'slot.putBack', slot: half }, 'nothing_in_hands');
    refused(sim, { type: 'carton.put', x: 3, z: -3, heading: 0 }, 'nothing_in_hands');
    refused(sim, { type: 'carton.store', place: '3:0:0' }, 'nothing_in_hands');
    refused(sim, { type: 'cards.drop' }, 'nothing_in_hands');
  },
  carried() {
    const sim = holding();
    const { id: pip } = must(sim, { type: 'body.place', body: { role: 'staff', x: 3, z: -3.5 } });
    refused(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id, by: pip }, 'carried');
  },
  something_on_top() {
    const sim = shopWith({ cartons: [carton(PEAS, 3, -3, { count: 0 }), carton(TEA, 3.02, -3, { y: 0.282 })] });
    const { id } = cartonOf(sim, PEAS);
    refused(sim, { type: 'carton.take', carton: id }, 'something_on_top');
    refused(sim, { type: 'carton.open', carton: id }, 'something_on_top');
    refused(sim, { type: 'carton.flatten', carton: id }, 'something_on_top');
  },
  too_high() {
    const sim = shopWith({ cartons: Array.from({ length: 7 }, (_, i) => carton(PEAS, 1 + i, 2)) });
    const [base, ...others] = Object.values(sim.state.shop.cartons);
    for (const { id } of others.slice(0, 5)) {
      must(sim, { type: 'carton.take', carton: id });
      must(sim, { type: 'carton.put', x: 1, z: 2, heading: 0 });
    }
    must(sim, { type: 'carton.take', carton: others[5]!.id });
    refused(sim, { type: 'carton.put', x: 1, z: 2, heading: 0 }, 'too_high');
    expect(base?.at).toMatchObject({ y: 0 });
  },
  no_support() {
    const sim = shopWith({ cartons: [carton(PEAS, 3, -3), carton(TEA, 4, -3), carton('osk_sweetcorn', 2, 2)] });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, TEA).id });
    // Over the edge, then on an open one, then on one that the rain has got at.
    refused(sim, { type: 'carton.put', x: 3.16, z: -3, heading: 0 }, 'no_support');
    must(sim, { type: 'carton.open', carton: cartonOf(sim, PEAS).id });
    refused(sim, { type: 'carton.put', x: 3, z: -3, heading: 0 }, 'no_support');
    must(sim, { type: 'test.rain', hours: 5 });
    refused(sim, { type: 'carton.put', x: 2, z: 2, heading: 0 }, 'no_support');
  },
  place_taken() {
    const rack = { product: PEAS, rack: 2, level: 0, index: 0 };
    const sim = shopWith({ furniture: [{ kind: 'storage_rack', x: 5, z: -9.25 }], cartons: [rack, carton(TEA, 3, -3)] });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, TEA).id });
    refused(sim, { type: 'carton.store', place: '3:0:0' }, 'place_taken');
    must(sim, { type: 'carton.store', place: '3:0:1' });
  },
  not_empty: () => refused(holding(), { type: 'carton.flatten' }, 'not_empty'),
  arm_full() {
    const sim = shopWith({ cartons: Array.from({ length: 9 }, (_, i) => carton(PEAS, 0.5 + i * 0.6, 2, { count: 0 })) });
    const all = Object.keys(sim.state.shop.cartons).map(Number);
    for (const id of all.slice(0, 8)) must(sim, { type: 'carton.flatten', carton: id });
    refused(sim, { type: 'carton.flatten', carton: all[8] }, 'arm_full');
  },
  no_cage() {
    const sim = shopWith({ bot: false, cartons: [carton(PEAS, 5.5, -1.5, { count: 0 })] });
    must(sim, { type: 'carton.flatten', carton: cartonOf(sim, PEAS).id });
    refused(sim, { type: 'cards.drop' }, 'no_cage');
  },
  cage_full() {
    const sim = shopWith({ furniture: [{ kind: 'cardboard_cage', x: 5, z: -9.25 }], cartons: Array.from({ length: 48 }, (_, i) => carton(PEAS, 0.5 + (i % 16) * 0.6, 1 + Math.floor(i / 16), { count: 0 })) });
    const all = Object.keys(sim.state.shop.cartons).map(Number);
    all.forEach((id, i) => {
      must(sim, { type: 'carton.flatten', carton: id });
      if (i % 8 === 7 && i < 40) must(sim, { type: 'cards.drop' });
    });
    expect(sim.state.shop.cages).toEqual({ 3: 40 });
    refused(sim, { type: 'cards.drop' }, 'cage_full');
    refused(sim, { type: 'furniture.sell', piece: 3 }, 'holds_goods');
  },

  /* orders */
  not_offered: () => refused(shopWith(), { type: 'line.open', line: 'bars' }, 'not_offered'),
  not_supplied: () => refused(shopWith(), { type: 'order.write', product: 'perlman_milk_chocolate', cartons: 1 }, 'not_supplied'),
  too_many: () => refused(shopWith(), { type: 'order.write', product: PEAS, cartons: 81 }, 'too_many'),
  form_empty: () => refused(shopWith(), { type: 'order.send' }, 'form_empty'),
  van_is_out() {
    const sim = shopWith();
    must(sim, { type: 'order.express', product: PEAS });
    refused(sim, { type: 'order.express', product: TEA }, 'van_is_out');
  },
  too_late() {
    const sim = shopWith();
    must(sim, { type: 'shop.open' });
    must(sim, { type: 'clock.set', time: 18.5 * HOUR });
    refused(sim, { type: 'order.express', product: PEAS }, 'too_late');
  },
} satisfies Partial<Record<ReasonCode, () => void>>;

describe('is refused because of', () => {
  it.each(Object.entries(cases))('%s', (_, play) => play());
});
