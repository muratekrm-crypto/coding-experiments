'use client';

import type {
  ActivityDto,
  CommentDto,
  IssueDetail,
  IssueSummary,
  SavedViewConfig,
  SavedViewDto,
} from '@nexus/shared/schemas';
import type { RichTextDoc } from '@nexus/shared/rich-text';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useOrgSlug } from '../../org-context';
import { api, apiRequest, mutationId } from '../client';
import { qk } from '../keys';

export interface Page<T> {
  data: T[];
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
}

/** The issue list request exactly as it appears in the URL (see issueListQuerySchema). */
export type IssueListParams = Record<string, string | undefined>;

export function useIssueList(params: IssueListParams, options: { enabled?: boolean } = {}) {
  const org = useOrgSlug();
  return useInfiniteQuery({
    queryKey: qk.issueList(org, params),
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<IssueSummary>>(
        `/orgs/${org}/issues`,
        { ...params, limit: 100, cursor: pageParam },
        signal,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.pageInfo.hasNextPage ? (last.pageInfo.endCursor ?? undefined) : undefined,
    enabled: options.enabled ?? true,
  });
}

export function useIssue(idOrIdentifier: string | null | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.issue(org, idOrIdentifier ?? ''),
    queryFn: () =>
      api.get<IssueDetail>(`/orgs/${org}/issues/${encodeURIComponent(idOrIdentifier ?? '')}`),
    enabled: !!idOrIdentifier,
  });
}

export function useIssueCounts(params: IssueListParams) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.issues(org), 'counts', params],
    queryFn: () => api.get<Record<string, number>>(`/orgs/${org}/issues/counts`, params),
  });
}

/** Applies a patch to every cached copy of an issue (lists and detail). */
export function patchIssueCaches(
  qc: QueryClient,
  org: string,
  issueId: string,
  patch: (i: IssueSummary) => IssueSummary,
) {
  qc.setQueriesData<InfiniteData<Page<IssueSummary>>>(
    { queryKey: [...qk.issues(org), 'list'] },
    (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((p) => ({
              ...p,
              data: p.data.map((i) => (i.id === issueId ? patch(i) : i)),
            })),
          }
        : data,
  );
  qc.setQueriesData<IssueDetail>({ queryKey: [...qk.issues(org), 'detail'] }, (d) =>
    d && d.id === issueId ? ({ ...d, ...patch(d) } as IssueDetail) : d,
  );
}

export type IssuePatch = Partial<{
  title: string;
  description: RichTextDoc;
  stateId: string;
  priority: number;
  assigneeId: string | null;
  projectId: string | null;
  milestoneId: string | null;
  estimate: number | null;
  dueDate: string | null;
  startDate: string | null;
  labelIds: string[];
  parentId: string | null;
  sortOrder: string;
}>;

/**
 * Updates an issue optimistically: caches reflect the change immediately (with an
 * optional local preview) and roll back if the server rejects it.
 */
export function useUpdateIssue() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: IssuePatch;
      preview?: Partial<IssueSummary>;
    }) => api.patch<IssueDetail>(`/orgs/${org}/issues/${id}`, patch),
    onMutate: async ({ id, preview }) => {
      await qc.cancelQueries({ queryKey: qk.issues(org) });
      const snapshot = qc.getQueriesData({ queryKey: qk.issues(org) });
      if (preview) patchIssueCaches(qc, org, id, (i) => ({ ...i, ...preview }));
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => {
      for (const [key, data] of ctx?.snapshot ?? []) qc.setQueryData(key, data);
    },
    onSuccess: (issue) => {
      patchIssueCaches(qc, org, issue.id, (i) => ({ ...i, ...issue }));
      qc.setQueryData(qk.issue(org, issue.id), issue);
      qc.setQueryData(qk.issue(org, issue.identifier), issue);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [...qk.issues(org), 'list'] }),
  });
}

export interface CreateIssueBody extends IssuePatch {
  teamId: string;
  title: string;
}

export function useCreateIssue() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateIssueBody) =>
      api.post<IssueDetail>(`/orgs/${org}/issues`, {
        priority: 0,
        labelIds: [],
        ...body,
        clientMutationId: mutationId(),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.issues(org) }),
  });
}

