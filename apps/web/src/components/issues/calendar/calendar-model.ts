import { addDays, addMonths, isValidDateOnly, parseDateOnly, weekdayOf } from '@nexus/shared';
import type { IssueSummary } from '@/lib/api/issues';
import { priorityRank } from '../issue-model';

/**
 * Calendar date math on YYYY-MM-DD strings only (shared UTC-based helpers): due dates are
 * calendar dates, so nothing here goes through the viewer's timezone.
 */

export type CalendarMode = 'month' | 'week';

/** First day of the week for a locale: 0 = Sunday, 1 = Monday. */
export function weekStartFor(locale: string): number {
  try {
    const info = (new Intl.Locale(locale) as Intl.Locale & { weekInfo?: { firstDay: number } })
      .weekInfo;
    if (info?.firstDay) return info.firstDay % 7;
  } catch {
    /* unsupported */
  }
  return locale.startsWith('en') ? 0 : 1;
}

export function startOfWeek(date: string, weekStart: number): string {
  const offset = (weekdayOf(date) - weekStart + 7) % 7;
  return addDays(date, -offset);
}

export const startOfMonth = (date: string) => `${date.slice(0, 7)}-01`;

/** Weeks (rows of 7 dates) covering the month of `anchor`. */
export function monthGrid(anchor: string, weekStart: number): string[][] {
  const first = startOfMonth(anchor);
  const month = first.slice(0, 7);
  let day = startOfWeek(first, weekStart);
  const weeks: string[][] = [];
  do {
    const week = Array.from({ length: 7 }, (_, i) => addDays(day, i));
    weeks.push(week);
    day = addDays(day, 7);
  } while (day.slice(0, 7) === month);
  return weeks;
}

export function weekRow(anchor: string, weekStart: number): string[] {
  const start = startOfWeek(anchor, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function visibleRange(mode: CalendarMode, anchor: string, weekStart: number) {
  const days = mode === 'month' ? monthGrid(anchor, weekStart).flat() : weekRow(anchor, weekStart);
  return { from: days[0]!, to: days[days.length - 1]! };
}

export function shiftAnchor(mode: CalendarMode, anchor: string, dir: -1 | 1): string {
  return mode === 'month' ? addMonths(startOfMonth(anchor), dir) : addDays(anchor, 7 * dir);
}

export type GridKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'Home'
  | 'End'
  | 'PageUp'
  | 'PageDown';

/** Grid keyboard navigation between days (WAI-ARIA date grid conventions). */
export function stepDate(date: string, key: GridKey, weekStart: number): string {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return startOfWeek(date, weekStart);
    case 'End':
      return addDays(startOfWeek(date, weekStart), 6);
    case 'PageUp':
      return addMonths(date, -1);
    case 'PageDown':
      return addMonths(date, 1);
  }
}

export const isGridKey = (key: string): key is GridKey =>
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(
    key,
  );

/** Issues per due date, most urgent first. */
export function issuesByDate(issues: readonly IssueSummary[]): Map<string, IssueSummary[]> {
  const map = new Map<string, IssueSummary[]>();
  for (const issue of issues) {
    if (!issue.dueDate) continue;
    const list = map.get(issue.dueDate) ?? [];
    list.push(issue);
    map.set(issue.dueDate, list);
  }
  for (const list of map.values())
    list.sort(
      (a, b) =>
        priorityRank(a.priority) - priorityRank(b.priority) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  return map;
}

export function isInMonth(date: string, anchor: string): boolean {
  return date.slice(0, 7) === anchor.slice(0, 7);
}

export function parseAnchor(raw: string | null, today: string): string {
  return raw && isValidDateOnly(raw) ? raw : today;
}

export const monthIndex = (date: string) => parseDateOnly(date).month;
