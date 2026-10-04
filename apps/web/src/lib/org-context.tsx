'use client';

import type { Me } from '@nexus/shared/schemas';
import type { OrgDto } from '@nexus/shared/schemas';
import { createContext, useContext } from 'react';

interface OrgContextValue {
  /** URL segment (the organization slug). */
  slug: string;
  org: OrgDto;
  me: Me;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export const OrgContextProvider = OrgContext.Provider;

export function useOrgContext(): OrgContextValue {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error('useOrgContext must be used inside the organization shell');
  return ctx;
}

export function useOrgSlug(): string {
  return useOrgContext().slug;
}

/** Org-relative path: orgPath('/issues') → '/acme/issues'. */
export function useOrgPath(): (path: string) => string {
  const slug = useOrgSlug();
  return (path: string) => `/${slug}${path.startsWith('/') ? path : `/${path}`}`;
}
