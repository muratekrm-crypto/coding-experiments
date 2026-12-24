import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, finish, glide, hit, hump, lowpass, Lp1, mixIn, Modes, Noise, seconds, semis, SR, Svf, TAU, VOICE_SR, warm, type Slow } from '../sfx/dsp.ts';
import { pluck } from './strings.ts';

// The big band of Act IV: brass, a zither on somebody's knees, and what each district has in its hands when somebody counts to nine.

type Buf = Float32Array<ArrayBuffer>;

export const HORNS_LOW = 207.65;
export const HORNS_STEP = 6;
export const HORNS_COUNT = 4;
export const hornsHz = (i: number): number => HORNS_LOW * 2 ** ((i * HORNS_STEP) / 12);

/** Three of the municipal brass on one note: it opens like a door, "baaa", and closes again by itself. */
export function* horns(r: Rng, i: number): Slow<Buf> {
  const sr = VOICE_SR, out = seconds(1.5, sr), n = new Noise(r), hz = hornsHz(i), lp = new Lp1(5200, sr);
  for (const [cent, late] of [[-7, 0], [2, 0.006], [8, 0.011]] as const) {
    const f = hz * 2 ** (cent / 1200), top = Math.min(16, Math.floor((sr * 0.42) / f)), start = Math.round(late * sr);
    let ph = r.next();
    const amp = new Float64Array(top);
    for (let j = start; j < out.length; j++) {
      const t = (j - start) / sr;
      ph += (f * (semis(-0.9 * Math.exp(-t / 0.022)) + 0.0035 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2))) / sr;
      if (ph >= 1) ph -= 1;
      if (((j - start) & 63) === 0) {
        // The louder, the brighter; that is all there is to brass.
        const loud = (t < 0.045 ? 0.12 + (0.88 * t) / 0.045 : 0.62 + 0.38 * Math.exp(-(t - 0.045) / 0.16)) * Math.exp(-t / 1.1), open = 1.2 + 5.2 * loud;
        for (let h = 0; h < top; h++) amp[h] = 0.4 * loud * Math.exp(-h / open);
      }
      let y = 0;
      for (let h = 0; h < top; h++) y += amp[h]! * Math.sin(TAU * (h + 1) * ph);
      out[j]! += y;
    }
    yield;
  }
  addNoise(out, n, 0, 0.05, () => hz * 3, 1, (t) => 0.12 * hit(0.004, 0.012)(t), { sr });
  for (let j = 0; j < out.length; j++) out[j] = lp.tick(out[j]!);
  return finish(warm(out, 1.2) as Buf, sr, 0.001, 0.2);
}

export const KANUN_LOW = 220;
export const KANUN_STEP = 3;
export const KANUN_COUNT = 11;
export const kanunHz = (i: number): number => KANUN_LOW * 2 ** ((i * KANUN_STEP) / 12);
/** Three strings for every note, a skin under the bridge, a ring with a plectrum: bright, quick and never alone. */
export function* kanun(r: Rng, i: number): Slow<Buf> {
  const hz = kanunHz(i), out = seconds(1), n = new Noise(r), skin = new Svf(720, 2.5), lid = new Lp1(7800);
  for (const cent of [-4, 1, 5]) {
    pluck(out, n, { hz: hz * 2 ** ((cent + r.range(-1, 1)) / 1200), t60: 1.5 * (440 / hz) ** 0.45, damp: 0.13 * (440 / hz) ** 0.4, pick: 0.11, corner: 2900, gain: 0.42, at: 0.0012 * (cent + 4) / 9 });
    yield;
  }
  for (let j = 0; j < out.length; j++) out[j] = lid.tick(0.85 * out[j]! + 0.5 * skin.tick(out[j]!));
  return finish(out, SR, 0.0003, 0.12);
}

// Pitched ornaments. The pitch each is made at is in `BELL_HZ`.

export const BELL_HZ = { glass: 1174.66, bowl: 587.33, anvil: 880, carriage: 1760, bing: 659.25, block: 587.33 } as const;
export type BellName = keyof typeof BELL_HZ;
const PARTIALS: Record<BellName, readonly (readonly [number, number, number])[]> = {
  glass: [[1, 0.8, 0.09], [2.32, 0.4, 0.05], [4.25, 0.18, 0.02]],
  bowl: [[1, 0.8, 0.42], [2.71, 0.45, 0.2], [5.15, 0.18, 0.08]],
  anvil: [[1, 0.6, 0.12], [2.43, 0.5, 0.1], [3.9, 0.4, 0.07], [6.1, 0.2, 0.04]],
  carriage: [[1, 0.8, 0.3], [2.76, 0.25, 0.12], [5.4, 0.1, 0.05]],
  bing: [[1, 0.8, 0.34], [2, 0.14, 0.2], [3.01, 0.1, 0.1]],
  block: [[1, 0.9, 0.035], [2.42, 0.35, 0.015]],
};
export function bell(r: Rng, name: BellName): Buf {
  const list = PARTIALS[name], f = BELL_HZ[name], out = seconds(Math.min(1.4, list[0]![2] * 5 + 0.1)), n = new Noise(r);
  for (const [m, g, tau] of list) addTone(out, 0, out.length / SR, () => f * m, (t) => g * hit(name === 'bing' ? 0.003 : 0.0006, tau)(t));
  addNoise(out, n, 0, 0.02, () => (name === 'block' ? 1400 : 4200), 1, (t) => 0.25 * hit(0.0004, 0.003)(t));
  return finish(out, SR, 0.0003, 0.06);
}

