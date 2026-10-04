'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import type { documentsContract as dc } from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { applyMove, listKeyOf, type ListKey, type MoveInput } from '@/components/docs/tree-model';
import { useOrgId } from '../org/org-provider';
import { useRealtimeRoom, useRoomRevoked } from '../realtime/provider';
import { http, orgPath } from './client';

/**
 * Documents (spaces, page tree, pages, versions, favorites, recents): query keys, hooks and
 * realtime cache maintenance. Every key starts with ['org', orgId, 'docs', …] so a realtime
 * event or an org switch can invalidate by prefix.
 */

export type Space = dc.Space;
export type SpaceMember = dc.SpaceMember;
export type DocumentSummary = dc.DocumentSummary;
export type DocumentDetail = dc.DocumentDetail;
export type DocumentVersion = dc.DocumentVersion;
export type DocumentVersionDetail = dc.DocumentVersionDetail;
export type DocumentFavorite = dc.DocumentFavorite;
export type RecentDocument = dc.RecentDocument;

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export const docKeys = {
  all: (orgId: string) => ['org', orgId, 'docs'] as const,
  spaces: (orgId: string) => ['org', orgId, 'docs', 'spaces'] as const,
  spaceList: (orgId: string, includeArchived = false) =>
    [...docKeys.spaces(orgId), 'list', { includeArchived }] as const,
  space: (orgId: string, spaceId: string) => [...docKeys.spaces(orgId), 'one', spaceId] as const,
  spaceMembers: (orgId: string, spaceId: string) =>
    [...docKeys.space(orgId, spaceId), 'members'] as const,
  /** Every loaded children list of a space (prefix). */
  tree: (orgId: string, spaceId: string) => ['org', orgId, 'docs', 'tree', spaceId] as const,
  children: (orgId: string, spaceId: string, parentId: string | null) =>
    [...docKeys.tree(orgId, spaceId), parentId ?? 'root'] as const,
  trash: (orgId: string, spaceId: string) => ['org', orgId, 'docs', 'trash', spaceId] as const,
  doc: (orgId: string, docId: string) => ['org', orgId, 'docs', 'doc', docId] as const,
  versions: (orgId: string, docId: string) => [...docKeys.doc(orgId, docId), 'versions'] as const,
  version: (orgId: string, docId: string, versionId: string) =>
    [...docKeys.versions(orgId, docId), versionId] as const,
  favorites: (orgId: string) => ['org', orgId, 'docs', 'favorites'] as const,
  recent: (orgId: string) => ['org', orgId, 'docs', 'recent'] as const,
};

/** Follow keyset pages (bounded) for lists the UI shows in full (children, members). */
async function allPages<T>(
  path: string,
  query: Record<string, string | number | undefined> = {},
  maxPages = 20,
): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const res = await http.get<Page<T>>(path, { ...query, limit: 100, cursor });
    out.push(...res.data);
    cursor = res.pageInfo.nextCursor ?? undefined;
    if (!cursor) break;
  }
  return out;
}

// ----------------------------------------------------------------------------------- spaces

export function useSpaces(options: { includeArchived?: boolean } = {}) {
  const orgId = useOrgId();
  const includeArchived = !!options.includeArchived;
  return useQuery({
    queryKey: docKeys.spaceList(orgId, includeArchived),
    staleTime: 30_000,
    queryFn: () =>
      http
        .get<{ data: Space[] }>(orgPath(orgId, 'spaces'), {
          includeArchived: includeArchived ? 'true' : undefined,
        })
        .then((r) => r.data),
  });
}

export function useSpace(spaceId: string | null | undefined) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: docKeys.space(orgId, spaceId ?? 'none'),
    enabled: !!spaceId,
    queryFn: () =>
      http.get<{ data: Space }>(orgPath(orgId, 'spaces', spaceId!)).then((r) => r.data),
    placeholderData: () =>
      qc.getQueryData<Space[]>(docKeys.spaceList(orgId, false))?.find((s) => s.id === spaceId),
  });
}

export function useSpaceMembers(spaceId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.spaceMembers(orgId, spaceId),
    enabled,
    queryFn: () => allPages<SpaceMember>(orgPath(orgId, 'spaces', spaceId, 'members')),
  });
}

function useInvalidateSpaces() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: docKeys.spaces(orgId) });
}

