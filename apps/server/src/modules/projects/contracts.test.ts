import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  compareDateOnly,
  diffInDays,
  formatDateOnly,
  isValidDateOnly,
} from '@nexus/shared';
import { projectsContract as c } from '@nexus/shared/contracts';

const dateArb = fc
  .record({
    y: fc.integer({ min: 1990, max: 2100 }),
    m: fc.integer({ min: 1, max: 12 }),
    d: fc.integer({ min: 1, max: 28 }),
  })
  .map(({ y, m, d }) => formatDateOnly(y, m, d));

/** Strings that look like dates but are often invalid (Feb 30, month 13, missing padding…). */
const dateishArb = fc.oneof(
  dateArb,
  fc
    .tuple(
      fc.integer({ min: 0, max: 3000 }),
      fc.integer({ min: 0, max: 13 }),
      fc.integer({ min: 0, max: 32 }),
    )
    .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`),
  fc.string({ maxLength: 12 }),
);

describe('projectCalendarQuery', () => {
  it('never throws, and accepts exactly the ordered ranges of at most 366 days (property)', () => {
    fc.assert(
      fc.property(dateishArb, dateishArb, (from, to) => {
        const result = c.projectCalendarQuery.safeParse({ from, to });
        const acceptable =
          isValidDateOnly(from) &&
          isValidDateOnly(to) &&
          compareDateOnly(from, to) <= 0 &&
          diffInDays(to, from) + 1 <= c.CALENDAR_MAX_DAYS;
        expect(result.success).toBe(acceptable);
      }),
    );
  });

  it('accepts boundary ranges and rejects one day more', () => {
    expect(c.projectCalendarQuery.safeParse({ from: '2026-04-10', to: '2026-04-10' }).success).toBe(
      true,
    );
    const from = '2026-01-01';
    const last = addDays(from, c.CALENDAR_MAX_DAYS - 1);
    expect(c.projectCalendarQuery.safeParse({ from, to: last }).success).toBe(true);
    expect(c.projectCalendarQuery.safeParse({ from, to: addDays(last, 1) }).success).toBe(false);
    expect(c.projectCalendarQuery.safeParse({ from: '2026-02-30', to: '2026-03-01' }).success).toBe(
      false,
    );
  });
});

describe('project date order', () => {
  it('accepts start ≤ target and rejects start > target (property)', () => {
    fc.assert(
      fc.property(dateArb, dateArb, (startDate, targetDate) => {
        const result = c.createProjectBody.safeParse({ name: 'P', startDate, targetDate });
        expect(result.success).toBe(compareDateOnly(startDate, targetDate) <= 0);
        if (!result.success)
          expect(result.error.issues.map((i) => i.path.join('.'))).toEqual(['targetDate']);
        const update = c.updateProjectBody.safeParse({ startDate, targetDate });
        expect(update.success).toBe(result.success);
      }),
    );
  });

  it('does not report a date-order issue for malformed dates', () => {
    const result = c.createProjectBody.safeParse({
      name: 'P',
      startDate: '2026-1-01',
      targetDate: '2026-01-02',
    });
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((i) => i.path.join('.'))).toEqual(['startDate']);
  });
});

describe('projectAnalyticsQuery', () => {
  it('defaults and bounds', () => {
    expect(c.projectAnalyticsQuery.parse({})).toEqual({ weeks: 12, timeZone: 'UTC' });
    expect(c.projectAnalyticsQuery.parse({ weeks: '26', timeZone: 'Asia/Kolkata' })).toEqual({
      weeks: 26,
      timeZone: 'Asia/Kolkata',
    });
    for (const q of [
      { weeks: '0' },
      { weeks: '27' },
      { weeks: '1.5' },
      { timeZone: 'Nowhere/City' },
    ])
      expect(c.projectAnalyticsQuery.safeParse(q).success, JSON.stringify(q)).toBe(false);
  });

  it('rejects raw UTC offsets (sign conventions differ between JS and Postgres)', () => {
    for (const timeZone of ['+05:00', '-03:30'])
      expect(c.projectAnalyticsQuery.safeParse({ timeZone }).success).toBe(false);
  });
});

describe('project update bodies', () => {
  const doc = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
  });

  it('requires visible text and a known health', () => {
    expect(
      c.createProjectUpdateBody.safeParse({ health: 'on_track', body: doc('Hi') }).success,
    ).toBe(true);
    expect(c.createProjectUpdateBody.safeParse({ health: 'on_track', body: doc('') }).success).toBe(
      false,
    );
    expect(c.createProjectUpdateBody.safeParse({ health: 'great', body: doc('Hi') }).success).toBe(
      false,
    );
    expect(c.editProjectUpdateBody.safeParse({}).success).toBe(false);
    expect(c.editProjectUpdateBody.safeParse({ health: 'off_track' }).success).toBe(true);
  });
});
