import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dateOnlyToUtcDate,
  diffDays,
  isDateOnly,
  isOverdue,
  isValidTimeZone,
  monthGrid,
  startOfWeek,
  timeZoneOffsetMinutes,
  todayInTimeZone,
  utcDateToDateOnly,
  weekday,
  zonedTimeToUtc,
} from '../src/utils/dates.js';

const dateOnlyArb = fc
  .date({
    min: new Date('1990-01-01T00:00:00Z'),
    max: new Date('2100-12-31T00:00:00Z'),
    noInvalidDate: true,
  })
  .map((d) => utcDateToDateOnly(d));

describe('date-only values', () => {
  it('validates calendar dates', () => {
    expect(isDateOnly('2024-02-29')).toBe(true);
    expect(isDateOnly('2023-02-29')).toBe(false);
    expect(isDateOnly('2024-13-01')).toBe(false);
    expect(isDateOnly('2024-1-01')).toBe(false);
    expect(isDateOnly('2024-04-31')).toBe(false);
  });

  it('property: utc round trip is identity', () => {
    fc.assert(
      fc.property(dateOnlyArb, (d) => {
        expect(utcDateToDateOnly(dateOnlyToUtcDate(d))).toBe(d);
      }),
    );
  });

  it('property: addDays/diffDays are inverse', () => {
    fc.assert(
      fc.property(dateOnlyArb, fc.integer({ min: -2000, max: 2000 }), (d, n) => {
        expect(diffDays(d, addDays(d, n))).toBe(n);
      }),
    );
  });

  it('addMonths clamps to the end of month', () => {
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2023-01-31', 1)).toBe('2023-02-28');
    expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
    expect(addMonths('2024-12-15', 1)).toBe('2025-01-15');
  });

  it('is not affected by the process timezone (date-only math is UTC based)', () => {
    // Regression guard for the classic `new Date("2024-03-10")` local-time bug.
    expect(addDays('2024-03-09', 1)).toBe('2024-03-10'); // US DST start
    expect(addDays('2024-11-02', 1)).toBe('2024-11-03'); // US DST end
    expect(weekday('2024-03-10')).toBe(0);
  });
});

describe('timezone-aware "today"', () => {
  const instant = new Date('2024-06-15T23:30:00Z');
  it.each([
    ['UTC', '2024-06-15'],
    ['Pacific/Kiritimati', '2024-06-16'], // UTC+14
    ['Pacific/Pago_Pago', '2024-06-15'], // UTC-11
    ['America/Los_Angeles', '2024-06-15'],
    ['Europe/Istanbul', '2024-06-16'], // UTC+3
    ['Asia/Kathmandu', '2024-06-16'], // UTC+5:45
  ])('%s sees %s', (tz, expected) => {
    expect(todayInTimeZone(tz, instant)).toBe(expected);
  });

  it('treats an unknown stored time zone as UTC instead of throwing', () => {
    expect(todayInTimeZone('Mars/Olympus_Mons', instant)).toBe(todayInTimeZone('UTC', instant));
  });

  it('overdue flips at local midnight, not UTC midnight', () => {
    // 2024-06-15 is due. In Istanbul it is already the 16th at 21:30Z.
    const lateEvening = new Date('2024-06-15T21:30:00Z');
    expect(isOverdue('2024-06-15', 'Europe/Istanbul', lateEvening)).toBe(true);
    expect(isOverdue('2024-06-15', 'America/New_York', lateEvening)).toBe(false);
    expect(isOverdue('2024-06-15', 'UTC', lateEvening)).toBe(false);
  });

  it('offsets reflect DST', () => {
    expect(timeZoneOffsetMinutes(new Date('2024-01-15T12:00:00Z'), 'America/New_York')).toBe(-300);
    expect(timeZoneOffsetMinutes(new Date('2024-07-15T12:00:00Z'), 'America/New_York')).toBe(-240);
    expect(timeZoneOffsetMinutes(new Date('2024-07-15T12:00:00Z'), 'Asia/Kathmandu')).toBe(345);
  });

  it('zonedTimeToUtc handles regular times and DST gaps', () => {
    expect(zonedTimeToUtc('2024-07-01', 9, 0, 'Europe/Istanbul').toISOString()).toBe(
      '2024-07-01T06:00:00.000Z',
    );
    expect(zonedTimeToUtc('2024-01-15', 9, 0, 'America/New_York').toISOString()).toBe(
      '2024-01-15T14:00:00.000Z',
    );
    // 02:30 does not exist on 2024-03-10 in New York; we land in the valid hour after the gap.
    const gap = zonedTimeToUtc('2024-03-10', 2, 30, 'America/New_York');
    expect(['2024-03-10T06:30:00.000Z', '2024-03-10T07:30:00.000Z']).toContain(gap.toISOString());
  });

  it('property: zonedTimeToUtc maps back to the requested wall clock (outside DST gaps)', () => {
    const zones = [
      'UTC',
      'Europe/Istanbul',
      'Asia/Kathmandu',
      'America/Los_Angeles',
      'Australia/Lord_Howe',
      'Pacific/Chatham',
    ];
    fc.assert(
      fc.property(
        dateOnlyArb,
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        fc.constantFrom(...zones),
        (d, h, m, tz) => {
          const utc = zonedTimeToUtc(d, h, m, tz);
          const back = new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
          }).format(utc);
          const expected = `${d}, ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
          if (back !== expected) {
            // Only acceptable mismatch: the requested time falls in a DST gap.
            const before = new Date(utc.getTime() - 3 * 3600_000);
            expect(timeZoneOffsetMinutes(before, tz)).not.toBe(timeZoneOffsetMinutes(utc, tz));
          }
        },
      ),
      { numRuns: 300 },
    );
  });

  it('validates time zones', () => {
    expect(isValidTimeZone('Europe/Istanbul')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });
});

describe('calendar helpers', () => {
  it('startOfWeek respects week start', () => {
    expect(startOfWeek('2024-06-13', 1)).toBe('2024-06-10'); // Monday
    expect(startOfWeek('2024-06-13', 0)).toBe('2024-06-09'); // Sunday
  });

  it('property: month grids cover the month in whole weeks', () => {
    fc.assert(
      fc.property(dateOnlyArb, fc.constantFrom(0 as const, 1 as const), (d, ws) => {
        const grid = monthGrid(d, ws);
        const flat = grid.flat();
        expect(flat.length % 7).toBe(0);
        expect(grid.length).toBeGreaterThanOrEqual(4);
        expect(grid.length).toBeLessThanOrEqual(6);
        const month = d.slice(0, 7);
        expect(flat.filter((x) => x.startsWith(month))).toHaveLength(
          new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0)).getUTCDate(),
        );
        for (const week of grid) expect(weekday(week[0] as string)).toBe(ws);
      }),
    );
  });
});
