'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * A value kept in localStorage: on this device only, never sent anywhere.
 *
 * The setter answers whether the device kept the value. The value is used on
 * the page either way; a caller that must not claim something was saved when
 * it was not (a report with a photo that exceeds the storage quota) checks
 * the answer.
 */
export function useStored<T>(key: string, initial: T): [T, (value: T) => boolean] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* unavailable or corrupt: keep the default */
    }
  }, [key]);
  const update = useCallback(
    (next: T) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
        return true;
      } catch {
        return false;
      }
    },
    [key],
  );
  return [value, update];
}

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function asset(path: string): string {
  return `${BASE_PATH}${path}`;
}
