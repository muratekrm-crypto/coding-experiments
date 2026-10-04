'use client';

import { formatRoom } from '@nexus/shared/realtime';
import type { MeResponse } from '@nexus/shared/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { meQueryKey } from '../auth/auth-provider';
import { useRealtimeRoom } from '../realtime/provider';

/** Published to the affected person's user room by the organizations module. */
export const MEMBERSHIP_EVENTS: ReadonlySet<string> = new Set([
  'membership.updated',
  'membership.removed',
]);

/**
 * Applies membership changes made elsewhere — role changed, ownership transferred, removed from
 * the organization, organization deleted — to every open tab of the person concerned: the
 * session's memberships (which drive `useOrg().can`) are re-read, then the organization's data
 * is refetched with the new permissions, or dropped when the membership is gone (the org gate
 * then shows "not found").
 */
export function MembershipSync({ userId }: { userId: string }) {
  const qc = useQueryClient();
  useRealtimeRoom(formatRoom('user', userId), (event) => {
    if (!MEMBERSHIP_EVENTS.has(event.type)) return;
    void (async () => {
      await qc.invalidateQueries({ queryKey: meQueryKey });
      const me = qc.getQueryData<MeResponse | null>(meQueryKey);
      const stillMember = me?.memberships.some((m) => m.organizationId === event.orgId) ?? false;
      if (stillMember) await qc.invalidateQueries({ queryKey: ['org', event.orgId] });
      else qc.removeQueries({ queryKey: ['org', event.orgId] });
    })();
  });
  return null;
}
