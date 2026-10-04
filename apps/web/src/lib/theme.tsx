'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { THEME_COOKIE } from './preferences';

/*
 * Theme: 'system' follows the OS preference live; 'light'/'dark' are explicit. The
 * preference is stored in a cookie (read by the inline boot script before first paint,
 * so there is no flash) and mirrored to the user's profile when signed in.
 */

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeValue {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setPreference: (p: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

function subscribeColorScheme(onChange: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function ThemeProvider({
  initialPreference,
  children,
}: {
  initialPreference: string | undefined;
  children: React.ReactNode;
}) {
  const [preference, setPref] = useState<ThemePreference>(
    initialPreference === 'light' || initialPreference === 'dark' ? initialPreference : 'system',
  );
  const isSystemDark = useSyncExternalStore(subscribeColorScheme, systemDark, () => false);

  const resolved: 'light' | 'dark' =
    preference === 'system' ? (isSystemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    document.documentElement.dataset['theme'] = resolved;
  }, [resolved]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    document.cookie = `${THEME_COOKIE}=${p}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
