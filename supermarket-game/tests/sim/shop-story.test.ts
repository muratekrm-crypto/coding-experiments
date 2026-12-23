/** The first day in Dot's shop, from the first carton to the second morning, by commands alone. */
import { expect, it } from 'vitest';
import { HOUR } from '../../src/shared/calendar';
import { createSim } from '../../src/sim/kernel';
import { daySheet } from '../../src/sim/state/daysheet';
import { previewOrder } from '../../src/sim/state/orders';
import { faceOf, priceOf } from '../../src/sim/state/prices';
import { stockFigures } from '../../src/sim/state/stats';
import type { Phase } from '../../src/sim/systems/clock';
import { audit } from '../../src/test/audit';
import { presets } from '../../src/test/presets';
import { cartonOf, eventsOf, goTo, must, pieceOf, refused, slotId, withOutside } from './shop-helpers';

it('goes well', () => {
  const sim = createSim({ seed: 1, visitors: 0, ...presets.day1.game }, { systems: withOutside });
  const { shop, player, money, clock } = sim.state;
  const until = (phase: Phase) => { while (clock.phase !== phase) sim.tick(); };
  const untilHour = (hour: number) => { while (clock.time < hour * HOUR) sim.tick(); };

  // Eight in the morning. ƒ400 in the till, and a stack of cartons on the pavement.
  expect(money.cash).toBe(40_000);
  const [tomatoes, peas] = [cartonOf(sim, 'vob_chopped_tomatoes').id, cartonOf(sim, 'vob_garden_peas').id];
  must(sim, { type: 'player.pose', x: 5.2, z: 1.9, heading: Math.PI, pitch: -0.6, crouched: false });
  refused(sim, { type: 'carton.take', carton: peas }, 'something_on_top');
  must(sim, { type: 'carton.take', carton: tomatoes });
  expect(player.hands.right).toEqual({ kind: 'carton', carton: tomatoes });

  // In, and to the shelf that has six tins of tomatoes left. The lid is cut open before the shelf.
  const shelf = pieceOf(sim, 'wall_shelf');
  const tins = slotId(shelf.id, 3, 1);
  goTo(sim, tins);
  refused(sim, { type: 'slot.pour', slot: tins }, 'carton_closed');
  must(sim, { type: 'carton.open' });
  sim.drain();
  expect(must(sim, { type: 'slot.pour', slot: tins, count: 5 })).toEqual({ ok: true, count: 5, left: 7 });
  expect(must(sim, { type: 'slot.pour', slot: tins })).toEqual({ ok: true, count: 7, left: 0 });
  const poured = eventsOf(sim, 'slot.poured');
  expect(poured.map(({ total, capacity, by }) => [total, capacity, by])).toEqual([[11, 40, 0], [18, 40, 0]]);
  // They come from the top of the carton and stand behind the six that were there, two high: each lower tin first.
  expect(poured[0]).toMatchObject({ carton: tomatoes, places: [7, 6, 9, 8, 11], from: [0, 1, 2, 3, 4] });

  // The empty carton goes flat, under the arm, and out to the kerb.
  must(sim, { type: 'carton.flatten' });
  expect(player.hands).toEqual({ left: { kind: 'cards', count: 1 }, right: null });
  expect(shop.cartons[tomatoes]).toBeUndefined();
  refused(sim, { type: 'cards.drop' }, 'no_cage');
  must(sim, { type: 'player.pose', x: 5.2, z: 1.9, heading: Math.PI, pitch: 0, crouched: false });
  expect(must(sim, { type: 'cards.drop' })).toEqual({ ok: true, count: 1 });

  // The peas are dear today, by hand. The tag shows it.
  const tag = slotId(shelf.id, 3, 0);
  goTo(sim, tag);
  expect([priceOf(sim.state, 'vob_garden_peas'), faceOf(sim.state, 'vob_garden_peas')]).toEqual([80, 'fair']);
  must(sim, { type: 'price.set', product: 'vob_garden_peas', price: 90, slot: tag });
  expect(eventsOf(sim, 'price.changed')).toMatchObject([{ from: 80, to: 90, faceBefore: 'fair', face: 'dear', slot: tag, by: 0 }]);

  // The door opens. A customer wants two tins of peas and one of tomatoes, a second one thinks better of it.
  must(sim, { type: 'shop.open' });
  untilHour(9);
  const { id: customer } = must(sim, { type: 'test.enter', x: 1.5, z: -5 });
  const { id: other } = must(sim, { type: 'test.enter', x: 1.5, z: -4.4 });
  must(sim, { type: 'slot.take', slot: tag, count: 2, into: 'basket', by: customer });
  must(sim, { type: 'slot.take', slot: tins, into: 'basket', by: customer });
  must(sim, { type: 'slot.take', slot: tag, into: 'basket', by: other });
  must(sim, { type: 'slot.putBack', slot: tag, by: other });
  must(sim, { type: 'test.checkout', customer });
  expect(money.cash).toBe(40_000 + 2 * 90 + 75);
  must(sim, { type: 'test.leave', body: customer });
  must(sim, { type: 'test.leave', body: other });

  // Two of the nine tins of peas are gone, from the front. Facing up closes the gap.
  expect(shelf.slots[3]?.[0]).toMatchObject({ count: 7, pulled: 5 });
  must(sim, { type: 'slot.face', slot: tag });
  expect(shelf.slots[3]?.[0]).toMatchObject({ count: 7, pulled: 0 });

  // Cousin Bram brings a carton of sugar within the hour.
  must(sim, { type: 'order.express', product: 'millrace_sugar' });
  refused(sim, { type: 'order.express', product: 'millrace_sugar' }, 'van_is_out');
  expect(stockFigures(sim.state).millrace_sugar).toMatchObject({ onShelves: 5, inCartons: 0, ordered: 8 });
  untilHour(10);
  expect(stockFigures(sim.state).millrace_sugar).toMatchObject({ onShelves: 5, inCartons: 8, ordered: 0 });
  expect(money.cash).toBe(40_255 - 8 * 65 - 250);

  // In the afternoon the order for tomorrow. It is a small one, so the van costs ƒ1.50.
  untilHour(15);
  must(sim, { type: 'order.write', product: 'vob_garden_peas', cartons: 1 });
  must(sim, { type: 'order.write', product: 'fennimore_breakfast_tea', cartons: 1 });
  expect(previewOrder(sim.state)).toMatchObject({ cartons: 2, cost: 12 * 55 + 12 * 110, fee: 0 });
  must(sim, { type: 'order.write', product: 'fennimore_breakfast_tea', cartons: 0 });
  expect(previewOrder(sim.state)).toMatchObject({ cartons: 1, cost: 660, fee: 150, arrives: { day: 2, time: 0 } });
  must(sim, { type: 'order.send' });
  expect(money.cash).toBe(39_485 - 660 - 150);

  // Seven o'clock. The lamps have burnt for eleven hours: 3 × 60 W come to 40 cents. The till prints the day sheet.
  sim.drain();
  until('evening');
  expect(eventsOf(sim, 'day.closed')).toMatchObject([{ day: 1 }]);
  expect(daySheet(sim.state)).toEqual({
    day: 1,
    isClosed: true,
    visitors: 2,
    buyers: 1,
    sold: [
      { product: 'vob_garden_peas', units: 2, takings: 180, profit: 70, looks: 0 },
      { product: 'vob_chopped_tomatoes', units: 1, takings: 75, profit: 25, looks: 0 },
    ],
    takings: 255,
    otherIncome: [],
    costs: [{ category: 'delivery', cents: 400 }, { category: 'power', cents: 40 }],
    spentOnGoods: 520 + 660,
    invested: 0,
    lost: { units: 0, worth: 0 },
    profit: 255 - 160 - 440,
    cashBefore: 40_000,
    cashAfter: 38_635,
    best: 'vob_garden_peas',
    worst: 'bramble_end_plum_jam',
  });
  refused(sim, { type: 'order.express', product: 'millrace_sugar' }, 'wrong_phase');

  // The next morning the peas stand on the pavement.
  must(sim, { type: 'day.end' });
  expect(clock).toMatchObject({ day: 2, phase: 'morning' });
  const [arrived] = eventsOf(sim, 'order.arrived');
  expect(arrived?.cartons).toHaveLength(1);
  expect(shop.cartons[arrived?.cartons[0] ?? 0]).toMatchObject({ product: 'vob_garden_peas', count: 12, open: false, at: { where: 'pavement' } });
  expect(stockFigures(sim.state).vob_garden_peas).toEqual({ onShelves: 7, inCartons: 24, inHands: 0, ordered: 0, soldToday: 0, soldYesterday: 2, soldInWeek: 2 });
  expect(audit(sim)).toEqual([]);
});
