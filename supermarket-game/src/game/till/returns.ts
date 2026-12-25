/**
 * What nobody wanted in the end: it lies in a basket behind the counter until somebody brings it back to the shelves. With
 * nothing in it the basket is below the shelf for the knees, where nobody falls over it.
 */
import type { Matrix4 } from 'three';
import type { ProductId } from '../../data/types';
import type { Goods } from '../../render/goods/types';
import type { Solids } from '../../render/solids/solids';
import { createBasket, type Basket } from './basket';
import type { Ware } from './ware';

export interface Returns {
  /** One more thing: a ware on its way there, or one that nobody saw coming. Answers its place in the room. */
  add(thing: Ware | ProductId): (into: Matrix4) => void;
  /** These are in it, without a movement. */
  put(products: readonly ProductId[]): void;
  /** Somebody has taken out all that was in it. */
  empty(): void;
  readonly count: number;
  /** Where it stands with something in it: the middle of its foot. */
  readonly stands: Matrix4;
  /** Somebody takes it along, or puts one there. */
  release(): Basket | null;
  receive(basket: Basket): void;
  frame(dt: number): void;
  remove(): void;
}

/** Seconds from below the shelf into the open, from there to its place, and to be set down. */
const COMES_OUT = 0.16;
const SLIDES = 0.28;
const SETS = 0.34;
/** Seconds until there is another one below the shelf, when somebody has taken one along: they are at the shelves by then. */
const NEXT = 15;

/** `under`: its place below the shelf; `before`: in front of that, clear of the counter. */
export function createReturns(solids: Solids, goods: () => Goods, stands: Matrix4, under: Matrix4, before: Matrix4): Returns {
  let basket: Basket | null = null;
  let missing = 0;
  const to = (place: Matrix4) => (into: Matrix4) => void into.copy(place);

  function clear(): void {
    basket?.remove();
    basket = null;
  }

  const make = (place: Matrix4) => (basket = createBasket(solids, goods(), place, 'till'));

  /** By way of the open floor, not through the counter. */
  function goTo(one: Basket, place: Matrix4, first: number, then: number): void {
    one.mover.go({ to: to(before), seconds: first });
    one.mover.go({ to: to(place), after: first, seconds: then });
  }

  return {
    stands,
    get count() { return basket?.products.length ?? 0; },
    add(thing) {
      const one = basket ?? make(under);
      if (one.products.length === 0) goTo(one, stands, COMES_OUT, SLIDES);
      return one.add(thing);
    },
    put(products) {
      clear();
      const one = make(products.length > 0 ? stands : under);
      for (const product of products) one.add(product);
    },
    empty() {
      const one = basket;
      if (!one || one.products.length === 0) return;
      for (const product of one.products) one.take(product);
      goTo(one, under, SLIDES, COMES_OUT);
    },
    release() {
      const one = basket;
      basket = null;
      missing = NEXT;
      return one;
    },
    receive(one) {
      one.countAs('till');
      // What stands there already goes in with it.
      for (const product of basket?.products ?? []) one.add(product);
      clear();
      basket = one;
      one.lift(false);
      one.mover.go({ to: to(stands), seconds: SETS, high: 0.05 });
    },
    frame(dt) {
      if (!basket && (missing -= dt) <= 0) make(under);
      basket?.frame(dt);
    },
    remove: clear,
  };
}
