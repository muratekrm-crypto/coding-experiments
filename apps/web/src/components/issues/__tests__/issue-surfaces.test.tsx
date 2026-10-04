import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import { makeIssue, STATES, summary, TEAM_A, uuid } from './fixtures';

/**
 * Component tests for the list (keyboard navigation, selection, bulk bar, shortcuts) and the
 * board (keyboard movement → POST …/move). Network and org context are mocked; the
 * virtualizer is replaced by a non-virtual stand-in (jsdom has no layout).
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const ME = '00000000-0000-4000-8000-000000000777';
const m = vi.hoisted(() => {
  const push = vi.fn();
  return {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    push,
    router: { push, replace: () => undefined },
  };
});

vi.mock('@/lib/org/org-provider', () => {
  // Stable identities, like the real (memoized) provider.
  const value = {
    org: {
      organizationId: '00000000-0000-4000-8000-000000000001',
      slug: 'acme',
      role: 'owner',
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
  http: { get: m.get, post: m.post, patch: m.patch, delete: vi.fn() },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => m.router,
  usePathname: () => '/acme/team/ENG',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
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
      measureElement: () => undefined,
    };
  },
}));

const { IssueList } = await import('../list/issue-list');
const { IssueActionsProvider } = await import('../actions/issue-actions');
const { Board } = await import('../board/board');
const { dataKeys } = await import('@/lib/api/org-data');
const { applyPendingOps, usePendingOps } = await import('@/lib/api/issues');

/** The board as pages render it: issues with pending optimistic ops applied. */
function LiveBoard({
  issues: list,
  ...props
}: Omit<Parameters<typeof Board>[0], 'issues'> & {
  issues: Parameters<typeof Board>[0]['issues'];
}) {
  const ops = usePendingOps();
  return <Board {...props} issues={applyPendingOps(list, ops)} />;
}

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  // rAF-based focus helpers: run synchronously in tests.
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const team = {
  ...TEAM_A,
  description: null,
  icon: null,
  color: null,
  visibility: 'public' as const,
  archivedAt: null,
  createdAt: '',
  updatedAt: '',
  memberCount: 1,
  myRole: 'lead' as const,
  issueCounts: { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 },
};

function renderWith(ui: ReactNode, options: { presetStates?: boolean } = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData([...dataKeys.teams(ORG), { includeArchived: false }], [team]);
  if (options.presetStates !== false) qc.setQueryData(dataKeys.states(ORG, TEAM_A.id), STATES);
  qc.setQueryData(dataKeys.members(ORG), [
    { userId: ME, name: 'Me', email: null, avatarUrl: null, role: 'owner', joinedAt: '' },
  ]);
  qc.setQueryData(dataKeys.labels(ORG), []);
  qc.setQueryData([...dataKeys.projects(ORG), 'options'], []);
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <I18nProvider initialLocale="en">
          <IssueActionsProvider>{ui}</IssueActionsProvider>
        </I18nProvider>
      </QueryClientProvider>,
    ),
  };
}

const issues = [
  makeIssue({ n: 1, title: 'First', priority: 1 }),
  makeIssue({ n: 2, title: 'Second', priority: 2 }),
  makeIssue({ n: 3, title: 'Third', priority: 3 }),
  makeIssue({ n: 4, title: 'Fourth', priority: 4 }),
];

const listProps = {
  issues,
  groupBy: 'none' as const,
  sort: 'priority' as const,
  order: 'asc' as const,
  columns: ['identifier', 'title', 'state', 'priority', 'assignee'] as const,
};
const activeLink = () =>
  document.activeElement?.closest('[data-row-key]')?.querySelector('[data-row-link]');

