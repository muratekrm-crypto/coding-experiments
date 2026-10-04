'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Settings } from 'lucide-react';
import { useTeams } from '@/lib/api/hooks/org';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { useOrgPath } from '@/lib/org-context';
import { setUi } from '@/lib/ui-store';
import { PageHeader } from '../shell/page-header';
import { Button } from '../ui/button';
import { EmptyState, Spinner } from '../ui/misc';
import { IssuesView } from './issues-view';

function useReadableTeamIds(): string[] {
  const teams = useTeams();
  return (teams.data ?? []).filter((x) => !x.archivedAt).map((x) => x.id);
}

function NewIssueButton({ teamId }: { teamId?: string }) {
  const t = useT();
  return (
    <Button
      variant="primary"
      size="sm"
      onClick={() => setUi({ createIssue: teamId ? { teamId } : {} })}
    >
      {t('nav.newIssue')}
    </Button>
  );
}

export function MyIssuesPage() {
  const t = useT();
  const params = useSearchParams();
  const tab = params.get('tab') === 'created' ? 'created' : 'assigned';
  const teamIds = useReadableTeamIds();
  const tabLink = (value: 'assigned' | 'created', label: string) => (
    <Link
      href={value === 'assigned' ? '?' : '?tab=created'}
      aria-current={tab === value ? 'page' : undefined}
      className={cn(
        '-mb-px border-b-2 px-3 py-2 text-[13px] font-medium',
        tab === value ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg',
      )}
    >
      {label}
    </Link>
  );
  return (
    <>
      <PageHeader title={t('nav.myIssues')} actions={<NewIssueButton />}>
        <nav aria-label={t('nav.myIssues')} className="flex gap-1 px-4">
          {tabLink('assigned', t('issues.assignedToMe'))}
          {tabLink('created', t('issues.createdByMe'))}
        </nav>
      </PageHeader>
      <IssuesView
        key={tab}
        fixed={tab === 'created' ? { creator: 'me' } : { assignee: 'me' }}
        teamIds={teamIds}
        hideFilters={tab === 'assigned' ? ['assignee'] : []}
      />
    </>
  );
}

export function AllIssuesPage() {
  const t = useT();
  const teamIds = useReadableTeamIds();
  return (
    <>
      <PageHeader title={t('nav.allIssues')} actions={<NewIssueButton />} />
      <IssuesView fixed={{}} teamIds={teamIds} />
    </>
  );
}

export function TeamIssuesPage({ teamKey }: { teamKey: string }) {
  const t = useT();
  const orgPath = useOrgPath();
  const teams = useTeams();
  const team = teams.data?.find((x) => x.key.toLowerCase() === teamKey.toLowerCase());
  if (teams.isPending) {
    return (
      <div className="flex justify-center p-10 text-muted">
        <Spinner label={t('app.loading')} />
      </div>
    );
  }
  if (!team)
    return (
      <EmptyState title={t('common.notFound')} description={t('common.notFoundDescription')} />
    );
  return (
    <>
      <PageHeader
        title={team.name}
        crumbs={[{ label: t('nav.teams') }]}
        actions={
          <>
            {team.viewerRole === 'LEAD' || team.viewerRole === 'MEMBER' ? (
              <Button asChild variant="ghost" size="sm">
                <Link
                  href={orgPath(`/team/${team.key}/settings`)}
                  aria-label={t('nav.teamSettings')}
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : null}
            <NewIssueButton teamId={team.id} />
          </>
        }
      />
      <IssuesView key={team.id} fixed={{ team: team.id }} team={team} teamIds={[team.id]} />
    </>
  );
}
