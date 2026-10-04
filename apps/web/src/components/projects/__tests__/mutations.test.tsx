import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeEvent } from '@nexus/shared/realtime';
import type * as ClientModule from '@/lib/api/client';
import { I18nProvider } from '@/lib/i18n/provider';
import type { ProjectDetail } from '@/lib/api/projects';
import { detail, milestone, ORG_ID, PROJECT_ID, project } from './fixtures';

const m = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
  rooms: new Map<string, (e: RealtimeEvent) => void>(),
}));

vi.mock('@/lib/org/org-provider', () => ({
  useOrgId: () => '0190a1b2-c3d4-7e5f-8a9b-00000000000a',
  orgKeys: {
    all: (o: string) => ['org', o],
    members: (o: string) => ['org', o, 'members'],
  },
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof ClientModule>()),
  http: { get: m.get, post: m.post, patch: m.patch, delete: m.del },
}));
vi.mock('@/components/ui/toast', () => ({ toast: m.toast }));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({
    subscribe: (room: string, handler: (e: RealtimeEvent) => void) => {
      m.rooms.set(room, handler);
      return () => m.rooms.delete(room);
    },
  }),
  useInvalidateOn: () => undefined,
  useRealtimeRoom: (room: string | null, handler: (e: RealtimeEvent) => void) => {
    if (room) m.rooms.set(room, handler);
  },
}));

const { ApiError } = await import('@/lib/api/client');
const {
  projectKeys,
  useMilestoneMutations,
  useProjectListRealtime,
  useProjectRealtime,
  useUpdateMutations,
  useUpdateProject,
} = await import('@/lib/api/projects');

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup<T>(hook: () => T, initial: ProjectDetail) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const key = projectKeys.detail(ORG_ID, PROJECT_ID);
  qc.setQueryData(key, initial);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en" timeZone="UTC">
        {children}
      </I18nProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(hook, { wrapper });
  const current = () => qc.getQueryData<ProjectDetail>(key)!;
  return { qc, key, result, current };
}

const fail = () => new ApiError(422, 'validation_error', 'Nope');

beforeEach(() => {
  vi.clearAllMocks();
  m.rooms.clear();
});
afterEach(cleanup);

