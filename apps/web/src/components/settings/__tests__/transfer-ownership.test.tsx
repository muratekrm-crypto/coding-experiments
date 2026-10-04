import type { Member, Organization } from '@nexus/shared/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { searchMembers } from '../member-search-picker';
import { ORG_ID, USER_ID, http, renderWithProviders } from './harness';

/**
 * Transfer ownership: the new owner is found with a server-side member search (regression:
 * the dialog only offered the first 100 members).
 */

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);
vi.mock('@/lib/org/org-provider', async () => {
  const h = await import('./harness');
  const details: Organization = {
    id: h.ORG_ID,
    name: 'Acme',
    slug: 'acme',
    icon: null,
    settings: {
      allowMemberInvites: false,
      defaultLocale: 'en',
      invitationTtlDays: 7,
      allowedEmailDomains: [],
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    role: 'owner',
    memberCount: 250,
  };
  const value = {
    org: { organizationId: h.ORG_ID, name: 'Acme', slug: 'acme', icon: null, role: 'owner' },
    details,
    can: () => true,
  };
  return { ...h.orgProviderMock, useOrg: () => value };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/acme/settings/general',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/toast', () => ({
  toast: { info: vi.fn(), error: vi.fn(), success: vi.fn() },
}));

const { default: GeneralSettingsPage } = await import('@/app/[orgSlug]/settings/general/page');

const member = (n: number, name: string, role: Member['role']): Member => ({
  userId: `0190a3b4-0000-7000-8000-${String(n).padStart(12, '0')}`,
  name,
  email: `${name.toLowerCase().replace(/\s+/g, '.')}@acme.test`,
  avatarUrl: null,
  role,
  joinedAt: '2026-01-01T00:00:00.000Z',
});

// 250 members; the one we want sorts after the first 100.
const DIRECTORY: Member[] = [
  member(1, 'Ada Owner', 'owner'),
  ...Array.from({ length: 247 }, (_, i) =>
    member(100 + i, `Member ${String(i).padStart(3, '0')}`, 'member'),
  ),
  member(900, 'Zed Admin', 'admin'),
  member(901, 'Zed Guest', 'guest'),
];

/** Fake members API: q matches name/email, role filters, keyset-free first page. */
function serveMembers(_path: string, query: { q?: string; role?: string; limit?: number }) {
  const q = query.q?.toLowerCase();
  const hits = DIRECTORY.filter(
    (m) =>
      (!q || m.name.toLowerCase().includes(q) || (m.email ?? '').includes(q)) &&
      (!query.role || m.role === query.role),
  );
  const limit = query.limit ?? 50;
  return Promise.resolve({
    data: hits.slice(0, limit),
    pageInfo: { nextCursor: null, hasMore: hits.length > limit },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  http.get.mockImplementation(serveMembers);
});

describe('searchMembers', () => {
  it('queries each allowed role and merges the results by name', async () => {
    const res = await searchMembers(ORG_ID, 'zed', ['admin', 'member']);
    expect(res.members.map((m) => m.name)).toEqual(['Zed Admin']);
    expect(http.get).toHaveBeenCalledWith(`/api/v1/orgs/${ORG_ID}/members`, {
      q: 'zed',
      limit: 25,
      role: 'admin',
    });
    expect(http.get).toHaveBeenCalledWith(`/api/v1/orgs/${ORG_ID}/members`, {
      q: 'zed',
      limit: 25,
      role: 'member',
    });
  });

  it('reports more results than shown', async () => {
    const res = await searchMembers(ORG_ID, '', ['member'], 25);
    expect(res.members).toHaveLength(25);
    expect(res.hasMore).toBe(true);
  });
});

describe('transfer ownership dialog', { timeout: 30_000 }, () => {
  it('finds any eligible member by name and transfers to them', async () => {
    const user = userEvent.setup();
    http.post.mockResolvedValue(null);
    renderWithProviders(<GeneralSettingsPage />);
    await user.click(screen.getByRole('button', { name: 'Transfer ownership' }));
    const dialog = screen.getByRole('dialog', { name: 'Transfer ownership' });
    const confirm = within(dialog).getByRole('button', { name: 'Transfer ownership' });
    expect(confirm).toBeDisabled();

    const combo = within(dialog).getByRole('combobox', { name: /New owner/ });
    await user.type(combo, 'zed');
    const listbox = await within(dialog).findByRole('listbox', { name: 'Matching members' });
    await waitFor(() =>
      expect(
        within(listbox)
          .getAllByRole('option')
          .map((o) => o.textContent),
      ).toEqual([expect.stringContaining('Zed Admin')]),
    );
    // Guests (and the owner) cannot receive ownership: not offered.
    expect(within(listbox).queryByText('Zed Guest')).toBeNull();
    expect(within(dialog).getByRole('status')).toHaveTextContent('1 member');

    await user.keyboard('{ArrowDown}{Enter}');
    expect(combo).toHaveValue('Zed Admin');
    expect(within(dialog).queryByRole('listbox')).toBeNull();
    await user.type(within(dialog).getByLabelText(/Current password/), 'secret pw');
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG_ID}/transfer-ownership`, {
        newOwnerUserId: DIRECTORY.find((m) => m.name === 'Zed Admin')!.userId,
        password: 'secret pw',
      }),
    );
    expect(USER_ID).toBeDefined();
  });

  it('tells the user when nothing matches and when to keep typing', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GeneralSettingsPage />);
    await user.click(screen.getByRole('button', { name: 'Transfer ownership' }));
    const dialog = screen.getByRole('dialog', { name: 'Transfer ownership' });
    const combo = within(dialog).getByRole('combobox', { name: /New owner/ });
    await user.click(combo);
    await waitFor(() =>
      expect(within(dialog).getByRole('status')).toHaveTextContent(/Keep typing/),
    );
    await user.type(combo, 'nobody-like-this');
    await waitFor(() =>
      expect(within(dialog).getByRole('status')).toHaveTextContent('No matching members'),
    );
    // Escape closes the list but not the dialog.
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Transfer ownership' })).toBeInTheDocument();
  });
});
