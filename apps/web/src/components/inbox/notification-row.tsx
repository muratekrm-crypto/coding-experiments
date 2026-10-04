'use client';

import Link from 'next/link';
import { Archive, ArchiveRestore, Mail, MailOpen } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { IconButton } from '@/components/ui/button';
import type { Notification } from '@/lib/api/notifications';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import {
  NOTIFICATION_ICONS,
  groupDescription,
  notificationSummary,
  notificationTitle,
} from './notification-meta';

export interface NotificationRowProps {
  notification: Notification;
  href: string;
  focused: boolean;
  open: boolean;
  selected: boolean;
  /** Archived view: the archive action becomes "move to inbox". */
  archivedView: boolean;
  onOpen: (e: MouseEvent<HTMLAnchorElement>) => void;
  onFocusRow: () => void;
  onToggleSelect: (range: boolean) => void;
  onToggleRead: () => void;
  onArchive: () => void;
}

/**
 * One inbox row. Only the focused row's controls are in the tab order (roving tabindex); the
 * main link opens the notification (preview pane on wide screens, navigation otherwise).
 * Unread state is shown by a dot, bold text and visually-hidden text (never color alone).
 */
export function NotificationRow({
  notification: n,
  href,
  focused,
  open,
  selected,
  archivedView,
  onOpen,
  onFocusRow,
  onToggleSelect,
  onToggleRead,
  onArchive,
}: NotificationRowProps) {
  const { t, formatRelative, formatDate } = useI18n();
  const unread = n.readAt === null;
  const Icon = NOTIFICATION_ICONS[n.type];
  const title = notificationTitle(t, n);
  const summary = notificationSummary(t, n);
  const group = groupDescription(t, n);
  const tab = focused ? 0 : -1;
  return (
    <div
      data-notification-id={n.id}
      className={cn(
        'group flex items-start gap-2 border-b border-border px-3 py-2.5',
        open ? 'bg-accent-soft' : focused ? 'bg-surface-hover' : 'hover:bg-surface-hover',
      )}
    >
      <input
        type="checkbox"
        checked={selected}
        tabIndex={tab}
        // Controlled: the click (mouse or Space) decides between toggle and shift-range.
        onChange={() => undefined}
        onClick={(e) => onToggleSelect(e.shiftKey)}
        onFocus={onFocusRow}
        aria-label={t('inbox.actions.select', { title })}
        className="mt-2 h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
      />
      <Link
        href={href}
        tabIndex={tab}
        data-row-link={n.id}
        onClick={onOpen}
        onFocus={onFocusRow}
        aria-current={open ? 'true' : undefined}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-md"
      >
        <span className="relative mt-0.5 shrink-0">
          {n.actor ? (
            <Avatar
              name={n.actor.name}
              src={n.actor.avatarUrl}
              id={n.actor.id}
              size={28}
              decorative
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-fg-muted"
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
          {n.actor ? (
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -right-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-border bg-surface text-fg-muted"
            >
              <Icon className="h-2.5 w-2.5" />
            </span>
          ) : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-baseline gap-2">
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-sm',
                unread ? 'font-semibold text-fg' : 'text-fg-muted',
              )}
            >
              {summary}
            </span>
            <time
              dateTime={n.createdAt}
              title={formatDate(n.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
              className="shrink-0 text-xs text-fg-muted"
            >
              {formatRelative(n.createdAt)}
            </time>
          </span>
          <span className={cn('truncate text-sm', unread ? 'text-fg' : 'text-fg-muted')}>
            {title}
          </span>
          {n.data.excerpt ? (
            <span className="truncate text-xs text-fg-muted">{n.data.excerpt}</span>
          ) : null}
          {group ? <span className="mt-0.5 text-xs text-fg-muted">{group}</span> : null}
        </span>
        {unread ? (
          <span className="mt-2 inline-flex shrink-0 items-center">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
            <span className="sr-only">{t('inbox.unread')}</span>
          </span>
        ) : null}
      </Link>
      <div className="flex shrink-0 flex-col items-center sm:flex-row">
        <IconButton
          size="icon-sm"
          tabIndex={tab}
          onFocus={onFocusRow}
          label={unread ? t('inbox.actions.markRead') : t('inbox.actions.markUnread')}
          icon={unread ? <MailOpen className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
          onClick={onToggleRead}
        />
        <IconButton
          size="icon-sm"
          tabIndex={tab}
          onFocus={onFocusRow}
          label={archivedView ? t('inbox.actions.unarchive') : t('inbox.actions.archive')}
          icon={
            archivedView ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />
          }
          onClick={onArchive}
        />
      </div>
    </div>
  );
}
