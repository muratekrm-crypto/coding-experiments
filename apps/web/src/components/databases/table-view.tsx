'use client';

import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Popover as P } from 'radix-ui';
import {
  ArrowDownNarrowWide,
  ArrowLeft,
  ArrowRight,
  ArrowUpNarrowWide,
  EyeOff,
  Filter,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { databaseKeys, useDatabaseRows, useRowMutations, type RowsPage } from '@/lib/api/databases';
import { useT } from '@/lib/i18n/provider';
import { useOrgId } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { CellDisplay, ChoiceEditor, TextCellEditor, useFormatContext } from './cells';
import {
  cellOf,
  cellPatch,
  withCell,
  type CellInput,
  type Database,
  type DatabaseProperty,
  type DatabaseRow,
  type DatabaseView,
} from './model';
import { PropertyTypeIcon } from './property-type-icon';

const ROW_HEIGHT = 36;
const TITLE_WIDTH = 280;
const COLUMN_WIDTH = 180;

export interface ColumnActions {
  edit: (prop: DatabaseProperty) => void;
  add: () => void;
  sort: (prop: DatabaseProperty, direction: 'asc' | 'desc') => void;
  filter: (prop: DatabaseProperty) => void;
  hide: (prop: DatabaseProperty) => void;
  move: (prop: DatabaseProperty, delta: -1 | 1) => void;
  remove: (prop: DatabaseProperty) => void;
  createOption: (prop: DatabaseProperty, name: string) => Promise<string | null>;
}

const TEXT_LIKE = new Set(['text', 'number', 'url', 'date']);
const isTextLike = (p: DatabaseProperty) => p.isTitle || TEXT_LIKE.has(p.type);

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((x, i) => x === b[i]);
  const norm = (v: unknown) => (v === undefined || v === '' || v === false ? null : v);
  return norm(a) === norm(b);
}

/**
 * Table view (WAI-ARIA grid): virtualized rows, arrow-key cell navigation with a roving tab
 * stop, Enter/F2 (or typing) edits, Escape cancels, Space toggles checkboxes, Mod+Enter opens
 * the row. Column header menus manage properties and the view's sort / filter / visibility.
 */