export function useCreateSpace() {
  const orgId = useOrgId();
  const invalidate = useInvalidateSpaces();
  return useMutation({
    mutationFn: (body: {
      name: string;
      icon?: string | null;
      description?: string | null;
      visibility: 'public' | 'private';
    }) => http.post<{ data: Space }>(orgPath(orgId, 'spaces'), body).then((r) => r.data),
    onSuccess: () => void invalidate(),
  });
}

export function useUpdateSpace(spaceId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const invalidate = useInvalidateSpaces();
  return useMutation({
    mutationFn: (body: {
      name?: string;
      icon?: string | null;
      description?: string | null;
      visibility?: 'public' | 'private';
    }) => http.patch<{ data: Space }>(orgPath(orgId, 'spaces', spaceId), body).then((r) => r.data),
    onSuccess: (space) => {
      qc.setQueryData(docKeys.space(orgId, spaceId), space);
      void invalidate();
    },
  });
}

/** archive | unarchive | join | leave */
export function useSpaceAction(spaceId: string) {
  const orgId = useOrgId();
  const invalidate = useInvalidateSpaces();
  return useMutation({
    mutationFn: (action: 'archive' | 'unarchive' | 'join' | 'leave') =>
      http.post(orgPath(orgId, 'spaces', spaceId, action)),
    onSettled: () => void invalidate(),
  });
}

export function useSpaceMemberMutations(spaceId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const settle = () => {
    void qc.invalidateQueries({ queryKey: docKeys.spaceMembers(orgId, spaceId) });
    void qc.invalidateQueries({ queryKey: docKeys.spaces(orgId) });
  };
  const add = useMutation({
    mutationFn: (body: { userId: string; role: dc.SpaceRole }) =>
      http.post(orgPath(orgId, 'spaces', spaceId, 'members'), body),
    onSettled: settle,
  });
  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: dc.SpaceRole }) =>
      http.patch(orgPath(orgId, 'spaces', spaceId, 'members', userId), { role }),
    onSettled: settle,
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      http.delete(orgPath(orgId, 'spaces', spaceId, 'members', userId)),
    onSettled: settle,
  });
  return { add, setRole, remove };
}

// -------------------------------------------------------------------------------- page tree

export function fetchChildren(orgId: string, spaceId: string, parentId: string | null) {
  return allPages<DocumentSummary>(orgPath(orgId, 'spaces', spaceId, 'documents'), {
    parentId: parentId ?? undefined,
  });
}

export function useChildren(spaceId: string, parentId: string | null, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.children(orgId, spaceId, parentId),
    enabled,
    staleTime: 30_000,
    queryFn: () => fetchChildren(orgId, spaceId, parentId),
  });
}

export function useTrash(spaceId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.trash(orgId, spaceId),
    enabled,
    queryFn: () => allPages<DocumentSummary>(orgPath(orgId, 'spaces', spaceId, 'trash'), {}, 5),
  });
}

function invalidateTree(qc: QueryClient, orgId: string, spaceId: string) {
  void qc.invalidateQueries({ queryKey: docKeys.tree(orgId, spaceId) });
  void qc.invalidateQueries({ queryKey: docKeys.trash(orgId, spaceId) });
}

/** Mark a parent as having children in whichever cached list shows it. */
function markHasChildren(qc: QueryClient, orgId: string, spaceId: string, parentId: string) {
  for (const [key, list] of qc.getQueriesData<DocumentSummary[]>({
    queryKey: docKeys.tree(orgId, spaceId),
  })) {
    if (list?.some((d) => d.id === parentId && !d.hasChildren)) {
      qc.setQueryData<DocumentSummary[]>(
        key,
        list.map((d) => (d.id === parentId ? { ...d, hasChildren: true } : d)),
      );
    }
  }
}

export function useCreateDocument() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      spaceId,
      ...body
    }: {
      spaceId: string;
      title?: string;
      icon?: string | null;
      parentId?: string | null;
      afterId?: string | null;
      /** Link the new page to a project (its Documents tab). */
      projectId?: string | null;
    }) =>
      http
        .post<{ data: DocumentDetail }>(orgPath(orgId, 'spaces', spaceId, 'documents'), body)
        .then((r) => r.data),
    onSuccess: (doc) => {
      qc.setQueryData(docKeys.doc(orgId, doc.id), doc);
      const key = docKeys.children(orgId, doc.spaceId, doc.parentId);
      const list = qc.getQueryData<DocumentSummary[]>(key);
      if (list && !list.some((d) => d.id === doc.id)) {
        const { content: _c, breadcrumbs: _b, isFavorite: _f, permissions: _p, ...summary } = doc;
        qc.setQueryData<DocumentSummary[]>(
          key,
          [...list, summary].sort((a, b) => a.position - b.position),
        );
      }
      if (doc.parentId) markHasChildren(qc, orgId, doc.spaceId, doc.parentId);
      invalidateTree(qc, orgId, doc.spaceId);
    },
  });
}

