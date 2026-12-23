/** One shopper at a time, for the tests of minds: a shop that is open, and what somebody does in it from door to door. */
import type { ProductId, ShopStart, StartPiece } from '../../src/data/types';
import { findSlot } from '../../src/sim/state/shop';
import type { CommandOf, NewGame, Sim, SimEvent } from '../../src/sim/types';
import { hireClerks, startShop } from './minds-lab';
import { must } from './shop-helpers';

export type EventOf<K extends SimEvent['type']> = Extract<SimEvent, { type: K }>;

export const TEA = 'fennimore_breakfast_tea';
export const PEAS = 'vob_garden_peas';
export const CORN = 'vob_sweetcorn';
export const BISCUITS = 'dunkerby_butter_biscuits';
export const COFFEE = 'brasko_ground_coffee';
export const CRISPS = 'crackle_and_daughters_salted_crisps';
export const FISH = 'tidewell_tuna_chunks';
export const PASTA = 'ridolina_macaroni';
export const SUGAR = 'millrace_sugar';

/** Shelves by where they stand, with what stands on them. The first one has the number 3. */
export type Piece = Omit<StartPiece, 'goods'> & { goods?: Record<string, ProductId | [ProductId, number]> };

/** Shop and back room, the counter, these pieces, and a lamp above every bit of the floor unless other ones are asked for. */
export function shopOf(pieces: Piece[], lamps = [[1.25, -1.75], [1.25, -4.5], [3.75, -1.75], [3.75, -4.5], [6.25, -2.25]]): ShopStart {
  return {
    rooms: { shop: { use: 'sales', floor: 'old_boards', wall: 'paint_oat' }, back: { use: 'storage', floor: 'old_boards', wall: 'paint_paper' } },
    front: 'as_found',
    furniture: [
      { kind: 'dots_counter', x: 6.25, z: -4 }, { kind: 'basket_stack', x: 7.75, z: -0.75, rot: 3 },
      ...pieces.map(({ goods = {}, ...piece }): StartPiece => ({
        ...piece, goods: Object.fromEntries(Object.entries(goods).map(([place, stand]) => [place, typeof stand === 'string' ? [stand, 6] : stand])),
      })),
      ...lamps.map(([x = 0, z = 0]): StartPiece => ({ kind: 'pendant_lamp', x, z })),
    ],
    cartons: [],
  };
}

/** It is open, a clerk stands at the till, and nobody comes unless they are sent. */
export function openShop(shop: ShopStart, { clerk = true, ...game }: Partial<NewGame> & { clerk?: boolean } = {}): Sim {
  const sim = startShop(shop, { visitors: 0, ...game });
  must(sim, { type: 'shop.open' });
  if (clerk) hireClerks(sim);
  sim.drain();
  return sim;
}

/** The same before it opens, and with nobody at the till. */
export function startQuiet(shop: ShopStart, game: Partial<NewGame> = {}): Sim {
  return startShop(shop, { visitors: 0, day: 1, ...game });
}

export type Who = Omit<CommandOf<'shopper.send'>, 'type'>;

export function send(sim: Sim, who: Who): number {
  return must(sim, { type: 'shopper.send', ...who }).id;
}

/** Lets time go by until this is true, and gives back all that happened. */
export function playUntil(sim: Sim, isDone: (events: SimEvent[]) => boolean, most = 3000, each: () => void = () => {}): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < most; i++) {
    sim.tick();
    each();
    events.push(...sim.drain());
    if (isDone(events)) return events;
  }
  throw new Error(`Not done after ${most} ticks: ${Object.values(sim.state.shoppers).map(({ id, kind, doing }) => `${id} ${kind} ${doing}`).join(', ')}`);
}

export function only<K extends SimEvent['type']>(events: readonly SimEvent[], type: K): EventOf<K>[] {
  return events.filter((event): event is EventOf<K> => event.type === type);
}

export interface Visit {
  id: number;
  events: SimEvent[];
  left: EventOf<'shopper.left'>;
  /** What they said, in order. */
  said: EventOf<'shopper.remarked'>[];
  /** What was in their basket at the end, before they came to the till, and what they paid for. */
  held: ProductId[];
  bought: ProductId[];
}

/** Somebody comes at ten in the morning, shops, and goes. `each` is asked at every tick. */
export function visit(sim: Sim, who: Who, each?: (id: number) => void): Visit {
  must(sim, { type: 'clock.set', time: 10 * 3600 });
  const id = send(sim, who);
  const isLeaving = (event: SimEvent): event is Visit['left'] => event.type === 'shopper.left' && event.id === id;
  const events = playUntil(sim, (all) => all.some(isLeaving), 6000, () => each?.(id));
  const held = only(events, 'slot.taken').filter(({ by }) => by === id).map(({ product }) => product);
  for (const { product, by } of only(events, 'slot.returned')) if (by === id) held.splice(held.indexOf(product), 1);
  return {
    id, events, held, left: events.find(isLeaving) as Visit['left'], said: only(events, 'shopper.remarked').filter((event) => event.id === id),
    bought: only(events, 'goods.sold').filter(({ buyer }) => buyer === id).flatMap(({ units }) => units.map(({ product }) => product)),
  };
}

/** Fills a slot up again, so that everybody finds the shelves as the one before did. */
export function refill(sim: Sim, id: string, count: number): void {
  const found = findSlot(sim.state.shop, id);
  if (!found?.slot.product) throw new Error(`Nothing to put into ${id}`);
  Object.assign(found.slot, { count, pulled: 0 });
}

/** A list with one of each. */
export const wants = (...groups: string[]): Who['needs'] => groups.map((group) => ({ group, units: 1 }));
