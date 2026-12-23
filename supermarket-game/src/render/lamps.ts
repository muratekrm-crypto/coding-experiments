/** The lamps of the shop that are on, for whoever works out the light. */
import { furniture as specs } from '../data/index';
import type { Piece, ShopState } from '../sim/state/shop';

/** Red, green and blue of linear light. */
export type Rgb = [number, number, number];

export interface Lamp {
  x: number;
  y: number;
  z: number;
  colour: Rgb;
  strength: number;
  /** Metres after which nothing is left. */
  reach: number;
}

export interface Lamps {
  /** Only those that are on. Another list after every change. */
  readonly on: readonly Lamp[];
  /** Compares with the state. True if a lamp was switched, moved, bought or sold. `layout` is that of the simulation. */
  follow(shop: ShopState, layout: number): boolean;
  /** Another world begins. */
  reset(): void;
}

/** About 2700 K, a little milder than it is: eyes get used to it. */
const WARM: Rgb = [1, 0.74, 0.44];

export function createLamps(): Lamps {
  let known = -1;
  let pieces: Piece[] = [];
  let on: Lamp[] = [];
  let signature = '';

  return {
    get on() {
      return on;
    },
    follow({ furniture }, layout) {
      const isOther = layout !== known;
      if (isOther) pieces = Object.values(furniture).filter(({ kind }) => specs.get(kind).lamp);
      known = layout;
      let changed = isOther;
      for (let i = 0; i < pieces.length && !changed; i++) changed = (pieces[i] as Piece).on !== (signature[i] === '1');
      if (!changed) return false;
      const before = JSON.stringify(on);
      signature = pieces.map((piece) => (piece.on ? '1' : '0')).join('');
      on = pieces.filter((piece) => piece.on).map((piece) => {
        const { lamp } = specs.get(piece.kind);
        return { x: piece.x, y: lamp?.y ?? 2, z: piece.z, colour: WARM, strength: lamp?.strength ?? 1, reach: lamp?.reach ?? 3 };
      });
      return JSON.stringify(on) !== before;
    },
    reset() {
      known = -1;
    },
  };
}
