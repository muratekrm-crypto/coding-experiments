import type { OrgRole } from '@nexus/shared';
import { can } from '@nexus/shared/authz';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';

// Vitest runs without globals, so Testing Library cannot register its automatic cleanup.
afterEach(() => cleanup());

// jsdom lacks ResizeObserver (Radix checkbox/switch measure themselves).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

/**
 * Test harness for settings components. Test files mock the modules below with the factories
 * exported here (vi.mock is hoisted per file):
 *
 *   vi.mock('@/lib/api/client', async (orig) => mockClientModule(await orig()));
 *   vi.mock('@/lib/org/org-provider', () => orgProviderMock);
 *   vi.mock('@/lib/auth/auth-provider', () => authProviderMock);
 */
export const ORG_ID = '0190a3b4-0000-7000-8000-00000000000a';
export const USER_ID = '0190a3b4-0000-7000-8000-00000000000b';

export const session = { role: 'admin' as OrgRole };

export const http = {
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  upload: vi.fn(),
};

export function mockClientModule(actual: Record<string, unknown>) {
  return { ...actual, http };
}

const orgKeys = {
  all: (orgId: string) => ['org', orgId] as const,
  details: (orgId: string) => ['org', orgId, 'details'] as const,
  members: (orgId: string) => ['org', orgId, 'members'] as const,
  invitations: (orgId: string) => ['org', orgId, 'invitations'] as const,
};

function orgValue() {
  return {
    org: {
      organizationId: ORG_ID,
      name: 'Acme',
      slug: 'acme',
      icon: null,
      role: session.role,
    },
    details: undefined,
    can: (action: Parameters<typeof can>[1], resource: Parameters<typeof can>[2]) =>
      can({ userId: USER_ID, role: session.role }, action, resource).allowed,
  };
}

export const orgProviderMock = {
  orgKeys,
  useOrg: () => orgValue(),
  useOrgId: () => ORG_ID,
};

export const authProviderMock = {
  meQueryKey: ['me'],
  useAuth: () => ({
    user: { id: USER_ID, name: 'Ada Admin', timezone: 'Europe/Istanbul', locale: 'en' },
    memberships: [],
    sessionId: null,
    isLoading: false,
    refetch: async () => undefined,
    logout: async () => undefined,
  }),
};

export function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialLocale="en" timeZone="Europe/Istanbul">
        {ui}
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

/** Everything the query and mutation caches hold, serialized (to assert secrets are gone). */
export function cacheDump(queryClient: QueryClient): string {
  const queries = queryClient
    .getQueryCache()
    .getAll()
    .map((q) => q.state.data);
  const mutations = queryClient
    .getMutationCache()
    .getAll()
    .map((m) => [m.state.data, m.state.variables]);
  return JSON.stringify({ queries, mutations });
}

export function page<T>(data: T[]) {
  return { data, pageInfo: { nextCursor: null, hasMore: false } };
}
