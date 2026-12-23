/**
 * A loudspeaker as wide as a hand, in a plastic box, with a tear in the cone. It has no bass and
 * no treble, it honks where the box likes it, and when a deep note throws the paper too far, the
 * tear flaps and rattles along.
 */
import { CHUNK, Modes, Rand, lowpass } from '../dsp/core.ts';

/** Second-order filter that takes nothing and can be asked for either side. */
class Edge {
  readonly #a: number;
  readonly #b: number;
  readonly #c: number;
  readonly #damping: number;
  #low = 0;
  #band = 0;
  readonly #keepsLow: boolean;

  constructor(rate: number, hz: number, sharpness: number, keeps: 'low' | 'high') {
    const g = Math.tan((Math.PI * hz) / rate);
    this.#damping = 1 / sharpness;
    this.#a = 1 / (1 + g * (g + this.#damping));
    this.#b = g * this.#a;
    this.#c = g * this.#b;
    this.#keepsLow = keeps === 'low';
  }

  run(x: Float64Array, n: number): void {
    let [low, band] = [this.#low, this.#band];
    for (let i = 0; i < n; i++) {
      const v = x[i]! - low;
      const b = this.#a * band + this.#b * v;
      const l = low + this.#b * band + this.#c * v;
      band = 2 * b - band;
      low = 2 * l - low;
      if (!this.#keepsLow) x[i] = x[i]! - this.#damping * b - l;
      else x[i] = l;
    }
    [this.#low, this.#band] = [low, band];
  }
}

/** What the transmitter leaves of the music: a telephone with ambitions. */
export class Receiver {
  readonly #edges: readonly Edge[];

  constructor(rate: number) {
    this.#edges = [new Edge(rate, 105, 0.7, 'high'), new Edge(rate, 3900, 0.8, 'low'), new Edge(rate, 4600, 0.7, 'low')];
  }

  run(x: Float64Array, n: number): void {
    for (const edge of this.#edges) edge.run(x, n);
  }
}

/** How far the paper may move before the tear opens. */
const TEAR = 0.13;

export class Speaker {
  readonly #under: Edge;
  readonly #over: Edge;
  readonly #travel: Edge;
  readonly #box: Modes;
  readonly #paper: Modes;
  readonly #rand = new Rand(1974);
  readonly #far = new Float64Array(CHUNK);
  readonly #flap = new Float64Array(CHUNK);
  readonly #dry = new Float64Array(CHUNK);
  readonly #edge: number;
  #before = 0;
  #rough = 0;

  constructor(rate: number) {
    // The cone itself rings at two hundred, and below that there is nothing.
    this.#under = new Edge(rate, 205, 1.5, 'high');
    this.#over = new Edge(rate, 4300, 0.9, 'low');
    this.#travel = new Edge(rate, 260, 0.6, 'low');
    this.#box = new Modes(rate, 4);
    this.#box.tune(0, 430, 0.5, 0.3);
    this.#box.tune(1, 870, 0.32, 0.55);
    this.#box.tune(2, 1650, 0.3, 0.7);
    this.#box.tune(3, 2700, 0.3, 1.5);
    this.#paper = new Modes(rate, 3);
    this.#paper.tune(0, 1240, 0.12, 0.8);
    this.#paper.tune(1, 2050, 0.1, -1);
    this.#paper.tune(2, 3300, 0.14, 0.8);
    this.#edge = lowpass(2600, rate);
  }

  /** In place, at most `CHUNK` samples. Around 0.3 it is loud, above that it suffers. */
  run(x: Float64Array, n: number): void {
    const far = this.#far;
    const flap = this.#flap;
    const dry = this.#dry;
    for (let i = 0; i < n; i++) {
      // A tired output stage: one half of the wave gives way before the other.
      const v = 2.1 * x[i]!;
      const bent = v >= 0 ? v / (1 + 0.5 * v) : v / (1 - 0.95 * v);
      x[i] = far[i] = bent / 2.1;
    }
    this.#travel.run(far, n);
    for (let i = 0; i < n; i++) {
      const open = Math.max(0, far[i]! - TEAR * 0.5);
      this.#rough += this.#edge * (this.#rand.white() - this.#rough);
      const hit = open * (0.7 + 2.2 * this.#rough);
      flap[i] = 9 * (hit - this.#before);
      this.#before = hit;
    }
    this.#under.run(x, n);
    for (let i = 0; i < n; i++) dry[i] = x[i]!;
    for (let i = 0; i < n; i++) x[i] = 0.55 * x[i]!;
    this.#box.run(dry, x, n);
    this.#paper.run(flap, x, n);
    this.#over.run(x, n);
  }
}
