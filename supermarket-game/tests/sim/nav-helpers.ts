/** What the tests of walking have in common. */
import type { StartCarton, StartPiece } from '../../src/data/types';
import { createSim } from '../../src/sim/kernel';
import type { Body } from '../../src/sim/state/people';
import type { Goal } from '../../src/sim/state/walking';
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