export function useIssueActions() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.issues(org) });
  const path = (id: string) => `/orgs/${org}/issues/${id}`;
  return {
    remove: useMutation({ mutationFn: (id: string) => api.delete(path(id)), onSuccess: refresh }),
    restore: useMutation({
      mutationFn: (id: string) => api.post(`${path(id)}/restore`),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
        api.post(`${path(id)}/archive`, { archived }),
      onSuccess: refresh,
    }),
    duplicate: useMutation({
      mutationFn: (id: string) => api.post<IssueDetail>(`${path(id)}/duplicate`),
      onSuccess: refresh,
    }),
    move: useMutation({
      mutationFn: ({ id, teamId, stateId }: { id: string; teamId: string; stateId?: string }) =>
        api.post<IssueDetail>(`${path(id)}/move`, { teamId, ...(stateId ? { stateId } : {}) }),
      onSuccess: refresh,
    }),
    watch: useMutation({
      mutationFn: ({ id, watching }: { id: string; watching: boolean }) =>
        api.put(`${path(id)}/watching`, { watching }),
      onSuccess: refresh,
    }),
    relate: useMutation({
      mutationFn: ({
        id,
        type,
        relatedIssueId,
      }: {
        id: string;
        type: 'BLOCKS' | 'RELATES' | 'DUPLICATE';
        relatedIssueId: string;
      }) => api.post(`${path(id)}/relations`, { type, relatedIssueId }),
      onSuccess: refresh,
    }),
    unrelate: useMutation({
      mutationFn: (relationId: string) => api.delete(`/orgs/${org}/issue-relations/${relationId}`),
      onSuccess: refresh,
    }),
    bulk: useMutation({
      mutationFn: (body: { issueIds: string[]; changes: Record<string, unknown> }) =>
        api.post<{ updated: string[]; failed: { id: string; code: string; message: string }[] }>(
          `/orgs/${org}/issues/bulk`,
          body,
        ),
      onSuccess: refresh,
    }),
  };
}

export function useIssueComments(issueId: string | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.issueComments(org, issueId ?? ''),
    queryFn: () => api.get<CommentDto[]>(`/orgs/${org}/issues/${issueId}/comments`),
    enabled: !!issueId,
  });
}

export function useIssueActivity(issueId: string | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.issueActivity(org, issueId ?? ''),
    queryFn: () =>
      api.get<Page<ActivityDto>>(`/orgs/${org}/issues/${issueId}/activity`, { limit: 100 }),
    enabled: !!issueId,
  });
}

export function useCommentActions(
  target: { kind: 'issue' | 'document' | 'projectUpdate'; id: string },
  cacheKey: readonly unknown[],
) {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: cacheKey });
  const base =
    target.kind === 'issue'
      ? `/orgs/${org}/issues/${target.id}/comments`
      : target.kind === 'document'
        ? `/orgs/${org}/documents/${target.id}/comments`
        : `/orgs/${org}/project-updates/${target.id}/comments`;
  return {
    create: useMutation({
      mutationFn: (body: { body: RichTextDoc; parentId?: string }) =>
        api.post<CommentDto>(base, { ...body, clientMutationId: mutationId() }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: RichTextDoc }) =>
        api.patch<CommentDto>(`/orgs/${org}/comments/${id}`, { body }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/comments/${id}`),
      onSuccess: refresh,
    }),
    react: useMutation({
      mutationFn: ({ id, emoji, on }: { id: string; emoji: string; on: boolean }) =>
        on
          ? api.put(`/orgs/${org}/comments/${id}/reactions`, { emoji })
          : apiRequest(`/orgs/${org}/comments/${id}/reactions`, {
              method: 'DELETE',
              query: { emoji },
            }),
      onSuccess: refresh,
    }),
  };
}

export function useSavedViews() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.views(org),
    queryFn: () => api.get<SavedViewDto[]>(`/orgs/${org}/views`),
  });
}

export function useSavedViewActions() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.views(org) });
  return {
    create: useMutation({
      mutationFn: (body: {
        name: string;
        teamId?: string | null;
        shared: boolean;
        config: SavedViewConfig;
      }) => api.post<SavedViewDto>(`/orgs/${org}/views`, body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({
        id,
        ...body
      }: {
        id: string;
        name?: string;
        shared?: boolean;
        config?: SavedViewConfig;
      }) => api.patch<SavedViewDto>(`/orgs/${org}/views/${id}`, body),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/views/${id}`),
      onSuccess: refresh,
    }),
  };
}
