import { z } from 'zod';
import {
  addDays,
  addMonths,
  compareDateOnly,
  isValidDateOnly,
  parseDateOnly,
  weekdayOf,
} from './dates';

/** Caps keep every rule's period inside the scan window below (also shown by editors). */
export const RECURRENCE_MAX_INTERVAL = { daily: 365, weekly: 52, monthly: 24, yearly: 5 } as const;
const MAX_INTERVAL = RECURRENCE_MAX_INTERVAL;
export const RECURRENCE_FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

/**
 * Recurring issue rule. Occurrences are calendar dates (no time component), so recurrence
 * never drifts across DST changes or timezones.
 */
export const recurrenceRuleSchema = z
  .object({
    frequency: z.enum(RECURRENCE_FREQUENCIES),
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
 * Returns null when the rule has ended. Jumps straight to candidate dates (O(interval) work per
 * call instead of scanning every day); `occursOn` remains the single definition of a match.
 */
export function nextOccurrence(rule: RecurrenceRule, after: string): string | null {
  const from = compareDateOnly(after, rule.startDate) < 0 ? rule.startDate : addDays(after, 1);
  const found = firstCandidateOnOrAfter(rule, from);
  if (found === null) return null;
  if (rule.endDate && compareDateOnly(found, rule.endDate) > 0) return null;
  return found;
}

function daysBetween(a: string, b: string): number {
  const x = parseDateOnly(a);
  const y = parseDateOnly(b);
  return Math.round(
    (Date.UTC(y.year, y.month - 1, y.day) - Date.UTC(x.year, x.month - 1, x.day)) / 86_400_000,
  );
}

function firstCandidateOnOrAfter(rule: RecurrenceRule, from: string): string | null {
  switch (rule.frequency) {
    case 'daily': {
      const offset = daysBetween(rule.startDate, from);
      const steps = Math.max(0, Math.ceil(offset / rule.interval));
      return addDays(rule.startDate, steps * rule.interval);
    }
    case 'weekly': {
      // At most `interval` weeks until the next active week, plus one week of weekdays.
      for (let i = 0, d = from; i < 7 * (rule.interval + 1); i++, d = addDays(d, 1)) {
        if (matches(rule, d)) return d;
      }
      return null;
    }
    case 'monthly':
    case 'yearly': {
      const stepMonths = rule.frequency === 'monthly' ? rule.interval : rule.interval * 12;
      const anchor = parseDateOnly(rule.startDate);
      const start = parseDateOnly(from);
      // First active month at or after `from`'s month, then try successive active months.
      const monthsFromAnchor = (start.year - anchor.year) * 12 + (start.month - anchor.month);
      let k = Math.max(0, Math.ceil(monthsFromAnchor / stepMonths));
      for (let i = 0; i < 3; i++, k++) {
        const monthStart = addMonths(`${rule.startDate.slice(0, 7)}-01`, k * stepMonths);
        const day = rule.frequency === 'monthly' ? (rule.dayOfMonth ?? anchor.day) : anchor.day;
        const candidate = addMonths(monthStart, 0, day);
        if (compareDateOnly(candidate, from) >= 0) return candidate;
      }
      return null;
    }
  }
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
