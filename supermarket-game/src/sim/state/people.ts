/** Everybody one can see: shoppers, staff, people passing by. Minds decide, movement moves, the renderer draws what it reads here. */
import type { Piece } from '../../shared/coins';
import type { Point } from '../../shared/grid';
import type { Unit } from './goods';

export interface Body extends Point {
  id: number;
  role: 'shopper' | 'staff' | 'pedestrian';
  /** Which regular this is (`halloran`), or null for a stranger. */
  person: string | null;
  /** The recipe of body, face, hair and clothes. */
  look: string;
  /** Where the feet point, in radians: 0 towards the street, growing counter-clockwise seen from above. */
  heading: number;
  /** Metres per second at this moment. */
  speed: number;
  /** What the legs do. */
  gait: Gait;
  /** Which way it moves, in radians. The same as `heading` in a walk; to the side of it in a squeeze or shuffle. */
  course: number;
  /** Metres per second it walks at when nothing is in the way. */
  pace: number;
  /** Whom it stands and waits for: the number of a body, 0 for the player, or null. */
  waitsFor: number | null;
  /** Half the width it needs to pass, pram or wheelchair included. */
  radius: number;
  height: number;
  eye: number;
  gesture: Gesture | null;
  hands: Hands;
  /** The coins and notes it has. Who has none gets an ordinary purse at the till. */
  purse?: Piece[];
  /** −1 has had enough, 0 calm, 1 delighted. */
  mood: number;
}

/**
 * stand    both feet on the floor
 * walk     forwards, in the direction of `heading`
 * turn     on the spot
 * squeeze  past somebody or through a gap, with the shoulders turned out of the way; slow
 * shuffle  a few small steps in any direction, facing the same way: up to a shelf, aside, closing up
 */
export type Gait = 'stand' | 'walk' | 'turn' | 'squeeze' | 'shuffle';

/** What a body does besides standing or walking. */
export interface Gesture {
  kind: GestureKind;
  /** Tick at which it began. */
  start: number;
  /** Ticks it takes, or null if it goes on until something else begins. */
  duration: number | null;
  /**
   * The point it is about: what is looked at or reached for, the head of whoever is talked or waved to. `put` without
   * one is into the own basket, or under the arm.
   */
  target: { x: number; y: number; z: number } | null;
  /** `put`: where the others go that are in the same hand. */
  others?: { x: number; y: number; z: number }[];
}

export type GestureKind =
  | 'look'
  | 'reach'
  | 'put'
  | 'queue'
  | 'pay'
  // Writes at the target; takes what is held out there and puts it into a pocket, or holds out the hand for it if there is
  // no duration; points at it; nods or shakes the head at whoever is next to them.
  | 'sign'
  | 'receive'
  | 'point'
  | 'nod'
  | 'shake'
  | 'talk'
  | 'wave'
  | 'sigh'
  | 'kneel'
  | 'sweep'
  // Shrugs, scratches the head, looks at the watch, stands with folded arms.
  | 'shrug'
  | 'scratch'
  | 'watch'
  | 'fold';

/**
 * What somebody holds, the player and all the others alike. What one works with is in the right hand. If that needs
 * both hands, like a carton, the left one is empty or has flat cartons under its arm.
 */
export interface Hands {
  left: Held | null;
  right: Held | null;
}

export type Held =
  | ({ kind: 'product' } & Unit)
  /** Goods in the order in which they were put in. */
  | { kind: 'basket' | 'bag'; goods: Unit[] }
  /** A carton or a tray, by its number in the shop. */
  | { kind: 'carton'; carton: number }
  /** Flat cartons under the arm, always on the left. */
  | { kind: 'cards'; count: number }
  | { kind: 'tool'; tool: string };

/** How far a gesture is: 0 at its start, 1 at its end, always 0 if it has none. `tick` may lie between two ticks. */
export function progressOf({ start, duration }: Gesture, tick: number): number {
  return duration === null ? 0 : Math.min(1, Math.max(0, (tick - start) / Math.max(1, duration)));
}
