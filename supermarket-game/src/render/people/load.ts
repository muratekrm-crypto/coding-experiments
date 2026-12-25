/**
 * What somebody carries, as far as it is to be seen. The simulation says at a tick what is in the hands and in the basket;
 * here every unit gets there by the way a hand takes: off the shelf into the right hand, and from there into the basket. Knows nothing of how units are drawn: src/render/people/carry.ts reads the places from here.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Body } from '../../sim/state/people';
import { Bagful } from './bagful';
import { bagShape, Contents, type Lying, type Size } from './contents';
import { soft } from './puppet';
import { gripOn, sizeOf } from './things';

/** What it hangs on: a hand, or the basket (or bag) of the left one. */
export type Holder = 'right' | 'left' | 'basket';

export interface Item {
  readonly product: string;
  readonly size: Size;
  /** In the state it is in the basket or bag, not in the right hand. */
  isStowed: boolean;
  by: Holder;
  /** Out of the basket already, although the state has it there until the hand is down. */
  isLeaving: boolean;
  /** Its place in the basket. null: there is no room that one could see. */
  lying: Lying | null;
  /** Where it is against its holder, and where it was against it when it got there; it takes `long` seconds from one to the other. */
  readonly own: Matrix4;
  readonly from: Matrix4;
  since: number;
  long: number;
  /** In the room, as of the last picture. */
  readonly place: Matrix4;
  /** `from` is still a place in the room. */
  isOnItsWay: boolean;
}

/** Something a hand is about to have: where it stands, and how it will lie in the hand. */
export interface Grasp {
  readonly thing: Matrix4;
  readonly own: Matrix4;
  until: number;
  /** How much only the tips of the fingers have hold of it, 0 to 1. */
  tips: number;
}

/** What goods lie in: a basket, or the paper bag they go home in. */
export type VesselKind = 'basket' | 'bag';

/** Seconds into the basket, and until a thing lies in the hand as it should. */
const FALLS = 0.17;
const SETTLES = 0.12;
/** A thing whose hand never let go of it falls after this time. */
const FORGOTTEN = 1.6;

export class Load {
  readonly items: Item[] = [];
  /** What the right hand has when it closes. */
  readonly grasp: Grasp = { thing: new Matrix4(), own: new Matrix4(), until: -1, tips: 0 };
  /** The shape of the bag that suits what is in it. */
  shape: ReturnType<typeof bagShape> = 'shopping_bag';
  private vessel: VesselKind = 'basket';
  private contents: Contents | Bagful = new Contents();
  private isDisturbed = false;

  reset(body: Body, now: number): void {
    this.items.length = 0;
    this.contents.clear();
    this.isDisturbed = false;
    this.grasp.until = -1;
    this.follow(body, now);
  }

  /** What a hand has in it at this moment, or null. */
  in(by: 'right' | 'left'): Item | null {
    return this.items.findLast((item) => item.by === by) ?? null;
  }

  /** One of these leaves the right hand for good, the one nearest to `target`: that gets the place in the room where it was. */
  handOver(product: string, target: Matrix4): boolean {
    v2.setFromMatrixPosition(target);
    const far = ({ place }: Item) => v1.setFromMatrixPosition(place).distanceTo(v2);
    const [nearest] = this.items.filter((item) => item.product === product && item.by === 'right').toSorted((a, b) => far(a) - far(b));
    if (!nearest) return false;
    target.copy(nearest.place);
    this.drop(nearest);
    return true;
  }

  /** After a tick: the same units as in the state, each where it can be seen getting to. */
  follow({ hands: { left, right } }: Body, now: number): void {
    const { items } = this;
    const stowed = left?.kind === 'basket' || left?.kind === 'bag' ? left.goods : NONE;
    if ((left?.kind === 'bag') !== (this.vessel === 'bag')) this.change(left?.kind === 'bag' ? 'bag' : 'basket');
    const held = right?.kind === 'product' ? right.product : left?.kind === 'product' ? left.product : null;

    // Who is still there? The order in the basket is that of the state.
    const known = items.filter(({ isStowed }) => isStowed);
    // Of two that are alike, the one in the hand is the one that is gone.
    for (let k = 0; k < known.length && known.length > stowed.length; k++) if (known[k]?.isLeaving) for (const gone of known.splice(k--, 1)) this.drop(gone);
    const loose = items.find(({ isStowed }) => !isStowed) ?? null;
    let at = 0;
    const isNew: string[] = [];
    for (const { product } of stowed) {
      const next = known.findIndex((item, k) => k >= at && item.product === product);
      if (next < 0) isNew.push(product);
      else {
        for (const gone of known.slice(at, next)) this.drop(gone);
        at = next + 1;
      }
    }
    for (const gone of known.slice(at)) this.drop(gone);

    let free: Item | null = loose;
    if (free && free.product !== held) {
      const into = isNew.indexOf(free.product);
      if (into < 0) this.drop(free);
      else {
        // From the hand into the basket, without the hand doing much about it.
        isNew.splice(into, 1);
        free.isStowed = true;
        free.lying = this.lay(free.size);
        if (free.by === 'left') this.give(free, 'basket', now, FALLS);
      }
      free = null;
    }
    if (held !== null && !free) this.add(held, false, now);
    for (const product of isNew) this.add(product, true, now);
    if (this.contents instanceof Bagful && isNew.length > 0) {
      // Whoever carries it has it by its cords.
      this.contents.shut();
      this.shape = bagShape(items.map(({ lying }) => lying));
    }
  }

