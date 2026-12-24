import type { Rng } from '../../engine/rng.ts';

// The workshop: plain sample-by-sample building blocks. No WebAudio in here, so it runs in Node too.

/** Sample rate of effects. The browser converts if the sound card runs at another one. */
export const SR = 48000;
/** Sample rate of voices: nothing in them lies above 9 kHz, and they cost half as much to make. */
export const VOICE_SR = 24000;

/** A take that is made in pieces: it yields every few milliseconds, so that a frame can end in between. */
export type Slow<T> = Generator<void, T>;
/** Long loops yield whenever `(i & PIECE) === PIECE`. */
export const PIECE = 4095;

export const TAU = Math.PI * 2;
/** What is no number counts as `lo`: whatever the game says ends up at a knob of the sound card, and those throw. */
export const clamp = (x: number, lo = 0, hi = 1): number => (x > hi ? hi : x >= lo ? x : lo);
/** A number for the sound card, whatever comes in. */
export const num = (x: number | undefined, or = 0): number => (Number.isFinite(x) ? x! : or);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 below a, 1 above b, smooth between. */
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const semis = (n: number): number => 2 ** (n / 12);
export const dB = (n: number): number => 10 ** (n / 20);
/** Equal steps in pitch between two frequencies. */
export const glide = (a: number, b: number, t: number): number => a * (b / a) ** clamp(t);

export const seconds = (s: number, sr = SR): Float32Array<ArrayBuffer> => new Float32Array(Math.ceil(s * sr));

/** White noise, -1..1. Much faster than Rng.next(), which seeds it. */
export class Noise {
  private s: number;
  constructor(rng: Rng) {
    this.s = rng.u32() | 1;
  }
  tick(): number {
    let s = this.s;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.s = s;
    return s / 2147483648;
  }
}

/** Slow random movement, -1..1, about `rate` turns per second. */
export class Wander {
  private a: number;
  private b: number;
  private t = 0;
  private readonly inc: number;
  constructor(private readonly noise: Noise, rate: number, sr = SR) {
    this.a = noise.tick();
    this.b = noise.tick();
    this.inc = rate / sr;
  }
  tick(): number {
    this.t += this.inc;
    if (this.t >= 1) {
      this.t -= 1;
      this.a = this.b;
      this.b = this.noise.tick();
    }
    const t = this.t;
    return this.a + (this.b - this.a) * t * t * (3 - 2 * t);
  }
}

/** State-variable filter: stays stable while its frequency moves. After tick(), read lp, bp (peak gain 1) or hp. */
export class Svf {
  lp = 0;
  bp = 0;
  hp = 0;
  private s1 = 0;
  private s2 = 0;
  private g = 0;
  private k = 1;
  private a = 1;
  constructor(f = 1000, q = 0.7, private readonly sr = SR) {
    this.set(f, q);
  }
  set(f: number, q: number): this {
    this.g = Math.tan(Math.PI * Math.min(f / this.sr, 0.49));
    this.k = 1 / q;
    this.a = 1 / (1 + this.g * (this.g + this.k));
    return this;
  }
  tick(x: number): number {
    const hp = (x - (this.g + this.k) * this.s1 - this.s2) * this.a;
    const b = this.g * hp + this.s1;
    const l = this.g * b + this.s2;
    this.s1 = this.g * hp + b;
    this.s2 = this.g * b + l;
    this.hp = hp;
    this.bp = b * this.k;
    this.lp = l;
    return this.bp;
  }
}

/** One-pole low-pass. */
export class Lp1 {
  y = 0;
  private c = 1;
  constructor(f: number, private readonly sr = SR) {
    this.set(f);
  }
  set(f: number): void {
    this.c = 1 - Math.exp((-TAU * f) / this.sr);
  }
  tick(x: number): number {
    return (this.y += (x - this.y) * this.c);
  }
}

