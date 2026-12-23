/** Goods on shelves, in cartons and in hands. */
import { describe, expect, it } from 'vitest';
import { slotPacking } from '../../src/data/fitting';
import type { ShopStart, StartCarton, StartPiece } from '../../src/data/types';
import { boxesOverlap, boxHolds, boxTouchesCircle } from '../../src/shared/boxes';
import { takenPlaces } from '../../src/shared/packing';
import { createSim } from '../../src/sim/kernel';
import { displayAt, displaysOf } from '../../src/sim/state/displays';
import { countSpoiled, putIn, takeOut, type Stock } from '../../src/sim/state/goods';
import { findSlot, insideOf } from '../../src/sim/state/shop';
import { putEverythingDown } from '../../src/sim/systems/cartons';
import type { NewGame, Sim, SimSystem } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { bareShop } from '../../src/test/fullshop';
import { startPreset } from '../../src/test/presets';
import { cartonOf, eventsOf, letGoOff, must, pieceOf, withOutside } from './shop-helpers';

const PEAS = 'vob_garden_peas';
const CORN = 'vob_sweetcorn';
const TEA = 'fennimore_breakfast_tea';
const BISCUITS = 'dunkerby_butter_biscuits';
letGoOff(BISCUITS, 5);

function shopWith({ furniture = [], cartons = [], rooms = bareShop.rooms, ...game }: Partial<ShopStart> & Omit<Partial<NewGame>, 'shop'> = {}): Sim {
  const shop = { ...bareShop, rooms, furniture: [...bareShop.furniture, ...furniture], cartons };
  return createSim({ seed: 1, bot: true, shop, ...game }, { systems: withOutside });
}
/** Its slots are 3:0:0 to 3:4:1. */
const shelf = (goods: StartPiece['goods'] = {}): StartPiece => ({ kind: 'wall_shelf', x: 1.5, z: -5.75, goods });
const onFloor = (product: string, more: { count?: number; open?: boolean; x?: number } = {}): StartCarton => ({ product, x: 3, z: -3, ...more });
const slotOf = (sim: Sim, id: string) => {
  const found = findSlot(sim.state.shop, id);
  if (!found) throw new Error(`There is no slot ${id}`);
  return found.slot;
};

describe('goods that go off', () => {
  const stock = (): Stock => ({ count: 9, batches: [{ count: 4, best: 3, sticker: null }, { count: 5, best: 8, sticker: null }] });

  it('leave by age, from either end, and come back to where they belong', () => {
    const shelved = stock();
    const old = takeOut(shelved, 6, 'oldest');
    expect(old).toEqual({ count: 6, batches: [{ count: 4, best: 3, sticker: null }, { count: 2, best: 8, sticker: null }] });
    expect(shelved).toEqual({ count: 3, batches: [{ count: 3, best: 8, sticker: null }] });
    putIn(shelved, old);
    expect(shelved).toEqual(stock());
    expect(takeOut(shelved, 6, 'newest').batches).toEqual([{ count: 1, best: 3, sticker: null }, { count: 5, best: 8, sticker: null }]);
    expect(() => takeOut(shelved, 4, 'oldest')).toThrow(RangeError);
  });

  it('are apart from those with a sticker, which stand in front of them', () => {
    const shelved = stock();
    putIn(shelved, { count: 1, batches: [{ count: 1, best: 3, sticker: 40 }] });
    expect(shelved.batches.map(({ count, sticker }) => [count, sticker])).toEqual([[1, 40], [4, null], [5, null]]);
    expect([2, 3, 4, 9].map((day) => countSpoiled(shelved, day))).toEqual([0, 0, 5, 10]);
  });

  it('are taken the oldest first, and thrown away once they are too old', () => {
    const sim = shopWith({ furniture: [shelf({ '0:0': [BISCUITS, 4] })], cartons: [onFloor(BISCUITS, { open: true, x: 4 })] });
    must(sim, { type: 'clock.set', day: 4 });
    // A delivery of today, by way of a shortcut.
    sim.state.shop.cartons[cartonOf(sim, BISCUITS).id]!.batches[0]!.best = 9;
    must(sim, { type: 'slot.pour', slot: '3:0:0', carton: cartonOf(sim, BISCUITS).id, count: 6 });
    expect(slotOf(sim, '3:0:0').batches).toEqual([{ count: 4, best: 6, sticker: null }, { count: 6, best: 9, sticker: null }]);
    expect(must(sim, { type: 'slot.take', slot: '3:0:0' }).units).toEqual([{ product: BISCUITS, best: 6, sticker: null, slot: '3:0:0', seen: 110 }]);
    must(sim, { type: 'clock.set', day: 7 });
    sim.drain();
    must(sim, { type: 'slot.putBack', slot: '3:0:0' });
    expect(must(sim, { type: 'goods.discard', slot: '3:0:0', what: 'spoiled' })).toEqual({ ok: true, count: 4 });
    expect(slotOf(sim, '3:0:0')).toMatchObject({ count: 6, pulled: 4, batches: [{ count: 6, best: 9 }] });
    expect(eventsOf(sim, 'goods.discarded')).toMatchObject([{ product: BISCUITS, count: 4, slot: '3:0:0', places: [0, 1, 2, 3], why: 'spoiled' }]);
    expect(sim.state.money.book.lines).toMatchObject([{ category: 'spoiled', about: BISCUITS, count: 4, cents: 0 }]);
    expect(audit(sim)).toEqual([]);
  });
});

