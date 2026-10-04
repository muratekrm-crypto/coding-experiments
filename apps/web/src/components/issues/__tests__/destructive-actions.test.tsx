import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import type { IssueSummary } from '@/lib/api/issues';
import { I18nProvider } from '@/lib/i18n/provider';
import { makeIssue, STATES, STATES_B, TEAM_A, TEAM_B } from './fixtures';

/**
 * Destructive issue actions (bug hunt round 5): bulk archive (undo toast, confirmation for
 * large selections, hidden for viewers), the delete dialog text, and "Move to team…" from the
 * actions menu asking for the same confirmation as the issue page.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const ME = '00000000-0000-4000-8000-000000000777';
const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  role: 'member' as string,
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  return {
    useOrgId: () => '00000000-0000-4000-8000-000000000001',
    useOrg: () => ({
      org: { organizationId: '00000000-0000-4000-8000-000000000001', slug: 'acme', role: m.role },
      can: (action: never, resource: never) =>
        can(
          { userId: '00000000-0000-4000-8000-000000000777', role: m.role as never },
          action,
          resource,
        ).allowed,
    }),
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => {
  const value = { user: { id: '00000000-0000-4000-8000-000000000777', name: 'Me' } };
  return { useAuth: () => value };
});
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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/team/ENG',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { IssueActionsProvider, IssueActionsMenu } = await import('../actions/issue-actions');
const { BulkActionBar } = await import('../list/bulk-action-bar');
const { dataKeys } = await import('@/lib/api/org-data');

const teamOf = (ref: typeof TEAM_A, myRole: 'member' | null) => ({
  ...ref,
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
  m.role = 'member';
  m.get.mockResolvedValue({ data: [], pageInfo: { nextCursor: null, hasMore: false } });
});
afterEach(cleanup);

function renderWith(ui: ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(
    [...dataKeys.teams(ORG), { includeArchived: false }],
    [teamOf(TEAM_A, 'member'), teamOf(TEAM_B, 'member')],
  );
  qc.setQueryData(dataKeys.states(ORG, TEAM_A.id), STATES);
  qc.setQueryData(dataKeys.states(ORG, TEAM_B.id), STATES_B);
  qc.setQueryData(dataKeys.members(ORG), [
    { userId: ME, name: 'Me', email: null, avatarUrl: null, role: 'member', joinedAt: '' },
  ]);
  qc.setQueryData(dataKeys.labels(ORG), []);
  qc.setQueryData([...dataKeys.projects(ORG), 'options'], []);
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <IssueActionsProvider>{ui}</IssueActionsProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return qc;
}

const issuesOf = (count: number, from = 1) =>
  Array.from({ length: count }, (_, i) => makeIssue({ n: from + i, title: `Issue ${from + i}` }));

function renderBar(issues: IssueSummary[]) {
  return renderWith(
    <BulkActionBar
      issues={issues}
      total={issues.length}
      onSelectAll={() => undefined}
      onClear={() => undefined}
    />,
  );
}

/** The `action` of the last toast with this message (sonner's undo button). */
function toastAction(message: string) {
  const call = [...m.toast.success.mock.calls].reverse().find((c) => c[0] === message);
  return (call?.[1] as { action?: { label: string; onClick: () => void } } | undefined)?.action;
}

