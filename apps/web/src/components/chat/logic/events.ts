import {
  applyReactionDelta,
  mergeMessages,
  patchMessage,
  tombstone,
  windowApplyCreated,
  applyCreated,
  type ChatMessage,
  type Message,
  type MessageWindow,
} from './messages';

/**
 * Pure application of chat realtime events (channel rooms) to cached data. Payload shapes are
 * those published by apps/server/src/modules/chat/{messages,channels}.ts.
 */

interface MessageUpdatedData {
  id: string;
  channelId: string;
  threadRootId: string | null;
  body: string;
  mentionedUserIds: string[];
  editedAt: string;
}
interface MessageDeletedData {
  id: string;
  channelId: string;
  seq: number;
  threadRootId: string | null;
}
interface ReactionEventData {
  channelId: string;
  messageId: string;
  emoji: string;
  userId: string;
}
interface PinEventData {
  channelId: string;
  messageId: string;
  pinnedById: string | null;
}

/** A thread: its root message and the replies (ascending seq, optimistic ones last). */
export interface ThreadData {
  root: ChatMessage | null;
  replies: ChatMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

export type MessageEvent =
  | { type: 'message.created'; data: Message }
  | { type: 'message.updated'; data: MessageUpdatedData }
  | { type: 'message.deleted'; data: MessageDeletedData; at: string }
  | { type: 'message.reaction_added' | 'message.reaction_removed'; data: ReactionEventData }
  | { type: 'message.pinned' | 'message.unpinned'; data: PinEventData; at: string }
  | { type: 'reply.counted'; rootId: string; delta: 1 | -1; at: string };

function applyToList(items: ChatMessage[], event: MessageEvent, myUserId: string): ChatMessage[] {
  switch (event.type) {
    case 'message.created':
      return items; // handled by the container (window vs thread semantics)
    case 'message.updated':
      return patchMessage(items, event.data.id, (m) =>
        m.deletedAt
          ? m
          : {
              ...m,
              body: event.data.body,
              mentionedUserIds: event.data.mentionedUserIds,
              editedAt: event.data.editedAt,
            },
      );
    case 'message.deleted':
      return patchMessage(items, event.data.id, (m) => tombstone(m, event.at));
    case 'message.reaction_added':
    case 'message.reaction_removed':
      return patchMessage(items, event.data.messageId, (m) =>
        m.deletedAt
          ? m
          : {
              ...m,
              reactions: applyReactionDelta(
                m.reactions,
                event.data.emoji,
                event.data.userId,
                event.type === 'message.reaction_added',
                myUserId,
              ),
            },
      );
    case 'message.pinned':
      return patchMessage(items, event.data.messageId, {
        pinnedAt: event.at,
        pinnedById: event.data.pinnedById,
      });
    case 'message.unpinned':
      return patchMessage(items, event.data.messageId, { pinnedAt: null, pinnedById: null });
    case 'reply.counted':
      return patchMessage(items, event.rootId, (m) => ({
        ...m,
        replyCount: Math.max(0, m.replyCount + event.delta),
        lastReplyAt: event.delta > 0 ? event.at : m.lastReplyAt,
      }));
  }
}

export function windowApplyEvent(
  win: MessageWindow,
  event: MessageEvent,
  myUserId: string,
): MessageWindow {
  if (event.type === 'message.created') return windowApplyCreated(win, event.data, myUserId);
  const items = applyToList(win.items, event, myUserId);
  return items === win.items ? win : { ...win, items };
}

export function threadApplyEvent(
  thread: ThreadData,
  event: MessageEvent,
  myUserId: string,
): ThreadData {
  if (event.type === 'message.created') {
    if (thread.root === null || event.data.threadRootId !== thread.root.id) return thread;
    return { ...thread, replies: applyCreated(thread.replies, event.data, myUserId) };
  }
  const replies = applyToList(thread.replies, event, myUserId);
  const rootList = thread.root ? applyToList([thread.root], event, myUserId) : null;
  const root = rootList ? rootList[0]! : null;
  if (replies === thread.replies && root === thread.root) return thread;
  return { ...thread, replies, root };
}

/** Merge a page of replies into a thread. */
export function threadMergeReplies(thread: ThreadData, replies: readonly Message[]): ThreadData {
  return { ...thread, replies: mergeMessages(thread.replies, replies) };
}