describe('IssueList keyboard navigation and selection', () => {
  it('has one tab stop, J/K and arrows move focus between rows', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} />);
    const focusable = [...document.querySelectorAll('[role="list"] [tabindex="0"]')];
    expect(focusable).toEqual([screen.getByRole('link', { name: /First/ })]);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /First/ }));
    await user.keyboard('j');
    expect(activeLink()).toHaveTextContent('Second');
    await user.keyboard('{ArrowDown}');
    expect(activeLink()).toHaveTextContent('Third');
    await user.keyboard('k');
    expect(activeLink()).toHaveTextContent('Second');
    await user.keyboard('{End}');
    expect(activeLink()).toHaveTextContent('Fourth');
    await user.keyboard('{Home}');
    expect(activeLink()).toHaveTextContent('First');
  });

  it('Enter opens the focused issue (a real link)', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} />);
    await user.tab();
    expect(document.activeElement).toHaveAttribute('href', '/acme/issue/ENG-1');
  });

  it('X toggles selection, Shift+J extends it, the bulk bar shows the count; Escape clears', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} />);
    await user.tab();
    await user.keyboard('x');
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent(
      '1 issue selected',
    );
    await user.keyboard('{Shift>}j{/Shift}');
    expect(screen.getByRole('toolbar')).toHaveTextContent('2 issues selected');
    expect(screen.getByRole('checkbox', { name: 'Select ENG-2' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('shift-click on checkboxes selects a range', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} />);
    await user.click(screen.getByRole('checkbox', { name: 'Select ENG-1' }));
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('checkbox', { name: 'Select ENG-3' }));
    await user.keyboard('{/Shift}');
    expect(screen.getByRole('toolbar')).toHaveTextContent('3 issues selected');
    expect(screen.getByRole('checkbox', { name: 'Select ENG-4' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('P opens the priority picker for the selection and applies it through the bulk API', async () => {
    const user = userEvent.setup();
    m.post.mockResolvedValue({ updated: [issues[0]!.id, issues[1]!.id], failed: [] });
    renderWith(<IssueList {...listProps} />);
    await user.tab();
    await user.keyboard('x{Shift>}j{/Shift}p');
    const dialog = await screen.findByRole('dialog', { name: 'Set priority…' });
    expect(within(dialog).getByRole('combobox')).toHaveFocus();
    await act(async () => {
      await user.keyboard('2');
    });
    expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/bulk`, {
      issueIds: [issues[0]!.id, issues[1]!.id],
      patch: { priority: 2 },
    });
    expect(await screen.findByText('Updated 2 issues')).toBeInTheDocument();
  });

  it('S on the focused issue (no selection) opens the status picker for it', async () => {
    const user = userEvent.setup();
    m.patch.mockResolvedValue({ data: { ...issues[0]!, state: summary(STATES[2]!), version: 2 } });
    renderWith(<IssueList {...listProps} />);
    await user.tab();
    await user.keyboard('s');
    const dialog = await screen.findByRole('dialog', { name: 'Change status…' });
    expect(dialog).toHaveTextContent('ENG-1 First');
    await act(async () => {
      await user.click(within(dialog).getByRole('option', { name: /In Progress/ }));
    });
    expect(m.patch).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issues[0]!.id}`, {
      stateId: STATES[2]!.id,
      version: 1,
    });
  });

  it('renders grouped headers with counts and collapses groups', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} groupBy="priority" />);
    const urgent = screen.getByRole('button', { name: /^Urgent/ });
    expect(urgent).toHaveAttribute('aria-expanded', 'true');
    await user.click(urgent);
    expect(urgent).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: /First/ })).not.toBeInTheDocument();
  });

  it('J starts on the first issue (group headers are skipped; they are reached with Tab)', async () => {
    const user = userEvent.setup();
    renderWith(<IssueList {...listProps} groupBy="priority" />);
    await user.keyboard('j');
    expect(activeLink()).toHaveTextContent('First');
    await user.keyboard('j');
    expect(activeLink()).toHaveTextContent('Second');
    await user.keyboard('x');
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' })).toHaveTextContent(
      '1 issue selected',
    );
  });

  it('shows the empty state', () => {
    renderWith(<IssueList {...listProps} issues={[]} />);
    expect(screen.getByRole('heading', { name: 'No issues' })).toBeInTheDocument();
  });
});

