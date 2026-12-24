/**
 * Two thousand customers, served by people who forget themselves, walk off, press the wrong key, give any change they
 * like and are relieved in the middle. No cent and no tin may come from nowhere or get lost, and everybody goes home.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { products } from '../../src/data/index';
import { usualClerk } from '../../src/data/tills';
import { fillPurse, PIECES, worthOf, type Habit } from '../../src/shared/coins';
import { chance, createRng, int, pick, range, type Rng } from '../../src/shared/rng';
import { hashState, loadSim, replay } from '../../src/sim/kernel';
import { slotId } from '../../src/sim/state/shop';
import { hasRoomAt, inHandsOfCustomer, servedAt, type TillState } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import type { Command, Sim, SimEvent } from '../../src/sim/types';
import { audit } from '../../src/test/audit';
import { describeOnce, SIM } from '../lib/once.mjs';
import { must } from './shop-helpers';
import { BISCUITS, JAM, openShop, PEAS, sellLoose, setOdds, stand, SUGAR, takeFromShelf, TEA, TOMATOES } from './till-helpers';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
/** For each seed. */
const CUSTOMERS = 250;
/** Milliseconds. It takes about a second, but not on a machine that is busy with something else. */
const PATIENCE = 30_000;

const GOODS = [PEAS, TOMATOES, JAM, TEA, BISCUITS, SUGAR];
sellLoose(SUGAR, JAM);
setOdds({ torn: 0.06, secondThoughts: 0.05, tips: 1, easesChange: 0.3 });

/** What has happened at least once in all runs together. */
const seen = new Map<string, number>();
const note = (what: string) => seen.set(what, (seen.get(what) ?? 0) + 1);

/** Shelves fill up by themselves here. */
function restock(sim: Sim): void {
  for (const piece of Object.values(sim.state.shop.furniture)) {
    for (const [level, row] of piece.slots.entries()) {
      for (const [index, slot] of row.entries()) {
        if (slot.product && slot.count === 0) must(sim, { type: 'slot.fill', slot: slotId(piece.id, level, index), product: slot.product, count: 12 });
      }
    }
  }
}

