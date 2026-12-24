/**
 * Ears for voices: where the pitch lies, where the resonances of a throat are, how clean or breathy
 * it is, when syllables begin. Needed because nobody can hear anything where these tools run.
 *
 * The methods are the usual ones of phonetics: normalised autocorrelation for pitch (Boersma 1993),
 * linear prediction with Burg's method for resonances, as Praat does it.
 */
import { dB, fft } from './analyse.ts';
import { Picture } from './picture.ts';

/** Halves the rate as often as needed to land near `wanted`, with a steep filter each time. */
export function slower(x: ArrayLike<number>, rate: number, wanted: number): { x: Float64Array; rate: number } {
  const every = Math.max(1, Math.floor(rate / wanted));
  const taps = 24 * every + 1;
  const middle = (taps - 1) / 2;
  const cut = 0.45 / every;
  const h = Float64Array.from({ length: taps }, (_, i) => {
    const t = i - middle;
    const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (taps - 1));
    return w * (t === 0 ? 2 * cut : Math.sin(2 * Math.PI * cut * t) / (Math.PI * t));
  });
  const out = new Float64Array(Math.floor(x.length / every));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = 0; k < taps; k++) sum += h[k]! * (x[i * every + k - middle] ?? 0);
    out[i] = sum;
  }
  return { x: out, rate: rate / every };
}

export interface PitchPoint {
  t: number;
  /** 0 where there is no voice. */
  hz: number;
  /** How periodic it is, 0 to 1. */
  clear: number;
  /** Mean square of the frame. */
  power: number;
}

/** Pitch every `hop` seconds. `low` and `high` say where to look. */
export function pitchTrack(x: Float32Array, rate: number, { low = 60, high = 700, hop = 0.01, clear = 0.5 } = {}): PitchPoint[] {
  const small = slower(x, rate, Math.max(8000, high * 10));
  const window = Math.round((small.rate * 3) / low);
  let n = 1;
  while (n < window * 2) n *= 2;
  const shape = Float64Array.from({ length: window }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / window));
  const auto = (frame: Float64Array): Float64Array => {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    re.set(frame);
    fft(re, im);
    for (let i = 0; i < n; i++) {
      re[i] = re[i]! ** 2 + im[i]! ** 2;
      im[i] = 0;
    }
    fft(re, im);
    return re;
  };
  const own = auto(shape);
  const points: PitchPoint[] = [];
  let top = 1e-12;
  const raw: { t: number; power: number; found: { hz: number; score: number }[] }[] = [];
  for (let t = 0; t < x.length / rate; t += hop) {
    const from = Math.round(t * small.rate) - (window >> 1);
    let mean = 0;
    for (let i = 0; i < window; i++) mean += small.x[from + i] ?? 0;
    mean /= window;
    let power = 0;
    const frame = Float64Array.from({ length: window }, (_, i) => {
      const v = (small.x[from + i] ?? 0) - mean;
      power += v * v;
      return v * shape[i]!;
    });
    power /= window;
    top = Math.max(top, power);
    const r = auto(frame);
    const found: { hz: number; score: number }[] = [];
    const at = (k: number): number => (r[k]! / r[0]!) / (own[k]! / own[0]!);
    if (r[0]! > 0) for (let k = Math.max(2, Math.floor(small.rate / high)); k <= Math.min(window - 2, Math.ceil(small.rate / low)); k++) {
      const [a, b, c] = [at(k - 1), at(k), at(k + 1)];
      if (b <= a || b < c || b < 0.25) continue;
      const shift = (a - c) / (2 * (a - 2 * b + c));
      found.push({ hz: small.rate / (k + shift), score: Math.min(1, b - 0.25 * (a - c) * shift) });
    }
    raw.push({ t, power, found });
  }
  let last = 0;
  for (const { t, power, found } of raw) {
    // Higher candidates first, and those near the last pitch, or everything ends an octave too low.
    const best = found.reduce<{ hz: number; score: number; value: number } | null>((best, one) => {
      const value = one.score + 0.03 * Math.log2(one.hz / low) - (last > 0 ? 0.12 * Math.min(1, Math.abs(Math.log2(one.hz / last))) : 0);
      return best === null || value > best.value ? { ...one, value } : best;
    }, null);
    const voiced = best !== null && best.score > clear && power > top * 1e-4;
    last = voiced ? best.hz : 0;
    points.push({ t, hz: voiced ? best.hz : 0, clear: best?.score ?? 0, power });
  }
  return points;
}

