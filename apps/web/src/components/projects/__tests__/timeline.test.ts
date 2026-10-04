import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, compareDateOnly, diffInDays } from '@nexus/shared';
import {
  barGeometry,
  createScale,
  endOfMonth,
  monthsRange,
  monthTicks,
  rangeAround,
  shiftDate,
  startOfMonth,
  todayX,
} from '../model/timeline';

/** Arbitrary valid calendar date between 2000 and 2040. */
const dateArb = fc.integer({ min: 0, max: 40 * 366 }).map((n) => addDays('2000-01-01', n));

describe('createScale', () => {
  const scale = createScale({ from: '2026-01-01', to: '2026-03-31' }, 4);

  it('maps dates to day columns and back', () => {
    expect(scale.days).toBe(90);
    expect(scale.width).toBe(360);
    expect(scale.x('2026-01-01')).toBe(0);
    expect(scale.x('2026-01-02')).toBe(4);
    expect(scale.x('2026-03-31')).toBe(356);
    expect(scale.dateAt(0)).toBe('2026-01-01');
    expect(scale.dateAt(3.99)).toBe('2026-01-01');
    expect(scale.dateAt(4)).toBe('2026-01-02');
  });

  it('clamps positions outside the range', () => {
    expect(scale.dateAt(-50)).toBe('2026-01-01');
    expect(scale.dateAt(10_000)).toBe('2026-03-31');
    expect(scale.dateAt(Number.NaN)).toBe('2026-01-01');
  });

  it('is timezone independent (calendar dates across DST changes)', () => {
    // Europe and the US switch to summer time in March: every day is still one column.
    const s = createScale({ from: '2026-03-01', to: '2026-04-30' }, 1);
    expect(s.x('2026-03-29') - s.x('2026-03-28')).toBe(1);
    expect(s.x('2026-03-09') - s.x('2026-03-08')).toBe(1);
    expect(s.days).toBe(61);
  });

  it('round-trips every date in range (property)', () => {
    fc.assert(
      fc.property(
        dateArb,
        fc.integer({ min: 0, max: 400 }),
        fc.integer({ min: 1, max: 12 }),
        (from, len, dw) => {
          const to = addDays(from, len);
          const s = createScale({ from, to }, dw);
          const day = addDays(from, Math.floor(len / 2));
          expect(s.dateAt(s.x(day))).toBe(day);
          expect(s.dateAt(s.x(day) + dw - 0.001)).toBe(day);
          expect(s.contains(day)).toBe(true);
        },
      ),
    );
  });

  it('is monotonic: later dates are further right (property)', () => {
    fc.assert(
      fc.property(dateArb, dateArb, (a, b) => {
        const s = createScale({ from: '2000-01-01', to: '2041-01-01' }, 2);
        expect(Math.sign(s.x(a) - s.x(b))).toBe(compareDateOnly(a, b));
      }),
    );
  });
});

