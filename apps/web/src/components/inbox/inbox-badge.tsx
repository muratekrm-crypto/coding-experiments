'use client';

import { useNotificationsRealtime, useUnreadCount } from '@/lib/api/notifications';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';

/**
 * Unread count next to the Inbox navigation item. It also keeps the notification caches live
 * (the sidebar is always mounted), so the count and any open inbox list update in realtime.
 */
export function InboxBadge() {
  const t = useT();
  const { user } = useAuth();
  useNotificationsRealtime(user?.id);
  const { data: count } = useUnreadCount();
  if (!count) return null;
  return (
    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-fg">
      <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{t('inbox.unreadCount', { count })}</span>
    </span>
  );
}
