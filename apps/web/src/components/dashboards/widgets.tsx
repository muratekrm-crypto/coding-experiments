'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import {
  useActivityFeed,
  useAssignedIssues,
  useIssueAnalytics,
  useProjectSummary,
  useThroughput,
  type Widget,
} from '@/lib/api/dashboards';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { ActivityList } from './activity-list';
import { donutSegments, percent } from './chart-scales';
import { ThroughputChart } from './throughput-chart';

/** Widget bodies by type. Each fetches its own data with the viewer's permissions. */
export function WidgetBody({ widget }: { widget: Widget }) {
  switch (widget.type) {
    case 'issue_count':
      return <IssueCountWidget config={widget.config} />;
    case 'throughput':
      return <ThroughputWidget config={widget.config} />;
    case 'project_progress':
      return <ProjectProgressWidget config={widget.config} />;
    case 'my_issues':
      return <MyIssuesWidget config={widget.config} />;
    case 'recent_activity':
      return <ActivityWidget config={widget.config} />;
  }
}

type ConfigOf<K extends Widget['type']> = Extract<Widget, { type: K }>['config'];

function WidgetLoading() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}

function WidgetError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex h-full flex-col items-start justify-center gap-2 text-sm">
      <p role="alert" className="text-danger">
        {t('dashboards.widget.error')}
      </p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        {t('dashboards.widget.retry')}
      </Button>
    </div>
  );
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-fg-muted">{children}</p>;
}

// ------------------------------------------------------------------------------ issue count

/** Fixed categorical order (validated palette); entities keep their slot by rank in the list. */
const DONUT_SLOTS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300'];
const DONUT_SLOTS_DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300'];
const DONUT_MAX = 6;

