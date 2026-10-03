import { z } from 'zod';
import {
  addDays,
  addMonths,
  compareDateOnly,
  isValidDateOnly,
  parseDateOnly,
  weekdayOf,
} from './dates';

/** Caps keep every rule's period inside the scan window below. */
const MAX_INTERVAL = { daily: 365, weekly: 52, monthly: 24, yearly: 5 } as const;

/**
 * Recurring issue rule. Occurrences are calendar dates (no time component), so recurrence
 * never drifts across DST changes or timezones.
 */
export const recurrenceRuleSchema = z
  .object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().int().min(1).max(365),
    /** For weekly rules: weekdays (0 = Sunday … 6 = Saturday). Defaults to the anchor's weekday. */
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
    /** For monthly rules: the day of month (1–31, clamped to month length). Defaults to anchor day. */
    dayOfMonth: z.number().int().min(1).max(31).optional(),
    /** First occurrence; also the phase anchor for intervals > 1. */
    startDate: z.string().refine(isValidDateOnly, 'Invalid date'),
    endDate: z.string().refine(isValidDateOnly, 'Invalid date').optional(),
  })
  .strict()
  .refine((r) => !r.endDate || compareDateOnly(r.endDate, r.startDate) >= 0, {
    message: 'endDate must not be before startDate',
    path: ['endDate'],
  })
  .refine((r) => r.interval <= MAX_INTERVAL[r.frequency], {
    message: 'interval too large for frequency',
    path: ['interval'],
  });

export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

const MAX_SCAN_DAYS = 366 * 8;

function weeksBetween(anchor: string, date: string): number {
  // Weeks start on Sunday: align both dates to the start of their week first.
  const startOfWeek = (d: string) => addDays(d, -weekdayOf(d));
  const a = parseDateOnly(startOfWeek(anchor));
  const b = parseDateOnly(startOfWeek(date));
  const ms = Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day);
  return Math.round(ms / (7 * 86_400_000));
}

function matches(rule: RecurrenceRule, date: string): boolean {
  if (compareDateOnly(date, rule.startDate) < 0) return false;
  const anchor = parseDateOnly(rule.startDate);
  const d = parseDateOnly(date);
  switch (rule.frequency) {
    case 'daily': {
      const days = Math.round(
        (Date.UTC(d.year, d.month - 1, d.day) -
          Date.UTC(anchor.year, anchor.month - 1, anchor.day)) /
          86_400_000,
      );
      return days % rule.interval === 0;
    }
    case 'weekly': {
      const weekdays = rule.weekdays ?? [weekdayOf(rule.startDate)];
      if (!weekdays.includes(weekdayOf(date))) return false;
      return weeksBetween(rule.startDate, date) % rule.interval === 0;
    }
    case 'monthly': {
      const months = (d.year - anchor.year) * 12 + (d.month - anchor.month);
      if (months % rule.interval !== 0) return false;
      const wanted = rule.dayOfMonth ?? anchor.day;
      // Clamp: a rule on the 31st fires on the last day of shorter months.
      return addMonths(`${date.slice(0, 7)}-01`, 0, wanted) === date;
    }
    case 'yearly': {
      if ((d.year - anchor.year) % rule.interval !== 0) return false;
      if (d.month !== anchor.month) return false;
      return addMonths(`${date.slice(0, 7)}-01`, 0, anchor.day) === date;
    }
  }
}

/**
 * The first occurrence strictly after `after` (or on/after startDate when `after` precedes it).
 * Returns null when the rule has ended.
 */
export function nextOccurrence(rule: RecurrenceRule, after: string): string | null {
  let candidate = compareDateOnly(after, rule.startDate) < 0 ? rule.startDate : addDays(after, 1);
  for (let i = 0; i < MAX_SCAN_DAYS; i++) {
    if (rule.endDate && compareDateOnly(candidate, rule.endDate) > 0) return null;
    if (matches(rule, candidate)) return candidate;
    candidate = addDays(candidate, 1);
  }
  return null;
}

/** The next `count` occurrences after `after`. */
export function upcomingOccurrences(rule: RecurrenceRule, after: string, count: number): string[] {
  const out: string[] = [];
  let cursor = after;
  while (out.length < count) {
    const next = nextOccurrence(rule, cursor);
    if (next === null) break;
    out.push(next);
    cursor = next;
  }
  return out;
}

export { matches as occursOn };
