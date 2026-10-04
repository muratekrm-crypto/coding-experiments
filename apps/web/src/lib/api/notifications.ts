'use client';

import type { NotificationType } from '@nexus/shared';
import type { notificationsContract } from '@nexus/shared/contracts';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import { formatRoom } from '@nexus/shared/realtime';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { useRealtimeRoom } from '../realtime/provider';
import { http, orgPath } from './client';

/**
 * Inbox data layer: notification lists (keyset pages, optionally grouped by entity), the unread
 * count, optimistic read/archive mutations and realtime cache patching (events arrive on the
 * caller's `user:<id>` room, which spans organizations — events are filtered by orgId).
 *
 * The cache helpers below are pure so they can be unit-tested and so realtime echoes of our own
 * optimistic changes are idempotent (applying the same change twice is a no-op).
 */
export type Notification = notificationsContract.Notification;
export type NotificationFilter = (typeof notificationsContract.NOTIFICATION_FILTERS)[number];

export interface NotificationPage {
  data: Notification[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}
export type NotificationPages = InfiniteData<NotificationPage, string | null>;

export interface NotificationListParams {
  filter: NotificationFilter;
  /** Sorted, empty = every type. */
  types: NotificationType[];
  grouped: boolean;
}

export const notificationKeys = {
  all: (orgId: string) => ['org', orgId, 'notifications'] as const,
  lists: (orgId: string) => ['org', orgId, 'notifications', 'list'] as const,
  list: (orgId: string, params: NotificationListParams) =>
    ['org', orgId, 'notifications', 'list', params] as const,
  unreadCount: (orgId: string) => ['org', orgId, 'notifications', 'unread-count'] as const,
};

export const NOTIFICATION_PAGE_SIZE = 30;

export function useNotifications(params: NotificationListParams) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: notificationKeys.list(orgId, params),
    queryFn: ({ pageParam, signal }) =>
      http.get<NotificationPage>(
        orgPath(orgId, 'notifications'),
        {
          filter: params.filter,
          type: params.types.length ? params.types : undefined,
          grouped: params.grouped ? 'true' : undefined,
          cursor: pageParam ?? undefined,
          limit: NOTIFICATION_PAGE_SIZE,
        },
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.pageInfo.hasMore ? last.pageInfo.nextCursor : undefined),
  });
}

export function useUnreadCount() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: notificationKeys.unreadCount(orgId),
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      http
        .get<{ data: { count: number } }>(
          orgPath(orgId, 'notifications', 'unread-count'),
          undefined,
          signal,
        )
        .then((r) => r.data.count),
  });
}

// ------------------------------------------------------------------------- pure cache helpers

function mapItems(
  data: NotificationPages,
  fn: (n: Notification) => Notification | null,
): NotificationPages {
  let changed = false;
  const pages = data.pages.map((page) => {
    const next: Notification[] = [];
    let pageChanged = false;
    for (const item of page.data) {
      const out = fn(item);
      if (out !== item) pageChanged = true;
      if (out) next.push(out);
    }
    if (!pageChanged) return page;
    changed = true;
    return { ...page, data: next };
  });
  return changed ? { ...data, pages } : data;
}

export function matchesList(n: Notification, params: NotificationListParams): boolean {
  if (params.types.length && !params.types.includes(n.type)) return false;
  if (params.filter === 'archived') return n.archivedAt !== null;
  if (n.archivedAt !== null) return false;
  if (params.filter === 'unread') return n.readAt === null;
  return true;
}

/**
 * Insert a new notification at the top of a list (no-op when it does not match the list or is
 * already present). In grouped lists it replaces the representative of its group and bumps the
 * group counts.
 */
export function insertNotification(
  data: NotificationPages,
  n: Notification,
  params: NotificationListParams,
): NotificationPages {
  if (!matchesList(n, params)) return data;
  if (data.pages.some((p) => p.data.some((x) => x.id === n.id))) return data;
  let previous: Notification | undefined;
  let next = data;
  if (params.grouped) {
    next = mapItems(data, (x) => {
      if (x.groupKey !== n.groupKey) return x;
      previous = x;
      return null;
    });
  }
  const item: Notification = params.grouped
    ? {
        ...n,
        group: {
          count: (previous?.group?.count ?? (previous ? 1 : 0)) + 1,
          unreadCount:
            (previous?.group?.unreadCount ?? (previous && !previous.readAt ? 1 : 0)) +
            (n.readAt ? 0 : 1),
        },
      }
    : n;
  const [first, ...rest] = next.pages;
  const firstPage: NotificationPage = first
    ? { ...first, data: [item, ...first.data] }
    : { data: [item], pageInfo: { nextCursor: null, hasMore: false } };
  return { ...next, pages: [firstPage, ...rest] };
}

