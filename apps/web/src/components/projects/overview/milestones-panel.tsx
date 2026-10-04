'use client';

import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Diamond,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Checkbox } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useMilestoneMutations, type Milestone } from '@/lib/api/projects';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { DateField } from '../date-field';
import {
  afterIdForIndex,
  keyboardMove,
  moveDirectionForKey,
  targetIndex,
  type MoveDirection,
} from '../model/milestone-order';
import { useCurrentProject } from '../project-shell';

/**
 * Ordered milestones: create, rename, schedule, complete, delete and reorder — by dragging the
 * handle, with Alt+↑/↓ (Alt+Home/End) anywhere in a row, ↑/↓ on the handle, or the row menu.
 * Moves are optimistic (POST …/move with an "after" anchor) and announced to screen readers.
 */
export function MilestonesPanel() {
  const { t } = useI18n();
  const { project, canEdit } = useCurrentProject();
  const mutations = useMilestoneMutations(project.id);
  const milestones = project.milestones;
  const ids = milestones.map((m) => m.id);
  const [announcement, setAnnouncement] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const instructionsId = useId();
  const failed = (key: 'createFailed' | 'deleteFailed', err: unknown) =>
    toast.error(
      t(`projects.milestones.${key}`, {
        message: err instanceof ApiError ? err.message : t('common.unknownError'),
      }),
    );

  const focusHandle = (id: string) => {
    let tries = 0;
    const attempt = () => {
      // Milestone ids are UUIDs: safe inside an attribute selector.
      const el = listRef.current?.querySelector<HTMLElement>(`[data-milestone-handle="${id}"]`);
      if (el) el.focus();
      else if (tries++ < 6) requestAnimationFrame(attempt);
    };
    requestAnimationFrame(attempt);
  };

  const moveTo = (m: Milestone, toIndex: number) => {
    const afterId = afterIdForIndex(ids, m.id, toIndex);
    if (afterId === undefined) return;
    mutations.move.mutate({ id: m.id, afterId });
    setAnnouncement(
      t('projects.milestones.moved', {
        name: m.name,
        position: toIndex + 1,
        count: ids.length,
      }),
    );
  };

  const moveBy = (m: Milestone, direction: MoveDirection) => {
    const to = targetIndex(ids, m.id, direction);
    if (to === null || keyboardMove(ids, m.id, direction) === undefined) return;
    moveTo(m, to);
    focusHandle(m.id);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );
  const nameOf = (id: unknown) => milestones.find((m) => m.id === id)?.name ?? '';
  const positionOf = (id: unknown) => ids.indexOf(String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('projects.milestones.dragStarted', { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('projects.milestones.dragOver', {
            name: nameOf(active.id),
            position: positionOf(over.id),
            count: ids.length,
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('projects.milestones.dragEnded', {
            name: nameOf(active.id),
            position: positionOf(over.id),
            count: ids.length,
          })
        : t('projects.milestones.dragCancelled', { name: nameOf(active.id) }),
    onDragCancel: ({ active }) =>
      t('projects.milestones.dragCancelled', { name: nameOf(active.id) }),
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const m = milestones.find((x) => x.id === e.active.id);
    const to = ids.indexOf(String(e.over.id));
    if (m && to >= 0) moveTo(m, to);
  };

  return (
    <section aria-labelledby="project-milestones" className="flex flex-col gap-2">
      <h2 id="project-milestones" className="text-sm font-semibold">
        {t('projects.milestones.title')}
      </h2>
      <p id={instructionsId} className="sr-only">
        {t('projects.milestones.reorderInstructions')}
      </p>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {milestones.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('projects.milestones.empty')}</p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{ announcements }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol
              ref={listRef}
              aria-label={t('projects.milestones.listLabel')}
              className="flex flex-col divide-y divide-border rounded-lg border border-border"
            >
              {milestones.map((m, index) => (
                <MilestoneRow
                  key={m.id}
                  milestone={m}
                  index={index}
                  count={milestones.length}
                  canEdit={canEdit}
                  renaming={renaming === m.id}
                  describedBy={instructionsId}
                  onRename={() => setRenaming(m.id)}
                  onRenamed={(name) => {
                    setRenaming(null);
                    if (name && name !== m.name)
                      mutations.update.mutate({ id: m.id, patch: { name } });
                  }}
                  onMove={(d) => moveBy(m, d)}
                  onDate={(targetDate) =>
                    mutations.update.mutate({ id: m.id, patch: { targetDate } })
                  }
                  onComplete={(completed) =>
                    mutations.update.mutate({ id: m.id, patch: { completed } })
                  }
                  onDelete={() => setDeleting(m)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      {canEdit ? (
        <NewMilestoneForm
          pending={mutations.create.isPending}
          onCreate={(name, done) =>
            mutations.create.mutate(
              { name },
              {
                onSuccess: (m) => {
                  setAnnouncement(t('projects.milestones.created', { name: m.name }));
                  done();
                },
                onError: (err) => failed('createFailed', err),
              },
            )
          }
        />
      ) : null}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('projects.milestones.deleteTitle', { name: deleting?.name ?? '' })}
        body={t('projects.milestones.deleteBody')}
        confirmLabel={t('projects.milestones.delete')}
        pending={mutations.remove.isPending}
        onConfirm={() =>
          deleting &&
          mutations.remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.success(t('projects.milestones.deleted'));
            },
            onError: (err) => failed('deleteFailed', err),
          })
        }
      />
    </section>
  );
}

function NewMilestoneForm({
  pending,
  onCreate,
}: {
  pending: boolean;
  onCreate: (name: string, done: () => void) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = name.trim();
    if (!value || pending) return;
    onCreate(value, () => {
      setName('');
      inputRef.current?.focus();
    });
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <Input
        ref={inputRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t('projects.milestones.namePlaceholder')}
        aria-label={t('projects.milestones.nameLabel')}
        maxLength={200}
        className="h-8"
      />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        loading={pending}
        disabled={!name.trim()}
        leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
      >
        {t('projects.milestones.create')}
      </Button>
    </form>
  );
}

function MilestoneRow({
  milestone: m,
  index,
  count,
  canEdit,
  renaming,
  describedBy,
  onRename,
  onRenamed,
  onMove,
  onDate,
  onComplete,
  onDelete,
}: {
  milestone: Milestone;
  index: number;
  count: number;
  canEdit: boolean;
  renaming: boolean;
  describedBy: string;
  onRename: () => void;
  onRenamed: (name: string | null) => void;
  onMove: (direction: MoveDirection) => void;
  onDate: (date: string | null) => void;
  onComplete: (completed: boolean) => void;
  onDelete: () => void;
}) {
  const { t, formatDate } = useI18n();
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id: m.id, disabled: !canEdit });
  const done = !!m.completedAt;

  const onRowKeyDown = (e: KeyboardEvent<HTMLLIElement>) => {
    if (!canEdit) return;
    const direction = moveDirectionForKey(e);
    if (!direction) return;
    e.preventDefault();
    onMove(direction);
  };
  const onHandleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      onMove(e.key === 'ArrowUp' ? 'up' : 'down');
    }
  };

  return (
    <li
      ref={setNodeRef}
      onKeyDown={onRowKeyDown}
      data-milestone={m.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'flex flex-wrap items-center gap-2 bg-surface px-2 py-1.5',
        isDragging && 'relative z-10 shadow-card',
      )}
    >
      {canEdit ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...listeners}
          data-milestone-handle={m.id}
          aria-label={t('projects.milestones.dragHandle', { name: m.name })}
          aria-describedby={describedBy}
          onKeyDown={onHandleKeyDown}
          className="cursor-grab touch-none rounded p-0.5 text-fg-subtle hover:text-fg active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        <Diamond className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
      )}
      {canEdit ? (
        <Checkbox
          checked={done}
          onCheckedChange={onComplete}
          label={`${done ? t('projects.milestones.reopen') : t('projects.milestones.complete')}: ${m.name}`}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        {renaming ? (
          <RenameInput name={m.name} onDone={onRenamed} />
        ) : (
          <span className={cn('truncate text-sm', done && 'text-fg-muted line-through')}>
            <span className="sr-only">{`${index + 1}/${count} `}</span>
            {m.name}
            {done ? (
              <span className="sr-only">, {t('projects.milestones.completedBadge')}</span>
            ) : null}
          </span>
        )}
        <span className="text-xs text-fg-subtle">
          {done && m.completedAt
            ? t('projects.milestones.completedOn', { date: formatDate(m.completedAt) })
            : t('projects.milestones.progress', {
                completed: m.progress.completed,
                total: m.progress.total,
              })}
        </span>
      </div>
      <DateField
        label={t('projects.milestones.targetDate')}
        value={m.targetDate}
        disabled={!canEdit}
        onChange={onDate}
      />
      {canEdit ? (
        <Menu>
          <MenuTrigger asChild>
            <IconButton
              size="icon-sm"
              label={t('projects.milestones.actions', { name: m.name })}
              icon={<MoreHorizontal className="h-4 w-4" />}
            />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem icon={<Pencil className="h-4 w-4" />} onSelect={onRename}>
              {t('projects.milestones.rename')}
            </MenuItem>
            <MenuItem
              icon={<ArrowUp className="h-4 w-4" />}
              disabled={index === 0}
              onSelect={() => onMove('up')}
            >
              {t('projects.milestones.moveUp')}
            </MenuItem>
            <MenuItem
              icon={<ArrowDown className="h-4 w-4" />}
              disabled={index === count - 1}
              onSelect={() => onMove('down')}
            >
              {t('projects.milestones.moveDown')}
            </MenuItem>
            <MenuItem
              icon={done ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
              onSelect={() => onComplete(!done)}
            >
              {done ? t('projects.milestones.reopen') : t('projects.milestones.complete')}
            </MenuItem>
            <MenuSeparator />
            <MenuItem destructive icon={<Trash2 className="h-4 w-4" />} onSelect={onDelete}>
              {t('projects.milestones.delete')}
            </MenuItem>
          </MenuContent>
        </Menu>
      ) : null}
    </li>
  );
}

function RenameInput({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState(name);
  const finished = useRef(false);
  const finish = (v: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(v);
  };
  return (
    <Input
      autoFocus
      value={value}
      maxLength={200}
      aria-label={t('projects.milestones.renameLabel')}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(value.trim() || null);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(null);
        }
      }}
      onBlur={() => finish(value.trim() || null)}
      className="h-7"
    />
  );
}
