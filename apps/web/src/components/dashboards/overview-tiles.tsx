'use client';

import { useState } from 'react';
import { Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useOverview, type Overview } from '@/lib/api/dashboards';
import { useI18n } from '@/lib/i18n/provider';

const TILES = ['openIssues', 'dueThisWeek', 'overdue', 'completedLast7Days'] as const;

/** Analytics overview as stat tiles (open, due this week, overdue, recently completed). */
export function OverviewTiles() {
  const { t } = useI18n();
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const q = useOverview(scope === 'mine' ? { assigneeId: 'me' } : {});
  return (
    <section aria-labelledby="overview-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="overview-heading" className="text-sm font-semibold">
          {t('dashboards.overview.title')}
        </h2>
        <div className="w-44">
          <Select
            aria-label={t('dashboards.overview.scope')}
            value={scope}
            onValueChange={setScope}
            options={[
              { value: 'all', label: t('dashboards.overview.all') },
              { value: 'mine', label: t('dashboards.overview.mine') },
            ]}
          />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES.map((key) => (
          <div
            key={key}
            className="flex flex-col gap-1 rounded-xl border border-border bg-surface px-4 py-3"
          >
            <dt className="text-xs text-fg-muted">{t(`dashboards.overview.${key}`)}</dt>
            <dd className="text-2xl font-semibold">
              {q.data ? (
                <TileValue data={q.data} field={key} />
              ) : q.isError ? (
                '—'
              ) : (
                <Skeleton className="h-8 w-12" />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function TileValue({ data, field }: { data: Overview; field: (typeof TILES)[number] }) {
  const value = data[field];
  return (
    <span className={field === 'overdue' && value > 0 ? 'text-danger' : undefined}>
      {value.toLocaleString()}
    </span>
  );
}
