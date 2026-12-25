/** A street with its counters open, and a car in the shop: what the tests of the trade begin with. */
import assert from 'node:assert/strict';
import { market } from '../../src/content/stock.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { CarId, CauseId, GameEvent, KindId, PersonId, SlotId, Thing, Trade } from '../../src/sim/index.ts';
import { comeIn, jobOn, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';

/** Without a calendar, so that nobody comes in unasked. Everything else is as it is in the game. */
const { plan: _, ...yard } = market;

export const street = (seed = 1): Shop => shop(seed, createGame(yard, seed));
/** With the calendar. The first day has begun. */
export function town(seed = 1): Shop {
  const own = shop(seed, createGame(market, seed));
  own.do({ type: 'day.begin' });
  return own;
}
/** Closed and opened again. */
export const again = (own: Shop, content = yard as typeof market): Shop => shop(0, loadGame(content, own.game.save()));

export const tradeOf = ({ game }: Shop): Trade => game.state.trade!;
export const things = (own: Shop, at: Thing['at'], kind?: KindId): Thing[] => tradeOf(own).things.filter((one) => one.at === at && (kind === undefined || one.kind === kind));
export const thing = (own: Shop, no: number): Thing | undefined => tradeOf(own).things.find((one) => one.no === no);

/** What a command led to. */
export function after(own: Shop, command: Parameters<Shop['do']>[0]): GameEvent[] {
  const before = own.heard.length;
  own.do(command);
  return own.heard.slice(before);
}
export const of = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T): Extract<GameEvent, { type: T }>[] =>
  events.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type);

/** Somebody's car stands in the shop, and they have agreed to a new part, at whatever they say. */
export function promised(own: Shop, who: PersonId, slot: SlotId, price = 60, cause: CauseId | null = null): { car: CarId; job: number } {
  const car = comeIn(own, who, cause, { days: 0 });
  const { id: job } = jobOn(own.game, car);
  own.do({ type: 'job.claim', job, slot, action: 'replace', price });
  for (let n = 0; n < 20 && jobOn(own.game, car).stage === 'haggle'; n++) own.do({ type: 'job.shake', job, move: 'clap', on: 'theirs' });
  assert.equal(jobOn(own.game, car).stage, 'work', `${who} should have agreed to a new ${slot} for ${price}`);
  return { car, job };
}

/** Puts a part of just these numbers on Rıza's table. */
export function lay(own: Shop, kind: KindId, numbers: Partial<NonNullable<Thing['own']>>): Thing {
  const one = things(own, 'riza')[0]!;
  Object.assign(one, { kind, own: { wear: 0.1, damage: 0, dirt: 0, adjust: 0, ...numbers } });
  Object.assign(one.offer!, { ask: 20, floor: 14 });
  return one;
}
