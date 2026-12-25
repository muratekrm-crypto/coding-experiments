/** The closing hour: whoever has something goes to pay, whoever has nothing has one more look, and nobody is hurried out. */
import { describe, expect, it } from 'vitest';
import type { Doing } from '../../src/sim/state/shoppers';
import type { Sim } from '../../src/sim/types';
import { hasGoods } from '../../src/sim/mind/pay';
import { startPreset } from '../../src/test/presets';
import { hireClerks } from './minds-lab';
import { send } from './minds-helpers';
import { must } from './shop-helpers';

const KINDS = ['commuter', 'pensioner', 'parent'] as const;
const INSIDE = new Set<Doing>(['thinks', 'searches', 'scans', 'goes', 'compares', 'reaches', 'stows', 'weighs', 'returns', 'asks', 'listens', 'wonders']);

interface After {
  /** When the hour struck. */
  doing: Doing;
  had: number;
  isGripping: boolean;
  /** Later: other shelves, and whether they looked along one. */
  searches: number;
  looks: boolean;
  goods: number;
  /** Seconds until they stood at the counter, or were outside. */
  took: number;
  /** Metres a second at most, and what they walk at. */
  fastest: number;
  pace: number;
}

const goodsOf = (sim: Sim, id: number): number => {
  const { left = null, right = null } = sim.state.bodies[id]?.hands ?? {};
  return (left?.kind === 'basket' ? left.goods.length : 0) + (right?.kind === 'product' ? 1 : 0);
};

const LONG = ['tea', 'spreads', 'soups', 'bread', 'coffee_and_cocoa'];

/** One person with this list, and the shop closes so many seconds after they have come in. null if they were done by then. */
function closeOn(kind: (typeof KINDS)[number], luck: number, seconds: number, list = LONG): After | null {
  const sim = startPreset('slice', { seed: 1, visitors: 0 });
  must(sim, { type: 'shop.open' });
  hireClerks(sim);
  const id = send(sim, { kind, luck, needs: list.map((group) => ({ group, units: 1 })) });
  const shopper = () => sim.state.shoppers[id];
  for (let i = 0; i < 900 && !shopper()?.record.entered; i++) sim.tick();
  for (let i = 0; i < seconds * 10; i++) sim.tick();
  const now = shopper();
  const body = sim.state.bodies[id];
  if (!now || !body || !INSIDE.has(now.doing)) return null;
  const { doing } = now;
  must(sim, { type: 'shop.close' });
  const after: After = { doing, had: goodsOf(sim, id), isGripping: doing === 'reaches' || doing === 'stows', searches: 0, looks: false, goods: 0, took: 0, fastest: 0, pace: body.pace };
  expect(hasGoods(body)).toBe(after.had > 0);
  let last: Doing | undefined = shopper()?.doing;
  for (let i = 1; i < 900; i++) {
    sim.tick();
    const one = shopper();
    const isOut = !one || sim.state.bodies[id]?.role !== 'shopper';
    if (one?.doing === 'searches' && last !== 'searches') after.searches++;
    if (one?.doing === 'scans') after.looks = true;
    last = one?.doing;
    after.goods = Math.max(after.goods, goodsOf(sim, id));
    after.fastest = Math.max(after.fastest, sim.state.bodies[id]?.speed ?? 0);
    if (isOut || one.doing === 'pays') {
      after.took = i / 10;
      return after;
    }
  }
  throw new Error(`${kind} ${luck} is still inside: ${shopper()?.doing}`);
}

describe('when the closing hour strikes', () => {
  const all = KINDS.flatMap((kind) => [1, 2, 3, 4].flatMap((luck) => [2, 7, 13, 20, 29].flatMap((seconds) => closeOn(kind, luck, seconds) ?? [])));

  it('somebody with something in the basket tries no other shelf, and is at the counter soon', () => {
    const some = all.filter(({ had }) => had > 0);
    expect(some.length).toBeGreaterThan(8);
    expect(Math.max(...some.map(({ searches }) => searches))).toBe(0);
    expect(Math.max(...some.map(({ took }) => took))).toBeLessThan(15);
  });

  it('somebody with nothing has one more look, and pays or goes', () => {
    const some = all.filter(({ had }) => had === 0);
    expect(some.length).toBeGreaterThan(8);
    expect(some.some(({ goods }) => goods > 0)).toBe(true);
    // There is none of it, so without the bell they would go round the whole shop.
    const vain = KINDS.flatMap((kind) => [1, 2, 3, 4].flatMap((luck) => [4, 6, 9].flatMap((seconds) => closeOn(kind, luck, seconds, ['flowers']) ?? [])));
    expect(vain.length).toBeGreaterThan(8);
    expect(vain.some(({ looks }) => looks)).toBe(true);
    expect(Math.max(...vain.map(({ searches }) => searches))).toBeLessThan(2);
    expect(Math.max(...[...some, ...vain].map(({ took }) => took))).toBeLessThan(20);
  });

  it('nobody lets go of what the hand is on, and nobody runs', () => {
    const gripping = all.filter(({ isGripping }) => isGripping);
    expect(gripping.length).toBeGreaterThan(1);
    for (const { goods, doing } of gripping) expect(goods, doing).toBeGreaterThan(0);
    for (const { fastest, pace } of all) expect(fastest).toBeLessThan(pace * 1.35);
  });
});
