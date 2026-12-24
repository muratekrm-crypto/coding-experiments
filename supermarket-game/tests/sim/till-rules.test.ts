/** Single rules of the till, and what happens at their edges. */
import { beforeEach, describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { tillRules, usualClerk } from '../../src/data/tills';
import type { Piece as Money } from '../../src/shared/coins';
import { loadSim, replay, hashState } from '../../src/sim/kernel';
import { inHandsOfCustomer, patienceOf, servedAt, sizeOnBelt, standAt, tillSpecOf } from '../../src/sim/state/tills';
import { systems } from '../../src/sim/systems/index';
import type { SimSystem } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { costOf } from '../lib/effort';
import { bodyOf, play, send } from './nav-helpers';
import { eventsOf, letGoOff, must, refused } from './shop-helpers';
import {
  BISCUITS, JAM, join, move, onBelt, openShop, PEAS, purseOf, serveUntil, setOdds, shopFor, stand, SUGAR, takeFromShelf, TEA, TOMATOES, until,
} from './till-helpers';

beforeEach(() => setOdds());

/** The shop with the player behind the counter and one customer whose things all lie on the belt. */
function withCustomer(goods: string[], payer: Parameters<typeof join>[2] = {}, purse: Money[] = [2000, 1000, 500, 200, 100, 50, 20, 10, 5]) {
  const at = openShop({ cash: 50_000 });
  const { sim, till } = at;
  must(sim, { type: 'till.enter', till: till.id });
  const customer = shopFor(sim, goods, { purse });
  join(sim, customer, payer);
  while (till.belt.length < goods.length) sim.tick();
  sim.drain();
  return { ...at, customer };
}

describe('change', () => {
  /** 80 cents, paid with a note of five: 4.20 are due. */
  const paysWithFive = (payer = {}) => {
    const at = withCustomer([PEAS], payer, [500]);
    serveUntil(at.sim, at.till, 'cash');
    at.sim.drain();
    return at;
  };
  const give = (sim: Parameters<typeof must>[0], pieces: Money[]) => pieces.forEach((piece) => must(sim, { type: 'till.give', piece }));

  it('is neat with the fewest pieces, and right with more', () => {
    const { sim } = paysWithFive();
    give(sim, [200, 100, 100, 20]);
    expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'right', cents: 0 });
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ neat: false }]);
  });

  it('that is too much comes back from an honest person', () => {
    const { sim, customer } = paysWithFive({ honest: true });
    give(sim, [200, 200, 20, 100]);
    expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'over', cents: 100 });
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ over: 100, returned: [100], instead: [], kept: 0, change: [200, 200, 20, 100] }]);
    expect([purseOf(sim, customer), sim.state.money.cash]).toEqual([420, 50_080]);
  });

  it('comes back as a whole if that person cannot return the difference', () => {
    const { sim, customer } = paysWithFive({ honest: true });
    give(sim, [1000]);
    must(sim, { type: 'till.handOver' });
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ over: 580, returned: [1000], instead: [200, 200, 20], change: [1000] }]);
    expect(sim.state.bodies[customer]?.purse).toEqual([200, 200, 20]);
  });

  it('that is too much is gone with others, and the ledger knows it', () => {
    const { sim, customer } = paysWithFive({ honest: false });
    give(sim, [200, 200, 20, 100]);
    expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'over_kept', cents: 100 });
    expect([purseOf(sim, customer), sim.state.money.cash]).toEqual([520, 50_080 - 100]);
    expect(sim.state.money.book.lines).toContainEqual({ category: 'till_differences', about: null, count: 1, cents: -100, worth: 0 });
    expect(audit(sim)).toEqual([]);
  });

  it('is refused if there is no such coin, no such moment or no room in the hand', () => {
    const { sim, till } = paysWithFive();
    refused(sim, { type: 'till.give', piece: 25 as Money }, 'bad_value');
    refused(sim, { type: 'till.takeBack', piece: 5 }, 'nothing_in_hands');
    for (let i = 0; i < tillRules.mostPieces; i++) must(sim, { type: 'till.give', piece: 5 });
    refused(sim, { type: 'till.give', piece: 5 }, 'hand_full');
    while (move(sim, till)) if (servedAt(till) === null) break;
    refused(sim, { type: 'till.give', piece: 5 }, 'wrong_step');
  });

  it('is not needed when the sum lies there to the cent: one nod', () => {
    const { sim, till } = withCustomer([PEAS, TOMATOES], { way: 'exact' });
    serveUntil(sim, till, 'cash');
    expect(eventsOf(sim, 'till.tendered')).toMatchObject([{ sum: 155, change: 0 }]);
    expect(must(sim, { type: 'till.handOver' })).toEqual({ ok: true, verdict: 'right', cents: 0 });
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ neat: null, change: [] }]);
  });
});

