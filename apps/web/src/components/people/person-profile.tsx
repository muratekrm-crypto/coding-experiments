'use client';

import { orgRoutes, orgUrl } from '@nexus/shared';
import { UserRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { ActivityList } from '@/components/dashboards/activity-list';
import { PageHeader } from '@/components/shell/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import {
  localTime,
  usePerson,
  usePersonActivity,
  usePersonIssues,
  usePersonTeams,
} from '@/lib/api/people';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <h2 id={id} className="text-sm font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A member's profile: identity, role, teams, open assigned issues and recent activity. */
export function PersonProfile({ userId }: { userId: string }) {
  const { t, formatDate, locale } = useI18n();
  const { org } = useOrg();
  const { user } = useAuth();
  const person = usePerson(userId);
  const member = person.member;
  const enabled = !!member;
  const teams = usePersonTeams(userId, enabled);
  const issues = usePersonIssues(userId, enabled);
  const activity = usePersonActivity(userId, enabled);
  const isSelf = user?.id === userId;

  useEffect(() => {
    if (member) document.title = `${member.name} · ${t('people.title')} · ${t('common.appName')}`;
  }, [member, t]);

  if (person.isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:p-6" aria-busy="true">
        <Skeleton className="h-16 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (!member) {
    return (
      <>
        <PageHeader title={person.isError ? t('people.loadError') : t('people.notFoundTitle')} />
        <EmptyState
          icon={<UserRound className="h-8 w-8" />}
          title={person.isError ? t('people.loadError') : t('people.notFoundTitle')}
          body={person.isError ? undefined : t('people.notFoundBody')}
          action={
            <Link
              href={orgUrl(org.slug, orgRoutes.settings('members'))}
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg"
            >
              {t('people.backToMembers')}
            </Link>
          }
        />
      </>
    );
  }

  // Time zones are only known for the signed-in user (members expose none).
  const zone = isSelf ? user?.timezone : undefined;
  const time = zone ? localTime(zone, locale) : null;
  const openIssues = issues.data?.data ?? [];

  return (
    <div className="flex flex-col">
      <PageHeader title={member.name} icon={<UserRound className="h-4 w-4" />} />
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            name={member.name}
            src={member.avatarUrl}
            id={member.userId}
            size={72}
            decorative
          />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2 text-xl font-semibold">
              <span className="truncate">{member.name}</span>
              {isSelf ? <Badge>{t('people.you')}</Badge> : null}
            </p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
              <dt className="text-fg-muted">{t('people.role')}</dt>
              <dd>{t(`settings.roles.${member.role}`)}</dd>
              {member.email ? (
                <>
                  <dt className="text-fg-muted">{t('people.email')}</dt>
                  <dd className="min-w-0 truncate">
                    <a href={`mailto:${member.email}`} className="hover:underline">
                      {member.email}
                    </a>
                  </dd>
                </>
              ) : null}
              {time && zone ? (
                <>
                  <dt className="text-fg-muted">{t('people.localTime')}</dt>
                  <dd>{t('people.localTimeValue', { time, zone })}</dd>
                </>
              ) : null}
            </dl>
            <p className="text-xs text-fg-subtle">
              {t('people.joined', { when: formatDate(member.joinedAt) })}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Section id="person-teams" title={t('people.teams')}>
            {teams.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : teams.data.length === 0 ? (
              <p className="text-sm text-fg-muted">{t('people.noTeams')}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {teams.data.map((team) => (
                  <li key={team.id}>
                    <Link
                      href={orgUrl(org.slug, orgRoutes.team(team.key))}
                      className="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-surface-hover"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ background: team.color ?? 'var(--border-strong)' }}
                      />
                      <span className="min-w-0 flex-1 truncate">{team.name}</span>
                      <span className="font-mono text-xs text-fg-muted">{team.key}</span>
                      {team.teamRole === 'lead' ? <Badge>{t('people.teamLead')}</Badge> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="person-issues" title={t('people.openIssues')}>
            {issues.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : issues.isError ? (
              <Button size="sm" variant="secondary" onClick={() => void issues.refetch()}>
                {t('common.retry')}
              </Button>
            ) : openIssues.length === 0 ? (
              <p className="text-sm text-fg-muted">{t('people.noIssues')}</p>
            ) : (
              <>
                <ul className="flex flex-col">
                  {openIssues.map((issue) => (
                    <li key={issue.id}>
                      <Link
                        href={orgUrl(org.slug, orgRoutes.issue(issue.identifier))}
                        className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-surface-hover"
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: issue.state.color }}
                        />
                        <span className="shrink-0 font-mono text-xs text-fg-muted">
                          {issue.identifier}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{issue.title}</span>
                        <span className="shrink-0 text-xs text-fg-subtle">{issue.state.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {issues.data?.pageInfo.hasMore ? (
                  <p className="text-xs text-fg-subtle">
                    {t('people.moreIssues', { count: openIssues.length })}
                  </p>
                ) : null}
              </>
            )}
          </Section>
        </div>

        <Section id="person-activity" title={t('people.activity')}>
          {activity.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (activity.data ?? []).length === 0 ? (
            <p className="text-sm text-fg-muted">{t('people.noActivity')}</p>
          ) : (
            <ActivityList items={activity.data ?? []} />
          )}
        </Section>
      </div>
    </div>
  );
}
