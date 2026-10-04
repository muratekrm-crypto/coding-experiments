'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Compass, Lock } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { orgRoutes, orgUrl, type TeamTab } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { toast } from '@/components/ui/toast';
import { ApiError, http, orgPath } from '@/lib/api/client';
import { dataKeys, useTeams } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { readableTextColor } from '@/lib/utils/color';

type Team = teamsContract.Team;
const LINKS: TeamTab[] = ['issues', 'active', 'backlog', 'board'];
const STORAGE_KEY = 'nexus:sidebar:teams';

function readExpanded(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

/** Sidebar "Your teams": each team expands to Issues / Active / Backlog / Board links. */
export function TeamsSection() {
  const t = useT();
  const { org } = useOrg();
  const pathname = usePathname() ?? '';
  const teams = useTeams();
  const headingId = useId();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    typeof window === 'undefined' ? {} : readExpanded(),
  );
  const [browsing, setBrowsing] = useState(false);

  const mine = (teams.data ?? []).filter((x) => x.myRole !== null && !x.archivedAt);
  const joinable = (teams.data ?? []).filter(
    (x) => x.myRole === null && !x.archivedAt && x.visibility === 'public',
  );
  const canJoin = org.role !== 'guest' && org.role !== 'viewer' ? joinable.length > 0 : false;

  const toggle = (id: string, current: boolean) => {
    const next = { ...expanded, [id]: !current };
    setExpanded(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
  };

  if (teams.isLoading) return null;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-0.5">
      <h2
        id={headingId}
        className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-subtle"
      >
        {t('issues.sidebar.yourTeams')}
      </h2>
      {mine.length === 0 ? (
        <p className="px-2 text-xs text-fg-muted">{t('issues.sidebar.noTeams')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {mine.map((team) => {
            const base = orgUrl(org.slug, orgRoutes.team(team.key));
            const inTeam =
              pathname.toLowerCase() === base.toLowerCase() ||
              pathname.toLowerCase().startsWith(`${base.toLowerCase()}/`);
            const open = expanded[team.id] ?? inTeam;
            const listId = `${headingId}-${team.id}`;
            return (
              <li key={team.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={listId}
                  onClick={() => toggle(team.id, open)}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm text-fg-muted hover:bg-surface-hover hover:text-fg"
                >
                  {open ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <TeamMark team={team} />
                  <span className="min-w-0 flex-1 truncate font-medium text-fg">{team.name}</span>
                  {team.visibility === 'private' ? (
                    <>
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="sr-only">{t('issues.team.privateBadge')}</span>
                    </>
                  ) : null}
                </button>
                <ul
                  id={listId}
                  hidden={!open}
                  className="ml-5 flex flex-col gap-0.5 border-l border-border pl-2"
                >
                  {LINKS.map((tab) => {
                    const href = orgUrl(org.slug, orgRoutes.team(team.key, tab));
                    const active =
                      decodeURIComponent(pathname).toLowerCase() === href.toLowerCase();
                    return (
                      <li key={tab}>
                        <Link
                          href={href}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'block rounded-md px-2 py-1 text-sm',
                            active
                              ? 'bg-surface-hover font-medium text-fg'
                              : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                          )}
                        >
                          {t(`issues.team.tabs.${tab === 'cycles' ? 'issues' : tab}`)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
      {canJoin ? (
        <button
          type="button"
          onClick={() => setBrowsing(true)}
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          {t('issues.sidebar.browse')}
        </button>
      ) : null}
      <BrowseTeamsDialog open={browsing} onOpenChange={setBrowsing} teams={joinable} />
    </section>
  );
}

function TeamMark({ team }: { team: Team }) {
  if (team.icon)
    return (
      <span aria-hidden="true" className="text-sm leading-none">
        {team.icon}
      </span>
    );
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-[8px] font-bold',
        !team.color && 'bg-accent text-accent-fg',
      )}
      style={
        team.color ? { background: team.color, color: readableTextColor(team.color) } : undefined
      }
    >
      {team.key.slice(0, 2)}
    </span>
  );
}

function BrowseTeamsDialog({
  open,
  onOpenChange,
  teams,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teams: Team[];
}) {
  const t = useT();
  const { org } = useOrg();
  const qc = useQueryClient();
  const join = useMutation({
    mutationFn: (team: Team) => http.post(orgPath(org.organizationId, 'teams', team.id, 'join')),
    onSuccess: (_d, team) => {
      toast.success(t('issues.sidebar.joined', { team: team.name }));
      void qc.invalidateQueries({ queryKey: dataKeys.teams(org.organizationId) });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : t('common.unknownError')),
  });
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('issues.sidebar.browseTitle')}
      description={t('issues.sidebar.browseBody')}
    >
      {teams.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('issues.sidebar.noJoinable')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {teams.map((team) => (
            <li key={team.id} className="flex items-center gap-3 py-2">
              <TeamMark team={team} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{team.name}</p>
                <p className="text-xs text-fg-muted">
                  {team.key} · {t('issues.sidebar.members', { count: team.memberCount })}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                loading={join.isPending && join.variables?.id === team.id}
                onClick={() => join.mutate(team)}
                aria-label={`${t('issues.sidebar.join')}: ${team.name}`}
              >
                {t('issues.sidebar.join')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
