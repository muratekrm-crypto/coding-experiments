'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { useI18n } from '@/lib/i18n';

/*
 * Small SVG chart kit following the data-viz rules used across NEXUS:
 *  - categorical colors come from the fixed --series-N slots (validated for color
 *    vision deficiency on both themes), never generated;
 *  - 2px lines with round joins, >= 8px end markers with a 2px surface ring, area
 *    washes at ~10% opacity, bars <= 24px with 4px rounded data-ends;
 *  - hairline solid gridlines, clean rounded ticks, text in text tokens (never the
 *    series color);
 *  - a legend for >= 2 series plus direct end labels, a crosshair tooltip that lists
 *    every series and works with the keyboard (arrow keys), and a table view so no
 *    value depends on hover or color.
 */

export interface Series {
  id: string;
  label: string;
  values: number[];
  /** Slot 1-8 of the categorical palette, or 'muted' for de-emphasized context. */
  color: number | 'muted';
  /** Draw the ~10% area wash under the line (single emphasized series). */
  area?: boolean;
}

const seriesColor = (c: Series['color']) =>
  c === 'muted' ? 'var(--series-muted)' : `var(--series-${c})`;

/** Rounds a max up to a "nice" axis end and returns evenly spaced ticks. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.0001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  if (ticks[ticks.length - 1]! < max) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {series.map((s) => (
        <li key={s.id} className="flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-3.5 rounded-full"
            style={{ backgroundColor: seriesColor(s.color) }}
            aria-hidden="true"
          />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  const { t, locale } = useI18n();
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer select-none text-subtle hover:text-fg">
        {t('charts.viewTable')}
      </summary>
      <div className="mt-2 max-h-64 overflow-auto rounded-md border border-border">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-surface">
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col" className="px-2 py-1 font-medium text-muted">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-border">
                {r.map((cell, j) => (
                  <td
                    key={j}
                    className={cn(
                      'px-2 py-1',
                      typeof cell === 'number' && 'text-right tabular-nums',
                    )}
                  >
                    {typeof cell === 'number' ? formatNumber(cell, locale) : cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * Multi-series line chart over a shared x axis (dates or categories). Height is
 * fixed; width follows the container via the viewBox.
 */
