'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { RichTextDoc } from '@nexus/shared';
import type { activityContract, Member, projectsContract } from '@nexus/shared/contracts';
import { formatRoom, type RealtimeEvent } from '@nexus/shared/realtime';
import { toast } from '@/components/ui/toast';
import { useT } from '../i18n/provider';
import { useOrgId } from '../org/org-provider';
import { useRealtime, useRealtimeRoom } from '../realtime/provider';
import { ApiError, http, orgPath } from './client';
import { issueKeys } from './issues';
import { dataKeys } from './org-data';

/**
 * Projects data layer: query keys, list/detail/sub-resource queries, mutations (optimistic where
 * users repeat them: property edits, milestone dates and order) and realtime cache patching for
 * the `project:<id>` room.
 *
 * Every key starts with `dataKeys.projects(orgId)` (['org', orgId, 'projects', …]) so the shared
 * pickers (`useProjectOptions`, milestone pickers) live under the same prefix. Mutations refresh
 * the list-like entries (options, lists, team projects, calendar) instead of the whole prefix,
 * so an edit never triggers a refetch of the detail it just wrote.
 */

export type Project = projectsContract.Project;
export type ProjectDetail = projectsContract.ProjectDetail;
export type Milestone = projectsContract.Milestone;
export type ProjectUpdate = projectsContract.ProjectUpdate;
export type ProjectAnalytics = projectsContract.ProjectAnalytics;
export type CalendarProject = projectsContract.CalendarProject;
export type ProjectDependencies = projectsContract.ProjectDependencies;
export type ProjectStatus = Project['status'];
export type ProjectHealth = NonNullable<Project['health']>;
export type Progress = projectsContract.Progress;
export type Activity = activityContract.Activity;
type TeamRef = ProjectDetail['teams'][number];
type UserSummary = ProjectDetail['members'][number];

export type ProjectSort = 'updated' | 'created' | 'name';

export interface ProjectListFilters {
  status?: ProjectStatus[];
  teamId?: string;
  leadId?: string;
  q?: string;
  sort?: ProjectSort;
  includeArchived?: boolean;
}

export interface CreateProjectInput {
  name: string;
  description?: RichTextDoc | null;
  icon?: string | null;
  color?: string | null;
  status?: ProjectStatus;
  leadId?: string | null;
  teamIds?: string[];
  memberIds?: string[];
  startDate?: string | null;
  targetDate?: string | null;
}

export type ProjectPatch = Omit<projectsContract.UpdateProjectInput, 'description'> & {
  description?: RichTextDoc | null;
};

export interface MilestonePatch {
  name?: string;
  description?: string | null;
  targetDate?: string | null;
  completed?: boolean;
}

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

export const PROJECT_PAGE_SIZE = 100;
export const PROJECT_MAX_PAGES = 10;

// ------------------------------------------------------------------------------------- keys

/** Stable cache-key form of list filters (sorted statuses, empty values dropped). */
export function normalizeProjectFilters(f: ProjectListFilters): ProjectListFilters {
  const out: ProjectListFilters = {};
  if (f.status?.length) out.status = [...new Set(f.status)].sort();
  if (f.teamId) out.teamId = f.teamId;
  if (f.leadId) out.leadId = f.leadId;
  if (f.q?.trim()) out.q = f.q.trim();
  if (f.sort && f.sort !== 'updated') out.sort = f.sort;
  if (f.includeArchived) out.includeArchived = true;
  return out;
}

export const projectKeys = {
  all: (orgId: string) => dataKeys.projects(orgId),
  lists: (orgId: string) => [...dataKeys.projects(orgId), 'list'] as const,
  list: (orgId: string, f: ProjectListFilters) =>
    [...dataKeys.projects(orgId), 'list', normalizeProjectFilters(f)] as const,
  detail: (orgId: string, id: string) => [...dataKeys.projects(orgId), 'detail', id] as const,
  updates: (orgId: string, id: string) => [...dataKeys.projects(orgId), 'updates', id] as const,
  activity: (orgId: string, id: string) => [...dataKeys.projects(orgId), 'activity', id] as const,
  analytics: (orgId: string, id: string, params: { weeks: number; timeZone: string }) =>
    [...dataKeys.projects(orgId), 'analytics', id, params] as const,
  calendar: (orgId: string, range: { from: string; to: string }) =>
    [...dataKeys.projects(orgId), 'calendar', range] as const,
  /** Shared with the issue milestone picker (issueKeys.milestones). */
  milestones: (orgId: string, id: string) => issueKeys.milestones(orgId, id),
};

