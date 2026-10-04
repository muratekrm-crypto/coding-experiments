import { WORKFLOW_STATE_TYPES, type WorkflowStateType } from '@nexus/shared';
import type { viewsContract, workflowsContract } from '@nexus/shared/contracts';
import type { IssueFilterValues, IssueSort, IssueSummary } from '@/lib/api/issues';

/**
 * Pure issue-list logic shared by the list, board, calendar and pickers: priority metadata,
 * sorting that mirrors the API, grouping, row flattening for virtualization, selection ranges
 * and client-side filter matching (used to hide issues an optimistic edit moved out of view).
 */

export type GroupBy = (typeof viewsContract.VIEW_GROUP_BY)[number];
export type ViewColumn = (typeof viewsContract.VIEW_COLUMNS)[number];
type WorkflowState = workflowsContract.WorkflowState;

// --------------------------------------------------------------------------------- priority

export const PRIORITY_KEY = {
  0: 'none',
  1: 'urgent',
  2: 'high',
  3: 'medium',
  4: 'low',
} as const satisfies Record<number, string>;
export type PriorityKey = (typeof PRIORITY_KEY)[keyof typeof PRIORITY_KEY];
export const priorityKey = (p: number): PriorityKey =>
  PRIORITY_KEY[(p in PRIORITY_KEY ? p : 0) as keyof typeof PRIORITY_KEY];
/** Picker order (Linear-style: no priority first, then urgent → low; digits 0–4 pick them). */
export const PRIORITY_PICKER_ORDER = [0, 1, 2, 3, 4] as const;
/** Sort rank used by the API: urgent (1) … low (4), "no priority" (0) last. */
export const priorityRank = (p: number) => (p === 0 ? 5 : p);

export const stateTypeIndex = (t: WorkflowStateType) => WORKFLOW_STATE_TYPES.indexOf(t);

/** Board/picker order of a team's states: by type group, then position. */
export function orderStates<T extends Pick<WorkflowState, 'type' | 'position' | 'name'>>(
  states: readonly T[],
): T[] {
  return [...states].sort(
    (a, b) =>
      stateTypeIndex(a.type) - stateTypeIndex(b.type) ||
      a.position - b.position ||
      a.name.localeCompare(b.name),
  );
}

// ---------------------------------------------------------------------------------- sorting

const NO_DUE_ASC = '9999-12-31';
const NO_DUE_DESC = '1000-01-01';

function sortValue(issue: IssueSummary, sort: IssueSort, order: 'asc' | 'desc'): string | number {
  switch (sort) {
    case 'updatedAt':
      return issue.updatedAt;
    case 'createdAt':
      return issue.createdAt;
    case 'priority':
      return priorityRank(issue.priority);
    case 'dueDate':
      return issue.dueDate ?? (order === 'asc' ? NO_DUE_ASC : NO_DUE_DESC);
    case 'sortOrder':
      return issue.sortOrder;
    case 'number':
      return issue.number;
  }
}

/** Comparator matching the API ordering (ties broken by id in the same direction). */
export function compareIssues(sort: IssueSort, order: 'asc' | 'desc') {
  const dir = order === 'asc' ? 1 : -1;
  return (a: IssueSummary, b: IssueSummary): number => {
    const va = sortValue(a, sort, order);
    const vb = sortValue(b, sort, order);
    if (va < vb) return -dir;
    if (va > vb) return dir;
    return a.id < b.id ? -dir : a.id > b.id ? dir : 0;
  };
}

export function sortIssues(
  issues: readonly IssueSummary[],
  sort: IssueSort,
  order: 'asc' | 'desc',
): IssueSummary[] {
  return [...issues].sort(compareIssues(sort, order));
}

// --------------------------------------------------------------------------------- grouping

