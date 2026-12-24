/** What nobody wanted in the end: it lies in a basket behind the counter until somebody brings it back to the shelves. */
import type { Matrix4 } from 'three';
import type { ProductId } from '../../data/types';
import type { Goods } from '../../render/goods/types';
import type { Solids } from '../../render/solids/solids';
import { createBasket, type Basket } from './basket';
import type { Ware } from './ware';

export interface Returns {
  /** One more thing: a ware on its way there, or one that nobody saw coming. Answers its place in the room. */
  add(thing: Ware | ProductId): (into: Matrix4) => void;
  /** These are in it, without a movement. The basket is only there with something in it. */
  put(products: readonly ProductId[]): void;
  readonly count: number;
  /** Where it stands: the middle of its foot. */
  readonly stands: Matrix4;
  /** Somebody takes it along, or puts one there. */
  release(): Basket | null;
  receive(basket: Basket): void;
  frame(dt: number): void;
  remove(): void;
}

/** Seconds it takes to come up from below, and to be set down. */
const SLIDES = 0.22;
const SETS = 0.34;

export function createReturns(solids: Solids, goods: () => Goods, stands: Matrix4, below: Matrix4): Returns {
  let basket: Basket | null = null;
  const toStand = (into: Matrix4) => void into.copy(stands);

  function clear(): void {
    basket?.remove();
    basket = null;
  }

  function bringOut(): Basket {
    basket = createBasket(solids, goods(), below, 'till');
    basket.mover.go({ to: toStand, seconds: SLIDES });
    return basket;
  }

  return {
    stands,
    get count() { return basket?.products.length ?? 0; },
    add: (thing) => (basket ?? bringOut()).add(thing),
    put(products) {
      clear();
      if (products.length === 0) return;
      basket = createBasket(solids, goods(), stands, 'till');
      for (const product of products) basket.add(product);
    },
    release() {
      const one = basket;
      basket = null;
      return one;
    },
    receive(one) {
      one.countAs('till');
      // What stands there already goes in with it.
      for (const product of basket?.products ?? []) one.add(product);
      clear();
      basket = one;
      one.lift(false);
      one.mover.go({ to: toStand, seconds: SETS, high: 0.05 });
    },
    frame: (dt) => basket?.frame(dt),
    remove: clear,
  };
}