describe('pouring', () => {
  it('goes on until the slot is full, and says for each unit where it comes from and goes to', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 34] })], cartons: [onFloor(PEAS, { open: true })] });
    const { id } = cartonOf(sim, PEAS);
    must(sim, { type: 'carton.take', carton: id });
    sim.drain();
    expect(must(sim, { type: 'slot.pour', slot: '3:1:0' })).toEqual({ ok: true, count: 6, left: 6 });
    const [event] = eventsOf(sim, 'slot.poured');
    expect(event).toMatchObject({ slot: '3:1:0', product: PEAS, count: 6, carton: id, left: 6, total: 40, capacity: 40, by: 0 });
    const packing = slotPacking('wall_shelf', 1, PEAS);
    expect(event?.places.toSorted((a, b) => a - b)).toEqual(takenPlaces(packing, 0, 40).slice(34));
    expect(event?.from).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('pushes everything to the front if there is no room behind', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 30, 8] })], cartons: [onFloor(PEAS, { open: true })] });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id });
    sim.drain();
    must(sim, { type: 'slot.pour', slot: '3:1:0' });
    const events = sim.drain().filter(({ type }) => type.startsWith('slot.'));
    expect(events.map(({ type }) => type)).toEqual(['slot.poured', 'slot.faced', 'slot.poured']);
    expect(events[1]).toMatchObject({ isFull: true, count: 32, by: 0 });
    expect(slotOf(sim, '3:1:0')).toMatchObject({ count: 40, pulled: 0 });
  });

  it('gives an empty slot another product, whatever it was reserved for', () => {
    const sim = shopWith({ furniture: [shelf()], cartons: [onFloor(PEAS, { open: true })] });
    must(sim, { type: 'slot.reserve', slot: '3:1:0', product: TEA });
    must(sim, { type: 'slot.pour', slot: '3:1:0', carton: cartonOf(sim, PEAS).id, count: 1 });
    expect(slotOf(sim, '3:1:0')).toMatchObject({ product: PEAS, count: 1 });
    must(sim, { type: 'slot.take', slot: '3:1:0' });
    // Sold out, but the place is still for peas.
    expect(slotOf(sim, '3:1:0')).toEqual({ product: PEAS, count: 0, pulled: 0, batches: [] });
  });
});

