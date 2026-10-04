import { WORKFLOW_STATE_TYPES, type WorkflowStateType } from '@nexus/shared';
import type { workflowsContract } from '@nexus/shared/contracts';
import { optimisticSortOrder, type IssueSummary } from '@/lib/api/issues';
import { NONE_KEY, orderStates, priorityRank } from '../issue-model';
import type { Swimlane } from '../view-state';

/**
 * Pure board logic: columns, swimlanes, card placement, drop anchors for POST …/move, and the
 * keyboard move reducer. Everything here is deterministic and unit-tested; the Board component
 * only wires it to dnd-kit and the keyboard.
 */

type WorkflowState = workflowsContract.WorkflowState;

export type ColumnMode = 'state' | 'stateType';

export interface BoardColumn {
  /** State id (team board) or state type (cross-team board). */
  id: string;
  name: string | null;
  type: WorkflowStateType;
  color: string | null;
  /** Team board: the workflow state of the column. */
  state?: WorkflowState;
}

export interface BoardLane {
  id: string;
  kind: Swimlane;
  name: string | null;
  user?: NonNullable<IssueSummary['assignee']>;
  priority?: number;
  project?: NonNullable<IssueSummary['project']>;
  /** Cards per column id, in board order (sortOrder, then id). */
  cells: Record<string, IssueSummary[]>;
}

export interface BoardLayout {
  columns: BoardColumn[];
  lanes: BoardLane[];
}

export const ALL_LANE = 'all';

export function buildColumns(mode: ColumnMode, states?: readonly WorkflowState[]): BoardColumn[] {
  if (mode === 'state') {
    return orderStates(states ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      color: s.color,
      state: s,
    }));
  }
  return WORKFLOW_STATE_TYPES.map((type) => ({ id: type, name: null, type, color: null }));
}

export const columnIdOf = (issue: IssueSummary, mode: ColumnMode): string =>
  mode === 'state' ? issue.state.id : issue.state.type;

export function laneOf(issue: IssueSummary, swimlane: Swimlane): Omit<BoardLane, 'cells'> {
  switch (swimlane) {
    case 'none':
      return { id: ALL_LANE, kind: swimlane, name: null };
    case 'assignee':
      return issue.assignee
        ? { id: issue.assignee.id, kind: swimlane, name: issue.assignee.name, user: issue.assignee }
        : { id: NONE_KEY, kind: swimlane, name: null };
    case 'priority':
      return { id: String(issue.priority), kind: swimlane, name: null, priority: issue.priority };
    case 'project':
      return issue.project
        ? { id: issue.project.id, kind: swimlane, name: issue.project.name, project: issue.project }
        : { id: NONE_KEY, kind: swimlane, name: null };
  }
}

const byBoardOrder = (a: IssueSummary, b: IssueSummary) =>
  a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function laneRank(l: Omit<BoardLane, 'cells'>): [number, number | string] {
  if (l.id === NONE_KEY) return [1, 0];
  if (l.kind === 'priority') return [0, priorityRank(l.priority ?? 0)];
  return [0, (l.name ?? '').toLocaleLowerCase()];
}

export function buildBoard(
  issues: readonly IssueSummary[],
  columns: readonly BoardColumn[],
  mode: ColumnMode,
  swimlane: Swimlane,
): BoardLayout {
  const colIds = new Set(columns.map((c) => c.id));
  const lanes = new Map<string, BoardLane>();
  for (const issue of issues) {
    const col = columnIdOf(issue, mode);
    if (!colIds.has(col)) continue;
    const meta = laneOf(issue, swimlane);
    let lane = lanes.get(meta.id);
    if (!lane) {
      lane = { ...meta, cells: Object.fromEntries(columns.map((c) => [c.id, []])) };
      lanes.set(meta.id, lane);
    }
    lane.cells[col]!.push(issue);
  }
  if (lanes.size === 0)
    lanes.set(ALL_LANE, {
      ...laneOf({} as IssueSummary, 'none'),
      cells: Object.fromEntries(columns.map((c) => [c.id, []])),
    });
  for (const lane of lanes.values()) for (const id of colIds) lane.cells[id]!.sort(byBoardOrder);
  const ordered = [...lanes.values()].sort((a, b) => {
    const [ga, va] = laneRank(a);
    const [gb, vb] = laneRank(b);
    if (ga !== gb) return ga - gb;
    if (typeof va === 'number' && typeof vb === 'number') return va - vb;
    return String(va).localeCompare(String(vb));
  });
  return { columns: [...columns], lanes: ordered };
}

