'use client';

import { Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocTitle } from '@/components/docs/doc-title';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton, TabsContent, Tabs } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import {
  useDatabaseByDocument,
  useDatabaseRealtime,
  useRowMutations,
  useSchemaMutations,
} from '@/lib/api/databases';
import type { DocumentDetail } from '@/lib/api/docs';
import { useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { ArchivedRowsButton } from './archived-rows';
import { BoardView } from './board-view';
import { nextOptionColor } from './cells';
import {
  isGroupable,
  newFilter,
  orderedProperties,
  queryStateOf,
  reorderedIds,
  toQueryParams,
  toViewConfigPatch,
  visibleProperties,
  type Database,
  type DatabaseProperty,
  type QueryState,
  type ViewConfigPatch,
} from './model';
import { PropertyDialog } from './property-dialog';
import { QueryToolbar } from './query-toolbar';
import { RowDetail } from './row-detail';
import { TableView, type ColumnActions } from './table-view';
import { ViewTabs } from './view-tabs';

const VIEW_SAVE_DELAY_MS = 500;

function readView(databaseId: string): string | null {
  try {
    return window.localStorage.getItem(`nx-db-view:${databaseId}`);
  } catch {
    return null;
  }
}
function writeView(databaseId: string, viewId: string) {
  try {
    window.localStorage.setItem(`nx-db-view:${databaseId}`, viewId);
  } catch {
    /* storage unavailable */
  }
}

/** A database document: title, view tabs, filters / sorts, and the table or board. */
export function DatabaseView({ doc }: { doc: DocumentDetail }) {
  const t = useT();
  const { user } = useAuth();
  const db = useDatabaseByDocument(doc.id);
  useDatabaseRealtime(doc.id, db.data?.id ?? null, user?.id ?? null);
  if (db.isLoading) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-9 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!db.data) return <p className="text-sm text-danger">{t('docs.db.loadFailed')}</p>;
  return (
    <DatabaseInner
      db={db.data}
      doc={doc}
      canEdit={db.data.canEdit && doc.archivedAt === null && db.data.archivedAt === null}
    />
  );
}

