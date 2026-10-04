'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { linePath, throughputGeometry } from '@/components/dashboards/chart-scales';
import { useElementSize } from '@/components/dashboards/use-element-size';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { isoWeek, type BurnupPoint } from '../model/analytics';

/**
 * Burn-up: scope vs completed issues at the end of each week. Reuses the dashboards line-chart
 * geometry (count axis, thinned week labels, nearest-week lookup); scope is a dashed line and
 * completed a solid one with an area, so the series differ by more than color. Keyboard (←/→,
 * Home/End) and pointer show a tooltip; the data table is always available.
 */
const SCOPE = 'var(--series-1)';
const DONE = 'var(--series-3)';

export function BurnupChart({ points }: { points: readonly BurnupPoint[] }) {
  const { t, formatCalendarDate } = useI18n();
  const plotRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(plotRef);
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const weeks = useMemo(
    () =>
      points.map((p) => ({
        weekStart: p.weekStart,
        isoWeek: isoWeek(p.weekStart),
        created: p.scope,
        completed: p.completed,
      })),
    [points],
  );
  const geo = useMemo(
    () => throughputGeometry(weeks, { width: size.width, height: Math.max(120, size.height) }),
    [weeks, size.width, size.height],
  );
  const last = points.length - 1;
  const label = (i: number) =>
    formatCalendarDate(points[i]!.weekStart, {
      dateStyle: undefined,
      month: 'short',
      day: 'numeric',
    });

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
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setActive(geo.indexAt(e.clientX - rect.left));
  };
  const ready = size.width > 0 && points.length > 0;
  const area =
    geo.completed.length > 0
      ? `${linePath(geo.completed)} L${geo.completed[last]!.x.toFixed(1)} ${geo.plot.bottom} L${geo.completed[0]!.x.toFixed(1)} ${geo.plot.bottom} Z`
      : '';

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 [--series-1:#2a78d6] [--series-3:#1baf7a] dark:[--series-1:#3987e5] dark:[--series-3:#199e70]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        <ul className="flex gap-3" aria-label={t('projects.analytics.burnup')}>
          <li className="flex items-center gap-1.5">
            <svg width="14" height="4" aria-hidden="true">
              <line
                x1="0"
                y1="2"
                x2="14"
                y2="2"
                stroke={SCOPE}
                strokeWidth="2"
                strokeDasharray="4 2"
              />
            </svg>
            {t('projects.analytics.scope')}
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="14" height="4" aria-hidden="true">
              <line x1="0" y1="2" x2="14" y2="2" stroke={DONE} strokeWidth="2" />
            </svg>
            {t('projects.analytics.completed')}
          </li>
        </ul>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? t('projects.analytics.showChart') : t('projects.analytics.showTable')}
        </Button>
      </div>
      <div
        ref={plotRef}
        className={cn('relative min-h-48 flex-1', showTable && 'hidden')}
        tabIndex={showTable ? -1 : 0}
        role="group"
        aria-label={t('projects.analytics.burnupChartLabel')}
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
                textAnchor={i === last && points.length > 1 ? 'end' : 'middle'}
                className="fill-fg-subtle text-[10px]"
              >
                {label(i)}
              </text>
            ))}
            <path d={area} fill={DONE} opacity={0.12} />
            <path
              d={linePath(geo.created)}
              fill="none"
              stroke={SCOPE}
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
            <path
              d={linePath(geo.completed)}
              fill="none"
              stroke={DONE}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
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
            {[
              { pts: geo.created, color: SCOPE },
              { pts: geo.completed, color: DONE },
            ].map(({ pts, color }) => {
              const p = pts[active ?? last];
              return p ? (
                <circle
                  key={color}
                  cx={p.x}
                  cy={p.y}
                  r={4}
                  fill={color}
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              ) : null;
            })}
          </svg>
        ) : null}
        {active !== null && points[active] ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 rounded-md border border-border bg-surface px-2 py-1.5 text-xs shadow-card"
            style={{
              left: Math.min(Math.max(0, geo.xAt(active) - 64), Math.max(0, geo.width - 132)),
              width: 132,
            }}
          >
            <p className="mb-1 text-fg-muted">
              {t('projects.analytics.tooltipWeek', { date: label(active) })}
            </p>
            <p>
              <span className="font-semibold tabular-nums text-fg">{points[active].scope}</span>{' '}
              <span className="text-fg-muted">{t('projects.analytics.scope')}</span>
            </p>
            <p>
              <span className="font-semibold tabular-nums text-fg">{points[active].completed}</span>{' '}
              <span className="text-fg-muted">{t('projects.analytics.completed')}</span>
            </p>
          </div>
        ) : null}
      </div>
      <div
        id={tableId}
        // A scrollable region must be reachable by keyboard.
        tabIndex={showTable ? 0 : undefined}
        role={showTable ? 'region' : undefined}
        aria-label={showTable ? t('projects.analytics.burnup') : undefined}
        className={showTable ? 'min-h-0 flex-1 overflow-auto' : 'sr-only'}
      >
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{t('projects.analytics.burnup')}</caption>
          <thead>
            <tr className="border-b border-border text-fg-muted">
              <th scope="col" className="py-1 pr-2 font-medium">
                {t('projects.analytics.week')}
              </th>
              <th scope="col" className="py-1 pr-2 text-right font-medium">
                {t('projects.analytics.scope')}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {t('projects.analytics.completed')}
              </th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={p.weekStart} className="border-b border-border last:border-0">
                <th scope="row" className="py-1 pr-2 font-normal">
                  {label(i)} <span className="text-fg-subtle">({isoWeek(p.weekStart)})</span>
                </th>
                <td className="py-1 pr-2 text-right tabular-nums">{p.scope}</td>
                <td className="py-1 text-right tabular-nums">{p.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
