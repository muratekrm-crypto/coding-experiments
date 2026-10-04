'use client';

import { Check } from 'lucide-react';
import Link from 'next/link';
import { Checkbox as C } from 'radix-ui';
import { memo, type MouseEvent } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { type IssueSummary, type IssueMutations } from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { IssueActionsMenu, IssueContextMenu } from '../actions/issue-actions';
import { AssigneeAvatar, IssueIdentifier, LabelChips } from '../display';
import { isOverdue, type ViewColumn } from '../issue-model';
import { AssigneePicker, PriorityPicker, StatePicker } from '../pickers/pickers';

export const ROW_HEIGHT = 40;

export interface IssueRowProps {
  issue: IssueSummary;
  rowKey: string;
  posInSet: number;
  setSize: number;
  selected: boolean;
  active: boolean;
  columns: readonly ViewColumn[];
  slug: string;
  today: string;
  canUpdate: boolean;
  mutations: IssueMutations;
  onToggle: (issueId: string, rowKey: string, range: boolean) => void;
  onActivate: (rowKey: string) => void;
  onOpen: (issue: IssueSummary) => void;
  /** Virtual position (numbers, not a style object, so memoization holds). */
  start: number;
  size: number;
}

const has = (cols: readonly ViewColumn[], c: ViewColumn) => cols.includes(c);

/**
 * One issue row. Memoized: selection or focus changes re-render only the rows whose
 * `selected`/`active` flags changed. Each row has one tab stop, its title link (roving: only
 * the active row's link is tabbable); J/K move between rows. The row's controls are pointer
 * shortcuts — keyboard users reach the same actions with X/S/A/P/L and the context menu
 * (Shift+F10 / Menu key), as announced by the list's description.
 */
