'use client';

import {
  AlertCircle,
  Link2,
  MessageSquareReply,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import { memo, useId, useMemo, useRef, useState } from 'react';
import { DAY_MS } from '@nexus/shared';
import {
  AttachmentList,
  displayEmoji,
  EmojiPickerButton,
  QUICK_REACTIONS,
  ReactionBar,
  RelativeTime,
} from '@/components/conversation';
import type { RichTextEditorHandle } from '@/components/editor';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { ChatEditor } from './chat-editor';
import { bodyToDoc, docToBody } from './logic/body';
import type { ChatMessage } from './logic/messages';
import type { MessageRow } from './logic/rows';
import { MessageBody } from './message-body';
import { useChatView } from './view-context';

/** "Today", "Yesterday" or the full date of a YYYY-MM-DD day key. */
function useDayLabel() {
  const { t, formatCalendarDate, timeZone } = useI18n();
  return (day: string) => {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const today = fmt.format(new Date());
    const yesterday = fmt.format(new Date(Date.now() - DAY_MS));
    if (day === today) return t('chat.messages.today');
    if (day === yesterday) return t('chat.messages.yesterday');
    return formatCalendarDate(day, { dateStyle: 'full' });
  };
}

function DayDivider({ day }: { day: string }) {
  const label = useDayLabel()(day);
  return (
    <div className="flex items-center gap-3 px-4 pb-1 pt-3 text-xs font-medium text-fg-muted">
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <span className="rounded-full border border-border bg-bg px-2.5 py-0.5">{label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  );
}

function UnreadDivider() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 px-4 py-1 text-xs font-semibold uppercase tracking-wide text-danger">
      <span aria-hidden="true" className="h-px flex-1 bg-danger" />
      <span>{t('chat.messages.newMarker')}</span>
    </div>
  );
}

function InlineEditor({ message }: { message: ChatMessage }) {
  const { t } = useI18n();
  const { orgId, resolveName, actions } = useChatView();
  const ref = useRef<RichTextEditorHandle>(null);
  const [initial] = useState(() => bodyToDoc(message.body ?? '', resolveName));
  const save = () => {
    const body = docToBody(ref.current?.getJSON());
    if (!body) return;
    if (body === message.body) actions.cancelEdit();
    else actions.saveEdit(message, body);
  };
  return (
    <div className="mt-1 rounded-lg border border-accent bg-surface p-1 ring-2 ring-accent/25">
      <ChatEditor
        ref={ref}
        orgId={orgId}
        initialValue={initial}
        placeholder={t('chat.actions.editLabel')}
        ariaLabel={t('chat.actions.editLabel')}
        onSubmit={save}
        onEscape={actions.cancelEdit}
        autoFocus
      />
      <div className="flex flex-wrap items-center justify-end gap-2 px-1 pb-0.5 pt-1">
        <span className="mr-auto text-xs text-fg-muted">{t('chat.actions.editHint')}</span>
        <Button size="sm" variant="ghost" onClick={actions.cancelEdit}>
          {t('chat.actions.cancel')}
        </Button>
        <Button size="sm" variant="primary" onClick={save}>
          {t('chat.actions.save')}
        </Button>
      </div>
    </div>
  );
}

function ThreadSummary({ message }: { message: ChatMessage }) {
  const { t, formatRelative } = useI18n();
  const { actions } = useChatView();
  if (message.replyCount <= 0) return null;
  return (
    <button
      type="button"
      onClick={() => actions.reply(message)}
      className="mt-1 inline-flex items-center gap-2 rounded-md px-1.5 py-0.5 text-xs font-medium text-accent hover:bg-accent-soft"
    >
      <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
      {t('chat.thread.replies', { count: message.replyCount })}
      {message.lastReplyAt ? (
        <span className="font-normal text-fg-muted">
          {t('chat.thread.lastReply', { when: formatRelative(message.lastReplyAt) })}
        </span>
      ) : null}
    </button>
  );
}

