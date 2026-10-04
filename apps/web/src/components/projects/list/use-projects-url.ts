'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { parseProjectsUrl, serializeProjectsUrl, type ProjectsUrlState } from '../model/list-state';

export type SetProjectsState = (
  patch: Partial<ProjectsUrlState>,
  options?: { replace?: boolean },
) => void;

/**
 * /projects state in the query string (native History API, observed by Next's router).
 * Components using it need a Suspense boundary (useSearchParams).
 */
export function useProjectsUrlState(): [ProjectsUrlState, SetProjectsState] {
  const params = useSearchParams();
  const pathname = usePathname();
  const state = useMemo(() => parseProjectsUrl(params), [params]);
  const set = useCallback<SetProjectsState>(
    (patch, options) => {
      const current = new URLSearchParams(window.location.search);
      const next = serializeProjectsUrl({ ...parseProjectsUrl(current), ...patch }, current);
      const qs = next.toString();
      const url = `${pathname}${qs ? `?${qs}` : ''}`;
      if (options?.replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    },
    [pathname],
  );
  return [state, set];
}
