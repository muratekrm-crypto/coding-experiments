import type { Rng } from '../../engine/rng.ts';
import { addTone, dB, finish, hit, Lp1, Modes, Noise, seconds, SR, Svf, TAU, VOICE_SR, warm, type Slow } from '../sfx/dsp.ts';

// Plucked things: the long-necked lute and the bass. Waveguides (Karplus and Strong, with a tuned loop), struck by a pick.

type Buf = Float32Array<ArrayBuffer>;

interface StringOf {
  hz: number;
  /** Seconds until the fundamental has fallen by 60 dB */
  t60: number;
  /** 0..1: how much faster the top dies than the bottom. Wire 0.1, gut 0.6. */
  damp: number;
  /** Where the pick hits, as a share of the string from the bridge. */
  pick: number;
  /** Corner of the pick's own low-pass: a hard thin pick 3000, a thumb 400. */
  corner: number;
  gain: number;
  /** Seconds */
  at?: number;
}

/** One string, added to `out`. In tune to a fraction of a cent: every delay in the loop is counted. */
export function pluck(out: Buf, noise: Noise, s: StringOf, sr = SR): void {
  const w = (TAU * s.hz) / sr, b = s.damp;
  const filterDelay = Math.atan2(b * Math.sin(w), 1 - b * Math.cos(w)) / w;
  const total = sr / s.hz - filterDelay;
  // The rest between whole samples goes to an all-pass, which bends time and leaves the treble alone.
  const size = Math.floor(total - 0.3), d = total - size, c = Math.sin((w * (1 - d)) / 2) / Math.sin((w * (1 + d)) / 2);
  // What the filter takes from the fundamental is given back, so that t60 means t60.
  const loss = (1 - b) / Math.sqrt(1 - 2 * b * Math.cos(w) + b * b);
  const g = Math.min(0.99995, 10 ** (-3 / (s.t60 * s.hz)) / loss);
  const line = new Float64Array(size);
  // A pick lifts the string and lets go: two kinks run off, one of them turned over at the bridge. That is the comb that says where it was hit.
  const lp = new Lp1(s.corner, sr), lp2 = new Lp1(s.corner * 4, sr), gap = Math.max(1, Math.round(size * s.pick));
  const kick = new Float64Array(size);
  for (let i = 0; i < size; i++) kick[i] = lp2.tick(lp.tick((i === 1 ? sr / 900 : 0) + (i < 60 ? 0.35 * noise.tick() : 0.012 * noise.tick())));
  for (let i = 0; i < size; i++) line[i] = kick[i]! - kick[(i - gap + size) % size]!;
  let mean = 0;
  for (const x of line) mean += x / size;
  for (let i = 0; i < size; i++) line[i]! -= mean;
  let at = 0, v = 0, x1 = 0, y1 = 0;
  for (let i = Math.round((s.at ?? 0) * sr); i < out.length; i++) {
    const x = line[at]!;
    out[i]! += x * s.gain;
    v = (1 - b) * x + b * v;
    const y = c * (v - y1) + x1;
    x1 = v;
    y1 = y;
    line[at] = y * g;
    if (++at === size) at = 0;
  }
}

export const SAZ_LOW = 146.83;
/** Notes that are really made; the others are these, played up to a semitone faster or slower. */
export const SAZ_STEP = 2;
export const SAZ_COUNT = 17;
export const sazHz = (i: number): number => SAZ_LOW * 2 ** ((i * SAZ_STEP) / 12);

/**
 * The saz: wire strings in pairs that never quite agree, a thin hard pick that also taps the wooden belly.
 * `hard` 0 is played over the neck, 1 is dug in near the bridge.
 */