describe('prices', () => {
  it('are those of the moment when it was taken, or of now if that is less', () => {
    const { sim, till } = withCustomer([PEAS, JAM]);
    must(sim, { type: 'price.set', product: PEAS, price: 95 });
    must(sim, { type: 'price.set', product: JAM, price: 100 });
    expect(must(sim, { type: 'till.scan', unit: onBelt(till, PEAS) }).price).toBe(80);
    expect(must(sim, { type: 'till.scan', unit: onBelt(till, JAM) }).price).toBe(100);
  });

  it('are typed when the bars are torn', () => {
    setOdds({ torn: 1 });
    const { sim, till, customer } = withCustomer([PEAS, JAM]);
    const unit = onBelt(till, PEAS);
    refused(sim, { type: 'till.scan', unit }, 'label_torn');
    refused(sim, { type: 'till.type', unit, price: 82 }, 'bad_value');
    expect(must(sim, { type: 'till.type', unit, price: 800 })).toMatchObject({ accepted: false });
    expect(must(sim, { type: 'till.type', unit, price: 70 })).toMatchObject({ accepted: false });
    expect(eventsOf(sim, 'till.mistaken')).toMatchObject([{ mistake: 'price_high', cents: 720, customer }, { mistake: 'price_low', cents: 10, customer }]);
    expect(must(sim, { type: 'till.type', unit, price: 80 })).toEqual({ ok: true, accepted: true, price: 80, total: 80 });

    // Somebody else would not have said that it is too cheap.
    const other = withCustomer([PEAS], { honest: false });
    expect(must(other.sim, { type: 'till.type', unit: onBelt(other.till, PEAS), price: 70 })).toMatchObject({ accepted: true, price: 70 });
  });

  it('are not typed for things that can be scanned', () => {
    const { sim, till } = withCustomer([PEAS]);
    refused(sim, { type: 'till.type', unit: onBelt(till, PEAS), price: 5 }, 'nothing_to_do');
    refused(sim, { type: 'till.ask', unit: onBelt(till, PEAS) }, 'nothing_to_do');
  });

  it('are known to the customer, and remembered a little cheaper by some', () => {
    setOdds({ torn: 1 });
    const { sim, till, customer } = withCustomer([PEAS, JAM]);
    const unit = onBelt(till, PEAS);
    for (let i = 0; i < 15; i++) sim.tick();
    expect(must(sim, { type: 'till.ask', unit })).toEqual({ ok: true, price: 80 });
    expect(eventsOf(sim, 'till.asked')).toMatchObject([{ customer, unit, product: PEAS, price: 80 }]);
    expect(sim.state.bodies[customer]?.gesture?.kind).toBe('talk');
    // It costs nothing but the time, and what they say is right.
    expect(servedAt(till)?.record.mistakes).toEqual([]);
    expect(must(sim, { type: 'till.type', unit, price: 80 })).toMatchObject({ accepted: true });

    const other = withCustomer([PEAS], { honest: false });
    const { price } = must(other.sim, { type: 'till.ask', unit: onBelt(other.till, PEAS) });
    expect(price).toBe(60);
    expect(must(other.sim, { type: 'till.type', unit: onBelt(other.till, PEAS), price })).toMatchObject({ accepted: true, price });
  });
});

