'use client';

import { Lock, MessagesSquare } from 'lucide-react';
import { useId, useMemo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { ThreadItem } from './comment-item';
import { CommentComposer } from './composer';
import { countComments, type ThreadView } from './model';
import { CommentsScope, LiveRegion, useAnnouncer, useCommentsScope } from './scope';
import { useComments, type CommentTargetRef } from './use-comments';

export interface CommentThreadProps {
  orgId: string;
  target: CommentTargetRef;
  /**
   * The viewer may comment on the target (default: any role but viewer). Compute it with the
   * shared policy for the target (e.g. `can('comment', issueResource)`).
   */
  canComment?: boolean;
  /** Read-only target (archived): no composer, edits or reactions. */
  readOnly?: boolean;
  /** Why the thread is read-only (defaults to an archived-target explanation). */
  readOnlyReason?: ReactNode;
  /** Section heading / accessible name (default "Comments"). */
  label?: string;
  /** Level of the section heading (default 2; nested threads, e.g. under a project update, use 3–4). */
  headingLevel?: 2 | 3 | 4;
  /**
   * Several threads share the page (project updates): a `#comment-<id>` link that is not in
   * this thread belongs to another one and is not reported as missing.
   */
  sharedPage?: boolean;
  /** Realtime room of the target (project updates: the project room). */
  room?: string | null;
  /** App URL of a comment (copy link); defaults to the current page with `#comment-<id>`. */
  commentLink?: (commentId: string) => string;
  className?: string;
}

/**
 * Comment threads of one target: list (threads with replies, collapsed when long), composer,
 * optimistic posting / editing / reactions, tombstones, attachments, realtime updates from the
 * target room and `#comment-<id>` deep links. Used by issues (inside the timeline), documents
 * and project updates.
 */
export function CommentThread({
  orgId,
  target: targetProp,
  canComment,
  readOnly = false,
  readOnlyReason,
  label,
  headingLevel = 2,
  sharedPage = false,
  room,
  commentLink,
  className,
}: CommentThreadProps) {
  const t = useT();
  const { org } = useOrg();
  const { message, announce } = useAnnouncer();
  // Callers often pass an inline object: keep one identity per target.
  const target = useMemo(
    () => ({ type: targetProp.type, id: targetProp.id }),
    [targetProp.type, targetProp.id],
  );
  const controller = useComments({ orgId, target, room, onAnnounce: announce });
  const allowed = canComment ?? org.role !== 'viewer';
  const headingId = useId();
  const Heading = `h${headingLevel}` as const;
  return (
    <CommentsScope
      orgId={orgId}
      target={target}
      controller={controller}
      canComment={allowed}
      readOnly={readOnly}
      commentLink={commentLink}
      reportMissingDeepLink={!sharedPage}
      announce={announce}
    >
      <section aria-labelledby={headingId} className={cn('flex flex-col gap-3', className)}>
        <Heading
          id={headingId}
          className={cn(
            'flex items-baseline gap-2 font-semibold',
            headingLevel === 2 ? 'text-base' : 'text-sm',
          )}
        >
          {label ?? t('comments.title')}
          {controller.state.threads.length > 0 ? (
            <span className="text-sm font-normal text-fg-muted">
              {t('comments.count', { count: countComments(controller.state) })}
            </span>
          ) : null}
        </Heading>
        <ReadOnlyNotice
          readOnly={readOnly}
          canComment={allowed}
          reason={readOnlyReason}
          targetType={target.type}
        />
        <CommentFeed label={label ?? t('comments.feedLabel')} />
        {allowed && !readOnly ? <CommentComposer /> : null}
      </section>
      <LiveRegion message={message} />
    </CommentsScope>
  );
}

/** Why there is no composer (archived target or read-only role). */
export function ReadOnlyNotice({
  readOnly,
  canComment,
  reason,
  targetType,
}: {
  readOnly: boolean;
  canComment: boolean;
  reason?: ReactNode;
  targetType: CommentTargetRef['type'];
}) {
  const t = useT();
  if (!readOnly && canComment) return null;
  const text = readOnly
    ? (reason ?? t(`comments.readOnly.archived.${targetType}`))
    : t('comments.readOnly.viewer');
  return (
    <p className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-fg-muted">
      <Lock aria-hidden="true" className="h-4 w-4 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

/** The threads as a feed (loading / error / empty states, "load more"). */
function CommentFeed({ label }: { label: string }) {
  const t = useT();
  const { controller } = useCommentsScope();
  const { state, isLoading, error, refetch, loadingMore, loadMore } = controller;
  if (isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <span className="sr-only">{t('comments.loading')}</span>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-5/6" />
      </div>
    );
  }
  if (error && state.threads.length === 0) {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm text-danger">
        {t('comments.errors.loadFailed')}
        <Button size="sm" onClick={() => void refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  if (state.threads.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-border px-4 py-6 text-center">
        <MessagesSquare aria-hidden="true" className="h-6 w-6 text-fg-subtle" />
        <p className="text-sm font-medium">{t('comments.empty')}</p>
        <p className="text-xs text-fg-muted">{t('comments.emptyBody')}</p>
      </div>
    );
  }
  return (
    <>
      <ThreadFeed threads={state.threads} label={label} />
      {state.nextCursor ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          loading={loadingMore}
          onClick={() => void loadMore()}
        >
          {t('comments.loadMore')}
        </Button>
      ) : null}
    </>
  );
}

/**
 * ARIA feed of articles. Page Down / Page Up move focus between top-level articles (the feed
 * keyboard pattern); each article is programmatically focusable.
 */
export function Feed({
  label,
  busy,
  children,
  className,
}: {
  label: string;
  busy?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="feed"
      aria-label={label}
      aria-busy={busy || undefined}
      className={cn('flex flex-col', className)}
      onKeyDown={(e) => {
        if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
        const feed = e.currentTarget;
        const articles = Array.from(feed.querySelectorAll<HTMLElement>(':scope > article'));
        const current = articles.findIndex((a) => a.contains(document.activeElement));
        if (current === -1) return;
        const next = articles[current + (e.key === 'PageDown' ? 1 : -1)];
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }}
    >
      {children}
    </div>
  );
}

function ThreadFeed({ threads, label }: { threads: readonly ThreadView[]; label: string }) {
  return (
    <Feed label={label} className="gap-1">
      {threads.map((th, i) => (
        <ThreadItem
          key={th.clientId ?? th.id}
          thread={th}
          position={{ index: i + 1, total: threads.length }}
        />
      ))}
    </Feed>
  );
}