describe('sweeping', () => {
  it('takes what stood there last into a tray, which is gone when it is poured out', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 25, 3] })] });
    expect(must(sim, { type: 'slot.sweep', slot: '3:1:0', count: 10 })).toMatchObject({ count: 10 });
    const [event] = eventsOf(sim, 'slot.swept');
    const packing = slotPacking('wall_shelf', 1, PEAS);
    const before = takenPlaces(packing, 3, 25);
    const after = new Set(takenPlaces(packing, 3, 15));
    expect(event).toMatchObject({ isNew: true, total: 15 });
    expect(new Set(event?.places)).toEqual(new Set(before.filter((place) => !after.has(place))));
    const { id } = cartonOf(sim, PEAS);
    expect(sim.state.shop.cartons[id]).toMatchObject({ kind: 'tray', count: 10, open: true });

    must(sim, { type: 'slot.pour', slot: '3:2:0' });
    expect(sim.state.shop.cartons[id]).toBeUndefined();
    expect(sim.state.player.hands.right).toBeNull();
    expect(audit(sim)).toEqual([]);
  });

  it('fills a whole slot into one tray, whatever stands on it', () => {
    const sim = shopWith({ furniture: [shelf()] });
    for (const product of ['millrace_sugar', TEA, 'lollops_corn_leaps', 'perlman_milk_chocolate', 'dunkerby_shortbread_tin']) {
      const { capacity } = slotPacking('wall_shelf', 0, product);
      must(sim, { type: 'slot.fill', slot: '3:0:0', product, count: capacity });
      expect(must(sim, { type: 'slot.sweep', slot: '3:0:0' }).count).toBe(capacity);
      must(sim, { type: 'goods.discard' });
    }
    expect(audit(sim)).toEqual([]);
  });

  it('goes back into an open carton as far as there is room', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 25] })], cartons: [onFloor(PEAS, { open: true, count: 7 })] });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id });
    sim.drain();
    expect(must(sim, { type: 'slot.sweep', slot: '3:1:0' }).count).toBe(5);
    // The fifth place from the top is the next free one.
    expect(eventsOf(sim, 'slot.swept')).toMatchObject([{ to: [4, 3, 2, 1, 0], isNew: false }]);
  });
});

describe('customers', () => {
  it('leave gaps in front, and fill them with what they put back', () => {
    const sim = shopWith({ furniture: [shelf({ '2:0': [PEAS, 20], '2:1': [TEA, 6] })] });
    const { id: by } = must(sim, { type: 'test.enter', x: 1, z: -5 });
    sim.drain();
    must(sim, { type: 'slot.take', slot: '3:2:0', count: 3, into: 'basket', by });
    must(sim, { type: 'slot.take', slot: '3:2:1', by });
    expect(eventsOf(sim, 'slot.taken')).toMatchObject([
      { product: PEAS, count: 3, places: [0, 1, 2], into: 'basket', total: 17, by },
      { product: TEA, count: 1, places: [0], into: 'hand', total: 5, by },
    ]);
    expect(slotOf(sim, '3:2:0')).toMatchObject({ count: 17, pulled: 3 });

    must(sim, { type: 'slot.putBack', slot: '3:2:1', by });
    must(sim, { type: 'slot.putBack', slot: '3:2:0', by });
    expect(eventsOf(sim, 'slot.returned')).toMatchObject([{ places: [0], from: 'hand' }, { places: [2], from: 'basket' }]);
    expect(slotOf(sim, '3:2:0')).toMatchObject({ count: 18, pulled: 2 });
    expect(sim.state.stats.today.products[PEAS]).toMatchObject({ taken: 3, returned: 1, sold: 0 });
    expect(sim.state.stats.today.slots['3:2:0']).toMatchObject({ taken: 3, returned: 1 });
  });
});

