// The string table in use, and formatting bound to the current language.
// No DOM in here: the rule and content tests import it under Node.

import { ACHIEVEMENTS } from '../content/achievements.ts';
import { CATALOG, BRANCHES, type Branch, type CatalogItem } from '../content/catalog.ts';
import { FINDS } from '../content/finds.ts';
import { CONTROL_ROWS, HANDBOOK } from '../content/handbook.ts';
import { MILESTONES } from '../content/milestones.ts';
import { PARTY } from '../content/party.ts';
import { PERKS } from '../content/perks.ts';
import { PLATES, PLATE_BAGEL, PLATE_DONUT } from '../content/plates.ts';
import type { StatKey, StatUnit } from '../content/stats.ts';
import { EN_BAGEL } from '../content/strings/en-bagel.ts';
import { EN, type StrKey } from '../content/strings/en.ts';
import { TR_BAGEL } from '../content/strings/tr-bagel.ts';
import { TR } from '../content/strings/tr.ts';
import { TICKETS } from '../content/tickets.ts';
import { TOOLS } from '../content/tools.ts';
import { TOPPINGS } from '../content/toppings.ts';
import { ZONES } from '../content/zones.ts';
import { MODE_NO_CREW } from '../sim/modes.ts';
import * as F from './format.ts';
import type { Locale } from './format.ts';

export type { Locale } from './format.ts';
export type { StrKey } from '../content/strings/en.ts';

export const LOCALES: Locale[] = ['en', 'tr'];
/** Language names are written in their own language and are not translated. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', tr: 'Türkçe', pseudo: '[Pseudo]' };

let locale: Locale = 'en';
/** What is on the plate on screen (content/plates.ts): some lines read otherwise for a bagel, and zones and pieces have other names. */
let plate = PLATE_DONUT;
let table: Record<string, string> = EN;
let changes = 0;
const listeners: (() => void)[] = [];

const PSEUDO_MAP: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ö', u: 'ü', c: 'ç', s: 'ş', g: 'ğ', A: 'Á', E: 'É', I: 'İ', O: 'Ö', U: 'Ü', C: 'Ç', S: 'Ş', G: 'Ğ' };

/** The longest word of the pseudo-locale's padding: as long as a long Turkish or German word, not a whole line. */
export const PSEUDO_WORD = 10;
/** The pseudo-locale's padding letters (no word of the string tables is made only of them). */
export const PSEUDO_FILLER = /^[ıİşğ]+$/u;

/**
 * The pseudo-locale used by the screenshot matrix: every string 40% longer,
 * with accented letters, placeholders kept intact. Test builds only. The padding
 * is words of at most PSEUDO_WORD letters (job M6-15): one unbroken run of forty
 * letters is no language's word, and would only find that a line cannot break.
 */
export function pseudo(s: string): string {
  let out = '';
  let letters = 0;
  let depth = 0;
  for (const ch of s) {
    if (ch === '{') depth++;
    if (depth > 0) {
      out += ch;
      if (ch === '}') depth--;
      continue;
    }
    out += PSEUDO_MAP[ch] ?? ch;
    if (/\p{L}/u.test(ch)) letters++;
  }
  const pad = Math.ceil(letters * 0.4);
  if (pad === 0) return out;
  // Pad at the end of the first line so that multi-line signs keep their shape.
  const nl = out.indexOf('\n');
  const letters0 = 'ıİşğ'.repeat(Math.ceil(pad / 4)).slice(0, Math.max(1, pad - 1));
  let filler = '';
  for (let i = 0; i < letters0.length; i += PSEUDO_WORD) filler += ' ' + letters0.slice(i, i + PSEUDO_WORD);
  return nl < 0 ? out + filler : out.slice(0, nl) + filler + out.slice(nl);
}

/** Each language's lines for a bagel: its table with the second wordings laid over it. */
const SECOND = { en: EN_BAGEL, tr: TR_BAGEL } as const;
/** The tables made of others, each the first time it is asked for: the second wordings', and the pseudo-locale's. */
const made = new Map<string, Record<string, string>>();

