import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '@/lib/i18n/provider';
import type * as ClientModule from '../client';
import type { IssueListData } from '../issues';
import {
  makeIssue,
  STATES,
  summary,
  TEAM_A,
  TEAM_B,
  uuid,
} from '@/components/issues/__tests__/fixtures';

const ORG = uuid(1);
const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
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
  http: { post: mocks.post, patch: mocks.patch, get: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/components/ui/toast', () => ({ toast: mocks.toast }));
vi.mock('@/lib/realtime/provider', () => ({
  useRealtime: () => ({ subscribe: () => () => undefined }),
}));

const { ApiError } = await import('../client');
const { issueKeys, pendingOpsFor, useIssueMutations } = await import('../issues');

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const key = issueKeys.list(ORG, { filters: {}, sort: 'sortOrder', order: 'asc' });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <I18nProvider initialLocale="en">{children}</I18nProvider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useIssueMutations(), { wrapper });
  return { qc, key, m: result.current, store: pendingOpsFor(qc) };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useIssueMutations', () => {
  it('move: optimistic op while in flight, rollback + toast on failure', async () => {
    const { qc, key, m, store } = setup();
    const issue = makeIssue({ n: 1, state: summary(STATES[1]!) });
    qc.setQueryData<IssueListData>(key, { issues: [issue], truncated: false });
    const d = deferred<never>();
    mocks.post.mockReturnValueOnce(d.promise);
    let done!: Promise<unknown>;
    act(() => {
      done = m
        .move(issue, { stateId: STATES[2]!.id }, { state: summary(STATES[2]!), sortOrder: 5 })
        .catch(() => 'failed');
    });
    expect(store.has(issue.id)).toBe(true);
    await act(async () => {
      d.reject(new ApiError(422, 'validation_error', 'Not in the target column'));
      expect(await done).toBe('failed');
    });
    expect(store.has(issue.id)).toBe(false);
    expect(qc.getQueryData<IssueListData>(key)!.issues[0]).toEqual(issue);
    expect(mocks.toast.error).toHaveBeenCalledWith(expect.stringContaining('ENG-1'));
  });

  it('serializes writes to the same issue (second request waits for the first)', async () => {
    const { qc, key, m } = setup();
    const issue = makeIssue({ n: 2, version: 1 });
    qc.setQueryData<IssueListData>(key, { issues: [issue], truncated: false });
    const first = deferred<{ data: unknown }>();
    mocks.post.mockReturnValueOnce(first.promise);
    mocks.post.mockResolvedValueOnce({
      data: { ...issue, state: summary(STATES[3]!), version: 3 },
    });
    let a!: Promise<unknown>;
    let b!: Promise<unknown>;
    act(() => {
      a = m.move(issue, { stateId: STATES[2]!.id }, { state: summary(STATES[2]!), sortOrder: 1 });
      b = m.move(issue, { stateId: STATES[3]!.id }, { state: summary(STATES[3]!), sortOrder: 2 });
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.post).toHaveBeenCalledTimes(1);
    await act(async () => {
      first.resolve({ data: { ...issue, state: summary(STATES[2]!), version: 2 } });
      await a;
      await b;
    });
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(qc.getQueryData<IssueListData>(key)!.issues[0]).toMatchObject({
      version: 3,
      state: summary(STATES[3]!),
    });
  });

  it('update: retries a 409 caused by an unrelated edit with the fresh version', async () => {
    const { qc, key, m } = setup();
    const issue = makeIssue({ n: 3, priority: 2, version: 4 });
    qc.setQueryData<IssueListData>(key, { issues: [issue], truncated: false });
    const current = { ...issue, title: 'edited elsewhere', version: 5 };
    mocks.patch
      .mockRejectedValueOnce(new ApiError(409, 'version_conflict', 'conflict', { current }))
      .mockResolvedValueOnce({ data: { ...current, priority: 1, version: 6 } });
    await act(async () => {
      await m.update(issue, { priority: 1 });
    });
    expect(mocks.patch.mock.calls.map((c) => (c[1] as { version: number }).version)).toEqual([
      4, 5,
    ]);
    expect(mocks.toast.error).not.toHaveBeenCalled();
    expect(qc.getQueryData<IssueListData>(key)!.issues[0]).toMatchObject({
      priority: 1,
      version: 6,
    });
  });

  it('update: a real conflict shows the latest version and toasts', async () => {
    const { qc, key, m, store } = setup();
    const issue = makeIssue({ n: 4, priority: 2, version: 4 });
    qc.setQueryData<IssueListData>(key, { issues: [issue], truncated: false });
    const current = { ...issue, priority: 3, version: 5 };
    mocks.patch.mockRejectedValueOnce(
      new ApiError(409, 'version_conflict', 'conflict', { current }),
    );
    await act(async () => {
      await m.update(issue, { priority: 1 }).catch(() => undefined);
    });
    expect(mocks.patch).toHaveBeenCalledTimes(1);
    expect(store.has(issue.id)).toBe(false);
    expect(qc.getQueryData<IssueListData>(key)!.issues[0]).toMatchObject({
      priority: 3,
      version: 5,
    });
    expect(mocks.toast.error).toHaveBeenCalledWith(
      expect.stringContaining('changed by someone else'),
    );
  });

  it('bulk: one request per team patch, local failures for unresolvable teams', async () => {
    const { qc, key, m } = setup();
    const a = makeIssue({ n: 5 });
    const b = makeIssue({ n: 6 });
    const c = makeIssue({ n: 7, team: TEAM_B });
    qc.setQueryData<IssueListData>(key, { issues: [a, b, c], truncated: false });
    mocks.post.mockResolvedValueOnce({
      updated: [a.id],
      failed: [{ id: b.id, code: 'forbidden' }],
    });
    let result!: Awaited<ReturnType<typeof m.bulk>>;
    await act(async () => {
      result = await m.bulk([a, b, c], (teamId) => (teamId === TEAM_A.id ? { priority: 1 } : null));
    });
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.post.mock.calls[0]![1]).toEqual({
      issueIds: [a.id, b.id],
      patch: { priority: 1 },
    });
    expect(result.updated).toEqual([a.id]);
    expect(result.failed).toEqual([
      { id: c.id, code: 'invalid_state' },
      { id: b.id, code: 'forbidden' },
    ]);
    const cached = qc.getQueryData<IssueListData>(key)!.issues;
    expect(cached.find((i) => i.id === a.id)!.priority).toBe(1);
    expect(cached.find((i) => i.id === b.id)!.priority).toBe(0);
  });
});