/** Key segments (after ['org', orgId, 'projects']) of list-like caches pickers and pages read. */
const LIST_SEGMENTS = new Set(['options', 'list', 'team', 'calendar']);

/** Refresh project lists/pickers after a change (not the detail caches already written). */
export function invalidateProjectLists(qc: QueryClient, orgId: string): Promise<void> {
  return qc.invalidateQueries({
    queryKey: dataKeys.projects(orgId),
    predicate: (q) => LIST_SEGMENTS.has(String(q.queryKey[3])),
  });
}

export function toProjectListParams(f: ProjectListFilters) {
  const n = normalizeProjectFilters(f);
  return {
    status: n.status,
    teamId: n.teamId,
    leadId: n.leadId,
    q: n.q,
    sort: n.sort,
    includeArchived: n.includeArchived ? 'true' : undefined,
  };
}

// ---------------------------------------------------------------------- pure cache helpers

/** The list-shaped summary of a detail (list caches hold summaries). */
export function toProjectSummary(d: ProjectDetail): Project {
  const {
    description: _description,
    teams: _teams,
    members: _members,
    milestones: _milestones,
    dependencies: _dependencies,
    permissions: _permissions,
    ...summary
  } = d;
  return summary;
}

/** Apply a property patch locally (optimistic). `members` resolves a new lead's summary. */
export function applyProjectPatch(
  detail: ProjectDetail,
  patch: ProjectPatch,
  members: readonly Pick<Member, 'userId' | 'name' | 'avatarUrl'>[] = [],
): ProjectDetail {
  const next: ProjectDetail = { ...detail };
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.icon !== undefined) next.icon = patch.icon;
  if (patch.color !== undefined) next.color = patch.color;
  if (patch.status !== undefined) next.status = patch.status;
  if (patch.startDate !== undefined) next.startDate = patch.startDate;
  if (patch.targetDate !== undefined) next.targetDate = patch.targetDate;
  if (patch.description !== undefined)
    next.description = patch.description as ProjectDetail['description'];
  if (patch.leadId !== undefined) {
    next.leadId = patch.leadId;
    const m = patch.leadId ? members.find((x) => x.userId === patch.leadId) : null;
    next.lead = m ? { id: m.userId, name: m.name, avatarUrl: m.avatarUrl } : null;
  }
  return next;
}

/** Realtime project snapshot (no rich text, no relations) published by the server. */
export interface ProjectSnapshot {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  status: ProjectStatus;
  health: ProjectHealth | null;
  leadId: string | null;
  startDate: string | null;
  targetDate: string | null;
  archivedAt: string | null;
  updatedAt: string;
}

/** Merge a realtime snapshot into a cached project. Stale snapshots (older updatedAt) are ignored. */
export function applyProjectSnapshot<T extends Project>(project: T, s: ProjectSnapshot): T {
  if (project.id !== s.id || s.updatedAt < project.updatedAt) return project;
  return {
    ...project,
    name: s.name,
    icon: s.icon,
    color: s.color,
    status: s.status,
    health: s.health,
    leadId: s.leadId,
    lead: s.leadId === project.leadId ? project.lead : null,
    startDate: s.startDate,
    targetDate: s.targetDate,
    archivedAt: s.archivedAt,
    updatedAt: s.updatedAt,
  };
}

/**
 * New milestone order after moving `id` directly after `afterId` (null = first). Unknown ids
 * leave the list unchanged. Positions are renumbered locally (the server's answer replaces them).
 */
export function reorderMilestones(
  list: readonly Milestone[],
  id: string,
  afterId: string | null,
): Milestone[] {
  const self = list.find((m) => m.id === id);
  if (!self || afterId === id) return [...list];
  const others = list.filter((m) => m.id !== id);
  const index = afterId === null ? -1 : others.findIndex((m) => m.id === afterId);
  if (afterId !== null && index < 0) return [...list];
  others.splice(index + 1, 0, self);
  return others.map((m, i) => ({ ...m, position: i + 1 }));
}

/** Apply a milestone patch locally (optimistic). */
export function patchMilestone(
  list: readonly Milestone[],
  id: string,
  patch: MilestonePatch,
  now: string = new Date().toISOString(),
): Milestone[] {
  return list.map((m) => {
    if (m.id !== id) return m;
    const next = { ...m };
    if (patch.name !== undefined) next.name = patch.name;
    if (patch.description !== undefined) next.description = patch.description;
    if (patch.targetDate !== undefined) next.targetDate = patch.targetDate;
    if (patch.completed !== undefined)
      next.completedAt = patch.completed ? (m.completedAt ?? now) : null;
    return next;
  });
}

