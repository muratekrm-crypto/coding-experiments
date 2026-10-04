'use client';

import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { LIMITS } from '@nexus/shared';
import type {
  issuesContract,
  labelsContract,
  Member,
  projectsContract,
  teamsContract,
  viewsContract,
  workflowsContract,
} from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { useT } from '../i18n/provider';
import { useOrgId } from '../org/org-provider';
import { useRealtime } from '../realtime/provider';
import { toast } from '@/components/ui/toast';
import { ApiError, api, http, orgPath } from './client';
import { dataKeys } from './org-data';

/**
 * Issues data layer: query keys, list/detail/calendar queries, realtime freshness and
 * mutations with optimistic updates.
 *
 * Optimistic updates use an OVERLAY instead of snapshot/rollback: every in-flight mutation
 * registers a pending op (a pure function over an issue). What components render is
 * `server cache ∘ pending ops`. On success the server's answer is written into the cache
 * (guarded by the issue `version`, so a late, stale answer never wins) and the op is dropped;
 * on failure the op is dropped — which IS the rollback, and it cannot clobber a later
 * mutation that already succeeded. Refetches (realtime, focus) land underneath the overlay, so
 * a refetch racing an in-flight move never makes the card jump back.
 */

export type IssueSummary = issuesContract.IssueSummary;
export type Issue = issuesContract.Issue;
export type IssueSort = issuesContract.IssueSort;
export type IssuePatch = Omit<issuesContract.UpdateIssueBody, 'version'>;
export type BulkPatch = issuesContract.BulkUpdateBody['patch'];
export type BulkFailureCode = issuesContract.BulkFailureCode;
type WorkflowState = workflowsContract.WorkflowState;
type Label = labelsContract.Label;
type Project = projectsContract.Project;
type Milestone = projectsContract.Milestone;
type Team = teamsContract.Team;

/** List filters: the saved-view filter shape, plus `projectId: 'none'` (list API only). */
export type IssueFilterValues = Omit<viewsContract.ViewFilters, 'projectId'> & {
  projectId?: string;
};

export interface IssueListQuery {
  teamId?: string;
  filters: IssueFilterValues;
  sort: IssueSort;
  order: 'asc' | 'desc';
}

export interface IssueListData {
  issues: IssueSummary[];
  /** More issues match than were loaded (LIST_MAX_PAGES × LIST_PAGE_SIZE). */
  truncated: boolean;
}

export const LIST_PAGE_SIZE = LIMITS.pageSizeMax;
export const LIST_MAX_PAGES = 25;

// ------------------------------------------------------------------------------------- keys

/** Stable, minimal form of a list query (used as the cache key). */
export function normalizeListQuery(q: IssueListQuery): IssueListQuery {
  const f: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(q.filters)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      f[k] = [...v].sort();
    } else f[k] = v;
  }
  return {
    ...(q.teamId ? { teamId: q.teamId } : {}),
    filters: Object.fromEntries(Object.entries(f).sort(([a], [b]) => (a < b ? -1 : 1))),
    sort: q.sort,
    order: q.order,
  };
}

export const issueKeys = {
  all: (orgId: string) => ['org', orgId, 'issues'] as const,
  lists: (orgId: string) => ['org', orgId, 'issues', 'list'] as const,
  list: (orgId: string, q: IssueListQuery) =>
    ['org', orgId, 'issues', 'list', normalizeListQuery(q)] as const,
  detail: (orgId: string, ref: string) => ['org', orgId, 'issues', 'detail', ref] as const,
  calendar: (orgId: string, params: CalendarParams) =>
    ['org', orgId, 'issues', 'calendar', params] as const,
  search: (orgId: string, q: string, teamId?: string) =>
    ['org', orgId, 'issues', 'search', { q, teamId: teamId ?? null }] as const,
  /** Team issue templates (under the team key: team/config events invalidate them). */
  templates: (orgId: string, teamId: string) => [...dataKeys.teams(orgId), teamId, 'templates'],
  /** Project milestones (under the projects key: project events invalidate them). */
  milestones: (orgId: string, projectId: string) =>
    [...dataKeys.projects(orgId), 'milestones', projectId] as const,
  teamProjects: (orgId: string, teamId: string) =>
    [...dataKeys.projects(orgId), 'team', teamId] as const,
};

/** Query-string parameters for GET …/issues (arrays are sent comma-separated). */
export function toListParams(q: IssueListQuery): Record<string, string | string[] | undefined> {
  const f = q.filters;
  return {
    teamId: q.teamId,
    stateIds: f.stateIds,
    stateTypes: f.stateTypes,
    assigneeId: f.assigneeId,
    creatorId: f.creatorId,
    projectId: f.projectId,
    milestoneId: f.milestoneId,
    labelIds: f.labelIds,
    priorities: f.priorities?.map(String),
    parentId: f.parentId,
    dueFrom: f.dueFrom,
    dueTo: f.dueTo,
    q: f.q,
    includeArchived: f.includeArchived ? 'true' : undefined,
    sort: q.sort,
    order: q.order,
  };
}

