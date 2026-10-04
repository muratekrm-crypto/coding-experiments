'use client';

import type { IssueGroupBy, IssueSummary } from '@nexus/shared/schemas';
import { isOverdue } from '@nexus/shared';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronDown, ChevronRight, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLabels, useMemberMap } from '@/lib/api/hooks/org';
import { useProjects } from '@/lib/api/hooks/projects';
import { useUpdateIssue } from '@/lib/api/hooks/issues';
import { cn } from '@/lib/cn';
import { toastError } from '@/lib/errors';
import { formatDateOnly } from '@/lib/format';
import { useHotkeys } from '@/lib/hotkeys';
import { useI18n } from '@/lib/i18n';
import { useOrgContext, useOrgPath } from '@/lib/org-context';
import { setUi } from '@/lib/ui-store';
import { Avatar } from '../ui/avatar';
import { Checkbox } from '../ui/controls';
import { LabelChip, PriorityIcon, StatusIcon } from './atoms';
import { groupIssues, type IssueGroup } from './grouping';
import { AssigneePicker, PriorityPicker, StatePicker } from './pickers';

type Row =
  | { kind: 'group'; group: IssueGroup; collapsed: boolean }
  | { kind: 'issue'; issue: IssueSummary; group: string };

const ROW_HEIGHT = 40;
const GROUP_HEIGHT = 36;

