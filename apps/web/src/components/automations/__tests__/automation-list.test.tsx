import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { AutomationList } from '../automation-list';
import {
  AUTOMATION_ID,
  TEAM_ID,
  automation,
  http,
  installReferenceData,
  page,
  renderWithProviders,
  routes,
  session,
} from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
const replace = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => '/acme/automations',
  useSearchParams: () => search,
}));
const toastError = vi.fn();
const toastSuccess = vi.fn();
vi.mock('@/components/ui/toast', () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
    info: vi.fn(),
  },
}));

const ORG_RULE = '0190a3b4-0000-7000-8000-0000000000c2';

beforeEach(() => {
  vi.clearAllMocks();
  search = new URLSearchParams();
  session.role = 'admin';
  session.teamRole = null;
  installReferenceData();
});

describe('AutomationList', { timeout: 30_000 }, () => {
  it('lists rules with scope, trigger, stats and the automatic-disable banner', async () => {
    routes.get.mockReturnValue(
      page([
        automation({ lastRunAt: '2026-10-01T09:00:00.000Z', runCount: 12, failureCount: 2 }),
        automation({
          id: ORG_RULE,
          name: 'Org rule',
          teamId: null,
          enabled: false,
          disabledReason: 'Action failed 5 times: The label is archived',
        }),
      ]),
    );
    renderWithProviders(<AutomationList />);
    const items = await screen.findAllByRole('listitem');
    const [team, org] = items.filter((li) => li.querySelector('a'));
    expect(within(team!).getByRole('link', { name: 'Escalate urgent issues' })).toHaveAttribute(
      'href',
      `/acme/automations/${AUTOMATION_ID}`,
    );
    await waitFor(() => expect(team).toHaveTextContent('Team Engineering'));
    expect(team).toHaveTextContent('An issue is updated');
    expect(team).toHaveTextContent('Assign, Add comment');
    expect(team).toHaveTextContent('12 runs · 2 failed');
    expect(org).toHaveTextContent('Org-wide');
    expect(org).toHaveTextContent('Never run');
    expect(within(org!).getByRole('note')).toHaveTextContent(
      'Disabled automatically after repeated failures: Action failed 5 times: The label is archived',
    );
    expect(screen.getByRole('switch', { name: 'Enable Org rule' })).not.toBeChecked();
    expect(screen.getByText('2 rules')).toBeInTheDocument();
  });

  it('toggles optimistically and rolls back with a toast when the request fails', async () => {
    const user = userEvent.setup();
    routes.get.mockReturnValue(page([automation()]));
    let reject: (err: unknown) => void = () => {};
    http.post.mockImplementation(() => new Promise((_resolve, rej) => (reject = rej)));
    renderWithProviders(<AutomationList />);
    const toggle = await screen.findByRole('switch', { name: 'Enable Escalate urgent issues' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    // Flipped before the server answers.
    expect(toggle).not.toBeChecked();
    expect(http.post).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`/automations/${AUTOMATION_ID}/disable$`)),
    );
    reject(new ApiError(422, 'unprocessable', 'The team is archived'));
    await waitFor(() => expect(toggle).toBeChecked());
    expect(toastError).toHaveBeenCalledWith(
      'Could not change “Escalate urgent issues”: The team is archived',
    );
  });

  it('keeps the server copy after a successful toggle', async () => {
    const user = userEvent.setup();
    routes.get.mockReturnValueOnce(page([automation({ enabled: false })]));
    routes.get.mockReturnValue(page([automation({ enabled: true, version: 2 })]));
    http.post.mockResolvedValue({ data: automation({ enabled: true, version: 2 }) });
    renderWithProviders(<AutomationList />);
    const toggle = await screen.findByRole('switch', { name: 'Enable Escalate urgent issues' });
    await user.click(toggle);
    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith('“Escalate urgent issues” enabled'),
    );
    expect(toggle).toBeChecked();
    expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/enable$/));
  });

  it('members see rules read-only (no toggle, no create)', async () => {
    session.role = 'member';
    routes.get.mockReturnValue(page([automation()]));
    renderWithProviders(<AutomationList />);
    const link = await screen.findByRole('link', { name: 'Escalate urgent issues' });
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(within(link.closest('li')!).getByText('Enabled')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New automation' })).not.toBeInTheDocument();
  });

  it('team leads manage their team’s rules but not org-wide ones', async () => {
    session.role = 'member';
    session.teamRole = 'lead';
    routes.get.mockReturnValue(
      page([automation(), automation({ id: ORG_RULE, name: 'Org rule', teamId: null })]),
    );
    renderWithProviders(<AutomationList />);
    expect(
      await screen.findByRole('switch', { name: 'Enable Escalate urgent issues' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Enable Org rule' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New automation' })).toBeInTheDocument();
  });

  it('guests and viewers get a no-access state without requests for rules', async () => {
    for (const role of ['guest', 'viewer'] as const) {
      session.role = role;
      const { unmount } = renderWithProviders(<AutomationList />);
      expect(screen.getByRole('heading', { name: 'No access to automations' })).toBeInTheDocument();
      unmount();
    }
    expect(routes.get).not.toHaveBeenCalled();
  });

  it('offers three templates that prefill the builder when empty', async () => {
    routes.get.mockReturnValue(page([]));
    renderWithProviders(<AutomationList />);
    await screen.findByRole('region', { name: 'Start from an example' });
    expect(screen.getByRole('link', { name: 'Notify watchers when done' })).toHaveAttribute(
      'href',
      '/acme/automations/new?template=status-done',
    );
    expect(
      screen.getByRole('link', { name: 'Assign urgent issues to the team lead' }),
    ).toHaveAttribute('href', '/acme/automations/new?template=urgent-lead');
    expect(screen.getByRole('link', { name: 'Move labelled issues to a project' })).toHaveAttribute(
      'href',
      '/acme/automations/new?template=label-project',
    );
  });

  it('reads filters from the URL, sends them to the API and writes changes back', async () => {
    const user = userEvent.setup();
    search = new URLSearchParams(`team=${TEAM_ID}&trigger=issue.updated`);
    routes.get.mockReturnValue(page([]));
    renderWithProviders(<AutomationList />);
    await screen.findByText('No automations match these filters.');
    expect(routes.get).toHaveBeenCalledWith(
      'automations',
      expect.objectContaining({ teamId: TEAM_ID, trigger: 'issue.updated', enabled: undefined }),
    );
    await user.selectOptions(screen.getByLabelText('Status'), 'false');
    expect(replace).toHaveBeenLastCalledWith(
      `/acme/automations?team=${TEAM_ID}&enabled=false&trigger=issue.updated`,
      { scroll: false },
    );
    await waitFor(() =>
      expect(routes.get).toHaveBeenLastCalledWith(
        'automations',
        expect.objectContaining({ enabled: 'false' }),
      ),
    );
    await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
    expect(replace).toHaveBeenLastCalledWith('/acme/automations', { scroll: false });
  });
});
