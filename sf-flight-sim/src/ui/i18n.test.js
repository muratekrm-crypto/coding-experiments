import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STRINGS, LANGS, t, setLang, translateCrashReason, upper } from './i18n.js';
import { todPhaseKey, fogLabelKey, cloudLabelKey, TIME_PRESETS } from './catalog.js';
import { WARNINGS } from './hud/warnings.js';
import { touchdownGrade } from './missions/scoring.js';
import { MISSIONS } from './missions/defs.js';

const here = dirname(fileURLToPath(import.meta.url));

function sources(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (name.endsWith('.js') && !name.endsWith('.test.js')) out.push(p);
  }
  return out;
}

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n table', () => {
  it('every key has non-empty Turkish and English text with matching placeholders', () => {
    for (const [key, entry] of Object.entries(STRINGS)) {
      for (const lang of LANGS) {
        expect(typeof entry[lang], `${key}.${lang}`).toBe('string');
        expect(entry[lang].trim().length, `${key}.${lang}`).toBeGreaterThan(0);
      }
      expect(placeholders(entry.tr), key).toEqual(placeholders(entry.en));
    }
  });

  it('every t("key") used in src/ui exists', () => {
    const missing = [];
    for (const file of sources(here).filter((f) => !f.endsWith('i18n.js'))) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) if (!(m[1] in STRINGS)) missing.push(`${file}: ${m[1]}`);
      // keys passed indirectly: labelKey / hint / 'x.y' literals in key maps
      for (const m of src.matchAll(/(?:labelKey|hint|key):\s*'([a-z]+\.[a-zA-Z0-9_.]+)'/g)) {
        if (!(m[1] in STRINGS) && !/^[a-z]+:/.test(m[1])) missing.push(`${file}: ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('dynamic key families are complete', () => {
    const dyn = [
      ...['chase', 'cockpit', 'orbit', 'tower', 'flyby', 'replay'].map((m) => `cam.${m}`),
      ...['easy', 'medium', 'hard'].map((d) => `menu.difficulty.${d}`),
      ...['runway', 'gate', 'air', 'approach'].map((k) => `menu.kind.${k}`),
      ...['low', 'medium', 'high'].map((q) => `q.${q}`),
      ...['flight', 'engine', 'systems', 'ground', 'camera', 'ui', 'sim', 'other', 'gamepad'].map((g) => `group.${g}`),
      ...['butter', 'smooth', 'good', 'firm', 'hard'].map((g) => `td.${g}`),
      ...Array.from({ length: 97 }, (_, i) => todPhaseKey(i / 4)),
      ...[0, 0.1, 0.4, 0.7, 0.95].map(fogLabelKey),
      ...[0, 0.1, 0.4, 0.7, 0.95].map(cloudLabelKey),
      ...Object.values(WARNINGS).map((w) => w.hint),
      ...[50, 150, 300, 500, 900].map((v) => `td.${touchdownGrade(v)}`),
      ...MISSIONS.map((m) => `menu.difficulty.${m.difficulty}`),
      'menu.engine.jet',
      'menu.engine.piston',
    ];
    for (const k of dyn) expect(STRINGS, k).toHaveProperty([k]);
    expect(TIME_PRESETS.length).toBeGreaterThan(3);
  });

  it('missions carry both languages', () => {
    for (const m of MISSIONS) {
      for (const lang of LANGS) {
        expect(m.name[lang]?.length, `${m.id} name ${lang}`).toBeGreaterThan(3);
        expect(m.description[lang]?.length, `${m.id} desc ${lang}`).toBeGreaterThan(10);
      }
    }
  });
});

describe('translation helpers', () => {
  it('fills placeholders and falls back to the key', () => {
    setLang('en');
    expect(t('toast.ring', { n: 2, total: 6 })).toBe('Ring 2/6');
    expect(t('no.such.key')).toBe('no.such.key');
    setLang('tr');
    expect(t('toast.ring', { n: 2, total: 6 })).toBe('Halka 2/6');
  });

  it('uses Turkish casing rules', () => {
    expect(upper('iniş', 'tr')).toBe('İNİŞ');
    expect(upper('iniş', 'en')).toBe('INIŞ');
  });

  it('localizes the flight model crash sentences', () => {
    setLang('tr');
    const tr = (s) => translateCrashReason(s, (n) => (n === 'Salesforce Tower' ? 'Salesforce Kulesi' : n));
    expect(tr('Collided with Salesforce Tower')).toBe('Salesforce Kulesi ile çarpıştı');
    expect(tr('Ditched in the Bay')).toBe('Körfez’e düştü');
    expect(tr('Ditched in the Pacific')).toBe('Pasifik Okyanusu’na düştü');
    expect(tr('Hard landing')).toBe('Sert iniş');
    expect(tr('Hard landing (1450 fpm)')).toBe('Sert iniş (1450 fpm)');
    expect(tr('Gear-up landing')).toBe('İniş takımları kapalı iniş');
    expect(tr('Flew into terrain')).toBe('Araziye çarptı');
    expect(tr('Crashed into terrain')).toBe('Araziye çarptı');
    expect(tr('Tipped over')).toBe('Uçak devrildi');
    expect(tr('Crashed inverted')).toBe('Ters dönmüş halde düştü');
    expect(tr('Prop strike')).toBe('Pervane yere çarptı');
    expect(tr('Nose-first impact')).toBe('Burun yere çarptı');
    expect(tr('Engine pod struck the ground')).toBe('Motor yere sürttü');
    expect(tr('Wingtip struck the ground')).toBe('Kanat ucu yere çarptı');
    expect(tr('Structural failure (over-g)')).toBe('Yapısal hasar (aşırı yük)');
    expect(tr('Structural failure (overspeed)')).toBe('Aşırı hız — yapısal hasar');
    expect(tr('Tail strike')).toBe('Kuyruk yere sürttü');
    expect(tr('Something unexpected')).toContain('Something unexpected');
    setLang('en');
    expect(translateCrashReason('Collided with Golden Gate Bridge')).toBe('Collided with Golden Gate Bridge');
    expect(translateCrashReason('Ditched in the Bay')).toBe('Ditched in the Bay');
    expect(translateCrashReason('Wingtip strike')).toBe('Wingtip strike');
    expect(translateCrashReason(null)).toBe('The aircraft was destroyed');
    setLang('tr');
  });
});
