// The words the rules use. Everything here is plain data; nothing is ever changed in place.

export type Word = 'LAKE' | 'HIGH' | 'COLD' | 'HERE';

/** Sets of names are held as bits. */
export const LAKE = 1;
export const HIGH = 2;
export const COLD = 4;
export const HERE = 8;
export const BIT: Readonly<Record<Word, number>> = { LAKE, HIGH, COLD, HERE };

/** Nothing, printed line, fresh line, hedge. */
export type Edge = 0 | 1 | 2 | 3;
export const NOTHING = 0;
export const PRINTED = 1;
export const FRESH = 2;
export const HEDGE = 3;

/** Directions as printed on the sheet, whatever way it lies: 0 east, 1 north, 2 west, 3 south. */
export type Dir = 0 | 1 | 2 | 3;

export interface Slip {
  word: Word;
  cell: number; // under the pin, which is at the first half
}

/** A printed name lying across an edge: `cut` letters before it, the rest after. */
export interface Long {
  text: string;
  cut: number;
  edge: number;
}

/** A printed name with one letter to a cell. */
export interface Spread {
  text: string;
  cells: number[];
}

/** A strip of columns or rows that can be folded away; `to` is not in it. */
export interface Pleat {
  columns: boolean;
  from: number;
  to: number;
}

/** What is printed, and how things lie at the start. */
export interface Sheet {
  id: string;
  W: number;
  H: number;
  edge: Uint8Array; // Edge, by edge
  pen: number; // fresh strokes in the pen
  springs: number[]; // points
  slips: Slip[];
  longs: Long[];
  spread: Spread | null;
  start: number;
  box: number;
  angler: number; // -1 if he is not there
  turns: boolean; // one pin in the middle instead of four in the corners
  pleats: Pleat[];
  sealed: boolean; // wax on HERE
  seed: number;
}

/** What the player has changed. */
export interface State {
  edge: Uint8Array;
  pen: number;
  slips: Int8Array; // cell under each pin
  spot: number; // where the postie stands
  turn: Dir; // quarter turns clockwise
  shut: number; // bit set of closed pleats
}

/** Everything that follows from a State. */
export interface World {
  near: Int16Array; // [c * 4 + d] neighbour as the paper now lies; -1 at the frame and for hidden cells
  between: Int16Array; // [c * 8 + d * 2 + 0 | 1] the edges crossed on the way there; two at a closed pleat; -1 none
  hidden: Uint8Array; // by cell: folded away
  patch: Int16Array; // by cell: largest set of cells joined without crossing a line; -1 hidden
  place: Int16Array; // by cell: patches that share a name have the same number; -1 hidden
  names: number[]; // bit set, by place
  runs: Uint8Array; // by edge: 0 dry or no line, 1 running, 2 running under ice
  ground: Uint8Array; // by cell: 0 meadow, 1 water, 2 ice
  level: Uint8Array; // by cell: 0 or 1
  awake: Uint8Array; // by long name: bit 1 the first half says something, bit 2 the second
}

export type Action =
  | { do: 'rub'; edge: number }
  | { do: 'draw'; edge: number }
  | { do: 'push'; slip: number; cell: number }
  | { do: 'turn'; way: 1 | -1 } // 1 is to the right, clockwise
  | { do: 'fold'; pleat: number } // shuts it or opens it
  | { do: 'walk'; cell: number }
  | { do: 'slide'; cell: number }; // HERE pushed like a name

export type Why =
  | 'printed' | 'no ink' | 'taken' | 'under a slip' // the pen
  | 'line' | 'slip' | 'frame' | 'pinned' | 'crease' | 'you' // slips, turning, folding
  | 'river' | 'water' | 'too high' | 'too deep' | 'hedge' // feet
  | 'sealed' | 'another place' // HERE
  | 'hidden';

/** What is in the way, and where, so that the screen can point at it. */
export interface Reason {
  why: Why;
  edge?: number;
  slip?: number; // the slip in the way; for `line` and `frame` the slip that meets them
  mover?: number; // the slip that wants to move and cannot
  cell?: number;
  pleat?: number;
}

/** One step in one direction: the cell it leads to, or -1 and what stops the feet. */
export interface Step {
  to: number;
  why: Reason | null;
}
