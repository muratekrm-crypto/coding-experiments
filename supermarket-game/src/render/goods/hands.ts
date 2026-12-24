/**
 * Single packages that somebody moves: in a hand, in a basket, on the belt, in a bag. And the short ways between a shelf
 * and whoever takes something out of it: a thing taken flies from its place to the hand, wherever that says it is.
 */
import type { Matrix4, PerspectiveCamera } from 'three';
import type { ProductId } from '../../data/types';
import type { WorldState } from '../../sim/types';
import type { Bunch, Crowd } from './crowd';
import { held } from './ease';
import { TAKE } from './pace';
import { copyPose, createPose, flyOut, poseOf, standAt, type Place, type Pose } from './pose';
import type { UnitKind, Unit } from './types';

/** Seconds in which a hand may ask for what has just been taken, and a shelf for what has just been put back. */
const MOMENT = 0.35;

interface Handled {
  bunch: Bunch;
  product: ProductId;
  kind: UnitKind;
  /** Where it is said to be. */
  goal: Pose;
  size: number;
  openness: number;
  /** On its way from a shelf. */
  way: Way | null;
  isPlaced: boolean;
  isMarked: boolean;
  /** The picture before which somebody asked for it. */
  born: number;
}

interface Way {
  from: Pose;
  /** Direction out of the shelf, and metres until it is in front of the edge. */
  x: number;
  z: number;
  out: number;
  start: number;
  time: number;
}

/** A thing in the air that nobody holds: it goes to `to` and is gone. */
interface Flyer extends Way {
  bunch: Bunch;
  product: ProductId;
  to: Place;
  /** Nobody has asked for it yet. */
  isFree: boolean;
  shrinks: boolean;
}

export interface Leave {
  product: ProductId;
  /** Where it stood, the direction out of the shelf, and metres until it is in front of the edge. */
  from: Pose;
  x: number;
  z: number;
  out: number;
  delay: number;
  time?: number;
  /** Where it goes if no hand asks for it. */
  to: Place;
  /** A hand may ask for it: then it flies there. */
  isFree?: boolean;
  /** Smaller and smaller on its way: thrown away. */
  shrinks?: boolean;
}

export interface Hands {
  unit(product: ProductId, kind: UnitKind, isFetched?: boolean): Unit;
  /** Something leaves its place in a shelf. */
  leave(what: Leave, now: number): void;
  /** Where the last unit of this product was that somebody held a moment ago; false if there was none. */
  lastOf(product: ProductId, near: Pose, target: Pose): boolean;
  /** Near the right hand of the player, or of somebody else, as far as one can guess it. */
  handOf(state: WorldState, by: number, target: Pose): void;
  follow(now: number): void;
  /** Everything has arrived. */
  settle(): void;
  reset(): void;
  isCalm: boolean;
  /** Units somebody has asked for, by what they are for. */
  readonly counts: Readonly<Record<UnitKind, number>>;
  /** Things in the air that belong to nobody. */
  readonly flying: number;
}

