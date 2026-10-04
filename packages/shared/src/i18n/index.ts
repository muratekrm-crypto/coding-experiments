import { DEFAULT_LOCALE, LOCALES, type Locale } from '../constants.js';
import { en } from './en.js';
import { tr } from './tr.js';
import type { MessageKey, MessageParams, Messages, PluralMessage } from './types.js';

export type { MessageKey, MessageParams, Messages, PluralMessage } from './types.js';

export const catalogs: Readonly<Record<Locale, Messages>> = { en, tr };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * Picks the best supported locale from an Accept-Language header value
 * (e.g. `tr-TR,tr;q=0.9,en;q=0.8`).
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(',')
    .slice(0, 20)
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      const quality = q ? Number(q.trim().slice(2)) : 1;
      return { tag: (tag ?? '').toLowerCase(), quality: Number.isFinite(quality) ? quality : 0 };
    })
    .filter((x) => x.tag.length > 0 && x.quality > 0)
    .sort((a, b) => b.quality - a.quality);
  for (const { tag } of ranked) {
    const base = tag.split('-')[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

function lookup(messages: Messages, key: string): string | PluralMessage | undefined {
  let node: unknown = messages;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !Object.hasOwn(node, part)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  if (typeof node === 'string') return node;
  if (typeof node === 'object' && node !== null && 'one' in node && 'other' in node) {
    return node as PluralMessage;
  }
  return undefined;
}

function interpolate(template: string, params: MessageParams | undefined): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

const pluralRulesCache = new Map<Locale, Intl.PluralRules>();

export type Translator = (key: MessageKey, params?: MessageParams) => string;

/**
 * Creates a translator for a locale. Missing keys fall back to English, then to the
 * key itself, so a missing translation is visible but never crashes rendering.
 */
export function createTranslator(locale: Locale): Translator {
  const messages = catalogs[locale] ?? en;
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRulesCache.set(locale, rules);
  }
  const pluralRules = rules;
  return (key, params) => {
    const found = lookup(messages, key) ?? lookup(en, key);
    if (found === undefined) return key;
    if (typeof found === 'string') return interpolate(found, params);
    const count =
      typeof params?.['count'] === 'number' ? params['count'] : Number(params?.['count'] ?? 0);
    const form = pluralRules.select(count) === 'one' ? found.one : found.other;
    return interpolate(form, params);
  };
}

/** Flattened list of keys for a catalog — used by the catalog-completeness test. */
export function flattenKeys(messages: Messages): string[] {
  const keys: string[] = [];
  const walk = (node: unknown, prefix: string) => {
    if (typeof node === 'string') {
      keys.push(prefix);
      return;
    }
    if (typeof node === 'object' && node !== null) {
      if ('one' in node && 'other' in node) {
        keys.push(prefix);
        return;
      }
      for (const [k, v] of Object.entries(node)) walk(v, prefix ? `${prefix}.${k}` : k);
    }
  };
  walk(messages, '');
  return keys;
}
