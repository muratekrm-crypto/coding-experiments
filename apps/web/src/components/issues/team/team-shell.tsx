'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bookmark, ChevronDown, Lock, Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DropdownMenu as DM } from 'radix-ui';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { orgRoutes, orgUrl, type TeamTab } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { PageHeader } from '@/components/shell/page-header';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { dataKeys, useTeamByKey } from '@/lib/api/org-data';
import { useSavedViews, useViewsRealtime } from '@/lib/api/views';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { openQuickCreate } from '../quick-create-bus';
import { readableTextColor } from '@/lib/utils/color';

type Team = teamsContract.Team;

const TeamContext = createContext<Team | null>(null);

/** The team of the current /team/[teamKey] route (inside TeamShell). */
export function useCurrentTeam(): Team {
  const team = useContext(TeamContext);
  if (!team) throw new Error('useCurrentTeam must be used inside TeamShell');
  return team;
}

const TABS: TeamTab[] = ['issues', 'active', 'backlog', 'board', 'projects'];

/**
 * Layout for team pages: resolves the team by key (404 state when unknown or not readable),
 * renders the page heading (h1 = team name), tab navigation, "New issue" and saved views.
 */
export function TeamShell({ teamKey, children }: { teamKey: string; children: ReactNode }) {
  const t = useT();
  const { org, can } = useOrg();
  const { team, isLoading } = useTeamByKey(teamKey);
  const pathname = usePathname();

  useEffect(() => {
    if (team) document.title = `${team.name} · ${org.name}`;
  }, [team, org.name]);

  if (isLoading) return <PageSpinner label={t('issues.team.loading')} />;
  if (!team) {
    return (
      <div className="flex h-full flex-col">
        <PageHeader title={t('issues.team.notFound')} />
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title={t('issues.team.notFound')}
          body={t('issues.team.notFoundBody')}
        />
      </div>
    );
  }

  const canCreate = can('create', {
    kind: 'issue',
    team: { visibility: team.visibility, teamRole: team.myRole, archived: !!team.archivedAt },
    isCreator: true,
    isAssignee: false,
  });
  const base = orgUrl(org.slug, orgRoutes.team(team.key));

  return (
    <TeamContext.Provider value={team}>
      <div className="flex h-full min-h-0 flex-col">
        <PageHeader
          title={team.name}
          icon={
            team.icon ? (
              <span>{team.icon}</span>
            ) : (
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold',
                  !team.color && 'bg-accent text-accent-fg',
                )}
                style={
                  team.color
                    ? { background: team.color, color: readableTextColor(team.color) }
                    : undefined
                }
              >
                {team.key.slice(0, 2)}
              </span>
            )
          }
          actions={
            <>
              <TeamJoin team={team} />
              <TeamViewsMenu teamId={team.id} />
              {canCreate ? (
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => openQuickCreate({ teamId: team.id })}
                >
                  {t('issues.newIssue')}
                </Button>
              ) : null}
            </>
          }
        >
          {team.visibility === 'private' ? (
            <Badge>
              <Lock className="h-3 w-3" aria-hidden="true" />
              {t('issues.team.privateBadge')}
            </Badge>
          ) : null}
          {team.archivedAt ? <Badge tone="warning">{t('issues.team.archivedBadge')}</Badge> : null}
        </PageHeader>
        <nav
          aria-label={t('issues.team.tabs.label')}
          className="border-b border-border px-2 sm:px-4"
        >
          <ul className="flex gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const href = orgUrl(org.slug, orgRoutes.team(team.key, tab));
              const active =
                (tab === 'issues' ? base : href).toLowerCase() ===
                decodeURIComponent(pathname).toLowerCase();
              return (
                <li key={tab}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      '-mb-px inline-block whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium',
                      active
                        ? 'border-accent text-fg'
                        : 'border-transparent text-fg-muted hover:text-fg',
                    )}
                  >
                    {t(`issues.team.tabs.${tab === 'cycles' ? 'issues' : tab}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </TeamContext.Provider>
  );
}

/** Join button for readable public teams the user is not a member of. */
function TeamJoin({ team }: { team: Team }) {
  const t = useT();
  const { org } = useOrg();
  const qc = useQueryClient();
  const join = useMutation({
    mutationFn: () => http.post(orgPath(org.organizationId, 'teams', team.id, 'join')),
    onSuccess: () => {
      toast.success(t('issues.team.joined', { team: team.name }));
      void qc.invalidateQueries({ queryKey: dataKeys.teams(org.organizationId) });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
  });
  if (team.myRole !== null || team.archivedAt || org.role === 'guest') return null;
  return (
    <Button size="sm" variant="outline" loading={join.isPending} onClick={() => join.mutate()}>
      {t('issues.team.join')}
    </Button>
  );
}

function TeamViewsMenu({ teamId }: { teamId: string }) {
  const t = useT();
  const { org } = useOrg();
  useViewsRealtime(teamId);
  const views = useSavedViews({ teamId });
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          <span className="hidden sm:inline">{t('issues.views.views')}</span>
          <span className="sr-only sm:hidden">{t('issues.team.viewsMenu')}</span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 max-h-80 min-w-56 overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-card"
        >
          {(views.data ?? []).length === 0 ? (
            <p className="px-2 py-1.5 text-sm text-fg-muted">{t('issues.views.noViews')}</p>
          ) : (
            views.data!.map((v) => (
              <DM.Item key={v.id} asChild>
                <Link
                  href={orgUrl(org.slug, orgRoutes.view(v.id))}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-surface-hover"
                >
                  <Bookmark className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                  <span className="flex-1 truncate">{v.name}</span>
                  {v.shared ? (
                    <span className="text-xs text-fg-subtle">{t('issues.views.sharedBadge')}</span>
                  ) : null}
                </Link>
              </DM.Item>
            ))
          )}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
