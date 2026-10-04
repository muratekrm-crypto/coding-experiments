import type { Locale, ThemePreference } from '@nexus/shared';

/**
 * Display preferences (language, time zone, theme). For a signed-in user the profile is
 * authoritative; signed out (or when a profile value is unusable) the browser's own signals
 * apply: the locale cookie / Accept-Language, the stored theme, the browser's time zone.
 * The client mirrors the effective values into a cookie (locale, time zone) and localStorage
 * (theme) so the next server render and first paint already use them — no flash on reload.
 */

export interface ProfilePreferences {
  locale: Locale;
  timezone: string;
  theme: ThemePreference;
}

export interface BrowserPreferences {
  /** Locale the page was rendered with (cookie, then Accept-Language). */
  locale: Locale;
  /** The browser's own IANA time zone. */
  timeZone: string;
  /** Theme stored on this device ("system" when none). */
  theme: ThemePreference;
}

export interface EffectivePreferences {
  locale: Locale;
  timeZone: string;
  theme: ThemePreference;
}

export const TIMEZONE_COOKIE = 'nx_tz';

const zoneCache = new Map<string, boolean>();

/** True for time zones this runtime's Intl understands (IANA names such as "Europe/Istanbul"). */
export function isValidTimeZone(zone: string | null | undefined): zone is string {
  if (!zone || zone.length > 64) return false;
  const cached = zoneCache.get(zone);
  if (cached !== undefined) return cached;
  let ok: boolean;
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    ok = true;
  } catch {
    ok = false;
  }
  zoneCache.set(zone, ok);
  return ok;
}

/** The time zone to format instants in: the first usable candidate, else UTC. */
export function resolveTimeZone(...candidates: Array<string | null | undefined>): string {
  for (const zone of candidates) if (isValidTimeZone(zone)) return zone;
  return 'UTC';
}

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];
const LOCALES: readonly Locale[] = ['en', 'tr'];

/** Effective preferences: the profile wins for every usable value; the browser fills the rest. */
export function resolvePreferences(
  profile: ProfilePreferences | null | undefined,
  browser: BrowserPreferences,
): EffectivePreferences {
  if (!profile) {
    return {
      locale: browser.locale,
      timeZone: resolveTimeZone(browser.timeZone),
      theme: browser.theme,
    };
  }
  return {
    locale: LOCALES.includes(profile.locale) ? profile.locale : browser.locale,
    timeZone: resolveTimeZone(profile.timezone, browser.timeZone),
    theme: THEMES.includes(profile.theme) ? profile.theme : browser.theme,
  };
}

/** The browser's own time zone ("UTC" when unavailable). */
export function browserTimeZone(): string {
  try {
    return resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return 'UTC';
  }
}

/** Cookie value for a time zone override (or null to clear it). */
export function timeZoneCookie(zone: string | null): string {
  return zone && isValidTimeZone(zone)
    ? `${TIMEZONE_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`
    : `${TIMEZONE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** Parse the time zone cookie value written by `timeZoneCookie` (undefined when unusable). */
export function parseTimeZoneCookie(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  let zone: string;
  try {
    zone = decodeURIComponent(value);
  } catch {
    return undefined;
  }
  return isValidTimeZone(zone) ? zone : undefined;
}
