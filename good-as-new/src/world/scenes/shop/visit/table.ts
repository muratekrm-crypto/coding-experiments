/** The one paper that lies there. Two never do: whoever lays the next one takes the one before away. */
import type { Action, SlotId } from '../../../../sim/index.ts';
import type { Ui } from '../../../../ui/index.ts';
import type { Claimed } from '../../../../ui/papers/verdict.ts';

/** What lies there, as a save knows it. */
export interface Kept {
  readonly is: 'asks' | 'card' | 'bill' | 'says' | 'amends' | 'hand' | 'old' | 'notes' | 'tin' | 'leaves';
  /** Whose visit it is about. Nobody's: the tin, the calendar. */
  readonly job: number | null;
  /** What you had pointed at. */
  slot?: SlotId | null;
  /** What was ticked on the card, and the price beside it. */
  filled?: Claimed<Action> | null;
}

export interface Lying {
  readonly kept: Kept;
  close(): void;
  /** It wants to know what you point at. */
  readonly points?: () => boolean;
  part?(slot: SlotId): void;
  /** Whether a caught mouse is on the paper, or turns the head. */
  hold?(on: boolean): void;
  filled?(): Claimed<Action> | null;
}

export class Table {
  #lying: Lying | null = null;
  readonly #done: () => void;

  /** `done`: something has been said, and that is worth a save. */
  constructor(done: () => void) {
    this.#done = done;
  }

  get lying(): Lying | null {
    return this.#lying;
  }

  /** `then`: what comes after it, or null if you have put it away. */
  lay<T>(lying: Lying, answer: Promise<T | null>, then: (what: T | null) => void): void {
    this.away();
    this.#lying = lying;
    void answer.then((what) => {
      // The game has taken it away, and nobody has said anything.
      if (this.#lying !== lying) return;
      this.#lying = null;
      then(what);
      this.#done();
    });
  }

  away(): void {
    const lying = this.#lying;
    this.#lying = null;
    lying?.close();
  }
}

/** A box with sentences on it, one of which wants to know which part. */
export function pointed(board: ReturnType<Ui['say']>, name: (slot: SlotId) => string): Pick<Lying, 'points' | 'part' | 'hold'> {
  let holds = false;
  return {
    points: () => board.pointing && !holds,
    part: (slot) => board.part(name(slot)),
    hold: (on) => board.hold(holds = on),
  };
}
