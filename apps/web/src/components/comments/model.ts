import type { RichTextDoc } from '@nexus/shared';
import type { commentsContract } from '@nexus/shared/contracts';

/**
 * Pure state model of a comment thread list (one target: issue, document or project update).
 *
 * Every change — page loads, optimistic posts / edits / reactions, server answers and realtime
 * events — is an action folded by `reduceComments`. The reducer is total and idempotent where
 * the transport can duplicate: the realtime echo of my own comment may arrive before or after
 * the POST response (matched by `clientId`), deletes and reaction events may be replayed, and
 * a refetch keeps local work (pending / failed sends, edits in flight) instead of dropping it.
 */

export type Comment = commentsContract.Comment;
export type CommentThreadDto = commentsContract.CommentThread;
export type ReactionSummary = commentsContract.ReactionSummary;
export type CommentTarget = commentsContract.CommentTarget;
export type CommentAttachment = commentsContract.CommentAttachment;

/** What a failed or pending send needs to be retried. */
export interface CommentDraft {
  clientId: string;
  parentId: string | null;
  body: RichTextDoc;
  attachmentIds: string[];
}

export interface CommentView extends Comment {
  /** Local send state; absent once the server confirmed the comment. */
  sendStatus?: 'pending' | 'failed';
  /** The request behind a pending / failed send (retry). */
  draft?: CommentDraft;
  /** An edit is in flight: the body shown is optimistic; `previous` restores it on failure. */
  pendingEdit?: { clientId: string; previous: Pick<Comment, 'body' | 'bodyText' | 'editedAt'> };
  /** Last error message of a failed send / edit (shown inline). */
  error?: string;
}

export interface ThreadView extends CommentView {
  /** Live replies, oldest first. */
  replies: CommentView[];
}

export interface CommentsState {
  threads: ThreadView[];
  /** Cursor of the next page of thread roots; null when everything is loaded. */
  nextCursor: string | null;
}

export const EMPTY_COMMENTS: CommentsState = { threads: [], nextCursor: null };

export type CommentsAction =
  | {
      type: 'pageLoaded';
      threads: readonly CommentThreadDto[];
      nextCursor: string | null;
      /** replace: first page (re)loaded; append: a later page. */
      mode: 'replace' | 'append';
    }
  | { type: 'createStarted'; comment: CommentView }
  | { type: 'createSucceeded'; clientId: string; comment: Comment }
  | { type: 'createFailed'; clientId: string; error: string }
  | { type: 'createRetried'; clientId: string }
  | { type: 'createDiscarded'; clientId: string }
  | { type: 'remoteCreated'; comment: Comment }
  | { type: 'remoteUpdated'; comment: Comment }
  | {
      type: 'editStarted';
      id: string;
      clientId: string;
      body: RichTextDoc;
      bodyText: string;
      at: string;
    }
  | { type: 'editSucceeded'; comment: Comment }
  | { type: 'editFailed'; id: string; error: string }
  | { type: 'deleted'; id: string; at: string }
  | { type: 'reactionToggled'; id: string; emoji: string; on: boolean }
  | { type: 'reactionsReplaced'; id: string; reactions: readonly ReactionSummary[] }
  | { type: 'remoteReaction'; id: string; emoji: string; added: boolean; mine: boolean };

// ---------------------------------------------------------------------------------- helpers

export const localIdOf = (clientId: string) => `local-${clientId}`;
export const isLocalId = (id: string) => id.startsWith('local-');

const time = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