function IssueCountWidget({ config }: { config: ConfigOf<'issue_count'> }) {
  const { t } = useI18n();
  const groupBy = config.groupBy ?? 'stateType';
  const q = useIssueAnalytics(config.filters, groupBy);
  if (q.isLoading) return <WidgetLoading />;
  if (q.isError || !q.data) return <WidgetError onRetry={() => void q.refetch()} />;
  const { total } = q.data;
  const groups = [...q.data.groups].sort((a, b) => b.count - a.count);
  const hero = (
    <p className="flex items-baseline gap-2">
      <span className="text-4xl font-semibold text-fg">{total.toLocaleString()}</span>
      <span className="text-sm text-fg-muted">
        {t('dashboards.widget.issuesUnit', { count: total })}
      </span>
    </p>
  );
  if (!config.groupBy) return hero;
  if (!groups.length)
    return (
      <>
        {hero}
        <Muted>{t('dashboards.widget.noData')}</Muted>
      </>
    );

  if (config.display === 'pie') {
    const head = groups.slice(0, DONUT_MAX - 1);
    const tail = groups.slice(DONUT_MAX - 1);
    const slices = [
      ...head.map((g) => ({ key: g.key ?? '∅', label: g.label, count: g.count })),
      ...(tail.length
        ? [
            {
              key: '__other',
              label: t('dashboards.widget.otherGroup'),
              count: tail.reduce((s, g) => s + g.count, 0),
            },
          ]
        : []),
    ];
    const sum = slices.reduce((s, g) => s + g.count, 0);
    const r = 15.9155; // circumference 100
    const segs = donutSegments(
      slices.map((s) => s.count),
      100,
      1,
    );
    return (
      <div className="flex h-full flex-wrap items-center gap-4">
        <svg viewBox="0 0 42 42" className="h-28 w-28 shrink-0 -rotate-90" aria-hidden="true">
          <circle cx="21" cy="21" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
          {slices.map((s, i) => (
            <circle
              key={s.key}
              cx="21"
              cy="21"
              r={r}
              fill="none"
              strokeWidth="6"
              className="[stroke:var(--slot-light)] dark:[stroke:var(--slot-dark)]"
              style={
                {
                  '--slot-light': DONUT_SLOTS[i],
                  '--slot-dark': DONUT_SLOTS_DARK[i],
                  strokeDasharray: `${segs[i]!.length} ${100 - segs[i]!.length}`,
                  strokeDashoffset: -segs[i]!.offset,
                } as CSSProperties
              }
            />
          ))}
        </svg>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {hero}
          <ul className="flex flex-col gap-0.5 text-sm">
            {slices.map((s, i) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-sm [background:var(--slot-light)] dark:[background:var(--slot-dark)]"
                  style={
                    {
                      '--slot-light': DONUT_SLOTS[i],
                      '--slot-dark': DONUT_SLOTS_DARK[i],
                    } as CSSProperties
                  }
                />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="tabular-nums font-medium">{s.count}</span>
                <span className="w-10 text-right text-xs tabular-nums text-fg-muted">
                  {t('dashboards.widget.share', { percent: percent(s.count, sum) })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  const max = Math.max(1, ...groups.map((g) => g.count));
  const bars = config.display === 'bar';
  return (
    <div className="flex flex-col gap-2">
      {hero}
      <ul className="flex flex-col gap-1.5 text-sm [--series-1:#2a78d6] dark:[--series-1:#3987e5]">
        {groups.slice(0, bars ? 12 : 6).map((g) => (
          <li key={g.key ?? '∅'} className="flex flex-col gap-0.5">
            <span className="flex items-center gap-2">
              {g.color && /^#[0-9a-f]{6}$/i.test(g.color) ? (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: g.color }}
                />
              ) : null}
              <span className="min-w-0 flex-1 truncate">{g.label}</span>
              <span className="tabular-nums font-medium">{g.count}</span>
            </span>
            {bars ? (
              <span aria-hidden="true" className="block h-2 w-full rounded-r bg-surface-2">
                <span
                  className="block h-2 rounded-r bg-[var(--series-1)]"
                  style={{ width: `${(g.count / max) * 100}%` }}
                />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------------------- throughput

function ThroughputWidget({ config }: { config: ConfigOf<'throughput'> }) {
  const { t } = useI18n();
  const q = useThroughput({
    weeks: config.weeks,
    ...(config.teamId ? { teamId: config.teamId } : {}),
  });
  if (q.isLoading) return <WidgetLoading />;
  if (q.isError || !q.data) return <WidgetError onRetry={() => void q.refetch()} />;
  return (
    <div className="flex h-full min-h-0 flex-col gap-1">
      <p className="text-sm text-fg-muted">
        {t('dashboards.widget.throughputSummary', {
          created: q.data.totals.created,
          completed: q.data.totals.completed,
        })}
      </p>
      <div className="min-h-0 flex-1">
        <ThroughputChart weeks={q.data.weeks} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------ project progress

function ProjectProgressWidget({ config }: { config: ConfigOf<'project_progress'> }) {
  return (
    <ul className="flex flex-col gap-3">
      {config.projectIds.map((id) => (
        <ProjectProgressRow key={id} projectId={id} />
      ))}
    </ul>
  );
}

function ProjectProgressRow({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  const { org } = useOrg();
  const q = useProjectSummary(projectId);
  if (q.isLoading) {
    return (
      <li>
        <Skeleton className="h-9 w-full" />
      </li>
    );
  }
  if (!q.data) {
    return <li className="text-sm text-fg-muted">{t('dashboards.widget.projectUnavailable')}</li>;
  }
  const p = q.data;
  return (
    <li className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2 text-sm">
        <Link
          href={orgUrl(org.slug, orgRoutes.project(p.id))}
          className="min-w-0 flex-1 truncate font-medium hover:underline"
        >
          {p.icon ? <span aria-hidden="true">{p.icon} </span> : null}
          {p.name}
        </Link>
        <span className="shrink-0 tabular-nums text-fg-muted">
          {t('dashboards.widget.progress', { percent: p.progress.percent })}
        </span>
      </span>
      <span
        role="progressbar"
        aria-label={p.name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p.progress.percent}
        aria-valuetext={t('dashboards.widget.progress', { percent: p.progress.percent })}
        className="block h-2 w-full overflow-hidden rounded-full bg-accent-soft"
      >
        <span
          className="block h-full rounded-full bg-accent"
          style={{ width: `${p.progress.percent}%` }}
        />
      </span>
      <span className="text-xs text-fg-subtle">
        {t('dashboards.widget.progressDetail', {
          completed: p.progress.completed,
          total: p.progress.total,
        })}
      </span>
    </li>
  );
}

// ------------------------------------------------------------------------------- my issues

function MyIssuesWidget({ config }: { config: ConfigOf<'my_issues'> }) {
  const { t } = useI18n();
  const { org } = useOrg();
  const q = useAssignedIssues({
    assigneeId: 'me',
    stateTypes: config.stateTypes,
    limit: config.limit,
  });
  if (q.isLoading) return <WidgetLoading />;
  if (q.isError || !q.data) return <WidgetError onRetry={() => void q.refetch()} />;
  if (!q.data.data.length) return <Muted>{t('dashboards.widget.noIssues')}</Muted>;
  return (
    <ul className="flex flex-col">
      {q.data.data.map((issue) => (
        <li key={issue.id}>
          <Link
            href={orgUrl(org.slug, orgRoutes.issue(issue.identifier))}
            className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-surface-hover"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full border"
              style={{ borderColor: issue.state.color, background: issue.state.color }}
            />
            <span className="shrink-0 font-mono text-xs text-fg-muted">{issue.identifier}</span>
            <span className="min-w-0 flex-1 truncate">{issue.title}</span>
            <span className="shrink-0 text-xs text-fg-subtle">{issue.state.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// -------------------------------------------------------------------------- recent activity

function ActivityWidget({ config }: { config: ConfigOf<'recent_activity'> }) {
  const { t } = useI18n();
  const q = useActivityFeed({
    limit: config.limit,
    ...(config.teamId ? { teamId: config.teamId } : {}),
    ...(config.projectId ? { projectId: config.projectId } : {}),
  });
  if (q.isLoading) return <WidgetLoading />;
  if (q.isError || !q.data) return <WidgetError onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Muted>{t('dashboards.widget.noActivity')}</Muted>;
  return <ActivityList items={q.data} />;
}
