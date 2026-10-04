'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import type { UserSummary } from '@nexus/shared/contracts';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/misc';
import { PageSpinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import type { Attachment } from '@/lib/api/attachments';
import { ApiError } from '@/lib/api/client';
import {
  chatApi,
  storeChannel,
  useChannel,
  useHistoryPaging,
  useMarkRead,
  useMessageActions,
  useMessageWindow,
  useSendMessage,
} from '@/lib/api/chat';
import { useMemberMap } from '@/lib/api/org-data';
import { useAuth } from '@/lib/auth/auth-provider';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useChannelRoom } from './chat-realtime';
import { ChannelDetailsDialog, type DetailsTab } from './channel-details-dialog';
import { ChannelHeader } from './channel-header';
import { Composer } from './composer';
import { bodyPreview, mentionedIds } from './logic/body';
import { channelCtx, channelDisplayName, isDirect, otherParticipants } from './logic/channels';
import { isOptimistic, lastConfirmedSeq, messageKey, type ChatMessage } from './logic/messages';
import { buildRows, countUnread, dayKeyIn, unreadMarkerSeq } from './logic/rows';
import { MessageItem } from './message-item';
import { MessageList, type MessageListHandle } from './message-list';
import { SearchDialog } from './search-dialog';
import { rememberChannel } from './storage';
import { setActiveView } from './stores';
import { ThreadPanel } from './thread-panel';
import { TypingIndicator } from './typing-indicator';
import { ChatViewProvider, type ChatViewValue } from './view-context';

/** The tab is visible and focused (reading is plausible). */
function usePageActive(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('focus', cb);
      window.addEventListener('blur', cb);
      document.addEventListener('visibilitychange', cb);
      return () => {
        window.removeEventListener('focus', cb);
        window.removeEventListener('blur', cb);
        document.removeEventListener('visibilitychange', cb);
      };
    },
    () => document.visibilityState === 'visible' && document.hasFocus(),
    () => false,
  );
}

const MARK_READ_DELAY_MS = 800;

