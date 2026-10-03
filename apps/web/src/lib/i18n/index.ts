import type { Locale } from '@nexus/shared';
import { en } from './messages/en';
import { tr } from './messages/tr';
import type { MessagePath, PluralMessage } from './types';

export const DICTIONARIES = { en, tr } as const;
export type MessageKey = MessagePath<typeof en>;
export type TranslateVars = Record<string, string | number>;
export const LOCALE_COOKIE = 'nx_locale';
export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'tr'];

function lookup(dict: unknown, key: string): unknown {
  let cur = dict;
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in cur) cur = (cur as Record<string, unknown>)[part];
    else return undefined;
  }
  return cur;
}

function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? String(vars[name]) : m,
  );
}

/** Translate `key` for `locale`, falling back to English, then to the key itself. */
export function translate(locale: Locale, key: MessageKey, vars?: TranslateVars): string {
  const value = lookup(DICTIONARIES[locale], key) ?? lookup(DICTIONARIES.en, key);
  if (typeof value === 'string') return interpolate(value, vars);
  if (value && typeof value === 'object' && 'other' in value) {
    const plural = value as PluralMessage;
    const count = Number(vars?.count ?? 0);
    const category = new Intl.PluralRules(locale).select(count) as keyof PluralMessage;
    const template = (count === 0 && plural.zero) || plural[category] || plural.other;
    return interpolate(template, vars);
  }
  return key;
}

export function resolveLocale(candidates: Array<string | null | undefined>): Locale {
  for (const c of candidates) {
    if (!c) continue;
    const base = c.toLowerCase().split(/[-_]/)[0] as Locale;
    if (SUPPORTED_LOCALES.includes(base)) return base;
  }
  return 'en';
}
