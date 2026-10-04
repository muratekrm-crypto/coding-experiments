import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RichTextDoc } from '@nexus/shared';
import type * as ClientModule from '@/lib/api/client';
import type * as EditorModule from '@/components/editor';
import type { Issue } from '@/lib/api/issues';
import { I18nProvider } from '@/lib/i18n/provider';
import { makeIssue, STATES, TEAM_A, uuid } from '@/components/issues/__tests__/fixtures';

/** Issue page with the API mocked by path. */

const ORG = '00000000-0000-4000-8000-0000000000aa';
const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  role: 'member' as string,
  replace: vi.fn(),
  /** Realtime subscriptions by room (team rooms via useRealtime, the issue room via the hook). */
  rooms: new Map<string, Set<(event: unknown) => void>>(),
  revoked: new Map<string, Set<() => void>>(),
}));

/** Deliver a realtime event to every current subscriber of `room`. */
function emit(room: string, event: Record<string, unknown>) {
  for (const handler of [...(m.rooms.get(room) ?? [])])
    handler({ id: 'e1', orgId: ORG, ts: '2026-10-04T10:00:00.000Z', ...event });
}

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  return {
    useOrgId: () => '00000000-0000-4000-8000-0000000000aa',
    useOrg: () => ({
      org: {
        organizationId: '00000000-0000-4000-8000-0000000000aa',
        slug: 'acme',
        role: m.role,
        name: 'Acme',
      },
      can: (action: never, resource: never) =>
        can(
          { userId: '00000000-0000-4000-8000-000000000001', role: m.role as never },
          action,
          resource,
        ).allowed,
    }),
    orgKeys: { all: (o: string) => ['org', o], members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/auth/auth-provider', () => {
  const value = {
    user: { id: '00000000-0000-4000-8000-000000000001', name: 'Me', avatarUrl: null },
  };
  return { useAuth: () => value };
});
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: m.patch, put: m.put, delete: m.del },
}));
vi.mock('@/lib/realtime/provider', async () => {
  const { useEffect, useRef } = await import('react');
  const subscribe = (room: string, handler: (event: unknown) => void) => {
    const set = m.rooms.get(room) ?? new Set();
    set.add(handler);
    m.rooms.set(room, set);
    return () => void set.delete(handler);
  };
  const client = { subscribe };
  return {
    useRealtime: () => client,
    useRealtimeRoom: (room: string | null, handler: (event: unknown) => void) => {
      const latest = useRef(handler);
      useEffect(() => {
        latest.current = handler;
      });
      useEffect(() => (room ? subscribe(room, (e) => latest.current(e)) : undefined), [room]);
    },
    useRoomRevoked: (room: string | null, onRevoked: () => void) => {
      const latest = useRef(onRevoked);
      useEffect(() => {
        latest.current = onRevoked;
      });
      useEffect(() => {
        if (!room) return;
        const set = m.revoked.get(room) ?? new Set();
        const call = () => latest.current();
        set.add(call);
        m.revoked.set(room, set);
        return () => void set.delete(call);
      }, [room]);
    },
    useInvalidateOn: () => undefined,
  };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: m.replace }),
  usePathname: () => '/acme/issue/ENG-1',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), message: vi.fn(), warning: vi.fn() },
}));
vi.mock('@/components/editor', async (importOriginal) => {
  const actual = await importOriginal<typeof EditorModule>();
  const FakeEditor = forwardRef(function FakeEditor(
    props: { ariaLabel?: string; value?: RichTextDoc | null },
    ref: Ref<unknown>,
  ) {
    const [text] = useState('');
    const latest = useRef(text);
    useImperativeHandle(ref, () => ({
      focus: () => undefined,
      clear: () => undefined,
      getJSON: () => ({ type: 'doc', content: [] }),
      isEmpty: () => !latest.current,
    }));
    return <textarea aria-label={props.ariaLabel} readOnly value={text} />;
  });
  return { ...actual, RichTextEditor: FakeEditor };
});

const { IssuePage } = await import('../issue-page');
const { ApiError } = await import('@/lib/api/client');

