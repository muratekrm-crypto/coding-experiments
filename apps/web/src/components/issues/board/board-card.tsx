'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { memo, type KeyboardEvent, type MouseEvent } from 'react';
import type { IssueSummary } from '@/lib/api/issues';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { IssueContextMenu } from '../actions/issue-actions';
import { AssigneeAvatar, LabelChips, PriorityIcon, StatusIcon } from '../display';
import { isOverdue, priorityKey, type ViewColumn } from '../issue-model';

export interface BoardCardProps {
  issue: IssueSummary;
  laneId: string;
  columnId: string;
  properties: readonly ViewColumn[];
  today: string;
  focusable: boolean;
  /** Picked up with the keyboard. */
  picked: boolean;
  instructionsId: string;
  disabled: boolean;
  showState: boolean;
  onKeyDown: (issue: IssueSummary, e: KeyboardEvent<HTMLDivElement>) => void;
  onFocus: (issueId: string) => void;
  onOpen: (issue: IssueSummary) => void;
}

/** Static card body (also used by the drag overlay). */
export const CardBody = memo(function CardBody({
  issue,
  properties,
  today,
  showState,
}: {
  issue: IssueSummary;
  properties: readonly ViewColumn[];
  today: string;
  showState: boolean;
}) {
  const { t, formatCalendarDate } = useI18n();
  const has = (c: ViewColumn) => properties.includes(c);
  const overdue = isOverdue(issue, today);
  return (
    <>
      <div className="flex items-center gap-1.5 text-xs text-fg-muted">
        {showState ? (
          <StatusIcon type={issue.state.type} color={issue.state.color} decorative />
        ) : null}
        {has('identifier') ? (
          <span className="font-mono tabular-nums">{issue.identifier}</span>
        ) : null}
        <span className="ml-auto" />
        {has('assignee') ? <AssigneeAvatar user={issue.assignee} size={18} decorative /> : null}
      </div>
      <p className="line-clamp-3 break-words text-sm font-medium text-fg">{issue.title}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
        {has('priority') ? <PriorityIcon priority={issue.priority} /> : null}
        {has('labels') ? (
          <LabelChips labels={issue.labels} max={2} className="min-w-0 flex-wrap" />
        ) : null}
        {has('project') && issue.project ? (
          <span className="max-w-[8rem] truncate">{issue.project.name}</span>
        ) : null}
        {has('estimate') && issue.estimate !== null ? (
          <span className="rounded border border-border px-1 tabular-nums">{issue.estimate}</span>
        ) : null}
        {has('dueDate') && issue.dueDate ? (
          <span className={cn(overdue && 'font-medium text-danger')}>
            {formatCalendarDate(issue.dueDate, {
              dateStyle: undefined,
              month: 'short',
              day: 'numeric',
            })}
            {overdue ? <span className="sr-only"> ({t('issues.overdue')})</span> : null}
          </span>
        ) : null}
      </div>
    </>
  );
});

/**
 * Draggable issue card. Pointer: drag to move (dnd-kit); click opens. Keyboard (handled by
 * the board): Space/Enter pick up, arrows move, Space/Enter drop, Escape cancels, O opens.
 */
export const BoardCard = memo(function BoardCard({
  issue,
  laneId,
  columnId,
  properties,
  today,
  focusable,
  picked,
  instructionsId,
  disabled,
  showState,
  onKeyDown,
  onFocus,
  onOpen,
}: BoardCardProps) {
  const { t } = useI18n();
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: issue.id,
    data: { laneId, columnId },
    disabled,
  });
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };
  const label = t('issues.board.cardLabel', {
    identifier: issue.identifier,
    title: issue.title,
    state: issue.state.name,
    priority: t(`issues.priorities.${priorityKey(issue.priority)}`),
  });
  return (
    <IssueContextMenu issue={issue}>
      <div
        ref={setNodeRef}
        style={style}
        role="button"
        aria-roledescription={t('issues.board.label')}
        aria-label={label}
        aria-describedby={instructionsId}
        aria-pressed={picked || undefined}
        tabIndex={focusable ? 0 : -1}
        data-issue-id={issue.id}
        {...listeners}
        onKeyDown={(e) => onKeyDown(issue, e)}
        onFocus={() => onFocus(issue.id)}
        onClick={(e: MouseEvent) => {
          if (e.defaultPrevented) return;
          onOpen(issue);
        }}
        className={cn(
          'flex cursor-pointer select-none flex-col gap-1.5 rounded-lg border bg-surface p-2.5 text-left shadow-sm transition-shadow',
          'hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2',
          picked ? 'border-accent ring-2 ring-accent' : 'border-border',
          isDragging && 'opacity-40',
          issue.archivedAt && 'opacity-60',
        )}
      >
        <CardBody issue={issue} properties={properties} today={today} showState={showState} />
      </div>
    </IssueContextMenu>
  );
});
