'use client';

import type { automationsContract } from '@nexus/shared/contracts';
import { isUuid } from '@nexus/shared';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { ApiError, http, orgPath } from './client';

/**
 * Automations: rules (CRUD, enable/disable with optimistic updates, optimistic concurrency via
 * `version`), their run history (keyset pages) and dry runs. Rules have no realtime events:
 * lists and history refetch when the window regains focus and on demand.
 */
export type Automation = automationsContract.Automation;
export type AutomationRun = automationsContract.AutomationRun;
export type AutomationTestResult = automationsContract.AutomationTestResult;
export type AutomationListQuery = Pick<
  automationsContract.ListAutomationsQuery,
  'teamId' | 'enabled' | 'trigger'
>;
export type RunStatus = automationsContract.AutomationRunStatus;
export type TestAutomationBody = automationsContract.TestAutomationBody;

export interface AutomationWrite {
  name: string;
  description: string | null;
  teamId: string | null;
  enabled: boolean;
  rule: unknown;
}

export interface AutomationPatch {
  name?: string;
  description?: string | null;
  enabled?: boolean;
  rule?: unknown;
  version?: number;
}

export const automationKeys = {
  all: (orgId: string) => ['org', orgId, 'automations'] as const,
  lists: (orgId: string) => ['org', orgId, 'automations', 'list'] as const,
  list: (orgId: string, query: AutomationListQuery) =>
    ['org', orgId, 'automations', 'list', query] as const,
  detail: (orgId: string, id: string) => ['org', orgId, 'automations', 'detail', id] as const,
  runs: (orgId: string, id: string) => ['org', orgId, 'automations', 'runs', id] as const,
  runsFiltered: (orgId: string, id: string, status: RunStatus | '') =>
    ['org', orgId, 'automations', 'runs', id, { status }] as const,
};

interface Page<T> {
  data: T[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

const notFound = (err: unknown) =>
  err instanceof ApiError && (err.status === 404 || err.status === 403);

/** Rules matching the filters (an organization has at most 200: all pages are loaded). */
export function useAutomations(query: AutomationListQuery, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: automationKeys.list(orgId, query),
    enabled,
    refetchOnWindowFocus: true,
    retry: (count, err) => count < 2 && !notFound(err),
    queryFn: async ({ signal }) => {
      const all: Automation[] = [];
      let cursor: string | undefined;
      for (let i = 0; i < 10; i++) {
        const res = await http.get<Page<Automation>>(
          orgPath(orgId, 'automations'),
          {
            limit: 100,
            cursor,
            teamId: query.teamId,
            enabled: query.enabled === undefined ? undefined : String(query.enabled),
            trigger: query.trigger,
          },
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

export function useAutomation(id: string, enabled = true) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: automationKeys.detail(orgId, id),
    enabled: enabled && isUuid(id),
    refetchOnWindowFocus: true,
    retry: (count, err) => count < 2 && !notFound(err),
    queryFn: ({ signal }) =>
      http
        .get<{ data: Automation }>(orgPath(orgId, 'automations', id), undefined, signal)
        .then((r) => r.data),
  });
}

/** Put a fresh server copy of a rule into the detail cache and every cached list. */
function storeAutomation(qc: QueryClient, orgId: string, a: Automation) {
  qc.setQueryData(automationKeys.detail(orgId, a.id), a);
  qc.setQueriesData<Automation[]>({ queryKey: automationKeys.lists(orgId) }, (list) =>
    list?.map((x) => (x.id === a.id ? a : x)),
  );
}

/** Store a server copy of a rule (e.g. the current version sent with a 409) in the caches. */
export function useStoreAutomation(): (a: Automation) => void {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return (a) => storeAutomation(qc, orgId, a);
}

export function useCreateAutomation() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AutomationWrite) =>
      http.post<{ data: Automation }>(orgPath(orgId, 'automations'), body).then((r) => r.data),
    onSuccess: (a) => {
      qc.setQueryData(automationKeys.detail(orgId, a.id), a);
      void qc.invalidateQueries({ queryKey: automationKeys.lists(orgId) });
    },
  });
}