export interface Resonance {
  hz: number;
  wide: number;
}

/** Roots of a polynomial, all at once (Durand and Kerner). Highest power first, first coefficient 1. */
function roots(a: readonly number[]): [re: number, im: number][] {
  const n = a.length - 1;
  const z = Array.from({ length: n }, (_, i): [number, number] => {
    const angle = (2 * Math.PI * (i + 0.35)) / n;
    return [0.9 * Math.cos(angle), 0.9 * Math.sin(angle)];
  });
  for (let round = 0; round < 200; round++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      let [pr, pi] = [1, 0];
      for (let k = 1; k <= n; k++) [pr, pi] = [pr * z[i]![0] - pi * z[i]![1] + a[k]!, pr * z[i]![1] + pi * z[i]![0]];
      let [qr, qi] = [1, 0];
      for (let k = 0; k < n; k++) {
        if (k === i) continue;
        const [dr, di] = [z[i]![0] - z[k]![0], z[i]![1] - z[k]![1]];
        [qr, qi] = [qr * dr - qi * di, qr * di + qi * dr];
      }
      const size = qr * qr + qi * qi || 1e-30;
      const [sr, si] = [(pr * qr + pi * qi) / size, (pi * qr - pr * qi) / size];
      z[i] = [z[i]![0] - sr, z[i]![1] - si];
      moved = Math.max(moved, Math.abs(sr) + Math.abs(si));
    }
    if (moved < 1e-10) break;
  }
  return z;
}

/** Resonances around second `t`. `limit` is the highest frequency looked at: 5000 for men, 5500 for women. */
export function resonances(x: Float32Array, rate: number, t: number, { limit = 5000, count = 5, window = 0.03 } = {}): Resonance[] {
  // Linear prediction needs the rate to be exactly twice the limit, so this resamples by fractions.
  const target = limit * 2;
  const size = Math.round(window * target);
  const cut = (0.92 * limit) / rate;
  const reach = Math.round((rate / target) * 14);
  const frame = Float64Array.from({ length: size }, (_, i) => {
    const middle = (t - window / 2 + i / target) * rate;
    const first = Math.ceil(middle - reach);
    let sum = 0;
    for (let k = first; k <= middle + reach; k++) {
      const d = k - middle;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * d) / (reach + 1));
      sum += (x[k] ?? 0) * w * (Math.abs(d) < 1e-9 ? 2 * cut : Math.sin(2 * Math.PI * cut * d) / (Math.PI * d));
    }
    return sum;
  });
  for (let i = size - 1; i > 0; i--) frame[i] = frame[i]! - 0.97 * frame[i - 1]!;
  for (let i = 0; i < size; i++) frame[i] = frame[i]! * Math.exp(-12 * ((i + 0.5) / size - 0.5) ** 2);
  const order = 2 * count;
  let a = [1];
  let f = Array.from(frame);
  let b = Array.from(frame);
  for (let m = 1; m <= order; m++) {
    let top = 0;
    let low = 1e-30;
    for (let i = m; i < size; i++) {
      top += f[i]! * b[i - 1]!;
      low += f[i]! ** 2 + b[i - 1]! ** 2;
    }
    const k = (-2 * top) / low;
    const longer = [...a, 0];
    a = longer.map((v, i) => v + k * longer[m - i]!);
    const [ff, bb] = [f.slice(), b.slice()];
    for (let i = m; i < size; i++) {
      ff[i] = f[i]! + k * b[i - 1]!;
      bb[i] = b[i - 1]! + k * f[i]!;
    }
    f = ff;
    b = bb;
  }
  return roots(a)
    .filter(([, im]) => im > 1e-6)
    .map(([re, im]) => ({ hz: (Math.atan2(im, re) * target) / (2 * Math.PI), wide: (-Math.log(Math.hypot(re, im)) * target) / Math.PI }))
    .filter(({ hz }) => hz > 90 && hz < limit - 50)
    .sort((p, q) => p.hz - q.hz);
}

