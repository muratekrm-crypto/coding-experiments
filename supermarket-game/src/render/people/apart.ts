/**
 * Room between those who stand close together, in the picture only: the simulation knows nothing of it. Everybody has an
 * outline as they are drawn, arms and basket included. Where two of them would touch, both are drawn a hand's breadth
 * further apart, and each is told where the others are and will be, so that a basket hangs where nobody else is.
 */
import { Vector3, type Matrix4 } from 'three';
import { BAG, BASKET } from './contents';
import type { Coat } from './coat';
import type { Puppet } from './puppet';
import type { Root } from './track';

/** Directions in which an outline is known: the first one straight ahead, and on to the left. */
const WAYS = 24;
const STEP = (Math.PI * 2) / WAYS;
const [WAY_X, WAY_Z] = [Math.sin, Math.cos].map((of) => Float32Array.from({ length: WAYS }, (_, k) => of(k * STEP))) as [Float32Array, Float32Array];
/** What hangs from a hand passes below what hangs on an arm: an outline for each, and one for everything that is not a leg. */
const LOW = 0;
const HIGH = 1;
const ALL = 2;
/** Metres over the floor, for somebody of usual height, at which the one ends and the other begins. */
const BETWEEN = 0.68;
/** Half as thick as an arm is in its sleeve, a hand with its fingers about the last joint of the arm, a knee, a head and something long under an arm (metres). */
const ARM = 0.05;
const HAND = 0.09;
const KNEE = 0.085;
const HEAD = 0.11;
const OWN = 0.03;
/** Metres from middle to middle from which on two do not mind each other. */
const NEAR = 1.6;
/** Seconds that one looks ahead: until a basket is where it should be, and as long as it takes to get past somebody. */
const SOON = [0.15, 0.65] as const;
/** Times one has seen how far the others go after which one looks again how far a coat does. */
const LOOKS = 3;
/** Pictures after which a plan is forgotten. */
const PLANNED = 8;
/** Metres of air that are left between two, and the furthest anybody is drawn from where they are. */
const AIR = 0.08;
const MOST = 0.08;
/** Metres to a wall or a shelf nobody is moved beyond. */
const WALL = 0.24;
/** A place that is only so much better is not worth a step (metres). */
const WORTH = 0.012;
/** How quickly somebody gets there: a damped spring, per second, and metres per second at most. */
const QUICK = 12;
const FASTEST = 0.5;
/** Radians to both sides of the straight line between two in which they are pushed apart. */
const ASIDE = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2] as const;
/** The player: metres from the middle, and seconds over which one sees how fast they go. */
const PLAYER = { radius: 0.3, sees: 0.12 };
/** Metres that two come past each other from which on it matters which way that is. */
const PASSES = 0.05;

/** A box that hangs there: its middle, how it is turned, half as wide and deep as it is, and between which heights. */
export interface Box {
  x: number;
  z: number;
  sin: number;
  cos: number;
  wide: number;
  deep: number;
  low: number;
  high: number;
}

/** Where something is that somebody holds: metres to the left and ahead of their middle and over the floor, and how it is turned. */
export type Spot = Readonly<Pick<Box, 'x' | 'z' | 'sin' | 'cos' | 'low'>>;

/** Where somebody is, or will be, and how they are turned. */
interface Stand {
  x: number;
  z: number;
  heading: number;
  sin: number;
  cos: number;
}

const newBox = (): Box => ({ x: 0, z: 0, sin: 0, cos: 1, wide: 0, deep: 0, low: 0, high: 0 });
function copy(from: Box, to: Box): void {
  to.x = from.x;
  to.z = from.z;
  to.sin = from.sin;
  to.cos = from.cos;
  to.wide = from.wide;
  to.deep = from.deep;
  to.low = from.low;
  to.high = from.high;
}
const newStand = (): Stand => ({ x: 0, z: 0, heading: 0, sin: 0, cos: 1 });

function standAt(stand: Stand, x: number, z: number, heading: number): void {
  stand.x = x;
  stand.z = z;
  stand.heading = heading;
  stand.sin = Math.sin(heading);
  stand.cos = Math.cos(heading);
}

