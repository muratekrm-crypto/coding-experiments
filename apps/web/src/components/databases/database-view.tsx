'use client';

import {
  jsonEqual,
  SORTABLE_TYPES,
  type DatabaseViewConfig,
  type SelectOption,
} from '@nexus/shared';
import type { DatabaseDto, DatabasePropertyDto, DatabaseRowDto } from '@nexus/shared/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { KanbanSquare, Plus, Table2 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  useDatabaseActions,
  useDatabaseForDocument,
  useDatabaseRows,
  type RowQuery,
} from '@/lib/api/hooks/docs';
import { useMembers } from '@/lib/api/hooks/org';
import { qk } from '@/lib/api/keys';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';
import { useI18n } from '@/lib/i18n';
import { useOrgContext } from '@/lib/org-context';
import { useTopic } from '@/lib/realtime/react';
import { useDebounced } from '@/lib/use-debounced';
import { Button } from '../ui/button';
import { useConfirm } from '../ui/confirm';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '../ui/menu';
import { Skeleton } from '../ui/misc';
import { GROUPABLE_TYPES } from './board-logic';
import { BoardView } from './board-view';
import { optionsOf, type MemberLite } from './cells';
import { nextOptionColor, newOptionId, PropertyDialog } from './property-dialog';
import { TableView, type ColumnActions } from './table-view';
import {
  FilterPopover,
  orderedProperties,
  PropertiesPopover,
  SortPopover,
  validFilters,
} from './toolbar';

const PERSIST_DELAY_MS = 500;

export function DatabaseView({ documentId }: { documentId: string }) {
  const { t } = useI18n();
  const db = useDatabaseForDocument(documentId, true);
  if (db.isPending) return <Skeleton className="h-64" />;
  if (db.error || !db.data) {
    return (
      <p role="alert" className="text-sm text-danger">
        {errorMessage(db.error, t)}
      </p>
    );
  }
  return <DatabaseInner key={db.data.id} database={db.data} documentId={documentId} />;
}

