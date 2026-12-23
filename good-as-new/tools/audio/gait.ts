/**
 * How an engine walks: what a person hears as puttering and as limping. Not which pitches are in
 * a sound, but how its loudness comes and goes with every push and with every full cycle.
 */
import { fft } from './analyse.ts';

/** Ranges the ear follows separately, in Hz. */
export const RANGES = [[40, 250], [250, 1000], [1000, 5000]] as const;

export interface Depth {
  from: number;
  to: number;
  /** How far loudness swings with every push, as a share of its average. 0.1 whirs, 0.6 putters. */
  firing: number;
  /** The same once per cycle of two turns. Below 0.07 it runs evenly, from 0.2 everybody hears it limp. */
  limp: number;
}

export interface Gait {
  /** Cycles per second. */
  cycle: number;
  depths: Depth[];
  /** Loudness over the average cycle, in eight parts, 1 on average. */
  parts: number[];
  /** How much quieter the quietest quarter of the cycle is than the other three. 0 to 1. */
  hole: number;
}

/** Both ears together. */
export function mono(channels: readonly Float32Array[]): Float32Array {
  return Float32Array.from(channels[0]!, (_, i) => channels.reduce((sum, x) => sum + x[i]!, 0) / channels.length);
}

/** Envelopes of several ranges of one sound, all with the same few hundred values a second. */
export function envelopes(x: Float32Array, rate: number, ranges: readonly (readonly [number, number])[]): { values: Float64Array[]; rate: number } {
  let n = 1;
  while (n < x.length) n *= 2;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  re.set(x);
  fft(re, im);
  const block = Math.round(rate / 800);
  const values = ranges.map(([from, to]) => {
    // Only the upper half of the spectrum comes back, so its size is the envelope itself.
    const a = new Float64Array(n);
    const b = new Float64Array(n);
    for (let i = Math.ceil((from * n) / rate); i <= Math.min(n / 2 - 1, (to * n) / rate); i++) {
      a[i] = (2 * re[i]!) / n;
      b[i] = (-2 * im[i]!) / n;
    }
    fft(a, b);
    return Float64Array.from({ length: Math.floor(x.length / block) }, (_, k) => {
      let sum = 0;
      for (let i = k * block; i < (k + 1) * block; i++) sum += Math.hypot(a[i]!, b[i]!);
      return sum / block;
    });
  });
  return { values, rate: rate / block };
}

/** Strongest regular swing within `reach` Hz of `hz`, as a share of the average. */
function swing(e: Float64Array, rate: number, hz: number, reach = 0.25): { depth: number; hz: number } {
  const mean = e.reduce((a, b) => a + b, 0) / e.length;
  const best = { depth: 0, hz };
  for (let f = hz - reach; f <= hz + reach; f += 0.02) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < e.length; i++) {
      const v = (e[i]! / mean - 1) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / e.length));
      re += v * Math.cos((2 * Math.PI * f * i) / rate);
      im += v * Math.sin((2 * Math.PI * f * i) / rate);
    }
    const depth = (Math.hypot(re, im) * 4) / e.length;
    if (depth > best.depth) Object.assign(best, { depth, hz: f });
  }
  return best;
}

/** For an engine held at a known speed. Takes one channel, six seconds or more. */
export function gait(x: Float32Array, rate: number, rpm: number): Gait {
  const { values, rate: slow } = envelopes(x, rate, [...RANGES, [40, 5000]]);
  const whole = values.pop()!;
  const depths = values.map((e, i) => ({
    from: RANGES[i]![0],
    to: RANGES[i]![1],
    firing: swing(e, slow, rpm / 30).depth,
    limp: swing(e, slow, rpm / 120).depth,
  }));
  const beat = swing(whole, slow, rpm / 30);
  const cycle = beat.depth > 0.1 ? beat.hz / 4 : rpm / 120;

  const BINS = 32;
  const fold = new Float64Array(BINS);
  const count = new Float64Array(BINS);
  for (let i = 0; i < whole.length; i++) {
    const k = Math.floor((((i / slow) * cycle) % 1) * BINS);
    fold[k] = fold[k]! + whole[i]!;
    count[k] = count[k]! + 1;
  }
  const mean = whole.reduce((a, b) => a + b, 0) / whole.length;
  for (let k = 0; k < BINS; k++) fold[k] = fold[k]! / Math.max(1, count[k]!) / mean;
  const share = (from: number, bins: number): number => {
    let sum = 0;
    for (let k = 0; k < bins; k++) sum += fold[(from + k) % BINS]!;
    return sum / bins;
  };
  let hole = 0;
  for (let k = 0; k < BINS; k++) hole = Math.max(hole, 1 - share(k, BINS / 4) / share(k + BINS / 4, (BINS * 3) / 4));
  return { cycle, depths, parts: Array.from({ length: 8 }, (_, k) => share(k * 4, 4)), hole };
}
