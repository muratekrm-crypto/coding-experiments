import type { NotificationType } from '@nexus/shared';
import {
  AtSign,
  CircleDot,
  GitFork,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  UserPlus,
  UserRoundCheck,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Notification } from '@/lib/api/notifications';
import type { MessageKey, TranslateVars } from '@/lib/i18n';

export const NOTIFICATION_ICONS: Record<NotificationType, LucideIcon> = {
  assignment: UserRoundCheck,
  mention: AtSign,
  comment: MessageSquare,
  project_update: Megaphone,
  invite: UserPlus,
  status_change: CircleDot,
  dependency_change: GitFork,
  thread_reply: MessagesSquare,
  automation: Zap,
};

type T = (key: MessageKey, vars?: TranslateVars) => string;

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

/** "Ada assigned you", "Ada moved it to Done" … (actor falls back to "Someone"/"NEXUS"). */
export function notificationSummary(t: T, n: Notification): string {
  const actor = n.actor?.name ?? (n.type === 'automation' ? t('inbox.system') : t('inbox.someone'));
  if (n.type === 'status_change') {
    const state = str(n.data.toState);
    if (state) return t('inbox.summary.statusChangeTo', { actor, state });
  }
  return t(`inbox.summary.${n.type}`, { actor });
}

/**
 * Issue identifier + title as one line ("ENG-42 Fix login"); a neutral text when the viewer has
 * lost access to the subject (the server then withholds the title).
 */
export function notificationTitle(t: T, n: Notification): string {
  if (!n.accessible) return t('inbox.unavailable');
  return n.data.identifier ? `${n.data.identifier} ${n.data.title}` : n.data.title;
}

/** Group counts as text for grouped lists ("3 notifications, 2 unread"); null when ungrouped. */
export function groupDescription(t: T, n: Notification): string | null {
  if (!n.group || n.group.count <= 1) return null;
  return `${t('inbox.groupCount', { count: n.group.count })}, ${t('inbox.groupUnread', {
    count: n.group.unreadCount,
  })}`;
}

/** Text value of a type-specific data field (fromState, health …), if any. */
export function dataText(n: Notification, key: string): string | null {
  return str((n.data as Record<string, unknown>)[key]);
}
