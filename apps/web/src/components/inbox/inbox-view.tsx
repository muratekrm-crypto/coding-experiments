'use client';

import { NOTIFICATION_TYPES, orgRoutes, orgUrl, type NotificationType } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Archive,
  ArchiveRestore,
  CheckCheck,
  Inbox,
  Keyboard,
  Mail,
  MailOpen,
  X,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { PageHeader } from '@/components/shell/page-header';
import { ShortcutsDialog, type ShortcutDoc } from '@/components/shell/shortcuts-dialog';
import { Button, IconButton } from '@/components/ui/button';
import { Badge, EmptyState, Skeleton, Switch } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import {
  matchesList,
  useInboxMutation,
  useNotifications,
  useNotificationsRealtime,
  useUnreadCount,
  type InboxChange,
  type Notification,
  type NotificationFilter,
  type NotificationListParams,
} from '@/lib/api/notifications';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRegisterCommands } from '@/lib/hooks/use-commands';
import { isTypingTarget, useHotkeys } from '@/lib/hooks/use-hotkeys';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useRealtimeRoom } from '@/lib/realtime/provider';
import { cn } from '@/lib/utils/cn';
import { actionTargets, inboxReducer, initialInboxState, selectAllState } from './inbox-state';
import { inboxQueryString, parseInboxParams } from './inbox-url';
import { notificationSummary, notificationTitle } from './notification-meta';
import { NotificationPreview } from './notification-preview';
import { NotificationRow } from './notification-row';
import { WIDE_QUERY, useMediaQuery } from './use-media-query';

const FILTERS: readonly NotificationFilter[] = ['all', 'unread', 'archived'];

