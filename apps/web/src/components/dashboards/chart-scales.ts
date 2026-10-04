/**
 * Pure scale math for dashboard charts (throughput lines, breakdown bars). Kept free of React
 * so it can be tested exhaustively.
 */

/** A "nice" step (1, 2, 5 × 10ⁿ) for roughly `raw` units per tick; integers only (counts). */
export function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 1) return 1;
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  const fraction = raw / base;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return Math.max(1, nice * base);
}

/** Axis maximum and ticks covering `max` with about `count` intervals (0 → 0..count). */
export function niceScale(max: number, count = 4): { max: number; ticks: number[] } {
  const safe = Math.max(0, Number.isFinite(max) ? max : 0);
  const step = safe === 0 ? 1 : niceStep(safe / count);
  const top = safe === 0 ? count : Math.ceil(safe / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { max: top, ticks };
}

export interface ThroughputWeek {
  weekStart: string;
  isoWeek: string;
  created: number;
  completed: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface ThroughputGeometry {
  width: number;
  height: number;
  plot: { left: number; right: number; top: number; bottom: number };
  max: number;
  ticks: Array<{ value: number; y: number }>;
  created: Point[];
  completed: Point[];
  /** Indices of weeks that get an x-axis label (evenly thinned, always the last one). */
  labelIndices: number[];
  xAt: (index: number) => number;
  yAt: (value: number) => number;
  /** Nearest week index for a pointer x position (clamped). */
  indexAt: (x: number) => number;
}

export const CHART_PADDING = { top: 12, right: 16, bottom: 28, left: 36 };

/** Pixel geometry of the created-vs-completed line chart for a given size. */
export function throughputGeometry(
  weeks: readonly ThroughputWeek[],
  size: { width: number; height: number },
  options: { maxLabels?: number } = {},
): ThroughputGeometry {
  const width = Math.max(1, size.width);
  const height = Math.max(1, size.height);
  const plot = {
    left: CHART_PADDING.left,
    right: Math.max(CHART_PADDING.left + 1, width - CHART_PADDING.right),
    top: CHART_PADDING.top,
    bottom: Math.max(CHART_PADDING.top + 1, height - CHART_PADDING.bottom),
  };
  const n = weeks.length;
  const { max, ticks } = niceScale(
    Math.max(0, ...weeks.map((w) => Math.max(w.created, w.completed))),
  );
  const xAt = (i: number) =>
    n <= 1 ? (plot.left + plot.right) / 2 : plot.left + (i / (n - 1)) * (plot.right - plot.left);
  const yAt = (v: number) => plot.bottom - (v / max) * (plot.bottom - plot.top);
  const indexAt = (x: number) => {
    if (n <= 1) return 0;
    const t = (x - plot.left) / (plot.right - plot.left);
    return Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))));
  };
  const maxLabels = Math.max(1, options.maxLabels ?? Math.floor((plot.right - plot.left) / 56));
  const every = Math.max(1, Math.ceil(n / maxLabels));
  const labelIndices: number[] = [];
  for (let i = n - 1; i >= 0; i -= every) labelIndices.unshift(i);
  return {
    width,
    height,
    plot,
    max,
    ticks: ticks.map((value) => ({ value, y: yAt(value) })),
    created: weeks.map((w, i) => ({ x: xAt(i), y: yAt(w.created) })),
    completed: weeks.map((w, i) => ({ x: xAt(i), y: yAt(w.completed) })),
    labelIndices,
    xAt,
    yAt,
    indexAt,
  };
}

/** SVG path through points ("M x y L x y …"). */
export function linePath(points: readonly Point[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

/** Share of `value` in `total` as a whole percentage (0 when total is 0). */
export function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

/**
 * Donut segments for ≤ `maxSlices` groups (the tail folds into "other"), as stroke-dasharray
 * arcs on a circle of circumference `circumference`, with a `gap` between slices.
 */
export function donutSegments(
  values: readonly number[],
  circumference: number,
  gap = 2,
): Array<{ length: number; offset: number }> {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => ({ length: 0, offset: 0 }));
  const visible = values.filter((v) => v > 0).length;
  let cursor = 0;
  return values.map((v) => {
    const raw = (v / total) * circumference;
    const length = v > 0 ? Math.max(0, raw - (visible > 1 ? gap : 0)) : 0;
    const seg = { length, offset: cursor };
    cursor += raw;
    return seg;
  });
}
