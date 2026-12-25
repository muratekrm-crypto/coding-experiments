/**
 * The register of things. Whatever happens to a part goes through these few functions, so that it is
 * always in one place, and in no other. While it sits in a car its numbers are the car's.
 */
import type { CarId, KindId, PartState, SlotId } from '../car/types.ts';
import type { PersonId } from '../people/types.ts';
import type { Here } from './inside.ts';
import type { Own, Place, Seen, Thing, ThingNo, Trade } from './types.ts';

export function tradeOf({ state: { trade } }: Here): Trade {
  if (trade === undefined) throw new Error('This shop has no shelf');
  return trade;
}

export function thingOf(game: Here, no: ThingNo, ...at: readonly Place[]): Thing {
  const thing = tradeOf(game).things.find((one) => one.no === no);
  if (thing === undefined) throw new Error(`There is no thing ${no}`);
  if (at.length > 0 && !at.includes(thing.at)) throw new Error(`Thing ${no}, a ${thing.kind}, isn't there: ${thing.at}`);
  return thing;
}

export const seen = ({ no, kind, grade }: Thing): Seen => ({ thing: no, kind, grade });

/** What stays of a part's numbers when it comes out of a car. */
export const ownOf = ({ wear, damage, dirt, adjust, baked, soft }: PartState): Own =>
  ({ wear, damage, dirt, adjust, ...(baked === undefined ? {} : { baked }), ...(soft === undefined ? {} : { soft }) });
/** And the other way round. */
export const partOf = ({ kind, grade, own }: Thing): PartState => ({ kind, grade, ...own!, fitted: true, patch: null });

type New = Pick<Thing, 'kind' | 'grade' | 'at' | 'own'> & Partial<Thing>;

export function enter(trade: Trade, day: number, thing: New): Thing {
  const all: Thing = { no: ++trade.count, car: null, from: null, paid: 0, day, ...thing };
  trade.things.push(all);
  return all;
}

export const add = (game: Here, thing: New): Thing => enter(tradeOf(game), game.state.clock.day, thing);

export function gone(game: Here, thing: Thing, to: PersonId | 'scrap' | 'away'): void {
  const trade = tradeOf(game);
  trade.things = trade.things.filter((one) => one !== thing);
  game.emit({ type: 'thing.gone', to, ...seen(thing) });
}

/** The thing in a place of a car, if it is one of yours. */
export const inCar = ({ things }: Trade, car: CarId, slot: SlotId): Thing | undefined =>
  things.find((one) => one.at === 'car' && one.car!.id === car && one.car!.slot === slot);

/** How many of a kind you have had from somebody. */
export const hadFrom = ({ things }: Trade, who: PersonId, kind: KindId): number => things.filter((one) => one.from === who && one.kind === kind).length;
