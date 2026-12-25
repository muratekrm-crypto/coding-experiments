/**
 * The feet of the player: a soft start and stop, and gliding along whatever is in the way. Works at the rate of the
 * pictures and comes out the same for all of them. tests/game/walk.test.ts says how it is meant to feel.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Floor } from '../../sim/nav/floor';
import { RADIUS, contactOf, isFree, nearestFree, solidsNear, type Contact } from './solids';

/** Metres per second. */
export const SPEED = { walk: 2.6, hurry: 4, crouch: 1.3 } as const;
/** How quickly the wished speed is reached and lost, per second: nine tenths after 0.16 s and 0.13 s. */
const START = 14;
const STOP = 18;
/** With the heaviest carton in the arms the first step takes three times as long. The speed one reaches stays the same. */
const LOADED = 0.66;
/** Metres per second squared at least, or the last bit would take for ever. */
const LEAST = 3;

/** A thing this near is touched. */
const TOUCH = 0.004;
/** The longest way in one go. Less than the thinnest solid thing. */
const LEG = 0.1;

/** Somebody else in the way, at this moment. */
export interface Someone extends Point {
  radius: number;
}

export interface Walker extends Point {
  /** Metres per second. */
  vx: number;
  vz: number;
  /** Metres covered in the last step. */
  moved: number;
  /** Seconds one has pressed against somebody without getting on. */
  pressed: number;
  /** A place to get to first because something was put where one stands. */
  out: Point | null;
}

export function createWalker(x = 0, z = 0): Walker {
  return { x, z, vx: 0, vz: 0, moved: 0, pressed: 0, out: null };
}

const smooth = (from: number, to: number, value: number) => {
  const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};

/** The contacts of one place, reused from step to step. */
const touched: Contact[] = Array.from({ length: 24 }, () => ({ distance: 0, nx: 0, nz: 0, isSeam: false }));

function touch(floor: Floor, x: number, z: number, within: number): number {
  let count = 0;
  for (const solid of solidsNear(floor, x, z)) {
    const contact = touched[count];
    if (!contact) break;
    if (contactOf(solid, x, z, contact).distance < within && !contact.isSeam) count++;
  }
  return count;
}

/** `wish` is where the player wants to go, in metres per second; `load` from 0 to 1 how heavy the arms are. */
export function walk(me: Walker, wish: Point, dt: number, floor: Floor, people: readonly Someone[] = [], load = 0): void {
  me.moved = 0;
  if (dt <= 0) return;
  if (getOut(me, dt, floor)) return;
  const wished = { ...wish };
  passPeople(me, wished, people);
  glide(me, wished, floor);

  const changes = exact.length(wished.x - me.vx, wished.z - me.vz);
  const isStopping = wished.x * wished.x + wished.z * wished.z < me.vx * me.vx + me.vz * me.vz;
  const rate = isStopping ? STOP : START * (1 - LOADED * load * load);
  const left = changes < 1e-6 ? 0 : Math.max(0, 1 - Math.max(1 - exact.exp(-rate * dt), (LEAST * dt) / changes));
  // The mean of the speeds on the way, so that few long steps lead to the same place as many short ones.
  const mean = left === 0 ? Math.min(1, changes / (rate * dt)) * 0.5 : (1 - exact.exp(-rate * dt)) / (rate * dt);
  const go = { x: wished.x + (me.vx - wished.x) * mean, z: wished.z + (me.vz - wished.z) * mean };
  me.vx = wished.x + (me.vx - wished.x) * left;
  me.vz = wished.z + (me.vz - wished.z) * left;
  if (people.length > 0) {
    const speed = { x: me.vx, z: me.vz };
    stopBefore(me, go, people);
    stopBefore(me, speed, people);
    [me.vx, me.vz] = [speed.x, speed.z];
  }

  const [fromX, fromZ] = [me.x, me.z];
  const legs = Math.max(1, Math.ceil((exact.length(go.x, go.z) * dt) / LEG));
  for (let i = 0; i < legs; i++) {
    me.x += (go.x * dt) / legs;
    me.z += (go.z * dt) / legs;
    if (!stepBack(me, floor)) {
      // Squeezed between two things: stays where there was room.
      [me.x, me.z] = [fromX, fromZ];
      break;
    }
  }
  meet(me, wish, { x: fromX, z: fromZ }, dt, floor);
  me.moved = exact.length(me.x - fromX, me.z - fromZ);
  const isHeld = people.length > 0 && exact.length(wish.x, wish.z) > 0.5 && me.moved < exact.length(wish.x, wish.z) * dt * 0.3;
  me.pressed = isHeld ? me.pressed + dt : Math.max(0, me.pressed - dt * 0.5);
}

