'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type { databasesContract as c } from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { patchBoardRow, type GroupKey } from '@/components/databases/model';
import { useOrgId } from '../org/org-provider';
import { useRealtimeRoom } from '../realtime/provider';
import { http, orgPath } from './client';

/**
 * Databases (Notion/Airtable-style, hosted by documents of kind 'database'): query keys, hooks,
 * optimistic cache helpers and realtime application of `database.*` events from the hosting
 * document's `doc:<id>` room. Keys start with ['org', orgId, 'databases', …].
 */

export type Database = c.Database;
export type DatabaseProperty = c.DatabaseProperty;
export type DatabaseView = c.DatabaseView;
export type DatabaseRow = c.DatabaseRow;
export type Board = c.Board;

export interface RowsPage {
  data: DatabaseRow[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export const ROWS_PAGE_SIZE = 100;
export const BOARD_PAGE_SIZE = 25;

export const databaseKeys = {
  all: (orgId: string) => ['org', orgId, 'databases'] as const,
  byDoc: (orgId: string, docId: string) => ['org', orgId, 'databases', 'doc', docId] as const,
  /** Prefix of every rows / board query of a database. */
  data: (orgId: string, databaseId: string) => ['org', orgId, 'databases', databaseId] as const,
  rows: (orgId: string, databaseId: string, params: Record<string, string>) =>
    [...databaseKeys.data(orgId, databaseId), 'rows', params] as const,
  board: (orgId: string, databaseId: string, params: Record<string, string>) =>
    [...databaseKeys.data(orgId, databaseId), 'board', params] as const,
  group: (orgId: string, databaseId: string, params: Record<string, string>, key: GroupKey) =>
    [...databaseKeys.data(orgId, databaseId), 'group', params, String(key)] as const,
  row: (orgId: string, databaseId: string, rowId: string) =>
    [...databaseKeys.data(orgId, databaseId), 'row', rowId] as const,
  /** Archived rows (not under 'rows': new rows are never appended to this list). */
  archived: (orgId: string, databaseId: string) =>
    [...databaseKeys.data(orgId, databaseId), 'archived'] as const,
};

const base = (orgId: string, databaseId: string, ...rest: string[]) =>
  orgPath(orgId, 'databases', databaseId, ...rest);

// ---------------------------------------------------------------------------------- reads

export function useDatabaseByDocument(docId: string | null) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: databaseKeys.byDoc(orgId, docId ?? 'none'),
    enabled: !!docId,
    queryFn: () =>
      http
        .get<{ data: Database }>(orgPath(orgId, 'documents', docId!, 'database'))
        .then((r) => r.data),
  });
}

export function useDatabaseRows(databaseId: string, params: Record<string, string>) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: databaseKeys.rows(orgId, databaseId, params),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      http.get<RowsPage>(
        base(orgId, databaseId, 'rows'),
        { ...params, limit: ROWS_PAGE_SIZE, cursor: pageParam ?? undefined },
        signal,
      ),
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

export function useBoard(databaseId: string, params: Record<string, string>, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: databaseKeys.board(orgId, databaseId, params),
    enabled,
    queryFn: ({ signal }) =>
      http
        .get<{
          data: Board;
        }>(base(orgId, databaseId, 'board'), { ...params, limitPerGroup: BOARD_PAGE_SIZE }, signal)
        .then((r) => r.data),
  });
}

/** Further rows of one board group (after the first page returned by the board). */
export function useGroupRows(
  databaseId: string,
  params: Record<string, string>,
  groupByPropertyId: string,
  key: GroupKey,
  enabled: boolean,
) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: databaseKeys.group(orgId, databaseId, params, key),
    enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      http.get<RowsPage>(
        base(orgId, databaseId, 'rows'),
        {
          ...params,
          groupByPropertyId,
          groupKey: key === null ? 'null' : String(key),
          limit: BOARD_PAGE_SIZE * 2,
          cursor: pageParam ?? undefined,
        },
        signal,
      ),
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

/** Archived rows of a database (GET …/rows?archived=true), fetched fresh whenever shown. */
export function useArchivedRows(databaseId: string, enabled: boolean) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: databaseKeys.archived(orgId, databaseId),
    enabled,
    staleTime: 0,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      http.get<RowsPage>(
        base(orgId, databaseId, 'rows'),
        { archived: 'true', limit: ROWS_PAGE_SIZE, cursor: pageParam ?? undefined },
        signal,
      ),
    getNextPageParam: (last) => last.pageInfo.nextCursor,
  });
}