/**
 * Field-level rollback of a failed optimistic milestone edit: a field is restored only while it
 * still holds the optimistic value, so a later successful edit (or a realtime refresh) wins.
 */
export function rollbackMilestone(
  list: readonly Milestone[],
  id: string,
  optimistic: Milestone,
  previous: Milestone,
): Milestone[] {
  const fields = ['name', 'description', 'targetDate', 'completedAt'] as const;
  return list.map((m) => {
    if (m.id !== id) return m;
    const next = { ...m };
    for (const f of fields) {
      if (optimistic[f] !== previous[f] && m[f] === optimistic[f]) {
        (next as Record<string, unknown>)[f] = previous[f];
      }
    }
    return next;
  });
}

/** Read-modify-write of the detail cache's milestones (and the milestone picker cache). */
function setMilestones(
  qc: QueryClient,
  orgId: string,
  projectId: string,
  update: (list: readonly Milestone[]) => Milestone[],
): void {
  qc.setQueryData<ProjectDetail>(projectKeys.detail(orgId, projectId), (d) =>
    d ? { ...d, milestones: update(d.milestones) } : d,
  );
  qc.setQueryData<Milestone[]>(projectKeys.milestones(orgId, projectId), (list) =>
    list ? update(list) : list,
  );
}

/** Toast for a failed mutation: "<context>: <server message>". */
function useErrorToast() {
  const t = useT();
  return (key: 'update' | 'change' | 'milestone' | 'move' | 'dependency', err: unknown) =>
    toast.error(
      t(`projects.errors.${key}`, {
        message: err instanceof ApiError ? err.message : t('common.unknownError'),
      }),
    );
}

// -------------------------------------------------------------------------------- queries

async function fetchProjects(
  orgId: string,
  f: ProjectListFilters,
  signal?: AbortSignal,
): Promise<{ projects: Project[]; truncated: boolean }> {
  const projects: Project[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < PROJECT_MAX_PAGES; page++) {
    const res = await http.get<Page<Project>>(
      orgPath(orgId, 'projects'),
      { ...toProjectListParams(f), limit: PROJECT_PAGE_SIZE, cursor },
      signal,
    );
    projects.push(...res.data);
    if (!res.pageInfo.hasMore || !res.pageInfo.nextCursor) return { projects, truncated: false };
    cursor = res.pageInfo.nextCursor;
  }
  return { projects, truncated: true };
}

/** Every project matching the filters (up to PROJECT_MAX_PAGES × 100). */
export function useProjects(filters: ProjectListFilters) {
  const orgId = useOrgId();
  return useQuery<{ projects: Project[]; truncated: boolean }>({
    queryKey: projectKeys.list(orgId, filters),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchProjects(orgId, filters, signal),
  });
}

export function useProject(projectId: string | null | undefined) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: projectKeys.detail(orgId, projectId ?? 'none'),
    enabled: !!projectId,
    retry: (count, err) => count < 2 && !(err instanceof ApiError && err.status < 500),
    queryFn: ({ signal }) =>
      http
        .get<{ data: ProjectDetail }>(orgPath(orgId, 'projects', projectId!), undefined, signal)
        .then((r) => r.data),
  });
}

export const UPDATES_PAGE_SIZE = 20;

export function useProjectUpdates(projectId: string, options: { limit?: number } = {}) {
  const orgId = useOrgId();
  const limit = options.limit ?? UPDATES_PAGE_SIZE;
  return useInfiniteQuery({
    queryKey: [...projectKeys.updates(orgId, projectId), { limit }],
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page<ProjectUpdate>) =>
      last.pageInfo.hasMore ? (last.pageInfo.nextCursor ?? undefined) : undefined,
    queryFn: ({ pageParam, signal }) =>
      http.get<Page<ProjectUpdate>>(
        orgPath(orgId, 'projects', projectId, 'updates'),
        { limit, cursor: pageParam },
        signal,
      ),
  });
}

export const ACTIVITY_PAGE_SIZE = 30;

export function useProjectActivity(projectId: string) {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: projectKeys.activity(orgId, projectId),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page<Activity>) =>
      last.pageInfo.hasMore ? (last.pageInfo.nextCursor ?? undefined) : undefined,
    queryFn: ({ pageParam, signal }) =>
      http.get<Page<Activity>>(
        orgPath(orgId, 'activity'),
        {
          entityType: 'project',
          entityId: projectId,
          limit: ACTIVITY_PAGE_SIZE,
          cursor: pageParam,
        },
        signal,
      ),
  });
}

