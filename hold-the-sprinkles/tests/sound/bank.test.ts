// Verification layer 10, offline half: every sound is rendered in Node and
// checked for clipping, silence, constant offset and length. The pluck tick's
// pitch rule is checked here too.

import { describe, expect, it } from 'vitest';
import { BUY_CLIMB_WINDOW, CLIMB_WINDOW, SHIMMER_ABOVE, buyRate, nextStep, textureLevel } from '../../src/audio/sfx.ts';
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
  stamp: [0.08, 0.3],
  drawer: [0.15, 0.5],
  tile: [0.25, 0.8],
  shimmer: [2, 2],
  chord: [1.2, 2.6],
  jingle: [2, 4],
  brush: [1, 1],
  scrape: [1, 1],
  set: [0.08, 0.4],
  pickup: [0.05, 0.25],
};

/** Sounds that loop (a texture or a hum): their seam is checked instead of a fade. */
const LOOPS = new Set(['rattle', 'shimmer', 'brush', 'scrape']);

/** The one-shots that must stay short: everything that can repeat while the player works. */
const ONE_SHOTS = Object.keys(LENGTH).filter((k) => !LOOPS.has(k));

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
    // every sound in the bank has an intended length here, and every length here a sound
    const kinds = new Set([...bank.keys()].map((n) => (n.startsWith('tick') ? 'tick' : n)));
    expect([...kinds].sort()).toEqual(Object.keys(LENGTH).sort());
    expect(bank.size).toBe(PENTATONIC.length + Object.keys(LENGTH).length - 1);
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
      if (LOOPS.has(kind)) {
        // a loop: the seam must not click
        expect(Math.abs(buf[0] - buf[buf.length - 1]), `${name} seam`).toBeLessThan(0.05);
      } else {
        // one-shots fade to silence and start from it: no step at either end
        const tail = buf.subarray(buf.length - Math.floor(0.001 * SAMPLE_RATE));
        expect(Math.max(...Array.from(tail, Math.abs)), `${name} last millisecond`).toBeLessThan(0.005);
        expect(Math.abs(buf[buf.length - 1]), `${name} last sample`).toBeLessThan(1e-3);
        expect(Math.abs(buf[0]), `${name} first sample`).toBeLessThan(1e-3);
      }
    }
  });

  it('keeps the zone jingle the longest one-shot in the game (the feedback table)', () => {
    const jingle = bank.get('jingle')!.length;
    for (const k of ONE_SHOTS) {
      if (k === 'jingle' || k === 'tick') continue;
      expect(bank.get(k as SoundName)!.length, k).toBeLessThan(jingle);
    }
    expect(bank.get('tick0')!.length).toBeLessThan(jingle);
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

  it('raises a run of purchases in pitch, a little each time, up to a ceiling', () => {
    expect(BUY_CLIMB_WINDOW).toBe(3);
    expect(buyRate(0)).toBe(1);
    let prev = 1;
    for (let k = 1; k <= 10; k++) {
      const r = buyRate(k);
      expect(r).toBeGreaterThan(prev);
      prev = r;
    }
    // ten steps of 0.7 semitones: seven semitones at most, held there
    expect(buyRate(10)).toBeCloseTo(2 ** (7 / 12), 9);
    expect(buyRate(40)).toBe(buyRate(10));
  });

  it('plays the brush and scraper textures only while they remove, louder and brighter as the rate rises', () => {
    expect(SHIMMER_ABOVE).toBe(4);
    expect(textureLevel(0).gain).toBe(0);
    expect(textureLevel(0.4).gain).toBe(0);
    let prev = textureLevel(0.5);
    expect(prev.gain).toBeGreaterThan(0);
    for (const r of [1, 3, 10, 30, 100, 1000, 1e5]) {
      const l = textureLevel(r);
      expect(l.gain).toBeGreaterThanOrEqual(prev.gain);
      expect(l.rate).toBeGreaterThanOrEqual(prev.rate);
      expect(l.gain).toBeLessThanOrEqual(0.85);
      expect(l.rate).toBeLessThanOrEqual(1.35);
      prev = l;
    }
  });
});
