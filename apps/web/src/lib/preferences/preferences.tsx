'use client';

import type { MeResponse, User } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from '@/components/ui/toast';
import { ApiError, http } from '../api/client';
import { meQueryKey, useAuth } from '../auth/auth-provider';
import { useI18n } from '../i18n/provider';
import { useTheme } from '../theme/theme';
import { browserTimeZone, resolvePreferences } from './resolve';

export type PreferencePatch = Partial<Pick<User, 'locale' | 'timezone' | 'theme'>>;

/**
 * Applies the signed-in user's profile preferences (language, time zone, theme) to the app and
 * keeps them applied when the profile changes — account settings, the user menu, the command
 * palette, another tab (the /me query refetches on focus). Signed out, nothing is overridden:
 * the locale cookie, the stored theme and the browser's time zone apply.
 * Render once, inside AuthProvider, I18nProvider and ThemeProvider.
 */
export function PreferencesSync() {
  const { user, isLoading } = useAuth();
  const { locale, setLocale, setTimeZone } = useI18n();
  const { preference, setPreference } = useTheme();
  const profileLocale = user?.locale;
  const profileZone = user?.timezone;
  const profileTheme = user?.theme;
  const signedIn = user !== null;

  // Re-apply only when the profile or the sign-in state changes (the current locale / theme
  // are read to skip redundant writes, not to re-run). Nothing happens while /me is loading,
  // so the values mirrored in cookies / storage by the last visit stay on screen meanwhile.
  useEffect(() => {
    if (isLoading) return;
    if (!signedIn || !profileLocale || !profileZone || !profileTheme) {
      setTimeZone(null); // signed out: browser time zone; cookie locale and stored theme stay
      return;
    }
    const next = resolvePreferences(
      { locale: profileLocale, timezone: profileZone, theme: profileTheme },
      { locale, timeZone: browserTimeZone(), theme: preference },
    );
    if (next.locale !== locale) setLocale(next.locale);
    if (next.theme !== preference) setPreference(next.theme);
    setTimeZone(next.timeZone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, signedIn, profileLocale, profileZone, profileTheme]);

  return null;
}

/**
 * Save display preferences to the profile. Optimistic: the cached profile changes at once (so
 * PreferencesSync applies the new value immediately) and is rolled back, with a toast, when
 * the server rejects the change.
 */
export function useSavePreferences() {
  const qc = useQueryClient();
  const { t } = useI18n();
  return useMutation({
    mutationFn: (patch: PreferencePatch) =>
      http.patch<{ user: User }>('/api/v1/account/profile', patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: meQueryKey, exact: true });
      const previous = qc.getQueryData<MeResponse | null>(meQueryKey);
      if (previous)
        qc.setQueryData(meQueryKey, { ...previous, user: { ...previous.user, ...patch } });
      return { previous };
    },
    onError: (err, _patch, context) => {
      if (context?.previous) qc.setQueryData(meQueryKey, context.previous);
      toast.error(
        t('settings.preferencesFailed', {
          message: err instanceof ApiError ? err.message : t('common.unknownError'),
        }),
      );
    },
    onSuccess: (res) =>
      qc.setQueryData<MeResponse | null>(meQueryKey, (prev) =>
        prev ? { ...prev, user: res.user } : prev,
      ),
  });
}
