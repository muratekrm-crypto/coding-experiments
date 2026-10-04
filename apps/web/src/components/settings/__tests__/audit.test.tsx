import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLogSettings } from '../audit/audit-log';
import { http, page, renderWithProviders, session, USER_ID } from './harness';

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
  usePathname: () => '/acme/settings/audit-log',
  // The URL lags behind: replace() does not update it during the test.
  useSearchParams: () => search,
}));

const entry = {
  id: '0190a3b4-0000-7000-8000-000000000501',
  action: 'api_key.created',
  actorType: 'user',
  actor: { id: USER_ID, name: 'Ada Admin', avatarUrl: null },
  targetType: 'api_key',
  targetId: '0190a3b4-0000-7000-8000-000000000502',
  metadata: { name: 'CI', prefix: 'abcdefgh', token: '[REDACTED]' },
  ipAddress: '203.0.113.10',
  userAgent: 'Mozilla/5.0',
  requestId: 'req-1',
  createdAt: '2026-10-01T10:00:00.000Z',
};

function auditCalls() {
  return http.get.mock.calls.filter(([path]) => String(path).endsWith('/audit-logs'));
}

describe('audit log', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = 'admin';
    search = new URLSearchParams();
    http.get.mockImplementation(async (path: string) =>
      path.endsWith('/members') ? { data: [], pageInfo: { nextCursor: null } } : page([entry]),
    );
  });

  it('turns filters into API params (dates in the user time zone) and mirrors them to the URL', async () => {
    renderWithProviders(<AuditLogSettings />);
    await screen.findByText('api_key.created');
    expect(screen.getByText(/your time zone \(Europe\/Istanbul\)/)).toBeInTheDocument();
    // Two quick edits before the URL catches up: neither is lost.
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-10-02' } });
    await waitFor(() =>
      expect(auditCalls().at(-1)![1]).toMatchObject({
        from: '2026-09-30T21:00:00.000Z',
        to: '2026-10-02T21:00:00.000Z',
      }),
    );
    expect(replace).toHaveBeenLastCalledWith(
      '/acme/settings/audit-log?from=2026-10-01&to=2026-10-02',
      { scroll: false },
    );
  });

  it('category + exact action, actor, and inverted ranges', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AuditLogSettings />);
    await screen.findByText('api_key.created');
    await user.selectOptions(screen.getByLabelText('Area'), 'api_key');
    await waitFor(() => expect(auditCalls().at(-1)![1]).toMatchObject({ action: 'api_key.' }));
    await user.selectOptions(screen.getByLabelText('Action'), 'api_key.revoked');
    await waitFor(() =>
      expect(auditCalls().at(-1)![1]).toMatchObject({ action: 'api_key.revoked' }),
    );
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-05' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-10-01' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    const calls = auditCalls().length;
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(auditCalls().length).toBeGreaterThan(calls));
    expect(auditCalls().at(-1)![1]).not.toHaveProperty('action', expect.anything());
  });

  it('reads filters from the URL and expands redacted metadata', async () => {
    const user = userEvent.setup();
    search = new URLSearchParams({ action: 'api_key.', actor: USER_ID });
    renderWithProviders(<AuditLogSettings />);
    const table = await screen.findByRole('region', { name: 'Audit log' });
    expect(auditCalls()[0]![1]).toMatchObject({ action: 'api_key.', actorId: USER_ID });
    expect(screen.getByLabelText('Area')).toHaveValue('api_key');
    await user.click(
      within(table).getByRole('button', { name: 'Show details of api_key.created' }),
    );
    expect(within(table).getByText(/"token": "\[REDACTED\]"/)).toBeInTheDocument();
    expect(within(table).getByText('req-1')).toBeInTheDocument();
    // Relative and absolute time.
    expect(within(table).getByText(/Oct 1, 2026/)).toBeInTheDocument();
  });

  it('is not available to members', () => {
    session.role = 'member';
    renderWithProviders(<AuditLogSettings />);
    expect(screen.getByRole('heading', { name: 'No access' })).toBeInTheDocument();
    expect(auditCalls()).toHaveLength(0);
  });
});
