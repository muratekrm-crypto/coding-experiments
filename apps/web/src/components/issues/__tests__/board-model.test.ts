import { describe, expect, it } from 'vitest';
import {
  ALL_LANE,
  buildBoard,
  buildColumns,
  cardAt,
  emptyColumnIds,
  focusStep,
  isNoopMove,
  keyboardStep,
  locate,
  moveCard,
  planDrop,
  type KeyboardMove,
} from '../board/board-model';
import { NONE_KEY } from '../issue-model';
import { makeIssue, makeState, rng, STATES, summary, TEAM_B, uuid } from './fixtures';

const [BACKLOG, TODO, DOING, DONE] = STATES as [
  (typeof STATES)[0],
  (typeof STATES)[0],
  (typeof STATES)[0],
  (typeof STATES)[0],
];

function board() {
  const issues = [
    makeIssue({ n: 1, state: summary(TODO), sortOrder: 1 }),
    makeIssue({ n: 2, state: summary(TODO), sortOrder: 2 }),
    makeIssue({ n: 3, state: summary(TODO), sortOrder: 3 }),
    makeIssue({ n: 4, state: summary(DOING), sortOrder: 1 }),
    makeIssue({ n: 5, state: summary(DOING), sortOrder: 5 }),
  ];
  const columns = buildColumns('state', STATES);
  return { issues, columns, layout: buildBoard(issues, columns, 'state', 'none') };
}

const ids = (cards: { number: number }[] | undefined) => (cards ?? []).map((c) => c.number);

describe('board layout', () => {
  it('orders columns by status type then position and cards by sortOrder', () => {
    const states = [DONE, makeState(110, 'started', 'Review', 2), DOING, BACKLOG, TODO];
    expect(buildColumns('state', states).map((c) => c.name)).toEqual([
      'Backlog',
      'Todo',
      'In Progress',
      'Review',
      'Done',
    ]);
    const { layout } = board();
    expect(layout.lanes).toHaveLength(1);
    expect(ids(layout.lanes[0]!.cells[TODO.id])).toEqual([1, 2, 3]);
    expect(ids(layout.lanes[0]!.cells[DOING.id])).toEqual([4, 5]);
  });

  it('cross-team boards use the five status types as columns', () => {
    const columns = buildColumns('stateType');
    expect(columns.map((c) => c.id)).toEqual([
      'backlog',
      'unstarted',
      'started',
      'completed',
      'canceled',
    ]);
    const issues = [
      makeIssue({ n: 1 }),
      makeIssue({
        n: 2,
        team: TEAM_B,
        state: summary(makeState(202, 'unstarted', 'To do', 0, TEAM_B.id)),
      }),
    ];
    const layout = buildBoard(issues, columns, 'stateType', 'none');
    expect(ids(layout.lanes[0]!.cells.unstarted)).toEqual([1, 2]);
  });

  it('builds swimlanes (unassigned last, priority by rank)', () => {
    const u = (n: number, name: string) => ({ id: uuid(6000 + n), name, avatarUrl: null });
    const issues = [
      makeIssue({ n: 1, assignee: u(1, 'Bea'), priority: 4 }),
      makeIssue({ n: 2, assignee: null, priority: 1 }),
      makeIssue({ n: 3, assignee: u(2, 'Al'), priority: 0 }),
    ];
    const columns = buildColumns('state', STATES);
    expect(
      buildBoard(issues, columns, 'state', 'assignee').lanes.map((l) => l.name ?? l.id),
    ).toEqual(['Al', 'Bea', NONE_KEY]);
    expect(buildBoard(issues, columns, 'state', 'priority').lanes.map((l) => l.priority)).toEqual([
      1, 4, 0,
    ]);
    expect(buildBoard([], columns, 'state', 'none').lanes[0]!.id).toBe(ALL_LANE);
  });

  it('reports columns empty in every lane', () => {
    const { layout } = board();
    expect([...emptyColumnIds(layout)].sort()).toEqual([BACKLOG.id, DONE.id, STATES[4]!.id].sort());
  });
});

