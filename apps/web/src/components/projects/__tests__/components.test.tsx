import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import type { ProjectDetail } from '@/lib/api/projects';
import type { Activity } from '@/components/activity/format';
import { makeIssue } from '@/components/issues/__tests__/fixtures';
import { detail, milestone, PROJECT_ID, project, USER_ID } from './fixtures';

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  pathname: '/acme/projects',
  router: { push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() },
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn(), message: vi.fn() },
  role: 'owner',
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  const value = {
    org: {
      organizationId: '0190a1b2-c3d4-7e5f-8a9b-00000000000a',
      slug: 'acme',
      name: 'Acme',
      get role() {
        return m.role;
      },
    },
    details: undefined,
    // The shared policy with the test's role (owner unless a test changes it).
    can: (action: never, resource: never) =>
      can(
        { userId: '0190a1b2-c3d4-7e5f-8a9b-00000000000b', role: m.role as never },
        action,
        resource,
      ).allowed,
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
  usePathname: () => m.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: (o: {
    count: number;
    estimateSize: (i: number) => number;
    getItemKey?: (i: number) => string | number;
  }) => {
    const items = Array.from({ length: o.count }, (_, index) => ({
      index,
      key: o.getItemKey ? o.getItemKey(index) : index,
      start: index * 40,
      size: o.estimateSize(index),
    }));
    return {
      getVirtualItems: () => items,
      getTotalSize: () => o.count * 40,
      scrollToIndex: () => undefined,
    };
  },
}));

const { HealthBadge, ProjectStatusBadge } = await import('../project-badges');
const { ProjectList } = await import('../list/project-list');
const { ProjectShell } = await import('../project-shell');
const { MilestonesPanel } = await import('../overview/milestones-panel');
const { ProjectRoadmap } = await import('../roadmap/project-roadmap');
const { updatePermissions } = await import('../updates/update-card');
const { ProjectActivity } = await import('../project-activity');
const { ProjectCalendar, milestonesByDate } = await import('../project-calendar');
const { ProjectUpdates } = await import('../updates/project-updates');

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});
beforeEach(() => {
  vi.clearAllMocks();
  m.pathname = '/acme/projects';
  m.role = 'owner';
});
afterEach(cleanup);

function renderUi(ui: ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <I18nProvider initialLocale="en" timeZone="UTC">
          {ui}
        </I18nProvider>
      </QueryClientProvider>,
    ),
  };
}

/** Extra GET responses by URL (undefined = default handling). */
type Routes = (url: string, params?: Record<string, unknown>) => unknown;

