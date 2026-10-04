import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  applyIssuePatch,
  applyPendingOps,
  DeletedIssuesStore,
  deletedIssuesFor,
  findCachedIssue,
  isSafeToRetry,
  issueKeys,
  mergeFreshList,
  normalizeListQuery,
  optimisticSortOrder,
  PendingOpsStore,
  replaceIssueInList,
  toListParams,
  toSummary,
  updateIssueCaches,
  writeIssue,
  type IssueListData,
  type IssueSummary,
} from '../issues';
import { makeIssue, STATES, summary, uuid } from '@/components/issues/__tests__/fixtures';

const ORG = uuid(1);
const TODO = summary(STATES[1]!);
const DOING = summary(STATES[2]!);
const DONE = summary(STATES[3]!);

/** A list cache + overlay store, mirroring what useIssueList renders. */
function harness(issues: IssueSummary[]) {
  const qc = new QueryClient();
  const key = issueKeys.list(ORG, { filters: {}, sort: 'sortOrder', order: 'asc' });
  qc.setQueryData<IssueListData>(key, { issues, truncated: false });
  const store = new PendingOpsStore();
  const cached = () => qc.getQueryData<IssueListData>(key)!.issues;
  return {
    qc,
    store,
    /** What the UI shows: server cache with pending ops applied. */
    view: () => applyPendingOps(cached(), store.snapshot()),
    /** A refetch landing (computed at some earlier server state). */
    refetch: (fresh: IssueSummary[]) =>
      qc.setQueryData<IssueListData>(key, {
        issues: mergeFreshList(fresh, cached()),
        truncated: false,
      }),
    one: (id: string) => applyPendingOps(cached(), store.snapshot()).find((i) => i.id === id),
  };
}

const moveOp = (state: IssueSummary['state'], sortOrder: number) => (i: IssueSummary) => ({
  ...i,
  state,
  sortOrder,
});

describe('optimistic overlay: races', () => {
  it('a refetch landing during an in-flight move does not yank the card back', () => {
    const issue = makeIssue({ n: 1, state: TODO, version: 5 });
    const h = harness([issue]);
    const op = h.store.add([issue.id], moveOp(DOING, 10));
    // Realtime refetch computed before the server applied the move (still Todo, v5).
    h.refetch([{ ...issue, title: 'renamed by someone else', version: 5 }]);
    expect(h.one(issue.id)).toMatchObject({ state: DOING, title: 'renamed by someone else' });
    // The move succeeds (server v6), op removed.
    writeIssue(h.qc, ORG, { ...issue, state: DOING, sortOrder: 10, version: 6 });
    h.store.remove(op);
    expect(h.one(issue.id)).toMatchObject({ state: DOING, sortOrder: 10, version: 6 });
  });

  it('a stale refetch arriving after the success keeps the newer version', () => {
    const issue = makeIssue({ n: 2, state: TODO, version: 5 });
    const h = harness([issue]);
    writeIssue(h.qc, ORG, { ...issue, state: DOING, version: 6 });
    h.refetch([{ ...issue, version: 5 }]); // computed before the move committed
    expect(h.one(issue.id)).toMatchObject({ state: DOING, version: 6 });
    // A genuinely newer refetch wins.
    h.refetch([{ ...issue, state: DONE, version: 7 }]);
    expect(h.one(issue.id)).toMatchObject({ state: DONE, version: 7 });
  });

  it('rolling back an earlier move does not undo a later move that already succeeded', () => {
    const issue = makeIssue({ n: 3, state: TODO, version: 1 });
    const h = harness([issue]);
    const first = h.store.add([issue.id], moveOp(DOING, 2));
    const second = h.store.add([issue.id], moveOp(DONE, 3));
    expect(h.one(issue.id)?.state).toEqual(DONE);
    // Second move succeeds first.
    writeIssue(h.qc, ORG, { ...issue, state: DONE, sortOrder: 3, version: 2 });
    h.store.remove(second);
    // First move fails → its op is dropped (= rollback of only that op).
    h.store.remove(first);
    expect(h.one(issue.id)).toMatchObject({ state: DONE, version: 2 });
  });

  it('two quick moves: out-of-order answers cannot regress the card', () => {
    const issue = makeIssue({ n: 4, state: TODO, version: 1 });
    const h = harness([issue]);
    const a = h.store.add([issue.id], moveOp(DOING, 2));
    const b = h.store.add([issue.id], moveOp(DONE, 3));
    expect(h.view()[0]!.state).toEqual(DONE);
    writeIssue(h.qc, ORG, { ...issue, state: DONE, version: 3 }); // answer to b
    h.store.remove(b);
    writeIssue(h.qc, ORG, { ...issue, state: DOING, version: 2 }); // late answer to a
    h.store.remove(a);
    expect(h.one(issue.id)).toMatchObject({ state: DONE, version: 3 });
  });

  it('a failed move with no other ops restores the server state exactly', () => {
    const issue = makeIssue({ n: 5, state: TODO, sortOrder: 7 });
    const h = harness([issue]);
    const op = h.store.add([issue.id], moveOp(DOING, 1));
    expect(h.one(issue.id)?.state).toEqual(DOING);
    h.store.remove(op);
    expect(h.one(issue.id)).toEqual(issue);
  });

  it('removal ops hide issues until they are dropped', () => {
    const a = makeIssue({ n: 6 });
    const b = makeIssue({ n: 7 });
    const h = harness([a, b]);
    const op = h.store.add([a.id], () => null);
    expect(h.view().map((i) => i.id)).toEqual([b.id]);
    h.store.remove(op);
    expect(h.view()).toHaveLength(2);
  });
});