export function createHands(crowd: Crowd, eye: PerspectiveCamera): Hands {
  const units = new Set<Handled>();
  const flyers: Flyer[] = [];
  /** Units that were put back or put down a moment ago. */
  const gone: { product: ProductId; pose: Pose; at: number }[] = [];
  const counts: Record<UnitKind, number> = { other: 0, hand: 0, basket: 0, bag: 0, till: 0 };
  const [goal, pose] = [createPose(), createPose()];
  let time = 0;

  function put(bunch: Bunch, { x, y, z, qx, qy, qz, qw }: Pose, size: number): void {
    bunch.place(0, x, y, z, qx, qy, qz, qw);
    bunch.size(0, size, 0);
    bunch.bounds(x, y + 0.1, z, 0.25);
  }

  function create(product: ProductId): Bunch {
    const bunch = crowd.add(product);
    bunch.resize(1);
    bunch.free(0);
    return bunch;
  }

  const hands: Hands = {
    counts,
    isCalm: false,
    get flying() {
      return flyers.length;
    },
    unit(product, kind, isFetched = false) {
      const one: Handled = { bunch: create(product), product, kind, goal: createPose(), size: 1, openness: 1, way: null, isPlaced: false, isMarked: false, born: time };
      one.bunch.isShown = false;
      if (kind === 'hand' || kind === 'basket') one.bunch.hold();
      // What was just taken from a shelf comes into the hand from there.
      const from = flyers.findIndex((flyer) => flyer.isFree && flyer.product === product);
      if (from >= 0) {
        const [flyer] = flyers.splice(from, 1) as [Flyer];
        crowd.remove(flyer.bunch);
        if (!isFetched) one.way = { from: flyer.from, x: flyer.x, z: flyer.z, out: flyer.out, start: flyer.start, time: flyer.time };
      }
      units.add(one);
      counts[kind]++;
      return {
        product,
        moveTo(place: Matrix4, size = 1) {
          if (!units.has(one)) return;
          poseOf(place.elements, one.goal);
          one.size = size;
          one.isPlaced = true;
          one.bunch.isShown = true;
          if (!one.way) put(one.bunch, one.goal, size);
        },
        shade(openness) {
          if (one.openness === openness) return;
          one.openness = openness;
          one.bunch.openness(0, openness);
        },
        highlight(isOn) {
          if (one.isMarked === isOn) return;
          one.isMarked = isOn;
          one.bunch.mark(0, isOn ? 1 : 0);
        },
        remove() {
          if (!units.delete(one)) return;
          counts[kind]--;
          crowd.remove(one.bunch);
          if (one.isPlaced) gone.push({ product, pose: one.goal, at: time });
        },
      };
    },

    leave({ product, from, x, z, out, delay, time: takes = TAKE, to, isFree = false, shrinks = false }, now) {
      if (hands.isCalm) return;
      const way: Way = { from: copyPose(from, createPose()), x, z, out, start: now + delay, time: takes };
      if (isFree) {
        // Whoever heard of it first may have asked for the unit already.
        for (const one of units) {
          if (one.product !== product || one.born !== time || one.way) continue;
          one.way = way;
          return;
        }
      }
      const bunch = create(product);
      put(bunch, from, 1);
      flyers.push({ bunch, product, ...way, to, isFree, shrinks });
    },

    lastOf(product, near, target) {
      let best = Infinity;
      const ask = (one: Pose) => {
        const far = (one.x - near.x) ** 2 + (one.y - near.y) ** 2 + (one.z - near.z) ** 2;
        if (far >= best || far > 9) return;
        best = far;
        copyPose(one, target);
      };
      for (const one of units) if (one.product === product && one.isPlaced) ask(one.goal);
      for (const one of gone) if (one.product === product) ask(one.pose);
      return best < Infinity;
    },

    handOf({ bodies }, by, target) {
      if (by === 0) {
        const m = eye.matrixWorld.elements as unknown as number[];
        const at = (i: number) => m[i] as number;
        const [right, down, ahead] = [0.17, 0.27, 0.42];
        const heading = Math.atan2(-at(8), -at(10));
        standAt(target, at(12) + at(0) * right - at(4) * down - at(8) * ahead, at(13) + at(1) * right - at(5) * down - at(9) * ahead, at(14) + at(2) * right - at(6) * down - at(10) * ahead, heading + Math.PI);
        return;
      }
      const body = bodies[by];
      if (!body) return;
      const [sin, cos] = [Math.sin(body.heading), Math.cos(body.heading)];
      // The right hand of somebody who looks along +z is on the side of −x.
      standAt(target, body.x + sin * 0.28 - cos * 0.18, body.height * 0.58, body.z + cos * 0.28 + sin * 0.18, body.heading + Math.PI);
    },

    follow(now) {
      while (gone[0] && now - gone[0].at > MOMENT) gone.shift();
      for (const one of units) {
        const { way, bunch } = one;
        if (!way || !one.isPlaced) continue;
        const t = (now - way.start) / way.time;
        if (t >= 1) {
          one.way = null;
          put(bunch, one.goal, one.size);
        } else put(bunch, along(way, one.goal, t), 1);
      }
      for (let i = flyers.length - 1; i >= 0; i--) {
        const flyer = flyers[i] as Flyer;
        const t = (now - flyer.start) / flyer.time;
        if (t >= 1) {
          crowd.remove(flyer.bunch);
          flyers.splice(i, 1);
          continue;
        }
        if (t < 0) continue;
        const over = flyer.to(goal) ?? undefined;
        put(flyer.bunch, along(flyer, goal, t, over), flyer.shrinks ? 1 - held(t * 1.6 - 0.6) : 1);
      }
      time = now;
    },

    settle() {
      hands.reset();
      for (const one of units) {
        if (one.way && one.isPlaced) put(one.bunch, one.goal, one.size);
        one.way = null;
      }
    },

    reset() {
      for (const { bunch } of flyers) crowd.remove(bunch);
      flyers.length = 0;
      gone.length = 0;
    },
  };

  const along = ({ from, x, z, out }: Way, to: Pose, t: number, over?: number) => flyOut(from, to, held(t), out, x, z, pose, over);
  return hands;
}
