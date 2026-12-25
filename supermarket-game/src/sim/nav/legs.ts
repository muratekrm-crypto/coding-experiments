/**
 * What legs can do: start and stop within a step or two, turn no faster than a person, walk only where the feet
 * point. Whatever the others decide, this never moves anybody into a wall, a shelf or another person.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { turnBetween } from '../../shared/heading';
import { awayFromWalls, footOf, roomAt, roomNear, type Floor } from './floor';
import { closest, DT, face, type Mover } from './mover';

/** Metres per second squared. */
const SPEED_UP = 1.8;
const SLOW_DOWN = 2.6;
/** Radians per second, and per second squared. */
const TURN_STANDING = 3.6;
const TURN_WALKING = 2.4;
const TURN_UP = 18;
/** How much of it one turns while taking small steps. */
const SMALL_STEPS = 0.8;
/** Metres per second of the small steps that go in any direction, and of the longer ones to the side with which a line closes up. */
export const SHUFFLE = 0.45;
export const CLOSE_UP = 0.75;
export const SQUEEZE = 0.6;
/** The same for quick steps out from under a shelf. */
const CLIMB = 0.9;
/** Radians the shoulders are turned while squeezing. */
const SIDEWAYS = 1.05;
/** Metres a pram may press into somebody while one of the two turns. */
const PRESSES = 0.03;
/** Metres per tick one steps away from somebody to be able to turn. */
const AWAY = 0.03;
/** Metres apart from which on two cannot touch. */
const REACH = 1.6;
/** Beyond this angle one turns on the spot before walking on. */
const PIVOT = 0.95;

/** Walks in the direction gx, gz at up to `go`. */
export function walk(me: Mover, floor: Floor): void {
  const { walk: legs, body } = me;
  if (!legs || !body) return;
  const squeezes = (me.tight !== -1 || me.gap) && !me.wide;
  let speed = me.speed;
  let wanted = me.go;
  const target = me.go > 0.02 ? exact.atan2(me.gx, me.gz) : me.want > 0.02 ? exact.atan2(me.dx, me.dz) : me.course;
  // After small steps the way of the feet and the way of the body are not the same.
  if (speed < 0.1) me.course = me.heading - legs.twist;
  let error = turnBetween(me.course, target);

  // In a crowd one steps to the side instead of turning there.
  const isBesideTheWay = me.gx * me.dx + me.gz * me.dz < 0.8;
  if (me.go > 0.02 && speed < 0.45 && isBesideTheWay && Math.abs(turnBetween(me.heading, target)) > 0.6) {
    sidestep(me, floor, squeezes);
    return;
  }
  const isPivot = Math.abs(error) > (body.gait === 'turn' ? PIVOT * 0.5 : PIVOT) && speed < 0.35;
  if (isPivot) wanted = 0;
  else wanted *= Math.max(0.25, exact.cos(Math.min(1.4, Math.max(0, Math.abs(error) - 0.25))));
  if (squeezes) wanted = Math.min(wanted, SQUEEZE);
  speed = wanted > speed ? Math.min(wanted, speed + SPEED_UP * DT) : Math.max(wanted, speed - SLOW_DOWN * DT);

  // Somebody who has to wait does not turn about with every thought.
  if (me.go <= 0.02 && speed < 0.05 && Math.abs(error) < 0.5) error = 0;
  const fastest = speed < 0.3 ? TURN_STANDING : TURN_STANDING + (TURN_WALKING - TURN_STANDING) * Math.min(1, (speed - 0.3) / 0.9);
  spin(legs, error, fastest);
  const before = me.course;
  me.course += legs.spin * DT;

  const twist = squeezes && speed > 0.05 ? SIDEWAYS * (me.tightSide || 1) : 0;
  legs.twist += Math.max(-0.28, Math.min(0.28, twist - legs.twist));
  if (Math.abs(legs.twist) < 0.01) legs.twist = 0;
  // The feet follow the way at once, the body after a small step to the side takes a moment.
  const behind = turnBetween(me.heading, me.course + legs.twist);
  turnBody(me, legs, me.heading + Math.max(-0.34, Math.min(0.34, behind)), floor);

  const middle = (before + me.course) / 2;
  const apart = stepApart(me);
  const moved = move(me, exact.sin(middle) * speed * DT + apart.x, exact.cos(middle) * speed * DT + apart.z, floor);
  me.speed = moved / DT;
  if (Math.abs(legs.twist) > 0.25) body.gait = 'squeeze';
  else if (Math.abs(behind) > 0.34 && me.speed > 0.03) body.gait = 'shuffle';
  else if (me.speed > 0.03 || wanted > 0.03) body.gait = 'walk';
  else body.gait = Math.abs(legs.spin) > 0.15 ? 'turn' : 'stand';
}

