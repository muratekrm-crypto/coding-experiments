import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiKeysSettings } from '../api-keys/api-keys-settings';
import { cacheDump, http, page, renderWithProviders, session, USER_ID } from './harness';

vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  http: (await import('./harness')).http,
}));
vi.mock('@/lib/org/org-provider', async () => (await import('./harness')).orgProviderMock);
vi.mock('@/lib/auth/auth-provider', async () => (await import('./harness')).authProviderMock);

const SECRET = 'nxk_abcdefgh_THIS-IS-THE-ONE-TIME-SECRET-0123456789';

const key = (over: Record<string, unknown> = {}) => ({
  id: '0190a3b4-0000-7000-8000-000000000101',
  name: 'CI pipeline',
  prefix: 'abcdefgh',
  scopes: ['read', 'issues:write'],
  status: 'active',
  createdBy: { id: USER_ID, name: 'Ada Admin', avatarUrl: null },
  createdAt: '2026-10-01T10:00:00.000Z',
  expiresAt: null,
  lastUsedAt: null,
  revokedAt: null,
  ...over,
});

describe('API keys', { timeout: 30_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = 'admin';
  });

  it('shows a created key exactly once and keeps it out of the DOM and caches afterwards', async () => {
    const user = userEvent.setup();
    let created = false;
    http.get.mockImplementation(async () => page(created ? [key()] : []));
    http.post.mockImplementation(
      async (_path: string, body: { name: string; scopes: string[] }) => {
        created = true;
        return { data: { ...key({ name: body.name, scopes: body.scopes }), key: SECRET } };
      },
    );
    const { queryClient } = renderWithProviders(<ApiKeysSettings />);

    await screen.findByText('No API keys');
    await user.click(screen.getByRole('button', { name: 'Create API key' }));
    const dialog = screen.getByRole('dialog', { name: 'Create API key' });
    await user.type(within(dialog).getByLabelText(/^Name/), 'CI pipeline');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Issues' }));
    await user.selectOptions(within(dialog).getByLabelText('Expiration'), 'never');
    await user.click(within(dialog).getByRole('button', { name: 'Create API key' }));

    const reveal = await screen.findByRole('dialog', { name: 'API key “CI pipeline” created' });
    expect(within(reveal).getByLabelText('API key')).toHaveValue(SECRET);
    expect(within(reveal).getByRole('note')).toHaveTextContent('will not be shown again');
    const body = http.post.mock.calls[0]![1] as Record<string, unknown>;
    expect(body).toEqual({
      name: 'CI pipeline',
      scopes: ['read', 'issues:write'],
      expiresAt: undefined,
    });

    await user.click(within(reveal).getByRole('button', { name: 'I have copied it' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await screen.findByText('CI pipeline');
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(cacheDump(queryClient)).not.toContain(SECRET);
    // Only the public prefix is listed.
    expect(screen.getByText('nxk_abcdefgh_…')).toBeInTheDocument();
  });

  it('requires a scope and validates custom expiry dates before calling the API', async () => {
    const user = userEvent.setup();
    http.get.mockResolvedValue(page([]));
    renderWithProviders(<ApiKeysSettings />);
    await user.click(await screen.findByRole('button', { name: 'Create API key' }));
    const dialog = screen.getByRole('dialog', { name: 'Create API key' });
    await user.type(within(dialog).getByLabelText(/^Name/), 'x');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Read' }));
    await user.click(within(dialog).getByRole('button', { name: 'Create API key' }));
    expect(within(dialog).getByText('Select at least one scope')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Read' }));
    await user.selectOptions(within(dialog).getByLabelText('Expiration'), 'custom');
    await user.click(within(dialog).getByRole('button', { name: 'Create API key' }));
    expect(within(dialog).getByText('Choose a date')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('maps server validation errors to fields', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api/client');
    http.get.mockResolvedValue(page([]));
    http.post.mockRejectedValue(
      new ApiError(400, 'validation_error', 'Invalid', {
        issues: [{ path: 'body.name', message: 'Too long' }],
      }),
    );
    renderWithProviders(<ApiKeysSettings />);
    await user.click(await screen.findByRole('button', { name: 'Create API key' }));
    const dialog = screen.getByRole('dialog', { name: 'Create API key' });
    await user.type(within(dialog).getByLabelText(/^Name/), 'x');
    await user.click(within(dialog).getByRole('button', { name: 'Create API key' }));
    expect(await within(dialog).findByText('Too long')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Name/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('admins see owners and can revoke others’ keys; members only rename/revoke their own', async () => {
    const other = key({
      id: '0190a3b4-0000-7000-8000-000000000102',
      name: 'Someone else',
      createdBy: { id: '0190a3b4-0000-7000-8000-0000000000ff', name: 'Bo', avatarUrl: null },
    });
    http.get.mockResolvedValue(page([key(), other]));
    const { unmount } = renderWithProviders(<ApiKeysSettings />);
    await screen.findByText('Someone else');
    expect(screen.getByText('Created by Bo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revoke Someone else' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rename Someone else' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Rename CI pipeline' })).toBeInTheDocument();
    expect(http.get.mock.calls[0]![1]).toMatchObject({ includeRevoked: 'false' });
    unmount();

    session.role = 'member';
    http.get.mockClear();
    renderWithProviders(<ApiKeysSettings />);
    await screen.findByText('CI pipeline');
    expect(screen.queryByRole('switch', { name: 'Only my keys' })).toBeNull();
    expect(http.get.mock.calls[0]![1]).toMatchObject({ mine: 'true' });
  });
});
