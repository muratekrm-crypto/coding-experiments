'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { linePath, throughputGeometry, type ThroughputWeek } from './chart-scales';
import { useElementSize } from './use-element-size';

/**
 * Created vs completed issues per ISO week: two 2px lines on one count axis, end dots with a
 * surface ring, a legend (identity never by color alone), a crosshair tooltip on hover and on
 * keyboard focus (←/→), and an equivalent data table (visually hidden unless toggled on).
 * Colors are the validated categorical slots 1 (blue) and 2 (orange), stepped for dark mode.
 */
const SERIES = [
  { key: 'created', color: 'var(--series-1)' },
  { key: 'completed', color: 'var(--series-2)' },
] as const;

export function ThroughputChart({ weeks }: { weeks: readonly ThroughputWeek[] }) {
  const { t, formatCalendarDate } = useI18n();
  const plotRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(plotRef);
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const geo = useMemo(
    () => throughputGeometry(weeks, { width: size.width, height: Math.max(80, size.height) }),
    [weeks, size.width, size.height],
  );
  const label = (i: number) =>
    formatCalendarDate(weeks[i]!.weekStart, {
      // dateStyle cannot be combined with month/day; unset the provider default.
      dateStyle: undefined,
      month: 'short',
      day: 'numeric',
    });
  const last = weeks.length - 1;

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setActive(geo.indexAt(e.clientX - rect.left));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : last);
    } else if (e.key in step) {
      e.preventDefault();
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + step[e.key]!)));
    } else if (e.key === 'Escape') setActive(null);
  };

  const ready = size.width > 0 && weeks.length > 0;
  const endLabelsCollide =
    last >= 0 && Math.abs(geo.created[last]!.y - geo.completed[last]!.y) < 14;
  const tooltipLeft = active !== null ? geo.xAt(active) : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 [--series-1:#2a78d6] [--series-2:#eb6834] dark:[--series-1:#3987e5] dark:[--series-2:#d95926]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        <ul className="flex gap-3" aria-label={t('dashboards.types.throughput')}>
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-3 rounded-full"
                style={{ background: s.color }}
              />
              {t(`dashboards.widget.${s.key}`)}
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
          {showTable ? t('dashboards.widget.showChart') : t('dashboards.widget.showTable')}
        </Button>
      </div>

      <div
        ref={plotRef}
        className={cn('relative min-h-0 flex-1', showTable && 'hidden')}
        tabIndex={showTable ? -1 : 0}
        role="group"
        aria-label={t('dashboards.widget.chartLabel')}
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
            {SERIES.map((s) => {
              const points = s.key === 'created' ? geo.created : geo.completed;
              const marker = active ?? last;
              return (
                <g key={s.key}>
                  <path
                    d={linePath(points)}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {points[marker] ? (
                    <circle
                      cx={points[marker].x}
                      cy={points[marker].y}
                      r={4}
                      fill={s.color}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    />
                  ) : null}
                </g>
              );
            })}
            {active === null && !endLabelsCollide && last >= 0
              ? SERIES.map((s) => {
                  const p = (s.key === 'created' ? geo.created : geo.completed)[last]!;
                  return (
                    <text
                      key={s.key}
                      x={p.x - 8}
                      y={p.y - 8}
                      textAnchor="end"
                      className="fill-fg-muted text-[10px] font-medium tabular-nums"
                    >
                      {weeks[last]![s.key]}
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
              left: Math.min(Math.max(0, tooltipLeft - 60), Math.max(0, geo.width - 124)),
              width: 124,
            }}
          >
            <p className="mb-1 text-fg-muted">
              {t('dashboards.widget.tooltipWeek', { date: label(active) })}
            </p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={{ background: s.color }}
                />
                <span className="font-semibold tabular-nums text-fg">{weeks[active]![s.key]}</span>
                <span className="text-fg-muted">{t(`dashboards.widget.${s.key}`)}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>

      <div id={tableId} className={showTable ? 'min-h-0 flex-1 overflow-auto' : 'sr-only'}>
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{t('dashboards.types.throughput')}</caption>
          <thead>
            <tr className="border-b border-border text-fg-muted">
              <th scope="col" className="py-1 pr-2 font-medium">
                {t('dashboards.widget.week')}
              </th>
              <th scope="col" className="py-1 pr-2 text-right font-medium">
                {t('dashboards.widget.created')}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {t('dashboards.widget.completed')}
              </th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w, i) => (
              <tr key={w.weekStart} className="border-b border-border last:border-0">
                <th scope="row" className="py-1 pr-2 font-normal">
                  {label(i)} <span className="text-fg-subtle">({w.isoWeek})</span>
                </th>
                <td className="py-1 pr-2 text-right tabular-nums">{w.created}</td>
                <td className="py-1 text-right tabular-nums">{w.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