export class Room {
  /** Metres by which it is drawn beside its place, in the room, and metres per second. */
  readonly shift = { x: 0, z: 0, vx: 0, vz: 0 };
  /** Those who are close now, `count` of them. */
  readonly near: Room[] = [];
  count = 0;
  /** Where its middle would be without that, now and a moment later. */
  readonly now = newStand();
  readonly soon = SOON.map(newStand);
  /** What hangs on its arm or from its hand now, and where it will have it in a moment: seen from the middle, to the left and ahead. */
  readonly basket: Box = { ...newBox(), wide: BASKET.w / 2, deep: BASKET.d / 2, high: BASKET.h };
  readonly next = newBox();
  hasBasket = false;
  /** The player goes where they like: the others do all of it. */
  stays = false;
  private planned = 0;
  /** How far body and clothes go in each direction, below and above, and the same with arms and knees as they are now. */
  private readonly trunk = [LOW, HIGH].map(() => new Float32Array(WAYS)) as [Float32Array, Float32Array];
  private readonly outline = [LOW, HIGH, ALL].map(() => new Float32Array(WAYS)) as [Float32Array, Float32Array, Float32Array];
  /** Where hips and chest were when that was measured. */
  private readonly rest = [0, 0, 0, 0];
  private measured = 0;
  /** Whether the outline is that of an earlier picture; how far it goes at most, and metres from the middle that neither it nor the basket goes beyond. */
  private isOld = true;
  private widest = 0;
  reach = 0;
  private readonly want = { x: 0, z: 0 };

  reset(): void {
    this.measured = 0;
    Object.assign(this.shift, { x: 0, z: 0, vx: 0, vz: 0 });
    this.count = 0;
  }

  /** Where it is, and where it goes: `ahead` says so for a number of seconds from now on, in measures of the person. */
  goes(root: Root, size: number, ahead: (seconds: number, target: Root) => Root, behind: number): void {
    const { shift, now, soon } = this;
    standAt(now, root.x * size - shift.x, root.z * size - shift.z, root.heading);
    for (const [k, seconds] of SOON.entries()) {
      ahead(seconds, later);
      standAt(soon[k] as Stand, later.x * size - shift.x, later.z * size - shift.z, later.heading + behind);
    }
  }

  /** The player, whom nobody sees: a post that goes its way. */
  isPlayer({ x, z }: Readonly<{ x: number; z: number }>, dt: number): this {
    const { shift, now, soon, outline } = this;
    if (!this.stays) for (const each of outline) each.fill(PLAYER.radius);
    this.widest = PLAYER.radius;
    const isThere = this.stays && Math.hypot(x - now.x, z - now.z) < 1;
    this.stays = true;
    const part = 1 - Math.exp(-dt / PLAYER.sees);
    // `shift` stays 0: only its speed is of use here.
    shift.vx = isThere && dt > 0 ? shift.vx + ((x - now.x) / dt - shift.vx) * part : 0;
    shift.vz = isThere && dt > 0 ? shift.vz + ((z - now.z) / dt - shift.vz) * part : 0;
    standAt(now, x, z, 0);
    for (const [k, seconds] of SOON.entries()) standAt(soon[k] as Stand, x + shift.vx * seconds, z + shift.vz * seconds, 0);
    return this;
  }

  /** Metres from the middle to a line across this direction of the room that touches the outline, when it is turned like that. */
  far(angle: number, heading = this.now.heading, layer = ALL): number {
    const outline = this.outline[layer] as Float32Array;
    const at = (((angle - heading) / STEP) % WAYS + WAYS) % WAYS;
    const from = Math.floor(at) % WAYS;
    const part = at - Math.floor(at);
    return (outline[from] as number) * (1 - part) + (outline[(from + 1) % WAYS] as number) * part;
  }