/** Sort key: confirmed comments by (createdAt, id); unsent ones stay at the end in order. */
function compareComments(a: CommentView, b: CommentView): number {
  const la = a.sendStatus ? 1 : 0;
  const lb = b.sendStatus ? 1 : 0;
  if (la !== lb) return la - lb;
  const d = time(a.createdAt) - time(b.createdAt);
  if (d !== 0) return d;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function sorted<T extends CommentView>(list: readonly T[]): T[] {
  return [...list].sort(compareComments);
}

function threadOf(dto: CommentThreadDto | Comment): ThreadView {
  const { replies, replyCount: _count, ...root } = dto as CommentThreadDto;
  return { ...root, replies: (replies ?? []).map((r) => ({ ...r })) };
}

const isTombstone = (c: Pick<Comment, 'deletedAt'>) => c.deletedAt !== null;

/** Apply `fn` to the comment with `id` (root or reply). Returns the same state if absent. */
function mapComment(
  state: CommentsState,
  id: string,
  fn: (c: CommentView) => CommentView,
): CommentsState {
  let changed = false;
  const threads = state.threads.map((t) => {
    if (t.id === id) {
      const next = fn(t);
      if (next === t) return t;
      changed = true;
      return { ...(next as ThreadView), replies: t.replies };
    }
    let replyChanged = false;
    const replies = t.replies.map((r) => {
      if (r.id !== id) return r;
      const next = fn(r);
      if (next !== r) replyChanged = true;
      return next;
    });
    if (!replyChanged) return t;
    changed = true;
    return { ...t, replies };
  });
  return changed ? { ...state, threads } : state;
}

export function findComment(state: CommentsState, id: string): CommentView | undefined {
  for (const t of state.threads) {
    if (t.id === id) return t;
    const r = t.replies.find((x) => x.id === id);
    if (r) return r;
  }
  return undefined;
}

function findByClientId(state: CommentsState, clientId: string): CommentView | undefined {
  for (const t of state.threads) {
    if (t.clientId === clientId) return t;
    const r = t.replies.find((x) => x.clientId === clientId);
    if (r) return r;
  }
  return undefined;
}

/** Server fields of `incoming`, keeping what the realtime payload does not carry correctly. */
function mergeServer(current: CommentView, incoming: Comment, keepReactions: boolean): CommentView {
  const next: CommentView = {
    ...current,
    ...incoming,
    reactions: keepReactions ? current.reactions : incoming.reactions,
  };
  delete next.sendStatus;
  delete next.draft;
  delete next.error;
  return next;
}

function insert(state: CommentsState, comment: CommentView): CommentsState {
  if (comment.parentId === null) {
    return { ...state, threads: sorted([...state.threads, { ...comment, replies: [] }]) };
  }
  const idx = state.threads.findIndex((t) => t.id === comment.parentId);
  // A reply to a thread that is not loaded (later page) shows up when that page loads.
  if (idx === -1) return state;
  const threads = [...state.threads];
  const parent = threads[idx]!;
  threads[idx] = { ...parent, replies: sorted([...parent.replies, comment]) };
  return { ...state, threads };
}

/** Replace the comment identified by `matchId` with `next` (re-sorting its list). */
function replace(state: CommentsState, matchId: string, next: CommentView): CommentsState {
  const threads = state.threads.map((t) => {
    if (t.id === matchId) return { ...next, replies: t.replies };
    if (!t.replies.some((r) => r.id === matchId)) return t;
    return { ...t, replies: sorted(t.replies.map((r) => (r.id === matchId ? next : r))) };
  });
  return { ...state, threads: sorted(threads) };
}

function remove(state: CommentsState, id: string, at: string): CommentsState {
  const root = state.threads.find((t) => t.id === id);
  if (root) {
    // A root with live replies stays as a tombstone (the thread keeps its replies).
    if (root.replies.length > 0) {
      if (isTombstone(root)) return state;
      const tombstone: ThreadView = {
        ...root,
        author: null,
        body: null,
        bodyText: '',
        reactions: [],
        attachments: [],
        deletedAt: at,
        replies: root.replies,
      };
      delete tombstone.pendingEdit;
      delete tombstone.error;
      return { ...state, threads: state.threads.map((t) => (t.id === id ? tombstone : t)) };
    }
    return { ...state, threads: state.threads.filter((t) => t.id !== id) };
  }
  const parent = state.threads.find((t) => t.replies.some((r) => r.id === id));
  if (!parent) return state;
  const replies = parent.replies.filter((r) => r.id !== id);
  // A tombstone whose last reply went away disappears, like it does from the server listing.
  if (replies.length === 0 && isTombstone(parent)) {
    return { ...state, threads: state.threads.filter((t) => t.id !== parent.id) };
  }
  return {
    ...state,
    threads: state.threads.map((t) => (t.id === parent.id ? { ...t, replies } : t)),
  };
}

const normalizeEmoji = (emoji: string) => emoji.normalize('NFC');

/** Toggle MY reaction. Idempotent: adding an existing reaction (or removing a missing one) is a no-op. */
export function toggleMine(
  reactions: readonly ReactionSummary[],
  emoji: string,
  on: boolean,
): readonly ReactionSummary[] {
  const key = normalizeEmoji(emoji);
  const r = reactions.find((x) => normalizeEmoji(x.emoji) === key);
  if (on) {
    if (r?.reactedByMe) return reactions;
    if (r)
      return reactions.map((x) => (x === r ? { ...x, count: x.count + 1, reactedByMe: true } : x));
    return [...reactions, { emoji: key, count: 1, reactedByMe: true }];
  }
  if (!r || !r.reactedByMe) return reactions;
  if (r.count <= 1) return reactions.filter((x) => x !== r);
  return reactions.map((x) => (x === r ? { ...x, count: x.count - 1, reactedByMe: false } : x));
}

/** Someone else's reaction event (counts only; my own flag is untouched). */
export function applyOthers(
  reactions: readonly ReactionSummary[],
  emoji: string,
  added: boolean,
): readonly ReactionSummary[] {
  const key = normalizeEmoji(emoji);
  const r = reactions.find((x) => normalizeEmoji(x.emoji) === key);
  if (added) {
    if (r) return reactions.map((x) => (x === r ? { ...x, count: x.count + 1 } : x));
    return [...reactions, { emoji: key, count: 1, reactedByMe: false }];
  }
  if (!r) return reactions;
  const floor = r.reactedByMe ? 1 : 0;
  if (r.count - 1 < 1 && floor === 0) return reactions.filter((x) => x !== r);
  return reactions.map((x) => (x === r ? { ...x, count: Math.max(floor, x.count - 1) } : x));
}

function withReactions(
  state: CommentsState,
  id: string,
  fn: (r: readonly ReactionSummary[]) => readonly ReactionSummary[],
): CommentsState {
  return mapComment(state, id, (c) => {
    if (isTombstone(c)) return c;
    const next = fn(c.reactions);
    return next === c.reactions ? c : { ...c, reactions: [...next] };
  });
}

/** Local work a refetch must not drop: unsent comments and edits in flight. */
function keepLocal(fresh: ThreadView[], previous: CommentsState): ThreadView[] {
  const byId = new Map(fresh.map((t) => [t.id, t]));
  const out = fresh.map((t) => {
    const old = previous.threads.find((x) => x.id === t.id);
    let thread: ThreadView = t;
    if (old?.pendingEdit)
      thread = { ...t, body: old.body, bodyText: old.bodyText, pendingEdit: old.pendingEdit };
    const unsentReplies = (old?.replies ?? []).filter((r) => r.sendStatus);
    const editedReplies = thread.replies.map((r) => {
      const prev = old?.replies.find((x) => x.id === r.id);
      return prev?.pendingEdit
        ? { ...r, body: prev.body, bodyText: prev.bodyText, pendingEdit: prev.pendingEdit }
        : r;
    });
    return { ...thread, replies: sorted([...editedReplies, ...unsentReplies]) };
  });
  for (const t of previous.threads) {
    if (t.sendStatus && !byId.has(t.id)) out.push(t);
  }
  return out;
}

// ---------------------------------------------------------------------------------- reducer

export function reduceComments(state: CommentsState, action: CommentsAction): CommentsState {
  switch (action.type) {
    case 'pageLoaded': {
      const fresh = action.threads.map(threadOf);
      if (action.mode === 'append') {
        const known = new Set(state.threads.map((t) => t.id));
        const threads = sorted([...state.threads, ...fresh.filter((t) => !known.has(t.id))]);
        return { threads, nextCursor: action.nextCursor };
      }
      let threads = keepLocal(fresh, state);
      // Comments that arrived (realtime / my posts) after the snapshot was taken.
      if (action.nextCursor === null) {
        const newest = fresh.reduce((m, t) => Math.max(m, time(t.createdAt)), 0);
        const ids = new Set(threads.map((t) => t.id));
        for (const t of state.threads)
          if (!t.sendStatus && !ids.has(t.id) && time(t.createdAt) > newest) threads.push(t);
      }
      threads = sorted(threads);
      return { threads, nextCursor: action.nextCursor };
    }

    case 'createStarted': {
      const existing = action.comment.clientId
        ? findByClientId(state, action.comment.clientId)
        : undefined;
      if (existing) return state;
      return insert(state, { ...action.comment, sendStatus: 'pending' });
    }

    case 'createSucceeded': {
      const confirmed: CommentView = { ...action.comment, clientId: action.clientId };
      // The realtime echo may already have confirmed it (matched by clientId → real id).
      const byId = findComment(state, action.comment.id);
      if (byId) return replace(state, byId.id, mergeServer(byId, action.comment, false));
      const pending = findByClientId(state, action.clientId);
      if (pending) return replace(state, pending.id, confirmed);
      return insert(state, confirmed);
    }

    case 'createFailed': {
      const pending = findByClientId(state, action.clientId);
      if (!pending || !pending.sendStatus) return state;
      return mapComment(state, pending.id, (c) => ({
        ...c,
        sendStatus: 'failed',
        error: action.error,
      }));
    }

    case 'createRetried': {
      const failed = findByClientId(state, action.clientId);
      if (!failed || failed.sendStatus !== 'failed') return state;
      return mapComment(state, failed.id, (c) => {
        const next: CommentView = { ...c, sendStatus: 'pending' };
        delete next.error;
        return next;
      });
    }

    case 'createDiscarded': {
      const failed = findByClientId(state, action.clientId);
      if (!failed || !failed.sendStatus) return state;
      if (failed.parentId === null)
        return { ...state, threads: state.threads.filter((t) => t.id !== failed.id) };
      return {
        ...state,
        threads: state.threads.map((t) =>
          t.id === failed.parentId
            ? { ...t, replies: t.replies.filter((r) => r.id !== failed.id) }
            : t,
        ),
      };
    }

    case 'remoteCreated': {
      const c = action.comment;
      const byId = findComment(state, c.id);
      if (byId) return replace(state, byId.id, mergeServer(byId, c, true));
      if (c.clientId) {
        const pending = findByClientId(state, c.clientId);
        // Only my own unsent comment can carry my clientId (same author).
        if (pending?.sendStatus && pending.author?.id === c.author?.id)
          return replace(state, pending.id, { ...c, reactions: pending.reactions });
      }
      if (isTombstone(c)) return state;
      return insert(state, { ...c });
    }

    case 'remoteUpdated': {
      const c = action.comment;
      const current = findComment(state, c.id);
      if (!current || isTombstone(current)) return state;
      if (current.pendingEdit) {
        // My own edit's echo confirms it; anything else waits for my edit's answer.
        if (c.clientId && c.clientId === current.pendingEdit.clientId) {
          const next = mergeServer(current, c, true);
          delete next.pendingEdit;
          return mapComment(state, c.id, () => next);
        }
        return state;
      }
      if (time(c.updatedAt) < time(current.updatedAt)) return state;
      return mapComment(state, c.id, (x) => mergeServer(x, c, true));
    }

    case 'editStarted':
      return mapComment(state, action.id, (c) => {
        if (isTombstone(c) || c.sendStatus) return c;
        const previous = c.pendingEdit?.previous ?? {
          body: c.body,
          bodyText: c.bodyText,
          editedAt: c.editedAt,
        };
        const next: CommentView = {
          ...c,
          body: action.body as Comment['body'],
          bodyText: action.bodyText,
          editedAt: action.at,
          pendingEdit: { clientId: action.clientId, previous },
        };
        delete next.error;
        return next;
      });

    case 'editSucceeded':
      return mapComment(state, action.comment.id, (c) => {
        if (isTombstone(c)) return c;
        const next = mergeServer(c, action.comment, true);
        delete next.pendingEdit;
        return next;
      });

    case 'editFailed':
      return mapComment(state, action.id, (c) => {
        if (!c.pendingEdit) return c;
        const next: CommentView = { ...c, ...c.pendingEdit.previous, error: action.error };
        delete next.pendingEdit;
        return next;
      });

    case 'deleted':
      return remove(state, action.id, action.at);

    case 'reactionToggled':
      return withReactions(state, action.id, (r) => toggleMine(r, action.emoji, action.on));

    case 'reactionsReplaced':
      return withReactions(state, action.id, () => action.reactions);

    case 'remoteReaction':
      return withReactions(state, action.id, (r) =>
        action.mine
          ? toggleMine(r, action.emoji, action.added)
          : applyOthers(r, action.emoji, action.added),
      );
  }
}

/** Total number of visible comments (roots that are not tombstones + replies). */
export function countComments(state: CommentsState): number {
  return state.threads.reduce((n, t) => n + (isTombstone(t) ? 0 : 1) + t.replies.length, 0);
}

/** Replies to show for a thread: all when expanded, else the last `keep` (older ones collapsed). */
export function visibleReplies<T>(
  replies: readonly T[],
  expanded: boolean,
  keep = 3,
): { shown: readonly T[]; hidden: number } {
  if (expanded || replies.length <= keep + 1) return { shown: replies, hidden: 0 };
  return { shown: replies.slice(replies.length - keep), hidden: replies.length - keep };
}

/** `#comment-<id>` → id (or null). */
export function commentIdFromHash(hash: string): string | null {
  const m = /^#comment-([0-9a-fA-F-]{36})$/.exec(hash);
  return m ? m[1]!.toLowerCase() : null;
}
