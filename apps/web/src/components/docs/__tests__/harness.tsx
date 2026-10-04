import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';

/**
 * Shared harness for docs / databases component tests. Each test file mocks
 * '@/lib/org/org-provider', '@/lib/realtime/provider', '@/lib/auth/auth-provider',
 * 'next/navigation' and the HTTP client (vi.mock is hoisted per file).
 */
export const ORG_ID = '0190a1b2-c3d4-7e5f-8a9b-00000000000a';
export const USER_ID = '0190a1b2-c3d4-7e5f-8a9b-00000000000b';

export const orgMock = {
  org: { organizationId: ORG_ID, slug: 'acme', name: 'Acme', role: 'owner' },
  details: undefined,
  can: () => true,
};

export function renderWithProviders(
  ui: ReactElement,
  /** Pre-fill the query cache so the first render already has its data (no async wait). */
  seed?: (queryClient: QueryClient) => void,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  seed?.(queryClient);
  const result = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider initialLocale="en" timeZone="UTC">
        {ui}
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

// No vitest globals → Testing Library cannot register its own cleanup.
afterEach(() => cleanup());

/** jsdom lacks a few browser APIs Radix / floating-ui touch. */
export function installDomPolyfills() {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.scrollIntoView ??= () => undefined;
  proto.hasPointerCapture ??= () => false;
  proto.releasePointerCapture ??= () => undefined;
  g.requestAnimationFrame ??= (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0);
}

/** A DataTransfer stand-in for fireEvent drag events. */
export function dataTransfer() {
  const data = new Map<string, string>();
  return {
    dropEffect: 'none',
    effectAllowed: 'all',
    setData: (k: string, v: string) => void data.set(k, v),
    getData: (k: string) => data.get(k) ?? '',
    types: [] as string[],
  };
}