/** Loudness over time: mean square in dB, every `hop` seconds. */
export function envelope(x: Float32Array, rate: number, hop = 0.005, window = 0.012): number[] {
  const size = Math.round(window * rate);
  return Array.from({ length: Math.floor(x.length / rate / hop) }, (_, k) => {
    const from = Math.round(k * hop * rate) - (size >> 1);
    let sum = 0;
    for (let i = Math.max(0, from); i < Math.min(x.length, from + size); i++) sum += x[i]! ** 2;
    return dB(sum / size);
  });
}

/** Seconds at which something begins: loudness has risen by `rise` dB within 30 ms and is near the top. */
export function onsets(x: Float32Array, rate: number, { rise = 9, below = 24, apart = 0.05 } = {}): number[] {
  const hop = 0.003;
  const levels = envelope(x, rate, hop, 0.008);
  const top = Math.max(...levels);
  const found: number[] = [];
  const back = Math.round(0.03 / hop);
  for (let k = back; k < levels.length - 1; k++) {
    const low = Math.min(...levels.slice(k - back, k));
    if (levels[k]! < top - below || levels[k]! - low < rise) continue;
    // The steepest moment on the way up.
    let steep = k;
    for (let j = k - back + 1; j <= Math.min(levels.length - 1, k + 4); j++) {
      if (levels[j]! - levels[j - 1]! > levels[steep]! - levels[steep - 1]!) steep = j;
    }
    if (found.length === 0 || steep * hop - found.at(-1)! > apart) found.push(steep * hop);
  }
  return found;
}

export interface VoiceNumbers {
  /** Middle pitch in Hz, and how far it wanders: semitones between the lowest and highest tenth. */
  pitch: number;
  range: number;
  /** Share of the time with voice, among everything above silence. */
  voiced: number;
  /** Middle clearness, and the same in dB: tone against noise. */
  harmony: number;
  /** Loudness below 1 kHz against 1 to 5 kHz: how soft or sharp it is. */
  tilt: number;
  /** Middle of the third and fourth resonance: how long the throat is. */
  high: number;
}

const middleOf = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

export function voiceNumbers(x: Float32Array, rate: number, look: { low?: number; high?: number; limit?: number } = {}): VoiceNumbers {
  const track = pitchTrack(x, rate, look);
  const top = Math.max(...track.map((p) => p.power));
  const heard = track.filter((p) => p.power > top * 1e-3);
  const voiced = heard.filter((p) => p.hz > 0);
  const sorted = voiced.map((p) => p.hz).sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
  const highs: number[] = [];
  let low = 0;
  let sharp = 0;
  const size = 1024;
  for (const p of voiced) {
    if (p.power < top * 0.02) continue;
    const found = resonances(x, rate, p.t, { limit: look.limit ?? 5000 }).filter(({ hz, wide }) => wide < 500 && hz > 2000);
    if (found.length > 0) highs.push(found.reduce((sum, r) => sum + r.hz, 0) / found.length);
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    const from = Math.round(p.t * rate) - size / 2;
    for (let i = 0; i < size; i++) re[i] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
    fft(re, im);
    for (let i = 1; i < size / 2; i++) {
      const hz = (i * rate) / size;
      const e = re[i]! ** 2 + im[i]! ** 2;
      if (hz < 1000) low += e;
      else if (hz < 5000) sharp += e;
    }
  }
  const clear = middleOf(voiced.map((p) => Math.min(0.9999, p.clear)));
  return {
    pitch: at(0.5), range: 12 * Math.log2((at(0.9) || 1) / (at(0.1) || 1)), voiced: voiced.length / Math.max(1, heard.length),
    harmony: 10 * Math.log10(clear / Math.max(1e-4, 1 - clear)), tilt: dB(low) - dB(sharp), high: middleOf(highs),
  };
}

type Colour = readonly [number, number, number];
const INK: Colour = [226, 216, 196];
const BLUE: Colour = [90, 170, 230];
const RED: Colour = [240, 90, 70];

export interface GramOptions {
  from?: number;
  seconds?: number;
  width?: number;
  height?: number;
  /** Highest frequency shown. */
  top?: number;
  /** Where to look for the pitch, and how high its axis goes. */
  low?: number;
  high?: number;
  limit?: number;
  formants?: boolean;
  /** Letters or words under the picture, each at its second. */
  labels?: readonly (readonly [number, string])[];
}