export interface IssueGroup {
  key: string;
  groupBy: GroupBy;
  /** Display name for named groups (state, user, project…); null → localized "none"/type. */
  name: string | null;
  state?: IssueSummary['state'];
  stateType?: WorkflowStateType;
  priority?: number;
  user?: NonNullable<IssueSummary['assignee']>;
  project?: NonNullable<IssueSummary['project']>;
  label?: IssueSummary['labels'][number];
  team?: IssueSummary['team'];
  issues: IssueSummary[];
}

export const NONE_KEY = '__none__';

interface GroupContext {
  /** Known workflow states (any teams) for ordering state groups by type then position. */
  states?: readonly Pick<WorkflowState, 'id' | 'type' | 'position' | 'name'>[];
}

function groupKeysOf(issue: IssueSummary, by: GroupBy): Array<Omit<IssueGroup, 'issues'>> {
  switch (by) {
    case 'none':
      return [{ key: 'all', groupBy: by, name: null }];
    case 'state':
      return [{ key: issue.state.id, groupBy: by, name: issue.state.name, state: issue.state }];
    case 'stateType':
      return [{ key: issue.state.type, groupBy: by, name: null, stateType: issue.state.type }];
    case 'assignee':
      return issue.assignee
        ? [{ key: issue.assignee.id, groupBy: by, name: issue.assignee.name, user: issue.assignee }]
        : [{ key: NONE_KEY, groupBy: by, name: null }];
    case 'priority':
      return [{ key: String(issue.priority), groupBy: by, name: null, priority: issue.priority }];
    case 'project':
      return issue.project
        ? [
            {
              key: issue.project.id,
              groupBy: by,
              name: issue.project.name,
              project: issue.project,
            },
          ]
        : [{ key: NONE_KEY, groupBy: by, name: null }];
    case 'milestone':
      return issue.milestone
        ? [{ key: issue.milestone.id, groupBy: by, name: issue.milestone.name }]
        : [{ key: NONE_KEY, groupBy: by, name: null }];
    case 'label':
      return issue.labels.length
        ? issue.labels.map((l) => ({ key: l.id, groupBy: by, name: l.name, label: l }))
        : [{ key: NONE_KEY, groupBy: by, name: null }];
    case 'team':
      return [{ key: issue.team.id, groupBy: by, name: issue.team.name, team: issue.team }];
  }
}

function groupRank(g: Omit<IssueGroup, 'issues'>, ctx: GroupContext): Array<number | string> {
  if (g.key === NONE_KEY) return [1, ''];
  switch (g.groupBy) {
    case 'state': {
      const s = ctx.states?.find((x) => x.id === g.key);
      return [
        0,
        stateTypeIndex(g.state!.type),
        s?.position ?? Number.MAX_SAFE_INTEGER,
        g.name ?? '',
      ];
    }
    case 'stateType':
      return [0, stateTypeIndex(g.stateType!)];
    case 'priority':
      return [0, priorityRank(g.priority!)];
    default:
      return [0, (g.name ?? '').toLocaleLowerCase()];
  }
}

function compareRanks(a: Array<number | string>, b: Array<number | string>): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    return String(x).localeCompare(String(y));
  }
  return 0;
}

/** Group (already sorted) issues; group order is semantic (status type, priority rank, name). */
export function groupIssues(
  issues: readonly IssueSummary[],
  by: GroupBy,
  ctx: GroupContext = {},
): IssueGroup[] {
  const map = new Map<string, IssueGroup>();
  for (const issue of issues) {
    for (const g of groupKeysOf(issue, by)) {
      let group = map.get(g.key);
      if (!group) map.set(g.key, (group = { ...g, issues: [] }));
      group.issues.push(issue);
    }
  }
  return [...map.values()].sort((a, b) => compareRanks(groupRank(a, ctx), groupRank(b, ctx)));
}

export type ListRow =
  | { type: 'header'; key: string; group: IssueGroup; collapsed: boolean }
  | { type: 'issue'; key: string; issue: IssueSummary; groupKey: string };

