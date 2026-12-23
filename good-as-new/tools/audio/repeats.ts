/**
 * Would anybody notice that it repeats? Looks for a stretch of time after which a long recording
 * begins to resemble itself, and for two moments that are the same.
 */
import { fft } from './analyse.ts';

/** What the ear follows: how loud five parts of the spectrum are, twenty times a second. */
const EDGES = [90, 300, 900, 2200, 5000, 12000] as const;
export const FRAMES = 20;

/** One row per band, in dB, never below `floor`: what nobody can hear mustn't look like a pattern. */
export function bands(x: Float32Array, rate: number, floor = -84): Float64Array[] {
  const size = 2048;
  const hop = Math.round(rate / FRAMES);
  const count = Math.max(0, Math.floor((x.length - size) / hop) + 1);
  const rows = Array.from({ length: EDGES.length - 1 }, () => new Float64Array(count));
  const [re, im] = [new Float64Array(size), new Float64Array(size)];
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const bins = EDGES.map((hz) => Math.round((hz * size) / rate));
  for (let f = 0; f < count; f++) {
    im.fill(0);
    for (let i = 0; i < size; i++) re[i] = x[f * hop + i]! * window[i]!;
    fft(re, im);
    rows.forEach((row, b) => {
      let power = 0;
      for (let i = bins[b]!; i < bins[b + 1]!; i++) power += re[i]! ** 2 + im[i]! ** 2;
      row[f] = Math.max(floor, 10 * Math.log10((2 * power) / (size * size * 0.375) + 1e-14));
    });
  }
  return rows;
}

/** Without the slow swell of a quarter of a minute: a car that goes by isn't a pattern either. */
function flat(row: Float64Array, seconds = 15): Float64Array {
  const half = Math.round((seconds * FRAMES) / 2);
  const sums = new Float64Array(row.length + 1);
  for (let i = 0; i < row.length; i++) sums[i + 1] = sums[i]! + row[i]!;
  return row.map((v, i) => {
    const [from, to] = [Math.max(0, i - half), Math.min(row.length, i + half)];
    return v - (sums[to]! - sums[from]!) / (to - from);
  });
}

export interface Echo {
  /** 1 is an exact loop, 0 has nothing to do with itself. */
  alike: number;
  /** Seconds after which it is most alike. */
  after: number;
}

/** The highest autocorrelation of all bands together, between `from` and `to` seconds. */
export function loops(rows: readonly Float64Array[], from = 2, to = 300): Echo {
  const length = rows[0]!.length;
  const size = 2 ** Math.ceil(Math.log2(2 * length));
  const sum = new Float64Array(size);
  for (const row of rows) {
    const [re, im] = [new Float64Array(size), new Float64Array(size)];
    re.set(flat(row));
    fft(re, im);
    for (let i = 0; i < size; i++) {
      re[i] = re[i]! ** 2 + im[i]! ** 2;
      im[i] = 0;
    }
    fft(re, im);
    for (let i = 0; i < size; i++) sum[i]! += re[i]!;
  }
  let best: Echo = { alike: 0, after: 0 };
  for (let lag = Math.round(from * FRAMES); lag <= Math.min(to * FRAMES, length * 0.6); lag++) {
    const alike = (sum[lag]! / sum[0]!) * (length / (length - lag));
    if (alike > best.alike) best = { alike, after: lag / FRAMES };
  }
  return best;
}

/** The two stretches of `seconds` that are most alike and at least twice as far apart. */
export function twins(rows: readonly Float64Array[], seconds = 4): Echo & { at: number } {
  const long = Math.round(seconds * FRAMES);
  const smooth = rows.map((row) => flat(row));
  const length = smooth[0]!.length;
  const own = new Float64Array(length + 1);
  for (let i = 0; i < length; i++) own[i + 1] = own[i]! + smooth.reduce((sum, row) => sum + row[i]! ** 2, 0);
  const energy = (at: number): number => own[at + long]! - own[at]!;
  const usual = (own[length]! / length) * long;
  let best = { alike: 0, after: 0, at: 0 };
  for (let a = 0; a + 3 * long <= length; a += long) {
    // Where nothing happens, everything is alike.
    if (energy(a) < 0.7 * usual) continue;
    for (let b = a + 2 * long; b + long <= length; b++) {
      let sum = 0;
      for (const row of smooth) for (let i = 0; i < long; i++) sum += row[a + i]! * row[b + i]!;
      const alike = sum / Math.sqrt(energy(a) * Math.max(energy(b), 0.3 * usual));
      if (alike > best.alike) best = { alike, after: (b - a) / FRAMES, at: a / FRAMES };
    }
  }
  return best;
}

/**
 * How things are spread over time: the spread of their number per `seconds` against its average.
 * A clock gives 0, rain 1, and life more than that, because one thing leads to another.
 */
export function clumps(times: readonly number[], whole: number, seconds = 30): number {
  const counts = new Float64Array(Math.max(1, Math.floor(whole / seconds)));
  for (const t of times) if (t < counts.length * seconds) counts[Math.floor(t / seconds)]!++;
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  return mean > 0 ? counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length / mean : 0;
}