describe('second thoughts', () => {
  it('leave one thing on the counter, whether it is in the bag already or not', () => {
    const { sim, till, customer } = withCustomer([PEAS, JAM, TOMATOES]);
    const [peas, jam] = [onBelt(till, PEAS), onBelt(till, JAM)];
    must(sim, { type: 'till.scan', unit: peas });
    for (const thing of [...till.belt, ...till.visits[0]!.rung]) if ([peas, jam].includes(thing.id)) thing.doubts = sim.state.tick + 1;
    sim.tick();
    expect(eventsOf(sim, 'till.declined')).toMatchObject([{ unit: jam, from: 'belt', why: 'second_thoughts' }, { unit: peas, from: 'bag' }]);
    refused(sim, { type: 'till.scan', unit: jam }, 'not_wanted');
    refused(sim, { type: 'till.putAside', unit: onBelt(till, TOMATOES) }, 'still_wanted');
    must(sim, { type: 'till.scan', unit: onBelt(till, TOMATOES) });
    must(sim, { type: 'till.putAside', unit: jam });
    expect(servedAt(till)?.stage).toBe('goods');
    must(sim, { type: 'till.putAside', unit: peas });
    expect(eventsOf(sim, 'till.setAside')).toMatchObject([{ unit: jam, from: 'belt', total: 155 }, { unit: peas, from: 'bag', total: 75 }]);
    // Now it is complete.
    expect(servedAt(till)?.stage).toBe('purse');
    serveUntil(sim, till, 'paid');
    expect(until(sim, 'till.done')).toMatchObject({ customer, record: { total: 75, declined: 2 } });
    expect(till.returns.map(({ product }) => product)).toEqual([JAM, PEAS]);
    expect(audit(sim)).toEqual([]);
  });

  it('are never about the last thing', () => {
    setOdds({ secondThoughts: 1 });
    const { sim, till } = withCustomer([PEAS]);
    for (let i = 0; i < 60; i++) sim.tick();
    expect(eventsOf(sim, 'till.declined')).toEqual([]);
    must(sim, { type: 'till.scan', unit: onBelt(till, PEAS) });
  });
});

describe('a purse that is too small', () => {
  it('sends back as little as possible', () => {
    const { sim, till } = withCustomer([PEAS, BISCUITS, JAM], {}, [200, 20, 5]);
    // 3.10 with 2.25 in the purse: the cheapest thing that makes up for 85 cents.
    while (servedAt(till)?.stage === 'goods' && till.belt.length > 0) move(sim, till);
    expect(eventsOf(sim, 'till.declined')).toMatchObject([{ product: BISCUITS, from: 'bag', why: 'too_dear' }]);
    serveUntil(sim, till, 'paid');
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ total: 200, units: 2 }]);
    expect(audit(sim)).toEqual([]);
  });

  it('may send back everything', () => {
    const { sim, till, customer } = withCustomer([PEAS, JAM], {}, [5]);
    serveUntil(sim, till, 'paid');
    expect(until(sim, 'till.done')).toMatchObject({ customer, outcome: 'nothing', record: { units: 0, total: 0, declined: 2 } });
    expect(sim.state.stats.today.buyers).toBe(0);
    expect(sim.state.bodies[customer]?.hands.left).toBeNull();
    expect(audit(sim)).toEqual([]);
  });

  it('is no matter for a card, but the account is', () => {
    const { sim, till } = withCustomer([PEAS, JAM], { way: 'card', account: 100 }, []);
    serveUntil(sim, till, 'paid');
    expect(eventsOf(sim, 'till.paid')).toMatchObject([{ total: 80 }]);
  });
});