export function useProjectAnalytics(projectId: string, weeks: number, timeZone: string) {
  const orgId = useOrgId();
  return useQuery<ProjectAnalytics>({
    queryKey: projectKeys.analytics(orgId, projectId, { weeks, timeZone }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    queryFn: ({ signal }) =>
      http
        .get<{ data: ProjectAnalytics }>(
          orgPath(orgId, 'projects', projectId, 'analytics'),
          { weeks, timeZone },
          signal,
        )
        .then((r) => r.data),
  });
}

/** Projects (and their milestones) on the calendar between two dates (≤ 366 days). */
export function useProjectCalendar(range: { from: string; to: string }) {
  const orgId = useOrgId();
  return useQuery<projectsContract.ProjectCalendar>({
    queryKey: projectKeys.calendar(orgId, range),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      http.get<projectsContract.ProjectCalendar>(
        orgPath(orgId, 'calendar', 'projects'),
        range,
        signal,
      ),
  });
}

// ------------------------------------------------------------------------------ mutations

export function useCreateProject() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      http.post<{ data: ProjectDetail }>(orgPath(orgId, 'projects'), input).then((r) => r.data),
    onSuccess: (project) => {
      qc.setQueryData(projectKeys.detail(orgId, project.id), project);
      void invalidateProjectLists(qc, orgId);
    },
  });
}

/** Write a fresh detail from the server and refresh the lists that show it. */
function writeDetail(qc: QueryClient, orgId: string, project: ProjectDetail): void {
  qc.setQueryData(projectKeys.detail(orgId, project.id), project);
  qc.setQueryData(projectKeys.milestones(orgId, project.id), project.milestones);
  void invalidateProjectLists(qc, orgId);
}

/**
 * PATCH project properties, applied optimistically. On failure only the fields that still hold
 * the optimistic value are restored, and a toast explains the error.
 */
export function useUpdateProject(projectId: string, members: readonly Member[] = []) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const key = projectKeys.detail(orgId, projectId);
  const membersRef = useRef(members);
  useEffect(() => {
    membersRef.current = members;
  });
  const fail = useErrorToast();
  return useMutation({
    mutationFn: (patch: ProjectPatch) =>
      http
        .patch<{ data: ProjectDetail }>(orgPath(orgId, 'projects', projectId), patch)
        .then((r) => r.data),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key, exact: true });
      const previous = qc.getQueryData<ProjectDetail>(key);
      if (!previous) return { previous, optimistic: undefined };
      const optimistic = applyProjectPatch(previous, patch, membersRef.current);
      qc.setQueryData(key, optimistic);
      return { previous, optimistic };
    },
    onError: (err, patch, context) => {
      if (context?.previous && context.optimistic) {
        const { previous, optimistic } = context;
        qc.setQueryData<ProjectDetail>(key, (current) => {
          if (!current) return current;
          const restored = { ...current } as Record<string, unknown>;
          for (const field of Object.keys(patch)) {
            const f = field as keyof ProjectDetail;
            if (current[f] === optimistic[f]) restored[f] = previous[f];
            if (f === 'leadId' && current.leadId === optimistic.leadId)
              restored.lead = previous.lead;
          }
          return restored as ProjectDetail;
        });
      }
      fail('update', err);
    },
    onSuccess: (project) => writeDetail(qc, orgId, project),
  });
}

export function useArchiveProject(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (archived: boolean) =>
      http
        .post<{
          data: ProjectDetail;
        }>(orgPath(orgId, 'projects', projectId, archived ? 'archive' : 'unarchive'))
        .then((r) => r.data),
    onSuccess: (project) => writeDetail(qc, orgId, project),
  });
}

export function useDeleteProject(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (confirmName: string) =>
      http.delete(orgPath(orgId, 'projects', projectId), { confirmName }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: projectKeys.detail(orgId, projectId), exact: true });
      void invalidateProjectLists(qc, orgId);
    },
  });
}

