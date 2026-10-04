'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Columns3, MoreHorizontal, Plus } from 'lucide-react';
import { useState, type DragEvent, type ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from '@/components/ui/menu';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { databaseKeys, useBoard, useGroupRows, useRowMutations } from '@/lib/api/databases';
import { useMemberMap } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrgId } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { CellDisplay, useFormatContext } from './cells';
import {
  cellPatch,
  groupKeyParam,
  isEmptyCell,
  isGroupable,
  moveCard,
  optionOf,
  valueForGroupMove,
  withCell,
  type Board,
  type Database,
  type DatabaseProperty,
  type DatabaseRow,
  type DatabaseView,
  type GroupKey,
} from './model';
import { OptionBadge } from './option-badge';

type Group = Board['groups'][number];

/**
 * Board view: one column per group of the view's group-by property (select / multi-select /
 * checkbox / person) with exact counts from the board endpoint, "load more" per group, and
 * drag & drop (or the card menu, for keyboard users) to move a card between groups — applied
 * optimistically and rolled back if the server refuses.
 */
export function BoardView({
  db,
  view,
  params,
  properties,
  visible,
  canEdit,
  onOpenRow,
  onGroupBy,
  onAddProperty,
}: {
  db: Database;
  view: DatabaseView;
  params: Record<string, string>;
  properties: DatabaseProperty[];
  visible: DatabaseProperty[];
  canEdit: boolean;
  onOpenRow: (rowId: string) => void;
  onGroupBy: (propertyId: string) => void;
  onAddProperty: () => void;
}) {
  const t = useT();
  const groupable = properties.filter(isGroupable);
  const groupProp = groupable.find((p) => p.id === view.config.groupByPropertyId);
  if (!groupProp) {
    return (
      <EmptyState
        icon={<Columns3 className="h-8 w-8" />}
        title={t('docs.db.chooseGroupTitle')}
        body={groupable.length ? t('docs.db.chooseGroupBody') : t('docs.db.noGroupable')}
        action={
          groupable.length ? (
            canEdit ? (
              <div className="w-56">
                <Select
                  aria-label={t('docs.db.groupBy')}
                  value=""
                  placeholder={t('docs.db.groupBy')}
                  onValueChange={onGroupBy}
                  options={groupable.map((p) => ({ value: p.id, label: p.name }))}
                />
              </div>
            ) : null
          ) : canEdit ? (
            <Button variant="primary" onClick={onAddProperty}>
              {t('docs.db.addProperty')}
            </Button>
          ) : null
        }
      />
    );
  }
  return (
    <BoardColumns
      db={db}
      params={params}
      groupProp={groupProp}
      visible={visible}
      canEdit={canEdit}
      onOpenRow={onOpenRow}
    />
  );
}

function useGroupLabel(prop: DatabaseProperty) {
  const t = useT();
  const members = useMemberMap();
  return (key: GroupKey): { text: string; node: ReactNode } => {
    if (prop.type === 'checkbox') {
      const text = key === true ? t('docs.db.checked') : t('docs.db.unchecked');
      return { text, node: text };
    }
    if (key === null) {
      const text = t('docs.db.noValueGroup', { name: prop.name });
      return { text, node: <span className="text-fg-muted">{text}</span> };
    }
    if (prop.type === 'person') {
      const m = members.get(String(key));
      const text = m?.name ?? t('docs.db.unknownPerson');
      return {
        text,
        node: (
          <span className="inline-flex items-center gap-1.5">
            <Avatar name={text} src={m?.avatarUrl} id={String(key)} size={20} decorative />
            {text}
          </span>
        ),
      };
    }
    const o = optionOf(prop, String(key));
    const text = o?.name ?? '?';
    return { text, node: o ? <OptionBadge name={o.name} color={o.color} /> : text };
  };
}