/** A conversation: header, live history, typing indicator, composer and thread panel. */
export function ChannelScreen({ channelId }: { channelId: string }) {
  const { t, timeZone } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const { user } = useAuth();
  const me: UserSummary = useMemo(
    () => ({ id: user?.id ?? '', name: user?.name ?? '', avatarUrl: user?.avatarUrl ?? null }),
    [user?.id, user?.name, user?.avatarUrl],
  );
  const threadId = params.get('thread');
  const messageParam = params.get('message');

  const channelQ = useChannel(channelId);
  const channel = channelQ.data;
  const room = formatRoom('channel', channelId);
  useChannelRoom(channelId, me.id);
  const win = useMessageWindow(channelId, !!channel);
  const paging = useHistoryPaging(channelId);
  const { send, retry, discard } = useSendMessage();
  const messageActions = useMessageActions();
  const markRead = useMarkRead();
  const memberMap = useMemberMap();
  const listRef = useRef<MessageListHandle>(null);
  const pageActive = usePageActive();

  const resolveName = useCallback(
    (id: string): string | null =>
      memberMap.get(id)?.name ?? channel?.participants?.find((p) => p.id === id)?.name ?? null,
    [memberMap, channel?.participants],
  );

  useEffect(() => {
    if (channel) rememberChannel(orgId, channelId);
  }, [channel, orgId, channelId]);

  // A malformed id (400) is just as "not found" as an unknown or inaccessible one (404).
  const notFound =
    channelQ.error instanceof ApiError &&
    (channelQ.error.status === 404 || channelQ.error.status === 400);
  useEffect(() => {
    if (notFound) rememberChannel(orgId, null);
  }, [notFound, orgId]);

  // ---------------------------------------------------------------- unread marker & rows
  const [markerSeq, setMarkerSeq] = useState<number | null | undefined>(undefined);
  if (markerSeq === undefined && channel) setMarkerSeq(channel.membership?.lastReadSeq ?? null);
  const items = useMemo(() => win.data?.items ?? [], [win.data?.items]);
  const hasOlder = win.data?.hasOlder ?? false;
  const hasNewer = win.data?.hasNewer ?? false;
  const dayKey = useMemo(() => dayKeyIn(timeZone), [timeZone]);
  const unreadAfter = markerSeq == null ? null : unreadMarkerSeq(items, markerSeq, me.id);
  const rows = useMemo(
    () => buildRows(items, { dayKey, unreadAfterSeq: unreadAfter, myUserId: me.id }),
    [items, dayKey, unreadAfter, me.id],
  );
  const markerIndex = rows.findIndex((r) => r.unreadBreak);
  const unreadTotal = countUnread(items, unreadAfter, me.id);

  // ------------------------------------------------------------- scroll state & reading
  const [atBottom, setAtBottom] = useState(true);
  const atPresent = atBottom && !hasNewer;
  const lastSeq = lastConfirmedSeq(items);
  const [seenSeq, setSeenSeq] = useState<number | null>(null);
  if (atPresent && seenSeq !== lastSeq) setSeenSeq(lastSeq);
  const newCount = atPresent ? 0 : countUnread(items, seenSeq ?? lastSeq, me.id);
  const [markerAbove, setMarkerAbove] = useState(false);

  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadingNewer, setLoadingNewer] = useState(false);
  const inflight = useRef({ older: false, newer: false });
  const loadPage = useCallback(
    (dir: 'older' | 'newer') => {
      if (inflight.current[dir]) return;
      inflight.current[dir] = true;
      const set = dir === 'older' ? setLoadingOlder : setLoadingNewer;
      set(true);
      (dir === 'older' ? paging.loadOlder() : paging.loadNewer())
        .catch(() => toast.error(t('chat.loadFailed')))
        .finally(() => {
          inflight.current[dir] = false;
          set(false);
        });
    },
    [paging, t],
  );

  useEffect(() => {
    setActiveView({ channelId, atPresent: atPresent && pageActive });
    return () => setActiveView(null);
  }, [channelId, atPresent, pageActive]);

  const lastReadSeq = channel?.membership?.lastReadSeq ?? null;
  useEffect(() => {
    if (lastReadSeq === null || !atPresent || !pageActive || lastSeq <= lastReadSeq) return;
    const timer = setTimeout(() => {
      markRead(channelId, lastSeq).catch(() => undefined);
    }, MARK_READ_DELAY_MS);
    return () => clearTimeout(timer);
  }, [lastReadSeq, atPresent, pageActive, lastSeq, channelId, markRead]);

  // ------------------------------------------------------------ polite announcements
  const announcedSeq = useRef<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (!win.data) return;
    if (announcedSeq.current === null) {
      announcedSeq.current = lastSeq;
      return;
    }
    const fresh = items.filter(
      (m) =>
        !isOptimistic(m) && m.seq > announcedSeq.current! && m.authorId !== me.id && !m.deletedAt,
    );
    announcedSeq.current = Math.max(announcedSeq.current, lastSeq);
    const latest = fresh.at(-1);
    if (latest) {
      setAnnouncement(
        t('chat.messages.announce', {
          name: latest.author?.name ?? t('chat.unknownUser'),
          text: bodyPreview(latest.body ?? '', resolveName, 120),
        }),
      );
    }
  }, [items, lastSeq, win.data, me.id, t, resolveName]);

  // ---------------------------------------------------------------- deep links (?message)
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const scrollTarget = useRef<string | null>(null);
  const windowLoaded = !!win.data;
  useEffect(() => {
    if (!messageParam || threadId || !windowLoaded) return;
    let cancelled = false;
    void (async () => {
      const cached = qc
        .getQueryData<{ items: ChatMessage[] }>(['org', orgId, 'chat', 'messages', channelId])
        ?.items.find((m) => m.id === messageParam);
      if (!cached) {
        const msg = await chatApi.getMessage(orgId, channelId, messageParam).catch(() => null);
        if (cancelled || !msg) return;
        if (msg.threadRootId) {
          router.replace(
            orgUrl(
              org.slug,
              orgRoutes.channel(channelId, { threadId: msg.threadRootId, messageId: msg.id }),
            ),
            { scroll: false },
          );
          return;
        }
        await paging.jumpTo(msg.seq).catch(() => undefined);
      }
      if (cancelled) return;
      scrollTarget.current = messageParam;
      setHighlightId(messageParam);
    })();
    return () => {
      cancelled = true;
    };
  }, [messageParam, threadId, windowLoaded, orgId, channelId, org.slug, paging, qc, router]);

  useEffect(() => {
    const target = scrollTarget.current;
    const m = target ? items.find((x) => x.id === target) : undefined;
    if (!m) return;
    scrollTarget.current = null;
    const key = messageKey(m);
    requestAnimationFrame(() => listRef.current?.scrollToKey(key, 'center'));
  }, [items, highlightId]);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 4000);
    return () => clearTimeout(timer);
  }, [highlightId]);

  // ---------------------------------------------------------------------- actions
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [composerFocus, setComposerFocus] = useState(0);
  const [details, setDetails] = useState<DetailsTab | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const fail = useCallback(
    (err: unknown) => toast.error(err instanceof ApiError ? err.message : t('chat.actions.failed')),
    [t],
  );

  const ctx = channel ? channelCtx(channel, me.id) : null;
  const permissions = useMemo(
    () => ({
      canPost: !!ctx && can('create', { kind: 'message', channel: ctx, isAuthor: true }),
      canModerate: !!ctx && can('delete', { kind: 'message', channel: ctx, isAuthor: false }),
      canPin: !!ctx && can('administer', { kind: 'message', channel: ctx, isAuthor: false }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ctx is derived from channel
    [channel, me.id, can],
  );

  const threadHref = useCallback(
    (rootId: string | null, messageId?: string) =>
      orgUrl(org.slug, orgRoutes.channel(channelId, { threadId: rootId ?? undefined, messageId })),
    [org.slug, channelId],
  );

  const doSend = useCallback(
    async (input: { body: string; attachments: Attachment[]; threadRootId?: string | null }) => {
      if (!input.threadRootId) {
        if (hasNewer) await paging.jumpToPresent().catch(() => undefined);
        setMarkerSeq(null);
        requestAnimationFrame(() => listRef.current?.scrollToEnd());
      }
      send(me, {
        channelId,
        body: input.body,
        threadRootId: input.threadRootId ?? null,
        attachments: input.attachments.map((a) => ({
          id: a.id,
          filename: a.filename,
          contentType: a.contentType,
          sizeBytes: a.sizeBytes,
        })),
        attachmentIds: input.attachments.map((a) => a.id),
        mentionedUserIds: mentionedIds(input.body),
      }).catch(() => toast.error(t('chat.messages.sendFailed')));
    },
    [hasNewer, paging, send, me, channelId, t],
  );

  const actions = useMemo<ChatViewValue['actions']>(
    () => ({
      react: (m, emoji, on) => {
        messageActions.toggleReaction(me.id, m, emoji, on).catch(fail);
      },
      reply: (m) => router.push(threadHref(m.id), { scroll: false }),
      startEdit: (m) => setEditingId(m.id),
      cancelEdit: () => {
        setEditingId(null);
        setComposerFocus((n) => n + 1);
      },
      saveEdit: (m, body) => {
        setEditingId(null);
        setComposerFocus((n) => n + 1);
        messageActions.edit(m, body).catch(fail);
      },
      requestDelete: (m) => setDeleting(m),
      togglePin: (m) => {
        messageActions
          .pin(m, !m.pinnedAt)
          .then(() =>
            toast.success(m.pinnedAt ? t('chat.actions.unpinned') : t('chat.actions.pinned')),
          )
          .catch(fail);
      },
      copyLink: (m) => {
        const href = `${window.location.origin}${
          m.threadRootId
            ? threadHref(m.threadRootId, m.id)
            : orgUrl(org.slug, orgRoutes.channel(channelId, { messageId: m.id }))
        }`;
        navigator.clipboard
          .writeText(href)
          .then(() => toast.success(t('chat.actions.linkCopied')))
          .catch(() => toast.error(t('chat.actions.failed')));
      },
      retry: (m) => {
        retry(me.id, m).catch(() => toast.error(t('chat.messages.sendFailed')));
      },
      discard: (m) => discard(m),
    }),
    [
      messageActions,
      me.id,
      fail,
      router,
      threadHref,
      t,
      org.slug,
      channelId,
      retry,
      discard,
      setEditingId,
      setComposerFocus,
      setDeleting,
    ],
  );

  const view = useMemo<ChatViewValue | null>(
    () =>
      channel
        ? {
            orgId,
            orgSlug: org.slug,
            me,
            channel,
            resolveName,
            permissions,
            actions,
            editingId,
            highlightId,
          }
        : null,
    [channel, orgId, org.slug, me, resolveName, permissions, actions, editingId, highlightId],
  );

  const onRangeChange = useCallback(
    ({ start }: { start: number; end: number }) =>
      setMarkerAbove(markerIndex >= 0 && start > markerIndex),
    [markerIndex],
  );

  // ---------------------------------------------------------------------- render
  if (notFound || (channelQ.isError && !channel)) {
    return (
      <EmptyState
        icon={<MessagesSquare className="h-10 w-10" />}
        title={notFound ? t('common.notFoundTitle') : t('chat.loadFailed')}
        body={notFound ? t('chat.notFound') : undefined}
        action={
          <Link
            href={orgUrl(org.slug, orgRoutes.chat())}
            className="text-sm font-medium text-accent hover:underline"
          >
            {t('chat.backToChat')}
          </Link>
        }
      />
    );
  }
  if (!channel || !view) return <PageSpinner label={t('chat.loading')} />;

  const name = channelDisplayName(channel, me.id, t('chat.you'));
  const direct = isDirect(channel);
  const others = otherParticipants(channel, me.id);
  const intro = !direct
    ? t('chat.intro.channel', { name })
    : others.length === 0
      ? t('chat.intro.self')
      : channel.type === 'dm'
        ? t('chat.intro.dm', { name })
        : t('chat.intro.groupDm', { names: name });
  const placeholder = direct
    ? t('chat.composer.placeholderDm', { name })
    : t('chat.composer.placeholderChannel', { name });
  const canJoin = ctx ? can('join', { kind: 'channel', channel: ctx }) : false;

  const join = async () => {
    try {
      const joined = await chatApi.join(orgId, channelId);
      storeChannel(qc, orgId, joined);
      toast.success(t('chat.composer.joined', { name }));
    } catch (err) {
      fail(err);
    }
  };

  const editLast = () => {
    const mine = [...items]
      .reverse()
      .find((m) => m.authorId === me.id && !m.deletedAt && !isOptimistic(m));
    if (!mine) return false;
    setEditingId(mine.id);
    listRef.current?.scrollToKey(messageKey(mine), 'end');
    return true;
  };

  return (
    <ChatViewProvider value={view}>
      <div className="flex h-full min-h-0">
        <div className="flex min-w-0 flex-1 flex-col">
          <ChannelHeader
            channel={channel}
            myUserId={me.id}
            resolveName={resolveName}
            onOpenDetails={setDetails}
            onOpenSearch={() => setSearchOpen(true)}
          />
          {channel.archivedAt ? (
            <p
              role="status"
              className="border-b border-border bg-surface-2 px-4 py-1.5 text-sm text-fg-muted"
            >
              {t('chat.composer.archived')}
            </p>
          ) : null}
          <div className="relative flex min-h-0 flex-1 flex-col">
            {win.isLoading ? (
              <PageSpinner label={t('chat.messages.loadingMore')} />
            ) : win.isError && !win.data ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 text-sm text-fg-muted">
                {t('chat.loadFailed')}
                <Button size="sm" onClick={() => void win.refetch()}>
                  {t('common.retry')}
                </Button>
              </div>
            ) : (
              <MessageList
                key={channelId}
                ref={listRef}
                rows={rows}
                label={t('chat.messages.feed', { name: direct ? name : `#${name}` })}
                hasOlder={hasOlder}
                hasNewer={hasNewer}
                loadingOlder={loadingOlder}
                loadingNewer={loadingNewer}
                onLoadOlder={() => loadPage('older')}
                onLoadNewer={() => loadPage('newer')}
                busyLabel={t('chat.messages.loadingMore')}
                onAtBottomChange={setAtBottom}
                onRangeChange={onRangeChange}
                initialKey={messageParam && !threadId ? messageParam : null}
                header={
                  <div className="px-4 pb-4 pt-8">
                    <p className="text-lg font-semibold">{direct ? name : `#${name}`}</p>
                    <p className="text-sm text-fg-muted">{intro}</p>
                    {channel.description ? (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-fg-muted">
                        {channel.description}
                      </p>
                    ) : null}
                  </div>
                }
                renderRow={(row, ctxRow) => <MessageItem row={row} tabbable={ctxRow.tabbable} />}
              />
            )}
            {markerAbove && unreadTotal > 0 ? (
              <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
                <Button
                  size="sm"
                  variant="primary"
                  className="pointer-events-auto rounded-full shadow-card"
                  leftIcon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => {
                    const row = rows[markerIndex];
                    if (row) listRef.current?.scrollToKey(row.key, 'start');
                  }}
                >
                  {t('chat.messages.unreadAbove', { count: unreadTotal })} ·{' '}
                  {t('chat.messages.jumpToUnread')}
                </Button>
              </div>
            ) : null}
            {!atPresent && (newCount > 0 || hasNewer) ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
                <Button
                  size="sm"
                  variant="primary"
                  className="pointer-events-auto rounded-full shadow-card"
                  leftIcon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => {
                    if (hasNewer) {
                      void paging
                        .jumpToPresent()
                        .then(() => requestAnimationFrame(() => listRef.current?.scrollToEnd()));
                    } else listRef.current?.scrollToEnd();
                  }}
                >
                  {newCount > 0
                    ? t('chat.messages.newMessages', { count: newCount })
                    : t('chat.messages.jumpToPresent')}
                </Button>
              </div>
            ) : null}
          </div>
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {announcement}
          </div>
          <TypingIndicator room={room} myUserId={me.id} resolveName={resolveName} />
          <div className="px-3 pb-3 sm:px-4">
            {channel.archivedAt ? null : permissions.canPost ? (
              <Composer
                key={channelId}
                orgId={orgId}
                channelId={channelId}
                room={room}
                placeholder={placeholder}
                autoFocus={!threadId}
                focusSignal={composerFocus}
                onSend={(input) => void doSend(input)}
                onEditLast={editLast}
              />
            ) : !channel.membership && canJoin ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm">
                <span>{t('chat.composer.notMember', { name })}</span>
                <Button variant="primary" onClick={() => void join()}>
                  {t('chat.composer.join')}
                </Button>
              </div>
            ) : (
              <p className="rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm text-fg-muted">
                {t('chat.composer.viewer')}
              </p>
            )}
          </div>
        </div>
        {threadId ? (
          <ThreadPanel
            key={threadId}
            rootId={threadId}
            room={room}
            highlightId={messageParam}
            onClose={() => {
              router.push(orgUrl(org.slug, orgRoutes.channel(channelId)), { scroll: false });
              setComposerFocus((n) => n + 1);
            }}
            onSend={(input) => void doSend(input)}
          />
        ) : null}
      </div>
      {details ? (
        <ChannelDetailsDialog
          key={`${channel.id}:${details}`}
          channel={channel}
          myUserId={me.id}
          open
          initialTab={details}
          onOpenChange={(o) => !o && setDetails(null)}
        />
      ) : null}
      {searchOpen ? (
        <SearchDialog
          open
          onOpenChange={setSearchOpen}
          channelId={channelId}
          channelLabel={direct ? name : `#${name}`}
          resolveName={resolveName}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('chat.actions.deleteTitle')}
        body={
          deleting && deleting.authorId !== me.id
            ? `${t('chat.actions.deleteBody')} ${t('chat.actions.deleteModerate', { name: deleting.author?.name ?? t('chat.unknownUser') })}`
            : t('chat.actions.deleteBody')
        }
        confirmLabel={t('chat.actions.delete')}
        pending={deletePending}
        onConfirm={() => {
          if (!deleting) return;
          setDeletePending(true);
          messageActions
            .remove(deleting)
            .then(() => {
              toast.success(t('chat.actions.deleted'));
              setDeleting(null);
            })
            .catch(fail)
            .finally(() => setDeletePending(false));
        }}
      />
    </ChatViewProvider>
  );
}