export interface Mode {
  /** Hz */
  f: number;
  /** Seconds to fall to 1/e */
  tau: number;
  gain: number;
}

/** Struck things: a bank of ringing resonators. Feed it knocks through tick(). */
export class Modes {
  private readonly n: number;
  private readonly c: Float64Array;
  private readonly r: Float64Array;
  private readonly g: Float64Array;
  private readonly y1: Float64Array;
  private readonly y2: Float64Array;
  constructor(modes: readonly Mode[], sr = SR) {
    const ok = modes.filter((m) => m.f < sr * 0.45);
    this.n = ok.length;
    this.c = new Float64Array(this.n);
    this.r = new Float64Array(this.n);
    this.g = new Float64Array(this.n);
    this.y1 = new Float64Array(this.n);
    this.y2 = new Float64Array(this.n);
    ok.forEach((m, i) => {
      const r = Math.exp(-1 / (m.tau * sr));
      this.c[i] = 2 * r * Math.cos((TAU * m.f) / sr);
      this.r[i] = r * r;
      this.g[i] = m.gain * Math.sin((TAU * m.f) / sr);
    });
  }
  tick(x: number): number {
    let sum = 0;
    for (let i = 0; i < this.n; i++) {
      const y = this.g[i]! * x + this.c[i]! * this.y1[i]! - this.r[i]! * this.y2[i]!;
      this.y2[i] = this.y1[i]!;
      this.y1[i] = y;
      sum += y;
    }
    return sum;
  }
}

/** Adds a sine whose pitch and loudness follow functions of time in seconds; both are read every 16 samples. */
export function addTone(
  out: Float32Array, at: number, dur: number, freq: (t: number) => number, amp: (t: number) => number,
  { h2 = 0, h3 = 0, sr = SR }: { h2?: number; h3?: number; sr?: number } = {},
): void {
  const i0 = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - i0);
  let ph = 0;
  let a = amp(0);
  for (let i = 0; i < n; ) {
    const t = i / sr;
    const inc = (TAU * freq(t)) / sr;
    const a1 = amp(t + 16 / sr);
    const da = (a1 - a) / 16;
    for (let j = 0; j < 16 && i < n; j++, i++) {
      const s = Math.sin(ph);
      // Harmonics by angle formulas, one sine per sample.
      const c2 = 2 * Math.cos(ph) * s;
      const s3 = s * (3 - 4 * s * s);
      out[i0 + i]! += (s + h2 * c2 + h3 * s3) * a;
      ph += inc;
      a += da;
    }
    if (ph > 1e4) ph %= TAU;
  }
}

/** How much a filter of this width has to be turned up for its noise to be as strong as unfiltered noise with peaks near 1. */
const makeUp = (f: number, q: number, sr: number, kind: 'bp' | 'lp' | 'hp'): number =>
  kind === 'hp' ? 0.6 : 0.57 * Math.sqrt(sr / 2 / (1.57 * Math.max(40, kind === 'bp' ? f / q : f)));

/** Adds noise through a moving band-pass (or low-pass). An `amp` of 1 is as strong as a tone of 1, however narrow the filter. */
export function addNoise(
  out: Float32Array, noise: Noise, at: number, dur: number, freq: (t: number) => number, q: number, amp: (t: number) => number,
  { kind = 'bp', sr = SR }: { kind?: 'bp' | 'lp' | 'hp'; sr?: number } = {},
): void {
  const f = new Svf(freq(0), q, sr);
  const i0 = Math.round(at * sr);
  const n = Math.min(Math.round(dur * sr), out.length - i0);
  let a = amp(0) * makeUp(freq(0), q, sr, kind);
  for (let i = 0; i < n; ) {
    const t = i / sr, hz = Math.max(20, freq(t));
    f.set(hz, q);
    const a1 = amp(t + 16 / sr) * makeUp(hz, q, sr, kind);
    const da = (a1 - a) / 16;
    for (let j = 0; j < 16 && i < n; j++, i++) {
      f.tick(noise.tick());
      out[i0 + i]! += f[kind] * a;
      a += da;
    }
  }
}

