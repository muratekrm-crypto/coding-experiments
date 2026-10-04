'use client';

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import type { chatContract, searchContract, UserSummary } from '@nexus/shared/contracts';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import {
  applyIncomingMessage,
  applyReadState,
  markChannelRead,
  type Channel,
  type ReadState,
} from '@/components/chat/logic/channels';
import {
  threadApplyEvent,
  threadMergeReplies,
  windowApplyEvent,
  type MessageEvent,
  type ThreadData,
} from '@/components/chat/logic/events';
import {
  appendPending,
  confirmSent,
  createPendingMessage,
  EMPTY_WINDOW,
  isOptimistic,
  lastConfirmedSeq,
  mergeMessages,
  mergeNewer,
  mergeOlder,
  patchMessage,
  removeOptimistic,
  setStatus,
  toggleMyReaction,
  type ChatMessage,
  type Message,
  type MessageAttachment,
  type MessageWindow,
} from '@/components/chat/logic/messages';
import { isViewing, typingStore } from '@/components/chat/stores';
import { useOrgId } from '../org/org-provider';
import { http, orgPath } from './client';

/**
 * Chat data layer: query keys, fetchers, cache-patching mutations and realtime application.
 *
 * Message history lives in one cache entry per channel — a contiguous `MessageWindow` (root
 * messages in ascending seq) that grows by pages in both directions. Realtime events patch it
 * in place (no refetch per event); refetches (reconnect, focus) catch up by seq instead of
 * reloading.
 */

export type { Channel, ChatMessage, Message, MessageWindow, ThreadData };
export type ChannelMember = chatContract.ChannelMember;
export type MessagePage = chatContract.MessagePage;

export const chatKeys = {
  all: (orgId: string) => ['org', orgId, 'chat'] as const,
  channels: (orgId: string) => ['org', orgId, 'chat', 'channels'] as const,
  browse: (orgId: string, q: string) => ['org', orgId, 'chat', 'browse', q] as const,
  channel: (orgId: string, channelId: string) =>
    ['org', orgId, 'chat', 'channel', channelId] as const,
  members: (orgId: string, channelId: string) =>
    ['org', orgId, 'chat', 'channel', channelId, 'members'] as const,
  pins: (orgId: string, channelId: string) =>
    ['org', orgId, 'chat', 'channel', channelId, 'pins'] as const,
  messages: (orgId: string, channelId: string) =>
    ['org', orgId, 'chat', 'messages', channelId] as const,
  threads: (orgId: string, channelId: string) =>
    ['org', orgId, 'chat', 'thread', channelId] as const,
  thread: (orgId: string, channelId: string, rootId: string) =>
    ['org', orgId, 'chat', 'thread', channelId, rootId] as const,
  search: (orgId: string, scope: string, q: string) =>
    ['org', orgId, 'chat', 'search', scope, q] as const,
};

const PAGE_SIZE = 50;
const LIST_PAGE = 100;

const channelsPath = (orgId: string, ...rest: string[]) => orgPath(orgId, 'channels', ...rest);
const messagesPath = (orgId: string, channelId: string, ...rest: string[]) =>
  channelsPath(orgId, channelId, 'messages', ...rest);

// ------------------------------------------------------------------------------- channels

async function fetchMyChannels(orgId: string): Promise<Channel[]> {
  const all: Channel[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 5; i++) {
    const res = await http.get<{ data: Channel[]; pageInfo: { nextCursor: string | null } }>(
      channelsPath(orgId),
      { limit: LIST_PAGE, cursor },
    );
    all.push(...res.data);
    cursor = res.pageInfo.nextCursor ?? undefined;
    if (!cursor) break;
  }
  return all;
}

/** Channels and conversations I belong to (with unread / mention counters). */
export function useMyChannels() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: chatKeys.channels(orgId),
    queryFn: () => fetchMyChannels(orgId),
    staleTime: 30_000,
  });
}

