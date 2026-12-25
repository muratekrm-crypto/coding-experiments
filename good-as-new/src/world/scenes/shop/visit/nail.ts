/**
 * A pad hangs on a nail by the pit, and nothing in the picture says that a key brings it to your hand. Whoever has bent
 * over an open question for a long while sees that key on Sabri's slate, once in their life, and not what to do with it.
 */
import type { Binding } from '../../../../input/actions.ts';
import type { Papers } from './papers.ts';

/** Seconds over an engine, all in all, before somebody looks as if they were looking for something to write on. */
const LOOKS = 60;
/** And so many until it is tried again: there is only one slate, and something else may stand on it. */
const AGAIN = 10;

export class Nail {
  readonly #hints: Papers['hints'];
  readonly #keys: () => readonly Binding[];
  #for = 0;

  constructor(hints: Papers['hints'], keys: () => readonly Binding[]) {
    [this.#hints, this.#keys] = [hints, keys];
  }

  /** `open`: they lean over a car about which nothing has been said yet, and hold no paper. */
  step(dt: number, open: boolean): void {
    if (!open) return this.#hints.never('card');
    if ((this.#for += dt) < LOOKS) return;
    this.#for -= AGAIN;
    this.#hints.wait({ name: 'card', keys: [...this.#keys()].slice(0, 1) }, 0.1);
  }

  taken(): void {
    this.#hints.did('card');
  }
}
