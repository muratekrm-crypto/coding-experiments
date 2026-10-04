'use client';

import { FolderKanban } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { useTeamProjects, type IssueFilterValues } from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { IssuesView } from '../issues-view';
import { BASE_VIEW_STATE, type IssueViewState } from '../view-state';
import { useCurrentTeam } from './team-shell';

export type TeamIssuesTab = 'issues' | 'active' | 'backlog' | 'board';

const SCOPES: Record<TeamIssuesTab, IssueFilterValues | undefined> = {
  issues: undefined,
  active: { stateTypes: ['started'] },
  backlog: { stateTypes: ['backlog', 'unstarted'] },
  board: undefined,
};

const DEFAULTS: Record<TeamIssuesTab, IssueViewState> = {
  issues: { ...BASE_VIEW_STATE, group: 'state', sort: 'priority', order: 'asc' },
  active: { ...BASE_VIEW_STATE, group: 'assignee', sort: 'priority', order: 'asc' },
  backlog: { ...BASE_VIEW_STATE, group: 'state', sort: 'priority', order: 'asc' },
  board: { ...BASE_VIEW_STATE, layout: 'board', group: 'state', sort: 'priority', order: 'asc' },
};

/** Team issue tabs: all issues, active (started), backlog (backlog + todo) and board. */
export function TeamIssues({ tab }: { tab: TeamIssuesTab }) {
  const team = useCurrentTeam();
  const { t } = useI18n();
  return (
    <IssuesView
      defaults={DEFAULTS[tab]}
      scope={SCOPES[tab]}
      teamId={team.id}
      layout={tab === 'board' ? 'board' : undefined}
      label={`${team.name}: ${t(`issues.team.tabs.${tab}`)}`}
      saveView={{ teamId: team.id }}
      viewsMenu={false}
    />
  );
}

/** Projects linked to the team. */
export function TeamProjects() {
  const team = useCurrentTeam();
  const { t, formatCalendarDate } = useI18n();
  const { org } = useOrg();
  const projects = useTeamProjects(team.id);
  const list = useMemo(() => (projects.data ?? []).filter((p) => !p.archivedAt), [projects.data]);
  if (projects.isLoading)
    return (
      <div className="flex flex-col gap-2 p-4 sm:px-6" aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  if (projects.error)
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-sm">
        <p className="text-danger">{t('issues.team.projectsLoadError')}</p>
        <Button size="sm" onClick={() => void projects.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  if (list.length === 0)
    return (
      <EmptyState
        icon={<FolderKanban className="h-8 w-8" />}
        title={t('issues.team.projectsEmpty')}
      />
    );
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:px-6">
      <h2 className="sr-only">{t('issues.team.projects')}</h2>
      <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
        {list.map((p) => (
          <li key={p.id}>
            <Link
              href={orgUrl(org.slug, orgRoutes.project(p.id))}
              className="flex flex-wrap items-center gap-3 px-3 py-2.5 hover:bg-surface-hover sm:px-4"
            >
              <span aria-hidden="true" className="inline-flex w-5 justify-center">
                {p.icon ?? (
                  <FolderKanban
                    className="h-4 w-4"
                    style={p.color ? { color: p.color } : undefined}
                  />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
              <Badge
                tone={
                  p.status === 'started'
                    ? 'accent'
                    : p.status === 'completed'
                      ? 'success'
                      : 'neutral'
                }
              >
                {t(`issues.team.projectStatus.${p.status}`)}
              </Badge>
              <span className="w-28 text-right text-xs tabular-nums text-fg-muted">
                {t('issues.team.projectProgress', { percent: p.progress.percent })}
              </span>
              {p.targetDate ? (
                <span className="hidden w-24 text-right text-xs text-fg-muted sm:inline">
                  {formatCalendarDate(p.targetDate)}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
