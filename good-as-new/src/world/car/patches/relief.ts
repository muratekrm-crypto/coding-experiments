/** How thick it lies where: every layer that goes on finds out here what is under it already. */
import { clamp, mix, wrap } from '../sums.ts';
import type { Bed } from './bed.ts';

const TAU = Math.PI * 2;

export class Relief {
  readonly long: number;
  readonly wide: number;
  /** Metres of a cell along, and round or across. Round, those are radians. */
  readonly du: number;
  readonly dv: number;
  readonly low: number;
  readonly left: number;
  /** Metres above the skin, cell by cell, row after row across. */
  readonly high: Float64Array;
  readonly #round: boolean;

  /** `reach`: from where to where along it matters. */
  constructor(bed: Bed, [low, high]: readonly [number, number], fine: number) {
    this.#round = bed.round;
    this.low = low;
    this.long = Math.max(2, Math.ceil((high - low) / fine) + 1);
    this.du = (high - low) / (this.long - 1);
    if (bed.round) {
      this.wide = Math.max(12, Math.min(48, Math.round((TAU * bed.radius) / fine)));
      this.dv = TAU / this.wide;
      this.left = 0;
    } else {
      this.wide = Math.max(2, Math.ceil((2 * bed.radius) / fine) + 1);
      this.dv = (2 * bed.radius) / (this.wide - 1);
      this.left = -bed.radius;
    }
    this.high = new Float64Array(this.long * this.wide);
  }

  /** The row across that a cell of it is in, wherever one is on the way round. */
  row(j: number): number {
    return this.#round ? wrap(j, this.wide) : clamp(j, 0, this.wide - 1);
  }

  /** Between the cells, softly. */
  at(u: number, v: number): number {
    const x = clamp((u - this.low) / this.du, 0, this.long - 1 - 1e-6);
    const y = this.#round ? wrap(v / this.dv, this.wide) : clamp((v - this.left) / this.dv, 0, this.wide - 1 - 1e-6);
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const of = (a: number, b: number): number => this.high[this.row(b) * this.long + Math.min(a, this.long - 1)]!;
    return mix(mix(of(i, j), of(i + 1, j), x - i), mix(of(i, j + 1), of(i + 1, j + 1), x - i), y - j);
  }

  /** Every cell round a place, as far as `ru` along and `rv` across. */
  each(u: number, v: number, ru: number, rv: number, act: (cell: number, along: number, across: number) => void): void {
    const [i0, i1] = [Math.ceil((u - ru - this.low) / this.du), Math.floor((u + ru - this.low) / this.du)];
    const [j0, j1] = [Math.ceil((v - rv - this.left) / this.dv), Math.floor((v + rv - this.left) / this.dv)];
    for (let j = j0; j <= Math.min(j1, j0 + this.wide - 1); j++) {
      if (!this.#round && (j < 0 || j >= this.wide)) continue;
      for (let i = Math.max(0, i0); i <= Math.min(this.long - 1, i1); i++) act(this.row(j) * this.long + i, this.low + i * this.du - u, this.left + j * this.dv - v);
    }
  }

  /** Nowhere lower than this from now on. */
  raise(u: number, v: number, ru: number, rv: number, to: number): void {
    this.each(u, v, ru, rv, (cell) => { this.high[cell] = Math.max(this.high[cell]!, to); });
  }
}
