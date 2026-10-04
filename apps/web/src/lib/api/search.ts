'use client';

import { LIMITS } from '@nexus/shared';
import { searchContract } from '@nexus/shared/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useOrgId } from '../org/org-provider';
import { http, orgPath } from './client';

/**
 * Global search: results (debounced by callers; superseded requests are aborted through the
 * query's AbortSignal) and the caller's recent searches.
 */
export type SearchHit = searchContract.SearchHit;
export type SearchType = searchContract.SearchType;
export type RecentSearch = searchContract.RecentSearch;
export const SEARCH_TYPES = searchContract.SEARCH_TYPES;

export interface SearchParams {
  /** Normalized query text (see normalizeQuery). */
  q: string;
  types: SearchType[];
  teamId?: string;
  projectId?: string;
  limit: number;
}

export const searchKeys = {
  all: (orgId: string) => ['org', orgId, 'search'] as const,
  results: (orgId: string, params: SearchParams) =>
    ['org', orgId, 'search', 'results', params] as const,
  recent: (orgId: string) => ['org', orgId, 'search', 'recent'] as const,
};

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;

/** Same normalization as the server (NFKC, bidi controls dropped, whitespace collapsed). */
export function normalizeQuery(raw: string): string {
  return searchContract.normalizeSearchText(raw.replace(CONTROL_CHARS, ' '));
}

export type QueryProblem = 'empty' | 'tooLong' | null;

export function queryProblem(normalized: string): QueryProblem {
  if (!normalized) return 'empty';
  if ([...normalized].length > LIMITS.searchQueryMax) return 'tooLong';
  return null;
}

export function fetchSearch(
  orgId: string,
  params: SearchParams,
  signal?: AbortSignal,
): Promise<SearchHit[]> {
  return http
    .get<{ data: SearchHit[] }>(
      orgPath(orgId, 'search'),
      {
        q: params.q,
        types: params.types.length ? params.types : undefined,
        teamId: params.teamId,
        projectId: params.projectId,
        limit: params.limit,
      },
      signal,
    )
    .then((r) => r.data);
}

/**
 * Search results for already-debounced params. The previous result stays visible while the
 * next one loads (no flicker while typing); a request whose params changed before it finished
 * is aborted because the query consumes TanStack's AbortSignal.
 */
export function useSearchResults(params: SearchParams, options: { enabled?: boolean } = {}) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: searchKeys.results(orgId, params),
    enabled: (options.enabled ?? true) && queryProblem(params.q) === null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
    queryFn: ({ signal }) => fetchSearch(orgId, params, signal),
  });
}

export function useRecentSearches(options: { enabled?: boolean } = {}) {
  const orgId = useOrgId();
  return useQuery({
    queryKey: searchKeys.recent(orgId),
    enabled: options.enabled ?? true,
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      http
        .get<{ data: RecentSearch[] }>(orgPath(orgId, 'search', 'recent'), undefined, signal)
        .then((r) => r.data),
  });
}

/** Remember a search (deduplicated server-side). Failures are silent: it is a convenience. */
export function useAddRecentSearch() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (query: string) =>
      http.post<{ data: RecentSearch }>(orgPath(orgId, 'search', 'recent'), { query }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: searchKeys.recent(orgId) }),
  });
}

export function useClearRecentSearches() {
  const orgId = useOrgId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => http.delete(orgPath(orgId, 'search', 'recent')),
    onMutate: () => qc.setQueryData<RecentSearch[]>(searchKeys.recent(orgId), []),
    onSettled: () => void qc.invalidateQueries({ queryKey: searchKeys.recent(orgId) }),
  });
}

/** Group hits by type, groups ordered by their best (first) hit — the API sorts by relevance. */
export function groupHits(hits: readonly SearchHit[]): Array<[SearchType, SearchHit[]]> {
  const groups = new Map<SearchType, SearchHit[]>();
  for (const hit of hits) {
    const list = groups.get(hit.type);
    if (list) list.push(hit);
    else groups.set(hit.type, [hit]);
  }
  return [...groups.entries()];
}

/** Only same-origin app paths are followed (defense in depth; the server builds these). */
export function safeAppPath(url: string, fallback: string): string {
  return url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\') ? url : fallback;
}
