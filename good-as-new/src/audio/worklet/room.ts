/**
 * The space sounds happen in, and the last guard before the loudspeaker. Both are voices' little
 * sisters: they take a sound and change it, run in the worklet and in Node, and use no recorded
 * impulse. Pure, like everything in `dsp`.
 */
import { clamp, lowpass, pole } from '../dsp/core.ts';

export interface Place {
  /** Seconds until an echo is a thousand times weaker, at 500 Hz. */
  readonly seconds: number;
  /** Where the walls start to swallow treble, in Hz. */
  readonly bright: number;
  /** Delays between the walls in milliseconds. */
  readonly walls: readonly [number, number, number, number, number, number, number, number];
  /** First reflections: milliseconds, loudness, side (-1 left, 1 right). */
  readonly early: readonly (readonly [ms: number, gain: number, side: number])[];
  /** Loudness of the tail and of the first reflections. */
  readonly tail: number;
  readonly near: number;
}

export const PLACES = {
  /** Concrete, tin roof, shelves full of rags; the front is open to the street. */
  shop: {
    seconds: 0.7,
    bright: 3600,
    walls: [17.3, 20.9, 24.7, 28.1, 31.9, 36.7, 41.3, 46.1],
    early: [[4.7, 0.5, -0.7], [7.9, 0.42, 0.8], [11.3, 0.36, 0.2], [14.9, 0.3, -0.9], [19.1, 0.24, 0.6], [23.6, 0.2, -0.3]],
    tail: 0.15,
    near: 0.34,
  },
  /** Vinyl, glass and felt an arm's length away. */
  cabin: {
    seconds: 0.09,
    bright: 1700,
    walls: [2.9, 3.7, 4.3, 5.3, 5.9, 6.7, 7.3, 8.3],
    early: [[1.1, 0.5, -0.8], [1.7, 0.45, 0.8], [2.6, 0.4, 0.1], [3.9, 0.25, -0.4]],
    tail: 0.3,
    near: 0.3,
  },
  /** The ground, and shop fronts across the street. */
  outside: {
    seconds: 0.55,
    bright: 2200,
    walls: [39.1, 45.7, 52.3, 61.1, 68.9, 74.7, 83.9, 91.3],
    early: [[3.1, 0.5, 0], [31.7, 0.16, -0.8], [44.9, 0.15, 0.9], [62.3, 0.08, -0.4]],
    tail: 0.045,
    near: 0.3,
  },
} as const satisfies Record<string, Place>;

export type PlaceId = keyof typeof PLACES;

const LINES = 8;

