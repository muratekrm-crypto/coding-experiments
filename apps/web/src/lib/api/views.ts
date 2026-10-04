'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { viewsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { useAuth } from '../auth/auth-provider';
import { useOrgId } from '../org/org-provider';
import { useInvalidateOn } from '../realtime/provider';
import { http, orgPath } from './client';

/** Saved issue views (GET/POST/PATCH/DELETE …/views). Keys: ['org', orgId, 'views', …]. */
export type SavedView = viewsContract.SavedView;
export type ViewConfig = viewsContract.ViewConfig;

export interface ViewScope {
  teamId?: string;
  projectId?: string;
  scope?: 'all' | 'mine' | 'shared';
}

export const viewKeys = {
  all: (orgId: string) => ['org', orgId, 'views'] as const,
  list: (orgId: string, scope: ViewScope) => ['org', orgId, 'views', 'list', scope] as const,
  detail: (orgId: string, id: string) => ['org', orgId, 'views', 'detail', id] as const,
};

const VIEW_EVENTS = ['view.created', 'view.updated', 'view.deleted'];

/** Keep view queries fresh: own views arrive on the user room, shared ones on team rooms. */
export function useViewsRealtime(teamId?: string | null): void {
  const orgId = useOrgId();
  const { user } = useAuth();
  useInvalidateOn(user ? formatRoom('user', user.id) : null, VIEW_EVENTS, [viewKeys.all(orgId)]);
  useInvalidateOn(teamId ? formatRoom('team', teamId) : null, VIEW_EVENTS, [viewKeys.all(orgId)]);
}

export function useSavedViews(scope: ViewScope = {}) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: viewKeys.list(orgId, scope),
    staleTime: 30_000,
    queryFn: async () => {
      const all: SavedView[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 10; i++) {
        const res = await http.get<{
          data: SavedView[];
          pageInfo: { nextCursor: string | null };
        }>(orgPath(orgId, 'views'), { ...scope, limit: 100, cursor });
        all.push(...res.data);
        cursor = res.pageInfo.nextCursor ?? undefined;
        if (!cursor) break;
      }
      return all;
    },
  });
}

export function useSavedView(viewId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: viewKeys.detail(orgId, viewId ?? 'none'),
    enabled: !!viewId,
    queryFn: () =>
      http.get<{ data: SavedView }>(orgPath(orgId, 'views', viewId!)).then((r) => r.data),
  });
}

export interface CreateViewInput {
  name: string;
  teamId?: string | null;
  projectId?: string | null;
  shared: boolean;
  config: ViewConfig;
}

export function useCreateView() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateViewInput) =>
      http.post<{ data: SavedView }>(orgPath(orgId, 'views'), input).then((r) => r.data),
    onSuccess: (view) => {
      qc.setQueryData(viewKeys.detail(orgId, view.id), view);
      void qc.invalidateQueries({ queryKey: [...viewKeys.all(orgId), 'list'] });
    },
  });
}

export function useUpdateView(viewId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<CreateViewInput, 'config'>> & { config?: ViewConfig }) =>
      http
        .patch<{ data: SavedView }>(orgPath(orgId, 'views', viewId), patch)
        .then((r) => r.data),
    onSuccess: (view) => {
      qc.setQueryData(viewKeys.detail(orgId, view.id), view);
      void qc.invalidateQueries({ queryKey: [...viewKeys.all(orgId), 'list'] });
    },
  });
}

export function useDeleteView(viewId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => http.delete(orgPath(orgId, 'views', viewId)),
    onSuccess: () => {
      qc.removeQueries({ queryKey: viewKeys.detail(orgId, viewId) });
      void qc.invalidateQueries({ queryKey: [...viewKeys.all(orgId), 'list'] });
    },
  });
}
