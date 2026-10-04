import { describe, expect, it } from 'vitest';
import {
  compareIssues,
  flattenGroups,
  groupIssues,
  isOverdue,
  matchesFilters,
  NONE_KEY,
  orderStates,
  pruneSelection,
  selectRange,
  sortIssues,
  toggleInSet,
} from '../issue-model';
import { makeIssue, makeState, rng, STATES, summary, TEAM_A, TEAM_B, uuid } from './fixtures';

const user = (n: number, name: string) => ({ id: uuid(5000 + n), name, avatarUrl: null });

describe('sorting mirrors the API', () => {
  it('priority ascending puts urgent first and "no priority" last', () => {
    const issues = [0, 3, 1, 4, 2].map((priority, i) => makeIssue({ n: 10 + i, priority }));
    expect(sortIssues(issues, 'priority', 'asc').map((i) => i.priority)).toEqual([1, 2, 3, 4, 0]);
    expect(sortIssues(issues, 'priority', 'desc').map((i) => i.priority)).toEqual([0, 4, 3, 2, 1]);
  });

  it('issues without a due date sort last in both directions', () => {
    const a = makeIssue({ n: 20, dueDate: '2026-03-01' });
    const b = makeIssue({ n: 21, dueDate: null });
    const c = makeIssue({ n: 22, dueDate: '2026-01-15' });
    expect(sortIssues([a, b, c], 'dueDate', 'asc').map((i) => i.number)).toEqual([22, 20, 21]);
    expect(sortIssues([a, b, c], 'dueDate', 'desc').map((i) => i.number)).toEqual([20, 22, 21]);
  });

  it('breaks ties by id in the sort direction', () => {
    const a = makeIssue({ n: 31, priority: 2 });
    const b = makeIssue({ n: 30, priority: 2 });
    expect(sortIssues([a, b], 'priority', 'asc').map((i) => i.number)).toEqual([30, 31]);
    expect(sortIssues([a, b], 'priority', 'desc').map((i) => i.number)).toEqual([31, 30]);
  });

  it('is a total order (antisymmetric and transitive) on random issues', () => {
    const r = rng(7);
    const issues = Array.from({ length: 40 }, (_, i) =>
      makeIssue({
        n: 100 + i,
        priority: r.int(5),
        dueDate: r.bool() ? `2026-0${1 + r.int(9)}-1${r.int(9)}` : null,
        sortOrder: r.int(10),
      }),
    );
    for (const sort of ['priority', 'dueDate', 'sortOrder', 'number', 'updatedAt'] as const) {
      for (const order of ['asc', 'desc'] as const) {
        const cmp = compareIssues(sort, order);
        const sorted = [...issues].sort(cmp);
        for (let i = 1; i < sorted.length; i++)
          expect(cmp(sorted[i - 1]!, sorted[i]!)).toBeLessThan(0);
        for (const x of issues) expect(cmp(x, x)).toBe(0);
      }
    }
  });
});

describe('grouping', () => {
  it('orders state groups by type, then position', () => {
    const states = [...STATES, makeState(106, 'started', 'In Review', 1)];
    const issues = [
      makeIssue({ n: 1, state: summary(states[3]!) }),
      makeIssue({ n: 2, state: summary(states[5]!) }),
      makeIssue({ n: 3, state: summary(states[0]!) }),
      makeIssue({ n: 4, state: summary(states[2]!) }),
    ];
    const groups = groupIssues(issues, 'state', { states });
    expect(groups.map((g) => g.name)).toEqual(['Backlog', 'In Progress', 'In Review', 'Done']);
  });

  it('puts "unassigned" last and sorts assignees by name', () => {
    const issues = [
      makeIssue({ n: 1, assignee: user(1, 'Zoe') }),
      makeIssue({ n: 2, assignee: null }),
      makeIssue({ n: 3, assignee: user(2, 'adam') }),
    ];
    const groups = groupIssues(issues, 'assignee');
    expect(groups.map((g) => g.key)).toEqual([uuid(5002), uuid(5001), NONE_KEY]);
  });

  it('orders priority groups urgent → low → none', () => {
    const issues = [0, 4, 1, 2].map((priority, i) => makeIssue({ n: 40 + i, priority }));
    expect(groupIssues(issues, 'priority').map((g) => g.priority)).toEqual([1, 2, 4, 0]);
  });

  it('places an issue with several labels in each label group', () => {
    const l1 = { id: uuid(7001), name: 'Bug', color: '#f00' };
    const l2 = { id: uuid(7002), name: 'Api', color: '#0f0' };
    const issues = [makeIssue({ n: 1, labels: [l1, l2] }), makeIssue({ n: 2, labels: [] })];
    const groups = groupIssues(issues, 'label');
    expect(groups.map((g) => [g.name, g.issues.length])).toEqual([
      ['Api', 1],
      ['Bug', 1],
      [null, 1],
    ]);
  });

  it('flattens into header + issue rows and skips collapsed groups', () => {
    const issues = [
      makeIssue({ n: 1, priority: 1 }),
      makeIssue({ n: 2, priority: 1 }),
      makeIssue({ n: 3, priority: 3 }),
    ];
    const groups = groupIssues(issues, 'priority');
    const rows = flattenGroups(groups, new Set(['1']));
    expect(rows.map((r) => r.type)).toEqual(['header', 'header', 'issue']);
    expect(rows[0]).toMatchObject({ type: 'header', collapsed: true });
    expect(
      flattenGroups(groupIssues(issues, 'none'), new Set()).every((r) => r.type === 'issue'),
    ).toBe(true);
  });

  it('orders states of a team by type group then position', () => {
    const shuffled = [STATES[3]!, STATES[0]!, STATES[4]!, STATES[2]!, STATES[1]!];
    expect(orderStates(shuffled).map((s) => s.name)).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'Done',
      'Canceled',
    ]);
  });
});

