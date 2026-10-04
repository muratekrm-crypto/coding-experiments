import {
  isUuid,
  isValidDateOnly,
  WORKFLOW_STATE_TYPES,
  type WorkflowStateType,
} from '@nexus/shared';
import { viewsContract } from '@nexus/shared/contracts';
import type { IssueFilterValues, IssueSort } from '@/lib/api/issues';
import type { GroupBy, ViewColumn } from './issue-model';

/**
 * Issue view state (filters + display options) and its URL representation. The query string
 * is the source of truth on issue pages so views are shareable and back/forward works; only
 * values that differ from the page defaults are written.
 */

export type Layout = (typeof viewsContract.VIEW_LAYOUTS)[number];
export const SWIMLANES = ['none', 'assignee', 'priority', 'project'] as const;
export type Swimlane = (typeof SWIMLANES)[number];
export const LIST_GROUPS = viewsContract.VIEW_GROUP_BY;
export const SORT_FIELDS = viewsContract.VIEW_SORT_FIELDS;
export const COLUMNS = viewsContract.VIEW_COLUMNS;

export interface IssueViewState {
  filters: IssueFilterValues;
  layout: Layout;
  /** List grouping. */
  group: GroupBy;
  sort: IssueSort;
  order: 'asc' | 'desc';
  /** Visible list columns / card properties. */
  columns: ViewColumn[];
  /** Board swimlanes. */
  swimlane: Swimlane;
  hideEmpty: boolean;
}

export const BASE_VIEW_STATE: IssueViewState = {
  filters: {},
  layout: 'list',
  group: 'none',
  sort: 'updatedAt',
  order: 'desc',
  columns: [...viewsContract.DEFAULT_VIEW_COLUMNS],
  swimlane: 'none',
  hideEmpty: false,
};

const P = {
  q: 'q',
  stateIds: 'status',
  stateTypes: 'type',
  assigneeId: 'assignee',
  creatorId: 'creator',
  projectId: 'project',
  milestoneId: 'milestone',
  labelIds: 'labels',
  priorities: 'priority',
  parentId: 'parent',
  dueFrom: 'dueFrom',
  dueTo: 'dueTo',
  includeArchived: 'archived',
  layout: 'layout',
  group: 'group',
  sort: 'sort',
  order: 'order',
  columns: 'cols',
  swimlane: 'lanes',
  hideEmpty: 'hideEmpty',
} as const;

/** Every query-string key owned by the view state (other keys are preserved). */
export const VIEW_STATE_PARAMS: readonly string[] = Object.values(P);

