import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { stubEditorLayout } from '@/components/editor/__tests__/dom';
import { detail, project as projectSummary } from '@/components/projects/__tests__/fixtures';
import { CommandProvider } from '@/lib/hooks/use-commands';
import { I18nProvider } from '@/lib/i18n/provider';
import { STATES, TEAM_A, TEAM_B, uuid } from './fixtures';

/**
 * Quick create (`c`) pre-fills the page's context: the team of a team page, the project (and a
 * linked team the viewer belongs to) of a project page.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const PROJECT = '0190a1b2-c3d4-7e5f-8a9b-0000000000f1';
const m = vi.hoisted(() => ({
  get: vi.fn(),
  api: vi.fn(),
  pathname: '/acme/projects',
}));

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
  api: m.api,
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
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

const { QuickCreateIssue, openQuickCreate, quickCreateRouteContext } =
  await import('../quick-create');
const { dataKeys } = await import('@/lib/api/org-data');
const { projectKeys } = await import('@/lib/api/projects');

const team = (t: typeof TEAM_A, myRole: 'lead' | 'member' | null) => ({
  ...t,
  description: null,
  icon: null,
  color: null,
  visibility: 'public' as const,
  archivedAt: null,
  createdAt: '',
  updatedAt: '',
  memberCount: 1,
  myRole,
  issueCounts: { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 },
});

beforeAll(() => {
  stubEditorLayout();
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
beforeEach(() => {
  vi.clearAllMocks();
  m.get.mockResolvedValue({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
  m.api.mockResolvedValue({ data: { id: uuid(500), identifier: 'DES-1' } });
});
afterEach(cleanup);

function renderQuickCreate(pathname: string, archived = false) {
  m.pathname = pathname;
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(
    [...dataKeys.teams(ORG), { includeArchived: false }],
    [team(TEAM_A, 'lead'), team(TEAM_B, 'member')],
  );
  qc.setQueryData(dataKeys.states(ORG, TEAM_A.id), STATES);
  qc.setQueryData(dataKeys.states(ORG, TEAM_B.id), STATES);
  qc.setQueryData(dataKeys.members(ORG), []);
  qc.setQueryData(dataKeys.labels(ORG), []);
  qc.setQueryData([...dataKeys.projects(ORG), 'options'], [projectSummary({ id: PROJECT })]);
  // The project page's shell has loaded the project; it belongs to the second team.
  qc.setQueryData(
    projectKeys.detail(ORG, PROJECT),
    detail({ teamIds: [TEAM_B.id], archivedAt: archived ? '2026-10-01T00:00:00.000Z' : null }),
  );
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <CommandProvider>
          <QuickCreateIssue />
        </CommandProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

const pressC = () => fireEvent.keyDown(window, { key: 'c' });
const dialog = () => screen.findByRole('dialog', { name: 'New issue' });

describe('quickCreateRouteContext', () => {
  it.each<[string, { teamKey: string | null; projectId: string | null }]>([
    ['/acme/team/ENG', { teamKey: 'ENG', projectId: null }],
    ['/acme/team/ENG/board', { teamKey: 'ENG', projectId: null }],
    [`/acme/projects/${PROJECT}`, { teamKey: null, projectId: PROJECT }],
    [`/acme/projects/${PROJECT}/calendar`, { teamKey: null, projectId: PROJECT }],
    [`/acme/projects/${PROJECT.toUpperCase()}/issues`, { teamKey: null, projectId: PROJECT }],
    ['/acme/projects', { teamKey: null, projectId: null }],
    ['/acme/projects/not-a-uuid', { teamKey: null, projectId: null }],
    ['/acme/projects/%E0%A4%A', { teamKey: null, projectId: null }],
    ['/acme/team/%E0%A4%A', { teamKey: null, projectId: null }],
    ['/acme/issue/ENG-1', { teamKey: null, projectId: null }],
    ['', { teamKey: null, projectId: null }],
  ])('%s', (path, expected) => {
    expect(quickCreateRouteContext(path)).toEqual(expected);
  });
});

describe('QuickCreateIssue on project pages', () => {
  it('pressing c pre-fills the project and a linked team I belong to', async () => {
    renderQuickCreate(`/acme/projects/${PROJECT}/board`);
    pressC();
    const d = await dialog();
    expect(d).toContainElement(screen.getByRole('button', { name: 'Project: Apollo' }));
    expect(screen.getByRole('button', { name: `Team: ${TEAM_B.name}` })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Issue title'), { target: { value: 'From the board' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create issue' }));
    await waitFor(() => expect(m.api).toHaveBeenCalled());
    const [, init] = m.api.mock.calls[0]!;
    expect(init.body).toMatchObject({
      title: 'From the board',
      projectId: PROJECT,
      teamId: TEAM_B.id,
    });
  });

  it('does not pre-fill an archived project', async () => {
    renderQuickCreate(`/acme/projects/${PROJECT}`, true);
    pressC();
    await dialog();
    expect(screen.getByRole('button', { name: 'Project: No project' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Team: ${TEAM_A.name}` })).toBeInTheDocument();
  });

  it('explicit defaults win over the page (no project, another team)', async () => {
    renderQuickCreate(`/acme/projects/${PROJECT}`);
    act(() => openQuickCreate({ projectId: null, teamId: TEAM_A.id }));
    await dialog();
    expect(screen.getByRole('button', { name: 'Project: No project' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Team: ${TEAM_A.name}` })).toBeInTheDocument();
  });

  it('team pages keep pre-filling their team and no project', async () => {
    renderQuickCreate('/acme/team/DES/active');
    pressC();
    await dialog();
    expect(screen.getByRole('button', { name: `Team: ${TEAM_B.name}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Project: No project' })).toBeInTheDocument();
  });
});
