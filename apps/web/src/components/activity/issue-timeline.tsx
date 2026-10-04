'use client';

import { useCallback, useId, useMemo, useState, type ReactNode } from 'react';
import {
  CommentComposer,
  CommentsScope,
  Feed,
  ReadOnlyNotice,
  ThreadItem,
  useComments,
  useCommentsScope,
} from '@/components/comments';
import { findComment } from '@/components/comments/model';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { ActivityEntry } from './activity-entry';
import { mergeTimeline, TIMELINE_FILTERS, type TimelineFilter } from './timeline-model';
import { useActivity, useActivityLookups, useActivityRealtime } from './use-activity';

export interface IssueTimelineProps {
  orgId: string;
  issueId: string;
  /** The viewer may comment (shared policy: issue `comment`). */
  canComment: boolean;
  /** Archived issue / team: comments are read-only. */
  readOnly?: boolean;
  readOnlyReason?: ReactNode;
  /** App URL of a comment (copy link), e.g. orgRoutes.issue(identifier, { commentId }). */
  commentLink?: (commentId: string) => string;
  /** Issues the page already knows (parent, relations, sub-issues) for sentence links. */
  issueRefs?: ReadonlyMap<string, { identifier: string; title?: string }>;
  className?: string;
}

const FILTER_STORAGE_KEY = 'nx-issue-timeline-filter';

function readFilter(): TimelineFilter {
  try {
    const v = window.localStorage.getItem(FILTER_STORAGE_KEY);
    return (TIMELINE_FILTERS as readonly string[]).includes(v ?? '')
      ? (v as TimelineFilter)
      : 'all';
  } catch {
    return 'all';
  }
}

function storeFilter(filter: TimelineFilter): void {
  try {
    window.localStorage.setItem(FILTER_STORAGE_KEY, filter);
  } catch {
    /* storage unavailable */
  }
}

/**
 * The issue's comments and history merged chronologically (oldest first) with a filter
 * (All / Comments / History) and the comment composer at the bottom.
 */
export function IssueTimeline({
  orgId,
  issueId,
  canComment,
  readOnly = false,
  readOnlyReason,
  commentLink,
  issueRefs,
  className,
}: IssueTimelineProps) {
  const [message, setMessage] = useState('');
  const announce = useCallback((msg: string) => {
    setMessage('');
    requestAnimationFrame(() => setMessage(msg));
  }, []);
  const target = useMemo(() => ({ type: 'issue' as const, id: issueId }), [issueId]);
  const controller = useComments({ orgId, target, onAnnounce: announce });
  return (
    <CommentsScope
      orgId={orgId}
      target={target}
      controller={controller}
      canComment={canComment}
      readOnly={readOnly}
      commentLink={commentLink}
      liveRegion={announce}
    >
      <TimelineBody
        orgId={orgId}
        issueId={issueId}
        readOnly={readOnly}
        canComment={canComment}
        readOnlyReason={readOnlyReason}
        issueRefs={issueRefs}
        className={className}
      />
      <div role="status" aria-live="polite" className="sr-only">
        {message}
      </div>
    </CommentsScope>
  );
}

function TimelineBody({
  orgId,
  issueId,
  canComment,
  readOnly,
  readOnlyReason,
  issueRefs,
  className,
}: {
  orgId: string;
  issueId: string;
  canComment: boolean;
  readOnly: boolean;
  readOnlyReason?: ReactNode;
  issueRefs?: IssueTimelineProps['issueRefs'];
  className?: string;
}) {
  const t = useT();
  const headingId = useId();
  const scope = useCommentsScope();
  const { controller, canPost, pendingDeepLink } = scope;
  const activity = useActivity(orgId, 'issue', issueId);
  useActivityRealtime(orgId, 'issue', issueId);
  const lookups = useActivityLookups(issueRefs);
  const [chosen, setChosen] = useState<TimelineFilter>(readFilter);

  // A deep link to a comment shows comments even when "History" is selected, and the linked
  // thread even when it is older than the loaded history.
  const linked = pendingDeepLink ? findComment(controller.state, pendingDeepLink) : undefined;
  const filter: TimelineFilter = linked && chosen === 'history' ? 'all' : chosen;
  const include = linked ? (linked.parentId ?? linked.id) : null;

  const items = useMemo(
    () =>
      mergeTimeline({
        activities: activity.entries,
        threads: controller.state.threads,
        filter,
        activityComplete: !activity.hasNextPage,
        include,
      }),
    [activity.entries, activity.hasNextPage, controller.state.threads, filter, include],
  );
  const loading = activity.isLoading || controller.isLoading;
  const failed = (activity.isError || !!controller.error) && items.length === 0;

  return (
    <section aria-labelledby={headingId} className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-base font-semibold">
          {t('activity.title')}
        </h2>
        <div
          role="group"
          aria-label={t('activity.filters.label')}
          className="inline-flex rounded-md border border-border bg-surface-2 p-0.5"
        >
          {TIMELINE_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => {
                setChosen(f);
                storeFilter(f);
              }}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium',
                filter === f ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
              )}
            >
              {t(`activity.filters.${f}`)}
            </button>
          ))}
        </div>
      </div>
      {filter !== 'comments' && activity.hasNextPage ? (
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
      {loading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : failed ? (
        <div role="alert" className="flex items-center gap-3 text-sm text-danger">
          {t('activity.loadFailed')}
          <Button
            size="sm"
            onClick={() => {
              void activity.refetch();
              void controller.refetch();
            }}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {filter === 'comments' ? t('comments.empty') : t('activity.empty')}
        </p>
      ) : (
        <Feed label={t('activity.feedLabel')} busy={activity.isFetchingNextPage} className="gap-1">
          {items.map((item, i) =>
            item.kind === 'activity' ? (
              <ActivityEntry
                key={item.key}
                entry={item.activity}
                lookups={lookups}
                position={{ index: i + 1, total: items.length }}
              />
            ) : (
              <ThreadItem
                key={item.thread.clientId ?? item.thread.id}
                thread={item.thread}
                position={{ index: i + 1, total: items.length }}
              />
            ),
          )}
        </Feed>
      )}
      {filter !== 'history' && controller.state.nextCursor ? (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          loading={controller.loadingMore}
          onClick={() => void controller.loadMore()}
        >
          {t('comments.loadMore')}
        </Button>
      ) : null}
      <ReadOnlyNotice
        readOnly={readOnly}
        canComment={canComment}
        reason={readOnlyReason}
        targetType="issue"
      />
      {canPost ? <CommentComposer /> : null}
    </section>
  );
}
