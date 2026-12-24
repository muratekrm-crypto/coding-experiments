/** For people who stand where a shelf arrives, whom a new shelf has shut in, or who are off the floor for any other reason. */
import * as exact from '../../shared/exact';
import type { Walk } from '../state/walking';
import { COST, keep, roomAt, type Floor, type Ways } from './floor';
import { GROUND, POINTS, pointOf } from './grid';
import { climb } from './legs';
import type { Mover } from './mover';
import { crowdFor } from './plan';
import type { Scene } from './scene';
import { findNearest, stepOn } from './search';

/** Metres to the furniture with which one only stands too close. With less it is in one's chest. */
const CLOSE = 0.1;
/** Metres of the one step out from there. */
const ONE_STEP = 0.5;
/** Room to walls with which somebody fits between them on foot, and room to furniture with which it is a way and with which a tight one. */
const BETWEEN = { walls: 0.2, shelves: 0.24, tight: 0.1 };
/** What a metre costs on the way out: through a tight place, and over furniture. */
const PRICE = { tight: 3, over: 20 };
/** Metres to a wall behind which one looks for the first point of the way out. */
const BEGINS = [0.4, 1.5];
/** Metres that count as a step on the way out: to rock to and fro does not. */
const GETS_ON = 0.3;
/** Ticks without a step on the way out after which one looks for another one, and after which nobody else counts any more. */
const OTHER_WAY = 25;
const GOES_THROUGH = 60;

/** The way out leads anywhere but through walls: rather through a tight place than over furniture. */
function groundOut(floor: Floor): Ways {
  return keep(floor, 'way out', () => {
    const { bare, ground } = floor.grid;
    const cost = new Uint8Array(POINTS);
    const part = new Uint16Array(POINTS);
    for (let node = 0; node < POINTS; node++) {
      if (ground[node] === GROUND.none || (bare[node] as number) < BETWEEN.walls) continue;
      const room = floor.clear[node] as number;
      cost[node] = COST * (room >= BETWEEN.shelves ? 1 : room >= BETWEEN.tight ? PRICE.tight : PRICE.over);
      part[node] = 1;
    }
    return { need: 0, cost, part };
  });
}

/** Where it is allowed to come out: on its own floor, where nobody stands. */
function isFreeFor(movers: Mover[], me: Mover): (node: number) => boolean {
  const { cost } = me.ways as Ways;
  return (node) => {
    if (cost[node] === 0) return false;
    const { x, z } = pointOf(node);
    return movers.every((it) => it === me || exact.square(it.x - x) + exact.square(it.z - z) > exact.square(me.radius + it.radius));
  };
}

/** The way out as x, z, x, z, …: the shortest one there is to a point that suits. Null if there is none at all. */
function findWayOut({ floor, movers }: Scene, me: Mover, suits: (node: number) => boolean, isStuck: boolean): number[] | null {
  const ground = groundOut(floor);
  const start = BEGINS.reduce((found, reach) => (found < 0 ? stepOn(ground, me, reach) : found), -1);
  const way = start < 0 ? null : findNearest(ground, start, Infinity, suits, isStuck ? crowdFor(movers, me, true) : undefined);
  if (!way) return null;
  // The first point is where one stands already.
  const nodes = way.nodes.length > 1 ? way.nodes.slice(1) : way.nodes;
  return nodes.flatMap((node) => [pointOf(node).x, pointOf(node).z]);
}

/**
 * Lets somebody out from under the furniture that arrived on them, from the corner in which they are shut in, or from
 * wherever else there is no floor for them. They come out on foot: along a way that is only too narrow for them, else
 * straight on, over what stands there. Who only stands too close makes the step by itself. True if the place where they
 * belong has changed.
 */
export function rescue(scene: Scene, me: Mover): boolean {
  const { walk } = me;
  if (!walk || !me.ways) return false;
  const room = roomAt(scene.floor, me.x, me.z);
  if (me.foot >= 0 && room >= CLOSE) {
    walk.out = null;
    if (room >= me.wall) return false;
    const way = findWayOut(scene, me, isFreeFor(scene.movers, me), false);
    const end = way && { x: way.at(-2) as number, z: way.at(-1) as number };
    if (end && exact.length(end.x - me.x, end.z - me.z) < ONE_STEP) {
      if (walk.there) walk.post = { ...end, heading: walk.post?.heading ?? null };
      return true;
    }
  }
  return leadOut(scene, me, isFreeFor(scene.movers, me));
}

/** Sets out for the nearest point that suits, whatever stands in between. False if there is none. */
export function leadOut(scene: Scene, me: Mover, suits: (node: number) => boolean): boolean {
  const walk = me.walk as Walk;
  const out = findWayOut(scene, me, suits, walk.out !== null);
  if (!out) return false;
  const isNew = walk.out === null;
  if (isNew) Object.assign(walk.watch, { x: me.x, z: me.z, ticks: 0 });
  walk.out = out;
  if (walk.there) walk.post = { x: out.at(-2) as number, z: out.at(-1) as number, heading: walk.post?.heading ?? null };
  walk.route = [];
  walk.aside = null;
  walk.second = false;
  me.going = false;
  // Makes way for nobody from now on.
  me.still = true;
  if (isNew) scene.c.emit('walk.rescued', { id: me.id, from: { x: me.x, z: me.z } });
  return true;
}

/** Somebody else is in the way out. First there may be another one; then one goes through where they stand, all the rest of the way. */
export function keepComingOut(scene: Scene, me: Mover): void {
  const { watch, out } = me.walk as Walk;
  if (!out || !watch) return;
  const gotOn = exact.length(me.x - watch.x, me.z - watch.z) > GETS_ON;
  if (gotOn && watch.ticks <= GOES_THROUGH) Object.assign(watch, { x: me.x, z: me.z, ticks: 0 });
  else watch.ticks++;
  if (watch.ticks === OTHER_WAY) leadOut(scene, me, isFreeFor(scene.movers, me));
}

/** One more step on the way out. True when that was the last one. */
export function comeOut(me: Mover, floor: Floor): boolean {
  const walk = me.walk as Walk;
  const out = walk.out as number[];
  const [x, z] = out as [number, number];
  if (climb(me, x, z, out.length === 2, floor, walk.watch.ticks > GOES_THROUGH)) out.splice(0, 2);
  if (out.length > 0) return false;
  walk.out = null;
  walk.watch.ticks = 0;
  // Stays here, or looks for its way anew.
  if (walk.there) walk.post = { x: me.x, z: me.z, heading: walk.post?.heading ?? null };
  return true;
}
