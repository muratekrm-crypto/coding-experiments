'use client';

import type { SelectOption } from '@nexus/shared';
import type { DatabasePropertyDto, DatabaseRowDto } from '@nexus/shared/schemas';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  CircleUser,
  Hash,
  Link2,
  List,
  MoreHorizontal,
  Plus,
  Tags,
  Type,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { Button } from '../ui/button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../ui/menu';
import { CellValue, InlineInput, OptionsEditor, valueText, type MemberLite } from './cells';

export const TYPE_ICONS = {
  TEXT: Type,
  NUMBER: Hash,
  SELECT: ChevronDown,
  MULTI_SELECT: Tags,
  DATE: Calendar,
  CHECKBOX: CheckSquare,
  PERSON: CircleUser,
  URL: Link2,
} as const;

const ROW_HEIGHT = 36;
const GUTTER = 36;
const ADD_COLUMN = 44;
export const MIN_WIDTH = 80;
export const MAX_WIDTH = 800;

export function columnWidth(p: DatabasePropertyDto, widths: Record<string, number>): number {
  return widths[p.id] ?? (p.isPrimary ? 280 : 180);
}

const TEXT_EDIT = new Set(['TEXT', 'NUMBER', 'URL', 'DATE']);
const OPTION_EDIT = new Set(['SELECT', 'MULTI_SELECT', 'PERSON']);

export interface ColumnActions {
  edit: (p: DatabasePropertyDto) => void;
  sort: (p: DatabasePropertyDto, direction: 'asc' | 'desc') => void;
  hide: (p: DatabasePropertyDto) => void;
  move: (p: DatabasePropertyDto, delta: -1 | 1) => void;
  resize: (p: DatabasePropertyDto, width: number) => void;
  remove: (p: DatabasePropertyDto) => void;
}

interface Editing {
  rowId: string;
  propertyId: string;
  initialText?: string;
}

function ColumnHeader({
  property,
  index,
  count,
  width,
  canEdit,
  actions,
  menuOpen,
  setMenuOpen,
  cellProps,
}: {
  property: DatabasePropertyDto;
  index: number;
  count: number;
  width: number;
  canEdit: boolean;
  actions: ColumnActions;
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  cellProps: React.HTMLAttributes<HTMLDivElement> & { 'data-cell': string };
}) {
  const { t } = useI18n();
  const Icon = TYPE_ICONS[property.type];
  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    let next = width;
    const onMove = (ev: PointerEvent) => {
      next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width + ev.clientX - startX)));
      const header = target.closest<HTMLElement>('[role="columnheader"]');
      if (header) header.style.width = `${next}px`;
    };
    const onUp = () => {
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      if (next !== width) actions.resize(property, next);
    };
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
  };
  return (
    <div
      role="columnheader"
      {...cellProps}
      className="group/header relative flex items-center border-b border-r border-border bg-surface text-xs font-medium text-muted outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      style={{ width }}
    >
      <Menu open={menuOpen} onOpenChange={setMenuOpen}>
        <MenuTrigger asChild>
          <button
            type="button"
            tabIndex={-1}
            className="flex h-full min-w-0 flex-1 items-center gap-1.5 px-2 text-left hover:bg-surface-2"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
            <span className="truncate">{property.name}</span>
          </button>
        </MenuTrigger>
        <MenuContent>
          {canEdit ? (
            <>
              <MenuItem onSelect={() => actions.edit(property)}>{t('db.editProperty')}</MenuItem>
              <MenuSeparator />
            </>
          ) : null}
          <MenuItem onSelect={() => actions.sort(property, 'asc')}>{t('db.sortAsc')}</MenuItem>
          <MenuItem onSelect={() => actions.sort(property, 'desc')}>{t('db.sortDesc')}</MenuItem>
          {!property.isPrimary ? (
            <MenuItem onSelect={() => actions.hide(property)}>{t('db.hideProperty')}</MenuItem>
          ) : null}
          <MenuSeparator />
          {!property.isPrimary && index > 1 ? (
            <MenuItem onSelect={() => actions.move(property, -1)}>{t('db.moveLeft')}</MenuItem>
          ) : null}
          {!property.isPrimary && index < count - 1 ? (
            <MenuItem onSelect={() => actions.move(property, 1)}>{t('db.moveRight')}</MenuItem>
          ) : null}
          <MenuItem onSelect={() => actions.resize(property, Math.min(MAX_WIDTH, width + 60))}>
            {t('db.widen')}
          </MenuItem>
          <MenuItem onSelect={() => actions.resize(property, Math.max(MIN_WIDTH, width - 60))}>
            {t('db.narrow')}
          </MenuItem>
          {canEdit && !property.isPrimary ? (
            <>
              <MenuSeparator />
              <MenuItem danger onSelect={() => actions.remove(property)}>
                {t('db.deleteProperty')}
              </MenuItem>
            </>
          ) : null}
        </MenuContent>
      </Menu>
      <span
        aria-hidden="true"
        onPointerDown={startResize}
        className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize opacity-0 hover:bg-accent/40 hover:opacity-100 group-hover/header:opacity-60"
      />
    </div>
  );
}

