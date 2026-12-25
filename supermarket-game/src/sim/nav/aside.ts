/** Making way: standing people step closer to their shelf, and where only one fits through, the other goes back. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import { roomNear, type Floor } from './floor';
import { pointOf } from './grid';
import { abreast, spaceOf, type Mover } from './mover';
import { addPerson, crowdFor, onRoute } from './plan';
import { drawRoute, freeTowards } from './route';
import type { Scene } from './scene';
import { METRE, findNearest, type Way } from './search';

/** Metres away at which somebody who wants to pass is noticed. */
const NOTICES = 1.7;
/** Most metres somebody steps aside without giving up the place. */
const STEP_ASIDE = 0.35;
/** Metres of the other's way that have to be free. */
const CLEARS = 3.5;
/** Metres between two circles when a usual distance was not enough. */
const MORE = 0.3;
/** Most metres one goes back for somebody on foot and for wheels; in a narrow aisle a metre counts double. */
const GOES_BACK = { slim: 7, wide: 14 };
/** Ticks after which one goes on, whatever became of the other, and ticks one tries to get aside: alone, and in a file. */
const ALONE = { until: 20, patience: 14 };
/** Ticks for a quarter of a metre, on the way back in front of wheels. */
const PER_POINT = 1.5;
const IN_FILE = { until: 80, patience: 30 };
/** Ticks without getting on after which the other one is not let go first any more. */
const NO_USE = 12;
/** Ticks for which somebody one made way for goes first. */
const GOES_FIRST = 60;
/** Most people who go back together. */
const FILE = 7;

/** How far somebody who stands should step to let the others by, for all who want to pass now. */
export function makeRoom(me: Mover, post: Point, floor: Floor): Point {
  const push = { x: 0, z: 0 };
  if (me.still) return push;
  let most = 0;
  for (const it of me.near) {
    if (!it.going || it.want < 0.05) continue;
    const x = post.x - it.x;
    const z = post.z - it.z;
    if (x * x + z * z > NOTICES * NOTICES || x * it.dx + z * it.dz < -0.35) continue;
    // The side on which I stand, seen from the one who comes.
    const right = { x: -it.dz, z: it.dx };
    const rooms = [freeTowards(floor, post, right, 1), freeTowards(floor, post, right, -1)] as const;
    const sign = rooms[0] < rooms[1] ? 1 : -1;
    // Only somebody who is in the way: not across the other side of a wide aisle.
    if (Math.abs(x * right.x + z * right.z) > me.radius + it.radius + 0.5) continue;
    const missing = it.wall + abreast(it, me, it.dx, it.dz) + it.air + me.air - Math.max(...rooms);
    if (missing <= most) continue;
    most = Math.min(missing, STEP_ASIDE, Math.max(0, Math.min(...rooms) - me.wall - 0.02));
    push.x = right.x * sign * most;
    push.z = right.z * sign * most;
  }
  return push;
}

/**
 * Half a step away from those who are so close that elbows and baskets touch, for somebody who stands and has room to do
 * it. Two who stand do half of it each.
 */
export function giveRoom(me: Mover, post: Point, floor: Floor): Point {
  const push = { x: 0, z: 0 };
  if (me.still) return push;
  for (const it of me.near) {
    const x = post.x - it.x;
    const z = post.z - it.z;
    const far = Math.max(1e-6, exact.length(x, z));
    if (far > NOTICES) continue;
    const missing = spaceOf(it, x / far, z / far) + spaceOf(me, -x / far, -z / far) - far;
    if (missing <= 0.02) continue;
    const part = (it.still ? 1 : 0.5) * missing / far;
    push.x += x * part;
    push.z += z * part;
  }
  const far = exact.length(push.x, push.z);
  if (far === 0) return push;
  const most = Math.min(1, STEP_ASIDE / far);
  for (const part of [most, most * 0.6, most * 0.3]) {
    if (roomNear(floor, post.x + push.x * part, post.z + push.z * part) >= me.wall) return { x: push.x * part, z: push.z * part };
  }
  return { x: 0, z: 0 };
}

/** Sends `me` out of the way of `other`. False if there is nowhere to go, and then the other one has to give way. */
export function goAside(scene: Scene, me: Mover, other: Mover): boolean {
  const way = wayAside(scene, me, other);
  if (way) takeAside(scene, me, other, way);
  return way !== null;
}

/**
 * The way for `me` to the nearest place that is not on the route of `other`, or null if there is none. Those of a
 * file go back as well, so they are not in the way; `ends` are the places they have chosen.
 */
