'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useMemo, type ReactNode } from 'react';
import { ThroughputChart } from '@/components/dashboards/throughput-chart';
import { PriorityIcon, priorityKey, StatusIcon } from '@/components/issues';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { useIssueAnalytics } from '@/lib/api/dashboards';
import { useProjectAnalytics } from '@/lib/api/projects';
import { useI18n } from '@/lib/i18n/provider';
import {
  burnupSeries,
  parseWeeks,
  throughputWeeks,
  topBreakdown,
  WEEK_CHOICES,
  type Breakdown,
} from '../model/analytics';
import { STATE_TYPE_COLOR, STATE_TYPE_ORDER } from '../model/progress';
import { useCurrentProject } from '../project-shell';
import { BreakdownTable } from './breakdown-table';
import { BurnupChart } from './burnup-chart';

const ASSIGNEE_ROWS = 8;

function ChartCard({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <section aria-labelledby={id} className="flex h-full flex-col gap-2 p-3 sm:p-4">
        <div>
          <h2 id={id} className="text-sm font-semibold">
            {title}
          </h2>
          {description ? <p className="text-xs text-fg-muted">{description}</p> : null}
        </div>
        {children}
      </section>
    </Card>
  );
}

/** Analytics tab: burn-up, created vs completed, and issues by status / assignee / priority. */
export function ProjectAnalyticsView() {
  const { t, timeZone } = useI18n();
  const { project } = useCurrentProject();
  const params = useSearchParams();
  const pathname = usePathname();
  const weeks = parseWeeks(params.get('weeks'));
  const analytics = useProjectAnalytics(project.id, weeks, timeZone);
  const priority = useIssueAnalytics({ projectId: project.id }, 'priority');
  const data = analytics.data;

  const setWeeks = (w: number) => {
    const next = new URLSearchParams(window.location.search);
    if (w === 12) next.delete('weeks');
    else next.set('weeks', String(w));
    const qs = next.toString();
    window.history.replaceState(null, '', `${pathname}${qs ? `?${qs}` : ''}`);
  };

  const burnup = useMemo(() => (data ? burnupSeries(data.weekly, data.progress) : []), [data]);
  const throughput = useMemo(() => (data ? throughputWeeks(data.weekly) : []), [data]);
  const byState: Breakdown[] = useMemo(
    () =>
      data
        ? STATE_TYPE_ORDER.map((type) => ({
            key: type,
            label: t(`issues.stateTypes.${type}`),
            value: data.byStateType[type],
          }))
        : [],
    [data, t],
  );
  const byAssignee: Breakdown[] = useMemo(
    () =>
      data
        ? topBreakdown(
            data.byAssignee.map((a) => ({
              key: a.assignee?.id ?? 'none',
              label: a.assignee?.name ?? t('projects.analytics.unassigned'),
              value: a.total,
              completed: a.completed,
            })),
            ASSIGNEE_ROWS,
            t('projects.analytics.otherGroup'),
          )
        : [],
    [data, t],
  );
  const assignees = useMemo(
    () => new Map((data?.byAssignee ?? []).map((a) => [a.assignee?.id ?? 'none', a.assignee])),
    [data],
  );
  const byPriority: Breakdown[] = useMemo(
    () =>
      [...(priority.data?.groups ?? [])]
        .filter((g) => g.key !== null)
        .sort((a, b) => Number(a.key) - Number(b.key))
        .map((g) => ({
          key: g.key!,
          label: t(`issues.priorities.${priorityKey(Number(g.key))}`),
          value: g.count,
        })),
    [priority.data, t],
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-fg-muted" aria-live="polite">
            {data
              ? t('projects.analytics.summary', {
                  completed: data.progress.completed,
                  total: data.progress.total,
                  percent: data.progress.percent,
                })
              : null}
          </p>
          <div className="w-44">
            <Select
              aria-label={t('projects.analytics.period')}
              value={String(weeks)}
              onValueChange={(v) => setWeeks(Number(v))}
              className="h-8"
              options={WEEK_CHOICES.map((w) => ({
                value: String(w),
                label: t('projects.analytics.weeks', { count: w }),
              }))}
            />
          </div>
        </div>
        {analytics.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : analytics.error || !data ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-danger">
            {t('projects.analytics.loadError')}
            <Button size="sm" onClick={() => void analytics.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChartCard
              id="analytics-burnup"
              title={t('projects.analytics.burnup')}
              description={t('projects.analytics.burnupDescription')}
              className="h-80"
            >
              <div className="min-h-0 flex-1">
                <BurnupChart points={burnup} />
              </div>
            </ChartCard>
            <ChartCard
              id="analytics-throughput"
              title={t('projects.analytics.throughput')}
              description={t('projects.analytics.throughputDescription')}
              className="h-80"
            >
              <div className="min-h-0 flex-1">
                <ThroughputChart weeks={throughput} />
              </div>
            </ChartCard>
            <ChartCard id="analytics-state" title={t('projects.analytics.byState')}>
              <BreakdownTable
                caption={t('projects.analytics.byState')}
                rows={byState}
                icon={(r) => (
                  <StatusIcon
                    type={r.key as (typeof STATE_TYPE_ORDER)[number]}
                    color={STATE_TYPE_COLOR[r.key as (typeof STATE_TYPE_ORDER)[number]]}
                    decorative
                  />
                )}
              />
            </ChartCard>
            <ChartCard id="analytics-assignee" title={t('projects.analytics.byAssignee')}>
              <BreakdownTable
                caption={t('projects.analytics.byAssignee')}
                rows={byAssignee}
                showDone
                icon={(r) => {
                  const a = assignees.get(r.key);
                  return a ? (
                    <Avatar name={a.name} src={a.avatarUrl} id={a.id} size={16} decorative />
                  ) : null;
                }}
              />
            </ChartCard>
            <ChartCard id="analytics-priority" title={t('projects.analytics.byPriority')}>
              {priority.isLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : (
                <BreakdownTable
                  caption={t('projects.analytics.byPriority')}
                  rows={byPriority}
                  icon={(r) => <PriorityIcon priority={Number(r.key)} size={12} />}
                />
              )}
            </ChartCard>
          </div>
        )}
      </div>
    </div>
  );
}