/** Takes small steps to a place close by, facing `heading`. True when it stands there, or nearly. */
export function shuffle(
  me: Mover, x: number, z: number, heading: number | null, floor: Floor, nearly = 0.05, most = SHUFFLE,
): boolean {
  const { walk: legs, body } = me;
  if (!legs || !body) return true;
  const dx = x - me.x;
  const dz = z - me.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  // A little beside the place is good enough for somebody who stands already.
  const rests = distance < (me.speed > 0.02 ? 0.015 : nearly);
  const fast = rests ? 0 : Math.min(most, Math.sqrt(2 * 0.8 * distance), distance / DT);
  let vx = distance < 1e-6 ? 0 : (dx / distance) * fast;
  let vz = distance < 1e-6 ? 0 : (dz / distance) * fast;
  const part = shareOfChange(me, vx, vz, SLOW_DOWN * DT);
  vx = me.vx + (vx - me.vx) * part;
  vz = me.vz + (vz - me.vz) * part;

  legs.twist = 0;
  const error = heading === null ? 0 : turnBetween(me.heading, heading);
  spin(legs, Math.abs(error) < 0.04 && Math.abs(legs.spin) < 0.2 ? 0 : error, TURN_STANDING * SMALL_STEPS);
  turnBody(me, legs, me.heading + legs.spin * DT, floor);
  const apart = stepApart(me);
  const isMoving = Math.sqrt(vx * vx + vz * vz) > 0.005 || apart.x !== 0 || apart.z !== 0;
  const moved = isMoving ? move(me, vx * DT + apart.x, vz * DT + apart.z, floor) / DT : 0;
  me.speed = moved < 0.005 ? 0 : moved;
  me.course = me.speed > 0.03 ? exact.atan2(me.vx, me.vz) : me.heading;
  body.gait = me.speed > 0.03 ? 'shuffle' : Math.abs(legs.spin) > 0.15 ? 'turn' : 'stand';
  return rests && me.speed < 0.03 && Math.abs(error) < 0.12;
}

/** A few slow steps in the direction gx, gz, while looking where one wants to go, or with the shoulders turned. */
function sidestep(me: Mover, floor: Floor, squeezes: boolean): void {
  const { walk: legs, body } = me;
  if (!legs || !body) return;
  const fast = Math.min(me.go, SHUFFLE);
  const part = shareOfChange(me, me.gx * fast, me.gz * fast, SPEED_UP * DT);
  const vx = me.vx + (me.gx * fast - me.vx) * part;
  const vz = me.vz + (me.gz * fast - me.vz) * part;
  const twist = squeezes ? SIDEWAYS * (me.tightSide || 1) : 0;
  const error = turnBetween(me.heading, exact.atan2(me.dx, me.dz) + twist);
  spin(legs, Math.abs(error) < 0.3 ? 0 : error, TURN_WALKING);
  turnBody(me, legs, me.heading + legs.spin * DT, floor);
  // Goes on from here with the shoulders as they are.
  legs.twist = squeezes ? Math.max(-SIDEWAYS, Math.min(SIDEWAYS, turnBetween(exact.atan2(me.dx, me.dz), me.heading))) : 0;
  me.speed = move(me, vx * DT, vz * DT, floor) / DT;
  me.course = me.speed > 0.03 ? exact.atan2(me.vx, me.vz) : me.heading;
  body.gait = me.speed > 0.03 ? 'shuffle' : Math.abs(legs.spin) > 0.15 ? 'turn' : 'stand';
}

