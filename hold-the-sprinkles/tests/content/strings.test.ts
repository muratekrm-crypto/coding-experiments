// The string table: every key in both languages, no key unused, placeholders
// that match, and every character drawable by the bundled fonts.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
import { describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { catKey, detectLocale, pseudo, tableKeys, ticketNoteKey, ticketOrderKey } from '../../src/i18n/index.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';

const en = EN as Record<string, string>;
const tr = TR as Record<string, string>;
const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Strings that are the same in both languages on purpose: templates with no words of their own (their numbers are formatted for each language). */
const SAME_IN_BOTH = new Set(['hud.pouchCount', 'hud.stat', 'ticket.progress', 'lf.zoneCount', 'unit.cm', 'unit.m', 'unit.km', 'unit.mult', 'unit.deg', 'find.bonus', 'find.cash', 'hb.ctl.none']);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sourceFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('string table', () => {
  it('starts in the first language of the browser it has, and in English otherwise', () => {
    expect(detectLocale(['tr-TR', 'en-US'])).toBe('tr');
    expect(detectLocale(['TR'])).toBe('tr');
    expect(detectLocale(['de-DE', 'tr', 'en'])).toBe('tr');
    expect(detectLocale(['en-GB', 'tr-TR'])).toBe('en');
    expect(detectLocale(['de-DE', 'fr-FR'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });

  it('has the same keys in English and Turkish, with the same placeholders, and nothing empty', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(en)) {
      expect(en[k].trim().length, k).toBeGreaterThan(0);
      expect(tr[k].trim().length, k).toBeGreaterThan(0);
      expect(en[k], k).toBe(en[k].trim());
      expect(tr[k], k).toBe(tr[k].trim());
      expect(placeholders(tr[k]), k).toEqual(placeholders(en[k]));
    }
  });

  it('has a Turkish text for every string, apart from the ones meant to be the same', () => {
    const same = Object.keys(en).filter((k) => en[k] === tr[k] && !SAME_IN_BOTH.has(k));
    expect(same).toEqual([]);
  });

  it('uses every key: each one is named in the code or implied by a content table', () => {
    const literals = new Set<string>();
    for (const f of sourceFiles('src')) {
      if (f.includes(join('content', 'strings'))) continue;
      for (const m of readFileSync(f, 'utf8').matchAll(/['"`]([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+)['"`]/g)) literals.add(m[1]);
    }
    // the settings screen labels each row from its setting's name
    const implied = new Set<string>([...tableKeys(), ...SETTING_SECTIONS.flatMap((sec) => sec.rows.map((r) => `set.${r.key}`))]);
    const unused = Object.keys(en).filter((k) => !literals.has(k) && !implied.has(k));
    expect(unused).toEqual([]);
  });

  it('names the tweezers wherever it says how the last sprinkle goes: the banner, the prompt and the hint', () => {
    for (const key of ['lastOne.line', 'hud.pluckLastSwitch', 'hud.tweezersOnly']) {
      expect(en[key].toLowerCase(), key).toContain('tweezers');
      expect(tr[key].toLocaleLowerCase('tr'), key).toContain('cımbız');
    }
  });

  it('keeps catalog text inside its limits: names 22 characters, descriptions two short lines, flavour one line', () => {
    for (const item of CATALOG) {
      if (item.planned) continue;
      for (const table of [en, tr]) {
        const name = table[catKey(item, 'name')];
        const desc = table[catKey(item, 'desc')];
        const flavour = table[catKey(item, 'flavour')];
        expect([...name].length, item.id).toBeLessThanOrEqual(22);
        expect([...desc].length, item.id).toBeLessThanOrEqual(120);
        expect([...flavour].length, item.id).toBeLessThanOrEqual(64);
        expect(flavour.includes('\n'), item.id).toBe(false);
      }
    }
  });

  it('keeps ticket text inside its limits: the order two lines of the check, the note one line', () => {
    for (let k = 0; k < TICKETS.length; k++) {
      const def = TICKETS[k];
      for (const table of [en, tr]) {
        // the count as printed, with its thousands separators
        const order = table[ticketOrderKey(k)].replace('{n}', def.count.toLocaleString('en-US'));
        const note = table[ticketNoteKey(k)];
        expect([...order].length, def.id).toBeLessThanOrEqual(48);
        expect([...note].length, def.id).toBeLessThanOrEqual(64);
        expect(order.includes('\n') || note.includes('\n'), def.id).toBe(false);
      }
    }
  });

  it('can draw every character of every string in every bundled face', () => {
    const chars = new Set<string>();
    for (const table of [en, tr]) for (const v of Object.values(table)) for (const ch of v) chars.add(ch);
    for (const v of Object.values(en)) for (const ch of pseudo(v)) chars.add(ch);
    chars.delete('\n');
    const css = readFileSync('src/ui/fonts.css', 'utf8');
    const faces = new Map<string, string[]>();
    for (const m of css.matchAll(/font-family: '([^']+)';\s*font-style: (\w+);[\s\S]*?font-weight: (\d+);[\s\S]*?url\('([^']+)'\)/g)) {
      const key = `${m[1]} ${m[2]} ${m[3]}`;
      const file = join('src/ui', m[4]);
      faces.set(key, [...(faces.get(key) ?? []), file]);
    }
    expect(faces.size).toBeGreaterThanOrEqual(10);
    for (const [face, files] of faces) {
      // The linter resolves fontkit's browser build, which has no openSync; Node
      // loads the node build (package.json "exports"), which does.
      // oxlint-disable-next-line import/namespace
      const fonts = files.map((f) => fontkit.openSync(f));
      const missing = [...chars].filter((ch) => !fonts.some((f) => f.hasGlyphForCodePoint(ch.codePointAt(0)!)));
      expect(missing, face).toEqual([]);
    }
  });
});