// ------------------------------------------------------------------------- pure cache logic

const ISSUE_ONLY_KEYS = ['description', 'recurrence', 'relations', 'watcherCount', 'isWatching'];

/** Strip detail-only fields (list caches hold summaries). */
export function toSummary(issue: IssueSummary | Issue): IssueSummary {
  if (!('description' in issue)) return issue;
  const out: Record<string, unknown> = { ...issue };
  for (const k of ISSUE_ONLY_KEYS) delete out[k];
  return out as IssueSummary;
}

/**
 * Merge a fresh server page into what the cache holds: an issue whose cached copy has a
 * HIGHER version keeps the cached copy (the fresh page was computed before a write we already
 * know about). Issues missing from the fresh page are gone (deleted or filtered out).
 */
export function mergeFreshList(
  fresh: readonly IssueSummary[],
  cached: readonly IssueSummary[] | undefined,
): IssueSummary[] {
  if (!cached || cached.length === 0) return [...fresh];
  const byId = new Map(cached.map((i) => [i.id, i]));
  return fresh.map((i) => {
    const old = byId.get(i.id);
    return old && old.version > i.version ? old : i;
  });
}

/** Replace `incoming` in a list when it is at least as new as the cached copy. */
export function replaceIssueInList(
  list: readonly IssueSummary[],
  incoming: IssueSummary,
): IssueSummary[] | null {
  const idx = list.findIndex((i) => i.id === incoming.id);
  if (idx === -1) return null;
  const cur = list[idx]!;
  if (incoming.version < cur.version) return null;
  const next = [...list];
  next[idx] = toSummary(incoming);
  return next;
}

/** A pending optimistic op: `apply` returns the issue as it will look, or null when removed. */
export interface PendingOp {
  id: number;
  issueIds: readonly string[];
  apply: (issue: IssueSummary) => IssueSummary | null;
}

export function applyPendingOps<T extends IssueSummary>(
  issues: readonly T[],
  ops: readonly PendingOp[],
): T[] {
  if (ops.length === 0) return issues as T[];
  const out: T[] = [];
  for (const issue of issues) {
    let cur: IssueSummary | null = issue;
    for (const op of ops) {
      if (cur === null) break;
      if (op.issueIds.includes(issue.id)) cur = op.apply(cur);
    }
    if (cur) out.push(cur as T);
  }
  return out;
}

/** Store of pending ops (one per QueryClient). Subscribable for useSyncExternalStore. */
export class PendingOpsStore {
  private ops: readonly PendingOp[] = [];
  private seq = 0;
  private readonly listeners = new Set<() => void>();

  add(issueIds: readonly string[], apply: PendingOp['apply']): number {
    this.seq += 1;
    this.ops = [...this.ops, { id: this.seq, issueIds, apply }];
    this.emit();
    return this.seq;
  }

  remove(id: number): void {
    const next = this.ops.filter((o) => o.id !== id);
    if (next.length === this.ops.length) return;
    this.ops = next;
    this.emit();
  }

  has(issueId: string): boolean {
    return this.ops.some((o) => o.issueIds.includes(issueId));
  }

  readonly snapshot = (): readonly PendingOp[] => this.ops;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(): void {
    this.listeners.forEach((l) => l());
  }
}

const stores = new WeakMap<QueryClient, PendingOpsStore>();
export function pendingOpsFor(qc: QueryClient): PendingOpsStore {
  let store = stores.get(qc);
  if (!store) {
    store = new PendingOpsStore();
    stores.set(qc, store);
  }
  return store;
}

export function usePendingOps(): readonly PendingOp[] {
  const store = pendingOpsFor(useQueryClient());
  return useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
}

/**
 * Issues known to have been deleted (from `issue.deleted` events), by id and identifier
 * (lower-cased). Lets the issue page say "This issue was deleted." even when a team-room event
 * already removed the issue from every cache before the page could notice. One per QueryClient.
 */
export class DeletedIssuesStore {
  private readonly refs = new Set<string>();
  private version = 0;
  private readonly listeners = new Set<() => void>();

  add(issue: { id?: string | null; identifier?: string | null }): void {
    const before = this.refs.size;
    if (issue.id) this.refs.add(issue.id.toLowerCase());
    if (issue.identifier) this.refs.add(issue.identifier.toLowerCase());
    if (this.refs.size === before) return;
    this.version += 1;
    this.listeners.forEach((l) => l());
  }

