/** One morning at Dot's counter, told by commands and events. */
import { beforeEach, expect, it } from 'vitest';
import { tillRules, usualClerk } from '../../src/data/tills';
import { slotId } from '../../src/sim/state/shop';
import { goodsAtTills, sizeOnBelt, tillSpecOf } from '../../src/sim/state/tills';
import { stockFigures } from '../../src/sim/state/stats';
import { audit } from '../../src/test/audit';
import { eventsOf, goTo, must, pieceOf, refused } from './shop-helpers';
import {
  BISCUITS, JAM, join, move, onBelt, openShop, PEAS, purseOf, SUGAR, sellLoose, serveUntil, setOdds, shopFor, stand, TEA, TOMATOES, until,
} from './till-helpers';

sellLoose(SUGAR, TEA);
beforeEach(() => setOdds());

it('cash: goods over the scanner, a note on the tray, neat change, a tip and a bag', () => {
  setOdds({ tips: 10 });
  const { sim, till, counter } = openShop({ cash: 10_000 });
  const { state } = sim;
  const { belt, tray } = tillSpecOf(counter)!;

  // Peas 80, peas 80, tomatoes 75, jam 120. The customer has a ten florin note and some coins.
  const customer = shopFor(sim, [PEAS, PEAS, TOMATOES, JAM], { purse: [1000, 100, 50, 20, 10, 5] });
  join(sim, customer, { way: 'round', generous: 1 });
  expect(eventsOf(sim, 'till.joined')).toMatchObject([{ till: counter.id, customer, place: 0, units: 4 }]);

  // The hand sets out at once with three tins, and when it is down they lie side by side, right at the scanner.
  sim.tick();
  expect(eventsOf(sim, 'till.laid')).toEqual([]);
  expect(state.bodies[customer]?.gesture).toMatchObject({ kind: 'put', start: state.tick, duration: 4 });
  for (let i = 0; i < 4; i++) sim.tick();
  const handful = eventsOf(sim, 'till.laid');
  expect(handful.map(({ product, left, torn, after }) => [product, left, torn, after])).toEqual([[PEAS, 3, false, 0], [PEAS, 2, false, 0.15], [TOMATOES, 1, false, 0.3]]);
  const [laid] = handful;
  const { w } = sizeOnBelt(PEAS);
  const first = Math.max(w / 2, tillRules.belt.laidAt - w - tillRules.belt.gap);
  expect(laid?.place).toEqual({ at: expect.closeTo(first, 4), side: belt.width / 4 });
  expect(laid?.point).toEqual({ x: expect.closeTo(counter.x + belt.x - first, 4), y: belt.y, z: counter.z + belt.z + belt.width / 4 });

  // The player steps in and scans, in any order, faster than the customer unpacks.
  refused(sim, { type: 'till.scan', unit: laid!.unit }, 'not_at_till');
  must(sim, { type: 'till.enter', till: counter.id });
  sim.drain();
  expect(must(sim, { type: 'till.scan', unit: laid!.unit })).toEqual({ ok: true, price: 80, total: 80 });
  expect(eventsOf(sim, 'till.rung')).toMatchObject([
    { how: 'scan', product: PEAS, price: 80, total: 80, count: 1, left: 3, streak: 1, by: 0, units: [{ unit: laid!.unit, inBag: 0, place: laid!.place }] },
  ]);
  for (let i = 0; i < 12; i++) sim.tick();
  sim.drain();
  must(sim, { type: 'till.scan', unit: onBelt(till, JAM) });
  must(sim, { type: 'till.scan', unit: onBelt(till, TOMATOES) });
  must(sim, { type: 'till.scan', unit: onBelt(till, PEAS) });
  const events = sim.drain();
  expect(events.flatMap((event) => (event.type === 'till.rung' ? [[event.product, event.total, event.left, event.streak]] : []))).toEqual([
    [JAM, 200, 2, 2], [TOMATOES, 275, 1, 3], [PEAS, 355, 0, 4],
  ]);
  expect(events.at(-1)).toMatchObject({ type: 'till.totalled', total: 355, units: 4, way: 'round' });

  // A note comes out of the purse. The drawer opens, 6.45 are due.
  expect(until(sim, 'till.tendered')).toMatchObject({ way: 'round', pieces: [1000], sum: 1000, total: 355, change: 645, point: { x: counter.x + tray.x, y: tray.y } });
  expect(purseOf(sim, customer)).toBe(185);
  expect(must(sim, { type: 'till.give', piece: 500 })).toEqual({ ok: true, missing: 145 });
  must(sim, { type: 'till.give', piece: 200 });
  expect(eventsOf(sim, 'till.given').at(-1)).toMatchObject({ piece: 200, inHand: [500, 200], sum: 700, change: 645, missing: -55 });
  must(sim, { type: 'till.takeBack', piece: 200 });
  for (const piece of [100, 20, 20] as const) must(sim, { type: 'till.give', piece });
  // "There are five cents missing."
  expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'short', cents: 5 });
  expect(eventsOf(sim, 'till.mistaken')).toMatchObject([{ mistake: 'short', cents: 5, customer }]);
  must(sim, { type: 'till.give', piece: 5 });
  expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'neat', cents: 0 });

  const paid = sim.drain();
  expect(paid.map(({ type }) => type)).toEqual(['till.given', 'till.paid', 'money.changed', 'goods.sold', 'money.changed', 'till.tipped']);
  expect(paid[1]).toMatchObject({ units: 4, total: 355, tendered: [1000], change: [500, 100, 20, 20, 5], neat: true, over: 0, kept: 0, streak: 4 });
  // A coin of twenty is what they can spare: no more than eight in a hundred.
  expect(paid[5]).toMatchObject({ pieces: [20], cents: 20 });
  expect(state.money.cash).toBe(10_000 + 355 + 20);
  expect(purseOf(sim, customer)).toBe(1185 - 355 - 20);

  // The bag, and good-bye.
  until(sim, 'till.bagTaken');
  expect(state.bodies[customer]?.hands.left).toMatchObject({ kind: 'bag', goods: [{ product: PEAS }, { product: JAM }, { product: TOMATOES }, { product: PEAS }] });
  expect(until(sim, 'till.done')).toMatchObject({ customer, outcome: 'paid', record: { units: 4, total: 355, streak: 4, mistakes: ['short'], neat: true, tip: 20, declined: 0 } });
  expect(till.visits).toEqual([]);
  expect(audit(sim)).toEqual([]);
});

