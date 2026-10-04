import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import { makeIssue, STATES, TEAM_A, uuid } from './fixtures';

/** The "…" issue actions menu: the Milestone entry (only for issues in a project). */

const ORG = '00000000-0000-4000-8000-000000000001';
const PROJECT = { id: uuid(7001), name: 'Launch', icon: null, color: null };
const MILESTONES = [
  { id: uuid(7101), projectId: PROJECT.id, name: 'Beta', targetDate: null },
  { id: uuid(7102), projectId: PROJECT.id, name: 'GA', targetDate: null },
];
const m = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));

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
  http: { get: m.get, post: vi.fn(), patch: m.patch, delete: vi.fn() },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/my-issues',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const { IssueActionsMenu, IssueActionsProvider } = await import('../actions/issue-actions');
const { dataKeys } = await import('@/lib/api/org-data');

beforeAll(() => {
  Element.prototype.scrollIntoView ??= vi.fn();
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  m.get.mockImplementation(async (path: string) => {
    if (path.endsWith(`/projects/${PROJECT.id}/milestones`)) return { data: MILESTONES };
    throw new Error(`unexpected GET ${path}`);
  });
});

function renderMenu(issue: ReturnType<typeof makeIssue>) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(dataKeys.states(ORG, TEAM_A.id), STATES);
  qc.setQueryData(dataKeys.members(ORG), []);
  qc.setQueryData(dataKeys.labels(ORG), []);
  qc.setQueryData([...dataKeys.projects(ORG), 'options'], []);
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <IssueActionsProvider>
          <IssueActionsMenu issue={issue} tabIndex={0} />
        </IssueActionsProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe('issue actions menu: milestone', () => {
  it('offers "Milestone" for issues in a project and sets one of that project’s milestones', async () => {
    const user = userEvent.setup();
    const issue = makeIssue({ n: 5, project: PROJECT });
    m.patch.mockImplementation(async (_p: string, body: { milestoneId: string }) => ({
      data: {
        ...issue,
        milestone: { id: body.milestoneId, name: 'GA' },
        version: 2,
        description: null,
        recurrence: null,
        relations: [],
        watcherCount: 0,
        isWatching: false,
      },
    }));
    renderMenu(issue);
    await user.click(screen.getByRole('button', { name: 'Issue actions: ENG-5' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Milestone' }));
    const dialog = await screen.findByRole('dialog', { name: 'Set milestone…' });
    expect(m.get).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/projects/${PROJECT.id}/milestones`);
    await user.click(await within(dialog).findByRole('option', { name: /GA/ }));
    await waitFor(() =>
      expect(m.patch).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/issues/${issue.id}`, {
        milestoneId: MILESTONES[1]!.id,
        version: 1,
      }),
    );
  });

  it('hides "Milestone" when the issue has no project', async () => {
    const user = userEvent.setup();
    renderMenu(makeIssue({ n: 6, project: null }));
    await user.click(screen.getByRole('button', { name: 'Issue actions: ENG-6' }));
    expect(await screen.findByRole('menuitem', { name: 'Project' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Milestone' })).toBeNull();
  });
});