/** Teams and members of a project (add / remove), written into the detail cache. */
export function useProjectLinks(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const key = projectKeys.detail(orgId, projectId);
  const fail = useErrorToast();
  const onError = (err: unknown) => fail('change', err);
  const setTeams = (teams: TeamRef[]) => {
    qc.setQueryData<ProjectDetail>(key, (d) =>
      d ? { ...d, teams, teamIds: teams.map((x) => x.id) } : d,
    );
    void invalidateProjectLists(qc, orgId);
  };
  const setMembers = (members: UserSummary[]) =>
    qc.setQueryData<ProjectDetail>(key, (d) => (d ? { ...d, members } : d));
  const base = orgPath(orgId, 'projects', projectId);

  const addTeam = useMutation({
    mutationFn: (teamId: string) =>
      http.post<{ data: TeamRef[] }>(`${base}/teams`, { teamId }).then((r) => r.data),
    onSuccess: setTeams,
    onError,
  });
  /**
   * Optimistic unlink. The server may refuse (e.g. 422 `visibility_widening`: unlinking the only,
   * private team would expose the project to the whole workspace): the team is put back where
   * it was and the API's message is toasted.
   */
  const removeTeam = useMutation({
    mutationFn: async (teamId: string) => {
      await http.delete(`${base}/teams/${encodeURIComponent(teamId)}`);
      return teamId;
    },
    onMutate: async (teamId) => {
      await qc.cancelQueries({ queryKey: key, exact: true });
      const d = qc.getQueryData<ProjectDetail>(key);
      const index = d?.teams.findIndex((x) => x.id === teamId) ?? -1;
      const team = index >= 0 ? d!.teams[index] : undefined;
      if (d && team)
        qc.setQueryData<ProjectDetail>(key, {
          ...d,
          teams: d.teams.filter((x) => x.id !== teamId),
          teamIds: d.teamIds.filter((id) => id !== teamId),
        });
      return { team, index };
    },
    onError: (err, _teamId, ctx) => {
      const team = ctx?.team;
      if (team)
        qc.setQueryData<ProjectDetail>(key, (d) => {
          if (!d || d.teams.some((x) => x.id === team.id)) return d;
          const teams = [...d.teams];
          teams.splice(Math.min(ctx.index, teams.length), 0, team);
          return { ...d, teams, teamIds: teams.map((x) => x.id) };
        });
      onError(err);
    },
    onSuccess: () => void invalidateProjectLists(qc, orgId),
  });
  const addMember = useMutation({
    mutationFn: (userId: string) =>
      http.post<{ data: UserSummary[] }>(`${base}/members`, { userId }).then((r) => r.data),
    onSuccess: setMembers,
    onError,
  });
  /** Optimistic removal; a refused request puts the member back where they were. */
  const removeMember = useMutation({
    mutationFn: async (userId: string) => {
      await http.delete(`${base}/members/${encodeURIComponent(userId)}`);
      return userId;
    },
    onMutate: async (userId) => {
      await qc.cancelQueries({ queryKey: key, exact: true });
      const d = qc.getQueryData<ProjectDetail>(key);
      const index = d?.members.findIndex((m) => m.id === userId) ?? -1;
      const member = index >= 0 ? d!.members[index] : undefined;
      if (d && member) setMembers(d.members.filter((m) => m.id !== userId));
      return { member, index };
    },
    onError: (err, _userId, ctx) => {
      const member = ctx?.member;
      if (member)
        qc.setQueryData<ProjectDetail>(key, (d) => {
          if (!d || d.members.some((m) => m.id === member.id)) return d;
          const members = [...d.members];
          members.splice(Math.min(ctx.index, members.length), 0, member);
          return { ...d, members };
        });
      onError(err);
    },
  });
  return { addTeam, removeTeam, addMember, removeMember };
}

export function useDependencyMutations(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const key = projectKeys.detail(orgId, projectId);
  const base = orgPath(orgId, 'projects', projectId, 'dependencies');
  const fail = useErrorToast();
  const add = useMutation({
    mutationFn: (dependsOnProjectId: string) =>
      http.post<{ data: ProjectDependencies }>(base, { dependsOnProjectId }).then((r) => r.data),
    onSuccess: (dependencies) =>
      qc.setQueryData<ProjectDetail>(key, (d) => (d ? { ...d, dependencies } : d)),
  });
  const remove = useMutation({
    mutationFn: async (dependsOnProjectId: string) => {
      await http.delete(`${base}/${encodeURIComponent(dependsOnProjectId)}`);
      return dependsOnProjectId;
    },
    onSuccess: (otherId) =>
      qc.setQueryData<ProjectDetail>(key, (d) =>
        d
          ? {
              ...d,
              dependencies: {
                ...d.dependencies,
                dependsOn: d.dependencies.dependsOn.filter((e) => e.project.id !== otherId),
              },
            }
          : d,
      ),
    onError: (err) => fail('dependency', err),
  });
  return { add, remove };
}

/**
 * Milestone mutations. Date/name/completion edits and reorders are optimistic (field-level
 * rollback + toast on failure); creates and deletes write the server's answer.
 */
