'use client';

import { History } from 'lucide-react';
import { useId } from 'react';
import { Feed } from '@/components/comments';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { ActivityEntry } from './activity-entry';
import {
  useActivity,
  useActivityLookups,
  useActivityRealtime,
  type ActivityEntityType,
} from './use-activity';

export interface ActivityTimelineProps {
  orgId: string;
  entityType: ActivityEntityType;
  entityId: string;
  /** Section heading (default "Activity"). */
  label?: string;
  /** Realtime room to refresh from (defaults to the entity's room; null disables). */
  room?: string | null;
  className?: string;
}

/**
 * History of an issue, project or document, newest first, as a feed of human-readable
 * sentences. Project feeds aggregate their issues / milestones / documents: those entries are
 * prefixed with a link to the item.
 */
export function ActivityTimeline({
  orgId,
  entityType,
  entityId,
  label,
  room,
  className,
}: ActivityTimelineProps) {
  const t = useT();
  const headingId = useId();
  const activity = useActivity(orgId, entityType, entityId);
  useActivityRealtime(orgId, entityType, entityId, room);
  const lookups = useActivityLookups();
  const { entries } = activity;

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-2', className)}>
      <h2 id={headingId} className="text-base font-semibold">
        {label ?? t('activity.title')}
      </h2>
      {activity.isLoading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      ) : activity.isError && entries.length === 0 ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-danger">
          {t('activity.loadFailed')}
          <Button size="sm" onClick={() => void activity.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-fg-muted">
          <History aria-hidden="true" className="h-4 w-4" />
          {t('activity.empty')}
        </p>
      ) : (
        <Feed label={label ?? t('activity.feedLabel')} busy={activity.isFetchingNextPage}>
          {entries.map((entry, i) => (
            <ActivityEntry
              key={entry.id}
              entry={entry}
              lookups={lookups}
              showEntity={entry.entityId !== entityId}
              position={{ index: i + 1, total: entries.length }}
            />
          ))}
        </Feed>
      )}
      {activity.hasNextPage ? (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          loading={activity.isFetchingNextPage}
          onClick={() => void activity.fetchNextPage()}
        >
          {t('activity.showOlder')}
        </Button>
      ) : null}
    </section>
  );
}
