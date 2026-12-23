import type { Rng } from '../../engine/rng.ts';
import { clamp, Noise, Svf, TAU, VOICE_SR as SR, Wander } from './dsp.ts';

// A small talking machine: vocal cords (a pulse train), a throat (five resonances in a row), and hiss for consonants.

export interface Speaker {
  /** Speaking pitch in Hz. */
  f0: number;
  /** Length of the throat: 1 = grown man; above 1 = shorter, so every formant lies higher. */
  tract: number;
  /** 0..1 each */
  breath: number;
  rough: number;
  tremor: number;
  tense: number;
}

export const SPEAKERS = {
  dede: { f0: 122, tract: 0.98, breath: 0.35, rough: 0.55, tremor: 0.6, tense: 0.35 },
  usta: { f0: 90, tract: 0.9, breath: 0.12, rough: 0.35, tremor: 0, tense: 0.45 },
  abi: { f0: 126, tract: 1.01, breath: 0.12, rough: 0.12, tremor: 0, tense: 0.45 },
  genc: { f0: 158, tract: 1.05, breath: 0.18, rough: 0.1, tremor: 0, tense: 0.4 },
  abla: { f0: 212, tract: 1.16, breath: 0.25, rough: 0.05, tremor: 0, tense: 0.35 },
  teyze: { f0: 188, tract: 1.11, breath: 0.12, rough: 0.28, tremor: 0.1, tense: 0.75 },
  nine: { f0: 226, tract: 1.13, breath: 0.35, rough: 0.5, tremor: 0.75, tense: 0.4 },
  cocuk: { f0: 318, tract: 1.33, breath: 0.22, rough: 0.05, tremor: 0, tense: 0.4 },
} as const satisfies Record<string, Speaker>;
export type SpeakerId = keyof typeof SPEAKERS;
export const SPEAKER_IDS = Object.keys(SPEAKERS) as SpeakerId[];

interface Phone {
  /** The first three formants of a grown man, in Hz. */
  f: readonly [number, number, number];
  /** Vocal cords, breath through the throat, hiss at the teeth. */
  v: number;
  h?: number;
  s?: number;
  /** Hiss: centre in Hz and sharpness. */
  at?: number;
  q?: number;
  /** Closed for this part of its length, then it bursts open. */
  stop?: number;
  /** Through the nose. */
  nose?: boolean;
}

export const PHONES = {
  a: { f: [730, 1240, 2550], v: 1 },
  e: { f: [540, 1780, 2520], v: 1 },
  ı: { f: [390, 1400, 2350], v: 0.95 },
  i: { f: [290, 2230, 2960], v: 0.95 },
  o: { f: [480, 860, 2450], v: 1 },
  ö: { f: [440, 1500, 2260], v: 1 },
  u: { f: [320, 780, 2300], v: 0.95 },
  ü: { f: [290, 1760, 2220], v: 0.95 },
  ə: { f: [510, 1400, 2450], v: 0.8 },
  m: { f: [270, 1000, 2200], v: 0.5, nose: true },
  n: { f: [280, 1500, 2500], v: 0.5, nose: true },
  b: { f: [230, 800, 2200], v: 0.2, s: 0.25, at: 900, q: 1.2, stop: 0.86 },
  d: { f: [240, 1700, 2600], v: 0.2, s: 0.25, at: 3200, q: 1.5, stop: 0.86 },
  g: { f: [240, 1900, 2400], v: 0.2, s: 0.25, at: 1800, q: 2, stop: 0.84 },
  p: { f: [300, 800, 2200], v: 0, h: 0.3, s: 0.35, at: 900, q: 1, stop: 0.68 },
  t: { f: [320, 1700, 2600], v: 0, h: 0.3, s: 0.4, at: 3600, q: 1.4, stop: 0.68 },
  k: { f: [320, 1900, 2400], v: 0, h: 0.35, s: 0.4, at: 1900, q: 2, stop: 0.66 },
  c: { f: [260, 1900, 2600], v: 0.25, s: 0.3, at: 2900, q: 1.6, stop: 0.55 },
  s: { f: [320, 1650, 2600], v: 0, s: 0.22, at: 5600, q: 1.4 },
  ş: { f: [320, 1750, 2500], v: 0, s: 0.3, at: 2900, q: 1.5 },
  f: { f: [330, 900, 2300], v: 0, h: 0.22, s: 0.16, at: 1700, q: 0.7 },
  h: { f: [560, 1450, 2500], v: 0.05, h: 0.55 },
  y: { f: [280, 2150, 2900], v: 0.75 },
  l: { f: [350, 1250, 2700], v: 0.65 },
  r: { f: [420, 1450, 1900], v: 0.4 },
  v: { f: [300, 850, 2250], v: 0.6 },
  /** Silence, with the cords shut. */
  _: { f: [500, 1400, 2450], v: 0 },
} as const satisfies Record<string, Phone>;
export type PhoneId = keyof typeof PHONES;

