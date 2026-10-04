import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { SavedView } from '@/lib/api/views';
import { I18nProvider } from '@/lib/i18n/provider';
import { uuid } from './fixtures';

/**
 * Regression: views saved outside a team page (My issues, a project's Issues tab) were listed
 * nowhere. Each surface now has a "Views" menu for its scope, and the sidebar lists them all.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const TEAM = uuid(9001);
const PROJECT = uuid(7001);
const m = vi.hoisted(() => ({ get: vi.fn(), pathname: '/acme/my-issues' }));

vi.mock('@/lib/org/org-provider', () => {
  const value = {
    org: {
      organizationId: '00000000-0000-4000-8000-000000000001',
      slug: 'acme',
      role: 'member',
      name: 'Acme',
    },
    can: () => true,
  };
  return {
    useOrgId: () => value.org.organizationId,
    useOrg: () => value,
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => {
  const value = { user: { id: '00000000-0000-4000-8000-000000000777', name: 'Me' } };
  return { useAuth: () => value };
});
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => m.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const { SavedViewsMenu, viewsInScope } = await import('../views/saved-views-menu');
const { ViewsSection, SIDEBAR_VIEWS_LIMIT } =
  await import('@/components/shell/sections/views-section');

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

let n = 0;
const view = (over: Partial<SavedView>): SavedView =>
  ({
    id: uuid(100 + ++n),
    name: `View ${n}`,
    teamId: null,
    projectId: null,
    shared: false,
    isOwner: true,
    owner: null,
    config: {},
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }) as SavedView;

const MINE = view({ name: 'My open bugs' });
const SHARED_ORG = view({ name: 'Everything urgent', shared: true, isOwner: false });
const TEAM_VIEW = view({ name: 'Team triage', teamId: TEAM });
const PROJECT_VIEW = view({ name: 'Launch blockers', projectId: PROJECT });
const ALL = [MINE, SHARED_ORG, TEAM_VIEW, PROJECT_VIEW];

beforeEach(() => {
  vi.clearAllMocks();
  m.pathname = '/acme/my-issues';
  m.get.mockImplementation(async (_path: string, query: Record<string, string>) => ({
    data: ALL.filter(
      (v) =>
        (!query.teamId || v.teamId === query.teamId) &&
        (!query.projectId || v.projectId === query.projectId),
    ),
    pageInfo: { nextCursor: null, hasMore: false },
  }));
});

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </QueryClientProvider>,
  );
}

describe('viewsInScope', () => {
  it('keeps the views saved on a surface', () => {
    expect(viewsInScope(ALL, { orgWide: true })).toEqual([MINE, SHARED_ORG]);
    expect(viewsInScope(ALL, { teamId: TEAM })).toEqual([TEAM_VIEW]);
    expect(viewsInScope(ALL, { projectId: PROJECT })).toEqual([PROJECT_VIEW]);
    expect(viewsInScope([], { orgWide: true })).toEqual([]);
  });
});

async function openMenu() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /Views|Saved views/ }));
  return screen.findByRole('menu');
}

describe('SavedViewsMenu', () => {
  it('lists the org-wide views on My issues (own and shared), linking to each view', async () => {
    wrap(<SavedViewsMenu scope={{ orgWide: true }} />);
    const menu = await openMenu();
    await waitFor(() =>
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((i) => i.textContent),
      ).toEqual(['My open bugs', 'Everything urgentShared']),
    );
    expect(within(menu).getByRole('menuitem', { name: /My open bugs/ })).toHaveAttribute(
      'href',
      `/acme/views/${MINE.id}`,
    );
  });

  it('lists a project’s views on its Issues tab (queried by project)', async () => {
    wrap(<SavedViewsMenu scope={{ projectId: PROJECT }} />);
    const menu = await openMenu();
    expect(await within(menu).findByRole('menuitem', { name: 'Launch blockers' })).toBeVisible();
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(1);
    expect(m.get).toHaveBeenCalledWith(
      `/api/v1/orgs/${ORG}/views`,
      expect.objectContaining({ projectId: PROJECT }),
    );
  });

  it('says so when nothing was saved here', async () => {
    m.get.mockResolvedValue({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
    wrap(<SavedViewsMenu scope={{ teamId: TEAM }} />);
    const menu = await openMenu();
    expect(await within(menu).findByText('No saved views yet')).toBeInTheDocument();
  });
});

describe('sidebar "Saved views"', () => {
  it('lists every view the user can open, wherever it was saved', async () => {
    m.pathname = `/acme/views/${PROJECT_VIEW.id}`;
    wrap(<ViewsSection />);
    const section = await screen.findByRole('region', { name: 'Saved views' });
    const links = within(section).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      'My open bugs',
      'Everything urgentShared',
      'Team triage',
      'Launch blockers',
    ]);
    expect(within(section).getByRole('link', { name: 'Launch blockers' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('is hidden without views and collapses long lists', async () => {
    m.get.mockResolvedValueOnce({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
    const { unmount } = wrap(<ViewsSection />);
    await waitFor(() => expect(m.get).toHaveBeenCalled());
    expect(screen.queryByRole('region', { name: 'Saved views' })).toBeNull();
    unmount();

    const many = Array.from({ length: SIDEBAR_VIEWS_LIMIT + 2 }, (_, i) =>
      view({ name: `V${String(i).padStart(2, '0')}` }),
    );
    m.get.mockResolvedValue({ data: many, pageInfo: { nextCursor: null, hasMore: false } });
    wrap(<ViewsSection />);
    const user = userEvent.setup();
    const section = await screen.findByRole('region', { name: 'Saved views' });
    expect(within(section).getAllByRole('link')).toHaveLength(SIDEBAR_VIEWS_LIMIT);
    await user.click(
      within(section).getByRole('button', { name: `Show all ${many.length} views` }),
    );
    expect(within(section).getAllByRole('link')).toHaveLength(many.length);
    expect(within(section).getByRole('button', { name: 'Show fewer' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });
});
