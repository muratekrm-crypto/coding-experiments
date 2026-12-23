// The workbench: noise, filters, things that ring, and a stretch of tape to lay them on. All of it plain arithmetic on
// samples, so that a sound is the same in the game, in an offline render and in a test without a browser.
import { Random } from './random.ts';

/** All our own buffers have this rate, whatever the sound card runs at; the context converts. */
export const RATE = 48_000;

/** Moving values are looked up once every so many samples and joined by straight lines: a third of a millisecond. */
const STEP = 16;

export type Curve = (t: number) => number;
export type Wave = Float32Array<ArrayBuffer>;

export const samples = (seconds: number): number => Math.max(1, Math.round(seconds * RATE));
export const blank = (seconds: number): Wave => new Float32Array(samples(seconds));
export const db = (d: number): number => 10 ** (d / 20);
export const clamp = (v: number, low = 0, high = 1): number => (v < low ? low : v > high ? high : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** From 0 to 1 while t goes from a to b, without corners. */
export const ease = (a: number, b: number, t: number): number => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/** Straight lines through the points; flat before the first and after the last. */
export function lines(...points: readonly (readonly [time: number, value: number])[]): Curve {
  return (t) => {
    let i = 0;
    while (i < points.length && points[i][0] <= t) i++;
    if (i === 0) return points[0][1];
    if (i === points.length) return points[i - 1][1];
    const [t0, v0] = points[i - 1];
    const [t1, v1] = points[i];
    return mix(v0, v1, (t - t0) / (t1 - t0));
  };
}

/** The same, but gliding evenly in octaves: for pitches. */
export function glide(...points: readonly (readonly [time: number, hertz: number])[]): Curve {
  const f = lines(...points.map(([t, v]) => [t, Math.log(v)] as const));
  return (t) => Math.exp(f(t));
}

/** Up in `attack`, then dying away; `decay` is the time to a third. */
export const hit = (attack: number, decay: number): Curve => (t) =>
  t < 0 ? 0 : t < attack ? ease(0, attack, t) : Math.exp(-(t - attack) / decay);

/** Up, along, and down again without corners. */
export const swell = (rise: number, end: number, fall: number): Curve => (t) =>
  ease(0, rise, t) * (1 - ease(end - fall, end, t));

/** A slow wander between -1 and 1 that never settles: `speed` turns a second. */
export function wander(r: Random, speed: number): Curve {
  const n = 64;
  const v = Array.from({ length: n }, () => r.swing());
  const start = r.between(0, n);
  return (t) => {
    const x = start + t * speed;
    const i = Math.floor(x);
    const u = x - i;
    return mix(v[((i % n) + n) % n], v[(((i + 1) % n) + n) % n], u * u * (3 - 2 * u));
  };
}

// Noise ---------------------------------------------------------------------------------------------------------------

/** Noise is made once, five seconds of each colour, and every sound cuts its own piece from it: ten times quicker, and no ear can tell. */
function bed(make: (r: Random, n: number) => Wave, seed: number): (r: Random, seconds: number) => Wave {
  let whole: Wave | undefined;
  return (r, seconds) => {
    whole ??= make(new Random(seed), samples(5));
    const out = blank(seconds);
    const from = Math.floor(r.next() * whole.length);
    // Longer ones go round, and turn over each time so that they do not repeat outright.
    for (let done = 0, at = from, sign = 1; done < out.length; at = 0, sign = -sign) {
      const piece = whole.subarray(at, at + out.length - done);
      if (sign > 0) out.set(piece, done);
      else for (let i = 0; i < piece.length; i++) out[done + i] = -piece[i];
      done += piece.length;
    }
    return out;
  };
}

export const white = bed((r, n) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = r.next() * 2 - 1;
  return out;
}, 11);

/** Equal power in every octave (Kellet's filter): the plainest wind and water. */
export const pink = bed((r, n) => {
  const out = new Float32Array(n);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const w = r.next() * 2 - 1;
    a = 0.99765 * a + w * 0.099046;
    b = 0.963 * b + w * 0.2965164;
    c = 0.57 * c + w * 1.0526913;
    out[i] = (a + b + c + w * 0.1848) * 0.3;
  }
  return out;
}, 12);

/** Falls 6 dB an octave: earth, weight, far thunder. */
export const brown = bed((r, n) => {
  const out = new Float32Array(n);
  let a = 0;
  for (let i = 0; i < n; i++) {
    a = 0.9965 * a + (r.next() * 2 - 1) * 0.06;
    out[i] = a;
  }
  return out;
}, 13);

// Filters -------------------------------------------------------------------------------------------------------------

/** A state variable filter: it may be tuned while it runs, without clicks. */
export class Filter {
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = 1;
  private s1 = 0;
  private s2 = 0;

  constructor(hertz = 1000, q = 0.707) {
    this.tune(hertz, q);
  }