/**
 * What one runs into turns the speed along itself at once. As far as one was fast enough already, one glides on with
 * the speed one will have along it, instead of losing some of it first and winning it back.
 */
function meet(me: Walker, wish: Point, from: Point, dt: number, floor: Floor): void {
  const count = touch(floor, me.x, me.z, RADIUS + TOUCH);
  const before = exact.length(me.vx, me.vz);
  const speed = { x: me.vx, z: me.vz };
  if (!bend(speed, count)) return;
  const along = exact.length(speed.x, speed.z);
  [me.vx, me.vz] = [speed.x, speed.z];
  if (along < 1e-3) return;
  const [dx, dz] = [speed.x / along, speed.z / along];
  const wished = { x: wish.x, z: wish.z };
  bend(wished, count);
  const keeps = Math.min(before, wished.x * dx + wished.z * dz);
  if (keeps <= along) return;
  [me.vx, me.vz] = [dx * keeps, dz * keeps];
  const short = keeps * dt - exact.length(me.x - from.x, me.z - from.z);
  if (short <= 0) return;
  const [x, z] = [me.x, me.z];
  me.x += dx * short;
  me.z += dz * short;
  if (!stepBack(me, floor)) [me.x, me.z] = [x, z];
}

/** Out of everything one has got into, the deepest first. False if there is no end to it. */
function stepBack(me: Point, floor: Floor): boolean {
  for (let round = 0; round < 12; round++) {
    const count = touch(floor, me.x, me.z, RADIUS - 1e-6);
    if (count === 0) return true;
    let deepest = touched[0] as Contact;
    for (let i = 1; i < count; i++) if ((touched[i] as Contact).distance < deepest.distance) deepest = touched[i] as Contact;
    me.x += deepest.nx * (RADIUS - deepest.distance);
    me.z += deepest.nz * (RADIUS - deepest.distance);
  }
  return isFree(floor, me.x, me.z, RADIUS - 1e-3);
}

/**
 * Turns a speed along the first `count` things one touches. Shoulders glide: at a slant more of it is left than
 * geometry says. Straight against something one stands still instead of drifting to one side. True if it was in the way.
 */
function bend(speed: Point, count: number): boolean {
  let isBent = false;
  for (let i = 0; i < count; i++) {
    const { nx, nz } = touched[i] as Contact;
    const into = speed.x * nx + speed.z * nz;
    if (into >= -1e-6) continue;
    const before = exact.length(speed.x, speed.z);
    const [x, z] = [speed.x - into * nx, speed.z - into * nz];
    const along = exact.length(x, z) / before;
    const kept = smooth(0, 0.2, along) * (1 + 0.5 * (1 - along) * smooth(0.2, 0.6, along));
    speed.x = x * kept;
    speed.z = z * kept;
    isBent = true;
  }
  if (!isBent) return false;
  for (let i = 0; i < count; i++) {
    const { nx, nz } = touched[i] as Contact;
    // In a corner: what leads along one side leads into the other.
    if (speed.x * nx + speed.z * nz < -1e-6) [speed.x, speed.z] = [0, 0];
  }
  return true;
}

/** Along what one touches, and round its corners. */
function glide(me: Walker, wished: Point, floor: Floor): void {
  const speed = exact.length(wished.x, wished.z);
  if (speed < 1e-3) return;
  const heading = { x: wished.x / speed, z: wished.z / speed };
  const count = touch(floor, me.x, me.z, RADIUS + TOUCH);
  let into = 0;
  const side = { x: 0, z: 0 };
  for (let i = 0; i < count; i++) {
    const { nx, nz } = touched[i] as Contact;
    const against = heading.x * nx + heading.z * nz;
    if (against < into) [into, side.x, side.z] = [against, nz, -nx];
  }
  const isBent = bend(wished, count);
  if (isBent && exact.length(wished.x, wished.z) < speed * 0.6) roundCorner(me, wished, heading, side, speed, floor);
}

/** Metres to the side at which one looks for a way past a corner. */
const PROBES = [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.44];