export interface CardPosition {
  laneId: string;
  columnId: string;
  index: number;
}

export function locate(layout: BoardLayout, issueId: string): CardPosition | null {
  for (const lane of layout.lanes) {
    for (const [columnId, cards] of Object.entries(lane.cells)) {
      const index = cards.findIndex((c) => c.id === issueId);
      if (index !== -1) return { laneId: lane.id, columnId, index };
    }
  }
  return null;
}

/** The layout with `issueId` moved to `to` (index in the target column without the card). */
export function moveCard(layout: BoardLayout, issueId: string, to: CardPosition): BoardLayout {
  const from = locate(layout, issueId);
  if (!from) return layout;
  const card = layout.lanes.find((l) => l.id === from.laneId)!.cells[from.columnId]![from.index]!;
  return {
    columns: layout.columns,
    lanes: layout.lanes.map((lane) => {
      if (lane.id !== from.laneId && lane.id !== to.laneId) return lane;
      const cells = { ...lane.cells };
      if (lane.id === from.laneId)
        cells[from.columnId] = cells[from.columnId]!.filter((c) => c.id !== issueId);
      if (lane.id === to.laneId) {
        const target = [...(cells[to.columnId] ?? [])];
        target.splice(Math.max(0, Math.min(to.index, target.length)), 0, card);
        cells[to.columnId] = target;
      }
      return { ...lane, cells };
    }),
  };
}

export interface DropPlan {
  beforeIssueId?: string;
  afterIssueId?: string;
  /** Optimistic position between the visible neighbours. */
  sortOrder: number;
}

/**
 * Anchors for POST …/move from the final column order (card included). The server wants the
 * issue directly ABOVE (`beforeIssueId`) or BELOW (`afterIssueId`) in the target column; only
 * issues that are really in that column on the server qualify (same team and state, not
 * archived, no move of their own in flight), so the nearest such neighbour is used. One
 * anchor is sent (above preferred) — the server positions relative to its true neighbour.
 */
export function planDrop(
  finalColumn: readonly IssueSummary[],
  issueId: string,
  isAnchor: (candidate: IssueSummary) => boolean,
): DropPlan {
  const index = finalColumn.findIndex((i) => i.id === issueId);
  let above: IssueSummary | undefined;
  for (let i = index - 1; i >= 0; i--) {
    if (isAnchor(finalColumn[i]!)) {
      above = finalColumn[i];
      break;
    }
  }
  let below: IssueSummary | undefined;
  if (!above) {
    for (let i = index + 1; i < finalColumn.length; i++) {
      if (isAnchor(finalColumn[i]!)) {
        below = finalColumn[i];
        break;
      }
    }
  }
  const prev = finalColumn[index - 1];
  const next = finalColumn[index + 1];
  return {
    ...(above ? { beforeIssueId: above.id } : {}),
    ...(below ? { afterIssueId: below.id } : {}),
    sortOrder: optimisticSortOrder(prev?.sortOrder ?? null, next?.sortOrder ?? null),
  };
}

/** Whether a move changes anything (column or neighbours). */
export function isNoopMove(from: CardPosition, to: CardPosition): boolean {
  return from.laneId === to.laneId && from.columnId === to.columnId && from.index === to.index;
}

// ------------------------------------------------------------------------ keyboard moves

export interface KeyboardMove {
  issueId: string;
  origin: CardPosition;
  target: CardPosition;
}