/** One row (row detail), seeded from whichever list or board already shows it. */
export function useRow(databaseId: string, rowId: string | null) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: databaseKeys.row(orgId, databaseId, rowId ?? 'none'),
    enabled: !!rowId,
    queryFn: () =>
      http.get<{ data: DatabaseRow }>(base(orgId, databaseId, 'rows', rowId!)).then((r) => r.data),
    initialData: () => (rowId ? findCachedRow(qc, orgId, databaseId, rowId) : undefined),
    initialDataUpdatedAt: 0,
  });
}

function findCachedRow(
  qc: QueryClient,
  orgId: string,
  databaseId: string,
  rowId: string,
): DatabaseRow | undefined {
  for (const [, data] of qc.getQueriesData<RowsCache | Board>({
    queryKey: databaseKeys.data(orgId, databaseId),
  })) {
    if (!data) continue;
    const rows =
      'pages' in data
        ? data.pages.flatMap((p) => p.data)
        : 'groups' in data
          ? data.groups.flatMap((g) => g.rows)
          : [];
    const hit = rows.find((r) => r.id === rowId);
    if (hit) return hit;
  }
  return undefined;
}

// --------------------------------------------------------------------------- cache helpers

type RowsCache = InfiniteData<RowsPage, string | null>;

function mapRowCaches(
  qc: QueryClient,
  orgId: string,
  databaseId: string,
  mapRows: (rows: DatabaseRow[]) => DatabaseRow[],
  mapBoard: (b: Board) => Board,
) {
  const prefix = databaseKeys.data(orgId, databaseId);
  for (const [key, data] of qc.getQueriesData<RowsCache | Board | DatabaseRow>({
    queryKey: prefix,
  })) {
    if (!data) continue;
    if ('pages' in data) {
      qc.setQueryData<RowsCache>(key, {
        ...data,
        pages: data.pages.map((p) => ({ ...p, data: mapRows(p.data) })),
      });
    } else if ('groups' in data) {
      qc.setQueryData<Board>(key, mapBoard(data));
    } else if ('values' in data) {
      // A single row (row detail); a removed row keeps its last state until the panel closes.
      const [next] = mapRows([data as DatabaseRow]);
      if (next) qc.setQueryData<DatabaseRow>(key, next);
    }
  }
}

/** Snapshot of every rows / board cache of a database (for rollback). */
export function snapshotRowCaches(qc: QueryClient, orgId: string, databaseId: string) {
  return qc.getQueriesData({ queryKey: databaseKeys.data(orgId, databaseId) });
}

export function restoreRowCaches(qc: QueryClient, snapshot: ReturnType<typeof snapshotRowCaches>) {
  for (const [key, data] of snapshot) qc.setQueryData(key, data);
}

export function replaceRowInCaches(
  qc: QueryClient,
  orgId: string,
  databaseId: string,
  row: DatabaseRow,
) {
  mapRowCaches(
    qc,
    orgId,
    databaseId,
    (rows) =>
      rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : rows,
    (b) => patchBoardRow(b, row),
  );
}

export function removeRowFromCaches(
  qc: QueryClient,
  orgId: string,
  databaseId: string,
  rowId: string,
) {
  mapRowCaches(
    qc,
    orgId,
    databaseId,
    (rows) => rows.filter((r) => r.id !== rowId),
    (b) => ({
      ...b,
      groups: b.groups.map((g) =>
        g.rows.some((r) => r.id === rowId)
          ? { ...g, rows: g.rows.filter((r) => r.id !== rowId), count: Math.max(0, g.count - 1) }
          : g,
      ),
    }),
  );
}

function appendRowToTables(qc: QueryClient, orgId: string, databaseId: string, row: DatabaseRow) {
  for (const [key, data] of qc.getQueriesData<RowsCache>({
    queryKey: [...databaseKeys.data(orgId, databaseId), 'rows'],
  })) {
    if (!data || data.pages.some((p) => p.data.some((r) => r.id === row.id))) continue;
    const pages = [...data.pages];
    const last = pages.length - 1;
    // Only when the whole list is loaded; otherwise the row shows up when the user scrolls.
    if (last >= 0 && !pages[last]!.pageInfo.hasMore)
      pages[last] = { ...pages[last]!, data: [...pages[last]!.data, row] };
    qc.setQueryData<RowsCache>(key, { ...data, pages });
  }
}

