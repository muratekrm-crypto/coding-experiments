/** The foot of the day sheet: what is new in the next days, and whether the till will do for the rent. Only what the simulation knows. */
import { lines } from '../../data/index';
import type { Line } from '../../data/types';
import { aheadWords as words, dayNames } from '../../data/text/daysheet';
import { weekdayOf } from '../../shared/calendar';
import { joinList } from '../../shared/text';
import { forecastSunday, type Forecast } from '../../sim/state/money';
import type { WorldState } from '../../sim/types';
import { florins } from '../money';

export interface AheadLine {
  kind: 'ahead';
  /** "Tomorrow", "Thursday", "Next Sunday" */
  when: string;
  /** "New: From the sea", "Rent ƒ60.00" */
  what: string;
  /** Below it, in plain words: what the till will do. */
  note?: string;
}

/** Days the wholesaler tells of in advance, and days with news that are told on one evening. */
const FAR = 3;
const MOST = 2;
/** After so few days a forecast is hardly more than a guess, and says so. */
const EARLY = 2;
/** With less than this part of the rent left over it is close. */
const CLOSE = 0.25;

/** Lines of goods one can take on for the first time from one of the next days on, the next day first. */
export function newsAfter({ orders: { open, offered } }: Pick<WorldState, 'orders'>, day: number): { day: number; lines: Line[] }[] {
  return Array.from({ length: FAR }, (_, i) => day + 1 + i)
    .map((next) => ({ day: next, lines: lines.all.filter(({ id, from }) => from === next && !open.includes(id) && !offered.includes(id)) }))
    .filter((news) => news.lines.length > 0)
    .slice(0, MOST);
}

/** As the till knew it when it printed: what was ordered or built after that is the business of tomorrow. */
export function forecastAtClosing(state: WorldState): Forecast {
  const { money } = state;
  return forecastSunday({ ...state, money: { ...money, cash: money.book.before, book: { ...money.book, lines: [] } } });
}

function dayAhead(from: number, to: number): string {
  if (to === from + 1) return words.tomorrow;
  const name = dayNames[weekdayOf(to)];
  return to >= from + 7 ? words.inAWeek(name) : name;
}

function noteOn({ left, rent }: Forecast, days: number): string {
  const said = days <= EARLY ? words.early : words.usual;
  return left < 0 ? said.short(florins(-left)) : left < rent * CLOSE ? said.close : said.enough;
}

/** For the evening of `day`, the next day first. */
export function aheadOf(state: WorldState, day: number): AheadLine[] {
  const forecast = forecastAtClosing(state);
  const due: { day: number; what: string; note?: string }[] = newsAfter(state, day).map((news) => ({ day: news.day, what: words.goods(joinList(news.lines.map(({ name }) => name))) }));
  if (forecast.rent > 0) due.push({ day: forecast.day, what: words.rent(florins(forecast.rent)), note: noteOn(forecast, state.money.books.length) });
  return due.toSorted((a, b) => a.day - b.day).map(({ day: on, ...line }) => ({ kind: 'ahead', when: dayAhead(day, on), ...line }));
}