/** Somebody with a purse, a basket and habits walks up to the counter. */
function comeIn(sim: Sim, till: TillState, dice: Rng): number {
  const way = pick(dice, ['round', 'round', 'exact', 'small', 'card'] as const);
  // Some have hardly enough, a few not enough, and now and then somebody has left it all at home.
  const purse = fillPurse(dice, chance(dice, 0.02) ? 0 : int(dice, chance(dice, 0.1) ? 0 : 150, 1200) * 5, way === 'card' ? 'round' : (way satisfies Habit));
  const { id } = must(sim, { type: 'body.place', body: { role: 'shopper', purse, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
  for (let units = int(dice, 1, chance(dice, 0.05) ? 25 : 7); units > 0; units--) takeFromShelf(sim, id, pick(dice, GOODS));
  stand(sim, id, till.visits.length > 0 ? 'queue' : 'customer');
  const payer = {
    way, honest: chance(dice, 0.6), patience: chance(dice, 0.1) ? 4 : int(dice, 15, 90), generous: range(dice, 0, 1), account: chance(dice, 0.1) ? 200 : 9000,
  };
  must(sim, { type: 'till.join', till: till.id, by: id, payer });
  return id;
}

/** Something one could do behind the counter, sensible or not. */
function randomMove(sim: Sim, till: TillState, dice: Rng): Command {
  const things = [...till.belt, ...till.visits.flatMap(({ rung }) => rung)];
  const unit = things.length > 0 && !chance(dice, 0.05) ? pick(dice, things).id : 99_999;
  const piece = pick(dice, PIECES);
  return pick<Command>(dice, [
    { type: 'till.scan', unit }, { type: 'till.scan', unit }, { type: 'till.weigh', unit, as: pick(dice, GOODS) }, { type: 'till.type', unit, price: int(dice, 0, 60) * 5 }, { type: 'till.ask', unit },
    { type: 'till.putAside', unit }, { type: 'till.give', piece }, { type: 'till.give', piece }, { type: 'till.takeBack', piece }, { type: 'till.handOver' }, { type: 'till.handOver' },
    { type: 'till.layCard' }, { type: 'till.pullLever' }, { type: 'till.tearSlip' }, { type: 'till.collect', till: till.id }, { type: 'till.deposit', till: till.id },
  ]);
}

describeOnce('two thousand customers', [...SIM, 'tests/sim'], () => {
  describe.each(SEEDS)('seed %i', (seed) => {
    it(`${CUSTOMERS} customers come and go, and everything adds up`, () => {
      const dice = createRng(seed, 'monkey');
      const { sim, till, counter } = openShop({ seed }, { record: seed === 1 });
      // A long day, so that no bill comes in between.
      must(sim, { type: 'clock.pace', pace: 1 });
      const staff = [0, 1].map(() => must(sim, { type: 'body.place', body: { role: 'staff', x: 6, z: -8 } }).id);
      /** Of everybody at the counter: what they came with, what has gone over the counter, and when they came. */
      const guests = new Map<number, { money: number; paid: number; tick: number }>();
      let [came, went, cash] = [0, 0, sim.state.money.cash];

      const hear = (event: SimEvent) => {
        if (event.type.startsWith('till.')) note(event.type);
        if (event.type === 'till.mistaken') note(event.mistake);
        if (event.type === 'till.declined') note(event.why);
        if (event.type === 'till.paid') {
          const guest = guests.get(event.customer)!;
          note(event.way);
          if (event.way !== 'card') {
            expect(worthOf(event.tendered) - worthOf(event.change) + worthOf(event.returned) - worthOf(event.instead)).toBe(event.total - event.kept);
            guest.paid += event.total - event.kept;
          }
          cash += event.total - event.kept;
          if (event.neat) note('neat');
        }
        if (event.type === 'till.tipped') {
          guests.get(event.customer)!.paid += event.cents;
          cash += event.cents;
        }
        if (event.type === 'till.done') {
          const { money, paid, tick } = guests.get(event.customer)!;
          guests.delete(event.customer);
          note(event.outcome);
          went++;
          expect(event.service >= 0 && event.service <= 1).toBe(true);
          expect(sim.state.tick - tick).toBeLessThan(3000);
          const body = sim.state.bodies[event.customer];
          if (!body) return;
          expect(worthOf(body.purse!), `the purse of ${event.customer} after ${event.outcome}`).toBe(money - paid);
          expect(body.hands.left?.kind ?? null).toBe(event.outcome === 'paid' ? 'bag' : null);
          must(sim, { type: 'body.remove', id: event.customer });
        }
      };

      for (let turn = 0; turn < 200_000; turn++) {
        if (went === CUSTOMERS) break;
        if (came < CUSTOMERS && hasRoomAt(till) && chance(dice, 0.1)) {
          if (came % 5 === 0) restock(sim);
          const id = comeIn(sim, till, dice);
          guests.set(id, { money: worthOf(sim.state.bodies[id]!.purse!), paid: 0, tick: sim.state.tick });
          came++;
        }
        // Who is next moves up as soon as there is nobody before them.
        const [first] = till.visits;
        if (first && first.stage !== 'goodbye') stand(sim, first.customer, 'customer');

        const by = till.operator ?? pick(dice, [0, ...staff]);
        const who = by === 0 ? {} : { by };
        if (till.operator === null) {
          if (chance(dice, 0.3)) {
            stand(sim, by, 'operator');
            const clerk = by !== 0 || chance(dice, 0.2) ? { clerk: { ...usualClerk, secondsPerUnit: range(dice, 0.3, 2), mistakes: 0.3, neat: 0.5 } } : {};
            sim.do({ type: 'till.enter', till: till.id, ...who, ...clerk });
          }
        } else if (chance(dice, 0.004)) {
          sim.do(pick<Command>(dice, [
            { type: 'till.leave', ...who },
            by === 0 ? { type: 'player.pose', x: 6, z: -8, heading: 0, pitch: 0, crouched: false } : { type: 'body.place', body: { id: by, x: 6, z: -8 } },
            { type: 'till.enter', till: till.id, by: pick(dice, staff) },
            { type: 'till.enter', till: till.id },
          ]));
        } else if (till.clerk === null) {
          const right = nextMove(sim.state, till);
          if (right && chance(dice, 0.6)) sim.do({ ...right, ...who });
          if (chance(dice, 0.1)) sim.do({ ...randomMove(sim, till, dice), ...who });
        }
        const hands = sim.state.player.hands;
        if (hands.left && chance(dice, 0.05)) sim.do({ type: 'till.deposit', till: till.id });
        if (chance(dice, 0.01)) sim.do({ type: 'price.set', product: pick(dice, GOODS), price: int(dice, 5, 40) * 5 });
        if (chance(dice, 0.001) && servedAt(till)) sim.do({ type: 'till.quit', by: servedAt(till)!.customer });
        // Whoever takes somebody out of the world has to see to what is in their hands; here only empty ones vanish.
        const ghost = till.visits.find(({ customer }) => inHandsOfCustomer(sim.state, customer).length === 0)?.customer;
        if (ghost && chance(dice, 0.001)) must(sim, { type: 'body.remove', id: ghost });

        sim.tick();
        const before = went;
        sim.drain().forEach(hear);
        expect(sim.state.money.cash).toBe(cash);
        if (went > before && went % 10 === 0) expect(audit(sim), `after customer ${went}`).toEqual([]);
      }
      expect([came, went]).toEqual([CUSTOMERS, CUSTOMERS]);
      for (let i = 0; i < 100; i++) sim.tick();
      expect(till).toMatchObject({ belt: [], visits: [], divider: null, id: counter.id });
      expect(audit(sim)).toEqual([]);
      if (!sim.recording) return;
      expect(hashState(replay(sim.recording).state)).toBe(hashState(sim.state));
      expect(hashState(loadSim(JSON.parse(JSON.stringify(sim.state))).state)).toBe(hashState(sim.state));
    }, PATIENCE);
  });

  afterAll(() => {
    const all = [
      'till.rung', 'till.divided', 'till.undivided', 'till.setAside', 'till.signed', 'till.waited', 'till.abandoned', 'till.collected', 'till.deposited', 'till.left',
      'round', 'exact', 'small', 'card', 'neat', 'wrong_key', 'price_high', 'price_low', 'short', 'over', 'over_kept', 'second_thoughts', 'too_dear',
      'paid', 'nothing', 'impatient', 'quit', 'gone', 'till.tipped',
    ];
    expect(all.filter((what) => !seen.has(what))).toEqual([]);
    expect(seen.get('paid')).toBeGreaterThan((SEEDS.length * CUSTOMERS) / 2);
    expect(products.get(SUGAR).loose).toBe(true);
  });
});
