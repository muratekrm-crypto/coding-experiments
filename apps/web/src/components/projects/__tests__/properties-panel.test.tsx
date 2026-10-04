import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import type { ProjectDetail } from '@/lib/api/projects';
import { detail, ORG_ID, PROJECT_ID, uid } from './fixtures';

/**
 * Project properties: unlinking a team and removing a member ask first, apply optimistically
 * and roll back with the API's message when refused (bug hunt round 5).
 */

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/org/org-provider', () => {
  const value = {
    org: {
      organizationId: '0190a1b2-c3d4-7e5f-8a9b-00000000000a',
      slug: 'acme',
      name: 'Acme',
      role: 'owner',
    },
    details: undefined,
    can: () => true,
  };
  return {
    useOrgId: () => value.org.organizationId,
    useOrg: () => value,
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => ({
  useAuth: () => ({ user: { id: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', name: 'Me' } }),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: m.patch, delete: m.del },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => m.router,
  usePathname: () => `/acme/projects/0190a1b2-c3d4-7e5f-8a9b-0000000000f1`,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { ProjectShell } = await import('../project-shell');
const { PropertiesPanel } = await import('../overview/properties-panel');
const { ApiError } = await import('@/lib/api/client');

const TEAM_PRIVATE = { id: uid(0x701), name: 'Security', key: 'SEC', icon: null, color: null };
const TEAM_OTHER = { id: uid(0x702), name: 'Platform', key: 'PLT', icon: null, color: null };
const ADA = { id: uid(0x801), name: 'Ada', avatarUrl: null };
const BASE = `/api/v1/orgs/${ORG_ID}/projects/${PROJECT_ID}`;

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

async function renderPanel(project: ProjectDetail) {
  m.get.mockImplementation((url: string) => {
    if (url.endsWith(`/projects/${PROJECT_ID}`)) return Promise.resolve({ data: project });
    return Promise.resolve({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
  });
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en" timeZone="UTC">
        <ProjectShell projectId={PROJECT_ID}>
          <PropertiesPanel />
        </ProjectShell>
      </I18nProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('heading', { level: 1 });
  return screen.getByRole('group', { name: 'Teams' });
}

describe('PropertiesPanel: teams', { timeout: 30_000 }, () => {
  it('unlinking a team asks first and warns about lost access; cancel keeps it', async () => {
    const user = userEvent.setup();
    m.del.mockResolvedValue(undefined);
    const teams = await renderPanel(
      detail({ teams: [TEAM_PRIVATE, TEAM_OTHER], teamIds: [TEAM_PRIVATE.id, TEAM_OTHER.id] }),
    );
    await user.click(within(teams).getByRole('button', { name: 'Unlink team Platform' }));
    const dialog = await screen.findByRole('dialog', { name: 'Unlink Platform from the project?' });
    expect(dialog).toHaveTextContent('Members of Platform may lose access to the project');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.del).not.toHaveBeenCalled();
    expect(within(teams).getByText('Platform')).toBeInTheDocument();

    await user.click(within(teams).getByRole('button', { name: 'Unlink team Platform' }));
    await user.click(
      within(
        await screen.findByRole('dialog', { name: 'Unlink Platform from the project?' }),
      ).getByRole('button', { name: 'Unlink team' }),
    );
    await waitFor(() => expect(m.del).toHaveBeenCalledWith(`${BASE}/teams/${TEAM_OTHER.id}`));
    await waitFor(() => expect(within(teams).queryByText('Platform')).toBeNull());
    expect(within(teams).getByText('Security')).toBeInTheDocument();
  });

  it('a refused unlink (only private team: 422) puts the team back and shows the API message', async () => {
    const user = userEvent.setup();
    let reject: (err: unknown) => void = () => undefined;
    m.del.mockImplementation(
      () =>
        new Promise((_resolve, rej) => {
          reject = rej;
        }),
    );
    const teams = await renderPanel(detail({ teams: [TEAM_PRIVATE], teamIds: [TEAM_PRIVATE.id] }));
    await user.click(within(teams).getByRole('button', { name: 'Unlink team Security' }));
    const dialog = await screen.findByRole('dialog', { name: 'Unlink Security from the project?' });
    expect(dialog).toHaveTextContent('Security is the only linked team');
    expect(dialog).toHaveTextContent('visible to everyone in the organization');
    await user.click(within(dialog).getByRole('button', { name: 'Unlink team' }));

    // Optimistic: gone while the request runs…
    await waitFor(() => expect(within(teams).queryByText('Security')).toBeNull());
    reject(
      new ApiError(
        422,
        'unprocessable',
        'A project cannot lose its only private team: it would become visible to everyone.',
        { reason: 'visibility_widening' },
      ),
    );
    // …and back, with the server's explanation.
    expect(await within(teams).findByText('Security')).toBeInTheDocument();
    expect(m.toast.error).toHaveBeenCalledWith(
      'Could not save the change: A project cannot lose its only private team: it would become visible to everyone.',
    );
  });
});

describe('PropertiesPanel: members', { timeout: 30_000 }, () => {
  it('removing a member asks first (not destructive); cancel keeps them; confirm removes', async () => {
    const user = userEvent.setup();
    m.del.mockResolvedValue(undefined);
    await renderPanel(detail({ members: [ADA] }));
    const members = screen.getByRole('group', { name: 'Members' });
    await user.click(within(members).getByRole('button', { name: 'Remove Ada from the project' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove Ada from the project?' });
    expect(dialog).not.toHaveTextContent('cannot be undone');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.del).not.toHaveBeenCalled();

    await user.click(within(members).getByRole('button', { name: 'Remove Ada from the project' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Remove Ada from the project?' })).getByRole(
        'button',
        { name: 'Remove member' },
      ),
    );
    await waitFor(() => expect(m.del).toHaveBeenCalledWith(`${BASE}/members/${ADA.id}`));
    await waitFor(() => expect(within(members).queryByText('Ada')).toBeNull());
  });

  it('a refused removal puts the member back with the error', async () => {
    const user = userEvent.setup();
    m.del.mockRejectedValue(new ApiError(403, 'forbidden', 'Only project leads can do that'));
    await renderPanel(detail({ members: [ADA] }));
    const members = screen.getByRole('group', { name: 'Members' });
    await user.click(within(members).getByRole('button', { name: 'Remove Ada from the project' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove member' }),
    );
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith(
        'Could not save the change: Only project leads can do that',
      ),
    );
    expect(within(members).getByText('Ada')).toBeInTheDocument();
  });
});