export function useMilestoneMutations(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const base = orgPath(orgId, 'projects', projectId, 'milestones');
  const detailKey = projectKeys.detail(orgId, projectId);
  const current = () => qc.getQueryData<ProjectDetail>(detailKey)?.milestones ?? [];
  const settle = () => void invalidateProjectLists(qc, orgId);
  const fail = useErrorToast();

  const create = useMutation({
    mutationFn: (input: { name: string; targetDate?: string | null }) =>
      http.post<{ data: Milestone }>(base, input).then((r) => r.data),
    onSuccess: (m) => {
      setMilestones(qc, orgId, projectId, (list) =>
        list.some((x) => x.id === m.id) ? [...list] : [...list, m],
      );
      settle();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: MilestonePatch }) =>
      http
        .patch<{ data: Milestone }>(`${base}/${encodeURIComponent(id)}`, patch)
        .then((r) => r.data),
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: detailKey, exact: true });
      const previous = current().find((m) => m.id === id);
      setMilestones(qc, orgId, projectId, (list) => patchMilestone(list, id, patch));
      const optimistic = current().find((m) => m.id === id);
      return { previous, optimistic };
    },
    onError: (err, { id }, context) => {
      if (context?.previous && context.optimistic) {
        const { previous, optimistic } = context;
        setMilestones(qc, orgId, projectId, (list) =>
          rollbackMilestone(list, id, optimistic, previous),
        );
      }
      fail('milestone', err);
    },
    onSuccess: (m) => {
      setMilestones(qc, orgId, projectId, (list) => list.map((x) => (x.id === m.id ? m : x)));
      settle();
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`${base}/${encodeURIComponent(id)}`);
      return id;
    },
    onSuccess: (id) => {
      setMilestones(qc, orgId, projectId, (list) => list.filter((m) => m.id !== id));
      settle();
    },
  });

  const move = useMutation({
    mutationFn: ({ id, afterId }: { id: string; afterId: string | null }) =>
      http.post<{ data: Milestone[] }>(`${base}/${encodeURIComponent(id)}/move`, { afterId }),
    onMutate: async ({ id, afterId }) => {
      await qc.cancelQueries({ queryKey: detailKey, exact: true });
      const previous = current();
      setMilestones(qc, orgId, projectId, (list) => reorderMilestones(list, id, afterId));
      return { previous };
    },
    onError: (err, _vars, context) => {
      if (context?.previous) setMilestones(qc, orgId, projectId, () => [...context.previous]);
      fail('move', err);
    },
    onSuccess: (res) => setMilestones(qc, orgId, projectId, () => res.data),
  });

  return { create, update, remove, move };
}

type UpdatesData = InfiniteData<Page<ProjectUpdate>, string | undefined>;

function setUpdates(
  qc: QueryClient,
  orgId: string,
  projectId: string,
  fn: (list: ProjectUpdate[], pageIndex: number) => ProjectUpdate[],
): void {
  qc.setQueriesData<UpdatesData>({ queryKey: projectKeys.updates(orgId, projectId) }, (data) =>
    data ? { ...data, pages: data.pages.map((p, i) => ({ ...p, data: fn(p.data, i) })) } : data,
  );
}

export function useUpdateMutations(projectId: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const base = orgPath(orgId, 'projects', projectId, 'updates');
  const setHealth = (health: ProjectHealth | null) =>
    qc.setQueryData<ProjectDetail>(projectKeys.detail(orgId, projectId), (d) =>
      d ? { ...d, health } : d,
    );

  const post = useMutation({
    mutationFn: (input: { health: ProjectHealth; body: RichTextDoc }) =>
      http.post<{ data: ProjectUpdate }>(base, input).then((r) => r.data),
    onSuccess: (u) => {
      setUpdates(qc, orgId, projectId, (list, i) =>
        i === 0 && !list.some((x) => x.id === u.id) ? [u, ...list] : list,
      );
      setHealth(u.health);
      void invalidateProjectLists(qc, orgId);
    },
  });
  const edit = useMutation({
    mutationFn: ({ id, ...input }: { id: string; health?: ProjectHealth; body?: RichTextDoc }) =>
      http
        .patch<{ data: ProjectUpdate }>(`${base}/${encodeURIComponent(id)}`, input)
        .then((r) => r.data),
    onSuccess: (u) => {
      setUpdates(qc, orgId, projectId, (list) => list.map((x) => (x.id === u.id ? u : x)));
      // The project's health follows its newest update.
      void qc.invalidateQueries({ queryKey: projectKeys.detail(orgId, projectId), exact: true });
    },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      await http.delete(`${base}/${encodeURIComponent(id)}`);
      return id;
    },
    onSuccess: (id) => {
      setUpdates(qc, orgId, projectId, (list) => list.filter((x) => x.id !== id));
      void qc.invalidateQueries({ queryKey: projectKeys.detail(orgId, projectId), exact: true });
    },
  });
  return { post, edit, remove };
}

