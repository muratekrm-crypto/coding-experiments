'use client';

import type { DatabaseFilter, DatabaseSort } from '@nexus/shared';
import type {
  CommentDto,
  DatabaseDto,
  DatabaseRowDto,
  DocumentDetail,
  DocumentSummary,
  SpaceDto,
} from '@nexus/shared/schemas';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useOrgSlug } from '../../org-context';
import { api } from '../client';
import { qk } from '../keys';
import type { Page } from './issues';

export interface DocumentVersionDto {
  id: string;
  version: number;
  title: string;
  label: string | null;
  reason: 'AUTOSAVE' | 'MANUAL' | 'RESTORE';
  createdBy: { id: string; name: string; avatarUrl: string | null } | null;
  createdAt: string;
}

export function useSpaces() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.spaces(org),
    queryFn: () => api.get<SpaceDto[]>(`/orgs/${org}/spaces`),
    staleTime: 60_000,
  });
}

/** Children of one tree node (`parentId` "root" for a space's top level). */
export function useDocumentChildren(spaceId: string, parentId: string, enabled = true) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.documentTree(org, spaceId, parentId),
    queryFn: () =>
      api.get<DocumentSummary[]>(`/orgs/${org}/documents`, { spaceId, parentId, limit: 500 }),
    enabled,
    staleTime: 30_000,
  });
}

export function useArchivedDocuments(spaceId: string, enabled: boolean) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.documentTree(org, spaceId, 'archived'),
    queryFn: () =>
      api.get<DocumentSummary[]>(`/orgs/${org}/documents`, { spaceId, archived: true }),
    enabled,
  });
}

export function useRecentDocuments(limit = 12) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.documents(org), 'recent', limit],
    queryFn: () => api.get<DocumentSummary[]>(`/orgs/${org}/documents`, { sort: 'updated', limit }),
    staleTime: 30_000,
  });
}

export function useDocument(id: string | null) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.document(org, id ?? ''),
    queryFn: () => api.get<DocumentDetail>(`/orgs/${org}/documents/${id}`),
    enabled: !!id,
  });
}

export function useDocumentVersions(id: string, enabled: boolean) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.document(org, id), 'versions'],
    queryFn: () => api.get<DocumentVersionDto[]>(`/orgs/${org}/documents/${id}/versions`),
    enabled,
  });
}

export function useDocumentVersion(id: string, versionId: string | null) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.document(org, id), 'versions', versionId],
    queryFn: () =>
      api.get<DocumentVersionDto & { content: unknown }>(
        `/orgs/${org}/documents/${id}/versions/${versionId}`,
      ),
    enabled: !!versionId,
    staleTime: Infinity,
  });
}

export function useDocumentComments(id: string, enabled: boolean) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.documentComments(org, id),
    queryFn: () => api.get<CommentDto[]>(`/orgs/${org}/documents/${id}/comments`),
    enabled,
  });
}

