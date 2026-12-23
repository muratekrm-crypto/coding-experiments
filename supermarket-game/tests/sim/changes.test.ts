/** Small changes: what the player has done to the shop, and what the day sheet may say about it. */
import { describe, expect, it } from 'vitest';
import { HOUR } from '../../src/shared/calendar';
import { hashState, loadSim } from '../../src/sim/kernel';
import { smallChanges, type SmallChange } from '../../src/sim/systems/changes';
import { count, countVisitor } from '../../src/sim/systems/stats';
import { slotAt } from '../../src/sim/state/displays';
import { statsOf } from '../../src/sim/state/stats';
import type { Command, Sim, SimContext } from '../../src/sim/types';
import { describeOnce, SIM } from '../lib/once.mjs';
import { firstMorning, playDay } from './minds-lab';
import { BISCUITS, PEAS, shopOf, startQuiet, TEA, type Piece } from './minds-helpers';
import { must } from './shop-helpers';

const shelf = (x: number, goods: Piece['goods'] = {}): Piece => ({ kind: 'wall_shelf', x, z: -5.75, goods });
/** Tea at the bottom of the first shelf, number 3, and peas in the middle of the second one. The third is empty. */
const quiet = () => startQuiet(shopOf([shelf(0.5, { '0:0': TEA }), shelf(1.5, { '2:0': PEAS }), shelf(4.5)]));

/** One hour: so many people come in, and look at and buy so much of each. */
type Hour = [people: number, goods?: Record<string, [looks: number, sold: number]>];

/** From the morning to the evening. `at` says what happens in an hour, `during` what the player does at half past. */
function playQuietDay(sim: Sim, at: (hour: number) => Hour, during: Record<number, () => void> = {}): void {
  const c = { state: sim.state } as SimContext;
  must(sim, { type: 'shop.open' });
  must(sim, { type: 'clock.pace', pace: 60 });
  const { clock } = sim.state;
  let last = -1;
  while (clock.phase !== 'evening') {
    const hour = Math.floor(clock.time / HOUR);
    if (hour !== last && clock.phase === 'open') {
      const [people, goods = {}] = at(hour);
      for (let i = 0; i < people; i++) countVisitor(c);
      for (const [product, [looks, sold]] of Object.entries(goods)) {
        count(c, 'looks', product, null, looks);
        count(c, 'sold', product, null, sold);
      }
      last = hour;
    }
    if (clock.time >= (hour + 0.5) * HOUR) {
      during[hour]?.();
      delete during[hour];
    }
    sim.tick();
  }
}

function night(sim: Sim): void {
  must(sim, { type: 'day.end' });
}

const move = (sim: Sim, a: string, b: string) => must(sim, { type: 'slot.swap', a, b });
const today = (sim: Sim): SmallChange[] => smallChanges(sim.state, sim.state.clock.day);
const every = (hour: Hour) => () => hour;