  tune(hertz: number, q: number): this {
    const g = Math.tan((Math.PI * clamp(hertz, 5, RATE * 0.45)) / RATE);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }

  /** Filters `x` from one sample to another in place; the band is as loud at its middle as what goes in. */
  run(x: Wave, from: number, to: number, kind: 'low' | 'band' | 'high'): void {
    const { a1, a2, a3, k } = this;
    let { s1, s2 } = this;
    // What of the band, the low and the whole goes out.
    const b = kind === 'low' ? 0 : kind === 'band' ? k : -k;
    const l = kind === 'low' ? 1 : kind === 'band' ? 0 : -1;
    const w = kind === 'high' ? 1 : 0;
    for (let i = from; i < to; i++) {
      const v0 = x[i];
      const v3 = v0 - s2;
      const v1 = a1 * s1 + a2 * v3;
      const v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      x[i] = w * v0 + b * v1 + l * v2;
    }
    this.s1 = s1;
    this.s2 = s2;
  }
}

/** Filters a stretch in place and gives it back. */
export function filter(x: Wave, kind: 'low' | 'band' | 'high', hertz: number | Curve, q = 0.707): Wave {
  const f = new Filter(typeof hertz === 'number' ? hertz : 1000, q);
  if (typeof hertz === 'number') f.run(x, 0, x.length, kind);
  else {
    for (let i = 0; i < x.length; i += STEP) {
      f.tune(hertz(i / RATE), q);
      f.run(x, i, Math.min(i + STEP, x.length), kind);
    }
  }
  return x;
}

/** Gives a stretch a loudness over time, in place. */
export function shape(x: Wave, level: Curve): Wave {
  let a = level(0);
  for (let i = 0; i < x.length; i += STEP) {
    const b = level((i + STEP) / RATE);
    const end = Math.min(i + STEP, x.length);
    for (let j = i; j < end; j++) x[j] *= a + ((b - a) * (j - i)) / STEP;
    a = b;
  }
  return x;
}

export function gain(x: Wave, g: number): Wave {
  for (let i = 0; i < x.length; i++) x[i] *= g;
  return x;
}

/** Makes the highest peak 1, so that parts of any origin can be weighed against each other. */
export function whole(x: Wave): Wave {
  let top = 1e-9;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > top) top = Math.abs(x[i]);
  return gain(x, 1 / top);
}

/** Adds the others to the first, which must be the longest. */
export function sum(first: Wave, ...others: Wave[]): Wave {
  for (const x of others) for (let i = 0; i < x.length && i < first.length; i++) first[i] += x[i];
  return first;
}

// Things that ring ----------------------------------------------------------------------------------------------------

export interface Partial { hertz: number; /** seconds to a third */ decay: number; gain: number }

/** Something struck once: a sum of dying sines. */
export function ring(partials: readonly Partial[], seconds: number, softness = 0): Wave {
  const out = blank(seconds);
  for (const { hertz, decay, gain: g } of partials) {
    if (hertz > RATE * 0.45) continue;
    const w = (2 * Math.PI * hertz) / RATE;
    const d = Math.exp(-1 / (decay * RATE));
    const c = 2 * d * Math.cos(w);
    const dd = d * d;
    let y1 = 0;
    let y2 = -(g * Math.sin(w)) / d;
    const n = Math.min(out.length, samples(decay * 9));
    for (let i = 0; i < n; i++) {
      const y = c * y1 - dd * y2;
      y2 = y1;
      y1 = y;
      out[i] += y;
    }
  }
  return softness > 0 ? shape(out, (t) => ease(0, softness, t)) : out;
}

/** Something driven: `x` heard through a body with these partials. */
export function body(x: Wave, partials: readonly Partial[], dry = 0): Wave {
  const out = new Float32Array(x.length);
  for (const { hertz, decay, gain: g } of partials) {
    const part = filter(x.slice(), 'band', hertz, Math.max(0.6, Math.PI * hertz * decay));
    for (let i = 0; i < x.length; i++) out[i] += g * part[i];
  }
  if (dry) for (let i = 0; i < x.length; i++) out[i] += dry * x[i];
  return out;
}

// Tape ----------------------------------------------------------------------------------------------------------------

/** Where in the picture: -1 left, 1 right. Equal power, so that a thing that moves does not grow or shrink. */
export const sides = (pan: number): [left: number, right: number] => {
  const a = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
};

/** Two tracks on which a sound is put together from its parts. */
export class Tape {
  readonly left: Wave;
  readonly right: Wave;

  constructor(seconds: number) {
    this.left = blank(seconds);
    this.right = blank(seconds);
  }

  get seconds(): number {
    return this.left.length / RATE;
  }