export type MoveKey = 'up' | 'down' | 'left' | 'right' | 'home' | 'end';

/** Number of OTHER cards in a cell (the moving card excluded). */
function cellSize(layout: BoardLayout, laneId: string, columnId: string, issueId: string) {
  const cards = layout.lanes.find((l) => l.id === laneId)?.cells[columnId] ?? [];
  return cards.filter((c) => c.id !== issueId).length;
}

/**
 * One keyboard step while a card is picked up. `layout` is the board as it was at pickup.
 * Up/Down move within the column, Left/Right to the neighbouring column (same row index when
 * possible), Home/End to the top/bottom. Swimlanes are not crossed.
 */
export function keyboardStep(layout: BoardLayout, move: KeyboardMove, key: MoveKey): KeyboardMove {
  const { target, issueId } = move;
  const cols = layout.columns.map((c) => c.id);
  const ci = cols.indexOf(target.columnId);
  const size = (columnId: string) => cellSize(layout, target.laneId, columnId, issueId);
  let next: CardPosition = target;
  switch (key) {
    case 'up':
      next = { ...target, index: Math.max(0, target.index - 1) };
      break;
    case 'down':
      next = { ...target, index: Math.min(size(target.columnId), target.index + 1) };
      break;
    case 'home':
      next = { ...target, index: 0 };
      break;
    case 'end':
      next = { ...target, index: size(target.columnId) };
      break;
    case 'left':
    case 'right': {
      const ni = ci + (key === 'left' ? -1 : 1);
      if (ni < 0 || ni >= cols.length) break;
      const columnId = cols[ni]!;
      next = { ...target, columnId, index: Math.min(target.index, size(columnId)) };
      break;
    }
  }
  return { ...move, target: next };
}

/** Roving focus between cards when nothing is picked up. */
export function focusStep(
  layout: BoardLayout,
  from: CardPosition,
  key: MoveKey,
): CardPosition | null {
  const lane = layout.lanes.find((l) => l.id === from.laneId);
  if (!lane) return null;
  const cols = layout.columns.map((c) => c.id);
  const cards = lane.cells[from.columnId] ?? [];
  switch (key) {
    case 'up':
      if (from.index > 0) return { ...from, index: from.index - 1 };
      break;
    case 'down':
      if (from.index < cards.length - 1) return { ...from, index: from.index + 1 };
      break;
    case 'home':
      return cards.length ? { ...from, index: 0 } : null;
    case 'end':
      return cards.length ? { ...from, index: cards.length - 1 } : null;
    case 'left':
    case 'right': {
      const dir = key === 'left' ? -1 : 1;
      for (let i = cols.indexOf(from.columnId) + dir; i >= 0 && i < cols.length; i += dir) {
        const n = lane.cells[cols[i]!]?.length ?? 0;
        if (n > 0) return { ...from, columnId: cols[i]!, index: Math.min(from.index, n - 1) };
      }
      break;
    }
  }
  // Crossing lanes vertically.
  const li = layout.lanes.indexOf(lane);
  if (key === 'down' || key === 'up') {
    const dir = key === 'down' ? 1 : -1;
    for (let i = li + dir; i >= 0 && i < layout.lanes.length; i += dir) {
      const n = layout.lanes[i]!.cells[from.columnId]?.length ?? 0;
      if (n > 0)
        return { laneId: layout.lanes[i]!.id, columnId: from.columnId, index: dir > 0 ? 0 : n - 1 };
    }
  }
  return null;
}

export function cardAt(layout: BoardLayout, pos: CardPosition): IssueSummary | undefined {
  return layout.lanes.find((l) => l.id === pos.laneId)?.cells[pos.columnId]?.[pos.index];
}

/** Columns that are empty in every lane (for "hide empty columns"). */
export function emptyColumnIds(layout: BoardLayout): Set<string> {
  return new Set(
    layout.columns
      .filter((c) => layout.lanes.every((l) => (l.cells[c.id]?.length ?? 0) === 0))
      .map((c) => c.id),
  );
}