it('card: in, across and back, sign, tear', () => {
  const { sim, till } = openShop({ cash: 0 });
  must(sim, { type: 'till.enter', till: till.id });
  const customer = shopFor(sim, [BISCUITS, JAM], { purse: [100] });
  join(sim, customer, { way: 'card' });
  serveUntil(sim, till, 'card');
  expect(eventsOf(sim, 'till.tendered')).toMatchObject([{ way: 'card', pieces: [], sum: 0, change: 0, total: 230 }]);

  refused(sim, { type: 'till.handOver' }, 'wrong_step');
  refused(sim, { type: 'till.pullLever' }, 'wrong_step');
  must(sim, { type: 'till.layCard' });
  must(sim, { type: 'till.pullLever' });
  // The customer takes a moment to sign.
  refused(sim, { type: 'till.tearSlip' }, 'wrong_step');
  until(sim, 'till.signed');
  must(sim, { type: 'till.tearSlip' });
  expect(sim.drain().map(({ type }) => type)).toEqual(['till.slipTorn', 'till.paid', 'money.changed', 'goods.sold']);
  expect(sim.state.money.cash).toBe(230);
  expect(purseOf(sim, customer)).toBe(100);
  expect(until(sim, 'till.done')).toMatchObject({ outcome: 'paid', record: { total: 230, neat: null, mistakes: [] } });
  expect(audit(sim)).toEqual([]);
});

