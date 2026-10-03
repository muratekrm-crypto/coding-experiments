'use client';

import type { MeResponse } from '@nexus/shared/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { http } from '../api/client';
import { lastOrg, safeNext } from '../utils/navigation';
import { meQueryKey } from './auth-provider';

/** After sign-in: honor ?next=, else the last-used org, else the first org, else onboarding. */
export function usePostAuthRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    const me = await http.get<MeResponse>('/api/v1/auth/me');
    queryClient.setQueryData(meQueryKey, me);
    const next = params.get('next');
    if (next) return router.replace(safeNext(next));
    const remembered = lastOrg();
    const target = me.memberships.find((m) => m.slug === remembered) ?? me.memberships[0];
    router.replace(target ? `/${target.slug}` : '/onboarding');
  }, [params, queryClient, router]);
}