export function TableView({
  columns,
  rows,
  total,
  widths,
  canEdit,
  members,
  memberMap,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onCellChange,
  onAddRow,
  onDeleteRow,
  onAddProperty,
  onCreateOption,
  columnActions,
}: {
  columns: DatabasePropertyDto[];
  rows: DatabaseRowDto[];
  total: number;
  widths: Record<string, number>;
  canEdit: boolean;
  members: MemberLite[];
  memberMap: ReadonlyMap<string, MemberLite>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  onCellChange: (rowId: string, property: DatabasePropertyDto, value: unknown) => void;
  onAddRow: () => void;
  onDeleteRow: (row: DatabaseRowDto) => void;
  onAddProperty: () => void;
  onCreateOption: (property: DatabasePropertyDto, name: string) => Promise<SelectOption | null>;
  columnActions: ColumnActions;
}) {
  const { t, locale } = useI18n();
  const { me } = useOrgContext();
  const scrollRef = useRef<HTMLDivElement>(null);
  // Active cell: row -1 is the header; column 0 is the row-actions gutter.
  const [active, setActive] = useState<{ row: number; col: number }>({ row: 0, col: 1 });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  // TanStack Virtual returns a mutable instance; this app does not use the React Compiler.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  });

  const primary = columns.find((c) => c.isPrimary) ?? columns[0];
  const rowTitle = (row: DatabaseRowDto) =>
    (primary ? valueText(primary, row.values[primary.id], memberMap, locale, me.timezone) : '') ||
    t('docs.untitled');
  const template = [
    `${GUTTER}px`,
    ...columns.map((c) => `${columnWidth(c, widths)}px`),
    `${ADD_COLUMN}px`,
  ].join(' ');
  const lastCol = columns.length;
  const lastRow = rows.length - 1;
  const clampedActive = {
    row: Math.min(active.row, lastRow),
    col: Math.min(active.col, lastCol),
  };

  const focusCell = (row: number, col: number) => {
    setActive({ row, col });
    if (row >= 0) virtualizer.scrollToIndex(row, { align: 'auto' });
    requestAnimationFrame(() =>
      scrollRef.current?.querySelector<HTMLElement>(`[data-cell="${row}:${col}"]`)?.focus(),
    );
  };

  const stopEditing = (row: number, col: number) => {
    setEditing(null);
    focusCell(row, col);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editing || menu) return;
    const { row, col } = clampedActive;
    const property = col >= 1 ? columns[col - 1] : undefined;
    const record = row >= 0 ? rows[row] : undefined;
    let handled = true;
    switch (e.key) {
      case 'ArrowDown':
        focusCell(Math.min(lastRow, row + 1), col);
        break;
      case 'ArrowUp':
        focusCell(Math.max(-1, row - 1), col);
        break;
      case 'ArrowRight':
        focusCell(row, Math.min(lastCol, col + 1));
        break;
      case 'ArrowLeft':
        focusCell(row, Math.max(0, col - 1));
        break;
      case 'Home':
        focusCell(e.ctrlKey || e.metaKey ? 0 : row, e.ctrlKey || e.metaKey ? 1 : 0);
        break;
      case 'End':
        focusCell(e.ctrlKey || e.metaKey ? lastRow : row, lastCol);
        break;
      case 'PageDown':
        focusCell(Math.min(lastRow, row + 10), col);
        break;
      case 'PageUp':
        focusCell(Math.max(0, row - 10), col);
        break;
      case 'Enter':
      case 'F2':
        if (row === -1 && property) setMenu(`h:${property.id}`);
        else if (col === 0 && record && canEdit) setMenu(`r:${record.id}`);
        else if (record && property && canEdit) {
          if (property.type === 'CHECKBOX')
            onCellChange(record.id, property, record.values[property.id] !== true);
          else setEditing({ rowId: record.id, propertyId: property.id });
        } else handled = false;
        break;
      case ' ':
        if (record && property?.type === 'CHECKBOX' && canEdit)
          onCellChange(record.id, property, record.values[property.id] !== true);
        else handled = false;
        break;
      case 'Delete':
      case 'Backspace':
        if (record && property && canEdit && property.type !== 'CHECKBOX')
          onCellChange(record.id, property, null);
        else handled = false;
        break;
      default:
        if (
          record &&
          property &&
          canEdit &&
          (property.type === 'TEXT' || property.type === 'NUMBER' || property.type === 'URL') &&
          e.key.length === 1 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey
        ) {
          setEditing({ rowId: record.id, propertyId: property.id, initialText: e.key });
        } else handled = false;
    }
    if (handled) e.preventDefault();
  };

  // Pointer input is handled once on the grid (cells are addressed by data-cell).
  const cellAt = (target: EventTarget) => {
    const el = (target as HTMLElement).closest<HTMLElement>('[data-cell]');
    if (!el || el.closest('[role="columnheader"]')) return null;
    const [r, c] = (el.dataset.cell ?? '').split(':').map(Number);
    const record = rows[r as number];
    const property = (c as number) >= 1 ? columns[(c as number) - 1] : undefined;
    return record ? { row: r as number, col: c as number, record, property } : null;
  };
  const onGridClick = (e: React.MouseEvent) => {
    const hit = cellAt(e.target);
    if (!hit || editing) return;
    const wasActive = clampedActive.row === hit.row && clampedActive.col === hit.col;
    setActive({ row: hit.row, col: hit.col });
    if (!canEdit || !hit.property) return;
    if (hit.property.type === 'CHECKBOX')
      onCellChange(hit.record.id, hit.property, hit.record.values[hit.property.id] !== true);
    else if (wasActive) setEditing({ rowId: hit.record.id, propertyId: hit.property.id });
  };
  const onGridDoubleClick = (e: React.MouseEvent) => {
    const hit = cellAt(e.target);
    if (!hit || !canEdit || !hit.property || hit.property.type === 'CHECKBOX') return;
    setEditing({ rowId: hit.record.id, propertyId: hit.property.id });
  };

  const cellProps = (row: number, col: number) => ({
    'data-cell': `${row}:${col}`,
    'aria-colindex': col + 1,
    tabIndex: clampedActive.row === row && clampedActive.col === col ? 0 : -1,
    onFocus: () => setActive({ row, col }),
  });

  const totalWidth =
    GUTTER + ADD_COLUMN + columns.reduce((sum, c) => sum + columnWidth(c, widths), 0);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={scrollRef}
        role="grid"
        aria-label={t('db.table')}
        aria-rowcount={total + 1}
        aria-colcount={columns.length + 2}
        aria-readonly={!canEdit || undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onClick={onGridClick}
        onDoubleClick={onGridDoubleClick}
        className="relative max-h-[calc(100dvh-18rem)] min-h-40 overflow-auto rounded-lg border border-border"
      >
        <div style={{ width: totalWidth }} className="min-w-full">
          <div
            role="row"
            aria-rowindex={1}
            className="sticky top-0 z-20 grid h-9"
            style={{ gridTemplateColumns: template }}
          >
            <div
              role="columnheader"
              {...cellProps(-1, 0)}
              aria-label={t('db.rowActions')}
              className="border-b border-r border-border bg-surface outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            />
            {columns.map((p, i) => (
              <ColumnHeader
                key={p.id}
                property={p}
                index={i}
                count={columns.length}
                width={columnWidth(p, widths)}
                canEdit={canEdit}
                actions={columnActions}
                menuOpen={menu === `h:${p.id}`}
                setMenuOpen={(o) => setMenu(o ? `h:${p.id}` : null)}
                cellProps={cellProps(-1, i + 1)}
              />
            ))}
            <div role="columnheader" className="border-b border-border bg-surface">
              {canEdit ? (
                <button
                  type="button"
                  onClick={onAddProperty}
                  aria-label={t('db.addProperty')}
                  title={t('db.addProperty')}
                  className="flex h-full w-full items-center justify-center text-subtle hover:bg-surface-2 hover:text-fg"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-subtle">{t('db.noRows')}</div>
          ) : (
            <div
              role="rowgroup"
              className="relative"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {virtualizer.getVirtualItems().map((item) => {
                const row = rows[item.index] as DatabaseRowDto;
                const title = rowTitle(row);
                return (
                  <div
                    key={row.id}
                    role="row"
                    aria-rowindex={item.index + 2}
                    className="group/row absolute left-0 grid w-full"
                    style={{
                      gridTemplateColumns: template,
                      height: ROW_HEIGHT,
                      transform: `translateY(${item.start}px)`,
                    }}
                  >
                    <div
                      role="gridcell"
                      {...cellProps(item.index, 0)}
                      aria-label={t('db.rowActionsFor', { row: title })}
                      className="flex items-center justify-center border-b border-r border-border bg-canvas outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {canEdit ? (
                        <Menu
                          open={menu === `r:${row.id}`}
                          onOpenChange={(o) => setMenu(o ? `r:${row.id}` : null)}
                        >
                          <MenuTrigger asChild>
                            <button
                              type="button"
                              tabIndex={-1}
                              aria-label={t('db.rowActionsFor', { row: title })}
                              className="rounded p-0.5 text-subtle opacity-0 hover:bg-surface-2 hover:text-fg group-hover/row:opacity-100 data-[state=open]:opacity-100"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </MenuTrigger>
                          <MenuContent
                            onCloseAutoFocus={(e) => {
                              e.preventDefault();
                              focusCell(Math.min(item.index, rows.length - 2), 0);
                            }}
                          >
                            <MenuItem danger onSelect={() => onDeleteRow(row)}>
                              {t('db.deleteRow')}
                            </MenuItem>
                          </MenuContent>
                        </Menu>
                      ) : null}
                    </div>
                    {columns.map((p, j) => {
                      const col = j + 1;
                      const value = row.values[p.id];
                      const isEditing = editing?.rowId === row.id && editing.propertyId === p.id;
                      const label = `${p.name}, ${title}`;
                      const content = (
                        <div
                          className={cn(
                            'flex h-full min-w-0 items-center gap-1 px-2',
                            p.type === 'NUMBER' && 'justify-end',
                          )}
                        >
                          <CellValue property={p} value={value} members={memberMap} />
                        </div>
                      );
                      return (
                        <div
                          key={p.id}
                          role="gridcell"
                          {...cellProps(item.index, col)}
                          aria-label={label}
                          aria-readonly={!canEdit || undefined}
                          className={cn(
                            'relative min-w-0 overflow-hidden border-b border-r border-border bg-canvas text-[13px] outline-none',
                            'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                            p.isPrimary && 'font-medium',
                          )}
                        >
                          {isEditing && TEXT_EDIT.has(p.type) ? (
                            <InlineInput
                              property={p}
                              value={value}
                              {...(editing.initialText !== undefined
                                ? { initialText: editing.initialText }
                                : {})}
                              label={label}
                              onCommit={(v) => {
                                if ((v ?? null) !== (value ?? null)) onCellChange(row.id, p, v);
                                stopEditing(item.index, col);
                              }}
                              onCancel={() => stopEditing(item.index, col)}
                            />
                          ) : isEditing && OPTION_EDIT.has(p.type) ? (
                            <OptionsEditor
                              property={p}
                              value={value}
                              members={members}
                              anchor={content}
                              canCreateOption={canEdit}
                              onChange={(v) => onCellChange(row.id, p, v)}
                              onCreateOption={(name) => onCreateOption(p, name)}
                              onClose={() => stopEditing(item.index, col)}
                            />
                          ) : (
                            content
                          )}
                        </div>
                      );
                    })}
                    <div role="gridcell" className="border-b border-border bg-canvas" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <Button size="sm" variant="ghost" onClick={onAddRow}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('db.newRow')}
          </Button>
        ) : null}
        {hasNextPage ? (
          <Button size="sm" variant="ghost" loading={isFetchingNextPage} onClick={onLoadMore}>
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            {t('common.loadMore')}
          </Button>
        ) : null}
        <span className="ml-auto text-xs text-subtle" aria-live="polite">
          {t('db.rowCount', { count: total })}
        </span>
      </div>
    </div>
  );
}
