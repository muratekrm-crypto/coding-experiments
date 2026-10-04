import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  compareDateOnly,
  daysInMonth,
  diffInDays,
  hourInTimeZone,
  isValidDateOnly,
  isValidTimeZone,
  todayInTimeZone,
  weekdayOf,
} from '../src/utils/dates';
import {
  nextOccurrence,
  occursOn,
  recurrenceRuleSchema,
  upcomingOccurrences,
  type RecurrenceRule,
} from '../src/utils/recurrence';

const arbDate = fc
  .date({
    min: new Date('1950-01-01T00:00:00Z'),
    max: new Date('2150-12-31T00:00:00Z'),
    noInvalidDate: true,
  })
  .map((d) => d.toISOString().slice(0, 10));

describe('calendar dates', () => {
  it('validates YYYY-MM-DD strictly, including leap years', () => {
    for (const ok of ['2024-02-29', '2026-12-31', '1900-01-01'])
      expect(isValidDateOnly(ok)).toBe(true);
    for (const bad of [
      '2023-02-29',
      '2026-13-01',
      '2026-00-10',
      '2026-1-1',
      '2026-01-32',
      '1899-12-31',
      '2026-01-01T00:00:00Z',
      '',
    ])
      expect(isValidDateOnly(bad)).toBe(false);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
  });

  it('adds months with end-of-month clamping', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -13)).toBe('2024-12-15');
  });

  it('property: addDays and diffInDays are inverse; ordering matches string order', () => {
    fc.assert(
      fc.property(arbDate, fc.integer({ min: -3000, max: 3000 }), (d, n) => {
        const moved = addDays(d, n);
        expect(isValidDateOnly(moved)).toBe(true);
        expect(diffInDays(moved, d)).toBe(n);
        expect(Math.sign(compareDateOnly(moved, d))).toBe(Math.sign(n));
        expect(weekdayOf(addDays(d, 7))).toBe(weekdayOf(d));
      }),
    );
  });

  it('computes "today" and local hour per time zone (DST aware)', () => {
    const instant = new Date('2026-03-29T23:30:00Z');
    expect(todayInTimeZone('UTC', instant)).toBe('2026-03-29');
    expect(todayInTimeZone('Europe/Istanbul', instant)).toBe('2026-03-30');
    expect(todayInTimeZone('America/Los_Angeles', instant)).toBe('2026-03-29');
    expect(hourInTimeZone('Europe/Istanbul', instant)).toBe(2);
    // Los Angeles is UTC-8 in January and UTC-7 in July.
    expect(hourInTimeZone('America/Los_Angeles', new Date('2026-01-15T17:00:00Z'))).toBe(9);
    expect(hourInTimeZone('America/Los_Angeles', new Date('2026-07-15T17:00:00Z'))).toBe(10);
    expect(isValidTimeZone('Europe/Istanbul')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });
});