/** Inbox page: header + filters (URL state) and the list for the current filters. */
export function InboxView() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const params = useMemo(
    () => parseInboxParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const unread = useUnreadCount();
  const count = unread.data ?? 0;
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const mutation = useInboxMutation({ onError: () => toast.error(t('inbox.errors.action')) });

  // Live cache updates (idempotent; the sidebar badge applies the same events).
  useNotificationsRealtime(user?.id);

  useEffect(() => {
    document.title = `${count ? t('inbox.documentTitle', { count }) : t('inbox.title')} · ${t('common.appName')}`;
  }, [count, t]);

  // Filters requested but maybe not yet reflected in the URL (router.replace is async), so
  // quick successive changes build on each other instead of on a stale URL.
  const requested = useRef(params);
  useEffect(() => {
    requested.current = params;
  }, [params]);
  const setParams = (next: Partial<NotificationListParams>) => {
    const merged = { ...requested.current, ...next };
    requested.current = merged;
    router.replace(`${pathname}${inboxQueryString(merged)}`, { scroll: false });
  };

  const markAllRead = () =>
    mutation.mutate(
      { kind: 'read-all' },
      { onSuccess: () => toast.success(t('inbox.done.allRead')) },
    );

  // "?" shows the shortcuts reference including the inbox keys. Capture phase so it runs before
  // the shell's global "?" handler (which skips events that were already handled).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      setShortcutsOpen(true);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);

  useRegisterCommands([
    {
      id: 'inbox:mark-all-read',
      title: t('inbox.actions.markAllRead'),
      group: t('inbox.title'),
      shortcut: 'shift+i',
      icon: <CheckCheck className="h-4 w-4" />,
      run: markAllRead,
    },
    {
      id: 'inbox:shortcuts',
      title: t('inbox.actions.shortcuts'),
      group: t('inbox.title'),
      icon: <Keyboard className="h-4 w-4" />,
      run: () => setShortcutsOpen(true),
    },
    ...FILTERS.map((f) => ({
      id: `inbox:filter:${f}`,
      title: `${t('inbox.title')}: ${t(`inbox.filters.${f}`)}`,
      group: t('inbox.title'),
      icon: <Inbox className="h-4 w-4" />,
      run: () => setParams({ filter: f }),
    })),
  ]);

  const shortcutDocs: ShortcutDoc[] = [
    { keys: 'j', description: t('inbox.shortcuts.next'), group: t('inbox.shortcuts.group') },
    { keys: 'k', description: t('inbox.shortcuts.previous'), group: t('inbox.shortcuts.group') },
    { keys: 'Enter', description: t('inbox.shortcuts.open'), group: t('inbox.shortcuts.group') },
    { keys: 'e', description: t('inbox.shortcuts.archive'), group: t('inbox.shortcuts.group') },
    { keys: 'u', description: t('inbox.shortcuts.toggleRead'), group: t('inbox.shortcuts.group') },
    { keys: 'x', description: t('inbox.shortcuts.select'), group: t('inbox.shortcuts.group') },
    {
      keys: 'shift+i',
      description: t('inbox.shortcuts.markAllRead'),
      group: t('inbox.shortcuts.group'),
    },
    { keys: 'Esc', description: t('inbox.shortcuts.clear'), group: t('inbox.shortcuts.group') },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title={t('inbox.title')}
        icon={<Inbox className="h-4 w-4" />}
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<CheckCheck className="h-4 w-4" />}
              disabled={count === 0 || mutation.isPending}
              onClick={markAllRead}
            >
              <span className="hidden sm:inline">{t('inbox.actions.markAllRead')}</span>
              <span className="sr-only sm:hidden">{t('inbox.actions.markAllRead')}</span>
            </Button>
            <IconButton
              label={t('inbox.actions.shortcuts')}
              icon={<Keyboard className="h-4 w-4" />}
              onClick={() => setShortcutsOpen(true)}
            />
          </>
        }
      >
        {count > 0 ? <Badge tone="accent">{t('inbox.unreadCount', { count })}</Badge> : null}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2 sm:px-6">
        <div
          role="group"
          aria-label={t('inbox.filters.label')}
          className="inline-flex rounded-md border border-border bg-surface-2 p-0.5"
        >
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={params.filter === f}
              onClick={() => setParams({ filter: f })}
              className={cn(
                'rounded px-2.5 py-1 text-sm font-medium',
                params.filter === f
                  ? 'bg-surface text-fg shadow-sm'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              {t(`inbox.filters.${f}`)}
            </button>
          ))}
        </div>
        <div className="w-44">
          <Select<'all' | NotificationType>
            aria-label={t('inbox.typeFilter.label')}
            value={params.types.length === 1 ? params.types[0] : 'all'}
            onValueChange={(v) => setParams({ types: v === 'all' ? [] : [v] })}
            options={[
              { value: 'all', label: t('inbox.typeFilter.all') },
              ...NOTIFICATION_TYPES.map((type) => ({
                value: type,
                label: t(`inbox.types.${type}`),
              })),
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="inbox-grouped"
            checked={params.grouped}
            onCheckedChange={(grouped) => setParams({ grouped })}
          />
          <label htmlFor="inbox-grouped" className="text-sm text-fg-muted">
            {t('inbox.grouped')}
          </label>
        </div>
      </div>

      <InboxList
        key={inboxQueryString(params)}
        params={params}
        mutation={mutation}
        onMarkAllRead={markAllRead}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} extra={shortcutDocs} />
    </div>
  );
}

type Mutation = ReturnType<typeof useInboxMutation>;

