/**
 * Paper bags: one stands open in the well of the counter and is filled, and one may be on its way to the customer. What is in
 * them are the goods themselves; where each one lies is worked out like in any other basket or bag.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { ProductId } from '../../data/types';
import type { Unit } from '../../render/goods/types';
import type { Movable } from '../../render/hands/types';
import { Bagful } from '../../render/people/bagful';
import { bagShape, type Lying } from '../../render/people/contents';
import { sizeOf } from '../../render/people/things';
import type { Solid, Solids } from '../../render/solids/solids';
import type { Desk } from './desk';
import { createMover, type Mover } from './mover';
import { addPiece } from './piece';
import { inVessel } from './places';
import type { Ware } from './ware';

interface Packed {
  ware: Ware;
  lying: Lying | null;
  /** Its place in the bag. */
  readonly own: Matrix4;
  /** It makes room for others: from here it goes there, and that will take so many seconds. */
  readonly from: Matrix4;
  gives: number;
}

export interface Bag {
  readonly mover: Mover;
  /** The same for a hand that has it by its cords. */
  readonly hung: Movable;
  /** Where the hand grips them, now and if it stood there. */
  cords(into: Matrix4): Matrix4;
  cordsAt(place: Matrix4, into: Matrix4): Matrix4;
  /** On top of everything that is in it. */
  top(into: Matrix4): Matrix4;
  readonly packed: readonly Packed[];
  /** A place for one more, which will be there in so many seconds. In a full bag the others make room at that moment. */
  add(ware: Ware, lands?: number): Packed;
  /** Where something in it lies in the room, wherever the bag is. */
  placeOf(packed: Packed, into: Matrix4): Matrix4;
  /** Out of it again. */
  take(unit: number): Ware | null;
  /** The two cords hang outside while it is filled, and come together when it is lifted: what is in their way sinks. */
  open(isOpen: boolean): void;
  /** The goods are no longer ours: they are counted elsewhere until the customer has the bag. */
  sell(makeUnit: (product: ProductId) => Unit): void;
  frame(dt: number): void;
  remove(): void;
}

/** Radians the cords can fold down, on either side. */
const DOWN = 2.85;
/** Seconds they take. */
const FOLDS = 0.16;
/** How much light comes to what finds no place at all, and how long it takes others to make room. */
const DEEP = 0.4;
const GIVES = 0.14;
/** Metres from its foot to where the cords are gripped, as its model has it. */
const CORDS = 0.3534;

const [matrix, lies] = [new Matrix4(), new Matrix4()];
const [at, there, turn, turned, scale] = [new Vector3(), new Vector3(), new Quaternion(), new Quaternion(), new Vector3()];

/** Where it is in the bag at the moment. */
function whereIn({ own, from, gives }: Packed, into: Matrix4): Matrix4 {
  if (gives <= 0) return into.copy(own);
  const part = 1 - Math.min(1, gives / GIVES);
  from.decompose(at, turn, scale);
  own.decompose(there, turned, scale);
  return into.compose(at.lerp(there, part * part * (3 - 2 * part)), turn.slerp(turned, part), scale);
}

const [up, down] = [new Matrix4().makeTranslation(0, CORDS, 0), new Matrix4().makeTranslation(0, -CORDS, 0)];

