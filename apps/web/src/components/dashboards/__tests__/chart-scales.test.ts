import { describe, expect, it } from 'vitest';
import {
  CHART_PADDING,
  donutSegments,
  linePath,
  niceScale,
  niceStep,
  percent,
  throughputGeometry,
  type ThroughputWeek,
} from '../chart-scales';

const weeks = (pairs: Array<[number, number]>): ThroughputWeek[] =>
  pairs.map(([created, completed], i) => ({
    weekStart: `2026-0${1 + Math.floor(i / 4)}-0${1 + (i % 4)}`,
    isoWeek: `2026-W${String(i + 1).padStart(2, '0')}`,
    created,
    completed,
  }));

describe('nice scales', () => {
  it.each([
    [0, 1],
    [0.4, 1],
    [1.5, 2],
    [2.5, 5],
    [7, 10],
    [12, 20],
    [45, 50],
    [130, 200],
  ])('niceStep(%s) = %s', (raw, step) => {
    expect(niceStep(raw)).toBe(step);
  });

  it('covers the maximum with clean integer ticks', () => {
    expect(niceScale(0)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
    expect(niceScale(3)).toEqual({ max: 3, ticks: [0, 1, 2, 3] });
    expect(niceScale(7)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
    expect(niceScale(10)).toEqual({ max: 10, ticks: [0, 5, 10] });
    expect(niceScale(37)).toEqual({ max: 40, ticks: [0, 10, 20, 30, 40] });
    for (let v = 0; v <= 500; v += 7) {
      const { max, ticks } = niceScale(v);
      expect(max).toBeGreaterThanOrEqual(v);
      expect(ticks[0]).toBe(0);
      expect(ticks.at(-1)).toBe(max);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      expect(ticks.length).toBeLessThanOrEqual(6);
      expect(ticks.every(Number.isInteger)).toBe(true);
    }
  });

  it('survives garbage input', () => {
    expect(niceScale(Number.NaN).max).toBe(4);
    expect(niceScale(-5).max).toBe(4);
  });
});

describe('throughput geometry', () => {
  const size = { width: 400, height: 200 };

  it('maps weeks to x across the plot and counts to y from the baseline', () => {
    const g = throughputGeometry(
      weeks([
        [0, 0],
        [5, 2],
        [10, 8],
      ]),
      size,
    );
    expect(g.max).toBe(10);
    expect(g.plot).toEqual({
      left: CHART_PADDING.left,
      right: 400 - CHART_PADDING.right,
      top: CHART_PADDING.top,
      bottom: 200 - CHART_PADDING.bottom,
    });
    expect(g.created.map((p) => p.x)).toEqual([
      g.plot.left,
      (g.plot.left + g.plot.right) / 2,
      g.plot.right,
    ]);
    expect(g.created[0]!.y).toBe(g.plot.bottom);
    expect(g.created[2]!.y).toBe(g.plot.top);
    expect(g.completed[2]!.y).toBeCloseTo(g.plot.bottom - 0.8 * (g.plot.bottom - g.plot.top));
    expect(g.ticks.map((t) => t.value)).toEqual([0, 5, 10]);
    expect(g.ticks[0]!.y).toBe(g.plot.bottom);
  });

  it('finds the nearest week for a pointer x (clamped)', () => {
    const g = throughputGeometry(
      weeks([
        [1, 1],
        [2, 2],
        [3, 3],
        [4, 4],
      ]),
      size,
    );
    expect(g.indexAt(-100)).toBe(0);
    expect(g.indexAt(g.xAt(1) + 3)).toBe(1);
    expect(g.indexAt(g.xAt(2) - 3)).toBe(2);
    expect(g.indexAt(10_000)).toBe(3);
  });

  it('centers a single week and handles an empty series', () => {
    const one = throughputGeometry(weeks([[3, 1]]), size);
    expect(one.created[0]!.x).toBe((one.plot.left + one.plot.right) / 2);
    expect(one.indexAt(0)).toBe(0);
    const none = throughputGeometry([], size);
    expect(none.created).toEqual([]);
    expect(none.max).toBe(4);
  });

  it('thins x labels but always labels the latest week', () => {
    const many = weeks(Array.from({ length: 52 }, (_, i) => [i, i] as [number, number]));
    const g = throughputGeometry(many, size, { maxLabels: 6 });
    expect(g.labelIndices.length).toBeLessThanOrEqual(6);
    expect(g.labelIndices.at(-1)).toBe(51);
    const gaps = g.labelIndices.slice(1).map((v, i) => v - g.labelIndices[i]!);
    expect(new Set(gaps).size).toBe(1);
  });

  it('never produces NaN for tiny sizes', () => {
    const g = throughputGeometry(
      weeks([
        [1, 2],
        [3, 4],
      ]),
      { width: 0, height: 0 },
    );
    for (const p of [...g.created, ...g.completed]) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('builds an SVG path through the points', () => {
    expect(
      linePath([
        { x: 0, y: 10 },
        { x: 5.25, y: 2 },
      ]),
    ).toBe('M0.0 10.0 L5.3 2.0');
    expect(linePath([])).toBe('');
  });
});

describe('proportions', () => {
  it('rounds percentages and guards division by zero', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(5, 0)).toBe(0);
  });

  it('lays donut slices end to end with gaps between visible slices', () => {
    const segs = donutSegments([50, 25, 25, 0], 100, 2);
    expect(segs.map((s) => s.offset)).toEqual([0, 50, 75, 100]);
    expect(segs.map((s) => s.length)).toEqual([48, 23, 23, 0]);
    expect(donutSegments([10], 100, 2)).toEqual([{ length: 100, offset: 0 }]);
    expect(donutSegments([0, 0], 100)).toEqual([
      { length: 0, offset: 0 },
      { length: 0, offset: 0 },
    ]);
  });
});