describe('bulk archive', { timeout: 30_000 }, () => {
  it('archives up to 10 issues at once without asking; the toast undoes exactly those', async () => {
    const user = userEvent.setup();
    const issues = issuesOf(3);
    m.post.mockImplementation(async (_path: string, body: { issueIds: string[] }) => ({
      updated: body.issueIds.slice(0, 2),
      failed: [],
    }));
    renderBar(issues);
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/bulk`, {
        issueIds: issues.map((i) => i.id),
        patch: { archive: true },
      }),
    );
    await waitFor(() => expect(toastAction('2 issues archived')).toBeDefined());
    const undo = toastAction('2 issues archived')!;
    expect(undo.label).toBe('Undo');

    await act(async () => undo.onClick());
    await waitFor(() =>
      expect(m.post).toHaveBeenLastCalledWith(`/api/v1/orgs/${ORG}/issues/bulk`, {
        issueIds: [issues[0]!.id, issues[1]!.id],
        patch: { archive: false },
      }),
    );
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith('2 issues restored'));
  });

  it('asks before archiving more than 10 issues; cancel sends nothing', async () => {
    const user = userEvent.setup();
    const issues = issuesOf(37, 100);
    m.post.mockImplementation(async (_path: string, body: { issueIds: string[] }) => ({
      updated: body.issueIds,
      failed: [],
    }));
    renderBar(issues);
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    const dialog = await screen.findByRole('dialog', { name: 'Archive 37 issues?' });
    expect(dialog).toHaveTextContent('You can restore them at any time');
    expect(dialog).not.toHaveTextContent('cannot be undone');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.post).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Archive 37 issues?' })).getByRole(
        'button',
        { name: 'Archive 37 issues' },
      ),
    );
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/bulk`, {
        issueIds: issues.map((i) => i.id),
        patch: { archive: true },
      }),
    );
    await waitFor(() => expect(toastAction('37 issues archived')).toBeDefined());
  });

  it('a partial failure still offers to undo the part that was archived', async () => {
    const user = userEvent.setup();
    const issues = issuesOf(2, 200);
    m.post.mockResolvedValueOnce({
      updated: [issues[0]!.id],
      failed: [{ id: issues[1]!.id, code: 'forbidden' }],
    });
    renderBar(issues);
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(m.toast.warning).toHaveBeenCalled());
    const [message, data] = m.toast.warning.mock.calls[0]!;
    expect(message).toBe('1 updated, 1 could not be updated');
    m.post.mockResolvedValueOnce({ updated: [issues[0]!.id], failed: [] });
    await act(async () => (data as { action: { onClick: () => void } }).action.onClick());
    await waitFor(() =>
      expect(m.post).toHaveBeenLastCalledWith(`/api/v1/orgs/${ORG}/issues/bulk`, {
        issueIds: [issues[0]!.id],
        patch: { archive: false },
      }),
    );
  });

  it('viewers see the selection but no bulk write actions', () => {
    m.role = 'viewer';
    renderBar(issuesOf(2, 300));
    const toolbar = screen.getByRole('toolbar', { name: 'Bulk actions' });
    expect(toolbar).toHaveTextContent('2 issues selected');
    for (const name of ['Archive', 'Status', 'Assignee', 'Priority', 'Labels', 'Project'])
      expect(within(toolbar).queryByRole('button', { name })).toBeNull();
    expect(within(toolbar).getByRole('button', { name: 'Clear selection' })).toBeInTheDocument();
  });

  it('members see the bulk write actions', () => {
    renderBar(issuesOf(2, 400));
    const toolbar = screen.getByRole('toolbar', { name: 'Bulk actions' });
    for (const name of ['Archive', 'Status', 'Assignee', 'Priority', 'Labels', 'Project'])
      expect(within(toolbar).getByRole('button', { name })).toBeInTheDocument();
  });
});

describe('issue actions menu', { timeout: 30_000 }, () => {
  const issue = makeIssue({
    n: 1,
    title: 'First',
    creator: { id: ME, name: 'Me', avatarUrl: null },
  });

  async function openMenu(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Issue actions: ENG-1' }));
  }

  it('the delete dialog says sub-issues are kept as top-level issues; cancel deletes nothing', async () => {
    const user = userEvent.setup();
    renderWith(<IssueActionsMenu issue={issue} tabIndex={0} />);
    await openMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete ENG-1?' });
    expect(dialog).toHaveTextContent('Sub-issues are kept and become top-level issues.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.del).not.toHaveBeenCalled();
  });

  it('"Move to team…" asks for the same confirmation as the issue page before moving', async () => {
    const user = userEvent.setup();
    m.patch.mockResolvedValue({
      data: { ...issue, identifier: 'DES-9', team: TEAM_B, version: 2 },
    });
    renderWith(<IssueActionsMenu issue={issue} tabIndex={0} />);

    await openMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: 'Move to team…' }));
    const picker = await screen.findByRole('dialog', { name: 'Move to team…' });
    await user.click(within(picker).getByRole('option', { name: /Design/ }));
    const confirm = await screen.findByRole('dialog', { name: 'Move ENG-1 to Design?' });
    expect(confirm).toHaveTextContent('gets a new identifier in Design');
    expect(confirm).toHaveTextContent('labels that only exist in the current team are removed');
    expect(m.patch).not.toHaveBeenCalled();
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.patch).not.toHaveBeenCalled();

    await openMenu(user);
    await user.click(await screen.findByRole('menuitem', { name: 'Move to team…' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Move to team…' })).getByRole('option', {
        name: /Design/,
      }),
    );
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Move ENG-1 to Design?' })).getByRole(
        'button',
        { name: 'Move issue' },
      ),
    );
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}`, {
        teamId: TEAM_B.id,
        version: issue.version,
      }),
    );
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith('DES-9 moved to Design'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
