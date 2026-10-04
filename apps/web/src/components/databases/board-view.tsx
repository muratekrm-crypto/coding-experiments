'use client';

import { keyBetween } from '@nexus/shared';
import type { DatabasePropertyDto, DatabaseRowDto } from '@nexus/shared/schemas';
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
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { Avatar } from '../ui/avatar';
import { Button } from '../ui/button';
import {
  boardColumns,
  columnKeysOf,
  dropNeighbours,
  moveValue,
  NONE,
  type BoardColumnDef,
  type GroupProperty,
} from './board-logic';
import { CellValue, OptionTag, optionsOf, valueText, type MemberLite } from './cells';

/*
 * Board view of a database: one column per value of the grouping property. Cards move
 * with a pointer or the keyboard (Space to lift, arrows to move, Space to drop), with
 * announcements. Dropping changes the grouped value; without sorts it also places the
 * row between its new neighbours.
 */

const SELF_DESCRIBING: ReadonlySet<string> = new Set(['SELECT', 'MULTI_SELECT', 'PERSON']);

const cardId = (column: string, rowId: string) => `${column}::${rowId}`;
const parseCardId = (id: string) => {
  const i = id.lastIndexOf('::');
  return { column: id.slice(0, i), rowId: id.slice(i + 2) };
};

function Card({
  row,
  primary,
  fields,
  memberMap,
  overlay = false,
}: {
  row: DatabaseRowDto;
  primary: DatabasePropertyDto | undefined;
  fields: DatabasePropertyDto[];
  memberMap: ReadonlyMap<string, MemberLite>;
  overlay?: boolean;
}) {
  const { t } = useI18n();
  const title = primary ? row.values[primary.id] : null;
  return (
    <div
      className={cn(
        'flex flex-col gap-1.5 rounded-lg border border-border bg-canvas p-2.5 text-[13px] shadow-sm',
        overlay && 'rotate-1 shadow-pop',
      )}
    >
      <span className="font-medium text-fg">
        {typeof title === 'string' && title ? title : t('docs.untitled')}
      </span>
      {fields.map((p) =>
        row.values[p.id] === null || row.values[p.id] === undefined ? null : (
          <div key={p.id} className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            {/* Tags and people speak for themselves; bare numbers, dates and checkboxes don't. */}
            <span className={cn('shrink-0 text-subtle', SELF_DESCRIBING.has(p.type) && 'sr-only')}>
              {p.name}
            </span>
            <CellValue property={p} value={row.values[p.id]} members={memberMap} compact />
          </div>
        ),
      )}
    </div>
  );
}

function SortableCard({
  id,
  label,
  disabled,
  children,
}: {
  id: string;
  label: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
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
      aria-label={label}
    >
      {children}
    </div>
  );
}

