/** Counts looks, hands and sales by product and by slot. Listens to the others; minds report what people see through count(). */
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { weekOf } from '../state/money';
import type { DayStats, StatsState, Tally } from '../state/stats';
import type { SimContext, SimSystem, WorldState } from '../types';
import { DAYS_IN_DETAIL } from './money';

declare module '../types' {
  interface WorldState {
    stats: StatsState;
  }
}

function emptyDay(day: number): DayStats {
  return { day, visitors: 0, buyers: 0, products: {}, slots: {} };
}

function tallyOf(tallies: Record<string, Tally>, key: string): Tally {
  return (tallies[key] ??= { looks: 0, noticed: 0, taken: 0, returned: 0, sold: 0 });
}

/** Adds to today's count of a product, and of the slot where it happened. */
export function count(c: SimContext, what: keyof Tally, product: ProductId, slot: string | null, times = 1): void {
  const { today } = c.state.stats;
  tallyOf(today.products, product)[what] += times;
  if (slot !== null) tallyOf(today.slots, slot)[what] += times;
}

/** Somebody came in to look or to buy. */
export function countVisitor(c: SimContext): void {
  c.state.stats.today.visitors++;
}

/** Ends the count of the day. */
export function closeStats(c: SimContext): void {
  const { stats, shop } = c.state;
  for (const { slots } of Object.values(shop.furniture)) {
    for (const level of slots) for (const { product, count: units } of level) if (product && units > 0) tallyOf(stats.today.products, product);
  }
  for (const day of stats.days) day.slots = {};
  stats.days.push(stats.today);
  stats.today = emptyDay(stats.today.day + 1);
  while (stats.days.length > DAYS_IN_DETAIL) {
    const { day, visitors, buyers } = stats.days.shift() as DayStats;
    let week = stats.weeks.find((candidate) => candidate.week === weekOf(day));
    if (!week) stats.weeks.push((week = { week: weekOf(day), visitors: 0, buyers: 0 }));
    week.visitors += visitors;
    week.buyers += buyers;
  }
}

function everOf({ stats }: WorldState, product: ProductId) {
  return (stats.ever[product] ??= { arrived: 0, sold: 0, lost: 0 });
}

const isShopper = ({ bodies }: WorldState, by: number) => bodies[by]?.role === 'shopper';

export const stats: SimSystem = {
  id: 'stats',
  part: 'statistics',

  init(c) {
    c.state.stats = { today: emptyDay(c.state.clock.day), days: [], weeks: [], ever: {} };
    // What stands in the shop at the beginning has arrived some time ago.
    const { furniture, cartons } = c.state.shop;
    const inShop = [...Object.values(furniture).flatMap(({ slots }) => slots.flat()), ...Object.values(cartons)];
    for (const { product, count: units } of inShop) if (product && products.has(product)) everOf(c.state, product).arrived += units;
  },

  on: {
    'carton.arrived'(c, { product, count: units }) {
      everOf(c.state, product).arrived += units;
    },
    'slot.filled'(c, { product, count: units }) {
      everOf(c.state, product).arrived += units;
    },
    'slot.taken'(c, { product, slot, count: units, by }) {
      if (isShopper(c.state, by)) count(c, 'taken', product, slot, units);
    },
    'slot.returned'(c, { product, slot, by }) {
      if (isShopper(c.state, by)) count(c, 'returned', product, slot);
    },
    'goods.sold'(c, { units }) {
      c.state.stats.today.buyers++;
      for (const { product, slot } of units) {
        everOf(c.state, product).sold++;
        count(c, 'sold', product, slot);
      }
    },
    'goods.lost'(c, { product, count: units }) {
      everOf(c.state, product).lost += units;
    },
    // After a jump in time the count of that day goes on.
    'day.began'(c, { day }) {
      c.state.stats.today.day = day;
    },
  },
};
