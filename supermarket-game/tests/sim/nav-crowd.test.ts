/** A shop full of people, watched by the same eyes as in tools/lab-walking.mjs, which plays whole days. */
import { describe, expect, it } from 'vitest';
import { startCrowd, watch, type Crowd, type Report } from './walk-lab';

/** What has to be true of every crowd. */
function expectGoodManners(report: Report): void {
  expect(report.touches).toEqual([]);
  expect(report.inside).toBe(0);
  // Slower than somebody who is called by name.
  expect(report.fastestTurn).toBeLessThan(200);
  expect(report.slide).toBeLessThan(0.12);
  // As far as the fastest walker gets in a tick. Nobody jumps, whatever is put on their feet.
  expect(report.jump).toBeLessThan(0.2);
  // Everybody tries another way after a few seconds, so nobody ever gives up in so short a time but in a real jam.
  expect(report.events['walk.failed stuck'] ?? 0).toBeLessThanOrEqual(1);
  expect(report.stuck.length).toBeLessThanOrEqual(report.hours * 12);
}

/** Milliseconds. It takes about one second, but not on a machine that is busy with something else. */
const PATIENCE = 30_000;

describe('a crowd', () => {
  const cases: [string, Partial<Crowd>, string | undefined][] = [
    ['in a full shop', { shoppers: 30 }, 'full_shop'],
    ['with prams, and shelves that move', { shoppers: 25, wide: 0.12, rebuild: 200 }, undefined],
  ];
  it.each(cases)('%s gets along', (_, crowd, preset) => {
    const report = watch(startCrowd(crowd, 3, preset), 500);
    expect(report.people).toBeGreaterThan(30);
    expect(report.events['walk.arrived']).toBeGreaterThan(20);
    expectGoodManners(report);
    expect(report.pace.wide).toBeGreaterThan(0.75);
  }, PATIENCE);

  it('of sixty takes little time', () => {
    const sim = startCrowd({ shoppers: 50 }, 2);
    for (let t = 0; t < 250; t++) sim.tick();
    expect(Object.keys(sim.state.bodies).length).toBeGreaterThan(50);
    const times: number[] = [];
    for (let t = 0; t < 250; t++) {
      const begin = performance.now();
      sim.tick();
      times.push(performance.now() - begin);
    }
    // Usually 0.3 ms. The limit is far away, because other programs may be running.
    expect(times.toSorted((a, b) => a - b)[125]).toBeLessThan(1.5);
  });
});
