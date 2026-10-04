import { addDays, weekdayOf } from '@nexus/shared';

/**
 * Calendar-week helpers for analytics series. Weeks start on Monday (ISO 8601, matching
 * Postgres `date_trunc('week', …)`). All arithmetic is on YYYY-MM-DD calendar dates.
 */

/** The Monday on or before `date`. */
export function weekStartOf(date: string): string {
  const offsetFromMonday = (weekdayOf(date) + 6) % 7;
  return addDays(date, -offsetFromMonday);
}

/** Monday dates of the `weeks` most recent weeks, oldest first, ending with the week of `today`. */
export function weekSeries(today: string, weeks: number): string[] {
  const last = weekStartOf(today);
  return Array.from({ length: weeks }, (_, i) => addDays(last, -7 * (weeks - 1 - i)));
}