export function LineChart({
  title,
  xLabels,
  series,
  height = 220,
  formatX = (x) => x,
}: {
  title: string;
  xLabels: string[];
  series: Series[];
  height?: number;
  formatX?: (x: string) => string;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const width = 640;
  const pad = { top: 12, right: 72, bottom: 24, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const ticks = useMemo(() => niceTicks(max), [max]);
  const yMax = ticks[ticks.length - 1] ?? max;
  const n = xLabels.length;
  const x = (i: number) => pad.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => pad.top + innerH - (v / yMax) * innerH;
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const onPointer = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg || n === 0) return;
    const rect = svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const i = Math.round(((px - pad.left) / innerW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (n === 0) return;
    if (e.key === 'ArrowRight') setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? n) - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(n - 1);
    else if (e.key === 'Escape') setActive(null);
    else return;
    e.preventDefault();
  };

  // Every ~nth x label so they never collide.
  const labelEvery = Math.max(1, Math.ceil(n / 6));
  const tooltipLeft = active !== null ? (x(active) / width) * 100 : 0;

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-medium">{title}</span>
        <Legend series={series} />
      </figcaption>
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full touch-none overflow-visible focus-visible:outline-2 focus-visible:outline-ring"
          role="img"
          aria-labelledby={`${id}-desc`}
          tabIndex={0}
          onPointerMove={onPointer}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          <desc id={`${id}-desc`}>{t('charts.lineDescription', { title, count: n })}</desc>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--chart-grid)"
                strokeWidth={1}
              />
              <text
                x={pad.left - 6}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-subtle text-[10px] tabular-nums"
              >
                {formatNumber(tick, locale)}
              </text>
            </g>
          ))}
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(0)}
            y2={y(0)}
            stroke="var(--chart-axis)"
            strokeWidth={1}
          />
          {xLabels.map((label, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <text
                key={label + i}
                x={x(i)}
                y={height - 6}
                textAnchor="middle"
                className="fill-subtle text-[10px]"
              >
                {formatX(label)}
              </text>
            ) : null,
          )}
          {series.map((s) => {
            const points = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
            const last = s.values.length - 1;
            return (
              <g key={s.id}>
                {s.area && last >= 0 ? (
                  <polygon
                    points={`${x(0)},${y(0)} ${points} ${x(last)},${y(0)}`}
                    fill={seriesColor(s.color)}
                    opacity={0.1}
                  />
                ) : null}
                <polyline
                  points={points}
                  fill="none"
                  stroke={seriesColor(s.color)}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {last >= 0 ? (
                  <>
                    <circle
                      cx={x(last)}
                      cy={y(s.values[last]!)}
                      r={4}
                      fill={seriesColor(s.color)}
                      stroke="var(--canvas)"
                      strokeWidth={2}
                    />
                    {/* Direct end label: value then series name, in text ink. */}
                    <text
                      x={x(last) + 8}
                      y={y(s.values[last]!)}
                      dominantBaseline="middle"
                      className="fill-muted text-[10px]"
                    >
                      {formatNumber(s.values[last]!, locale)} {s.label}
                    </text>
                  </>
                ) : null}
              </g>
            );
          })}
          {active !== null ? (
            <g>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={pad.top}
                y2={y(0)}
                stroke="var(--chart-axis)"
                strokeWidth={1}
              />
              {series.map((s) => (
                <circle
                  key={s.id}
                  cx={x(active)}
                  cy={y(s.values[active] ?? 0)}
                  r={4}
                  fill={seriesColor(s.color)}
                  stroke="var(--canvas)"
                  strokeWidth={2}
                />
              ))}
            </g>
          ) : null}
        </svg>
        {active !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 min-w-32 rounded-md border border-border bg-canvas px-2.5 py-1.5 text-xs shadow-pop"
            // Beside the crosshair: right of it on the left half, left of it on the right
            // half, so it never covers the direct end labels.
            style={
              tooltipLeft > 50
                ? { right: `calc(${100 - tooltipLeft}% + 8px)` }
                : { left: `calc(${tooltipLeft}% + 8px)` }
            }
          >
            <div className="mb-1 text-subtle">{formatX(xLabels[active] ?? '')}</div>
            {series.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ backgroundColor: seriesColor(s.color) }}
                  aria-hidden="true"
                />
                <span className="font-semibold tabular-nums text-fg">
                  {formatNumber(s.values[active] ?? 0, locale)}
                </span>
                <span className="text-muted">{s.label}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <DataTable
        caption={title}
        columns={['', ...series.map((s) => s.label)]}
        rows={xLabels.map((label, i) => [formatX(label), ...series.map((s) => s.values[i] ?? 0)])}
      />
    </figure>
  );
}

/** Horizontal bars for comparing categories (one measure, optional "of total" track). */
export function BarList({
  title,
  items,
  color = 1,
  unitLabel,
}: {
  title: string;
  items: { label: string; value: number; total?: number }[];
  color?: number;
  unitLabel?: string;
}) {
  const { locale } = useI18n();
  const max = Math.max(1, ...items.map((i) => i.total ?? i.value));
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-[13px] font-medium">{title}</figcaption>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.label}
            className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2 text-xs"
          >
            <span className="truncate text-muted" title={item.label}>
              {item.label}
            </span>
            <span className="relative h-3" aria-hidden="true">
              {item.total !== undefined ? (
                <span
                  className="absolute inset-y-0 left-0 rounded-r bg-surface-3"
                  style={{ width: `${(item.total / max) * 100}%` }}
                />
              ) : null}
              <span
                className="absolute inset-y-0 left-0 rounded-r"
                style={{
                  width: `${(item.value / max) * 100}%`,
                  backgroundColor: `var(--series-${color})`,
                  minWidth: item.value > 0 ? 2 : 0,
                }}
              />
            </span>
            <span className="tabular-nums text-fg">
              {formatNumber(item.value, locale)}
              {item.total !== undefined ? (
                <span className="text-subtle"> / {formatNumber(item.total, locale)}</span>
              ) : null}
              {unitLabel ? <span className="sr-only"> {unitLabel}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-canvas p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-subtle">{hint}</div> : null}
    </div>
  );
}
