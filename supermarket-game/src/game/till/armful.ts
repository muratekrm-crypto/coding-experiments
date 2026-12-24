/**
 * The basket with what nobody wanted, on the left arm of the player and on its way back to the shelves. It hangs from the hand,
 * upright however one looks around, and comes a little after every turn.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import type { ProductId } from '../../data/types';
import type { Goods } from '../../render/goods/types';
import { turnBetween } from '../../shared/heading';
import { follow, type Spring } from '../camera/spring';
import { partly } from '../player';
import { createBasket, type Basket } from './basket';

export interface Armful {
  /** It comes into the hand from where it stands. */
  receive(basket: Basket | null): void;
  /** Somebody else has it now. */
  release(): Basket | null;
  /** This has gone back to its shelf. */
  take(product: ProductId): void;
  frame(dt: number): void;
  reset(): void;
}

/** Metres from the foot of the basket to its handles in the hand. */
const HANGS = 0.33;
/** Seconds into the hand, and with nothing in it any more down out of the picture. */
const COMES = 0.32;
const GOES = 0.28;
const LOWER = 0.9;
/** How soon it has turned as well, per second. */
const TURNS = 15;

const matrix = new Matrix4();

export function createArmful(ctx: Ctx): Armful {
  let basket: Basket | null = null;
  /** Empty, and on its way back to the others. */
  let isLeaving = false;
  /** Radians it is behind the turn of the body. */
  const behind: Spring = { at: 0, speed: 0 };
  let last: number | null = null;

  function clear(): void {
    basket?.remove();
    basket = null;
    isLeaving = false;
    last = null;
  }

  /** Under the hand, its long side ahead. */
  function hang(into: Matrix4): void {
    const { eye, pose } = ctx.player;
    if (!ctx.view.hands?.placeOf('left', 'palm', matrix)) matrix.makeTranslation(eye.x, eye.y - 0.4, eye.z);
    const [x, y, z] = [12, 13, 14].map((i) => matrix.elements[i] as number) as [number, number, number];
    into.makeRotationY(pose.heading + Math.PI / 2 + behind.at).setPosition(x, y - HANGS, z);
  }

  function inHand(): void {
    if (!basket) return;
    basket.countAs('basket');
    basket.lift(true);
  }

  return {
    receive(one) {
      clear();
      basket = one;
      inHand();
      one?.mover.go({ to: hang, seconds: COMES, high: 0.12 });
    },
    release() {
      const one = basket;
      basket = null;
      return one;
    },
    take: (product) => basket?.take(product),
    frame(dt) {
      const goods = partly(ctx).view?.goods as Goods | undefined;
      const { left } = ctx.sim.state.player.hands;
      const held = left?.kind === 'basket' ? left.goods : null;
      const { heading } = ctx.player.pose;
      behind.at -= last === null ? 0 : turnBetween(last, heading);
      last = heading;
      follow(behind, 0, TURNS, dt);
      if (held && !basket && goods) {
        hang(matrix);
        basket = createBasket(ctx.view.solids, goods, matrix.clone(), 'basket');
        for (const { product } of held) basket.add(product);
        inHand();
      }
      if (!basket) return;
      if (!held && !isLeaving) {
        isLeaving = true;
        const place = basket.mover.place.clone();
        place.elements[13] -= LOWER;
        basket.mover.go({ to: (into) => void into.copy(place), seconds: GOES, falls: true, lands: clear });
      }
      if (!basket.mover.isMoving) {
        hang(matrix);
        basket.mover.put(matrix);
      }
      basket.frame(dt);
    },
    reset: clear,
  };
}
