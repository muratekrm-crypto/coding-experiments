import { NOTIFICATION_TYPES } from '@nexus/shared';
import type { teamsContract, workflowsContract } from '@nexus/shared/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationSettings } from '../lib/notification-matrix';
import { NotificationSettingsForm } from '../notifications/notification-settings';
import { CreateTeamDialog } from '../teams/create-team-dialog';
import { WorkflowEditor } from '../teams/workflow-editor';
import { http, renderWithProviders, session } from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
vi.mock('@/lib/realtime/provider', () => ({
  useInvalidateOn: () => {},
  useRealtimeRoom: () => {},
}));
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => '/acme/settings/teams',
  useSearchParams: () => new URLSearchParams(),
}));
const toastError = vi.fn();
vi.mock('@/components/ui/toast', () => ({
  toast: { info: vi.fn(), error: (...a: unknown[]) => toastError(...a), success: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  session.role = 'admin';
});

// ------------------------------------------------------------------------ notifications

function settings(): NotificationSettings {
  return {
    emailMode: 'instant',
    digestHour: 9,
    types: Object.fromEntries(
      NOTIFICATION_TYPES.map((t) => [t, { inApp: true, email: true }]),
    ) as NotificationSettings['types'],
  };
}

describe('notification settings matrix', { timeout: 30_000 }, () => {
  it('is an accessible table whose cells are labelled by row and column', () => {
    renderWithProviders(<NotificationSettingsForm initial={settings()} />);
    const table = screen.getByRole('table', { name: 'Notification types' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Notification', 'In-app', 'Email']);
    expect(within(table).getAllByRole('rowheader')).toHaveLength(NOTIFICATION_TYPES.length);
    expect(screen.getByRole('checkbox', { name: 'Mentions: Email' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('disables email where in-app is off or email is off, and saves only the diff', async () => {
    const user = userEvent.setup();
    http.put.mockImplementation(async (_p: string, body: object) => ({
      data: { ...settings(), ...body },
    }));
    renderWithProviders(<NotificationSettingsForm initial={settings()} />);
    await user.click(screen.getByRole('checkbox', { name: 'Automations: In-app' }));
    expect(screen.getByRole('checkbox', { name: 'Automations: Email' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Automations: Email' })).not.toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Daily digest/ }));
    await user.selectOptions(screen.getByLabelText('Send the digest at'), '18');
    expect(screen.getByText('In your time zone (Europe/Istanbul).')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(http.put).toHaveBeenCalledWith(expect.stringMatching(/\/notifications\/settings$/), {
      emailMode: 'daily',
      digestHour: 18,
      types: { automation: { inApp: false } },
    });

    await user.click(screen.getByRole('radio', { name: /^Off/ }));
    for (const t of ['Mentions', 'Comments']) {
      expect(screen.getByRole('checkbox', { name: `${t}: Email` })).toBeDisabled();
    }
    expect(screen.getByText(/Email is off/)).toBeInTheDocument();
  });

  it('describes each type the way the server plans it (notifications/plan.ts)', () => {
    renderWithProviders(<NotificationSettingsForm initial={settings()} />);
    const row = (label: string) =>
      screen
        .getAllByRole('rowheader')
        .find((h) => h.querySelector('.font-medium')?.textContent === label)!;
    // member.joined → the inviter (not "you are added to a team").
    expect(row('Invitations')).toHaveTextContent('Someone you invited joins the organization.');
    // issue.updated with changedFields "relations" → watchers of either issue.
    expect(row('Dependency changes')).toHaveTextContent(
      /relation .* is added to or removed from an issue you watch/,
    );
    expect(row('Dependency changes')).not.toHaveTextContent(/Blocking issues of yours/);
    expect(row('Project updates')).toHaveTextContent(/lead or are a member of/);
    expect(row('Thread replies')).toHaveTextContent(/started or replied in/);
    expect(row('Comments')).toHaveTextContent(/issue you watch/);
  });

  it('column header toggles every type', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NotificationSettingsForm initial={settings()} />);
    await user.click(screen.getByRole('checkbox', { name: 'All Email notifications' }));
    for (const box of screen.getAllByRole('checkbox', { name: /: Email$/ }))
      expect(box).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.getByRole('checkbox', { name: 'Comments: Email' })).toBeChecked();
  });
});

// ------------------------------------------------------------------------------- teams

const team = (over: Partial<teamsContract.Team> = {}): teamsContract.Team => ({
  id: '0190a3b4-0000-7000-8000-000000000401',
  name: 'Engineering',
  key: 'ENG',
  description: null,
  icon: null,
  color: '#6366f1',
  visibility: 'public',
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  memberCount: 3,
  myRole: 'lead',
  issueCounts: { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 },
  ...over,
});

describe('create team dialog', { timeout: 30_000 }, () => {
  it('suggests a key, validates format and uniqueness live, and submits the normalized key', async () => {
    const user = userEvent.setup();
    http.get.mockResolvedValue({ data: [team(), team({ id: 'x', key: 'OPS', name: 'Ops' })] });
    http.post.mockResolvedValue({
      data: team({ id: '0190a3b4-0000-7000-8000-000000000499', name: 'Design', key: 'DES' }),
    });
    renderWithProviders(<CreateTeamDialog open onOpenChange={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Create team' });
    const key = within(dialog).getByLabelText(/^Key/);
    await user.type(within(dialog).getByLabelText(/^Team name/), 'Operations');
    await waitFor(() => expect(http.get).toHaveBeenCalled());
    expect(key).toHaveValue('OPE');
    await user.clear(key);
    await user.type(key, 'ops');
    expect(key).toHaveValue('OPS');
    expect(
      await within(dialog).findByText('Another team already uses this key'),
    ).toBeInTheDocument();
    expect(key).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByRole('button', { name: 'Create team' })).toBeDisabled();
    await user.clear(key);
    await user.type(key, '1x');
    expect(key).toHaveValue('1X');
    expect(
      within(dialog).getByText('Use 2–6 letters or digits, starting with a letter'),
    ).toBeInTheDocument();
    await user.clear(key);
    await user.type(key, 'des-ign!');
    expect(key).toHaveValue('DESIGN');
    await user.click(within(dialog).getByRole('radio', { name: /Private/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Create team' }));
    expect(http.post).toHaveBeenCalledWith(expect.stringMatching(/\/teams$/), {
      name: 'Operations',
      key: 'DESIGN',
      description: null,
      icon: null,
      color: '#6366f1',
      visibility: 'private',
    });
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        '/acme/settings/teams/0190a3b4-0000-7000-8000-000000000499',
      ),
    );
  });

  it('shows a server 409 on the key field', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    http.get.mockResolvedValue({ data: [] });
    http.post.mockRejectedValue(
      new ApiError(409, 'already_exists', 'A team with this key already exists'),
    );
    renderWithProviders(<CreateTeamDialog open onOpenChange={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Create team' });
    await user.type(within(dialog).getByLabelText(/^Team name/), 'Secret team');
    await user.click(within(dialog).getByRole('button', { name: 'Create team' }));
    expect(
      await within(dialog).findByText('A team with this key already exists'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Key/)).toHaveAttribute('aria-invalid', 'true');
  });
});

// ---------------------------------------------------------------------------- workflow

let n = 0;
const state = (
  name: string,
  type: workflowsContract.WorkflowState['type'],
  position: number,
  isDefault = false,
): workflowsContract.WorkflowState => ({
  id: `0190a3b4-0000-7000-8000-${String(++n).padStart(12, '0')}`,
  teamId: team().id,
  name,
  type,
  color: '#64748b',
  position,
  isDefault,
  issueCount: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

function workflowStates() {
  return [
    state('Backlog', 'backlog', 0, true),
    state('Todo', 'unstarted', 0),
    state('In Progress', 'started', 0),
    state('In Review', 'started', 1),
    state('Done', 'completed', 0),
    state('Canceled', 'canceled', 0),
  ];
}

const startedNames = () =>
  within(screen.getByRole('list', { name: 'Started' }))
    .getAllByRole('listitem')
    .map((li) => li.getAttribute('data-testid'));

describe('workflow editor', { timeout: 30_000 }, () => {
  it('reorders optimistically with keyboard buttons, announces it, and rolls back on error', async () => {
    const user = userEvent.setup();
    const states = workflowStates();
    http.get.mockResolvedValue({ data: states });
    let reject!: (e: unknown) => void;
    http.post.mockImplementation(
      () =>
        new Promise((_resolve, rej) => {
          reject = rej;
        }),
    );
    renderWithProviders(<WorkflowEditor team={team()} />);
    await screen.findByRole('list', { name: 'Started' });
    expect(startedNames()).toEqual(['state-In Progress', 'state-In Review']);
    expect(screen.getByRole('button', { name: 'Move In Progress up' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Move In Review up' }));
    // Optimistic: reordered before the server answers.
    expect(startedNames()).toEqual(['state-In Review', 'state-In Progress']);
    // Announced in a polite live region (dnd-kit adds its own regions for drag operations).
    expect(
      screen
        .getAllByRole('status')
        .some((r) => r.textContent === 'In Review moved to position 1 of 2 in Started.'),
    ).toBe(true);
    const ids = (http.post.mock.calls[0]![1] as { stateIds: string[] }).stateIds;
    expect(ids.map((id) => states.find((s) => s.id === id)!.name)).toEqual([
      'Backlog',
      'Todo',
      'In Review',
      'In Progress',
      'Done',
      'Canceled',
    ]);

    const { ApiError } = await import('@/lib/api/client');
    await act(async () => reject(new ApiError(500, 'internal_error', 'boom')));
    await waitFor(() => expect(startedNames()).toEqual(['state-In Progress', 'state-In Review']));
    expect(
      screen
        .getAllByRole('status')
        .some((r) => /The new order could not be saved/.test(r.textContent ?? '')),
    ).toBe(true);
    expect(toastError).toHaveBeenCalled();
  });

  it('validates deletions locally and requires a replacement when issues use the state', async () => {
    const user = userEvent.setup();
    const states = workflowStates();
    states[3]!.issueCount = 4;
    http.get.mockResolvedValue({ data: states });
    http.delete.mockResolvedValue({ data: { movedIssues: 4 } });
    renderWithProviders(<WorkflowEditor team={team()} />);
    await user.click(await screen.findByRole('button', { name: 'Delete Done' }));
    let dialog = screen.getByRole('dialog', { name: 'Delete “Done”?' });
    expect(
      within(dialog).getByText('A workflow needs at least one Completed state.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'Delete In Review' }));
    dialog = screen.getByRole('dialog', { name: 'Delete “In Review”?' });
    expect(
      within(dialog).getByText('4 issues use this state. Choose where to move them.'),
    ).toBeInTheDocument();
    const target = within(dialog).getByLabelText(/^Move issues to/);
    expect(target).toHaveDisplayValue('In Progress (Started)');
    await user.selectOptions(target, states[1]!.id);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(http.delete).toHaveBeenCalledWith(
      expect.stringMatching(
        new RegExp(`/states/${states[3]!.id}\\?replacementStateId=${states[1]!.id}$`),
      ),
    );
  });

  it('edits send only the changed fields, and an unchanged save sends nothing (the API rejects empty updates)', async () => {
    const user = userEvent.setup();
    const states = workflowStates();
    http.get.mockResolvedValue({ data: states });
    http.patch.mockImplementation((_url: string, body: { name?: string }) =>
      Promise.resolve({ data: { ...states[2]!, ...body } }),
    );
    renderWithProviders(<WorkflowEditor team={team()} />);

    await user.click(await screen.findByRole('button', { name: 'Edit In Progress' }));
    let dialog = screen.getByRole('dialog', { name: 'Edit “In Progress”' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(http.patch).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Edit In Progress' }));
    dialog = screen.getByRole('dialog', { name: 'Edit “In Progress”' });
    const name = within(dialog).getByLabelText(/^Name/);
    await user.clear(name);
    await user.type(name, 'Doing');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(http.patch).toHaveBeenCalledWith(expect.stringMatching(/\/states\/[^/]+$/), {
        name: 'Doing',
      }),
    );
  });

  it('is read-only for people who cannot manage the team', async () => {
    session.role = 'member';
    http.get.mockResolvedValue({ data: workflowStates() });
    renderWithProviders(<WorkflowEditor team={team({ myRole: 'member' })} />);
    await screen.findByRole('list', { name: 'Started' });
    expect(
      screen.getByText('You can view these settings but not change them.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Move / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Reorder / })).toBeNull();
  });
});
