'use client';

import { useMemo } from 'react';
import { WeeklyLineChart } from '@/components/dashboards/weekly-line-chart';
import { useT } from '@/lib/i18n/provider';
import { isoWeek, type BurnupPoint } from '../model/analytics';

/**
 * Burn-up: scope vs completed issues at the end of each week, on the dashboards weekly line
 * chart. Scope is a dashed line and completed a solid one with an area, so the series differ by
 * more than color.
 */
export function BurnupChart({ points }: { points: readonly BurnupPoint[] }) {
  const t = useT();
  const weeks = useMemo(
    () => points.map((p) => ({ weekStart: p.weekStart, isoWeek: isoWeek(p.weekStart) })),
    [points],
  );
  const scope = useMemo(() => points.map((p) => p.scope), [points]);
  const completed = useMemo(() => points.map((p) => p.completed), [points]);
  return (
    <WeeklyLineChart
      className="[--series-1:#2a78d6] [--series-3:#1baf7a] dark:[--series-1:#3987e5] dark:[--series-3:#199e70]"
      weeks={weeks}
      series={[
        {
          label: t('projects.analytics.scope'),
          color: 'var(--series-1)',
          values: scope,
          dashed: true,
        },
        {
          label: t('projects.analytics.completed'),
          color: 'var(--series-3)',
          values: completed,
          area: true,
        },
      ]}
      labels={{
        title: t('projects.analytics.burnup'),
        chart: t('projects.analytics.burnupChartLabel'),
        week: t('projects.analytics.week'),
        showTable: t('projects.analytics.showTable'),
        showChart: t('projects.analytics.showChart'),
        tooltipWeek: (date) => t('projects.analytics.tooltipWeek', { date }),
      }}
      minPlotHeight={120}
      plotClassName="min-h-48"
    />
  );
}
