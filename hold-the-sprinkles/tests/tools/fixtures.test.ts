// Fixtures are the reference player's shift at fixed points, built by playing
// its policy from a fresh game every time: they must be the very states the
// balance simulator's reference run passes through.

import { describe, expect, it } from 'vitest';
import { TICKETS } from '../../src/content/tickets.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { hashState } from '../../src/sim/index.ts';
import { starsEarned } from '../../src/sim/stars.ts';
import { TICKET_DONE } from '../../src/sim/state.ts';
import { FIXTURES, buildFixture, playPoints, type FixtureName } from '../../tools/balance/fixtures.ts';
import { runModel } from '../../tools/balance/sim-run.ts';

describe('fixtures', () => {
  it('stop at the five points the brief names, at three hours (golden hour) and just short of Last Call (for the screens)', () => {
    expect(FIXTURES).toEqual({ '5min': 300, '30min': 1800, '2h': 7200, '3h': 10_800, '4h': 14_400, lastCall: 'lastCall', last: 'last' });
  });

  it('are the reference run on the house seed at 5 and 30 minutes, hash for hash', () => {
    const at: Record<number, string> = {};
    runModel(HOUSE_SEED, 'steady', 30 * 60, (sim) => {
      const min = sim.s.tick / 3600;
      if (min === 5 || min === 30) at[min] = hashState(sim.s);
    });
    const five = buildFixture('5min');
    const thirty = buildFixture('30min');
    expect(five.sim.s.tick).toBe(5 * 3600);
    expect(thirty.sim.s.tick).toBe(30 * 3600);
    expect(hashState(five.sim.s)).toBe(at[5]);
    expect(hashState(thirty.sim.s)).toBe(at[30]);
    // a shift in progress: sprinkles gone, money earned, things bought
    expect(five.sim.s.remaining).toBeLessThan(31_415_926);
    expect(thirty.sim.s.remaining).toBeLessThan(five.sim.s.remaining);
    expect(thirty.sim.s.earned).toBeGreaterThan(five.sim.s.earned);
    expect(thirty.sim.s.levels.some((l) => l > 0)).toBe(true);
  });

  it('are past the tutorial from five minutes on: its tickets filled and none on the rail, Gold Stars earned (the screens stage the later points from them, M5-13)', () => {
    // the later fixtures are the same shift played on, and a filled ticket stays filled
    const { s } = buildFixture('5min').sim;
    const tutorial = TICKETS.flatMap((d, k) => (d.tutorial ? [k] : []));
    expect(tutorial.length).toBeGreaterThan(0);
    for (const k of tutorial) expect(s.ticketState[k], TICKETS[k].id).toBe(TICKET_DONE);
    expect(s.rail.filter((r) => TICKETS[r.k].tutorial)).toEqual([]);
    expect(starsEarned(s)).toBeGreaterThan(0);
  });

  it('are what one run through all of their points passes, the ones that wait for a ticket too', () => {
    const passed: Record<string, string> = {};
    playPoints([{ name: '30min' }, { name: '5min' }, { name: '5min', ticket: true }], (key, f) => {
      passed[key] = `${f.sim.s.tick} ${hashState(f.sim.s)} ${JSON.stringify(f.input)}`;
    });
    const built = (name: FixtureName, ticket: boolean): string => {
      const f = buildFixture(name, undefined, { ticket });
      if (ticket) expect(f.sim.s.rail.length).toBeGreaterThan(0);
      return `${f.sim.s.tick} ${hashState(f.sim.s)} ${JSON.stringify(f.input)}`;
    };
    expect(passed).toEqual({ '5min': built('5min', false), '5min+ticket': built('5min', true), '30min': built('30min', false) });
  });

  it('just short of Last Call has no gust going, and handing it over on the way changes nothing at the last sprinkle', { timeout: 300_000 }, () => {
    const passed: Record<string, string> = {};
    playPoints([{ name: 'lastCall' }, { name: 'last' }], (key, f) => {
      if (key === 'lastCall') expect(f.sim.s.gust).toBe(null);
      passed[key] = hashState(f.sim.s);
    });
    const short = buildFixture('lastCall').sim.s;
    expect(short.gust).toBe(null);
    expect(short.lastCall).toBe(-1);
    expect(passed).toEqual({ lastCall: hashState(short), last: hashState(buildFixture('last').sim.s) });
  });

  it('are rebuilt the same every time', () => {
    expect(hashState(buildFixture('5min').sim.s)).toBe(hashState(buildFixture('5min').sim.s));
  });
});