function Toolbar({
  message,
  inThread,
  forceVisible,
  setForceVisible,
}: {
  message: ChatMessage;
  inThread: boolean;
  forceVisible: boolean;
  setForceVisible: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const { me, permissions, actions } = useChatView();
  const mine = message.authorId === me.id;
  const canEdit = mine && permissions.canPost;
  const canDelete = mine ? permissions.canPost || permissions.canModerate : permissions.canModerate;
  return (
    <div
      role="toolbar"
      aria-label={t('chat.actions.toolbar')}
      className={cn(
        'absolute -top-3.5 right-3 z-10 items-center gap-0.5 rounded-lg border border-border bg-surface p-0.5 shadow-card',
        forceVisible ? 'flex' : 'hidden group-hover:flex group-focus-within:flex',
      )}
    >
      {permissions.canPost
        ? QUICK_REACTIONS.slice(0, 3).map((emoji) => {
            const existing = message.reactions.find((r) => displayEmoji(r.emoji) === emoji);
            return (
              <IconButton
                key={emoji}
                size="icon-sm"
                label={t('chat.actions.react', { emoji })}
                aria-pressed={existing?.reacted ?? false}
                onClick={() => actions.react(message, existing?.emoji ?? emoji, !existing?.reacted)}
                icon={<span className="text-base leading-none">{emoji}</span>}
              />
            );
          })
        : null}
      {permissions.canPost ? (
        <EmojiPickerButton
          label={t('chat.actions.addReaction')}
          align="end"
          onOpenChange={setForceVisible}
          onSelect={(emoji) => {
            const existing = message.reactions.find((r) => displayEmoji(r.emoji) === emoji);
            if (!existing?.reacted) actions.react(message, existing?.emoji ?? emoji, true);
          }}
        />
      ) : null}
      {!inThread && permissions.canPost ? (
        <IconButton
          size="icon-sm"
          label={t('chat.actions.reply')}
          onClick={() => actions.reply(message)}
          icon={<MessageSquareReply className="h-4 w-4" />}
        />
      ) : null}
      <Menu onOpenChange={setForceVisible}>
        <MenuTrigger asChild>
          <IconButton
            size="icon-sm"
            label={t('chat.actions.more')}
            icon={<MoreHorizontal className="h-4 w-4" />}
          />
        </MenuTrigger>
        <MenuContent align="end">
          {canEdit ? (
            <MenuItem
              icon={<Pencil className="h-4 w-4" />}
              onSelect={() => actions.startEdit(message)}
            >
              {t('chat.actions.edit')}
            </MenuItem>
          ) : null}
          {permissions.canPin && !message.threadRootId ? (
            <MenuItem
              icon={message.pinnedAt ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              onSelect={() => actions.togglePin(message)}
            >
              {message.pinnedAt ? t('chat.actions.unpin') : t('chat.actions.pin')}
            </MenuItem>
          ) : null}
          <MenuItem icon={<Link2 className="h-4 w-4" />} onSelect={() => actions.copyLink(message)}>
            {t('chat.actions.copyLink')}
          </MenuItem>
          {canDelete ? (
            <>
              <MenuSeparator />
              <MenuItem
                destructive
                icon={<Trash2 className="h-4 w-4" />}
                onSelect={() => actions.requestDelete(message)}
              >
                {t('chat.actions.delete')}
              </MenuItem>
            </>
          ) : null}
        </MenuContent>
      </Menu>
    </div>
  );
}

/** One message row: optional day / unread dividers above an `article`. */
export const MessageItem = memo(function MessageItem({
  row,
  tabbable,
  inThread = false,
}: {
  row: MessageRow;
  tabbable: boolean;
  inThread?: boolean;
}) {
  const { t, formatDate } = useI18n();
  const view = useChatView();
  const { me, actions, permissions } = view;
  const m = row.message;
  const id = useId();
  const [forceToolbar, setForceToolbar] = useState(false);
  const authorName = m.author?.name ?? t('chat.unknownUser');
  const deleted = m.deletedAt !== null;
  const editing = view.editingId === m.id;
  const highlighted = view.highlightId === m.id;
  const mentionsMe = !deleted && m.mentionedUserIds.includes(me.id);
  const pending = m.status === 'pending';
  const failed = m.status === 'failed';
  const time = formatDate(m.createdAt, { dateStyle: undefined, timeStyle: 'short' });
  const attachments = useMemo(() => m.attachments, [m.attachments]);

  return (
    <div>
      {row.dayBreak ? <DayDivider day={row.dayBreak} /> : null}
      {row.unreadBreak ? <UnreadDivider /> : null}
      <article
        tabIndex={tabbable ? 0 : -1}
        aria-labelledby={`${id}-meta`}
        data-message-id={m.id}
        className={cn(
          'group relative flex gap-3 px-4 py-0.5 outline-none transition-colors',
          'hover:bg-surface-hover/50 focus-visible:bg-surface-hover/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          row.showHeader && 'mt-1 pt-1.5',
          mentionsMe && 'border-l-2 border-warning bg-warning-soft/40',
          highlighted && 'bg-warning-soft',
          pending && 'opacity-70',
        )}
      >
        <div className="w-9 shrink-0 pt-0.5">
          {row.showHeader ? (
            <Avatar
              name={authorName}
              src={m.author?.avatarUrl}
              id={m.authorId ?? undefined}
              size={36}
              decorative
            />
          ) : (
            <span
              aria-hidden="true"
              className="invisible -ml-2 block whitespace-nowrap pt-1 text-right text-[10px] leading-4 text-fg-subtle group-hover:visible group-focus-within:visible"
            >
              {time}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 pb-0.5">
          {row.showHeader ? (
            <div id={`${id}-meta`} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold text-fg">{authorName}</span>
              <RelativeTime value={m.createdAt} format="time" className="text-xs text-fg-subtle" />
              {m.pinnedAt ? (
                <span className="inline-flex items-center gap-1 text-xs text-warning">
                  <Pin className="h-3 w-3" aria-hidden="true" />
                  {t('chat.messages.pinnedBy')}
                </span>
              ) : null}
            </div>
          ) : (
            <span id={`${id}-meta`} className="sr-only">
              {t('chat.messages.by', { name: authorName, time })}
            </span>
          )}
          {editing ? (
            <InlineEditor message={m} />
          ) : deleted ? (
            <p className="text-sm italic text-fg-muted">{t('chat.messages.deleted')}</p>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-sm [&>.nx-prose]:min-w-0 [&>.nx-prose]:max-w-full">
              <MessageBody
                body={m.body ?? ''}
                myUserId={me.id}
                resolveName={view.resolveName}
                orgSlug={view.orgSlug}
                youLabel={t('chat.you')}
              />
              {m.editedAt ? (
                <span
                  className="text-xs text-fg-subtle"
                  title={t('chat.messages.editedAt', {
                    when: formatDate(m.editedAt, { dateStyle: 'medium', timeStyle: 'short' }),
                  })}
                >
                  {t('chat.messages.edited')}
                </span>
              ) : null}
              {!row.showHeader && m.pinnedAt ? (
                <span className="ml-1 inline-flex items-center gap-1 text-xs text-warning">
                  <Pin className="h-3 w-3" aria-hidden="true" />
                  {t('chat.messages.pinnedBy')}
                </span>
              ) : null}
            </div>
          )}
          {mentionsMe ? <span className="sr-only">{t('chat.messages.mentionsYou')}</span> : null}
          {!deleted && attachments.length ? (
            <AttachmentList orgId={view.orgId} attachments={attachments} className="mt-1" />
          ) : null}
          {!deleted && m.reactions.length ? (
            <ReactionBar
              className="mt-1"
              reactions={m.reactions}
              canReact={permissions.canPost && !m.status}
              resolveName={(uid) =>
                uid === me.id ? t('chat.you') : (view.resolveName(uid) ?? undefined)
              }
              onToggle={(emoji, on) => actions.react(m, emoji, on)}
            />
          ) : null}
          {!inThread && !m.threadRootId ? <ThreadSummary message={m} /> : null}
          {pending ? (
            <span className="text-xs text-fg-muted" role="status">
              {t('chat.messages.sending')}
            </span>
          ) : null}
          {failed ? (
            <div
              role="alert"
              className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-danger"
            >
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {t('chat.messages.failed')}
              <Button size="sm" variant="outline" className="h-6" onClick={() => actions.retry(m)}>
                {t('chat.messages.retry')}
              </Button>
              <Button size="sm" variant="ghost" className="h-6" onClick={() => actions.discard(m)}>
                {t('chat.messages.discard')}
              </Button>
            </div>
          ) : null}
        </div>
        {!deleted && !m.status && !editing ? (
          <Toolbar
            message={m}
            inThread={inThread}
            forceVisible={forceToolbar}
            setForceVisible={setForceToolbar}
          />
        ) : null}
      </article>
    </div>
  );
});
