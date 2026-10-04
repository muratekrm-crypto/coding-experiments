/**
 * Date handling rules (see docs/architecture.md#time):
 *
 * - Instants (createdAt, lastSeenAt, ...) are stored as `timestamptz` and serialized
 *   as ISO-8601 UTC strings.
 * - Calendar dates (due date, start date, target date) are *not* instants. They are
 *   stored as PostgreSQL `date` and serialized as `YYYY-MM-DD` strings. They are never
 *   converted through the browser's local timezone, which is the classic source of
 *   off-by-one-day bugs.
 * - "Today", "overdue" and digest scheduling are evaluated in the *user's* IANA
 *   timezone, passed explicitly.
 */

export type DateOnly = string; // YYYY-MM-DD

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isDateOnly(value: string): value is DateOnly {
  const m = DATE_ONLY_PATTERN.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1 || mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonth(y, mo);
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

function parts(date: DateOnly): [number, number, number] {
  const m = DATE_ONLY_PATTERN.exec(date);
  if (!m || !isDateOnly(date)) throw new RangeError(`Invalid date-only value: ${date}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/** Converts a date-only string to the UTC-midnight Date used by Prisma `@db.Date` columns. */
export function dateOnlyToUtcDate(date: DateOnly): Date {
  const [y, m, d] = parts(date);
  const result = new Date(Date.UTC(y, m - 1, d));
  // Date.UTC maps years 0-99 to 1900-1999; correct for that.
  result.setUTCFullYear(y);
  return result;
}

/** Converts a Prisma `@db.Date` value (UTC midnight) back to `YYYY-MM-DD`. */
export function utcDateToDateOnly(date: Date): DateOnly {
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(date: DateOnly, days: number): DateOnly {
  const t = dateOnlyToUtcDate(date).getTime() + days * MS_PER_DAY;
  return utcDateToDateOnly(new Date(t));
}

/** Adds calendar months, clamping the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: DateOnly, months: number, preferredDay?: number): DateOnly {
  const [y, m, d] = parts(date);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const day = Math.min(preferredDay ?? d, daysInMonth(ny, nm));
  return `${pad(ny, 4)}-${pad(nm)}-${pad(day)}`;
}

/** Signed number of days from `a` to `b`. */
export function diffDays(a: DateOnly, b: DateOnly): number {
  return Math.round((dateOnlyToUtcDate(b).getTime() - dateOnlyToUtcDate(a).getTime()) / MS_PER_DAY);
}

export function compareDateOnly(a: DateOnly, b: DateOnly): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Day of week, 0 = Sunday ... 6 = Saturday. */
export function weekday(date: DateOnly): number {
  return dateOnlyToUtcDate(date).getUTCDay();
}

export function isValidTimeZone(tz: string): boolean {
  if (tz.length === 0 || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

/** An unknown time zone (e.g. a stale stored value) is treated as UTC rather than throwing. */
function zonedFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    const options = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    } as const;
    try {
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
    }
    formatterCache.set(timeZone, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Wall-clock components of an instant in the given IANA timezone. */
export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const out: Record<string, number> = {};
  for (const p of zonedFormatter(timeZone).formatToParts(instant)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    year: out['year'] ?? 1970,
    month: out['month'] ?? 1,
    day: out['day'] ?? 1,
    hour: (out['hour'] ?? 0) % 24,
    minute: out['minute'] ?? 0,
    second: out['second'] ?? 0,
  };
}

/** The calendar date it currently is for a user in `timeZone`. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): DateOnly {
  const p = zonedParts(now, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** A due date is overdue once the user's local calendar day is past it. */
export function isOverdue(dueDate: DateOnly, timeZone: string, now: Date = new Date()): boolean {
  return compareDateOnly(dueDate, todayInTimeZone(timeZone, now)) < 0;
}

/**
 * Offset (minutes) of `timeZone` from UTC at `instant`; positive east of Greenwich.
 */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asUtc - truncated) / 60_000);
}

/**
 * The UTC instant at which the wall clock in `timeZone` shows `date` at `hour:minute`.
 * During DST gaps the next valid instant is returned; during overlaps the earlier one.
 */
export function zonedTimeToUtc(
  date: DateOnly,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const [y, m, d] = parts(date);
  const naive = Date.UTC(y, m - 1, d, hour, minute);
  // Two passes converge for all real-world offset transitions.
  let guess = naive - timeZoneOffsetMinutes(new Date(naive), timeZone) * 60_000;
  guess = naive - timeZoneOffsetMinutes(new Date(guess), timeZone) * 60_000;
  return new Date(guess);
}

/** Start of the week containing `date`. `weekStartsOn`: 0 = Sunday, 1 = Monday. */
export function startOfWeek(date: DateOnly, weekStartsOn: 0 | 1 = 1): DateOnly {
  const wd = weekday(date);
  const delta = (wd - weekStartsOn + 7) % 7;
  return addDays(date, -delta);
}

/**
 * Calendar grid for the month containing `date`: an array of weeks, each an array of
 * seven dates, covering full weeks around the month.
 */
export function monthGrid(date: DateOnly, weekStartsOn: 0 | 1 = 1): DateOnly[][] {
  const [y, m] = parts(date);
  const first = `${pad(y, 4)}-${pad(m)}-01`;
  const last = `${pad(y, 4)}-${pad(m)}-${pad(daysInMonth(y, m))}`;
  let cursor = startOfWeek(first, weekStartsOn);
  const weeks: DateOnly[][] = [];
  while (compareDateOnly(cursor, last) <= 0) {
    const week: DateOnly[] = [];
    for (let i = 0; i < 7; i++) week.push(addDays(cursor, i));
    weeks.push(week);
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export function weekDays(date: DateOnly, weekStartsOn: 0 | 1 = 1): DateOnly[] {
  const start = startOfWeek(date, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isWithinRange(date: DateOnly, start: DateOnly, end: DateOnly): boolean {
  return compareDateOnly(date, start) >= 0 && compareDateOnly(date, end) <= 0;
}