/** Whoever only just runs into the end of a shelf, or misses a door by a hand, is led round it. `side` runs along what stops one. */
function roundCorner(me: Point, wished: Point, heading: Point, side: Point, speed: number, floor: Floor): void {
  const passes = (far: number) => {
    const [x, z] = [me.x + side.x * far, me.z + side.z * far];
    return isFree(floor, x + heading.x * 0.12, z + heading.z * 0.12, RADIUS - 0.005);
  };
  let sign = 0;
  let need = 0;
  for (const far of PROBES) {
    const [there, here] = [passes(far), passes(-far)];
    if (!there && !here) {
      need = far;
      continue;
    }
    if (there && here) return;
    sign = there ? 1 : -1;
    // Exactly, or the speed would change in jerks.
    let [least, most] = [need, far];
    for (let i = 0; i < 4; i++) {
      const middle = (least + most) / 2;
      if (passes(middle * sign)) most = middle;
      else least = middle;
    }
    need = most;
    break;
  }
  if (sign === 0 || !isFree(floor, me.x + side.x * sign * 0.03, me.z + side.z * sign * 0.03, RADIUS - 0.006)) return;
  // Not against the way one leans: whoever starts along a shelf from its end wants to go along it.
  const lean = (heading.x * side.x + heading.z * side.z) * sign;
  const help = speed * 0.7 * (1 - exact.square(need / 0.52)) * (1 - smooth(0.04, 0.2, -lean));
  const has = (wished.x * side.x + wished.z * side.z) * sign;
  if (has >= help) return;
  wished.x += side.x * sign * (help - Math.max(0, has));
  wished.z += side.z * sign * (help - Math.max(0, has));
}

/**
 * Nearer than this one does not get to the middle of somebody; after pressing for a while a little nearer, but no face is
 * before the eye even then. And `through` two who do not move at all one gets in the end: nobody can lock one in.
 */
const CLOSE = { usual: 0.46, pressed: 0.36, through: 0.24 };
/** How many metres per second one still goes towards somebody for each metre that is left. */
const BRAKES = 14;

/** People give way like people: one gets slower against them, and past them at the side. */
function passPeople(me: Walker, wished: Point, people: readonly Someone[]): void {
  for (const { x, z, radius } of people) {
    const [dx, dz] = [me.x - x, me.z - z];
    const far = Math.sqrt(dx * dx + dz * dz);
    const reach = RADIUS + radius;
    if (far >= reach || far < 1e-6) continue;
    const [nx, nz] = [dx / far, dz / far];
    const into = -(wished.x * nx + wished.z * nz);
    if (into <= 0) continue;
    const least = leastTo(radius, me.pressed);
    const deep = Math.min(1, (reach - far) / (reach - least));
    const lost = into * deep;
    // To the side on which one passes already; when straight ahead, to one's own right like everybody in the shop.
    const cross = wished.x * nz - wished.z * nx;
    const sign = cross >= -0.02 * into ? 1 : -1;
    const round = Math.min(lost * 0.8, exact.length(wished.x, wished.z));
    wished.x += nx * lost + nz * sign * round;
    wished.z += nz * lost - nx * sign * round;
  }
}

function leastTo(radius: number, pressed: number): number {
  const { usual, pressed: closer, through } = CLOSE;
  return Math.min(RADIUS + radius - 0.06, usual + (closer - usual) * smooth(0.4, 1.1, pressed) + (through - closer) * smooth(1.5, 2, pressed));
}

/** Who walks fast does not end up in the middle of somebody for it. Past them one stays as fast as one is. */
function stopBefore(me: Walker, speed: Point, people: readonly Someone[]): void {
  for (const { x, z, radius } of people) {
    const [dx, dz] = [me.x - x, me.z - z];
    const far = Math.max(1e-6, Math.sqrt(dx * dx + dz * dz));
    const [nx, nz] = [dx / far, dz / far];
    const over = -(speed.x * nx + speed.z * nz) - Math.max(0, far - leastTo(radius, me.pressed)) * BRAKES;
    if (over <= 0) continue;
    speed.x += nx * over;
    speed.z += nz * over;
  }
}

/** Metres per second with which one is moved off something that arrived where one stands. */
const MAKING_ROOM = 2.2;

/** True while on the way out of something. */
function getOut(me: Walker, dt: number, floor: Floor): boolean {
  if (!me.out) {
    if (isFree(floor, me.x, me.z, RADIUS - 0.012)) return false;
    me.out = nearestFree(floor, me);
    if (!me.out) return false;
  }
  const [dx, dz] = [me.out.x - me.x, me.out.z - me.z];
  const far = exact.length(dx, dz);
  const step = Math.min(far, MAKING_ROOM * dt);
  if (far > 1e-6) {
    me.x += (dx / far) * step;
    me.z += (dz / far) * step;
  }
  me.moved = step;
  [me.vx, me.vz] = [0, 0];
  if (step >= far - 1e-6) me.out = null;
  return true;
}