/** PATCH with `version`: a stale version fails with 409 `version_conflict` (details.current). */
export function useUpdateAutomation(id: string) {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: AutomationPatch) =>
      http
        .patch<{ data: Automation }>(orgPath(orgId, 'automations', id), patch)
        .then((r) => r.data),
    onSuccess: (a) => storeAutomation(qc, orgId, a),
  });
}

/** The current rule sent along with a 409 `version_conflict`, if any. */
export function conflictCurrent(err: unknown): Automation | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  const current = (err.details as { current?: Automation } | undefined)?.current;
  return current && typeof current === 'object' && 'id' in current ? current : null;
}

export function useDeleteAutomation() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => http.delete(orgPath(orgId, 'automations', id)),
    onSuccess: (_void, id) => {
      qc.setQueriesData<Automation[]>({ queryKey: automationKeys.lists(orgId) }, (list) =>
        list?.filter((x) => x.id !== id),
      );
      qc.removeQueries({ queryKey: automationKeys.detail(orgId, id) });
      qc.removeQueries({ queryKey: automationKeys.runs(orgId, id) });
      void qc.invalidateQueries({ queryKey: automationKeys.lists(orgId) });
    },
  });
}

interface ToggleContext {
  lists: Array<[readonly unknown[], Automation[] | undefined]>;
  detail: Automation | undefined;
}

/**
 * Enable/disable optimistically (list rows and the detail view flip at once; rolled back when
 * the request fails). Enabling also clears an automatic `disabledReason` on the server.
 */
export function useToggleAutomation() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation<Automation, Error, { id: string; enabled: boolean }, ToggleContext>({
    mutationFn: ({ id, enabled }) =>
      http
        .post<{
          data: Automation;
        }>(orgPath(orgId, 'automations', id, enabled ? 'enable' : 'disable'))
        .then((r) => r.data),
    onMutate: async ({ id, enabled }) => {
      await qc.cancelQueries({ queryKey: automationKeys.lists(orgId) });
      await qc.cancelQueries({ queryKey: automationKeys.detail(orgId, id) });
      const lists = qc.getQueriesData<Automation[]>({ queryKey: automationKeys.lists(orgId) });
      const detail = qc.getQueryData<Automation>(automationKeys.detail(orgId, id));
      const flip = (a: Automation): Automation =>
        a.id === id ? { ...a, enabled, disabledReason: enabled ? null : a.disabledReason } : a;
      qc.setQueriesData<Automation[]>({ queryKey: automationKeys.lists(orgId) }, (list) =>
        list?.map(flip),
      );
      if (detail) qc.setQueryData(automationKeys.detail(orgId, id), flip(detail));
      return { lists, detail };
    },
    onError: (_err, { id }, context) => {
      for (const [key, data] of context?.lists ?? []) qc.setQueryData(key, data);
      if (context?.detail) qc.setQueryData(automationKeys.detail(orgId, id), context.detail);
    },
    onSuccess: (a) => storeAutomation(qc, orgId, a),
    onSettled: () => void qc.invalidateQueries({ queryKey: automationKeys.lists(orgId) }),
  });
}

export const RUNS_PAGE_SIZE = 25;

/** Run history, newest first (keyset pages). No realtime: refetched on focus and on demand. */
export function useAutomationRuns(id: string, status: RunStatus | '') {
  const orgId = useOrgId();
  return useInfiniteQuery({
    queryKey: automationKeys.runsFiltered(orgId, id, status),
    enabled: isUuid(id),
    refetchOnWindowFocus: true,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: Page<AutomationRun>) =>
      last.pageInfo.hasMore ? (last.pageInfo.nextCursor ?? undefined) : undefined,
    queryFn: ({ pageParam, signal }) =>
      http.get<Page<AutomationRun>>(
        orgPath(orgId, 'automations', id, 'runs'),
        { limit: RUNS_PAGE_SIZE, cursor: pageParam, status: status || undefined },
        signal,
      ),
  });
}

/** Dry run against an issue (no changes are made). */
export function useTestAutomation(id: string) {
  const orgId = useOrgId();
  return useMutation({
    mutationFn: (body: TestAutomationBody) =>
      http
        .post<{ data: AutomationTestResult }>(orgPath(orgId, 'automations', id, 'test'), body)
        .then((r) => r.data),
  });
}
