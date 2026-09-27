import { describe, it, expect } from 'vitest';
import { STRINGS, translate, translateLabel } from './i18n.js';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('tr and en have exactly the same keys', () => {
    const tr = Object.keys(STRINGS.tr).sort();
    const en = Object.keys(STRINGS.en).sort();
    expect(tr.filter((k) => !en.includes(k))).toEqual([]);
    expect(en.filter((k) => !tr.includes(k))).toEqual([]);
  });
  it('no empty strings and matching placeholders', () => {
    for (const k of Object.keys(STRINGS.en)) {
      expect(STRINGS.en[k].trim().length, `en.${k}`).toBeGreaterThan(0);
      expect(STRINGS.tr[k].trim().length, `tr.${k}`).toBeGreaterThan(0);
      expect(placeholders(STRINGS.tr[k]), k).toEqual(placeholders(STRINGS.en[k]));
    }
  });
  it('translates with vars and falls back', () => {
    expect(translate('tr', 'flaps', { v: '20°' })).toBe('Flaplar 20°');
    expect(translate('en', 'flaps', { v: 'UP' })).toBe('Flaps UP');
    expect(translate('xx', 'fly')).toBe('UÇ');
    expect(translate('en', 'no_such_key')).toBe('no_such_key');
  });
  it('translates known binding labels only in Turkish', () => {
    expect(translateLabel('Pitch down', 'tr')).toBe('Burun aşağı');
    expect(translateLabel('Pitch down', 'en')).toBe('Pitch down');
    expect(translateLabel('Something new', 'tr')).toBe('Something new');
  });
});
