/** Goods as things that are counted, moved and go off: what slots, cartons, baskets and hands have in common. */
import type { ProductId } from '../../data/types';

/** Units of one product that lie together. */
export interface Stock {
  count: number;
  /** Only for goods that go off: how many go off when, the oldest first. Their counts add up to `count`. */
  batches: Batch[];
}

export interface Batch {
  count: number;
  /** Last day on which it is good. */
  best: number;
  /** The price in cents on its yellow sticker, instead of the one on the tag; null without a sticker. */
  sticker: number | null;
}

/** One thing that has left its shelf: in a hand, in a basket, on the belt of the till. */
export interface Unit {
  product: ProductId;
  /** Last day on which it is good, or null if it keeps. */
  best: number | null;
  sticker: number | null;
  /** The slot it was taken from, for the statistics; null if it comes from somewhere else. */
  slot: string | null;
  /** Cents on the tag when it was taken off the shelf. Nobody pays more than that. */
  seen?: number;
}

/** Goods on their way from one place to another. */
export type Portion = Stock;

/** Takes units away, the oldest first or the newest first. There must be as many. */
export function takeOut(stock: Stock, count: number, first: 'oldest' | 'newest'): Portion {
  if (!(count >= 0 && count <= stock.count)) throw new RangeError(`${count} units from a stock of ${stock.count}`);
  const taken: Batch[] = [];
  let rest = stock.batches.length > 0 ? count : 0;
  while (rest > 0) {
    const batch = (first === 'oldest' ? stock.batches[0] : stock.batches.at(-1)) as Batch;
    const part = Math.min(rest, batch.count);
    addBatch(taken, { ...batch, count: part });
    batch.count -= part;
    rest -= part;
    if (batch.count > 0) break;
    if (first === 'oldest') stock.batches.shift();
    else stock.batches.pop();
  }
  stock.count -= count;
  return { count, batches: taken };
}

/** Adds them where they belong by age. */
export function putIn(stock: Stock, { count, batches }: Portion): void {
  for (const batch of batches) addBatch(stock.batches, batch);
  stock.count += count;
}

/** In order of age; of two of the same age the one with the sticker is in front. */
function addBatch(batches: Batch[], added: Batch): void {
  const same = batches.find(({ best, sticker }) => best === added.best && sticker === added.sticker);
  if (same) {
    same.count += added.count;
    return;
  }
  const rank = ({ best, sticker }: Batch) => best + (sticker === null ? 0.5 : 0);
  const behind = batches.findIndex((batch) => rank(batch) > rank(added));
  batches.splice(behind < 0 ? batches.length : behind, 0, { ...added });
}

/** A portion as single things, the oldest first. */
export function unitsOf(product: ProductId, { count, batches }: Portion, slot: string | null): Unit[] {
  if (batches.length === 0) return Array.from({ length: count }, () => ({ product, best: null, sticker: null, slot }));
  return batches.flatMap(({ count: many, best, sticker }) => Array.from({ length: many }, () => ({ product, best, sticker, slot })));
}

export function portionOf({ best, sticker }: Unit): Portion {
  return { count: 1, batches: best === null ? [] : [{ count: 1, best, sticker }] };
}

/** How many of them are past their last day. */
export function countSpoiled({ batches }: Stock, day: number): number {
  return batches.reduce((sum, { count, best }) => sum + (best < day ? count : 0), 0);
}
