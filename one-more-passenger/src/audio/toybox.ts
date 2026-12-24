import type { Rng } from '../engine/rng.ts';
import { addNoise, addTone, finish, hit, lowpass, Modes, Noise, seconds, SR, warm } from './sfx/dsp.ts';

// The toy shop of Act III: what the band in the belly plays on and what the fold rings with. Small, round, felt on everything.

type Buf = Float32Array<ArrayBuffer>;

/**
 * One tine of a music box: a steel tooth that a pin lifts and lets go. Nearly a sine; the tooth's own second mode, six times as high, is gone
 * before one can name it, and the wooden box under it adds a little warmth. The tick of the pin comes with it.
 */
export function tine(r: Rng, hz: number, ring = 1): Buf {
  const tau = Math.min(0.75, 0.42 * (1000 / hz) ** 0.55) * ring, out = seconds(Math.min(1.8, tau * 5.5)), n = new Noise(r), k = 2 ** (r.range(-1.5, 1.5) / 1200);
  addTone(out, 0, out.length / SR, () => hz * k, (t) => 0.85 * hit(0.0012, tau)(t));
  // The octave comes from the board that all teeth are screwed to; it beats a little.
  addTone(out, 0, tau * 2.6, () => hz * 2.004 * k, (t) => 0.2 * hit(0.001, tau * 0.42)(t));
  addTone(out, 0, tau * 1.6, () => hz * 3.01 * k, (t) => 0.07 * hit(0.001, tau * 0.25)(t));
  if (hz * 6.27 < 15000) addTone(out, 0, 0.12, () => hz * 6.27, (t) => 0.09 * hit(0.0006, 0.014)(t));
  const wood = new Modes([{ f: 390, tau: 0.02, gain: 0.35 }, { f: 910, tau: 0.012, gain: 0.35 }, { f: 2300, tau: 0.004, gain: 0.35 }, { f: 6100, tau: 0.0018, gain: 0.5 }]);
  for (let i = 0; i < 0.09 * SR; i++) out[i]! += 0.34 * wood.tick(n.tick() * hit(0.0002, 0.0007)(i / SR));
  return finish(lowpass(out, 9000) as Buf, SR, 0.0003, 0.1);
}

/** A rubber band over a cigar box, wound once round a finger: it speaks at once, and its note leans up as it lets go. */
export function twang(r: Rng, hz: number): Buf {
  const out = seconds(0.34), k = r.range(0.997, 1.003);
  for (const [m, a, tau] of [[1, 0.8, 0.075], [2, 0.42, 0.05], [3, 0.3, 0.034], [4, 0.14, 0.024], [5, 0.12, 0.017]] as const) {
    addTone(out, 0, 0.32, (t) => k * hz * m * (1 + 0.09 * Math.exp(-t / 0.018)), (t) => a * hit(0.0012, tau)(t));
  }
  const n = new Noise(r);
  addNoise(out, n, 0, 0.02, () => 3200, 1, (t) => 0.3 * hit(0.0004, 0.003)(t));
  return finish(lowpass(warm(out, 1.2), 6500) as Buf, SR, 0.0004);
}

/** A bell for a counter, the size of a plum. */
export function ting(r: Rng, hz: number): Buf {
  const out = seconds(1), n = new Noise(r);
  const m = new Modes([[1, 0.26, 1], [1.004, 0.24, 0.6], [2.71, 0.1, 0.32], [5.1, 0.035, 0.2]].map(([f, tau, gain]) => ({ f: hz * f!, tau: tau!, gain: gain! })));
  for (let i = 0; i < out.length; i++) out[i] = m.tick(i < 200 ? n.tick() * hit(0.0002, 0.0006)(i / SR) : 0);
  return finish(lowpass(out, 9500) as Buf, SR, 0.0003, 0.1);
}
