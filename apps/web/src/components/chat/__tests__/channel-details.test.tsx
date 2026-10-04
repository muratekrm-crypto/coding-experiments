import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import { ADA, BO, CHANNEL, channel, ME } from './fixtures';

/** Channel details: confirmations for removing members and archiving (bug hunt round 5). */

const ORG = '00000000-0000-4000-8000-0000000000aa';
const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/org/org-provider', async () => {
  const { can } = await import('@nexus/shared/authz');
  const value = {
    org: { organizationId: '00000000-0000-4000-8000-0000000000aa', slug: 'acme', role: 'member' },
    can: (action: never, resource: never) =>
      can({ userId: '00000000-0000-4000-8000-000000000001', role: 'member' }, action, resource)
        .allowed,
  };
  return {
    useOrg: () => value,
    useOrgId: () => value.org.organizationId,
    orgKeys: { members: (o: string) => ['org', o, 'members'] },
  };
});
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: vi.fn(), delete: m.del },
}));
vi.mock('@/lib/realtime/provider', () => ({
  useInvalidateOn: () => undefined,
  useRealtimeRoom: () => undefined,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));

const { ChannelDetailsDialog } = await import('../channel-details-dialog');

const member = (userId: string, name: string, role: 'admin' | 'member' = 'member') => ({
  userId,
  name,
  avatarUrl: null,
  role,
  joinedAt: '2026-10-01T09:00:00.000Z',
});

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
beforeEach(() => {
  vi.clearAllMocks();
  m.get.mockImplementation(async (path: string) => {
    if (path.endsWith(`/channels/${CHANNEL}/members`))
      return {
        data: [member(ME, 'Me', 'admin'), member(ADA, 'Ada'), member(BO, 'Bo')],
        pageInfo: { nextCursor: null },
      };
    return { data: [], pageInfo: { nextCursor: null, hasMore: false } };
  });
});
afterEach(cleanup);

function renderDialog(type: 'public' | 'private', initialTab: 'members' | 'settings') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ch = channel({
    type,
    createdById: ME,
    membership: {
      role: 'admin',
      lastReadSeq: 10,
      lastReadAt: null,
      muted: false,
      joinedAt: '2026-10-01T09:00:00.000Z',
    },
  });
  render(
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">
        <ChannelDetailsDialog
          channel={ch}
          myUserId={ME}
          open
          onOpenChange={() => undefined}
          initialTab={initialTab}
        />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe('ChannelDetailsDialog', { timeout: 30_000 }, () => {
  it('asks before removing a member of a private channel; cancel keeps them', async () => {
    const user = userEvent.setup();
    m.del.mockResolvedValue(undefined);
    renderDialog('private', 'members');
    await user.click(await screen.findByRole('button', { name: 'Remove Ada from the channel' }));
    const confirm = await screen.findByRole('dialog', { name: 'Remove Ada from #general?' });
    expect(confirm).toHaveTextContent('This channel is private');
    expect(confirm).toHaveTextContent('until someone adds them again');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Remove Ada from #general?' })).toBeNull(),
    );
    expect(m.del).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Remove Ada from the channel' }));
    const again = await screen.findByRole('dialog', { name: 'Remove Ada from #general?' });
    await user.click(within(again).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(m.del).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/channels/${CHANNEL}/members/${ADA}`),
    );
    expect(m.toast.success).toHaveBeenCalledWith('Ada was removed');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Remove Ada from #general?' })).toBeNull(),
    );
  });

  it('explains that members can rejoin a public channel', async () => {
    const user = userEvent.setup();
    renderDialog('public', 'members');
    await user.click(await screen.findByRole('button', { name: 'Remove Bo from the channel' }));
    const confirm = await screen.findByRole('dialog', { name: 'Remove Bo from #general?' });
    expect(confirm).toHaveTextContent('can rejoin the channel at any time');
    expect(confirm).not.toHaveTextContent('cannot be undone');
  });

  it('archiving is presented as reversible (no "cannot be undone")', async () => {
    const user = userEvent.setup();
    m.post.mockResolvedValue({ data: channel({ archivedAt: '2026-10-04T10:00:00.000Z' }) });
    renderDialog('public', 'settings');
    await user.click(await screen.findByRole('button', { name: 'Archive channel' }));
    const confirm = await screen.findByRole('dialog', { name: 'Archive #general?' });
    expect(confirm).toHaveTextContent('Admins can unarchive it later');
    expect(confirm).not.toHaveTextContent('This action cannot be undone.');
    await user.click(within(confirm).getByRole('button', { name: 'Archive channel' }));
    await waitFor(() =>
      expect(m.post).toHaveBeenCalledWith(`/api/v1/orgs/${ORG}/channels/${CHANNEL}/archive`),
    );
  });
});