  has(ref: string | null | undefined): boolean {
    return !!ref && this.refs.has(ref.toLowerCase());
  }

  readonly snapshot = (): number => this.version;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

const deletedStores = new WeakMap<QueryClient, DeletedIssuesStore>();
export function deletedIssuesFor(qc: QueryClient): DeletedIssuesStore {
  let store = deletedStores.get(qc);
  if (!store) {
    store = new DeletedIssuesStore();
    deletedStores.set(qc, store);
  }
  return store;
}

/** Whether the issue with this id or identifier is known to have been deleted. */
export function useIsIssueDeleted(ref: string | null | undefined): boolean {
  const store = deletedIssuesFor(useQueryClient());
  const read = () => store.has(ref);
  return useSyncExternalStore(store.subscribe, read, read);
}

// ---------------------------------------------------------------- optimistic field patches

export interface PatchRefs {
  /** Workflow states of the issue's (target) team. */
  states?: readonly WorkflowState[];
  members?: readonly Member[];
  labels?: readonly Label[];
  projects?: readonly Project[];
  milestones?: readonly Milestone[];
  teams?: readonly Team[];
  /** Summary of the new parent (set by the caller, which picked it). */
  parent?: IssueSummary['parent'];
}

export const stateSummary = (s: Pick<WorkflowState, 'id' | 'name' | 'type' | 'color'>) => ({
  id: s.id,
  name: s.name,
  type: s.type,
  color: s.color,
});

/**
 * Apply an update patch to a summary for optimistic display. Unknown references (e.g. a
 * label not in the cache) leave the field unchanged; the server answer fixes it moments later.
 */
export function applyIssuePatch(
  issue: IssueSummary,
  patch: IssuePatch | BulkPatch,
  refs: PatchRefs = {},
): IssueSummary {
  const next: IssueSummary = { ...issue };
  const p = patch as IssuePatch & BulkPatch;
  if (p.title !== undefined) next.title = p.title;
  if (p.priority !== undefined) next.priority = p.priority;
  if (p.estimate !== undefined) next.estimate = p.estimate;
  if (p.dueDate !== undefined) next.dueDate = p.dueDate;
  if (p.startDate !== undefined) next.startDate = p.startDate;
  if (p.teamId !== undefined && p.teamId !== issue.team.id) {
    const team = refs.teams?.find((t) => t.id === p.teamId);
    if (team) next.team = { id: team.id, key: team.key, name: team.name };
    if (p.stateId === undefined) {
      const mapped = refs.states?.find((s) => s.type === issue.state.type) ?? refs.states?.[0];
      if (mapped) next.state = stateSummary(mapped);
    }
  }
  if (p.stateId !== undefined) {
    const s = refs.states?.find((x) => x.id === p.stateId);
    if (s) next.state = stateSummary(s);
  }
  if (p.assigneeId !== undefined) {
    if (p.assigneeId === null) next.assignee = null;
    else {
      const m = refs.members?.find((x) => x.userId === p.assigneeId);
      if (m) next.assignee = { id: m.userId, name: m.name, avatarUrl: m.avatarUrl };
    }
  }
  const labelSummary = (id: string) => {
    const l = refs.labels?.find((x) => x.id === id) ?? issue.labels.find((x) => x.id === id);
    return l ? { id: l.id, name: l.name, color: l.color } : null;
  };
  if (p.labelIds !== undefined) {
    next.labels = p.labelIds.map(labelSummary).filter((l) => l !== null);
  }
  if (p.addLabelIds?.length || p.removeLabelIds?.length) {
    const remove = new Set(p.removeLabelIds ?? []);
    const kept = next.labels.filter((l) => !remove.has(l.id));
    const have = new Set(kept.map((l) => l.id));
    const added = (p.addLabelIds ?? [])
      .filter((id) => !have.has(id))
      .map(labelSummary)
      .filter((l) => l !== null);
    next.labels = [...kept, ...added];
  }
  if (p.projectId !== undefined) {
    if (p.projectId === null) next.project = null;
    else {
      const pr = refs.projects?.find((x) => x.id === p.projectId);
      if (pr) next.project = { id: pr.id, name: pr.name, icon: pr.icon, color: pr.color };
    }
    if (p.projectId !== issue.project?.id && p.milestoneId === undefined) next.milestone = null;
  }
  if (p.milestoneId !== undefined) {
    if (p.milestoneId === null) next.milestone = null;
    else {
      const ms = refs.milestones?.find((x) => x.id === p.milestoneId);
      if (ms) next.milestone = { id: ms.id, name: ms.name };
    }
  }
  if (p.parentId !== undefined) {
    next.parent = p.parentId === null ? null : (refs.parent ?? next.parent);
  }
  if (p.archive !== undefined) {
    next.archivedAt = p.archive ? (issue.archivedAt ?? new Date().toISOString()) : null;
  }
  if (p.recurrence !== undefined) next.isRecurring = p.recurrence !== null;
  return next;
}

/** Midpoint position for an optimistic board drop between two visible neighbours. */
export function optimisticSortOrder(above: number | null, below: number | null): number {
  if (above !== null && below !== null) return (above + below) / 2;
  if (above !== null) return above + 1;
  if (below !== null) return below - 1;
  return 0;
}

// --------------------------------------------------------------------------- cache walkers

const isListData = (d: unknown): d is IssueListData =>
  typeof d === 'object' && d !== null && Array.isArray((d as IssueListData).issues);
const isIssueData = (d: unknown): d is Issue =>
  typeof d === 'object' &&
  d !== null &&
  typeof (d as Issue).id === 'string' &&
  typeof (d as Issue).identifier === 'string';

/**
 * Map every cached issue (lists, calendar, search results, detail) of the org through `fn`.
 * `fn` returns the new issue, null to remove it, or undefined to leave it untouched.
 */
export function updateIssueCaches(
  qc: QueryClient,
  orgId: string,
  fn: (issue: IssueSummary) => IssueSummary | null | undefined,
): void {
  for (const [key, data] of qc.getQueriesData({ queryKey: issueKeys.all(orgId) })) {
    if (isListData(data)) {
      let changed = false;
      const issues: IssueSummary[] = [];
      for (const i of data.issues) {
        const r = fn(i);
        if (r === undefined) issues.push(i);
        else {
          changed = true;
          if (r !== null) issues.push(r);
        }
      }
      if (changed) qc.setQueryData(key, { ...data, issues });
    } else if (isIssueData(data)) {
      const r = fn(data);
      if (r === null) qc.removeQueries({ queryKey: key as QueryKey, exact: true });
      else if (r !== undefined) qc.setQueryData(key, { ...data, ...r });
    }
  }
}

/** Write a server answer everywhere it is cached (version-guarded). */
export function writeIssue(qc: QueryClient, orgId: string, incoming: IssueSummary | Issue): void {
  const summary = toSummary(incoming);
  for (const [key, data] of qc.getQueriesData({ queryKey: issueKeys.all(orgId) })) {
    if (isListData(data)) {
      const next = replaceIssueInList(data.issues, summary);
      if (next) qc.setQueryData(key, { ...data, issues: next });
    } else if (isIssueData(data) && data.id === incoming.id && incoming.version >= data.version) {
      qc.setQueryData(key, 'description' in incoming ? incoming : { ...data, ...summary });
    }
  }
}

/** Latest cached server copy of an issue (highest version across caches). */
export function findCachedIssue(
  qc: QueryClient,
  orgId: string,
  issueId: string,
): IssueSummary | undefined {
  let best: IssueSummary | undefined;
  for (const [, data] of qc.getQueriesData({ queryKey: issueKeys.all(orgId) })) {
    const candidates = isListData(data) ? data.issues : isIssueData(data) ? [data] : [];
    for (const i of candidates)
      if (i.id === issueId && (!best || i.version > best.version)) best = i;
  }
  return best;
}

const refreshTimers = new WeakMap<QueryClient, ReturnType<typeof setTimeout>>();
/** Debounced refetch of every issue query of the org (realtime bursts → one refetch). */
export function scheduleIssueRefresh(qc: QueryClient, orgId: string, delayMs = 250): void {
  if (refreshTimers.has(qc)) return;
  refreshTimers.set(
    qc,
    setTimeout(() => {
      refreshTimers.delete(qc);
      void qc.invalidateQueries({ queryKey: issueKeys.all(orgId) });
    }, delayMs),
  );
}

// ------------------------------------------------------------------------------- fetching

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

async function fetchIssueList(
  orgId: string,
  q: IssueListQuery,
  signal: AbortSignal | undefined,
): Promise<IssueListData> {
  const issues: IssueSummary[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < LIST_MAX_PAGES; page++) {
    const res = await http.get<Page<IssueSummary>>(
      orgPath(orgId, 'issues'),
      { ...toListParams(q), limit: LIST_PAGE_SIZE, cursor },
      signal,
    );
    issues.push(...res.data);
    if (!res.pageInfo.hasMore || !res.pageInfo.nextCursor) return { issues, truncated: false };
    cursor = res.pageInfo.nextCursor;
  }
  return { issues, truncated: true };
}

const EMPTY: IssueSummary[] = [];

/**
 * Every issue matching the query (all pages up to LIST_MAX_PAGES × 100), with pending
 * optimistic ops applied. Board and grouped list views need the full set.
 */
export function useIssueList(q: IssueListQuery, options: { enabled?: boolean } = {}) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const key = issueKeys.list(orgId, q);
  const query = useQuery({
    queryKey: key,
    enabled: options.enabled ?? true,
    queryFn: async ({ signal }) => {
      const fresh = await fetchIssueList(orgId, q, signal);
      const cached = qc.getQueryData<IssueListData>(key);
      return { ...fresh, issues: mergeFreshList(fresh.issues, cached?.issues) };
    },
  });
  const ops = usePendingOps();
  const issues = useMemo(
    () => applyPendingOps(query.data?.issues ?? EMPTY, ops),
    [query.data, ops],
  );
  return { ...query, issues, truncated: query.data?.truncated ?? false };
}

