'use client';

import { forwardRef, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { monthTicks, todayX, type TimelineScale } from './model/timeline';

export interface TimelineRow {
  key: string;
  /** Sticky label cell (left). */
  label: ReactNode;
  /** Track content, absolutely positioned with scale.x(…) offsets. */
  content: ReactNode;
  className?: string;
}

/**
 * Shared timeline layout (projects roadmap and a project's milestone roadmap): a horizontally
 * scrollable region with a month header, a sticky label column, one list item per row and a
 * today marker. The header and marker are decorative (aria-hidden); rows carry the meaning
 * through their labelled controls, and callers offer a table alternative.
 */
export const TimelineFrame = forwardRef<
  HTMLDivElement,
  {
    scale: TimelineScale;
    today: string;
    rows: readonly TimelineRow[];
    label: string;
    describedBy?: string;
    /** Width of the label column (px). */
    labelWidth?: number;
    rowHeight?: number;
    className?: string;
    /** Rendered above the rows inside the track area (e.g. a project span band). */
    background?: ReactNode;
  }
>(function TimelineFrame(
  {
    scale,
    today,
    rows,
    label,
    describedBy,
    labelWidth = 176,
    rowHeight = 40,
    className,
    background,
  },
  ref,
) {
  const { formatCalendarDate } = useI18n();
  const ticks = monthTicks(scale);
  const marker = todayX(scale, today);
  const headerHeight = 32;
  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      aria-describedby={describedBy}
      tabIndex={0}
      className={cn(
        'relative min-h-0 overflow-auto rounded-xl border border-border bg-surface',
        className,
      )}
    >
      <div className="relative" style={{ width: labelWidth + scale.width, minWidth: '100%' }}>
        <div
          aria-hidden="true"
          className="sticky top-0 z-20 flex border-b border-border bg-bg-subtle"
          style={{ height: headerHeight }}
        >
          <div
            className="sticky left-0 z-10 shrink-0 border-r border-border bg-bg-subtle"
            style={{ width: labelWidth }}
          />
          <div className="relative" style={{ width: scale.width }}>
            {ticks.map((tick) => (
              <div
                key={tick.month}
                className="absolute top-0 flex h-full items-center overflow-hidden border-l border-border px-1.5 text-xs text-fg-muted"
                style={{ left: tick.x, width: tick.width }}
              >
                <span className="truncate">
                  {formatCalendarDate(`${tick.month}-01`, {
                    dateStyle: undefined,
                    month: 'short',
                    ...(tick.month.endsWith('-01') || tick === ticks[0] ? { year: 'numeric' } : {}),
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0"
            style={{ left: labelWidth, width: scale.width }}
          >
            {ticks.map((tick) => (
              <div
                key={tick.month}
                className="absolute inset-y-0 border-l border-border/60"
                style={{ left: tick.x }}
              />
            ))}
            {background}
            {marker !== null ? (
              <div
                className="absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-danger"
                style={{ left: marker }}
              />
            ) : null}
          </div>
          <ul aria-label={label} className="relative">
            {rows.map((row) => (
              <li
                key={row.key}
                className={cn('flex border-b border-border last:border-b-0', row.className)}
                style={{ minHeight: rowHeight }}
              >
                <div
                  className="sticky left-0 z-10 flex shrink-0 items-center border-r border-border bg-surface px-2"
                  style={{ width: labelWidth }}
                >
                  {row.label}
                </div>
                <div className="relative shrink-0" style={{ width: scale.width }}>
                  {row.content}
                </div>
              </li>
            ))}
          </ul>
        </div>
        {marker !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 z-30 -translate-x-1/2 rounded-b bg-danger px-1 text-[10px] font-semibold leading-4 text-white dark:text-bg"
            style={{ left: labelWidth + marker }}
          >
            {formatCalendarDate(today, { dateStyle: undefined, month: 'short', day: 'numeric' })}
          </div>
        ) : null}
      </div>
    </div>
  );
});
