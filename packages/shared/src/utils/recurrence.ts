import { z } from 'zod';
import {
  addDays,
  addMonths,
  compareDateOnly,
  isDateOnly,
  weekday,
  type DateOnly,
} from './dates.js';

/**
 * Recurring-issue rules. A deliberately small subset of RFC 5545 RRULE semantics that
 * covers what users actually configure: every N days/weeks/months/years, weekly on
 * specific weekdays, monthly on a day of the month (clamped to month length).
 */
export const recurrenceRuleSchema = z
  .strictObject({
    frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
    interval: z.int().min(1).max(365),
    /** WEEKLY only: weekdays 0 (Sun) - 6 (Sat). Defaults to the anchor's weekday. */
    byWeekday: z.array(z.int().min(0).max(6)).min(1).max(7).optional(),
    /** MONTHLY only: day of month 1-31, clamped to the month's last day. */
    byMonthDay: z.int().min(1).max(31).optional(),
    /** First occurrence; also the phase reference for intervals. */
    anchorDate: z.string().refine(isDateOnly, 'Expected YYYY-MM-DD'),
    /** Optional inclusive end date. */
    until: z.string().refine(isDateOnly, 'Expected YYYY-MM-DD').optional(),
  })
  .superRefine((rule, ctx) => {
    if (rule.byWeekday && rule.frequency !== 'WEEKLY') {
      ctx.addIssue({ code: 'custom', message: 'byWeekday requires WEEKLY', path: ['byWeekday'] });
    }
    if (rule.byMonthDay && rule.frequency !== 'MONTHLY') {
      ctx.addIssue({
        code: 'custom',
        message: 'byMonthDay requires MONTHLY',
        path: ['byMonthDay'],
      });
    }
    if (rule.until && compareDateOnly(rule.until, rule.anchorDate) < 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'until must not precede anchorDate',
        path: ['until'],
      });
    }
  });

export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

function mondayIndex(date: DateOnly): number {
  // Weeks are counted from Monday so "every 2 weeks" has a stable phase.
  return Math.floor((Date.parse(`${date}T00:00:00Z`) / 86_400_000 + 3) / 7);
}

/**
 * The first occurrence strictly after `after` (or the anchor itself if `after`
 * precedes it). Returns `null` once the rule has ended.
 *
 * Guarantees (property-tested): result > after; result >= anchor; result <= until;
 * result matches the rule's day constraints; no valid occurrence is skipped.
 */
export function nextOccurrence(rule: RecurrenceRule, after: DateOnly): DateOnly | null {
  const anchor = rule.anchorDate;
  const candidate = compareDateOnly(after, anchor) < 0 ? null : after;
  let result: DateOnly | null;

  switch (rule.frequency) {
    case 'DAILY': {
      if (candidate === null) {
        result = anchor;
        break;
      }
      const elapsed = Math.round(
        (Date.parse(`${candidate}T00:00:00Z`) - Date.parse(`${anchor}T00:00:00Z`)) / 86_400_000,
      );
      const steps = Math.floor(elapsed / rule.interval) + 1;
      result = addDays(anchor, steps * rule.interval);
      break;
    }
    case 'WEEKLY': {
      const days = new Set(rule.byWeekday ?? [weekday(anchor)]);
      const anchorWeek = mondayIndex(anchor);
      let d = candidate === null ? anchor : addDays(candidate, 1);
      // Worst case: interval weeks of 7 days plus one extra week.
      const limit = (rule.interval + 1) * 7 + 7;
      result = null;
      for (let i = 0; i < limit; i++) {
        const weeksFromAnchor = mondayIndex(d) - anchorWeek;
        if (
          compareDateOnly(d, anchor) >= 0 &&
          weeksFromAnchor % rule.interval === 0 &&
          days.has(weekday(d))
        ) {
          result = d;
          break;
        }
        d = addDays(d, 1);
      }
      break;
    }
    case 'MONTHLY': {
      const day = rule.byMonthDay ?? Number(anchor.slice(8, 10));
      const monthStart = anchor.slice(0, 8) + '01';
      const occurrence = (k: number): DateOnly => addMonths(monthStart, k * rule.interval, day);
      let k = 0;
      if (candidate !== null) {
        // Start one period before the candidate's month so we never overshoot.
        const monthsApart =
          (Number(candidate.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12 +
          (Number(candidate.slice(5, 7)) - Number(anchor.slice(5, 7)));
        k = Math.max(0, Math.floor(monthsApart / rule.interval) - 1);
      }
      let occ = occurrence(k);
      while (
        compareDateOnly(occ, anchor) < 0 ||
        (candidate !== null && compareDateOnly(occ, candidate) <= 0)
      ) {
        k++;
        occ = occurrence(k);
      }
      result = occ;
      break;
    }
    case 'YEARLY': {
      const anchorDay = Number(anchor.slice(8, 10));
      const occurrence = (k: number): DateOnly =>
        addMonths(anchor, k * 12 * rule.interval, anchorDay);
      let k = 0;
      if (candidate !== null) {
        const yearsApart = Number(candidate.slice(0, 4)) - Number(anchor.slice(0, 4));
        k = Math.max(0, Math.floor(yearsApart / rule.interval) - 1);
      }
      let occ = occurrence(k);
      while (candidate !== null && compareDateOnly(occ, candidate) <= 0) {
        k++;
        occ = occurrence(k);
      }
      result = occ;
      break;
    }
  }

  if (result !== null && rule.until && compareDateOnly(result, rule.until) > 0) return null;
  return result;
}

/** Lists up to `count` upcoming occurrences after `after` (for previews in the UI). */
export function upcomingOccurrences(
  rule: RecurrenceRule,
  after: DateOnly,
  count: number,
): DateOnly[] {
  const out: DateOnly[] = [];
  let cursor = after;
  for (let i = 0; i < count; i++) {
    const next = nextOccurrence(rule, cursor);
    if (next === null) break;
    out.push(next);
    cursor = next;
  }
  return out;
}
