'use client';

import type { AccountInvitation, InvitationAccepted } from '@nexus/shared/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meQueryKey } from '../auth/auth-provider';
import { http } from './client';

/**
 * Invitations addressed to the signed-in user's verified email (account level, not org
 * scoped). Keys live under the /me key, so refreshing the session refreshes them too.
 */
export const accountInvitationKeys = {
  all: [...meQueryKey, 'invitations'] as const,
};

export function useAccountInvitations(enabled = true) {
  return useQuery({
    queryKey: accountInvitationKeys.all,
    enabled,
    staleTime: 30_000,
    queryFn: () =>
      http.get<{ data: AccountInvitation[] }>('/api/v1/account/invitations').then((r) => r.data),
  });
}

export function useAcceptAccountInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      http
        .post<{
          data: InvitationAccepted;
        }>(`/api/v1/account/invitations/${encodeURIComponent(invitationId)}/accept`)
        .then((r) => r.data),
    // New membership: the session's memberships and the remaining invitations both change.
    onSettled: () => qc.invalidateQueries({ queryKey: meQueryKey }),
  });
}
