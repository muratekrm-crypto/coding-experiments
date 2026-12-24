import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, finish, glide, hit, lowpass, Lp1, Modes, Noise, seconds, SR, Svf, warm, type Slow } from '../sfx/dsp.ts';
import { tine, ting } from '../toybox.ts';
import { pluck } from './strings.ts';

// The band in the belly, Act III: a music box, a lute with rubber strings, a drum of felt; and in the bus in there one that would fit into a matchbox.

type Buf = Float32Array<ArrayBuffer>;

/** C above middle C: the music box begins where the big band's tune lies. */
export const COMB_LOW = 523.25;
export const COMB_STEP = 3;
export const COMB_COUNT = 11;
export const combHz = (i: number): number => COMB_LOW * 2 ** ((i * COMB_STEP) / 12);
export const comb = (r: Rng, i: number): Buf => tine(r, combHz(i));

/** For the one in the matchbox. */
export const PIN_LOW = 1396.9;
export const PIN_STEP = 3;
export const PIN_COUNT = 5;
export const pinHz = (i: number): number => PIN_LOW * 2 ** ((i * PIN_STEP) / 12);
export const pin = (r: Rng, i: number): Buf => tine(r, pinHz(i), 0.42);

export const UKE_LOW = 246.94;
export const UKE_STEP = 3;
export const UKE_COUNT = 10;
export const ukeHz = (i: number): number => UKE_LOW * 2 ** ((i * UKE_STEP) / 12);

/** A lute for a doll: strings of nylon, a belly like a walnut, played with the ball of a thumb. Round, dry, and over at once. */
export function* uke(r: Rng, hz: number): Slow<Buf> {
  const out = seconds(0.62), n = new Noise(r);
  pluck(out, n, { hz: hz * 2 ** (r.range(-1.5, 1.5) / 1200), t60: 0.95 * (330 / hz) ** 0.4, damp: 0.34 * (330 / hz) ** 0.8, pick: r.range(0.24, 0.3), corner: 900, gain: 1 });
  yield;
  const bowl = [[330, 5, 0.5], [640, 5, 0.55], [1250, 4, 0.4]].map(([f, q, g]) => ({ f: new Svf(f! * r.range(0.98, 1.02), q!), g: g! })), lid = new Lp1(5200);
  for (let i = 0; i < out.length; i++) {
    let y = 0.75 * out[i]!;
    for (const m of bowl) y += m.g * m.f.tick(out[i]!);
    out[i] = lid.tick(y);
  }
  yield;
  const thumb = new Modes([{ f: 260, tau: 0.012, gain: 0.5 }, { f: 700, tau: 0.007, gain: 0.45 }, { f: 2100, tau: 0.003, gain: 0.4 }, { f: 5200, tau: 0.0016, gain: 0.35 }]);
  for (let i = 0; i < 0.05 * SR; i++) out[i]! += 0.2 * thumb.tick(n.tick() * hit(0.0003, 0.001)(i / SR));
  return finish(out, SR, 0.0003, 0.08);
}

/** The long beat: a felt ball on a hat box. Deep for its size, and a wooden button on the ball says exactly when. */
export function pom(r: Rng): Buf {
  const out = seconds(0.55), n = new Noise(r), k = r.range(0.985, 1.015);
  addTone(out, 0, 0.5, (t) => k * (104 + 72 * Math.exp(-t / 0.014)), (t) => 0.95 * hit(0.0014, 0.12)(t), { h2: 0.4, h3: 0.15 });
  addTone(out, 0, 0.3, (t) => k * (262 + 50 * Math.exp(-t / 0.01)), (t) => 0.6 * hit(0.001, 0.055)(t), { h2: 0.25 });
  addTone(out, 0, 0.12, () => 540 * k, (t) => 0.3 * hit(0.0008, 0.024)(t));
  addNoise(out, n, 0, 0.05, (t) => glide(2600, 700, t / 0.02), 0.8, (t) => 0.4 * hit(0.0006, 0.009)(t), { kind: 'lp' });
  addNoise(out, n, 0, 0.02, () => 8200, 0.8, (t) => 0.42 * hit(0.0002, 0.0022)(t));
  return finish(warm(out, 1.35) as Buf, SR, 0.0003, 0.12);
}

/** Two fingers on the same box. `soft` is one finger. */
export function pat(r: Rng, soft: boolean): Buf {
  const out = seconds(0.16), n = new Noise(r), k = r.range(0.96, 1.04) * (soft ? 1.12 : 1);
  addTone(out, 0, 0.14, (t) => k * (330 + 90 * Math.exp(-t / 0.006)), (t) => 0.8 * hit(0.0008, soft ? 0.014 : 0.024)(t), { h2: 0.3 });
  addTone(out, 0, 0.08, () => 760 * k, (t) => 0.35 * hit(0.0006, 0.01)(t));
  addNoise(out, n, 0, 0.03, () => (soft ? 1500 : 2300), 0.9, (t) => 0.5 * hit(0.0004, 0.004)(t));
  return finish(lowpass(out, 6500) as Buf, SR, 0.0003);
}

/** The clockwork: one tooth of a small brass wheel. */
export function cog(r: Rng): Buf {
  const out = seconds(0.07), n = new Noise(r), k = r.range(0.95, 1.06);
  const m = new Modes([{ f: 1750 * k, tau: 0.006, gain: 0.7 }, { f: 3300 * k, tau: 0.004, gain: 0.6 }, { f: 5900 * k, tau: 0.002, gain: 0.4 }]);
  for (let i = 0; i < out.length; i++) out[i] = m.tick(i < 90 ? n.tick() * hit(0.0002, 0.0006)(i / SR) : 0);
  return finish(out, SR, 0.0003, 0.01);
}

/** The first beat, where they breathe in: a bell on a cat's collar, on the fifth of the key. */
export const jingle = (r: Rng): Buf => ting(r, 3139.5 / 1.5);

/** The drum of the one in the matchbox: a pea falls on it. */
export function pea(r: Rng): Buf {
  const out = seconds(0.14), n = new Noise(r), k = r.range(0.97, 1.03);
  addTone(out, 0, 0.13, (t) => k * (410 + 240 * Math.exp(-t / 0.006)), (t) => 0.9 * hit(0.0008, 0.026)(t), { h2: 0.3 });
  addNoise(out, n, 0, 0.02, () => 7600, 0.8, (t) => 0.35 * hit(0.0002, 0.002)(t));
  return finish(out, SR, 0.0003);
}