const team = {
  ...TEAM_A,
  description: null,
  icon: null,
  color: null,
  visibility: 'public',
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  memberCount: 3,
  myRole: 'member',
  issueCounts: {},
};

function detail(overrides: Partial<Issue> = {}): Issue {
  return {
    ...makeIssue({ n: 1, title: 'Fix the login page' }),
    description: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Steps…' }] }],
    },
    recurrence: null,
    relations: [],
    watcherCount: 1,
    isWatching: false,
    ...overrides,
  } as Issue;
}

const empty = { data: [], pageInfo: { nextCursor: null, hasMore: false } };

function routeGet(issue: Issue | Error) {
  m.get.mockImplementation((path: string) => {
    if (path.endsWith('/issues/ENG-1'))
      return issue instanceof Error ? Promise.reject(issue) : Promise.resolve({ data: issue });
    if (path.endsWith('/teams')) return Promise.resolve({ data: [team] });
    if (path.includes('/states')) return Promise.resolve({ data: STATES });
    if (path.endsWith('/watchers'))
      return Promise.resolve({ data: [{ id: uuid(5), name: 'Ada', avatarUrl: null }] });
    return Promise.resolve(empty);
  });
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <IssuePage identifier="ENG-1" />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
beforeEach(() => {
  vi.clearAllMocks();
  m.role = 'member';
  m.rooms.clear();
  m.revoked.clear();
  localStorage.clear();
});
afterEach(cleanup);

// The full page renders many sections: generous timeout for loaded CI machines.
describe('IssuePage', { timeout: 30_000 }, () => {
  it('shows "not found" for unknown or inaccessible identifiers', async () => {
    routeGet(new ApiError(404, 'not_found', 'Issue not found'));
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Issue not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to my issues' })).toHaveAttribute(
      'href',
      '/acme/my-issues',
    );
  });

  it('opened through a former identifier, the address bar shows the current one', async () => {
    routeGet(detail({ identifier: 'CORE-7' }));
    renderPage(); // route: ENG-1 (the team was renamed / the issue moved)
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    await waitFor(() => expect(m.replace).toHaveBeenCalledWith('/acme/issue/CORE-7'));
  });

  it('renders the issue: one h1, breadcrumbs, labelled properties, sections', async () => {
    routeGet(detail());
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fix the login page' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByRole('link', { name: 'Engineering' })).toHaveAttribute(
      'href',
      '/acme/team/ENG',
    );
    expect(within(crumbs).getByText('ENG-1')).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('button', { name: 'Status: Todo' })).toBeEnabled();
    for (const name of [
      /^Priority:/,
      /^Assignee:/,
      /^Labels:/,
      /^Project:/,
      /^Estimate:/,
      /^Due date:/,
      'Start date: No start date',
      'Repeat: Does not repeat',
      /^Team:/,
      /^Parent issue:/,
    ])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    for (const heading of ['Description', 'Sub-issues', 'Relations', 'Attachments', 'Activity'])
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Watch this issue (1 watcher)' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('textbox', { name: 'Write a comment' })).toBeInTheDocument();
  });

  it('title: Enter saves through the versioned PATCH, Escape restores', async () => {
    const issue = detail();
    routeGet(issue);
    m.patch.mockResolvedValue({ data: { ...issue, title: 'Renamed', version: 2 } });
    renderPage();
    const title = await screen.findByRole('textbox', { name: 'Issue title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Temporary');
    await userEvent.keyboard('{Escape}');
    expect(title).toHaveValue('Fix the login page');
    expect(m.patch).not.toHaveBeenCalled();
    await userEvent.clear(title);
    await userEvent.type(title, 'Renamed{Enter}');
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}`, {
        title: 'Renamed',
        version: 1,
      }),
    );
  });

  it('keyboard shortcut S opens the status picker', async () => {
    routeGet(detail());
    renderPage();
    await screen.findByRole('heading', { level: 1 });
    await userEvent.click(document.body);
    await userEvent.keyboard('s');
    expect(await screen.findByRole('dialog', { name: 'Change status…' })).toBeInTheDocument();
  });

  it('archived issues are read-only with a restore action', async () => {
    const issue = detail({ archivedAt: '2026-03-01T00:00:00.000Z' });
    routeGet(issue);
    m.post.mockResolvedValue({ data: { ...issue, archivedAt: null, version: 2 } });
    renderPage();
    expect(await screen.findByText('This issue is archived')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fix the login page' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Issue title' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Status: Todo' })).toBeDisabled();
    expect(screen.queryByRole('textbox', { name: 'Write a comment' })).toBeNull();
    expect(screen.getByText(/Comments are read-only/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restore issue' }));
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}/restore`),
    );
  });

  it('viewers see everything read-only', async () => {
    m.role = 'viewer';
    routeGet(detail());
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fix the login page' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Issue title' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Status: Todo' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Add sub-issue' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add relation' })).toBeNull();
    expect(screen.getByText(/read-only access/)).toBeInTheDocument();
  });

  it('watch toggle is optimistic and uses PUT …/watchers/me', async () => {
    const issue = detail();
    routeGet(issue);
    m.put.mockResolvedValue({ data: { isWatching: true, watcherCount: 2 } });
    renderPage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Watch this issue (1 watcher)' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Watch this issue (2 watchers)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(m.put).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}/watchers/me`);
  });
});