  /** Lays `x` down at a time. `speed` 2 is an octave up and half as long. */
  add(x: Wave, at = 0, level = 1, pan = 0, speed = 1): this {
    const [l, r] = sides(pan);
    const start = Math.round(at * RATE);
    const { left, right } = this;
    const n = Math.min(speed === 1 ? x.length : Math.floor((x.length - 1) / speed), left.length - start);
    const first = Math.max(0, -start);
    const a = l * level;
    const b = r * level;
    if (speed === 1) {
      for (let i = first, j = start + first; i < n; i++, j++) {
        left[j] += a * x[i];
        right[j] += b * x[i];
      }
      return this;
    }
    for (let i = first; i < n; i++) {
      const p = i * speed;
      const k = p | 0;
      const v = x[k] + (x[k + 1] - x[k]) * (p - k);
      left[start + i] += a * v;
      right[start + i] += b * v;
    }
    return this;
  }

  /** Lays `x` down while it moves; `pan` is asked with the time on the tape. */
  sweep(x: Wave, at: number, level: number, pan: Curve): this {
    const start = Math.round(at * RATE);
    const n = Math.min(x.length, this.left.length - start);
    let [l0, r0] = sides(pan(at));
    for (let i = 0; i < n; i += STEP) {
      const [l1, r1] = sides(pan(at + (i + STEP) / RATE));
      const end = Math.min(i + STEP, n);
      for (let j = i; j < end; j++) {
        const u = (j - i) / STEP;
        this.left[start + j] += level * x[j] * (l0 + (l1 - l0) * u);
        this.right[start + j] += level * x[j] * (r0 + (r1 - r0) * u);
      }
      l0 = l1;
      r0 = r1;
    }
    return this;
  }
}

/** Joins the end of a stretch to its beginning, for sounds that go round. `x` loses `seconds` of its length. */
export function loop(x: Wave, seconds: number): Wave {
  const n = samples(seconds);
  const out = x.slice(0, x.length - n);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * (Math.PI / 2);
    out[i] = x[i] * Math.sin(a) + x[out.length + i] * Math.cos(a);
  }
  return out;
}

// Voices --------------------------------------------------------------------------------------------------------------

export interface Throat {
  pitch: Curve;
  level: Curve;
  /** Each: where it is over time, how wide it is in hertz, how strong. */
  formants: readonly { hertz: number | Curve; width: number; gain: number }[];
  /** Share of breath in the buzz, 0 to 1. */
  breath?: number;
  /** How uneven the buzz is from one pulse to the next, 0 to 1. */
  rough?: number;
}

/** A voice: pulses of air, some breath, and a mouth that changes its shape. */
export function voice(r: Random, seconds: number, { pitch, level, formants, breath = 0.1, rough = 0.03 }: Throat): Wave {
  const n = samples(seconds);
  const buzz = new Float32Array(n);
  let phase = 0;
  let size = 1;
  let speed = 0;
  let stretch = 1;
  let last = 0;
  for (let i = 0; i < n; i++) {
    if (i % STEP === 0) speed = pitch(i / RATE) / RATE;
    phase += speed * stretch;
    if (phase >= 1) {
      phase -= 1;
      size = 1 + r.swing() * rough * 3;
      stretch = 1 + r.swing() * rough;
    }
    // Rosenberg's pulse: the folds open slowly and shut fast. What is heard is how quickly the flow changes.
    const flow = phase < 0.42 ? 0.5 - 0.5 * Math.cos((Math.PI * phase) / 0.42)
      : phase < 0.6 ? Math.cos((Math.PI / 2) * ((phase - 0.42) / 0.18)) : 0;
    const v = flow * size;
    buzz[i] = (v - last) / (speed * 8 + 1e-9) + breath * (0.35 + flow) * (r.next() * 2 - 1);
    last = v;
  }
  shape(buzz, level);
  const out = new Float32Array(n);
  for (const { hertz, width, gain: g } of formants) {
    const at = typeof hertz === 'number' ? () => hertz : hertz;
    const part = buzz.slice();
    const f = new Filter();
    for (let i = 0; i < n; i += STEP) {
      const h = at(i / RATE);
      f.tune(h, h / width);
      f.run(part, i, Math.min(i + STEP, n), 'band');
    }
    for (let i = 0; i < n; i++) out[i] += g * part[i];
  }
  return out;
}

/** A pure tone that follows a pitch: whistles, birds, ice. `edge` adds a little of the octave. */
export function tone(seconds: number, pitch: Curve, level: Curve, edge = 0): Wave {
  const out = blank(seconds);
  let phase = 0;
  let f0 = pitch(0);
  for (let i = 0; i < out.length; i += STEP) {
    const f1 = pitch((i + STEP) / RATE);
    const end = Math.min(i + STEP, out.length);
    for (let j = i; j < end; j++) {
      phase += ((f0 + ((f1 - f0) * (j - i)) / STEP) * 2 * Math.PI) / RATE;
      out[j] = Math.sin(phase) + (edge ? edge * Math.sin(2 * phase) : 0);
    }
    if (phase > 6283) phase %= 2 * Math.PI;
    f0 = f1;
  }
  return shape(out, level);
}