/** Mark ids read/unread in place (group unread counters follow the representative item). */
export function applyReadChange(
  data: NotificationPages,
  ids: readonly string[],
  read: boolean,
  now: string,
): NotificationPages {
  const set = new Set(ids);
  return mapItems(data, (x) => {
    if (!set.has(x.id)) return x;
    const wasRead = x.readAt !== null;
    if (wasRead === read) return x;
    const group = x.group
      ? {
          ...x.group,
          unreadCount: read
            ? Math.max(0, x.group.unreadCount - 1)
            : Math.min(x.group.count, x.group.unreadCount + 1),
        }
      : undefined;
    return { ...x, readAt: read ? now : null, ...(group ? { group } : {}) };
  });
}

/**
 * Archive / unarchive ids. Items leaving the list's filter are removed (archiving also marks
 * read, as on the server); items entering it are not inserted — callers invalidate those lists.
 */
export function applyArchiveChange(
  data: NotificationPages,
  ids: readonly string[],
  archived: boolean,
  params: NotificationListParams,
  now: string,
): NotificationPages {
  const set = new Set(ids);
  const read = archived ? applyReadChange(data, ids, true, now) : data;
  return mapItems(read, (x) => {
    if (!set.has(x.id)) return x;
    if ((x.archivedAt !== null) === archived) return x;
    const updated = { ...x, archivedAt: archived ? now : null };
    return matchesList(updated, {
      ...params,
      filter: params.filter === 'archived' ? 'archived' : 'all',
    })
      ? updated
      : null;
  });
}

/** Every loaded notification across the given caches, deduplicated by id. */
export function collectLoaded(
  caches: ReadonlyArray<NotificationPages | undefined>,
): Map<string, Notification> {
  const out = new Map<string, Notification>();
  for (const c of caches)
    for (const p of c?.pages ?? []) for (const n of p.data) if (!out.has(n.id)) out.set(n.id, n);
  return out;
}

// ------------------------------------------------------------------------- cache plumbing

type ListEntry = [readonly unknown[], NotificationPages | undefined];

function listEntries(qc: QueryClient, orgId: string): ListEntry[] {
  return qc.getQueriesData<NotificationPages>({ queryKey: notificationKeys.lists(orgId) });
}

function paramsOf(key: readonly unknown[]): NotificationListParams | null {
  const p = key[4] as NotificationListParams | undefined;
  return p && typeof p === 'object' && 'filter' in p ? p : null;
}

function patchLists(
  qc: QueryClient,
  orgId: string,
  fn: (data: NotificationPages, params: NotificationListParams) => NotificationPages,
): void {
  for (const [key, data] of listEntries(qc, orgId)) {
    const params = paramsOf(key);
    if (!data || !params) continue;
    const next = fn(data, params);
    if (next !== data) qc.setQueryData(key, next);
  }
}

export type InboxChange =
  | { kind: 'read'; ids: string[] }
  | { kind: 'unread'; ids: string[] }
  | { kind: 'archive'; ids: string[] }
  | { kind: 'unarchive'; ids: string[] }
  | { kind: 'read-all' };

/** Apply a change to every cached list; returns how the unread count should move. */
function applyChange(qc: QueryClient, orgId: string, change: InboxChange): number {
  const now = new Date().toISOString();
  const loaded = collectLoaded(listEntries(qc, orgId).map(([, d]) => d));
  const inboxUnread = (id: string) => {
    const n = loaded.get(id);
    return n ? n.readAt === null && n.archivedAt === null : false;
  };
  switch (change.kind) {
    case 'read':
      patchLists(qc, orgId, (d) => applyReadChange(d, change.ids, true, now));
      return -change.ids.filter(inboxUnread).length;
    case 'unread':
      patchLists(qc, orgId, (d) => applyReadChange(d, change.ids, false, now));
      return change.ids.filter((id) => {
        const n = loaded.get(id);
        return n ? n.readAt !== null && n.archivedAt === null : false;
      }).length;
    case 'archive':
      patchLists(qc, orgId, (d, p) => applyArchiveChange(d, change.ids, true, p, now));
      return -change.ids.filter(inboxUnread).length;
    case 'unarchive':
      patchLists(qc, orgId, (d, p) => applyArchiveChange(d, change.ids, false, p, now));
      return 0;
    case 'read-all':
      patchLists(qc, orgId, (d, p) =>
        p.filter === 'archived'
          ? d
          : applyReadChange(
              d,
              d.pages.flatMap((pg) => pg.data.map((n) => n.id)),
              true,
              now,
            ),
      );
      return -Infinity;
  }
}

