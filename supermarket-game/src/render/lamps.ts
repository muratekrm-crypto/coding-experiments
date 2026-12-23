/** The lamps of the shop that are on, for whoever works out the light. */
import { furniture as specs } from '../data/index';
import { rotate } from '../shared/grid';
import type { Piece, ShopState } from '../sim/state/shop';

/** Red, green and blue of linear light. */
export type Rgb = [number, number, number];

export interface Lamp {
  x: number;
  y: number;
  z: number;
  colour: Rgb;
  strength: number;
  /** Metres until it is no longer of use. */
  reach: number;
  /** It shines to all sides, and not mostly down like one with a shade. */
  isOpen: boolean;
  /** From the middle to one end of a lamp that is a line of light, along x and z; 0 for all others. */
  half: { x: number; z: number };
}

export interface Lamps {
  /** Only those that are on. Another list after every change. */
  readonly on: readonly Lamp[];
  /** Compares with the state. True if a lamp was switched, moved, bought or sold. `layout` is that of the simulation; `out` are lamps that only look dark. */
  follow(shop: ShopState, layout: number, out?: ReadonlySet<number>): boolean;
  /** Another world begins. */
  reset(): void;
}

/** About 2700 K, a little milder than it is: eyes get used to it. */
const WARM: Rgb = [1, 0.78, 0.5];
/** Metres at each end of a tube that do not shine. */
const ENDS = 0.08;

export function createLamps(): Lamps {
  let known = -1;
  let pieces: Piece[] = [];
  let on: Lamp[] = [];
  let signature = '';
  const none: ReadonlySet<number> = new Set();

  return {
    get on() {
      return on;
    },
    follow({ furniture }, layout, out = none) {
      const isOn = (piece: Piece) => piece.on && !out.has(piece.id);
      const isOther = layout !== known;
      if (isOther) pieces = Object.values(furniture).filter(({ kind }) => specs.get(kind).lamp);
      known = layout;
      let changed = isOther;
      for (let i = 0; i < pieces.length && !changed; i++) changed = isOn(pieces[i] as Piece) !== (signature[i] === '1');
      if (!changed) return false;
      const before = JSON.stringify(on);
      signature = pieces.map((piece) => (isOn(piece) ? '1' : '0')).join('');
      on = pieces.filter(isOn).map((piece) => {
        const { lamp, w, d } = specs.get(piece.kind);
        // Much longer than wide: the light comes from all of its length.
        const half = rotate({ x: w >= 2 * d ? w / 2 - ENDS : 0, z: 0 }, piece.rot);
        return { x: piece.x, y: lamp?.y ?? 2, z: piece.z, colour: WARM, strength: lamp?.strength ?? 1, reach: lamp?.reach ?? 3, isOpen: lamp?.shines === 'around', half };
      });
      return JSON.stringify(on) !== before;
    },
    reset() {
      known = -1;
    },
  };
}
