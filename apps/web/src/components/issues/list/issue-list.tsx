'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronDown, ChevronRight, Inbox } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { orgRoutes, orgUrl, todayInTimeZone } from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { useIssueMutations, type IssueSort, type IssueSummary } from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import {
  useIssueActionsController,
  useIssuePermissions,
  type PickerKind,
} from '../actions/issue-actions';
import { AssigneeAvatar, PriorityIcon, StatusIcon } from '../display';
import {
  flattenGroups,
  groupIssues,
  NONE_KEY,
  pruneSelection,
  selectRange,
  sortIssues,
  toggleInSet,
  type GroupBy,
  type IssueGroup,
  type ListRow,
  type ViewColumn,
} from '../issue-model';
import { useIssueShortcuts } from '../keyboard';
import { BulkActionBar } from './bulk-action-bar';
import { IssueRow, ROW_HEIGHT } from './issue-row';

const HEADER_HEIGHT = 36;

export interface IssueListProps {
  /** Issues to show (pending optimistic changes already applied). */
  issues: readonly IssueSummary[];
  groupBy: GroupBy;
  sort: IssueSort;
  order: 'asc' | 'desc';
  columns: readonly ViewColumn[];
  /** Workflow states known to the page (orders state groups by position). */
  states?: readonly workflowsContract.WorkflowState[];
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Shown when there are no issues. */
  empty?: ReactNode;
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}

/**
 * Virtualized, grouped, multi-select issue list with keyboard navigation:
 * J/K or ↑/↓ move, Enter opens, X toggles selection (Shift+J/K extends), Mod+A selects all,
 * Escape clears, S/A/P/L open the status/assignee/priority/labels picker for the selection
 * (or the focused issue). Must be rendered inside `IssueActionsProvider`.
 */
