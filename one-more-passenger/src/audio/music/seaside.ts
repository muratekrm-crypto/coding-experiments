import type { Rng } from '../../engine/rng.ts';
import { addNoise, addTone, clamp, finish, glide, hit, hump, lerp, lowpass, Lp1, Modes, Noise, PIECE, seconds, semis, smooth, SR, Svf, TAU, VOICE_SR, Wander, warm, type Slow } from '../sfx/dsp.ts';
import { pluck } from './strings.ts';

// What the band finds at the seaside in Act II: an accordion that leads, a mandolin, a tuba with a belly, a metal drum, and the sea itself.

type Buf = Float32Array<ArrayBuffer>;

/** The note the accordion loop is made at. */
export const BOX_HZ = 440;

/**
 * The accordion when it has the tune, as a loop: three reeds to a key, one of them sharp and one flat, which is what makes it sob, and
 * a small one an octave up for the sun on the water. Brighter than `reed`, which only holds chords.
 */
export function* musette(r: Rng): Slow<Buf> {
  const len = 2, out = seconds(len);
  // Whole numbers of turns in the loop, so that it has no seam.
  const reeds = [{ f: 440, g: 1 }, { f: 443, g: 0.8 }, { f: 437.5, g: 0.7 }, { f: 881, g: 0.3 }];
  for (const v of reeds) {
    const top = Math.floor(5600 / v.f);
    for (let k = 1; k <= top; k++) {
      const f = v.f * k;
      const g = (v.g * 0.42 * (1 + 1.1 * Math.exp(-(((f - 1150) / 520) ** 2)) + 0.7 * Math.exp(-(((f - 2700) / 800) ** 2)))) / k ** 0.62 / (1 + (f / 4300) ** 2) * r.range(0.8, 1.2);
      const ph = r.next() * TAU, w = (TAU * f) / SR, c = 2 * Math.cos(w);
      let a = Math.sin(ph - w), b = Math.sin(ph);
      for (let i = 0; i < out.length; i++) {
        out[i]! += g * b;
        const x = c * b - a;
        a = b;
        b = x;
      }
      if (k % 2 === 0) yield;
    }
  }
  return out;
}

export const MANDOLIN_LOW = 196;
export const MANDOLIN_STEP = 3;
export const MANDOLIN_COUNT = 11;
export const mandolinHz = (i: number): number => MANDOLIN_LOW * 2 ** ((i * MANDOLIN_STEP) / 12);

/** Short thin wire in pairs over a small round belly: hardly any bottom, a quick bright start, and soon gone. Made to be trembled. */
export function* mandolin(r: Rng, hz: number): Slow<Buf> {
  const out = seconds(Math.min(0.9, 0.9 * (440 / hz) ** 0.35)), n = new Noise(r);
  const t60 = 1.7 * (440 / hz) ** 0.5, damp = 0.11 * (440 / hz) ** 0.8, pick = r.range(0.11, 0.14), drift = r.range(4, 6.5);
  const cent = (c: number): number => hz * 2 ** (c / 1200);
  pluck(out, n, { hz: cent(-drift / 2), t60, damp, pick, corner: 2900, gain: 1 });
  yield;
  pluck(out, n, { hz: cent(drift / 2), t60: t60 * 0.85, damp: damp * 1.1, pick: pick * 1.08, corner: 2500, gain: 0.85, at: r.range(0.17, 0.23) / hz });
  yield;
  const bowl = [[410, 4, 0.5], [890, 5, 0.6], [1750, 4, 0.5], [3300, 3, 0.45]].map(([f, q, g]) => ({ f: new Svf(f! * r.range(0.98, 1.02), q!), g: g! }));
  const lid = new Lp1(8500);
  for (let i = 0; i < out.length; i++) {
    let y = 0.6 * out[i]!;
    for (const m of bowl) y += m.g * m.f.tick(out[i]!);
    out[i] = lid.tick(y);
  }
  return finish(out, SR, 0.0003, 0.08);
}

export const TUBA_LOW = 65.41;
export const TUBA_STEP = 3;
export const TUBA_COUNT = 8;
export const tubaHz = (i: number): number => TUBA_LOW * 2 ** ((i * TUBA_STEP) / 12);

/** Lips the size of a fist at the end of four metres of pipe. The first six partials say the note, so that a laptop can hear it too. */
export function* tuba(r: Rng, hz: number): Slow<Buf> {
  const sr = VOICE_SR, dur = 1.5, out = seconds(dur, sr), n = new Noise(r), w = new Wander(n, 4, sr);
  const a = new Svf(230, 1.1, sr), b = new Svf(520, 1.5, sr), c = new Svf(980, 1.6, sr), lp = new Lp1(2600, sr);
  const k = 7 * (98 / hz) ** 0.3;
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    // The lips need a moment to find the note, and arrive from below.
    ph += (hz * semis(-1.1 * Math.exp(-t / 0.014) + 0.07 * w.tick())) / sr;
    if (ph >= 1) ph -= 1;
    const loud = smooth(0, 0.012, t) * (0.55 + 0.45 * Math.exp(-t / 0.22)) * (1 - smooth(dur - 0.3, dur, t));
    // Louder is brighter, as in all brass.
    const x = (Math.exp(k * (0.6 + 0.9 * Math.exp(-t / 0.09)) * (Math.cos(TAU * ph) - 1)) - 0.17) * (1 + 0.05 * n.tick()) + 0.5 * n.tick() * hit(0.002, 0.012)(t);
    out[i] = lp.tick(0.9 * a.tick(x) + 0.75 * b.tick(x) + 0.35 * c.tick(x) + 0.35 * x) * loud;
    if ((i & PIECE) === PIECE) yield;
  }
  warm(out, 1.2);
  return finish(out, sr, 0.0008, 0.1);
}

