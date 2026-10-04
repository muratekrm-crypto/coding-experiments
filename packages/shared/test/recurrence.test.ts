import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, compareDateOnly, utcDateToDateOnly, weekday } from '../src/utils/dates.js';
import {
  nextOccurrence,
  recurrenceRuleSchema,
  upcomingOccurrences,
  type RecurrenceRule,
} from '../src/utils/recurrence.js';

const dateArb = fc
  .date({
    min: new Date('2000-01-01T00:00:00Z'),
    max: new Date('2060-12-31T00:00:00Z'),
    noInvalidDate: true,
  })
  .map(utcDateToDateOnly);

const ruleArb: fc.Arbitrary<RecurrenceRule> = fc.oneof(
  fc.record({
    frequency: fc.constant('DAILY' as const),
    interval: fc.integer({ min: 1, max: 30 }),
    anchorDate: dateArb,
  }),
  fc.record({
    frequency: fc.constant('WEEKLY' as const),
    interval: fc.integer({ min: 1, max: 6 }),
    anchorDate: dateArb,
    byWeekday: fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }),
  }),
  fc.record({
    frequency: fc.constant('MONTHLY' as const),
    interval: fc.integer({ min: 1, max: 12 }),
    anchorDate: dateArb,
    byMonthDay: fc.integer({ min: 1, max: 31 }),
  }),
  fc.record({
    frequency: fc.constant('YEARLY' as const),
    interval: fc.integer({ min: 1, max: 4 }),
    anchorDate: dateArb,
  }),
);

/** Brute-force oracle: does `date` satisfy the rule? (Independent of the implementation.) */
function occursOn(rule: RecurrenceRule, date: string): boolean {
  if (compareDateOnly(date, rule.anchorDate) < 0) return false;
  if (rule.until && compareDateOnly(date, rule.until) > 0) return false;
  const [ay, am, ad] = rule.anchorDate.split('-').map(Number) as [number, number, number];
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  switch (rule.frequency) {
    case 'DAILY': {
      const days = Math.round((Date.parse(date) - Date.parse(rule.anchorDate)) / 86_400_000);
      return days % rule.interval === 0;
    }
    case 'WEEKLY': {
      const days = new Set(rule.byWeekday ?? [weekday(rule.anchorDate)]);
      const mondayWeek = (s: string) =>
        Math.floor((Date.parse(`${s}T00:00:00Z`) / 86_400_000 + 3) / 7);
      return (
        days.has(weekday(date)) &&
        (mondayWeek(date) - mondayWeek(rule.anchorDate)) % rule.interval === 0
      );
    }
    case 'MONTHLY': {
      const months = (y - ay) * 12 + (m - am);
      if (months % rule.interval !== 0) return false;
      const want = Math.min(rule.byMonthDay ?? ad, lastDay);
      return d === want;
    }
    case 'YEARLY': {
      if ((y - ay) % rule.interval !== 0 || m !== am) return false;
      return d === Math.min(ad, lastDay);
    }
  }
}

describe('recurrence', () => {
  it('validates rule shape', () => {
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'DAILY',
        interval: 1,
        anchorDate: '2024-01-01',
        byWeekday: [1],
      }).success,
    ).toBe(false);
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'MONTHLY',
        interval: 0,
        anchorDate: '2024-01-01',
      }).success,
    ).toBe(false);
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'WEEKLY',
        interval: 2,
        anchorDate: '2024-01-01',
        byWeekday: [1, 3],
      }).success,
    ).toBe(true);
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'DAILY',
        interval: 1,
        anchorDate: '2024-01-10',
        until: '2024-01-01',
      }).success,
    ).toBe(false);
  });

  it('handles month-end clamping', () => {
    const rule: RecurrenceRule = { frequency: 'MONTHLY', interval: 1, anchorDate: '2024-01-31' };
    expect(upcomingOccurrences(rule, '2024-01-31', 4)).toEqual([
      '2024-02-29',
      '2024-03-31',
      '2024-04-30',
      '2024-05-31',
    ]);
  });

  it('handles leap-day yearly rules', () => {
    const rule: RecurrenceRule = { frequency: 'YEARLY', interval: 1, anchorDate: '2024-02-29' };
    expect(upcomingOccurrences(rule, '2024-02-29', 4)).toEqual([
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('respects until', () => {
    const rule: RecurrenceRule = {
      frequency: 'DAILY',
      interval: 1,
      anchorDate: '2024-01-01',
      until: '2024-01-03',
    };
    expect(upcomingOccurrences(rule, '2023-12-31', 10)).toEqual([
      '2024-01-01',
      '2024-01-02',
      '2024-01-03',
    ]);
  });

  it('property: next occurrence is the first date after `after` that satisfies the rule', () => {
    fc.assert(
      fc.property(ruleArb, fc.integer({ min: -40, max: 800 }), (rule, offset) => {
        const after = addDays(rule.anchorDate, offset);
        const next = nextOccurrence(rule, after);
        expect(next).not.toBeNull();
        const n = next as string;
        expect(compareDateOnly(n, after)).toBeGreaterThan(0);
        expect(occursOn(rule, n)).toBe(true);
        // No valid occurrence was skipped between after and next.
        for (let d = addDays(after, 1); compareDateOnly(d, n) < 0; d = addDays(d, 1)) {
          expect(occursOn(rule, d)).toBe(false);
        }
      }),
      { numRuns: 300 },
    );
  });
});
