import type { chatContract } from '@nexus/shared/contracts';

/**
 * Pure message-list operations used by the chat caches (history windows and threads).
 *
 * Invariants of a list produced here:
 *  - confirmed messages are unique by `id` and sorted by ascending `seq`,
 *  - optimistic (pending / failed) messages follow all confirmed ones, in send order,
 *  - a confirmed message keeps the `clientId` of the optimistic message it replaced, so its
 *    render key stays stable across confirmation (no remount, no lost measurements).
 */

export type Message = chatContract.Message;
export type ReactionSummary = chatContract.ReactionSummary;
export type MessageAttachment = Message['attachments'][number];

export type SendStatus = 'pending' | 'failed';

export interface ChatMessage extends Message {
  /** Client id of an optimistic send; kept after confirmation as a stable render key. */
  clientId?: string;
  /** Present only while the send is unconfirmed. */
  status?: SendStatus;
  /** Upload ids to send again on retry (optimistic messages only). */
  attachmentIds?: string[];
  /** Local send order (optimistic messages only). */
  localOrder?: number;
}

/** A contiguous slice of a channel's history (root messages). */
export interface MessageWindow {
  items: ChatMessage[];
  /** Older history exists before the first item. */
  hasOlder: boolean;
  /** Newer history exists after the last item (the window is not at the present). */
  hasNewer: boolean;
}

const PENDING_ID_PREFIX = 'pending:';

export const isOptimistic = (m: Pick<ChatMessage, 'status'>): boolean => m.status !== undefined;

/** Stable React / virtualizer key. */
export const messageKey = (m: Pick<ChatMessage, 'id' | 'clientId'>): string => m.clientId ?? m.id;

function compare(a: ChatMessage, b: ChatMessage): number {
  const ap = isOptimistic(a);
  const bp = isOptimistic(b);
  if (ap !== bp) return ap ? 1 : -1;
  if (ap && bp) return (a.localOrder ?? 0) - (b.localOrder ?? 0);
  return a.seq - b.seq;
}

function sortMessages(items: readonly ChatMessage[]): ChatMessage[] {
  return [...items].sort(compare);
}

/** Highest confirmed seq in a list (0 when empty). */
export function lastConfirmedSeq(items: readonly ChatMessage[]): number {
  let max = 0;
  for (const m of items) if (!isOptimistic(m) && m.seq > max) max = m.seq;
  return max;
}

/**
 * Merge server messages into a list. Incoming copies replace existing ones with the same id
 * (keeping the local `clientId`); optimistic messages are kept; the result is sorted.
 */
export function mergeMessages(
  existing: readonly ChatMessage[],
  incoming: readonly Message[],
): ChatMessage[] {
  if (incoming.length === 0) return existing as ChatMessage[];
  const byId = new Map<string, ChatMessage>();
  const optimistic: ChatMessage[] = [];
  for (const m of existing) {
    if (isOptimistic(m)) optimistic.push(m);
    else byId.set(m.id, m);
  }
  for (const m of incoming) {
    const prev = byId.get(m.id);
    byId.set(m.id, prev?.clientId ? { ...m, clientId: prev.clientId } : { ...m });
  }
  return sortMessages([...byId.values(), ...optimistic]);
}

export interface PendingInput {
  clientId: string;
  channelId: string;
  author: NonNullable<Message['author']>;
  body: string;
  threadRootId?: string | null;
  attachments?: MessageAttachment[];
  attachmentIds?: string[];
  mentionedUserIds?: string[];
  now: Date;
  localOrder: number;
}

/** The optimistic message shown immediately after pressing send. */
export function createPendingMessage(input: PendingInput): ChatMessage {
  return {
    id: `${PENDING_ID_PREFIX}${input.clientId}`,
    clientId: input.clientId,
    status: 'pending',
    localOrder: input.localOrder,
    channelId: input.channelId,
    seq: Number.MAX_SAFE_INTEGER,
    authorId: input.author.id,
    author: input.author,
    body: input.body,
    mentionedUserIds: input.mentionedUserIds ?? [],
    threadRootId: input.threadRootId ?? null,
    replyCount: 0,
    lastReplyAt: null,
    editedAt: null,
    deletedAt: null,
    pinnedAt: null,
    pinnedById: null,
    createdAt: input.now.toISOString(),
    reactions: [],
    attachments: input.attachments ?? [],
    attachmentIds: input.attachmentIds ?? [],
  };
}

export function appendPending(items: readonly ChatMessage[], pending: ChatMessage): ChatMessage[] {
  return sortMessages([...items, pending]);
}

/**
 * The POST for `clientId` succeeded: drop the optimistic copy and merge the server message.
 * If a realtime echo already confirmed it (or confirmed another pending with the same body),
 * merging by id makes this a no-op apart from removing the leftover optimistic copy.
 */
export function confirmSent(
  items: readonly ChatMessage[],
  clientId: string,
  message: Message,
): ChatMessage[] {
  const pending = items.find((m) => m.clientId === clientId && isOptimistic(m));
  const rest = items.filter((m) => !(m.clientId === clientId && isOptimistic(m)));
  const existing = rest.find((m) => m.id === message.id);
  if (existing) return mergeMessages(rest, [message]);
  return sortMessages([...rest, { ...message, clientId: pending ? clientId : undefined }]);
}

/**
 * A `message.created` event. For the caller's own messages the realtime echo can arrive before
 * the POST response: the oldest pending message with the same body (and thread) is replaced in
 * place, carrying over its clientId. Duplicates (by id) are merged.
 */
