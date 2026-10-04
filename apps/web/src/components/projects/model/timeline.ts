import { addDays, addMonths, compareDateOnly, diffInDays, isValidDateOnly } from '@nexus/shared';

/**
 * Timeline (roadmap) scale math on calendar dates. Everything is YYYY-MM-DD arithmetic through
 * the shared UTC-based helpers: project and milestone dates are calendar dates, so nothing here
 * depends on the viewer's timezone (only "today" does, and callers pass it in).
 *
 * A day occupies [x(date), x(date) + dayWidth). Ranges are inclusive on both ends.
 */

export interface TimelineRange {
  /** First visible day (inclusive). */
  from: string;
  /** Last visible day (inclusive). */
  to: string;
}

export interface TimelineScale extends TimelineRange {
  days: number;
  dayWidth: number;
  width: number;
  /** Left edge of a day (may fall outside [0, width] for dates outside the range). */
  x: (date: string) => number;
  /** The day under a horizontal position, clamped to the range. */
  dateAt: (x: number) => string;
  contains: (date: string) => boolean;
}

export function createScale(range: TimelineRange, dayWidth: number): TimelineScale {
  const days = Math.max(1, diffInDays(range.to, range.from) + 1);
  const dw = Math.max(0.5, dayWidth);
  return {
    from: range.from,
    to: range.to,
    days,
    dayWidth: dw,
    width: days * dw,
    x: (date) => diffInDays(date, range.from) * dw,
    dateAt: (x) => {
      const index = Number.isFinite(x) ? Math.floor(x / dw) : 0;
      return addDays(range.from, Math.min(days - 1, Math.max(0, index)));
    },
    contains: (date) =>
      compareDateOnly(date, range.from) >= 0 && compareDateOnly(date, range.to) <= 0,
  };
}

export const startOfMonth = (date: string): string => `${date.slice(0, 7)}-01`;
export const endOfMonth = (date: string): string => addDays(addMonths(startOfMonth(date), 1), -1);

export interface MonthTick {
  /** First visible day of the month (the range start for a partial first month). */
  date: string;
  /** YYYY-MM of the month. */
  month: string;
  x: number;
  width: number;
}

/** One tick per (partially) visible month, in order, covering the whole range without gaps. */
export function monthTicks(scale: TimelineScale): MonthTick[] {
  const ticks: MonthTick[] = [];
  let cursor = scale.from;
  while (compareDateOnly(cursor, scale.to) <= 0) {
    const monthEnd = endOfMonth(cursor);
    const last = compareDateOnly(monthEnd, scale.to) < 0 ? monthEnd : scale.to;
    const x = scale.x(cursor);
    ticks.push({
      date: cursor,
      month: cursor.slice(0, 7),
      x,
      width: scale.x(last) + scale.dayWidth - x,
    });
    cursor = addDays(last, 1);
  }
  return ticks;
}

/** Center of today's column, or null when today is outside the range. */
export function todayX(scale: TimelineScale, today: string): number | null {
  if (!isValidDateOnly(today) || !scale.contains(today)) return null;
  return scale.x(today) + scale.dayWidth / 2;
}

export interface BarGeometry {
  left: number;
  width: number;
  /** The span starts before / ends after the visible range (draw an open edge). */
  clippedStart: boolean;
  clippedEnd: boolean;
  start: string;
  end: string;
}

/**
 * Bar for a start→end span clamped to the visible range. A single known date is a one-day span;
 * a reversed span is normalized. Returns null without dates or when the span is not visible.
 */
export function barGeometry(
  scale: TimelineScale,
  start: string | null | undefined,
  end: string | null | undefined,
): BarGeometry | null {
  const s0 = start && isValidDateOnly(start) ? start : null;
  const e0 = end && isValidDateOnly(end) ? end : null;
  if (!s0 && !e0) return null;
  let s = (s0 ?? e0)!;
  let e = (e0 ?? s0)!;
  if (compareDateOnly(s, e) > 0) [s, e] = [e, s];
  if (compareDateOnly(e, scale.from) < 0 || compareDateOnly(s, scale.to) > 0) return null;
  const clippedStart = compareDateOnly(s, scale.from) < 0;
  const clippedEnd = compareDateOnly(e, scale.to) > 0;
  const visibleStart = clippedStart ? scale.from : s;
  const visibleEnd = clippedEnd ? scale.to : e;
  const left = scale.x(visibleStart);
  const right = scale.x(visibleEnd) + scale.dayWidth;
  return {
    left,
    width: Math.max(scale.dayWidth, right - left),
    clippedStart,
    clippedEnd,
    start: s,
    end: e,
  };
}

/**
 * Month-aligned range covering every given date and today, padded by `padMonths` on both sides,
 * at least `minMonths` long and at most `maxDays` (the end is cut, the start kept).
 */
export function rangeAround(
  dates: ReadonlyArray<string | null | undefined>,
  today: string,
  options: { padMonths?: number; minMonths?: number; maxDays?: number } = {},
): TimelineRange {
  const pad = options.padMonths ?? 1;
  const minMonths = Math.max(1, options.minMonths ?? 3);
  const valid = [today, ...dates].filter((d): d is string => !!d && isValidDateOnly(d)).sort();
  const first = valid[0]!;
  const last = valid[valid.length - 1]!;
  const from = addMonths(startOfMonth(first), -pad);
  let to = endOfMonth(addMonths(startOfMonth(last), pad));
  const minTo = endOfMonth(addMonths(from, minMonths - 1));
  if (compareDateOnly(to, minTo) < 0) to = minTo;
  if (options.maxDays && diffInDays(to, from) + 1 > options.maxDays)
    to = addDays(from, options.maxDays - 1);
  return { from, to };
}

/** Range of `months` whole months starting at the month of `start`. */
export function monthsRange(start: string, months: number): TimelineRange {
  const from = startOfMonth(start);
  return { from, to: endOfMonth(addMonths(from, Math.max(1, months) - 1)) };
}

/** Move a date by whole days, staying inside [min, max] when given. */
export function shiftDate(date: string, days: number, bounds?: Partial<TimelineRange>): string {
  let next = addDays(date, days);
  if (bounds?.from && compareDateOnly(next, bounds.from) < 0) next = bounds.from;
  if (bounds?.to && compareDateOnly(next, bounds.to) > 0) next = bounds.to;
  return next;
}
