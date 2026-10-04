'use client';

import { Activity as ActivityIcon } from 'lucide-react';
import Link from 'next/link';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useProjectActivity, type Activity } from '@/lib/api/projects';
import type { MessageKey } from '@/lib/i18n';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { actionKey, changedFields, entityKind, entityLabel, groupByDay } from './model/activity';
import { useCurrentProject } from './project-shell';

const FIELD_KEYS = new Set([
  'name',
  'title',
  'description',
  'status',
  'health',
  'leadId',
  'startDate',
  'targetDate',
  'icon',
  'color',
  'completed',
  'stateId',
  'assigneeId',
  'priority',
  'dueDate',
  'projectId',
  'milestoneId',
  'labelIds',
  'estimate',
]);

/**
 * Activity tab: the project's history (with its milestones, issues and documents), newest
 * first, grouped by day. A deliberately small feed owned by projects.
 */
export function ProjectActivity() {
  const { t, timeZone, formatCalendarDate } = useI18n();
  const { project } = useCurrentProject();
  const feed = useProjectActivity(project.id);
  const items = feed.data?.pages.flatMap((p) => p.data) ?? [];
  const days = groupByDay(items, timeZone);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
        <h2 className="text-sm font-semibold">{t('projects.activity.title')}</h2>
        {feed.isLoading ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : feed.error ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-danger">
            {t('projects.activity.loadError')}
            <Button size="sm" onClick={() => void feed.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ActivityIcon className="h-8 w-8" />}
            title={t('projects.activity.empty')}
          />
        ) : (
          <div aria-busy={feed.isFetchingNextPage || undefined}>
            {days.map(([day, entries]) => (
              <section key={day} aria-labelledby={`activity-${day}`} className="mb-4">
                <h3 id={`activity-${day}`} className="mb-2 text-xs font-medium text-fg-muted">
                  {formatCalendarDate(day, {
                    dateStyle: undefined,
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </h3>
                <ol className="flex flex-col gap-2.5">
                  {entries.map((a) => (
                    <ActivityEntry key={a.id} activity={a} />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
        {feed.hasNextPage ? (
          <Button
            variant="outline"
            size="sm"
            className="self-center"
            loading={feed.isFetchingNextPage}
            onClick={() => void feed.fetchNextPage()}
          >
            {t('projects.activity.loadMore')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ActivityEntry({ activity: a }: { activity: Activity }) {
  const { t, formatDate, formatRelative } = useI18n();
  const { org } = useOrg();
  const actor =
    a.actor?.name ??
    (a.actorType === 'user' ? t('projects.activity.someone') : t('projects.activity.system'));
  const label = entityLabel(a);
  const entity = label ? `“${label}”` : t(`projects.activity.entity.${entityKind(a)}`);
  const sentence = t(`projects.activity.actions.${actionKey(a)}`, { actor, entity });
  const href = a.entity?.path && a.action !== 'deleted' ? orgUrl(org.slug, a.entity.path) : null;
  const fields = changedFields(a)
    .map((f) => (FIELD_KEYS.has(f) ? t(`projects.activity.fieldNames.${f}` as MessageKey) : f))
    .join(', ');
  return (
    <li className="flex items-start gap-2 text-sm">
      {a.actor ? (
        <Link
          href={orgUrl(org.slug, orgRoutes.person(a.actor.id))}
          className="mt-0.5 shrink-0 rounded-full"
          aria-label={a.actor.name}
        >
          <Avatar
            name={a.actor.name}
            src={a.actor.avatarUrl}
            id={a.actor.id}
            size={22}
            decorative
          />
        </Link>
      ) : (
        <span
          aria-hidden="true"
          className="mt-0.5 h-[22px] w-[22px] shrink-0 rounded-full bg-surface-2"
        />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        {href ? (
          <Link href={href} className="hover:underline">
            {sentence}
          </Link>
        ) : (
          <span>{sentence}</span>
        )}
        {fields ? (
          <span className="truncate text-xs text-fg-muted">
            {t('projects.activity.fields', { fields })}
          </span>
        ) : null}
      </span>
      <time
        dateTime={a.createdAt}
        title={formatDate(a.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
        className="shrink-0 text-xs text-fg-subtle"
      >
        {formatRelative(a.createdAt)}
      </time>
    </li>
  );
}
