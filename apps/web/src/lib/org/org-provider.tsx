'use client';

import type { MembershipSummary, Organization } from '@nexus/shared/contracts';
import { can, type Action, type Resource } from '@nexus/shared/authz';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { http, orgPath } from '../api/client';
import { useAuth } from '../auth/auth-provider';

export interface OrgValue {
  org: MembershipSummary;
  details: Organization | undefined;
  /** UI-only permission hint (the API is authoritative). Hides controls the user cannot use. */
  can: (action: Action, resource: Resource) => boolean;
}

const OrgContext = createContext<OrgValue | null>(null);

export const orgKeys = {
  all: (orgId: string) => ['org', orgId] as const,
  details: (orgId: string) => ['org', orgId, 'details'] as const,
  members: (orgId: string) => ['org', orgId, 'members'] as const,
  invitations: (orgId: string) => ['org', orgId, 'invitations'] as const,
};

export function OrgProvider({
  membership,
  children,
}: {
  membership: MembershipSummary;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const details = useQuery({
    queryKey: orgKeys.details(membership.organizationId),
    queryFn: () =>
      http.get<{ data: Organization }>(orgPath(membership.organizationId)).then((r) => r.data),
  });
  const value = useMemo<OrgValue>(
    () => ({
      org: membership,
      details: details.data,
      can: (action, resource) =>
        can({ userId: user?.id ?? '', role: membership.role }, action, resource).allowed,
    }),
    [membership, details.data, user?.id],
  );
  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg(): OrgValue {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrg must be used inside an organization route');
  return ctx;
}

/** Shorthand: the current organization id (for API paths and query keys). */
export function useOrgId(): string {
  return useOrg().org.organizationId;
}