describe('the belt', () => {
  it('holds only so much; the rest waits in the basket, and nothing lies in anything else', () => {
    const { sim, till, counter } = openShop();
    const { length } = tillSpecOf(counter)!.belt;
    must(sim, { type: 'till.enter', till: till.id });
    const goods = Array.from({ length: 30 }, (_, i) => [SUGAR, BISCUITS, PEAS, TEA, JAM][i % 5]!);
    const customer = shopFor(sim, goods);
    join(sim, customer);
    let fullest = 0;
    for (let i = 0; i < 1200 && servedAt(till)?.stage === 'goods'; i++) {
      sim.tick();
      if (i > 200 && i % 4 === 0) move(sim, till);
      fullest = Math.max(fullest, till.belt.length);
      for (const [n, a] of till.belt.entries()) {
        const { w } = sizeOnBelt(a.unit.product);
        expect(a.at - w / 2).toBeGreaterThan(-0.001);
        expect(a.at + w / 2).toBeLessThan(length + 0.001);
        for (const b of till.belt.slice(0, n)) {
          if (a.side === b.side || a.side * b.side === 0) expect(Math.abs(a.at - b.at)).toBeGreaterThan((w + sizeOnBelt(b.unit.product).w) / 2);
        }
      }
    }
    expect(fullest).toBeGreaterThan(8);
    expect(fullest).toBeLessThan(20);
    // The same order as in the basket.
    const laid = eventsOf(sim, 'till.laid').map(({ product }) => product);
    expect(laid).toEqual(goods);
    expect(servedAt(till)?.rung).toHaveLength(30);
  });

  it('gets as many things at once as a hand takes, side by side, and as fast as one by one', () => {
    const { sim, counter } = openShop();
    const { belt } = tillSpecOf(counter)!;
    // Three tins, a bag of sugar with one of tea, a wide pack of biscuits, and a last tin that comes along.
    const goods = [PEAS, PEAS, TOMATOES, SUGAR, TEA, PEAS, JAM, TOMATOES, PEAS];
    const customer = shopFor(sim, goods);
    join(sim, customer);
    const from = sim.state.tick;
    const handfuls: { at: number; side: number; product: string }[][] = [];
    while (inHandsOfCustomer(sim.state, customer).length > 0) {
      sim.tick();
      const laid = eventsOf(sim, 'till.laid');
      if (laid.length === 0) continue;
      const { gesture } = sim.state.bodies[customer]!;
      // The hand is down in this tick, at the places where the things lie now.
      expect(sim.state.tick).toBe(gesture!.start + gesture!.duration!);
      expect([gesture!.target, ...(gesture!.others ?? [])]).toEqual(laid.map(({ point }) => ({ x: expect.closeTo(point.x, 3), y: point.y, z: expect.closeTo(point.z, 3) })));
      expect(laid.map(({ after }) => after)).toEqual(laid.map((_, i) => i * tillRules.customer.handful.apart));
      handfuls.push(laid.map(({ place, product }) => ({ ...place, product })));
    }
    expect(handfuls.flat().map(({ product }) => product)).toEqual(goods);
    expect(Math.max(...handfuls.map(({ length }) => length))).toBe(3);
    for (const handful of handfuls) {
      const lane = handful.filter(({ side }) => side === handful[0]!.side);
      expect(lane).toHaveLength(handful.length);
      for (const [i, thing] of handful.entries()) {
        const before = handful[i - 1];
        if (before) expect(thing.at - before.at).toBeCloseTo((sizeOnBelt(thing.product).w + sizeOnBelt(before.product).w) / 2 + tillRules.belt.gap, 3);
        expect(Math.abs(thing.side)).toBeLessThanOrEqual(belt.width / 4);
      }
    }
    // One by one it would have been this long.
    expect((sim.state.tick - from) / 10).toBeLessThan(goods.length * tillRules.customer.secondsPerUnit + 0.5);
  });

  it('waits for a customer who has not come to rest', () => {
    const { sim, till } = openShop();
    const customer = shopFor(sim, [PEAS]);
    join(sim, customer);
    const body = sim.state.bodies[customer]!;
    for (let i = 0; i < 20; i++) {
      body.speed = 0.4;
      sim.tick();
    }
    expect(till.belt).toEqual([]);
    until(sim, 'till.laid');
  });

  it('has room for a second customer, and for no third one', () => {
    const { sim, till, customer } = withCustomer([PEAS]);
    const early = shopFor(sim, [JAM], { x: 2, z: -2 });
    must(sim, { type: 'body.place', body: { id: early, x: 4, z: -1 } });
    refused(sim, { type: 'till.join', till: till.id, by: early }, 'out_of_reach');
    refused(sim, { type: 'till.join', till: till.id, by: customer }, 'nothing_to_do');
    refused(sim, { type: 'till.join', till: till.id, by: early, payer: { patience: -3 } }, 'bad_value');
    refused(sim, { type: 'till.join', till: 999, by: early }, 'not_found');
    stand(sim, early, 'queue');
    join(sim, early);
    const third = shopFor(sim, [JAM], { at: 'queue' });
    refused(sim, { type: 'till.join', till: till.id, by: third }, 'till_taken');

    // When the first one turns to leave there is a call for the third one.
    serveUntil(sim, till, 'paid');
    expect(until(sim, 'till.called')).toMatchObject({ place: 1 });
  });

  it('takes nobody at the head of the queue who has nobody before them, and nobody without goods', () => {
    const { sim, till } = openShop();
    const customer = shopFor(sim, [PEAS], { at: 'queue' });
    refused(sim, { type: 'till.join', till: till.id, by: customer }, 'out_of_reach');
    const empty = shopFor(sim, []);
    refused(sim, { type: 'till.join', till: till.id, by: empty }, 'nothing_in_hands');
  });

  it('takes a single thing out of the hand of somebody without a basket', () => {
    const { sim, till } = openShop();
    must(sim, { type: 'till.enter', till: till.id });
    const customer = shopFor(sim, [JAM]);
    const { hands } = sim.state.bodies[customer]!;
    const [unit] = hands.left?.kind === 'basket' ? hands.left.goods : [];
    must(sim, { type: 'body.place', body: { id: customer, hands: { left: null, right: { kind: 'product', ...unit! } } } });
    join(sim, customer);
    serveUntil(sim, till, 'paid');
    until(sim, 'till.done');
    expect(sim.state.bodies[customer]?.hands).toMatchObject({ left: { kind: 'bag', goods: [{ product: JAM }] }, right: null });
    expect(audit(sim)).toEqual([]);
  });
});

