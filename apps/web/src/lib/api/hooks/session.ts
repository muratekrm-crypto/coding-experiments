'use client';

import type { AuthResult, Me, OrgMembershipSummary, SessionInfo } from '@nexus/shared/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiRequest } from '../client';
import { qk } from '../keys';

export function useMe(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: qk.me,
    queryFn: () => api.get<Me>('/me'),
    staleTime: 60_000,
    enabled: options.enabled ?? true,
  });
}

export function useMyOrgs() {
  return useQuery({
    queryKey: qk.myOrgs,
    queryFn: () => api.get<OrgMembershipSummary[]>('/me/organizations'),
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      body: Partial<Pick<Me, 'name' | 'locale' | 'timezone' | 'theme' | 'weekStartsOn'>>,
    ) => api.patch<Me>('/me', body),
    onSuccess: (me) => qc.setQueryData(qk.me, me),
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string; rememberMe: boolean }) =>
      apiRequest<AuthResult>('/auth/login', { method: 'POST', body, noRefresh: true }),
    onSuccess: (result) => {
      qc.clear();
      qc.setQueryData(qk.me, result.user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<void>('/auth/logout', { method: 'POST', body: {}, noRefresh: true }),
    onSettled: () => qc.clear(),
  });
}

export function useSessions() {
  return useQuery({ queryKey: qk.sessions, queryFn: () => api.get<SessionInfo[]>('/me/sessions') });
}
