/**
 * A wheel on its bearing, as fingers know it. A good one runs on without a sound. A dry one stops too soon.
 * In a worn one the balls fall into the pits they have beaten: it catches, lets go with a tick, and stops
 * where it falls in for good.
 */
import { Wobble, clamp } from '../../ease.ts';

const TAU = Math.PI * 2;
/** Pits in a turn, and how unevenly they lie. */
const PITS = 9;
const UNEVEN = 0.32;
/** Turns a second of the push that `coasts` is meant for, and the fastest one gets: past it the eye sees blades run backwards. */
export const PUSH = 2.4;
const MOST = 3.4;
/** Radians a hand goes on before the worst pit lets go of a ball. */
const STICKS = 0.3;
/** Share of its speed that the worst pit takes, and how slow, in turns a second, something has to be to stay in it. */
const TAKES = 0.24;
const CAUGHT = 0.75;

export interface Shaft {
  /** 0 to 1. */
  readonly rough: number;
  /** Turns it goes on for after a plain push. */
  readonly coasts: number;
}

/** Where a pit is, in radians. The same ones every time round, like in any bearing. */
const pit = (n: number): number => {
  const own = ((n % PITS) + PITS) % PITS;
  return ((n + UNEVEN * Math.sin(own * 12.9898 + 1.7)) / PITS) * TAU;
};
/** How deep, 0.4 to 1. */
const depth = (n: number): number => 0.7 + 0.3 * Math.sin((((n % PITS) + PITS) % PITS) * 7.13 + 0.4);

const between = (angle: number): number => {
  let n = Math.round((angle / TAU) * PITS) - 1;
  while (pit(n + 1) <= angle) n++;
  return n;
};

export class Bearing {
  angle = 0;
  /** Turns a second. */
  rate = 0;
  /** How hard each tick of this step was, 0 to 1. */
  readonly ticks: number[] = [];
  /** Radians the hand is ahead of what it turns. */
  strain = 0;
  #held = false;
  /** The pit it sits in while a hand pulls at it. */
  #in: number | null = null;
  readonly #follows = new Wobble();
  /** Rolls to and fro in the pit it has ended in. */
  #ends: number | null = null;
  readonly #rolls = new Wobble();

  get still(): boolean {
    return !this.#held && this.rate === 0 && this.#ends === null;
  }

  /** Fingers are on it and want it there. */
  drive(dt: number, wants: number, { rough }: Shaft): void {
    this.ticks.length = 0;
    if (!this.#held) {
      this.#held = true;
      this.#ends = this.#in = null;
      Object.assign(this.#follows, { value: this.angle, velocity: this.rate * TAU });
    }
    const before = this.angle;
    const goal = this.#catches(wants, rough);
    this.angle = this.#follows.step(dt, goal, rough > 0.05 && this.#in === null ? 11 : 9, 0.62);
    if (rough > 0.05 && this.#in === null) {
      const [a, b] = [between(before), between(this.angle)];
      if (a !== b) {
        const n = b > a ? a + 1 : a;
        // It falls in, unless the hand is far ahead of it anyway.
        if (Math.abs(wants - pit(n)) < STICKS * rough * depth(n)) this.#in = n;
        else this.ticks.push(0.45 * rough * depth(n));
      }
    }
    this.strain = wants - this.angle;
    if (dt > 0) this.rate = clamp((this.angle - before) / dt / TAU, -MOST, MOST);
  }

  #catches(wants: number, rough: number): number {
    if (this.#in === null) return wants;
    const [at, sticks] = [pit(this.#in), STICKS * rough * depth(this.#in)];
    if (Math.abs(wants - at) < sticks) return at + 0.12 * (wants - at);
    this.ticks.push((0.5 + 0.5 * rough) * depth(this.#in) * rough ** 0.5);
    this.#in = null;
    return wants;
  }

  /** The fingers are off it. What it has it keeps, or what a push of so many turns a second gives it. */
  let(rate = this.rate): void {
    this.#held = false;
    this.#in = null;
    this.strain = 0;
    this.rate = clamp(rate, -MOST, MOST);
  }

  /** Nobody is on it. */
  step(dt: number, { rough, coasts }: Shaft): void {
    if (this.#held) return;
    this.ticks.length = 0;
    if (this.#ends !== null) {
      const at = this.#ends;
      this.angle = at + this.#rolls.step(dt, 0, 3.4, 0.16);
      if (Math.abs(this.#rolls.value) < 0.002 && Math.abs(this.#rolls.velocity) < 0.02) this.#ends = null;
      return;
    }
    if (this.rate === 0) return;
    const way = Math.sign(this.rate);
    // Friction doesn't ask how fast something goes. The pits take their share on top, so less is left for it to do.
    const stops = PUSH ** 2 / (2 * Math.max(0.12, coasts));
    const before = this.angle;
    this.angle += this.rate * TAU * dt;
    this.rate = way * Math.max(0, Math.abs(this.rate) - stops * dt);
    if (rough > 0.05) {
      const [a, b] = [between(before), between(this.angle)];
      for (let n = way > 0 ? a + 1 : a; way > 0 ? n <= b : n > b; n += way) {
        const deep = rough * depth(n);
        this.ticks.push(clamp((0.25 + 0.3 * Math.abs(this.rate)) * deep, 0, 1));
        this.rate *= 1 - TAKES * deep;
        if (Math.abs(this.rate) > CAUGHT * deep) continue;
        this.#ends = pit(n);
        Object.assign(this.#rolls, { value: this.angle - this.#ends, velocity: this.rate * TAU });
        this.rate = 0;
        return;
      }
    }
    if (Math.abs(this.rate) < 0.01) this.rate = 0;
  }
}