/** Tree and page mutations. Successes refresh the tree; page details are updated in place. */
export function useDocActions() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refreshTree = () => qc.invalidateQueries({ queryKey: qk.documentTrees(org) });
  const refreshSpaces = () => qc.invalidateQueries({ queryKey: qk.spaces(org) });
  const setDetail = (doc: DocumentDetail) => qc.setQueryData(qk.document(org, doc.id), doc);
  return {
    createSpace: useMutation({
      mutationFn: (body: { name: string; description?: string; visibility: string }) =>
        api.post<SpaceDto>(`/orgs/${org}/spaces`, body),
      onSuccess: refreshSpaces,
    }),
    updateSpace: useMutation({
      mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
        api.patch<SpaceDto>(`/orgs/${org}/spaces/${id}`, body),
      onSuccess: refreshSpaces,
    }),
    archiveSpace: useMutation({
      mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
        api.post<SpaceDto>(`/orgs/${org}/spaces/${id}/archive`, { archived }),
      onSuccess: refreshSpaces,
    }),
    createPage: useMutation({
      mutationFn: (body: { spaceId: string; parentId?: string | null; title?: string }) =>
        api.post<DocumentDetail>(`/orgs/${org}/documents`, body),
      onSuccess: (doc) => {
        setDetail(doc);
        void refreshTree();
      },
    }),
    createDatabase: useMutation({
      mutationFn: (body: { spaceId: string; parentId?: string | null; title?: string }) =>
        api.post<DatabaseDto>(`/orgs/${org}/databases`, body),
      onSuccess: () => void refreshTree(),
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
        api.patch<DocumentDetail>(`/orgs/${org}/documents/${id}`, body),
      onSuccess: (doc) => {
        setDetail(doc);
        void refreshTree();
        void qc.invalidateQueries({ queryKey: qk.favorites(org) });
      },
    }),
    move: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        spaceId?: string;
        parentId: string | null;
        afterId?: string | null;
        beforeId?: string | null;
      }) => api.post<DocumentDetail>(`/orgs/${org}/documents/${id}/move`, body),
      onSuccess: (doc) => {
        setDetail(doc);
        void refreshTree();
      },
    }),
    duplicate: useMutation({
      mutationFn: (id: string) =>
        api.post<DocumentDetail>(`/orgs/${org}/documents/${id}/duplicate`, {}),
      onSuccess: (doc) => {
        setDetail(doc);
        void refreshTree();
      },
    }),
    archive: useMutation({
      mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
        api.post<DocumentDetail>(`/orgs/${org}/documents/${id}/archive`, { archived }),
      onSuccess: (doc) => {
        setDetail(doc);
        void refreshTree();
      },
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/documents/${id}`),
      onSuccess: (_r, id) => {
        qc.removeQueries({ queryKey: qk.document(org, id) });
        void refreshTree();
        void qc.invalidateQueries({ queryKey: qk.favorites(org) });
      },
    }),
    createVersion: useMutation({
      mutationFn: ({ id, label }: { id: string; label?: string }) =>
        api.post(`/orgs/${org}/documents/${id}/versions`, label ? { label } : {}),
      onSuccess: (_r, { id }) =>
        qc.invalidateQueries({ queryKey: [...qk.document(org, id), 'versions'] }),
    }),
    restoreVersion: useMutation({
      mutationFn: ({ id, versionId }: { id: string; versionId: string }) =>
        api.post<DocumentDetail>(`/orgs/${org}/documents/${id}/versions/${versionId}/restore`, {}),
      onSuccess: (doc) => {
        setDetail(doc);
        void qc.invalidateQueries({ queryKey: [...qk.document(org, doc.id), 'versions'] });
      },
    }),
  };
}

/**
 * Restores a page from the trash. A plain function rather than a mutation hook: the
 * "Undo" toast that calls it outlives the menu that deleted the page (which unmounts
 * when the app navigates away), and per-call mutation callbacks would be dropped.
 */
export async function restoreFromTrash(
  qc: QueryClient,
  org: string,
  id: string,
): Promise<DocumentDetail> {
  const doc = await api.post<DocumentDetail>(`/orgs/${org}/documents/${id}/restore`, {});
  qc.setQueryData(qk.document(org, doc.id), doc);
  void qc.invalidateQueries({ queryKey: qk.documentTrees(org) });
  void qc.invalidateQueries({ queryKey: [...qk.documents(org), 'recent'] });
  void qc.invalidateQueries({ queryKey: qk.favorites(org) });
  return doc;
}

export function useFavoriteToggle() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ documentId, favorite }: { documentId: string; favorite: boolean }) => {
      if (favorite) {
        await api.post(`/orgs/${org}/favorites`, { documentId });
        return;
      }
      const favorites = await api.get<{ id: string; targetId: string }[]>(`/orgs/${org}/favorites`);
      const match = favorites.find((f) => f.targetId === documentId);
      if (match) await api.delete(`/orgs/${org}/favorites/${match.id}`);
    },
    onMutate: ({ documentId, favorite }) => {
      qc.setQueryData<DocumentDetail>(qk.document(org, documentId), (d) =>
        d ? { ...d, isFavorite: favorite } : d,
      );
    },
    onSettled: (_r, _e, { documentId }) => {
      void qc.invalidateQueries({ queryKey: qk.favorites(org) });
      void qc.invalidateQueries({ queryKey: qk.document(org, documentId), exact: true });
    },
  });
}

// ---------------------------------------------------------------------------
// Databases
// ---------------------------------------------------------------------------

export function useDatabaseForDocument(documentId: string, enabled: boolean) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.database(org, documentId),
    queryFn: () => api.get<DatabaseDto>(`/orgs/${org}/documents/${documentId}/database`),
    enabled,
  });
}

export interface RowQuery {
  viewId: string | null;
  filters: DatabaseFilter[];
  sorts: DatabaseSort[];
  conjunction: 'and' | 'or';
}

export type RowPage = Page<DatabaseRowDto> & { total: number };

export function useDatabaseRows(databaseId: string | undefined, query: RowQuery) {
  const org = useOrgSlug();
  return useInfiniteQuery({
    queryKey: qk.databaseRows(org, databaseId ?? '', query),
    queryFn: ({ pageParam }) =>
      api.get<RowPage>(`/orgs/${org}/databases/${databaseId}/rows`, {
        ...(query.viewId ? { viewId: query.viewId } : {}),
        // Explicit criteria always win over the saved view's (ad-hoc edits, viewers).
        filters: JSON.stringify(query.filters),
        sorts: JSON.stringify(query.sorts),
        conjunction: query.conjunction,
        limit: 200,
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.pageInfo.hasNextPage ? last.pageInfo.endCursor : null),
    enabled: !!databaseId,
    placeholderData: (prev) => prev,
  });
}

type RowsData = InfiniteData<RowPage, string | null>;

/** Database schema, view and row mutations with optimistic cell edits. */
export function useDatabaseActions(database: DatabaseDto) {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const rowsKey = qk.databaseRowsAll(org, database.id);
  const setDatabase = (db: DatabaseDto) => qc.setQueryData(qk.database(org, db.documentId), db);
  const refreshRows = () => qc.invalidateQueries({ queryKey: rowsKey });
  const patchRows = (fn: (rows: DatabaseRowDto[]) => DatabaseRowDto[]) =>
    qc.setQueriesData<RowsData>({ queryKey: rowsKey }, (data) =>
      data ? { ...data, pages: data.pages.map((p) => ({ ...p, data: fn(p.data) })) } : data,
    );
  const schemaChanged = (db: DatabaseDto) => {
    setDatabase(db);
    void refreshRows();
  };
  return {
    addProperty: useMutation({
      mutationFn: (body: {
        name: string;
        type: string;
        config?: Record<string, unknown>;
        afterPropertyId?: string | null;
      }) => api.post<DatabaseDto>(`/orgs/${org}/databases/${database.id}/properties`, body),
      onSuccess: setDatabase,
    }),
    updateProperty: useMutation({
      mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
        api.patch<DatabaseDto>(`/orgs/${org}/database-properties/${id}`, body),
      onSuccess: schemaChanged,
    }),
    deleteProperty: useMutation({
      mutationFn: (id: string) => api.delete<DatabaseDto>(`/orgs/${org}/database-properties/${id}`),
      onSuccess: schemaChanged,
    }),
    addRow: useMutation({
      mutationFn: (body: { values?: Record<string, unknown>; afterRowId?: string | null }) =>
        api.post<DatabaseRowDto>(`/orgs/${org}/databases/${database.id}/rows`, body),
      onSuccess: () => void refreshRows(),
    }),
    updateRow: useMutation({
      mutationFn: ({
        rowId,
        values,
        position,
      }: {
        rowId: string;
        values?: Record<string, unknown>;
        position?: string;
        /** Refetch afterwards (when the change can affect filtering or ordering). */
        refresh?: boolean;
      }) =>
        api.patch<DatabaseRowDto>(`/orgs/${org}/database-rows/${rowId}`, {
          ...(values ? { values } : {}),
          ...(position ? { position } : {}),
        }),
      onMutate: async ({ rowId, values, position }) => {
        await qc.cancelQueries({ queryKey: rowsKey });
        const snapshot = qc.getQueriesData<RowsData>({ queryKey: rowsKey });
        patchRows((rows) =>
          rows.map((r) =>
            r.id === rowId
              ? { ...r, values: { ...r.values, ...values }, position: position ?? r.position }
              : r,
          ),
        );
        return { snapshot };
      },
      onError: (_e, _v, ctx) => {
        for (const [key, data] of ctx?.snapshot ?? []) qc.setQueryData(key, data);
      },
      onSuccess: (row) => patchRows((rows) => rows.map((r) => (r.id === row.id ? row : r))),
      // The row may now fall outside the view's filters or move in its sort order.
      onSettled: (_r, err, { refresh = true }) => {
        if (refresh || err) void refreshRows();
      },
    }),
    deleteRow: useMutation({
      mutationFn: (rowId: string) => api.delete(`/orgs/${org}/database-rows/${rowId}`),
      onMutate: (rowId) => patchRows((rows) => rows.filter((r) => r.id !== rowId)),
      onSettled: () => void refreshRows(),
    }),
    addView: useMutation({
      mutationFn: (body: { name: string; type: 'TABLE' | 'BOARD'; config?: unknown }) =>
        api.post<DatabaseDto>(`/orgs/${org}/databases/${database.id}/views`, body),
      onSuccess: setDatabase,
    }),
    updateView: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        name?: string;
        type?: string;
        config?: unknown;
      }) => api.patch<DatabaseDto>(`/orgs/${org}/database-views/${id}`, body),
      onSuccess: setDatabase,
    }),
    deleteView: useMutation({
      mutationFn: (id: string) => api.delete<DatabaseDto>(`/orgs/${org}/database-views/${id}`),
      onSuccess: setDatabase,
    }),
  };
}
