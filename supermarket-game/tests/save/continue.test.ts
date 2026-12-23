/** Saving, loading and playing on must be the same as never having saved, whenever it is done. */
import { describe, expect, it } from 'vitest';
import { hashState, loadSim } from '../../src/sim/kernel';
import { slotId } from '../../src/sim/state/shop';
import type { Command, Sim } from '../../src/sim/types';
import { encode, encodeNow } from '../../src/save/codec';
import { revive } from '../../src/save/revive';
import { audit } from '../../src/test/audit';
import { startPreset } from '../../src/test/presets';
import { headerFor } from './helpers';

/** What the player does, by tick of the day. An hour has 400 ticks, a day from eight to seven 4,400. */
const program: [tick: number, command: Command | ((sim: Sim) => Command)][] = [
  [0, { type: 'price.set', product: 'vob_garden_peas', price: 65 }],
  [1, { type: 'order.express', product: 'bramble_end_honey' }],
  [2, { type: 'shop.open' }],
  [40, (sim) => ({ type: 'carton.take', carton: Object.values(sim.state.shop.cartons).find(({ count }) => count > 0)!.id })],
  [60, { type: 'carton.open' }],
  [90, { type: 'body.place', body: { x: 4, z: -2, hands: { left: { kind: 'basket', goods: [] }, right: null } } }],
  [100, (sim) => ({ type: 'slot.take', slot: fullSlot(sim), into: 'basket', by: shopper(sim) })],
  [130, (sim) => ({ type: 'carton.put', x: 4, z: 1.6, heading: 0.3, carton: Object.values(sim.state.shop.cartons)[0]!.id }) as Command],
  [2000, { type: 'order.write', product: 'vob_garden_peas', cartons: 2 }],
  [2010, { type: 'order.send' }],
  [4300, (sim) => ({ type: 'body.remove', id: shopper(sim) })],
  [4600, { type: 'day.end' }],
];
const DAY = 4700;

const shopper = (sim: Sim) => Number(Object.keys(sim.state.bodies)[0] ?? 9999);
function fullSlot(sim: Sim): string {
  for (const { id, slots } of Object.values(sim.state.shop.furniture)) {
    for (const [l, level] of slots.entries()) for (const [i, slot] of level.entries()) if (slot.count > 0) return slotId(id, l, i);
  }
  throw new Error('All shelves are empty');
}

/** Two days, from this tick on. */
function play(sim: Sim, from = 0, to = 2 * DAY): Sim {
  for (let tick = from; tick < to; tick++) {
    for (const [when, command] of program) if (when === tick % DAY) sim.do(typeof command === 'function' ? command(sim) : command);
    sim.tick();
  }
  return sim;
}

/** Shoppers with everything on their minds: tests/sim/minds-save.test.ts. */
const start = () => startPreset('week2', { bot: true, visitors: 0 });

describe('a shop that was saved and opened again', () => {
  const whole = play(start());

  it('has seen something', () => {
    expect(whole.state.clock).toMatchObject({ day: 14 });
    expect(whole.state.money.books).toHaveLength(2);
    expect(whole.state.stats.days).toHaveLength(2);
    expect(audit(whole)).toEqual([]);
  });

  it.each([
    ['in the morning', 0],
    ['with a van on its way', 2],
    ['just before an hour strikes', 401],
    ['with a carton in the hands', 61],
    ['with a customer who holds a basket', 120],
    ['with an order underway', 3000],
    ['just before closing time', 4401],
    ['in the evening', 4500],
    ['on the next morning', 4601],
    ['on the second day', DAY + 100],
  ])('goes on as if it had never been closed: %s', async (_, moment) => {
    const { state } = play(start(), 0, moment);
    const json = JSON.stringify(state);
    for (const text of [await encode(headerFor(state), json), encodeNow(headerFor(state), json)]) {
      const revived = await revive(text);
      expect(revived.returned).toBeNull();
      expect(hashState(revived.state)).toBe(hashState(state));
      expect(hashState(play(loadSim(revived.state), moment).state)).toBe(hashState(whole.state));
    }
  });
});