// ------------------------------------------------------------------------------- realtime

/** Coalesce bursts of events into one call per key. */
function useDebounced() {
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => clearTimeout(t));
  }, []);
  return useCallback((key: string, fn: () => void, ms = 200) => {
    const prev = timers.current.get(key);
    if (prev) clearTimeout(prev);
    timers.current.set(
      key,
      setTimeout(() => {
        timers.current.delete(key);
        fn();
      }, ms),
    );
  }, []);
}

/**
 * Keep a project's caches fresh from its `project:<id>` room. Property changes are patched from
 * the event snapshot; sub-resources (milestones, teams, members, dependencies) are re-read on
 * their own (small) endpoints and written into the detail; only health-affecting update
 * edits/deletions refetch the detail.
 */
export function useProjectRealtime(projectId: string | null | undefined): void {
  const orgId = useOrgId();
  const qc = useQueryClient();
  const later = useDebounced();
  const room = projectId ? formatRoom('project', projectId) : null;

  useRealtimeRoom(room, (event: RealtimeEvent) => {
    if (!projectId) return;
    const detailKey = projectKeys.detail(orgId, projectId);
    const base = orgPath(orgId, 'projects', projectId);
    const patchDetail = (fn: (d: ProjectDetail) => ProjectDetail) =>
      qc.setQueryData<ProjectDetail>(detailKey, (d) => (d ? fn(d) : d));
    const refetchInto = <T>(path: string, apply: (d: ProjectDetail, data: T) => ProjectDetail) =>
      later(path, () => {
        void http
          .get<{ data: T }>(`${base}${path}`)
          .then((r) => patchDetail((d) => apply(d, r.data)))
          .catch(() => void qc.invalidateQueries({ queryKey: detailKey, exact: true }));
      });
    const data = (event.data ?? {}) as {
      project?: ProjectSnapshot;
      milestoneId?: string;
      updateId?: string;
      health?: ProjectHealth | null;
    };

    switch (event.type) {
      case 'project.updated':
      case 'project.archived':
      case 'project.unarchived': {
        const s = data.project;
        if (!s) break;
        const before = qc.getQueryData<ProjectDetail>(detailKey);
        patchDetail((d) => applyProjectSnapshot(d, s));
        // The snapshot carries no rich text / lead summary: refetch when those may have changed.
        const changed = (event.data as { changedFields?: string[] }).changedFields ?? [];
        if (changed.includes('description') || (before && before.leadId !== s.leadId))
          later('detail', () => void qc.invalidateQueries({ queryKey: detailKey, exact: true }));
        void invalidateProjectLists(qc, orgId);
        break;
      }
      case 'project.deleted':
        void qc.invalidateQueries({ queryKey: detailKey, exact: true });
        void invalidateProjectLists(qc, orgId);
        break;
      case 'milestone.created':
      case 'milestone.updated':
      case 'milestones.reordered':
        later('milestones', () => {
          void http
            .get<{ data: Milestone[] }>(`${base}/milestones`)
            .then((r) => setMilestones(qc, orgId, projectId, () => r.data));
        });
        break;
      case 'milestone.deleted':
        if (data.milestoneId)
          setMilestones(qc, orgId, projectId, (list) =>
            list.filter((m) => m.id !== data.milestoneId),
          );
        break;
      case 'project.teams_changed':
        refetchInto<TeamRef[]>('/teams', (d, teams) => ({
          ...d,
          teams,
          teamIds: teams.map((x) => x.id),
        }));
        break;
      case 'project.members_changed':
        refetchInto<UserSummary[]>('/members', (d, members) => ({ ...d, members }));
        break;
      case 'project.dependencies_changed':
        refetchInto<ProjectDependencies>('/dependencies', (d, dependencies) => ({
          ...d,
          dependencies,
        }));
        break;
      case 'project_update.created':
        if (data.health !== undefined) patchDetail((d) => ({ ...d, health: data.health ?? null }));
        void qc.invalidateQueries({ queryKey: projectKeys.updates(orgId, projectId) });
        break;
      case 'project_update.updated':
        void qc.invalidateQueries({ queryKey: projectKeys.updates(orgId, projectId) });
        later('detail', () => void qc.invalidateQueries({ queryKey: detailKey, exact: true }));
        break;
      case 'project_update.deleted':
        if (data.updateId)
          setUpdates(qc, orgId, projectId, (l) => l.filter((u) => u.id !== data.updateId));
        later('detail', () => void qc.invalidateQueries({ queryKey: detailKey, exact: true }));
        break;
      default:
        return;
    }
    // Every project event is an activity entry.
    later(
      'activity',
      () => void qc.invalidateQueries({ queryKey: projectKeys.activity(orgId, projectId) }),
    );
  });
}