describe('two slots', () => {
  it('change places with everything on them, faced up, or one of them moves', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 20, 6], '3:1': [TEA, 9] })] });
    must(sim, { type: 'slot.swap', a: '3:1:0', b: '3:3:1' });
    expect([slotOf(sim, '3:1:0'), slotOf(sim, '3:3:1')]).toMatchObject([{ product: TEA, count: 9, pulled: 0 }, { product: PEAS, count: 20, pulled: 0 }]);
    must(sim, { type: 'slot.swap', a: '3:1:0', b: '3:0:0' });
    expect(slotOf(sim, '3:1:0')).toEqual({ product: null, count: 0, pulled: 0, batches: [] });
    expect(eventsOf(sim, 'slots.swapped').at(-1)).toMatchObject({ a: { slot: '3:1:0', product: null }, b: { slot: '3:0:0', product: TEA, count: 9 } });
  });
});

describe('goods in a tray', () => {
  it('take the place of others, which come into the tray or go where the first ones stood', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 20, 6], '3:1': [TEA, 9], '0:0': [CORN, 40] })] });
    must(sim, { type: 'slot.sweep', slot: '3:1:0' });
    const first = sim.state.player.hands.right;
    sim.drain();
    must(sim, { type: 'slot.exchange', slot: '3:3:1' });
    expect(slotOf(sim, '3:3:1')).toMatchObject({ product: PEAS, count: 20, pulled: 0 });
    expect(sim.drain()).toMatchObject([
      { type: 'slot.swept', slot: '3:3:1', product: TEA, count: 9, isNew: true, total: 0 },
      { type: 'slot.poured', slot: '3:3:1', product: PEAS, count: 20, left: 0 },
    ]);
    expect(sim.state.player.hands.right).not.toEqual(first);
    expect(Object.values(sim.state.shop.cartons)).toMatchObject([{ kind: 'tray', product: TEA, count: 9 }]);

    // Now the tea takes the place of the corn, and that goes to where the peas once stood.
    must(sim, { type: 'slot.exchange', slot: '3:0:0', to: '3:1:0' });
    expect([slotOf(sim, '3:0:0'), slotOf(sim, '3:1:0')]).toMatchObject([{ product: TEA, count: 9 }, { product: CORN, count: 40, pulled: 0 }]);
    expect(sim.state.player.hands.right).toBeNull();
    expect(Object.values(sim.state.shop.cartons)).toEqual([]);
    expect(audit(sim)).toEqual([]);
  });

  it('stay in it where they cannot stand', () => {
    const sim = shopWith({ furniture: [shelf({ '1:0': [PEAS, 40], '3:1': [BISCUITS, 9], '0:0': [PEAS, 4] })], cartons: [onFloor(TEA, { open: true })] });
    const no = (command: { slot: string; to?: string }) => (sim.do({ type: 'slot.exchange', ...command }) as { reason?: string }).reason;
    expect(no({ slot: '3:3:1' })).toBe('nothing_in_hands');
    must(sim, { type: 'carton.take', carton: cartonOf(sim, TEA).id });
    expect(no({ slot: '3:3:1' })).toBe('other_product');
    must(sim, { type: 'carton.put', x: 3, z: -3, heading: 0 });
    must(sim, { type: 'slot.sweep', slot: '3:3:1' });
    expect(no({ slot: '3:3:1' })).toBe('slot_empty');
    // A place that is taken is no place: the peas come into the tray.
    must(sim, { type: 'slot.exchange', slot: '3:1:0', to: '3:0:0' });
    expect(sim.state.player.hands.right).toMatchObject({ kind: 'carton' });
    expect(no({ slot: '3:0:0' })).toBe('other_product');
    expect(audit(sim)).toEqual([]);
  });
});

