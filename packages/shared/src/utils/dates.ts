/**
 * Date handling rules (see docs/architecture.md#time):
 *  - Instants (createdAt, updatedAt, readAt…) are stored as `timestamptz` and exchanged as
 *    ISO-8601 strings with an explicit offset (always UTC "Z" from the API).
 *  - Calendar dates (due date, start date, target date) are NOT instants. They are stored as
 *    Postgres `date` and exchanged as "YYYY-MM-DD" strings, so they never shift across
 *    timezones. Arithmetic on them is done in UTC on purpose.
 *  - "Today" depends on the viewer's timezone and is computed with `todayInTimeZone`.
 */

/** Milliseconds in a UTC calendar day (date arithmetic is done in UTC, see above). */
export const DAY_MS = 86_400_000;

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Calendar dates outside this range are rejected as typos (e.g. 0202-01-01, 20255-01-01). */
const MIN_YEAR = 1900;
const MAX_YEAR = 2999;

export function isValidDateOnly(value: string): boolean {
  const m = DATE_ONLY_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < MIN_YEAR || y > MAX_YEAR || mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function parseDateOnly(value: string): { year: number; month: number; day: number } {
  if (!isValidDateOnly(value)) throw new RangeError(`Invalid date: ${value}`);
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  return { year: y, month: m, day: d };
}

export function formatDateOnly(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function toUtcDate(value: string): Date {
  const { year, month, day } = parseDateOnly(value);
  return new Date(Date.UTC(year, month - 1, day));
}

function fromUtcDate(date: Date): string {
  return formatDateOnly(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(value: string, days: number): string {
  const d = toUtcDate(value);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUtcDate(d);
}

/** Add calendar months, clamping the day to the target month's length (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(value: string, months: number, preferredDay?: number): string {
  const { year, month, day } = parseDateOnly(value);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const targetDay = Math.min(preferredDay ?? day, daysInMonth(y, m));
  return formatDateOnly(y, m, targetDay);
}

/** 0 = Sunday … 6 = Saturday */
export function weekdayOf(value: string): number {
  return toUtcDate(value).getUTCDay();
}

export function compareDateOnly(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function diffInDays(a: string, b: string): number {
  return Math.round((toUtcDate(a).getTime() - toUtcDate(b).getTime()) / DAY_MS);
}

export function isValidTimeZone(tz: string): boolean {
  if (!tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date at instant `now` for someone living in `timeZone`. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Hour of day (0–23) at instant `now` in `timeZone` — used to schedule digests at local time. */
export function hourInTimeZone(timeZone: string, now: Date = new Date()): number {
  const h = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    hourCycle: 'h23',
  }).format(now);
  return Number(h) % 24;
}
