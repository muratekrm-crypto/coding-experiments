/**
 * Ears for people who can't hear: what a sound measures. Everything takes one channel.
 */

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
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2;
    const { cos, sin } = turnOf(size);
    // Block by block: six seconds of sound don't fit into what the processor has at hand.
    for (let from = 0; from < n; from += size) {
      for (let k = 0; k < half; k++) {
        const i = from + k;
        const j = i + half;
        const wr = cos[k]!;
        const wi = sin[k]!;
        const xr = re[j]! * wr - im[j]! * wi;
        const xi = re[j]! * wi + im[j]! * wr;
        re[j] = re[i]! - xr;
        im[j] = im[i]! - xi;
        re[i] = re[i]! + xr;
        im[i] = im[i]! + xi;
      }
    }
  }
}

const turns = new Map<number, { cos: Float64Array; sin: Float64Array }>();

/** Half a turn backwards, in steps of which `size` make a whole one. */
function turnOf(size: number): { cos: Float64Array; sin: Float64Array } {
  const known = turns.get(size);
  if (known !== undefined) return known;
  const angle = (-2 * Math.PI) / size;
  const length = size / 2;
  const made = { cos: Float64Array.from({ length }, (_, k) => Math.cos(angle * k)), sin: Float64Array.from({ length }, (_, k) => Math.sin(angle * k)) };
  turns.set(size, made);
  return made;
}

export interface Spectrum {
  /** Power per bin, so that the sum is the mean square of the sound. */
  power: Float64Array;
  /** Hz between two bins. */
  step: number;
}

/** Average power spectrum of overlapping windows. A longer window tells pitches apart better. */
export function spectrum(x: Float32Array, rate: number, size = 8192): Spectrum {
  let n = size;
  while (n > x.length && n > 256) n /= 2;
  const power = new Float64Array(n / 2);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  let count = 0;
  for (let at = 0; at + n <= x.length; at += n / 2) {
    im.fill(0);
    for (let i = 0; i < n; i++) re[i] = x[at + i]! * window[i]!;
    fft(re, im);
    // 3/8 is the mean square of the window.
    for (let i = 0; i < n / 2; i++) power[i] = power[i]! + (2 * (re[i]! ** 2 + im[i]! ** 2)) / (n * n * 0.375);
    count++;
  }
  for (let i = 0; i < n / 2; i++) power[i] = power[i]! / Math.max(1, count);
  return { power, step: rate / n };
}

export const dB = (power: number): number => 10 * Math.log10(Math.max(1e-14, power));

export function band({ power, step }: Spectrum, from: number, to: number): number {
  let sum = 0;
  const last = Math.min(power.length - 1, Math.round(to / step));
  for (let i = Math.max(1, Math.round(from / step)); i <= last; i++) sum += power[i]!;
  return sum;
}

/** Middle frequencies of third octaves. */
export const THIRDS = [
  25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000,
];

export function thirds(x: Float32Array, rate: number): { hz: number; db: number }[] {
  const s = spectrum(x, rate, 16384);
  return THIRDS.map((hz) => ({ hz, db: dB(band(s, hz / 2 ** (1 / 6), hz * 2 ** (1 / 6))) }));
}

/** Frequency around which the energy balances. */
export function centre(s: Spectrum, from = 20): number {
  let sum = 0;
  let weighted = 0;
  for (let i = Math.max(1, Math.round(from / s.step)); i < s.power.length; i++) {
    sum += s.power[i]!;
    weighted += s.power[i]! * i * s.step;
  }
  return sum > 0 ? weighted / sum : 0;
}

