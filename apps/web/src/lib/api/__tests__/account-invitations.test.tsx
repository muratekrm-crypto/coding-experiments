import type { AccountInvitation } from '@nexus/shared/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';

/**
 * Onboarding lists the invitations addressed to the user's verified email and accepts them
 * without the emailed link (regression: onboarding.pendingInvites / noOrgs were unused).
 */

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  replace: vi.fn(),
  auth: {
    user: { id: 'u1', name: 'Ada', email: 'ada@example.com', emailVerified: true },
    memberships: [] as Array<{ organizationId: string; slug: string; name: string; icon: null }>,
    isLoading: false,
  },
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/auth/auth-provider', () => ({ useAuth: () => m.auth, meQueryKey: ['me'] }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: m.replace }),
  usePathname: () => '/onboarding',
}));

const { default: OnboardingPage } = await import('@/app/onboarding/page');

const INVITE: AccountInvitation = {
  id: '0190a3b4-0000-7000-8000-000000000301',
  organization: {
    id: '0190a3b4-0000-7000-8000-000000000001',
    name: 'Globex',
    slug: 'globex',
    icon: '🌐',
  },
  role: 'member',
  invitedBy: { id: '0190a3b4-0000-7000-8000-000000000002', name: 'Carol' },
  expiresAt: '2026-12-01T12:00:00.000Z',
  createdAt: '2026-10-01T12:00:00.000Z',
};

function renderPage(locale: 'en' | 'tr' = 'en') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale={locale} timeZone="UTC">
        <OnboardingPage />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return qc;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.user.emailVerified = true;
  m.auth.memberships = [];
  localStorage.clear();
});
afterEach(cleanup);

describe('onboarding: pending invitations', () => {
  it('lists my invitations and joins with Accept', async () => {
    const user = userEvent.setup();
    m.get.mockResolvedValue({ data: [INVITE] });
    m.post.mockResolvedValue({
      data: { organizationId: INVITE.organization.id, slug: 'globex', role: 'member' },
    });
    renderPage();
    const section = await screen.findByRole('region', { name: 'You have been invited' });
    const item = within(section).getByRole('listitem');
    expect(item).toHaveTextContent('Globex');
    expect(item).toHaveTextContent('Member · Invited by Carol · Expires Dec 1, 2026');
    expect(m.get).toHaveBeenCalledWith('/api/v1/account/invitations');
    expect(screen.queryByText("You're not a member of any organization yet.")).toBeNull();
    expect(screen.getByRole('heading', { name: 'Or create a new organization' })).toBeVisible();

    await user.click(within(item).getByRole('button', { name: 'Accept the invitation to Globex' }));
    await waitFor(() => expect(m.replace).toHaveBeenCalledWith('/globex'));
    expect(m.post).toHaveBeenCalledWith(`/api/v1/account/invitations/${INVITE.id}/accept`);
  });

  it('shows the server’s reason when accepting fails (e.g. expired)', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    m.get.mockResolvedValue({ data: [INVITE] });
    m.post.mockRejectedValue(
      new ApiError(410, 'gone', 'This invitation has expired; ask for a new one'),
    );
    renderPage();
    await user.click(
      await screen.findByRole('button', { name: 'Accept the invitation to Globex' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/);
    expect(m.replace).not.toHaveBeenCalled();
  });

  it('says there is no organization yet when nothing is pending', async () => {
    m.get.mockResolvedValue({ data: [] });
    renderPage('tr');
    expect(
      await screen.findByText('Henüz hiçbir organizasyonun üyesi değilsiniz.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('explains that an unverified email hides invitations', async () => {
    m.auth.user.emailVerified = false;
    m.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(
      await screen.findByText(/Verify your email address to see the invitations/),
    ).toBeVisible();
  });
});
