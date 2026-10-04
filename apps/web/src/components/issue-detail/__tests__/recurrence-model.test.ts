import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDateOnly,
  RECURRENCE_MAX_INTERVAL,
  recurrenceRuleSchema,
  type Locale,
  type RecurrenceRule,
} from '@nexus/shared';
import { translate } from '@/lib/i18n';
import {
  describeRecurrence,
  draftToCandidate,
  newDraft,
  previewDates,
  ruleToDraft,
  validateDraft,
  weekdayName,
  weekdayOrder,
  type RecurrenceDraft,
} from '../recurrence-model';

const tFor = (locale: Locale) => (key: Parameters<typeof translate>[1], vars?: object) =>
  translate(locale, key, vars as Record<string, string | number>);
const calendar =
  (locale: Locale) =>
  (value: string, options?: Intl.DateTimeFormatOptions): string => {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number];
    return new Intl.DateTimeFormat(locale, {
      dateStyle: options ? undefined : 'medium',
      timeZone: 'UTC',
      ...options,
    }).format(new Date(Date.UTC(y, m - 1, d)));
  };
const describe_ = (rule: RecurrenceRule, locale: Locale = 'en') =>
  describeRecurrence(rule, { t: tFor(locale), locale, formatCalendarDate: calendar(locale) });
const rule = (r: Partial<RecurrenceRule>): RecurrenceRule =>
  recurrenceRuleSchema.parse({ frequency: 'daily', interval: 1, startDate: '2026-10-05', ...r });

describe('describeRecurrence', () => {
  it('summarizes every frequency (en)', () => {
    expect(describe_(rule({}))).toBe('Every day');
    expect(describe_(rule({ interval: 3 }))).toBe('Every 3 days');
    // 2026-10-05 is a Monday: weekly defaults to the start date's weekday.
    expect(describe_(rule({ frequency: 'weekly' }))).toBe('Every week on Mon');
    expect(describe_(rule({ frequency: 'weekly', interval: 2, weekdays: [4, 1] }))).toBe(
      'Every 2 weeks on Mon, Thu',
    );
    expect(describe_(rule({ frequency: 'weekly', weekdays: [6, 0] }))).toBe(
      'Every week on Sun, Sat',
    );
    expect(describe_(rule({ frequency: 'monthly' }))).toBe('Every month on day 5');
    expect(describe_(rule({ frequency: 'monthly', interval: 3, dayOfMonth: 31 }))).toBe(
      'Every 3 months on day 31',
    );
    expect(describe_(rule({ frequency: 'yearly' }))).toBe('Every year on October 5');
    expect(describe_(rule({ frequency: 'yearly', interval: 2 }))).toBe(
      'Every 2 years on October 5',
    );
    expect(describe_(rule({ endDate: '2026-12-31' }))).toBe('Every day, until Dec 31, 2026');
  });

  it('summarizes in Turkish with Monday-first day order', () => {
    expect(describe_(rule({}), 'tr')).toBe('Her gün');
    expect(describe_(rule({ interval: 2 }), 'tr')).toBe('2 günde bir');
    expect(describe_(rule({ frequency: 'weekly', weekdays: [0, 1] }), 'tr')).toBe(
      `Her hafta ${weekdayName(1, 'tr')}, ${weekdayName(0, 'tr')}`,
    );
    expect(describe_(rule({ frequency: 'monthly', dayOfMonth: 15 }), 'tr')).toBe(
      'Her ay ayın 15. günü',
    );
    expect(describe_(rule({ endDate: '2026-12-31' }), 'tr')).toMatch(/tarihine kadar$/);
  });

  it('orders weekdays per locale', () => {
    expect(weekdayOrder('en')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(weekdayOrder('tr')).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdayName(0, 'en')).toBe('Sun');
    expect(weekdayName(4, 'en', 'long')).toBe('Thursday');
  });
});