const uniqSorted = <T extends string | number>(values: readonly T[]): T[] =>
  [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const csv = (raw: string | null): string[] =>
  raw
    ? raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

const oneOf = <T extends string>(values: readonly T[], raw: string | null): T | undefined =>
  raw !== null && (values as readonly string[]).includes(raw) ? (raw as T) : undefined;

/** Canonical form: no empty values, arrays deduplicated and sorted. */
export function normalizeFilters(f: IssueFilterValues): IssueFilterValues {
  const out: IssueFilterValues = {};
  if (f.q?.trim()) out.q = f.q.trim();
  if (f.stateIds?.length) out.stateIds = uniqSorted(f.stateIds);
  if (f.stateTypes?.length) out.stateTypes = uniqSorted(f.stateTypes);
  if (f.assigneeId) out.assigneeId = f.assigneeId;
  if (f.creatorId) out.creatorId = f.creatorId;
  if (f.projectId) out.projectId = f.projectId;
  if (f.milestoneId) out.milestoneId = f.milestoneId;
  if (f.labelIds?.length) out.labelIds = uniqSorted(f.labelIds);
  if (f.priorities?.length) out.priorities = uniqSorted(f.priorities);
  if (f.parentId) out.parentId = f.parentId;
  if (f.dueFrom) out.dueFrom = f.dueFrom;
  if (f.dueTo) out.dueTo = f.dueTo;
  if (f.includeArchived) out.includeArchived = true;
  return out;
}

export function normalizeViewState(s: IssueViewState): IssueViewState {
  return {
    ...s,
    filters: normalizeFilters(s.filters),
    columns: s.columns.length
      ? COLUMNS.filter((c) => s.columns.includes(c))
      : [...BASE_VIEW_STATE.columns],
  };
}

const idOr = <T extends string>(raw: string | null, specials: readonly T[]): string | undefined =>
  raw === null
    ? undefined
    : (specials as readonly string[]).includes(raw) || isUuid(raw)
      ? raw
      : undefined;

/** Parse the query string; invalid values are ignored (fall back to defaults). */
export function parseViewState(
  params: Pick<URLSearchParams, 'get'>,
  defaults: IssueViewState = BASE_VIEW_STATE,
): IssueViewState {
  const filters: IssueFilterValues = { ...defaults.filters };
  const q = params.get(P.q);
  if (q !== null) filters.q = q.slice(0, 200);
  const stateIds = csv(params.get(P.stateIds)).filter(isUuid);
  if (stateIds.length) filters.stateIds = stateIds.slice(0, 50);
  const stateTypes = csv(params.get(P.stateTypes)).filter((t): t is WorkflowStateType =>
    (WORKFLOW_STATE_TYPES as readonly string[]).includes(t),
  );
  if (stateTypes.length) filters.stateTypes = stateTypes;
  const assignee = idOr(params.get(P.assigneeId), ['me', 'none'] as const);
  if (assignee) filters.assigneeId = assignee;
  const creator = idOr(params.get(P.creatorId), ['me'] as const);
  if (creator) filters.creatorId = creator;
  const project = idOr(params.get(P.projectId), ['none'] as const);
  if (project) filters.projectId = project;
  const milestone = idOr(params.get(P.milestoneId), [] as const);
  if (milestone) filters.milestoneId = milestone;
  const labels = csv(params.get(P.labelIds)).filter(isUuid);
  if (labels.length) filters.labelIds = labels.slice(0, 20);
  const priorities = csv(params.get(P.priorities))
    .filter((p) => /^[0-4]$/.test(p))
    .map(Number);
  if (priorities.length) filters.priorities = priorities;
  const parent = idOr(params.get(P.parentId), ['none'] as const);
  if (parent) filters.parentId = parent;
  const dueFrom = params.get(P.dueFrom);
  if (dueFrom && isValidDateOnly(dueFrom)) filters.dueFrom = dueFrom;
  const dueTo = params.get(P.dueTo);
  if (dueTo && isValidDateOnly(dueTo)) filters.dueTo = dueTo;
  if (params.get(P.includeArchived) === '1') filters.includeArchived = true;

  const columns = csv(params.get(P.columns)).filter((c): c is ViewColumn =>
    (COLUMNS as readonly string[]).includes(c),
  );
  const hideEmpty = params.get(P.hideEmpty);
  return normalizeViewState({
    filters,
    layout: oneOf(viewsContract.VIEW_LAYOUTS, params.get(P.layout)) ?? defaults.layout,
    group: oneOf(LIST_GROUPS, params.get(P.group)) ?? defaults.group,
    sort: oneOf(SORT_FIELDS, params.get(P.sort)) ?? defaults.sort,
    order: oneOf(['asc', 'desc'] as const, params.get(P.order)) ?? defaults.order,
    columns: columns.length ? columns : defaults.columns,
    swimlane: oneOf(SWIMLANES, params.get(P.swimlane)) ?? defaults.swimlane,
    hideEmpty: hideEmpty === null ? defaults.hideEmpty : hideEmpty === '1',
  });
}

const sameArray = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Write the view state into `base` (other params are kept). Values equal to the defaults are
 * omitted so default URLs stay clean.
 */
export function serializeViewState(
  state: IssueViewState,
  defaults: IssueViewState = BASE_VIEW_STATE,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const out = new URLSearchParams(base);
  for (const key of VIEW_STATE_PARAMS) out.delete(key);
  const s = normalizeViewState(state);
  const d = normalizeViewState(defaults);
  const f = s.filters;
  if (f.q) out.set(P.q, f.q);
  if (f.stateIds) out.set(P.stateIds, f.stateIds.join(','));
  if (f.stateTypes) out.set(P.stateTypes, f.stateTypes.join(','));
  if (f.assigneeId) out.set(P.assigneeId, f.assigneeId);
  if (f.creatorId) out.set(P.creatorId, f.creatorId);
  if (f.projectId) out.set(P.projectId, f.projectId);
  if (f.milestoneId) out.set(P.milestoneId, f.milestoneId);
  if (f.labelIds) out.set(P.labelIds, f.labelIds.join(','));
  if (f.priorities) out.set(P.priorities, f.priorities.join(','));
  if (f.parentId) out.set(P.parentId, f.parentId);
  if (f.dueFrom) out.set(P.dueFrom, f.dueFrom);
  if (f.dueTo) out.set(P.dueTo, f.dueTo);
  if (f.includeArchived) out.set(P.includeArchived, '1');
  if (s.layout !== d.layout) out.set(P.layout, s.layout);
  if (s.group !== d.group) out.set(P.group, s.group);
  if (s.sort !== d.sort) out.set(P.sort, s.sort);
  if (s.order !== d.order) out.set(P.order, s.order);
  if (!sameArray(s.columns, d.columns)) out.set(P.columns, s.columns.join(','));
  if (s.swimlane !== d.swimlane) out.set(P.swimlane, s.swimlane);
  if (s.hideEmpty !== d.hideEmpty) out.set(P.hideEmpty, s.hideEmpty ? '1' : '0');
  return out;
}

export function countActiveFilters(f: IssueFilterValues): number {
  const n = normalizeFilters(f);
  return Object.keys(n).filter((k) => k !== 'q').length;
}

/** Merge page scope filters (e.g. "active" = started states) with the user's filters. */
export function withScope(user: IssueFilterValues, scope: IssueFilterValues): IssueFilterValues {
  const out: IssueFilterValues = { ...user, ...scope };
  if (scope.stateTypes && user.stateTypes) {
    const both = user.stateTypes.filter((t) => scope.stateTypes!.includes(t));
    // An empty intersection must match nothing, not everything.
    out.stateTypes = both.length ? both : scope.stateTypes;
    if (!both.length) out.stateIds = ['00000000-0000-4000-8000-000000000000'];
  }
  return out;
}

// --------------------------------------------------------------------------- saved views

export type ViewConfig = viewsContract.ViewConfig;
export type ViewFilters = viewsContract.ViewFilters;

/**
 * Saved-view filters: the view API has no "no project" filter and rejects an inverted due
 * range (the list API accepts it and matches nothing), so an inverted range is swapped.
 */
export function toViewFilters(f: IssueFilterValues): ViewFilters {
  const { projectId, ...rest } = normalizeFilters(f);
  if (rest.dueFrom && rest.dueTo && rest.dueFrom > rest.dueTo)
    [rest.dueFrom, rest.dueTo] = [rest.dueTo, rest.dueFrom];
  return { ...rest, ...(projectId && projectId !== 'none' ? { projectId } : {}) };
}

export function viewStateToConfig(s: IssueViewState): ViewConfig {
  return {
    layout: s.layout,
    filters: toViewFilters(s.filters),
    sort: { field: s.sort, direction: s.order },
    groupBy: s.layout === 'board' ? (s.swimlane !== 'none' ? s.swimlane : 'state') : s.group,
    visibleColumns: s.columns.length ? [...s.columns] : [...BASE_VIEW_STATE.columns],
  };
}

/** A saved view's configuration as view state (board views: groupBy → swimlanes). */
export function configToViewState(c: ViewConfig): IssueViewState {
  const board = c.layout === 'board';
  return normalizeViewState({
    filters: { ...c.filters },
    layout: c.layout,
    group: board ? 'none' : c.groupBy,
    sort: c.sort.field,
    order: c.sort.direction,
    columns: [...c.visibleColumns],
    swimlane:
      board && (SWIMLANES as readonly string[]).includes(c.groupBy)
        ? (c.groupBy as Swimlane)
        : 'none',
    hideEmpty: false,
  });
}

/** Whether two states differ in a way a saved view would persist. */
export function viewConfigDiffers(a: IssueViewState, b: IssueViewState): boolean {
  return JSON.stringify(viewStateToConfig(a)) !== JSON.stringify(viewStateToConfig(b));
}