describe('monthTicks', () => {
  it('emits one tick per visible month, starting with a partial month', () => {
    const s = createScale({ from: '2026-01-15', to: '2026-03-10' }, 2);
    const ticks = monthTicks(s);
    expect(ticks.map((t) => t.month)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(ticks[0]).toMatchObject({ date: '2026-01-15', x: 0, width: 17 * 2 });
    expect(ticks[1]).toMatchObject({ date: '2026-02-01', x: 17 * 2, width: 28 * 2 });
    expect(ticks[2]).toMatchObject({ date: '2026-03-01', width: 10 * 2 });
  });

  it('handles leap years', () => {
    const s = createScale({ from: '2028-02-01', to: '2028-02-29' }, 1);
    expect(monthTicks(s)).toEqual([{ date: '2028-02-01', month: '2028-02', x: 0, width: 29 }]);
  });

  it('covers the whole width without gaps or overlaps (property)', () => {
    fc.assert(
      fc.property(dateArb, fc.integer({ min: 0, max: 500 }), (from, len) => {
        const s = createScale({ from, to: addDays(from, len) }, 3);
        const ticks = monthTicks(s);
        let x = 0;
        for (const t of ticks) {
          expect(t.x).toBe(x);
          expect(t.width).toBeGreaterThan(0);
          x += t.width;
        }
        expect(x).toBe(s.width);
      }),
    );
  });
});

describe('todayX', () => {
  const s = createScale({ from: '2026-10-01', to: '2026-10-31' }, 10);
  it('centers the marker in today’s column', () => {
    expect(todayX(s, '2026-10-01')).toBe(5);
    expect(todayX(s, '2026-10-04')).toBe(35);
  });
  it('is null outside the range or for invalid dates', () => {
    expect(todayX(s, '2026-09-30')).toBeNull();
    expect(todayX(s, '2026-11-01')).toBeNull();
    expect(todayX(s, 'not-a-date')).toBeNull();
  });
});

describe('barGeometry', () => {
  const s = createScale({ from: '2026-01-01', to: '2026-01-31' }, 10);

  it('spans from the start day to the end of the target day', () => {
    expect(barGeometry(s, '2026-01-03', '2026-01-05')).toMatchObject({
      left: 20,
      width: 30,
      clippedStart: false,
      clippedEnd: false,
    });
  });

  it('treats a single date as a one-day bar', () => {
    expect(barGeometry(s, null, '2026-01-10')).toMatchObject({ left: 90, width: 10 });
    expect(barGeometry(s, '2026-01-10', null)).toMatchObject({ left: 90, width: 10 });
  });

  it('clamps bars to the visible range and flags the clipped side', () => {
    expect(barGeometry(s, '2025-12-01', '2026-01-02')).toMatchObject({
      left: 0,
      width: 20,
      clippedStart: true,
      clippedEnd: false,
    });
    expect(barGeometry(s, '2026-01-30', '2026-03-01')).toMatchObject({
      left: 290,
      width: 20,
      clippedStart: false,
      clippedEnd: true,
    });
    expect(barGeometry(s, '2025-01-01', '2027-01-01')).toMatchObject({ left: 0, width: 310 });
  });

  it('returns null without dates or when the span is not visible', () => {
    expect(barGeometry(s, null, null)).toBeNull();
    expect(barGeometry(s, '2025-01-01', '2025-12-31')).toBeNull();
    expect(barGeometry(s, '2026-02-01', '2026-02-05')).toBeNull();
    expect(barGeometry(s, 'garbage', null)).toBeNull();
  });

  it('normalizes reversed spans', () => {
    expect(barGeometry(s, '2026-01-05', '2026-01-03')).toMatchObject({ left: 20, width: 30 });
  });

  it('always stays inside the track (property)', () => {
    fc.assert(
      fc.property(dateArb, dateArb, (a, b) => {
        const scale = createScale({ from: '2020-01-01', to: '2020-12-31' }, 2);
        const bar = barGeometry(scale, a, b);
        if (!bar) return;
        expect(bar.left).toBeGreaterThanOrEqual(0);
        expect(bar.left + bar.width).toBeLessThanOrEqual(scale.width);
        expect(bar.width).toBeGreaterThanOrEqual(scale.dayWidth);
      }),
    );
  });
});

describe('ranges', () => {
  it('rangeAround covers all dates and today, month-aligned with padding', () => {
    const r = rangeAround(['2026-11-20', null, '2027-01-05'], '2026-10-04', { padMonths: 1 });
    expect(r).toEqual({ from: '2026-09-01', to: '2027-02-28' });
  });

  it('rangeAround enforces a minimum length and a maximum span', () => {
    expect(rangeAround([], '2026-10-04', { padMonths: 0, minMonths: 3 })).toEqual({
      from: '2026-10-01',
      to: '2026-12-31',
    });
    const r = rangeAround(['2030-01-01'], '2026-10-04', { padMonths: 0, maxDays: 366 });
    expect(diffInDays(r.to, r.from) + 1).toBe(366);
  });

  it('monthsRange spans whole months', () => {
    expect(monthsRange('2026-10-17', 6)).toEqual({ from: '2026-10-01', to: '2027-03-31' });
    expect(startOfMonth('2026-02-17')).toBe('2026-02-01');
    expect(endOfMonth('2028-02-03')).toBe('2028-02-29');
  });

  it('shiftDate moves by days and respects bounds', () => {
    expect(shiftDate('2026-01-30', 3)).toBe('2026-02-02');
    expect(shiftDate('2026-01-30', 3, { to: '2026-01-31' })).toBe('2026-01-31');
    expect(shiftDate('2026-01-02', -7, { from: '2026-01-01' })).toBe('2026-01-01');
  });
});