/** One issue by id or identifier (ENG-42), with pending ops applied. */
export function useIssue(ref: string | null | undefined) {
  const orgId = useOrgId();
  const query = useQuery({
    queryKey: issueKeys.detail(orgId, ref ?? 'none'),
    enabled: !!ref,
    queryFn: ({ signal }) =>
      http
        .get<{ data: Issue }>(orgPath(orgId, 'issues', ref!), undefined, signal)
        .then((r) => r.data),
  });
  const ops = usePendingOps();
  const issue = useMemo(() => {
    if (!query.data) return undefined;
    const [patched] = applyPendingOps([query.data], ops);
    return patched ? ({ ...query.data, ...patched } as Issue) : undefined;
  }, [query.data, ops]);
  return { ...query, issue };
}

export interface CalendarParams {
  from: string;
  to: string;
  teamId?: string;
  assigneeId?: string;
  /** Only issues of this project (the project's Calendar tab). */
  projectId?: string;
}

export function useCalendarIssues(params: CalendarParams) {
  const orgId = useOrgId();
  const query = useQuery<IssueListData>({
    queryKey: issueKeys.calendar(orgId, params),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      http
        .get<{ data: IssueSummary[]; truncated: boolean }>(
          orgPath(orgId, 'calendar', 'issues'),
          { ...params },
          signal,
        )
        .then((r): IssueListData => ({ issues: r.data, truncated: r.truncated })),
  });
  const ops = usePendingOps();
  const issues = useMemo(
    () => applyPendingOps(query.data?.issues ?? EMPTY, ops),
    [query.data, ops],
  );
  return { ...query, issues, truncated: query.data?.truncated ?? false };
}

