/**
 * What every voice is made of. Nothing in this folder knows where it runs: the same classes make
 * sound in the AudioWorklet and write WAV files in Node.
 *
 * House rules: memory is taken in the constructor and never while rendering, chance comes from a
 * seeded `Rand`, and running state lives in typed arrays, which V8 handles without garbage.
 */

/**
 * A thing that makes sound. `set` may be called at any time with any part of the parameters;
 * the voice smooths what would click. `render` ADDS `n` samples to one buffer per output.
 */
export interface Voice<P> {
  /** Names of the outputs, in the order `render` expects the buffers. */
  readonly outputs: readonly string[];
  set(params: Partial<P>): void;
  render(out: readonly Float32Array[], n: number): void;
}

/** Longest stretch rendered with one set of smoothed parameters: 1.3 ms at 48 kHz. */
export const CHUNK = 64;

export function clamp(x: number, low: number, high: number): number {
  return x < low ? low : x > high ? high : x;
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 0 below `from`, 1 above `to`, smooth in between. Also works with `from` above `to`. */
export function step(from: number, to: number, x: number): number {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/** How much a one-pole filter moves per call when it is called `rate` times a second. */
export function pole(seconds: number, rate: number): number {
  return 1 - Math.exp(-1 / Math.max(1e-9, seconds * rate));
}

/** The same for a low-pass with a corner at `hz`. */
export function lowpass(hz: number, rate: number): number {
  return 1 - Math.exp((-2 * Math.PI * Math.min(hz, rate * 0.45)) / rate);
}

/** Reads a parameter that may be missing or broken without letting it into the running state. */
export function sane(value: number | undefined, low: number, high: number, fallback: number): number {
  return value === undefined || !Number.isFinite(value) ? fallback : clamp(value, low, high);
}

/** xorshift32. One word of state, so a voice sounds the same every time it is rendered. */
export class Rand {
  readonly #state = new Int32Array(1);

  constructor(seed: number) {
    // Zero is the one state xorshift never leaves.
    this.#state[0] = (seed | 0) || 0x1f123bb5;
  }

  /** White, -1 to 1. */
  white(): number {
    let x = this.#state[0]!;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.#state[0] = x;
    return x * 4.656612873077393e-10;
  }

  /** 0 to 1. */
  unit(): number {
    return this.white() * 0.5 + 0.5;
  }

  /** Bell-shaped, spread 1, never beyond 3: no machine jumps out of its own skin. */
  bell(): number {
    return this.white() + this.white() + this.white();
  }
}

/**
 * A row of decaying resonances: the natural frequencies of a struck piece of metal. Each is a
 * band-pass that passes its own frequency at `gain`, whatever its damping, so damping and
 * loudness can be tuned apart.
 */
export class Modes {
  readonly count: number;
  readonly #rate: number;
  readonly #a1: Float64Array;
  readonly #a2: Float64Array;
  readonly #b: Float64Array;
  readonly #y1: Float64Array;
  readonly #y2: Float64Array;
  /** The last two inputs, for the zeros that keep steady pressure out. */
  readonly #x = new Float64Array(2);

  constructor(rate: number, count: number) {
    this.count = count;
    this.#rate = rate;
    this.#a1 = new Float64Array(count);
    this.#a2 = new Float64Array(count);
    this.#b = new Float64Array(count);
    this.#y1 = new Float64Array(count);
    this.#y2 = new Float64Array(count);
  }

  /** `loss` is the loss factor: 0.002 rings like a bell, 0.05 is a bolted iron block full of oil. */
  tune(index: number, hz: number, loss: number, gain: number): void {
    const audible = hz < this.#rate * 0.45;
    const w = (2 * Math.PI * Math.min(hz, this.#rate * 0.45)) / this.#rate;
    const r = Math.exp((-w * loss) / 2);
    this.#a1[index] = 2 * r * Math.cos(w);
    this.#a2[index] = -r * r;
    this.#b[index] = audible ? ((1 - r * r) / 2) * gain : 0;
  }

  /** Filters `input` into `out` (added). */
  run(input: Float64Array, out: Float64Array, n: number): void {
    const a1 = this.#a1;
    const a2 = this.#a2;
    const b = this.#b;
    const y1 = this.#y1;
    const y2 = this.#y2;
    const xs = this.#x;
    const x1 = xs[0]!;
    const x2 = xs[1]!;
    for (let k = 0; k < this.count; k++) {
      const c1 = a1[k]!;
      const c2 = a2[k]!;
      const g = b[k]!;
      let u = y1[k]!;
      let v = y2[k]!;
      let p = x1;
      let q = x2;
      for (let i = 0; i < n; i++) {
        const x = input[i]!;
        const y = c1 * u + c2 * v + g * (x - q);
        q = p;
        p = x;
        v = u;
        u = y;
        out[i] = out[i]! + y;
      }
      // Numbers near the smallest a double can hold are a hundred times slower to work with.
      y1[k] = Math.abs(u) < 1e-20 ? 0 : u;
      y2[k] = Math.abs(v) < 1e-20 ? 0 : v;
    }
    xs[1] = n > 1 ? input[n - 2]! : x1;
    xs[0] = input[n - 1]!;
  }

  clear(): void {
    this.#y1.fill(0);
    this.#y2.fill(0);
    this.#x.fill(0);
  }
}

/** Smears a sound over a few milliseconds without colouring it: the clutter it bounces around in. */
export class Diffuser {
  readonly #lines: Float64Array;
  readonly #delays: readonly number[];
  readonly #gain: number;
  readonly #size: number;
  #at = 0;

  constructor(rate: number, millis: readonly number[], gain: number) {
    this.#delays = millis.map((ms) => Math.max(1, Math.round((ms / 1000) * rate)));
    this.#size = 1 << Math.ceil(Math.log2(Math.max(...this.#delays) + 1));
    this.#lines = new Float64Array(this.#size * this.#delays.length);
    this.#gain = gain;
  }

  run(buffer: Float64Array, n: number): void {
    const mask = this.#size - 1;
    const g = this.#gain;
    const lines = this.#lines;
    for (let k = 0; k < this.#delays.length; k++) {
      const base = k * this.#size;
      const delay = this.#delays[k]!;
      let at = this.#at;
      for (let i = 0; i < n; i++) {
        const old = lines[base + ((at - delay) & mask)]!;
        const w = buffer[i]! + g * old + 1e-18;
        lines[base + at] = w;
        buffer[i] = old - g * w;
        at = (at + 1) & mask;
      }
    }
    this.#at = (this.#at + n) & mask;
  }
}
