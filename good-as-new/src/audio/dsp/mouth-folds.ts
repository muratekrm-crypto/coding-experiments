/**
 * The vocal folds: puffs of air, one per period, in the shape measured on people (Liljencrants and
 * Fant's pulse, with the one number for pressed or breathy that Fant found in 1995). No two puffs
 * are alike. Everything a person can't help, from the tremble of age to the crackle at the end of
 * a tired sentence, happens here, once per puff.
 */
import { Rand, clamp, mix } from './core.ts';

/** What the folds do for the next stretch. */
export interface FoldsState {
  /** Puffs per second. */
  hz: number;
  /** 0.3 pressed, 1 normal, 2.7 so loose that hardly more than a sine is left. */
  loose: number;
  loud: number;
  /** Unevenness that everybody has a little of: periods and loudness, as shares. */
  jitter: number;
  shimmer: number;
  /** The false folds above join in: every second or third puff is weaker, and it rattles. */
  rough: number;
  /** Long, tight, irregular puffs, two by two. */
  creak: number;
}

const FROM = 0.3;
const TO = 2.7;
const STEPS = 49;
/** Per step: growth, turn, end of the opening, closing, size. All in shares of a period. */
const ROW = 5;

/** The shape of a puff for each looseness, solved once. */
const PULSES = /* @__PURE__ */ (() => {
  const table = new Float64Array(STEPS * ROW);
  for (let k = 0; k < STEPS; k++) {
    const rd = mix(FROM, TO, k / (STEPS - 1));
    const ra = (4.8 * rd - 1) / 100;
    const rk = (22.4 + 11.8 * rd) / 100;
    const rg = ((rk / 4) * (0.5 + 1.2 * rk)) / (0.11 * rd - ra * (0.5 + 1.2 * rk));
    const te = Math.min(0.94, (1 + rk) / (2 * rg));
    // The folds never slam shut in no time at all.
    const ta = Math.max(0.006, ra);
    const turn = (Math.PI * (1 + rk)) / te;
    const rest = 1 - te;
    let shut = 1 / ta;
    for (let i = 0; i < 40; i++) shut = (1 - Math.exp(-shut * rest)) / ta;
    const tail = Math.exp(-shut * rest);
    const back = ((1 - tail) / shut - rest * tail) / (shut * ta);
    // As much air has to come to rest as was set in motion.
    const left = (grow: number): number => {
      const size = -1 / (Math.exp(grow * te) * Math.sin(turn * te));
      const flow = (Math.exp(grow * te) * (grow * Math.sin(turn * te) - turn * Math.cos(turn * te)) + turn) / (grow * grow + turn * turn);
      return size * flow - back;
    };
    let low = -40;
    let high = 200;
    for (let i = 0; i < 60; i++) {
      const middle = (low + high) / 2;
      if (left(middle) > 0) low = middle;
      else high = middle;
    }
    const grow = (low + high) / 2;
    table.set([grow, turn, te, shut, -1 / (Math.exp(grow * te) * Math.sin(turn * te))], k * ROW);
  }
  return table;
})();

export class Folds {
  readonly #rate: number;
  readonly #rand: Rand;
  /** Time in this period in samples, its length, how loud it is, growth, turn (as a rotation), its state, end of opening, closing, tail, closing state, scale. */
  readonly #p = new Float64Array(16);
  #busy = false;
  #count = 0;
  #group = 2;

  constructor(rate: number, seed: number) {
    this.#rate = rate;
    this.#rand = new Rand(seed);
  }

  /** Writes the push of the air into `flow` and how far the folds are open into `open`. */
  run(flow: Float64Array, open: Float64Array, n: number, state: FoldsState): void {
    const p = this.#p;
    for (let i = 0; i < n; i++) {
      if (!this.#busy || p[0]! >= p[1]!) {
        const early = this.#busy ? p[0]! - p[1]! : 0;
        if (state.loud < 1e-4) {
          this.#busy = false;
          flow.fill(0, i, n);
          open.fill(0, i, n);
          return;
        }
        this.#begin(state, early);
      }
      const t = p[0]!;
      const te = p[7]!;
      if (t < te) {
        const re = p[5]!;
        const im = p[6]!;
        flow[i] = im * p[2]!;
        p[5] = re * p[3]! - im * p[4]!;
        p[6] = re * p[4]! + im * p[3]!;
        const x = t / te;
        open[i] = 6.75 * x * x * (1 - x);
      } else {
        if (p[10]! < 0) p[10] = Math.exp(-p[8]! * (t - te));
        flow[i] = -p[2]! * p[11]! * (p[10]! - p[9]!);
        p[10] = p[10]! * p[12]!;
        open[i] = 0;
      }
      p[0] = t + 1;
    }
  }

  #begin({ hz, loose, loud, jitter, shimmer, rough, creak }: FoldsState, early: number): void {
    const p = this.#p;
    const rand = this.#rand;
    this.#count++;
    if (this.#count >= this.#group) {
      this.#count = 0;
      this.#group = rand.unit() < 0.6 ? 2 : 3;
    }
    const odd = this.#count % 2 === 0 ? 1 : -1;
    const length = (this.#rate / clamp(hz, 25, 4000))
      * (1 + jitter * rand.bell() + rough * 0.05 * rand.bell() + creak * (0.14 * odd + 0.12 * rand.bell()));
    const weak = this.#count === 0 ? 1 : 1 - rough * (0.45 + 0.35 * rand.unit());
    const size = loud * weak * Math.max(0.1, 1 + shimmer * rand.bell()) * (odd > 0 ? 1 : 1 - 0.5 * creak) ;

    const at = ((clamp(mix(loose, 0.5, creak), FROM, TO) - FROM) / (TO - FROM)) * (STEPS - 1);
    const k = Math.min(STEPS - 2, Math.floor(at));
    const f = at - k;
    const read = (column: number): number => mix(PULSES[k * ROW + column]!, PULSES[(k + 1) * ROW + column]!, f);
    const grow = read(0) / length;
    const turn = read(1) / length;
    const te = read(2) * length;
    // Never quicker than two samples, or the edge would fall between them and hiss.
    const shut = Math.min(0.5, read(3) / length);
    const swell = Math.exp(grow * early);
    p[0] = early;
    p[1] = length;
    p[2] = size * read(4);
    p[3] = Math.exp(grow) * Math.cos(turn);
    p[4] = Math.exp(grow) * Math.sin(turn);
    p[5] = swell * Math.cos(turn * early);
    p[6] = swell * Math.sin(turn * early);
    p[7] = te;
    p[8] = shut;
    p[9] = Math.exp(-shut * (length - te));
    p[10] = -1;
    p[11] = 1 / Math.max(0.05, 1 - p[9]);
    p[12] = Math.exp(-shut);
    this.#busy = true;
    // Its sizes were interpolated, so the end of the opening isn't exactly 1. The closing starts where it stopped.
    p[11] = p[11] * Math.abs(Math.exp(grow * te) * Math.sin(turn * te));
  }

  clear(): void {
    this.#busy = false;
    this.#p.fill(0);
  }
}