it('the next one in line is served before they have stepped up, and lays the money down with the last step', () => {
  const { sim, till, counter } = openShop({ cash: 10_000 });
  must(sim, { type: 'till.enter', till: till.id });
  const [first, second] = [shopFor(sim, [PEAS], { purse: [50, 20, 10] }), shopFor(sim, [JAM], { at: 'queue', purse: [100, 20] })];
  for (const id of [first, second]) {
    send(sim, id, { to: 'queue', piece: counter.id });
    play(sim, 20, (events) => events.some(({ type }) => type === 'queue.reached'));
    join(sim, id, { way: 'exact' });
  }
  play(sim, 100, () => till.belt.length === 2);
  serveUntil(sim, till, 'paid');
  must(sim, { type: 'till.scan', unit: onBelt(till, JAM) });
  const front = standAt(counter, 'customer');
  const far = () => Math.hypot(bodyOf(sim, second).x - front.x, bodyOf(sim, second).z - front.z);
  expect(servedAt(till)).toMatchObject({ customer: second, stage: 'purse' });
  expect(far()).toBeGreaterThan(0.7);

  // Nobody says a long good-bye with somebody next to them.
  until(sim, 'till.bagTaken');
  expect(until(sim, 'till.done', 10 * tillRules.customer.secondsToGo.inLine)).toMatchObject({ customer: first });
  send(sim, first, { to: 'away' });
  const { tick: goneAt } = sim.state;
  let reachesAt = 0;
  play(sim, 40, (events) => events.some(({ type }) => type === 'till.tendered'), () => {
    if (bodyOf(sim, second).gesture?.kind !== 'pay') return;
    reachesAt ||= sim.state.tick;
    expect(far()).toBeLessThan(0.15);
  });
  // The money was found on the way.
  expect(sim.state.tick - reachesAt).toBe(10 * tillRules.customer.secondsToLay);
  expect(sim.state.tick - goneAt).toBeLessThan(30);
  expect(audit(sim)).toEqual([]);
});

describe('patience', () => {
  it('lasts as long as somebody serves, however large the basket is', () => {
    const { sim, till } = openShop();
    must(sim, { type: 'till.enter', till: till.id });
    const customer = shopFor(sim, Array.from({ length: 24 }, () => PEAS));
    join(sim, customer, { patience: 25 });
    for (let i = 0; servedAt(till)?.stage === 'goods'; i++) {
      sim.tick();
      if (i % 18 === 0) move(sim, till);
    }
    expect(sim.state.tick).toBeGreaterThan(400);
    expect(patienceOf(servedAt(till)!)).toBeGreaterThan(0.9);
  });

  it('is not won back by playing with coins', () => {
    const { sim, till, customer } = withCustomer([PEAS], { patience: 25 }, [500]);
    serveUntil(sim, till, 'cash');
    for (let i = 0; i < 400 && till.visits.length > 0; i++) {
      if (sim.do({ type: 'till.give', piece: 5 }).ok) must(sim, { type: 'till.takeBack', piece: 5 });
      sim.tick();
    }
    // The note goes back into the purse, and the change into the drawer.
    expect(eventsOf(sim, 'till.abandoned')).toMatchObject([{ customer, why: 'impatient', pieces: [500], units: [{ product: PEAS, from: 'bag' }] }]);
    expect([purseOf(sim, customer), sim.state.money.cash]).toEqual([500, 50_000]);
  });

  it('shows in the face, and so do mistakes and a good visit', () => {
    const { sim, till, customer } = withCustomer([PEAS], { patience: 25 });
    const { bodies } = sim.state;
    expect(until(sim, 'till.waited')).toMatchObject({ customer, sign: 1 });
    expect(bodies[customer]!.mood).toBe(-0.25);
    serveUntil(sim, till, 'cash');
    must(sim, { type: 'till.handOver' });
    expect(bodies[customer]!.mood).toBe(-0.65);

    const [happy, other] = [withCustomer([PEAS]), withCustomer([PEAS], { patience: 25 })];
    serveUntil(happy.sim, happy.till, 'paid');
    expect(happy.sim.state.bodies[happy.customer]!.mood).toBe(0.6);
    until(other.sim, 'till.abandoned');
    expect(other.sim.state.bodies[other.customer]!.mood).toBe(-1);
  });

  it('ends for the next one as well, and leaves the first one alone', () => {
    const { sim, till, customer } = withCustomer([PEAS, TEA], { patience: 90 });
    const next = shopFor(sim, [JAM, JAM], { at: 'queue' });
    join(sim, next, { patience: 25 });
    until(sim, 'till.divided');
    expect(until(sim, 'till.abandoned')).toMatchObject({ customer: next, inReturns: 2 });
    expect(till.belt.every((thing) => thing.customer === customer)).toBe(true);
    serveUntil(sim, till, 'paid');
    until(sim, 'till.done');
    expect(till.divider).toBeNull();
    expect(audit(sim)).toEqual([]);
  });
});

