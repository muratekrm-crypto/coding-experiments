/** A game that is saved while people are in the middle of something goes on as if it had never been put away. */
import { describe, expect, it } from 'vitest';
import { hashState, loadSim } from '../../src/sim/kernel';
import { appetitesOf } from '../../src/sim/mind/appetite';
import type { Doing } from '../../src/sim/state/shoppers';
import type { Sim, WorldState } from '../../src/sim/types';
import { BISCUITS, COFFEE, CORN, openShop, PEAS, send, shopOf, TEA, wants } from './minds-helpers';
import { must } from './shop-helpers';

/** Those who do this have no eyes for the goods. */
const BUSY: ReadonlySet<Doing> = new Set(['comes', 'queues', 'lingers', 'pays', 'leaves', 'away']);
/** Ticks that are played on in both worlds. */
const ON = 80;
const EVERYTHING: Doing[] = [
  'comes', 'thinks', 'goes', 'compares', 'reaches', 'stows', 'weighs', 'returns', 'searches', 'scans', 'asks', 'listens', 'wonders', 'queues', 'pays', 'leaves', 'away',
];

/** Dear coffee, tea on the floor, soup that is not to be had, and somebody to ask beside the shelves: something happens to everybody. */
function start(): Sim {
  const sim = openShop(shopOf([
    { kind: 'wall_shelf', x: 1, z: -5.75, goods: { '0:0': [TEA, 8], '2:0': [PEAS, 9], '2:1': [CORN, 9] } },
    { kind: 'wall_shelf', x: 3.5, z: -5.75, goods: { '3:0': [COFFEE, 8], '3:1': [BISCUITS, 9], '1:0': [PEAS, 3] } },
  ]), { seed: 11 });
  must(sim, { type: 'price.set', product: COFFEE, price: 520 });
  must(sim, { type: 'body.place', body: { role: 'staff', x: 2.3, z: -3.4 } });
  return sim;
}

/** One tick, and every few seconds somebody else turns into the street. */
function step(sim: Sim): void {
  const luck = sim.state.tick / 45;
  if (Number.isInteger(luck)) {
    const kind = (['pensioner', 'parent', 'commuter'] as const)[luck % 3]!;
    send(sim, { kind, luck, needs: wants('tea', ...(luck % 2 ? ['coffee_and_cocoa', 'soups'] : ['tinned_vegetables'])) });
  }
  sim.tick();
}

describe('people in the middle of something', () => {
  const sim = start();
  const moments = [...EVERYTHING, 'has just noticed something'];
  const saved = new Map<string, { tick: number; json: string }>();
  const later = new Map<number, string>();
  const outdated = new Set<Doing>();
  // Until everything has happened once, and a little longer.
  for (let tick = 0, end = 4000; tick < end; tick++) {
    if (moments.every((moment) => saved.has(moment))) end = Math.min(end, tick + ON + 1);
    step(sim);
    for (const shopper of Object.values(sim.state.shoppers)) {
      const { doing, thought } = shopper;
      // A copy is somebody of whom nothing is kept yet.
      if (tick % 5 === 0 && !BUSY.has(doing)) {
        const [kept, now] = [shopper, structuredClone(shopper)].map((one) => JSON.stringify(appetitesOf(sim, one)));
        if (kept !== now) outdated.add(doing);
      }
      for (const moment of thought ? [doing, 'has just noticed something'] : [doing]) {
        if (saved.has(moment)) continue;
        saved.set(moment, { tick: sim.state.tick, json: JSON.stringify(sim.state) });
        later.set(sim.state.tick + ON, '');
      }
    }
    if (later.has(sim.state.tick)) later.set(sim.state.tick, hashState(sim.state));
  }

  it('what is kept of their appetites is what one would work out now: every change of a list or an aim raises `turn`', () => {
    expect([...outdated]).toEqual([]);
  });

  it.each(moments)('%s', (moment) => {
    const { tick, json } = saved.get(moment) ?? {};
    expect(json, `Nobody ever ${moment}`).toBeDefined();
    const again = loadSim(JSON.parse(json!) as WorldState);
    for (let i = 0; i < ON; i++) step(again);
    expect(hashState(again.state)).toBe(later.get(tick! + ON));
  });
});
