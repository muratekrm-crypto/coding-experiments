/** Whoever wants something finds it at eye level and not on the floor, looks along a shelf to its end, and knows why if they do not. */
import { describe, expect, it } from 'vitest';
import { eyes as eyeRules, points } from '../../src/data/attention';
import type { KindId } from '../../src/data/kinds';
import { seconds } from '../../src/data/minds';
import type { ProductId } from '../../src/data/types';
import { shelvesOf } from '../../src/sim/look/shelves';
import { chanceOf, factorsOf, reasonFor, type Seeker } from '../../src/sim/look/why';
import type { Sim } from '../../src/sim/types';
import { describeOnce, SIM } from '../lib/once.mjs';
import { BISCUITS, COFFEE, CORN, CRISPS, FISH, only, openShop, PASTA, PEAS, refill, shopOf, SUGAR, TEA, visit, wants, type Piece } from './minds-helpers';
import { findIn, limits, places, shareOf, type Found, type PlaceName, type ShopName } from './minds-places';

/** Twelve second days for every place in both shops. */
const SEEDS = 12;
const names = Object.keys(places) as PlaceName[];

describeOnce('of those who want a thing', [...SIM, 'tests/sim/minds-places.ts', 'tests/sim/minds-places.test.ts', 'tests/sim/minds-lab.ts'], () => {
  for (const shop of ['first', 'slice'] satisfies ShopName[]) {
    const found = {} as Record<PlaceName, Found>;
    for (const name of names) {
      it(`so many find it, ${shop === 'first' ? 'in the first shop' : 'in the one after it'}, if it stands here: ${name}`, () => {
        found[name] = findIn(shop, places[name], { seeds: SEEDS });
        const [least, most] = limits[name];
        expect(shareOf(found[name])).toBeGreaterThanOrEqual(least);
        expect(shareOf(found[name])).toBeLessThanOrEqual(most);
      }, 60_000);
    }

    it(`the others say what one could have done, ${shop}`, () => {
      const main = (name: PlaceName) => Object.entries(found[name].missed).toSorted(([, a], [, b]) => b - a)[0]?.[0];
      expect([main('the floor'), main('the knees'), main('the top board'), main('the dark corner')]).toEqual(['too_low', 'too_low', 'too_high', 'dark']);
      const all = names.flatMap((name) => Object.entries(found[name].missed));
      const many = (wanted: string) => all.reduce((sum, [why, count]) => sum + (why === wanted ? count : 0), 0);
      const sum = all.reduce((so, [, count]) => so + count, 0);
      expect(many('overlooked') / sum).toBeLessThan(0.02);
    });
  }
});

/** One tall shelf, and a lamp not quite above it: goods by board and place on it. */
const oneShelf = (goods: Piece['goods']): Sim => openShop(shopOf([{ kind: 'wall_shelf', x: 2.5, z: -5.75, goods: goods ?? {} }], [[2.5, -3.5], [6.25, -2.25]]));

/** So many people, one after the other, each with the same list. */
function everybody(sim: Sim, kind: KindId, slots: Record<string, number>, needs: ReturnType<typeof wants>, many = 24) {
  return Array.from({ length: many }, (_, luck) => {
    for (const [slot, count] of Object.entries(slots)) refill(sim, slot, count);
    const doings: string[] = [];
    const went = visit(sim, { kind, luck, needs }, (id) => {
      const doing = sim.state.shoppers[id]?.doing;
      if (doing && doings.at(-1) !== doing) doings.push(doing);
    });
    return { ...went, doings };
  });
}

it('children find what grown-ups do not, and the other way round', () => {
  const share = (kind: KindId, board: number) => {
    const slot = `3:${board}:0`;
    const all = everybody(oneShelf({ [`${board}:0`]: [TEA, 8] }), kind, { [slot]: 8 }, wants('tea'), 16);
    return all.filter(({ left }) => left.without.length === 0).length / all.length;
  };
  expect(share('schoolchild', 0)).toBeGreaterThan(0.8);
  expect(share('schoolchild', 4)).toBeLessThan(0.3);
  expect(share('commuter', 0)).toBeLessThan(0.3);
  expect(share('commuter', 3)).toBeGreaterThan(0.8);
}, 20_000);

