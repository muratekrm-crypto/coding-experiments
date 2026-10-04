'use client';

import type { MilestoneDto, ProjectDto, ProjectUpdateDto } from '@nexus/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrgSlug } from '../../org-context';
import { api } from '../client';
import { qk } from '../keys';
import type { Page } from './issues';

export function useProjects(
  params: { statuses?: string[]; teamIds?: string[]; includeArchived?: boolean } = {},
) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.projects(org), 'list', params],
    queryFn: async () =>
      (await api.get<Page<ProjectDto>>(`/orgs/${org}/projects`, { limit: 200, ...params })).data,
    staleTime: 60_000,
  });
}

export function useProject(id: string | null | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.project(org, id ?? ''),
    queryFn: () => api.get<ProjectDto>(`/orgs/${org}/projects/${id}`),
    enabled: !!id,
  });
}

export function useMilestones(projectId: string | null | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.project(org, projectId ?? ''), 'milestones'],
    queryFn: () => api.get<MilestoneDto[]>(`/orgs/${org}/projects/${projectId}/milestones`),
    enabled: !!projectId,
  });
}

export function useProjectUpdates(projectId: string) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.project(org, projectId), 'updates'],
    queryFn: () => api.get<ProjectUpdateDto[]>(`/orgs/${org}/projects/${projectId}/updates`),
  });
}

export function useProjectActions() {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.projects(org) });
  return {
    create: useMutation({
      mutationFn: (body: Record<string, unknown>) =>
        api.post<ProjectDto>(`/orgs/${org}/projects`, body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
        api.patch<ProjectDto>(`/orgs/${org}/projects/${id}`, body),
      onSuccess: refresh,
    }),
  };
}
