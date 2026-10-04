import type { RealtimeEvent } from '@nexus/shared/realtime';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { meQueryKey } from '@/lib/auth/auth-provider';
import { MembershipSync } from '../membership-sync';

const m = vi.hoisted(() => ({ handlers: new Map<string, (event: RealtimeEvent) => void>() }));

vi.mock('@/lib/realtime/provider', () => ({
  useRealtimeRoom: (room: string | null, handler: (event: RealtimeEvent) => void) => {
    if (room) m.handlers.set(room, handler);
  },
}));

const ORG = '0190f5d6-0000-7000-8000-000000000001';
const OTHER_ORG = '0190f5d6-0000-7000-8000-000000000002';
const USER = '0190f5d6-0000-7000-8000-0000000000aa';

const me = (orgIds: string[]) => ({
  user: { id: USER, name: 'Blake', email: 'b@example.test' },
  memberships: orgIds.map((id, i) => ({
    organizationId: id,
    slug: `org-${i}`,
    name: `Org ${i}`,
    role: 'member',
  })),
});

const event = (type: string, orgId = ORG): RealtimeEvent => ({
  id: 'evt',
  type,
  orgId,
  actorId: null,
  data: {},
  ts: new Date().toISOString(),
});

/** The session's memberships as `me` returns them after the change (re-read on the event). */
function setup(memberships: string[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  qc.setQueryData(meQueryKey, me(memberships));
  qc.setQueryData(['org', ORG, 'issues', 'list'], ['cached']);
  qc.setQueryData(['org', OTHER_ORG, 'teams'], ['kept']);
  const invalidate = vi.spyOn(qc, 'invalidateQueries').mockResolvedValue();
  render(
    <QueryClientProvider client={qc}>
      <MembershipSync userId={USER} />
    </QueryClientProvider>,
  );
  return { qc, invalidated: () => invalidate.mock.calls.map(([f]) => f?.queryKey) };
}

const emit = (e: RealtimeEvent) => act(() => m.handlers.get(`user:${USER}`)!(e));

describe('MembershipSync', () => {
  beforeEach(() => {
    m.handlers.clear();
    vi.clearAllMocks();
  });

  it('listens on the personal room', () => {
    setup([ORG]);
    expect([...m.handlers.keys()]).toEqual([`user:${USER}`]);
  });

  it('a role change re-reads the memberships and refetches the organization data', async () => {
    const { qc, invalidated } = setup([ORG]);
    await emit(event('membership.updated'));
    await waitFor(() => expect(invalidated()).toEqual([meQueryKey, ['org', ORG]]));
    expect(qc.getQueryData(['org', ORG, 'issues', 'list'])).toEqual(['cached']);
  });

  it('removal drops the organization data (the gate then shows "not found")', async () => {
    const { qc, invalidated } = setup([OTHER_ORG]);
    await emit(event('membership.removed'));
    await waitFor(() => expect(qc.getQueryData(['org', ORG, 'issues', 'list'])).toBeUndefined());
    expect(invalidated()).toEqual([meQueryKey]);
    expect(qc.getQueryData(['org', OTHER_ORG, 'teams'])).toEqual(['kept']);
  });

  it('ignores other personal events', async () => {
    const { invalidated } = setup([ORG]);
    await emit(event('notification.created'));
    expect(invalidated()).toEqual([]);
  });
});