  /** After a pose: the arms as they are now, and what hangs on them. `matrices`: what the puppet has written, from `at` on. `long`: metres of what it has under the arm. */
  see(puppet: Puppet, coat: Coat, matrices: Float32Array, at: number, size: number, basket: Matrix4 | null, isBag: boolean, long: number): void {
    const { arms, legs, index, held, body: { places } } = puppet;
    this.hasBasket = basket !== null;
    if (basket) this.hangs(basket, isBag);
    // Whom nobody is close to need not know how far they go, and the others not in every picture.
    if (this.measured !== 0 && (this.count === 0 || !this.isOld)) return;
    this.isOld = false;
    const { trunk, rest, outline: [below, above, all] } = this;
    const [hips, chest] = [places[0] as Vector3, places[index.spine_03 as number] as Vector3];
    // Skirts and coats swing: with others close by they are measured again and again.
    if (--this.measured < 0) {
      this.measured = this.count > 0 ? LOOKS : Infinity;
      measure(coat, matrices, at, size, trunk);
      rest.splice(0, 4, hips.x, hips.z, chest.x, chest.z);
    }
    // Whoever bends or reaches takes the coat along.
    moveOn(trunk[LOW], below, (hips.x - (rest[0] as number)) * size, (hips.z - (rest[1] as number)) * size);
    moveOn(trunk[HIGH], above, (chest.x - (rest[2] as number)) * size, (chest.z - (rest[3] as number)) * size);
    const edge = BETWEEN / size;
    const add = ({ x, y, z }: Vector3, thick: number) => stretch(y < edge ? below : above, x * size, z * size, thick);
    for (const { upper, lower, hand } of [arms.l, arms.r]) {
      add(places[upper] as Vector3, ARM);
      add(places[lower] as Vector3, ARM);
      add(places[hand] as Vector3, HAND);
    }
    for (const { lower } of [legs.l, legs.r]) add(places[lower] as Vector3, KNEE);
    if (long > 0) {
      add(held.at, OWN);
      add(end.set(0, -long, 0).applyQuaternion(held.turn).add(held.at), OWN);
    }
    for (let i = 0; i < WAYS; i++) all[i] = Math.max(below[i] as number, above[i] as number);
    const head = places[index.head as number] as Vector3;
    stretch(all, head.x * size, head.z * size, HEAD);
    this.widest = 0;
    for (let i = 0; i < WAYS; i++) this.widest = Math.max(this.widest, all[i] as number);
  }

  private hangs({ elements: e }: Matrix4, isBag: boolean): void {
    const { now: { x, z, sin, cos }, shift } = this;
    const [dx, dz] = [(e[12] as number) - x - shift.x, (e[14] as number) - z - shift.z];
    const { w, d, h } = isBag ? BAG : BASKET;
    // Along the axes of the person, as all that is planned.
    this.basket.x = dx * cos - dz * sin;
    this.basket.z = dx * sin + dz * cos;
    this.basket.sin = (e[8] as number) * cos - (e[10] as number) * sin;
    this.basket.cos = (e[10] as number) * cos + (e[8] as number) * sin;
    this.basket.wide = w / 2;
    this.basket.deep = d / 2;
    this.basket.low = e[13] as number;
    this.basket.high = this.basket.low + h;
    if (--this.planned <= 0) copy(this.basket, this.next);
  }

  /** It will be there in a moment, if nothing else comes up. Without another plan that is so for a few pictures. */
  plan({ x, z, sin, cos, low }: Spot): void {
    const { next, basket: { wide, deep, low: foot, high } } = this;
    this.planned = PLANNED;
    next.x = x;
    next.z = z;
    next.sin = sin;
    next.cos = cos;
    next.wide = wide;
    next.deep = deep;
    next.low = low;
    next.high = low + high - foot;
  }

  /** Metres that a basket goes into somebody on their way past each other, if it hangs there from now on; or a hand, if there is one so `thick`. */
  goesInto({ x, z, sin, cos, low }: Spot, thick = 0): number {
    let most = 0;
    const [from, to] = this.soon as [Stand, Stand];
    const { basket } = this;
    mine.sin = sin * from.cos + cos * from.sin;
    mine.cos = cos * from.cos - sin * from.sin;
    mine.wide = thick || basket.wide;
    mine.deep = thick || basket.deep;
    mine.low = low;
    mine.high = low + (thick || basket.high - basket.low);
    const layer = layerOf(mine);
    const [atX, atZ] = [x * from.cos + z * from.sin + this.shift.x, z * from.cos - x * from.sin + this.shift.z];
    for (let k = 0; k < this.count; k++) {
      const it = this.near[k] as Room;
      const [then, afterwards] = it.soon as [Stand, Stand];
      mine.x = from.x + atX - then.x - it.shift.x;
      mine.z = from.z + atZ - then.z - it.shift.z;
      goes(to.x - from.x - afterwards.x + then.x, to.z - from.z - afterwards.z + then.z);
      if (isFar(mine.x, mine.z)) continue;
      most = Math.max(most, boxInBody(mine, it, then.heading, layer).deep);
      if (it.hasBasket) most = Math.max(most, boxInBox(mine, turned(it.next, then)).deep);
    }
    return most;
  }