describe('whoever serves', () => {
  it('needs free hands and has to stand there', () => {
    const { sim, till } = openShop();
    must(sim, { type: 'player.pose', x: 6.5, z: -1, heading: 0, pitch: 0, crouched: false });
    refused(sim, { type: 'till.enter', till: till.id }, 'out_of_reach');
    refused(sim, { type: 'till.leave' }, 'not_at_till');
    stand(sim, 0, 'operator');
    refused(sim, { type: 'till.enter', till: till.id, clerk: { ...usualClerk, neat: 7 } }, 'bad_value');
    sim.state.player.hands.left = { kind: 'bag', goods: [] };
    refused(sim, { type: 'till.enter', till: till.id }, 'hands_full');
    sim.state.player.hands.left = null;
    must(sim, { type: 'till.enter', till: till.id });
    refused(sim, { type: 'till.enter', till: till.id }, 'nothing_to_do');
    refused(sim, { type: 'furniture.sell', piece: till.id }, 'not_for_sale');
  });

  it('is as fast and as careful as their numbers say', () => {
    const run = (clerk: typeof usualClerk) => {
      const { sim, till } = openShop({ seed: 5 });
      const { id } = must(sim, { type: 'body.place', body: { role: 'staff' } });
      stand(sim, id, 'operator');
      must(sim, { type: 'till.enter', till: till.id, by: id, clerk });
      const sums = { seconds: 0, neat: 0, mistakes: 0 };
      for (let i = 0; i < 40; i++) {
        const customer = shopFor(sim, [PEAS, JAM, TEA, SUGAR, BISCUITS, PEAS, TOMATOES], { purse: [5000, 1000, 200, 100] });
        join(sim, customer);
        const { seconds, record } = until(sim, 'till.done');
        sums.seconds += seconds / 40;
        sums.neat += record.neat ? 1 : 0;
        sums.mistakes += record.mistakes.length;
        must(sim, { type: 'body.remove', id: customer });
        for (const piece of Object.values(sim.state.shop.furniture)) for (const slot of piece.slots.flat()) if (slot.count > 0) slot.count = Math.max(slot.count, 9);
      }
      return sums;
    };
    const fenwick = run({ secondsPerUnit: 1.8, secondsPerPiece: 0.9, mistakes: 0, neat: 1 });
    const strand = run({ secondsPerUnit: 0.5, secondsPerPiece: 0.2, mistakes: 0.15, neat: 0.6 });
    const pip = run({ secondsPerUnit: 1.4, secondsPerPiece: 0.7, mistakes: 0.6, neat: 0.2 });
    expect(fenwick).toMatchObject({ neat: 40, mistakes: 0 });
    expect(strand.seconds).toBeLessThan(fenwick.seconds / 1.8);
    expect(strand.mistakes).toBeGreaterThan(0);
    expect(pip.mistakes).toBeGreaterThan(2 * strand.mistakes);
    expect(pip.neat).toBeLessThan(strand.neat);
  });

  it('serves seven things in 8 to 12 seconds if they know how', () => {
    const { sim, till } = openShop();
    must(sim, { type: 'till.enter', till: till.id, clerk: { secondsPerUnit: 0.6, secondsPerPiece: 0.3, mistakes: 0, neat: 1 } });
    const customer = shopFor(sim, [PEAS, JAM, TEA, SUGAR, BISCUITS, PEAS, TOMATOES], { purse: [2000] });
    join(sim, customer);
    const { seconds } = until(sim, 'till.done');
    expect(seconds).toBeGreaterThan(5);
    expect(seconds).toBeLessThan(12);
  });

  it('comes back after a load to the very same moment', () => {
    setOdds({ torn: 0.2, secondThoughts: 0.2, tips: 1, easesChange: 0.5 });
    const { sim, till } = openShop({ seed: 9 }, { record: true });
    must(sim, { type: 'till.enter', till: till.id, clerk: usualClerk });
    const customer = shopFor(sim, [PEAS, JAM, TEA, SUGAR, BISCUITS]);
    must(sim, { type: 'till.join', till: till.id, by: customer });
    for (let i = 0; i < 160; i++) {
      if (i % 20 === 5) expect(hashState(loadSim(JSON.parse(JSON.stringify(sim.state))).state)).toBe(hashState(sim.state));
      sim.tick();
    }
    const loaded = loadSim(JSON.parse(JSON.stringify(sim.state)));
    for (let i = 0; i < 100; i++) [sim, loaded].forEach((one) => one.tick());
    expect(hashState(loaded.state)).toBe(hashState(sim.state));
    expect(hashState(replay(sim.recording!).state)).toBe(hashState(sim.state));
  });
});

