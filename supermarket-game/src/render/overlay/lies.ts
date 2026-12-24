/** Where the opera glasses lie when nobody looks through them. The hands ask as well as the picture. */
import type { FurnitureKind } from '../../data/types';
import { toWorld } from '../../shared/grid';
import { headingOfTurn } from '../../shared/heading';
import type { Piece } from '../../sim/state/shop';

/** In the measures of the piece: between the bags and the till, at the left hand of whoever serves, just in front of the open drawer. */
const LIES: Partial<Record<FurnitureKind, { x: number; y: number; z: number; heading: number }>> = {
  dots_counter: { x: 0.78, y: 0.9205, z: -0.3, heading: -0.45 },
};

/** Half of the pair in metres: across both barrels, upwards, and along them. */
export const PAIR = { halfW: 0.06, halfH: 0.025, halfD: 0.045 };

export interface Lying {
  piece: number;
  x: number;
  y: number;
  z: number;
  heading: number;
}

/** null if there is no counter for them. */
export function whereTheyLie({ furniture }: { furniture: Record<number, Piece> }): Lying | null {
  for (const piece of Object.values(furniture)) {
    const lies = LIES[piece.kind];
    if (lies) return { piece: piece.id, ...toWorld(lies, piece), y: lies.y, heading: headingOfTurn(piece.rot) + lies.heading };
  }
  return null;
}