/** Read-modify-write every cached project list (all filter combinations). */
export function patchProjectLists(
  qc: QueryClient,
  orgId: string,
  fn: (projects: Project[]) => Project[],
): void {
  qc.setQueriesData<{ projects: Project[]; truncated: boolean }>(
    { queryKey: projectKeys.lists(orgId) },
    (data) => (data ? { ...data, projects: fn(data.projects) } : data),
  );
}

/** Rooms the list page subscribes to at most (the gateway allows 200 per connection). */
export const LIST_REALTIME_MAX = 50;

/**
 * Keep the /projects page fresh: project changes are published to each project's own room, so
 * the page subscribes to the rooms of the (first LIST_REALTIME_MAX) listed projects and patches
 * the list caches from the event snapshots. New projects arrive through the team / user rooms
 * (OrgDataRealtime invalidates the projects prefix).
 */
export function useProjectListRealtime(projectIds: readonly string[]): void {
  const client = useRealtime();
  const qc = useQueryClient();
  const orgId = useOrgId();
  const later = useDebounced();
  const signature = projectIds.slice(0, LIST_REALTIME_MAX).join(',');
  useEffect(() => {
    if (!signature) return;
    const refresh = () => later('lists', () => void invalidateProjectLists(qc, orgId), 500);
    const handler = (event: RealtimeEvent) => {
      const data = (event.data ?? {}) as {
        project?: ProjectSnapshot;
        projectId?: string;
        health?: ProjectHealth | null;
      };
      switch (event.type) {
        case 'project.updated':
        case 'project.archived':
        case 'project.unarchived': {
          const s = data.project;
          if (!s) return;
          let leadChanged = false;
          patchProjectLists(qc, orgId, (list) =>
            list.map((p) => {
              if (p.id !== s.id) return p;
              leadChanged ||= p.leadId !== s.leadId;
              return applyProjectSnapshot(p, s);
            }),
          );
          // Lead summaries and calendar spans are not in the snapshot.
          if (leadChanged) refresh();
          void qc.invalidateQueries({ queryKey: [...projectKeys.all(orgId), 'calendar'] });
          return;
        }
        case 'project.deleted':
          patchProjectLists(qc, orgId, (list) => list.filter((p) => p.id !== data.projectId));
          void qc.invalidateQueries({ queryKey: [...projectKeys.all(orgId), 'calendar'] });
          return;
        case 'project_update.created':
          if (data.health !== undefined && data.projectId)
            patchProjectLists(qc, orgId, (list) =>
              list.map((p) =>
                p.id === data.projectId ? { ...p, health: data.health ?? null } : p,
              ),
            );
          return;
        case 'project_update.updated':
        case 'project_update.deleted':
        case 'project.teams_changed':
          refresh();
          return;
      }
    };
    const offs = signature
      .split(',')
      .map((id) => client.subscribe(formatRoom('project', id), handler));
    return () => offs.forEach((off) => off());
  }, [client, qc, orgId, signature, later]);
}

const ISSUE_EVENTS = new Set([
  'issue.created',
  'issue.updated',
  'issue.archived',
  'issue.restored',
  'issue.deleted',
  'issues.state_moved',
]);

/**
 * Issue changes in the project's teams move its progress (detail, milestones) and analytics:
 * refresh them, debounced, while the project page is open.
 */
export function useProjectProgressRealtime(projectId: string, teamIds: readonly string[]): void {
  const client = useRealtime();
  const qc = useQueryClient();
  const orgId = useOrgId();
  const later = useDebounced();
  const signature = useMemo(() => [...new Set(teamIds)].sort().join(','), [teamIds]);
  useEffect(() => {
    if (!signature) return;
    const handler = (event: RealtimeEvent) => {
      if (!ISSUE_EVENTS.has(event.type)) return;
      later(
        'progress',
        () => {
          void qc.invalidateQueries({
            queryKey: projectKeys.detail(orgId, projectId),
            exact: true,
          });
          void qc.invalidateQueries({
            queryKey: [...projectKeys.all(orgId), 'analytics', projectId],
          });
          void qc.invalidateQueries({ queryKey: projectKeys.activity(orgId, projectId) });
        },
        800,
      );
    };
    const offs = signature
      .split(',')
      .map((teamId) => client.subscribe(formatRoom('team', teamId), handler));
    return () => offs.forEach((off) => off());
  }, [client, qc, orgId, projectId, signature, later]);
}