describe('draft ↔ rule', () => {
  const t = tFor('en');
  const draft = (d: Partial<RecurrenceDraft>): RecurrenceDraft => ({
    ...newDraft('2026-10-05'),
    ...d,
  });

  it('starts weekly on the start date’s weekday', () => {
    expect(newDraft('2026-10-08')).toEqual({
      frequency: 'weekly',
      interval: '1',
      weekdays: [4],
      dayOfMonth: '',
      startDate: '2026-10-08',
      endDate: '',
    });
  });

  it('keeps only the fields of the chosen frequency', () => {
    const d = draft({ weekdays: [3, 1, 3], dayOfMonth: '12', endDate: '' });
    expect(draftToCandidate(d)).toEqual({
      frequency: 'weekly',
      interval: 1,
      weekdays: [1, 3],
      startDate: '2026-10-05',
    });
    expect(draftToCandidate({ ...d, frequency: 'monthly', endDate: '2027-01-01' })).toEqual({
      frequency: 'monthly',
      interval: 1,
      dayOfMonth: 12,
      startDate: '2026-10-05',
      endDate: '2027-01-01',
    });
    expect(draftToCandidate({ ...d, frequency: 'monthly', dayOfMonth: ' ' })).not.toHaveProperty(
      'dayOfMonth',
    );
  });

  it('validates with the shared schema and translates field errors', () => {
    expect(validateDraft(draft({ interval: '0' }), t).errors).toEqual({
      interval: 'Enter a whole number from 1 to 52.',
    });
    expect(validateDraft(draft({ interval: '1.5' }), t).errors?.interval).toBeDefined();
    expect(validateDraft(draft({ frequency: 'yearly', interval: '6' }), t).errors).toEqual({
      interval: `Enter a whole number from 1 to ${RECURRENCE_MAX_INTERVAL.yearly}.`,
    });
    expect(validateDraft(draft({ weekdays: [] }), t).errors).toEqual({
      weekdays: 'Pick at least one day.',
    });
    expect(validateDraft(draft({ frequency: 'monthly', dayOfMonth: '32' }), t).errors).toEqual({
      dayOfMonth: 'Enter a day from 1 to 31.',
    });
    expect(validateDraft(draft({ startDate: '' }), t).errors).toEqual({
      startDate: 'Enter a start date.',
    });
    expect(validateDraft(draft({ endDate: '2026-10-01' }), t).errors).toEqual({
      endDate: 'The end date cannot be before the start date.',
    });
    expect(validateDraft(draft({ endDate: '2026-02-30' }), t).errors).toEqual({
      endDate: 'Enter a valid end date or leave it empty.',
    });
    expect(validateDraft(draft({ weekdays: [1, 4] }), t)).toEqual({
      rule: { frequency: 'weekly', interval: 1, weekdays: [1, 4], startDate: '2026-10-05' },
      errors: null,
    });
  });

  it('round-trips every valid rule through the editor draft (property)', () => {
    const date = fc
      .record({
        y: fc.integer({ min: 2024, max: 2030 }),
        m: fc.integer({ min: 1, max: 12 }),
        d: fc.integer({ min: 1, max: 28 }),
      })
      .map(({ y, m, d }) => formatDateOnly(y, m, d));
    const arb = fc
      .record({
        frequency: fc.constantFrom('daily', 'weekly', 'monthly', 'yearly' as const),
        interval: fc.integer({ min: 1, max: 5 }),
        weekdays: fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }),
        dayOfMonth: fc.option(fc.integer({ min: 1, max: 31 }), { nil: undefined }),
        startDate: date,
        days: fc.option(fc.integer({ min: 0, max: 400 }), { nil: undefined }),
      })
      .map(({ frequency, interval, weekdays, dayOfMonth, startDate, days }) =>
        recurrenceRuleSchema.parse({
          frequency,
          interval,
          startDate,
          ...(frequency === 'weekly' ? { weekdays: [...weekdays].sort((a, b) => a - b) } : {}),
          ...(frequency === 'monthly' && dayOfMonth ? { dayOfMonth } : {}),
          ...(days !== undefined ? { endDate: addDays(startDate, days) } : {}),
        }),
      );
    fc.assert(
      fc.property(arb, (r) => {
        const back = validateDraft(ruleToDraft(r), t);
        expect(back.errors).toBeNull();
        expect(back.rule).toEqual(r);
        expect(describe_(r).length).toBeGreaterThan(0);
      }),
    );
  });
});

describe('previewDates', () => {
  it('lists the dates the server will schedule after today', () => {
    const weekly = rule({ frequency: 'weekly', weekdays: [1, 4], startDate: '2026-10-05' });
    // Set on the start date itself: the first issue comes on the next occurrence after today.
    expect(previewDates(weekly, '2026-10-05')).toEqual(['2026-10-08', '2026-10-12', '2026-10-15']);
    expect(previewDates(weekly, '2026-09-01')).toEqual(['2026-10-05', '2026-10-08', '2026-10-12']);
    expect(previewDates(rule({ endDate: '2026-10-06' }), '2026-10-05')).toEqual(['2026-10-06']);
    expect(previewDates(rule({ endDate: '2026-10-05' }), '2026-10-05')).toEqual([]);
  });
});