describe('moving cards', () => {
  it('moves within and across columns (index excludes the moving card)', () => {
    const { layout } = board();
    const issue1 = uuid(1);
    const down = moveCard(layout, issue1, { laneId: ALL_LANE, columnId: TODO.id, index: 2 });
    expect(ids(down.lanes[0]!.cells[TODO.id])).toEqual([2, 3, 1]);
    const across = moveCard(layout, issue1, { laneId: ALL_LANE, columnId: DOING.id, index: 1 });
    expect(ids(across.lanes[0]!.cells[TODO.id])).toEqual([2, 3]);
    expect(ids(across.lanes[0]!.cells[DOING.id])).toEqual([4, 1, 5]);
    expect(locate(across, issue1)).toEqual({ laneId: ALL_LANE, columnId: DOING.id, index: 1 });
    // The original layout is not mutated.
    expect(ids(layout.lanes[0]!.cells[TODO.id])).toEqual([1, 2, 3]);
  });

  it('plans the move anchor: the issue directly above, else directly below', () => {
    const { layout } = board();
    const across = moveCard(layout, uuid(1), { laneId: ALL_LANE, columnId: DOING.id, index: 1 });
    const cell = across.lanes[0]!.cells[DOING.id]!;
    const plan = planDrop(cell, uuid(1), () => true);
    expect(plan).toEqual({ beforeIssueId: uuid(4), sortOrder: 3 });
    const top = moveCard(layout, uuid(1), { laneId: ALL_LANE, columnId: DOING.id, index: 0 });
    expect(planDrop(top.lanes[0]!.cells[DOING.id]!, uuid(1), () => true)).toEqual({
      afterIssueId: uuid(4),
      sortOrder: 0,
    });
    const empty = moveCard(layout, uuid(1), { laneId: ALL_LANE, columnId: DONE.id, index: 0 });
    expect(planDrop(empty.lanes[0]!.cells[DONE.id]!, uuid(1), () => true)).toEqual({
      sortOrder: 0,
    });
  });

  it('skips neighbours that cannot anchor (other team, pending move, archived)', () => {
    const cell = [
      makeIssue({ n: 11, sortOrder: 1 }),
      makeIssue({ n: 12, sortOrder: 2 }),
      makeIssue({ n: 13, sortOrder: 3 }),
      makeIssue({ n: 14, sortOrder: 4 }),
    ];
    const bad = new Set([uuid(12)]);
    const plan = planDrop(cell, uuid(13), (c) => c.id !== uuid(13) && !bad.has(c.id));
    expect(plan.beforeIssueId).toBe(uuid(11));
    // Optimistic position still sits between the VISIBLE neighbours.
    expect(plan.sortOrder).toBe(3);
    const none = planDrop(cell, uuid(11), (c) => c.id === uuid(14));
    expect(none).toEqual({ afterIssueId: uuid(14), sortOrder: 1 });
  });

  it('detects no-op drops', () => {
    expect(
      isNoopMove(
        { laneId: 'a', columnId: 'c', index: 1 },
        { laneId: 'a', columnId: 'c', index: 1 },
      ),
    ).toBe(true);
    expect(
      isNoopMove(
        { laneId: 'a', columnId: 'c', index: 1 },
        { laneId: 'a', columnId: 'c', index: 0 },
      ),
    ).toBe(false);
  });
});

describe('keyboard board movement', () => {
  const start = (layout: ReturnType<typeof board>['layout'], n: number): KeyboardMove => {
    const pos = locate(layout, uuid(n))!;
    return { issueId: uuid(n), origin: pos, target: pos };
  };

  it('moves up/down within a column, clamped at the edges', () => {
    const { layout } = board();
    let m = start(layout, 2);
    m = keyboardStep(layout, m, 'up');
    expect(m.target.index).toBe(0);
    m = keyboardStep(layout, m, 'up');
    expect(m.target.index).toBe(0);
    m = keyboardStep(layout, m, 'down');
    m = keyboardStep(layout, m, 'down');
    m = keyboardStep(layout, m, 'down');
    // Two other cards in the column: positions 0..2.
    expect(m.target.index).toBe(2);
    m = keyboardStep(layout, m, 'home');
    expect(m.target.index).toBe(0);
    m = keyboardStep(layout, m, 'end');
    expect(m.target.index).toBe(2);
    expect(m.origin).toEqual(locate(layout, uuid(2)));
  });

  it('moves left/right between columns keeping the row when possible', () => {
    const { layout } = board();
    let m = start(layout, 3); // Todo, index 2
    m = keyboardStep(layout, m, 'right');
    expect(m.target).toEqual({ laneId: ALL_LANE, columnId: DOING.id, index: 2 });
    m = keyboardStep(layout, m, 'right');
    expect(m.target).toEqual({ laneId: ALL_LANE, columnId: DONE.id, index: 0 });
    m = keyboardStep(layout, m, 'left');
    m = keyboardStep(layout, m, 'left');
    m = keyboardStep(layout, m, 'left');
    m = keyboardStep(layout, m, 'left'); // clamped at the first column
    expect(m.target.columnId).toBe(BACKLOG.id);
    const preview = moveCard(layout, m.issueId, m.target);
    expect(ids(preview.lanes[0]!.cells[BACKLOG.id])).toEqual([3]);
  });

  it('every sequence of keys keeps the card on the board exactly once (random walk)', () => {
    const { layout } = board();
    const r = rng(99);
    const keys = ['up', 'down', 'left', 'right', 'home', 'end'] as const;
    for (let walk = 0; walk < 100; walk++) {
      let m = start(layout, 1 + r.int(5));
      for (let i = 0; i < 20; i++) {
        m = keyboardStep(layout, m, r.pick(keys));
        const preview = moveCard(layout, m.issueId, m.target);
        const all = preview.lanes.flatMap((l) => Object.values(l.cells).flat());
        expect(all.filter((c) => c.id === m.issueId)).toHaveLength(1);
        expect(all).toHaveLength(5);
        expect(locate(preview, m.issueId)).toEqual(m.target);
      }
    }
  });

  it('roving focus steps to neighbouring cards and skips empty columns', () => {
    const { layout } = board();
    const pos = locate(layout, uuid(2))!;
    expect(cardAt(layout, focusStep(layout, pos, 'down')!)?.number).toBe(3);
    expect(cardAt(layout, focusStep(layout, pos, 'up')!)?.number).toBe(1);
    expect(cardAt(layout, focusStep(layout, pos, 'right')!)?.number).toBe(5);
    expect(focusStep(layout, pos, 'left')).toBeNull(); // Backlog is empty
    expect(cardAt(layout, focusStep(layout, pos, 'end')!)?.number).toBe(3);
  });
});