it('weighing: loose goods go on the scale together, under the right picture', () => {
  const { sim, till } = openShop();
  must(sim, { type: 'till.enter', till: till.id });
  const customer = shopFor(sim, [SUGAR, PEAS, SUGAR, SUGAR]);
  join(sim, customer);
  for (let i = 0; i < 20; i++) sim.tick();
  const unit = onBelt(till, SUGAR);
  refused(sim, { type: 'till.scan', unit }, 'needs_weighing');
  refused(sim, { type: 'till.weigh', unit: onBelt(till, PEAS), as: SUGAR }, 'bad_value');
  refused(sim, { type: 'till.weigh', unit, as: PEAS }, 'bad_value');
  refused(sim, { type: 'till.weigh', unit, as: 'moon_cheese' }, 'not_found');

  // "That is not tea. I would call it sugar."
  expect(must(sim, { type: 'till.weigh', unit, as: TEA })).toEqual({ ok: true, accepted: false, price: 0, total: 0 });
  expect(eventsOf(sim, 'till.mistaken')).toMatchObject([{ mistake: 'wrong_key', product: SUGAR, as: TEA, customer }]);
  expect(must(sim, { type: 'till.weigh', unit, as: SUGAR })).toEqual({ ok: true, accepted: true, price: 285, total: 285 });
  const [rung] = eventsOf(sim, 'till.rung');
  expect(rung).toMatchObject({ how: 'weigh', product: SUGAR, price: 285, count: 3, left: 1, streak: 1 });
  expect(rung?.units.map(({ inBag }) => inBag)).toEqual([0, 1, 2]);
  // Three bags of a kilo, more or less.
  expect(rung?.grams).toBeGreaterThan(2800);
  expect(rung?.grams).toBeLessThan(3200);
  serveUntil(sim, till, 'paid');
  expect(audit(sim)).toEqual([]);
});

it('an abandoned basket: signs of impatience, then everything stays on the counter and has to go back', () => {
  const { sim, till, counter } = openShop({ cash: 10_000 });
  const { state } = sim;
  must(sim, { type: 'till.enter', till: till.id });
  const customer = shopFor(sim, [PEAS, JAM, JAM], { purse: [500, 100] });
  join(sim, customer, { patience: 30 });
  until(sim, 'till.laid');
  must(sim, { type: 'till.scan', unit: onBelt(till, PEAS) });
  // Then the telephone rings.
  must(sim, { type: 'till.leave' });
  must(sim, { type: 'player.pose', x: 6.5, z: -8, heading: 0, pitch: 0, crouched: false });

  const seen: string[] = [];
  for (let i = 0; i < 400 && till.visits.length > 0; i++) sim.tick();
  for (const event of sim.drain()) if (event.type === 'till.waited') seen.push(`${event.sign} at ${Math.round(event.seconds)}`);
  expect(seen).toEqual(['1 at 15', '2 at 8', '3 at 3']);
  expect(till).toMatchObject({ belt: [], visits: [], operator: null });
  expect(till.returns.map(({ product }) => product)).toEqual([PEAS, JAM, JAM]);
  expect(state.bodies[customer]?.hands).toEqual({ left: null, right: null });
  expect([state.money.cash, purseOf(sim, customer)]).toEqual([10_000, 600]);
  expect(stockFigures(state)[JAM]?.inHands).toBe(2);
  expect(audit(sim)).toEqual([]);

  // Back it goes, one by one. After the last one the basket is gone.
  refused(sim, { type: 'till.collect', till: counter.id }, 'out_of_reach');
  stand(sim, 0, 'operator');
  expect(must(sim, { type: 'till.collect', till: counter.id })).toEqual({ ok: true, count: 3 });
  expect(goodsAtTills(state)).toEqual([]);
  refused(sim, { type: 'till.enter', till: counter.id }, 'hands_full');
  const shelf = Object.values(state.shop.furniture).filter(({ kind }) => kind === 'wall_shelf');
  for (const [product, slot] of [[JAM, slotId(shelf[0]!.id, 3, 0)], [JAM, slotId(shelf[0]!.id, 3, 0)], [PEAS, slotId(shelf[1]!.id, 2, 0)]]) {
    goTo(sim, slot!);
    expect(state.player.hands.left).toMatchObject({ kind: 'basket' });
    must(sim, { type: 'slot.putBack', slot: slot! });
    expect(eventsOf(sim, 'slot.returned').at(-1)).toMatchObject({ product, from: 'basket' });
  }
  expect(state.player.hands).toEqual({ left: null, right: null });
  expect(audit(sim)).toEqual([]);
});