export function applyCreated(
  items: readonly ChatMessage[],
  message: Message,
  myUserId: string,
): ChatMessage[] {
  if (items.some((m) => m.id === message.id)) return mergeMessages(items, [message]);
  if (message.authorId === myUserId) {
    const match = items
      .filter(
        (m) =>
          m.status === 'pending' &&
          m.body === message.body &&
          (m.threadRootId ?? null) === (message.threadRootId ?? null),
      )
      .sort((a, b) => (a.localOrder ?? 0) - (b.localOrder ?? 0))[0];
    if (match) {
      const rest = items.filter((m) => m !== match);
      return sortMessages([...rest, { ...message, clientId: match.clientId }]);
    }
  }
  return mergeMessages(items, [message]);
}

export function setStatus(
  items: readonly ChatMessage[],
  clientId: string,
  status: SendStatus,
): ChatMessage[] {
  return items.map((m) => (m.clientId === clientId && isOptimistic(m) ? { ...m, status } : m));
}

export function removeOptimistic(items: readonly ChatMessage[], clientId: string): ChatMessage[] {
  return items.filter((m) => !(m.clientId === clientId && isOptimistic(m)));
}

/** Update one message by id (no-op when absent). */
export function patchMessage(
  items: readonly ChatMessage[],
  id: string,
  patch: Partial<Message> | ((m: ChatMessage) => ChatMessage),
): ChatMessage[] {
  let changed = false;
  const next = items.map((m) => {
    if (m.id !== id) return m;
    changed = true;
    return typeof patch === 'function' ? patch(m) : { ...m, ...patch };
  });
  return changed ? next : (items as ChatMessage[]);
}

/** Deleted messages keep their place in history; their content is gone. */
export function tombstone<T extends Message>(m: T, deletedAt: string): T {
  return {
    ...m,
    body: null,
    deletedAt: m.deletedAt ?? deletedAt,
    mentionedUserIds: [],
    reactions: [],
    attachments: [],
    pinnedAt: null,
    pinnedById: null,
  };
}

/**
 * Apply a reaction event. Events by the caller are idempotent against the optimistic state
 * (`reacted`); others' events are idempotent against `userIds` (the first reactors).
 */
export function applyReactionDelta(
  reactions: readonly ReactionSummary[],
  emoji: string,
  userId: string,
  added: boolean,
  myUserId: string,
): ReactionSummary[] {
  const mine = userId === myUserId;
  const idx = reactions.findIndex((r) => r.emoji === emoji);
  const current = idx >= 0 ? reactions[idx]! : undefined;
  if (added) {
    if (current) {
      if (mine ? current.reacted : current.userIds.includes(userId)) return [...reactions];
      const next: ReactionSummary = {
        ...current,
        count: current.count + 1,
        userIds:
          current.userIds.length < 20 && !current.userIds.includes(userId)
            ? [...current.userIds, userId]
            : current.userIds,
        reacted: current.reacted || mine,
      };
      return reactions.map((r, i) => (i === idx ? next : r));
    }
    return [...reactions, { emoji, count: 1, userIds: [userId], reacted: mine }];
  }
  if (!current) return [...reactions];
  const listed = current.userIds.includes(userId);
  if (mine ? !current.reacted && !listed : !listed && current.count <= current.userIds.length)
    return [...reactions];
  const count = current.count - 1;
  if (count <= 0) return reactions.filter((_, i) => i !== idx);
  const next: ReactionSummary = {
    ...current,
    count,
    userIds: current.userIds.filter((id) => id !== userId),
    reacted: mine ? false : current.reacted,
  };
  return reactions.map((r, i) => (i === idx ? next : r));
}

/** Optimistically toggle the caller's reaction. */
export function toggleMyReaction(
  reactions: readonly ReactionSummary[],
  emoji: string,
  myUserId: string,
  on: boolean,
): ReactionSummary[] {
  return applyReactionDelta(reactions, emoji, myUserId, on, myUserId);
}

// ------------------------------------------------------------------------------ windows

export const EMPTY_WINDOW: MessageWindow = { items: [], hasOlder: false, hasNewer: false };

/** Prepend an older page (`before` query). */
export function mergeOlder(
  win: MessageWindow,
  page: { data: Message[]; hasOlder: boolean },
): MessageWindow {
  return { ...win, items: mergeMessages(win.items, page.data), hasOlder: page.hasOlder };
}

/** Append a newer page (`after` query, catch-up or paging towards the present). */
export function mergeNewer(
  win: MessageWindow,
  page: { data: Message[]; hasNewer: boolean },
): MessageWindow {
  return { ...win, items: mergeMessages(win.items, page.data), hasNewer: page.hasNewer };
}

/**
 * Insert a realtime root message into a window. A window that does not reach the present
 * (`hasNewer`) only accepts the caller's own echoes that replace a pending copy; anything
 * else would open a gap and is picked up when paging forward.
 */
export function windowApplyCreated(
  win: MessageWindow,
  message: Message,
  myUserId: string,
): MessageWindow {
  if (message.threadRootId) return win;
  const known = win.items.some((m) => m.id === message.id);
  if (win.hasNewer && !known) {
    const replacesPending =
      message.authorId === myUserId &&
      win.items.some((m) => m.status === 'pending' && m.body === message.body);
    if (!replacesPending) return win;
  }
  return { ...win, items: applyCreated(win.items, message, myUserId) };
}