export function useChannel(channelId: string) {
  const orgId = useOrgId();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: chatKeys.channel(orgId, channelId),
    queryFn: () => http.get<{ data: Channel }>(channelsPath(orgId, channelId)).then((r) => r.data),
    placeholderData: () =>
      queryClient
        .getQueryData<Channel[]>(chatKeys.channels(orgId))
        ?.find((c) => c.id === channelId),
  });
}

export function useBrowseChannels(q: string, enabled = true) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: chatKeys.browse(orgId, q),
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<{ data: Channel[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }>(
        channelsPath(orgId, 'browse'),
        { q: q || undefined, cursor: pageParam ?? undefined, limit: PAGE_SIZE },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function useChannelMembers(channelId: string, enabled = true) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: chatKeys.members(orgId, channelId),
    enabled,
    queryFn: ({ pageParam }) =>
      http.get<{ data: ChannelMember[]; pageInfo: { nextCursor: string | null } }>(
        channelsPath(orgId, channelId, 'members'),
        { cursor: pageParam ?? undefined, limit: 100 },
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function usePins(channelId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: chatKeys.pins(orgId, channelId),
    enabled,
    queryFn: () =>
      http.get<{ data: Message[] }>(channelsPath(orgId, channelId, 'pins')).then((r) => r.data),
  });
}

/** Write a channel everywhere it is cached (list + detail). */
function patchChannel(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  fn: (c: Channel) => Channel,
): void {
  qc.setQueryData<Channel[]>(chatKeys.channels(orgId), (list) =>
    list?.map((c) => (c.id === channelId ? fn(c) : c)),
  );
  qc.setQueryData<Channel>(chatKeys.channel(orgId, channelId), (c) => (c ? fn(c) : c));
}

/** Put a channel returned by a mutation into the caches (adds it to my list when I'm in it). */
export function storeChannel(qc: QueryClient, orgId: string, channel: Channel): void {
  qc.setQueryData(chatKeys.channel(orgId, channel.id), channel);
  qc.setQueryData<Channel[]>(chatKeys.channels(orgId), (list) => {
    if (!list) return list;
    const rest = list.filter((c) => c.id !== channel.id);
    return channel.membership ? [channel, ...rest] : rest;
  });
}

export interface CreateChannelInput {
  type: 'public' | 'private';
  name: string;
  topic?: string | null;
  description?: string | null;
  memberIds?: string[];
}

export const chatApi = {
  create: (orgId: string, body: CreateChannelInput) =>
    http.post<{ data: Channel }>(channelsPath(orgId), body).then((r) => r.data),
  openDirect: (orgId: string, userIds: string[]) =>
    http.post<{ data: Channel; created: boolean }>(channelsPath(orgId, 'direct'), { userIds }),
  update: (
    orgId: string,
    channelId: string,
    body: { name?: string | null; topic?: string | null; description?: string | null },
  ) => http.patch<{ data: Channel }>(channelsPath(orgId, channelId), body).then((r) => r.data),
  join: (orgId: string, channelId: string) =>
    http.post<{ data: Channel }>(channelsPath(orgId, channelId, 'join')).then((r) => r.data),
  leave: (orgId: string, channelId: string) =>
    http.post<void>(channelsPath(orgId, channelId, 'leave')),
  archive: (orgId: string, channelId: string, archived: boolean) =>
    http
      .post<{ data: Channel }>(channelsPath(orgId, channelId, archived ? 'archive' : 'unarchive'))
      .then((r) => r.data),
  mute: (orgId: string, channelId: string, muted: boolean) =>
    http
      .put<{ data: Channel }>(channelsPath(orgId, channelId, 'mute'), { muted })
      .then((r) => r.data),
  addMembers: (orgId: string, channelId: string, userIds: string[]) =>
    http
      .post<{ data: ChannelMember[] }>(channelsPath(orgId, channelId, 'members'), { userIds })
      .then((r) => r.data),
  removeMember: (orgId: string, channelId: string, userId: string) =>
    http.delete(channelsPath(orgId, channelId, 'members', userId)),
  markRead: (orgId: string, channelId: string, seq?: number) =>
    http
      .post<{ data: ReadState }>(
        channelsPath(orgId, channelId, 'read'),
        seq === undefined ? {} : { seq },
      )
      .then((r) => r.data),
  markAllRead: (orgId: string) =>
    http
      .post<{ data: { channelIds: string[] } }>(channelsPath(orgId, 'read-all'))
      .then((r) => r.data),
  edit: (orgId: string, channelId: string, messageId: string, body: string) =>
    http
      .patch<{ data: Message }>(messagesPath(orgId, channelId, messageId), { body })
      .then((r) => r.data),
  remove: (orgId: string, channelId: string, messageId: string) =>
    http.delete(messagesPath(orgId, channelId, messageId)),
  pin: (orgId: string, channelId: string, messageId: string, pinned: boolean) => {
    const path = messagesPath(orgId, channelId, messageId, 'pin');
    return (
      pinned ? http.post<{ data: Message }>(path) : http.delete<{ data: Message }>(path)
    ).then((r) => r.data);
  },
  react: (orgId: string, channelId: string, messageId: string, emoji: string, on: boolean) =>
    (on
      ? http.post<{ data: chatContract.ReactionSummary[] }>(
          messagesPath(orgId, channelId, messageId, 'reactions'),
          { emoji },
        )
      : http.delete<{ data: chatContract.ReactionSummary[] }>(
          messagesPath(orgId, channelId, messageId, 'reactions', emoji),
        )
    ).then((r) => r.data),
  getMessage: (orgId: string, channelId: string, messageId: string) =>
    http.get<{ data: Message }>(messagesPath(orgId, channelId, messageId)).then((r) => r.data),
  searchChannel: (orgId: string, channelId: string, q: string) =>
    http.get<{ data: Message[] }>(messagesPath(orgId, channelId, 'search'), { q, limit: 20 }),
  searchAll: (orgId: string, q: string) =>
    http.get<{ data: searchContract.SearchHit[] }>(orgPath(orgId, 'search'), {
      q,
      types: 'message',
      limit: 20,
    }),
};

// ------------------------------------------------------------------------------- messages

function fetchMessagePage(
  orgId: string,
  channelId: string,
  query: { before?: number; after?: number; around?: number; limit?: number },
): Promise<MessagePage> {
  return http.get<MessagePage>(messagesPath(orgId, channelId), {
    ...query,
    limit: query.limit ?? PAGE_SIZE,
  });
}

const optimisticOnly = (items: readonly ChatMessage[]) => items.filter(isOptimistic);

/**
 * Load / refresh a history window. With cached data at the present this is a seq-based
 * catch-up (`after` = last seen seq) plus a refresh of the latest page (edits, reactions and
 * deletions missed while offline). Results are merged into the *current* cache value so
 * realtime events applied while the request was in flight are never lost.
 */
async function loadWindow(
  qc: QueryClient,
  orgId: string,
  channelId: string,
): Promise<MessageWindow> {
  const key = chatKeys.messages(orgId, channelId);
  const before = qc.getQueryData<MessageWindow>(key);
  const lastSeq = before ? lastConfirmedSeq(before.items) : 0;
  if (before && lastSeq > 0 && !before.hasNewer) {
    const [gap, latest] = await Promise.all([
      fetchMessagePage(orgId, channelId, { after: lastSeq, limit: 100 }),
      fetchMessagePage(orgId, channelId, { limit: PAGE_SIZE }),
    ]);
    const current = qc.getQueryData<MessageWindow>(key) ?? before;
    if (gap.pageInfo.hasNewer) {
      // Too far behind to stitch: restart from the present.
      return {
        items: mergeMessages(optimisticOnly(current.items), latest.data),
        hasOlder: latest.pageInfo.hasOlder,
        hasNewer: false,
      };
    }
    return {
      ...current,
      items: mergeMessages(current.items, [...gap.data, ...latest.data]),
      hasNewer: false,
    };
  }
  if (before && before.hasNewer) return before; // a jumped-to window is refreshed by paging
  const page = await fetchMessagePage(orgId, channelId, {});
  const current = qc.getQueryData<MessageWindow>(key);
  return {
    items: mergeMessages(current?.items ?? [], page.data),
    hasOlder: page.pageInfo.hasOlder,
    hasNewer: false,
  };
}

export function useMessageWindow(channelId: string, enabled = true) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: chatKeys.messages(orgId, channelId),
    queryFn: () => loadWindow(qc, orgId, channelId),
    enabled,
    staleTime: 15_000,
  });
}