/**
 * Workflow states of several teams at once (cross-team boards, bulk edits). Shares the cache
 * entries of `useWorkflowStates` (same keys and payload).
 */
export function useTeamsStates(teamIds: readonly string[]) {
  const orgId = useOrgId();
  const signature = [...new Set(teamIds)].sort().join(',');
  const combine = useCallback(
    (results: Array<{ data?: WorkflowState[]; isLoading: boolean }>) => {
      const ids = signature ? signature.split(',') : [];
      const byTeam = new Map<string, WorkflowState[]>();
      results.forEach((r, i) => {
        if (r.data) byTeam.set(ids[i]!, r.data);
      });
      return { byTeam, isLoading: results.some((r) => r.isLoading) };
    },
    [signature],
  );
  return useQueries({
    queries: (signature ? signature.split(',') : []).map((teamId) => ({
      queryKey: dataKeys.states(orgId, teamId),
      staleTime: 60_000,
      queryFn: () =>
        http
          .get<{ data: WorkflowState[] }>(orgPath(orgId, 'teams', teamId, 'states'))
          .then((r) => r.data),
    })),
    combine,
  });
}

/** Title/identifier search (parent issue picker). */
export function useIssueSearch(q: string, options: { teamId?: string; enabled?: boolean } = {}) {
  const orgId = useOrgId();
  return useQuery<IssueListData>({
    queryKey: issueKeys.search(orgId, q, options.teamId),
    enabled: options.enabled ?? true,
    staleTime: 10_000,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      http
        .get<Page<IssueSummary>>(
          orgPath(orgId, 'issues'),
          { q: q.trim() || undefined, teamId: options.teamId, limit: 20, sort: 'updatedAt' },
          signal,
        )
        .then((r): IssueListData => ({ issues: r.data, truncated: r.pageInfo.hasMore })),
  });
}

export function useIssueTemplates(teamId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: issueKeys.templates(orgId, teamId ?? 'none'),
    enabled: !!teamId,
    staleTime: 60_000,
    queryFn: () =>
      http
        .get<{
          data: teamsContract.IssueTemplate[];
        }>(orgPath(orgId, 'teams', teamId!, 'templates'))
        .then((r) => r.data),
  });
}

export function useMilestones(projectId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: issueKeys.milestones(orgId, projectId ?? 'none'),
    enabled: !!projectId,
    staleTime: 60_000,
    queryFn: () =>
      http
        .get<{ data: Milestone[] }>(orgPath(orgId, 'projects', projectId!, 'milestones'))
        .then((r) => r.data),
  });
}