function patchDatabase(
  qc: QueryClient,
  orgId: string,
  docId: string,
  fn: (db: Database) => Database,
) {
  qc.setQueryData<Database>(databaseKeys.byDoc(orgId, docId), (db) => (db ? fn(db) : db));
}

const upsert = <T extends { id: string; position: number }>(list: T[], item: T): T[] =>
  (list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item]
  ).sort((a, b) => a.position - b.position);

const reorder = <T extends { id: string; position: number }>(list: T[], ids: string[]): T[] => {
  const pos = new Map(ids.map((id, i) => [id, i]));
  return list
    .map((x) => (pos.has(x.id) ? { ...x, position: pos.get(x.id)! } : x))
    .sort((a, b) => a.position - b.position);
};

// ------------------------------------------------------------------------------- mutations

export function useRowMutations(databaseId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (body: {
      title?: string;
      values?: Record<string, unknown>;
      afterId?: string | null;
    }) =>
      http.post<{ data: DatabaseRow }>(base(orgId, databaseId, 'rows'), body).then((r) => r.data),
    onSuccess: (row) => {
      appendRowToTables(qc, orgId, databaseId, row);
      void qc.invalidateQueries({
        queryKey: [...databaseKeys.data(orgId, databaseId), 'board'],
      });
    },
  });

  /** Optimistic cell / title update; `optimistic` is the row as it should look now. */
  const update = useMutation({
    mutationFn: ({ rowId, body }: { rowId: string; body: unknown; optimistic?: DatabaseRow }) =>
      http
        .patch<{ data: DatabaseRow }>(base(orgId, databaseId, 'rows', rowId), body)
        .then((r) => r.data),
    onMutate: async ({ optimistic }) => {
      await qc.cancelQueries({ queryKey: databaseKeys.data(orgId, databaseId) });
      const snapshot = snapshotRowCaches(qc, orgId, databaseId);
      if (optimistic) replaceRowInCaches(qc, orgId, databaseId, optimistic);
      return { snapshot };
    },
    onError: (_e, _v, context) => {
      if (context) restoreRowCaches(qc, context.snapshot);
    },
    onSuccess: (row) => replaceRowInCaches(qc, orgId, databaseId, row),
  });

  const remove = useMutation({
    mutationFn: ({ rowId, action }: { rowId: string; action: 'delete' | 'archive' }) =>
      action === 'delete'
        ? http.delete(base(orgId, databaseId, 'rows', rowId))
        : http.post(base(orgId, databaseId, 'rows', rowId, 'archive')),
    onMutate: async ({ rowId }) => {
      await qc.cancelQueries({ queryKey: databaseKeys.data(orgId, databaseId) });
      const snapshot = snapshotRowCaches(qc, orgId, databaseId);
      removeRowFromCaches(qc, orgId, databaseId, rowId);
      return { snapshot };
    },
    onError: (_e, _v, context) => {
      if (context) restoreRowCaches(qc, context.snapshot);
    },
    // An archived row may show up in the archived-rows list.
    onSuccess: (_r, { action }) => {
      if (action === 'archive')
        void qc.invalidateQueries({ queryKey: databaseKeys.archived(orgId, databaseId) });
    },
  });

  /** Restore an archived row: it leaves the archived list at once; views refetch to place it. */
  const restore = useMutation({
    mutationFn: (rowId: string) =>
      http
        .post<{ data: DatabaseRow }>(base(orgId, databaseId, 'rows', rowId, 'restore'))
        .then((r) => r.data),
    onMutate: async (rowId) => {
      await qc.cancelQueries({ queryKey: databaseKeys.archived(orgId, databaseId) });
      const snapshot = snapshotRowCaches(qc, orgId, databaseId);
      removeRowFromCaches(qc, orgId, databaseId, rowId);
      return { snapshot };
    },
    onError: (_e, _v, context) => {
      if (context) restoreRowCaches(qc, context.snapshot);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: databaseKeys.data(orgId, databaseId) }),
  });

  return { create, update, remove, restore };
}

