'use client';

import Link from 'next/link';
import { Archive, ArchiveRestore, ArrowUpRight, Inbox, Mail, MailOpen, X } from 'lucide-react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Badge, EmptyState } from '@/components/ui/misc';
import type { Notification } from '@/lib/api/notifications';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import {
  NOTIFICATION_ICONS,
  dataText,
  groupDescription,
  notificationSummary,
} from './notification-meta';

const HEALTH_TONE = { on_track: 'success', at_risk: 'warning', off_track: 'danger' } as const;

/** Context of the opened notification (split view on wide screens). */
export function NotificationPreview({
  notification: n,
  href,
  archivedView,
  onToggleRead,
  onArchive,
  onClose,
}: {
  notification: Notification | null;
  href: string | null;
  archivedView: boolean;
  onToggleRead: () => void;
  onArchive: () => void;
  onClose: () => void;
}) {
  const { t, formatDate, formatRelative } = useI18n();
  const { org } = useOrg();
  if (!n || !href) {
    return (
      <EmptyState
        icon={<Inbox className="h-8 w-8" />}
        title={t('inbox.preview.emptyTitle')}
        body={t('inbox.preview.emptyBody')}
      />
    );
  }
  const Icon = NOTIFICATION_ICONS[n.type];
  const unread = n.readAt === null;
  const fromState = dataText(n, 'fromState');
  const toState = dataText(n, 'toState');
  const health = dataText(n, 'health');
  const group = groupDescription(t, n);
  return (
    <article className="flex flex-col gap-5 p-4 sm:p-6" aria-labelledby={`preview-${n.id}`}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-2 text-fg-muted"
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-fg-muted">{notificationSummary(t, n)}</p>
          <h2 id={`preview-${n.id}`} className="text-lg font-semibold break-words">
            {n.accessible && n.data.identifier ? (
              <span className="mr-2 font-mono text-fg-muted">{n.data.identifier}</span>
            ) : null}
            {n.accessible ? n.data.title : t('inbox.unavailable')}
          </h2>
          <p className="mt-1 text-xs text-fg-subtle">
            <time
              dateTime={n.createdAt}
              title={formatDate(n.createdAt, { dateStyle: 'full', timeStyle: 'short' })}
            >
              {t('inbox.preview.received', { when: formatRelative(n.createdAt) })}
            </time>
            {group ? ` · ${group}` : null}
          </p>
        </div>
        <IconButton
          label={t('inbox.actions.close')}
          icon={<X className="h-4 w-4" />}
          onClick={onClose}
        />
      </div>

      {n.actor ? (
        <Link
          href={orgUrl(org.slug, orgRoutes.person(n.actor.id))}
          className="flex w-fit items-center gap-2 rounded-md text-sm hover:underline"
        >
          <Avatar
            name={n.actor.name}
            src={n.actor.avatarUrl}
            id={n.actor.id}
            size={24}
            decorative
          />
          {n.actor.name}
        </Link>
      ) : null}

      {!n.accessible ? <p className="text-sm text-fg-muted">{t('inbox.unavailableBody')}</p> : null}

      {n.data.excerpt ? (
        <blockquote className="rounded-lg border border-border bg-bg-subtle px-4 py-3 text-sm whitespace-pre-wrap break-words">
          {n.data.excerpt}
        </blockquote>
      ) : null}

      {fromState || toState || health ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {fromState ? (
            <>
              <dt className="text-fg-muted">{t('inbox.preview.from')}</dt>
              <dd>{fromState}</dd>
            </>
          ) : null}
          {toState ? (
            <>
              <dt className="text-fg-muted">{t('inbox.preview.to')}</dt>
              <dd>{toState}</dd>
            </>
          ) : null}
          {health && health in HEALTH_TONE ? (
            <>
              <dt className="text-fg-muted">{t('inbox.preview.health')}</dt>
              <dd>
                <Badge tone={HEALTH_TONE[health as keyof typeof HEALTH_TONE]}>
                  {t(`inbox.health.${health as keyof typeof HEALTH_TONE}`)}
                </Badge>
              </dd>
            </>
          ) : null}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {n.accessible ? (
          <Link
            href={href}
            className="inline-flex h-8 items-center gap-2 rounded-md bg-accent px-3 text-sm font-medium text-accent-fg hover:bg-accent-hover"
          >
            {t('inbox.preview.open')}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
        <Button
          variant="secondary"
          leftIcon={unread ? <MailOpen className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
          onClick={onToggleRead}
        >
          {unread ? t('inbox.actions.markRead') : t('inbox.actions.markUnread')}
        </Button>
        <Button
          variant="secondary"
          leftIcon={
            archivedView ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />
          }
          onClick={onArchive}
        >
          {archivedView ? t('inbox.actions.unarchive') : t('inbox.actions.archive')}
        </Button>
      </div>
    </article>
  );
}
