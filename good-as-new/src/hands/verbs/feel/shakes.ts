/**
 * Somebody presses where there is nothing, with something in the hand: they give it a shake. In a bottle one hears
 * how much is left.
 */
import type { Goal, Job } from '../../job.ts';

/** Seconds of it, shakes in a second, and metres each way. */
const [LASTS, RATE, FAR] = [0.42, 4.8, 0.016];

export class Shakes implements Job {
  readonly side = 'right';
  readonly #puts: (higher: number, into: Goal) => void;
  readonly #sounds: () => void;
  #time = 0;
  #turns = 0;

  /** `puts` holds it so many metres higher than it hangs there, `sounds` is heard each time it is stopped short. */
  constructor(puts: (higher: number, into: Goal) => void, sounds: () => void) {
    [this.#puts, this.#sounds] = [puts, sounds];
  }

  step(dt: number, into: Goal): boolean {
    this.#time += dt;
    const round = this.#time * RATE;
    // At the bottom of each: there the hand stops, and what is in it doesn't.
    if (Math.floor(round + 0.75) > this.#turns) {
      this.#turns++;
      this.#sounds();
    }
    this.#puts(-FAR * Math.sin(round * Math.PI * 2) * (1 - this.#time / LASTS), into);
    return this.#time < LASTS;
  }

  leave(): void {}
}
