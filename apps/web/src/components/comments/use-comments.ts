'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { extractPlainText, type RichTextDoc } from '@nexus/shared';
import type { commentsContract } from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { toast } from '@/components/ui/toast';
import type { Attachment } from '@/lib/api/attachments';
import { ApiError, api, http, orgPath } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { useRealtimeRoom } from '@/lib/realtime/provider';
import {
  EMPTY_COMMENTS,
  findComment,
  localIdOf,
  reduceComments,
  type Comment,
  type CommentDraft,
  type CommentsAction,
  type CommentsState,
  type CommentThreadDto,
  type CommentView,
  type ReactionSummary,
} from './model';

/**
 * Comments data layer for one target: the thread list lives in the TanStack Query cache (so the
 * issue timeline and any other view of the same target share it) and every change goes through
 * the pure reducer in `model.ts`. Realtime events of the target room patch the cache directly
 * (no refetch); a reconnect refetch merges with local work instead of replacing it.
 */

export type CommentTargetType = commentsContract.CommentTargetType;
export interface CommentTargetRef {
  type: CommentTargetType;
  id: string;
}

export const commentKeys = {
  all: (orgId: string) => ['org', orgId, 'comments'] as const,
  target: (orgId: string, target: CommentTargetRef) =>
    ['org', orgId, 'comments', target.type, target.id] as const,
};

const TARGET_PATH: Record<CommentTargetType, string> = {
  issue: 'issues',
  document: 'documents',
  project_update: 'project-updates',
};

/** Realtime room carrying a target's comment events (project updates: pass the project room). */
export function defaultCommentRoom(target: CommentTargetRef): string | null {
  if (target.type === 'issue') return formatRoom('issue', target.id);
  if (target.type === 'document') return formatRoom('doc', target.id);
  return null;
}

export const COMMENTS_PAGE_SIZE = 100;
/** Pages fetched up front; more are loaded on demand ("Load more comments"). */
const INITIAL_PAGES = 3;
const RECONCILE_DELAY_MS = 1_000;