/** Projects linked to a team (team "Projects" tab). */
export function useTeamProjects(teamId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: issueKeys.teamProjects(orgId, teamId ?? 'none'),
    enabled: !!teamId,
    queryFn: () =>
      http
        .get<{ data: Project[] }>(orgPath(orgId, 'projects'), { teamId: teamId!, limit: 100 })
        .then((r) => r.data),
  });
}

// ------------------------------------------------------------------------------- realtime

const ISSUE_EVENTS = new Set([
  'issue.created',
  'issue.updated',
  'issue.archived',
  'issue.restored',
  'issue.deleted',
  'issues.state_moved',
]);

/**
 * Keep issue caches fresh for the given teams: subscribes to their team rooms. Deletions are
 * applied immediately; everything else triggers a debounced refetch (snapshots in events do
 * not carry everything a row shows, e.g. sort order or names), which lands under the overlay.
 */
export function useIssueRealtime(teamIds: readonly string[]): void {
  const client = useRealtime();
  const qc = useQueryClient();
  const orgId = useOrgId();
  const signature = [...new Set(teamIds)].sort().join(',');
  useEffect(() => {
    if (!signature) return;
    const handler = (event: RealtimeEvent) => {
      if (!ISSUE_EVENTS.has(event.type)) return;
      const issueId = (event.data as { issue?: { id?: string } } | null)?.issue?.id;
      if (event.type === 'issue.deleted' && issueId) {
        // Remember it first: a page showing this issue then says "deleted", not "not found".
        deletedIssuesFor(qc).add(
          (event.data as { issue: { id: string; identifier?: string } }).issue,
        );
        updateIssueCaches(qc, orgId, (i) => (i.id === issueId ? null : undefined));
        return;
      }
      scheduleIssueRefresh(qc, orgId);
    };
    const offs = signature
      .split(',')
      .map((teamId) => client.subscribe(formatRoom('team', teamId), handler));
    return () => offs.forEach((off) => off());
  }, [client, qc, orgId, signature]);
}

// ------------------------------------------------------------------------------ mutations

/** Per-issue promise chains: writes to one issue run in order (versions stay coherent). */
const chains = new WeakMap<QueryClient, Map<string, Promise<unknown>>>();
function serial<T>(qc: QueryClient, issueId: string, fn: () => Promise<T>): Promise<T> {
  let map = chains.get(qc);
  if (!map) {
    map = new Map();
    chains.set(qc, map);
  }
  const prev = map.get(issueId) ?? Promise.resolve();
  const run = prev.catch(() => undefined).then(fn);
  map.set(issueId, run);
  // Cleanup on both outcomes; the caller handles the rejection (no unhandled derived promise).
  const cleanup = () => {
    if (map.get(issueId) === run) map.delete(issueId);
  };
  run.then(cleanup, cleanup);
  return run;
}

/** Current value of a patched field in comparable form (conflict detection). */
export function fieldValue(issue: IssueSummary, field: keyof IssuePatch): unknown {
  switch (field) {
    case 'stateId':
      return issue.state.id;
    case 'assigneeId':
      return issue.assignee?.id ?? null;
    case 'projectId':
      return issue.project?.id ?? null;
    case 'milestoneId':
      return issue.milestone?.id ?? null;
    case 'parentId':
      return issue.parent?.id ?? null;
    case 'teamId':
      return issue.team.id;
    case 'labelIds':
      return issue.labels
        .map((l) => l.id)
        .sort()
        .join(',');
    case 'addLabelIds':
    case 'removeLabelIds':
      return null; // additive label edits commute
    case 'recurrence':
      // Summaries only know whether the issue repeats; details carry the rule.
      return JSON.stringify(
        ('recurrence' in issue ? (issue as Issue).recurrence?.rule : undefined) ??
          issue.isRecurring,
      );
    default:
      return (issue as unknown as Record<string, unknown>)[field] ?? null;
  }
}

/**
 * After a 409: retrying with the new version is safe when nobody else touched the fields this
 * patch changes (the conflict came from an unrelated edit) — no update would be lost.
 */
export function isSafeToRetry(
  base: IssueSummary,
  current: IssueSummary,
  patch: IssuePatch,
): boolean {
  return (Object.keys(patch) as Array<keyof IssuePatch>).every(
    (k) => fieldValue(base, k) === fieldValue(current, k),
  );
}

export interface BulkResult {
  updated: string[];
  failed: Array<{ id: string; code: BulkFailureCode }>;
}

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