/**
 * The picture phoneticians use: time to the right, frequency upwards in equal steps, dark where it
 * is loud. Red dots are resonances. Below it the pitch in blue.
 */
export function voicegram(path: string, x: Float32Array, rate: number, title: string, options: GramOptions = {}): void {
  const { from = 0, seconds = x.length / rate - from, width = 1200, height = 340, top = 8000, low = 60, high = 500, limit = 5000, labels = [] } = options;
  const left = 40;
  const pitchHigh = 110;
  const picture = new Picture(width + left + 8, height + pitchHigh + 60);
  picture.text(left, 4, title);
  const y0 = 20;
  const size = 512;
  const window = Float64Array.from({ length: size }, (_, i) => Math.exp(-18 * ((i + 0.5) / size - 0.5) ** 2));
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const column = new Float64Array(size / 2);
  const all: Float64Array[] = [];
  let loudest = 1e-20;
  for (let px = 0; px < width; px++) {
    const middle = Math.round((from + ((px + 0.5) / width) * seconds) * rate);
    im.fill(0);
    // A lift of 6 dB per octave, or nothing above 2 kHz would show.
    for (let i = 0; i < size; i++) re[i] = ((x[middle - size / 2 + i] ?? 0) - 0.97 * (x[middle - size / 2 + i - 1] ?? 0)) * window[i]!;
    fft(re, im);
    for (let i = 0; i < size / 2; i++) {
      column[i] = re[i]! ** 2 + im[i]! ** 2;
      loudest = Math.max(loudest, column[i]!);
    }
    all.push(column.slice());
  }
  for (let px = 0; px < width; px++) for (let py = 0; py < height; py++) {
    const bin = (((1 - (py + 0.5) / height) * top) / rate) * size;
    const i = Math.floor(bin);
    const p = all[px]![i]! + ((all[px]![i + 1] ?? 0) - all[px]![i]!) * (bin - i);
    const shade = Math.max(0, Math.min(1, (dB(p / loudest) + 55) / 50));
    picture.dot(left + px, y0 + py, INK, shade);
  }
  for (let hz = 1000; hz <= top; hz += 1000) {
    const py = y0 + height * (1 - hz / top);
    picture.text(8, py - 3, `${hz / 1000}k`);
    picture.line(left - 4, py, left - 1, py, INK);
  }
  const track = pitchTrack(x.subarray(Math.round(from * rate), Math.round((from + seconds) * rate)), rate, { low, high });
  const p0 = y0 + height + 8;
  const pitchY = (hz: number) => p0 + pitchHigh * (1 - Math.log(hz / low) / Math.log(high / low));
  for (const hz of [60, 80, 100, 150, 200, 300, 400, 600, 800, 1200, 1600]) {
    if (hz < low || hz > high) continue;
    picture.text(4, pitchY(hz) - 3, String(hz));
    picture.line(left, pitchY(hz), left + width, pitchY(hz), [60, 54, 48], 0.6);
  }
  const loud = Math.max(...track.map((p) => p.power));
  for (const p of track) {
    if (p.hz === 0) continue;
    const px = left + (p.t / seconds) * width;
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) picture.dot(px + k - 1, pitchY(p.hz) + j - 1, BLUE);
    if (options.formants === false || p.power < loud * 0.005) continue;
    for (const { hz, wide } of resonances(x, rate, from + p.t, { limit })) {
      if (wide > 400 || hz > top) continue;
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) picture.dot(px + k, y0 + height * (1 - hz / top) + j, RED);
    }
  }
  const tick = [0.05, 0.1, 0.2, 0.5, 1, 2].find((t) => seconds / t <= 14) ?? 5;
  const foot = p0 + pitchHigh + 4;
  for (let t = 0; t <= seconds + 1e-6; t += tick) {
    const px = left + (t / seconds) * width;
    picture.line(px, foot, px, foot + 3, INK);
    picture.text(px - 6, foot + 6, (from + t).toFixed(tick < 0.1 ? 2 : 1));
  }
  for (const [t, word] of labels) picture.text(left + ((t - from) / seconds) * width, foot + 18, word, BLUE);
  picture.save(path);
}
