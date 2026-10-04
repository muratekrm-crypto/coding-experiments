import { describe, expect, it } from 'vitest';
import { catalogs, createTranslator, flattenKeys, negotiateLocale } from '../src/i18n/index.js';

describe('i18n', () => {
  it('every locale defines exactly the English keys', () => {
    const enKeys = flattenKeys(catalogs.en).sort();
    for (const [locale, messages] of Object.entries(catalogs)) {
      expect(flattenKeys(messages).sort(), locale).toEqual(enKeys);
    }
  });

  it('placeholders are preserved across translations', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const walk = (en: unknown, other: unknown, path: string) => {
      if (typeof en === 'string') {
        expect(placeholders(other as string), path).toEqual(placeholders(en));
        return;
      }
      for (const key of Object.keys(en as object)) {
        walk(
          (en as Record<string, unknown>)[key],
          (other as Record<string, unknown>)[key],
          `${path}.${key}`,
        );
      }
    };
    walk(catalogs.en, catalogs.tr, 'tr');
  });

  it('interpolates and pluralizes', () => {
    const t = createTranslator('en');
    expect(t('auth.passwordTooShort', { min: 10 })).toBe('Use at least 10 characters.');
    expect(t('issues.count', { count: 1 })).toBe('1 issue');
    expect(t('issues.count', { count: 3 })).toBe('3 issues');
    const tr = createTranslator('tr');
    expect(tr('nav.inbox')).toBe('Gelen kutusu');
    expect(tr('issues.count', { count: 3 })).toBe('3 görev');
  });

  it('leaves unknown placeholders visible rather than crashing', () => {
    const t = createTranslator('en');
    expect(t('auth.passwordTooShort')).toBe('Use at least {min} characters.');
  });

  it('negotiates Accept-Language', () => {
    expect(negotiateLocale('tr-TR,tr;q=0.9,en;q=0.8')).toBe('tr');
    expect(negotiateLocale('de-DE,en;q=0.5')).toBe('en');
    expect(negotiateLocale('de,fr')).toBe('en');
    expect(negotiateLocale(undefined)).toBe('en');
    expect(negotiateLocale('en;q=0.1,tr;q=0.9')).toBe('tr');
    expect(negotiateLocale(';;;,q=abc')).toBe('en');
  });
});
