'use client';

import type { MeResponse, MembershipSummary, User } from '@nexus/shared/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { ApiError, broadcastLogout, http, onSessionEnded } from '../api/client';

export const meQueryKey = ['me'] as const;

interface AuthValue {
  user: User | null;
  memberships: MembershipSummary[];
  sessionId: string | null;
  isLoading: boolean;
  refetch: () => Promise<unknown>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Non-authoritative hint cookie set by the API at sign-in (see server auth/cookies.ts). */
export function hasSessionHint(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.cookie.split('; ').some((c) => c.startsWith('nx_sess='))
  );
}

async function fetchMe(): Promise<MeResponse | null> {
  if (!hasSessionHint()) return null;
  try {
    return await http.get<MeResponse>('/api/v1/auth/me');
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const me = useQuery({ queryKey: meQueryKey, queryFn: fetchMe, staleTime: 60_000 });

  useEffect(
    () =>
      onSessionEnded(() => {
        queryClient.clear();
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        router.replace(`/login?reason=expired&next=${next}`);
      }),
    [queryClient, router],
  );

  const logout = useCallback(async () => {
    try {
      await http.post('/api/v1/auth/logout');
    } finally {
      broadcastLogout();
      queryClient.clear();
      router.replace('/login');
    }
  }, [queryClient, router]);

  const value = useMemo<AuthValue>(
    () => ({
      user: me.data?.user ?? null,
      memberships: me.data?.memberships ?? [],
      sessionId: me.data?.session?.id ?? null,
      isLoading: me.isLoading,
      refetch: me.refetch,
      logout,
    }),
    [me.data, me.isLoading, me.refetch, logout],
  );

  // Signed-out users on protected pages are bounced to login (the proxy usually catches this first).
  useEffect(() => {
    if (!me.isLoading && me.data === null && pathname && !isPublicPath(pathname)) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [me.isLoading, me.data, pathname, router]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const PUBLIC_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/magic-link',
  '/invite',
  '/confirm-email-change',
  '/dev',
];
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === '/' || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** The signed-in user; throws if used on a page that can render signed out. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser requires an authenticated session');
  return user;
}
