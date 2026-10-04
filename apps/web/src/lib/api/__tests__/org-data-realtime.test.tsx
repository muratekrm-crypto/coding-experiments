import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import type * as ClientModule from '../client';

/**
 * OrgDataRealtime keeps project pickers fresh from the rooms the server actually announces
 * project changes to (linked teams' rooms, the user's own room) — never the org room — and
 * refreshes only list-like project caches, once per burst.
 */

const ORG = '00000000-0000-4000-8000-000000000001';
const OTHER_ORG = '00000000-0000-4000-8000-000000000002';
const USER = '00000000-0000-4000-8000-0000000000a1';
const TEAM = '00000000-0000-4000-8000-0000000000b1';
const PROJECT = '00000000-0000-4000-8000-0000000000c1';

const m = vi.hoisted(() => ({
  get: vi.fn(),
  rooms: new Map<string, Set<(e: RealtimeEvent) => void>>(),
}));

vi.mock('@/lib/org/org-provider', () => ({
  useOrgId: () => '00000000-0000-4000-8000-000000000001',
  orgKeys: {
    all: (o: string) => ['org', o],
    members: (o: string) => ['org', o, 'members'],
  },
}));
vi.mock('../client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/lib/realtime/provider', async () => {
  const { useEffect, useRef } = await import('react');
  const { useQueryClient } = await import('@tanstack/react-query');
  function useRealtimeRoom(room: string | null, handler: (e: RealtimeEvent) => void) {
    const ref = useRef(handler);
    useEffect(() => {
      ref.current = handler;
    });
    useEffect(() => {
      if (!room) return;
      const h = (e: RealtimeEvent) => ref.current(e);
      const set = m.rooms.get(room) ?? new Set();
      set.add(h);
      m.rooms.set(room, set);
      return () => void set.delete(h);
    }, [room]);
  }
  function useInvalidateOn(
    room: string | null,
    types: readonly string[] | '*',
    keys: ReadonlyArray<readonly unknown[]>,
  ) {
    const qc = useQueryClient();
    useRealtimeRoom(room, (e) => {
      if (types !== '*' && !types.includes(e.type)) return;
      for (const key of keys) void qc.invalidateQueries({ queryKey: key });
    });
  }
  return { useRealtimeRoom, useInvalidateOn };
});

const { OrgDataRealtime } = await import('../org-data');

const emit = (room: string, type: string, orgId = ORG) =>
  act(() => {
    for (const h of m.rooms.get(room) ?? [])
      h({ type, orgId, actorId: null, data: { project: { id: PROJECT } } } as RealtimeEvent);
  });

const OPTIONS = ['org', ORG, 'projects', 'options'];
const LIST = ['org', ORG, 'projects', 'list', {}];
const DETAIL = ['org', ORG, 'projects', 'detail', PROJECT];

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  for (const key of [OPTIONS, LIST, DETAIL]) qc.setQueryData(key, []);
  const spy = vi.spyOn(qc, 'invalidateQueries');
  render(
    <QueryClientProvider client={qc}>
      <OrgDataRealtime userId={USER} />
    </QueryClientProvider>,
  );
  const invalidated = (key: unknown[]) => qc.getQueryState(key)?.isInvalidated ?? false;
  return { qc, spy, invalidated };
}

beforeEach(() => {
  vi.clearAllMocks();
  m.rooms.clear();
  m.get.mockImplementation((url: string) =>
    Promise.resolve(
      url.endsWith('/teams')
        ? { data: [{ id: TEAM, key: 'ENG', name: 'Eng', myRole: 'member' }] }
        : { data: [] },
    ),
  );
});
afterEach(cleanup);

describe('OrgDataRealtime project events', () => {
  it.each([
    'project.created',
    'project.updated',
    'project.archived',
    'project.unarchived',
    'project.deleted',
  ])('%s in a team room refreshes pickers and lists, not project details', async (type) => {
    const { invalidated } = setup();
    await waitFor(() => expect(m.rooms.get(`team:${TEAM}`)?.size).toBeGreaterThan(0));
    emit(`team:${TEAM}`, type);
    await waitFor(() => expect(invalidated(OPTIONS)).toBe(true));
    expect(invalidated(LIST)).toBe(true);
    expect(invalidated(DETAIL)).toBe(false);
  });

  it('listens to the user room for this organization only', async () => {
    const { invalidated } = setup();
    emit(`user:${USER}`, 'project.archived', OTHER_ORG);
    await new Promise((r) => setTimeout(r, 400));
    expect(invalidated(OPTIONS)).toBe(false);
    emit(`user:${USER}`, 'project.archived');
    await waitFor(() => expect(invalidated(OPTIONS)).toBe(true));
  });

  it('ignores project events in the org room (the server never publishes them there)', async () => {
    const { invalidated } = setup();
    emit(`org:${ORG}`, 'project.updated');
    emit(`org:${ORG}`, 'project.created');
    await new Promise((r) => setTimeout(r, 400));
    expect(invalidated(OPTIONS)).toBe(false);
  });

  it('coalesces one announcement reaching several rooms into one refresh', async () => {
    const { spy } = setup();
    await waitFor(() => expect(m.rooms.get(`team:${TEAM}`)?.size).toBeGreaterThan(0));
    emit(`team:${TEAM}`, 'project.updated');
    emit(`user:${USER}`, 'project.updated');
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 400));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