describe('cache helpers', () => {
  it('replaces by id only when the incoming version is not older', () => {
    const a = makeIssue({ n: 10, version: 3 });
    expect(replaceIssueInList([a], { ...a, version: 2 })).toBeNull();
    expect(replaceIssueInList([a], { ...a, version: 3, title: 'x' })![0]!.title).toBe('x');
    expect(replaceIssueInList([a], makeIssue({ n: 11 }))).toBeNull();
  });

  it('writes detail caches and strips detail fields from list caches', () => {
    const qc = new QueryClient();
    const a = makeIssue({ n: 12, version: 1 });
    const detailKey = issueKeys.detail(ORG, a.identifier);
    qc.setQueryData(detailKey, {
      ...a,
      description: null,
      relations: [],
      watcherCount: 0,
      isWatching: false,
      recurrence: null,
    });
    qc.setQueryData<IssueListData>(
      issueKeys.list(ORG, { filters: {}, sort: 'number', order: 'asc' }),
      {
        issues: [a],
        truncated: false,
      },
    );
    const full = {
      ...a,
      version: 2,
      title: 'new',
      description: { type: 'doc', content: [] },
      relations: [],
      watcherCount: 1,
      isWatching: true,
      recurrence: null,
    };
    writeIssue(qc, ORG, full as never);
    expect((qc.getQueryData(detailKey) as { title: string }).title).toBe('new');
    expect(findCachedIssue(qc, ORG, a.id)?.version).toBe(2);
    const listed = qc.getQueryData<IssueListData>(
      issueKeys.list(ORG, { filters: {}, sort: 'number', order: 'asc' }),
    )!;
    expect('description' in listed.issues[0]!).toBe(false);
    updateIssueCaches(qc, ORG, (i) => (i.id === a.id ? null : undefined));
    expect(qc.getQueryData(detailKey)).toBeUndefined();
    expect(toSummary(a)).toBe(a);
  });

  it('normalizes list keys so equivalent queries share a cache entry', () => {
    const a = normalizeListQuery({
      filters: { labelIds: [uuid(3), uuid(2)], priorities: [], q: '', includeArchived: false },
      sort: 'priority',
      order: 'asc',
    });
    const b = normalizeListQuery({
      filters: { labelIds: [uuid(2), uuid(3)] },
      sort: 'priority',
      order: 'asc',
    });
    expect(a).toEqual(b);
    expect(
      toListParams({
        teamId: uuid(9),
        filters: { priorities: [1, 2], includeArchived: true },
        sort: 'number',
        order: 'desc',
      }),
    ).toMatchObject({
      teamId: uuid(9),
      priorities: ['1', '2'],
      includeArchived: 'true',
      sort: 'number',
      order: 'desc',
    });
  });

  it('computes optimistic positions between neighbours', () => {
    expect(optimisticSortOrder(1, 3)).toBe(2);
    expect(optimisticSortOrder(4, null)).toBe(5);
    expect(optimisticSortOrder(null, 4)).toBe(3);
    expect(optimisticSortOrder(null, null)).toBe(0);
  });
});