describe('recurrence', () => {
  const rule = (r: Partial<RecurrenceRule> & Pick<RecurrenceRule, 'frequency'>): RecurrenceRule =>
    recurrenceRuleSchema.parse({ interval: 1, startDate: '2026-01-05', ...r });

  it('daily with interval', () => {
    expect(upcomingOccurrences(rule({ frequency: 'daily', interval: 3 }), '2026-01-01', 3)).toEqual(
      ['2026-01-05', '2026-01-08', '2026-01-11'],
    );
  });

  it('weekly on several weekdays, every other week', () => {
    // 2026-01-05 is a Monday.
    const r = rule({ frequency: 'weekly', interval: 2, weekdays: [1, 3] });
    expect(upcomingOccurrences(r, '2026-01-04', 4)).toEqual([
      '2026-01-05',
      '2026-01-07',
      '2026-01-19',
      '2026-01-21',
    ]);
  });

  it('monthly on the 31st clamps to the last day of shorter months', () => {
    const r = rule({ frequency: 'monthly', startDate: '2026-01-31' });
    expect(upcomingOccurrences(r, '2026-01-30', 4)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('yearly on Feb 29 falls on Feb 28 in common years', () => {
    const r = rule({ frequency: 'yearly', startDate: '2024-02-29' });
    expect(upcomingOccurrences(r, '2024-02-28', 3)).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
    ]);
  });

  it('stops at endDate and rejects invalid rules', () => {
    const r = rule({ frequency: 'daily', endDate: '2026-01-06' });
    expect(upcomingOccurrences(r, '2026-01-01', 5)).toEqual(['2026-01-05', '2026-01-06']);
    expect(nextOccurrence(r, '2026-01-06')).toBeNull();
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'daily',
        interval: 1,
        startDate: '2026-01-05',
        endDate: '2026-01-01',
      }).success,
    ).toBe(false);
    expect(
      recurrenceRuleSchema.safeParse({ frequency: 'yearly', interval: 10, startDate: '2026-01-05' })
        .success,
    ).toBe(false);
    expect(
      recurrenceRuleSchema.safeParse({
        frequency: 'daily',
        interval: 1,
        startDate: '2026-01-05',
        extra: 1,
      }).success,
    ).toBe(false);
  });

  /** Reference implementation: scan day by day using the single match definition. */
  const naiveNext = (r: RecurrenceRule, after: string): string | null => {
    let d = compareDateOnly(after, r.startDate) < 0 ? r.startDate : addDays(after, 1);
    for (let i = 0; i < 366 * 12; i++, d = addDays(d, 1)) {
      if (r.endDate && compareDateOnly(d, r.endDate) > 0) return null;
      if (occursOn(r, d)) return d;
    }
    return null;
  };

  it('property: the jumping implementation equals a day-by-day scan', () => {
    const arbRule = fc
      .record({
        frequency: fc.constantFrom('daily', 'weekly', 'monthly', 'yearly'),
        interval: fc.integer({ min: 1, max: 5 }),
        startDate: arbDate,
        weekdays: fc.option(
          fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }),
          { nil: undefined },
        ),
        dayOfMonth: fc.option(fc.integer({ min: 1, max: 31 }), { nil: undefined }),
        endOffset: fc.option(fc.integer({ min: 0, max: 2000 }), { nil: undefined }),
      })
      .map(({ endOffset, ...r }) =>
        recurrenceRuleSchema.parse({
          ...r,
          ...(endOffset === undefined ? {} : { endDate: addDays(r.startDate, endOffset) }),
        }),
      );
    fc.assert(
      fc.property(arbRule, fc.integer({ min: -400, max: 3000 }), (r, offset) => {
        const after = addDays(r.startDate, offset);
        expect(nextOccurrence(r, after)).toBe(naiveNext(r, after));
      }),
      { numRuns: 400 },
    );
  });

  it('property: next occurrences are strictly increasing, valid and satisfy the rule', () => {
    const arbRule = fc
      .record({
        frequency: fc.constantFrom('daily', 'weekly', 'monthly', 'yearly'),
        interval: fc.integer({ min: 1, max: 4 }),
        startDate: arbDate,
        weekdays: fc.option(
          fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }),
          { nil: undefined },
        ),
        dayOfMonth: fc.option(fc.integer({ min: 1, max: 31 }), { nil: undefined }),
      })
      .map((r) => recurrenceRuleSchema.parse(r));
    fc.assert(
      fc.property(arbRule, arbDate, (r, after) => {
        const out = upcomingOccurrences(r, after, 5);
        expect(out.length).toBeGreaterThan(0);
        let prev = after;
        for (const d of out) {
          expect(isValidDateOnly(d)).toBe(true);
          expect(compareDateOnly(d, prev)).toBe(1);
          expect(compareDateOnly(d, r.startDate)).toBeGreaterThanOrEqual(0);
          expect(occursOn(r, d)).toBe(true);
          prev = d;
        }
      }),
      { numRuns: 200 },
    );
  });
});