function Column({
  column,
  title,
  cards,
  canEdit,
  onAdd,
}: {
  column: BoardColumnDef;
  title: React.ReactNode;
  cards: { id: string; node: React.ReactNode }[];
  canEdit: boolean;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  const { setNodeRef, isOver } = useDroppable({ id: `col:${column.key}` });
  return (
    <section
      aria-label={typeof title === 'string' ? title : undefined}
      className={cn(
        'flex w-64 shrink-0 flex-col rounded-xl bg-surface',
        isOver && 'ring-2 ring-accent/50',
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2.5">
        <h3 className="min-w-0 truncate text-[13px] font-semibold">{title}</h3>
        <span className="text-xs text-subtle">{cards.length}</span>
        {canEdit ? (
          <button
            type="button"
            className="ml-auto rounded p-1 text-subtle hover:bg-surface-2 hover:text-fg"
            aria-label={t('db.newRowIn', { group: typeof title === 'string' ? title : '' })}
            onClick={onAdd}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </header>
      <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex min-h-20 flex-1 flex-col gap-2 px-2 pb-3">
          {cards.map((c) => (
            <div key={c.id}>{c.node}</div>
          ))}
        </div>
      </SortableContext>
    </section>
  );
}

export function BoardView({
  group,
  fields,
  primary,
  rows,
  canEdit,
  manualOrder,
  memberMap,
  memberOrder,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onMove,
  onAddRow,
}: {
  group: DatabasePropertyDto;
  /** Properties shown on cards (besides the title). */
  fields: DatabasePropertyDto[];
  primary: DatabasePropertyDto | undefined;
  rows: DatabaseRowDto[];
  canEdit: boolean;
  /** No sorts are active, so dropping also sets the manual position. */
  manualOrder: boolean;
  memberMap: ReadonlyMap<string, MemberLite>;
  memberOrder: string[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  onMove: (row: DatabaseRowDto, value: unknown, position: string | undefined) => void;
  onAddRow: (values: Record<string, unknown>) => void;
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const groupDef: GroupProperty = useMemo(
    () => ({
      id: group.id,
      type: group.type as GroupProperty['type'],
      options: optionsOf(group),
    }),
    [group],
  );
  const columns = useMemo(
    () =>
      boardColumns(
        groupDef,
        rows.map((r) => r.values[group.id]),
        memberOrder,
      ),
    [groupDef, rows, group.id, memberOrder],
  );
  const byColumn = useMemo(() => {
    const map = new Map<string, DatabaseRowDto[]>(columns.map((c) => [c.key, []]));
    for (const row of rows)
      for (const key of columnKeysOf(groupDef, row.values[group.id])) map.get(key)?.push(row);
    return map;
  }, [columns, rows, groupDef, group.id]);
  const rowsById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const titleOf = (row: DatabaseRowDto) =>
    (primary ? valueText(primary, row.values[primary.id], memberMap, locale, me.timezone) : '') ||
    t('docs.untitled');
  const columnLabel = (c: BoardColumnDef): string =>
    c.option
      ? c.option.name
      : c.userId
        ? (memberMap.get(c.userId)?.name ?? '?')
        : c.key === 'true'
          ? t('db.checked')
          : c.key === 'false'
            ? t('db.unchecked')
            : t('db.noValue', { property: group.name });
  const columnTitle = (c: BoardColumnDef): React.ReactNode =>
    c.option ? (
      <OptionTag option={c.option} />
    ) : c.userId ? (
      <span className="flex items-center gap-1.5">
        <Avatar
          user={memberMap.get(c.userId) ? { id: c.userId, name: columnLabel(c) } : null}
          size="xs"
          decorative
        />
        {columnLabel(c)}
      </span>
    ) : (
      columnLabel(c)
    );

  const columnOfDroppable = (id: string | number | undefined): string | undefined => {
    if (id === undefined) return undefined;
    const key = String(id);
    return key.startsWith('col:') ? key.slice(4) : parseCardId(key).column;
  };
  const labelOf = (id: string | number) => {
    const row = rowsById.get(parseCardId(String(id)).rowId);
    return row ? titleOf(row) : '';
  };
  const columnName = (key: string | undefined) => {
    const c = columns.find((x) => x.key === key);
    return c ? columnLabel(c) : '';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('board.picked', { item: labelOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t('board.over', {
            item: labelOf(active.id),
            column: columnName(columnOfDroppable(over.id)),
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('board.dropped', {
            item: labelOf(active.id),
            column: columnName(columnOfDroppable(over.id)),
          })
        : t('board.cancelled', { item: labelOf(active.id) }),
    onDragCancel: ({ active }) => t('board.cancelled', { item: labelOf(active.id) }),
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { column: from, rowId } = parseCardId(String(e.active.id));
    const row = rowsById.get(rowId);
    const to = columnOfDroppable(e.over?.id);
    if (!row || !to || !e.over || String(e.over.id) === String(e.active.id)) return;
    const value = moveValue(groupDef, row.values[group.id], from, to);
    let position: string | undefined;
    const singleValued = group.type === 'SELECT' || group.type === 'CHECKBOX';
    if (manualOrder && singleValued) {
      const overKey = String(e.over.id);
      const overRow = overKey.startsWith('col:') ? null : parseCardId(overKey).rowId;
      const target = (byColumn.get(to) ?? []).map((r) => ({ id: r.id, position: r.position }));
      const n = dropNeighbours(target, row.id, overRow);
      if (n) {
        try {
          position = keyBetween(n.before, n.after);
        } catch {
          position = keyBetween(n.before, null);
        }
      }
    }
    if (value === undefined && position === undefined) return;
    onMove(row, value, position);
  };

  const active = activeId ? rowsById.get(parseCardId(activeId).rowId) : undefined;
  return (
    <div className="flex flex-col gap-2">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: { draggable: t('board.instructions') },
        }}
      >
        <div className="flex gap-3 overflow-x-auto pb-2">
          {columns.map((c) => (
            <Column
              key={c.key}
              column={c}
              title={columnTitle(c)}
              canEdit={canEdit}
              onAdd={() => {
                const v = moveValue(groupDef, null, NONE, c.key);
                onAddRow(v === undefined || v === null ? {} : { [group.id]: v });
              }}
              cards={(byColumn.get(c.key) ?? []).map((row) => {
                const id = cardId(c.key, row.id);
                return {
                  id,
                  node: (
                    <SortableCard id={id} label={titleOf(row)} disabled={!canEdit}>
                      <Card row={row} primary={primary} fields={fields} memberMap={memberMap} />
                    </SortableCard>
                  ),
                };
              })}
            />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <Card row={active} primary={primary} fields={fields} memberMap={memberMap} overlay />
          ) : null}
        </DragOverlay>
      </DndContext>
      {hasNextPage ? (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          loading={isFetchingNextPage}
          onClick={onLoadMore}
        >
          {t('common.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}
