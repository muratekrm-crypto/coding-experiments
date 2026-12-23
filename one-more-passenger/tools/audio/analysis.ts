import { loudness } from '../../src/audio/sfx/loudness.ts';

// Measuring sound, for the render tool and for tests. Nothing in the game uses this.

/** In place, length a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = i; k < i + half; k++) {
        const xr = re[k + half]! * cr - im[k + half]! * ci, xi = re[k + half]! * ci + im[k + half]! * cr;
        re[k + half] = re[k]! - xr;
        im[k + half] = im[k]! - xi;
        re[k]! += xr;
        im[k]! += xi;
        const t = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = t;
      }
    }
  }
}

/** Levels in dB (0 = a full-scale sine) of `size / 2` bins, from a Hann window of `win` samples around sample `at`. */
export function spectrum(x: Float32Array, at: number, win: number, size = 2048): Float32Array {
  const re = new Float64Array(size), im = new Float64Array(size);
  const i0 = Math.round(at - win / 2);
  for (let i = 0; i < win; i++) {
    const k = i0 + i;
    if (k >= 0 && k < x.length) re[i] = x[k]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win));
  }
  fft(re, im);
  const out = new Float32Array(size / 2);
  for (let i = 0; i < out.length; i++) out[i] = 20 * Math.log10((Math.hypot(re[i]!, im[i]!) * 4) / win + 1e-9);
  return out;
}

/** Frequency of the strongest bin between two limits, refined between bins. */
export function strongest(x: Float32Array, sr: number, at: number, win: number, lo = 40, hi = 12000, size = 8192): number {
  const s = spectrum(x, at * sr, Math.round(win * sr), size);
  let best = Math.max(1, Math.round((lo * size) / sr));
  for (let i = best; i < Math.min(s.length - 1, (hi * size) / sr); i++) if (s[i]! > s[best]!) best = i;
  const [a, b, c] = [s[best - 1]!, s[best]!, s[best + 1]!];
  const d = a - 2 * b + c;
  return ((best + (d === 0 ? 0 : (0.5 * (a - c)) / d)) * sr) / size;
}

/** Level envelope: RMS over `win` seconds, every `hop` seconds. */
export function envelope(x: Float32Array, sr: number, win = 0.005, hop = 0.002): Float32Array {
  const w = Math.round(win * sr), h = Math.round(hop * sr), out = new Float32Array(Math.max(1, Math.floor((x.length - w) / h)));
  for (let i = 0; i < out.length; i++) {
    let e = 0;
    for (let k = i * h; k < i * h + w; k++) e += x[k]! * x[k]!;
    out[i] = Math.sqrt(e / w);
  }
  return out;
}

/** The strongest rhythm of the level between two rates in Hz, and how deep it is (0..1). */
export function flutter(x: Float32Array, sr: number, lo: number, hi: number): { rate: number; depth: number } {
  const hop = 0.002, e = envelope(x, sr, 0.004, hop), n = e.length;
  const mean = e.reduce((a, b) => a + b, 0) / n;
  let best = { rate: 0, depth: 0 };
  for (let f = lo; f <= hi; f += 0.5) {
    let c = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), a = 2 * Math.PI * f * i * hop;
      c += (e[i]! - mean) * w * Math.cos(a);
      s += (e[i]! - mean) * w * Math.sin(a);
    }
    const depth = (4 * Math.hypot(c, s)) / n / mean;
    if (depth > best.depth) best = { rate: f, depth };
  }
  return best;
}

/** Times in seconds at which something is struck: the treble suddenly doubles. */
export function onsets(x: Float32Array, sr: number): number[] {
  const d = new Float32Array(x.length), hop = 0.002;
  for (let i = 2; i < x.length; i++) d[i] = x[i]! - 2 * x[i - 1]! + x[i - 2]!;
  const e = envelope(d, sr, 0.004, hop), out: number[] = [];
  for (let i = 5; i < e.length - 1; i++) {
    const before = Math.min(e[i - 3]!, e[i - 4]!, e[i - 5]!);
    if (e[i]! > 1.8 * before + 1e-5 && e[i]! >= e[i + 1]! && i * hop - (out[out.length - 1] ?? -1) > 0.012) out.push(i * hop);
  }
  return out;
}

export interface Report {
  /** dBFS */
  peak: number;
  rms: number;
  /** Loudest 100 ms and gated whole, LUFS */
  loud: number;
  lufs: number;
  /** Seconds from the first to the last sample above -60 dBFS */
  duration: number;
  /** ms from the call to the first sample above -60 dBFS */
  first: number;
  /** Samples at or above full scale */
  clipped: number;
  /** Mean of the audible part, relative to full scale */
  dc: number;
  /** Largest jump at the edges, relative to the peak: a click if above about 0.1 */
  click: number;
  /** Share of energy above 5 kHz: harshness */
  harsh: number;
  bad: number;
}

const db = (x: number): number => (x > 0 ? 20 * Math.log10(x) : -120);

export function measure(ch: readonly Float32Array[], sr: number, called = 0): Report {
  const n = ch[0]!.length, floor = 0.001;
  let peak = 0, sum = 0, sq = 0, clipped = 0, bad = 0, a = -1, z = -1;
  for (const x of ch) {
    for (let i = 0; i < n; i++) {
      const v = x[i]!, m = Math.abs(v);
      if (!Number.isFinite(v)) {
        bad++;
        continue;
      }
      if (m > peak) peak = m;
      if (m >= 0.999) clipped++;
      if (m > floor) {
        if (a < 0 || i < a) a = i;
        if (i > z) z = i;
      }
    }
  }
  const len = Math.max(1, z - a + 1);
  let hiE = 0, allE = 1e-12, jump = 0;
  for (const x of ch) {
    let lp = 0;
    const c = 1 - Math.exp((-2 * Math.PI * 5000) / sr);
    for (let i = Math.max(0, a); i <= z; i++) {
      const v = x[i]!;
      sum += v;
      sq += v * v;
      lp += (v - lp) * c;
      hiE += (v - lp) ** 2;
      allE += v * v;
    }
    if (a > 0) jump = Math.max(jump, Math.abs(x[a]! - x[a - 1]!));
    if (z >= 0 && z + 1 < n) jump = Math.max(jump, Math.abs(x[z + 1]! - x[z]!));
  }
  const l = loudness(ch, sr);
  return {
    peak: db(peak), rms: db(Math.sqrt(sq / len / ch.length)), loud: l.max, lufs: l.whole, duration: a < 0 ? 0 : len / sr,
    first: a < 0 ? Number.NaN : (a / sr - called) * 1000, clipped, dc: sum / len / ch.length, click: peak > 0 ? jump / peak : 0, harsh: hiE / allE, bad,
  };
}