export function IssueList({
  issues,
  groupBy,
  hasMore,
  loadMore,
  selected,
  onSelectedChange,
  newIssueDefaults,
}: {
  issues: IssueSummary[];
  groupBy: IssueGroupBy;
  hasMore: boolean;
  loadMore: () => void;
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  newIssueDefaults?: { teamId?: string; projectId?: string };
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const orgPath = useOrgPath();
  const router = useRouter();
  const members = useMemberMap();
  const projects = useProjects();
  const labels = useLabels();
  const update = useUpdateIssue();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(
    () =>
      groupIssues(issues, groupBy, {
        members,
        projects: new Map((projects.data ?? []).map((p) => [p.id, p])),
        labels: new Map((labels.data ?? []).map((l) => [l.id, l])),
      }),
    [issues, groupBy, members, projects.data, labels.data],
  );

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const g of groups) {
      const isCollapsed = collapsed.has(g.key);
      if (groupBy !== 'none') out.push({ kind: 'group', group: g, collapsed: isCollapsed });
      if (!isCollapsed)
        for (const issue of g.issues) out.push({ kind: 'issue', issue, group: g.key });
    }
    return out;
  }, [groups, collapsed, groupBy]);

  const issueRows = useMemo(
    () => rows.filter((r): r is Extract<Row, { kind: 'issue' }> => r.kind === 'issue'),
    [rows],
  );

  // TanStack Virtual returns a mutable instance; this app does not use the React Compiler.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => (rows[i]?.kind === 'group' ? GROUP_HEIGHT : ROW_HEIGHT),
    overscan: 12,
  });
  const items = virtualizer.getVirtualItems();
  const lastIndex = items[items.length - 1]?.index ?? 0;
  useEffect(() => {
    if (hasMore && lastIndex >= rows.length - 20) loadMore();
  }, [hasMore, lastIndex, rows.length, loadMore]);

  const focusRow = (id: string) => {
    setFocusedId(id);
    const index = rows.findIndex((r) => r.kind === 'issue' && r.issue.id === id);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: 'auto' });
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`[data-issue-link="${id}"]`)?.focus(),
    );
  };
  const move = (delta: number) => {
    if (issueRows.length === 0) return;
    const current = issueRows.findIndex((r) => r.issue.id === focusedId);
    const next = Math.min(issueRows.length - 1, Math.max(0, current < 0 ? 0 : current + delta));
    focusRow(issueRows[next]!.issue.id);
  };
  const focused = issueRows.find((r) => r.issue.id === focusedId)?.issue;
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedChange(next);
  };

  useHotkeys({
    j: () => move(1),
    k: () => move(-1),
    arrowdown: () => move(1),
    arrowup: () => move(-1),
    x: () => focused && toggle(focused.id),
    enter: () => focused && router.push(orgPath(`/issue/${focused.identifier}`)),
    i: () =>
      focused &&
      update.mutate(
        {
          id: focused.id,
          patch: { assigneeId: me.id },
          preview: { assignee: { id: me.id, name: me.name, avatarUrl: me.avatarUrl } },
        },
        { onError: (e) => toastError(e, t) },
      ),
    s: () =>
      focused &&
      document
        .querySelector<HTMLElement>(`[data-issue-row="${focused.id}"] [data-picker="state"]`)
        ?.click(),
    p: () =>
      focused &&
      document
        .querySelector<HTMLElement>(`[data-issue-row="${focused.id}"] [data-picker="priority"]`)
        ?.click(),
    escape: () => selected.size > 0 && onSelectedChange(new Set()),
  });

  const patch = (
    issue: IssueSummary,
    p: Parameters<typeof update.mutate>[0]['patch'],
    preview: Partial<IssueSummary>,
  ) => update.mutate({ id: issue.id, patch: p, preview }, { onError: (e) => toastError(e, t) });

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto" data-testid="issue-list">
      <ul
        aria-label={t('issues.listLabel', { count: issues.length })}
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {items.map((vi) => {
          const row = rows[vi.index]!;
          const style = { transform: `translateY(${vi.start}px)`, height: vi.size };
          if (row.kind === 'group') {
            const g = row.group;
            return (
              <li
                key={`g:${g.key}`}
                className="absolute inset-x-0 top-0 flex items-center gap-2 border-b border-border bg-surface px-4"
                style={style}
              >
                <button
                  type="button"
                  aria-expanded={!row.collapsed}
                  onClick={() =>
                    setCollapsed((prev) => {
                      const next = new Set(prev);
                      if (next.has(g.key)) next.delete(g.key);
                      else next.add(g.key);
                      return next;
                    })
                  }
                  className="flex min-w-0 items-center gap-2 text-[13px] font-medium"
                >
                  {row.collapsed ? (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {g.stateType ? <StatusIcon type={g.stateType} color={g.color ?? '#888'} /> : null}
                  {g.priority !== undefined ? <PriorityIcon priority={g.priority} /> : null}
                  {g.color && !g.stateType ? (
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: g.color }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="truncate">{g.labelKey ? t(g.labelKey) : g.label}</span>
                  <span className="text-subtle">{g.issues.length}</span>
                </button>
                <button
                  type="button"
                  className="ml-auto rounded p-1 text-subtle hover:bg-surface-2 hover:text-fg"
                  aria-label={t('issues.createInGroup', {
                    group: g.labelKey ? t(g.labelKey) : g.label,
                  })}
                  onClick={() =>
                    setUi({
                      createIssue: {
                        ...newIssueDefaults,
                        ...(groupBy === 'state' ? { stateId: g.key } : {}),
                        ...(groupBy === 'project' && g.key !== 'none' ? { projectId: g.key } : {}),
                      },
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          }
          const issue = row.issue;
          const isSelected = selected.has(issue.id);
          const overdue =
            issue.dueDate && !issue.completedAt && isOverdue(issue.dueDate, me.timezone);
          return (
            <li
              key={`i:${row.group}:${issue.id}`}
              data-issue-row={issue.id}
              className={cn(
                'group absolute inset-x-0 top-0 flex items-center gap-2 border-b border-border/60 px-4 text-[13px]',
                isSelected
                  ? 'bg-accent-soft'
                  : focusedId === issue.id
                    ? 'bg-surface-2'
                    : 'hover:bg-surface',
              )}
              style={style}
            >
              <Checkbox
                checked={isSelected}
                onCheckedChange={() => toggle(issue.id)}
                aria-label={t('issues.selectIssue', { identifier: issue.identifier })}
                className={cn(
                  !isSelected &&
                    selected.size === 0 &&
                    'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
                )}
              />
              <span data-picker="priority" className="contents">
                <PriorityPicker
                  value={issue.priority}
                  variant="chip"
                  onChange={(p) => patch(issue, { priority: p }, { priority: p })}
                />
              </span>
              <span className="w-16 shrink-0 truncate font-mono text-xs text-subtle">
                {issue.identifier}
              </span>
              <span data-picker="state" className="contents">
                <StatePicker
                  teamId={issue.teamId}
                  value={issue.state}
                  variant="chip"
                  onChange={(s) => patch(issue, { stateId: s.id }, { state: s })}
                />
              </span>
              <Link
                href={orgPath(`/issue/${issue.identifier}`)}
                data-issue-link={issue.id}
                onFocus={() => setFocusedId(issue.id)}
                className="min-w-0 flex-1 truncate font-medium text-fg hover:underline focus-visible:outline-offset-0"
              >
                {issue.title}
              </Link>
              <span className="hidden items-center gap-1 lg:flex">
                {issue.labels.slice(0, 3).map((l) => (
                  <LabelChip key={l.id} name={l.name} color={l.color} />
                ))}
              </span>
              {issue.commentCount > 0 ? (
                <span
                  className="hidden items-center gap-0.5 text-xs text-subtle sm:flex"
                  title={t('issues.comments')}
                >
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                  {issue.commentCount}
                </span>
              ) : null}
              {issue.dueDate ? (
                <span
                  className={cn(
                    'hidden w-16 shrink-0 text-right text-xs sm:block',
                    overdue ? 'font-medium text-danger' : 'text-subtle',
                  )}
                >
                  {overdue ? <span className="sr-only">{t('issues.overdue')}: </span> : null}
                  {formatDateOnly(issue.dueDate, locale, 'short')}
                </span>
              ) : null}
              <AssigneePicker
                value={issue.assignee}
                variant="chip"
                onChange={(userId) => {
                  const m = userId ? members.get(userId) : undefined;
                  patch(
                    issue,
                    { assigneeId: userId },
                    { assignee: m ? { id: m.userId, name: m.name, avatarUrl: m.avatarUrl } : null },
                  );
                }}
              />
            </li>
          );
        })}
      </ul>
      {issues.length > 0 && !hasMore ? (
        <p className="px-4 py-3 text-xs text-subtle">
          {t('issues.count', { count: issues.length })}
        </p>
      ) : null}
    </div>
  );
}

/** Compact read-only row used in sub-issue lists and search results. */
export function IssueRowCompact({ issue }: { issue: IssueSummary }) {
  const orgPath = useOrgPath();
  return (
    <Link
      href={orgPath(`/issue/${issue.identifier}`)}
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-surface-2"
    >
      <PriorityIcon priority={issue.priority} />
      <span className="w-14 shrink-0 font-mono text-xs text-subtle">{issue.identifier}</span>
      <StatusIcon type={issue.state.type} color={issue.state.color} />
      <span className="min-w-0 flex-1 truncate">{issue.title}</span>
      {issue.assignee ? <Avatar user={issue.assignee} size="xs" /> : null}
    </Link>
  );
}