function createBag(solids: Solids, start: Matrix4, isOpen = true): Bag {
  const contents = new Bagful();
  const packed: Packed[] = [];
  let shape = 'shopping_bag';
  let solid: Solid = addPiece(solids, shape, start);
  let folded = isOpen ? 1 : 0;
  let goal = folded;
  let isMoved = true;
  let isGone = false;
  const mover = createMover((place) => {
    // The hand that has given it away opens a moment later.
    if (isGone) return;
    solid.moveTo(place);
    isMoved = true;
  });

  function fold(): void {
    solid.move('front', DOWN * folded);
    solid.move('back', -DOWN * folded);
  }

  /** It gains a belly as it fills. */
  function grow(): void {
    const next = bagShape(packed.map(({ lying }) => lying));
    if (next === shape) return;
    shape = next;
    solid.remove();
    solid = addPiece(solids, shape, mover.place);
    fold();
  }

  /** Whatever has another place now goes there, and is there in so many seconds. */
  function makeRoom(seconds: number): void {
    for (const one of packed) {
      inVessel(one.lying, lies);
      if (lies.elements.every((value, k) => Math.abs(value - (one.own.elements[k] as number)) < 1e-5)) continue;
      one.from.copy(whereIn(one, matrix));
      one.gives = Math.max(GIVES, seconds);
      one.own.copy(lies);
    }
  }

  const bag: Bag = {
    mover, packed,
    hung: { moveTo: (place) => mover.moveTo(matrix.multiplyMatrices(place, down)) },
    cords: (into) => into.multiplyMatrices(mover.place, up),
    cordsAt: (place, into) => into.multiplyMatrices(place, up),
    top(into) {
      const high = packed.reduce((most, { lying }) => Math.max(most, lying?.box.top ?? 0), 0.02);
      return into.makeRotationY(0.5).setPosition(0, high + 0.003, 0).premultiply(mover.place);
    },
    add(ware, lands = 0) {
      const lying = contents.add(sizeOf(ware.product));
      makeRoom(lands + GIVES / 3);
      const one: Packed = { ware, lying, own: inVessel(lying, new Matrix4()), from: new Matrix4(), gives: 0 };
      packed.push(one);
      return one;
    },
    placeOf: (one, into) => whereIn(one, into).premultiply(mover.place),
    take(unit) {
      const place = packed.findIndex(({ ware }) => ware.id === unit);
      const [one] = place < 0 ? [] : packed.splice(place, 1);
      contents.clear();
      for (const { lying } of packed) if (lying) contents.keep(lying);
      return one?.ware ?? null;
    },
    open(next) {
      goal = next ? 1 : 0;
      if (next) return;
      contents.shut();
      makeRoom(GIVES);
    },
    sell(makeUnit) {
      for (const { ware, lying } of packed) {
        ware.unit.remove();
        ware.unit = makeUnit(ware.product);
        ware.unit.moveTo(ware.mover.place);
        if (!ware.mover.isMoving) ware.unit.shade(lying?.openness ?? DEEP);
      }
    },
    frame(dt) {
      if (folded !== goal) {
        folded = goal > folded ? Math.min(goal, folded + dt / FOLDS) : Math.max(goal, folded - dt / FOLDS);
        fold();
      }
      mover.frame(dt);
      for (const one of packed) {
        const { ware, lying } = one;
        const isGiving = one.gives > 0;
        one.gives = Math.max(0, one.gives - dt);
        if (ware.mover.isMoving) {
          ware.mover.frame(dt);
          if (ware.mover.isMoving || ware.isOnScale) continue;
          ware.unit.shade(lying?.openness ?? DEEP);
          grow();
        }
        if (ware.isOnScale) continue;
        if (isMoved || isGiving) ware.mover.put(bag.placeOf(one, matrix));
        if (isGiving && one.gives === 0) ware.unit.shade(lying?.openness ?? DEEP);
      }
      isMoved = false;
    },
    remove() {
      isGone = true;
      for (const { ware } of packed) ware.unit.remove();
      packed.length = 0;
      solid.remove();
    },
  };
  mover.put(start);
  fold();
  return bag;
}

export interface Bags {
  /** The one that stands in the well. */
  readonly now: Bag;
  /** A new one instead of it, which stands there in so many seconds; the old one belongs to whoever asked. */
  change(after: number): Bag;
  /** A new one stands there at once. */
  reset(): void;
  frame(dt: number): void;
  remove(): void;
}

/** Seconds in which the next bag comes up out of the stack below, and metres it comes from. */
const COMES = 0.2;
const BELOW = 0.3;
/** Its print looks at the customers, and so it needs no turn when it goes over to them. */
const FRONT = 0;

export function createBags(solids: Solids, desk: Desk): Bags {
  const { x, y, z } = desk.spec.bag;
  const place = (into: Matrix4) => desk.lay(x, y, z, FRONT, into);
  const low = (into: Matrix4) => desk.lay(x, y - BELOW, z, FRONT, into);
  let now = createBag(solids, place(new Matrix4()));
  return {
    get now() { return now; },
    change(after) {
      const before = now;
      now = createBag(solids, low(new Matrix4()), false);
      now.open(true);
      now.mover.go({ to: place, seconds: COMES, after: Math.max(0, after - COMES) });
      return before;
    },
    reset() {
      now.remove();
      now = createBag(solids, place(new Matrix4()));
    },
    frame: (dt) => now.frame(dt),
    remove: () => now.remove(),
  };
}
