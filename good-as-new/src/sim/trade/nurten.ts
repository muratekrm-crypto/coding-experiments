/**
 * Nurten Hanım sells by number, at once, and answers one question a visit. What you can't pay goes into
 * the book, as long as the street gives you credit: in pencil, without interest, and never without a look.
 */
import type { KindId } from '../car/types.ts';
import { street } from '../people/opinion.ts';
import { leftOf } from '../day/calendar.ts';
import { add, hadFrom, seen, tradeOf } from './things.ts';
import { TRADE } from './tune.ts';
import type { Here, On, TradeShape } from './inside.ts';
import type { Copy, Errand, Neighbour, ToolId, Wish } from './types.ts';

export const copyOf = ({ content: { trade } }: Here, kind: KindId): Copy => trade.stock.copies[kind] ?? 'fair';

const toolOf = ({ content: { trade: { tools } } }: Here, id: ToolId) => {
  const tool = tools[id];
  if (tool === undefined) throw new Error(`Nobody knows a tool '${id}'`);
  return tool;
};

/** What a new one costs you. The factory's own box is cheaper for the trade than for whoever comes in off the street. */
export function newFor({ prices, trade: { stock } }: TradeShape['content'], kind: KindId, grade: 'original' | 'copy'): number {
  const about = prices.kinds[kind];
  if (about === undefined) throw new Error(`Nobody knows what a '${kind}' costs`);
  return Math.round(about.part[grade] * (grade === 'original' ? 1 - stock.rebate : 1));
}

/** Who has it, and what it costs. */
export function priceOf(game: Here, wish: Wish): { from: Neighbour; price: number } {
  const { trade: { stock } } = game.content;
  if ('kind' in wish) return { from: 'nurten', price: newFor(game.content, wish.kind, wish.grade) };
  if ('material' in wish) {
    const about = stock.materials[wish.material];
    if (about === undefined || about.from === 'house') throw new Error(`Nobody sells '${wish.material}'`);
    return { from: about.from, price: about.price };
  }
  const { from, price } = toolOf(game, wish.tool);
  if (price === 0 || from !== 'nurten') throw new Error(`Nobody sells '${wish.tool}'`);
  if (tradeOf(game).tools.includes(wish.tool)) throw new Error(`'${wish.tool}' hangs on your wall`);
  return { from, price };
}

/** What still goes into the book. */
export function creditOf(game: Here): number {
  const { book } = tradeOf(game);
  return street(game.state, game.content).credit && !book.late ? Math.max(0, TRADE.book - book.owes) : 0;
}

/** Whether you can pay for it, one way or the other. If so it is paid. Tools don't go into the book: nobody has ever needed one by noon. */
function pays(game: Here, who: Neighbour, price: number, what: 'part' | 'tool', onBook: boolean): boolean {
  const trade = tradeOf(game);
  const credit = who === 'nurten' && what === 'part' ? creditOf(game) : 0;
  if (onBook ? credit < price : game.state.money < price) {
    game.emit({ type: 'trade.short', who, price, left: game.state.money, credit: credit >= price });
    return false;
  }
  if (onBook) {
    trade.book.owes += price;
    game.emit({ type: 'trade.owed', owes: trade.book.owes, why: 'bought', looks: trade.book.looks });
  } else game.send({ type: 'money.move', amount: -price, what });
  return true;
}

/** It lies on your shelf, or hangs on your wall. */
export function deliver(game: Here, { wish, paid, book }: Errand['what'][number], errand: boolean): void {
  const trade = tradeOf(game);
  if ('kind' in wish) {
    const { kind, grade } = wish;
    const copy = copyOf(game, kind);
    const before = hadFrom(trade, 'nurten', kind);
    const thing = add(game, {
      kind, grade, at: 'shelf', from: 'nurten', paid,
      own: { wear: 0, damage: 0, dirt: 0, adjust: game.content.kinds[kind]!.adjust?.right ?? 0, ...(grade === 'copy' && copy !== 'fair' ? { soft: TRADE.soft[copy] } : {}) },
    });
    return game.emit({ type: 'trade.got', from: 'nurten', paid, book, before, errand, ...seen(thing) });
  }
  if ('material' in wish) {
    const { holds, from } = game.content.trade.stock.materials[wish.material]!;
    trade.materials[wish.material] = (trade.materials[wish.material] ?? 0) + holds;
    return game.emit({ type: 'trade.stocked', material: wish.material, from: from as Neighbour, paid, book, errand });
  }
  trade.tools.push(wish.tool);
  game.emit({ type: 'trade.tool', tool: wish.tool, from: 'nurten', paid, book });
}