  /** Somebody comes close: it is time to look. */
  minds(): void {
    if (this.count > 0 && this.measured > LOOKS) this.measured = 0;
  }

  /** Before one asks who is close: nobody yet, and nothing to make room for. */
  starts(): void {
    const { hasBasket, next: { x, z, wide, deep }, want } = this;
    this.count = want.x = want.z = 0;
    this.isOld = true;
    // An outline of so many straight lines has corners.
    this.reach = Math.max(this.widest * 1.01, hasBasket ? Math.hypot(x, z) + Math.hypot(wide, deep) : 0);
  }

  /** One more push away from somebody. */
  push({ deep, x, z }: Push, way: number): void {
    this.want.x += x * deep * way;
    this.want.z += z * deep * way;
  }

  /** Goes there softly. `freeAt`: metres from a place to the nearest thing that stands on the floor. */
  goOn(dt: number, freeAt: (x: number, z: number) => number): void {
    const { want, shift, now: { x, z } } = this;
    const far = Math.hypot(want.x, want.z);
    const short = far > MOST ? MOST / far : 1;
    let [toX, toZ] = [want.x * short, want.z * short];
    if (far > 0) {
      const least = Math.min(WALL, freeAt(x, z));
      for (let k = 0; k < 4 && freeAt(x + toX, z + toZ) < least - 0.002; k++) [toX, toZ] = k < 3 ? [toX / 2, toZ / 2] : [0, 0];
    }
    if (Math.hypot(toX - shift.x, toZ - shift.z) < WORTH && (toX !== 0 || toZ !== 0)) [toX, toZ] = [shift.x, shift.z];
    const parts = Math.max(1, Math.ceil(dt / 0.03));
    const each = dt / parts;
    for (let k = 0; k < parts; k++) {
      shift.vx += ((toX - shift.x) * QUICK * QUICK - 2 * QUICK * shift.vx) * each;
      shift.vz += ((toZ - shift.z) * QUICK * QUICK - 2 * QUICK * shift.vz) * each;
      const fast = Math.hypot(shift.vx, shift.vz);
      if (fast > FASTEST) {
        shift.vx *= FASTEST / fast;
        shift.vz *= FASTEST / fast;
      }
      shift.x += shift.vx * each;
      shift.z += shift.vz * each;
    }
    if (toX === 0 && toZ === 0 && Math.hypot(shift.x, shift.z) < 0.0005 && Math.hypot(shift.vx, shift.vz) < 0.002) shift.x = shift.z = shift.vx = shift.vz = 0;
  }
}

/** Metres from the middle of somebody from which on no basket gets there. */
const FARTHEST = 1.15;
const layerOf = ({ low, high }: Box) => (high < BETWEEN ? LOW : low > BETWEEN ? HIGH : ALL);

/** How deep, and which way out of it. */
interface Push {
  deep: number;
  x: number;
  z: number;
}

const [later, end] = [{ x: 0, z: 0, heading: 0, vx: 0, vz: 0, spin: 0 }, new Vector3()];
const mine = newBox();
const theirs = newBox();
const found: Push = { deep: 0, x: 0, z: 0 };

/** What somebody has with them, as it lies in the room when they stand there. */
function turned(box: Box, { sin, cos }: Stand): Box {
  theirs.x = box.x * cos + box.z * sin;
  theirs.z = box.z * cos - box.x * sin;
  theirs.sin = box.sin * cos + box.cos * sin;
  theirs.cos = box.cos * cos - box.sin * sin;
  theirs.wide = box.wide;
  theirs.deep = box.deep;
  theirs.low = box.low;
  theirs.high = box.high;
  return theirs;
}

