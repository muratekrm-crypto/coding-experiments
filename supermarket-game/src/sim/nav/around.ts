/**
 * Round people who stand on the way. Routes keep to the right and know little of them, so whoever comes near looks
 * on which side there is room, and walks through the middle of that gap instead.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Walk } from '../state/walking';
import { awayFromWalls, roomNear, type Floor } from './floor';
import { abreast, airOf, type Mover } from './mover';
import { onRoute } from './plan';
import { freeTowards } from './route';

/** Metres of the way ahead on which one looks for them. */
const SEES = 2;
/** Metres of air people like to have between them, and metres to a wall beyond the least. */
const COMFORT = 0.12;
const SPARE = 0.015;
/** Metres one saves by turning the shoulders. */
const TURNED = 0.06;
/** Metres one keeps to the side the route is on, although there is more room on the other one, and more the further over it is. */
const KEEPS = 0.15;
const CROSSES = 0.5;
/** Points of the route beside somebody that lead straight past, and before and after which it comes back to where it was. */
const PAST = 2;
const BENDS = 5;

/** Finds the first one who stands in the way, and notes who it is, on which side there is room and how far beside the route. */
export function goRound(me: Mover, floor: Floor): void {
  const walk = me.walk as Walk;
  let nearest = Infinity;
  for (const it of me.near) {
    if (it.going && it.speed > 0.15) continue;
    const far = exact.length(it.x - me.x, it.z - me.z);
    if (far > SEES + me.radius + it.radius || far >= nearest) continue;
    if (passBy(me, walk, it, floor)) nearest = far;
  }
}

function passBy(me: Mover, walk: Walk, it: Mover, floor: Floor): boolean {
  const { route, at } = walk;
  const last = route.length / 2 - 1;
  const near = me.radius + it.radius;
  let closest = near * near;
  let there = -1;
  for (let i = Math.floor(at); i <= Math.min(last, at + SEES * 4); i++) {
    const { x, z } = onRoute(route, i);
    const square = exact.square(it.x - x) + exact.square(it.z - z);
    if (square >= closest) continue;
    closest = square;
    there = i;
  }
  if (there < 0) return false;
  // The way ends before one is past.
  const end = onRoute(route, last);
  if (last - there < 2 && exact.length(end.x - it.x, end.z - it.z) > near - 0.06) return false;

  const [a, b] = [onRoute(route, there - 1.5), onRoute(route, there + 1.5)];
  const length = exact.length(b.x - a.x, b.z - a.z);
  if (length < 0.1) return false;
  const [x, z] = [(b.x - a.x) / length, (b.z - a.z) / length];
  // Already past.
  const forwards = (it.x - me.x) * x + (it.z - me.z) * z;
  if (forwards < -0.1) return false;

  const right: Point = { x: -z, z: x };
  const on = onRoute(route, there);
  const beside = (on.x - it.x) * right.x + (on.z - it.z) * right.z;
  const least = abreast(me, it, x, z) - TURNED;
  const roomOn = (sign: 1 | -1) => narrowest(floor, it, right, sign, near + 0.6) - me.wall - SPARE;
  const rooms = { right: roomOn(1), left: roomOn(-1) };
  const wanted = near + Math.max(COMFORT, airOf(me, it));
  // Stays on the side where the route is, but only if one can get past there.
  // The player gives way with nothing: not with a coat either.
  const enough = it.id === 0 ? least + 2 * SPARE : least - SPARE;
  const isFree = { right: rooms.right > enough, left: rooms.left > enough };
  const prefers = isFree.right && isFree.left ? (beside >= 0 ? KEEPS : -KEEPS) + beside * CROSSES : 0;
  const isRight = Math.min(wanted, rooms.right) + prefers >= Math.min(wanted, rooms.left);
  const room = isRight ? rooms.right : rooms.left;
  me.round = it;
  me.side = isRight ? 1 : -1;
  me.roundTight = room < near + COMFORT;
  if (forwards < 1) [me.tx, me.tz] = [x, z];
  const shift = me.side * Math.max(least * 0.6, Math.min(wanted, room));
  // Near enough to that already.
  const isBeside = beside * me.side > Math.min(least, room) - 0.02;
  me.shiftAt = there;
  me.shiftX = isBeside ? 0 : right.x * (shift - beside);
  me.shiftZ = isBeside ? 0 : right.z * (shift - beside);
  return true;
}

/** The place on the route after `at` points, moved aside where somebody stands on it. */
export function besideThem(me: Mover, at: number, floor: Floor): Point {
  const { route } = me.walk as Walk;
  const { x, z } = onRoute(route, at);
  if (me.shiftX === 0 && me.shiftZ === 0) return { x, z };
  const far = Math.max(0, Math.abs(at - me.shiftAt) - PAST);
  // The end of the way stays where it is.
  const part = Math.max(0, 1 - far / BENDS) * Math.min(1, Math.max(0, route.length / 2 - 1 - at) / 4);
  if (part === 0) return { x, z };
  const moved = { x: x + me.shiftX * part, z: z + me.shiftZ * part };
  const missing = me.wall + SPARE - roomNear(floor, moved.x, moved.z);
  if (missing <= 0) return moved;
  const away = awayFromWalls(floor, moved.x, moved.z);
  return { x: moved.x + away.x * missing, z: moved.z + away.z * missing };
}

/** Whether the straight line there keeps clear of the shelves. */
export function isStraight(floor: Floor, me: Mover, to: Point, far: number): boolean {
  for (let on = 0.2; on < far; on += 0.15) {
    const part = on / far;
    if (roomNear(floor, me.x + (to.x - me.x) * part, me.z + (to.z - me.z) * part) < me.wall) return false;
  }
  return true;
}

/** The least free metres on one side of somebody: where a way bends round a corner that is not straight across. */
function narrowest(floor: Floor, from: Point, right: Point, sign: 1 | -1, most: number): number {
  let least = freeTowards(floor, from, right, sign, most, true);
  for (const turn of [-0.7, -0.35, 0.35, 0.7]) {
    const [cos, sin] = [exact.cos(turn), exact.sin(turn)];
    const side = { x: (right.x * cos - right.z * sin) * sign, z: (right.z * cos + right.x * sin) * sign };
    least = Math.min(least, freeTowards(floor, from, side, 1, most, true));
  }
  return least;
}
