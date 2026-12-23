/** What is counted: by product and by slot, day by day. What was sold for how much is in the ledger, see money.ts. */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import type { WorldState } from '../types';
import type { Book } from './money';
import type { Hands } from './people';
import { goodsAtTills } from './tills';

export interface StatsState {
  /** Counted since the last evening. */
  today: DayStats;
  /** The last 14 finished days, the oldest first. Only the last one still knows its slots. */
  days: DayStats[];
  /** What was before that, week by week, the oldest first. */
  weeks: WeekStats[];
  /** Units since the beginning of the game. What arrived and is neither sold nor lost is still in the shop. */
  ever: Record<ProductId, { arrived: number; sold: number; lost: number }>;
}

export interface DayStats {
  day: number;
  /** People who came in, and those of them who bought something. */
  visitors: number;
  buyers: number;
  /** Every product that stood on a shelf or was looked for. */
  products: Record<ProductId, Tally>;
  /** By the name of the slot. */
  slots: Record<string, Tally>;
}

export interface Tally {
  /** How often it was seen by a shopper. */
  looks: number;
  /** How often a look became a thought. */
  noticed: number;
  /** Units taken off the shelf by shoppers, and those of them that were put back. */
  taken: number;
  returned: number;
  /** Units paid for. */
  sold: number;
}

export interface WeekStats {
  week: number;
  visitors: number;
  buyers: number;
}

/** The day that runs now, or one of the last 14. */
export function statsOf({ stats }: WorldState, day: number): DayStats | null {
  return stats.today.day === day ? stats.today : (stats.days.findLast((candidate) => candidate.day === day) ?? null);
}

/* ------------------------------------------------------------------ what we have */

/** Units of one product. */
export interface StockFigures {
  onShelves: number;
  /** In cartons and trays, wherever they are. */
  inCartons: number;
  /** In hands and baskets and at the till, not paid for yet. */
  inHands: number;
  /** Paid for and on its way. */
  ordered: number;
  /** Units: today so far, on the last finished day, in the last seven finished days. */
  soldToday: number;
  soldYesterday: number;
  soldInWeek: number;
}

/** For all products at once, those we do not have included. */
export function stockFigures(state: WorldState): Record<ProductId, StockFigures> {
  const { shop, orders, money, bodies, player } = state;
  const figures: Record<ProductId, StockFigures> = {};
  for (const { id } of products.all) {
    figures[id] = { onShelves: 0, inCartons: 0, inHands: 0, ordered: 0, soldToday: 0, soldYesterday: 0, soldInWeek: 0 };
  }
  const add = (product: ProductId | null, where: keyof StockFigures, count: number) => {
    const row = product ? figures[product] : undefined;
    if (row) row[where] += count;
  };
  for (const { slots } of Object.values(shop.furniture)) {
    for (const level of slots) for (const { product, count } of level) add(product, 'onShelves', count);
  }
  for (const { product, count } of Object.values(shop.cartons)) add(product, 'inCartons', count);
  for (const hands of [player.hands, ...Object.values(bodies).map((body) => body.hands)]) {
    for (const product of inHandsOf(hands)) add(product, 'inHands', 1);
  }
  for (const product of goodsAtTills(state)) add(product, 'inHands', 1);
  for (const { lines } of orders.underway) {
    for (const { product, units } of lines) add(product, 'ordered', units);
  }

  // In the evening the book of the day is closed already, but it is still today.
  const { day } = state.clock;
  const addSales = (book: Book | undefined, where: keyof StockFigures) => {
    for (const { category, about, count } of book?.lines ?? []) if (category === 'sales') add(about, where, count);
  };
  addSales([...money.books, money.book].findLast((book) => book.day === day), 'soldToday');
  const finished = money.books.filter((book) => book.day < day).slice(-7);
  addSales(finished.at(-1), 'soldYesterday');
  for (const book of finished) addSales(book, 'soldInWeek');
  return figures;
}

/** Products in hands and baskets. What is in a bag is paid for and no longer ours. */
export function inHandsOf({ left, right }: Hands): ProductId[] {
  return [left, right].flatMap((held) => {
    if (held?.kind === 'product') return [held.product];
    return held?.kind === 'basket' ? held.goods.map(({ product }) => product) : [];
  });
}
