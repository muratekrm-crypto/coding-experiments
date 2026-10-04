import { QueryClient } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyArchiveChange,
  applyReadChange,
  applyRealtimeEvent,
  insertNotification,
  matchesList,
  notificationKeys,
  type Notification,
  type NotificationListParams,
  type NotificationPages,
} from '@/lib/api/notifications';
import { I18nProvider } from '@/lib/i18n/provider';
import { NotificationRow } from '../notification-row';
import { groupDescription, notificationSummary, notificationTitle } from '../notification-meta';
import { translate } from '@/lib/i18n';

afterEach(cleanup);

const ORG = '00000000-0000-4000-8000-000000000001';
const NOW = '2026-10-04T10:00:00.000Z';
let seq = 0;

function notif(over: Partial<Notification> = {}): Notification {
  seq += 1;
  return {
    id: over.id ?? `0190a000-0000-7000-8000-${String(seq).padStart(12, '0')}`,
    type: 'mention',
    actor: { id: '00000000-0000-4000-8000-0000000000a1', name: 'Ada Lovelace', avatarUrl: null },
    entityType: 'issue',
    entityId: '00000000-0000-4000-8000-0000000000e1',
    groupKey: 'issue:e1',
    data: { title: 'Fix login', identifier: 'ENG-42', url: '/issue/ENG-42', excerpt: 'hey @you' },
    accessible: true,
    readAt: null,
    archivedAt: null,
    createdAt: NOW,
    ...over,
  };
}

const pages = (...lists: Notification[][]): NotificationPages => ({
  pages: lists.map((data, i) => ({
    data,
    pageInfo: { nextCursor: i < lists.length - 1 ? `c${i}` : null, hasMore: i < lists.length - 1 },
  })),
  pageParams: lists.map((_, i) => (i === 0 ? null : `c${i - 1}`)),
});

const ALL: NotificationListParams = { filter: 'all', types: [], grouped: false };
const ids = (d: NotificationPages) => d.pages.flatMap((p) => p.data.map((n) => n.id));

describe('matchesList', () => {
  it('applies filter and type', () => {
    const n = notif();
    expect(matchesList(n, ALL)).toBe(true);
    expect(matchesList(n, { ...ALL, filter: 'unread' })).toBe(true);
    expect(matchesList({ ...n, readAt: NOW }, { ...ALL, filter: 'unread' })).toBe(false);
    expect(matchesList(n, { ...ALL, filter: 'archived' })).toBe(false);
    expect(matchesList({ ...n, archivedAt: NOW }, { ...ALL, filter: 'archived' })).toBe(true);
    expect(matchesList(n, { ...ALL, types: ['assignment'] })).toBe(false);
  });
});

describe('insertNotification (realtime arrivals)', () => {
  it('prepends to the first page once (idempotent)', () => {
    const a = notif();
    const b = notif();
    const data = pages([a]);
    const once = insertNotification(data, b, ALL);
    expect(ids(once)).toEqual([b.id, a.id]);
    expect(insertNotification(once, b, ALL)).toBe(once);
  });

  it('skips lists the notification does not belong to', () => {
    const data = pages([notif()]);
    expect(insertNotification(data, notif(), { ...ALL, filter: 'archived' })).toBe(data);
    expect(
      insertNotification(data, notif({ type: 'comment' }), { ...ALL, types: ['mention'] }),
    ).toBe(data);
  });

  it('replaces the group representative and bumps group counts in grouped lists', () => {
    const grouped = { ...ALL, grouped: true };
    const old = notif({ groupKey: 'issue:x', readAt: NOW, group: { count: 2, unreadCount: 0 } });
    const other = notif({ groupKey: 'issue:y', group: { count: 1, unreadCount: 1 } });
    const data = pages([other, old]);
    const fresh = notif({ groupKey: 'issue:x' });
    const next = insertNotification(data, fresh, grouped);
    expect(ids(next)).toEqual([fresh.id, other.id]);
    expect(next.pages[0]!.data[0]!.group).toEqual({ count: 3, unreadCount: 1 });
    const brandNew = insertNotification(next, notif({ groupKey: 'issue:z' }), grouped);
    expect(brandNew.pages[0]!.data[0]!.group).toEqual({ count: 1, unreadCount: 1 });
  });
});