/** The string table of a language for a plate (the pseudo-locale's is made from the English). */
function tableOf(loc: Locale, on: number): Record<string, string> {
  if (on !== PLATE_BAGEL && loc !== 'pseudo') return loc === 'tr' ? TR : EN;
  const name = `${loc} ${on}`;
  let out = made.get(name);
  if (!out) {
    if (loc !== 'pseudo') out = { ...(loc === 'tr' ? TR : EN), ...SECOND[loc] };
    else {
      const from = tableOf('en', on);
      out = {};
      for (const key of Object.keys(from)) out[key] = key.startsWith('fmt.') ? from[key] : pseudo(from[key]);
    }
    made.set(name, out);
  }
  return out;
}

function changed(): void {
  table = tableOf(locale, plate);
  changes++;
  for (const fn of listeners.slice()) fn();
}

export function setLocale(next: Locale): void {
  if (next === locale) return;
  locale = next;
  changed();
}

export function getLocale(): Locale {
  return locale;
}

/**
 * The words of the plate now on screen (GameState.plate; app/game.ts, setSim). To whoever shows text it is a change of
 * language like any other. On the title no shift is on screen: its words are the donut's.
 */
export function setPlate(next: number): void {
  if (next === plate) return;
  plate = next;
  changed();
}

export function getPlate(): number {
  return plate;
}

/** How often the words have changed so far, by the language or the plate: what is drawn once and kept remembers this. */
export function wordsTurn(): number {
  return changes;
}

/** Tell `fn` when the words change: another language, or another plate. */
export function onLocaleChange(fn: () => void): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

