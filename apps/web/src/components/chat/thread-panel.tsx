'use client';

import { X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { IconButton } from '@/components/ui/button';
import { PageSpinner } from '@/components/ui/spinner';
import { useThread } from '@/lib/api/chat';
import type { Attachment } from '@/lib/api/attachments';
import { useI18n } from '@/lib/i18n/provider';
import { Composer } from './composer';
import { channelDisplayName, isDirect } from './logic/channels';
import { isOptimistic, messageKey } from './logic/messages';
import { buildRows, dayKeyIn, type MessageRow } from './logic/rows';
import { MessageItem } from './message-item';
import { MessageList, type MessageListHandle } from './message-list';
import { useChatView } from './view-context';

/**
 * Thread side panel (full screen below the md breakpoint): the root message, its replies (live)
 * and a reply composer. Escape closes it.
 */
export function ThreadPanel({
  rootId,
  room,
  highlightId,
  onClose,
  onSend,
}: {
  rootId: string;
  room: string;
  highlightId: string | null;
  onClose: () => void;
  onSend: (input: { body: string; attachments: Attachment[]; threadRootId: string }) => void;
}) {
  const { t, timeZone } = useI18n();
  const view = useChatView();
  const { channel, me, permissions, actions } = view;
  const thread = useThread(channel.id, rootId);
  const listRef = useRef<MessageListHandle>(null);
  const dayKey = useMemo(() => dayKeyIn(timeZone), [timeZone]);
  const replies = thread.data?.replies;
  const rows = useMemo(
    () => buildRows(replies ?? [], { dayKey, unreadAfterSeq: null, myUserId: me.id }),
    [replies, dayKey, me.id],
  );
  const root = thread.data?.root ?? null;
  const rootRow: MessageRow | null = root
    ? {
        key: `root:${root.id}`,
        message: root,
        showHeader: true,
        dayBreak: null,
        unreadBreak: false,
      }
    : null;

  // Scroll to a deep-linked reply once it is loaded.
  const highlightKey = (() => {
    const m = replies?.find((r) => r.id === highlightId);
    return m ? messageKey(m) : null;
  })();
  useEffect(() => {
    if (highlightKey) requestAnimationFrame(() => listRef.current?.scrollToKey(highlightKey));
  }, [highlightKey]);

  const name = channelDisplayName(channel, me.id, t('chat.you'));
  const notFound = thread.isError || (thread.data && thread.data.root === null);

  return (
    <aside
      aria-label={t('chat.thread.title')}
      className="fixed inset-0 z-40 flex flex-col bg-bg md:static md:z-auto md:w-[min(26rem,40vw)] md:shrink-0 md:border-l md:border-border"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented && view.editingId === null) {
          const target = e.target as HTMLElement;
          if (target.closest('[role="dialog"],[role="menu"],[role="listbox"]')) return;
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div className="flex min-h-12 items-center gap-2 border-b border-border px-3 py-2">
        <h2 className="text-base font-semibold">{t('chat.thread.title')}</h2>
        <span className="min-w-0 flex-1 truncate text-sm text-fg-muted">
          {isDirect(channel) ? name : `#${name}`}
        </span>
        <IconButton
          label={t('chat.thread.close')}
          onClick={onClose}
          icon={<X className="h-4 w-4" />}
        />
      </div>
      {thread.isLoading ? (
        <PageSpinner label={t('common.loading')} />
      ) : notFound || !rootRow ? (
        <p className="p-4 text-sm text-fg-muted">{t('chat.thread.notFound')}</p>
      ) : (
        <>
          <MessageList
            ref={listRef}
            rows={rows}
            label={t('chat.messages.threadFeed')}
            hasOlder={false}
            hasNewer={false}
            loadingOlder={false}
            loadingNewer={false}
            onLoadOlder={() => undefined}
            onLoadNewer={() => undefined}
            busyLabel={t('chat.messages.loadingMore')}
            headerAlways
            header={
              <div className="border-b border-border pb-2">
                <MessageItem row={rootRow} tabbable={rows.length === 0} inThread />
                {root?.deletedAt ? (
                  <p className="px-4 text-xs text-fg-muted">{t('chat.thread.rootDeleted')}</p>
                ) : null}
                <p className="px-4 pt-2 text-xs font-medium text-fg-muted">
                  {t('chat.thread.replies', { count: root?.replyCount ?? 0 })}
                </p>
              </div>
            }
            initialKey={highlightKey}
            renderRow={(row, ctx) => <MessageItem row={row} tabbable={ctx.tabbable} inThread />}
          />
          {permissions.canPost && !root?.deletedAt ? (
            <div className="px-3 pb-3 pt-1">
              <Composer
                key={rootId}
                orgId={view.orgId}
                channelId={channel.id}
                threadRootId={rootId}
                room={room}
                placeholder={t('chat.composer.placeholderThread')}
                autoFocus
                onSend={({ body, attachments }) => {
                  onSend({ body, attachments, threadRootId: rootId });
                  requestAnimationFrame(() => listRef.current?.scrollToEnd());
                }}
                onEditLast={() => {
                  const mine = [...(replies ?? [])]
                    .reverse()
                    .find((m) => m.authorId === me.id && !m.deletedAt && !isOptimistic(m));
                  if (!mine) return false;
                  actions.startEdit(mine);
                  listRef.current?.scrollToKey(messageKey(mine));
                  return true;
                }}
              />
            </div>
          ) : null}
        </>
      )}
    </aside>
  );
}
