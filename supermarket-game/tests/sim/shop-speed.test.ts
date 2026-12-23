/**
 * The budget: a common command and a tick of all shop systems take less than 0.05 ms each, in the largest shop there is.
 * Whoever looks for a slot after a command must not wait for the index of slots either.
 */
import { expect, it } from 'vitest';
import { loadSim } from '../../src/sim/kernel';
import { slotId } from '../../src/sim/state/shop';
import { systems } from '../../src/sim/systems/index';
import type { Command, SimSystem } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { cartonOf, must } from './shop-helpers';

const BUDGET = 0.05;
const OURS = new Set(['shop', 'slots', 'cartons', 'orders', 'prices', 'money', 'day', 'stats']);

/** Milliseconds for one turn. The best of several rounds, because other programs run on this machine. */
function measure(turn: (i: number) => void, turns = 100, rounds = 12): number {
  let best = Infinity;
  for (let round = 0; round < rounds; round++) {
    const start = performance.now();
    for (let i = 0; i < turns; i++) turn(i);
    best = Math.min(best, (performance.now() - start) / turns);
  }
  return best;
}

const sim = startPreset('full_shop', { bot: true });
const PEAS = 'vob_garden_peas';
const shelves = Object.values(sim.state.shop.furniture).flatMap((piece) =>
  piece.slots.flatMap((level, l) => (level[0]?.product === PEAS ? [[slotId(piece.id, l, 0), slotId(piece.id, l, 1)]] : [])),
);
const [slot = '', neighbour = ''] = shelves[0] ?? [];
const { id: carton, at } = cartonOf(sim, PEAS);
const home = at.where === 'rack' ? slotId(at.piece, at.level, at.index) : '';

it.each<[string, (i: number) => Command[]]>([
  ['sweep and pour', () => [{ type: 'slot.sweep', slot, count: 5 }, { type: 'slot.pour', slot }]],
  ['take and put back', () => [{ type: 'slot.take', slot }, { type: 'slot.putBack', slot }]],
  ['swap', () => [{ type: 'slot.swap', a: slot, b: neighbour }]],
  ['carry from rack to rack', () => [{ type: 'carton.take', carton }, { type: 'carton.store', place: home }]],
  ['carry to the floor', () => [{ type: 'carton.take', carton }, { type: 'carton.put', x: 4, z: -1, heading: 0 }]],
  ['write a tag', (i) => [{ type: 'price.set', product: PEAS, price: 50 + 5 * (i % 2) }]],
  ['write on the order form', (i) => [{ type: 'order.write', product: PEAS, cartons: 1 + (i % 2) }]],
])('%s', (_, commands) => {
  let slotsSeen = 0;
  const time = measure((i) => {
    for (const command of commands(i)) {
      must(sim, command);
      slotsSeen += sim.derived.slots.size;
    }
  });
  expect(slotsSeen).toBeGreaterThan(0);
  sim.drain();
  expect(time / commands(0).length).toBeLessThan(BUDGET);
});

it('a tick', () => {
  // Only what is ours ticks here; the others have budgets of their own.
  const quiet = systems.map((system): SimSystem => (OURS.has(system.id) || system.id === 'clock' ? system : { ...system, tick: () => undefined }));
  const ticking = loadSim(JSON.parse(JSON.stringify(sim.state)), { systems: quiet });
  must(ticking, { type: 'order.express', product: PEAS });
  must(ticking, { type: 'shop.open' });
  expect(measure(() => ticking.tick())).toBeLessThan(BUDGET);
});
