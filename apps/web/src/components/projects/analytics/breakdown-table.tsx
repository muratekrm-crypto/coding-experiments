'use client';

import type { ReactNode } from 'react';
import { percent } from '@/components/dashboards/chart-scales';
import { useT } from '@/lib/i18n/provider';
import type { Breakdown } from '../model/analytics';

/**
 * Horizontal bar chart that IS its data table: each row has the name, the count (and done
 * count when known), the share, and a decorative bar. Bars share one scale (the largest row).
 */
export function BreakdownTable({
  caption,
  rows,
  icon,
  showDone = false,
}: {
  caption: string;
  rows: readonly Breakdown[];
  icon?: (row: Breakdown) => ReactNode;
  showDone?: boolean;
}) {
  const t = useT();
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0 || total === 0)
    return <p className="text-sm text-fg-muted">{t('projects.analytics.noData')}</p>;
  return (
    <table className="w-full table-fixed text-left text-sm [--series-1:#2a78d6] dark:[--series-1:#3987e5]">
      <caption className="sr-only">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{t('projects.analytics.columns.name')}</th>
          <th scope="col">{t('projects.analytics.columns.issues')}</th>
          {showDone ? <th scope="col">{t('projects.analytics.columns.done')}</th> : null}
          <th scope="col">{t('projects.analytics.columns.share')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="align-top">
            <th scope="row" className="w-[45%] py-1 pr-2 font-normal">
              <span className="flex min-w-0 items-center gap-1.5">
                {icon ? icon(r) : null}
                <span className="truncate">{r.label}</span>
              </span>
              <span aria-hidden="true" className="mt-1 block h-1.5 w-full rounded-r bg-surface-2">
                <span
                  className="block h-1.5 rounded-r bg-[var(--series-1)]"
                  style={{ width: `${(r.value / max) * 100}%` }}
                />
              </span>
            </th>
            <td className="py-1 pr-2 text-right tabular-nums">{r.value}</td>
            {showDone ? (
              <td className="py-1 pr-2 text-right tabular-nums text-fg-muted">
                {r.completed ?? '—'}
              </td>
            ) : null}
            <td className="py-1 text-right tabular-nums text-fg-muted">
              {t('projects.analytics.share', { percent: percent(r.value, total) })}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
