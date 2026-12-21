// The opening through real input, shared by its two players (docs/SPEC.md, "Verification", real input; D115,
// D148): opening.lock.spec.ts plays it with mouse and keyboard (hands.ts), opening.pad.spec.ts with the stub
// gamepad (padhands.ts, VER-033). Both meet the same checks.

import type { Page } from '@playwright/test';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import type { Settings } from '../../src/platform/settings.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { BUYS_BY_10, FIRST_MINUTES } from '../../tools/balance/bands.ts';
import { runModel, type RunResult } from '../../tools/balance/sim-run.ts';
import { expect } from './fixtures.ts';
import { MINUTE_SLACK, type Hands, type MinuteTotals } from './hands.ts';

/** The brief's tolerance between the real-input run and the headless reference. */
const AGREE = 0.2;

interface Totals {
  removed: number;
  earned: number;
  purchases: number;
}

let refRun: RunResult | null = null;
/** The headless reference player on the house seed (computed once per worker, from the current tables). */
function reference(mins: number): RunResult {
  if (!refRun || refRun.secs < mins * 60) refRun = runModel(HOUSE_SEED, 'steady', mins * 60);
  return refRun;
}

function refAt(r: RunResult, minute: number): Totals {
  const sample = r.samples.find((x) => Math.round(x.t) === minute * 60);
  if (!sample) throw new Error(`no reference sample at minute ${minute}`);
  return { removed: TOTAL_SPRINKLES - sample.remaining, earned: sample.earned, purchases: r.purchases.filter((p) => p.tick <= minute * 3600).length };
}

const money = (mc: number): string => `$${(mc / 100_000).toFixed(2)}`;
const mmss = (s: number | null): string => (s === null ? '-' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);

/** How the opening is played: whose hands, and the settings that player chose. */
export interface OpeningPlayer {
  /** The hands (hands.ts with mouse and keyboard, padhands.ts with the stub gamepad). */
  hands(page: Page): Hands;
  /** Settings a player could choose (applied before clocking in). */
  settings: Partial<Settings>;
}

/**
 * Play the first `mins` minutes of a fresh shift on the house seed with `player`'s hands, and check them: the
 * tutorial tickets, the first-minutes bands, every purchase made in the Supply Locker, and agreement with the
 * headless reference within 20% at every five minutes. Returns the hands, for checks of the player's own.
 */