export function IssueList({
  issues,
  groupBy,
  sort,
  order,
  columns,
  states,
  isLoading,
  error,
  onRetry,
  empty,
  label,
  className,
}: IssueListProps) {
  const { t, timeZone } = useI18n();
  const router = useRouter();
  const { org } = useOrg();
  const mutations = useIssueMutations();
  const controller = useIssueActionsController();
  const permissions = useIssuePermissions();
  const hintId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [rawSelection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [anchor, setAnchor] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const groups = useMemo(
    () => groupIssues(sortIssues(issues, sort, order), groupBy, { states }),
    [issues, sort, order, groupBy, states],
  );
  const rows = useMemo(() => flattenGroups(groups, collapsed), [groups, collapsed]);
  const issueRows = useMemo(
    () => rows.filter((r): r is Extract<ListRow, { type: 'issue' }> => r.type === 'issue'),
    [rows],
  );
  const visibleIds = useMemo(() => new Set(issues.map((i) => i.id)), [issues]);
  // Selection never holds issues that left the view (filtered out, archived, deleted).
  const selection = useMemo(
    () => pruneSelection(rawSelection, visibleIds),
    [rawSelection, visibleIds],
  );
  const today = useMemo(() => todayInTimeZone(timeZone), [timeZone]);

  // React Compiler is not enabled; rows are memoized by hand and receive plain values only.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => (rows[i]?.type === 'header' ? HEADER_HEIGHT : ROW_HEIGHT),
    overscan: 12,
    getItemKey: (i) => rows[i]?.key ?? i,
  });

  // Latest values for stable callbacks (memoized rows must not re-render on every change).
  const latest = useRef({ issueRows, anchor, selection });
  useEffect(() => {
    latest.current = { issueRows, anchor, selection };
  });

  const onToggle = useCallback((issueId: string, rowKey: string, range: boolean) => {
    const { issueRows: order, anchor: a, selection: sel } = latest.current;
    if (range && a) {
      const keys = order.map((r) => r.key);
      const from = keys.indexOf(a);
      const to = keys.indexOf(rowKey);
      if (from !== -1 && to !== -1) {
        setSelection(
          selectRange(
            order.map((r) => r.issue.id),
            from,
            to,
            sel,
          ),
        );
        setActiveKey(rowKey);
        return;
      }
    }
    setSelection(toggleInSet(sel, issueId));
    setAnchor(rowKey);
    setActiveKey(rowKey);
  }, []);
  const onActivate = useCallback((rowKey: string) => setActiveKey(rowKey), []);
  const clearSelection = useCallback(() => {
    setSelection(new Set());
    controller.clearBulk();
  }, [controller]);
  const onOpen = useCallback(
    (issue: IssueSummary) => router.push(orgUrl(org.slug, orgRoutes.issue(issue.identifier))),
    [router, org.slug],
  );

  const focusRow = useCallback(
    (rowKey: string) => {
      const index = rows.findIndex((r) => r.key === rowKey);
      if (index === -1) return;
      setActiveKey(rowKey);
      virtualizer.scrollToIndex(index, { align: 'auto' });
      let tries = 0;
      const attempt = () => {
        const row = listRef.current?.querySelector<HTMLElement>(
          `[data-row-key="${CSS.escape(rowKey)}"]`,
        );
        // Issue rows: the title link; group headers: their collapse button.
        const el =
          row?.querySelector<HTMLElement>('[data-row-link]') ??
          row?.querySelector<HTMLElement>('h2 button[aria-expanded]');
        if (el) el.focus({ preventScroll: true });
        else if (tries++ < 5) requestAnimationFrame(attempt);
      };
      requestAnimationFrame(attempt);
    },
    [rows, virtualizer],
  );

  /** J/K/arrows walk the issue rows (group headers are reached with Tab). */
  const move = (delta: number, extend: boolean): boolean => {
    if (issueRows.length === 0) return false;
    const current = activeKey ? issueRows.findIndex((r) => r.key === activeKey) : -1;
    const next =
      current === -1
        ? delta > 0
          ? 0
          : issueRows.length - 1
        : Math.max(0, Math.min(issueRows.length - 1, current + delta));
    const row = issueRows[next]!;
    if (extend) {
      const sel = new Set(selection);
      const cur = issueRows[current];
      if (cur) sel.add(cur.issue.id);
      sel.add(row.issue.id);
      setSelection(sel);
      if (!anchor && cur) setAnchor(cur.key);
    }
    focusRow(row.key);
    return true;
  };

  const inList = (e: KeyboardEvent) =>
    !!listRef.current && e.target instanceof Node && listRef.current.contains(e.target);
  /** Page-level keys work anywhere except inside popups (dialogs, menus, pickers). */
  const onPage = (e: KeyboardEvent) =>
    inList(e) ||
    !(e.target instanceof Element) ||
    !e.target.closest('[role="dialog"],[role="menu"],[role="listbox"],[role="toolbar"]');
  const activeRow = rows.find((r) => r.key === activeKey);
  const targets = (): IssueSummary[] =>
    selection.size
      ? issues.filter((i) => selection.has(i.id))
      : activeRow?.type === 'issue'
        ? [activeRow.issue]
        : [];

  const pick = (kind: PickerKind) => (e: KeyboardEvent) => {
    if (!onPage(e)) return false;
    const list = targets().filter((i) => permissions(i).canUpdate);
    if (list.length) controller.openPicker(kind, list);
    return list.length > 0;
  };
  useIssueShortcuts({
    j: (e) => onPage(e) && move(1, false),
    k: (e) => onPage(e) && move(-1, false),
    'shift+j': (e) => onPage(e) && move(1, true),
    'shift+k': (e) => onPage(e) && move(-1, true),
    arrowdown: (e) => inList(e) && move(1, false),
    arrowup: (e) => inList(e) && move(-1, false),
    'shift+arrowdown': (e) => inList(e) && move(1, true),
    'shift+arrowup': (e) => inList(e) && move(-1, true),
    home: (e) => inList(e) && move(-rows.length, false),
    end: (e) => inList(e) && move(rows.length, false),
    x: (e) => {
      if (!onPage(e) || activeRow?.type !== 'issue') return false;
      onToggle(activeRow.issue.id, activeRow.key, false);
      return true;
    },
    'mod+a': (e) => {
      if (!inList(e) || issueRows.length === 0) return false;
      setSelection(new Set(issueRows.map((r) => r.issue.id)));
      return true;
    },
    escape: () => {
      if (selection.size === 0) return false;
      clearSelection();
      return true;
    },
    s: pick('status'),
    a: pick('assignee'),
    p: pick('priority'),
    l: pick('labels'),
  });

  // Default the roving focus target to the first row so the list has one tab stop.
  const tabKey =
    activeKey && issueRows.some((r) => r.key === activeKey)
      ? activeKey
      : (issueRows[0]?.key ?? null);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-4" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center text-sm">
        <p className="text-danger">{t('issues.loadError')}</p>
        {onRetry ? (
          <Button size="sm" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        ) : null}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <>
        {empty ?? (
          <EmptyState
            icon={<Inbox className="h-8 w-8" />}
            title={t('issues.empty')}
            body={t('issues.emptyBody')}
          />
        )}
      </>
    );
  }

  const items = virtualizer.getVirtualItems();
  let position = 0;
  const positions = new Map<string, number>();
  for (const r of issueRows) positions.set(r.key, ++position);

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', className)}>
      <p id={hintId} className="sr-only">
        {t('issues.list.hint')}
      </p>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto" data-testid="issue-list-scroll">
        <div
          ref={listRef}
          role="list"
          aria-label={label ?? t('issues.list.label')}
          aria-describedby={hintId}
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {items.map((item) => {
            const row = rows[item.index]!;
            const style = {
              position: 'absolute' as const,
              top: 0,
              left: 0,
              width: '100%',
              height: item.size,
              transform: `translateY(${item.start}px)`,
            };
            if (row.type === 'header') {
              return (
                <GroupHeader
                  key={row.key}
                  group={row.group}
                  collapsed={row.collapsed}
                  rowKey={row.key}
                  style={style}
                  onToggle={() => setCollapsed((c) => toggleInSet(c, row.group.key))}
                />
              );
            }
            return (
              <IssueRow
                key={row.key}
                rowKey={row.key}
                issue={row.issue}
                posInSet={positions.get(row.key) ?? 0}
                setSize={issueRows.length}
                selected={selection.has(row.issue.id)}
                active={tabKey === row.key}
                columns={columns}
                slug={org.slug}
                today={today}
                canUpdate={permissions(row.issue).canUpdate}
                mutations={mutations}
                onToggle={onToggle}
                onActivate={onActivate}
                onOpen={onOpen}
                start={item.start}
                size={item.size}
              />
            );
          })}
        </div>
      </div>
      {selection.size > 0 ? (
        <BulkActionBar
          issues={issues.filter((i) => selection.has(i.id))}
          total={issueRows.length}
          onSelectAll={() => setSelection(new Set(issueRows.map((r) => r.issue.id)))}
          onClear={clearSelection}
        />
      ) : null}
    </div>
  );
}