/** Second-order filter for the loudness weighting. */
function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i]!;
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** The weighting of ITU-R BS.1770: a lift for treble, a cut for rumble. */
export function weighted(x: Float32Array, rate: number): Float32Array {
  const shelf = () => {
    const k = Math.tan((Math.PI * 1681.974450955533) / rate);
    const q = 0.7071752369554196;
    const vh = 10 ** (3.999843853973347 / 20);
    const vb = vh ** 0.4996667741545416;
    const a0 = 1 + k / q + k * k;
    return biquad(x, (vh + (vb * k) / q + k * k) / a0, (2 * (k * k - vh)) / a0,
      (vh - (vb * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0);
  };
  const k = Math.tan((Math.PI * 38.13547087602444) / rate);
  const q = 0.5003270373238773;
  const a0 = 1 + k / q + k * k;
  return biquad(shelf(), 1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0);
}

/** Loudness in LUFS after BS.1770 with both gates. Give it one channel or two. */
export function loudness(channels: readonly Float32Array[], rate: number): number {
  const parts = channels.map((x) => weighted(x, rate));
  const block = Math.round(rate * 0.4);
  const hop = Math.round(rate * 0.1);
  const powers: number[] = [];
  const length = channels[0]!.length;
  for (let at = 0; at + block <= length; at += hop) {
    let sum = 0;
    for (const y of parts) for (let i = at; i < at + block; i++) sum += y[i]! ** 2;
    powers.push(sum / block);
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const lufs = (power: number) => -0.691 + dB(power);
  const loud = powers.filter((p) => lufs(p) > -70);
  if (loud.length === 0) return -Infinity;
  const gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((p) => lufs(p) > gate)));
}

export interface Beat {
  /** Cycles (two turns of the crank) per second. */
  cycle: number;
  /** Firing frequency of a four: two per turn. */
  firing: number;
  rpm: number;
  /** dB of each order against the firing order. Keys are multiples of the crank's speed. */
  orders: Record<string, number>;
}

/**
 * Finds the engine speed from the sound alone and measures the orders. It looks for the row of
 * equally spaced lines that holds the most energy near `around` turns per minute.
 */
export function beat(x: Float32Array, rate: number, around: number, tolerance = 0.12): Beat {
  const s = spectrum(x, rate, 131072);
  const lineWidth = 0.09;
  const score = (cycle: number): number => {
    let sum = 0;
    // The firing order and its multiples are always there, whole and half orders only sometimes.
    for (let k = 1; k <= 6; k++) sum += Math.sqrt(band(s, cycle * (4 * k - lineWidth * k), cycle * (4 * k + lineWidth * k)));
    return sum;
  };
  const expected = around / 120;
  let best = expected;
  let bestScore = -1;
  for (let c = expected * (1 - tolerance); c <= expected * (1 + tolerance); c *= 1.0005) {
    const value = score(c);
    if (value > bestScore) {
      bestScore = value;
      best = c;
    }
  }
  // Engines hunt a little, so the lines are smeared. Their middle is the speed.
  for (let round = 0; round < 4; round++) {
    let sum = 0;
    let weightedSum = 0;
    for (const k of [4, 8]) {
      const middle = best * k;
      for (let i = Math.round((middle * 0.95) / s.step); i <= Math.round((middle * 1.05) / s.step); i++) {
        sum += s.power[i]!;
        weightedSum += (s.power[i]! * i * s.step) / k;
      }
    }
    if (sum > 0) best = weightedSum / sum;
  }
  const at = (half: number) => band(s, best * (half - 0.22), best * (half + 0.22));
  const reference = at(4);
  const orders: Record<string, number> = {};
  for (let half = 1; half <= 24; half++) orders[String(half / 2)] = dB(at(half)) - dB(reference);
  return { cycle: best, firing: best * 4, rpm: best * 120, orders };
}

/** The half orders together, against the firing order. A healthy four hardly has any. */
export function limp(b: Beat): number {
  return dB([0.5, 1.5, 2.5, 3.5].reduce((sum, k) => sum + 10 ** (b.orders[String(k)]! / 10), 0));
}

/**
 * Finds places where the sound tears: treble far above anything within 25 milliseconds around it,
 * gone again within two. Returns seconds. Engines knock and click by nature, so a place only
 * counts when it also stands out from the loudest moments of the whole sound.
 */
export function clicks(x: Float32Array, rate: number, factor = 5): number[] {
  const frame = Math.round(rate / 1000);
  const levels: number[] = [];
  for (let at = 4; at + frame <= x.length; at += frame) {
    let top = 0;
    for (let i = at; i < at + frame; i++) {
      const d = Math.abs(x[i]! - 4 * x[i - 1]! + 6 * x[i - 2]! - 4 * x[i - 3]! + x[i - 4]!);
      if (d > top) top = d;
    }
    levels.push(top);
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const usual = Math.max(1e-5, sorted[Math.floor(sorted.length * 0.99)] ?? 0);
  return levels.flatMap((level, i) => {
    if (level < usual * 2) return [];
    const around = [...levels.slice(Math.max(0, i - 25), Math.max(0, i - 1)), ...levels.slice(i + 2, i + 26)].sort((a, b) => a - b);
    const near = around[Math.floor(around.length * 0.9)] ?? 0;
    return level > Math.max(near, usual * 0.2) * factor ? [(i * frame) / rate] : [];
  });
}

/**
 * How much sharper a sound is right at certain moments than just before and after them, in dB.
 * Machines click by themselves all the time, so one jump proves little. The middle value over many
 * jumps shows a click that comes with every one of them, long before it could be seen in the wave.
 */
export function seams(x: Float32Array, rate: number, times: readonly number[]): number {
  const smooth = 1 - Math.exp((-2 * Math.PI * 1800) / rate);
  const treble = new Float32Array(x.length);
  let a = 0;
  let b = 0;
  for (let i = 0; i < x.length; i++) {
    a += smooth * (x[i]! - a);
    b += smooth * (x[i]! - a - b);
    treble[i] = x[i]! - a - b;
  }
  const frame = Math.round(rate / 1000);
  const middle = (offset: number): number => {
    const powers = times.map((t) => {
      const from = Math.round(t * rate) + offset * frame;
      let sum = 1e-14;
      for (let i = from; i < from + frame; i++) sum += (treble[i] ?? 0) ** 2;
      return sum;
    }).sort((p, q) => p - q);
    return powers[powers.length >> 1]!;
  };
  const average = (from: number, to: number): number => {
    let sum = 0;
    for (let k = from; k < to; k++) sum += middle(k);
    return sum / (to - from);
  };
  const usual = Math.max(average(-14, -1), average(12, 26));
  return dB(Math.max(middle(0), middle(1), middle(2), middle(3))) - dB(usual);
}

export interface Numbers {
  seconds: number;
  rms: number;
  peak: number;
  crest: number;
  lufs: number;
  dc: number;
  centre: number;
  silent: number;
  clicks: number;
}

export function numbers(x: Float32Array, rate: number): Numbers {
  let sum = 0;
  let square = 0;
  let top = 0;
  for (const v of x) {
    sum += v;
    square += v * v;
    if (Math.abs(v) > top) top = Math.abs(v);
  }
  const rms = dB(square / x.length);
  const peak = 20 * Math.log10(Math.max(1e-7, top));
  const frame = Math.round(rate * 0.02);
  let quiet = 0;
  let frames = 0;
  for (let at = 0; at + frame <= x.length; at += frame) {
    let e = 0;
    for (let i = at; i < at + frame; i++) e += x[i]! ** 2;
    frames++;
    if (dB(e / frame) < -70) quiet++;
  }
  return {
    seconds: x.length / rate,
    rms,
    peak,
    crest: peak - rms,
    lufs: loudness([x], rate),
    dc: sum / x.length,
    centre: centre(spectrum(x, rate)),
    silent: quiet / Math.max(1, frames),
    clicks: clicks(x, rate).length,
  };
}