export function useSchemaMutations(docId: string, databaseId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const invalidateData = () =>
    void qc.invalidateQueries({ queryKey: databaseKeys.data(orgId, databaseId) });
  const refetchDb = () => void qc.invalidateQueries({ queryKey: databaseKeys.byDoc(orgId, docId) });

  const createProperty = useMutation({
    mutationFn: (body: { name: string; type: string; config?: Record<string, unknown> }) =>
      http
        .post<{ data: DatabaseProperty }>(base(orgId, databaseId, 'properties'), body)
        .then((r) => r.data),
    onSuccess: (p) =>
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, properties: upsert(db.properties, p) })),
  });

  const updateProperty = useMutation({
    mutationFn: ({
      propertyId,
      body,
    }: {
      propertyId: string;
      body: { name?: string; type?: string; config?: Record<string, unknown> };
    }) =>
      http
        .patch<{ data: DatabaseProperty }>(base(orgId, databaseId, 'properties', propertyId), body)
        .then((r) => r.data),
    onSuccess: (p, { body }) => {
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, properties: upsert(db.properties, p) }));
      if (body.type !== undefined || body.config !== undefined) {
        invalidateData();
        refetchDb(); // views may have been sanitized
      }
    },
  });

  const deleteProperty = useMutation({
    mutationFn: (propertyId: string) =>
      http.delete(base(orgId, databaseId, 'properties', propertyId)),
    onSuccess: (_r, propertyId) => {
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        properties: db.properties.filter((p) => p.id !== propertyId),
      }));
      refetchDb();
      invalidateData();
    },
  });

  const reorderProperties = useMutation({
    mutationFn: (ids: string[]) =>
      http
        .put<{ data: DatabaseProperty[] }>(base(orgId, databaseId, 'properties', 'order'), { ids })
        .then((r) => r.data),
    onMutate: (ids) => {
      const prev = qc.getQueryData<Database>(databaseKeys.byDoc(orgId, docId));
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, properties: reorder(db.properties, ids) }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(databaseKeys.byDoc(orgId, docId), ctx.prev);
    },
    onSuccess: (properties) => patchDatabase(qc, orgId, docId, (db) => ({ ...db, properties })),
  });

  const createView = useMutation({
    mutationFn: (body: {
      name: string;
      type: 'table' | 'board';
      config?: Record<string, unknown>;
    }) =>
      http.post<{ data: DatabaseView }>(base(orgId, databaseId, 'views'), body).then((r) => r.data),
    onSuccess: (v) =>
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, views: upsert(db.views, v) })),
  });

  const updateView = useMutation({
    mutationFn: ({
      viewId,
      body,
      keepalive,
    }: {
      viewId: string;
      body: { name?: string; type?: 'table' | 'board'; config?: Record<string, unknown> };
      /** Sent while the page unloads (a pending view save must still reach the server). */
      keepalive?: boolean;
    }) =>
      http
        .patch<{ data: DatabaseView }>(
          base(orgId, databaseId, 'views', viewId),
          body,
          ...(keepalive ? [{ keepalive }] : []),
        )
        .then((r) => r.data),
    onMutate: ({ viewId, body }) => {
      const prev = qc.getQueryData<Database>(databaseKeys.byDoc(orgId, docId));
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        views: db.views.map((v) =>
          v.id === viewId
            ? {
                ...v,
                ...(body.name !== undefined ? { name: body.name } : {}),
                ...(body.type !== undefined ? { type: body.type } : {}),
                config: { ...v.config, ...(body.config as Partial<DatabaseView['config']>) },
              }
            : v,
        ),
      }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(databaseKeys.byDoc(orgId, docId), ctx.prev);
    },
    onSuccess: (v) =>
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, views: upsert(db.views, v) })),
  });

  const deleteView = useMutation({
    mutationFn: (viewId: string) => http.delete(base(orgId, databaseId, 'views', viewId)),
    onSuccess: (_r, viewId) =>
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        views: db.views.filter((v) => v.id !== viewId),
      })),
  });

  const reorderViews = useMutation({
    mutationFn: (ids: string[]) =>
      http
        .put<{ data: DatabaseView[] }>(base(orgId, databaseId, 'views', 'order'), { ids })
        .then((r) => r.data),
    onMutate: (ids) => {
      const prev = qc.getQueryData<Database>(databaseKeys.byDoc(orgId, docId));
      patchDatabase(qc, orgId, docId, (db) => ({ ...db, views: reorder(db.views, ids) }));
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(databaseKeys.byDoc(orgId, docId), ctx.prev);
    },
    onSuccess: (views) => patchDatabase(qc, orgId, docId, (db) => ({ ...db, views })),
  });

  const rename = useMutation({
    mutationFn: (body: { title?: string; icon?: string | null }) =>
      http.patch<{ data: Database }>(base(orgId, databaseId), body).then((r) => r.data),
    onSuccess: (db) => qc.setQueryData(databaseKeys.byDoc(orgId, docId), db),
  });

  return {
    createProperty,
    updateProperty,
    deleteProperty,
    reorderProperties,
    createView,
    updateView,
    deleteView,
    reorderViews,
    rename,
  };
}

