/**
 * Tools for everything that is made of noise: a band of it, the shot noise of many small things,
 * and the slow wandering that keeps wind and water from sounding like a machine.
 */
import { Rand, clamp, lowpass } from './core.ts';

/**
 * A filter that lets one band through and may be moved while it works. The gain at its middle is
 * always 1, however narrow it is, and what comes out is added.
 */
export class Band {
  readonly #rate: number;
  readonly #state = new Float64Array(2);
  /** Tuned for these. */
  #hz = 0;
  #width = 0;
  #a1 = 0;
  #a2 = 0;
  #a3 = 0;

  constructor(rate: number) {
    this.#rate = rate;
  }

  /**
   * `width` is that of the band as a share of its middle: 0.1 sings, 2 is a broad breath. The gain
   * glides from `from` to `to`. `pass` picks what is heard: the band, or all below or above it.
   */
  run(input: Float64Array, out: Float64Array, n: number, hz: number, width: number, from: number, to: number, pass: 'band' | 'low' | 'high' = 'band'): void {
    const state = this.#state;
    if (from === 0 && to === 0 && state[0] === 0 && state[1] === 0) return;
    if (hz !== this.#hz || width !== this.#width) {
      this.#hz = hz;
      this.#width = width;
      const g = Math.tan((Math.PI * clamp(hz, 5, this.#rate * 0.42)) / this.#rate);
      this.#a1 = 1 / (1 + g * (g + width));
      this.#a2 = g * this.#a1;
      this.#a3 = g * this.#a2;
    }
    const a1 = this.#a1;
    const a2 = this.#a2;
    const a3 = this.#a3;
    let s1 = state[0]!;
    let s2 = state[1]!;
    let gain = from;
    const slope = (to - from) / n;
    const low = pass === 'low' ? 1 : pass === 'high' ? -1 : 0;
    const mid = pass === 'low' ? 0 : pass === 'high' ? -width : width;
    const all = pass === 'high' ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const x = input[i]!;
      const v3 = x - s2;
      const v1 = a1 * s1 + a2 * v3;
      const v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1;
      s2 = 2 * v2 - s2;
      out[i] = out[i]! + gain * (low * v2 + mid * v1 + all * x);
      gain += slope;
    }
    // Nothing to hear and nothing under way: from here on it costs nothing.
    const still = to === 0 && Math.abs(s1) + Math.abs(s2) < 1e-9;
    state[0] = still ? 0 : s1;
    state[1] = still ? 0 : s2;
  }

  clear(): void {
    this.#state.fill(0);
  }
}

/**
 * Noise with its loudness at 1 and its uppermost octave taken off. A band-pass leans on white noise
 * with all of its long skirt, which sounds like a radio between two stations and not like air.
 */
export class Hush {
  readonly #chance: Rand;
  readonly #move: number;
  #y = 0;

  constructor(rate: number, seed: number, hz: number) {
    this.#chance = new Rand(seed);
    this.#move = lowpass(hz, rate);
  }

  fill(out: Float64Array, n: number): void {
    const rand = this.#chance;
    const move = this.#move;
    const scale = 1.73 * Math.sqrt((2 - move) / move);
    let y = this.#y;
    for (let i = 0; i < n; i++) {
      y += move * (rand.white() - y);
      out[i] = scale * y;
    }
    this.#y = y;
  }
}

/** Wanders between about -1 and 1 and never comes back on time. */
export class Drift {
  readonly #chance: Rand;
  readonly #state = new Float64Array(2);

  constructor(seed: number) {
    this.#chance = new Rand(seed);
    this.#state[0] = this.#chance.white() * 0.5;
  }

  /** Moves on by `seconds`; `slow` is about how long it takes to go somewhere else. */
  next(seconds: number, slow: number): number {
    const k = Math.min(1, seconds / slow);
    // Two poles, or it would tremble. The factor undoes what averaging takes away.
    this.#state[0]! += k * (this.#chance.white() * (1.9 / Math.sqrt(k)) - this.#state[0]!);
    this.#state[1]! += 2 * k * (this.#state[0]! - this.#state[1]!);
    return clamp(this.#state[1]!, -1.4, 1.4);
  }
}

/**
 * Samples until the next of many things that each happen by chance, `p` of them per sample. Asking
 * once per thing is far cheaper than asking every sample whether it is time.
 */
export function pause(chance: Rand, p: number): number {
  return p > 1e-9 ? Math.floor(Math.log(1 - 0.999999 * chance.unit()) / Math.log(1 - p)) : 1e9;
}

/**
 * Many small things that strike one after the other by pure chance: drops, sparks, grit. Gives the
 * loudness of their sum; multiplied with noise each becomes a tiny puff of its own size.
 */
export class Patter {
  readonly #rate: number;
  readonly #chance: Rand;
  #level = 0;
  #glide = 0;
  #next = 0;
  /** How many there were when that was drawn. */
  #dense = 0;

  constructor(rate: number, seed: number) {
    this.#rate = rate;
    this.#chance = new Rand(seed);
  }

  /** Fills `out` with noise in puffs: `often` per second, each `millis` long. Loudness stays the same however many there are. */
  run(out: Float64Array, n: number, often: number, millis: number): void {
    const rand = this.#chance;
    const p = Math.min(0.5, often / this.#rate);
    const keep = Math.exp(-1000 / (Math.max(0.1, millis) * this.#rate));
    // Expected square of the sum of puffs that begin by chance, each 0.2 to 1 high, cubed.
    const mean = Math.sqrt((p * 0.17) / (1 - keep * keep) + ((p * 0.31) / (1 - keep)) ** 2) + 1e-9;
    const scale = 1.73 / mean;
    // A puff that begins from one sample to the next would be a click, not a drop.
    const soft = Math.min(1, 5000 / this.#rate / Math.max(0.2, millis) + 0.12);
    let level = this.#level;
    let glide = this.#glide;
    let next = this.#next;
    // Far more or fewer of them than before: nobody waits for the old next one.
    if (p > this.#dense * 1.3 || p < this.#dense * 0.7) {
      next = pause(rand, p);
      this.#dense = p;
    }
    for (let i = 0; i < n; i++) {
      if (next-- <= 0) {
        level += (0.2 + 0.8 * rand.unit()) ** 3;
        next = pause(rand, p);
      }
      level *= keep;
      glide += soft * (level - glide);
      out[i] = glide * scale * rand.white();
    }
    this.#next = next;
    this.#level = level < 1e-12 ? 0 : level;
    this.#glide = glide < 1e-12 ? 0 : glide;
  }
}
