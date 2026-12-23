/** For people who stand where a shelf arrives, or whom a new shelf has shut in. */
import { rooms, street } from '../../data/index';
import { nodeAt, pointOf } from './grid';
import { roomAt, waysFor, type Floor, type Ways } from './floor';
import type { Mover } from './mover';
import type { Scene } from './scene';
import { stepOn } from './search';

/** Metres one can be moved at most; a room is never larger. */
const FAR = 16;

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
 * Puts somebody beside the furniture that arrived on them, or outside of the corner in which they are shut in.
 * Who only stands too close makes the step on foot. True if the place where they belong has changed.
 */
export function rescue(scene: Scene, me: Mover): boolean {
  const { floor, movers, c } = scene;
  if (!me.body || !me.walk) return false;
  const room = roomAt(floor, me.x, me.z);
  const isShut = isShutIn(floor, me);
  if (!isShut && room >= me.wall) return false;

  const ways = waysFor(floor, me.body);
  const main = mainPart(ways);
  let best = -1;
  let nearest = Infinity;
  const reach = Math.ceil(FAR / 0.25);
  const { x: mx, z: mz } = me;
  // Ring by ring, so that it ends soon in the usual case.
  for (let ring = 0; ring <= reach && ring * 0.25 < nearest + 0.25; ring++) {
    for (let k = -ring; k <= ring; k++) {
      for (const [i, j] of ring === 0 ? [[0, 0]] : [[k, -ring], [k, ring], [-ring, k], [ring, k]]) {
        const node = nodeAt(mx + (i as number) * 0.25, mz + (j as number) * 0.25);
        if (node < 0 || ways.part[node] !== main) continue;
        const { x, z } = pointOf(node);
        const distance = Math.hypot(x - mx, z - mz);
        if (distance >= nearest) continue;
        const isFree = movers.every((it) => it === me || (it.x - x) ** 2 + (it.z - z) ** 2 > (me.radius + it.radius) ** 2);
        if (isFree) [best, nearest] = [node, distance];
      }
    }
  }
  if (best < 0) return false;
  const to = pointOf(best);
  if (!isShut && room >= 0 && nearest < 0.5) {
    if (me.walk.there) me.walk.post = { ...to, heading: me.walk.post?.heading ?? null };
    return true;
  }
  const from = { x: me.x, z: me.z };
  me.x = to.x;
  me.z = to.z;
  me.vx = 0;
  me.vz = 0;
  me.speed = 0;
  if (me.walk.there) me.walk.post = { ...to, heading: me.walk.post?.heading ?? null };
  me.walk.route = [];
  me.going = false;
  c.emit('walk.rescued', { id: me.id, from });
  return true;
}
