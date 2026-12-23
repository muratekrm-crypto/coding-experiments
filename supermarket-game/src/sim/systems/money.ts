/**
 * Keeps the ledger. Nobody else touches the cash: spend(), earn(), sellGoods() and loseGoods() do, and each of them
 * writes its line.
 */
import { economy } from '../../data/economy';
import type { ProductId } from '../../data/types';
import type { Unit } from '../state/goods';
import { addBook, weekOf, type Book, type BookLine, type Category, type Loss, type MoneyState, type WeekBook } from '../state/money';
import { costOf } from '../state/prices';
import type { SimContext, SimSystem, WorldState } from '../types';

declare module '../types' {
  interface WorldState {
    money: MoneyState;
  }
  interface NewGame {
    /** Cents to begin with. */
    cash?: number;
  }
  interface ReasonMap {
    not_enough_money: true;
  }
  interface EventMap {
    /** `cents` is below 0 for money that goes out. `about` is the product, the piece, … or null if it is about several. */
    'money.changed': { cents: number; category: Category; about: string | null; cash: number };
    /** Goods that were paid for: each unit with what was paid for it. `buyer` is the body, `by` who served. */
    'goods.sold': { units: { product: ProductId; price: number; slot: string | null }[]; total: number; buyer: number | null; by: number };
    /** Goods that are gone without being paid for. */
    'goods.lost': { product: ProductId; count: number; why: Loss; by: number };
    /** `cash` at the end of that day. */
    'book.closed': { day: number; cash: number };
  }
}

/** Closed books that are kept line by line. */
export const DAYS_IN_DETAIL = 14;

export interface Entry {
  category: Category;
  about?: string | null;
  count?: number;
  worth?: number;
}

export function canPay({ money }: WorldState, cents: number): boolean {
  return cents <= money.cash;
}

/** Pays, if there is enough money. Bills come whether there is or not: with `anyway` the cash may fall below 0. */
export function spend(c: SimContext, cents: number, entry: Entry, { anyway = false } = {}): boolean {
  if (cents < 0) throw new RangeError(`Spending ${cents} cents`);
  if (!anyway && !canPay(c.state, cents)) return false;
  write(c, [{ ...entry, cents: -cents }]);
  return true;
}

export function earn(c: SimContext, cents: number, entry: Entry): void {
  if (cents < 0) throw new RangeError(`Earning ${cents} cents`);
  write(c, [{ ...entry, cents }]);
}

/**
 * Goods that were paid for and are the customer's now. Whoever calls it has taken the units out of basket or belt and
 * says what was paid for each of them; priceOfUnit() knows what the tag or the sticker says.
 */
export function sellGoods(c: SimContext, sold: readonly { unit: Unit; price: number }[], { buyer = null, by = 0 }: { buyer?: number | null; by?: number } = {}): number {
  if (sold.length === 0) return 0;
  write(c, sold.map(({ unit: { product }, price }) => ({ category: 'sales', about: product, cents: price, worth: costOf(c.state, product) })));
  const total = sold.reduce((sum, { price }) => sum + price, 0);
  c.emit('goods.sold', { units: sold.map(({ unit: { product, slot }, price }) => ({ product, price, slot })), total, buyer, by });
  return total;
}

/** Goods that are gone without being paid for: spoiled, broken, stolen. Whoever calls it has taken them away already. */
export function loseGoods(c: SimContext, product: ProductId, count: number, why: Loss, by = 0): void {
  if (count === 0) return;
  addLine(c.state.money.book, { category: why, about: product, count, cents: 0, worth: count * costOf(c.state, product) });
  c.emit('goods.lost', { product, count, why, by });
}

function write(c: SimContext, entries: (Entry & { cents: number })[]): void {
  const { money } = c.state;
  const [first] = entries;
  let sum = 0;
  for (const { category, about = null, count = 1, cents, worth = 0 } of entries) {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`${cents} is no sum of money`);
    addLine(money.book, { category, about, count, cents, worth });
    sum += cents;
  }
  money.cash += sum;
  if (first && sum !== 0) {
    const about = entries.length === 1 ? (first.about ?? null) : null;
    c.emit('money.changed', { cents: sum, category: first.category, about, cash: money.cash });
  }
}

function addLine(book: Book, line: BookLine): void {
  const same = book.lines.find(({ category, about }) => category === line.category && about === line.about);
  if (!same) {
    book.lines.push(line);
    return;
  }
  same.count += line.count;
  same.cents += line.cents;
  same.worth += line.worth;
}

/** Ends the open book, begins that of the next day and sums up those that are too old to be kept. */
export function closeBook(c: SimContext): void {
  const { money } = c.state;
  const { day } = money.book;
  money.books.push(money.book);
  money.book = { day: day + 1, before: money.cash, lines: [] };
  while (money.books.length > DAYS_IN_DETAIL) addToWeeks(money.weeks, money.books.shift() as Book);
  c.emit('book.closed', { day, cash: money.cash });
}

function addToWeeks(weeks: WeekBook[], book: Book): void {
  let week = weeks.find((candidate) => candidate.week === weekOf(book.day));
  if (!week) weeks.push((week = { week: weekOf(book.day), before: book.before, sums: {} }));
  addBook(week, book);
}

export const money: SimSystem = {
  id: 'money',
  part: 'money',

  init(c, { cash = economy.startCashCents }) {
    c.state.money = { cash, book: { day: c.state.clock.day, before: cash, lines: [] }, books: [], weeks: [] };
  },

  on: {
    // After a jump in time the book of that day goes on.
    'day.began'(c, { day }) {
      c.state.money.book.day = day;
    },
  },
};
