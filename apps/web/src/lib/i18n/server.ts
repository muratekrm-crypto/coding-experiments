import type { Locale } from '@nexus/shared';
import { cookies, headers } from 'next/headers';
import { parseTimeZoneCookie, TIMEZONE_COOKIE } from '../preferences/resolve';
import {
  LOCALE_COOKIE,
  resolveLocale,
  translate,
  type MessageKey,
  type TranslateVars,
} from './index';

/**
 * Server components: the request's locale (locale cookie — kept in sync with the signed-in
 * user's profile by the client — then Accept-Language), and a translator bound to it.
 */
export async function requestLocale(): Promise<Locale> {
  const [h, c] = await Promise.all([headers(), cookies()]);
  return resolveLocale([c.get(LOCALE_COOKIE)?.value, h.get('accept-language')]);
}

/** The profile time zone mirrored into a cookie by the client (undefined when absent/invalid). */
export async function requestTimeZone(): Promise<string | undefined> {
  return parseTimeZoneCookie((await cookies()).get(TIMEZONE_COOKIE)?.value);
}

export async function serverTranslator(): Promise<{
  locale: Locale;
  t: (key: MessageKey, vars?: TranslateVars) => string;
}> {
  const locale = await requestLocale();
  return { locale, t: (key, vars) => translate(locale, key, vars) };
}