describe('a display', () => {
  const goods = { '2:0': [PEAS, 40], '2:1': [PEAS, 8] } satisfies StartPiece['goods'];
  const three = shopWith({ furniture: [shelf({ ...goods, '2:0': [CORN, 5] }), { kind: 'wall_shelf', x: 2.5, z: -5.75, goods }, { kind: 'wall_shelf', x: 4.5, z: -5.75, goods }] });

  it('goes on from one shelf to the next, but not over a gap', () => {
    const { state, derived } = three;
    expect(displayAt(state, derived, '4:2:0')).toEqual({ product: PEAS, slots: ['3:2:1', '4:2:0', '4:2:1'], facings: 4 + 5 + 4, count: 56 });
    expect(displayAt(state, derived, '5:2:1')).toMatchObject({ slots: ['5:2:0', '5:2:1'] });
    expect(displayAt(state, derived, '3:1:0')).toBeNull();
    expect(displaysOf(state, derived)).toHaveLength(3);
  });

  it('is read from left to right by whoever stands before it, wherever it looks', () => {
    // Against the left wall, looking to +x: its left end is towards the street.
    const sim = shopWith({ furniture: [{ kind: 'wall_shelf', x: 0.25, z: -3.5, rot: 1 }, { kind: 'wall_shelf', x: 0.25, z: -2.5, rot: 1 }] });
    expect(sim.derived.slots.get('4:0:1')).toMatchObject({ left: '4:0:0', right: '3:0:0' });
    expect(sim.derived.slots.get('4:0:0')).toMatchObject({ left: null });
  });

  it('holds together when the shelf is moved', () => {
    const sim = shopWith({ furniture: [shelf(goods), { kind: 'wall_shelf', x: 3.5, z: -5.75, goods }] });
    expect(displaysOf(sim.state, sim.derived)).toHaveLength(2);
    must(sim, { type: 'furniture.move', piece: 4, x: 2.5, z: -5.75, rot: 0 });
    expect(displaysOf(sim.state, sim.derived)).toHaveLength(1);
  });
});

describe('the index of slots', () => {
  it('outlasts every carton that is moved, and is made again with the furniture', () => {
    const sim = shopWith({ furniture: [shelf()], cartons: [onFloor(PEAS, { open: true })] });
    const { slots, layout } = sim.derived;
    const { id } = cartonOf(sim, PEAS);
    must(sim, { type: 'carton.take', carton: id });
    must(sim, { type: 'carton.put', x: 2, z: -3, heading: 0 });
    expect(sim.derived.layout).toBe(layout + 2);
    must(sim, { type: 'order.write', product: TEA, cartons: 2 });
    must(sim, { type: 'order.send' });
    must(sim, { type: 'clock.set', phase: 'evening' });
    must(sim, { type: 'day.end' });
    expect(eventsOf(sim, 'carton.arrived')).toHaveLength(2);
    expect(sim.derived.slots).toBe(slots);

    must(sim, { type: 'furniture.move', piece: 3, x: 2.5, z: -5.75, rot: 0 });
    expect(sim.derived.slots).not.toBe(slots);
    expect(sim.derived.slots.get('3:0:0')!.front.x).toBeCloseTo(slots.get('3:0:0')!.front.x + 1);
    must(sim, { type: 'furniture.sell', piece: 3 });
    expect(sim.derived.slots.has('3:0:0')).toBe(false);
  });
});