/** Imperative history paging for a channel (older, newer, jump to message, jump to present). */
export function useHistoryPaging(channelId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const key = chatKeys.messages(orgId, channelId);

  const loadOlder = useCallback(async () => {
    const win = qc.getQueryData<MessageWindow>(key);
    const first = win?.items.find((m) => !isOptimistic(m));
    if (!win || !first || !win.hasOlder) return;
    const page = await fetchMessagePage(orgId, channelId, { before: first.seq });
    qc.setQueryData<MessageWindow>(key, (cur) =>
      mergeOlder(cur ?? EMPTY_WINDOW, { data: page.data, hasOlder: page.pageInfo.hasOlder }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is derived from orgId/channelId
  }, [qc, orgId, channelId]);

  const loadNewer = useCallback(async () => {
    const win = qc.getQueryData<MessageWindow>(key);
    if (!win || !win.hasNewer) return;
    const page = await fetchMessagePage(orgId, channelId, {
      after: lastConfirmedSeq(win.items),
      limit: PAGE_SIZE,
    });
    qc.setQueryData<MessageWindow>(key, (cur) =>
      mergeNewer(cur ?? EMPTY_WINDOW, { data: page.data, hasNewer: page.pageInfo.hasNewer }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is derived from orgId/channelId
  }, [qc, orgId, channelId]);

  /** Replace the window with the page around `seq` (deep links, search results). */
  const jumpTo = useCallback(
    async (seq: number) => {
      const page = await fetchMessagePage(orgId, channelId, { around: seq });
      qc.setQueryData<MessageWindow>(key, (cur) => ({
        items: mergeMessages(optimisticOnly(cur?.items ?? []), page.data),
        hasOlder: page.pageInfo.hasOlder,
        hasNewer: page.pageInfo.hasNewer,
      }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is derived from orgId/channelId
    [qc, orgId, channelId],
  );

  const jumpToPresent = useCallback(async () => {
    const page = await fetchMessagePage(orgId, channelId, {});
    qc.setQueryData<MessageWindow>(key, (cur) => ({
      items: mergeMessages(optimisticOnly(cur?.items ?? []), page.data),
      hasOlder: page.pageInfo.hasOlder,
      hasNewer: false,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is derived from orgId/channelId
  }, [qc, orgId, channelId]);

  return useMemo(
    () => ({ loadOlder, loadNewer, jumpTo, jumpToPresent }),
    [loadOlder, loadNewer, jumpTo, jumpToPresent],
  );
}

// -------------------------------------------------------------------------------- threads

async function loadThread(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  rootId: string,
): Promise<ThreadData> {
  const key = chatKeys.thread(orgId, channelId, rootId);
  const [root, first] = await Promise.all([
    chatApi.getMessage(orgId, channelId, rootId),
    http.get<{ data: Message[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }>(
      messagesPath(orgId, channelId, rootId, 'replies'),
      { limit: 100 },
    ),
  ]);
  let replies = first.data;
  let pageInfo = first.pageInfo;
  for (let i = 0; i < 4 && pageInfo.hasMore && pageInfo.nextCursor; i++) {
    const next = await http.get<{
      data: Message[];
      pageInfo: { nextCursor: string | null; hasMore: boolean };
    }>(messagesPath(orgId, channelId, rootId, 'replies'), {
      limit: 100,
      after: pageInfo.nextCursor,
    });
    replies = [...replies, ...next.data];
    pageInfo = next.pageInfo;
  }
  const current = qc.getQueryData<ThreadData>(key);
  const merged = threadMergeReplies(
    {
      root: current?.root ? { ...root, clientId: current.root.clientId } : root,
      replies: current?.replies ?? [],
      hasMore: pageInfo.hasMore,
      nextCursor: pageInfo.nextCursor,
    },
    replies,
  );
  return merged;
}

export function useThread(channelId: string, rootId: string | null) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: chatKeys.thread(orgId, channelId, rootId ?? 'none'),
    enabled: !!rootId,
    queryFn: () => loadThread(qc, orgId, channelId, rootId!),
  });
}

// ------------------------------------------------------------------- realtime application

/**
 * Per-QueryClient bookkeeping that makes event application idempotent: events are applied once
 * (by event id) even when several components subscribe to the same room, and a thread reply is
 * counted on its root exactly once whether the POST response or the echo arrives first.
 */
class ChatSync {
  private readonly seenEvents = new Set<string>();
  private readonly counted = new Set<string>();
  private readonly uncounted = new Set<string>();

  firstTime(eventId: string): boolean {
    if (this.seenEvents.has(eventId)) return false;
    this.seenEvents.add(eventId);
    if (this.seenEvents.size > 2000) {
      const oldest = this.seenEvents.values().next().value;
      if (oldest !== undefined) this.seenEvents.delete(oldest);
    }
    return true;
  }

  countReply(replyId: string): boolean {
    if (this.counted.has(replyId)) return false;
    this.counted.add(replyId);
    return true;
  }

  uncountReply(replyId: string): boolean {
    if (this.uncounted.has(replyId)) return false;
    this.uncounted.add(replyId);
    return true;
  }
}

const syncs = new WeakMap<QueryClient, ChatSync>();
function syncOf(qc: QueryClient): ChatSync {
  let s = syncs.get(qc);
  if (!s) {
    s = new ChatSync();
    syncs.set(qc, s);
  }
  return s;
}

/** Apply a message-level event to the window and every cached thread of the channel. */
function applyMessageEvent(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  event: MessageEvent,
  myUserId: string,
): void {
  qc.setQueryData<MessageWindow>(chatKeys.messages(orgId, channelId), (win) =>
    win ? windowApplyEvent(win, event, myUserId) : win,
  );
  for (const [key, thread] of qc.getQueriesData<ThreadData>({
    queryKey: chatKeys.threads(orgId, channelId),
  })) {
    if (!thread) continue;
    const next = threadApplyEvent(thread, event, myUserId);
    if (next !== thread) qc.setQueryData(key, next);
  }
}

function countReply(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  rootId: string,
  delta: 1 | -1,
  at: string,
  myUserId: string,
): void {
  applyMessageEvent(qc, orgId, channelId, { type: 'reply.counted', rootId, delta, at }, myUserId);
}

/** A message was posted (POST response or `message.created` echo). */
function onMessageCreated(qc: QueryClient, orgId: string, message: Message, myUserId: string) {
  const sync = syncOf(qc);
  applyMessageEvent(
    qc,
    orgId,
    message.channelId,
    { type: 'message.created', data: message },
    myUserId,
  );
  if (message.threadRootId && sync.countReply(message.id)) {
    countReply(qc, orgId, message.channelId, message.threadRootId, 1, message.createdAt, myUserId);
  }
  patchChannel(qc, orgId, message.channelId, (c) =>
    applyIncomingMessage(c, message, myUserId, isViewing(message.channelId)),
  );
}

/**
 * Apply a realtime event from a `channel:` or `user:` room to the chat caches. Safe to call
 * from several subscribers for the same event.
 */
export function applyChatEvent(
  qc: QueryClient,
  orgId: string,
  myUserId: string,
  event: RealtimeEvent,
  room: string,
): void {
  if (event.orgId !== orgId || !syncOf(qc).firstTime(event.id)) return;
  const at = event.ts ?? new Date().toISOString();
  const data = event.data as Record<string, unknown>;
  const channelId = typeof data.channelId === 'string' ? data.channelId : null;
  switch (event.type) {
    case 'message.created': {
      const message = event.data as Message;
      if (message.authorId) typingStore.stopped(room, message.authorId);
      onMessageCreated(qc, orgId, message, myUserId);
      return;
    }
    case 'message.updated':
      applyMessageEvent(
        qc,
        orgId,
        channelId!,
        { type: 'message.updated', data: event.data as never },
        myUserId,
      );
      void qc.invalidateQueries({ queryKey: chatKeys.pins(orgId, channelId!) });
      return;
    case 'message.deleted': {
      const d = event.data as { id: string; threadRootId: string | null };
      applyMessageEvent(
        qc,
        orgId,
        channelId!,
        { type: 'message.deleted', data: event.data as never, at },
        myUserId,
      );
      if (d.threadRootId && syncOf(qc).uncountReply(d.id)) {
        countReply(qc, orgId, channelId!, d.threadRootId, -1, at, myUserId);
      }
      void qc.invalidateQueries({ queryKey: chatKeys.pins(orgId, channelId!) });
      return;
    }
    case 'message.reaction_added':
    case 'message.reaction_removed':
      applyMessageEvent(
        qc,
        orgId,
        channelId!,
        { type: event.type, data: event.data as never },
        myUserId,
      );
      return;
    case 'message.pinned':
    case 'message.unpinned':
      applyMessageEvent(
        qc,
        orgId,
        channelId!,
        { type: event.type, data: event.data as never, at },
        myUserId,
      );
      void qc.invalidateQueries({ queryKey: chatKeys.pins(orgId, channelId!) });
      return;
    case 'channel.updated': {
      const { channelId: id, ...patch } = event.data as { channelId: string } & Partial<Channel>;
      patchChannel(qc, orgId, id, (c) => ({ ...c, ...patch }));
      return;
    }
    case 'channel.archived':
    case 'channel.unarchived':
      patchChannel(qc, orgId, channelId!, (c) => ({
        ...c,
        archivedAt: event.type === 'channel.archived' ? at : null,
      }));
      void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channelId!) });
      void qc.invalidateQueries({ queryKey: chatKeys.channels(orgId) });
      return;
    case 'channel.member_joined':
    case 'channel.member_left':
    case 'channel.member_added':
    case 'channel.member_removed': {
      const ids = Array.isArray(data.userIds) ? (data.userIds as string[]) : [String(data.userId)];
      void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channelId!) });
      if (ids.includes(myUserId)) {
        void qc.invalidateQueries({ queryKey: chatKeys.channels(orgId) });
        void qc.invalidateQueries({ queryKey: ['org', orgId, 'chat', 'browse'] });
      }
      return;
    }
    case 'channel.member_updated':
      if (typeof data.muted === 'boolean' && data.userId === myUserId) {
        patchChannel(qc, orgId, channelId!, (c) =>
          c.membership
            ? { ...c, membership: { ...c.membership, muted: data.muted as boolean } }
            : c,
        );
      } else {
        void qc.invalidateQueries({ queryKey: chatKeys.members(orgId, channelId!) });
        if (data.userId === myUserId)
          void qc.invalidateQueries({ queryKey: chatKeys.channel(orgId, channelId!) });
      }
      return;
    case 'channel.read':
      if (data.all === true && Array.isArray(data.channelIds)) {
        for (const id of data.channelIds as string[]) patchChannel(qc, orgId, id, markChannelRead);
      } else if (channelId) {
        patchChannel(qc, orgId, channelId, (c) => applyReadState(c, event.data as ReadState));
      }
      return;
    case 'channel.created':
      void qc.invalidateQueries({ queryKey: chatKeys.channels(orgId) });
      return;
    default:
      return;
  }
}

// ------------------------------------------------------------------------------ mutations

let localOrder = 0;
const newClientId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export interface SendInput {
  channelId: string;
  body: string;
  threadRootId?: string | null;
  attachments?: MessageAttachment[];
  mentionedUserIds?: string[];
}

function cacheKeyFor(orgId: string, channelId: string, threadRootId: string | null | undefined) {
  return threadRootId
    ? chatKeys.thread(orgId, channelId, threadRootId)
    : chatKeys.messages(orgId, channelId);
}

function updateList(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  threadRootId: string | null | undefined,
  fn: (items: ChatMessage[]) => ChatMessage[],
): void {
  if (threadRootId) {
    qc.setQueryData<ThreadData>(cacheKeyFor(orgId, channelId, threadRootId), (t) =>
      t ? { ...t, replies: fn(t.replies) } : t,
    );
  } else {
    qc.setQueryData<MessageWindow>(chatKeys.messages(orgId, channelId), (w) =>
      w ? { ...w, items: fn(w.items) } : { ...EMPTY_WINDOW, items: fn([]) },
    );
  }
}

/**
 * Optimistic send: the message appears immediately as pending, is confirmed by the POST
 * response or by its realtime echo (whichever comes first), and turns into "failed" with
 * retry / discard actions when the POST fails.
 */
export function useSendMessage() {
  const orgId = useOrgId();
  const qc = useQueryClient();

  const post = useCallback(
    async (myUserId: string, pending: ChatMessage) => {
      const { channelId, threadRootId, clientId } = pending;
      try {
        const res = await http.post<{ data: Message }>(messagesPath(orgId, channelId), {
          body: pending.body,
          threadRootId: threadRootId ?? undefined,
          attachmentIds: pending.attachmentIds ?? [],
        });
        updateList(qc, orgId, channelId, threadRootId, (items) =>
          confirmSent(items, clientId!, res.data),
        );
        onMessageCreated(qc, orgId, res.data, myUserId);
        return res.data;
      } catch (err) {
        updateList(qc, orgId, channelId, threadRootId, (items) =>
          setStatus(items, clientId!, 'failed'),
        );
        throw err;
      }
    },
    [qc, orgId],
  );

  const send = useCallback(
    (author: UserSummary, input: SendInput & { attachmentIds?: string[] }) => {
      const pending = createPendingMessage({
        clientId: newClientId(),
        channelId: input.channelId,
        author,
        body: input.body,
        threadRootId: input.threadRootId,
        attachments: input.attachments,
        attachmentIds: input.attachmentIds,
        mentionedUserIds: input.mentionedUserIds,
        now: new Date(),
        localOrder: ++localOrder,
      });
      updateList(qc, orgId, input.channelId, input.threadRootId, (items) =>
        appendPending(items, pending),
      );
      return post(author.id, pending);
    },
    [qc, orgId, post],
  );

  const retry = useCallback(
    (myUserId: string, message: ChatMessage) => {
      updateList(qc, orgId, message.channelId, message.threadRootId, (items) =>
        setStatus(items, message.clientId!, 'pending'),
      );
      return post(myUserId, { ...message, status: 'pending' });
    },
    [qc, orgId, post],
  );

  const discard = useCallback(
    (message: ChatMessage) =>
      updateList(qc, orgId, message.channelId, message.threadRootId, (items) =>
        removeOptimistic(items, message.clientId!),
      ),
    [qc, orgId],
  );

  return useMemo(() => ({ send, retry, discard }), [send, retry, discard]);
}

/** Patch one message wherever it is cached (window + threads of its channel). */
function patchCachedMessage(
  qc: QueryClient,
  orgId: string,
  channelId: string,
  messageId: string,
  fn: (m: ChatMessage) => ChatMessage,
): void {
  qc.setQueryData<MessageWindow>(chatKeys.messages(orgId, channelId), (w) =>
    w ? { ...w, items: patchMessage(w.items, messageId, fn) } : w,
  );
  for (const [key, thread] of qc.getQueriesData<ThreadData>({
    queryKey: chatKeys.threads(orgId, channelId),
  })) {
    if (!thread) continue;
    const replies = patchMessage(thread.replies, messageId, fn);
    const root = thread.root?.id === messageId ? fn(thread.root) : thread.root;
    if (replies !== thread.replies || root !== thread.root)
      qc.setQueryData(key, { ...thread, replies, root });
  }
}

/** Snapshot of a message's cached copies, for optimistic rollback. */
function findCached(qc: QueryClient, orgId: string, channelId: string, messageId: string) {
  const win = qc.getQueryData<MessageWindow>(chatKeys.messages(orgId, channelId));
  const fromWindow = win?.items.find((m) => m.id === messageId);
  if (fromWindow) return fromWindow;
  for (const [, thread] of qc.getQueriesData<ThreadData>({
    queryKey: chatKeys.threads(orgId, channelId),
  })) {
    if (thread?.root?.id === messageId) return thread.root;
    const r = thread?.replies.find((m) => m.id === messageId);
    if (r) return r;
  }
  return undefined;
}

/** Optimistic message actions with rollback on error. */
export function useMessageActions() {
  const orgId = useOrgId();
  const qc = useQueryClient();

  const withRollback = useCallback(
    async <T>(
      channelId: string,
      messageId: string,
      optimistic: (m: ChatMessage) => ChatMessage,
      request: () => Promise<T>,
      onSuccess?: (result: T) => (m: ChatMessage) => ChatMessage,
    ): Promise<T> => {
      const before = findCached(qc, orgId, channelId, messageId);
      patchCachedMessage(qc, orgId, channelId, messageId, optimistic);
      try {
        const result = await request();
        if (onSuccess) patchCachedMessage(qc, orgId, channelId, messageId, onSuccess(result));
        return result;
      } catch (err) {
        if (before) patchCachedMessage(qc, orgId, channelId, messageId, () => before);
        throw err;
      }
    },
    [qc, orgId],
  );

  const toggleReaction = useCallback(
    (myUserId: string, message: Message, emoji: string, on: boolean) =>
      withRollback(
        message.channelId,
        message.id,
        (m) => ({ ...m, reactions: toggleMyReaction(m.reactions, emoji, myUserId, on) }),
        () => chatApi.react(orgId, message.channelId, message.id, emoji, on),
        (reactions) => (m) => ({ ...m, reactions }),
      ),
    [orgId, withRollback],
  );

  const edit = useCallback(
    (message: Message, body: string) =>
      withRollback(
        message.channelId,
        message.id,
        (m) => ({ ...m, body, editedAt: new Date().toISOString() }),
        () => chatApi.edit(orgId, message.channelId, message.id, body),
        (fresh) => (m) => ({ ...fresh, clientId: m.clientId }),
      ),
    [orgId, withRollback],
  );

  const remove = useCallback(
    async (message: Message) => {
      await chatApi.remove(orgId, message.channelId, message.id);
      // The echo applies the tombstone too; applying it here keeps a slow socket from lagging.
      patchCachedMessage(qc, orgId, message.channelId, message.id, (m) => ({
        ...m,
        body: null,
        deletedAt: m.deletedAt ?? new Date().toISOString(),
        reactions: [],
        attachments: [],
        pinnedAt: null,
        pinnedById: null,
      }));
      if (message.threadRootId && syncOf(qc).uncountReply(message.id)) {
        countReply(
          qc,
          orgId,
          message.channelId,
          message.threadRootId,
          -1,
          new Date().toISOString(),
          '',
        );
      }
      void qc.invalidateQueries({ queryKey: chatKeys.pins(orgId, message.channelId) });
    },
    [qc, orgId],
  );

  const pin = useCallback(
    async (message: Message, pinned: boolean) => {
      const result = await withRollback(
        message.channelId,
        message.id,
        (m) => ({ ...m, pinnedAt: pinned ? new Date().toISOString() : null }),
        () => chatApi.pin(orgId, message.channelId, message.id, pinned),
        (fresh) => (m) => ({ ...m, pinnedAt: fresh.pinnedAt, pinnedById: fresh.pinnedById }),
      );
      void qc.invalidateQueries({ queryKey: chatKeys.pins(orgId, message.channelId) });
      return result;
    },
    [qc, orgId, withRollback],
  );

  return useMemo(
    () => ({ toggleReaction, edit, remove, pin }),
    [toggleReaction, edit, remove, pin],
  );
}

/** Advance my read marker; the response updates the counters everywhere. */
export function useMarkRead() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useCallback(
    async (channelId: string, seq?: number) => {
      const state = await chatApi.markRead(orgId, channelId, seq);
      patchChannel(qc, orgId, channelId, (c) => applyReadState(c, state));
      return state;
    },
    [qc, orgId],
  );
}