/**
 * Quick small steps out of a place where nobody can walk, past people but over everything else, and `isThrough` people,
 * too. True when it is there, or as good as there on the way to a further place.
 */
export function climb(me: Mover, x: number, z: number, isLast: boolean, floor: Floor, isThrough = false): boolean {
  const { walk: legs, body } = me;
  if (!legs || !body) return true;
  const dx = x - me.x;
  const dz = z - me.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance < (isLast ? 0.03 : 0.15)) return true;
  const fast = Math.min(CLIMB, distance / DT, isLast ? Math.sqrt(0.01 + 2 * SLOW_DOWN * distance) : CLIMB);
  const part = shareOfChange(me, (dx / distance) * fast, (dz / distance) * fast, SLOW_DOWN * DT);
  const vx = me.vx + ((dx / distance) * fast - me.vx) * part;
  const vz = me.vz + ((dz / distance) * fast - me.vz) * part;
  legs.twist = 0;
  // For a step or two one does not turn round.
  spin(legs, distance < 0.5 && isLast ? 0 : turnBetween(me.heading, exact.atan2(dx, dz)), TURN_STANDING * SMALL_STEPS);
  turnBody(me, legs, me.heading + legs.spin * DT, floor);
  const { wall, near } = me;
  me.wall = -Infinity;
  if (isThrough) me.near = [];
  me.speed = move(me, vx * DT, vz * DT, floor) / DT;
  me.wall = wall;
  me.near = near;
  me.course = me.speed > 0.03 ? exact.atan2(me.vx, me.vz) : me.heading;
  body.gait = me.speed <= 0.03 ? 'stand' : Math.abs(turnBetween(me.heading, me.course)) < 0.35 ? 'walk' : 'shuffle';
  return false;
}

/** How much of the way to another speed and direction one gets if they change by `most` at once. */
function shareOfChange(me: Mover, vx: number, vz: number, most: number): number {
  const change = exact.length(vx - me.vx, vz - me.vz);
  return change > most ? most / change : 1;
}

/** Turns the body, unless that would press the end of a pram into somebody: then it first takes a small step away. */
function turnBody(me: Mover, legs: { spin: number }, heading: number, floor: Floor): void {
  const before = me.heading;
  face(me, heading);
  for (const it of me.near) {
    if (!me.wide && !it.wide) continue;
    const distance = exact.length(it.x - me.x, it.z - me.z);
    if (distance > me.radius + it.radius) continue;
    const least = closest(me, it);
    if (least - distance < PRESSES) continue;
    face(me, before);
    if (least <= closest(me, it)) {
      face(me, heading);
      continue;
    }
    if (me.blocker < 0) me.blocker = it.id;
    legs.spin = 0;
    const { vx, vz } = me;
    move(me, ((me.x - it.x) / distance) * AWAY, ((me.z - it.z) / distance) * AWAY, floor);
    [me.vx, me.vz] = [vx, vz];
    return;
  }
}

/** Turns towards `error` radians from here, gently at both ends. */
function spin(legs: { spin: number }, error: number, fastest: number): void {
  // As fast as it can still stop in time.
  const wanted = Math.sign(error) * Math.min(fastest, Math.abs(error) / 0.22, Math.sqrt(2 * TURN_UP * 0.6 * Math.abs(error)));
  legs.spin += Math.max(-TURN_UP * DT, Math.min(TURN_UP * DT, wanted - legs.spin));
  if (Math.abs(legs.spin) < 0.002) legs.spin = 0;
}

