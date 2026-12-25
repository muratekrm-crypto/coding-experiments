/**
 * What others ask of the goods on the screen. This file is the agreement between those who draw them (this folder) and
 * those who aim, carry, serve and shop: src/game, src/render/people, src/render/hands.
 */
import type { Matrix4 } from 'three';
import type { ProductId } from '../../data/types';
import type { Suit } from './strips';

/**
 * Something of the goods one can point at. `front`: the unit a hand would take next. `all`: everything in the slot.
 * `display`: everything that stands on this piece of furniture.
 */
export type GoodsTarget = { slot: string; part: 'front' | 'all' } | { display: number } | { tag: string } | { carton: number };

/** What a unit is for: 'hand' and 'basket' are those of the player, in front of every outline. The count of state against picture asks for all of them. */
export type UnitKind = 'hand' | 'basket' | 'bag' | 'till' | 'other';

/** One package that is moved by somebody: in a hand, in a basket, on the belt, in a bag, in the air. */
export interface Unit {
  readonly product: ProductId;
  /** The matrix is copied. Its origin is the middle of the underside of the package, its front looks along +z. `size`: 1 unless given, less for a picture of it. */
  moveTo(place: Matrix4, size?: number): void;
  /** 1 in the open, less in the shade of a basket or a bag. */
  shade(openness: number): void;
  highlight(isOn: boolean): void;
  /** Back to the pool. The handle is dead afterwards. */
  remove(): void;
}

/** A row of columns that close up one after the other. */
export interface Wave {
  /** Metres to the right of the middle of the slot, for whoever stands in front of it. */
  x: number;
  /** Seconds until it is there. */
  delay: number;
  /** Metres per second. */
  speed: number;
}

export interface Goods {
  /** False in a new world until everything one sees there has its label: on the shelves, in the baskets and under the arms. */
  readonly isPrinted: boolean;
  /** The outline around one of the goods, a price tag or a carton; null for none. */
  mark(target: GoodsTarget | null): void;
  /**
   * Where the carton, the tray or the flat cartons are that the player carries, in the world. Said in every frame by
   * whoever moves the hands: src/game/carry, later the hands themselves. null: goods wait in front of the camera.
   * The way into the hands and a throw are theirs, too. Down to the floor or into a rack a carton goes by itself.
   * `underArm` is the place of the flat cartons, also while a carton is in the hands. `false`: they are not in the picture.
   */
  hold(place: Matrix4 | null, underArm?: Matrix4 | null | false): void;
  /** Asked for right before a slot is faced up: where its rows begin to close, and how fast that spreads. */
  wave(slot: string, wave: Wave): void;
  /** Places that would take what is in the hands: a strip of coloured paper lies in their rail until the next call. */
  suit(suits: ReadonlyMap<string, Suit>): void;
  /** Everything in this slot gives way for a moment, and its tag with it: a thump in the board, from 0 to 1. */
  knock(slot: string, strength: number): void;
  /**
   * A package that is nowhere in the state, or whose place somebody else decides. If the same product has just been taken
   * from a shelf, it comes from there: asked for in the frame of `slot.taken`, it flies into the hand by itself.
   * `isFetched`: a hand goes there and carries it, so it is only where `moveTo` says.
   */
  unit(product: ProductId, kind?: UnitKind, isFetched?: boolean): Unit;
}

declare module '../view' {
  interface View {
    /** Set by the module `goods`. Not there on stages without goods. */
    goods?: Goods;
  }
}
