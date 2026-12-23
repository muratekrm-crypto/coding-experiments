/** What the tests of the till have in common. */
import { products } from '../../src/data/index';
import { tillRules } from '../../src/data/tills';
import { worthOf, type Piece as Money } from '../../src/shared/coins';
import type { Body } from '../../src/sim/state/people';
import { frontOf, slotId } from '../../src/sim/state/shop';
import { servedAt, standAt, type Payer, type TillState } from '../../src/sim/state/tills';
import { nextMove } from '../../src/sim/till/clerk';
import type { Sim, SimEvent } from '../../src/sim/types';
import { startPreset } from '../../src/test/presets';
import { must, pieceOf } from './shop-helpers';

export const PEAS = 'vob_garden_peas';
export const TOMATOES = 'vob_chopped_tomatoes';
export const JAM = 'bramble_end_plum_jam';
export const TEA = 'fennimore_breakfast_tea';
export const BISCUITS = 'dunkerby_butter_biscuits';
export const SUGAR = 'millrace_sugar';

/** How rare torn bars, second thoughts and tips are. For this test file. */
export function setOdds({ torn = 0, secondThoughts = 0, tips = 0, easesChange = 0 } = {}): void {
  Object.assign(tillRules.oddities, { torn, secondThoughts });
  Object.assign(tillRules.tips, { chance: tips });
  Object.assign(tillRules.customer, { easesChange });
}

/** There is no fruit in the shop yet, so for a test some goods have no bars. For this test file. */
export function sellLoose(...ids: string[]): void {
  for (const id of ids) products.get(id).loose = true;
}

/** The slice on its second day, open, with the player behind the counter. Nobody comes by themselves. */
export function openShop(game: Parameters<typeof startPreset>[1] = {}, options?: Parameters<typeof startPreset>[2]) {
  const sim = startPreset('slice', { visitors: 0, ...game }, options);
  const counter = pieceOf(sim, 'dots_counter');
  const till = sim.state.tills[counter.id] as TillState;
  must(sim, { type: 'shop.open' });
  stand(sim, 0, 'operator');
  return { sim, counter, till };
}

export function stand(sim: Sim, who: number, point: 'operator' | 'customer' | 'queue'): void {
  const at = standAt(pieceOf(sim, 'dots_counter'), point);
  if (who === 0) must(sim, { type: 'player.pose', ...at, heading: 0, pitch: 0, crouched: false });
  else must(sim, { type: 'body.place', body: { id: who, ...at } });
}

/** Somebody comes in, takes these goods from their shelves and goes to the counter. */
export function shopFor(sim: Sim, goods: string[], { at = 'customer', ...body }: Partial<Body> & { at?: 'customer' | 'queue' } = {}): number {
  const { id } = must(sim, { type: 'body.place', body: { role: 'shopper', ...body, hands: { left: { kind: 'basket', goods: [] }, right: null } } });
  for (const product of goods) takeFromShelf(sim, id, product);
  stand(sim, id, at);
  return id;
}

export function takeFromShelf(sim: Sim, id: number, product: string): void {
  for (const piece of Object.values(sim.state.shop.furniture)) {
    for (const [level, row] of piece.slots.entries()) {
      const index = row.findIndex((slot) => slot.product === product && slot.count > 0);
      if (index < 0) continue;
      const { x, z } = frontOf(piece, level, index);
      must(sim, { type: 'body.place', body: { id, x, z } });
      must(sim, { type: 'slot.take', slot: slotId(piece.id, level, index), into: 'basket', by: id });
      return;
    }
  }
  throw new Error(`There is no ${product} on any shelf`);
}

export function join(sim: Sim, customer: number, payer: Partial<Payer> = {}): void {
  must(sim, { type: 'till.join', till: pieceOf(sim, 'dots_counter').id, by: customer, payer: { patience: 60, generous: 0, ...payer } });
}

/** Ticks until this has happened, and returns it with all events up to then. */
export function until<K extends SimEvent['type']>(sim: Sim, type: K, most = 400): Extract<SimEvent, { type: K }> {
  for (let i = 0; i < most; i++) {
    sim.tick();
    const found = sim.drain().find((event) => event.type === type);
    if (found) return found as Extract<SimEvent, { type: K }>;
  }
  throw new Error(`Nothing like ${type} in ${most} ticks`);
}

/** The faultless next move at a till, by whoever stands there. */
export function move(sim: Sim, till: TillState): boolean {
  const command = nextMove(sim.state, till);
  if (!command) return false;
  must(sim, { ...command, ...(till.operator ? { by: till.operator } : {}) });
  return true;
}

/** Serves until the money lies on the tray, or until the first one has paid. */
export function serveUntil(sim: Sim, till: TillState, stage: 'cash' | 'card' | 'paid'): void {
  for (let i = 0; i < 600; i++) {
    if (stage === 'paid' ? till.visits[0]?.stage === 'goodbye' : servedAt(till)?.stage === stage) return;
    move(sim, till);
    sim.tick();
  }
  throw new Error(`Nobody came to ${stage}`);
}

/** Things on the belt by product, the one nearest to the scanner first. */
export function onBelt(till: TillState, product: string): number {
  const thing = till.belt.toSorted((a, b) => a.at - b.at).find(({ unit }) => unit.product === product);
  if (!thing) throw new Error(`There is no ${product} on the belt`);
  return thing.id;
}

export const purseOf = (sim: Sim, id: number): number => worthOf(sim.state.bodies[id]?.purse ?? ([] as Money[]));
