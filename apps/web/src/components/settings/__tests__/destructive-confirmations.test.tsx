import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { teamsContract } from '@nexus/shared/contracts';
import { http, ORG_ID, page, renderWithProviders, session, USER_ID } from './harness';

/**
 * Settings confirmations and permission hints (bug hunt round 5): revoking invitations,
 * removing org members, signing out sessions, leaving teams, deleting issue templates.
 */

const m = vi.hoisted(() => ({
  allowMemberInvites: false,
  toast: { success: vi.fn(), error: vi.fn() },
  replace: vi.fn(),
}));

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => {
  const h = await import('./harness');
  return {
    ...h.orgProviderMock,
    useOrg: () => ({
      ...h.orgProviderMock.useOrg(),
      details: { settings: { allowMemberInvites: m.allowMemberInvites } },
    }),
  };
});
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
vi.mock('@/lib/realtime/provider', () => ({
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('@/lib/theme/theme', () => ({
  useTheme: () => ({ preference: 'system', resolved: 'light', setPreference: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: m.replace }),
  usePathname: () => '/acme/settings',
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { default: InvitationsPage } = await import('@/app/[orgSlug]/settings/invitations/page');
const { default: MembersPage } = await import('@/app/[orgSlug]/settings/members/page');
const { default: AccountSettingsPage } = await import('@/app/[orgSlug]/settings/account/page');
const { TeamMembers } = await import('../teams/team-members');
const { TemplatesManager } = await import('../teams/templates-manager');
const { ApiError } = await import('@/lib/api/client');

const id = (n: number) => `0190a3b4-0000-7000-8000-${String(n).padStart(12, '0')}`;

beforeEach(() => {
  vi.clearAllMocks();
  session.role = 'admin';
  m.allowMemberInvites = false;
});

describe('invitations', { timeout: 30_000 }, () => {
  const invitation = (n: number, email: string, role: 'member' | 'admin' = 'member') => ({
    id: id(n),
    email,
    role,
    status: 'pending' as const,
    invitedBy: { id: USER_ID, name: 'Ada Admin' },
    expiresAt: '2026-10-11T10:00:00.000Z',
    createdAt: '2026-10-04T10:00:00.000Z',
    lastSentAt: '2026-10-04T10:00:00.000Z',
    sendCount: 1,
  });

  beforeEach(() => {
    http.get.mockResolvedValue({
      data: [invitation(1, 'bo@example.com'), invitation(2, 'cy@example.com', 'admin')],
    });
  });

  it('revoking asks first and explains the link stops working; cancel keeps it', async () => {
    const user = userEvent.setup();
    http.delete.mockResolvedValue(undefined);
    renderWithProviders(<InvitationsPage />);
    const revoke = await screen.findByRole('button', {
      name: 'Revoke the invitation for bo@example.com',
    });
    await user.click(revoke);
    const dialog = await screen.findByRole('dialog', {
      name: 'Revoke the invitation for bo@example.com?',
    });
    expect(dialog).toHaveTextContent('The invitation link stops working immediately.');
    expect(dialog).toHaveTextContent('they get a new email');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(http.delete).not.toHaveBeenCalled();

    await user.click(revoke);
    await user.click(
      within(
        await screen.findByRole('dialog', { name: 'Revoke the invitation for bo@example.com?' }),
      ).getByRole('button', { name: 'Revoke invitation' }),
    );
    await waitFor(() =>
      expect(http.delete).toHaveBeenCalledWith(`/api/v1/orgs/${ORG_ID}/invitations/${id(1)}`),
    );
    await waitFor(() => expect(m.toast.success).toHaveBeenCalledWith('Invitation revoked'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('a failed revoke is reported and the dialog stays open', async () => {
    const user = userEvent.setup();
    http.delete.mockRejectedValue(new ApiError(404, 'not_found', 'Invitation not found'));
    renderWithProviders(<InvitationsPage />);
    await user.click(
      await screen.findByRole('button', { name: 'Revoke the invitation for bo@example.com' }),
    );
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoke invitation' }),
    );
    await waitFor(() => expect(m.toast.error).toHaveBeenCalledWith('Invitation not found'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('members without invite rights see no Revoke (or Resend) actions', async () => {
    session.role = 'member';
    m.allowMemberInvites = false;
    renderWithProviders(<InvitationsPage />);
    await screen.findByText('bo@example.com');
    expect(screen.queryByRole('button', { name: /^Revoke/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resend' })).toBeNull();
  });

  it('with member invites allowed, members may revoke member invitations but not admin ones', async () => {
    session.role = 'member';
    m.allowMemberInvites = true;
    renderWithProviders(<InvitationsPage />);
    expect(
      await screen.findByRole('button', { name: 'Revoke the invitation for bo@example.com' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Revoke the invitation for cy@example.com' }),
    ).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Resend' })).toHaveLength(1);
  });
});

describe('remove organization member', { timeout: 30_000 }, () => {
  it('says they lose access to everything while their content stays', async () => {
    const user = userEvent.setup();
    http.get.mockResolvedValue(
      page([
        {
          userId: id(7),
          name: 'Bo Member',
          email: 'bo@example.com',
          avatarUrl: null,
          role: 'member',
          joinedAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    );
    http.delete.mockResolvedValue(undefined);
    renderWithProviders(<MembersPage />);
    await user.click(await screen.findByRole('button', { name: 'Remove from organization' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Remove from organization: Bo Member',
    });
    expect(dialog).toHaveTextContent('Bo Member loses access to everything in the organization');
    expect(dialog).toHaveTextContent('Their issues, comments, pages and messages stay.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(http.delete).not.toHaveBeenCalled();
  });
});

describe('sessions', { timeout: 30_000 }, () => {
  const sessionRow = (n: number, current: boolean) => ({
    id: id(n),
    current,
    userAgent: null,
    deviceLabel: current ? 'This laptop' : 'Old phone',
    ipAddress: null,
    createdAt: '2026-10-01T10:00:00.000Z',
    lastUsedAt: '2026-10-04T10:00:00.000Z',
    expiresAt: '2026-11-01T10:00:00.000Z',
    rememberMe: true,
  });

  beforeEach(() => {
    http.get.mockResolvedValue({ data: [sessionRow(1, true), sessionRow(2, false)] });
  });

  it('a failed single-session sign-out is reported', async () => {
    const user = userEvent.setup();
    http.delete.mockRejectedValue(new ApiError(500, 'internal_error', 'Server unavailable'));
    renderWithProviders(<AccountSettingsPage />);
    await screen.findByText('Old phone');
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() =>
      expect(http.delete).toHaveBeenCalledWith(`/api/v1/account/sessions/${id(2)}`),
    );
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith('Could not sign out: Server unavailable'),
    );
  });

  it('"Sign out of all other devices" asks first; cancel does nothing; failures are reported', async () => {
    const user = userEvent.setup();
    http.post.mockRejectedValueOnce(new ApiError(500, 'internal_error', 'Server unavailable'));
    renderWithProviders(<AccountSettingsPage />);
    await screen.findByText('Old phone');
    const button = screen.getByRole('button', { name: 'Sign out of all other devices' });
    await user.click(button);
    const dialog = await screen.findByRole('dialog', {
      name: 'Sign out of all other devices?',
    });
    expect(dialog).toHaveTextContent('This device stays signed in.');
    expect(dialog).not.toHaveTextContent('cannot be undone');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(http.post).not.toHaveBeenCalled();

    await user.click(button);
    const confirm = () =>
      user.click(
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Sign out of all other devices',
        }),
      );
    await screen.findByRole('dialog');
    await confirm();
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith('Could not sign out: Server unavailable'),
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    http.post.mockResolvedValueOnce({ revoked: 1 });
    await confirm();
    await waitFor(() =>
      expect(http.post).toHaveBeenLastCalledWith('/api/v1/account/sessions/revoke-others'),
    );
    await waitFor(() =>
      expect(m.toast.success).toHaveBeenCalledWith('Signed out of 1 other device'),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('teams', { timeout: 30_000 }, () => {
  const team = (
    visibility: 'public' | 'private',
    myRole: 'member' | 'lead' | null = 'member',
  ): teamsContract.Team => ({
    id: id(50),
    key: 'ENG',
    name: 'Engineering',
    description: null,
    icon: null,
    color: null,
    visibility,
    archivedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    memberCount: 1,
    myRole,
    issueCounts: { backlog: 0, unstarted: 0, started: 0, completed: 0, canceled: 0 },
  });
  const me = {
    userId: USER_ID,
    name: 'Ada Admin',
    avatarUrl: null,
    role: 'member' as const,
    orgRole: 'member' as const,
    joinedAt: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    session.role = 'member';
    http.get.mockImplementation(async (path: string) => {
      if (path.endsWith('/teams/' + id(50) + '/members')) return page([me]);
      if (path.endsWith('/templates'))
        return {
          data: [
            {
              id: id(60),
              teamId: id(50),
              name: 'Bug report',
              title: 'Bug: ',
              description: null,
              defaults: {},
              createdById: USER_ID,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        };
      return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
    });
  });

  it('leaving a private team says you lose access until someone adds you again', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TeamMembers team={team('private')} />);
    await screen.findByText(/Ada Admin/);
    await user.click(screen.getByRole('button', { name: 'Leave team' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave Engineering?' });
    expect(dialog).toHaveTextContent('This team is private: you lose access to its issues');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(http.post).not.toHaveBeenCalled();
  });

  it('leaving a public team says you can rejoin', async () => {
    const user = userEvent.setup();
    renderWithProviders(<TeamMembers team={team('public')} />);
    await screen.findByText(/Ada Admin/);
    await user.click(screen.getByRole('button', { name: 'Leave team' }));
    const dialog = await screen.findByRole('dialog', { name: 'Leave Engineering?' });
    expect(dialog).toHaveTextContent('You can still see its issues and rejoin it later.');
  });

  it('deleting an issue template says issues created from it are not affected', async () => {
    const user = userEvent.setup();
    session.role = 'admin';
    renderWithProviders(<TemplatesManager team={team('public', 'lead')} />);
    await user.click(await screen.findByRole('button', { name: 'Delete Bug report' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete template “Bug report”?' });
    expect(dialog).toHaveTextContent('Issues created from it are not affected.');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(http.delete).not.toHaveBeenCalled();
  });
});