/** Reference data for optimistic patches, read from the shared caches. */
function cachedRefs(qc: QueryClient, orgId: string, teamId: string): PatchRefs {
  const projects = qc.getQueryData<Project[]>([...dataKeys.projects(orgId), 'options']);
  const milestoneQueries = qc.getQueriesData<Milestone[]>({
    queryKey: [...dataKeys.projects(orgId), 'milestones'],
  });
  const teamsQueries = qc.getQueriesData<Team[]>({ queryKey: dataKeys.teams(orgId) });
  return {
    states: qc.getQueryData<WorkflowState[]>(dataKeys.states(orgId, teamId)),
    members: qc.getQueryData<Member[]>(dataKeys.members(orgId)),
    labels: qc.getQueryData<Label[]>(dataKeys.labels(orgId)),
    projects,
    milestones: milestoneQueries.flatMap(([, d]) => d ?? []),
    teams: teamsQueries.flatMap(([, d]) => (Array.isArray(d) ? d : [])),
  };
}

/**
 * Issue mutations with optimistic updates. The returned object is stable (memoized rows can
 * depend on it). Every function resolves to the server answer or throws after toasting.
 */
export function useIssueMutations() {
  const qc = useQueryClient();
  const orgId = useOrgId();
  const t = useT();

  return useMemo(() => {
    const store = pendingOpsFor(qc);
    // Abort refetches already in flight: they were computed before this write and would
    // otherwise land after it (the version-guarded merge is the second line of defence).
    const cancelLists = () =>
      qc.cancelQueries({
        queryKey: issueKeys.all(orgId),
        predicate: (query) => query.state.data !== undefined,
      });

    /** PATCH with optimistic concurrency; 409 → safe retry or conflict toast. */
    async function update(
      issue: IssueSummary,
      patch: IssuePatch,
      extraRefs: PatchRefs = {},
    ): Promise<Issue> {
      const targetTeam = patch.teamId ?? issue.team.id;
      const refs = { ...cachedRefs(qc, orgId, targetTeam), ...extraRefs };
      const op = store.add([issue.id], (i) => applyIssuePatch(i, patch, refs));
      void cancelLists();
      try {
        return await serial(qc, issue.id, async () => {
          const base = findCachedIssue(qc, orgId, issue.id) ?? issue;
          const send = (version: number) =>
            http.patch<{ data: Issue }>(orgPath(orgId, 'issues', issue.id), { ...patch, version });
          let res: { data: Issue };
          try {
            res = await send(base.version);
          } catch (err) {
            const current = (err as ApiError).details as { current?: Issue } | undefined;
            if (
              err instanceof ApiError &&
              err.code === 'version_conflict' &&
              current?.current &&
              isSafeToRetry(base, current.current, patch)
            ) {
              writeIssue(qc, orgId, current.current);
              res = await send(current.current.version);
            } else throw err;
          }
          writeIssue(qc, orgId, res.data);
          scheduleIssueRefresh(qc, orgId, 600);
          return res.data;
        });
      } catch (err) {
        if (err instanceof ApiError && err.code === 'version_conflict') {
          const current = (err.details as { current?: Issue } | undefined)?.current;
          if (current) writeIssue(qc, orgId, current);
          toast.error(t('issues.errors.conflict', { identifier: issue.identifier }));
          scheduleIssueRefresh(qc, orgId, 0);
        } else {
          toast.error(
            t('issues.errors.updateFailed', {
              identifier: issue.identifier,
              message: errorMessage(err, t('common.unknownError')),
            }),
          );
        }
        throw err;
      } finally {
        store.remove(op);
      }
    }

    /** Board move (column + position). */
    async function move(
      issue: IssueSummary,
      input: issuesContract.MoveIssueBody,
      optimistic: { state: IssueSummary['state']; sortOrder: number },
    ): Promise<Issue> {
      const op = store.add([issue.id], (i) => ({
        ...i,
        state: optimistic.state,
        sortOrder: optimistic.sortOrder,
      }));
      void cancelLists();
      try {
        return await serial(qc, issue.id, async () => {
          const res = await http.post<{ data: Issue }>(
            orgPath(orgId, 'issues', issue.id, 'move'),
            input,
          );
          writeIssue(qc, orgId, res.data);
          // Neighbours may have been renumbered server-side (no events for those): refresh.
          scheduleIssueRefresh(qc, orgId, 600);
          return res.data;
        });
      } catch (err) {
        toast.error(
          t('issues.errors.moveFailed', {
            identifier: issue.identifier,
            message: errorMessage(err, t('common.unknownError')),
          }),
        );
        scheduleIssueRefresh(qc, orgId, 0);
        throw err;
      } finally {
        store.remove(op);
      }
    }

    /**
     * Bulk update. `patchFor(teamId)` builds the patch for each team (statuses differ per
     * team); null marks that team's issues as failed locally. Requests are chunked (≤100).
     */
    async function bulk(
      issues: readonly IssueSummary[],
      patchFor: (teamId: string) => BulkPatch | null,
    ): Promise<BulkResult> {
      const result: BulkResult = { updated: [], failed: [] };
      const groups = new Map<string, { patch: BulkPatch; issues: IssueSummary[] }>();
      for (const issue of issues) {
        const patch = patchFor(issue.team.id);
        if (!patch) {
          result.failed.push({ id: issue.id, code: 'invalid_state' });
          continue;
        }
        const k = JSON.stringify(patch);
        const g = groups.get(k) ?? { patch, issues: [] };
        g.issues.push(issue);
        groups.set(k, g);
      }
      const ops: number[] = [];
      for (const g of groups.values()) {
        const refsByTeam = new Map<string, PatchRefs>();
        const refsOf = (teamId: string) => {
          let r = refsByTeam.get(teamId);
          if (!r) refsByTeam.set(teamId, (r = cachedRefs(qc, orgId, teamId)));
          return r;
        };
        ops.push(
          store.add(
            g.issues.map((i) => i.id),
            (i) => applyIssuePatch(i, g.patch, refsOf(i.team.id)),
          ),
        );
      }
      void cancelLists();
      try {
        for (const g of groups.values()) {
          for (let i = 0; i < g.issues.length; i += LIMITS.bulkMax) {
            const chunk = g.issues.slice(i, i + LIMITS.bulkMax);
            const res = await http.post<BulkResult>(orgPath(orgId, 'issues', 'bulk'), {
              issueIds: chunk.map((x) => x.id),
              patch: g.patch,
            });
            const ok = new Set(res.updated);
            // Keep the successful part visible until the refetch lands.
            updateIssueCaches(qc, orgId, (x) =>
              ok.has(x.id)
                ? applyIssuePatch(x, g.patch, cachedRefs(qc, orgId, x.team.id))
                : undefined,
            );
            result.updated.push(...res.updated);
            result.failed.push(...res.failed);
          }
        }
        return result;
      } catch (err) {
        toast.error(t('issues.errors.actionFailed', { message: errorMessage(err, '') }));
        throw err;
      } finally {
        ops.forEach((id) => store.remove(id));
        scheduleIssueRefresh(qc, orgId, 0);
      }
    }

    async function setArchived(issue: IssueSummary, archived: boolean): Promise<Issue> {
      const op = store.add([issue.id], (i) => applyIssuePatch(i, { archive: archived }));
      void cancelLists();
      try {
        const res = await serial(qc, issue.id, () =>
          http.post<{ data: Issue }>(
            orgPath(orgId, 'issues', issue.id, archived ? 'archive' : 'restore'),
          ),
        );
        writeIssue(qc, orgId, res.data);
        scheduleIssueRefresh(qc, orgId, 600);
        return res.data;
      } catch (err) {
        toast.error(t('issues.errors.actionFailed', { message: errorMessage(err, '') }));
        throw err;
      } finally {
        store.remove(op);
      }
    }

    async function remove(issue: IssueSummary): Promise<void> {
      const op = store.add([issue.id], () => null);
      void cancelLists();
      try {
        await serial(qc, issue.id, () => http.delete(orgPath(orgId, 'issues', issue.id)));
        updateIssueCaches(qc, orgId, (i) => (i.id === issue.id ? null : undefined));
      } catch (err) {
        toast.error(t('issues.errors.actionFailed', { message: errorMessage(err, '') }));
        throw err;
      } finally {
        store.remove(op);
      }
    }

    async function duplicate(issue: IssueSummary): Promise<Issue> {
      try {
        const res = await http.post<{ data: Issue }>(
          orgPath(orgId, 'issues', issue.id, 'duplicate'),
          {},
        );
        scheduleIssueRefresh(qc, orgId, 0);
        return res.data;
      } catch (err) {
        toast.error(t('issues.errors.actionFailed', { message: errorMessage(err, '') }));
        throw err;
      }
    }

    return { update, move, bulk, setArchived, remove, duplicate };
  }, [qc, orgId, t]);
}

export type IssueMutations = ReturnType<typeof useIssueMutations>;

/** Create an issue. The Idempotency-Key makes a retried submission return the same issue. */
export function useCreateIssue() {
  const qc = useQueryClient();
  const orgId = useOrgId();
  return useMutation({
    mutationFn: ({
      body,
      idempotencyKey,
    }: {
      body: issuesContract.CreateIssueBody;
      idempotencyKey: string;
    }) =>
      api<{ data: Issue }>(orgPath(orgId, 'issues'), {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }).then((r) => r.data),
    onSuccess: () => scheduleIssueRefresh(qc, orgId, 0),
  });
}