function InboxList({
  params,
  mutation,
  onMarkAllRead,
}: {
  params: NotificationListParams;
  mutation: Mutation;
  onMarkAllRead: () => void;
}) {
  const { t } = useI18n();
  const { org } = useOrg();
  const { user } = useAuth();
  const wide = useMediaQuery(WIDE_QUERY);
  const list = useNotifications(params);
  const rows = useMemo(() => list.data?.pages.flatMap((p) => p.data) ?? [], [list.data]);
  const ids = useMemo(() => rows.map((r) => r.id), [rows]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const [state, dispatch] = useReducer(inboxReducer, initialInboxState);
  const [announcement, setAnnouncement] = useState('');
  const [focusTick, setFocusTick] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const archivedView = params.filter === 'archived';

  useEffect(() => dispatch({ type: 'sync', ids }), [ids]);

  // Without access there is nothing to open: the row only opens its preview.
  const hrefOf = (n: Notification) =>
    orgUrl(org.slug, n.accessible ? n.data.url : orgRoutes.inbox());

  const run = (change: InboxChange) => mutation.mutate(change);
  const toggleRead = (targets: string[]) => {
    const items = targets.map((id) => byId.get(id)).filter((n): n is Notification => !!n);
    if (!items.length) return;
    const anyUnread = items.some((n) => n.readAt === null);
    run({ kind: anyUnread ? 'read' : 'unread', ids: items.map((n) => n.id) });
  };
  const archive = (targets: string[]) => {
    if (!targets.length) return;
    run({ kind: archivedView ? 'unarchive' : 'archive', ids: targets });
  };
  const markReadIfUnread = (n: Notification) => {
    if (n.readAt === null) run({ kind: 'read', ids: [n.id] });
  };

  const onOpen = (n: Notification, e: MouseEvent<HTMLAnchorElement>) => {
    markReadIfUnread(n);
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (wide) {
      e.preventDefault();
      dispatch({ type: 'open', id: n.id });
    }
  };

  // Announce realtime arrivals that match the current filters.
  useRealtimeRoom(user ? formatRoom('user', user.id) : null, (event) => {
    if (event.type !== 'notification.created' || event.orgId !== org.organizationId) return;
    const n = event.data as Notification;
    if (!n || typeof n !== 'object' || !matchesList(n, params)) return;
    setAnnouncement(
      t('inbox.live.new', { summary: notificationSummary(t, n), title: notificationTitle(t, n) }),
    );
  });

  // The virtualizer is read during render only; nothing memoized depends on its functions.
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual is not compiler-safe
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 84,
    overscan: 8,
    getItemKey: (i) => rows[i]?.id ?? i,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastIndex = virtualItems.at(-1)?.index ?? -1;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && lastIndex >= rows.length - 5) void fetchNextPage();
  }, [lastIndex, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Move DOM focus with the keyboard focus (j/k, or after the focused row was removed) — but
  // never steal focus from elsewhere on the page.
  const wantFocus = useRef(false);
  useEffect(() => {
    const id = state.focusedId;
    if (!id) return;
    const index = ids.indexOf(id);
    if (index === -1) return;
    const active = document.activeElement;
    const inList =
      !active || active === document.body || (listRef.current?.contains(active) ?? false);
    if (!wantFocus.current && !inList) return;
    wantFocus.current = false;
    virtualizer.scrollToIndex(index, { align: 'auto' });
    const frame = requestAnimationFrame(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-row-link="${id}"]`);
      if (el && document.activeElement !== el) el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on focus moves only
  }, [state.focusedId, focusTick]);

  const move = (delta: number) => {
    wantFocus.current = true;
    dispatch({ type: 'move', delta });
    setFocusTick((n) => n + 1);
  };

  useHotkeys([
    { keys: 'j', handler: () => move(1) },
    { keys: 'k', handler: () => move(-1) },
    { keys: 'e', handler: () => archive(actionTargets(state)) },
    { keys: 'u', handler: () => toggleRead(actionTargets(state)) },
    { keys: 'x', handler: () => dispatch({ type: 'toggle' }) },
    { keys: 'shift+i', handler: onMarkAllRead },
    {
      keys: 'escape',
      enabled: state.selected.length > 0 || state.openId !== null,
      handler: () => dispatch({ type: state.selected.length ? 'clear' : 'close' }),
    },
  ]);

  // Arrow keys / Home / End inside the list (in addition to j/k anywhere on the page).
  const onListKeyDown = (e: ReactKeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Home: () => {
        wantFocus.current = true;
        dispatch({ type: 'first' });
        setFocusTick((n) => n + 1);
      },
      End: () => {
        wantFocus.current = true;
        dispatch({ type: 'last' });
        setFocusTick((n) => n + 1);
      },
    };
    const fn = keys[e.key];
    if (fn && !e.altKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      fn();
    }
  };

  const allState = selectAllState(state);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = allState === 'indeterminate';
  }, [allState]);

  const selectedTargets = actionTargets({ ...state, focusedId: null });
  const opened = state.openId ? (byId.get(state.openId) ?? null) : null;

  let body: ReactNode;
  if (list.isLoading) {
    body = (
      <div className="flex flex-col gap-2 p-4" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
        <span className="sr-only">{t('common.loading')}</span>
      </div>
    );
  } else if (list.isError) {
    body = (
      <EmptyState
        title={t('inbox.errors.load')}
        action={
          <Button variant="secondary" onClick={() => void list.refetch()}>
            {t('common.retry')}
          </Button>
        }
      />
    );
  } else if (rows.length === 0) {
    const filtered = params.types.length > 0;
    const key = params.filter;
    body = (
      <EmptyState
        icon={<Inbox className="h-8 w-8" />}
        title={filtered ? t('inbox.empty.filteredTitle') : t(`inbox.empty.${key}Title`)}
        body={filtered ? undefined : t(`inbox.empty.${key}Body`)}
      />
    );
  } else {
    body = (
      <ul
        ref={listRef}
        aria-label={t('inbox.listLabel')}
        aria-busy={isFetchingNextPage || undefined}
        onKeyDown={onListKeyDown}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualItems.map((item) => {
          const n = rows[item.index]!;
          return (
            <li
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              aria-setsize={hasNextPage ? -1 : rows.length}
              aria-posinset={item.index + 1}
              className="absolute left-0 top-0 w-full"
              style={{ transform: `translateY(${item.start}px)` }}
            >
              <NotificationRow
                notification={n}
                href={hrefOf(n)}
                focused={state.focusedId === n.id || (!state.focusedId && item.index === 0)}
                open={state.openId === n.id}
                selected={state.selected.includes(n.id)}
                archivedView={archivedView}
                onOpen={(e) => onOpen(n, e)}
                onFocusRow={() => dispatch({ type: 'focus', id: n.id })}
                onToggleSelect={(range) =>
                  dispatch(range ? { type: 'selectRange', id: n.id } : { type: 'toggle', id: n.id })
                }
                onToggleRead={() => toggleRead([n.id])}
                onArchive={() => archive([n.id])}
              />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label={t('inbox.toolbarLabel')}
        className="flex min-h-11 flex-wrap items-center gap-2 border-b border-border px-4 py-1.5 sm:px-6"
      >
        <input
          ref={selectAllRef}
          type="checkbox"
          checked={allState === true}
          disabled={rows.length === 0}
          onChange={() => dispatch({ type: 'toggleAll' })}
          aria-label={t('inbox.actions.selectAll')}
          className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
        />
        {selectedTargets.length > 0 ? (
          <>
            <span className="text-sm font-medium" aria-live="polite">
              {t('inbox.selected', { count: selectedTargets.length })}
            </span>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<MailOpen className="h-4 w-4" />}
              onClick={() => {
                run({ kind: 'read', ids: selectedTargets });
                dispatch({ type: 'clear' });
              }}
            >
              {t('inbox.actions.markRead')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Mail className="h-4 w-4" />}
              onClick={() => {
                run({ kind: 'unread', ids: selectedTargets });
                dispatch({ type: 'clear' });
              }}
            >
              {t('inbox.actions.markUnread')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={
                archivedView ? (
                  <ArchiveRestore className="h-4 w-4" />
                ) : (
                  <Archive className="h-4 w-4" />
                )
              }
              onClick={() => {
                archive(selectedTargets);
                dispatch({ type: 'clear' });
              }}
            >
              {archivedView ? t('inbox.actions.unarchive') : t('inbox.actions.archive')}
            </Button>
            <IconButton
              size="icon-sm"
              label={t('inbox.actions.clearSelection')}
              icon={<X className="h-4 w-4" />}
              onClick={() => dispatch({ type: 'clear' })}
            />
          </>
        ) : (
          <span className="text-xs text-fg-subtle">{t('inbox.listLabel')}</span>
        )}
      </div>
      <div className="flex min-h-0 flex-1">
        <div
          ref={scrollRef}
          className={cn(
            'min-h-0 flex-1 overflow-y-auto',
            wide && 'max-w-[50%] border-r border-border',
          )}
        >
          {body}
          {isFetchingNextPage ? (
            <div className="p-3">
              <Skeleton className="h-14 w-full" />
            </div>
          ) : null}
        </div>
        {wide ? (
          <section aria-label={t('inbox.preview.label')} className="min-h-0 flex-1 overflow-y-auto">
            <NotificationPreview
              notification={opened}
              href={opened ? hrefOf(opened) : null}
              archivedView={archivedView}
              onToggleRead={() => opened && toggleRead([opened.id])}
              onArchive={() => opened && archive([opened.id])}
              onClose={() => dispatch({ type: 'close' })}
            />
          </section>
        ) : null}
      </div>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
    </>
  );
}
