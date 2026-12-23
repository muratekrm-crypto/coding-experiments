// What a movement is.
import type { Pose } from './pose.ts';

export interface Actor {
  seed: number;
  /** where they look, for those who look over at us */
  heading: number;
}

export interface Move {
  /**
   * `loop` goes round and round, `once` does its thing and is back where it began, `hold` gets there, stays as long as
   * it is wanted, and comes back.
   */
  kind: 'loop' | 'once' | 'hold';
  /** One round of a loop; the whole of a single action; for a hold, how long it takes to get there. */
  seconds: number;
  /** for a hold: how long it takes to come back */
  leave?: number;
  /** The movement it starts from and ends in. */
  home: string;
  /** What to go on with, and from which moment of it, when that is not the beginning of `home`. */
  next?: readonly [name: string, t: number];
  /** The moment of another movement at which this one can take over from it. */
  joins?: readonly [name: string, t: number];
  /** units a second that the anchor has to move for the feet to stand still */
  speed?: number;
  /** for starting and stopping: how far the anchor has come after t seconds, units */
  travel?: (t: number) => number;
  /** The pose after t seconds. `end`: when a hold begins to come back. */
  pose: (t: number, end: number, who: Actor) => Pose;
}

export type Moves = Readonly<Record<string, Move>>;
