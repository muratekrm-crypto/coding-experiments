'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { Resource } from '@nexus/shared/authz';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from '@/components/ui/toast';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { commentIdFromHash, findComment, type CommentView } from './model';
import type { CommentsController, CommentTargetRef } from './use-comments';

/**
 * UI state shared by every comment rendered for one target (the standalone `CommentThread` and
 * the issue timeline): permissions, which thread is expanded / being replied to / edited, the
 * delete confirmation (with focus management), the polite live region and `#comment-<id>` deep
 * links (scroll, focus and highlight once the comment is rendered).
 */

export interface CommentsScopeValue {
  orgId: string;
  target: CommentTargetRef;
  controller: CommentsController;
  /** New comments / replies / reactions are allowed. */
  canPost: boolean;
  canEdit: (c: CommentView) => boolean;
  canDelete: (c: CommentView) => boolean;
  expanded: ReadonlySet<string>;
  setExpanded: (threadId: string, expanded: boolean) => void;
  replyingTo: string | null;
  setReplyingTo: (threadId: string | null) => void;
  editing: string | null;
  setEditing: (commentId: string | null) => void;
  highlighted: string | null;
  /** A deep-link target not rendered yet (the timeline may need older pages). */
  pendingDeepLink: string | null;
  requestDelete: (c: CommentView) => void;
  announce: (message: string) => void;
  linkFor: (commentId: string) => string;
}

const ScopeContext = createContext<CommentsScopeValue | null>(null);

export function useCommentsScope(): CommentsScopeValue {
  const ctx = useContext(ScopeContext);
  if (!ctx) throw new Error('useCommentsScope must be used inside CommentsScope');
  return ctx;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Focus the first element (by id) that still exists, else `fallback`. */
function focusFirst(ids: readonly string[], fallback?: () => HTMLElement | null) {
  requestAnimationFrame(() => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) {
        el.focus();
        return;
      }
    }
    fallback?.()?.focus();
  });
}

const DEEP_LINK_ATTEMPTS = 40;

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const readHash = () => window.location.hash;
const HIGHLIGHT_MS = 4_000;

/** Polite live region state: `announce` re-announces identical messages. */
export function useAnnouncer() {
  const [message, setMessage] = useState('');
  const announce = useCallback((msg: string) => {
    setMessage('');
    requestAnimationFrame(() => setMessage(msg));
  }, []);
  return { message, announce };
}

export function LiveRegion({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="sr-only">
      {message}
    </div>
  );
}

