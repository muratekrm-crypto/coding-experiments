'use client';

import type { IssueSummary, WorkflowStateDto } from '@nexus/shared/schemas';
import { compareOrderKeys, keyBetween } from '@nexus/shared';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useUpdateIssue } from '@/lib/api/hooks/issues';
import { cn } from '@/lib/cn';
import { toastError } from '@/lib/errors';
import { formatDateOnly } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useOrgPath } from '@/lib/org-context';
import { setUi } from '@/lib/ui-store';
import { Avatar } from '../ui/avatar';
import { LabelChip, PriorityIcon, StatusIcon } from './atoms';

/*
 * Kanban board: one column per workflow state of the team. Cards can be dragged with a
 * pointer, touch or the keyboard (focus a card, Space to lift, arrows to move, Space to
 * drop, Escape to cancel), with translated screen-reader announcements. Dropping
 * changes the state and the manual order (a fractional key between the neighbours),
 * applied optimistically and rolled back on failure.
 */

function Card({ issue, overlay = false }: { issue: IssueSummary; overlay?: boolean }) {
  const { locale } = useI18n();
  const orgPath = useOrgPath();
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-canvas p-2.5 text-[13px] shadow-sm',
        overlay && 'rotate-1 shadow-pop',
      )}
    >
      <div className="mb-1 flex items-center gap-1.5 text-xs text-subtle">
        <span className="font-mono">{issue.identifier}</span>
        <span className="ml-auto">
          {issue.assignee ? <Avatar user={issue.assignee} size="xs" /> : null}
        </span>
      </div>
      <Link
        href={orgPath(`/issue/${issue.identifier}`)}
        className="line-clamp-3 font-medium text-fg hover:underline"
        // Keep link clicks from starting a drag.
        onPointerDown={(e) => e.stopPropagation()}
      >
        {issue.title}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <PriorityIcon priority={issue.priority} />
        {issue.labels.slice(0, 2).map((l) => (
          <LabelChip key={l.id} name={l.name} color={l.color} />
        ))}
        {issue.dueDate ? (
          <span className="text-xs text-subtle">
            {formatDateOnly(issue.dueDate, locale, 'short')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SortableCard({ issue }: { issue: IssueSummary }) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: issue.id,
    data: { stateId: issue.state.id },
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'touch-none rounded-lg focus-visible:outline-2 focus-visible:outline-ring',
        isDragging && 'opacity-40',
      )}
      {...attributes}
      {...listeners}
      aria-roledescription={t('board.card')}
      aria-label={`${issue.identifier} ${issue.title}`}
    >
      <Card issue={issue} />
    </div>
  );
}

function Column({
  state,
  issues,
  teamId,
}: {
  state: WorkflowStateDto;
  issues: IssueSummary[];
  teamId: string;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({
    id: `col:${state.id}`,
    data: { stateId: state.id },
  });
  return (
    <section
      aria-label={state.name}
      className={cn(
        'flex w-72 shrink-0 flex-col rounded-xl bg-surface',
        isOver && 'ring-2 ring-accent/50',
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2.5">
        <StatusIcon type={state.type} color={state.color} />
        <h2 className="text-[13px] font-semibold">{state.name}</h2>
        <span className="text-xs text-subtle">{issues.length}</span>
        <button
          type="button"
          className="ml-auto rounded p-1 text-subtle hover:bg-surface-2 hover:text-fg"
          aria-label={t('issues.createInGroup', { group: state.name })}
          onClick={() => setUi({ createIssue: { teamId, stateId: state.id } })}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </header>
      <SortableContext items={issues.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3"
        >
          {issues.map((issue) => (
            <SortableCard key={issue.id} issue={issue} />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}

export function IssueBoard({
  issues,
  states,
  teamId,
}: {
  issues: IssueSummary[];
  states: WorkflowStateDto[];
  teamId: string;
}) {
  const { t } = useI18n();
  const update = useUpdateIssue();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const columns = useMemo(() => {
    const byState = new Map<string, IssueSummary[]>(states.map((s) => [s.id, []]));
    for (const issue of issues) byState.get(issue.state.id)?.push(issue);
    for (const list of byState.values())
      list.sort((a, b) => compareOrderKeys(a.sortOrder, b.sortOrder));
    return byState;
  }, [issues, states]);

  const byId = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);
  const stateName = (id: string | undefined) => states.find((s) => s.id === id)?.name ?? '';
  const active = activeId ? byId.get(activeId) : undefined;

  const columnOf = (id: string | number | undefined): string | undefined => {
    if (id === undefined) return undefined;
    const key = String(id);
    if (key.startsWith('col:')) return key.slice(4);
    return byId.get(key)?.state.id;
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) =>
      t('board.picked', { item: byId.get(String(a.id))?.identifier ?? '' }),
    onDragOver: ({ active: a, over }) =>
      over
        ? t('board.over', {
            item: byId.get(String(a.id))?.identifier ?? '',
            column: stateName(columnOf(over.id)),
          })
        : undefined,
    onDragEnd: ({ active: a, over }) =>
      over
        ? t('board.dropped', {
            item: byId.get(String(a.id))?.identifier ?? '',
            column: stateName(columnOf(over.id)),
          })
        : t('board.cancelled', { item: byId.get(String(a.id))?.identifier ?? '' }),
    onDragCancel: ({ active: a }) =>
      t('board.cancelled', { item: byId.get(String(a.id))?.identifier ?? '' }),
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const issue = byId.get(String(e.active.id));
    const targetState = columnOf(e.over?.id);
    const overId = e.over ? String(e.over.id) : '';
    if (!issue || !targetState || overId === issue.id) return;
    const sameColumn = issue.state.id === targetState;
    const original = columns.get(targetState) ?? [];
    const without = original.filter((i) => i.id !== issue.id);
    const overColumn = overId.startsWith('col:');
    let index = overColumn ? without.length : without.findIndex((i) => i.id === overId);
    if (index < 0) index = without.length;
    if (sameColumn && !overColumn) {
      // Moving down within a column lands after the card it is dropped on.
      const from = original.findIndex((i) => i.id === issue.id);
      const to = original.findIndex((i) => i.id === overId);
      if (to > from) index += 1;
      if (from === index) return; // unchanged
    }
    const before = without[index - 1]?.sortOrder ?? null;
    const after = without[index]?.sortOrder ?? null;
    let sortOrder: string;
    try {
      sortOrder = keyBetween(before, after);
    } catch {
      sortOrder = keyBetween(before, null); // neighbours share a key (legacy data)
    }
    const state = states.find((s) => s.id === targetState);
    update.mutate(
      {
        id: issue.id,
        patch: { sortOrder, ...(sameColumn ? {} : { stateId: targetState }) },
        preview: { sortOrder, ...(state ? { state } : {}) },
      },
      { onError: (err) => toastError(err, t) },
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t('board.instructions') },
      }}
    >
      <div className="flex h-full gap-3 overflow-x-auto p-4" data-testid="issue-board">
        {states.map((state) => (
          <Column
            key={state.id}
            state={state}
            issues={columns.get(state.id) ?? []}
            teamId={teamId}
          />
        ))}
      </div>
      <DragOverlay>{active ? <Card issue={active} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}