export function* saz(r: Rng, hz: number, hard: number): Slow<Buf> {
  const long = Math.min(1.5, 1.5 * (330 / hz) ** 0.45), out = seconds(long), n = new Noise(r);
  // High strings are thin: their wire takes little from the treble per turn, but turns more often.
  const pick = r.range(0.17, 0.2) - 0.05 * hard, corner = 480 + 1250 * hard, t60 = 3.4 * (220 / hz) ** 0.5, damp = 0.15 * (220 / hz) ** 0.85;
  const drift = r.range(3.2, 5.2);
  const cent = (c: number): number => hz * 2 ** (c / 1200);
  pluck(out, n, { hz: cent(-drift / 2), t60, damp, pick, corner, gain: 1 });
  yield;
  // The pick needs a moment to get to the second string; a fifth of a turn, or the two would silence each other's lowest note.
  pluck(out, n, { hz: cent(drift / 2), t60: t60 * 0.8, damp: damp * 1.15, pick: pick * 1.07, corner: corner * 0.9, gain: 0.8, at: r.range(0.16, 0.22) / hz });
  yield;
  // The thick course has a thin one at its side, an octave up.
  if (hz < 250) pluck(out, n, { hz: 2 * cent(r.range(-2, 2)), t60: t60 * 0.6, damp, pick: pick * 2, corner, gain: 0.42, at: 0.0018 });
  yield;
  // The bowl answers at its own pitches; the tap of the pick on the wood comes a hair before the note.
  const bowl = [[238, 5, 0.5], [415, 6, 0.55], [690, 6, 0.35], [1180, 5, 0.3], [2450, 3, 0.35]].map(([f, q, g]) => ({ f: new Svf(f! * r.range(0.985, 1.015), q!), g: g! }));
  const lid = new Lp1(6200 + 3000 * hard);
  for (let i = 0; i < out.length; i++) {
    let y = 0.72 * out[i]!;
    for (const m of bowl) y += m.g * m.f.tick(out[i]!);
    out[i] = lid.tick(y);
  }
  yield;
  const wood = new Modes([{ f: 212, tau: 0.018, gain: 0.5 }, { f: 520, tau: 0.009, gain: 0.5 }, { f: 1650, tau: 0.003, gain: 0.7 }, { f: 3900, tau: 0.0018, gain: 0.8 }]);
  for (let i = 0; i < 0.06 * SR; i++) out[i]! += (0.1 + 0.16 * hard) * wood.tick(n.tick() * hit(0.0003, 0.0011)(i / SR));
  return finish(out, SR, 0.0003, 0.12);
}

export const BASS_LOW = 65.41;
export const BASS_STEP = 3;
export const BASS_COUNT = 7;
export const bassHz = (i: number): number => BASS_LOW * 2 ** ((i * BASS_STEP) / 12);

/**
 * An upright bass, plucked with two fingers. Built from its partials: a small speaker cannot say 73 Hz, so the second to sixth have to
 * tell the ear what note it is. They also bloom a moment after the finger leaves, which is the "mwah".
 */
export function* bass(r: Rng, hz: number): Slow<Buf> {
  const sr = VOICE_SR, out = seconds(1.25, sr), n = new Noise(r);
  const level = [1, 0.95, 0.72, 0.55, 0.36, 0.27, 0.17, 0.12, 0.08, 0.055, 0.04, 0.03];
  for (let k = 1; k <= level.length; k++) {
    // Gut is a little stiff, and the string starts a little sharp.
    const f = hz * k * Math.sqrt(1 + 0.00009 * k * k), tau = 0.62 / (1 + 0.42 * (k - 1)), g = level[k - 1]! * r.range(0.85, 1.15);
    const bloom = k > 2 ? 0.55 : 0.12;
    addTone(out, 0, 1.24, (t) => f * (1 + 0.011 * Math.exp(-t / 0.03)), (t) =>
      g * Math.min(1, t / (0.004 + 0.002 / k)) * Math.exp(-t / tau) * (1 - bloom * Math.exp(-t / 0.045)), { sr });
    if (k % 3 === 0) yield;
  }
  // Finger on gut, and the box.
  const box = new Modes([{ f: 98, tau: 0.05, gain: 0.5 }, { f: 196, tau: 0.025, gain: 0.4 }, { f: 640, tau: 0.007, gain: 0.45 }, { f: 1350, tau: 0.004, gain: 0.35 }], sr);
  for (let i = 0; i < 0.12 * sr; i++) out[i]! += 0.5 * box.tick(n.tick() * hit(0.001, 0.004)(i / sr));
  warm(out, 0.9);
  return finish(out, sr, 0.0008, 0.15);
}

/** A string gives up: the note jumps, buzzes and is gone. */
export function* snap(r: Rng): Slow<Buf> {
  const out = seconds(0.8), n = new Noise(r);
  pluck(out, n, { hz: 440, t60: 0.9, damp: 0.1, pick: 0.1, corner: 4000, gain: 1 });
  yield;
  // Read faster and slower: loose wire flapping round.
  const loose = seconds(0.75);
  let p = 0;
  for (let i = 0; i < loose.length; i++) {
    const t = i / SR;
    p += 1.9 * Math.exp(-t / 0.05) + 0.42 + 0.22 * Math.sin(TAU * 13 * t) * Math.exp(-t / 0.3);
    const j = p | 0;
    if (j + 1 >= out.length) break;
    loose[i] = (out[j]! + (out[j + 1]! - out[j]!) * (p - j)) * dB(-18 * t) * (1 - 0.6 * Math.exp(-t / 0.004));
  }
  return finish(loose);
}