// -------------------------------------------------------------------------------- realtime

/**
 * Applies `database.*` events from the hosting document's room to the caches. Our own row and
 * schema edits were applied optimistically, so their echoes only patch rows in place; changes
 * by others that can move rows (create, bulk, reorder, conversions) refetch the row queries.
 */
export function applyDatabaseEvent(
  qc: QueryClient,
  orgId: string,
  docId: string,
  databaseId: string,
  event: RealtimeEvent,
  selfId: string | null,
): void {
  const data = event.data as Record<string, unknown> & { databaseId?: string };
  if (data.databaseId && data.databaseId !== databaseId) return;
  const mine = selfId !== null && event.actorId === selfId;
  const invalidateData = () =>
    void qc.invalidateQueries({ queryKey: databaseKeys.data(orgId, databaseId) });
  const invalidateBoards = () =>
    void qc.invalidateQueries({ queryKey: [...databaseKeys.data(orgId, databaseId), 'board'] });
  switch (event.type) {
    case 'database.updated':
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        ...(typeof data.title === 'string' ? { title: data.title } : {}),
        ...(data.icon !== undefined ? { icon: data.icon as string | null } : {}),
      }));
      break;
    case 'database.property.created':
    case 'database.property.updated': {
      const property = data.property as DatabaseProperty | undefined;
      if (property)
        patchDatabase(qc, orgId, docId, (db) => ({
          ...db,
          properties: upsert(db.properties, property),
        }));
      if (event.type === 'database.property.updated') {
        if (Number(data.rowsChanged ?? 0) > 0) invalidateData();
        if (Array.isArray(data.viewIds) && data.viewIds.length > 0)
          void qc.invalidateQueries({ queryKey: databaseKeys.byDoc(orgId, docId) });
      }
      break;
    }
    case 'database.property.deleted':
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        properties: db.properties.filter((p) => p.id !== data.propertyId),
      }));
      void qc.invalidateQueries({ queryKey: databaseKeys.byDoc(orgId, docId) });
      invalidateData();
      break;
    case 'database.properties.reordered':
      if (Array.isArray(data.propertyIds))
        patchDatabase(qc, orgId, docId, (db) => ({
          ...db,
          properties: reorder(db.properties, data.propertyIds as string[]),
        }));
      break;
    case 'database.view.created':
    case 'database.view.updated': {
      const view = data.view as DatabaseView | undefined;
      if (view) patchDatabase(qc, orgId, docId, (db) => ({ ...db, views: upsert(db.views, view) }));
      break;
    }
    case 'database.view.deleted':
      patchDatabase(qc, orgId, docId, (db) => ({
        ...db,
        views: db.views.filter((v) => v.id !== data.viewId),
      }));
      break;
    case 'database.views.reordered':
      if (Array.isArray(data.viewIds))
        patchDatabase(qc, orgId, docId, (db) => ({
          ...db,
          views: reorder(db.views, data.viewIds as string[]),
        }));
      break;
    case 'database.row.updated':
    case 'database.row.restored': {
      const row = data.row as DatabaseRow | undefined;
      if (row) replaceRowInCaches(qc, orgId, databaseId, row);
      if (!mine) invalidateBoards();
      if (event.type === 'database.row.restored') invalidateData();
      break;
    }
    case 'database.row.deleted':
      if (typeof data.rowId === 'string') removeRowFromCaches(qc, orgId, databaseId, data.rowId);
      break;
    case 'database.row.archived': {
      const row = data.row as DatabaseRow | undefined;
      if (row) removeRowFromCaches(qc, orgId, databaseId, row.id);
      void qc.invalidateQueries({ queryKey: databaseKeys.archived(orgId, databaseId) });
      break;
    }
    case 'database.row.created':
    case 'database.rows.created':
    case 'database.rows.updated':
    case 'database.row.moved':
      if (!mine) invalidateData();
      break;
    default:
      break;
  }
}

export function useDatabaseRealtime(
  docId: string,
  databaseId: string | null,
  selfId: string | null,
) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  useRealtimeRoom(databaseId ? formatRoom('doc', docId) : null, (event) => {
    if (!databaseId || !event.type.startsWith('database.')) return;
    applyDatabaseEvent(qc, orgId, docId, databaseId, event, selfId);
  });
}