describe('read / archive changes', () => {
  it('marks read and unread in place, adjusting group unread counts', () => {
    const a = notif({ group: { count: 3, unreadCount: 2 } });
    const read = applyReadChange(pages([a]), [a.id], true, NOW);
    expect(read.pages[0]!.data[0]).toMatchObject({ readAt: NOW, group: { unreadCount: 1 } });
    expect(applyReadChange(read, [a.id], true, NOW)).toBe(read); // idempotent echo
    const unread = applyReadChange(read, [a.id], false, NOW);
    expect(unread.pages[0]!.data[0]).toMatchObject({ readAt: null, group: { unreadCount: 2 } });
  });

  it('archiving removes rows from inbox lists (across pages) and marks them read', () => {
    const [a, b, c] = [notif(), notif(), notif()];
    const data = pages([a, b], [c]);
    const next = applyArchiveChange(data, [b.id, c.id], true, ALL, NOW);
    expect(ids(next)).toEqual([a.id]);
    const archivedList = { ...ALL, filter: 'archived' as const };
    const inArchive = applyArchiveChange(pages([a]), [a.id], true, archivedList, NOW);
    expect(inArchive.pages[0]!.data[0]).toMatchObject({ archivedAt: NOW, readAt: NOW });
  });

  it('unarchiving removes rows from the archived list', () => {
    const a = notif({ archivedAt: NOW, readAt: NOW });
    const next = applyArchiveChange(pages([a]), [a.id], false, { ...ALL, filter: 'archived' }, NOW);
    expect(ids(next)).toEqual([]);
  });

  it('keeps read rows visible in the unread list until it is refetched', () => {
    const a = notif();
    const next = applyReadChange(pages([a]), [a.id], true, NOW);
    expect(ids(next)).toEqual([a.id]);
  });
});

describe('applyRealtimeEvent', () => {
  function client(lists: Array<[NotificationListParams, NotificationPages]>) {
    const qc = new QueryClient();
    for (const [p, d] of lists) qc.setQueryData(notificationKeys.list(ORG, p), d);
    qc.setQueryData(notificationKeys.unreadCount(ORG), 1);
    return qc;
  }
  const event = (type: string, data: unknown, orgId = ORG) => ({
    id: 'e1',
    type,
    orgId,
    actorId: null,
    data,
    ts: NOW,
  });

  it('inserts created notifications into matching lists only', () => {
    const a = notif();
    const qc = client([
      [ALL, pages([a])],
      [{ ...ALL, filter: 'archived' }, pages([])],
    ]);
    const fresh = notif();
    applyRealtimeEvent(qc, ORG, event('notification.created', fresh));
    expect(ids(qc.getQueryData(notificationKeys.list(ORG, ALL))!)).toEqual([fresh.id, a.id]);
    expect(
      ids(qc.getQueryData(notificationKeys.list(ORG, { ...ALL, filter: 'archived' }))!),
    ).toEqual([]);
  });

  it('ignores events of other organizations', () => {
    const qc = client([[ALL, pages([])]]);
    applyRealtimeEvent(qc, ORG, event('notification.created', notif(), 'other-org'));
    expect(ids(qc.getQueryData(notificationKeys.list(ORG, ALL))!)).toEqual([]);
  });

  it('applies updated (read / archived) and read_all events', () => {
    const [a, b] = [notif(), notif()];
    const qc = client([[ALL, pages([a, b])]]);
    applyRealtimeEvent(qc, ORG, event('notification.updated', { ids: [a.id], read: true }));
    let list = qc.getQueryData<NotificationPages>(notificationKeys.list(ORG, ALL))!;
    expect(list.pages[0]!.data[0]!.readAt).not.toBeNull();
    applyRealtimeEvent(qc, ORG, event('notification.updated', { ids: [a.id], archived: true }));
    list = qc.getQueryData<NotificationPages>(notificationKeys.list(ORG, ALL))!;
    expect(ids(list)).toEqual([b.id]);
    applyRealtimeEvent(qc, ORG, event('notification.read_all', { ids: [b.id], allRead: true }));
    list = qc.getQueryData<NotificationPages>(notificationKeys.list(ORG, ALL))!;
    expect(list.pages[0]!.data[0]!.readAt).not.toBeNull();
  });
});