interface Page {
  data: CommentThreadDto[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

function fetchPage(
  orgId: string,
  target: CommentTargetRef,
  cursor: string | undefined,
  signal?: AbortSignal,
): Promise<Page> {
  return http.get<Page>(
    orgPath(orgId, TARGET_PATH[target.type], target.id, 'comments'),
    { limit: COMMENTS_PAGE_SIZE, cursor },
    signal,
  );
}

let clientSeq = 0;
/** Random id echoed back by the API (REST + realtime) to reconcile optimistic comments. */
export function newClientId(): string {
  clientSeq += 1;
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : Math.random().toString(36).slice(2);
  return `c${clientSeq.toString(36)}${random}`.slice(0, 40);
}

const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/** Per-key promise chains: requests for one comment's reactions run in order. */
function chain(map: Map<string, Promise<unknown>>, key: string, fn: () => Promise<void>) {
  const prev = map.get(key) ?? Promise.resolve();
  const run = prev.catch(() => undefined).then(fn);
  map.set(key, run);
  const cleanup = () => {
    if (map.get(key) === run) map.delete(key);
  };
  run.then(cleanup, cleanup);
  return run;
}

export function dispatchComments(
  qc: QueryClient,
  key: readonly unknown[],
  action: CommentsAction,
): void {
  qc.setQueryData<CommentsState>(key, (s) => reduceComments(s ?? EMPTY_COMMENTS, action));
}

export interface CreateCommentInput {
  body: RichTextDoc;
  parentId: string | null;
  attachments: readonly Attachment[];
}

export interface UseCommentsOptions {
  orgId: string;
  target: CommentTargetRef;
  /** Realtime room of the target; defaults from the target type (null disables realtime). */
  room?: string | null;
  /** Screen reader announcements (remote activity). */
  onAnnounce?: (message: string) => void;
}

export function useComments({ orgId, target, room, onAnnounce }: UseCommentsOptions) {
  const qc = useQueryClient();
  const t = useT();
  const { user } = useAuth();
  const me = user?.id ?? null;
  const targetType = target.type;
  const targetId = target.id;
  const key = useMemo(
    () => commentKeys.target(orgId, { type: targetType, id: targetId }),
    [orgId, targetType, targetId],
  );

  const query = useQuery({
    queryKey: key,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const threads: CommentThreadDto[] = [];
      let cursor: string | null = null;
      for (let i = 0; i < INITIAL_PAGES; i++) {
        const res = await fetchPage(
          orgId,
          { type: targetType, id: targetId },
          cursor ?? undefined,
          signal,
        );
        threads.push(...res.data);
        cursor = res.pageInfo.hasMore ? res.pageInfo.nextCursor : null;
        if (!cursor) break;
      }
      // Merge with what the cache holds now (local sends, realtime arrivals during the fetch).
      const current = qc.getQueryData<CommentsState>(key) ?? EMPTY_COMMENTS;
      return reduceComments(current, {
        type: 'pageLoaded',
        threads,
        nextCursor: cursor,
        mode: 'replace',
      });
    },
  });

  const dispatch = useCallback(
    (action: CommentsAction) => dispatchComments(qc, key, action),
    [qc, key],
  );
  const stateNow = useCallback(
    () => qc.getQueryData<CommentsState>(key) ?? EMPTY_COMMENTS,
    [qc, key],
  );

  // ------------------------------------------------------------------------ reconciliation

  const reconcileTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const reactionChains = useRef(new Map<string, Promise<unknown>>());
  const reactionInflight = useRef(new Map<string, number>());
  useEffect(() => {
    const timers = reconcileTimers.current;
    return () => timers.forEach((id) => clearTimeout(id));
  }, []);

  /** Re-read one comment's reactions (others' reaction events race with my own answers). */
  const scheduleReconcile = useCallback(
    (commentId: string) => {
      const timers = reconcileTimers.current;
      const existing = timers.get(commentId);
      if (existing) clearTimeout(existing);
      timers.set(
        commentId,
        setTimeout(() => {
          timers.delete(commentId);
          if ((reactionInflight.current.get(commentId) ?? 0) > 0) return;
          void http
            .get<{ data: Comment }>(orgPath(orgId, 'comments', commentId))
            .then((res) => {
              if ((reactionInflight.current.get(commentId) ?? 0) > 0) return;
              dispatch({ type: 'reactionsReplaced', id: commentId, reactions: res.data.reactions });
            })
            .catch(() => undefined);
        }, RECONCILE_DELAY_MS),
      );
    },
    [orgId, dispatch],
  );

  // ------------------------------------------------------------------------------ realtime

  const announce = useRef(onAnnounce);
  useEffect(() => {
    announce.current = onAnnounce;
  });
  const effectiveRoom = room === undefined ? defaultCommentRoom(target) : room;
  useRealtimeRoom(effectiveRoom, (event: RealtimeEvent) => {
    if (!event.type.startsWith('comment.')) return;
    const data = event.data as {
      target?: { type?: string; id?: string };
      comment?: Comment;
      clientId?: string;
      commentId?: string;
      emoji?: string;
      userId?: string;
    } | null;
    if (!data?.target || data.target.type !== targetType || data.target.id !== targetId) return;
    // Before the first load, the fetch will include whatever these events describe.
    if (!qc.getQueryData(key)) return;
    switch (event.type) {
      case 'comment.created':
        if (!data.comment) return;
        dispatch({
          type: 'remoteCreated',
          comment: {
            ...data.comment,
            ...(data.clientId ? { clientId: data.clientId } : {}),
          },
        });
        if (event.actorId !== me && data.comment.author)
          announce.current?.(t('comments.announce.newComment', { name: data.comment.author.name }));
        return;
      case 'comment.updated':
        if (!data.comment) return;
        dispatch({
          type: 'remoteUpdated',
          comment: { ...data.comment, ...(data.clientId ? { clientId: data.clientId } : {}) },
        });
        return;
      case 'comment.deleted':
        if (!data.commentId) return;
        dispatch({ type: 'deleted', id: data.commentId, at: event.ts });
        return;
      case 'comment.reaction_added':
      case 'comment.reaction_removed': {
        if (!data.commentId || !data.emoji) return;
        const mine = data.userId === me;
        dispatch({
          type: 'remoteReaction',
          id: data.commentId,
          emoji: data.emoji,
          added: event.type === 'comment.reaction_added',
          mine,
        });
        if (!mine) scheduleReconcile(data.commentId);
        return;
      }
    }
  });

  // ----------------------------------------------------------------------------- mutations

  const send = useCallback(
    async (draft: CommentDraft): Promise<Comment | null> => {
      try {
        const res = await http.post<{ data: Comment }>(
          orgPath(orgId, TARGET_PATH[targetType], targetId, 'comments'),
          {
            body: draft.body,
            ...(draft.parentId ? { parentId: draft.parentId } : {}),
            ...(draft.attachmentIds.length ? { attachmentIds: draft.attachmentIds } : {}),
            clientId: draft.clientId,
          },
        );
        dispatch({ type: 'createSucceeded', clientId: draft.clientId, comment: res.data });
        return res.data;
      } catch (err) {
        dispatch({
          type: 'createFailed',
          clientId: draft.clientId,
          error: messageOf(err, t('common.unknownError')),
        });
        return null;
      }
    },
    [orgId, targetType, targetId, dispatch, t],
  );

  const create = useCallback(
    (input: CreateCommentInput): Promise<Comment | null> => {
      const clientId = newClientId();
      const now = new Date().toISOString();
      const draft: CommentDraft = {
        clientId,
        parentId: input.parentId,
        body: input.body,
        attachmentIds: input.attachments.map((a) => a.id),
      };
      const optimistic: CommentView = {
        id: localIdOf(clientId),
        target: { type: targetType, id: targetId },
        parentId: input.parentId,
        author: user ? { id: user.id, name: user.name, avatarUrl: user.avatarUrl } : null,
        body: input.body as Comment['body'],
        bodyText: extractPlainText(input.body),
        createdAt: now,
        updatedAt: now,
        editedAt: null,
        deletedAt: null,
        reactions: [],
        attachments: input.attachments.map((a) => ({
          id: a.id,
          filename: a.filename,
          contentType: a.contentType,
          sizeBytes: a.sizeBytes,
          createdAt: a.createdAt,
        })),
        clientId,
        draft,
      };
      dispatch({ type: 'createStarted', comment: optimistic });
      return send(draft);
    },
    [user, targetType, targetId, dispatch, send],
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = stateNow()
        .threads.flatMap((th) => [th as CommentView, ...th.replies])
        .find((c) => c.clientId === clientId && c.sendStatus === 'failed');
      if (!item?.draft) return Promise.resolve(null);
      dispatch({ type: 'createRetried', clientId });
      return send(item.draft);
    },
    [stateNow, dispatch, send],
  );

