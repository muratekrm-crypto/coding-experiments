// Verification layer 10, offline half: every sound is rendered in Node and
// checked for clipping, silence, constant offset and length. The pluck tick's
// pitch rule is checked here too.

import { describe, expect, it } from 'vitest';
import { CLIMB_WINDOW, nextStep } from '../../src/audio/sfx.ts';
import { PEAK_LIMIT, PENTATONIC, SAMPLE_RATE, buildAll, type SoundName } from '../../src/audio/synth.ts';

/** Intended length of each sound, seconds: [min, max]. */
const LENGTH: Record<string, [number, number]> = {
  tick: [0.04, 0.3],
  thump: [0.08, 0.5],
  fill: [0.15, 1.2],
  dull: [0.04, 0.4],
  rattle: [1, 1],
  tally: [0.02, 0.25],
  register: [0.3, 1.6],
  hop: [0.04, 0.5],
  land: [0.04, 0.5],
  ui: [0.01, 0.2],
};

/** Fundamental frequency by autocorrelation over the first 40 ms after the attack. */
function pitch(buf: Float32Array): number {
  const start = Math.floor(0.004 * SAMPLE_RATE);
  const n = Math.floor(0.04 * SAMPLE_RATE);
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.floor(SAMPLE_RATE / 3000); lag < SAMPLE_RATE / 150; lag++) {
    let s = 0;
    for (let i = start; i < start + n; i++) s += buf[i] * buf[i + lag];
    if (s > best) {
      best = s;
      bestLag = lag;
    }
  }
  return SAMPLE_RATE / bestLag;
}

describe('the sound bank', () => {
  const bank = buildAll();

  it('builds every sound: no clipping above -1 dBFS, not silent, no constant offset, the intended length', () => {
    expect(bank.size).toBe(PENTATONIC.length + 9);
    for (const [name, buf] of bank) {
      const kind = name.startsWith('tick') ? 'tick' : name;
      let peak = 0;
      let sum = 0;
      let sq = 0;
      for (let i = 0; i < buf.length; i++) {
        const x = buf[i];
        expect(Number.isFinite(x), `${name}[${i}]`).toBe(true);
        peak = Math.max(peak, Math.abs(x));
        sum += x;
        sq += x * x;
      }
      const rms = Math.sqrt(sq / buf.length);
      expect(peak, `${name} peak`).toBeLessThanOrEqual(PEAK_LIMIT);
      expect(peak, `${name} peak`).toBeGreaterThan(0.05);
      expect(rms, `${name} rms`).toBeGreaterThan(0.005);
      expect(Math.abs(sum / buf.length), `${name} offset`).toBeLessThan(0.01);
      const [lo, hi] = LENGTH[kind];
      const sec = buf.length / SAMPLE_RATE;
      expect(sec, `${name} length`).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(sec, `${name} length`).toBeLessThanOrEqual(hi + 1e-9);
      if (kind === 'rattle') {
        // a loop: the seam must not click
        expect(Math.abs(buf[0] - buf[buf.length - 1]), 'rattle seam').toBeLessThan(0.05);
      } else {
        // one-shots fade to silence and start from it: no step at either end
        const tail = buf.subarray(buf.length - Math.floor(0.001 * SAMPLE_RATE));
        expect(Math.max(...Array.from(tail, Math.abs)), `${name} last millisecond`).toBeLessThan(0.005);
        expect(Math.abs(buf[buf.length - 1]), `${name} last sample`).toBeLessThan(1e-3);
        expect(Math.abs(buf[0]), `${name} first sample`).toBeLessThan(1e-3);
      }
    }
  });

  it('tunes the twelve pluck ticks one pentatonic step apart, rising', () => {
    const f0 = pitch(bank.get('tick0' as SoundName)!);
    for (let i = 0; i < PENTATONIC.length; i++) {
      const f = pitch(bank.get(`tick${i}` as SoundName)!);
      const want = f0 * 2 ** (PENTATONIC[i] / 12);
      expect(Math.abs(f / want - 1), `tick${i}: ${f.toFixed(1)} Hz, want ${want.toFixed(1)}`).toBeLessThan(0.03);
    }
  });

  it('climbs a step per pluck inside 0.6 s, starts again after a pause, and wraps after twelve', () => {
    expect(CLIMB_WINDOW).toBe(0.6);
    let step = -1;
    const seen: number[] = [];
    for (let i = 0; i < 13; i++) {
      step = nextStep(step, 0.35);
      seen.push(step);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0]);
    expect(nextStep(5, 0.61)).toBe(0);
    expect(nextStep(5, 0.59)).toBe(6);
  });
});
