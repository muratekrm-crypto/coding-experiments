/** What the till prints in the evening. Everything about money and goods comes from the ledger, the rest from the statistics. */
import type { ProductId } from '../../data/types';
import type { WorldState } from '../types';
import { bookOf, cashAfter, CATEGORIES, type Category } from './money';
import { statsOf } from './stats';

/** All sums in cents, and all of them positive, except the profit perhaps. */
export interface DaySheet {
  day: number;
  /** False while the day is not over. */
  isClosed: boolean;
  visitors: number;
  buyers: number;
  /** What was sold, the highest takings first. */
  sold: SheetLine[];
  takings: number;
  /** Tips, deposits, cardboard, … */
  otherIncome: SheetSum[];
  /** What keeping the shop costs: rent, power, wages, delivery, … New goods and investments are listed apart. */
  costs: SheetSum[];
  spentOnGoods: number;
  invested: number;
  /** Spoiled, thrown away, stolen or broken. */
  lost: { units: number; worth: number };
  /** Takings and other income, less what the sold and lost goods had cost us, less the costs. */
  profit: number;
  cashBefore: number;
  cashAfter: number;
  /** The product that brought the most profit, and the one that stood there for the least; null if nothing was sold. */
  best: ProductId | null;
  worst: ProductId | null;
}

export interface SheetLine {
  product: ProductId;
  units: number;
  takings: number;
  profit: number;
  looks: number;
}

export interface SheetSum {
  category: Category;
  cents: number;
}

/** For today or one of the last 14 days; null for others. */
export function daySheet(state: WorldState, day = state.clock.day): DaySheet | null {
  const book = bookOf(state, day);
  if (!book) return null;
  const stats = statsOf(state, day);

  const sold: SheetLine[] = [];
  const sums = new Map<Category, number>();
  const lost = { units: 0, worth: 0 };
  for (const { category, about, count, cents, worth } of book.lines) {
    if (category === 'sales' && about) {
      sold.push({ product: about, units: count, takings: cents, profit: cents - worth, looks: stats?.products[about]?.looks ?? 0 });
    } else if (CATEGORIES[category] === 'loss') {
      lost.units += count;
      lost.worth += worth;
    } else {
      sums.set(category, (sums.get(category) ?? 0) + cents);
    }
  }
  sold.sort((a, b) => b.takings - a.takings || (a.product < b.product ? -1 : 1));

  const page = (kind: (typeof CATEGORIES)[Category], sign: 1 | -1): SheetSum[] =>
    [...sums].filter(([category]) => CATEGORIES[category] === kind && category !== 'goods').map(([category, cents]) => ({ category, cents: sign * cents }));
  const total = (list: readonly { cents: number }[]) => list.reduce((sum, { cents }) => sum + cents, 0);
  const otherIncome = page('income', 1);
  const costs = page('cost', -1);
  const takings = sold.reduce((sum, line) => sum + line.takings, 0);
  const profitOnGoods = sold.reduce((sum, line) => sum + line.profit, 0);

  return {
    day,
    isClosed: book !== state.money.book,
    visitors: stats?.visitors ?? 0,
    buyers: stats?.buyers ?? 0,
    sold,
    takings,
    otherIncome,
    costs,
    spentOnGoods: -(sums.get('goods') ?? 0),
    invested: total(page('investment', -1)),
    lost,
    profit: profitOnGoods + total(otherIncome) - total(costs) - lost.worth,
    cashBefore: book.before,
    cashAfter: cashAfter(book),
    best: sold.reduce<SheetLine | null>((best, line) => (!best || line.profit > best.profit ? line : best), null)?.product ?? null,
    worst: sold.length > 0 ? worstOf(sold, Object.entries(stats?.products ?? {}).map(([product, { looks }]) => ({ product, looks }))) : null,
  };
}

/** Of everything that stood on the shelves: the fewest sold, and of those the one that was looked at the most. */
function worstOf(sold: readonly SheetLine[], shelved: readonly { product: ProductId; looks: number }[]): ProductId | null {
  const units = new Map(sold.map((line) => [line.product, line.units]));
  const ranked = shelved.toSorted(
    (a, b) => (units.get(a.product) ?? 0) - (units.get(b.product) ?? 0) || b.looks - a.looks || (a.product < b.product ? -1 : 1),
  );
  return ranked[0]?.product ?? null;
}
