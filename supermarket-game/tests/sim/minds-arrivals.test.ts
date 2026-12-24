/** Who comes, how many of them, and when. */
import { describe, expect, it } from 'vitest';
import { arrivals as rules } from '../../src/data/minds';
import type { NewGame, Sim } from '../../src/sim/types';
import { wayOf as payOf } from '../../src/sim/mind/pay';
import { wayOf } from '../../src/sim/mind/rhythm';
import { visitorsFor, type Arrival } from '../../src/sim/systems/arrivals';
import { HOUR } from '../../src/shared/calendar';
import type { Piece } from './minds-helpers';
import { BISCUITS, COFFEE, CORN, CRISPS, FISH, PASTA, PEAS, shopOf, SUGAR, TEA } from './minds-helpers';
import { firstMorning, labShop, quietGoods, startShop } from './minds-lab';
import { must } from './shop-helpers';

const ORDINARY = [TEA, PEAS, CORN, BISCUITS, COFFEE, CRISPS, FISH, PASTA, SUGAR];
const SWEETS = ['perlman_caramel_chews', 'perlman_mint_pillows', 'perlman_fruit_drops', 'perlman_jelly_fish', 'perlman_lollipops', 'perlman_milk_chocolate', 'perlman_nut_bar'];

/** A board for each of these goods, on shelves along the back wall. */
function shopWithGoods(all: string[]) {
  const shelves = Array.from({ length: Math.ceil(all.length / 4) }, (_, i): Piece => ({
    kind: 'wall_shelf', x: 0.75 + i, z: -5.75, goods: Object.fromEntries(all.slice(i * 4, i * 4 + 4).flatMap((product, level) => [[`${level}:0`, product], [`${level}:1`, product]])),
  }));
  return shopOf(shelves);
}

function open(shop: Parameters<typeof startShop>[0], game: Partial<NewGame> = {}): Sim {
  const sim = startShop(shop, { seed: 4, ...game });
  must(sim, { type: 'shop.open' });
  return sim;
}

/** When they should stand in the door. */
const doorOf = (one: Arrival) => one.time + wayOf(one) * 90;
const planOf = (sim: Sim) => sim.state.arrivals.plan;
const peopleIn = (sim: Sim) => planOf(sim).reduce((sum, { luck }) => sum + luck.length, 0);

describe('how many people come', () => {
  const many = (all: string[], change: (sim: Sim) => void = () => {}, day = 9) => {
    const sim = startShop(shopWithGoods(all), { seed: 4, day });
    change(sim);
    return visitorsFor(sim);
  };

  it('grows with what there is to be had, and with the name of the shop, not with the date', () => {
    expect(many(ORDINARY)).toBeGreaterThan(many(ORDINARY.slice(0, 4)) * 1.2);
    const withName = (name: number) => many(ORDINARY, ({ state }) => (state.town.reputation = name));
    expect(withName(80)).toBeGreaterThan(withName(50) * 1.3);
    expect(withName(20)).toBeLessThan(withName(50) * 0.7);
    // Two weeks later, on the same day of the week.
    expect(many(ORDINARY, undefined, 23)).toBeCloseTo(many(ORDINARY, undefined, 9), 5);
  });

  it('a window with something in it brings more than an empty one, and one into which nobody can look brings fewest', () => {
    const start = (piece: Piece) => visitorsFor(startShop(shopOf([piece, { kind: 'wall_shelf', x: 0.75, z: -5.75, goods: { '3:0': TEA, '3:1': TEA } }]), { seed: 4, day: 9 }));
    const inTheWindow = start({ kind: 'low_aisle_shelf', x: 2.5, z: -1, goods: { '2:0': BISCUITS, '2:1': BISCUITS, '5:0': BISCUITS, '5:1': BISCUITS } });
    const inTheBack = start({ kind: 'low_aisle_shelf', x: 2.5, z: -4.5, goods: { '2:0': BISCUITS, '2:1': BISCUITS, '5:0': BISCUITS, '5:1': BISCUITS } });
    expect(inTheWindow).toBeGreaterThan(inTheBack * 1.02);
    expect(inTheWindow).toBeLessThan(inTheBack * 1.4);
  });

  it('as many are planned as the numbers say, whatever the dice', () => {
    for (const seed of [1, 2, 3]) {
      const sim = open(labShop(quietGoods()), { seed });
      expect(Math.abs(peopleIn(sim) - visitorsFor(sim))).toBeLessThan(5);
    }
  });

  it('nobody, if the test wants to be alone', () => {
    const sim = open(labShop(quietGoods()), { visitors: 0 });
    for (let i = 0; i < 500; i++) sim.tick();
    expect(sim.state.shoppers).toEqual({});
  });
});

