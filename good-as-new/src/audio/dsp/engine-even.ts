/**
 * Takes the simulation's own limp out of the speed it sends. The crank here already sags after a
 * missing push, by the pressure in its cylinders. A speed that sags as well would make it limp
 * twice, or, a little late, not at all.
 *
 * What repeats with every cycle is learned over about half a second, separately for each multiple
 * of the cycle, and subtracted. A stab at the pedal doesn't repeat, so it passes at once.
 */
import { clamp, pole } from './core.ts';

/** Multiples of the cycle. The fourth is the beat of the pushes themselves. */
const WAVES = 4;
const LEARN = 0.5;
/** A change beyond this share of the speed is no limp but a foot on the pedal. */
const FOOT = 0.2;

export class Even {
  /** Cosine and sine of each wave, as a share of the speed. */
  readonly #cos = new Float64Array(WAVES);
  readonly #sin = new Float64Array(WAVES);
  #mean = 0;

  /** `turn`: crank position 0 to 2. Returns turns per minute. */
  next(rpm: number, turn: number, seconds: number): number {
    if (rpm < 100) {
      this.#cos.fill(0);
      this.#sin.fill(0);
      this.#mean = rpm;
      return rpm;
    }
    if (this.#mean < 100) this.#mean = rpm;
    const c = Math.cos(Math.PI * turn);
    const s = Math.sin(Math.PI * turn);
    let limp = 0;
    let x = 1;
    let y = 0;
    for (let k = 0; k < WAVES; k++) {
      [x, y] = [x * c - y * s, x * s + y * c];
      limp += this.#cos[k]! * x + this.#sin[k]! * y;
    }
    const even = rpm / (1 + clamp(limp, -0.3, 0.3));
    const rest = even / this.#mean - 1;
    this.#mean += pole(LEARN / 2, 1 / seconds) * (even - this.#mean);
    const share = Math.abs(rest) < FOOT ? (2 * seconds) / LEARN : 0;
    [x, y] = [1, 0];
    for (let k = 0; k < WAVES; k++) {
      [x, y] = [x * c - y * s, x * s + y * c];
      this.#cos[k] = this.#cos[k]! + share * rest * x;
      this.#sin[k] = this.#sin[k]! + share * rest * y;
    }
    return even;
  }
}