describe('what counts as a change', () => {
  /** What is known of the products after the player did this in the morning. */
  const after = (does: (sim: Sim) => void, sim = quiet()) => {
    playQuietDay(sim, every([2]));
    night(sim);
    does(sim);
    playQuietDay(sim, every([2]));
    return today(sim).map(({ products, what, to }) => ({ products, what, height: to.height, beside: to.beside }));
  };

  it('nothing, if nothing was done', () => {
    expect(after(() => {})).toEqual([]);
  });

  it('another board, another shelf, and only the net change of a day', () => {
    expect(after((sim) => move(sim, '3:0:0', '3:3:0'))).toEqual([{ products: [TEA], what: ['up'], height: 'eyes', beside: null }]);
    expect(after((sim) => move(sim, '3:0:0', '5:0:0'))).toMatchObject([{ products: [TEA], what: ['moved'] }]);
    expect(after((sim) => { move(sim, '3:0:0', '3:3:0'); move(sim, '3:3:0', '4:4:0'); move(sim, '4:4:0', '3:0:0'); })).toEqual([]);
    expect(after((sim) => move(sim, '3:0:0', '3:0:1')), 'one slot further').toEqual([]);
  });

  it('partners side by side: it is the one that came which has changed', () => {
    const shop = () => startQuiet(shopOf([shelf(0.5, { '3:0': TEA }), shelf(1.5, { '3:0': PEAS }), shelf(4.5, { '3:0': BISCUITS })]));
    expect(after((sim) => move(sim, '5:3:0', '3:2:0'), shop())).toEqual([{ products: [BISCUITS], what: ['down', 'paired'], height: 'hands', beside: 'tea' }]);
  });

  it('a price somebody wrote, but not one that followed the market', () => {
    expect(after((sim) => must(sim, { type: 'price.set', product: TEA, price: 400 }))).toMatchObject([{ products: [TEA], what: ['dearer'] }]);
    expect(after((sim) => { sim.state.prices.tags[TEA] = { price: 400, byHand: false }; })).toEqual([]);
    expect(after((sim) => must(sim, { type: 'price.rule', department: 'groceries', rule: { percent: -30, rounding: 5 } }))).toMatchObject([{ what: ['cheaper'] }, { what: ['cheaper'] }]);
  });

  it('a lamp, and a shelf that was moved, are one change for all that stands there', () => {
    const shop = () => startQuiet(shopOf([shelf(0.5, { '0:0': TEA, '3:0': PEAS }), shelf(4.5)], [[0.75, -5], [6.25, -2.25]]));
    const off = (sim: Sim) => must(sim, { type: 'furniture.switch', piece: 5, on: false });
    expect(after(off, shop())).toMatchObject([{ products: [TEA, PEAS], what: ['darker'] }]);
    expect(after((sim) => must(sim, { type: 'furniture.move', piece: 3, x: 1.5, z: -5.75, rot: 0 }), shop())).toMatchObject([{ products: [TEA, PEAS], what: ['shelf'] }]);
  });

  it('goods that were not there before', () => {
    const [change] = (() => {
      const sim = quiet();
      must(sim, { type: 'slot.fill', slot: '5:3:0', product: BISCUITS, count: 6 });
      playQuietDay(sim, every([1, { [BISCUITS]: [1, 0] }]));
      return today(sim);
    })();
    expect(change).toMatchObject({ products: [BISCUITS], what: [], from: null, before: null, after: { people: 11, looks: 11, sold: 0 }, looks: null, sold: null });
  });
});