it('take-over: Mr Fenwick scans, the player gives half of the change, and Mr Fenwick the rest', () => {
  const { sim, till } = openShop({ cash: 0 });
  const { id: fenwick } = must(sim, { type: 'body.place', body: { role: 'staff' } });
  stand(sim, fenwick, 'operator');
  const never = { ...usualClerk, mistakes: 0, neat: 1 };
  must(sim, { type: 'till.enter', till: till.id, by: fenwick, clerk: never });
  must(sim, { type: 'player.pose', x: 6, z: -7, heading: 0, pitch: 0, crouched: false });

  const customer = shopFor(sim, [PEAS, PEAS, JAM, BISCUITS, TOMATOES], { purse: [2000] });
  const next = shopFor(sim, [JAM, JAM], { purse: [500], at: 'queue' });
  join(sim, customer);
  join(sim, next, { way: 'exact' });
  until(sim, 'till.divided');
  while (till.visits[0]?.rung.length !== 3) sim.tick();

  // The player takes over in the middle. The things of the next customer wait behind the divider.
  stand(sim, 0, 'operator');
  refused(sim, { type: 'till.scan', unit: till.belt[0]!.id }, 'not_at_till');
  sim.drain();
  must(sim, { type: 'till.enter', till: till.id });
  expect(sim.drain()).toMatchObject([{ type: 'till.left', by: fenwick, why: 'relieved' }, { type: 'till.entered', by: 0, isClerk: false }]);
  refused(sim, { type: 'till.enter', till: till.id, by: fenwick, clerk: never }, 'till_taken');
  refused(sim, { type: 'till.scan', unit: till.belt.find((thing) => thing.customer === next)!.id }, 'not_their_turn');
  serveUntil(sim, till, 'cash');
  // 20 florins for 4.65: the first three pieces of 15.35.
  for (let i = 0; i < 2; i++) move(sim, till);
  expect(till.visits[0]).toMatchObject({ stage: 'cash', tendered: [2000], given: [1000, 500] });

  // And walks away without a word.
  must(sim, { type: 'player.pose', x: 6.5, z: -1.5, heading: 0, pitch: 0, crouched: false });
  sim.tick();
  expect(eventsOf(sim, 'till.left')).toMatchObject([{ by: 0, why: 'away' }]);
  must(sim, { type: 'till.enter', till: till.id, by: fenwick, clerk: never });
  expect(until(sim, 'till.paid')).toMatchObject({ customer, by: fenwick, total: 465, change: [1000, 500, 20, 10, 5], neat: true });
  expect(until(sim, 'till.done')).toMatchObject({ customer, outcome: 'paid' });

  // The next one moves up. Their goods have come to the scanner by themselves, and the divider is gone.
  must(sim, { type: 'body.remove', id: customer });
  stand(sim, next, 'customer');
  expect(until(sim, 'till.paid')).toMatchObject({ customer: next, total: 240 });
  expect(till.divider).toBeNull();
  expect(sim.state.money.cash).toBe(465 + 240);
  expect(pieceOf(sim, 'dots_counter').id).toBe(till.id);
  expect(audit(sim)).toEqual([]);
});