const GroupHeader = memo(function GroupHeader({
  group,
  collapsed,
  rowKey,
  style,
  onToggle,
}: {
  group: IssueGroup;
  collapsed: boolean;
  rowKey: string;
  style: React.CSSProperties;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const name = useGroupName(group);
  return (
    <div
      role="listitem"
      data-row-key={rowKey}
      style={style}
      className="border-b border-border bg-bg-subtle"
    >
      <h2 className="h-full">
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={onToggle}
          className="flex h-full w-full items-center gap-2 px-2 text-left text-sm font-medium sm:px-4"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
          )}
          <GroupIcon group={group} />
          <span className="truncate">{name}</span>
          <span className="text-xs font-normal tabular-nums text-fg-muted">
            <span aria-hidden="true">{group.issues.length}</span>
            <span className="sr-only">
              {t('issues.list.groupCount', { count: group.issues.length })}
            </span>
          </span>
        </button>
      </h2>
    </div>
  );
});

function GroupIcon({ group }: { group: IssueGroup }) {
  if (group.state)
    return <StatusIcon type={group.state.type} color={group.state.color} decorative />;
  if (group.stateType) return <StatusIcon type={group.stateType} decorative />;
  if (group.priority !== undefined) return <PriorityIcon priority={group.priority} />;
  if (group.groupBy === 'assignee')
    return <AssigneeAvatar user={group.user ?? null} size={16} decorative />;
  if (group.label)
    return (
      <span
        aria-hidden="true"
        className="h-2.5 w-2.5 rounded-full"
        style={{ background: group.label.color }}
      />
    );
  return null;
}

/** Localized display name of a group. */
export function useGroupName(group: IssueGroup): string {
  const { t } = useI18n();
  if (group.key === NONE_KEY) {
    switch (group.groupBy) {
      case 'assignee':
        return t('issues.none.assignee');
      case 'project':
        return t('issues.none.project');
      case 'milestone':
        return t('issues.none.milestone');
      case 'label':
        return t('issues.none.labels');
      default:
        return t('common.none');
    }
  }
  if (group.groupBy === 'none') return t('issues.issues');
  if (group.stateType) return t(`issues.stateTypes.${group.stateType}`);
  if (group.priority !== undefined) {
    const keys = ['none', 'urgent', 'high', 'medium', 'low'] as const;
    return t(`issues.priorities.${keys[group.priority] ?? 'none'}`);
  }
  return group.name ?? '';
}
