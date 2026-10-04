import { addDays, isValidDateOnly } from '@nexus/shared';

/**
 * Calendar-date ↔ instant conversion in an IANA time zone (no library: Intl only).
 * Used for audit-log date ranges and API key expiry dates, which the user picks as calendar
 * dates in *their* time zone while the API takes ISO instants.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds (positive east of Greenwich). */
export function timeZoneOffsetMs(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(new Date(instant))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const truncated = instant - (((instant % 1000) + 1000) % 1000);
  return asUtc - truncated;
}

/**
 * The instant at which calendar day `date` (YYYY-MM-DD) starts in `timeZone`, as an ISO string.
 * Handles DST transitions (re-checks the offset at the candidate instant).
 */
export function startOfDayInTimeZone(date: string, timeZone: string): string {
  if (!isValidDateOnly(date)) throw new RangeError(`Invalid date: ${date}`);
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const wallClock = Date.UTC(y, m - 1, d);
  let instant = wallClock - timeZoneOffsetMs(wallClock, timeZone);
  const corrected = wallClock - timeZoneOffsetMs(instant, timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant).toISOString();
}

/** Exclusive upper bound for "up to and including `date`": the start of the following day. */
export function endOfDayExclusiveInTimeZone(date: string, timeZone: string): string {
  return startOfDayInTimeZone(addDays(date, 1), timeZone);
}