describe('whoever looks along a shelf looks to its end', () => {
  it('has found one thing, takes it, and looks on for the other from where they stand', () => {
    const all = everybody(oneShelf({ '2:0': [TEA, 8], '2:1': [SUGAR, 8] }), 'commuter', { '3:2:0': 8, '3:2:1': 8 }, wants('tea', 'sugar'), 40);
    expect(all.filter(({ left }) => left.without.length === 0).length / all.length).toBeGreaterThan(0.7);
    // Whoever had begun to look along the shelf goes on with it. The others saw the first thing before they were there.
    const begun = all.filter(({ doings }) => doings.includes('scans') && doings.indexOf('scans') < doings.indexOf('reaches'));
    expect(begun.length).toBeGreaterThan(5);
    for (const { doings } of begun) expect(doings.slice(doings.indexOf('reaches'), doings.lastIndexOf('reaches'))).not.toContain('searches');
    expect(begun.some(({ doings }) => doings.lastIndexOf('scans') > doings.indexOf('reaches'))).toBe(true);
  });

  it('looks on for as many looks as add up, or it would leave a glance too early', () => {
    expect(seconds.looksOn * 2).toBeGreaterThanOrEqual(points.sought);
  });

  it('does not stop looking for the tea because of nice biscuits', () => {
    const alone = everybody(oneShelf({ '3:0': [TEA, 8] }), 'pensioner', { '3:3:0': 8 }, wants('tea'));
    const beside = everybody(oneShelf({ '3:0': [TEA, 8], '3:1': [BISCUITS, 8] }), 'pensioner', { '3:3:0': 8, '3:3:1': 8 }, wants('tea'));
    const got = (all: typeof alone) => all.filter(({ left }) => left.without.length === 0).length;
    expect(beside.some(({ held }) => held.includes(BISCUITS))).toBe(true);
    expect(got(beside)).toBeGreaterThanOrEqual(got(alone) - 1);
  });

  it('counts what turns up at the last moment as found', () => {
    for (const { left, held } of everybody(oneShelf({ '1:0': [TEA, 8], '3:1': [SUGAR, 8] }), 'commuter', { '3:1:0': 8, '3:3:1': 8 }, wants('tea', 'sugar'))) {
      expect(left.without.some(({ group }) => group === 'tea')).toBe(!held.includes(TEA));
    }
  });
});

describe('the reason', () => {
  const [worst, best] = eyeRules.keen;
  /** Worse than anybody has them, so that it takes everything to be right. */
  const POOR = 0.5;
  const eyes = (keen = Math.sqrt(worst * best)): Seeker => ({ y: 1.6, best: 1.35, keen, isGrownUp: true });
  function reasonIn(goods: Piece['goods'], slot: string, { seeker = eyes(), pulled = 0 }: { seeker?: Seeker; pulled?: number } = {}) {
    const sim = oneShelf(goods);
    const shelf = shelvesOf(sim).byId.get(slot)!;
    if (pulled > 0) Object.assign(sim.state.shop.furniture[shelf.place.piece]!.slots[shelf.place.level]![shelf.place.index]!, { pulled });
    return { why: reasonFor(sim, shelf, seeker), chance: chanceOf(factorsOf(sim, shelf, seeker)!, seeker) };
  }
  const full: [ProductId, number] = [TEA, 8];

  it('is none for what stands in the right place', () => {
    expect(reasonIn({ '3:0': full }, '3:3:0')).toMatchObject({ why: null });
    expect(reasonIn({ '3:0': full }, '3:3:0').chance).toBeGreaterThan(1);
  });

  it('is the height on the floor and on top, and never at eye level', () => {
    expect(reasonIn({ '0:0': full }, '3:0:0').why).toBe('too_low');
    expect(reasonIn({ '4:0': full }, '3:4:0', { seeker: eyes(POOR) }).why).toBe('too_high');
    for (const y of [1.3, 1.45, 1.6, 1.8]) expect(reasonIn({ '3:0': full }, '3:3:0', { seeker: { ...eyes(0.3), y, best: y - 0.25 } }).why).not.toMatch(/^too_/);
  });

  it('is what one would have to do: more of it, facing up, or a shelf with its own kind', () => {
    expect(reasonIn({ '3:0': [TEA, 1] }, '3:3:0', { seeker: eyes(POOR) }).why).toBe('few');
    expect(reasonIn({ '2:0': [PEAS, 18] }, '3:2:0', { seeker: eyes(POOR), pulled: 18 }).why).toBe('untidy');
    const jumble = { '0:0': FISH, '0:1': CRISPS, '1:0': PASTA, '1:1': SUGAR, '2:0': PEAS, '2:1': CORN } satisfies Piece['goods'];
    expect(reasonIn({ ...jumble, '3:0': full }, '3:3:0', { seeker: eyes(POOR) }).why).toBe('misplaced');
    expect(reasonIn({ '3:0': full, '3:1': COFFEE }, '3:3:0', { seeker: eyes(POOR) }).why).not.toBe('misplaced');
  });
});

it('nobody who has given up on a thing goes home with it', () => {
  const sim = oneShelf({ '1:0': [TEA, 8], '1:1': [SUGAR, 8] });
  for (const { events, id, held } of everybody(sim, 'parent', { '3:1:0': 8, '3:1:1': 8 }, wants('tea', 'sugar'))) {
    const left = only(events, 'shopper.left').find((event) => event.id === id);
    for (const { group } of left?.without ?? []) expect(held).not.toContain(group === 'tea' ? TEA : SUGAR);
  }
});