describe('milestone mutations', () => {
  const a = milestone({ id: 'a', name: 'Alpha', targetDate: '2026-10-10', position: 1 });
  const b = milestone({ id: 'b', name: 'Beta', targetDate: null, position: 2 });

  it('date change is optimistic and rolled back (with a toast) when the server refuses', async () => {
    const { result, current } = setup(
      () => useMilestoneMutations(PROJECT_ID),
      detail({ milestones: [a, b] }),
    );
    const d = deferred<never>();
    m.patch.mockReturnValueOnce(d.promise);
    act(() => result.current.update.mutate({ id: 'a', patch: { targetDate: '2026-10-12' } }));
    await waitFor(() => expect(current().milestones[0]!.targetDate).toBe('2026-10-12'));
    expect(m.patch).toHaveBeenCalledWith(expect.stringMatching(/\/projects\/.+\/milestones\/a$/), {
      targetDate: '2026-10-12',
    });
    await act(async () => d.reject(fail()));
    await waitFor(() => expect(current().milestones[0]!.targetDate).toBe('2026-10-10'));
    expect(m.toast.error).toHaveBeenCalledWith(expect.stringContaining('Nope'));
  });

  it('date change keeps the server answer on success', async () => {
    const { result, current } = setup(
      () => useMilestoneMutations(PROJECT_ID),
      detail({ milestones: [a, b] }),
    );
    m.patch.mockResolvedValueOnce({ data: { ...a, targetDate: '2026-10-12', position: 7 } });
    await act(async () => {
      await result.current.update.mutateAsync({ id: 'a', patch: { targetDate: '2026-10-12' } });
    });
    expect(current().milestones[0]).toMatchObject({ targetDate: '2026-10-12', position: 7 });
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it('reorder is optimistic; failure restores the previous order', async () => {
    const c = milestone({ id: 'c', name: 'Gamma', position: 3 });
    const { result, current } = setup(
      () => useMilestoneMutations(PROJECT_ID),
      detail({ milestones: [a, b, c] }),
    );
    const d = deferred<never>();
    m.post.mockReturnValueOnce(d.promise);
    act(() => result.current.move.mutate({ id: 'c', afterId: null }));
    await waitFor(() => expect(current().milestones.map((x) => x.id)).toEqual(['c', 'a', 'b']));
    expect(m.post).toHaveBeenCalledWith(expect.stringMatching(/milestones\/c\/move$/), {
      afterId: null,
    });
    await act(async () => d.reject(fail()));
    await waitFor(() => expect(current().milestones.map((x) => x.id)).toEqual(['a', 'b', 'c']));
    expect(m.toast.error).toHaveBeenCalled();
  });

  it('create appends the server milestone; delete removes it', async () => {
    const { result, current } = setup(
      () => useMilestoneMutations(PROJECT_ID),
      detail({ milestones: [a] }),
    );
    m.post.mockResolvedValueOnce({ data: b });
    await act(async () => {
      await result.current.create.mutateAsync({ name: 'Beta' });
    });
    expect(current().milestones.map((x) => x.id)).toEqual(['a', 'b']);
    m.del.mockResolvedValueOnce(undefined);
    await act(async () => {
      await result.current.remove.mutateAsync('a');
    });
    expect(current().milestones.map((x) => x.id)).toEqual(['b']);
  });
});

describe('project property edits', () => {
  it('status change is optimistic and only the changed field is rolled back', async () => {
    const { result, current, qc, key } = setup(() => useUpdateProject(PROJECT_ID), detail());
    const d = deferred<never>();
    m.patch.mockReturnValueOnce(d.promise);
    act(() => result.current.mutate({ status: 'paused' }));
    await waitFor(() => expect(current().status).toBe('paused'));
    // A concurrent rename (e.g. realtime) must survive the rollback.
    qc.setQueryData<ProjectDetail>(key, (p) => (p ? { ...p, name: 'Renamed elsewhere' } : p));
    await act(async () => d.reject(fail()));
    await waitFor(() => expect(current().status).toBe('started'));
    expect(current().name).toBe('Renamed elsewhere');
    expect(m.toast.error).toHaveBeenCalledWith('Could not update the project: Nope');
  });
});

describe('updates', () => {
  it('posting an update sets the project health', async () => {
    const { result, current } = setup(() => useUpdateMutations(PROJECT_ID), detail());
    m.post.mockResolvedValueOnce({
      data: {
        id: 'u1',
        projectId: PROJECT_ID,
        health: 'at_risk',
        body: { type: 'doc', content: [] },
        author: null,
        edited: false,
        createdAt: '2026-10-04T00:00:00.000Z',
        updatedAt: '2026-10-04T00:00:00.000Z',
      },
    });
    await act(async () => {
      await result.current.post.mutateAsync({
        health: 'at_risk',
        body: { type: 'doc', content: [{ type: 'paragraph' }] },
      });
    });
    expect(current().health).toBe('at_risk');
  });
});

describe('useProjectRealtime', () => {
  const room = `project:${PROJECT_ID}`;
  const emit = (type: string, data: unknown) =>
    act(() => m.rooms.get(room)!({ type, orgId: ORG_ID, actorId: 'x', data } as RealtimeEvent));

  it('patches the detail from a project snapshot without refetching', () => {
    const base = detail();
    const { current } = setup(() => useProjectRealtime(PROJECT_ID), base);
    emit('project.updated', {
      project: {
        id: PROJECT_ID,
        name: 'Apollo 2',
        icon: '🚀',
        color: null,
        status: 'paused',
        health: 'off_track',
        leadId: null,
        startDate: base.startDate,
        targetDate: '2027-01-01',
        archivedAt: null,
        updatedAt: '2026-10-04T00:00:00.000Z',
      },
      changedFields: ['name', 'status', 'targetDate'],
    });
    expect(current()).toMatchObject({
      name: 'Apollo 2',
      icon: '🚀',
      status: 'paused',
      health: 'off_track',
      targetDate: '2027-01-01',
    });
    expect(m.get).not.toHaveBeenCalled();
  });

  it('removes deleted milestones and applies update health', () => {
    const { current } = setup(
      () => useProjectRealtime(PROJECT_ID),
      detail({ milestones: [milestone({ id: 'a' }), milestone({ id: 'b' })] }),
    );
    emit('milestone.deleted', { projectId: PROJECT_ID, milestoneId: 'a' });
    expect(current().milestones.map((x) => x.id)).toEqual(['b']);
    emit('project_update.created', { projectId: PROJECT_ID, updateId: 'u', health: 'at_risk' });
    expect(current().health).toBe('at_risk');
  });

  it('re-reads milestones (not the whole project) after milestone changes', async () => {
    vi.useFakeTimers();
    try {
      const { current } = setup(
        () => useProjectRealtime(PROJECT_ID),
        detail({ milestones: [milestone({ id: 'a' })] }),
      );
      const fresh = [milestone({ id: 'a', name: 'Renamed' }), milestone({ id: 'n' })];
      m.get.mockResolvedValue({ data: fresh });
      emit('milestone.created', { projectId: PROJECT_ID, milestoneId: 'n' });
      emit('milestone.updated', { projectId: PROJECT_ID, milestoneId: 'a' });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      expect(m.get).toHaveBeenCalledTimes(1); // debounced
      expect(m.get).toHaveBeenCalledWith(expect.stringMatching(/\/milestones$/));
      expect(current().milestones.map((x) => x.name)).toEqual(['Renamed', fresh[1]!.name]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('useProjectListRealtime', () => {
  it('subscribes to the listed projects and patches every cached list from snapshots', () => {
    const a = project({ id: PROJECT_ID, name: 'A', status: 'planned' });
    const b = project({ name: 'B' });
    const { qc } = setup(() => useProjectListRealtime([a.id, b.id]), detail());
    const keyAll = projectKeys.list(ORG_ID, {});
    const keyPlanned = projectKeys.list(ORG_ID, { status: ['planned'] });
    qc.setQueryData(keyAll, { projects: [a, b], truncated: false });
    qc.setQueryData(keyPlanned, { projects: [a], truncated: false });
    expect([...m.rooms.keys()]).toEqual([`project:${a.id}`, `project:${b.id}`]);

    act(() =>
      m.rooms.get(`project:${a.id}`)!({
        type: 'project.updated',
        orgId: ORG_ID,
        actorId: 'x',
        data: {
          project: {
            id: a.id,
            name: 'A2',
            icon: null,
            color: null,
            status: 'started',
            health: null,
            leadId: null,
            startDate: a.startDate,
            targetDate: a.targetDate,
            archivedAt: null,
            updatedAt: '2026-10-04T00:00:00.000Z',
          },
          changedFields: ['name', 'status'],
        },
      } as RealtimeEvent),
    );
    const all = qc.getQueryData<{ projects: Array<{ name: string; status: string }> }>(keyAll)!;
    expect(all.projects.map((p) => [p.name, p.status])).toEqual([
      ['A2', 'started'],
      ['B', 'started'],
    ]);
    // The planned-only cache holds the patched project too; the page filters it out client-side.
    expect(
      qc.getQueryData<{ projects: Array<{ name: string }> }>(keyPlanned)!.projects[0]!.name,
    ).toBe('A2');

    act(() =>
      m.rooms.get(`project:${b.id}`)!({
        type: 'project.deleted',
        orgId: ORG_ID,
        actorId: 'x',
        data: { projectId: b.id },
      } as RealtimeEvent),
    );
    expect(
      qc.getQueryData<{ projects: Array<{ id: string }> }>(keyAll)!.projects.map((p) => p.id),
    ).toEqual([a.id]);
  });
});
