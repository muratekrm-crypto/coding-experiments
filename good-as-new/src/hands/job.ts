/** What the hand is asked to be next, by whoever has it. */
import { Vector3 } from 'three';
import type { Fingers } from './hand.ts';
import type { Side } from './limb.ts';

export interface Goal {
  /**
   * With a spanner: the middle of its ring, the way out of the bolt, the way to the hand.
   * With a `bare` hand: the wrist, the way its back faces, the way from thumb to little finger.
   */
  readonly at: Vector3;
  readonly out: Vector3;
  readonly along: Vector3;
  bare: boolean;
  /** Which way the fist has rolled round the handle. */
  roll: number;
  /** How far the shoulder leans over. */
  readonly lean: Vector3;
  /** The way out of there, as far as a hand has to go before it is in the clear. */
  readonly clear: Vector3;
  /** How far the fingers are closed. */
  closed: number;
  /** Where each of them ends up round something thicker than a handle. */
  fingers: Fingers | null;
  /** How far the first finger is stretched out. */
  pointing: number;
  /** A new name is a new way, with its own beginning and end. The same one just moves. */
  where: string;
}

export function goal(): Goal {
  return {
    at: new Vector3(), out: new Vector3(0, 1, 0), along: new Vector3(1, 0, 0), bare: false,
    roll: 0, lean: new Vector3(), clear: new Vector3(), closed: 1, fingers: null, pointing: 0, where: '',
  };
}

/** Fills in where a bare hand waits. */
export interface Hint {
  (into: Goal): void;
  /** Whose hand. The right one if nothing is said. */
  readonly side?: Side;
}

/** Something the hand is busy with that isn't a bolt. */
export interface Job {
  /** Whose hand. The right one if nothing is said. */
  readonly side?: Side;
  /** Fills in where the hand should be. `false` when it is done. */
  step(dt: number, into: Goal): boolean;
  /** Something else comes first: leave everything as one could find it. */
  leave(): void;
}