export function useCreateDatabase() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { spaceId: string; parentId?: string | null; title: string }) =>
      http
        .post<{ data: { documentId: string; spaceId: string; parentId: string | null } }>(
          orgPath(orgId, 'databases'),
          body,
        )
        .then((r) => r.data),
    onSuccess: (db) => {
      if (db.parentId) markHasChildren(qc, orgId, db.spaceId, db.parentId);
      invalidateTree(qc, orgId, db.spaceId);
    },
  });
}

export function useDocument(docId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.doc(orgId, docId ?? 'none'),
    enabled: !!docId,
    queryFn: () =>
      http.get<{ data: DocumentDetail }>(orgPath(orgId, 'documents', docId!)).then((r) => r.data),
  });
}

/** Patch a document's summary fields in its detail and every cached tree list / favorite. */
export function patchDocumentCaches(
  qc: QueryClient,
  orgId: string,
  docId: string,
  patch: Partial<Pick<DocumentSummary, 'title' | 'icon' | 'cover'>>,
) {
  qc.setQueryData<DocumentDetail>(docKeys.doc(orgId, docId), (d) => (d ? { ...d, ...patch } : d));
  for (const [key, list] of qc.getQueriesData<DocumentSummary[]>({
    queryKey: ['org', orgId, 'docs', 'tree'],
  })) {
    if (list?.some((d) => d.id === docId))
      qc.setQueryData(
        key,
        list.map((d) => (d.id === docId ? { ...d, ...patch } : d)),
      );
  }
  qc.setQueryData<DocumentFavorite[]>(docKeys.favorites(orgId), (favs) =>
    favs?.map((f) =>
      f.documentId === docId ? { ...f, document: { ...f.document, ...patch } } : f,
    ),
  );
}

export const titleMutationKey = (docId: string) => ['docs', 'update', docId] as const;

export function useUpdateDocument(docId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationKey: titleMutationKey(docId),
    mutationFn: (body: { title?: string; icon?: string | null }) =>
      http
        .patch<{ data: DocumentSummary }>(orgPath(orgId, 'documents', docId), body)
        .then((r) => r.data),
    onMutate: (body) => {
      const previous = qc.getQueryData<DocumentDetail>(docKeys.doc(orgId, docId));
      patchDocumentCaches(qc, orgId, docId, body);
      return { previous };
    },
    onError: (_e, _b, context) => {
      if (context?.previous) {
        const { title, icon, cover } = context.previous;
        patchDocumentCaches(qc, orgId, docId, { title, icon, cover });
      }
    },
  });
}

/** Snapshot of every cached tree list of the given spaces, by list key. */
function snapshotTrees(qc: QueryClient, orgId: string, spaceIds: string[]) {
  const lists = new Map<ListKey, DocumentSummary[]>();
  const keys = new Map<ListKey, QueryKey>();
  for (const spaceId of new Set(spaceIds)) {
    for (const [key, list] of qc.getQueriesData<DocumentSummary[]>({
      queryKey: docKeys.tree(orgId, spaceId),
    })) {
      if (!list) continue;
      const parent = key[key.length - 1] as string;
      const lk = listKeyOf(spaceId, parent === 'root' ? null : parent);
      lists.set(lk, list);
      keys.set(lk, key);
    }
  }
  return { lists, keys };
}

export interface MoveVariables extends MoveInput {
  /** Only needed to update the open page's breadcrumbs afterwards. */
  title?: string;
}

