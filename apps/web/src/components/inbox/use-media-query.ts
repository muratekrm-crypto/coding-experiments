'use client';

import { useSyncExternalStore } from 'react';

/** Live `matchMedia` result (false during SSR). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () =>
      typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false,
    () => false,
  );
}

/** Split view (list + preview pane) breakpoint. */
export const WIDE_QUERY = '(min-width: 1024px)';
