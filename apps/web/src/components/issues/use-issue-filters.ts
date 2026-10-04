'use client';

import type { IssueGroupBy, IssueSortField } from '@nexus/shared/schemas';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import type { IssueListParams } from '@/lib/api/hooks/issues';

/*
 * Issue view state lives in the URL (the query parameters of issueListQuerySchema plus
 * view options), so any view — filters, layout, grouping — can be shared as a link and
 * survives reloads and back/forward navigation.
 */

export type Layout = 'list' | 'board' | 'calendar';

export const FILTER_KEYS = [
  'state',
  'stateType',
  'assignee',
  'creator',
  'label',
  'priority',
  'project',
  'milestone',
  'dueAfter',
  'dueBefore',
  'q',
  'archived',
  'parent',
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export interface IssueViewState {
  layout: Layout;
  groupBy: IssueGroupBy;
  sort: IssueSortField;
  dir: 'asc' | 'desc';
  filters: Partial<Record<FilterKey, string>>;
}

export function useIssueViewState(defaults: { layout?: Layout; groupBy?: IssueGroupBy } = {}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const defaultLayout = defaults.layout ?? 'list';
  const defaultGroupBy = defaults.groupBy ?? 'state';

  const state: IssueViewState = useMemo(() => {
    const filters: Partial<Record<FilterKey, string>> = {};
    for (const key of FILTER_KEYS) {
      const v = params.get(key);
      if (v) filters[key] = v;
    }
    const layout = params.get('layout');
    const groupBy = params.get('groupBy');
    return {
      layout:
        layout === 'board' || layout === 'calendar' || layout === 'list' ? layout : defaultLayout,
      groupBy: (['none', 'state', 'assignee', 'priority', 'project', 'label'] as const).includes(
        groupBy as IssueGroupBy,
      )
        ? (groupBy as IssueGroupBy)
        : defaultGroupBy,
      sort: (params.get('sort') as IssueSortField | null) ?? 'manual',
      dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
      filters,
    };
  }, [params, defaultLayout, defaultGroupBy]);

  const update = useCallback(
    (patch: Partial<Record<string, string | null>>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === undefined || v === '') next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return { state, update };
}

/** API parameters for a view: the URL filters plus the view's fixed scope (team, assignee, …). */
export function listParams(state: IssueViewState, fixed: IssueListParams): IssueListParams {
  return {
    ...state.filters,
    ...fixed,
    sort: state.sort,
    dir: state.dir,
  };
}

export function activeFilterCount(state: IssueViewState): number {
  return Object.keys(state.filters).filter((k) => k !== 'q').length;
}
