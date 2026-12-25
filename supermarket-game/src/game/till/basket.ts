/** A wire basket with goods in it that nobody wanted in the end: behind the counter, and on the arm of whoever takes them back. */
import { Matrix4 } from 'three';
import type { ProductId } from '../../data/types';
import type { Goods, Unit, UnitKind } from '../../render/goods/types';
import { BASKET, Contents, type Lying } from '../../render/people/contents';
import { sizeOf } from '../../render/people/things';
import type { Solids } from '../../render/solids/solids';
import { createMover, type Mover } from './mover';
import { inVessel } from './places';
import type { Ware } from './ware';

export interface Basket {
  /** All of it. */
  readonly mover: Mover;
  readonly products: readonly ProductId[];
  /** One more thing: a ware on its way there, or one that nobody saw coming. Answers where it lies in the room, now and later. */
  add(thing: Ware | ProductId): (into: Matrix4) => void;
  /** One of these is somewhere else now. */
  take(product: ProductId): void;
  /** From now on they are counted as that. */
  countAs(kind: UnitKind): void;
  /** In a hand of the player the handles stand upright, else they hang to the sides. */
  lift(isLifted: boolean): void;
  frame(dt: number): void;
  remove(): void;
}

/** Radians that the handles hang to the sides, and lean apart in a hand. */
const HANDLES = { down: 1.1, up: 0.03 };
const DEEP = 0.4;
/** Seconds the handles need. */
const FOLDS = 0.16;

const matrix = new Matrix4();

interface Item {
  /** Its mover draws the unit that is in here. */
  readonly of: { unit: Unit; readonly mover: Mover };
  readonly lying: Lying | null;
  /** Its place in the basket. */
  readonly own: Matrix4;
}

export function createBasket(solids: Solids, goods: Goods, start: Matrix4, kind: UnitKind): Basket {
  const contents = new Contents(BASKET);
  const items: Item[] = [];
  const solid = solids.add('basket', start, { inks: ['tomato'], shadow: false });
  let isMoved = true;
  let lifted = 0;
  let goal = 0;
  const mover = createMover((place) => {
    solid.moveTo(place);
    isMoved = true;
  });

  function fold(): void {
    const angle = HANDLES.down + (HANDLES.up - HANDLES.down) * lifted;
    solid.move('front', angle);
    solid.move('back', -angle);
  }

  mover.put(start);
  fold();
  return {
    mover,
    get products() { return items.map(({ of }) => of.unit.product); },
    add(thing) {
      const product = typeof thing === 'string' ? thing : thing.product;
      const lying = contents.add(sizeOf(product));
      const own = inVessel(lying, new Matrix4());
      // On its way yet, or not: things go to where it will stand.
      const goes = (into: Matrix4) => void mover.arrives(into).multiply(own);
      if (typeof thing !== 'string') items.push({ of: thing, lying, own });
      else {
        const of = { unit: goods.unit(product, kind, true), mover: createMover((to) => of.unit.moveTo(to)) };
        of.mover.put(matrix.multiplyMatrices(mover.place, own));
        of.unit.shade(lying?.openness ?? DEEP);
        items.push({ of, lying, own });
      }
      return goes;
    },
    take(product) {
      const place = items.findLastIndex(({ of }) => of.unit.product === product);
      if (place < 0) return;
      items.splice(place, 1)[0]?.of.unit.remove();
      contents.clear();
      for (const { lying } of items) if (lying) contents.keep(lying);
    },
    countAs(next) {
      for (const { of, lying } of items) {
        const { product } = of.unit;
        of.unit.remove();
        of.unit = goods.unit(product, next, true);
        of.unit.moveTo(of.mover.place);
        of.unit.shade(lying?.openness ?? DEEP);
      }
    },
    lift(isLifted) {
      goal = isLifted ? 1 : 0;
      solid.hold(isLifted);
    },
    frame(dt) {
      if (lifted !== goal) {
        lifted = goal > lifted ? Math.min(goal, lifted + dt / FOLDS) : Math.max(goal, lifted - dt / FOLDS);
        fold();
      }
      if (mover.isMoving) mover.frame(dt);
      for (const { of, own, lying } of items) {
        if (of.mover.isMoving) {
          of.mover.frame(dt);
          if (of.mover.isMoving) continue;
          of.unit.shade(lying?.openness ?? DEEP);
          of.mover.put(matrix.multiplyMatrices(mover.place, own));
        }
        if (isMoved) of.mover.put(matrix.multiplyMatrices(mover.place, own));
      }
      isMoved = false;
    },
    remove() {
      for (const { of } of items.splice(0)) of.unit.remove();
      solid.remove();
    },
  };
}
