import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, clamp, finish, hit, lerp, Modes, Noise, PIECE, seconds, SR, Svf, TAU, warm, type Mode, type Slow } from '../sfx/dsp.ts';

// Skins, jingles and hands.

type Buf = Float32Array<ArrayBuffer>;

/** Goblet drum, open hand near the middle: the whole belly speaks. */
export function dum(r: Rng): Buf {
  const out = seconds(0.62), n = new Noise(r), k = r.range(0.985, 1.015);
  addTone(out, 0, 0.6, (t) => k * (84 + 46 * Math.exp(-t / 0.014)), (t) => hit(0.0016, 0.13)(t), { h2: 0.34, h3: 0.16 });
  // The skin's own rings, much shorter than the air's.
  addTone(out, 0, 0.3, (t) => k * (187 + 30 * Math.exp(-t / 0.012)), (t) => 0.42 * hit(0.001, 0.05)(t), { h2: 0.2 });
  addTone(out, 0, 0.2, () => 322 * k, (t) => 0.24 * hit(0.0008, 0.028)(t));
  addNoise(out, n, 0, 0.05, () => 1500, 0.7, (t) => 0.55 * hit(0.0006, 0.006)(t), { kind: 'lp' });
  return finish(warm(out, 1.5) as Buf, SR, 0.0004);
}

const RIM: readonly Mode[] = [
  { f: 382, tau: 0.045, gain: 0.55 }, { f: 611, tau: 0.03, gain: 0.5 }, { f: 868, tau: 0.026, gain: 0.45 }, { f: 1290, tau: 0.02, gain: 0.5 },
  { f: 2140, tau: 0.013, gain: 0.7 }, { f: 3180, tau: 0.01, gain: 0.75 }, { f: 4630, tau: 0.007, gain: 0.6 }, { f: 6400, tau: 0.005, gain: 0.4 },
];

/** At the rim. `soft` is the other hand's ring finger ("ka"): darker, and it never quite hits the same spot. */
export function tek(r: Rng, soft: boolean): Buf {
  const out = seconds(0.26), n = new Noise(r), k = r.range(0.97, 1.03) * (soft ? 0.94 : 1);
  const skin = new Modes(RIM.map((m, i) => ({ f: m.f * k * r.range(0.985, 1.015), tau: m.tau * (soft ? 0.8 : 1), gain: m.gain * r.range(0.75, 1.2) * (soft ? 0.8 ** i : 1) })));
  const knock = hit(0.0003, soft ? 0.0013 : 0.0008);
  for (let i = 0; i < out.length; i++) out[i] = skin.tick(i < 700 ? n.tick() * knock(i / SR) : 0);
  addNoise(out, n, 0, 0.03, () => (soft ? 1700 : 3400), 0.8, (t) => (soft ? 0.12 : 0.22) * hit(0.0005, 0.004)(t));
  return finish(out, SR, 0.0003);
}

/** Flat hand that stays on the skin. */
export function slap(r: Rng): Buf {
  const out = seconds(0.18), n = new Noise(r), k = r.range(0.95, 1.05);
  addNoise(out, n, 0, 0.1, () => 1250 * k, 1.1, (t) => hit(0.0006, 0.013)(t));
  addNoise(out, n, 0, 0.05, () => 3300 * k, 1, (t) => 0.5 * hit(0.0005, 0.006)(t));
  addTone(out, 0, 0.12, (t) => k * (150 + 90 * Math.exp(-t / 0.01)), (t) => 0.6 * hit(0.001, 0.022)(t));
  return finish(warm(out, 1.3) as Buf, SR, 0.0004);
}

/**
 * Tambourine. Little plates of tin that knock together: each knock is a cloud of a dozen high rings that share no note.
 * `rate`: knocks per second over time; 0 = none.
 */
function* jingle(r: Rng, dur: number, rate: (t: number) => number, amp: (t: number) => number, frame: number): Slow<Buf> {
  const out = seconds(dur), n = new Noise(r);
  const plates = Array.from({ length: 5 }, () => {
    const f = r.range(3300, 4700);
    return new Modes([1, 1.47, 1.83, 2.09, 2.56].map((m) => ({ f: f * m * r.range(0.97, 1.03), tau: r.range(0.018, 0.04) / m ** 0.5, gain: r.range(0.4, 1) })));
  });
  let y = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    y = 0;
    for (let k = 0; k < plates.length; k++) y += plates[k]!.tick(r.next() < rate(t) / SR ? (0.5 + r.next()) * amp(t) * 5 : 0);
    out[i] = y;
    if ((i & PIECE) === PIECE) yield;
  }
  if (frame > 0) {
    addTone(out, 0, 0.1, () => 410, (t) => frame * 0.7 * hit(0.0007, 0.014)(t), { h2: 0.5 });
    addNoise(out, n, 0, 0.03, () => 1500, 0.9, (t) => frame * 0.8 * hit(0.0005, 0.005)(t));
  }
  yield;
  const thin = new Svf(900, 0.7);
  for (let i = 0; i < out.length; i++) {
    thin.tick(out[i]!);
    out[i] = 0.7 * thin.hp + 0.3 * out[i]!;
  }
  return finish(out, SR, 0.0004);
}

export const tap = (r: Rng): Slow<Buf> => jingle(r, 0.2, (t) => 1600 * Math.exp(-t / 0.011) + 60 * Math.exp(-t / 0.05), (t) => Math.exp(-t / 0.05), 0.8);
/** To and fro, once. */
export const shake = (r: Rng): Slow<Buf> => jingle(r, 0.17, (t) => 900 * Math.exp(-(((t - 0.016) / 0.012) ** 2)) + 90 * Math.exp(-t / 0.05), () => 0.8, 0);
/** Struck and held up, still shivering: the long beat. */
export const shiver = (r: Rng): Slow<Buf> =>
  jingle(r, 0.85, (t) => 2200 * Math.exp(-t / 0.01) + 330 * (0.5 + 0.5 * Math.sin(TAU * 17 * t)) ** 2 * Math.exp(-t / 0.3), (t) => 0.5 + 0.5 * Math.exp(-t / 0.05), 1);
/** Falls on the road and rolls on its rim, faster and faster, flat. */
export function drop(r: Rng): Slow<Buf> {
  const knocks: number[] = [];
  for (let t = 0, gap = 0.19; t < 1.35; t += gap, gap = Math.max(0.03, gap * 0.86)) knocks.push(t);
  return jingle(r, 1.55, (t) => {
    let x = 0;
    for (const k of knocks) if (t >= k && t < k + 0.05) x += 1500 * Math.exp(-(t - k) / 0.008);
    return x;
  }, (t) => lerp(1, 0.35, clamp(t / 1.3)), 1);
}

/** Four pairs of hands that mean the same moment. */
export function clap(r: Rng): Buf {
  const out = seconds(0.3), n = new Noise(r);
  for (let k = 0; k < 4; k++) {
    const at = k === 0 ? 0 : r.range(0.001, 0.017), f = r.range(880, 1700), g = k === 0 ? 1 : r.range(0.5, 0.9);
    // Cupped hands: the air between them pops, the skin smacks.
    addNoise(out, n, at, 0.06, () => f, 2.2, (t) => g * hit(0.0005, 0.007)(t));
    addNoise(out, n, at, 0.03, () => f * 2.7, 1, (t) => 0.4 * g * hit(0.0004, 0.003)(t));
  }
  addNoise(out, n, 0.012, 0.25, () => 1300, 0.8, (t) => 0.1 * hit(0.006, 0.045)(t));
  return finish(warm(out, 1.2) as Buf, SR, 0.0004);
}