/** Fast start, exponential fall. */
export const hit = (attack: number, tau: number) => (t: number): number =>
  t < attack ? t / attack : Math.exp(-(t - attack) / tau);
/** Up, hold, down; smooth corners. */
export const hump = (up: number, dur: number, down: number) => (t: number): number =>
  smooth(0, up, t) * (1 - smooth(dur - down, dur, t));

/** Mixes `src` into `out` at a time, with gain and speed (linear interpolation). */
export function mixIn(out: Float32Array, src: Float32Array, at: number, gain = 1, rate = 1, sr = SR, wrap = false): void {
  const i0 = Math.round(at * sr);
  const n = Math.floor((src.length - 1) / rate);
  const len = out.length;
  let p = 0;
  let i = i0;
  if (wrap) i %= len;
  for (let k = 0; k < n; k++, p += rate, i++) {
    if (i >= len) {
      if (!wrap) return;
      i -= len;
    }
    const j = p | 0;
    const a = src[j]!;
    out[i]! += (a + (src[j + 1]! - a) * (p - j)) * gain;
  }
}

/** Rounds peaks off like warm tape, whatever the level that comes in. `drive` 1 is gentle. */
export function warm(b: Float32Array, drive = 1): Float32Array {
  const k = drive / Math.max(1e-6, peak(b));
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i]! * k);
  return b;
}

export function lowpass(b: Float32Array, f: number, sr = SR, q = 0.7): Float32Array {
  const s = new Svf(f, q, sr);
  for (let i = 0; i < b.length; i++) {
    s.tick(b[i]!);
    b[i] = s.lp;
  }
  return b;
}

export function highpass(b: Float32Array, f: number, sr = SR, q = 0.7): Float32Array {
  const s = new Svf(f, q, sr);
  for (let i = 0; i < b.length; i++) {
    s.tick(b[i]!);
    b[i] = s.hp;
  }
  return b;
}

export function peak(b: Float32Array): number {
  let m = 0;
  for (let i = 0; i < b.length; i++) {
    const a = Math.abs(b[i]!);
    if (a > m) m = a;
  }
  return m;
}

/** Makes a one-shot clean: no DC, silent first and last sample, no clicks, no dead tail. */
export function finish(b: Float32Array<ArrayBuffer>, sr = SR, fadeIn = 0.0006, fadeOut = 0.012): Float32Array<ArrayBuffer> {
  highpass(b, 28, sr);
  const floor = peak(b) * 0.0008;
  let end = b.length;
  while (end > 1 && Math.abs(b[end - 1]!) < floor) end--;
  end = Math.min(b.length, end + Math.round(fadeOut * sr));
  const out = b.slice(0, Math.max(end, 8));
  edge(out, Math.round(fadeIn * sr), Math.round(fadeOut * sr));
  return out;
}

function edge(b: Float32Array, a: number, z: number): void {
  const n = b.length;
  const up = Math.max(1, Math.min(a, n >> 1));
  const down = Math.max(1, Math.min(z, n >> 1));
  for (let i = 0; i < up; i++) b[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / up);
  for (let i = 0; i < down; i++) b[n - 1 - i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / down);
}

/** Turns a take into a seamless loop: its last `fade` seconds are laid over its beginning. */
export function loopify(b: Float32Array, fade: number, sr = SR): Float32Array<ArrayBuffer> {
  highpass(b, 28, sr);
  const f = Math.round(fade * sr);
  const n = b.length - f;
  const out = new Float32Array(n);
  out.set(b.subarray(0, n));
  for (let i = 0; i < f; i++) {
    const t = i / f;
    out[i] = b[i]! * Math.sqrt(t) + b[n + i]! * Math.sqrt(1 - t);
  }
  return out;
}
