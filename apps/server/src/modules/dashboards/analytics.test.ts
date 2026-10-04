import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDays, diffInDays, formatDateOnly, weekdayOf } from '@nexus/shared';
import { isoWeekBounds } from './analytics';

const dateOnly = fc
  .date({
    min: new Date('1990-01-01T00:00:00Z'),
    max: new Date('2100-12-31T00:00:00Z'),
    noInvalidDate: true,
  })
  .map((d) => formatDateOnly(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()));

describe('isoWeekBounds', () => {
  it('returns the Monday..Sunday week containing the date', () => {
    fc.assert(
      fc.property(dateOnly, (today) => {
        const { weekStart, weekEnd } = isoWeekBounds(today);
        expect(weekdayOf(weekStart)).toBe(1);
        expect(weekEnd).toBe(addDays(weekStart, 6));
        expect(diffInDays(today, weekStart)).toBeGreaterThanOrEqual(0);
        expect(diffInDays(weekEnd, today)).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('handles year boundaries', () => {
    expect(isoWeekBounds('2026-01-01')).toEqual({ weekStart: '2025-12-29', weekEnd: '2026-01-04' });
    expect(isoWeekBounds('2026-10-04')).toEqual({ weekStart: '2026-09-28', weekEnd: '2026-10-04' });
  });
});