describe('selection', () => {
  const order = ['a', 'b', 'c', 'd', 'e'];
  it('selects inclusive ranges in either direction and keeps the existing selection', () => {
    expect([...selectRange(order, 1, 3, new Set())].sort()).toEqual(['b', 'c', 'd']);
    expect([...selectRange(order, 3, 1, new Set(['e']))].sort()).toEqual(['b', 'c', 'd', 'e']);
    expect([...selectRange(order, 0, 99, new Set())]).toHaveLength(5);
  });

  it('toggles and prunes ids that left the view', () => {
    expect([...toggleInSet(new Set(['a']), 'a')]).toEqual([]);
    expect([...toggleInSet(new Set(['a']), 'b')]).toEqual(['a', 'b']);
    const sel = new Set(['a', 'b']);
    expect(pruneSelection(sel, new Set(['a', 'b', 'c']))).toBe(sel);
    expect([...pruneSelection(sel, new Set(['a']))]).toEqual(['a']);
  });

  it('range selection is symmetric and contiguous for random anchors', () => {
    const r = rng(42);
    for (let i = 0; i < 200; i++) {
      const a = r.int(order.length);
      const b = r.int(order.length);
      const forward = [...selectRange(order, a, b, new Set())].sort();
      const backward = [...selectRange(order, b, a, new Set())].sort();
      expect(forward).toEqual(backward);
      expect(forward).toHaveLength(Math.abs(a - b) + 1);
    }
  });
});

describe('client-side filter matching', () => {
  const me = uuid(5100);
  it('hides issues an optimistic edit moved out of the filters', () => {
    const started = makeIssue({ n: 1, state: summary(STATES[2]!) });
    const done = { ...started, state: summary(STATES[3]!) };
    expect(matchesFilters(started, { stateTypes: ['started'] })).toBe(true);
    expect(matchesFilters(done, { stateTypes: ['started'] })).toBe(false);
  });

  it('understands me / none / archived / team / labels / due ranges', () => {
    const issue = makeIssue({
      n: 2,
      assignee: { id: me, name: 'Me', avatarUrl: null },
      labels: [{ id: uuid(7001), name: 'Bug', color: '#f00' }],
      dueDate: '2026-05-10',
    });
    expect(matchesFilters(issue, { assigneeId: 'me' }, { userId: me })).toBe(true);
    expect(matchesFilters(issue, { assigneeId: 'none' })).toBe(false);
    expect(matchesFilters(issue, { labelIds: [uuid(7001), uuid(7009)] })).toBe(true);
    expect(matchesFilters(issue, { labelIds: [uuid(7009)] })).toBe(false);
    expect(matchesFilters(issue, { dueFrom: '2026-05-10', dueTo: '2026-05-10' })).toBe(true);
    expect(matchesFilters(issue, { dueFrom: '2026-05-11' })).toBe(false);
    expect(matchesFilters({ ...issue, dueDate: null }, { dueTo: '2026-06-01' })).toBe(false);
    expect(matchesFilters({ ...issue, archivedAt: '2026-01-01T00:00:00Z' }, {})).toBe(false);
    expect(
      matchesFilters({ ...issue, archivedAt: '2026-01-01T00:00:00Z' }, { includeArchived: true }),
    ).toBe(true);
    expect(matchesFilters({ ...issue, team: TEAM_B }, {}, { teamId: TEAM_A.id })).toBe(false);
    expect(matchesFilters(issue, { projectId: 'none' })).toBe(true);
    expect(matchesFilters(issue, { q: 'anything' })).toBe(true);
  });

  it('flags overdue open issues only (calendar dates, no timezone)', () => {
    expect(isOverdue(makeIssue({ dueDate: '2026-03-01' }), '2026-03-02')).toBe(true);
    expect(isOverdue(makeIssue({ dueDate: '2026-03-02' }), '2026-03-02')).toBe(false);
    expect(
      isOverdue(makeIssue({ dueDate: '2026-03-01', state: summary(STATES[3]!) }), '2026-04-01'),
    ).toBe(false);
  });
});