export function wayAside(scene: Scene, me: Mover, other: Mover, file: Mover[] = [], ends: Point[] = []): Way | null {
  const { movers } = scene;
  const { walk, ways, foot } = me;
  if (!walk || !ways || foot < 0 || me.still || me.inLine >= 0) return null;

  const most = me.wide || other.wide ? GOES_BACK.wide : GOES_BACK.slim;
  const danger: Point[] = [{ x: other.x, z: other.z }];
  if (other.walk && other.walk.route.length > 0) {
    for (let far = 0; far <= CLEARS; far += 0.25) danger.push(onRoute(other.walk.route, other.walk.at + far * 4));
  } else {
    for (let far = 0.25; far <= CLEARS / 2; far += 0.25) danger.push({ x: other.x + other.dx * far, z: other.z + other.dz * far });
  }
  const others = file.length > 0 ? movers.filter((it) => !file.includes(it)) : movers;
  const standing = others.filter((it) => it !== me && it !== other && exact.length(it.x - me.x, it.z - me.z) < most + 1);
  const crowd = crowdFor(others, me, true);
  // Not through the one who wants to pass.
  addPerson(crowd, other, me.radius + other.radius + 0.06, most * METRE);
  const search = (apart: number) => findNearest(
    ways,
    foot,
    most * METRE,
    (node) => {
      const { x, z } = pointOf(node);
      if (danger.some((point) => exact.square(point.x - x) + exact.square(point.z - z) < apart * apart)) return false;
      if (ends.some((end) => exact.square(end.x - x) + exact.square(end.z - z) < apart * apart)) return false;
      return standing.every((it) => {
        const least = me.radius + it.radius;
        const post = it.walk?.post ?? it;
        return exact.square(it.x - x) + exact.square(it.z - z) >= least * least && exact.square(post.x - x) + exact.square(post.z - z) >= least * least;
      });
    },
    crowd,
  );
  // Whoever asks for more room than that does not get past where one stands now.
  const way = search(me.radius + other.radius + 0.06);
  return way && way.nodes.length < 2 ? search(me.radius + other.radius + MORE) : way;
}

/** Somebody and the way they go back. */
export interface Step {
  who: Mover;
  way: Way;
}

/** The same for somebody who has others behind: all of them go back, whoever is furthest out first. */
export function fileAside(scene: Scene, me: Mover, other: Mover): Step[] | null {
  const file = [me];
  const canMove = (it: Mover) => it.walk !== null && it.inLine < 0 && !it.still;
  const free = scene.movers.filter((it) => it !== other && canMove(it));
  for (let i = 0; i < file.length; i++) {
    const who = file[i] as Mover;
    const way = wayAside(scene, who, other, free);
    if (!way) return null;
    for (const it of free) {
      if (file.includes(it)) continue;
      const least = exact.square(it.radius + who.radius - 0.05);
      if (way.nodes.some((node) => exact.square(pointOf(node).x - it.x) + exact.square(pointOf(node).z - it.z) < least)) file.push(it);
    }
    if (file.length > FILE) return null;
  }
  const farthest = (it: Mover) => exact.length(it.x - other.x, it.z - other.z);
  const steps: Step[] = [];
  const ends: Point[] = [];
  for (const who of file.toSorted((a, b) => farthest(b) - farthest(a))) {
    const way = wayAside(scene, who, other, file, ends);
    if (!way) return null;
    steps.push({ who, way });
    ends.push(pointOf(way.nodes.at(-1) as number));
  }
  return steps;
}

export function takeAside({ floor, tick }: Scene, me: Mover, other: Mover, way: Way, isFile = false): void {
  const { walk, ways } = me;
  if (!walk || !ways) return;
  const end = pointOf(way.nodes[way.nodes.length - 1] as number);
  walk.route = drawRoute(floor, ways, me.radius, way, { x: me.x, z: me.z }, end);
  walk.at = 0;
  walk.trouble.left = 1e6;
  walk.trouble.since = tick;
  const { until, patience } = isFile ? IN_FILE : ALONE;
  // Before wheels one has to leave the whole aisle, and would turn back half way.
  const takes = me.wide || other.wide ? (walk.route.length / 2 - 1) * PER_POINT : 0;
  walk.aside = { for: other.id, until: tick + until + Math.round(takes), patience, x: me.x, z: me.z };
  walk.lets = { to: other.id, until: tick + GOES_FIRST };
}

/** Whether the way is free again for somebody who stepped aside. */
export function isPast({ byId, tick }: Scene, me: Mover): boolean {
  const aside = me.walk?.aside;
  if (!aside || tick >= aside.until) return true;
  const other = byId.get(aside.for);
  if (!other || (other.walk && (!other.going || other.walk.aside))) return true;
  // Stepped aside, and it was no use.
  if (other.walk && me.walk?.route.length === 0 && other.speed < 0.05 && tick - other.walk.trouble.since > NO_USE) return true;
  const apart = exact.square(me.radius + other.radius + 0.1);
  if (exact.square(other.x - aside.x) + exact.square(other.z - aside.z) < apart) return false;
  // The player goes where they like.
  if (!other.walk) return (aside.x - other.x) * other.vx + (aside.z - other.z) * other.vz <= 0;
  const { route, at } = other.walk;
  for (let ahead = 0; ahead <= CLEARS * METRE; ahead++) {
    const point = onRoute(route, at + ahead);
    if (exact.square(point.x - aside.x) + exact.square(point.z - aside.z) < apart) return false;
  }
  return true;
}
