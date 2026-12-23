/** The ledger. Every cent that comes or goes is a line in it, and so are goods that are lost. */
import { economy } from '../../data/economy';
import { furniture, rooms } from '../../data/index';
import type { RoomId } from '../../data/types';
import { HOUR, weekdayOf } from '../../shared/calendar';
import type { WorldState } from '../types';

/** What a line is about. `kind` says on which page of the ledger it belongs. */
export const CATEGORIES = {
  sales: 'income',
  tips: 'income',
  /** Orders of the café, the guest house and the boatyard. */
  standing_orders: 'income',
  deposits: 'income',
  cardboard: 'income',
  /** Furniture we no longer need. */
  resale: 'income',

  goods: 'cost',
  delivery: 'cost',
  rent: 'cost',
  power: 'cost',
  wages: 'cost',
  repairs: 'cost',
  adverts: 'cost',
  /** Wrong change, in our favour or not. */
  till_differences: 'cost',

  furniture: 'investment',
  rooms: 'investment',
  surfaces: 'investment',
  suppliers: 'investment',
  upgrades: 'investment',

  loans: 'finance',
  gifts: 'finance',

  /** Goods that are gone without being paid for. These lines move no money; they say what the goods had cost. */
  spoiled: 'loss',
  thrown_away: 'loss',
  stolen: 'loss',
  broken: 'loss',
} as const satisfies Record<string, 'income' | 'cost' | 'investment' | 'finance' | 'loss'>;

export type Category = keyof typeof CATEGORIES;
export type Loss = { [K in Category]: (typeof CATEGORIES)[K] extends 'loss' ? K : never }[Category];

export interface MoneyState {
  /** Cents in the till and at the bank together. */
  cash: number;
  /** The open book. It is closed when the evening begins; what is spent after that belongs to the next day. */
  book: Book;
  /** The last 14 closed books, the oldest first. */
  books: Book[];
  /** What was before that, week by week, the oldest first. */
  weeks: WeekBook[];
}

export interface Book {
  day: number;
  /** Cash when it was opened. */
  before: number;
  /** One line for each thing of each category. */
  lines: BookLine[];
}

export interface BookLine {
  category: Category;
  /** The product, the room, the kind of furniture, …; null if there is nothing to say. */
  about: string | null;
  /** How many units or times. */
  count: number;
  /** What came in, or, below 0, what went out. Always 0 for losses. */
  cents: number;
  /** What we had paid for the goods that were sold or lost, else 0. */
  worth: number;
}

/** Sums of a week of which only these are left. */
export interface WeekBook {
  week: number;
  /** Cash when it began. */
  before: number;
  sums: Partial<Record<Category, Sum>>;
}

export interface Sum {
  count: number;
  cents: number;
  worth: number;
}

/** 1 for days 1 to 7. */
export function weekOf(day: number): number {
  return Math.floor((day - 1) / 7) + 1;
}

/** The open book, or a closed one of the last 14 days. */
export function bookOf({ money }: WorldState, day: number): Book | null {
  return money.book.day === day ? money.book : (money.books.findLast((book) => book.day === day) ?? null);
}

/** Cash at the end of a book, or now if it is open. */
export function cashAfter({ before, lines }: Book): number {
  return lines.reduce((sum, { cents }) => sum + cents, before);
}

export function sumOf({ lines }: Book, category: Category): number {
  return lines.reduce((sum, line) => sum + (line.category === category ? line.cents : 0), 0);
}

/** Everything of one week by category, as far as it is over; null if it was before the game. */
export function weekBookOf({ money }: WorldState, week: number): WeekBook | null {
  const old = money.weeks.find((candidate) => candidate.week === week);
  const books = [...money.books, money.book].filter(({ day }) => weekOf(day) === week);
  const first = old ?? books[0];
  if (!first) return null;
  const sums = Object.fromEntries(Object.entries(old?.sums ?? {}).map(([category, sum]) => [category, { ...sum }]));
  return books.reduce<WeekBook>(addBook, { week, before: first.before, sums });
}

/** Adds the lines of a book to the sums of its week. */
export function addBook(week: WeekBook, { lines }: Book): WeekBook {
  for (const { category, count, cents, worth } of lines) {
    const sum = (week.sums[category] ??= { count: 0, cents: 0, worth: 0 });
    sum.count += count;
    sum.cents += cents;
    sum.worth += worth;
  }
  return week;
}

/* ------------------------------------------------------------------ bills and what is to come */

/** Cents that are due every Sunday for the rooms we have. */
export function weeklyRent({ shop }: WorldState): number {
  const rate = economy.weeklyRentCentsPerSquareMetre;
  return Object.entries(shop.rooms).reduce((sum, [id, { use }]) => {
    const { x, z, use: meant } = rooms.get(id as RoomId);
    return sum + (x[1] - x[0]) * (z[1] - z[0]) * rate[meant === 'outside' ? 'outside' : use];
  }, 0);
}

/** Cents for one day, with everything that is switched on now. */
export function dailyPower({ shop, clock }: WorldState): number {
  const { centsPerKilowattHour, applianceHoursPerDay } = economy.power;
  const lampHours = (clock.closes - clock.opens) / HOUR;
  const wattHours = Object.values(shop.furniture).reduce((sum, { kind, on }) => {
    const { watts = 0, lamp } = furniture.get(kind);
    return sum + (on ? watts * (lamp ? lampHours : applianceHoursPerDay) : 0);
  }, 0);
  return Math.round((wattHours / 1000) * centsPerKilowattHour);
}

/** What the money will do until the coming Sunday evening if the days go on like the last ones. All in cents. */
export interface Forecast {
  /** The Sunday it is about. */
  day: number;
  cash: number;
  takings: number;
  /** New goods in place of those that are sold. */
  goods: number;
  power: number;
  rent: number;
  /** What is left then. Below 0 the rent cannot be paid. */
  left: number;
}

export function forecastSunday(state: WorldState): Forecast {
  const { cash, book, books } = state.money;
  const day = book.day + ((7 - (book.day % 7)) % 7);
  const days = Array.from({ length: day - book.day + 1 }, (_, i) => book.day + i);
  const takings = days.reduce((sum, d) => {
    const expected = expectedTakings(books, d);
    // Of what today brings, some is part of the cash already.
    return sum + (d === book.day ? Math.max(0, expected - sumOf(book, 'sales')) : expected);
  }, 0);
  const goods = Math.round(takings * goodsPart(books));
  const power = dailyPower(state) * days.length;
  const rent = weeklyRent(state);
  return { day, cash, takings, goods, power, rent, left: cash + takings - goods - power - rent };
}

/** Like the same weekday a week ago, or like the last days if there was none. */
function expectedTakings(books: readonly Book[], day: number): number {
  const weekAgo = books.findLast((book) => book.day === day - 7);
  if (weekAgo) return sumOf(weekAgo, 'sales');
  const last = books.slice(-3);
  if (last.length === 0) return economy.forecast.firstTakingsCents;
  const mean = last.reduce((sum, book) => sum + sumOf(book, 'sales'), 0) / last.length;
  // Sundays are half as long.
  return Math.round(weekdayOf(day) === 'sun' ? mean / 2 : mean);
}

function goodsPart(books: readonly Book[]): number {
  const sales = books.flatMap(({ lines }) => lines.filter(({ category }) => category === 'sales'));
  const cents = sales.reduce((sum, line) => sum + line.cents, 0);
  return cents > 0 ? sales.reduce((sum, line) => sum + line.worth, 0) / cents : economy.forecast.goodsPart;
}