/** Who is close to whom, and how far each of them has to be moved for it. */
function lookRound(rooms: readonly Room[]): void {
  for (const room of rooms) room.starts();
  for (let i = 0; i < rooms.length; i++) {
    const a = rooms[i] as Room;
    for (let j = i + 1; j < rooms.length; j++) {
      const b = rooms[j] as Room;
      const [x, z] = [b.now.x - a.now.x, b.now.z - a.now.z];
      if (x * x + z * z > NEAR * NEAR) continue;
      a.near[a.count++] = b;
      b.near[b.count++] = a;
      const [then, afterwards] = [a.soon[1] as Stand, b.soon[1] as Stand];
      const [byX, byZ] = [afterwards.x - then.x - x, afterwards.z - then.z - z];
      goes(byX, byZ);
      if (isFar(x, z, a.reach + b.reach + AIR)) continue;
      a.push(between(a, b, x, z, byX, byZ), a.stays ? 0 : b.stays ? -1 : -0.5);
      b.push(found, b.stays ? 0 : a.stays ? 1 : 0.5);
    }
  }
}

/** Everybody goes on to where there is room for them. Now and then it `isTime` to see where that is. */
export function keepApart(rooms: readonly Room[], dt: number, freeAt: (x: number, z: number) => number, isTime: boolean): void {
  if (isTime) lookRound(rooms);
  for (const room of rooms) {
    if (room.stays) continue;
    room.goOn(dt, freeAt);
    room.minds();
  }
}

/** How deep two get into each other from where they are to where the second one has gone by so many metres, seen from the first one; and the way between them that is the shortest out of it. */
export function between(a: Room, b: Room, x: number, z: number, byX = 0, byZ = 0): Push {
  goes(byX, byZ);
  const straight = Math.atan2(x + byX / 2, z + byZ / 2);
  let least = Infinity;
  let [wayX, wayZ] = [0, 0];
  const tries = (dx: number, dz: number, angle: number) => {
    const deep = a.far(angle) + b.far(angle + Math.PI) + AIR - along(x, z, dx, dz);
    if (deep >= least) return;
    least = deep;
    [wayX, wayZ] = [dx, dz];
  };
  for (const aside of ASIDE) tries(Math.sin(straight + aside), Math.cos(straight + aside), straight + aside);
  if (path.isLong) {
    const across = Math.atan2(path.z, -path.x);
    tries(path.z, -path.x, across);
    tries(-path.z, path.x, across + Math.PI);
  }
  let deep = Math.max(0, least);
  const worse = (push: Push, way: number) => {
    if (push.deep + AIR <= deep || push.deep <= 0) return;
    deep = push.deep + AIR;
    [wayX, wayZ] = [push.x * way, push.z * way];
  };
  const of = ({ next, now }: Room, dx: number, dz: number) => {
    copy(turned(next, now), mine);
    mine.x += dx;
    mine.z += dz;
    return mine;
  };
  if (b.hasBasket) worse(boxInBody(of(b, x, z), a, a.now.heading, layerOf(b.next)), 1);
  if (a.hasBasket && b.hasBasket) worse(boxInBox(of(b, x, z), turned(a.next, a.now)), 1);
  if (a.hasBasket) {
    goes(-byX, -byZ);
    worse(boxInBody(of(a, -x, -z), b, b.now.heading, layerOf(a.next)), -1);
  }
  found.deep = deep;
  found.x = wayX;
  found.z = wayZ;
  return found;
}

/** By how much the second one of two comes past the first one meanwhile, as a way of length 1 as well. */
const path = { byX: 0, byZ: 0, x: 0, z: 0, isLong: false };
function goes(byX: number, byZ: number): void {
  const far = Math.hypot(byX, byZ);
  path.byX = byX;
  path.byZ = byZ;
  path.isLong = far > PASSES;
  path.x = path.isLong ? byX / far : 0;
  path.z = path.isLong ? byZ / far : 0;
}
/** Metres that something at x, z is away in this direction all the while: it is nowhere nearer than at one of the two ends of its way. */
const along = (x: number, z: number, dx: number, dz: number) => x * dx + z * dz + Math.min(0, path.byX * dx + path.byZ * dz);
/** All the while too far away to matter. */
function isFar(x: number, z: number, from = FARTHEST): boolean {
  const { byX, byZ } = path;
  const part = path.isLong ? Math.min(1, Math.max(0, -(x * byX + z * byZ) / (byX * byX + byZ * byZ))) : 0;
  return (x + byX * part) ** 2 + (z + byZ * part) ** 2 > from * from;
}

