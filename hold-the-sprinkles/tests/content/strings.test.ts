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
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { FINDS } from '../../src/content/finds.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { PARTY } from '../../src/content/party.ts';
import { PERKS } from '../../src/content/perks.ts';
import { PLATE_DONUT } from '../../src/content/plates.ts';
import { TOOLS } from '../../src/content/tools.ts';
import { ZONES } from '../../src/content/zones.ts';
import { achKey, catKey, detectLocale, findKey, milestoneLineKey, partyKey, perkKey, pseudo, setLocale, setPlate, tableKeys, ticketNoteKey, ticketOrderKey, toolNameKey, zoneNameKey } from '../../src/i18n/index.ts';
import { perkRule } from '../../src/ui/perkdata.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';
import { WORDS } from './tables.ts';

const en = EN as Record<string, string>;
const tr = TR as Record<string, string>;
const placeholders = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Strings that are the same in both languages on purpose: templates with no words of their own (their numbers are formatted for each language), and the words both have. */
const SAME_IN_BOTH = new Set(['hud.pouchCap', 'hud.stat', 'ticket.progress', 'ticket.colourOrder', 'card.shiftValue', 'fmt.list', 'lf.zoneCount', 'unit.cm', 'unit.m', 'unit.km', 'unit.mult', 'unit.deg', 'find.bonus', 'find.cash', 'hb.ctl.none', 'plate.donut.name', 'plate.donut.word', 'plate.bagel.word']);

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
      for (const { table } of WORDS) {
        const name = table[catKey(item, 'name')];
        const desc = table[catKey(item, 'desc')];
        const flavour = table[catKey(item, 'flavour')];
        expect([...name].length, item.id).toBeLessThanOrEqual(22);
        expect([...desc].length, item.id).toBeLessThanOrEqual(120);
        // the card's column holds 50 characters of its type at the design size (481 px at 1280 x 800)
        expect([...flavour].length, `${item.id}: ${flavour}`).toBeLessThanOrEqual(50);
        expect(flavour.includes('\n'), item.id).toBe(false);
      }
    }
  });

  it('keeps every name, description and flavour line inside the brief\'s limits, in both languages (LOC-009)', () => {
    // The brief: "An item name fits in 22 characters, a description in two lines of about 60
    // characters, a flavour line in one." The same three roles wherever they appear: the catalog,
    // the house rules (the rule with its numbers filled in), the finds, the plaques, the party's
    // decorations, the tickets' notes and the milestones' lines. Counted in characters as printed.
    const NAME = 22;
    const DESC = 120;
    const LINE = 64;
    const over: string[] = [];
    const check = (role: string, limit: number, text: string): void => {
      if ([...text].length > limit || text.includes('\n')) over.push(`${role} (${[...text].length} > ${limit}): ${text}`);
    };
    for (const { name: loc, loc: lang, plate, table } of WORDS) {
      setLocale(lang);
      setPlate(plate);
      for (const item of CATALOG) {
        if (item.planned) continue;
        check(`${loc} ${item.id} name`, NAME, table[catKey(item, 'name')]);
        check(`${loc} ${item.id} desc`, DESC, table[catKey(item, 'desc')]);
        check(`${loc} ${item.id} flavour`, LINE, table[catKey(item, 'flavour')]);
      }
      PERKS.forEach((p, i) => {
        if (p.planned) return;
        check(`${loc} perk ${p.id} name`, NAME, table[perkKey(i, 'name')]);
        check(`${loc} perk ${p.id} rule`, DESC, perkRule(i));
        check(`${loc} perk ${p.id} flavour`, LINE, table[perkKey(i, 'flavour')]);
      });
      FINDS.forEach((f, i) => {
        check(`${loc} find ${f.id} name`, NAME, table[findKey(i, 'name')]);
        check(`${loc} find ${f.id} line`, LINE, table[findKey(i, 'line')]);
      });
      ACHIEVEMENTS.forEach((a, i) => {
        check(`${loc} plaque ${a.id} name`, NAME, table[achKey(i, 'name')]);
        check(`${loc} plaque ${a.id} line`, LINE, table[achKey(i, 'line')]);
        check(`${loc} plaque ${a.id} how`, DESC, table[achKey(i, 'how')]);
      });
      PARTY.forEach((p, i) => {
        check(`${loc} party ${p.id} name`, NAME, table[partyKey(i, 'name')]);
        check(`${loc} party ${p.id} line`, LINE, table[partyKey(i, 'line')]);
      });
      TICKETS.forEach((d, k) => check(`${loc} ticket ${d.id} note`, LINE, table[ticketNoteKey(k)]));
      MILESTONES.forEach((m, i) => {
        if (!m.planned) check(`${loc} milestone ${i} line`, LINE, table[milestoneLineKey(i)]);
      });
      TOOLS.forEach((_, i) => check(`${loc} tool ${i} name`, NAME, table[toolNameKey(i)]));
      ZONES.forEach((_, z) => check(`${loc} zone ${z + 1} name`, NAME, table[zoneNameKey(z + 1)]));
    }
    setLocale('en');
    setPlate(PLATE_DONUT);
    expect(over).toEqual([]);
  });

  it('prints the brief\'s joke pair word for word: Hold the Sprinkles in English, Sade Olsun in Turkish (LOC-004)', () => {
    // docs/SPEC.md: "TABLE 7 · 1 DONUT, GLAZED · HOLD THE SPRINKLES", stamped "SPRINKLES NOT HELD", and the
    // last ticket "TABLE 7 · "Actually... could I get sprinkles on that?""; in Turkish "MASA 7 · 1 DONUT ·
    // SADE OLSUN", stamped "SADE OLMADI", and "MASA 7 · "Aslında... şekerli olsun."", with sprinkles "şeker".
    const pair = (table: Record<string, string>) => [table['app.title'], table['ticket.order.table'], table['ticket.order.item'], table['ticket.order.note'], table['ticket.order.stamp'], table['ticket.last.line']];
    expect(pair(en)).toEqual(['Hold the Sprinkles', 'TABLE 7', '1 DONUT, GLAZED', 'HOLD THE SPRINKLES', 'SPRINKLES NOT HELD', '"Actually... could I get sprinkles on that?"']);
    expect(pair(tr)).toEqual(['Sade Olsun', 'MASA 7', '1 DONUT', 'SADE OLSUN', 'SADE OLMADI', '"Aslında... şekerli olsun."']);
  });

  it('keeps ticket text inside its limits: the order two lines of the check, the note one line', () => {
    for (let k = 0; k < TICKETS.length; k++) {
      const def = TICKETS[k];
      for (const { table } of WORDS) {
        // the count as printed, with its thousands separators
        const order = table[ticketOrderKey(k)].replace('{n}', def.count.toLocaleString('en-US'));
        const note = table[ticketNoteKey(k)];
        expect([...order].length, def.id).toBeLessThanOrEqual(48);
        expect([...note].length, def.id).toBeLessThanOrEqual(64);
        expect(order.includes('\n') || note.includes('\n'), def.id).toBe(false);
      }
    }
  });

  it('never lets a number leave its unit on the tool card: a line may break only after a dot between two parts (M7-19)', () => {
    const keys = Object.keys(en).filter((k) => k.startsWith('hud.foot.'));
    // (the six tools and the fork; the lane lock has a sign of its own, D479)
    expect(keys.length).toBeGreaterThanOrEqual(7);
    for (const [lang, table] of [['en', en], ['tr', tr]] as const)
      for (const k of keys) {
        // the parts as an ordinary space leaves them: a part with a number in it is held together with no-break spaces
        const bits = table[k].split(' ');
        if (k === 'hud.foot.fork') expect(placeholders(table[k])).toEqual(['key']);
        else for (const b of bits.slice(0, -1)) expect(b.endsWith('\u00a0·'), `${lang} ${k}: "${table[k]}" may break after "${b}"`).toBe(true);
      }
  });

  it('can draw every character of every string in every bundled face', () => {
    const chars = new Set<string>();
    for (const { table } of WORDS) for (const v of Object.values(table)) for (const ch of v) chars.add(ch);
    for (const { loc, table } of WORDS) if (loc === 'en') for (const v of Object.values(table)) for (const ch of pseudo(v)) chars.add(ch);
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
