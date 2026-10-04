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

export interface ProjectAnalytics {
  projectId: string;
  burnup: { date: string; scope: number; completed: number }[];
  byAssignee: { userId: string | null; name: string; total: number; completed: number }[];
  progress?: {
    total: number;
    completed: number;
    started: number;
    canceled: number;
    percent: number;
  };
}

export function useProjectAnalytics(projectId: string, days = 30) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.project(org, projectId), 'analytics', days],
    queryFn: () =>
      api.get<ProjectAnalytics>(`/orgs/${org}/projects/${projectId}/analytics`, { days }),
  });
}

export interface ProjectDependencyDto {
  id: string;
  projectId: string;
  dependsOnProjectId: string;
  dependsOnProjectName: string;
  createdAt: string;
}

export function useProjectDependencies(projectId: string) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: [...qk.project(org, projectId), 'dependencies'],
    queryFn: () =>
      api.get<ProjectDependencyDto[]>(`/orgs/${org}/projects/${projectId}/dependencies`),
  });
}

/** Mutations scoped to one project; every success refreshes that project's caches. */
export function useProjectDetailActions(projectId: string) {
  const org = useOrgSlug();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.projects(org) });
  const base = `/orgs/${org}/projects/${projectId}`;
  return {
    update: useMutation({
      mutationFn: (body: Record<string, unknown>) => api.patch<ProjectDto>(base, body),
      onSuccess: (p) => {
        qc.setQueryData(qk.project(org, projectId), p);
        void refresh();
      },
    }),
    setMembers: useMutation({
      mutationFn: (memberIds: string[]) => api.put<ProjectDto>(`${base}/members`, { memberIds }),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: (archived: boolean) => api.post(`${base}/archive`, { archived }),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: () => api.delete(base), onSuccess: refresh }),
    addMilestone: useMutation({
      mutationFn: (body: { name: string; targetDate?: string | null }) =>
        api.post<MilestoneDto>(`${base}/milestones`, body),
      onSuccess: refresh,
    }),
    updateMilestone: useMutation({
      mutationFn: ({ id, ...body }: { id: string; name?: string; targetDate?: string | null }) =>
        api.patch<MilestoneDto>(`/orgs/${org}/milestones/${id}`, body),
      onSuccess: refresh,
    }),
    removeMilestone: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/milestones/${id}`),
      onSuccess: refresh,
    }),
    postUpdate: useMutation({
      mutationFn: (body: { body: unknown; health: 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK' }) =>
        api.post<ProjectUpdateDto>(`${base}/updates`, body),
      onSuccess: refresh,
    }),
    removeUpdate: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/project-updates/${id}`),
      onSuccess: refresh,
    }),
    addDependency: useMutation({
      mutationFn: (dependsOnProjectId: string) =>
        api.post(`${base}/dependencies`, { dependsOnProjectId }),
      onSuccess: refresh,
    }),
    removeDependency: useMutation({
      mutationFn: (id: string) => api.delete(`/orgs/${org}/project-dependencies/${id}`),
      onSuccess: refresh,
    }),
  };
}
