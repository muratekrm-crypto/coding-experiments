/** The shop that goes into a golden save, and the day that every golden save has to survive. */
import { usualClerk } from '../../src/data/tills';
import { frontOf, slotId } from '../../src/sim/state/shop';
import { standAt, type TillState } from '../../src/sim/state/tills';
import type { Command, Sim } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';

/** Ticks after which a day that does not end is taken for a mistake. */
const LONGEST_DAY = 20_000;

/**
 * The thirteenth day at about eleven, with something of everything: goods on shelves, in cartons, in hands and in a
 * basket, a van on its way, prices by hand and by rule, a day in the books, two customers at the counter, and people
 * with shopping lists between the shelves. Whoever adds a feature that leaves something new in the state lets it happen
 * here, so that the next golden save has it.
 */
export function playGoldenShop(): Sim {
  const sim = startPreset('week2', { bot: true, seed: 11, visitors: 0.3 });
  const must = (command: Command) => {
    const result = sim.do(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)} was refused: ${result.reason}`);
  };
  must({ type: 'order.write', product: 'vob_garden_peas', cartons: 2 });
  must({ type: 'order.send' });
  playDay(sim);

  const { shop } = sim.state;
  const shelf = Object.values(shop.furniture).find(({ slots }) => slots[0]?.some(({ count }) => count > 3));
  const index = shelf?.slots[0]?.findIndex(({ count }) => count > 3) ?? -1;
  const carton = Object.values(shop.cartons).find(({ count, at }) => count > 0 && at.where !== 'rack');
  if (!shelf || !carton) throw new Error('The golden shop is empty');
  const slot = slotId(shelf.id, 0, index);
  must({ type: 'order.write', product: 'vob_garden_peas', cartons: 1 });
  must({ type: 'shop.open' });
  const { x, z } = frontOf(shelf, 0, index);
  const by = sim.state.nextId;
  must({ type: 'body.place', body: { role: 'staff', x, z, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
  must({ type: 'slot.take', slot, count: 2, into: 'basket', by });
  must({ type: 'body.place', body: { id: by, gesture: { kind: 'look', start: sim.state.tick, duration: null, target: { x, y: 1, z } } } });
  must({ type: 'slot.take', slot, count: 1, into: 'hand' });
  must({ type: 'goods.discard', what: 'all' });
  for (let i = 0; i < 1200; i++) sim.tick();
  must({ type: 'carton.take', carton: carton.id });
  // So many, with so much on their lists, that some of them are always about to do something.
  const kinds = ['pensioner', 'parent', 'commuter', 'pensioner', 'parent', 'commuter', 'pensioner', 'schoolchild'] as const;
  const needs = (['tea', 'biscuits', 'spreads', 'tinned_vegetables', 'soups', 'pasta', 'sauces'] as const).map((group) => ({ group, units: 1 }));
  for (const [i, kind] of kinds.entries()) must({ type: 'shopper.send', kind, luck: 40 + i, needs: [...needs.slice(i), ...needs.slice(0, i)], money: 9000 });
  for (let i = 0; i < 900 && !haveMuchInMind(sim); i++) sim.tick();
  serveHalf(sim);
  must({ type: 'order.express', product: 'bramble_end_honey' });
  return sim;
}

/** One of them goes for something, and another one has just seen something. */
function haveMuchInMind({ state }: Sim): boolean {
  const shoppers = Object.values(state.shoppers);
  return shoppers.some(({ aim }) => aim !== null) && shoppers.some(({ aim, thought }) => aim === null && thought !== null);
}

/** Somebody has gone without their tin, one is being served, with something in the bag and more on the belt, and one waits behind the bar. */
function serveHalf(sim: Sim): void {
  const counter = Object.values(sim.state.shop.furniture).find(({ id }) => sim.state.tills[id]);
  if (!counter) throw new Error('The golden shop has no till');
  const till = sim.state.tills[counter.id] as TillState;
  const must = (command: Command) => {
    const result = sim.do(command);
    if (!result.ok) throw new Error(`${JSON.stringify(command)} was refused: ${result.reason}`);
  };
  // Nobody has served until now. Those who wait in vain go home.
  for (const { id, doing } of Object.values(sim.state.shoppers)) {
    if (doing === 'pays') must({ type: 'till.quit', by: id });
    if (doing === 'pays' || doing === 'queues') must({ type: 'body.remove', id });
  }
  const shopper = (at: 'customer' | 'queue', units: number, way: 'round' | 'card') => {
    const by = sim.state.nextId;
    must({ type: 'body.place', body: { hands: { left: { kind: 'basket', goods: [] }, right: null } } });
    for (let unit = 0; unit < units; unit++) {
      const full = Object.values(sim.state.shop.furniture).flatMap((piece) =>
        piece.slots.flatMap((level, l) => level.flatMap(({ count }, i) => (count > 2 ? [{ piece, l, i }] : []))),
      );
      const { piece, l, i } = full[(unit * 5) % full.length] as (typeof full)[number];
      const { x, z } = frontOf(piece, l, i);
      must({ type: 'body.place', body: { id: by, x, z } });
      must({ type: 'slot.take', slot: slotId(piece.id, l, i), into: 'basket', by });
    }
    must({ type: 'body.place', body: { id: by, ...standAt(counter, at) } });
    must({ type: 'till.join', till: till.id, by, payer: { way, patience: 60 } });
    return by;
  };
  must({ type: 'till.quit', by: shopper('customer', 1, 'round') });
  shopper('customer', 7, 'round');
  shopper('queue', 3, 'card');
  const clerk = sim.state.nextId;
  must({ type: 'body.place', body: { role: 'staff', ...standAt(counter, 'operator') } });
  must({ type: 'till.enter', till: till.id, by: clerk, clerk: usualClerk });
  for (let i = 0; i < 400 && ((till.visits[0]?.rung.length ?? 0) < 2 || till.divider === null); i++) sim.tick();
  // Nobody rings anything up meanwhile, so that this moment at the counter lasts until there is one between the shelves too.
  must({ type: 'till.leave', by: clerk });
  for (let i = 0; i < 400 && !haveMuchInMind(sim); i++) sim.tick();
  must({ type: 'till.enter', till: till.id, by: clerk, clerk: usualClerk });
}

/** To the next morning, whatever time it is. */
export function playDay(sim: Sim): void {
  const { day } = sim.state.clock;
  for (let i = 0; i < LONGEST_DAY; i++) {
    const { phase, day: today } = sim.state.clock;
    if (today > day) return;
    if (phase === 'morning') sim.do({ type: 'shop.open' });
    if (phase === 'evening') sim.do({ type: 'day.end' });
    // Nobody comes for those who were put there by hand. All others go by themselves.
    const isBusy = (id: number) => id in sim.state.shoppers || Object.values(sim.state.tills).some(({ visits }) => visits.some(({ customer }) => customer === id));
    for (const { id, role } of Object.values(sim.state.bodies)) if (role === 'shopper' && !isBusy(id)) sim.do({ type: 'body.remove', id });
    sim.tick();
  }
  throw new Error(`Day ${day} does not end`);
}