/** Records whether `text` was ever rendered (also transiently) while the observer runs. */
function watchForText(text: string) {
  let seen = false;
  const observer = new MutationObserver((records) => {
    for (const r of records)
      for (const node of r.addedNodes) if (node.textContent?.includes(text)) seen = true;
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    return seen;
  };
}

describe('IssuePage: deleted by someone else', { timeout: 30_000 }, () => {
  const OTHER = '00000000-0000-4000-8000-000000000099';
  const deletedEvent = (issue: Issue) => ({
    type: 'issue.deleted',
    actorId: OTHER,
    data: { issue: { id: issue.id, identifier: issue.identifier, teamId: TEAM_A.id } },
  });

  it('team-room event first (caches already cleared) → "This issue was deleted."', async () => {
    const issue = detail();
    routeGet(issue);
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    const flashed = watchForText('does not exist');
    routeGet(new ApiError(404, 'not_found', 'Issue not found'));
    act(() => emit(`team:${TEAM_A.id}`, deletedEvent(issue)));
    expect(await screen.findByText('This issue was deleted.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Issue not found' })).toBeInTheDocument();
    // The issue-room echo arriving afterwards changes nothing.
    act(() => emit(`issue:${issue.id}`, deletedEvent(issue)));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByText('This issue was deleted.')).toBeInTheDocument();
    expect(flashed()).toBe(false);
    expect(m.replace).not.toHaveBeenCalled();
  });

  it('issue-room event → "This issue was deleted." (also before any refetch)', async () => {
    const issue = detail();
    routeGet(issue);
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    act(() => emit(`issue:${issue.id}`, deletedEvent(issue)));
    expect(await screen.findByText('This issue was deleted.')).toBeInTheDocument();
    expect(screen.queryByText(/does not exist/)).toBeNull();
  });

  it('losing access (room revoked) drops the copy on screen: the refetch answers 404', async () => {
    const issue = detail();
    routeGet(issue);
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    routeGet(new ApiError(404, 'not_found', 'Issue not found'));
    act(() => m.revoked.get(`issue:${issue.id}`)?.forEach((f) => f()));
    expect(await screen.findByText(/does not exist/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Fix the login page' })).toBeNull();
    expect(screen.queryByText('This issue was deleted.')).toBeNull();
  });

  it('an unrelated deletion in the team does not affect the page', async () => {
    const issue = detail();
    routeGet(issue);
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    const other = { ...issue, id: uuid(77), identifier: 'ENG-77' };
    act(() => emit(`team:${TEAM_A.id}`, deletedEvent(other)));
    await new Promise((r) => setTimeout(r, 50));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Fix the login page' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('This issue was deleted.')).toBeNull();
  });
});

describe('IssuePage: deleting or moving the issue being viewed', { timeout: 30_000 }, () => {
  const MY_ID = '00000000-0000-4000-8000-000000000001';
  const mine = () => detail({ creator: { id: MY_ID, name: 'Me', avatarUrl: null } });

  async function confirmDelete() {
    await userEvent.click(screen.getByRole('button', { name: 'Issue actions: ENG-1' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete ENG-1?' });
    expect(dialog).toHaveTextContent('Sub-issues are kept and become top-level issues.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete issue' }));
  }

  it('goes back to the team issue list with a toast, without a "not found" flash', async () => {
    const { toast } = await import('@/components/ui/toast');
    const issue = mine();
    routeGet(issue);
    // Once deleted, the API answers 404 for the issue (the page must not show it).
    m.del.mockImplementation(async () => {
      routeGet(new ApiError(404, 'not_found', 'Issue not found'));
      // The deleter receives the realtime echo too (here even before the HTTP answer).
      act(() =>
        emit(`team:${TEAM_A.id}`, {
          type: 'issue.deleted',
          actorId: MY_ID,
          data: { issue: { id: issue.id, identifier: 'ENG-1', teamId: TEAM_A.id } },
        }),
      );
    });
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });
    const flashed = watchForText('Issue not found');

    await confirmDelete();
    await waitFor(() =>
      expect(m.del).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}`),
    );
    await waitFor(() => expect(m.replace).toHaveBeenCalledWith('/acme/team/ENG'));
    expect(toast.success).toHaveBeenCalledWith('ENG-1 deleted');
    // Let the (404) refetch of the removed detail settle before checking what was rendered.
    await waitFor(() =>
      expect(m.get.mock.calls.filter(([p]) => String(p).endsWith('/issues/ENG-1'))).toHaveLength(2),
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(flashed()).toBe(false);
    expect(screen.queryByText('Issue not found')).toBeNull();
    expect(screen.queryByText('This issue was deleted.')).toBeNull();
  });

  it('the Team property and the actions menu ask with the same move confirmation', async () => {
    const issue = detail();
    const design = { ...team, id: uuid(9002), key: 'DES', name: 'Design' };
    m.get.mockImplementation((path: string) => {
      if (path.endsWith('/issues/ENG-1')) return Promise.resolve({ data: issue });
      if (path.endsWith('/teams')) return Promise.resolve({ data: [team, design] });
      if (path.includes('/states')) return Promise.resolve({ data: STATES });
      return Promise.resolve(empty);
    });
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });

    // Issue properties panel.
    await userEvent.click(await screen.findByRole('button', { name: 'Team: Engineering' }));
    await userEvent.click(await screen.findByRole('option', { name: /Design/ }));
    const fromPanel = await screen.findByRole('dialog', { name: 'Move ENG-1 to Design?' });
    const text = fromPanel.textContent;
    await userEvent.click(within(fromPanel).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // Issue actions menu → "Move to team…".
    await userEvent.click(screen.getByRole('button', { name: 'Issue actions: ENG-1' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to team…' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: 'Move to team…' })).getByRole('option', {
        name: /Design/,
      }),
    );
    const fromMenu = await screen.findByRole('dialog', { name: 'Move ENG-1 to Design?' });
    expect(fromMenu.textContent).toBe(text);
    await userEvent.click(within(fromMenu).getByRole('button', { name: 'Cancel' }));
    expect(m.patch).not.toHaveBeenCalled();
  });

  it('cancel deletes nothing; a refused delete keeps the issue on screen', async () => {
    const { toast } = await import('@/components/ui/toast');
    const issue = mine();
    routeGet(issue);
    m.del.mockRejectedValue(new ApiError(403, 'forbidden', 'You cannot delete this issue'));
    renderPage();
    await screen.findByRole('heading', { level: 1, name: 'Fix the login page' });

    await userEvent.click(screen.getByRole('button', { name: 'Issue actions: ENG-1' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete…' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: 'Delete ENG-1?' })).getByRole('button', {
        name: 'Cancel',
      }),
    );
    expect(m.del).not.toHaveBeenCalled();

    const flashed = watchForText('Issue not found');
    await confirmDelete();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Action failed: You cannot delete this issue'),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Fix the login page' }),
    ).toBeInTheDocument();
    expect(m.replace).not.toHaveBeenCalled();
    expect(flashed()).toBe(false);
  });
});
