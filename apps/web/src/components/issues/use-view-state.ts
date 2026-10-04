'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { parseViewState, serializeViewState, type IssueViewState } from './view-state';

export type SetViewState = (
  update: Partial<IssueViewState> | ((current: IssueViewState) => IssueViewState),
  options?: { replace?: boolean },
) => void;

/**
 * Issue view state stored in the URL query string. Updates push a history entry (back/forward
 * walks through filter changes) except `replace` updates (e.g. typing in the search box).
 * Uses the native History API, which Next's router observes (useSearchParams updates).
 * Callers must pass memoized `defaults`; components using this hook need a Suspense boundary.
 */
export function useIssueViewState(defaults: IssueViewState): [IssueViewState, SetViewState] {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const state = useMemo(() => parseViewState(searchParams, defaults), [searchParams, defaults]);
  const setState = useCallback<SetViewState>(
    (update, options) => {
      const current = parseViewState(new URLSearchParams(window.location.search), defaults);
      const next = typeof update === 'function' ? update(current) : { ...current, ...update };
      const params = serializeViewState(
        next,
        defaults,
        new URLSearchParams(window.location.search),
      );
      const qs = params.toString();
      const url = `${pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      if (options?.replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    },
    [defaults, pathname],
  );
  return [state, setState];
}