export const IssueRow = memo(function IssueRow({
  issue,
  rowKey,
  posInSet,
  setSize,
  selected,
  active,
  columns,
  slug,
  today,
  canUpdate,
  mutations,
  onToggle,
  onActivate,
  onOpen,
  start,
  size,
}: IssueRowProps) {
  const { t, formatCalendarDate, formatRelative } = useI18n();
  const tab = active ? 0 : -1;
  const href = orgUrl(slug, orgRoutes.issue(issue.identifier));
  const overdue = isOverdue(issue, today);

  const onRowClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('a,button,input,[role="checkbox"],[role="menuitem"]')) return;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      e.preventDefault();
      onToggle(issue.id, rowKey, e.shiftKey);
      return;
    }
    onActivate(rowKey);
    onOpen(issue);
  };

  return (
    <IssueContextMenu issue={issue}>
      <div
        role="listitem"
        aria-posinset={posInSet}
        aria-setsize={setSize}
        data-row-key={rowKey}
        data-active={active || undefined}
        data-selected={selected || undefined}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: size,
          transform: `translateY(${start}px)`,
        }}
        onClick={onRowClick}
        onFocus={() => onActivate(rowKey)}
        className={cn(
          'group flex items-center gap-1.5 border-b border-border px-2 text-sm sm:gap-2 sm:px-4',
          selected ? 'bg-accent-soft' : 'hover:bg-surface-hover',
          active && 'shadow-[inset_2px_0_0_var(--accent)]',
        )}
      >
        <span className="flex w-5 shrink-0 items-center justify-center">
          <C.Root
            checked={selected}
            tabIndex={-1}
            aria-label={t('issues.list.select', { identifier: issue.identifier })}
            onClick={(e) => {
              // Shift-click selects a range (from the last toggled row).
              e.preventDefault();
              onToggle(issue.id, rowKey, e.shiftKey);
            }}
            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border-strong bg-surface data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-accent-fg"
          >
            <C.Indicator>
              <Check className="h-3 w-3" aria-hidden="true" />
            </C.Indicator>
          </C.Root>
        </span>
        {has(columns, 'priority') ? (
          <PriorityPicker
            compact
            value={issue.priority}
            disabled={!canUpdate}
            triggerTabIndex={-1}
            onChange={(p) =>
              p !== issue.priority &&
              void mutations.update(issue, { priority: p }).catch(() => undefined)
            }
          />
        ) : null}
        {has(columns, 'identifier') ? (
          <IssueIdentifier identifier={issue.identifier} className="hidden w-16 sm:inline" />
        ) : null}
        {has(columns, 'state') ? (
          <StatePicker
            compact
            teamId={issue.team.id}
            value={issue.state.id}
            disabled={!canUpdate}
            triggerTabIndex={-1}
            onChange={(s) =>
              s.id !== issue.state.id &&
              void mutations.update(issue, { stateId: s.id }).catch(() => undefined)
            }
          />
        ) : null}
        <Link
          href={href}
          tabIndex={tab}
          data-row-link
          className="min-w-0 flex-1 truncate rounded py-2 font-medium text-fg outline-offset-0"
        >
          <span className="sr-only">{issue.identifier} </span>
          {issue.title}
          {issue.archivedAt ? (
            <span className="ml-2 rounded border border-border px-1 text-xs font-normal text-fg-muted">
              {t('issues.archivedBadge')}
            </span>
          ) : null}
        </Link>
        {issue.subIssues.total > 0 ? (
          <span className="hidden shrink-0 text-xs tabular-nums text-fg-muted md:inline">
            {t('issues.subIssues', issue.subIssues)}
          </span>
        ) : null}
        {has(columns, 'labels') ? (
          <span className="hidden min-w-0 lg:inline-flex">
            <LabelChips labels={issue.labels} max={2} />
          </span>
        ) : null}
        {has(columns, 'project') && issue.project ? (
          <span className="hidden max-w-[10rem] shrink-0 truncate text-xs text-fg-muted lg:inline">
            {issue.project.icon ? `${issue.project.icon} ` : ''}
            {issue.project.name}
          </span>
        ) : null}
        {has(columns, 'milestone') && issue.milestone ? (
          <span className="hidden max-w-[8rem] shrink-0 truncate text-xs text-fg-muted xl:inline">
            {issue.milestone.name}
          </span>
        ) : null}
        {has(columns, 'team') ? (
          <span className="hidden shrink-0 font-mono text-xs text-fg-muted md:inline">
            {issue.team.key}
          </span>
        ) : null}
        {has(columns, 'estimate') && issue.estimate !== null ? (
          <span
            className="hidden shrink-0 rounded border border-border px-1 text-xs tabular-nums text-fg-muted sm:inline"
            title={t('issues.fields.estimate')}
          >
            {issue.estimate}
            <span className="sr-only">
              {' '}
              {t('issues.estimatePoints', { count: issue.estimate })}
            </span>
          </span>
        ) : null}
        {has(columns, 'startDate') && issue.startDate ? (
          <span className="hidden shrink-0 text-xs text-fg-muted xl:inline">
            {formatCalendarDate(issue.startDate, {
              dateStyle: undefined,
              month: 'short',
              day: 'numeric',
            })}
          </span>
        ) : null}
        {has(columns, 'dueDate') && issue.dueDate ? (
          <span
            className={cn(
              'hidden shrink-0 text-xs sm:inline',
              overdue ? 'font-medium text-danger' : 'text-fg-muted',
            )}
          >
            {overdue ? <span className="sr-only">{t('issues.overdue')}: </span> : null}
            {formatCalendarDate(issue.dueDate, {
              dateStyle: undefined,
              month: 'short',
              day: 'numeric',
            })}
          </span>
        ) : null}
        {has(columns, 'createdAt') ? (
          <span className="hidden shrink-0 text-xs text-fg-muted xl:inline">
            {formatRelative(issue.createdAt)}
          </span>
        ) : null}
        {has(columns, 'updatedAt') ? (
          <span className="hidden shrink-0 text-xs text-fg-muted xl:inline">
            {formatRelative(issue.updatedAt)}
          </span>
        ) : null}
        {has(columns, 'creator') ? (
          <span className="hidden shrink-0 xl:inline-flex">
            <AssigneeAvatar user={issue.creator} size={18} />
          </span>
        ) : null}
        {has(columns, 'assignee') ? (
          <AssigneePicker
            compact
            value={issue.assignee?.id ?? null}
            disabled={!canUpdate}
            triggerTabIndex={-1}
            align="end"
            onChange={(m) =>
              (m?.userId ?? null) !== (issue.assignee?.id ?? null) &&
              void mutations.update(issue, { assigneeId: m?.userId ?? null }).catch(() => undefined)
            }
          />
        ) : null}
        <IssueActionsMenu
          issue={issue}
          className="opacity-100 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-data-[active]:opacity-100"
        />
      </div>
    </IssueContextMenu>
  );
});