/** Move a page (drag & drop, keyboard, move dialog): optimistic with rollback. */
export function useMoveDocument() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (move: MoveVariables) =>
      http
        .post<{ data: DocumentSummary }>(orgPath(orgId, 'documents', move.doc.id, 'move'), {
          ...(move.toSpaceId !== move.doc.spaceId ? { spaceId: move.toSpaceId } : {}),
          parentId: move.toParentId,
          ...(move.afterId !== undefined ? { afterId: move.afterId } : {}),
        })
        .then((r) => r.data),
    onMutate: async (move) => {
      const spaces = [move.doc.spaceId, move.toSpaceId];
      await Promise.all(spaces.map((s) => qc.cancelQueries({ queryKey: docKeys.tree(orgId, s) })));
      const { lists, keys } = snapshotTrees(qc, orgId, spaces);
      const next = applyMove(lists, move);
      for (const [lk, list] of next) {
        const key = keys.get(lk);
        if (key) qc.setQueryData(key, list);
        else {
          // A list we created (target parent not loaded before): keep it out of the cache.
        }
      }
      return { lists, keys };
    },
    onError: (_e, _m, context) => {
      if (!context) return;
      for (const [lk, list] of context.lists) {
        const key = context.keys.get(lk);
        if (key) qc.setQueryData(key, list);
      }
    },
    onSettled: (_d, _e, move) => {
      invalidateTree(qc, orgId, move.doc.spaceId);
      if (move.toSpaceId !== move.doc.spaceId) invalidateTree(qc, orgId, move.toSpaceId);
      void qc.invalidateQueries({ queryKey: docKeys.doc(orgId, move.doc.id) });
    },
  });
}

export function useDocumentAction() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      doc,
      action,
    }: {
      doc: Pick<DocumentSummary, 'id' | 'spaceId'>;
      action: 'archive' | 'restore' | 'delete' | 'duplicate';
    }): Promise<DocumentSummary | null> => {
      if (action === 'delete') {
        await http.delete(orgPath(orgId, 'documents', doc.id));
        return null;
      }
      const res = await http.post<{ data: DocumentSummary }>(
        orgPath(orgId, 'documents', doc.id, action),
        action === 'duplicate' ? { includeDescendants: false } : undefined,
      );
      return res.data;
    },
    onSuccess: (_res, { doc, action }) => {
      invalidateTree(qc, orgId, doc.spaceId);
      if (action === 'delete') qc.removeQueries({ queryKey: docKeys.doc(orgId, doc.id) });
      else void qc.invalidateQueries({ queryKey: docKeys.doc(orgId, doc.id) });
      void qc.invalidateQueries({ queryKey: docKeys.favorites(orgId) });
      void qc.invalidateQueries({ queryKey: docKeys.recent(orgId) });
    },
  });
}

// ----------------------------------------------------------------------- favorites & recent

export function useFavorites() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.favorites(orgId),
    staleTime: 60_000,
    queryFn: () =>
      http
        .get<{ data: DocumentFavorite[] }>(orgPath(orgId, 'document-favorites'))
        .then((r) => r.data),
  });
}

export function useToggleFavorite() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ docId, favorite }: { docId: string; favorite: boolean }) =>
      favorite
        ? http.put(orgPath(orgId, 'document-favorites', docId))
        : http.delete(orgPath(orgId, 'document-favorites', docId)),
    onMutate: ({ docId, favorite }) => {
      const prevDoc = qc.getQueryData<DocumentDetail>(docKeys.doc(orgId, docId));
      const prevFavs = qc.getQueryData<DocumentFavorite[]>(docKeys.favorites(orgId));
      qc.setQueryData<DocumentDetail>(docKeys.doc(orgId, docId), (d) =>
        d ? { ...d, isFavorite: favorite } : d,
      );
      if (!favorite)
        qc.setQueryData<DocumentFavorite[]>(docKeys.favorites(orgId), (f) =>
          f?.filter((x) => x.documentId !== docId),
        );
      return { prevDoc, prevFavs };
    },
    onError: (_e, { docId }, context) => {
      if (context?.prevDoc) qc.setQueryData(docKeys.doc(orgId, docId), context.prevDoc);
      if (context?.prevFavs) qc.setQueryData(docKeys.favorites(orgId), context.prevFavs);
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: docKeys.favorites(orgId) }),
  });
}

export function useRecentDocuments(limit = 12) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: [...docKeys.recent(orgId), limit],
    queryFn: () =>
      http
        .get<{ data: RecentDocument[] }>(orgPath(orgId, 'recent-documents'), { limit })
        .then((r) => r.data),
  });
}

// --------------------------------------------------------------------------------- versions

