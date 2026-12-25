/** Questions about walking, for minds, staff, tills and story. None of them changes anything. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Goal } from '../state/walking';
import type { Derived, WorldState } from '../types';
import { footOf, waysBetween, waysFor, type Walker } from './floor';
import { lineAt, onLine } from './line';
import { wallOf } from './mover';
import { findPlace } from './places';
import { METRE, findWay } from './search';

/** The state and what follows from it: a SimContext or a Sim. */
interface World {
  state: WorldState;
  derived: Derived;
}

/** How near to its point one stands at a till. The till itself is content with 0.46 m. */
const AT_TILL = 0.25;

/** Where the walker would stand for this goal if nobody else were there, or null if it cannot get there from `from`. */
export function placeFor({ state, derived }: World, walker: Walker, from: Point, goal: Goal): Point | null {
  const floor = derived.walkFloor;
  if (goal.to === 'queue') {
    const line = state.shop.furniture[goal.piece] ? lineAt(state, floor, goal.piece) : null;
    return line && onLine(line, 0, 0);
  }
  const place = findPlace(state, floor, walker, from, goal, () => false);
  return typeof place === 'string' ? null : place.post;
}

/**
 * Seconds somebody needs to walk to a goal, from where they are unless `from` is given, with nobody in the way.
 * Infinity if no way leads there. Narrow aisles count as somewhat longer.
 */
export function walkingTime(world: World, id: number, goal: Goal, from?: Point): number {
  const body = world.state.bodies[id];
  if (!body) return Infinity;
  const start = from ?? body;
  const place = placeFor(world, body, start, goal);
  if (!place) return Infinity;
  const floor = world.derived.walkFloor;
  const ways = waysFor(floor, body);
  const [a, b] = [footOf(floor, ways, start, wallOf(body.radius)), footOf(floor, ways, place, wallOf(body.radius))];
  const way = a < 0 || b < 0 ? null : findWay(waysBetween(floor, body, ways, a, b), a, b);
  return way ? (way.paid.at(-1) as number) / METRE / body.pace : Infinity;
}

/** Whether somebody can get to a goal: prams and wheelchairs do not fit everywhere, shoppers stay out of the store. */
export function canGetTo(world: World, id: number, goal: Goal): boolean {
  return walkingTime(world, id, goal) < Infinity;
}

/**
 * Whoever stands at a till, or null: at its point `customer` (0), or next in line at its point `queue` (1). Those behind
 * close up as soon as the first one has another goal.
 */
export function standsAt({ state }: World, piece: number, place: 0 | 1): number | null {
  const one = state.walking.queues[piece]?.line[place];
  const post = one && state.walking.walks[one.id]?.post;
  const body = one && state.bodies[one.id];
  if (!post || !body || one.told > place) return null;
  return exact.length(post.x - body.x, post.z - body.z) < AT_TILL ? one.id : null;
}

/** Everybody in line at this till, from the front to the end. Who is still on the way there is not among them. */
export function lineOf({ state }: World, piece: number): number[] {
  return state.walking.queues[piece]?.line.map(({ id }) => id) ?? [];
}

/** True for somebody who has arrived where they were sent, also while they make way for a moment. */
export function hasArrived({ state }: World, id: number): boolean {
  const walk = state.walking.walks[id];
  return walk !== undefined && walk.there && walk.goal !== null;
}
