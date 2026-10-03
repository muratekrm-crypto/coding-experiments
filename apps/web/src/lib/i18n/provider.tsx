'use client';

import type { Locale } from '@nexus/shared';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { LOCALE_COOKIE, translate, type MessageKey, type TranslateVars } from './index';

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: TranslateVars) => string;
  formatDate: (value: string | Date, options?: Intl.DateTimeFormatOptions) => string;
  formatRelative: (value: string | Date) => string;
  /** Format a calendar date (YYYY-MM-DD) without any timezone shifting. */
  formatCalendarDate: (value: string, options?: Intl.DateTimeFormatOptions) => string;
  timeZone: string;
}

const I18nContext = createContext<I18nValue | null>(null);

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
];

export function I18nProvider({
  initialLocale,
  timeZone,
  children,
}: {
  initialLocale: Locale;
  timeZone?: string;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const tz =
    timeZone ??
    (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC');

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
  }, []);

  const value = useMemo<I18nValue>(() => {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return {
      locale,
      setLocale,
      timeZone: tz,
      t: (key, vars) => translate(locale, key, vars),
      formatDate: (v, options) =>
        new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: tz, ...options }).format(
          typeof v === 'string' ? new Date(v) : v,
        ),
      formatRelative: (v) => {
        const seconds = Math.round(
          ((typeof v === 'string' ? new Date(v) : v).getTime() - Date.now()) / 1000,
        );
        for (const [unit, size] of RELATIVE_UNITS) {
          if (Math.abs(seconds) >= size || unit === 'second')
            return rtf.format(Math.round(seconds / size), unit);
        }
        return rtf.format(0, 'second');
      },
      formatCalendarDate: (v, options) => {
        const [y, m, d] = v.split('-').map(Number) as [number, number, number];
        // Format the calendar date in UTC so it never shifts by the viewer's offset.
        return new Intl.DateTimeFormat(locale, {
          dateStyle: 'medium',
          timeZone: 'UTC',
          ...options,
        }).format(new Date(Date.UTC(y, m - 1, d)));
      },
    };
  }, [locale, setLocale, tz]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export function useT(): I18nValue['t'] {
  return useI18n().t;
}