function DatabaseInner({
  db,
  doc,
  canEdit,
}: {
  db: Database;
  doc: DocumentDetail;
  canEdit: boolean;
}) {
  const t = useT();
  const schema = useSchemaMutations(doc.id, db.id);
  const rowsApi = useRowMutations(db.id);
  const views = useMemo(() => [...db.views].sort((a, b) => a.position - b.position), [db.views]);
  const [chosen, setChosen] = useState<string | null>(() =>
    typeof window === 'undefined' ? null : readView(db.id),
  );
  const view = views.find((v) => v.id === chosen) ?? views[0]!;
  const propsById = useMemo(() => new Map(db.properties.map((p) => [p.id, p])), [db.properties]);
  const [drafts, setDrafts] = useState<Record<string, QueryState>>({});
  const state = drafts[view.id] ?? queryStateOf(view);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [propDialog, setPropDialog] = useState<{ prop: DatabaseProperty | null } | null>(null);
  const [deletingProp, setDeletingProp] = useState<DatabaseProperty | null>(null);
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed'));

  // Filters / sorts are saved to the view after a short pause (typing a filter value sends one
  // request). A pending save is flushed, never dropped: when the view unmounts (navigating in the
  // app) and, as a keepalive request, when the page is unloaded (reload, closing the tab).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSave = useRef<{ viewId: string; config: ViewConfigPatch } | null>(null);
  const { mutateAsync: saveView } = schema.updateView;
  const flushSave = useCallback(
    (keepalive = false) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const pending = pendingSave.current;
      pendingSave.current = null;
      if (!pending) return;
      saveView({
        viewId: pending.viewId,
        body: { config: pending.config },
        ...(keepalive ? { keepalive } : {}),
      }).catch((err: unknown) =>
        toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed')),
      );
    },
    [saveView, t],
  );
  useEffect(() => {
    const onPageHide = () => flushSave(true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      flushSave();
    };
  }, [flushSave]);

  const setState = (next: QueryState) => {
    setDrafts((d) => ({ ...d, [view.id]: next }));
    if (!canEdit) return;
    // Another view's pending change goes out now rather than being replaced.
    if (pendingSave.current && pendingSave.current.viewId !== view.id) flushSave();
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const config = toViewConfigPatch(next, propsById);
    const saved = toViewConfigPatch(queryStateOf(view), propsById);
    if (JSON.stringify(config) === JSON.stringify(saved)) {
      pendingSave.current = null;
      return;
    }
    pendingSave.current = { viewId: view.id, config };
    saveTimer.current = setTimeout(() => flushSave(), VIEW_SAVE_DELAY_MS);
  };

  const paramsJson = JSON.stringify(toQueryParams(view.id, state, propsById));
  const params = useMemo(() => JSON.parse(paramsJson) as Record<string, string>, [paramsJson]);
  const visible = visibleProperties(db.properties, view.config);
  const ordered = orderedProperties(db.properties, view.config);

  const updateConfig = (config: Record<string, unknown>) =>
    schema.updateView.mutate({ viewId: view.id, body: { config } }, { onError: fail });

  const createOption = async (prop: DatabaseProperty, name: string) => {
    const options = [
      ...(prop.config.options ?? []).map((o) => ({ id: o.id, name: o.name, color: o.color })),
      { name, color: nextOptionColor(prop) },
    ];
    try {
      const updated = await schema.updateProperty.mutateAsync({
        propertyId: prop.id,
        body: { config: { options } },
      });
      return (
        updated.config.options?.find((o) => o.name.toLowerCase() === name.toLowerCase())?.id ?? null
      );
    } catch (err) {
      fail(err);
      return null;
    }
  };

  const actions: ColumnActions = {
    edit: (prop) => setPropDialog({ prop }),
    add: () => setPropDialog({ prop: null }),
    sort: (prop, direction) =>
      setState({
        ...state,
        sorts: [
          { propertyId: prop.id, direction },
          ...state.sorts.filter((s) => s.propertyId !== prop.id),
        ].slice(0, 5),
      }),
    filter: (prop) => {
      setState({ ...state, filters: [...state.filters, newFilter(prop)] });
      toast(t('docs.db.filterAdded', { name: prop.name }));
    },
    hide: (prop) =>
      updateConfig({
        hiddenPropertyIds: [...new Set([...view.config.hiddenPropertyIds, prop.id])],
      }),
    move: (prop, delta) => {
      const ids = reorderedIds(visible, prop.id, delta);
      if (!ids) return;
      const hidden = ordered.filter((p) => !ids.includes(p.id)).map((p) => p.id);
      updateConfig({ propertyOrder: [...ids, ...hidden] });
    },
    remove: (prop) => setDeletingProp(prop),
    createOption,
  };

  const createView = (type: 'table' | 'board') => {
    const groupBy = type === 'board' ? db.properties.find(isGroupable)?.id : undefined;
    schema.createView.mutate(
      {
        name: type === 'board' ? t('docs.db.boardView') : t('docs.db.tableView'),
        type,
        ...(groupBy ? { config: { groupByPropertyId: groupBy } } : {}),
      },
      {
        onSuccess: (v) => {
          setChosen(v.id);
          writeView(db.id, v.id);
        },
        onError: fail,
      },
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <DocTitle doc={doc} canEdit={canEdit} />
      <Tabs
        value={view.id}
        onValueChange={(id) => {
          setChosen(id);
          writeView(db.id, id);
        }}
      >
        <ViewTabs
          views={views}
          activeId={view.id}
          canEdit={canEdit}
          onCreate={createView}
          onRename={(id, name) =>
            schema.updateView.mutate({ viewId: id, body: { name } }, { onError: fail })
          }
          onDelete={(id) =>
            schema.deleteView.mutate(id, {
              onSuccess: () => setChosen(null),
              onError: fail,
            })
          }
          onReorder={(ids) => schema.reorderViews.mutate(ids, { onError: fail })}
        />
        <TabsContent value={view.id} className="flex flex-col gap-3 pt-3 outline-none">
          <QueryToolbar
            properties={ordered}
            state={state}
            onChange={setState}
            hiddenIds={view.config.hiddenPropertyIds}
            onToggleHidden={(id, hidden) =>
              updateConfig({
                hiddenPropertyIds: hidden
                  ? [...new Set([...view.config.hiddenPropertyIds, id])]
                  : view.config.hiddenPropertyIds.filter((x) => x !== id),
              })
            }
            canEdit={canEdit}
          >
            {view.type === 'board' && canEdit ? (
              <div className="w-48">
                <Select
                  aria-label={t('docs.db.groupBy')}
                  value={view.config.groupByPropertyId ?? ''}
                  placeholder={t('docs.db.groupBy')}
                  onValueChange={(id) => updateConfig({ groupByPropertyId: id })}
                  options={db.properties
                    .filter(isGroupable)
                    .map((p) => ({ value: p.id, label: t('docs.db.groupedBy', { name: p.name }) }))}
                />
              </div>
            ) : null}
            <ArchivedRowsButton databaseId={db.id} canEdit={canEdit} />
            {canEdit ? (
              <Button
                size="sm"
                variant="primary"
                className="ml-auto"
                leftIcon={<Plus aria-hidden="true" className="h-4 w-4" />}
                loading={rowsApi.create.isPending}
                onClick={() =>
                  rowsApi.create.mutate(
                    {},
                    { onSuccess: (row) => setOpenRow(row.id), onError: fail },
                  )
                }
              >
                {t('docs.db.new')}
              </Button>
            ) : null}
          </QueryToolbar>
          {view.type === 'board' ? (
            <BoardView
              db={db}
              view={view}
              params={params}
              properties={db.properties}
              visible={visible}
              canEdit={canEdit}
              onOpenRow={setOpenRow}
              onGroupBy={(id) => updateConfig({ groupByPropertyId: id })}
              onAddProperty={() => setPropDialog({ prop: null })}
            />
          ) : (
            <TableView
              db={{ ...db, title: doc.title || t('docs.untitled') }}
              view={view}
              params={params}
              columns={visible}
              canEdit={canEdit}
              onOpenRow={setOpenRow}
              actions={actions}
            />
          )}
        </TabsContent>
      </Tabs>
      {openRow ? (
        <RowDetail
          db={db}
          rowId={openRow}
          onClose={() => setOpenRow(null)}
          properties={ordered}
          canEdit={canEdit}
          createOption={createOption}
        />
      ) : null}
      {propDialog ? (
        <PropertyDialog
          prop={propDialog.prop}
          open
          onOpenChange={(o) => {
            if (!o) setPropDialog(null);
          }}
          pending={schema.createProperty.isPending || schema.updateProperty.isPending}
          onSubmit={async (input) => {
            const p = propDialog.prop;
            if (!p) {
              await schema.createProperty.mutateAsync(input);
              return;
            }
            const body: { name?: string; type?: string; config?: Record<string, unknown> } = {};
            if (input.name !== p.name) body.name = input.name;
            if (!p.isTitle && input.type !== p.type) body.type = input.type;
            if (input.config) body.config = input.config;
            if (Object.keys(body).length > 0)
              await schema.updateProperty.mutateAsync({ propertyId: p.id, body });
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deletingProp !== null}
        onOpenChange={(o) => {
          if (!o) setDeletingProp(null);
        }}
        title={t('docs.db.deletePropertyTitle', { name: deletingProp?.name ?? '' })}
        body={t('docs.db.deletePropertyBody')}
        confirmLabel={t('docs.db.deleteProperty')}
        pending={schema.deleteProperty.isPending}
        onConfirm={() => {
          if (!deletingProp) return;
          schema.deleteProperty.mutate(deletingProp.id, {
            onSuccess: () => setDeletingProp(null),
            onError: fail,
          });
        }}
      />
    </div>
  );
}