describe('Board keyboard movement', () => {
  const boardIssues = [
    makeIssue({ n: 11, title: 'Alpha', state: summary(STATES[1]!), sortOrder: 1 }),
    makeIssue({ n: 12, title: 'Beta', state: summary(STATES[1]!), sortOrder: 2 }),
    makeIssue({ n: 13, title: 'Gamma', state: summary(STATES[2]!), sortOrder: 1 }),
  ];

  it('Space picks up, arrows move, Space drops → POST …/move with an anchor', async () => {
    let resolve!: (v: unknown) => void;
    m.post.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWith(
      <LiveBoard issues={boardIssues} teamId={TEAM_A.id} properties={['identifier', 'priority']} />,
    );
    const card = screen.getByRole('button', { name: /ENG-11: Alpha/ });
    expect(card).toHaveAttribute('tabindex', '0');
    card.focus();
    fireEvent.keyDown(card, { key: ' ' });
    expect(screen.getByText(/Picked up ENG-11\. Todo, position 1 of 2/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'ArrowRight' });
    expect(screen.getByText(/ENG-11 is over In Progress, position 1 of 2/)).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'ArrowDown' });
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: ' ' });
    });
    expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${boardIssues[0]!.id}/move`, {
      stateId: STATES[2]!.id,
      beforeIssueId: boardIssues[2]!.id,
    });
    expect(screen.getByText(/ENG-11 dropped in In Progress, position 2 of 2/)).toBeInTheDocument();
    // Optimistic: while the request is in flight the card is already in the target column.
    const column = screen.getByRole('button', { name: /ENG-11/ }).closest('section[aria-label]');
    expect(column).toHaveAttribute('aria-label', expect.stringContaining('In Progress'));
    await act(async () => {
      resolve({
        data: { ...boardIssues[0]!, state: summary(STATES[2]!), version: 2, sortOrder: 2 },
      });
    });
  });

  it('Escape cancels without a request; arrows move focus between cards', () => {
    renderWith(<Board issues={boardIssues} teamId={TEAM_A.id} properties={['identifier']} />);
    const card = screen.getByRole('button', { name: /ENG-11/ });
    card.focus();
    fireEvent.keyDown(card, { key: 'Enter' });
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'Escape' });
    expect(m.post).not.toHaveBeenCalled();
    expect(screen.getByText('Moving ENG-11 was cancelled.')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /ENG-11/ }).closest('section[aria-label]'),
    ).toHaveAttribute('aria-label', expect.stringContaining('Todo'));
    // Not picked up: arrows move focus (roving tabindex).
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /ENG-12/ }));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /ENG-13/ }));
    // O opens the focused issue.
    fireEvent.keyDown(document.activeElement!, { key: 'o' });
    expect(m.push).toHaveBeenCalledWith('/acme/issue/ENG-13');
  });

  it('cross-team boards (status-type columns) resolve the target state once states load', async () => {
    // Regression: the memoized key handler used to keep the first render's (empty) states.
    const qcStates = STATES;
    m.get.mockImplementation(async (path: string) => {
      await new Promise((r) => setTimeout(r, 10));
      if (path.endsWith('/states')) return { data: qcStates };
      return { data: [] };
    });
    let resolve!: (v: unknown) => void;
    m.post.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWith(<LiveBoard issues={boardIssues} properties={['identifier']} />, {
      presetStates: false,
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    const card = screen.getByRole('button', { name: /ENG-11/ });
    card.focus();
    fireEvent.keyDown(card, { key: ' ' });
    fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'ArrowRight' });
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('button', { name: /ENG-11/ }), { key: 'Enter' });
    });
    expect(m.post).toHaveBeenCalledWith(
      `/api/v1/orgs/${ORG}/issues/${boardIssues[0]!.id}/move`,
      expect.objectContaining({ stateId: STATES[2]!.id }),
    );
    await act(async () => resolve({ data: { ...boardIssues[0]!, version: 2 } }));
  });

  it('shows column counts and an add button per column', () => {
    renderWith(<Board issues={boardIssues} teamId={TEAM_A.id} properties={[]} />);
    expect(screen.getByRole('region', { name: 'Todo, 2 issues' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New issue in In Progress' })).toBeInTheDocument();
    expect(uuid(1)).toBeTruthy();
  });
});
