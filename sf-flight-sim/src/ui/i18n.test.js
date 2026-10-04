import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRINGS, CREDITS, createI18n } from './i18n.js';
import { MISSIONS } from './missions.js';

const here = dirname(fileURLToPath(import.meta.url));
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const keycaps = (s) => [...s.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]).sort();

describe('i18n tables', () => {
  const tr = STRINGS.tr;
  const en = STRINGS.en;

  it('Turkish and English have exactly the same keys', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
  });

  it('no empty strings; same placeholders and key caps in both languages', () => {
    for (const k of Object.keys(en)) {
      expect(tr[k], k).toBeTypeOf('string');
      expect(tr[k].trim().length, `tr ${k}`).toBeGreaterThan(0);
      expect(en[k].trim().length, `en ${k}`).toBeGreaterThan(0);
      expect(placeholders(tr[k]), k).toEqual(placeholders(en[k]));
      expect(keycaps(tr[k]), k).toEqual(keycaps(en[k]));
    }
  });

  it('every t("…") key used by the UI source exists', () => {
    const used = new Set();
    for (const f of readdirSync(here)) {
      if (!f.endsWith('.js') || f.endsWith('.test.js')) continue;
      const src = readFileSync(join(here, f), 'utf8');
      for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) used.add(m[1]);
      // keys passed around as data: failReason / key: 'x.y' / fail('x.y')
      for (const m of src.matchAll(/(?:failReason|key|fail)\s*[:(]\s*'((?:results|key|mission|toast|crash|help)\.[a-zA-Z0-9_.]+)'/g)) used.add(m[1]);
    }
    expect(used.size).toBeGreaterThan(80);
    const missing = [...used].filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('dynamic key families are complete', () => {
    for (const q of ['low', 'medium', 'high']) expect(en[`q.${q}`]).toBeTruthy();
    for (const g of ['butter', 'smooth', 'firm', 'hard', 'veryHard']) expect(tr[`grade.${g}`]).toBeTruthy();
    for (const i of [0, 1, 2, 3]) expect(tr[`fog.${i}`]).toBeTruthy();
    for (const i of [0, 1, 2, 3, 4]) expect(tr[`clouds.${i}`]).toBeTruthy();
    for (const k of ['night', 'dawn', 'morning', 'noon', 'afternoon', 'golden', 'dusk']) expect(tr[`tod.${k}`]).toBeTruthy();
    for (const k of ['piston', 'jet']) expect(tr[`ac.engine.${k}`]).toBeTruthy();
  });

  it('mission names/descriptions exist in both languages', () => {
    for (const m of MISSIONS) {
      expect(m.name.tr && m.name.en, m.id).toBeTruthy();
      expect(m.desc.tr && m.desc.en, m.id).toBeTruthy();
    }
    expect(MISSIONS.map((m) => m.id)).toEqual(['golden-gate', 'alcatraz', 'bay-bridge', 'downtown', 'landing-28l']);
  });

  it('aviation abbreviations stay English; Turkish is the default', () => {
    const settings = { lang: undefined };
    const { t, lang } = createI18n(settings);
    expect(lang()).toBe('tr');
    expect(t('tab.missions')).toBe('Görevler');
    expect(t('menu.fly')).toBe('UÇUŞA BAŞLA');
    settings.lang = 'en';
    expect(t('menu.fly')).toBe('FLY');
    expect(t('toast.flaps', { v: '15°' })).toBe('Flaps 15°');
    // annunciations / units are never translated
    expect(STRINGS.tr['toast.stall']).toMatch(/^STALL/);
    expect(STRINGS.tr['hud.replay']).toBeTruthy();
    expect(STRINGS.tr['fps.label']).toBe('FPS');
    // unknown key -> the key itself (never undefined)
    expect(t('nope.nope')).toBe('nope.nope');
  });

  it('credits footer is the exact attribution line', () => {
    expect(CREDITS).toBe(
      '(c) OpenStreetMap contributors, Overture Maps Foundation · ESA WorldCover (CC-BY 4.0) · Contains modified Copernicus Sentinel data 2025 · Elevation: AWS Terrain Tiles (USGS/NOAA)',
    );
  });
});
