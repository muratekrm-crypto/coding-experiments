// Ears for those who have none: what can be said about a sound from its samples alone.
import { momentary, peak as highest, SILENCE } from '../../src/audio/engine/loudness.ts';

export const RATE = 48_000;
export const dB = (v: number): number => (v > 0 ? Math.max(SILENCE, 20 * Math.log10(v)) : SILENCE);

interface Plan { swap: Uint32Array; cos: Float64Array; sin: Float64Array; window: Float64Array; re: Float64Array; im: Float64Array }
const plans = new Map<number, Plan>();

function planFor(n: number): Plan {
  let plan = plans.get(n);
  if (!plan) {
    const swap = new Uint32Array(n);
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      swap[i] = j ^= bit;
    }
    const table = (f: (i: number) => number, long: number) => Float64Array.from({ length: long }, (_, i) => f((2 * Math.PI * i) / n));
    plan = { swap, cos: table(Math.cos, n / 2), sin: table((a) => -Math.sin(a), n / 2), window: table((a) => 0.5 - 0.5 * Math.cos(a), n), re: new Float64Array(n), im: new Float64Array(n) };
    plans.set(n, plan);
  }
  return plan;
}

/** Power of the bins of a windowed stretch of `n` samples (a power of two) that starts at `from`. A full-scale sine reads 0 dB. */
export function powers(x: Float32Array, from: number, n: number): Float64Array {
  const { swap, cos, sin, window, re, im } = planFor(n);
  for (let i = 0; i < n; i++) {
    const k = from + i;
    re[swap[i]] = k >= 0 && k < x.length ? x[k] * window[i] : 0;
  }
  im.fill(0);
  for (let half = 1; half < n; half <<= 1) {
    const step = n / (2 * half);
    for (let i = 0; i < n; i += 2 * half) {
      for (let j = 0; j < half; j++) {
        const c = cos[j * step];
        const s = sin[j * step];
        const a = i + j;
        const b = a + half;
        const tr = re[b] * c - im[b] * s;
        const ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
  const scale = 16 / (n * n);
  const out = new Float64Array(n / 2);
  for (let i = 0; i < out.length; i++) out[i] = (re[i] * re[i] + im[i] * im[i]) * scale;
  return out;
}

/** Mean power over time in bands between the given edges, in dB. */
export function bands(tracks: readonly Float32Array[], edges: readonly number[], from = 0, to = tracks[0].length / RATE, n = 4096): number[] {
  const out = new Float64Array(edges.length - 1);
  const start = Math.floor(from * RATE);
  const end = Math.floor(to * RATE);
  let count = 0;
  for (let i = start; i === start || i + n <= end; i += n / 2, count++) {
    for (const x of tracks) {
      const p = powers(x, i, n);
      for (let k = 1, b = 0; k < p.length; k++) {
        const f = (k * RATE) / n;
        while (b < out.length && f >= edges[b + 1]) b++;
        if (b >= out.length) break;
        if (f >= edges[b]) out[b] += p[k];
      }
    }
  }
  return Array.from(out, (p) => (p > 0 ? 10 * Math.log10(p / count) : SILENCE));
}

/** Edges of bands a third of an octave wide, from `low` to about `high`. */
export const thirds = (low: number, high: number): number[] =>
  Array.from({ length: Math.round(3 * Math.log2(high / low)) + 1 }, (_, i) => low * 2 ** (i / 3));

export interface Report {
  /** seconds from first to last sound 60 dB under the peak */
  length: number;
  /** dB full scale */
  peak: number;
  /** its loudest 0.4 s, LUFS */
  loudness: number;
  /** centre of its spectrum, Hz */
  centre: number;
  /** milliseconds from the first sound to nine tenths of the peak */
  attack: number;
  /** milliseconds between the time asked for and the first sound */
  late: number;
  /** the step at the very start and at the very end, dB full scale */
  clickIn: number;
  clickOut: number;
  bad: number;
}

/** `at` when the sound was asked for, `until` when it said it would have ended (both in seconds). */
export function measure(left: Float32Array, right: Float32Array, at: number, until: number): Report {
  const n = left.length;
  const top = highest(left, right);
  const level = (i: number) => Math.max(Math.abs(left[i]), Math.abs(right[i]));
  let bad = 0;
  for (let i = 0; i < n; i++) if (!Number.isFinite(left[i]) || !Number.isFinite(right[i])) bad++;
  let first = 0;
  while (first < n && level(first) < top * 10 ** (-54 / 20)) first++;
  let last = n - 1;
  while (last > first && level(last) < top * 1e-3) last--;
  let crest = first;
  while (crest < n - 1 && level(crest) < top * 0.9) crest++;

  // A click is a corner: a jump of the slope that the sound round it does not have.
  const corner = (i: number) => Math.max(...[left, right].map((x) => Math.abs((x[i + 1] ?? 0) - 2 * (x[i] ?? 0) + (x[i - 1] ?? 0))));
  const sharpest = (a: number, b: number) => {
    let c = 0;
    for (let i = Math.max(1, a); i < Math.min(n - 1, b); i++) c = Math.max(c, corner(i));
    return c;
  };
  const start = Math.round(at * RATE);
  const end = Math.round(until * RATE);

  // Every fourth stretch is plenty for a sound that lasts.
  const step = 2048;
  const stride = last - first > 4 * RATE ? 4 * step : step;
  let weight = 0;
  let sum = 0;
  for (let i = first; i <= last; i += stride) {
    const p = powers(left, i, step);
    const q = powers(right, i, step);
    for (let k = 0; k < p.length; k++) {
      sum += (p[k] + q[k]) * k;
      weight += p[k] + q[k];
    }
  }
  return {
    length: (last - first) / RATE,
    peak: dB(top),
    loudness: momentary(left, right).reduce((a, b) => Math.max(a, b), SILENCE),
    centre: weight ? (sum / weight) * (RATE / step) : 0,
    attack: ((crest - first) / RATE) * 1000,
    late: ((first - start) / RATE) * 1000,
    clickIn: dB(sharpest(start - 4, start + 4)),
    clickOut: dB(Math.max(0, sharpest(end - 24, end + 24) - sharpest(end - 480, end - 48))),
    bad,
  };
}

/** The strongest frequency between `low` and `high`, moment by moment; NaN where there is next to nothing. */
export function ridge(x: Float32Array, { low, high, n = 1024, hop = 256, floor = -60 }: { low: number; high: number; n?: number; hop?: number; floor?: number }): { t: number; hertz: number; level: number }[] {
  const out: { t: number; hertz: number; level: number }[] = [];
  for (let i = 0; i + n <= x.length; i += hop) {
    const p = powers(x, i, n);
    let best = 0;
    for (let k = Math.max(1, Math.ceil((low * n) / RATE)); k < Math.min(p.length - 1, (high * n) / RATE); k++) if (p[k] > (p[best] || 0) || !best) best = k;
    const [a, b, c] = [p[best - 1], p[best], p[best + 1]].map((v) => Math.log(v + 1e-20));
    const level = 10 * Math.log10(p[best] + 1e-20);
    out.push({ t: (i + n / 2) / RATE, hertz: level < floor ? NaN : ((best + (a - c) / (2 * (a - 2 * b + c) || 1)) * RATE) / n, level });
  }
  return out;
}