  /** Whoever has paid has a bag instead of the basket, and everything in it has another place. */
  private change(vessel: VesselKind): void {
    this.vessel = vessel;
    this.contents = vessel === 'bag' ? new Bagful() : new Contents();
    for (const item of this.items.filter(({ isStowed }) => isStowed)) this.drop(item);
    this.isDisturbed = false;
    this.shape = 'shopping_bag';
  }

  /** `lets` is when the right hand lets go of what belongs into the basket, or null if it is not about to. */
  update(now: number, lets: number | null): void {
    for (const item of this.items) {
      if (item.by === 'right' && item.isStowed && (lets === null ? now > item.since + FORGOTTEN : now >= lets)) this.give(item, 'basket', now, FALLS);
    }
  }

  /** Changes hands. The first picture after this sees it where it was. */
  give(item: Item, by: Holder, now: number, long: number): void {
    item.by = by;
    item.isLeaving = false;
    item.since = now;
    item.long = long;
    item.from.copy(item.place);
    item.isOnItsWay = true;
  }

  /** Puts everything where its holder is now. */
  place(now: number, right: Matrix4, left: Matrix4, basket: Matrix4): void {
    for (const item of this.items) {
      const holder = item.by === 'right' ? right : item.by === 'left' ? left : basket;
      if (item.isOnItsWay) item.from.premultiply(inverse.copy(holder).invert());
      item.isOnItsWay = false;
      if (item.by === 'basket' && item.lying) {
        const { x, y, z, turn } = item.lying;
        item.own.compose(v1.set(x, y, z), q1.set(...(turn as [number, number, number, number])), ONE);
      }
      const part = item.long > 0 ? (now - item.since) / item.long : 1;
      if (part >= 1) item.place.multiplyMatrices(holder, item.own);
      else {
        // Falling is quicker at the end, changing hands is not.
        const much = item.by === 'basket' ? Math.max(0, part) ** 1.7 : soft(part);
        item.from.decompose(v1, q1, scale);
        item.own.decompose(v2, q2, scale);
        item.place.compose(v1.lerp(v2, much), q1.slerp(q2, much), ONE).premultiply(holder);
      }
    }
  }

  private add(product: string, isStowed: boolean, now: number): void {
    const { grasp } = this;
    const size = sizeOf(product);
    const comes = now <= grasp.until;
    const item: Item = {
      product, size, isStowed, isLeaving: false, by: comes || !isStowed ? 'right' : 'basket', lying: isStowed ? this.lay(size) : null,
      own: heldLike(size, new Matrix4()), from: new Matrix4(), since: now, long: 0, place: new Matrix4(), isOnItsWay: false,
    };
    if (comes) {
      item.own.copy(grasp.own);
      item.place.copy(grasp.thing);
      // From the tips of the fingers it comes down into the hand.
      this.give(item, 'right', now, SETTLES * (1 + grasp.tips));
      grasp.until = -1;
    }
    this.items.push(item);
  }

  private drop(item: Item): void {
    const at = this.items.indexOf(item);
    if (at >= 0) this.items.splice(at, 1);
    if (item.isStowed) this.isDisturbed = true;
  }

  private lay(size: Size): Lying | null {
    if (this.isDisturbed) {
      this.contents.clear();
      for (const { lying } of this.items) if (lying) this.contents.keep(lying);
      this.isDisturbed = false;
    }
    return this.contents.add(size);
  }
}

/** How a thing lies in a right hand that holds it upright: thumb up, its front towards whoever holds it. From the hand to the thing. */
export function heldLike(size: Size, target: Matrix4): Matrix4 {
  const { x, y, z } = gripOn(size);
  return target.set(-1, 0, 0, x, 0, 0, 1, -z, 0, 1, 0, -y, 0, 0, 0, 1);
}

const NONE: { product: string }[] = [];
const ONE = new Vector3(1, 1, 1);
const [v1, v2, scale] = [new Vector3(), new Vector3(), new Vector3()];
const [q1, q2] = [new Quaternion(), new Quaternion()];
const inverse = new Matrix4();
