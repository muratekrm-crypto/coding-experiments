'use client';

import { useMemo } from 'react';
import { useT } from '@/lib/i18n/provider';
import type { ThroughputWeek } from './chart-scales';
import { WeeklyLineChart } from './weekly-line-chart';

/**
 * Created vs completed issues per ISO week (two solid lines with end-value labels). Colors are
 * the validated categorical slots 1 (blue) and 2 (orange), stepped for dark mode.
 */
export function ThroughputChart({ weeks }: { weeks: readonly ThroughputWeek[] }) {
  const t = useT();
  const created = useMemo(() => weeks.map((w) => w.created), [weeks]);
  const completed = useMemo(() => weeks.map((w) => w.completed), [weeks]);
  return (
    <WeeklyLineChart
      className="[--series-1:#2a78d6] [--series-2:#eb6834] dark:[--series-1:#3987e5] dark:[--series-2:#d95926]"
      weeks={weeks}
      series={[
        { label: t('dashboards.widget.created'), color: 'var(--series-1)', values: created },
        { label: t('dashboards.widget.completed'), color: 'var(--series-2)', values: completed },
      ]}
      labels={{
        title: t('dashboards.types.throughput'),
        chart: t('dashboards.widget.chartLabel'),
        week: t('dashboards.widget.week'),
        showTable: t('dashboards.widget.showTable'),
        showChart: t('dashboards.widget.showChart'),
        tooltipWeek: (date) => t('dashboards.widget.tooltipWeek', { date }),
      }}
      endLabels
    />
  );
}