async function send(orgId: string, change: InboxChange): Promise<void> {
  const base = (...s: string[]) => orgPath(orgId, 'notifications', ...s);
  switch (change.kind) {
    case 'read':
      return void (await http.post(base('read'), { ids: change.ids }));
    case 'unread':
      return void (await http.post(base('unread'), { ids: change.ids }));
    case 'archive':
      return void (await http.post(base('archive'), { ids: change.ids }));
    case 'unarchive':
      // No bulk endpoint: one request per id (selections are at most one page).
      await Promise.all(change.ids.map((id) => http.post(base(id, 'unarchive'))));
      return;
    case 'read-all':
      return void (await http.post(base('read-all'), {}));
  }
}

/**
 * Optimistic inbox mutations: caches are patched immediately and restored if the request
 * fails (the caller shows a toast via `onError`).
 */
export function useInboxMutation(options: { onError?: (err: unknown) => void } = {}) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: InboxChange) => send(orgId, change),
    onMutate: async (change) => {
      await qc.cancelQueries({ queryKey: notificationKeys.all(orgId) });
      const snapshot = qc.getQueriesData({ queryKey: notificationKeys.all(orgId) });
      const delta = applyChange(qc, orgId, change);
      qc.setQueryData<number>(notificationKeys.unreadCount(orgId), (c) =>
        c === undefined ? c : Math.max(0, c + delta),
      );
      return { snapshot };
    },
    onError: (err, _change, context) => {
      for (const [key, data] of context?.snapshot ?? []) qc.setQueryData(key, data);
      options.onError?.(err);
    },
    onSettled: (_d, _e, change) => {
      void qc.invalidateQueries({ queryKey: notificationKeys.unreadCount(orgId) });
      // Items that entered a list we did not insert into (unarchive → inbox, archive → archived).
      if (change.kind === 'archive' || change.kind === 'unarchive') {
        for (const [key] of listEntries(qc, orgId)) {
          const p = paramsOf(key);
          if (p && (change.kind === 'archive') === (p.filter === 'archived'))
            void qc.invalidateQueries({ queryKey: key, exact: true });
        }
      }
    },
  });
}

// ------------------------------------------------------------------------------- realtime

type UpdatedData = { ids?: string[]; read?: boolean; archived?: boolean; allRead?: boolean };

/** Apply a realtime notification event to the caches (idempotent). */
export function applyRealtimeEvent(qc: QueryClient, orgId: string, event: RealtimeEvent): void {
  if (event.orgId !== orgId) return;
  if (event.type === 'notification.created') {
    const n = event.data as Notification;
    patchLists(qc, orgId, (d, p) => insertNotification(d, n, p));
  } else if (event.type === 'notification.updated') {
    const d = (event.data ?? {}) as UpdatedData;
    const ids = Array.isArray(d.ids) ? d.ids : [];
    if (typeof d.read === 'boolean')
      applyChange(qc, orgId, { kind: d.read ? 'read' : 'unread', ids });
    else if (typeof d.archived === 'boolean') {
      applyChange(qc, orgId, { kind: d.archived ? 'archive' : 'unarchive', ids });
      for (const [key] of listEntries(qc, orgId)) {
        const p = paramsOf(key);
        if (p && d.archived === (p.filter === 'archived'))
          void qc.invalidateQueries({ queryKey: key, exact: true });
      }
    }
  } else if (event.type === 'notification.read_all') {
    const d = (event.data ?? {}) as UpdatedData;
    const ids = Array.isArray(d.ids) ? d.ids : [];
    const now = new Date().toISOString();
    patchLists(qc, orgId, (data) => applyReadChange(data, ids, true, now));
  } else return;
  void qc.invalidateQueries({ queryKey: notificationKeys.unreadCount(orgId) });
}

export const NOTIFICATION_EVENTS = [
  'notification.created',
  'notification.updated',
  'notification.read_all',
] as const;

/** Keep notification caches live from the caller's user room. */
export function useNotificationsRealtime(userId: string | null | undefined): void {
  const orgId = useOrgId();
  const qc = useQueryClient();
  useRealtimeRoom(userId ? formatRoom('user', userId) : null, (event) =>
    applyRealtimeEvent(qc, orgId, event),
  );
}