const isTool = (wish: Wish): boolean => 'tool' in wish;

export function buy(game: Here, { what, book = false }: On<'trade.buy'>): void {
  const { out } = tradeOf(game);
  const { from, price } = priceOf(game, what);
  if (out?.to !== from) throw new Error(`For that you have to be with ${from}`);
  if (pays(game, from, price, isTool(what) ? 'tool' : 'part', book)) deliver(game, { wish: what, paid: price, book }, false);
}

/** Several things from Nurten that somebody else is going to bring. All of it is paid now, or none. */
export function paysFor(game: Here, wishes: readonly Wish[], book: boolean, coin = 0): Errand['what'] | null {
  if (wishes.length === 0) throw new Error('Nothing to fetch');
  const all = wishes.map((wish) => ({ wish, ...priceOf(game, wish) }));
  if (all.some(({ from }) => from !== 'nurten')) throw new Error('Only Nurten sells by the number');
  const [tools, rest] = [true, false].map((which) => all.filter(({ wish }) => isTool(wish) === which).reduce((sum, { price }) => sum + price, 0)) as [number, number];
  const { money } = game.state;
  const credit = tools === 0 && money >= coin && creditOf(game) >= rest;
  if (book ? !credit : money < tools + rest + coin) {
    game.emit({ type: 'trade.short', who: 'nurten', price: tools + rest + coin, left: money, credit });
    return null;
  }
  if (rest > 0) pays(game, 'nurten', rest, 'part', book);
  if (tools > 0) pays(game, 'nurten', tools, 'tool', false);
  return all.map(({ wish, price }) => ({ wish, paid: price, book }));
}

/** She answers what she is asked, and nobody ever asks. */
export function ask(game: Here, { kind }: On<'trade.ask'>): void {
  const trade = tradeOf(game);
  const { out, things } = trade;
  if (out?.to !== 'nurten') throw new Error('For that you have to be with nurten');
  if (out.asked) throw new Error('One question a visit');
  if (game.content.prices.kinds[kind] === undefined) throw new Error(`Nobody knows what a '${kind}' is`);
  out.asked = true;
  trade.told[kind] = copyOf(game, kind);
  game.emit({ type: 'trade.told', kind, copy: trade.told[kind], before: things.filter((one) => one.kind === kind && one.grade === 'copy' && one.from === 'nurten').length });
}

/** The last working day of a week. Without a calendar there is none. */
const isSaturday = ({ state: { days }, content: { plan } }: Here): boolean => days !== undefined && plan !== undefined && days.number > 0 && leftOf(plan, days.number) === 0;

export function settle(game: Here, { amount }: On<'trade.settle'>): void {
  const { book, out } = tradeOf(game);
  if (out?.to !== 'nurten' && !isSaturday(game)) throw new Error('For that you have to be with nurten');
  const pay = Math.min(book.owes, amount ?? book.owes);
  if (!(pay > 0)) throw new Error('You owe her nothing');
  if (game.state.money < pay) return game.emit({ type: 'trade.short', who: 'nurten', price: pay, left: game.state.money, credit: false });
  book.owes -= pay;
  if (book.owes === 0) book.late = false;
  game.send({ type: 'money.move', amount: -pay, what: 'book' });
  game.emit({ type: 'trade.owed', owes: book.owes, why: 'paid', looks: book.looks });
}

/** On Saturday morning she comes past with the book under her arm. */
export function remind(game: Here): void {
  const { book } = tradeOf(game);
  if (book.owes > 0 && isSaturday(game)) game.emit({ type: 'trade.owed', owes: book.owes, why: 'saturday', looks: book.looks });
}

/** In the evening she closes it, and looks at you. */
export function closeBook(game: Here): void {
  const { book } = tradeOf(game);
  if (book.owes === 0 || !isSaturday(game)) return;
  Object.assign(book, { late: true, looks: book.looks + 1 });
  game.emit({ type: 'trade.owed', owes: book.owes, why: 'late', looks: book.looks });
}
