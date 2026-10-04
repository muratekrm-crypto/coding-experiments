'use client';

import type {
  activityContract,
  dashboardsContract,
  issuesContract,
  projectsContract,
} from '@nexus/shared/contracts';
import { isUuid } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { useInvalidateOn } from '../realtime/provider';
import { http, orgPath } from './client';

/**
 * Dashboards: CRUD (layout saves use optimistic concurrency via `expectedUpdatedAt`) and the
 * data behind each widget type. Widget data is always fetched with the viewer's permissions.
 */
export type Dashboard = dashboardsContract.Dashboard;
export type Widget = dashboardsContract.Widget;
export type WidgetType = dashboardsContract.DashboardWidgetType;
export type WidgetInput = dashboardsContract.WidgetInput;
export type IssueAnalytics = dashboardsContract.IssueAnalytics;
export type IssueAnalyticsFilters = dashboardsContract.IssueAnalyticsFilters;
export type GroupBy = dashboardsContract.IssueAnalyticsGroupBy;
export type Throughput = dashboardsContract.Throughput;
export type Overview = dashboardsContract.Overview;
export type Activity = activityContract.Activity;
export type IssueSummary = issuesContract.IssueSummary;
export type Project = projectsContract.Project;

export const dashboardKeys = {
  all: (orgId: string) => ['org', orgId, 'dashboards'] as const,
  list: (orgId: string) => ['org', orgId, 'dashboards', 'list'] as const,
  detail: (orgId: string, id: string) => ['org', orgId, 'dashboards', 'detail', id] as const,
  /** Everything widgets display (refreshed together on issue changes). */
  data: (orgId: string) => ['org', orgId, 'dashboards', 'data'] as const,
  widget: (orgId: string, kind: string, params: unknown) =>
    ['org', orgId, 'dashboards', 'data', kind, params] as const,
};

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

const DATA_STALE = 60_000;

export function useDashboards() {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.list(orgId),
    queryFn: async ({ signal }) => {
      const all: Dashboard[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 10; i++) {
        const res = await http.get<Page<Dashboard>>(
          orgPath(orgId, 'dashboards'),
          { limit: 100, cursor },
          signal,
        );
        all.push(...res.data);
        cursor = res.pageInfo.nextCursor ?? undefined;
        if (!cursor) break;
      }
      return all;
    },
  });
}

export function useDashboard(id: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.detail(orgId, id),
    enabled: isUuid(id),
    retry: (count, err) =>
      count < 2 && !(err && 'status' in err && (err as { status: number }).status === 404),
    queryFn: ({ signal }) =>
      http
        .get<{ data: Dashboard }>(orgPath(orgId, 'dashboards', id), undefined, signal)
        .then((r) => r.data),
  });
}

export function useCreateDashboard() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; shared: boolean; widgets?: WidgetInput[] }) =>
      http.post<{ data: Dashboard }>(orgPath(orgId, 'dashboards'), body).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(dashboardKeys.detail(orgId, d.id), d);
      void qc.invalidateQueries({ queryKey: dashboardKeys.list(orgId) });
    },
  });
}

export interface DashboardPatch {
  name?: string;
  description?: string | null;
  shared?: boolean;
  widgets?: WidgetInput[];
  expectedUpdatedAt?: string;
}

/** PATCH a dashboard; a stale `expectedUpdatedAt` fails with 409 version_conflict. */
export function useUpdateDashboard(id: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: DashboardPatch) =>
      http.patch<{ data: Dashboard }>(orgPath(orgId, 'dashboards', id), patch).then((r) => r.data),
    onSuccess: (d) => {
      qc.setQueryData(dashboardKeys.detail(orgId, d.id), d);
      qc.setQueryData<Dashboard[]>(dashboardKeys.list(orgId), (list) =>
        list?.map((x) => (x.id === d.id ? d : x)),
      );
    },
  });
}

export function useDeleteDashboard() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => http.delete(orgPath(orgId, 'dashboards', id)),
    onSuccess: (_d, id) => {
      qc.setQueryData<Dashboard[]>(dashboardKeys.list(orgId), (list) =>
        list?.filter((x) => x.id !== id),
      );
      qc.removeQueries({ queryKey: dashboardKeys.detail(orgId, id) });
    },
  });
}

