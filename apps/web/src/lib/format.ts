import type { Locale } from '@nexus/shared';

/*
 * Locale- and time-zone-aware formatting. Instants (ISO timestamps) are shown in the
 * viewer's time zone; date-only values (due dates, YYYY-MM-DD) are calendar dates and
 * are never shifted by time zones.
 */

const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let f = cache.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, options);
    } catch {
      f = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    }
    cache.set(key, f);
  }
  return f;
}

export function formatDateTime(iso: string, locale: Locale, timeZone: string): string {
  return dtf(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso));
}

export function formatTime(iso: string, locale: Locale, timeZone: string): string {
  return dtf(locale, { timeStyle: 'short', timeZone }).format(new Date(iso));
}

export function formatDate(iso: string, locale: Locale, timeZone: string): string {
  return dtf(locale, { dateStyle: 'medium', timeZone }).format(new Date(iso));
}

/** YYYY-MM-DD → localized calendar date (no time-zone shift). */
export function formatDateOnly(
  date: string,
  locale: Locale,
  style: 'short' | 'medium' = 'medium',
): string {
  const [y, m, d] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return dtf(
    locale,
    style === 'short'
      ? { month: 'short', day: 'numeric', timeZone: 'UTC' }
      : { dateStyle: 'medium', timeZone: 'UTC' },
  ).format(utc);
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['week', 7 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

export function formatRelative(iso: string, locale: Locale, now: Date = new Date()): string {
  const diff = new Date(iso).getTime() - now.getTime();
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return rtf.format(0, 'minute');
}

export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(n);
}

/** Initials for avatars ("Ada Lovelace" → "AL"), locale-aware upper-casing. */
export function initials(name: string, locale: Locale): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = (parts.length > 1 ? [parts[0], parts[parts.length - 1]] : [parts[0] ?? '?'])
    .map((p) => (p ? [...p][0] : ''))
    .join('');
  return letters.toLocaleUpperCase(locale);
}