describe('optimistic field patches', () => {
  const member = {
    userId: uuid(500),
    name: 'Ada',
    email: null,
    avatarUrl: null,
    role: 'member' as const,
    joinedAt: '',
  };
  const label = (n: number, name: string) => ({
    id: uuid(n),
    teamId: null,
    name,
    color: '#123456',
    description: null,
    archivedAt: null,
    createdAt: '',
  });

  it('resolves state, assignee, labels and project from reference data', () => {
    const issue = makeIssue({ n: 20, labels: [{ id: uuid(601), name: 'A', color: '#1' }] });
    const patched = applyIssuePatch(
      issue,
      {
        stateId: STATES[2]!.id,
        assigneeId: member.userId,
        addLabelIds: [uuid(602)],
        removeLabelIds: [uuid(601)],
        priority: 1,
      },
      { states: STATES, members: [member], labels: [label(601, 'A'), label(602, 'B')] },
    );
    expect(patched.state).toEqual(DOING);
    expect(patched.assignee).toEqual({ id: member.userId, name: 'Ada', avatarUrl: null });
    expect(patched.labels.map((l) => l.name)).toEqual(['B']);
    expect(patched.priority).toBe(1);
    expect(applyIssuePatch(patched, { assigneeId: null }).assignee).toBeNull();
    expect(applyIssuePatch(issue, { archive: true }).archivedAt).not.toBeNull();
    expect(applyIssuePatch(issue, { dueDate: '2026-04-01' }).dueDate).toBe('2026-04-01');
  });

  it('leaves fields unchanged when the reference is unknown (server fixes it)', () => {
    const issue = makeIssue({ n: 21, state: TODO });
    expect(applyIssuePatch(issue, { stateId: uuid(9999) }, { states: STATES }).state).toEqual(TODO);
  });
});

describe('409 conflicts', () => {
  it('retries only when nobody else changed the patched fields', () => {
    const base = makeIssue({ n: 30, priority: 2, version: 1 });
    const titleChanged = { ...base, title: 'other edit', version: 2 };
    const priorityChanged = { ...base, priority: 4, version: 2 };
    expect(isSafeToRetry(base, titleChanged, { priority: 1 })).toBe(true);
    expect(isSafeToRetry(base, priorityChanged, { priority: 1 })).toBe(false);
    expect(isSafeToRetry(base, priorityChanged, { addLabelIds: [uuid(1)] })).toBe(true);
    expect(isSafeToRetry(base, { ...base, state: DONE }, { stateId: DOING.id })).toBe(false);
  });
});

describe('DeletedIssuesStore', () => {
  it('knows deleted issues by id and identifier (case-insensitive) and notifies once', () => {
    const store = new DeletedIssuesStore();
    let calls = 0;
    const off = store.subscribe(() => (calls += 1));
    expect(store.has('ENG-1')).toBe(false);
    store.add({ id: uuid(5), identifier: 'ENG-1' });
    expect(store.has('eng-1')).toBe(true);
    expect(store.has(uuid(5).toUpperCase())).toBe(true);
    expect(store.has(null)).toBe(false);
    expect(store.snapshot()).toBe(1);
    store.add({ id: uuid(5), identifier: 'ENG-1' }); // already known: no change, no render
    expect(calls).toBe(1);
    off();
    store.add({ id: uuid(6) });
    expect(calls).toBe(1);
    expect(store.snapshot()).toBe(2);
  });

  it('is one store per QueryClient', () => {
    const a = new QueryClient();
    expect(deletedIssuesFor(a)).toBe(deletedIssuesFor(a));
    expect(deletedIssuesFor(a)).not.toBe(deletedIssuesFor(new QueryClient()));
  });
});
