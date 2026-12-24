/**
 * Across a line at a till: whoever comes towards it with a way that leads through is seen, somebody takes a step
 * back in time, and the way leads through the middle of the gap. The first two stay where they are.
 */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Queue, Walk } from '../state/walking';
import type { Mover } from './mover';
import { onRoute } from './plan';
import type { Scene } from './scene';

/** Metres before the line at which one is seen, and ticks for which the gap stays. */
const SEES = 1.8;
const OPENS = 15;
/** Metres one stays away as long as the gap is too small. */
const WAITS = 0.55;
/** Metres less than one's width that are enough with the shoulders turned. */
const TURNED = 0.1;

/**
 * If the way of `me` leads across a line within the next metres, it is led through a gap. Gives how fast one can go
 * towards it, or null if there is no line.
 */
export function crossLine({ walking, byId, tick }: Scene, me: Mover): number | null {
  if (me.wide) return null;
  for (const key in walking.queues) {
    const { line } = walking.queues[key] as Queue;
    if (line.length < 3) continue;
    if (!line.some(({ id }) => isNear(byId.get(id) as Mover, me))) continue;
    const people = line.map(({ id }) => byId.get(id) as Mover);
    const cut = whereCut(me.walk as Walk, people);
    if (!cut) continue;
    const place = Math.max(2, cut.place);
    const [before, behind] = [people[place - 1] as Mover, people[place] as Mover];
    const one = line[place] as Queue['line'][number];
    one.opens = Math.max(one.opens, tick + OPENS);

    // Both may still be on the way to where they are going to stand.
    const [a, b] = [before.walk?.post ?? before, behind.walk?.post ?? behind];
    const apart = Math.max(1e-6, exact.length(b.x - a.x, b.z - a.z));
    const on = onRoute((me.walk as Walk).route, cut.at);
    // Where the way leads through anyway if there is room, else in the middle.
    const [least, most] = [before.radius + me.radius, apart - behind.radius - me.radius];
    const here = ((on.x - a.x) * (b.x - a.x) + (on.z - a.z) * (b.z - a.z)) / apart;
    const part = (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, here))) / apart;
    me.crosses = behind;
    me.shiftAt = cut.at;
    me.shiftX = a.x + (b.x - a.x) * part - on.x;
    me.shiftZ = a.z + (b.z - a.z) * part - on.z;
    const free = exact.length(behind.x - before.x, behind.z - before.z) - before.radius - behind.radius;
    const far = exact.length(on.x + me.shiftX - me.x, on.z + me.shiftZ - me.z);
    if (free >= 2 * me.radius - TURNED || far < WAITS - 0.15) return Infinity;
    const fast = far <= WAITS + 0.02 ? 0 : Math.sqrt(2 * (far - WAITS));
    if (fast < 0.9) me.waitsTurnOf = behind;
    return fast;
  }
  return null;
}

function isNear(it: Mover, me: Mover): boolean {
  return exact.square(it.x - me.x) + exact.square(it.z - me.z) <= exact.square(SEES + 0.5);
}

/** Between which two of the line the route leads through (`place` is the one behind), and after how many points of it. */
function whereCut({ route, at }: Walk, people: Mover[]): { place: number; at: number } | null {
  const last = route.length / 2 - 1;
  for (let i = Math.floor(at); i < Math.min(last, at + SEES * 4); i++) {
    const [a, b] = [onRoute(route, i), onRoute(route, i + 1)];
    for (let place = 1; place < people.length; place++) {
      const part = cutAt(a, b, people[place - 1] as Mover, people[place] as Mover);
      if (part !== null && i + part > at) return { place, at: i + part };
    }
  }
  return null;
}

/** Where on the way from a to b the straight line from c to d is crossed, 0 to 1, or null. */
function cutAt(a: Point, b: Point, c: Point, d: Point): number | null {
  const [rx, rz] = [b.x - a.x, b.z - a.z];
  const [sx, sz] = [d.x - c.x, d.z - c.z];
  const across = rx * sz - rz * sx;
  if (Math.abs(across) < 1e-9) return null;
  const part = ((c.x - a.x) * sz - (c.z - a.z) * sx) / across;
  const other = ((c.x - a.x) * rz - (c.z - a.z) * rx) / across;
  return part >= 0 && part <= 1 && other >= 0 && other <= 1 ? part : null;
}
