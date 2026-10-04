import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { SavedView } from '@/lib/api/views';
import { I18nProvider } from '@/lib/i18n/provider';
import { BASE_VIEW_STATE, viewStateToConfig } from '../view-state';

/** Deleting a saved view only mentions other people when the view is shared (round 5). */

const ORG = '00000000-0000-4000-8000-000000000001';
const VIEW_ID = '00000000-0000-4000-8000-0000000000f1';
const m = vi.hoisted(() => ({
  get: vi.fn(),
  del: vi.fn(),
  replace: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  const value = {
    org: {
      organizationId: '00000000-0000-4000-8000-000000000001',
      slug: 'acme',
      name: 'Acme',
      role: 'member',
    },
    can: (action: never, resource: never) =>
      can({ userId: '00000000-0000-4000-8000-000000000777', role: 'member' }, action, resource)
        .allowed,
  };
  return {
    useOrgId: () => value.org.organizationId,
    useOrg: () => value,
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: '00000000-0000-4000-8000-000000000777', name: 'Me' } }),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: vi.fn(), patch: vi.fn(), delete: m.del },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: m.replace }),
  usePathname: () => '/acme/views/x',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));
// The issue list itself is covered elsewhere; this test is about the page's delete dialog.
vi.mock('@/components/issues/issues-view', () => ({ IssuesView: () => null }));

const { SavedViewPage } = await import('../views/saved-view-page');

const view = (shared: boolean): SavedView => ({
  id: VIEW_ID,
  name: 'My bugs',
  teamId: null,
  projectId: null,
  shared,
  isOwner: true,
  owner: { id: '00000000-0000-4000-8000-000000000777', name: 'Me', avatarUrl: null },
  config: viewStateToConfig(BASE_VIEW_STATE),
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

async function openDelete(shared: boolean) {
  m.get.mockImplementation(async (path: string) => {
    if (path.endsWith(`/views/${VIEW_ID}`)) return { data: view(shared) };
    return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <SavedViewPage viewId={VIEW_ID} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Issue actions' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Delete view' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Delete “My bugs”?' }) };
}

describe('SavedViewPage: delete', { timeout: 30_000 }, () => {
  it('a personal view does not claim to be removed for anyone else; cancel keeps it', async () => {
    const { user, dialog } = await openDelete(false);
    expect(dialog).toHaveTextContent('Only you can see this view. Issues are not affected.');
    expect(dialog).not.toHaveTextContent('shared');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.del).not.toHaveBeenCalled();
  });

  it('a shared view says it is removed for everyone it is shared with', async () => {
    m.del.mockResolvedValue(undefined);
    const { user, dialog } = await openDelete(true);
    expect(dialog).toHaveTextContent('removed for everyone it is shared with');
    await user.click(within(dialog).getByRole('button', { name: 'Delete view' }));
    await waitFor(() => expect(m.del).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/views/${VIEW_ID}`));
    await waitFor(() => expect(m.replace).toHaveBeenCalledWith('/acme/my-issues'));
  });
});