/** Eight delays that feed each other. Takes one channel, gives two, and only the echo, not the sound. */
export class Room {
  readonly #rate: number;
  readonly #size: number;
  readonly #lines: Float64Array;
  readonly #delay = new Int32Array(LINES);
  readonly #gain = new Float64Array(LINES);
  readonly #low = new Float64Array(LINES);
  readonly #pre: Float64Array;
  readonly #taps = new Int32Array(8);
  readonly #left = new Float64Array(8);
  readonly #right = new Float64Array(8);
  #tapCount = 0;
  #damp = 0.5;
  #tail = 0;
  #at = 0;
  #place: PlaceId = 'shop';
  #wanted: PlaceId = 'shop';
  /** Fades out before the walls move and in again afterwards. */
  #open = 1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#size = 1 << Math.ceil(Math.log2(0.1 * sampleRate));
    this.#lines = new Float64Array(this.#size * LINES);
    this.#pre = new Float64Array(this.#size);
    this.#build();
  }

  set(place: PlaceId): void {
    if (place in PLACES) this.#wanted = place;
  }

  #build(): void {
    const place: Place = PLACES[this.#place];
    const ms = this.#rate / 1000;
    for (let k = 0; k < LINES; k++) {
      this.#delay[k] = Math.round(place.walls[k]! * ms);
      this.#gain[k] = 10 ** ((-3 * place.walls[k]!) / 1000 / place.seconds);
    }
    this.#damp = lowpass(place.bright, this.#rate);
    this.#tail = place.tail;
    this.#tapCount = place.early.length;
    for (let k = 0; k < place.early.length; k++) {
      const [time, gain, side] = place.early[k]!;
      this.#taps[k] = Math.round(time * ms);
      this.#left[k] = gain * place.near * Math.sqrt((1 - side) / 2);
      this.#right[k] = gain * place.near * Math.sqrt((1 + side) / 2);
    }
  }

  /** Adds the echo of `input` to `left` and `right`. */
  render(input: Float32Array, left: Float32Array, right: Float32Array, n: number): void {
    const mask = this.#size - 1;
    const size = this.#size;
    const lines = this.#lines;
    const low = this.#low;
    const fade = pole(0.02, this.#rate);
    const moving = this.#wanted !== this.#place;
    for (let i = 0; i < n; i++) {
      this.#open += fade * ((moving ? 0 : 1) - this.#open);
      const at = this.#at;
      const x = input[i]! + 1e-18;
      this.#pre[at] = x;
      let l = 0;
      let r = 0;
      for (let k = 0; k < this.#tapCount; k++) {
        const e = this.#pre[(at - this.#taps[k]!) & mask]!;
        l += e * this.#left[k]!;
        r += e * this.#right[k]!;
      }
      let sum = 0;
      for (let k = 0; k < LINES; k++) {
        const y = lines[k * size + ((at - this.#delay[k]!) & mask)]! * this.#gain[k]!;
        const z = low[k]! + this.#damp * (y - low[k]!);
        low[k] = z;
        sum += z;
      }
      const shared = sum * (2 / LINES);
      for (let k = 0; k < LINES; k++) lines[k * size + at] = x - (low[k]! - shared);
      l += this.#tail * (low[0]! - low[2]! + low[4]! - low[6]!);
      r += this.#tail * (low[1]! - low[3]! + low[5]! - low[7]!);
      left[i] = left[i]! + l * this.#open;
      right[i] = right[i]! + r * this.#open;
      this.#at = (at + 1) & mask;
    }
    if (moving && this.#open < 0.002) {
      this.#place = this.#wanted;
      this.#lines.fill(0);
      this.#low.fill(0);
      this.#build();
    }
  }
}

/**
 * Turns down before a peak arrives instead of cutting it off. Looks two milliseconds ahead and
 * lets go slowly enough not to be noticed.
 */
export class Limiter {
  /** Nothing leaves louder than this. -1 dB. */
  static readonly CEILING = 0.891;

  readonly #size: number;
  readonly #ahead: number;
  readonly #left: Float64Array;
  readonly #right: Float64Array;
  readonly #hold: number;
  readonly #down: number;
  readonly #up: number;
  #at = 0;
  #gain = 1;
  #need = 1;
  #held = 0;

  constructor(sampleRate: number) {
    this.#ahead = Math.round(0.002 * sampleRate);
    this.#size = 1 << Math.ceil(Math.log2(this.#ahead + 1));
    this.#left = new Float64Array(this.#size);
    this.#right = new Float64Array(this.#size);
    this.#hold = this.#ahead * 2;
    // Five time constants fit into the look-ahead, so the turn-down is done when the peak is there.
    this.#down = pole(0.0004, sampleRate);
    this.#up = pole(0.18, sampleRate);
  }

  /** Works in place. */
  render(left: Float32Array, right: Float32Array, n: number): void {
    const mask = this.#size - 1;
    const top = Limiter.CEILING;
    for (let i = 0; i < n; i++) {
      const l = left[i]!;
      const r = right[i]!;
      const peak = Math.max(Math.abs(l), Math.abs(r));
      const need = peak > top ? (top / peak) * 0.993 : 1;
      if (need <= this.#need) {
        this.#need = need;
        this.#held = this.#hold;
      } else if (this.#held > 0) this.#held--;
      else this.#need += this.#up * (need - this.#need);
      this.#gain += this.#down * (this.#need - this.#gain);
      const from = (this.#at - this.#ahead) & mask;
      const oldL = this.#left[from]!;
      const oldR = this.#right[from]!;
      this.#left[this.#at] = l;
      this.#right[this.#at] = r;
      this.#at = (this.#at + 1) & mask;
      left[i] = clamp(oldL * this.#gain, -top, top);
      right[i] = clamp(oldR * this.#gain, -top, top);
    }
  }
}