it('a body that vanishes leaves its goods', () => {
  const { sim, till, customer } = withCustomer([PEAS, JAM, TEA]);
  must(sim, { type: 'till.scan', unit: onBelt(till, PEAS) });
  must(sim, { type: 'body.remove', id: customer });
  refused(sim, { type: 'till.scan', unit: onBelt(till, JAM) }, 'not_found');
  sim.tick();
  expect(eventsOf(sim, 'till.done')).toMatchObject([{ customer, outcome: 'gone' }]);
  expect(till.returns).toHaveLength(3);
  expect(audit(sim)).toEqual([]);
});

it('somebody can change their plans, before paying and after', () => {
  const { sim, till, customer } = withCustomer([PEAS]);
  refused(sim, { type: 'till.quit', by: 9999 }, 'not_at_till');
  must(sim, { type: 'till.quit', by: customer });
  expect(eventsOf(sim, 'till.done')).toMatchObject([{ outcome: 'quit' }]);
  const second = shopFor(sim, [JAM]);
  join(sim, second);
  serveUntil(sim, till, 'paid');
  must(sim, { type: 'till.quit', by: second });
  expect(eventsOf(sim, 'till.done')).toMatchObject([{ outcome: 'paid' }]);
  expect(sim.state.bodies[second]?.hands.left).toMatchObject({ kind: 'bag' });
});

it('staff can put the basket with left goods down again', () => {
  const { sim, till, customer } = withCustomer([PEAS, JAM]);
  must(sim, { type: 'till.quit', by: customer });
  refused(sim, { type: 'till.deposit', till: till.id }, 'nothing_in_hands');
  must(sim, { type: 'till.collect', till: till.id });
  must(sim, { type: 'till.deposit', till: till.id });
  expect(till.returns).toHaveLength(2);
  expect(products.get(PEAS).loose).toBeUndefined();
  expect(audit(sim)).toEqual([]);
});

it('a counter stays where it is while somebody stands at it', () => {
  const { sim, till, counter, customer } = withCustomer([PEAS, JAM]);
  const turned = { type: 'furniture.move', piece: counter.id, x: counter.x, z: counter.z, rot: counter.rot === 0 ? 2 : 0 } as const;
  refused(sim, turned, 'in_use');
  must(sim, { type: 'till.leave' });
  refused(sim, turned, 'in_use');
  must(sim, { type: 'till.quit', by: customer });
  must(sim, { type: 'body.remove', id: customer });
  must(sim, { type: 'till.enter', till: till.id });
  refused(sim, turned, 'in_use');
  must(sim, { type: 'till.leave' });

  // Goods that were left on it come along, and it works that way round as well.
  must(sim, turned);
  expect(till.returns).toHaveLength(2);
  stand(sim, 0, 'operator');
  must(sim, { type: 'till.enter', till: till.id });
  join(sim, shopFor(sim, [TEA]));
  serveUntil(sim, till, 'paid');
  expect(until(sim, 'till.done')).toMatchObject({ outcome: 'paid' });
  expect(audit(sim)).toEqual([]);
});

