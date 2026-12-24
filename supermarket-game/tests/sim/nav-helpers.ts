/** What the tests of walking have in common. */
import type { StartCarton, StartPiece } from '../../src/data/types';
import { createSim } from '../../src/sim/kernel';
import type { Body } from '../../src/sim/state/people';
import type { Goal } from '../../src/sim/state/walking';
import { footOf, isOpenBetween, waysFor, type Floor } from '../../src/sim/nav/floor';
import { GROUND, nodeAt } from '../../src/sim/nav/grid';
import { wallOf } from '../../src/sim/nav/mover';
import type { Sim, SimEvent } from '../../src/sim/types';
import { bareShop } from '../../src/test/fullshop';
import { overlap } from './walk-lab';
import { must, withOutside } from './shop-helpers';

/** Shop and back room with the counter, and what else is asked for. Its first piece has the number 3. */
export function shopWith(furniture: StartPiece[] = [], cartons: StartCarton[] = [], bot = true): Sim {
  const shop = { ...bareShop, furniture: [...bareShop.furniture.slice(0, 2), ...furniture], cartons };
  return createSim({ seed: 1, bot, shop }, { systems: withOutside });
}

/** Two rows of shelves with an aisle of this width between them, from z −4.5 to −1.5. The left row ends at x 1. */
export function aisle(width: number): StartPiece[] {
  return [0.5, 1 + width + 0.5].flatMap((x) => [-2, -3, -4].map((z): StartPiece => ({ kind: 'low_aisle_shelf', x, z, rot: 1 })));
}

export function put(sim: Sim, x: number, z: number, body: Partial<Body> = {}): number {
  return must(sim, { type: 'body.place', body: { x, z, course: body.heading ?? 0, ...body } }).id;
}

export function send(sim: Sim, id: number, goal: Goal): void {
  must(sim, { type: 'body.walk', id, goal });
}

export const bodyOf = (sim: Sim, id: number): Body => sim.state.bodies[id]!;

/** Puts a shelf somewhere without asking whether it may stand there. */
export function drop(sim: Sim, piece: number, x: number, z: number): void {
  Object.assign(sim.state.shop.furniture[piece]!, { x, z });
  // Any purchase tells the world that the layout has changed. The first lamp hangs elsewhere already.
  const lamps = Object.values(sim.state.shop.furniture).filter(({ kind }) => kind === 'pendant_lamp').length;
  must(sim, { type: 'furniture.buy', kind: 'pendant_lamp', x: 7.25 - lamps / 2, z: -5.25, rot: 0 });
  sim.drain();
}

/** Ticks until this is true, or fails after `most`. `each` looks at every tick; events come back in order. */
export function play(sim: Sim, most: number, isDone: (events: SimEvent[]) => boolean, each: () => void = () => {}): SimEvent[] {
  const events: SimEvent[] = [];
  for (let t = 0; t < most; t++) {
    sim.tick();
    events.push(...sim.drain());
    each();
    if (isDone(events)) return events;
  }
  throw new Error(`Not done after ${most} ticks: ${JSON.stringify(events.slice(-5))}`);
}

export const arrivals = (events: SimEvent[]): number[] => events.flatMap((event) => (event.type === 'walk.arrived' ? [event.id] : []));

/** The deepest any two of them are in each other now. */
export function deepest(sim: Sim): number {
  const bodies = Object.values(sim.state.bodies);
  return Math.max(0, ...bodies.flatMap((a, i) => bodies.slice(i + 1).map((b) => overlap(a, b))));
}

/** Ticks somebody waits at most for their turn to look for a way. */
const TURN = 20;
/** Metres between the end of a route and the place it leads to. */
const SAME = 0.3;

/** Whether nothing solid is in the next two metres of a route. */
function isRouteOpen(floor: Floor, route: number[], at: number): boolean {
  const pointAt = (i: number) => ({ x: route[2 * i]!, z: route[2 * i + 1]! });
  for (let i = Math.floor(at); i < Math.min(at + 8, route.length / 2 - 1); i++) if (!isOpenBetween(floor, pointAt(i), pointAt(i + 1), 0.05)) return false;
  return true;
}

/** Whether somebody who goes from one place in the shop to another is led out into the street, and not only over the doorstep. */
function leavesTheShop({ grid: { ground } }: Floor, { x, z, role }: Body, route: number[], at: number): boolean {
  const kinds = route.flatMap((_, i) => (i % 2 === 0 && i / 2 > at + 3 ? [ground[nodeAt(route[i]!, route[i + 1]!)]] : []));
  return role === 'shopper' && ground[nodeAt(x, z)] === GROUND.sales && kinds.at(-1) === GROUND.sales && kinds.includes(GROUND.pavement);
}

/** What contradicts itself about where people stand and want to go; see `Walk` in src/sim/state/walking.ts. */
export function walksOf({ state, derived }: Sim): string[] {
  const { walking, bodies, tick } = state;
  const wrong: string[] = [];
  for (const [key, walk] of Object.entries(walking.walks)) {
    const id = Number(key);
    const body = bodies[id];
    if (!body) {
      wrong.push(`${id} has gone, and still walks`);
      continue;
    }
    const { goal, post, there, second, route, look, aside, out, watch, trouble } = walk;
    const isInLine = goal?.to === 'queue' && walking.queues[goal.piece]?.line.some((one) => one.id === id) === true;
    const end = { x: route.at(-2) ?? 0, z: route.at(-1) ?? 0 };
    const rules: [string, boolean][] = [
      ['stands where there is no floor, and does not come out', out !== null || footOf(derived.walkFloor, waysFor(derived.walkFloor, body), body, wallOf(body.radius)) >= 0],
      ['wants to go nowhere, and is not there', goal !== null || there],
      ['wants to go somewhere, and nothing says what it waits for', !goal || there || route.length > 0 || out !== null || aside !== null || second || isInLine || tick - look < TURN],
      ['walks to another place than its own', route.length === 0 || aside !== null || (post !== null && Math.hypot(end.x - post.x, end.z - post.z) < SAME)],
      ['walks through something', isRouteOpen(derived.walkFloor, route, walk.at)],
      ['goes out by one door to come in by another', !leavesTheShop(derived.walkFloor, body, route, walk.at)],
      ['comes out, and walks somewhere else', out === null || (route.length === 0 && aside === null && out.length > 0)],
      ['waits for a place, and has it', !second || (!there && goal !== null)],
      ['is nowhere', [body.x, body.z, body.speed, body.heading, body.course, walk.at, walk.spin, post?.x ?? 0, post?.z ?? 0, watch.x, watch.z, trouble.left, ...route].every(Number.isFinite)],
    ];
    wrong.push(...rules.filter(([, holds]) => !holds).map(([what]) => `${id} ${what}`));
  }
  return wrong;
}