export function useVersions(docId: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.versions(orgId, docId),
    enabled,
    queryFn: () => allPages<DocumentVersion>(orgPath(orgId, 'documents', docId, 'versions'), {}, 3),
  });
}

export function useVersion(docId: string, versionId: string | null) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: docKeys.version(orgId, docId, versionId ?? 'none'),
    enabled: !!versionId,
    staleTime: Infinity,
    queryFn: () =>
      http
        .get<{ data: DocumentVersionDetail }>(
          orgPath(orgId, 'documents', docId, 'versions', versionId!),
        )
        .then((r) => r.data),
  });
}

export function useVersionMutations(docId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const settle = () => void qc.invalidateQueries({ queryKey: docKeys.versions(orgId, docId) });
  const create = useMutation({
    mutationFn: () =>
      http
        .post<{ data: DocumentVersion }>(orgPath(orgId, 'documents', docId, 'versions'))
        .then((r) => r.data),
    onSettled: settle,
  });
  const restore = useMutation({
    mutationFn: (versionId: string) =>
      http.post(orgPath(orgId, 'documents', docId, 'versions', versionId, 'restore')),
    onSettled: settle,
  });
  return { create, restore };
}

// --------------------------------------------------------------------------------- realtime

/** Keeps a space's tree / trash / metadata fresh from its `space:<id>` room. */
export function useSpaceRealtime(spaceId: string | null) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  useRealtimeRoom(spaceId ? formatRoom('space', spaceId) : null, (event: RealtimeEvent) => {
    if (!spaceId) return;
    if (event.type === 'document.tree_changed') {
      const change = event.data as dc.DocumentTreeChange;
      if (change.op === 'created' || change.op === 'updated' || change.op === 'duplicated') {
        void qc.invalidateQueries({
          queryKey: docKeys.children(orgId, spaceId, change.parentId),
        });
        if (change.parentId) markHasChildren(qc, orgId, spaceId, change.parentId);
      } else {
        invalidateTree(qc, orgId, spaceId);
      }
      if (change.op !== 'created') {
        void qc.invalidateQueries({ queryKey: docKeys.favorites(orgId) });
      }
    } else if (event.type.startsWith('space.')) {
      void qc.invalidateQueries({ queryKey: docKeys.spaces(orgId) });
    }
  });
}

/** Personal docs state from the `user:<id>` room (favorites, space membership). */
export function useUserDocsRealtime(userId: string | null | undefined) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  useRealtimeRoom(userId ? formatRoom('user', userId) : null, (event) => {
    if (event.orgId !== orgId) return;
    if (event.type === 'document.favorites_changed') {
      void qc.invalidateQueries({ queryKey: docKeys.favorites(orgId) });
    } else if (event.type === 'space.created' || event.type === 'space.membership_changed') {
      void qc.invalidateQueries({ queryKey: docKeys.spaces(orgId) });
    }
  });
}

/**
 * Page metadata from its `doc:<id>` room: title/icon edits by others, the linked project,
 * moves (breadcrumbs), archive/restore/delete. `onDeleted` lets the page react to a deletion.
 */
export function useDocumentRealtime(docId: string | null, onDeleted?: () => void) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const room = docId ? formatRoom('doc', docId) : null;
  // Access lost (removed from a private space, page moved to one): forget the copy on screen; the
  // refetch answers 404 and the page shows "not found".
  useRoomRevoked(room, () => {
    if (docId) void qc.resetQueries({ queryKey: docKeys.doc(orgId, docId) });
  });
  useRealtimeRoom(room, (event) => {
    if (!docId) return;
    switch (event.type) {
      case 'document.updated': {
        const d = event.data as {
          title?: string;
          icon?: string | null;
          changedFields?: string[];
        };
        patchDocumentCaches(qc, orgId, docId, {
          ...(d.title !== undefined ? { title: d.title } : {}),
          ...(d.icon !== undefined ? { icon: d.icon } : {}),
        });
        // The linked project is not in the payload: re-read the page.
        if (d.changedFields?.includes('projectId'))
          void qc.invalidateQueries({ queryKey: docKeys.doc(orgId, docId), exact: true });
        break;
      }
      case 'document.moved':
      case 'document.archived':
      case 'document.restored':
        void qc.invalidateQueries({ queryKey: docKeys.doc(orgId, docId) });
        break;
      case 'document.deleted':
        // Published to every page of the deleted subtree.
        onDeleted?.();
        break;
      default:
        break;
    }
  });
}