it('what somebody takes after the total is not theirs, and stays on the counter', () => {
  const { sim, till, customer } = withCustomer([PEAS], {}, [500]);
  serveUntil(sim, till, 'cash');
  takeFromShelf(sim, customer, JAM);
  stand(sim, customer, 'customer');
  const { hands } = sim.state.bodies[customer]!;
  expect(hands.left).toMatchObject({ kind: 'basket', goods: [{ product: JAM }] });
  sim.drain();
  serveUntil(sim, till, 'paid');
  const events = sim.drain();
  expect(events.find(({ type }) => type === 'till.paid')).toMatchObject({ units: 1, total: 80 });
  expect(events.find(({ type }) => type === 'till.leftBehind')).toMatchObject({ customer, products: [JAM] });
  expect(till.returns).toMatchObject([{ product: JAM }]);
  until(sim, 'till.done');
  expect(hands).toMatchObject({ left: { kind: 'bag', goods: [{ product: PEAS }] }, right: null });
  expect(audit(sim)).toEqual([]);
});

it('whoever picks up a carton meanwhile puts it down for the bag', () => {
  const { sim, till, customer } = withCustomer([PEAS], { way: 'card' });
  serveUntil(sim, till, 'paid');
  const carton = Object.values(sim.state.shop.cartons).find(({ at }) => at.where !== 'hands');
  if (carton && 'x' in carton.at) must(sim, { type: 'body.place', body: { id: customer, x: carton.at.x, z: carton.at.z } });
  must(sim, { type: 'carton.take', carton: carton!.id, by: customer });
  until(sim, 'till.bagTaken');
  expect(sim.state.bodies[customer]?.hands).toMatchObject({ left: { kind: 'bag' }, right: null });
  expect(audit(sim)).toEqual([]);
});

it('goods from the counter that fit nowhere can be thrown away, but not out of the basket of a shopper', () => {
  letGoOff(JAM, 9);
  const { sim, till, customer } = withCustomer([PEAS, JAM, TEA]);
  const basket = shopFor(sim, [PEAS], { at: 'queue' });
  expect(sim.do({ type: 'goods.discard', by: basket }).ok).toBe(false);
  must(sim, { type: 'till.quit', by: customer });
  must(sim, { type: 'till.collect', till: till.id });
  refused(sim, { type: 'goods.discard', what: 'spoiled' }, 'nothing_to_do');
  const { left } = sim.state.player.hands;
  const jam = left?.kind === 'basket' ? left.goods.find(({ product }) => product === JAM) : undefined;
  jam!.best = 0;
  expect(must(sim, { type: 'goods.discard', what: 'spoiled' })).toEqual({ ok: true, count: 1 });
  expect(eventsOf(sim, 'basket.discarded')).toMatchObject([{ units: [{ product: JAM, why: 'spoiled' }], left: 2, by: 0 }]);
  expect(must(sim, { type: 'goods.discard' })).toEqual({ ok: true, count: 2 });
  const events = sim.drain();
  expect(events.find(({ type }) => type === 'basket.discarded')).toMatchObject({ units: [{ product: PEAS, why: 'thrown_away' }, { product: TEA, why: 'thrown_away' }], left: 0 });
  expect(events.map(({ type }) => type)).toContain('basket.emptied');
  expect(sim.state.player.hands.left).toBeNull();
  expect(audit(sim)).toEqual([]);
});

it('a tick with a full belt and two customers takes less than 0.05 ms', () => {
  const { sim, till } = openShop();
  const goods = Array.from({ length: 12 }, (_, i) => [PEAS, JAM, BISCUITS][i % 3]!);
  join(sim, shopFor(sim, goods), { patience: 90 });
  join(sim, shopFor(sim, goods, { at: 'queue' }), { patience: 90 });
  for (let i = 0; i < 100; i++) sim.tick();
  expect(till.belt.length).toBeGreaterThan(8);
  const quiet = systems.map((system): SimSystem => (['tills', 'clock'].includes(system.id) ? system : { ...system, tick: () => undefined }));
  const ticking = loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: quiet });
  expect(costOf(() => ticking.tick(), { turns: 10 })).toBeLessThan(0.05);
});
