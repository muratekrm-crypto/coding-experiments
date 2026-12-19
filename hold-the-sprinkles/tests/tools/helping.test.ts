// The Second Helping's measure (tools/balance/helping.ts, D200): each shift is
// played with several throws of the reference's coin, and a Second Helping is
// clearly faster when every one of its draws rings the bell before every draw
// of the first shift. Its player brings what it saw on the shift before, so it
// pauses to read only at a first sight (the brief's model player).

import { describe, expect, it } from 'vitest';
import { PERKS } from '../../src/content/perks.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { MODE_SECONDS } from '../../src/sim/modes.ts';
import { JUDGED_DRAWS } from '../../tools/balance/bands.ts';
import { HELP_DRAWS, helpingVerdict } from '../../tools/balance/helping.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { coinSeed, runModel } from '../../tools/balance/sim-run.ts';

const H = 3600;

describe('the Second Helping measure', () => {
  it('is met only when every Second Helping draw rings before every first-shift draw', () => {
    const met = helpingVerdict([4.3 * H, 4.2 * H, 4.35 * H, 4.25 * H], [4.1 * H, 4.15 * H, 4.05 * H, 4.18 * H]);
    expect(met.faster).toBe(true);
    expect(met.gap).toBeCloseTo(0.02 * H, 6);
    expect(met.firstMean).toBeCloseTo(4.275 * H, 6);
    expect(met.againMean).toBeCloseTo(4.12 * H, 6);
    expect(met.change).toBeCloseTo(4.12 / 4.275 - 1, 9);
    // one slow draw of the Second Helping overlaps the fastest first shift: not clearly faster, though the means differ
    const overlap = helpingVerdict([4.3 * H, 4.2 * H, 4.35 * H, 4.25 * H], [4.1 * H, 4.21 * H, 4.05 * H, 4.0 * H]);
    expect(overlap.faster).toBe(false);
    expect(overlap.gap).toBeLessThan(0);
    expect(overlap.change).toBeLessThan(0);
    // a tie is not faster
    expect(helpingVerdict([4.2 * H], [4.2 * H]).faster).toBe(false);
  });

  it('is not met when a draw does not ring the bell', () => {
    for (const v of [helpingVerdict([4.3 * H, null], [4 * H, 4 * H]), helpingVerdict([4.3 * H, 4.3 * H], [4 * H, null])]) {
      expect(v.faster).toBe(false);
      expect(v.gap).toBeNull();
    }
    expect(helpingVerdict([4.3 * H, null], [4 * H]).firstMean).toBeNull();
    expect(helpingVerdict([], []).faster).toBe(false);
  });

  it('plays the matrix own runs as the first draws and other throws of the coin as the other draws', () => {
    expect(HELP_DRAWS).toBeGreaterThanOrEqual(4);
    // the matrix's judged draws (D237) are the first shifts' first draws: the Second Helping plays on past them
    expect(HELP_DRAWS).toBeGreaterThan(JUDGED_DRAWS);
    for (const seed of [HOUSE_SEED, 11, 44]) {
      expect(coinSeed(seed, 0)).toBe(seed);
      const seeds = new Set(Array.from({ length: HELP_DRAWS }, (_, d) => coinSeed(seed, d)));
      expect(seeds.size).toBe(HELP_DRAWS);
    }
  });

  it('pauses to read only at a first sight: a Second Helping reads nothing its player saw on the shift before', () => {
    const pause = MODELS.steady.readPause;
    const readingOf = (r: { reading: number }) => r.reading;
    const first = { reading: 0 };
    const shift = runModel(HOUSE_SEED, 'steady', 30 * 60, (_sim, bot) => {
      first.reading = bot.standSecs.reading ?? 0;
    });
    // a first shift reads each thing once, at its first sight
    expect(shift.seen.length).toBeGreaterThanOrEqual(4);
    expect(shift.seen).toContain('catalog');
    expect(readingOf(first)).toBe(pause * shift.seen.length);
    const again = { reading: 0 };
    const seconds = runModel(
      11,
      'steady',
      30 * 60,
      (_sim, bot) => {
        again.reading = bot.standSecs.reading ?? 0;
      },
      { mode: MODE_SECONDS, perks: PERKS.map(() => 0), seen: shift.seen },
    );
    const fresh = seconds.seen.filter((k) => !shift.seen.includes(k));
    for (const k of shift.seen) expect(seconds.seen).toContain(k);
    expect(readingOf(again)).toBe(pause * fresh.length);
    // without it, the same Second Helping reads them all again
    const blank = { reading: 0 };
    const unread = runModel(
      11,
      'steady',
      30 * 60,
      (_sim, bot) => {
        blank.reading = bot.standSecs.reading ?? 0;
      },
      { mode: MODE_SECONDS, perks: PERKS.map(() => 0), seen: [] },
    );
    expect(readingOf(blank)).toBe(pause * unread.seen.length);
    expect(readingOf(blank)).toBeGreaterThan(readingOf(again));
  });
});