// What they beat time with

/** Two wooden spoons on a knee. */
export function spoon(r: Rng): Buf {
  const out = seconds(0.14), n = new Noise(r), k = r.range(0.94, 1.06), m = new Modes([{ f: 1150 * k, tau: 0.012, gain: 0.8 }, { f: 1980 * k, tau: 0.009, gain: 0.7 }, { f: 3400 * k, tau: 0.004, gain: 0.4 }]);
  for (let j = 0; j < out.length; j++) out[j] = m.tick(j < 50 || (j > 620 && j < 660) ? n.tick() * (j < 50 ? 1 : 0.35) : 0);
  return finish(out, SR, 0.0002, 0.02);
}
/** The goatskin that weddings are heard by. */
export function davul(r: Rng): Buf {
  const out = seconds(0.6), n = new Noise(r), k = r.range(0.98, 1.02);
  addTone(out, 0, 0.55, (t) => k * (62 + 60 * Math.exp(-t / 0.022)), (t) => hit(0.002, 0.15)(t), { h2: 0.5, h3: 0.25 });
  addNoise(out, n, 0, 0.08, (t) => glide(1600, 400, t / 0.03), 0.8, (t) => 0.5 * hit(0.0008, 0.014)(t), { kind: 'lp' });
  return finish(warm(out, 1.4) as Buf, SR, 0.0004, 0.1);
}
/** Two fingers, in a hall with a high ceiling; it was meant to be quiet. */
export function snapper(r: Rng): Buf {
  const out = seconds(0.16), n = new Noise(r), k = r.range(0.95, 1.05);
  addNoise(out, n, 0, 0.03, () => 2100 * k, 2.4, (t) => 0.9 * hit(0.0006, 0.005)(t));
  addNoise(out, n, 0.021, 0.08, () => 1700 * k, 2, (t) => 0.25 * hit(0.004, 0.018)(t));
  return finish(out, SR, 0.0004, 0.03);
}
/** A drop, somewhere in the steam. */
export function drip(r: Rng): Buf {
  const out = seconds(0.2), k = r.range(0.85, 1.2);
  for (const [at, g] of [[0, 0.9], [0.075, 0.3]] as const) addTone(out, at, 0.07, (t) => k * (720 + 6800 * t), (t) => g * hit(0.002, 0.014)(t), { h2: 0.15 });
  return finish(out, SR, 0.0005, 0.03);
}
/** A stand gets up and sits down. */
export function* stomp(r: Rng): Slow<Buf> {
  const out = seconds(0.45), n = new Noise(r);
  for (let j = 0; j < 14; j++) {
    const at = 0.028 * r.next() ** 1.3, f = r.range(85, 150);
    addTone(out, at, 0.25, (t) => f * (1 + 0.8 * Math.exp(-t / 0.01)), (t) => 0.22 * hit(0.0015, 0.045)(t), { h2: 0.3 });
    addNoise(out, n, at, 0.06, () => r.range(400, 1100), 0.9, (t) => 0.22 * hit(0.0008, 0.012)(t));
    if (j % 5 === 4) yield;
  }
  return finish(warm(out, 1.2) as Buf, SR, 0.0004, 0.06);
}
/** Steam, by the valve. */
export function hiss(r: Rng): Buf {
  const out = seconds(0.32), n = new Noise(r);
  addNoise(out, n, 0, 0.3, (t) => glide(5200, 3000, t / 0.3), 0.7, (t) => 0.7 * hump(0.012, 0.3, 0.22)(t));
  return finish(out, SR, 0.0006, 0.04);
}
/** One key of a typewriter that has seen governments. */
export function typing(r: Rng): Buf {
  const out = seconds(0.12), n = new Noise(r), k = r.range(0.92, 1.1), m = new Modes([{ f: 620 * k, tau: 0.008, gain: 0.8 }, { f: 1500 * k, tau: 0.006, gain: 0.7 }, { f: 3700 * k, tau: 0.003, gain: 0.5 }]);
  for (let j = 0; j < out.length; j++) out[j] = m.tick(j < 40 ? n.tick() : j > 1100 && j < 1130 ? 0.3 * n.tick() : 0);
  return finish(out, SR, 0.0002, 0.02);
}
/** A rubber stamp, for the band. */
export function thump(r: Rng): Buf {
  const out = seconds(0.3), n = new Noise(r), k = r.range(0.97, 1.03);
  addTone(out, 0, 0.25, (t) => k * (118 + 150 * Math.exp(-t / 0.01)), (t) => hit(0.001, 0.04)(t), { h2: 0.4 });
  addNoise(out, n, 0, 0.05, () => 1300, 1, (t) => 0.5 * hit(0.0006, 0.008)(t));
  return finish(warm(out, 1.2) as Buf, SR, 0.0003, 0.05);
}
/** Four suitcases with one good wheel between them. */
export function* wheels(r: Rng): Slow<Buf> {
  const out = seconds(0.2), n = new Noise(r), one = seconds(0.03);
  for (let j = 0; j < 5; j++) {
    one.fill(0);
    addNoise(one, n, 0, 0.02, () => r.range(1500, 2600), 1.6, (t) => 0.7 * hit(0.0005, 0.003)(t));
    mixIn(out, one, 0.026 * j, 1 - 0.13 * j);
  }
  yield;
  return finish(lowpass(out, 7000) as Buf, SR, 0.0003, 0.02);
}