/** Rows for the virtualized list. Without grouping there are no header rows. */
export function flattenGroups(
  groups: readonly IssueGroup[],
  collapsed: ReadonlySet<string>,
): ListRow[] {
  const rows: ListRow[] = [];
  const grouped = !(groups.length === 1 && groups[0]!.groupBy === 'none');
  for (const group of groups) {
    const isCollapsed = grouped && collapsed.has(group.key);
    if (grouped)
      rows.push({ type: 'header', key: `h:${group.key}`, group, collapsed: isCollapsed });
    if (isCollapsed) continue;
    for (const issue of group.issues)
      rows.push({ type: 'issue', key: `${group.key}:${issue.id}`, issue, groupKey: group.key });
  }
  return rows;
}

// -------------------------------------------------------------------------------- selection

export function toggleInSet(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/**
 * Shift-click / shift-arrow range: every id between the anchor row and the target row
 * (inclusive, in display order) is added to the selection.
 */
export function selectRange(
  order: readonly string[],
  anchor: number,
  target: number,
  base: ReadonlySet<string>,
): Set<string> {
  const next = new Set(base);
  if (order.length === 0) return next;
  const lo = Math.max(0, Math.min(anchor, target));
  const hi = Math.min(order.length - 1, Math.max(anchor, target));
  for (let i = lo; i <= hi; i++) next.add(order[i]!);
  return next;
}

/** Drop selected ids that are no longer displayed (filtered out, deleted, archived). */
export function pruneSelection(
  selection: ReadonlySet<string>,
  visible: ReadonlySet<string>,
): ReadonlySet<string> {
  for (const id of selection) {
    if (!visible.has(id)) return new Set([...selection].filter((x) => visible.has(x)));
  }
  return selection;
}

// ---------------------------------------------------------------------------- filter match

/**
 * Whether an issue (typically after an optimistic edit) still matches list filters. Mirrors
 * the server semantics; `q` is server-only (title/identifier search) and always passes.
 */
export function matchesFilters(
  issue: IssueSummary,
  f: IssueFilterValues,
  ctx: { userId?: string | null; teamId?: string | null } = {},
): boolean {
  if (ctx.teamId && issue.team.id !== ctx.teamId) return false;
  if (!f.includeArchived && issue.archivedAt) return false;
  if (f.stateIds?.length && !f.stateIds.includes(issue.state.id)) return false;
  if (f.stateTypes?.length && !f.stateTypes.includes(issue.state.type)) return false;
  if (f.assigneeId) {
    const a = issue.assignee?.id ?? null;
    if (
      f.assigneeId === 'none'
        ? a !== null
        : a !== (f.assigneeId === 'me' ? ctx.userId : f.assigneeId)
    )
      return false;
  }
  if (f.creatorId) {
    const want = f.creatorId === 'me' ? ctx.userId : f.creatorId;
    if ((issue.creator?.id ?? null) !== want) return false;
  }
  if (f.projectId) {
    const p = issue.project?.id ?? null;
    if (f.projectId === 'none' ? p !== null : p !== f.projectId) return false;
  }
  if (f.milestoneId && issue.milestone?.id !== f.milestoneId) return false;
  if (f.labelIds?.length && !issue.labels.some((l) => f.labelIds!.includes(l.id))) return false;
  if (f.priorities?.length && !f.priorities.includes(issue.priority)) return false;
  if (f.parentId) {
    if (f.parentId === 'none' ? issue.parent !== null : issue.parent?.id !== f.parentId)
      return false;
  }
  if (f.dueFrom && (!issue.dueDate || issue.dueDate < f.dueFrom)) return false;
  if (f.dueTo && (!issue.dueDate || issue.dueDate > f.dueTo)) return false;
  return true;
}

/** Whether a due date (YYYY-MM-DD) is before today (both calendar dates). */
export const isOverdue = (issue: Pick<IssueSummary, 'dueDate' | 'state'>, today: string) =>
  !!issue.dueDate &&
  issue.dueDate < today &&
  issue.state.type !== 'completed' &&
  issue.state.type !== 'canceled';