function withI18n(children: ReactNode) {
  return (
    <I18nProvider initialLocale="en" timeZone="UTC">
      {children}
    </I18nProvider>
  );
}

describe('notification display', () => {
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate('en', key, vars);

  it('summarizes by type, with the target state for status changes', () => {
    expect(notificationSummary(t, notif({ type: 'assignment' }))).toBe('Ada Lovelace assigned you');
    expect(
      notificationSummary(
        t,
        notif({ type: 'status_change', data: { title: 'x', url: '/x', toState: 'Done' } }),
      ),
    ).toBe('Ada Lovelace moved it to Done');
    expect(notificationSummary(t, notif({ type: 'mention', actor: null }))).toBe(
      'Someone mentioned you',
    );
  });

  it('describes groups only when they hold more than one notification', () => {
    expect(groupDescription(t, notif())).toBeNull();
    expect(groupDescription(t, notif({ group: { count: 1, unreadCount: 1 } }))).toBeNull();
    expect(groupDescription(t, notif({ group: { count: 3, unreadCount: 2 } }))).toBe(
      '3 notifications, 2 unread',
    );
    expect(groupDescription(t, notif({ group: { count: 4, unreadCount: 0 } }))).toBe(
      '4 notifications, all read',
    );
  });

  function renderRow(n: Notification, extra: Partial<Parameters<typeof NotificationRow>[0]> = {}) {
    const props = {
      notification: n,
      href: '/acme/issue/ENG-42',
      focused: true,
      open: false,
      selected: false,
      archivedView: false,
      onOpen: vi.fn(),
      onFocusRow: vi.fn(),
      onToggleSelect: vi.fn(),
      onToggleRead: vi.fn(),
      onArchive: vi.fn(),
      ...extra,
    };
    render(withI18n(<NotificationRow {...props} />));
    return props;
  }

  it('renders a grouped unread row with text (not only color) for its state', () => {
    renderRow(notif({ group: { count: 3, unreadCount: 2 } }));
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/acme/issue/ENG-42');
    expect(link).toHaveTextContent('Ada Lovelace mentioned you');
    expect(link).toHaveTextContent('ENG-42 Fix login');
    expect(link).toHaveTextContent('3 notifications, 2 unread');
    expect(link).toHaveTextContent('Unread');
    expect(screen.getByRole('button', { name: 'Mark as read' })).toBeInTheDocument();
  });

  it('a notification whose subject is no longer accessible shows no title or excerpt', () => {
    const n = notif({ accessible: false, data: { title: '', url: '' } });
    expect(notificationTitle(t, n)).toBe('No longer available to you');
    renderRow(n);
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('Ada Lovelace mentioned you');
    expect(link).toHaveTextContent('No longer available to you');
    expect(link).not.toHaveTextContent('Fix login');
    expect(link).not.toHaveTextContent('hey @you');
  });

  it('read rows offer "mark as unread"; the archived view offers "move to inbox"', () => {
    renderRow(notif({ readAt: NOW }), { archivedView: true });
    expect(screen.queryByText('Unread')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mark as unread' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move to inbox' })).toBeInTheDocument();
  });

  it('wires row actions and selection (shift = range)', async () => {
    const user = userEvent.setup();
    const props = renderRow(notif());
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    expect(props.onArchive).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('checkbox', { name: 'Select: ENG-42 Fix login' }));
    expect(props.onToggleSelect).toHaveBeenLastCalledWith(false);
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('checkbox'));
    await user.keyboard('{/Shift}');
    expect(props.onToggleSelect).toHaveBeenLastCalledWith(true);
  });

  it('only the focused row is in the tab order (roving tabindex)', () => {
    renderRow(notif(), { focused: false });
    expect(screen.getByRole('link')).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('checkbox')).toHaveAttribute('tabindex', '-1');
  });
});
