import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { AutomationDetail } from '../automation-detail';
import {
  AUTOMATION_ID,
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
const push = vi.fn();
const replace = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => `/acme/automations/${AUTOMATION_ID}`,
  useSearchParams: () => search,
}));
const toastSuccess = vi.fn();
vi.mock('@/components/ui/toast', () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  search = new URLSearchParams();
  session.role = 'admin';
  session.teamRole = null;
  installReferenceData();
  routes.get.mockImplementation((path: string) => {
    if (path === `automations/${AUTOMATION_ID}`) return { data: automation() };
    if (path === `automations/${AUTOMATION_ID}/runs`) return page([]);
    throw new Error(`unexpected ${path}`);
  });
});

describe('AutomationDetail', { timeout: 30_000 }, () => {
  it('managers edit, test, toggle and delete (with confirmation)', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue({ data: automation({ enabled: false, version: 2 }) });
    http.delete.mockResolvedValue(undefined);
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Escalate urgent issues' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Test' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();

    // Switching tabs writes the URL; unsaved edits survive (the rule tab stays mounted).
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '!');
    await user.click(screen.getByRole('tab', { name: 'Run history' }));
    expect(replace).toHaveBeenLastCalledWith(`/acme/automations/${AUTOMATION_ID}?tab=history`, {
      scroll: false,
    });

    const toggle = screen.getByRole('switch', { name: 'Enable Escalate urgent issues' });
    await user.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/disable$/));
    // The toggle bumped the version; the unsaved name edit is kept.
    expect(screen.getByRole('textbox', { name: 'Name', hidden: true })).toHaveValue(
      'Escalate urgent issues!',
    );

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete “Escalate urgent issues”?' });
    expect(dialog).toHaveTextContent('The rule and its run history are deleted.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete automation' }));
    await waitFor(() =>
      expect(http.delete).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`/automations/${AUTOMATION_ID}$`)),
      ),
    );
    expect(push).toHaveBeenCalledWith('/acme/automations');
    expect(toastSuccess).toHaveBeenCalledWith('Automation deleted');
  });

  it('opens the tab from the URL', async () => {
    search = new URLSearchParams('tab=history&status=failed');
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(await screen.findByText('No runs with this status.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Run history' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByLabelText('Status')).toHaveValue('failed');
  });

  it('members get a read-only view without the dry run or deletion', async () => {
    session.role = 'member';
    search = new URLSearchParams('tab=test');
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(await screen.findByRole('note')).toHaveTextContent(
      'You can view this rule. Only admins and the team’s leads can change it.',
    );
    expect(screen.queryByRole('tab', { name: 'Test' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Rule' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument();
    expect(screen.getByTestId('rule-summary')).toHaveTextContent(
      'When an issue is updated, if priority changed to Urgent: assign to the team lead and add comment “Escalated”.',
    );
  });

  it('team leads manage their team’s rule', async () => {
    session.role = 'member';
    session.teamRole = 'lead';
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(await screen.findByRole('tab', { name: 'Test' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Enable Escalate urgent issues' })).toBeChecked();
  });

  it('shows the automatic-disable reason', async () => {
    routes.get.mockReturnValue({
      data: automation({ enabled: false, disabledReason: 'The label is archived' }),
    });
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(
      await screen.findByText(
        'Disabled automatically after repeated failures: The label is archived',
      ),
    ).toBeInTheDocument();
  });

  it('answers unknown or hidden rules with not found, and guests with no access', async () => {
    routes.get.mockRejectedValue(new ApiError(404, 'not_found', 'Automation not found'));
    const { unmount } = renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(
      await screen.findByRole('heading', { name: 'Automation not found' }),
    ).toBeInTheDocument();
    unmount();
    session.role = 'guest';
    routes.get.mockClear();
    renderWithProviders(<AutomationDetail automationId={AUTOMATION_ID} />);
    expect(screen.getByRole('heading', { name: 'No access to automations' })).toBeInTheDocument();
    expect(routes.get).not.toHaveBeenCalled();
  });
});
