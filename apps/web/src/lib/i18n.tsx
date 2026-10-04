'use client';

import { DEFAULT_LOCALE, type Locale } from '@nexus/shared';
import {
  createTranslator,
  isLocale,
  type MessageKey,
  type MessageParams,
  type Translator,
} from '@nexus/shared/i18n';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LOCALE_COOKIE } from './preferences';

/*
 * UI translations (English and Turkish) from the shared catalogs — the same catalogs the
 * server uses for emails. The chosen locale is kept in a cookie so the server renders
 * <html lang> correctly on the first paint; a signed-in user's profile locale wins.
 */

interface I18nValue {
  locale: Locale;
  t: Translator;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

function persistLocale(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = locale;
}

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: string | undefined;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(
    isLocale(initialLocale) ? initialLocale : DEFAULT_LOCALE,
  );
  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    persistLocale(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo(
    () => ({ locale, t: createTranslator(locale), setLocale }),
    [locale, setLocale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export function useT(): (key: MessageKey, params?: MessageParams) => string {
  return useI18n().t;
}

export type { MessageKey };