export interface Seg {
  ph: PhoneId;
  /** Seconds */
  d: number;
  /** Loudness, default 1 */
  a?: number;
}
/** Points of [seconds, semitones above the speaker's own pitch], joined by smooth curves. */
export type Contour = readonly (readonly [number, number])[];

export interface Manner {
  /** 0 = mumbling, 1 = shouting: brighter, opener, tighter. */
  effort?: number;
  /** Adds to the speaker's own. */
  breath?: number;
  rough?: number;
  /** Vibrato depth in semitones, at 5.6 Hz. */
  vibrato?: number;
  /** Seconds the throat needs to reach a new shape; smaller is snappier. */
  lag?: number;
}

export function speak(rng: Rng, who: Speaker, segs: readonly Seg[], pitch: Contour, how: Manner = {}): Float32Array<ArrayBuffer> {
  const { effort = 0.4, vibrato = 0, lag = 0.013 } = how;
  const breath = clamp(who.breath + (how.breath ?? 0));
  const rough = clamp(who.rough + (how.rough ?? 0));
  const tense = clamp(who.tense * 0.5 + effort * 0.6);
  const noise = new Noise(rng);
  const flutter = new Wander(noise, 7, SR / CTRL);
  const total = segs.reduce((t, s) => t + s.d, 0);
  const out = new Float32Array(Math.ceil((total + 0.06) * SR));

  // Throat: five resonators in a row. Two values of memory each.
  const freq = new Float64Array([500, 1400, 2450, 3450, 4400]);
  const band = new Float64Array([80, 100, 150, 260, 340]);
  const A = new Float64Array(5), B = new Float64Array(5), C = new Float64Array(5), z1 = new Float64Array(5), z2 = new Float64Array(5);
  const hiss = new Svf(3000, 1, SR);
  const open = clamp(0.72 - 0.3 * tense + 0.1 * breath, 0.35, 0.85);
  const tiltC = 1 - Math.exp((-TAU * (1900 + 6500 * tense)) / SR);
  let tilt = 0, tilt2 = 0;

  let phase = 0, wobble = 1, strength = 1, odd = false;
  let av = 0, ah = 0, as = 0;
  let seg = 0, segT = 0;
  let first = true;

  for (let i = 0; i < out.length; ) {
    const t = i / SR;
    while (seg < segs.length && t >= segT + segs[seg]!.d) segT += segs[seg++]!.d;
    const s = segs[seg];
    const p: Phone = s ? PHONES[s.ph] : PHONES._;
    const loud = s?.a ?? 1;
    let tv = p.v * loud, th = (p.h ?? 0) * loud, ts = (p.s ?? 0) * loud;
    if (s && p.stop !== undefined) {
      const x = (t - segT) / s.d;
      if (x < p.stop) (th = 0), (ts = 0);
      else if (t - segT - p.stop * s.d > 0.012) ts *= 0.3;
    }
    if (!s) tv = th = ts = 0;
    // The next sound's shape is taken early, as a real tongue does; the last one is kept to the end.
    const next = segs[seg + 1];
    const early = s && next && (s.ph === '_' || segT + s.d - t < lag * 1.2);
    const shape: Phone = early ? PHONES[next.ph] : s ? p : PHONES[segs[segs.length - 1]!.ph];
    const k = first ? 1 : 1 - Math.exp(-CTRL / SR / lag);
    for (let j = 0; j < 3; j++) {
      let f = shape.f[j]! * who.tract;
      if (j === 0) f *= 1 + 0.16 * effort;
      freq[j]! += (f - freq[j]!) * k;
    }
    if (first) (freq[3]! *= who.tract), (freq[4]! *= who.tract);
    first = false;
    const f0 = who.f0 * 2 ** ((at(pitch, t) + flutter.tick() * 0.35 + vibrato * Math.sin(TAU * 5.6 * t) * clamp(t * 4) +
      who.tremor * 0.7 * Math.sin(TAU * 6.3 * t + 1)) / 12);
    // High voices would miss their own first formant: open the mouth to meet the pitch, as singers do.
    const f1 = Math.max(freq[0]!, f0 * 1.02);
    for (let j = 0; j < 5; j++) {
      const f = j === 0 ? f1 : freq[j]!;
      let bw = band[j]! * (1 + breath * 0.5) * (p.nose ? 1.9 : 1);
      if (j === 0) bw = Math.max(bw, f0 * 0.28);
      const r = Math.exp((-Math.PI * bw) / SR);
      C[j] = -r * r;
      B[j] = 2 * r * Math.cos((TAU * f) / SR);
      A[j] = 1 - B[j]! - C[j]!;
    }
    if (p.at) hiss.set(p.at * (0.75 + 0.25 * who.tract), p.q ?? 1);
    const inc = f0 / SR;
    // Loudness moves a little every sample.
    const quick = tv < av ? 0.0055 : 0.0035;
    const kv = 1 - Math.exp(-1 / SR / quick), ks = 1 - Math.exp(-1 / SR / 0.0025);

    for (let c = 0; c < CTRL && i < out.length; c++, i++) {
      av += (tv - av) * kv;
      ah += (th - ah) * kv;
      as += (ts - as) * ks;
      phase += inc * wobble;
      if (phase >= 1) {
        phase -= 1;
        odd = !odd;
        wobble = 1 + noise.tick() * (0.006 + 0.05 * rough);
        strength = 1 + noise.tick() * (0.04 + 0.22 * rough) - (odd ? rough * 0.3 : 0);
      }
      // One breath of air per turn: opens slowly, slams shut. The slam makes the voice.
      let g = 0, flow = 0;
      if (phase < open) {
        const u = phase / open;
        g = u * (2 - 3 * u);
        flow = u * u * (1 - u) * 6.75;
      }
      // Rounds off the one sharp corner, which would otherwise fold back as a metallic whine.
      const past = (phase - open) / inc;
      if (past >= 0 && past < 1) g -= (1 - past) * (1 - past) * 0.5;
      else if (past < 0 && past > -1) g += (1 + past) * (1 + past) * 0.5;
      tilt += (g * strength - tilt) * tiltC;
      tilt2 += (tilt - tilt2) * 0.85;
      const n = noise.tick();
      let x = tilt2 * av + n * (ah * 0.35 + av * breath * 0.22 * flow);
      for (let j = 0; j < 5; j++) {
        const y = A[j]! * x + B[j]! * z1[j]! + C[j]! * z2[j]!;
        z2[j] = z1[j]!;
        z1[j] = y;
        x = y;
      }
      hiss.tick(n);
      out[i] = x + hiss.bp * as * 0.5;
    }
  }
  return out;
}

const CTRL = 24;

function at(c: Contour, t: number): number {
  let a = c[0]!;
  if (t <= a[0]) return a[1];
  for (let i = 1; i < c.length; i++) {
    const b = c[i]!;
    if (t < b[0]) {
      const x = (t - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * (0.5 - 0.5 * Math.cos(Math.PI * x));
    }
    a = b;
  }
  return a[1];
}