function BoardColumns({
  db,
  params,
  groupProp,
  visible,
  canEdit,
  onOpenRow,
}: {
  db: Database;
  params: Record<string, string>;
  groupProp: DatabaseProperty;
  visible: DatabaseProperty[];
  canEdit: boolean;
  onOpenRow: (rowId: string) => void;
}) {
  const t = useT();
  const orgId = useOrgId();
  const qc = useQueryClient();
  const board = useBoard(db.id, params);
  const { update, create } = useRowMutations(db.id);
  const labelOf = useGroupLabel(groupProp);
  const [drag, setDrag] = useState<{ row: DatabaseRow; from: GroupKey } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const key = databaseKeys.board(orgId, db.id, params);

  const move = (row: DatabaseRow, from: GroupKey, to: GroupKey) => {
    if (from === to) return;
    const value = valueForGroupMove(groupProp, row.values[groupProp.id], from, to);
    const newRow = withCell(row, groupProp, value);
    const before = qc.getQueryData<Board>(key);
    if (before) qc.setQueryData<Board>(key, moveCard(before, row.id, from, to, newRow));
    update.mutate(
      { rowId: row.id, body: cellPatch(groupProp, value), optimistic: newRow },
      {
        onSuccess: () =>
          toast.success(t('docs.db.movedTo', { group: labelOf(to).text }), { duration: 2000 }),
        onError: (err) => {
          if (before) qc.setQueryData(key, before);
          toast.error(err instanceof ApiError ? err.message : t('docs.db.moveFailed'));
        },
        onSettled: () => void qc.invalidateQueries({ queryKey: key }),
      },
    );
  };

  if (board.isLoading) {
    return (
      <div className="flex gap-3" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 w-64 shrink-0" />
        ))}
      </div>
    );
  }
  if (board.error || !board.data) {
    return <p className="text-sm text-danger">{t('docs.db.loadFailed')}</p>;
  }
  const groups = board.data.groups;
  const cardProps = visible.filter((p) => !p.isTitle && p.id !== groupProp.id);

  return (
    <div
      role="list"
      aria-label={t('docs.db.boardLabel', { name: groupProp.name })}
      className="flex items-start gap-3 overflow-x-auto pb-4"
    >
      {groups.map((g) => {
        const gk = groupKeyParam(g.key);
        const { node, text } = labelOf(g.key);
        return (
          <div
            role="listitem"
            key={gk}
            data-group={gk}
            aria-label={t('docs.db.groupLabel', { name: text, count: g.count })}
            onDragOver={(e: DragEvent) => {
              if (!drag || drag.from === g.key) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (over !== gk) setOver(gk);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              if (drag) move(drag.row, drag.from, g.key);
              setDrag(null);
            }}
            className={cn(
              'flex w-64 shrink-0 flex-col gap-2 rounded-xl border border-border bg-bg-subtle p-2 sm:w-72',
              over === gk && 'border-accent ring-2 ring-accent/30',
            )}
          >
            <h3 className="flex items-center gap-2 px-1 text-sm font-medium">
              <span className="min-w-0 truncate">{node}</span>
              <span className="text-xs text-fg-subtle" aria-hidden="true">
                {g.count}
              </span>
            </h3>
            <GroupCards
              db={db}
              params={params}
              group={g}
              groupProp={groupProp}
              groups={groups}
              cardProps={cardProps}
              canEdit={canEdit}
              onOpenRow={onOpenRow}
              onDragStart={(row) => setDrag({ row, from: g.key })}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              onMove={(row, to) => move(row, g.key, to)}
              labelOf={labelOf}
            />
            {canEdit ? (
              <Button
                size="sm"
                variant="ghost"
                className="justify-start"
                leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
                aria-label={t('docs.db.newInGroup', { name: text })}
                onClick={() => {
                  const value = valueForGroupMove(groupProp, undefined, null, g.key);
                  create.mutate(value === null ? {} : { values: { [groupProp.id]: value } }, {
                    onSuccess: (row) => onOpenRow(row.id),
                    onError: (err) =>
                      toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed')),
                  });
                }}
              >
                {t('docs.db.new')}
              </Button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function GroupCards({
  db,
  params,
  group,
  groupProp,
  groups,
  cardProps,
  canEdit,
  onOpenRow,
  onDragStart,
  onDragEnd,
  onMove,
  labelOf,
}: {
  db: Database;
  params: Record<string, string>;
  group: Group;
  groupProp: DatabaseProperty;
  groups: Group[];
  cardProps: DatabaseProperty[];
  canEdit: boolean;
  onOpenRow: (rowId: string) => void;
  onDragStart: (row: DatabaseRow) => void;
  onDragEnd: () => void;
  onMove: (row: DatabaseRow, to: GroupKey) => void;
  labelOf: (key: GroupKey) => { text: string; node: ReactNode };
}) {
  const t = useT();
  const ctx = useFormatContext();
  const [more, setMore] = useState(false);
  const extra = useGroupRows(db.id, params, groupProp.id, group.key, more);
  const seen = new Set(group.rows.map((r) => r.id));
  const extraRows = (extra.data?.pages.flatMap((p) => p.data) ?? []).filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
  const rows = [...group.rows, ...extraRows];
  const hasMore = more ? !!extra.hasNextPage : group.hasMore;

  return (
    <>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li
            key={row.id}
            draggable={canEdit}
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', row.title);
              onDragStart(row);
            }}
            onDragEnd={onDragEnd}
            data-card={row.id}
            onClick={(e) => {
              // Mouse convenience: the whole card opens the row (keyboard: the title button).
              if (!(e.target as HTMLElement).closest('button, a')) onOpenRow(row.id);
            }}
            className="group relative flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-surface p-2.5 pr-8 text-sm shadow-sm hover:border-border-strong"
          >
            <button
              type="button"
              onClick={() => onOpenRow(row.id)}
              className="self-start rounded text-left font-medium hover:underline"
            >
              {row.title || t('docs.untitled')}
            </button>
            {cardProps
              .filter((p) => !isEmptyCell(row.values[p.id]) || p.type === 'checkbox')
              .slice(0, 4)
              .map((p) => (
                <span key={p.id} className="flex min-w-0 items-center gap-1 text-xs text-fg-muted">
                  <span className="sr-only">{p.name}: </span>
                  <CellDisplay prop={p} value={row.values[p.id]} ctx={ctx} />
                </span>
              ))}
            {canEdit ? (
              <Menu modal={false}>
                <MenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t('docs.db.cardActions', {
                      title: row.title || t('docs.untitled'),
                    })}
                    className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded text-fg-subtle opacity-0 hover:bg-surface-hover focus:opacity-100 group-hover:opacity-100"
                  >
                    <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                  </button>
                </MenuTrigger>
                <MenuContent align="end">
                  <MenuLabel>{t('docs.db.moveToGroup')}</MenuLabel>
                  {groups
                    .filter((g) => g.key !== group.key)
                    .map((g) => (
                      <MenuItem key={groupKeyParam(g.key)} onSelect={() => onMove(row, g.key)}>
                        {labelOf(g.key).text}
                      </MenuItem>
                    ))}
                </MenuContent>
              </Menu>
            ) : null}
          </li>
        ))}
      </ul>
      {hasMore ? (
        <Button
          size="sm"
          variant="ghost"
          loading={extra.isFetching}
          onClick={() => (more ? void extra.fetchNextPage() : setMore(true))}
        >
          {t('docs.db.loadMore')}
        </Button>
      ) : null}
    </>
  );
}
