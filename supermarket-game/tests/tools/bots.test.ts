/** The bots are players and nothing more, and their judge tells a dead end from a slow week. */
import { beforeAll, expect, it, describe } from 'vitest';
import { startPreset } from '../../src/test/presets';
import type { Command } from '../../src/sim/types';
import { createBody, routeTo } from '../../tools/bots/body';
import { characters } from '../../tools/bots/characters';
import { offersOf, type Offer } from '../../tools/bots/offers';
import { inReach, judge, targetOn, tooQuiet, type Run } from '../../tools/bots/verdicts';
import { play, type DayRecord } from '../../tools/bots/week';
import { describeOnce, SIM } from '../lib/once.mjs';

const line: Offer = { what: 'Baking', cents: 1000, use: '4 new products', days: 0 };
const day = (number: number, changes: Partial<DayRecord> = {}): DayRecord => ({
  day: number, customers: 12, buyers: 10, takings: 5000, goods: 2000, costs: 100, invested: 0, profit: 1500, cash: 40_000, forecast: 30_000, stockouts: 0, looks: 50, range: 8, name: 45,
  unlocks: [], goal: null, goalCents: null, free: 30_000, minutes: { morning: 2, open: 7, evening: 1 }, metres: 300, lost: 0, closing: 42_000, freeAtClosing: 36_000, wanted: 60, missed: {}, offers: [line, { ...line, what: 'Rack' }],
  changes: { more: 0, fewer: 0, same: 0, early: 0 }, quiet: { bell: 5, empty: 20, longest: 12, from: 13, counter: 40, late: 12, last: 17, most: 4 }, ...changes,
});
const run = (days: DayRecord[], changes: Partial<Run> = {}): Run => ({ who: 'average', seed: 1, days, stuckOn: null, refused: {}, lostWays: [], wrong: [], ...changes });

describe('the judge', () => {
  it('finds nothing wrong with a good week', () => {
    const verdicts = judge(run([day(1), day(2, { unlocks: ['line baking'] }), day(3)]));
    expect(verdicts).toMatchObject({ stuck: null, broke: null, brokeUnwarned: null, idle: [], promised: 3, gap: { days: 2, after: 0 } });
  });
  it('sees a shop that sells nothing any more, and a day without an end', () => {
    expect(judge(run([day(1), day(2, { takings: 0 }), day(3, { takings: 100 })])).stuck).toBe('next to no takings on days 2 and 3');
    expect(judge(run([day(1)], { stuckOn: 1 })).stuck).toBe('day 1 does not end');
  });
  it('tells going broke with a warning from going broke without', () => {
    const poor = day(4, { cash: -500 });
    expect(judge(run([day(2), day(3, { forecast: -200 }), poor]))).toMatchObject({ broke: 4, brokeUnwarned: null });
    expect(judge(run([day(2), day(3), poor]))).toMatchObject({ broke: 4, brokeUnwarned: 'day 4; the forecast said day 2: ƒ300 left on Sunday, day 3: ƒ300 left on Sunday' });
  });
  it('counts only what helps and can be paid within two days', () => {
    const offers = [line, { ...line, what: 'Bench', use: null }, { ...line, what: 'Tailor', cents: 40_000 }];
    const poor = day(1, { offers, freeAtClosing: 500, profit: 300 });
    expect(inReach([poor], 0)).toEqual([line]);
    expect(inReach([{ ...poor, profit: 200 }], 0)).toEqual([]);
    expect(judge(run([day(1, { offers: [] })])).idle).toEqual([1]);
  });
  it('says what was too quiet about a day', () => {
    const { quiet } = day(1);
    expect(tooQuiet(day(1, { quiet: { ...quiet, last: 15.5 } }))).toEqual([]);
    expect(tooQuiet(day(4, { quiet: { ...quiet, longest: 38 } }))).toEqual([]);
    expect(tooQuiet(day(1, { quiet: { ...quiet, bell: 9, longest: 38, late: 16, most: 2 } }))).toHaveLength(5);
    expect(tooQuiet(day(2, { quiet: { ...quiet, bell: null } }))).toEqual(['nobody came']);
  });
  it('knows the goals of the design between the days it names', () => {
    expect(targetOn(1)).toEqual({ customers: 10, takings: 4000 });
    expect(targetOn(4)).toEqual({ customers: 16, takings: 7500 });
  });
});

describe('a bot', () => {
  const sim = startPreset('day1');
  const body = createBody(sim, characters.average.pace, 1);

  it('can do nothing a player cannot', () => {
    expect(() => body.act({ type: 'money.set', cents: 1e6 } as unknown as Command)).toThrow('No player can do this');
    expect(() => body.act({ type: 'carton.open', by: 7 } as unknown as Command)).toThrow('No player can do this');
  });
  it('walks round what stands in the way', () => {
    const way = routeTo(sim, { x: 6.5, z: -1 }, { x: 1, z: -7.4 });
    expect(way?.length).toBeGreaterThan(1);
    expect(Math.hypot((way?.at(-1)?.x ?? 9) - 1, (way?.at(-1)?.z ?? 9) + 7.4)).toBeLessThan(0.6);
  });
  it('sees what is on offer, with prices, and lines that come within two days', () => {
    sim.state.clock.day = 2;
    const offers = offersOf(sim);
    sim.state.clock.day = 1;
    expect(offers.find(({ what }) => what === 'From the sea')).toMatchObject({ cents: 1500, days: 2 });
    // It can be bought, but on the second day nobody needs the room.
    expect(offers.find(({ what }) => what === 'Yard')).toMatchObject({ days: 0, use: null });
    expect(offers.every(({ cents }) => cents > 0)).toBe(true);
  });
});

describeOnce('bots in the shop', [...SIM, 'tools/bots', 'src/game/move', 'src/render/goods/pace.ts', 'tests/tools/bots.test.ts'], () => {
  let rich: Run;
  let poor: Run;
  beforeAll(() => {
    rich = play({ who: 'average', seed: 1, days: 2 }).run;
    // Rent is due on the seventh day, and there is nothing to pay it with.
    poor = play({ who: 'careless', seed: 1, days: 8, cash: 0 }).run;
  });
  it('gets through two days and keeps its books', () => {
    expect(rich.stuckOn).toBeNull();
    expect(rich.wrong).toEqual([]);
    expect(rich.lostWays).toEqual([]);
    expect(rich.days.map(({ day: on }) => on)).toEqual([1, 2]);
    expect(rich.days[0]?.customers).toBeGreaterThan(5);
    expect(rich.days[0]?.takings).toBeGreaterThan(500);
  });
  it('plays the same days again with the same seed', () => {
    expect(play({ who: 'average', seed: 1, days: 1 }).run.days[0]).toEqual(rich.days[0]);
  });
  it('without money is found to be in trouble', () => {
    const { stuck, broke } = judge(poor);
    expect(stuck ?? broke).not.toBeNull();
  });
});