  const discard = useCallback(
    (clientId: string) => dispatch({ type: 'createDiscarded', clientId }),
    [dispatch],
  );

  const edit = useCallback(
    async (id: string, body: RichTextDoc): Promise<boolean> => {
      const clientId = newClientId();
      dispatch({
        type: 'editStarted',
        id,
        clientId,
        body,
        bodyText: extractPlainText(body),
        at: new Date().toISOString(),
      });
      try {
        const res = await http.patch<{ data: Comment }>(orgPath(orgId, 'comments', id), {
          body,
          clientId,
        });
        dispatch({ type: 'editSucceeded', comment: res.data });
        return true;
      } catch (err) {
        const message = messageOf(err, t('common.unknownError'));
        dispatch({ type: 'editFailed', id, error: message });
        toast.error(t('comments.errors.editFailed', { message }));
        return false;
      }
    },
    [orgId, dispatch, t],
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await http.delete(orgPath(orgId, 'comments', id));
      } catch (err) {
        // Already gone (deleted elsewhere): converge on the deleted state.
        if (!(err instanceof ApiError && err.status === 404)) {
          toast.error(
            t('comments.errors.deleteFailed', {
              message: messageOf(err, t('common.unknownError')),
            }),
          );
          return false;
        }
      }
      dispatch({ type: 'deleted', id, at: new Date().toISOString() });
      return true;
    },
    [orgId, dispatch, t],
  );

  const react = useCallback(
    (id: string, emoji: string, on: boolean) => {
      const current = findComment(stateNow(), id);
      if (!current || current.sendStatus) return;
      dispatch({ type: 'reactionToggled', id, emoji, on });
      const inflight = reactionInflight.current;
      inflight.set(id, (inflight.get(id) ?? 0) + 1);
      void chain(reactionChains.current, id, async () => {
        try {
          const path = orgPath(orgId, 'comments', id, 'reactions');
          const res = on
            ? await http.post<{ data: { reactions: ReactionSummary[] } }>(path, { emoji })
            : await api<{ data: { reactions: ReactionSummary[] } }>(path, {
                method: 'DELETE',
                query: { emoji },
              });
          const left = (inflight.get(id) ?? 1) - 1;
          inflight.set(id, left);
          // Only the answer to the latest toggle is authoritative for the UI.
          if (left === 0)
            dispatch({ type: 'reactionsReplaced', id, reactions: res.data.reactions });
        } catch (err) {
          inflight.set(id, Math.max(0, (inflight.get(id) ?? 1) - 1));
          dispatch({ type: 'reactionToggled', id, emoji, on: !on });
          toast.error(
            t('comments.errors.reactionFailed', {
              message: messageOf(err, t('common.unknownError')),
            }),
          );
        }
      });
    },
    [orgId, stateNow, dispatch, t],
  );

  const [loadingMore, setLoadingMore] = useState(false);
  const loadMore = useCallback(async () => {
    const cursor = stateNow().nextCursor;
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(orgId, { type: targetType, id: targetId }, cursor);
      dispatch({
        type: 'pageLoaded',
        threads: res.data,
        nextCursor: res.pageInfo.hasMore ? res.pageInfo.nextCursor : null,
        mode: 'append',
      });
    } catch (err) {
      toast.error(messageOf(err, t('comments.errors.loadFailed')));
    } finally {
      setLoadingMore(false);
    }
  }, [orgId, targetType, targetId, stateNow, dispatch, loadingMore, t]);

  return {
    state: query.data ?? EMPTY_COMMENTS,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    loadingMore,
    me,
    create,
    retry,
    discard,
    edit,
    remove,
    react,
    loadMore,
  };
}

export type CommentsController = ReturnType<typeof useComments>;
