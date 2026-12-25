/**
 * What others ask of the hands of the player. This file is the agreement between those who move them (this folder) and
 * those who stock, serve and look: src/game. docs/architecture.md 7.13 has an example for each kind of action.
 */
import type { Matrix4 } from 'three';
import type { ProductId } from '../../data/types';
import type { Socket } from './grip';
import type { Side } from './pack';
import type { Action, Moment } from './timing';

export type { Action, Moment, Side, Socket };

/** A package from `ctx.view.goods.unit()`, a coin, a slip: anything with a place of its own. */
export interface Movable {
  /** The matrix is copied. */
  moveTo(place: Matrix4): void;
  /** Where it is now, if it knows: from there it comes to lie well in a hand that keeps it. Without it, it is there at once. */
  readonly place?: Matrix4;
}

/** A place of the world a hand goes to. */
export interface Place {
  x: number;
  y: number;
  z: number;
  /** Where the thing there looks, in radians; towards the player unless given. */
  heading?: number;
  /** For goods on a board: metres from its front edge back to there. */
  deep?: number;
}

/** The same, asked again in every picture if it moves: a lever, a drawer. */
export type Target = Place | (() => Place);

/** An animal under the hand, for `stroke`. */
export interface Fur {
  /** A place on it between its brow (0) and its tail (1), and the way out of it there, of length 1. */
  at(along: number): { at: readonly number[]; out: readonly number[] };
  /** In every picture: where the palm lies on it, null while it is in the air or has gone. */
  lies(along: number | null): void;
  /** Asked at the end of every stroke: once more? */
  goesOn(): boolean;
}

export interface Order {
  /** What the hand goes to. See `Action` for what each one makes of it. In front of the player unless given. */
  target?: Target;
  /** Where it takes it, for actions with two ends: the bag, the scale, the hand of a customer. */
  to?: Target;
  /** On the way there: the glass of the scanner, the card under the stamp, the counter a bag is lifted over. */
  over?: Target;
  /** What is held. Fingers close around the shape of its package. */
  product?: ProductId;
  /** Which place in the carton it comes from or goes into: `from` and `to` of the events of pouring and sweeping. */
  inCarton?: number;
  /** Seconds that it comes later than this call, if many are poured or swept at once. */
  later?: number;
  /**
   * What goes with the hand, for `scan`, `coin`, `note`, `card`, `tear`, `carry`, `gather` and `stamp`: from `grips` to
   * `lands` the hands move it in every picture, before and after that whoever has it. A package needs its `product` too, so
   * that the fingers fit.
   */
  thing?: Movable;
  /** Metres of something that is not a package: an edge, a sign, a key. */
  size?: { w: number; h: number };
  /** Which way it is turned: 1 up or to the right, −1 the other way. */
  way?: 1 | -1;
  /** The right one unless given; for `press`, `carry`, `gather`, `shut`, `tear` and gestures either will do. */
  hand?: Side;
  /** For `scan`: all of it, moments included, in this share of the time. 1 unless given, 0.6 is as fast as one can follow. */
  quick?: number;
  /** For `pull`, `shut` and `flip`, in every picture while it lasts: how far the lever is, from 0 to 1 and back, or the drawer or the sign, from 0 to 1. */
  moves?(share: number): void;
  /** For `stroke`: what lies under the hand. */
  fur?: Fur;
  /** In the picture in which something is touched or let go, as MOMENTS says. It comes even if other work has begun by then. */
  at?(moment: Moment): void;
}

export interface Playing {
  readonly action: Action;
  /** False once the hand has gone back or does something else. */
  readonly isOn: boolean;
  /** Lets go now, for a refusal: moments that have not come yet do not come any more, and a thing stays where it is. */
  stop(): void;
}

export interface Hands {
  /**
   * Does something with one hand or both, at once and from wherever they are. What they did before is left without a
   * jump; what they hold they take up again afterwards. The same action again goes on with it: pouring, facing, pressing.
   */
  play(action: Action, order?: Order): Playing;
  /** The left hand stays in the picture with its palm up, for as long as change is counted into it. What it does meanwhile it does from there. */
  offer(isOn: boolean): void;
  /** No: an empty hand comes up and sinks a little, one that holds a package sinks with it. A carton does it by itself: `carry`. */
  nod(): void;
  /** The right hand comes into the picture and stays there, open, even while the game stands still: for whoever chooses how it looks. One that holds something is seen anyway. */
  show(isOn: boolean): void;
  /** What this hand does now, or null if it only holds something or rests. */
  doing(side: Side): Action | null;
  /**
   * Stays with a part of a hand from now on, whatever the hand does: coins in the palm, a slip between the fingers. `lies` is its
   * place there: fingers point to −z, the palm looks to −y. The answer takes it out again; it stays where it is then.
   */
  keep(thing: Movable, side: Side, socket: Socket, lies?: Matrix4): () => void;
  /** Where a part of a hand is in the world, in the last picture. What goes along with it uses `keep`. */
  placeOf(side: Side, socket: Socket, into: Matrix4): Matrix4;
  /** Everything is where it goes to: time has jumped. */
  settle(): void;
  /** Milliseconds of script in the last picture. */
  readonly script: number;
  readonly triangles: number;
}

declare module '../view' {
  interface View {
    /** Set by the module `hands`. Not there on stages without a player. */
    hands?: Hands;
  }
}