export function TableView({
  db,
  view,
  params,
  columns,
  canEdit,
  onOpenRow,
  actions,
}: {
  db: Database;
  view: DatabaseView;
  params: Record<string, string>;
  columns: DatabaseProperty[];
  canEdit: boolean;
  onOpenRow: (rowId: string) => void;
  actions: ColumnActions;
}) {
  const t = useT();
  const orgId = useOrgId();
  const qc = useQueryClient();
  const ctx = useFormatContext();
  const helpId = useId();
  const rowsQ = useDatabaseRows(db.id, params);
  const { create, update } = useRowMutations(db.id);
  const rows = rowsQ.data?.pages.flatMap((p) => p.data) ?? [];
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState({ r: 0, c: 0 });
  const [editing, setEditing] = useState<{
    rowId: string;
    propId: string;
    initialText?: string;
  } | null>(null);
  const [headerMenu, setHeaderMenu] = useState<number | null>(null);

  // The component is not compiler-memoized; nothing memoized receives virtualizer functions.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });
  const items = virtualizer.getVirtualItems();
  const lastIndex = items.at(-1)?.index ?? -1;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = rowsQ;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && lastIndex >= rows.length - 20) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, lastIndex, rows.length]);

  const widths = columns.map(
    (p) => view.config.columnWidths[p.id] ?? (p.isTitle ? TITLE_WIDTH : COLUMN_WIDTH),
  );
  const totalWidth = widths.reduce((a, b) => a + b, 0);
  const maxR = rows.length - 1;
  const maxC = columns.length - 1;
  const r = Math.min(active.r, maxR);
  const c = Math.min(active.c, maxC);
  const activeRendered = r === -1 || items.some((i) => i.index === r);
  const isTabStop = (row: number, col: number) =>
    activeRendered ? row === r && col === c : row === -1 && col === 0;

  // A focus request waiting for the virtualizer to render its row. Only the latest request may
  // run: a stale one firing after further navigation (or after an editor opened) would move
  // focus back, blur the editor and commit / close it.
  const pendingFocus = useRef<number | null>(null);
  const cancelPendingFocus = () => {
    if (pendingFocus.current !== null) cancelAnimationFrame(pendingFocus.current);
    pendingFocus.current = null;
  };
  useEffect(() => cancelPendingFocus, []);

  const focusCell = (row: number, col: number) => {
    cancelPendingFocus();
    setActive({ r: row, c: col });
    if (row >= 0) virtualizer.scrollToIndex(row, { align: 'auto' });
    const find = () =>
      gridRef.current?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`) ?? null;
    const rendered = find();
    if (rendered) {
      rendered.focus();
      return;
    }
    const retry = (attempt: number) => {
      pendingFocus.current = requestAnimationFrame(() => {
        pendingFocus.current = null;
        const el = find();
        if (el) el.focus();
        else if (attempt < 5) retry(attempt + 1);
      });
    };
    retry(0);
  };

  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed'));

  const commit = (row: DatabaseRow, prop: DatabaseProperty, value: CellInput) => {
    if (sameValue(cellOf(row, prop), value)) return;
    update.mutate(
      { rowId: row.id, body: cellPatch(prop, value), optimistic: withCell(row, prop, value) },
      { onError: fail },
    );
  };

  const startEdit = (row: number, col: number, initialText?: string) => {
    const record = rows[row];
    const prop = columns[col];
    if (!record || !prop || !canEdit) return;
    if (prop.type === 'checkbox' && !prop.isTitle) {
      commit(record, prop, !(cellOf(record, prop) === true));
      return;
    }
    if (initialText !== undefined && !isTextLike(prop)) initialText = undefined;
    cancelPendingFocus();
    setEditing({ rowId: record.id, propId: prop.id, initialText });
  };

  const stopEdit = (move?: 'down' | 'right' | 'left') => {
    setEditing(null);
    const next =
      move === 'down'
        ? { r: Math.min(maxR, r + 1), c }
        : move === 'right'
          ? { r, c: Math.min(maxC, c + 1) }
          : move === 'left'
            ? { r, c: Math.max(0, c - 1) }
            : { r, c };
    focusCell(next.r, next.c);
  };

  const addRow = () =>
    create.mutate(
      {},
      {
        onSuccess: (row) => {
          const data = qc.getQueryData<InfiniteData<RowsPage>>(
            databaseKeys.rows(orgId, db.id, params),
          );
          const index = data?.pages.flatMap((p) => p.data).findIndex((x) => x.id === row.id) ?? -1;
          if (index >= 0) {
            cancelPendingFocus();
            setActive({ r: index, c: 0 });
            virtualizer.scrollToIndex(index);
            setEditing({ rowId: row.id, propId: columns[0]!.id });
          } else toast.success(t('docs.db.rowAdded'));
        },
        onError: fail,
      },
    );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;
    const target = e.target as HTMLElement;
    if (!target.dataset.cell) return;
    const mod = e.metaKey || e.ctrlKey;
    const record = r >= 0 ? rows[r] : undefined;
    const prop = columns[c];
    const move = (row: number, col: number) => {
      e.preventDefault();
      focusCell(Math.max(-1, Math.min(maxR, row)), Math.max(0, Math.min(maxC, col)));
    };
    switch (e.key) {
      case 'ArrowDown':
        return move(r + 1, c);
      case 'ArrowUp':
        return move(r - 1, c);
      case 'ArrowRight':
        return move(r, c + 1);
      case 'ArrowLeft':
        return move(r, c - 1);
      case 'PageDown':
        return move(r + 10, c);
      case 'PageUp':
        return move(r - 10, c);
      case 'Home':
        return move(mod ? -1 : r, 0);
      case 'End':
        return move(mod ? maxR : r, maxC);
      case 'Enter':
        e.preventDefault();
        if (r === -1) setHeaderMenu(c);
        else if (mod && record) onOpenRow(record.id);
        else startEdit(r, c);
        return;
      case 'F2':
        e.preventDefault();
        if (r >= 0) startEdit(r, c);
        return;
      case ' ':
        if (r >= 0 && prop?.type === 'checkbox' && !prop.isTitle) {
          e.preventDefault();
          startEdit(r, c);
        }
        return;
      case 'Delete':
      case 'Backspace':
        if (record && prop && canEdit && !prop.isTitle) {
          e.preventDefault();
          commit(record, prop, prop.type === 'checkbox' ? false : null);
        }
        return;
      default:
        if (r >= 0 && e.key.length === 1 && !mod && !e.altKey && prop && isTextLike(prop)) {
          e.preventDefault();
          startEdit(r, c, e.key);
        }
    }
  };

  if (rowsQ.isLoading) {
    return (
      <div className="flex flex-col gap-1 py-2" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }

  const sortOf = (p: DatabaseProperty) => view.config.sorts.find((s) => s.propertyId === p.id);

  return (
    <div className="flex flex-col gap-2">
      <p id={helpId} className="sr-only">
        {t('docs.db.gridHelp')}
      </p>
      <div
        ref={scrollRef}
        className="relative max-h-[calc(100dvh-16rem)] min-h-40 overflow-auto rounded-lg border border-border"
      >
        <div className="flex w-max min-w-full">
          <div
            ref={gridRef}
            role="grid"
            aria-label={db.title}
            aria-describedby={helpId}
            aria-rowcount={rowsQ.hasNextPage ? -1 : rows.length + 1}
            aria-colcount={columns.length}
            aria-readonly={!canEdit || undefined}
            onKeyDown={onKeyDown}
            style={{ width: totalWidth }}
            className="text-sm"
          >
            <div role="rowgroup" className="sticky top-0 z-10 bg-surface-2">
              <div role="row" aria-rowindex={1} className="flex border-b border-border">
                {columns.map((p, ci) => {
                  const sort = sortOf(p);
                  return (
                    <div
                      key={p.id}
                      role="columnheader"
                      aria-colindex={ci + 1}
                      aria-sort={
                        sort ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined
                      }
                      tabIndex={isTabStop(-1, ci) ? 0 : -1}
                      data-cell={`-1:${ci}`}
                      onFocus={() => setActive({ r: -1, c: ci })}
                      style={{ width: widths[ci] }}
                      className="flex h-9 shrink-0 items-center border-r border-border px-1 font-medium text-fg-muted outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <Menu
                        modal={false}
                        open={headerMenu === ci}
                        onOpenChange={(o) => setHeaderMenu(o ? ci : null)}
                      >
                        <MenuTrigger asChild>
                          <button
                            type="button"
                            tabIndex={-1}
                            className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded px-1.5 text-left hover:bg-surface-hover"
                          >
                            <PropertyTypeIcon prop={p} />
                            <span className="truncate">{p.name}</span>
                            {sort ? (
                              sort.direction === 'asc' ? (
                                <ArrowUpNarrowWide
                                  aria-hidden="true"
                                  className="ml-auto h-3.5 w-3.5"
                                />
                              ) : (
                                <ArrowDownNarrowWide
                                  aria-hidden="true"
                                  className="ml-auto h-3.5 w-3.5"
                                />
                              )
                            ) : null}
                          </button>
                        </MenuTrigger>
                        <MenuContent>
                          {canEdit ? (
                            <MenuItem
                              icon={<Pencil className="h-4 w-4" />}
                              onSelect={() => actions.edit(p)}
                            >
                              {t('docs.db.editProperty')}
                            </MenuItem>
                          ) : null}
                          <MenuItem
                            icon={<ArrowUpNarrowWide className="h-4 w-4" />}
                            onSelect={() => actions.sort(p, 'asc')}
                          >
                            {t('docs.db.sortAsc')}
                          </MenuItem>
                          <MenuItem
                            icon={<ArrowDownNarrowWide className="h-4 w-4" />}
                            onSelect={() => actions.sort(p, 'desc')}
                          >
                            {t('docs.db.sortDesc')}
                          </MenuItem>
                          <MenuItem
                            icon={<Filter className="h-4 w-4" />}
                            onSelect={() => actions.filter(p)}
                          >
                            {t('docs.db.filterBy')}
                          </MenuItem>
                          {canEdit && !p.isTitle ? (
                            <>
                              <MenuItem
                                icon={<EyeOff className="h-4 w-4" />}
                                onSelect={() => actions.hide(p)}
                              >
                                {t('docs.db.hideProperty')}
                              </MenuItem>
                              <MenuItem
                                icon={<ArrowLeft className="h-4 w-4" />}
                                disabled={ci <= 1}
                                onSelect={() => actions.move(p, -1)}
                              >
                                {t('docs.db.moveLeft')}
                              </MenuItem>
                              <MenuItem
                                icon={<ArrowRight className="h-4 w-4" />}
                                disabled={ci === columns.length - 1}
                                onSelect={() => actions.move(p, 1)}
                              >
                                {t('docs.db.moveRight')}
                              </MenuItem>
                              <MenuSeparator />
                              <MenuItem
                                destructive
                                icon={<Trash2 className="h-4 w-4" />}
                                onSelect={() => actions.remove(p)}
                              >
                                {t('docs.db.deleteProperty')}
                              </MenuItem>
                            </>
                          ) : null}
                        </MenuContent>
                      </Menu>
                    </div>
                  );
                })}
              </div>
            </div>
            <div
              role="rowgroup"
              className="relative"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {items.map((vi) => {
                const row = rows[vi.index]!;
                return (
                  <div
                    key={row.id}
                    role="row"
                    aria-rowindex={vi.index + 2}
                    data-row-id={row.id}
                    className={cn(
                      'absolute left-0 top-0 flex w-full border-b border-border bg-surface hover:bg-bg-subtle',
                    )}
                    style={{ height: ROW_HEIGHT, transform: `translateY(${vi.start}px)` }}
                  >
                    {columns.map((p, ci) => {
                      const value = cellOf(row, p);
                      const isEditing = editing?.rowId === row.id && editing.propId === p.id;
                      return (
                        <div
                          key={p.id}
                          role="gridcell"
                          aria-colindex={ci + 1}
                          aria-readonly={!canEdit || undefined}
                          tabIndex={isTabStop(vi.index, ci) ? 0 : -1}
                          data-cell={`${vi.index}:${ci}`}
                          onFocus={(e) => {
                            if (e.target === e.currentTarget) setActive({ r: vi.index, c: ci });
                          }}
                          onClick={() => {
                            setActive({ r: vi.index, c: ci });
                            if (p.type === 'checkbox' && !p.isTitle) startEdit(vi.index, ci);
                          }}
                          onDoubleClick={() => {
                            if (p.type !== 'checkbox' || p.isTitle) startEdit(vi.index, ci);
                          }}
                          style={{ width: widths[ci] }}
                          className={cn(
                            'group relative flex h-full shrink-0 items-center overflow-hidden border-r border-border px-2 outline-none last:border-r-0',
                            'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                            p.isTitle && 'font-medium',
                          )}
                        >
                          {isEditing && isTextLike(p) ? (
                            <TextCellEditor
                              prop={p}
                              value={value}
                              initialText={editing.initialText}
                              label={`${p.name}: ${row.title || t('docs.untitled')}`}
                              className="absolute inset-0 z-10"
                              onCommit={(v, mv) => {
                                commit(row, p, v);
                                stopEdit(mv);
                              }}
                              onCancel={() => stopEdit()}
                            />
                          ) : (
                            <>
                              <span className="min-w-0 flex-1 truncate">
                                <CellDisplay
                                  prop={p}
                                  value={value}
                                  ctx={ctx}
                                  placeholder={
                                    p.isTitle ? (
                                      <span className="text-fg-subtle">{t('docs.untitled')}</span>
                                    ) : undefined
                                  }
                                />
                              </span>
                              {p.isTitle ? (
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  aria-label={t('docs.db.openRow', {
                                    title: row.title || t('docs.untitled'),
                                  })}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenRow(row.id);
                                  }}
                                  className="ml-1 inline-flex shrink-0 items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-xs text-fg-muted opacity-0 hover:text-fg focus:opacity-100 group-hover:opacity-100 group-focus-visible:opacity-100"
                                >
                                  <Maximize2 aria-hidden="true" className="h-3 w-3" />
                                  {t('docs.db.open')}
                                </button>
                              ) : null}
                            </>
                          )}
                          {isEditing && !isTextLike(p) ? (
                            <P.Root
                              open
                              onOpenChange={(o) => {
                                if (!o) stopEdit();
                              }}
                            >
                              <P.Anchor className="absolute inset-0" />
                              <P.Portal>
                                <P.Content
                                  align="start"
                                  sideOffset={2}
                                  collisionPadding={8}
                                  className="z-50 rounded-lg border border-border bg-surface p-2 shadow-card"
                                >
                                  <ChoiceEditor
                                    prop={p}
                                    value={value}
                                    label={`${p.name}: ${row.title || t('docs.untitled')}`}
                                    onChange={(v) => commit(row, p, v)}
                                    onClose={() => stopEdit()}
                                    onCreateOption={
                                      canEdit ? (name) => actions.createOption(p, name) : undefined
                                    }
                                  />
                                </P.Content>
                              </P.Portal>
                            </P.Root>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          {canEdit ? (
            <div className="sticky top-0 z-10 h-9 shrink-0 self-start border-b border-l border-border bg-surface-2">
              <button
                type="button"
                onClick={actions.add}
                aria-label={t('docs.db.addProperty')}
                title={t('docs.db.addProperty')}
                className="inline-flex h-9 w-10 items-center justify-center text-fg-muted hover:bg-surface-hover hover:text-fg"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>
        {rows.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-fg-muted">{t('docs.db.noRows')}</p>
        ) : null}
      </div>
      <div className="flex items-center gap-3">
        {canEdit ? (
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
            loading={create.isPending}
            onClick={addRow}
          >
            {t('docs.db.newRow')}
          </Button>
        ) : null}
        <span className="text-xs text-fg-subtle" aria-live="polite">
          {rowsQ.isFetchingNextPage
            ? t('common.loading')
            : t('docs.db.rowCount', { count: rows.length })}
          {rowsQ.hasNextPage ? '+' : ''}
        </span>
      </div>
    </div>
  );
}
