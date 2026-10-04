'use client';

import type { LabelDto, MemberDto, OrgDto, TeamDto, WorkflowDto } from '@nexus/shared/schemas';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useOrgSlug } from '../../org-context';
import { api } from '../client';
import { qk } from '../keys';

export function useOrg(slug: string) {
  return useQuery({ queryKey: qk.org(slug), queryFn: () => api.get<OrgDto>(`/orgs/${slug}`) });
}

export function useMembers() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.members(org),
    queryFn: async () =>
      (await api.get<{ data: MemberDto[] }>(`/orgs/${org}/members`, { limit: 500 })).data,
    staleTime: 5 * 60_000,
  });
}

/** Members by user id, for rendering names/avatars from ids. */
export function useMemberMap(): Map<string, MemberDto> {
  const { data } = useMembers();
  return useMemo(() => new Map((data ?? []).map((m) => [m.userId, m])), [data]);
}

export function useTeams() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.teams(org),
    queryFn: () => api.get<TeamDto[]>(`/orgs/${org}/teams`),
    staleTime: 5 * 60_000,
  });
}

export function useLabels() {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.labels(org),
    queryFn: () => api.get<LabelDto[]>(`/orgs/${org}/labels`),
    staleTime: 5 * 60_000,
  });
}

export function useWorkflow(teamIdOrKey: string | null | undefined) {
  const org = useOrgSlug();
  return useQuery({
    queryKey: qk.workflow(org, teamIdOrKey ?? ''),
    queryFn: () => api.get<WorkflowDto>(`/orgs/${org}/teams/${teamIdOrKey}/workflow`),
    enabled: !!teamIdOrKey,
    staleTime: 5 * 60_000,
  });
}
