/**
 * Bubbles. Nearly all that is heard of water is air: a drop or a jet drags some of it under, the
 * bubble rings like a tiny bell, and as it rises its note rises too. Radius alone decides about
 * pitch and length (Minnaert 1933, van den Doel 2005).
 */
import { Rand, clamp } from './core.ts';

const MOST = 72;

export class Bubbles {
  readonly #rate: number;
  readonly #chance: Rand;
  readonly #re = new Float64Array(MOST);
  readonly #im = new Float64Array(MOST);
  /** Radians per sample now, and how much that grows per sample. */
  readonly #turn = new Float64Array(MOST);
  readonly #climb = new Float64Array(MOST);
  readonly #keep = new Float64Array(MOST);
  /** How far a bubble has opened, 0 to 1, and how fast it does. */
  readonly #open = new Float64Array(MOST);
  readonly #opens = new Float64Array(MOST);
  /** Samples until it begins. */
  readonly #wait = new Int32Array(MOST);
  /** The ones in use come first. */
  #count = 0;

  constructor(rate: number, seed: number) {
    this.#rate = rate;
    this.#chance = new Rand(seed);
  }

  /** Millimetres of radius, how loud, how strongly its note rises (0 to 1), and in how many samples. */
  add(radius: number, level: number, rise = 0.2, wait = 0): void {
    const r = clamp(radius, 0.22, 40) / 1000;
    let k = this.#count;
    if (k === MOST) {
      // Full: a new one takes the place of one that can hardly be heard any more, or is left out.
      let least = level * 0.02;
      k = -1;
      for (let i = 0; i < MOST; i++) {
        const left = Math.abs(this.#re[i]!) + Math.abs(this.#im[i]!);
        if (this.#wait[i] === 0 && left < least) {
          least = left;
          k = i;
        }
      }
      if (k < 0) return;
    } else this.#count++;
    const hz = Math.min(3.1 / r, this.#rate * 0.4);
    const fade = 0.13 / r + 0.0072 * r ** -1.5;
    this.#re[k] = 0;
    this.#im[k] = level;
    this.#turn[k] = (2 * Math.PI * hz) / this.#rate;
    this.#climb[k] = (this.#turn[k]! * fade * rise) / this.#rate;
    this.#keep[k] = Math.exp(-fade / this.#rate);
    this.#open[k] = 0;
    this.#opens[k] = Math.min(1, (hz * 2.5) / this.#rate);
    this.#wait[k] = Math.max(0, Math.round(wait));
  }

  /**
   * Bubbles by chance over the next `n` samples: `often` per second, between two radii, most of
   * them small. `level` is that of one of average size.
   */
  shower(n: number, often: number, small: number, large: number, level: number, rise = 0.2): void {
    const rand = this.#chance;
    const p = (often * n) / this.#rate;
    let left = p;
    while (left > 0) {
      if (left < 1 && rand.unit() > left) break;
      left--;
      const t = rand.unit() ** 1.6;
      const r = small * (large / small) ** t;
      this.add(r, level * (0.35 + 1.3 * t) * (0.3 + 0.7 * rand.unit()), rise * (0.4 + 1.2 * rand.unit()), rand.unit() * n);
    }
  }

  get still(): boolean {
    return this.#count === 0;
  }

  /** Adds all of them to `out`. */
  run(out: Float64Array, n: number): void {
    for (let k = 0; k < this.#count; k++) {
      const wait = this.#wait[k]!;
      if (wait >= n) {
        this.#wait[k] = wait - n;
        continue;
      }
      this.#wait[k] = 0;
      let re = this.#re[k]!;
      let im = this.#im[k]!;
      const keep = this.#keep[k]!;
      const turn = this.#turn[k]!;
      const c = Math.cos(turn) * keep;
      const s = Math.sin(turn) * keep;
      let open = this.#open[k]!;
      const opens = this.#opens[k]!;
      for (let i = wait; i < n; i++) {
        const x = c * re + s * im;
        im = c * im - s * re;
        re = x;
        open += opens * (1 - open);
        out[i] = out[i]! + x * open;
      }
      this.#re[k] = re;
      this.#im[k] = im;
      this.#open[k] = open;
      this.#turn[k] = Math.min(2.6, turn + this.#climb[k]! * (n - wait));
      if (re * re + im * im < 1e-11) this.#free(k--);
    }
  }

  /** The last one moves into its place. */
  #free(k: number): void {
    const last = --this.#count;
    for (const list of [this.#re, this.#im, this.#turn, this.#climb, this.#keep, this.#open, this.#opens, this.#wait]) list[k] = list[last]!;
  }
}
