// Settings written by earlier builds themselves (tests/fixtures/settings: each
// build's own SettingsStore changed a few settings through set(), as its
// settings screen did, and this is what it stored under its key). Each loads
// here into valid settings, with every value that still means the same kept:
// all of them but the tilt-shift switch, which this build no longer has.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergedBindings } from '../../src/platform/input.ts';
import { overridesOf, place, tableOf } from '../../src/platform/rebind.ts';
import { DEFAULT_SETTINGS, SETTINGS_KEY, SettingsStore, sanitizeSettings, type Settings } from '../../src/platform/settings.ts';

const DIR = join(import.meta.dirname, '../fixtures/settings');
const fixtures = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ name: f.slice(0, -5), ...(JSON.parse(readFileSync(join(DIR, f), 'utf8')) as { commit: string; key: string; value: string }) }));

/** What the player changed in every build (fixtures/settings/make.mjs). */
const CHANGED: Partial<Settings> = {
  language: 'tr',
  useMode: 'toggle',
  mouseSens: 72,
  invertYPad: true,
  fov: 95,
  shake: 40,
  reducedMotion: true,
  textScale: 125,
  colourBlind: true,
  volMaster: 55,
  volMusic: 20,
  podcast: true,
  pauseOnBlur: true,
  bindings: { interact: ['key:KeyF', 'pad:b0'], sprint: ['key:ShiftRight', 'pad:b10'] },
};

describe('settings written by earlier builds', () => {
  it('there is one from M1 on, and each was stored under the key this build reads', () => {
    expect(fixtures.map((f) => f.commit)).toContain('a6a83baf');
    expect(fixtures.length).toBeGreaterThanOrEqual(6);
    for (const f of fixtures) expect(f.key, f.name).toBe(SETTINGS_KEY);
  });

  for (const f of fixtures) {
    it(`${f.name} (${f.commit}): loads into valid settings, keeping what still means the same`, () => {
      const kv = new Map([[f.key, f.value]]);
      const store = new SettingsStore({ getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => kv.set(k, v) });
      const s = store.s;
      expect(store.persistent).toBe(true);
      // valid: reading them again changes nothing
      expect(sanitizeSettings(JSON.parse(JSON.stringify(s)))).toEqual(s);
      expect(Object.keys(s).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).sort());
      // what the player changed then is what they have now
      for (const [k, v] of Object.entries(CHANGED)) expect(s[k as keyof Settings], `${f.name}: ${k}`).toEqual(v);
      // and every other value that this build still has is kept as it was stored
      const old = JSON.parse(f.value) as Record<string, unknown>;
      for (const [k, v] of Object.entries(old)) {
        if (k in DEFAULT_SETTINGS) expect(s[k as keyof Settings], `${f.name}: ${k}`).toEqual(v);
        else expect(k, `${f.name}: a setting this build does not have`).toBe('tiltShift');
      }
      // nothing is written back until something changes
      expect(kv.get(f.key)).toBe(f.value);
    });
  }
});

describe('an action that came with a later build (photo mode, on P; S-3)', () => {
  const opened = (bindings: Record<string, string[]>): { store: SettingsStore; again: () => SettingsStore } => {
    const kv = new Map([[SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, bindings })]]);
    const page = (): SettingsStore => new SettingsStore({ getItem: (k) => kv.get(k) ?? null, setItem: (k, v) => kv.set(k, v) });
    return { store: page(), again: page };
  };

  it('has its key, unless the player had given that key to something else: there it keeps out of the way', () => {
    expect(mergedBindings(opened({ gust: ['key:KeyJ'] }).store.s.bindings).photo).toEqual(['key:KeyP']);
    const { store, again } = opened({ gust: ['key:KeyP'] });
    for (const s of [store, again()]) {
      const b = mergedBindings(s.s.bindings);
      expect(b.gust).toEqual(['key:KeyP']);
      expect(b.photo).toEqual([]);
    }
    store.set('fov', 90);
    expect(mergedBindings(again().s.bindings).photo).toEqual([]);
  });

  it('shares its key with another where the player of this build lets it, the next time the page opens too', () => {
    const { store, again } = opened({});
    const both = place(tableOf(store.s.bindings), 'gust', 0, 'key:KeyP', 'both');
    if (!both.ok) throw new Error('refused');
    store.set('bindings', overridesOf(both.table));
    for (const s of [store, again()]) {
      const b = mergedBindings(s.s.bindings);
      expect(b.gust).toContain('key:KeyP');
      expect(b.photo).toEqual(['key:KeyP']);
    }
  });
});