export function CommentsScope({
  orgId,
  target,
  controller,
  canComment,
  readOnly,
  commentLink,
  reportMissingDeepLink = true,
  announce,
  children,
}: {
  orgId: string;
  target: CommentTargetRef;
  controller: CommentsController;
  canComment: boolean;
  readOnly: boolean;
  commentLink?: (commentId: string) => string;
  /** Toast when a `#comment-<id>` link is not in this target (off when threads share a page). */
  reportMissingDeepLink?: boolean;
  /** Screen reader announcements (the caller renders the live region, see useAnnouncer). */
  announce: (message: string) => void;
  children: ReactNode;
}) {
  const t = useT();
  const { can } = useOrg();
  const { me, state } = controller;
  const canPost = canComment && !readOnly;

  const resource = useCallback(
    (c: CommentView): Resource => ({
      kind: 'comment',
      parentReadable: true,
      parentCommentable: canPost,
      isAuthor: !!me && c.author?.id === me,
    }),
    [canPost, me],
  );
  const canEdit = useCallback(
    (c: CommentView) =>
      !c.sendStatus && c.deletedAt === null && canPost && can('update', resource(c)),
    [canPost, can, resource],
  );
  const canDelete = useCallback(
    (c: CommentView) => !c.sendStatus && c.deletedAt === null && can('delete', resource(c)),
    [can, resource],
  );

  const [expanded, setExpandedState] = useState<ReadonlySet<string>>(new Set());
  const setExpanded = useCallback((id: string, on: boolean) => {
    setExpandedState((prev) => {
      if (prev.has(id) === on) return prev;
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  // -------------------------------------------------------------------------- deep links
  const hash = useSyncExternalStore(subscribeHash, readHash, () => '');
  const linked = commentIdFromHash(hash);
  // The last deep link handled (revealed or reported missing); a new hash re-arms it.
  const [handled, setHandled] = useState<string | null>(null);
  const deepLink = linked && linked !== handled ? linked : null;
  const [highlighted, setHighlighted] = useState<string | null>(null);

  const { isLoading, loadMore, loadingMore } = controller;
  useEffect(() => {
    if (!deepLink || isLoading) return;
    const found = findComment(state, deepLink);
    if (!found && state.nextCursor) {
      if (!loadingMore) void loadMore();
      return;
    }
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tryReveal = () => {
      if (!found) {
        if (reportMissingDeepLink) toast.message(t('comments.errors.notFound'));
        setHandled(deepLink);
        return;
      }
      if (found.parentId) setExpanded(found.parentId, true);
      const el = document.getElementById(`comment-${deepLink}`);
      if (!el) {
        // Not rendered yet (collapsed thread expanding, timeline still loading older pages).
        attempts += 1;
        if (attempts < DEEP_LINK_ATTEMPTS) timer = setTimeout(tryReveal, 150);
        else setHandled(deepLink);
        return;
      }
      el.scrollIntoView?.({
        block: 'center',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
      el.focus({ preventScroll: true });
      setHighlighted(deepLink);
      setHandled(deepLink);
    };
    timer = setTimeout(tryReveal, 0);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [deepLink, isLoading, state, loadMore, loadingMore, setExpanded, t, reportMissingDeepLink]);
  useEffect(() => {
    if (!highlighted) return;
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlighted]);

  // ------------------------------------------------------------------------------ delete
  const [deleting, setDeleting] = useState<CommentView | null>(null);
  const [pendingDelete, setPendingDelete] = useState(false);
  const requestDelete = useCallback((c: CommentView) => setDeleting(c), []);
  const deletingThread = deleting
    ? state.threads.find((th) => th.id === (deleting.parentId ?? deleting.id))
    : undefined;
  const hasReplies = !!deleting && deleting.parentId === null && !!deletingThread?.replies.length;
  const moderation = !!deleting && !!me && deleting.author?.id !== me;

  const confirmDelete = () => {
    if (!deleting) return;
    const c = deleting;
    // Where focus goes afterwards: the tombstone, else a neighbour, else the composer.
    const siblings = c.parentId
      ? (deletingThread?.replies ?? []).map((r) => r.id)
      : state.threads.map((th) => th.id);
    const idx = siblings.indexOf(c.id);
    const neighbours = [siblings[idx + 1], siblings[idx - 1]].filter((x): x is string => !!x);
    const focusIds = [
      ...(hasReplies ? [c.id] : []),
      ...neighbours,
      ...(c.parentId ? [c.parentId] : []),
    ].map((id) => `comment-${id}`);
    setPendingDelete(true);
    void controller
      .remove(c.id)
      .then((ok) => {
        if (!ok) return;
        setDeleting(null);
        announce(t('comments.announce.deleted'));
        focusFirst(focusIds, () =>
          document.querySelector<HTMLElement>(
            `[data-comments-composer="${target.id}"] [role="textbox"]`,
          ),
        );
      })
      .finally(() => setPendingDelete(false));
  };

  const linkFor = useCallback(
    (id: string) =>
      commentLink
        ? commentLink(id)
        : `${window.location.pathname}${window.location.search}#comment-${id}`,
    [commentLink],
  );

  const value = useMemo<CommentsScopeValue>(
    () => ({
      orgId,
      target,
      controller,
      canPost,
      canEdit,
      canDelete,
      expanded,
      setExpanded,
      replyingTo,
      setReplyingTo,
      editing,
      setEditing,
      highlighted,
      pendingDeepLink: deepLink,
      requestDelete,
      announce,
      linkFor,
    }),
    [
      orgId,
      target,
      controller,
      canPost,
      canEdit,
      canDelete,
      expanded,
      setExpanded,
      replyingTo,
      editing,
      highlighted,
      deepLink,
      requestDelete,
      announce,
      linkFor,
    ],
  );

  return (
    <ScopeContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (open) return;
          const c = deleting;
          setDeleting(null);
          if (c) focusFirst([`comment-${c.id}`]);
        }}
        title={t('comments.delete.title')}
        body={
          <>
            <span className="block">
              {hasReplies ? t('comments.delete.bodyWithReplies') : t('comments.delete.body')}
            </span>
            {moderation ? (
              <span className="mt-2 block font-medium text-fg">
                {t('comments.delete.moderation', {
                  name: deleting?.author?.name ?? t('comments.item.automation'),
                })}
              </span>
            ) : null}
          </>
        }
        confirmLabel={t('comments.delete.confirm')}
        pending={pendingDelete}
        onConfirm={confirmDelete}
      />
    </ScopeContext.Provider>
  );
}