/** The two notes that belches are made at. */
const BELCH = [87.31, 130.81] as const;
export const BELCH_COUNT = 6;
export const belchHz = (i: number): number => BELCH[i % 2]!;

/**
 * The same tuba after lunch. It hits the note, holds it for as long as manners last, then lips and cheeks go slack: the tone breaks into
 * a flutter, opens like a mouth and slides off. In tune at the start, or it would only be a noise.
 */
export function* belch(r: Rng, i: number): Slow<Buf> {
  const sr = VOICE_SR, hz = belchHz(i), dur = r.range(0.8, 1.05), out = seconds(dur + 0.05, sr), n = new Noise(r), w = new Wander(n, 7, sr);
  const a = new Svf(300, 2.4, sr), b = new Svf(760, 3, sr), c = new Svf(1900, 2.5, sr), lp = new Lp1(3000, sr);
  const slack = r.range(0.16, 0.24), sag = r.range(3.5, 6), f0 = r.range(24, 29), f1 = r.range(13, 17), open = r.range(0.35, 0.55);
  let ph = 0, flap = 0, level = 1;
  for (let j = 0; j < out.length; j++) {
    const t = j / sr, x = clamp((t - slack) / (dur - slack));
    ph += (hz * semis(-1.3 * Math.exp(-t / 0.016) - sag * x ** 1.6 + 0.35 * x * w.tick())) / sr;
    if (ph >= 1) ph -= 1;
    flap += lerp(f0, f1, x) / sr;
    if (flap >= 1) (flap -= 1), (level = 1 + 0.3 * n.tick());
    const deep = smooth(0, 0.12, x) * 0.85, gate = 1 - deep + deep * level * (smooth(0, 0.15, flap) * (1 - flap) ** 0.7 * 1.6);
    if ((j & 31) === 0) {
      // "Bwaaorp".
      const m = Math.sin(Math.PI * clamp(x / (2 * open))) ;
      a.set(lerp(290, 620, m), 2.4);
      b.set(lerp(700, 1150, m), 3);
    }
    const v = (Math.exp(6 * (Math.cos(TAU * ph) - 1)) - 0.17 + 0.16 * n.tick() * (0.2 + x)) * gate;
    out[j] = lp.tick(1.1 * a.tick(v) + 0.7 * b.tick(v) + 0.25 * c.tick(v) + 0.35 * v) * smooth(0, 0.01, t) * (1 - smooth(dur - 0.12, dur, t));
    if ((j & PIECE) === PIECE) yield;
  }
  warm(out, 1.7);
  return finish(out, sr, 0.0008, 0.04);
}

/** A cast metal goblet drum. The other hand goes down its throat after the stroke, and the note swells upwards: a belly being pressed. */
export function doum(r: Rng): Buf {
  const out = seconds(0.75), n = new Noise(r), k = r.range(0.985, 1.015), bend = r.range(0.16, 0.24);
  addTone(out, 0, 0.72, (t) => k * (76 * (1 + bend * smooth(0.05, 0.26, t)) + 62 * Math.exp(-t / 0.012)), (t) => 0.85 * hit(0.0014, 0.17)(t), { h2: 0.45, h3: 0.25 });
  // Metal gives the skin a voice of its own, a good octave above: that is the part of the "dum" which a small loudspeaker has.
  addTone(out, 0, 0.4, (t) => k * (232 * (1 + 0.6 * bend * smooth(0.05, 0.26, t)) + 60 * Math.exp(-t / 0.01)), (t) => 0.75 * hit(0.001, 0.07)(t), { h2: 0.3 });
  addTone(out, 0, 0.2, () => 418 * k, (t) => 0.35 * hit(0.0008, 0.035)(t));
  addNoise(out, n, 0, 0.05, () => 4200, 0.7, (t) => 0.6 * hit(0.0004, 0.006)(t), { kind: 'lp' });
  return finish(warm(out, 1.6) as Buf, SR, 0.0004, 0.15);
}