const push = { x: 0, z: 0 };

/** Two who stand shoulder to shoulder touch when they turn. Then each gives way a little: metres to go in this tick. */
function stepApart(me: Mover): Readonly<Point> {
  push.x = 0;
  push.z = 0;
  for (const it of me.near) {
    const x = me.x - it.x;
    const z = me.z - it.z;
    const square = x * x + z * z;
    if (square > REACH * REACH) continue;
    const distance = Math.max(1e-6, Math.sqrt(square));
    const touch = closest(me, it) - distance - 0.01;
    if (touch <= 0) continue;
    const step = Math.min(0.04, touch / 2) / distance;
    push.x += x * step;
    push.z += z * step;
  }
  return push;
}

/** Moves as far as there is room and returns how far that was. Along an obstacle it slides. */
function move(me: Mover, dx: number, dz: number, floor: Floor): number {
  let x = dx;
  let z = dz;
  let hit = -1;
  const { near } = me;
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < near.length; i++) {
      const it = near[i] as Mover;
      const ox = it.x - me.x;
      const oz = it.z - me.z;
      const square = ox * ox + oz * oz;
      if (square > REACH * REACH) continue;
      const least = closest(me, it);
      const next = (ox - x) * (ox - x) + (oz - z) * (oz - z);
      if (next >= least * least || next >= square) continue;
      // Takes away the part of the step that leads towards the other.
      const distance = Math.max(1e-6, Math.sqrt(square));
      const ux = ox / distance;
      const uz = oz / distance;
      const tooFar = x * ux + z * uz - Math.max(0, distance - least);
      if (tooFar <= 0) continue;
      hit = it.id;
      x -= ux * tooFar;
      z -= uz * tooFar;
    }
    if (roomNear(floor, me.x + x, me.z + z) > me.wall + 0.3) continue;
    const least = Math.min(me.wall, roomAt(floor, me.x, me.z));
    const room = roomAt(floor, me.x + x, me.z + z);
    if (room < least - 1e-6) {
      const away = awayFromWalls(floor, me.x + x, me.z + z);
      // Room ends at once at the edge of the world, but nobody is thrown back further than they came.
      const back = Math.min(least - room, 2 * Math.sqrt(x * x + z * z));
      x += away.x * back;
      z += away.z * back;
      if (roomAt(floor, me.x + x, me.z + z) < least - 0.004) {
        x = 0;
        z = 0;
      }
    }
  }
  if (isBlocked(me, x, z) || leavesFloor(me, me.x + x, me.z + z, floor)) {
    x = 0;
    z = 0;
  }
  me.x += x;
  me.z += z;
  me.vx = x / DT;
  me.vz = z / DT;
  const far = Math.sqrt(x * x + z * z);
  // Who steps aside for somebody, and finds a wall there, is held up by them.
  if (me.blocker < 0 && far < 0.4 * Math.sqrt(dx * dx + dz * dz)) me.blocker = hit >= 0 ? hit : me.evades;
  return far;
}

/**
 * Legs could squeeze into a gap through which no way leads, between a door and a shelf perhaps, and what is behind it may
 * be shut in. Nobody goes further than to where they still have a foot on the floor that is there for them.
 */
function leavesFloor({ ways, foot, wall }: Mover, x: number, z: number, floor: Floor): boolean {
  return ways !== null && foot >= 0 && wall > 0 && footOf(floor, ways, { x, z }, wall) < 0;
}

function isBlocked(me: Mover, x: number, z: number): boolean {
  const { near } = me;
  for (let i = 0; i < near.length; i++) {
    const it = near[i] as Mover;
    const ox = it.x - me.x;
    const oz = it.z - me.z;
    const square = ox * ox + oz * oz;
    if (square > REACH * REACH) continue;
    const least = closest(me, it) - 0.005;
    const next = (ox - x) * (ox - x) + (oz - z) * (oz - z);
    if (next < least * least && next < square) return true;
  }
  return false;
}
