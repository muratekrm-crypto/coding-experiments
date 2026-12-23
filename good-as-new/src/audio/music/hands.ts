/** What the hands of all players share: a sense of time that is never quite right. */
import type { Rand } from '../dsp/core.ts';
import type { Deed, Move, PartId } from './take.ts';

/** One written note, now with its moment, as each hand gets it. */
export interface Cue {
  /** Seconds, on the common pulse. */
  at: number;
  until: number;
  /** Eighths from the beginning of the bar, and how many it lasts. */
  place: number;
  length: number;
  /** Cents above *la*. */
  cents: readonly number[];
  stroke: string;
  marks: string;
  /** 0 to 1, with the accents of the bar in it. */
  force: number;
  /** First note after a rest, last before one. */
  opens: boolean;
  closes: boolean;
  /** The first eighth of a beat. */
  beat: boolean;
}

export interface Hall {
  chance: Rand;
  /** Hz of `cents` above *la*, in this player's own opinion of *la*. */
  hz(cents: number): number;
  /** The degree of the makam above and below. */
  neighbour(cents: number, steps: number): number;
  fancy: number;
  add(at: number, move: Move): void;
}

/** Milliseconds behind the pulse, and how uneven. The apprentices hurry to be late. */
const FEEL: Readonly<Record<PartId, readonly [behind: number, uneven: number]>> = {
  saz: [3, 5], reed: [13, 7], bass: [2, 4.5], organ: [6, 5], drum: [-3, 3.5], metal: [8, 7],
};

/** A hand is early or late for a while, not from note to note. */
export class Sway {
  readonly #chance: Rand;
  readonly #behind: number;
  readonly #uneven: number;
  #now = 0;

  constructor(part: PartId, chance: Rand) {
    [this.#behind, this.#uneven] = FEEL[part];
    this.#chance = chance;
  }

  next(marks: string): number {
    this.#now = 0.6 * this.#now + 0.55 * this.#uneven * this.#chance.bell();
    // An accent comes early: a push.
    return (this.#behind + this.#now - (marks.includes('!') ? 9 : 0)) / 1000;
  }
}

export const byTime = (a: Deed, b: Deed): number => a.at - b.at;