/** Render a project tab inside the real shell, with the detail served by the mocked API. */
async function renderInShell(
  project: ProjectDetail,
  tab: ReactElement,
  path = '',
  routes: Routes = () => undefined,
) {
  m.pathname = `/acme/projects/${PROJECT_ID}${path}`;
  m.get.mockImplementation((url: string, params?: Record<string, unknown>) => {
    const routed = routes(url, params);
    if (routed instanceof Error) return Promise.reject(routed);
    if (routed !== undefined) return Promise.resolve(routed);
    if (url.endsWith(`/projects/${PROJECT_ID}`)) return Promise.resolve({ data: project });
    if (url.endsWith('/members'))
      return Promise.resolve({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
    return Promise.resolve({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
  });
  const result = renderUi(<ProjectShell projectId={PROJECT_ID}>{tab}</ProjectShell>);
  await screen.findByRole('heading', { level: 1 });
  return result;
}

describe('status and health rendering', () => {
  it('shows status with an icon and a label', () => {
    renderUi(<ProjectStatusBadge status="paused" />);
    const badge = screen.getByText('Paused');
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('labels health for screen readers and never by color alone', () => {
    renderUi(
      <>
        <HealthBadge health="at_risk" />
        <HealthBadge health={null} />
        <HealthBadge health={null} showNone={false} />
      </>,
    );
    const atRisk = screen.getByText('At risk');
    expect(atRisk.textContent).toBe('Health: At risk');
    expect(atRisk.querySelector('svg')).not.toBeNull();
    expect(screen.getAllByText(/No update yet/)).toHaveLength(1);
  });

  it('update permissions: authors edit, admins delete anyone’s, archived is read-only', () => {
    const own = { author: { id: USER_ID, name: 'Me', avatarUrl: null } };
    const other = { author: { id: PROJECT_ID, name: 'Other', avatarUrl: null } };
    const viewer = { userId: USER_ID, canEdit: true, canAdminister: false };
    expect(updatePermissions(own, viewer)).toEqual({ canEdit: true, canDelete: true });
    expect(updatePermissions(other, viewer)).toEqual({ canEdit: false, canDelete: false });
    expect(updatePermissions(other, { ...viewer, canAdminister: true })).toEqual({
      canEdit: false,
      canDelete: true,
    });
    expect(updatePermissions(own, { ...viewer, canEdit: false })).toEqual({
      canEdit: false,
      canDelete: false,
    });
  });
});

describe('ProjectList', () => {
  const list = [
    project({ id: '0190a1b2-c3d4-7e5f-8a9b-000000000101', name: 'Zed', status: 'started' }),
    project({
      id: '0190a1b2-c3d4-7e5f-8a9b-000000000102',
      name: 'Ada',
      status: 'planned',
      health: 'off_track',
    }),
    project({ id: '0190a1b2-c3d4-7e5f-8a9b-000000000103', name: 'Bob', status: 'started' }),
  ];
  const props = {
    isLoading: false,
    error: null,
    onRetry: () => undefined,
    filtered: false,
    onClearFilters: () => undefined,
  };

  it('groups by status with counts and links rows to the project', () => {
    m.get.mockResolvedValue({ data: [] });
    renderUi(<ProjectList projects={list} {...props} />);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Planned (1)', 'In progress (2)']);
    expect(screen.getByRole('link', { name: /Ada/ })).toHaveAttribute(
      'href',
      `/acme/projects/${list[1]!.id}`,
    );
    expect(screen.getByRole('link', { name: /Ada/ })).toHaveTextContent('Off track');
  });

  it('collapses a group and moves focus with the arrow keys', () => {
    m.get.mockResolvedValue({ data: [] });
    renderUi(<ProjectList projects={list} {...props} />);
    const zed = screen.getByRole('link', { name: /Zed/ });
    const ada = screen.getByRole('link', { name: /Ada/ });
    expect(ada).toHaveAttribute('tabindex', '0');
    expect(zed).toHaveAttribute('tabindex', '-1');
    ada.focus();
    fireEvent.keyDown(ada, { key: 'ArrowDown' });
    expect(screen.getByRole('link', { name: /Zed/ })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'In progress (2)' }));
    expect(screen.queryByRole('link', { name: /Zed/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'In progress (2)' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('shows a filtered empty state with a reset action', () => {
    const onClear = vi.fn();
    renderUi(<ProjectList projects={[]} {...props} filtered onClearFilters={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalled();
  });
});

describe('MilestonesPanel', () => {
  const milestones = [
    milestone({ id: '0190a1b2-c3d4-7e5f-8a9b-0000000000a1', name: 'Alpha', position: 1 }),
    milestone({ id: '0190a1b2-c3d4-7e5f-8a9b-0000000000a2', name: 'Beta', position: 2 }),
    milestone({ id: '0190a1b2-c3d4-7e5f-8a9b-0000000000a3', name: 'Gamma', position: 3 }),
  ];

  it('reorders with Alt+ArrowUp and ArrowDown on the handle (optimistic, announced)', async () => {
    await renderInShell(detail({ milestones }), <MilestonesPanel />);
    const names = () =>
      within(screen.getByRole('list', { name: 'Milestones in order' }))
        .getAllByRole('listitem')
        .map((li) => li.querySelector('[data-milestone-handle]')?.getAttribute('aria-label'));
    m.post.mockImplementation(() => new Promise(() => undefined)); // keep in flight
    const gamma = screen.getByRole('button', { name: 'Reorder milestone Gamma' });
    gamma.focus();
    fireEvent.keyDown(gamma, { key: 'ArrowUp', altKey: true });
    // The request is sent after the optimistic write (mutations run asynchronously).
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(
        expect.stringMatching(/milestones\/0190a1b2-c3d4-7e5f-8a9b-0000000000a3\/move$/),
        { afterId: milestones[0]!.id },
      ),
    );
    await waitFor(() =>
      expect(names()).toEqual([
        'Reorder milestone Alpha',
        'Reorder milestone Gamma',
        'Reorder milestone Beta',
      ]),
    );
    expect(screen.getByText('Gamma moved to position 2 of 3')).toBeInTheDocument();

    const alpha = screen.getByRole('button', { name: 'Reorder milestone Alpha' });
    fireEvent.keyDown(alpha, { key: 'ArrowDown' });
    await waitFor(() =>
      expect(m.post).toHaveBeenLastCalledWith(
        expect.stringMatching(/milestones\/0190a1b2-c3d4-7e5f-8a9b-0000000000a1\/move$/),
        { afterId: milestones[2]!.id },
      ),
    );
    // Moving the first item up is a no-op.
    m.post.mockClear();
    const first = screen.getAllByRole('button', { name: /^Reorder milestone/ })[0]!;
    fireEvent.keyDown(first, { key: 'ArrowUp' });
    expect(m.post).not.toHaveBeenCalled();
  });

  it('creates a milestone from the inline form', async () => {
    await renderInShell(detail(), <MilestonesPanel />);
    m.post.mockResolvedValueOnce({ data: milestone({ name: 'Launch' }) });
    fireEvent.change(screen.getByLabelText('New milestone name'), { target: { value: 'Launch' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(expect.stringMatching(/\/milestones$/), {
        name: 'Launch',
      }),
    );
    expect(await screen.findByRole('button', { name: 'Reorder milestone Launch' })).toBeVisible();
  });

  it('is read-only without edit rights', async () => {
    await renderInShell(
      detail({ milestones, permissions: { canUpdate: false, canDelete: false } }),
      <MilestonesPanel />,
    );
    expect(screen.queryByRole('button', { name: /^Reorder milestone/ })).toBeNull();
    expect(screen.queryByLabelText('New milestone name')).toBeNull();
  });
});

describe('ProjectRoadmap', () => {
  const alpha = milestone({
    id: '0190a1b2-c3d4-7e5f-8a9b-0000000000b1',
    name: 'Alpha',
    targetDate: '2026-10-20',
  });
  const later = milestone({ id: '0190a1b2-c3d4-7e5f-8a9b-0000000000b2', name: 'Later' });

  it('reschedules a milestone with the keyboard (optimistic) and lists unscheduled ones', async () => {
    await renderInShell(detail({ milestones: [alpha, later] }), <ProjectRoadmap />, '/roadmap');
    expect(screen.getByRole('button', { name: /^Target date of Later/ })).toBeInTheDocument();
    const marker = screen.getByRole('button', { name: /^Alpha, target date/ });
    expect(marker).toHaveAccessibleName('Alpha, target date Tuesday, October 20, 2026');
    m.patch.mockImplementation(() => new Promise(() => undefined));
    act(() => marker.focus());
    fireEvent.keyDown(marker, { key: ' ' });
    expect(marker).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(marker, { key: 'ArrowRight' });
    fireEvent.keyDown(marker, { key: 'ArrowRight', shiftKey: true });
    expect(screen.getByText(/Alpha: Wednesday, October 28, 2026/)).toBeInTheDocument();
    fireEvent.keyDown(marker, { key: 'Enter' });
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(
        expect.stringMatching(/milestones\/0190a1b2-c3d4-7e5f-8a9b-0000000000b1$/),
        { targetDate: '2026-10-28' },
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Alpha, target date/ })).toHaveAccessibleName(
        'Alpha, target date Wednesday, October 28, 2026',
      ),
    );
  });

  it('cancels a keyboard move with Escape', async () => {
    await renderInShell(detail({ milestones: [alpha] }), <ProjectRoadmap />, '/roadmap');
    const marker = screen.getByRole('button', { name: /^Alpha, target date/ });
    act(() => marker.focus());
    fireEvent.keyDown(marker, { key: 'Enter' });
    fireEvent.keyDown(marker, { key: 'ArrowLeft' });
    fireEvent.keyDown(marker, { key: 'Escape' });
    expect(m.patch).not.toHaveBeenCalled();
    expect(marker).toHaveAccessibleName('Alpha, target date Tuesday, October 20, 2026');
    expect(screen.getByText('Moving Alpha was cancelled')).toBeInTheDocument();
  });
});

describe('ProjectShell', () => {
  it('renders the header, tabs as links with aria-current, and a not-found state', async () => {
    await renderInShell(detail({ name: 'Apollo' }), <p>tab</p>, '/analytics');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Apollo');
    const nav = screen.getByRole('navigation', { name: 'Project sections' });
    expect(within(nav).getByRole('link', { name: 'Analytics' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Roadmap' })).toHaveAttribute(
      'href',
      `/acme/projects/${PROJECT_ID}/roadmap`,
    );
    cleanup();
    renderUi(<ProjectShell projectId="not-a-uuid">x</ProjectShell>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Project not found');
  });
});

describe('ProjectActivity', () => {
  const entry = (n: number, createdAt: string, extra: Partial<Activity>): Activity => ({
    id: `0190a1b2-c3d4-7e5f-8a9b-0000000a0${String(n).padStart(3, '0')}`,
    entityType: 'project',
    entityId: PROJECT_ID,
    entity: { title: 'Apollo', identifier: null, path: `/projects/${PROJECT_ID}` },
    action: 'updated',
    changes: {},
    actorType: 'user',
    actor: { id: USER_ID, name: 'Ada', avatarUrl: null },
    projectId: PROJECT_ID,
    teamId: null,
    createdAt,
    ...extra,
  });

  it('shows the shared timeline grouped by day with links to the items', async () => {
    const entries = [
      entry(1, '2026-10-05T09:00:00.000Z', { changes: { name: { from: 'Apo', to: 'Apollo' } } }),
      entry(2, '2026-10-05T08:00:00.000Z', {
        entityType: 'issue',
        entityId: '0190a1b2-c3d4-7e5f-8a9b-0000000000e1',
        entity: { title: 'Fix login', identifier: 'ENG-1', path: '/issue/ENG-1' },
        action: 'created',
      }),
      entry(3, '2026-10-03T10:00:00.000Z', {
        entityType: 'milestone',
        action: 'milestone_created',
        changes: { name: { from: null, to: 'Beta' } },
      }),
    ];
    await renderInShell(detail(), <ProjectActivity />, '/activity', (url, params) =>
      url.endsWith('/activity') &&
      params?.entityType === 'project' &&
      params.entityId === PROJECT_ID
        ? { data: entries, pageInfo: { nextCursor: null, hasMore: false } }
        : undefined,
    );
    expect(await screen.findByRole('heading', { level: 2, name: 'Activity' })).toBeVisible();
    const monday = await screen.findByRole('feed', { name: 'Monday, October 5, 2026' });
    expect(
      screen.getByRole('heading', { level: 3, name: 'Monday, October 5, 2026' }),
    ).toBeVisible();
    expect(within(monday).getAllByRole('article')).toHaveLength(2);
    expect(monday).toHaveTextContent('Ada renamed the project from “Apo” to “Apollo”');
    expect(within(monday).getByRole('link', { name: 'ENG-1 Fix login' })).toHaveAttribute(
      'href',
      '/acme/issue/ENG-1',
    );
    const saturday = screen.getByRole('feed', { name: 'Saturday, October 3, 2026' });
    expect(saturday).toHaveTextContent('Ada created the milestone Beta');
  });

  it('shows an empty state and a retry on errors', async () => {
    await renderInShell(detail(), <ProjectActivity />, '/activity', (url) =>
      url.endsWith('/activity') ? new Error('boom') : undefined,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the activity.');
    cleanup();
    await renderInShell(detail(), <ProjectActivity />, '/activity');
    expect(await screen.findByText('No activity yet')).toBeVisible();
  });
});

describe('ProjectCalendar', () => {
  const today = new Date().toISOString().slice(0, 10);

  it('places milestones on their target dates (undated ones are left out)', () => {
    const a = milestone({ name: 'A', targetDate: '2026-10-20' });
    const b = milestone({ name: 'B', targetDate: '2026-10-20' });
    const c = milestone({ name: 'C', targetDate: '2026-11-02' });
    const map = milestonesByDate([a, milestone({ name: 'Undated' }), b, c]);
    expect([...map.keys()]).toEqual(['2026-10-20', '2026-11-02']);
    expect(map.get('2026-10-20')!.map((x) => x.name)).toEqual(['A', 'B']);
  });

  it('loads the project issues from the calendar endpoint, with milestones on their dates', async () => {
    const issue = makeIssue({ n: 7, title: 'Ship it', dueDate: today });
    const beta = milestone({ name: 'Beta', targetDate: today });
    await renderInShell(
      detail({ milestones: [beta] }),
      <ProjectCalendar />,
      '/calendar',
      (url, params) =>
        url.endsWith('/calendar/issues') && params?.projectId === PROJECT_ID
          ? { data: [issue], truncated: false }
          : undefined,
    );
    expect(await screen.findByRole('link', { name: /^ENG-7 Ship it,/ })).toBeVisible();
    const calls = m.get.mock.calls.filter(([url]) => String(url).endsWith('/calendar/issues'));
    expect(calls.length).toBeGreaterThan(0);
    for (const [, params] of calls) {
      expect(params).toMatchObject({ projectId: PROJECT_ID });
      expect(params.from <= today && today <= params.to).toBe(true);
    }
    // The generic issue list is not used any more.
    expect(m.get.mock.calls.some(([url]) => /\/orgs\/[^/]+\/issues$/.test(String(url)))).toBe(
      false,
    );
    const cell = screen.getByRole('gridcell', { name: /Milestone: Beta/ });
    expect(within(cell).getByText('Beta')).toBeInTheDocument();
    expect(within(cell).getByRole('link', { name: /^ENG-7 Ship it,/ })).toBeInTheDocument();
  });
});

describe('ProjectUpdates comments', () => {
  const UPDATE_ID = '0190a1b2-c3d4-7e5f-8a9b-0000000000d1';
  const update = {
    id: UPDATE_ID,
    projectId: PROJECT_ID,
    health: 'at_risk' as const,
    body: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Vendor is late' }] }],
    },
    author: { id: USER_ID, name: 'Me', avatarUrl: null },
    edited: false,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
  };
  const comment = {
    id: '0190a1b2-c3d4-7e5f-8a9b-0000000000d2',
    target: { type: 'project_update', id: UPDATE_ID },
    parentId: null,
    author: { id: '0190a1b2-c3d4-7e5f-8a9b-0000000000d3', name: 'Ada', avatarUrl: null },
    body: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Can we help?' }] }],
    },
    bodyText: 'Can we help?',
    createdAt: '2026-10-01T11:00:00.000Z',
    updatedAt: '2026-10-01T11:00:00.000Z',
    editedAt: null,
    deletedAt: null,
    reactions: [],
    attachments: [],
    replies: [],
    replyCount: 0,
  };
  const routes: Routes = (url) => {
    if (url.endsWith(`/projects/${PROJECT_ID}/updates`))
      return { data: [update], pageInfo: { nextCursor: null, hasMore: false } };
    if (url.endsWith(`/project-updates/${UPDATE_ID}/comments`))
      return { data: [comment], pageInfo: { nextCursor: null, hasMore: false } };
    return undefined;
  };
  const updateArticle = () => screen.findByRole('article', { name: 'Me' });

  it('shows the update’s comment thread with a composer for people who may comment', async () => {
    await renderInShell(detail(), <ProjectUpdates />, '/updates', routes);
    const article = await updateArticle();
    const heading = await within(article).findByRole('heading', { level: 4, name: /Comments/ });
    expect(heading).toBeVisible();
    expect(await within(article).findByText('Can we help?')).toBeVisible();
    expect(within(article).getByRole('textbox', { name: 'Write a comment' })).toBeInTheDocument();
    expect(m.get).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`/project-updates/${UPDATE_ID}/comments$`)),
      expect.anything(),
      expect.anything(),
    );
  });

  it('archived projects keep comments read-only; viewers cannot comment', async () => {
    await renderInShell(
      detail({
        archivedAt: '2026-10-02T00:00:00.000Z',
        permissions: { canUpdate: false, canDelete: true },
      }),
      <ProjectUpdates />,
      '/updates',
      routes,
    );
    let article = await updateArticle();
    expect(await within(article).findByText('Can we help?')).toBeVisible();
    expect(
      within(article).getByText('This project is archived. Comments are read-only.'),
    ).toBeVisible();
    expect(within(article).queryByRole('textbox', { name: 'Write a comment' })).toBeNull();
    cleanup();

    m.role = 'viewer';
    await renderInShell(
      detail({ permissions: { canUpdate: false, canDelete: false } }),
      <ProjectUpdates />,
      '/updates',
      routes,
    );
    article = await updateArticle();
    expect(await within(article).findByText('Can we help?')).toBeVisible();
    expect(within(article).getByText(/read-only access/)).toBeVisible();
    expect(within(article).queryByRole('textbox', { name: 'Write a comment' })).toBeNull();
  });

  it('a guest comments only as an explicit project member', async () => {
    m.role = 'guest';
    await renderInShell(
      detail({ members: [{ id: USER_ID, name: 'Me', avatarUrl: null }] }),
      <ProjectUpdates />,
      '/updates',
      routes,
    );
    const article = await updateArticle();
    expect(
      await within(article).findByRole('textbox', { name: 'Write a comment' }),
    ).toBeInTheDocument();
  });
});
