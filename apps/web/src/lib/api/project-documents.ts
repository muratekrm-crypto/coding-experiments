'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { http, orgPath } from './client';
import { docKeys, type DocumentDetail, type DocumentSummary } from './docs';
import { dataKeys } from './org-data';

/**
 * Pages linked to a project (the project's Documents tab and the "Project" property of a
 * page): the keyset-paginated list and the link / unlink mutation. Keys live under the projects
 * prefix (['org', orgId, 'projects', 'documents', projectId]); `project.documents_changed` in
 * the project's room invalidates them (useProjectRealtime).
 */

export const PROJECT_DOCUMENTS_PAGE_SIZE = 25;

interface Page {
  data: DocumentSummary[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}
type Pages = InfiniteData<Page, string | undefined>;

export const projectDocumentKeys = {
  list: (orgId: string, projectId: string) =>
    [...dataKeys.projects(orgId), 'documents', projectId] as const,
};

/** Live pages linked to the project in spaces the viewer can read, most recently updated first. */
export function useProjectDocuments(projectId: string) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: projectDocumentKeys.list(orgId, projectId),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page) =>
      last.pageInfo.hasMore ? (last.pageInfo.nextCursor ?? undefined) : undefined,
    queryFn: ({ pageParam, signal }) =>
      http.get<Page>(
        orgPath(orgId, 'projects', projectId, 'documents'),
        { limit: PROJECT_DOCUMENTS_PAGE_SIZE, cursor: pageParam },
        signal,
      ),
  });
}

/** Remove a page from a cached project list (pure on the infinite-query data). */
export function withoutDocument(data: Pages | undefined, documentId: string): Pages | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((p) => ({ ...p, data: p.data.filter((d) => d.id !== documentId) })),
  };
}

/** Write a page's new project into every cache that shows it (detail, page trees). */
function writeDocumentProject(
  qc: QueryClient,
  orgId: string,
  documentId: string,
  projectId: string | null,
): void {
  qc.setQueryData<DocumentDetail>(docKeys.doc(orgId, documentId), (d) =>
    d ? { ...d, projectId } : d,
  );
  for (const [key, list] of qc.getQueriesData<DocumentSummary[]>({
    queryKey: ['org', orgId, 'docs', 'tree'],
  })) {
    if (list?.some((d) => d.id === documentId))
      qc.setQueryData(
        key,
        list.map((d) => (d.id === documentId ? { ...d, projectId } : d)),
      );
  }
}

export interface SetDocumentProjectInput {
  documentId: string;
  /** The new project (null unlinks). */
  projectId: string | null;
  /** The project it is linked to now, when known (its list is refreshed too). */
  previousProjectId?: string | null;
}

/**
 * Link a page to a project, move it to another one or unlink it (PATCH …/documents/:id
 * { projectId }). Unlinking removes the row from the old project's list at once (rolled back
 * on failure); both projects' lists are refreshed afterwards.
 */
export function useSetDocumentProject() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ documentId, projectId }: SetDocumentProjectInput) =>
      http
        .patch<{ data: DocumentSummary }>(orgPath(orgId, 'documents', documentId), { projectId })
        .then((r) => r.data),
    onMutate: async ({ documentId, projectId, previousProjectId }) => {
      if (!previousProjectId || previousProjectId === projectId) return { previous: undefined };
      const key = projectDocumentKeys.list(orgId, previousProjectId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Pages>(key);
      qc.setQueryData<Pages>(key, (data) => withoutDocument(data, documentId));
      return { previous };
    },
    onError: (_err, { previousProjectId }, context) => {
      if (previousProjectId && context?.previous)
        qc.setQueryData(projectDocumentKeys.list(orgId, previousProjectId), context.previous);
    },
    onSuccess: (doc, { previousProjectId }) => {
      writeDocumentProject(qc, orgId, doc.id, doc.projectId);
      for (const id of new Set([previousProjectId, doc.projectId]))
        if (id) void qc.invalidateQueries({ queryKey: projectDocumentKeys.list(orgId, id) });
    },
  });
}

/** Refresh a project's document list (after creating a page in it, or a realtime event). */
export function invalidateProjectDocuments(
  qc: QueryClient,
  orgId: string,
  projectId: string,
): Promise<void> {
  return qc.invalidateQueries({ queryKey: projectDocumentKeys.list(orgId, projectId) });
}
