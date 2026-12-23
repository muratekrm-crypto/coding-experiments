/**
 * The human hand: no two packages stand quite alike. Every place has its own small turn and shift, the same ones for
 * ever, so that nothing trembles when a row is worked out again.
 */

/** Degrees a package is turned at most, and metres it stands beside its place. Nobody aims with a round one: it turns more. */
const TURN = 3;
const TURN_ROUND = 8;
const SHIFT = 0.002;
/** To the front and back there is more room, and a hand cares less. */
const SHIFT_BACK = 0.0028;
/** How neat a row is that nobody has reached into since it was filled or faced up: share of all that. */
export const NEAT = 0.7;
/** Paper fades and ink runs out: the darkest of many units gets so much less light than the others. */
const TONE = 0.11;

export interface Wobble {
  /** Radians. */
  turn: number;
  x: number;
  z: number;
  /** How bright it is, 1 or a little less. Only in a row: in the hand nobody could compare. */
  tone: number;
}

/** Three numbers from −1 to 1 for a place and one from 0 to 1, always the same ones. */
function dice(seed: number, place: number, target: Wobble): Wobble {
  let h = Math.imul(seed ^ (place * 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  target.turn = ((h & 1023) / 511.5) - 1;
  target.x = (((h >>> 10) & 1023) / 511.5) - 1;
  target.z = (((h >>> 20) & 1023) / 511.5) - 1;
  target.tone = ((Math.imul(h, 0x27d4eb2f) >>> 22) / 1023) ** 2;
  return target;
}

/** `share` is 1 where somebody has been, less in a neat row. `gap` is the room between it and its neighbour. */
export function wobbleOf(seed: number, place: number, { round, w, d }: { round: boolean; w: number; d: number }, share: number, gap: number, target: Wobble): Wobble {
  dice(seed, place, target);
  // More of them stand nearly straight than far off.
  const turn = target.turn * Math.sqrt(Math.abs(target.turn));
  // The corners of a wide box must not reach into the next one.
  const most = round ? TURN_ROUND * (Math.PI / 180) : Math.min(TURN * (Math.PI / 180), (gap + 0.004) / Math.max(w, d));
  target.turn = turn * most * share;
  const shift = Math.min(SHIFT, gap / 2) * share;
  target.x *= shift;
  target.z *= SHIFT_BACK * share;
  target.tone = 1 - TONE * target.tone;
  return target;
}

/** A number for a name, for those who have none. */
export function seedOf(piece: number, level: number, index: number): number {
  return (piece * 1009 + level * 53 + index * 7 + 1) | 0;
}
