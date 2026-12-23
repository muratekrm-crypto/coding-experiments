/** For people who stand where a shelf arrives, or whom a new shelf has shut in. */
import { rooms, street } from '../../data/index';
import type { Point } from '../../shared/grid';
import type { Walk } from '../state/walking';
import { roomAt, waysFor, type Floor, type Ways } from './floor';
import { STEP, nodeAt, pointOf } from './grid';
import { climb } from './legs';
import type { Mover } from './mover';
import type { Scene } from './scene';
import { METRE, findNearest, stepOn } from './search';

/** Metres one can be away from the way to the street at most; a room is never larger. */
const FAR = 16;
/** Metres one goes straight out, whatever stands there. */
const STRAIGHT = 0.9;
/** Metres to the furniture with which one only stands too close. With less it is in one's chest. */
const CLOSE = 0.1;

/** The points from which one can get to the street. */
function mainPart(ways: Ways): number {
  const [z0, z1] = street.pavement;
  const { x } = rooms.get('shop');
  return ways.part[nodeAt((x[0] + x[1]) / 2, (z0 + z1) / 2)] as number;
}

/** True if this walker could not get to the street from here. */
export function isShutIn(floor: Floor, me: Mover): boolean {
  if (!me.body) return false;
  const ways = waysFor(floor, me.body);
  const start = stepOn(ways, me);
  return start < 0 || ways.part[start] !== mainPart(ways);
}

/**
 * Lets somebody out from under the furniture that arrived on them, or from the corner in which they are shut in. They
 * come out on foot: along a way that is only too narrow for them, else straight on, over what stands there. Who only
 * stands too close makes the step by itself. True if the place where they belong has changed.
 */
export function rescue(scene: Scene, me: Mover): boolean {
  const { floor, movers, c } = scene;
  if (!me.body || !me.walk) return false;
  const { walk } = me;
  const room = roomAt(floor, me.x, me.z);
  const isShut = isShutIn(floor, me);
  walk.out = null;
  if (!isShut && room >= me.wall) return false;

  const ways = waysFor(floor, me.body);
  const main = mainPart(ways);
  const suits = (node: number) => {
    const { x, z } = pointOf(node);
    return ways.part[node] === main && movers.every((it) => it === me || (it.x - x) ** 2 + (it.z - z) ** 2 > (me.radius + it.radius) ** 2);
  };
  const best = nearestTo(me, suits);
  if (best < 0) return false;
  const to = pointOf(best);
  const distance = Math.hypot(to.x - me.x, to.z - me.z);
  const isStep = !isShut && room >= CLOSE && distance < 0.5;
  if (isStep || distance <= STRAIGHT) {
    if (!isStep) walk.out = [to.x, to.z];
  } else {
    const slim = waysFor(floor, { radius: 0, role: 'staff' });
    const start = stepOn(slim, me, STRAIGHT);
    const way = start < 0 ? null : findNearest(slim, start, FAR * METRE, suits);
    // Nobody can get out of there, not even sideways.
    walk.out = way ? way.nodes.flatMap((node) => [pointOf(node).x, pointOf(node).z]) : [to.x, to.z];
  }
  const end = { x: walk.out?.at(-2) ?? to.x, z: walk.out?.at(-1) ?? to.z };
  if (walk.there) walk.post = { ...end, heading: walk.post?.heading ?? null };
  if (!walk.out) return true;
  walk.route = [];
  walk.aside = null;
  me.going = false;
  c.emit('walk.rescued', { id: me.id, from: { x: me.x, z: me.z } });
  return true;
}

/** The nearest point that suits, ring by ring, so that it ends soon in the usual case. −1 if there is none. */
function nearestTo({ x: mx, z: mz }: Point, suits: (node: number) => boolean): number {
  let best = -1;
  let nearest = Infinity;
  for (let ring = 0; ring * STEP <= FAR && ring * STEP < nearest + STEP; ring++) {
    for (let k = -ring; k <= ring; k++) {
      for (const [i, j] of ring === 0 ? [[0, 0]] : [[k, -ring], [k, ring], [-ring, k], [ring, k]]) {
        const node = nodeAt(mx + (i as number) * STEP, mz + (j as number) * STEP);
        if (node < 0) continue;
        const distance = Math.hypot(pointOf(node).x - mx, pointOf(node).z - mz);
        if (distance < nearest && suits(node)) [best, nearest] = [node, distance];
      }
    }
  }
  return best;
}

/** One more step on the way out. True when that was the last one. */
export function comeOut(me: Mover, floor: Floor): boolean {
  const walk = me.walk as Walk;
  const out = walk.out as number[];
  const isLast = out.length === 2;
  const [x, z] = out as [number, number];
  if (climb(me, x, z, isLast, floor)) out.splice(0, 2);
  if (out.length > 0) return false;
  walk.out = null;
  // Stays here, or looks for its way anew.
  walk.look = 0;
  if (walk.there) walk.post = { x: me.x, z: me.z, heading: walk.post?.heading ?? null };
  return true;
}