// ------------------------------------------------------------------------------- widget data

export function useIssueAnalytics(filters: IssueAnalyticsFilters, groupBy: GroupBy) {
  const orgId = useOrgId();
  const params = { ...filters, groupBy };
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'issues', params),
    staleTime: DATA_STALE,
    queryFn: ({ signal }) =>
      http
        .get<{ data: IssueAnalytics }>(
          orgPath(orgId, 'analytics', 'issues'),
          {
            groupBy,
            teamId: filters.teamId,
            projectId: filters.projectId,
            stateTypes: filters.stateTypes,
            priorities: filters.priorities?.map(String),
            assigneeId: filters.assigneeId,
            labelIds: filters.labelIds,
          },
          signal,
        )
        .then((r) => r.data),
  });
}

export function useThroughput(params: { weeks: number; teamId?: string; projectId?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'throughput', params),
    staleTime: DATA_STALE,
    queryFn: ({ signal }) =>
      http
        .get<{ data: Throughput }>(orgPath(orgId, 'analytics', 'throughput'), params, signal)
        .then((r) => r.data),
  });
}

export function useOverview(params: { assigneeId?: 'me'; teamId?: string; projectId?: string }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'overview', params),
    staleTime: DATA_STALE,
    queryFn: ({ signal }) =>
      http
        .get<{ data: Overview }>(orgPath(orgId, 'analytics', 'overview'), params, signal)
        .then((r) => r.data),
  });
}

export function useProjectSummary(projectId: string) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'project', projectId),
    staleTime: DATA_STALE,
    retry: false,
    queryFn: ({ signal }) =>
      http
        .get<{ data: Project }>(orgPath(orgId, 'projects', projectId), undefined, signal)
        .then((r) => r.data),
  });
}

/** Issues assigned to the viewer (or a user), newest activity first. */
export function useAssignedIssues(params: {
  assigneeId: string;
  stateTypes: readonly string[];
  limit: number;
}) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'assigned', params),
    staleTime: DATA_STALE,
    queryFn: ({ signal }) =>
      http.get<Page<IssueSummary>>(
        orgPath(orgId, 'issues'),
        {
          assigneeId: params.assigneeId,
          stateTypes: params.stateTypes.length ? [...params.stateTypes] : undefined,
          sort: 'updatedAt',
          order: 'desc',
          limit: params.limit,
        },
        signal,
      ),
  });
}

/**
 * Activity feed: a project's feed when `projectId` is given, otherwise the org-wide recent
 * feed (filtered to a team client-side — the endpoint has no team filter).
 */
export function useActivityFeed(params: { teamId?: string; projectId?: string; limit: number }) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: dashboardKeys.widget(orgId, 'activity', params),
    staleTime: DATA_STALE,
    queryFn: async ({ signal }) => {
      if (params.projectId) {
        const res = await http.get<Page<Activity>>(
          orgPath(orgId, 'activity'),
          { entityType: 'project', entityId: params.projectId, limit: params.limit },
          signal,
        );
        return res.data;
      }
      const res = await http.get<Page<Activity>>(
        orgPath(orgId, 'activity', 'recent'),
        { limit: params.teamId ? 100 : params.limit },
        signal,
      );
      return (params.teamId ? res.data.filter((a) => a.teamId === params.teamId) : res.data).slice(
        0,
        params.limit,
      );
    },
  });
}

// ---------------------------------------------------------------------------------- realtime

const DASHBOARD_EVENTS = ['dashboard.created', 'dashboard.updated', 'dashboard.deleted'];
const ISSUE_EVENTS = [
  'issue.created',
  'issue.updated',
  'issue.archived',
  'issue.restored',
  'issue.deleted',
];

/** Own dashboards changed in another tab/device (events on the owner's user room). */
export function useDashboardsRealtime(userId: string | null | undefined): void {
  const orgId = useOrgId();
  useInvalidateOn(userId ? formatRoom('user', userId) : null, DASHBOARD_EVENTS, [
    dashboardKeys.list(orgId),
  ]);
}

/** Refresh widget data when issues change in one of the viewer's teams. */
export function useTeamDataInvalidation(teamId: string): void {
  const orgId = useOrgId();
  useInvalidateOn(formatRoom('team', teamId), ISSUE_EVENTS, [dashboardKeys.data(orgId)]);
}