export async function playOpening(page: Page, mins: number, player: OpeningPlayer): Promise<Hands> {
  const ref = reference(mins);
  // a new shift as a player meets it: the clock-in card plays the cold open, which the hands skip
  await page.goto('./?test=1&fresh&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // the player's settings, and a low render scale so that software rendering keeps up
  await page.evaluate((s) => window.__hts!.settings(s), { ...player.settings, renderScale: 10 });
  const s0 = (await page.evaluate(() => window.__hts!.state())) as { seed: number; remaining: number; overlay: string; rail: string[] };
  expect(s0.seed).toBe(HOUSE_SEED);
  expect(s0.remaining).toBe(TOTAL_SPRINKLES);
  expect(s0.overlay).toBe('start');

  const hands = player.hands(page);
  // the tutorial tickets as the rail shows them, in the order they come
  const tutorial: string[] = [];
  const minutes: MinuteTotals[] = [];
  hands.onFrame = (s) => {
    for (const id of s.rail) if (id.startsWith('tut.') && !tutorial.includes(id)) tutorial.push(id);
  };
  const t0 = Date.now();
  await hands.clockIn();
  for (let m = 1; m <= mins; m++) {
    await hands.playUntil(m * 60);
    // read at the first frame that reached the minute, not where the step that crossed it ended
    const tot = hands.minuteTotals[m];
    expect(tot, `no totals read at minute ${m}`).toBeDefined();
    expect(tot.tick - m * 3600, `minute ${m} read at tick ${tot.tick}`).toBeGreaterThanOrEqual(0);
    expect(tot.tick - m * 3600, `minute ${m} read at tick ${tot.tick}`).toBeLessThanOrEqual(MINUTE_SLACK);
    minutes.push(tot);
    const r = refAt(ref, m);
    console.log(
      `${m}:00  removed ${tot.removed} (ref ${r.removed})  earned ${money(tot.earned)} (ref ${money(r.earned)})  purchases ${tot.purchases} (ref ${r.purchases})  [read ${tot.tick - m * 3600} ticks past; ${((Date.now() - t0) / 1000).toFixed(0)} s]`,
    );
  }

  // what the hands did
  const log = hands.log;
  console.log(`purchases: ${log.buys.map((b) => `${mmss(b.t)} ${b.id}#${b.level} (${b.why})`).join(', ')}`);
  console.log(`reference: ${ref.purchases.filter((p) => p.tick <= mins * 3600).map((p) => `${mmss(p.tick / 60)} ${p.item}#${p.level}`).join(', ')}`);
  console.log(`perks: ${log.perks.map((p) => `${mmss(p.t)} ${p.id}`).join(', ') || 'none'}; inlets placed: ${log.inletsPlaced}`);
  console.log(`time by goal (s): ${JSON.stringify(Object.fromEntries(Object.entries(log.goalSecs).map(([k, v]) => [k, Math.round(v)])))}`);
  console.log(`standing (s): ${JSON.stringify(log.standSecs)}`);
  console.log(`firsts: ${Object.entries(log.firsts).map(([k, v]) => `${k} ${mmss(v)}`).join(', ')} (reference: ${Object.entries(ref.firsts).filter(([k]) => k in log.firsts).map(([k, v]) => `${k} ${mmss(v)}`).join(', ')})`);
  const b = log.brush;
  console.log(`brush: ${b.strokes} strokes (${b.lattice} on the lattice, ${b.stragglers} on stragglers, ${hands.snap.dryStrokes} took nothing), ${b.taken} taken, ${(b.taken / Math.max(1, b.strokes)).toFixed(1)} a stroke; ${b.stepsBack} steps back from points too near the feet (${b.passed} points passed over)`);
  console.log(`real events: ${JSON.stringify(log.events)}; wall time ${((Date.now() - t0) / 1000).toFixed(0)} s`);

  // It followed the tutorial: the four tickets came one after another and were all filled.
  expect(tutorial).toEqual(['tut.pluck', 'tut.pour', 'tut.buy', 'tut.tile']);
  expect(hands.snap.rail.filter((id) => id.startsWith('tut.'))).toEqual([]);
  expect(hands.snap.filled).toBeGreaterThanOrEqual(4);

  // The first-minutes bands, each judged once the run has reached its limit (or the first came sooner).
  const horizon = mins * 60;
  for (const b of FIRST_MINUTES) {
    const v = log.firsts[b.key];
    if (b.limit > horizon && v === null) continue;
    expect(v, `${b.id}: ${b.text}`).not.toBeNull();
    expect(v!, `${b.id}: ${b.text}`).toBeLessThanOrEqual(b.limit);
  }
  if (mins >= 10) expect(log.buys.filter((b) => b.t <= 600).length, `buys.10: at least ${BUYS_BY_10} purchases by minute 10`).toBeGreaterThanOrEqual(BUYS_BY_10);

  // Every purchase was a click in the Supply Locker: the levels owned are exactly the purchases logged.
  expect(hands.totals().purchases).toBe(log.buys.length);

  // Agreement with the headless reference at every five minutes, within 20%.
  for (let m = 5; m <= mins; m += 5) {
    const got = minutes[m - 1];
    const want = refAt(ref, m);
    for (const k of ['removed', 'earned', 'purchases'] as const) {
      const off = Math.abs(got[k] - want[k]) / want[k];
      expect(off, `minute ${m}: ${k} ${got[k]} against the reference's ${want[k]} (off by ${(off * 100).toFixed(1)}%)`).toBeLessThanOrEqual(AGREE);
    }
  }
  return hands;
}