/** Its rim: metal under the skin, so it rings where the wooden one knocks. `soft` is the ring finger of the other hand. */
export function rim(r: Rng, soft: boolean): Buf {
  const out = seconds(0.3), n = new Noise(r), k = r.range(0.975, 1.025) * (soft ? 0.93 : 1);
  const list = [[455, 0.05, 0.5], [742, 0.045, 0.6], [1090, 0.04, 0.5], [1630, 0.036, 0.6], [2480, 0.03, 0.7], [3720, 0.022, 0.6], [5300, 0.013, 0.4], [7200, 0.008, 0.25]] as const;
  const skin = new Modes(list.map(([f, tau, gain], i) => ({ f: f * k * r.range(0.988, 1.012), tau: tau * (soft ? 0.6 : 1), gain: gain * r.range(0.8, 1.2) * (soft ? 0.78 ** i : 1) })));
  const knock = hit(0.0002, soft ? 0.0011 : 0.0006);
  for (let i = 0; i < out.length; i++) out[i] = skin.tick(i < 600 ? n.tick() * knock(i / SR) : 0);
  addNoise(out, n, 0, 0.02, () => (soft ? 1900 : 3900), 0.8, (t) => (soft ? 0.1 : 0.2) * hit(0.0004, 0.003)(t));
  return finish(out, SR, 0.0003);
}

/** Two little brass plates on finger and thumb: "ting". It hangs in the air above everything, and says: breathe in. On G, which every chord of the act can bear. */
export function* zil(r: Rng): Slow<Buf> {
  const out = seconds(1.1), f = 3139.5 * r.range(0.998, 1.002), n = new Noise(r);
  const plates = [1, 1.011, 1.508, 2.07, 2.74, 3.31].map((m, i) => ({ f: f * m * r.range(0.998, 1.002), tau: 0.2 / m ** 0.8, gain: [1, 0.75, 0.55, 0.5, 0.3, 0.16][i]! }));
  const m = new Modes(plates);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    // They meet twice, a hair apart.
    out[i] = m.tick(n.tick() * (hit(0.0002, 0.0007)(t) + (t > 0.011 ? 0.4 * hit(0.0002, 0.0007)(t - 0.011) : 0)));
    if ((i & PIECE) === PIECE) yield;
  }
  return finish(lowpass(out, 9500) as Buf, SR, 0.0003, 0.1);
}

/** Somewhere over the pier: three or four cries that jump up and fall over, each a little less convinced. */
export function* gull(r: Rng, i: number): Slow<Buf> {
  const sr = VOICE_SR, calls = 3 + (i % 2), out = seconds(0.5 * calls + 0.5, sr), n = new Noise(r), w = new Wander(n, 14, sr);
  let t0 = 0.004;
  for (let k = 0; k < calls; k++) {
    const d = r.range(0.24, 0.32) * (k === 0 ? 1.45 : 1), top = r.range(1500, 1700) * (1 - 0.05 * k), g = 1 - 0.18 * k;
    // The throat is not in order: a second tone rubs against the first.
    addTone(out, t0, d, (t) => (t < d * 0.22 ? glide(top * 0.62, top, t / (d * 0.22)) : glide(top, top * 0.56, ((t / d - 0.22) / 0.78) ** 1.4)) * (1 + 0.02 * w.tick()),
      (t) => 0.55 * g * hump(0.02, d, d * 0.45)(t) * (0.75 + 0.25 * Math.sin(TAU * 71 * t)), { h2: 0.55, h3: 0.35, sr });
    t0 += d + r.range(0.1, 0.17);
    yield;
  }
  // Far away over water: no edges left, and a second one from the wall of the ferry house.
  lowpass(out, 3000, sr);
  for (let j = out.length - 1; j >= 5000; j--) out[j]! += 0.24 * out[j - 5000]!;
  return finish(out, sr, 0.002, 0.12);
}

/** The note the ferry says: C, the tonic of the act, and the fifth over it. */
export const FERRY_HZ = 130.81;

/** The ferry leaves without you. Two old steam reeds, from the other side of the bay. */
export function* ferry(r: Rng): Slow<Buf> {
  const sr = VOICE_SR, dur = 2.1, out = seconds(dur + 0.7, sr), n = new Noise(r), w = new Wander(n, 3, sr);
  for (const [f, g] of [[FERRY_HZ, 1], [FERRY_HZ * 1.4983, 0.75]] as const) {
    for (let k = 1; k <= 12; k++) {
      const level = (g * (1 + 1.2 * Math.exp(-(((f * k - 420) / 260) ** 2)))) / k ** 0.9 * r.range(0.8, 1.15);
      addTone(out, 0, dur, (t) => f * k * semis(-0.7 * Math.exp(-t / 0.07) - 0.9 * smooth(dur - 0.25, dur, t)) * (1 + 0.0015 * w.tick()),
        (t) => 0.2 * level * hump(0.09, dur, 0.4)(t), { sr });
      if (k % 4 === 0) yield;
    }
  }
  for (let j = 0; j < out.length; j++) out[j] = Math.tanh(1.3 * out[j]!);
  lowpass(out, 1500, sr);
  // The hills say it again.
  for (let j = out.length - 1; j >= 9100; j--) out[j]! += 0.3 * out[j - 9100]!;
  return finish(out, sr, 0.003, 0.25);
}
