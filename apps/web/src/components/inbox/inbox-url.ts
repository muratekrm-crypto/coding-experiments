import { NOTIFICATION_TYPES, type NotificationType } from '@nexus/shared';
import type { NotificationFilter, NotificationListParams } from '@/lib/api/notifications';

/**
 * Inbox filters live in the URL (?filter=unread&type=mention&grouped=1) so they survive
 * reloads and can be linked. Unknown values fall back to the defaults.
 */
const FILTERS: readonly NotificationFilter[] = ['all', 'unread', 'archived'];

export function parseInboxParams(search: URLSearchParams): NotificationListParams {
  const filter = search.get('filter') as NotificationFilter | null;
  const types = (search.get('type') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is NotificationType => (NOTIFICATION_TYPES as readonly string[]).includes(s));
  const grouped = search.get('grouped');
  return {
    filter: filter && FILTERS.includes(filter) ? filter : 'all',
    types: [...new Set(types)].sort(),
    grouped: grouped === '1' || grouped === 'true',
  };
}

export function inboxQueryString(params: NotificationListParams): string {
  const out = new URLSearchParams();
  if (params.filter !== 'all') out.set('filter', params.filter);
  if (params.types.length) out.set('type', [...params.types].sort().join(','));
  if (params.grouped) out.set('grouped', '1');
  const s = out.toString();
  return s ? `?${s}` : '';
}