describe('cartons', () => {
  it('are stacked on closed ones, and say what they stand on', () => {
    const sim = shopWith({ cartons: [onFloor(PEAS), onFloor(TEA, { x: 4 })] });
    const [peas, tea] = [cartonOf(sim, PEAS), cartonOf(sim, TEA)];
    must(sim, { type: 'carton.take', carton: tea.id });
    const { h } = insideOf(peas);
    expect(must(sim, { type: 'carton.put', x: 3.05, z: -3, heading: 0.3 })).toEqual({ ok: true, y: h, on: peas.id });
    expect(tea.at).toEqual({ where: 'floor', x: 3.05, y: h, z: -3, heading: 0.3 });
    expect(audit(sim)).toEqual([]);
  });

  it('come off the van in low stacks beside the door, and leave it free, however many there are', () => {
    const sim = shopWith({ cash: 1e6 });
    for (const [product, cartons] of [[PEAS, 30], [BISCUITS, 25], ['millrace_sugar', 25]] as const) must(sim, { type: 'order.write', product, cartons });
    must(sim, { type: 'order.send' });
    must(sim, { type: 'clock.set', day: 2 });
    const all = Object.values(sim.state.shop.cartons);
    expect(all).toHaveLength(80);
    for (const carton of all) {
      expect(carton.at.where).toBe('pavement');
      if (carton.at.where === 'pavement') expect(carton.at.y + insideOf(carton).h).toBeLessThanOrEqual(1.2);
    }
    expect(audit(sim)).toEqual([]);
  });

  it('come into the loading bay once there is one', () => {
    const { shop } = bareShop.rooms;
    const sim = shopWith({ rooms: { ...bareShop.rooms, yard: { ...shop! }, bay: { ...shop!, use: 'storage' } } });
    must(sim, { type: 'order.express', product: PEAS });
    must(sim, { type: 'clock.set', time: 10 * 3600, phase: 'open' });
    sim.tick();
    expect(cartonOf(sim, PEAS).at).toMatchObject({ where: 'floor' });
  });

  it('get soft outside in the rain, and stay dry inside', () => {
    const sim = shopWith({ cartons: [onFloor(PEAS), { product: TEA, x: 3, z: 2 }] });
    must(sim, { type: 'test.rain', hours: 2.9 });
    expect(eventsOf(sim, 'carton.softened')).toEqual([]);
    must(sim, { type: 'test.rain', hours: 0.2 });
    must(sim, { type: 'test.rain', hours: 1 });
    expect(eventsOf(sim, 'carton.softened')).toMatchObject([{ carton: cartonOf(sim, TEA).id }]);
    expect([cartonOf(sim, PEAS).wet, cartonOf(sim, TEA).wet]).toEqual([0, 1]);
  });

  it('go flat under the arm while the right hand works on, and to the paper man', () => {
    const sim = shopWith({ furniture: [{ kind: 'cardboard_cage', x: 5, z: -9.25 }], cartons: [onFloor(PEAS, { count: 0 }), onFloor(TEA, { x: 4 })] });
    must(sim, { type: 'carton.flatten', carton: cartonOf(sim, PEAS).id });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, TEA).id });
    expect(sim.state.player.hands).toMatchObject({ left: { kind: 'cards', count: 1 }, right: { kind: 'carton' } });
    must(sim, { type: 'cards.drop' });
    expect(sim.state.shop.cages).toEqual({ 3: 1 });
    must(sim, { type: 'clock.set', phase: 'evening' });
    const { cash } = sim.state.money;
    must(sim, { type: 'day.end' });
    expect(sim.state.money.cash).toBe(cash + 5);
    expect(sim.state.shop.cages).toEqual({});
  });
});

describe('staff', () => {
  it('work with the same commands, and put down what they carry before they go', () => {
    const farewell: SimSystem = { id: 'farewell', part: 'staff', on: { 'hour.struck': (c) => Object.keys(c.state.bodies).forEach((id) => putEverythingDown(c, Number(id))) } };
    const shop = { ...bareShop, furniture: [...bareShop.furniture, shelf()], cartons: [onFloor(PEAS), onFloor(TEA, { x: 2.4 })] };
    const sim = createSim({ seed: 1, shop }, { systems: [...withOutside, farewell] });
    const { id: by } = must(sim, { type: 'body.place', body: { role: 'staff', person: 'pip', x: 2, z: -4 } });
    must(sim, { type: 'carton.take', carton: cartonOf(sim, PEAS).id, by });
    must(sim, { type: 'carton.open', by });
    must(sim, { type: 'slot.pour', slot: '3:0:0', count: 4, by });
    expect(eventsOf(sim, 'slot.poured')).toMatchObject([{ by, count: 4 }]);
    expect(sim.state.player.hands.right).toBeNull();
    expect(audit(sim)).toEqual([]);

    must(sim, { type: 'shop.open' });
    while (sim.state.clock.time < 9 * 3600) sim.tick();
    expect(sim.state.bodies[by]?.hands.right).toBeNull();
    expect(cartonOf(sim, PEAS).at).toMatchObject({ where: 'floor' });
    expect(audit(sim)).toEqual([]);
  });
});

