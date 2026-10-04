'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { linePath, throughputGeometry } from './chart-scales';
import { useElementSize } from './use-element-size';

export interface WeeklyLineSeries {
  /** Legend, tooltip and table column name. */
  label: string;
  /** CSS color (a validated categorical slot, e.g. `var(--series-1)`). */
  color: string;
  /** One value per week. */
  values: readonly number[];
  /** Dashed stroke (and legend swatch), so the series differ by more than color. */
  dashed?: boolean;
  /** A light area under the line. */
  area?: boolean;
}

export interface WeeklyLineChartLabels {
  /** Names the legend, the data table (caption) and its scroll region. */
  title: string;
  /** Accessible name of the focusable plot (mention the arrow keys). */
  chart: string;
  /** Header of the week column of the data table. */
  week: string;
  showTable: string;
  showChart: string;
  tooltipWeek: (date: string) => string;
}

/**
 * Two count series per ISO week on one axis (dashboards throughput, project burn-up): 2px lines
 * with end dots on a surface ring, a legend (identity never by color alone), a crosshair tooltip
 * on hover and on keyboard focus (←/→, Home/End, Escape), and an equivalent data table that is
 * visually hidden unless toggled on. Shown, the table is a labelled, focusable scroll region.
 */
export function WeeklyLineChart({
  weeks,
  series,
  labels,
  endLabels = false,
  minPlotHeight = 80,
  plotClassName = 'min-h-0',
  className,
}: {
  weeks: readonly { weekStart: string; isoWeek: string }[];
  series: readonly [WeeklyLineSeries, WeeklyLineSeries];
  labels: WeeklyLineChartLabels;
  /** Value labels at the last week while no week is active. */
  endLabels?: boolean;
  /** Minimum plot height used for the geometry (px). */
  minPlotHeight?: number;
  /** Plot sizing classes (default `min-h-0`: the plot takes the space the container leaves). */
  plotClassName?: string;
  /** Root classes (where the series color variables are defined). */
  className?: string;
}) {
  const { formatCalendarDate } = useI18n();
  const plotRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(plotRef);
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const captionId = useId();
  const [first, second] = series;
  const geo = useMemo(
    () =>
      throughputGeometry(
        weeks.map((w, i) => ({
          weekStart: w.weekStart,
          isoWeek: w.isoWeek,
          created: first.values[i] ?? 0,
          completed: second.values[i] ?? 0,
        })),
        { width: size.width, height: Math.max(minPlotHeight, size.height) },
      ),
    [weeks, first.values, second.values, size.width, size.height, minPlotHeight],
  );
  // Each series with its pixel points (the geometry names the two lines created / completed).
  const lines = [
    { s: first, points: geo.created },
    { s: second, points: geo.completed },
  ];
  const last = weeks.length - 1;
  const label = (i: number) =>
    formatCalendarDate(weeks[i]!.weekStart, {
      // dateStyle cannot be combined with month/day; unset the provider default.
      dateStyle: undefined,
      month: 'short',
      day: 'numeric',
    });

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setActive(geo.indexAt(e.clientX - rect.left));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : last);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? -1 : 1;
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + step)));
    } else if (e.key === 'Escape') setActive(null);
  };

  const ready = size.width > 0 && weeks.length > 0;
  const endLabelsCollide =
    last >= 0 && Math.abs(geo.created[last]!.y - geo.completed[last]!.y) < 14;
  const marker = active ?? last;

  return (
    <div className={cn('flex h-full min-h-0 flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        <ul className="flex gap-3" aria-label={labels.title}>
          {series.map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <Swatch series={s} />
              {s.label}
            </li>
          ))}
        </ul>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? labels.showChart : labels.showTable}
        </Button>
      </div>

      <div
        ref={plotRef}
        className={cn('relative flex-1', plotClassName, showTable && 'hidden')}
        tabIndex={showTable ? -1 : 0}
        role="group"
        aria-label={labels.chart}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((a) => a ?? last)}
        onBlur={() => setActive(null)}
      >
        {ready ? (
          <svg
            width={geo.width}
            height={geo.height}
            className="absolute inset-0 overflow-visible"
            aria-hidden="true"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(null)}
          >
            {geo.ticks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={geo.plot.left}
                  x2={geo.plot.right}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
                <text
                  x={geo.plot.left - 6}
                  y={tick.y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-fg-subtle text-[10px] tabular-nums"
                >
                  {tick.value}
                </text>
              </g>
            ))}
            {geo.labelIndices.map((i) => (
              <text
                key={i}
                x={geo.xAt(i)}
                y={geo.plot.bottom + 16}
                textAnchor={i === last && weeks.length > 1 ? 'end' : 'middle'}
                className="fill-fg-subtle text-[10px]"
              >
                {label(i)}
              </text>
            ))}
            {lines.map(({ s, points }) =>
              s.area && last >= 0 ? (
                <path
                  key={`area-${s.label}`}
                  d={`${linePath(points)} L${points[last]!.x.toFixed(1)} ${geo.plot.bottom} L${points[0]!.x.toFixed(1)} ${geo.plot.bottom} Z`}
                  fill={s.color}
                  opacity={0.12}
                />
              ) : null,
            )}
            {active !== null ? (
              <line
                x1={geo.xAt(active)}
                x2={geo.xAt(active)}
                y1={geo.plot.top}
                y2={geo.plot.bottom}
                stroke="var(--border-strong)"
                strokeWidth={1}
              />
            ) : null}
            {lines.map(({ s, points }) => {
              const p = points[marker];
              return (
                <g key={s.label}>
                  <path
                    d={linePath(points)}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeDasharray={s.dashed ? '6 4' : undefined}
                    strokeLinejoin="round"
                    strokeLinecap={s.dashed ? undefined : 'round'}
                  />
                  {p ? (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={4}
                      fill={s.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                  ) : null}
                </g>
              );
            })}
            {endLabels && active === null && !endLabelsCollide && last >= 0
              ? lines.map(({ s, points }) => {
                  const p = points[last]!;
                  return (
                    <text
                      key={s.label}
                      x={p.x - 8}
                      y={p.y - 8}
                      textAnchor="end"
                      className="fill-fg-muted text-[10px] font-medium tabular-nums"
                    >
                      {s.values[last]}
                    </text>
                  );
                })
              : null}
          </svg>
        ) : null}
        {active !== null && weeks[active] ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 rounded-md border border-border bg-surface px-2 py-1.5 text-xs shadow-card"
            style={{
              left: Math.min(Math.max(0, geo.xAt(active) - 64), Math.max(0, geo.width - 132)),
              width: 132,
            }}
          >
            <p className="mb-1 text-fg-muted">{labels.tooltipWeek(label(active))}</p>
            {series.map((s) => (
              <p key={s.label} className="flex items-center gap-1.5">
                <Swatch series={s} />
                <span className="font-semibold tabular-nums text-fg">{s.values[active]}</span>
                <span className="text-fg-muted">{s.label}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>

      <div
        id={tableId}
        // Shown, the table scrolls inside the widget: a scrollable region must be reachable and
        // named for keyboard and screen reader users (axe: scrollable-region-focusable).
        tabIndex={showTable ? 0 : undefined}
        role={showTable ? 'region' : undefined}
        aria-labelledby={showTable ? captionId : undefined}
        className={showTable ? 'min-h-0 flex-1 overflow-auto' : 'sr-only'}
      >
        <table className="w-full text-left text-xs">
          <caption id={captionId} className="sr-only">
            {labels.title}
          </caption>
          <thead>
            <tr className="border-b border-border text-fg-muted">
              <th scope="col" className="py-1 pr-2 font-medium">
                {labels.week}
              </th>
              {series.map((s, si) => (
                <th
                  key={s.label}
                  scope="col"
                  className={cn('py-1 text-right font-medium', si === 0 && 'pr-2')}
                >
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((w, i) => (
              <tr key={w.weekStart} className="border-b border-border last:border-0">
                <th scope="row" className="py-1 pr-2 font-normal">
                  {label(i)} <span className="text-fg-subtle">({w.isoWeek})</span>
                </th>
                {series.map((s, si) => (
                  <td
                    key={s.label}
                    className={cn('py-1 text-right tabular-nums', si === 0 && 'pr-2')}
                  >
                    {s.values[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Legend / tooltip key: a short line in the series color (dashed when the line is). */
function Swatch({ series }: { series: WeeklyLineSeries }) {
  return (
    <svg width="14" height="4" aria-hidden="true" className="shrink-0">
      <line
        x1="0"
        y1="2"
        x2="14"
        y2="2"
        stroke={series.color}
        strokeWidth="2"
        strokeDasharray={series.dashed ? '4 2' : undefined}
      />
    </svg>
  );
}
