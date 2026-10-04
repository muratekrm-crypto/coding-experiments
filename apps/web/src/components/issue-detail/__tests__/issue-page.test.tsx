import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
}));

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
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
  useRealtimeRoom: () => undefined,
  useInvalidateOn: () => undefined,
}));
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