function DatabaseInner({ database, documentId }: { database: DatabaseDto; documentId: string }) {
  const { t } = useI18n();
  const { me, slug } = useOrgContext();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const membersQuery = useMembers();
  const actions = useDatabaseActions(database);
  const canEdit = database.viewerPermissions.update;
  const [viewId, setViewId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DatabaseViewConfig>>({});
  const [propertyDialog, setPropertyDialog] = useState<
    { mode: 'create' } | { mode: 'edit'; property: DatabasePropertyDto } | null
  >(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const members = useMemo<MemberLite[]>(
    () =>
      (membersQuery.data ?? []).map((m) => ({
        userId: m.userId,
        name: m.name,
        avatarUrl: m.avatarUrl,
      })),
    [membersQuery.data],
  );
  const memberMap = useMemo(() => new Map(members.map((m) => [m.userId, m])), [members]);
  const memberOrder = useMemo(() => members.map((m) => m.userId), [members]);

  const view = database.views.find((v) => v.id === viewId) ?? database.views[0];
  const config: DatabaseViewConfig | undefined = view
    ? (drafts[view.id] ?? view.config)
    : undefined;
  const props = database.properties;

  // Others' edits arrive as events on the page topic; refetch in one batch.
  useTopic(`document:${documentId}`, (event) => {
    if (event.actorId === me.id) return;
    if (event.type === 'database.schema_changed') {
      void qc.invalidateQueries({ queryKey: qk.database(slug, documentId) });
    }
    if (event.type.startsWith('database.')) {
      if (refreshTimer.current) return;
      refreshTimer.current = setTimeout(() => {
        refreshTimer.current = null;
        void qc.invalidateQueries({ queryKey: qk.databaseRowsAll(slug, database.id) });
      }, 150);
    }
  });

  const rowQuery: RowQuery = {
    viewId: view?.id ?? null,
    filters: config ? validFilters(config.filters, props) : [],
    sorts: (config?.sorts ?? []).filter((s) => {
      const p = props.find((x) => x.id === s.propertyId);
      return p !== undefined && SORTABLE_TYPES.has(p.type);
    }),
    conjunction: config?.conjunction ?? 'and',
  };
  // Typing in a filter value should not fetch on every keystroke.
  const debouncedKey = useDebounced(JSON.stringify(rowQuery), 300);
  const query = useMemo(() => JSON.parse(debouncedKey) as RowQuery, [debouncedKey]);
  const rows = useDatabaseRows(database.id, query);
  const allRows = useMemo<DatabaseRowDto[]>(
    () => rows.data?.pages.flatMap((p) => p.data) ?? [],
    [rows.data],
  );
  const total = rows.data?.pages[0]?.total ?? 0;

  if (!view || !config) return null;

  const changeConfig = (patch: Partial<DatabaseViewConfig>) => {
    const next: DatabaseViewConfig = { ...config, ...patch };
    const id = view.id;
    setDrafts((d) => ({ ...d, [id]: next }));
    if (!canEdit) return; // viewers filter and sort for themselves only
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      const toSave = { ...next, filters: validFilters(next.filters, props) };
      actions.updateView.mutate(
        { id, config: toSave },
        {
          onSuccess: () =>
            // Keep the draft while it holds unfinished filters the server did not get.
            setDrafts((d) => {
              if (d[id] !== next || !jsonEqual(toSave, next)) return d;
              const rest = { ...d };
              delete rest[id];
              return rest;
            }),
          onError: (err) => toast.error(errorMessage(err, t)),
        },
      );
    }, PERSIST_DELAY_MS);
  };

  const ordered = orderedProperties(database, config);
  const hidden = new Set(config.hiddenPropertyIds);
  const visible = ordered.filter((p) => p.isPrimary || !hidden.has(p.id));
  const primary = ordered.find((p) => p.isPrimary);
  const affectsView = (propertyId: string) =>
    config.filters.some((f) => f.propertyId === propertyId) ||
    config.sorts.some((s) => s.propertyId === propertyId) ||
    config.groupByPropertyId === propertyId;
  const onError = (err: unknown) => toast.error(errorMessage(err, t));

  const setCell = (rowId: string, property: DatabasePropertyDto, value: unknown) =>
    actions.updateRow.mutate(
      { rowId, values: { [property.id]: value }, refresh: affectsView(property.id) },
      { onError },
    );

  const createOption = async (
    property: DatabasePropertyDto,
    name: string,
  ): Promise<SelectOption | null> => {
    const options = optionsOf(property);
    const option: SelectOption = { id: newOptionId(), name, color: nextOptionColor(options) };
    try {
      await actions.updateProperty.mutateAsync({
        id: property.id,
        config: { ...property.config, options: [...options, option] },
      });
      return option;
    } catch (err) {
      onError(err);
      return null;
    }
  };

  const columnActions: ColumnActions = {
    edit: (property) => setPropertyDialog({ mode: 'edit', property }),
    sort: (property, direction) =>
      changeConfig({
        sorts: [
          { propertyId: property.id, direction },
          ...config.sorts.filter((s) => s.propertyId !== property.id),
        ].slice(0, 5),
      }),
    hide: (property) =>
      changeConfig({ hiddenPropertyIds: [...new Set([...config.hiddenPropertyIds, property.id])] }),
    move: (property, delta) => {
      const ids = ordered.map((p) => p.id);
      const from = visible.findIndex((p) => p.id === property.id);
      const neighbour = visible[from + delta];
      if (!neighbour || neighbour.isPrimary) return;
      const a = ids.indexOf(property.id);
      const b = ids.indexOf(neighbour.id);
      [ids[a], ids[b]] = [ids[b] as string, ids[a] as string];
      changeConfig({ propertyOrder: ids });
    },
    resize: (property, width) =>
      changeConfig({ propertyWidths: { ...config.propertyWidths, [property.id]: width } }),
    remove: async (property) => {
      const ok = await confirm({
        title: t('db.deletePropertyTitle', { name: property.name }),
        description: t('db.deletePropertyBody'),
        confirmLabel: t('db.deleteProperty'),
        danger: true,
      });
      if (ok) actions.deleteProperty.mutate(property.id, { onError });
    },
  };

  const groupable = props.filter((p) => GROUPABLE_TYPES.has(p.type));
  const group =
    props.find((p) => p.id === config.groupByPropertyId && GROUPABLE_TYPES.has(p.type)) ??
    groupable.find((p) => p.type === 'SELECT') ??
    groupable[0];

  const addRow = (values: Record<string, unknown> = {}) =>
    actions.addRow.mutate({ values }, { onError });
  const deleteRow = async (row: DatabaseRowDto) => {
    const ok = await confirm({
      title: t('db.deleteRowTitle'),
      description: t('db.deleteRowBody'),
      confirmLabel: t('db.deleteRow'),
      danger: true,
    });
    if (ok) actions.deleteRow.mutate(row.id, { onError });
  };

  const dialogProperty = propertyDialog?.mode === 'edit' ? propertyDialog.property : null;
  const dialogMutation =
    propertyDialog?.mode === 'edit' ? actions.updateProperty : actions.addProperty;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1 border-b border-border">
        <div
          role="tablist"
          aria-label={t('db.views')}
          className="flex min-w-0 items-center gap-0.5 overflow-x-auto"
        >
          {database.views.map((v) => {
            const Icon = v.type === 'BOARD' ? KanbanSquare : Table2;
            const selected = v.id === view.id;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setViewId(v.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                  e.preventDefault();
                  const i = database.views.findIndex((x) => x.id === v.id);
                  const next =
                    database.views[
                      (i + (e.key === 'ArrowRight' ? 1 : -1) + database.views.length) %
                        database.views.length
                    ];
                  if (next) {
                    setViewId(next.id);
                    const tabs =
                      e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
                    tabs?.[database.views.indexOf(next)]?.focus();
                  }
                }}
                className={cn(
                  '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-[13px] font-medium',
                  selected
                    ? 'border-accent text-fg'
                    : 'border-transparent text-muted hover:text-fg',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {v.name}
              </button>
            );
          })}
        </div>
        {canEdit ? (
          <Menu>
            <MenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t('db.addView')}
                title={t('db.addView')}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </Button>
            </MenuTrigger>
            <MenuContent>
              {(['TABLE', 'BOARD'] as const).map((type) => (
                <MenuItem
                  key={type}
                  onSelect={() =>
                    actions.addView.mutate(
                      { name: t(`db.viewTypes.${type}`), type },
                      {
                        onSuccess: (db) => setViewId(db.views[db.views.length - 1]?.id ?? null),
                        onError,
                      },
                    )
                  }
                >
                  {t(`db.viewTypes.${type}`)}
                </MenuItem>
              ))}
              {database.views.length > 1 ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    danger
                    onSelect={async () => {
                      const ok = await confirm({
                        title: t('db.deleteViewTitle', { name: view.name }),
                        confirmLabel: t('db.deleteView'),
                        danger: true,
                      });
                      if (ok)
                        actions.deleteView.mutate(view.id, {
                          onSuccess: () => setViewId(null),
                          onError,
                        });
                    }}
                  >
                    {t('db.deleteView')}
                  </MenuItem>
                </>
              ) : null}
            </MenuContent>
          </Menu>
        ) : null}
      </div>

      <div role="tabpanel" aria-label={view.name} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1">
          <FilterPopover
            config={config}
            properties={props}
            members={members}
            onChange={changeConfig}
          />
          <SortPopover config={config} properties={props} onChange={changeConfig} />
          <PropertiesPopover properties={ordered} config={config} onChange={changeConfig} />
          {view.type === 'BOARD' && groupable.length > 0 ? (
            <label className="ml-1 flex items-center gap-1.5 text-[13px] text-muted">
              {t('db.groupBy')}
              <select
                value={group?.id ?? ''}
                onChange={(e) => changeConfig({ groupByPropertyId: e.target.value || null })}
                className="h-7 rounded-md border border-border bg-canvas px-1.5 text-[13px] text-fg"
              >
                {groupable.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {!canEdit ? (
            <span className="ml-auto text-xs text-subtle">{t('db.viewOnly')}</span>
          ) : view.type === 'BOARD' ? (
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => addRow()}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {t('db.newRow')}
            </Button>
          ) : null}
        </div>

        {rows.isPending ? (
          <Skeleton className="h-48" />
        ) : rows.error ? (
          <p role="alert" className="text-sm text-danger">
            {errorMessage(rows.error, t)}
          </p>
        ) : view.type === 'BOARD' ? (
          group ? (
            <BoardView
              group={group}
              fields={visible.filter((p) => !p.isPrimary && p.id !== group.id)}
              primary={primary}
              rows={allRows}
              canEdit={canEdit}
              manualOrder={rowQuery.sorts.length === 0}
              memberMap={memberMap}
              memberOrder={memberOrder}
              hasNextPage={rows.hasNextPage}
              isFetchingNextPage={rows.isFetchingNextPage}
              onLoadMore={() => void rows.fetchNextPage()}
              onMove={(row, value, position) =>
                actions.updateRow.mutate(
                  {
                    rowId: row.id,
                    ...(value !== undefined ? { values: { [group.id]: value } } : {}),
                    ...(position ? { position } : {}),
                  },
                  { onError },
                )
              }
              onAddRow={addRow}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">
              <p>{t('db.boardNeedsGroup')}</p>
              {canEdit ? (
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  onClick={() => setPropertyDialog({ mode: 'create' })}
                >
                  {t('db.addProperty')}
                </Button>
              ) : null}
            </div>
          )
        ) : (
          <TableView
            columns={visible}
            rows={allRows}
            total={total}
            widths={config.propertyWidths}
            canEdit={canEdit}
            members={members}
            memberMap={memberMap}
            hasNextPage={rows.hasNextPage}
            isFetchingNextPage={rows.isFetchingNextPage}
            onLoadMore={() => void rows.fetchNextPage()}
            onCellChange={setCell}
            onAddRow={() => addRow()}
            onDeleteRow={deleteRow}
            onAddProperty={() => setPropertyDialog({ mode: 'create' })}
            onCreateOption={createOption}
            columnActions={columnActions}
          />
        )}
      </div>

      {propertyDialog ? (
        <PropertyDialog
          key={dialogProperty?.id ?? 'new'}
          property={dialogProperty}
          open
          onOpenChange={(o) => {
            if (!o) {
              setPropertyDialog(null);
              actions.addProperty.reset();
              actions.updateProperty.reset();
            }
          }}
          pending={dialogMutation.isPending}
          error={dialogMutation.error}
          onSubmit={(input) => {
            const done = { onSuccess: () => setPropertyDialog(null) };
            if (dialogProperty)
              actions.updateProperty.mutate(
                { id: dialogProperty.id, name: input.name, config: input.config },
                done,
              );
            else
              actions.addProperty.mutate(
                {
                  name: input.name,
                  type: input.type,
                  config: input.config,
                  afterPropertyId: ordered[ordered.length - 1]?.id ?? null,
                },
                done,
              );
          }}
        />
      ) : null}
    </div>
  );
}
