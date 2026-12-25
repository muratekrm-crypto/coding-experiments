/**
 * Vahit Usta mends what can be mended. He holds it two centimetres from his eye, then he uses his
 * thumb, and the thumb says yes or no. It takes a day. He brings it over himself when he comes to play
 * with Sabri.
 */
import type { CarId, KindId, SlotId } from '../car/types.ts';
import type { ClockState } from '../clock.ts';
import { wrongWith } from './feel.ts';
import { seen, thingOf, tradeOf } from './things.ts';
import { TRADE } from './tune.ts';
import type { Here } from './inside.ts';
import type { Own, Stock, Thing, TradeCommand } from './types.ts';

const { most: MOST, leaves: LEAVES } = TRADE.vahit;

/** Whether his bench can do anything for it, and if not, why. */
export function canMend({ mends }: Stock, kind: KindId, own: Pick<Own, 'wear' | 'damage' | 'dirt'>): 'yes' | 'never' | 'too far' | 'sound' {
  if (mends[kind] === undefined) return 'never';
  if (own.wear > MOST.wear || own.damage > MOST.damage) return 'too far';
  return wrongWith(own as Own).length === 0 ? 'sound' : 'yes';
}

export function mend(game: Here, { thing: no }: Extract<TradeCommand, { type: 'trade.mend' }>): void {
  const { state: { money, clock: { day } }, content: { trade: { stock } } } = game;
  if (tradeOf(game).out?.to !== 'vahit') throw new Error('For that you have to be with vahit');
  const thing = thingOf(game, no, 'shelf', 'cloth', 'box');
  const own = thing.own!;
  const finds = wrongWith(own);
  const can = canMend(stock, thing.kind, own);
  if (can !== 'yes') return game.emit({ type: 'vahit.no', why: can, finds, ...seen(thing) });
  const { how, price } = stock.mends[thing.kind]!;
  if (money < price) return game.emit({ type: 'trade.short', who: 'vahit', price, left: money, credit: false });
  game.send({ type: 'money.move', amount: -price, what: 'mend' });
  thing.paid += price;
  Object.assign(thing, { at: 'vahit', mended: day + 1 });
  game.emit({ type: 'vahit.took', how, price, ready: day + 1, finds, ...seen(thing) });
}

const isReady = (thing: Thing, { clock: { day } }: ClockState): boolean => thing.at === 'vahit' && thing.mended! <= day;

/** In the morning. New is easy, he says, and puts it on your shelf. */
export function bringOver(game: Here): void {
  const { mends } = game.content.trade.stock;
  for (const thing of tradeOf(game).things.filter((one) => isReady(one, game.state))) {
    const own = thing.own!;
    delete own.baked;
    Object.assign(own, { wear: Math.min(own.wear, LEAVES.wear), damage: LEAVES.damage, dirt: 0 });
    // It isn't new, and nobody will be told that it is.
    Object.assign(thing, { at: 'shelf', grade: 'used' });
    game.emit({ type: 'mended', how: mends[thing.kind]!.how, from: thing.from, ...seen(thing) });
  }
}

/** The part of a car that he could save, for whoever looks for a way out. */
export function couldMend(game: Here, car: CarId, slot: SlotId): boolean {
  const own = game.state.cars[car]!.parts[slot]!;
  return own.away !== true && canMend(game.content.trade.stock, own.kind, own) === 'yes';
}
