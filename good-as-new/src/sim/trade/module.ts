/**
 * Four neighbours and a shelf, as a module of the game. It owns what the shop has, and nothing of what
 * a car, a customer or a day is: it hears of them. In a game whose content has no `trade` it does nothing
 * at all, and every part is simply there, as it always was.
 */
import type { CarEvent } from '../car/module.ts';
import type { Happening, Module } from '../game.ts';
import type { DayEvent } from '../day/types.ts';
import type { JobEvent } from '../job/inside.ts';
import type { Rng } from '../rng.ts';
import { clearCloth, hearFitted, hearLeft, hearOldPart, hearSwapped, hearTaken, hearUsed } from './cars.ts';
import { bring, comeBack, give, given, go, order, send } from './legs.ts';
import { ask, buy, closeBook, remind, settle } from './nurten.ts';
import { bid, hearsOf, layOut, sell, setTable, take, throwAway, tryIt } from './riza.ts';
import { enter, tradeOf } from './things.ts';
import { TRADE } from './tune.ts';
import type { Here, TradeShape } from './inside.ts';
import type { Left, Trade, TradeContent, TradeState } from './types.ts';
import { bringOver, mend } from './vahit.ts';
import { look } from './ways.ts';

type Heard = CarEvent | JobEvent | DayEvent | { type: 'clock.moved' };

/** What Sabri has left behind, and what the others have put out. */
export function begin(content: TradeShape['content'], roll: Rng, day = 1): Trade {
  const { stock, tools } = content.trade;
  const trade: Trade = {
    things: [], count: 0, materials: Object.fromEntries(Object.entries(stock.materials).map(([id, { holds }]) => [id, holds])),
    tools: Object.keys(tools).filter((id) => tools[id]!.first === true),
    out: null, told: {}, book: { owes: 0, looks: 0, late: false }, errands: [], stuck: null, morning: day,
  };
  const put = (at: 'shelf' | 'box') => ({ kind, grade, own }: Left): void => {
    enter(trade, day, { kind, grade, at, own: { wear: 0, damage: 0, dirt: 0, adjust: content.kinds[kind]!.adjust?.right ?? 0, ...own } });
  };
  stock.shelf.forEach(put('shelf'));
  stock.box.forEach(put('box'));
  for (let i = 0; i < TRADE.riza.lie; i++) layOut(content, trade, day, roll);
  return trade;
}

/** The shutters go up, all along the street. */
function morning(game: Here): void {
  const trade = tradeOf(game);
  const { day } = game.state.clock;
  const nights = day - trade.morning;
  trade.morning = day;
  // Nobody sleeps on somebody else's counter.
  trade.out = null;
  for (const [id, { from, holds }] of Object.entries(game.content.trade.stock.materials)) {
    if (from === 'house') trade.materials[id] = Math.max(trade.materials[id] ?? 0, holds);
  }
  if (nights > 0) setTable(game, nights);
  clearCloth(game);
  comeBack(game);
  bring(game, null);
  bringOver(game);
  remind(game);
}

const without = (content: Partial<TradeContent>): boolean => content.trade === undefined;

export const trade: Module<TradeShape, TradeState> = {
  name: 'trade',
  init: (content, rng) => (without(content) ? {} : { trade: begin(content, rng('riza')) }),
  commands: {
    'trade.go': go, 'trade.buy': buy, 'trade.ask': ask, 'trade.settle': settle,
    'trade.order': order, 'trade.send': send,
    'trade.mend': mend, 'trade.throw': throwAway,
    'offer.try': tryIt, 'offer.bid': bid, 'offer.take': take, 'offer.sell': sell,
    'tool.give': give,
  },
  hear(game, happening: Happening) {
    const { state, content } = game;
    if (without(content) || state.trade === undefined) return;
    const event = happening as Heard;
    switch (event.type) {
      case 'part.fitted': hearFitted(game, event); break;
      case 'part.taken': hearTaken(game, event); break;
      case 'part.swapped': return hearSwapped(game, event);
      case 'patch.put': case 'fluid.stirred': return hearUsed(game, event);
      case 'car.left': return hearLeft(game, event.car);
      case 'job.old_part': return hearOldPart(game, event);
      case 'job.agreed': {
        const { claim, also = [] } = state.jobs.find(({ id }) => id === event.job)!;
        for (const line of [claim, ...also]) if (line?.action === 'replace' && line.part !== null) hearsOf(game, line.part);
        break;
      }
      case 'job.handed': case 'job.left': clearCloth(game, state.jobs.find(({ id }) => id === event.job)!.car); break;
      case 'day.began': morning(game); break;
      case 'day.arrives': bring(game, event.who); break;
      case 'day.closed':
        given(game);
        closeBook(game);
        break;
      case 'clock.moved':
        comeBack(game);
        // Where nobody keeps a calendar every night ends in a morning.
        if (content.plan === undefined && state.clock.day > state.trade.morning) morning(game);
        return;
      case 'money.moved': break;
      default: return;
    }
    look(game);
  },
};