const out: Push = { deep: 0, x: 0, z: 0 };
const across = ({ sin, cos, wide, deep }: Box, x: number, z: number) => wide * Math.abs(x * cos - z * sin) + deep * Math.abs(x * sin + z * cos);

/** How deep a box gets into a body, whose middle is where the box is counted from, and the way in which it comes out of it. */
function boxInBody(box: Box, body: Room, heading: number, layer: number): Push {
  const { x, z, sin, cos } = box;
  out.deep = Infinity;
  const straight = Math.atan2(x + path.byX / 2, z + path.byZ / 2);
  const facing = Math.atan2(sin, cos);
  const aside = path.isLong ? Math.atan2(path.z, -path.x) : 0;
  for (let k = 0; k < (path.isLong ? 7 : 5); k++) {
    const angle = k === 0 ? straight : k < 5 ? facing + (k * Math.PI) / 2 : aside + (k - 5) * Math.PI;
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
    const deep = across(box, dx, dz) + body.far(angle, heading, layer) - along(x, z, dx, dz);
    if (deep >= out.deep) continue;
    out.deep = deep;
    out.x = dx;
    out.z = dz;
    if (deep <= 0) break;
  }
  return out;
}

/** The same for a box and another one. One of them may hang lower than the other. */
function boxInBox(box: Box, other: Box): Push {
  out.deep = Infinity;
  if (box.low > other.high || other.low > box.high) {
    out.deep = 0;
    return out;
  }
  const [x, z] = [box.x - other.x, box.z - other.z];
  const tries = (dx: number, dz: number) => {
    const wide = across(box, dx, dz) + across(other, dx, dz);
    for (const way of [1, -1]) {
      const deep = wide - along(x, z, dx * way, dz * way);
      if (deep >= out.deep) continue;
      out.deep = deep;
      out.x = dx * way;
      out.z = dz * way;
    }
    return out.deep <= 0;
  };
  for (const { sin, cos } of [box, other]) if (tries(sin, cos) || tries(cos, -sin)) return out;
  if (path.isLong) tries(path.z, -path.x);
  return out;
}

/** An outline that goes at least so far as somewhere round this point. */
function stretch(outline: Float32Array, x: number, z: number, thick: number): void {
  for (let i = 0; i < WAYS; i++) {
    const far = x * (WAY_X[i] as number) + z * (WAY_Z[i] as number) + thick;
    if (far > (outline[i] as number)) outline[i] = far;
  }
}

/** An outline that was moved by so much. */
function moveOn(from: Float32Array, to: Float32Array, x: number, z: number): void {
  for (let i = 0; i < WAYS; i++) to[i] = (from[i] as number) + x * (WAY_X[i] as number) + z * (WAY_Z[i] as number);
}

/** How far a body goes with all it wears, seen from above. */
function measure({ points, joints, shares, edge }: Coat, matrices: Float32Array, at: number, size: number, targets: readonly Float32Array[]): void {
  for (const target of targets) target.fill(0.12);
  for (let k = 0; k < edge; k++) {
    const [x, y, z] = [points[k * 3], points[k * 3 + 1], points[k * 3 + 2]] as [number, number, number];
    let [toX, toY, toZ] = [0, 0, 0];
    for (let i = k * 4; i < k * 4 + 4; i++) {
      const share = shares[i] as number;
      if (share === 0) continue;
      const m = at + (joints[i] as number) * 12;
      toX += share * ((matrices[m] as number) * x + (matrices[m + 1] as number) * y + (matrices[m + 2] as number) * z + (matrices[m + 3] as number));
      toY += share * ((matrices[m + 4] as number) * x + (matrices[m + 5] as number) * y + (matrices[m + 6] as number) * z + (matrices[m + 7] as number));
      toZ += share * ((matrices[m + 8] as number) * x + (matrices[m + 9] as number) * y + (matrices[m + 10] as number) * z + (matrices[m + 11] as number));
    }
    stretch(targets[toY * size < BETWEEN ? LOW : HIGH] as Float32Array, toX * size, toZ * size, 0);
  }
}