describe('when they come', () => {
  it('on the first day ten people: one stands there already, one comes when that one has paid, and the last before four', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = open(firstMorning(), { seed, day: 1 });
      const { time } = sim.state.clock;
      const here = Object.values(sim.state.shoppers);
      expect(here).toHaveLength(1);
      expect(Math.abs(peopleIn(sim) + here.length - 10)).toBeLessThanOrEqual(1);
      const [second, third] = planOf(sim).map(doorOf).toSorted((a, b) => a - b);
      // A minute of play is an hour and a half of the clock: whoever learns the till has that for the first one.
      expect(second! - time).toBeGreaterThan(1.2 * HOUR);
      expect(second! - time).toBeLessThan(1.8 * HOUR);
      expect(third! - second!).toBeGreaterThan(0.25 * HOUR);
      expect(Math.max(...planOf(sim).map(doorOf))).toBeLessThan(15.75 * HOUR);
    }
  });

  it('on the first day the first one has it right and comes alone, and the second needs change', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = open(firstMorning(), { seed, day: 1 });
      const [first] = Object.values(sim.state.shoppers);
      const [second] = planOf(sim).toSorted((a, b) => doorOf(a) - doorOf(b));
      expect(payOf(first!)).toBe('exact');
      expect(second!.luck.map((luck) => payOf({ kind: second!.kind, luck }))).toEqual(['round']);
    }
  });

  it('spread over the day, one after the other, and nobody so late that they stand in the shop after closing time', () => {
    for (const day of [9, 14]) {
      const sim = open(labShop(quietGoods()), { day });
      const { opens, closes } = sim.state.clock;
      const times = planOf(sim).map(({ time }) => time);
      expect(times).toEqual(times.toSorted((a, b) => a - b));
      expect(times.length).toBeGreaterThan(5);
      expect(times.at(-1)!).toBeLessThanOrEqual(closes - rules.last);
      expect(times[0]!).toBeGreaterThan(opens - HOUR);
      const [first, , last] = [0, 1, 2].map((third) => {
        const length = (closes - rules.last - opens) / 3;
        return planOf(sim).map(doorOf).filter((door) => door >= opens + third * length && door < opens + (third + 1) * length).length;
      });
      expect(first!).toBeGreaterThan(times.length / 8);
      expect(last!).toBeGreaterThan(times.length / 8);
    }
  });

  it('children come before and after school, and not while it lasts', () => {
    const sim = open(shopWithGoods([...SWEETS, ...ORDINARY]), { day: 9, visitors: 5 });
    // Half an hour later they are at the door.
    const hoursOf = (kind: string) => planOf(sim).filter((one) => one.kind === kind).map(({ time }) => time / HOUR + 0.5);
    const isMorning = (hour: number) => hour > 9.75 && hour < 11.75;
    expect(hoursOf('schoolchild').length).toBeGreaterThan(3);
    expect(hoursOf('schoolchild').filter(isMorning)).toEqual([]);
    expect(hoursOf('pensioner').filter(isMorning).length).toBeGreaterThan(3);
  });
});

describe('who comes', () => {
  const share = (all: string[], kind: string) => {
    const sim = open(shopWithGoods(all), { visitors: 5 });
    return planOf(sim).filter((one) => one.kind === kind).reduce((sum, { luck }) => sum + luck.length, 0) / peopleIn(sim);
  };

  it('those who find here what they like', () => {
    const plain = ORDINARY.filter((product) => product !== CRISPS && product !== BISCUITS);
    expect(share([...plain, ...SWEETS], 'schoolchild')).toBeGreaterThan(share(plain, 'schoolchild') + 0.05);
    for (const kind of ['commuter', 'pensioner', 'parent']) expect(share(ORDINARY, kind)).toBeGreaterThan(0.1);
  });

  it('children come in twos and threes, right behind each other, and each of them has a mind of its own', () => {
    const sim = open(labShop(quietGoods()), { day: 9, visitors: 3 });
    const parties = planOf(sim).filter(({ kind }) => kind === 'schoolchild');
    for (const { luck } of parties) expect([2, 3]).toContain(luck.length);
    const lucks = parties.flatMap(({ luck }) => luck);
    expect(new Set(lucks).size).toBe(lucks.length);

    const [party] = parties;
    sim.state.arrivals.plan = [{ ...party!, time: 0 }];
    const entered = [];
    for (let i = 0; i < 600; i++) {
      sim.tick();
      for (const event of sim.drain()) if (event.type === 'shopper.entered' && event.kind === 'schoolchild') entered.push(event);
    }
    expect(entered).toHaveLength(party!.luck.length);
    expect(new Set(entered.map((event) => event.party))).toEqual(new Set([entered[0]!.id]));
    expect(entered.at(-1)!.tick - entered[0]!.tick).toBeLessThan(150);
  });
});
