import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  burnupSeries,
  isoWeek,
  parseWeeks,
  throughputWeeks,
  topBreakdown,
} from '../model/analytics';
import { completionPercent, progressSegments, remaining } from '../model/progress';
import { progress } from './fixtures';

describe('progressSegments', () => {
  it('splits the scope by state type in display order', () => {
    const segs = progressSegments(
      progress({ completed: 2, started: 1, unstarted: 1, canceled: 5 }),
    );
    expect(segs).toEqual([
      { type: 'completed', count: 2, percent: 50 },
      { type: 'started', count: 1, percent: 25 },
      { type: 'unstarted', count: 1, percent: 25 },
      { type: 'backlog', count: 0, percent: 0 },
    ]);
  });

  it('is all zeros for an empty scope', () => {
    expect(progressSegments(progress()).every((s) => s.percent === 0)).toBe(true);
  });

  it('shares always add up to exactly 100 (property)', () => {
    const n = fc.integer({ min: 0, max: 10_000 });
    fc.assert(
      fc.property(n, n, n, n, (completed, started, unstarted, backlog) => {
        const segs = progressSegments(progress({ completed, started, unstarted, backlog }));
        const sum = segs.reduce((s, x) => s + x.percent, 0);
        expect(sum).toBe(completed + started + unstarted + backlog === 0 ? 0 : 100);
        for (const s of segs) expect(s.percent).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('computes completion like the server', () => {
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(2, 3)).toBe(67);
    expect(completionPercent(0, 0)).toBe(0);
    expect(completionPercent(5, 3)).toBe(100);
    expect(remaining({ total: 5, completed: 2 })).toBe(3);
    expect(remaining({ total: 1, completed: 2 })).toBe(0);
  });
});

describe('burnupSeries', () => {
  const weekly = [
    { weekStart: '2026-09-07', created: 4, completed: 0 },
    { weekStart: '2026-09-14', created: 2, completed: 1 },
    { weekStart: '2026-09-21', created: 0, completed: 3 },
    { weekStart: '2026-09-28', created: 1, completed: 1 },
  ];

  it('reconstructs scope and completed per week, ending at the current totals', () => {
    expect(burnupSeries(weekly, { total: 10, completed: 6 })).toEqual([
      { weekStart: '2026-09-07', scope: 7, completed: 1 },
      { weekStart: '2026-09-14', scope: 9, completed: 2 },
      { weekStart: '2026-09-21', scope: 9, completed: 5 },
      { weekStart: '2026-09-28', scope: 10, completed: 6 },
    ]);
  });

  it('clamps at zero when history includes since-archived or canceled issues', () => {
    const s = burnupSeries(weekly, { total: 3, completed: 1 });
    expect(s[0]).toEqual({ weekStart: '2026-09-07', scope: 0, completed: 0 });
    expect(s.at(-1)).toEqual({ weekStart: '2026-09-28', scope: 3, completed: 1 });
  });

  it('is empty without weeks', () => {
    expect(burnupSeries([], { total: 3, completed: 1 })).toEqual([]);
  });

  it('is monotonic, never negative, completed ≤ scope, and ends at now (property)', () => {
    const week = fc.record({
      created: fc.integer({ min: 0, max: 50 }),
      completed: fc.integer({ min: 0, max: 50 }),
    });
    fc.assert(
      fc.property(
        fc.array(week, { minLength: 1, maxLength: 26 }),
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 0, max: 500 }),
        (weeks, total, completedRaw) => {
          const completed = Math.min(total, completedRaw);
          const series = burnupSeries(
            weeks.map((w, i) => ({ weekStart: `w${i}`, ...w })),
            { total, completed },
          );
          expect(series.at(-1)).toMatchObject({ scope: total, completed });
          for (let i = 0; i < series.length; i++) {
            const p = series[i]!;
            expect(p.scope).toBeGreaterThanOrEqual(0);
            expect(p.completed).toBeGreaterThanOrEqual(0);
            expect(p.completed).toBeLessThanOrEqual(p.scope);
            if (i > 0) {
              expect(p.scope).toBeGreaterThanOrEqual(series[i - 1]!.scope);
              expect(p.completed).toBeGreaterThanOrEqual(series[i - 1]!.completed);
            }
          }
        },
      ),
    );
  });
});

describe('isoWeek', () => {
  it('labels ISO weeks, including year boundaries', () => {
    expect(isoWeek('2026-09-28')).toBe('2026-W40');
    expect(isoWeek('2026-01-01')).toBe('2026-W01');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(isoWeek('2024-12-30')).toBe('2025-W01');
    expect(isoWeek('2021-01-03')).toBe('2020-W53');
    expect(isoWeek('nope')).toBe('');
  });

  it('adds iso weeks to the throughput series', () => {
    expect(throughputWeeks([{ weekStart: '2026-09-28', created: 1, completed: 2 }])).toEqual([
      { weekStart: '2026-09-28', isoWeek: '2026-W40', created: 1, completed: 2 },
    ]);
  });
});

describe('topBreakdown / parseWeeks', () => {
  it('sorts by value and folds the tail into "other"', () => {
    const rows = [
      { key: 'a', label: 'Ann', value: 1, completed: 1 },
      { key: 'b', label: 'Bob', value: 5, completed: 2 },
      { key: 'c', label: 'Cid', value: 3, completed: 0 },
      { key: 'd', label: 'Dee', value: 3, completed: 3 },
    ];
    expect(topBreakdown(rows, 10, 'Other').map((r) => r.key)).toEqual(['b', 'c', 'd', 'a']);
    expect(topBreakdown(rows, 3, 'Other')).toEqual([
      { key: 'b', label: 'Bob', value: 5, completed: 2 },
      { key: 'c', label: 'Cid', value: 3, completed: 0 },
      { key: '__other', label: 'Other', value: 4, completed: 4 },
    ]);
  });

  it('accepts only the offered week counts', () => {
    expect(parseWeeks('4')).toBe(4);
    expect(parseWeeks('26')).toBe(26);
    expect(parseWeeks('13')).toBe(12);
    expect(parseWeeks(null)).toBe(12);
  });
});