/** Pick the starting language from the browser's list of preferred languages. */
export function detectLocale(languages: readonly string[]): Locale {
  for (const l of languages) {
    const code = l.toLowerCase();
    if (code.startsWith('tr')) return 'tr';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

export type Params = Record<string, string | number>;

/** Look up a string and fill its {placeholders}. */
export function t(key: StrKey, params?: Params): string {
  const s = table[key];
  if (s === undefined) return key;
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/** As t(), for a given language regardless of the current one (tests, the language picker), and for a given plate. */
export function tIn(loc: Locale, key: StrKey, params?: Params, on = plate): string {
  const prev = locale;
  const prevTable = table;
  if (loc !== locale || on !== plate) {
    locale = loc;
    table = tableOf(loc, on);
  }
  const out = t(key, params);
  locale = prev;
  table = prevTable;
  return out;
}

export function hasKey(key: string): key is StrKey {
  return Object.prototype.hasOwnProperty.call(EN, key);
}

// --- Keys derived from content tables ---------------------------------------
// Tables hold ids, not text. These helpers are the only places that build a key
// from an id, so the content tests can list every key the tables imply.

function k(key: string): StrKey {
  if (!hasKey(key)) throw new Error('missing string key: ' + key);
  return key;
}

export const toolNameKey = (tool: number): StrKey => k(`tool.${TOOLS[tool].id}.name`);
/** What can be ordered: a donut, an everything bagel (and a donut, where a card from before the choice names none). */
export const plateNameKey = (on = PLATE_DONUT): StrKey => k(`plate.${(PLATES[on] ?? PLATES[PLATE_DONUT]).id}.name`);
/** The same in one word, for a slot's card. */
export const plateWordKey = (on = PLATE_DONUT): StrKey => k(`plate.${(PLATES[on] ?? PLATES[PLATE_DONUT]).id}.word`);
// The names of zones, kinds, colours and pieces are those of the plate on screen; numbers are the same on every plate.
export const zoneNameKey = (zone: number, on = plate): StrKey => k(`zone.${PLATES[on].zones[zone - 1].key}.name`);
export const toppingNameKey = (topping: number, on = plate): StrKey => k(`topping.${PLATES[on].toppings[topping].id}.name`);
/** "<kind>.<colour>" of a variant, as the two families of keys below name it. */
const variantOf = (topping: number, variant: number, on: number): string => `${PLATES[on].toppings[topping].id}.${PLATES[on].toppings[topping].variants[variant].key}`;
export const variantNameKey = (topping: number, variant: number, on = plate): StrKey => k(`variant.${variantOf(topping, variant, on)}`);
/** One piece of a variant, as the reticle names it: "Red jimmy", "Golden sesame seed". */
export const pieceNameKey = (topping: number, variant: number, on = plate): StrKey => k(`piece.${variantOf(topping, variant, on)}`);

/** Catalog rows: name (22 characters), description (two short lines), flavour (one line). */
export type CatPart = 'name' | 'desc' | 'flavour';
export const catKey = (item: CatalogItem, part: CatPart): StrKey => k(`cat.${item.id}.${part}`);
export const branchKey = (b: Branch): StrKey => k(`cat.branch.${b}`);
export const groupKey = (g: string): StrKey => k(`cat.group.${g}`);

/** Order tickets: what the ticket asks for, plainly (its count is {n}), and the table's one-line note. */
export const ticketOrderKey = (ticket: number): StrKey => k(`ticket.${TICKETS[ticket].id}.order`);
export const ticketNoteKey = (ticket: number): StrKey => k(`ticket.${TICKETS[ticket].id}.note`);

/**
 * What a ticket asks for, in the current language, with the count printed on it: its row's order, or,
 * for a colour ticket printed for another zone or colour than its row's (sim/tickets.ts), that colour
 * of that zone's topping. (A row names its colour as the donut has it, whatever is on the plate.)
 */
export function ticketOrderText(rt: { k: number; count: number; zone: number; variant: number }): string {
  const def = TICKETS[rt.k];
  const n = F.fmtInt(rt.count, locale);
  if (def.kind === 'colour' && rt.zone >= 1 && rt.zone <= ZONES.length) {
    const top = ZONES[rt.zone - 1].topping;
    const v = TOPPINGS[top].variants[rt.variant];
    if (v && (rt.zone !== def.zone || v.key !== def.variant)) return t('ticket.colourOrder', { n, colour: t(variantNameKey(top, rt.variant)), topping: t(toppingNameKey(top)) });
  }
  return t(ticketOrderKey(rt.k), { n });
}

/**
 * Perks, shown as house rules: a short name, the rule in plain words (its numbers are filled in from
 * the perk's row, so retuning the table cannot leave the text behind) and a one-line flavour.
 */
export type PerkPart = 'name' | 'rule' | 'flavour';
export const perkKey = (perk: number, part: PerkPart): StrKey => k(`perk.${PERKS[perk].id}.${part}`);

/** A milestone's one-line flavour, by kind and threshold: ladder.1000, share.125 (12.5%, in thousandths), left.10. */
export function milestoneLineKey(index: number): StrKey {
  const m = MILESTONES[index];
  const n = m.kind === 'share' ? Math.round(m.n * 1000) : m.n;
  return k(`milestone.line.${m.kind === 'countdown' ? 'left' : m.kind}.${n}`);
}

/** Finds: the object's name and the one dry line on its card. */
export type FindPart = 'name' | 'line';
export const findKey = (find: number, part: FindPart): StrKey => k(`find.${FINDS[find].id}.${part}`);
/** A plaque or badge: its name, its one line, and how it is earned in plain words. */
export type AchPart = 'name' | 'line' | 'how';
export const achKey = (ach: number, part: AchPart): StrKey => k(`ach.${ACHIEVEMENTS[ach].id}.${part}`);
/** The words for a kind of shift other than the first (sim/modes.ts). */
export const modeKey = (mode: number): StrKey => (mode === MODE_NO_CREW ? 'mode.noCrew' : 'mode.seconds');
/** A Staff Party decoration: its name and its one line. */
export const partyKey = (item: number, part: 'name' | 'line'): StrKey => k(`party.${PARTY[item].id}.${part}`);
/** A stat that a find's small bonus raises, in plain words ("Pluck rate"). */
export const statNameKey = (stat: StatKey): StrKey => k(`stat.${stat}`);

/**
 * Employee Handbook pages: the title and each line (hb.<id>.title, hb.<id>.l1 and on), and the
 * name of each row of the controls page (hb.ctl.<row>).
 */
export const hbTitleKey = (page: number): StrKey => k(`hb.${HANDBOOK[page].id}.title`);
export const hbLineKey = (page: number, line: number): StrKey => k(`hb.${HANDBOOK[page].id}.l${line}`);
export const hbControlKey = (row: number): StrKey => k(`hb.ctl.${CONTROL_ROWS[row].id}`);

/** The string that prints a value in each unit; null where the bare number is enough. */
export const UNIT_KEYS: Record<StatUnit, StrKey | null> = {
  flag: null,
  count: null,
  sprinkles: null,
  m: 'unit.m',
  mps: 'unit.mps',
  perSec: 'unit.perSec',
  deg: 'unit.deg',
  sec: 'unit.sec',
  min: 'unit.min',
  mult: 'unit.mult',
  pct: 'unit.pct',
};

/** Every key of a plate's own: its names, and its zones', kinds', colours' and pieces'. */
export function plateKeys(on: number): StrKey[] {
  const out = [plateNameKey(on), plateWordKey(on)];
  for (let z = 1; z <= ZONES.length; z++) out.push(zoneNameKey(z, on));
  for (let i = 0; i < TOPPINGS.length; i++) {
    out.push(toppingNameKey(i, on));
    for (let v = 0; v < TOPPINGS[i].variants.length; v++) out.push(variantNameKey(i, v, on), pieceNameKey(i, v, on));
  }
  return out;
}

/** Every key the content tables refer to. Planned catalog rows get their text when their system is built. */
export function tableKeys(): StrKey[] {
  const out: StrKey[] = [];
  for (const b of BRANCHES) out.push(branchKey(b));
  for (const item of CATALOG) {
    if (item.planned) continue;
    out.push(catKey(item, 'name'), catKey(item, 'desc'), catKey(item, 'flavour'), groupKey(item.group));
  }
  for (let i = 0; i < TICKETS.length; i++) out.push(ticketOrderKey(i), ticketNoteKey(i));
  // planned perks and milestones get their text when their system is built
  for (let i = 0; i < PERKS.length; i++) if (!PERKS[i].planned) out.push(perkKey(i, 'name'), perkKey(i, 'rule'), perkKey(i, 'flavour'));
  for (let i = 0; i < MILESTONES.length; i++) if (!MILESTONES[i].planned) out.push(milestoneLineKey(i));
  for (let i = 0; i < FINDS.length; i++) out.push(findKey(i, 'name'), findKey(i, 'line'), statNameKey(FINDS[i].bonus.stat));
  for (let i = 0; i < ACHIEVEMENTS.length; i++) out.push(achKey(i, 'name'), achKey(i, 'line'), achKey(i, 'how'));
  for (let i = 0; i < PARTY.length; i++) out.push(partyKey(i, 'name'), partyKey(i, 'line'));
  for (let i = 0; i < HANDBOOK.length; i++) {
    out.push(hbTitleKey(i));
    for (let l = 1; l <= HANDBOOK[i].lines; l++) out.push(hbLineKey(i, l));
  }
  for (let i = 0; i < CONTROL_ROWS.length; i++) out.push(hbControlKey(i));
  for (let i = 0; i < TOOLS.length; i++) out.push(toolNameKey(i));
  for (let on = 0; on < PLATES.length; on++) out.push(...plateKeys(on));
  return out;
}

// --- Formatting in the current language --------------------------------------

export const fmtInt = (n: number): string => F.fmtInt(n, locale);
export const fmtFixed = (x: number, decimals: number): string => F.fmtFixed(x, decimals, locale);
export const fmtMoney = (mc: number): string => F.fmtMoney(mc, locale);
export const fmtMoneyShort = (mc: number): string => F.fmtMoneyShort(mc, locale);
export const fmtMoneyExact = (mc: number): string => F.fmtMoneyExact(mc, locale);
export const fmtPrice = (mc: number): string => F.fmtPrice(mc, locale);
export const fmtCount = (n: number): string => F.fmtCount(n, locale);
export const fmtRate = (x: number): string => F.fmtRate(x, locale);
export const fmtPercent = (fraction: number): string => t('fmt.percent', { n: F.fmtPercentNumber(fraction, locale) });
/** A share rather than progress: "37%", "4.5%". */
export const fmtShare = (fraction: number): string => t('fmt.percent', { n: F.fmtShareNumber(fraction, locale) });
export const upper = (s: string): string => F.upper(s, locale);

/**
 * A wall-clock moment for the time cards: "9 Dec 2026, 14:02" / "9 Ara 2026 14:02".
 * Printed as the clock stamped it, even when that is later than the clock says
 * now (it was ahead then, or is behind now: nothing here can tell which); no age
 * is worked out from it, so nothing negative can come of it. A stamp that is no
 * time (not a number, not after 1970, or past the last moment a date can hold,
 * where formatting would throw) prints nothing.
 */
export function fmtWhen(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0 || ms > 8.64e15) return '';
  return new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
}

/** "1 min 40 s", "2 h 5 min", "12 s". */
export function fmtDuration(seconds: number): string {
  const { h, m, s } = F.durationParts(seconds);
  if (h > 0) return t('fmt.hm', { h, m });
  if (m > 0) return t('fmt.ms', { m, s });
  return t('fmt.s', { s });
}