describe('what it did', () => {
  it('says what is so, and does not take chance for success', () => {
    const outcome = (before: Hour, now: Hour) => {
      const sim = quiet();
      playQuietDay(sim, every(before));
      night(sim);
      move(sim, '3:0:0', '3:3:0');
      playQuietDay(sim, every(now));
      const [{ looks, sold, before: was, after: is }] = today(sim) as [SmallChange];
      return { looks, sold, numbers: [was?.looks, is.looks, was?.sold, is.sold] };
    };
    expect(outcome([1, { [TEA]: [0, 0] }], [1, { [TEA]: [1, 1] }])).toEqual({ looks: 'more', sold: 'more', numbers: [0, 11, 0, 11] });
    expect(outcome([1, { [TEA]: [1, 0] }], [1, { [TEA]: [1, 0] }]), 'no difference').toMatchObject({ looks: 'same', sold: 'same' });
    expect(outcome([2, { [TEA]: [2, 1] }], [1, { [TEA]: [1, 0] }]), 'fewer people').toMatchObject({ looks: 'same', sold: 'fewer' });
    expect(outcome([1, { [TEA]: [1, 1] }], [2, { [TEA]: [2, 2] }]), 'twice as many people buy twice as much').toMatchObject({ looks: 'same', sold: 'same' });
  });

  it('compares the same hours: what was done at half past eleven counts from twelve', () => {
    const sim = quiet();
    playQuietDay(sim, (hour) => [1, { [TEA]: [hour < 12 ? 5 : 1, 0] }]);
    night(sim);
    playQuietDay(sim, (hour) => [1, { [TEA]: [hour < 12 ? 7 : 3, 1] }], { 11: () => move(sim, '3:0:0', '3:3:0') });
    expect(today(sim)).toMatchObject([{ hours: { from: 12, to: 20 }, before: { people: 7, looks: 7, sold: 0 }, after: { people: 7, looks: 21, sold: 7 } }]);
  });

  it('leaves out hours in which there was none', () => {
    const sim = quiet();
    const tea = (units: number) => { const slot = slotAt(sim.state.shop, sim.derived.slots.get('3:0:0')!)!; slot.count = units; };
    playQuietDay(sim, every([1, { [TEA]: [1, 1] }]), { 14: () => tea(0) });
    night(sim);
    tea(6);
    move(sim, '3:0:0', '3:3:0');
    playQuietDay(sim, every([1, { [TEA]: [2, 1] }]));
    expect(today(sim)).toMatchObject([{ hours: { from: 8, to: 14 }, before: { people: 6, looks: 6 }, after: { people: 6, looks: 12 } }]);
  });

  it('has nothing to say after too few people, and nothing to compare with on the first day', () => {
    const sim = quiet();
    move(sim, '3:0:0', '3:2:0');
    playQuietDay(sim, every([1, { [TEA]: [1, 0] }]));
    expect(today(sim)).toMatchObject([{ before: null, after: { people: 11, looks: 11 }, looks: null, sold: null }]);
    night(sim);
    playQuietDay(sim, every([1]), { 17: () => move(sim, '3:2:0', '3:3:0') });
    expect(today(sim), 'one hour is too short').toMatchObject([{ day: 2, before: { people: 1 }, looks: null, sold: null }]);
    night(sim);
    playQuietDay(sim, every([1, { [TEA]: [2, 1] }]));
    expect(today(sim), 'the day after it is a whole day against the one before').toMatchObject([{ day: 2, before: { people: 11, looks: 11 }, after: { people: 11, looks: 22 }, looks: 'more' }]);
    night(sim);
    playQuietDay(sim, every([1]));
    expect(today(sim), 'then it is no news any more').toEqual([]);
  });

  it('goes on after loading as if nobody had left', () => {
    const sim = quiet();
    playQuietDay(sim, every([1, { [TEA]: [1, 0] }]));
    night(sim);
    move(sim, '3:0:0', '3:3:0');
    const other = loadSim(JSON.parse(JSON.stringify(sim.state)));
    for (const one of [sim, other]) playQuietDay(one, every([1, { [TEA]: [3, 1] }]), { 12: () => move(one, '3:3:0', '3:2:0') });
    expect(hashState(other.state)).toBe(hashState(sim.state));
    expect(today(other)).toEqual(today(sim));
  });
});

describeOnce('small changes with real people', [...SIM, 'tests/sim'], () => {
  it('tea from the bottom board to the eyes: the numbers are those of the statistics, and it pays', () => {
    const sim = loadSim(JSON.parse(JSON.stringify(startQuiet(firstMorning(), { visitors: 1, day: 1 }).state)));
    playDay(sim);
    night(sim);
    // From the bottom of one shelf to the height of the eyes on the next: they change places with the biscuits.
    const stock = (slot: string, product: string, units: number): Command => ({ type: 'slot.fill', slot, product, count: units });
    for (const slot of ['3:0:0', '4:3:0']) Object.assign(slotAt(sim.state.shop, sim.derived.slots.get(slot)!)!, { product: null, count: 0, pulled: 0, batches: [] });
    must(sim, stock('4:3:0', TEA, 12));
    playDay(sim);
    const [change] = today(sim) as [SmallChange];
    expect(change).toMatchObject({ products: [TEA], what: ['up'], looks: 'more' });
    for (const [figures, day] of [[change.before, 1], [change.after, 2]] as const) {
      const { visitors, products } = statsOf(sim.state, day)!;
      expect(figures).toMatchObject({ people: visitors, looks: products[TEA]!.looks, sold: products[TEA]!.sold });
    }
  });
});