describe('boxes', () => {
  const box = { x: 0, z: 0, w: 2, d: 1, heading: 0 };
  it('overlap as they lie, not as they would lie straight', () => {
    const other = { x: 1.6, z: 0.9, w: 1, d: 1, heading: 0 };
    expect(boxesOverlap(box, { ...other, x: 1.4, z: 0.9 })).toBe(true);
    expect(boxesOverlap(box, { ...other, x: 1.5 })).toBe(false);
    expect(boxesOverlap(box, { ...other, x: 1.4, z: 0.9, heading: Math.PI / 4 })).toBe(false);
    expect(boxesOverlap(box, { ...other, x: 1.6, z: 0, heading: Math.PI / 4 })).toBe(true);
  });

  it('hold points and touch circles', () => {
    const turned = { ...box, heading: Math.PI / 2 };
    expect([boxHolds(box, { x: 0.9, z: 0 }), boxHolds(turned, { x: 0.9, z: 0 }), boxHolds(turned, { x: 0, z: 0.9 })]).toEqual([true, false, true]);
    expect([boxTouchesCircle(box, { x: 1.2, z: 0.7 }, 0.27), boxTouchesCircle(box, { x: 1.2, z: 0.7 }, 0.29)]).toEqual([false, true]);
  });
});

it('the audit notices what cannot be', () => {
  const spoilt = (change: (state: Sim['state']) => void) => {
    const sim = startPreset('slice');
    expect(audit(sim)).toEqual([]);
    change(sim.state);
    return audit(sim).join('\n');
  };
  expect(spoilt(({ shop }) => { shop.furniture[3]!.slots[0]![0]!.count--; })).toContain('millrace_sugar');
  expect(spoilt(({ money }) => { money.cash += 1; })).toContain('The open book ends with');
  expect(spoilt(({ player, shop }) => { player.hands.right = { kind: 'carton', carton: Object.values(shop.cartons)[0]!.id }; })).toContain('knows nothing about it');
  expect(spoilt(({ shop }) => { Object.values(shop.cartons).find(({ at }) => at.where === 'floor')!.at = { where: 'floor', x: 4, y: 1, z: -3, heading: 0 }; })).toContain('hangs in the air');
  expect(spoilt(({ shop }) => { shop.furniture[3]!.slots[0]![0]!.count = 99; })).toContain('with room for 16');
});

it('a lamp out, a shelf in teal, and goods stay where they are when a shelf is moved', () => {
  const sim = shopWith({ furniture: [shelf({ '0:0': [PEAS, 7, 2] }), { kind: 'pendant_lamp', x: 2.25, z: -2.25 }] });
  must(sim, { type: 'furniture.switch', piece: 4, on: false });
  must(sim, { type: 'furniture.paint', piece: 3, colours: ['teal', 'oak'] });
  must(sim, { type: 'furniture.move', piece: 3, x: 0.25, z: -3.5, rot: 1 });
  expect(pieceOf(sim, 'wall_shelf')).toMatchObject({ x: 0.25, rot: 1, colours: ['teal', 'oak'] });
  expect(slotOf(sim, '3:0:0')).toMatchObject({ count: 7, pulled: 2 });
  expect(sim.state.shop.furniture[4]?.on).toBe(false);
});
