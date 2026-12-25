// What the Employee Handbook shows (content/handbook.ts): which pages are issued
// for the shift as it stands, which of them are new to the player, the index
// with each run of pages not yet issued folded into one line, every page's
// lines with the numbers their tables set filled in (so retuning cannot leave
// a page behind), and the controls page's rows, read from the bindings as they
// stand. A page is issued from the state alone, and nothing that issues one
// can be undone, so a page once issued stays issued. It only reads the
// simulation.

import { CONTROL_ROWS, HANDBOOK, type ControlRow, type HandbookPage, type PageOpens } from '../content/handbook.ts';
import { MOMENTS } from '../content/moments.ts';
import { TOOL_TUNING } from '../content/tools.ts';
import { WORLD_GEN, ZONES } from '../content/zones.ts';
import { fmtInt, fmtMoney, fmtMoneyExact, hbControlKey, hbLineKey, hbTitleKey, t, zoneNameKey, type Params, type StrKey } from '../i18n/index.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { starsEarned } from '../sim/stars.ts';
import { FIND_BURIED, type Sim } from '../sim/state.ts';
import { codeMark, keyMark } from './dom.ts';
import { fmtStat } from './values.ts';

/** The photograph beside each page (render/photoshots.ts has them by these ids); the controls page has its table instead. */
export const PAGE_PHOTO: Readonly<Record<string, string>> = {
  job: 'tweezers.snap',
  contract: 'paper.raise',
  locker: 'page.locker',
  tickets: 'page.tickets',
  tiles: 'paper.tileBonus',
  zones: 'paper.cert',
  map: 'crew.planner',
  clock: 'page.clock',
  stars: 'page.stars',
  brush: 'brush.unlock',
  fly: 'page.fly',
  inlets: 'legs.permits',
  finds: 'page.finds',
  ants: 'crew.ants',
  away: 'page.away',
  mug: 'page.mug',
  scraper: 'scraper.unlock',
  pager: 'legs.pager',
  fork: 'fork.unlock',
  tubes: 'legs.tubePass',
  rush: 'page.rush',
  candy: 'page.candy',
  hookup: 'carry.hookup',
  vac: 'vac.unlock',
  bots: 'crew.bots',
  zipline: 'legs.zipline',
  posts: 'crew.posts',
  glazier: 'ride.unlock',
  flies: 'crew.flies',
  fan: 'fan.unlock',
};

const PASTED = new Set(Object.values(PAGE_PHOTO));
/** Whether a photograph is pasted into one of the pages, where it is larger than on any card of the Supply Locker. */
export const inHandbook = (photo: string): boolean => PASTED.has(photo);

const MOMENT_INDEX = new Map(MOMENTS.map((m, i) => [m.id, i]));
const FLY_TIP_SECS = MOMENTS[MOMENT_INDEX.get('housefly')!].params.tipSecs;

function opens(sim: Sim, o: PageOpens): boolean {
  const s = sim.s;
  if ('always' in o) return true;
  if ('stat' in o) return sim.d[o.stat] >= 1;
  if ('cert' in o) return s.zoneCert[o.cert] === 1;
  if ('star' in o) return starsEarned(s) >= 1;
  if ('find' in o) {
    for (let k = 0; k < s.finds.length; k++) if (s.finds[k] !== FIND_BURIED) return true;
    return false;
  }
  return s.momentN[MOMENT_INDEX.get(o.moment)!] >= 1;
}

/** Is the page issued for the shift as it stands? Any one of its conditions is enough. */
export function pageIssued(sim: Sim, page: HandbookPage): boolean {
  for (const o of page.opens) if (opens(sim, o)) return true;
  return false;
}

/** Which pages are issued, in HANDBOOK order. */
export function issuedPages(sim: Sim): boolean[] {
  return HANDBOOK.map((p) => pageIssued(sim, p));
}

/** Issued from the start of every shift: such a page is never marked new. */
export function fromStart(page: HandbookPage): boolean {
  return page.opens.some((o) => 'always' in o);
}

/** Per page: issued from the start (fromStart), worked out once. */
export const FROM_START: readonly boolean[] = HANDBOOK.map(fromStart);

/** Pages issued since the start of the shift that the player has not opened yet (HANDBOOK indices). */
export function unreadPages(issued: readonly boolean[], read: ReadonlySet<string>): number[] {
  const out: number[] = [];
  for (let i = 0; i < HANDBOOK.length; i++) if (issued[i] && !FROM_START[i] && !read.has(HANDBOOK[i].id)) out.push(i);
  return out;
}

/** A page's number as printed: its place in the handbook, counted from 1. */
export const pageNumber = (page: number): number => page + 1;

export type IndexEntry =
  | { kind: 'page'; page: number; label: string; title: string; unread: boolean }
  | { kind: 'gap'; from: number; to: number; text: string };

/** The index: each issued page by number and title, and each run of pages not yet issued as one line. */
export function indexView(issued: readonly boolean[], read: ReadonlySet<string>): IndexEntry[] {
  const unread = new Set(unreadPages(issued, read));
  const out: IndexEntry[] = [];
  for (let i = 0; i < HANDBOOK.length; i++) {
    if (issued[i]) {
      out.push({ kind: 'page', page: i, label: fmtInt(pageNumber(i)), title: t(hbTitleKey(i)), unread: unread.has(i) });
      continue;
    }
    let j = i;
    while (j + 1 < HANDBOOK.length && !issued[j + 1]) j++;
    const text = j === i ? t('hb.unissued.one', { n: fmtInt(pageNumber(i)) }) : t('hb.unissued.many', { a: fmtInt(pageNumber(i)), b: fmtInt(pageNumber(j)) });
    out.push({ kind: 'gap', from: i, to: j, text });
    i = j;
  }
  return out;
}

/** What the lines need from outside the rules: the keys as bound on the device in use, and a setting. */
export interface PageKeys {
  /** The label of an action's binding on the device in use ("E", "RT"). */
  glyph(action: string): string;
  /** The same, marked for fillRich() as the cap of its device (dom.ts actionMark); a keyboard cap of glyph() without it. */
  mark?(action: string): string;
  /** Pouring starts by itself at an inlet (the setting). */
  autoPour: boolean;
}

/** The values page lines are filled in with: numbers from the tables and the shift, keys as bound now. */
export function pageParams(sim: Sim, keys: PageKeys): Params {
  const k = (a: string): string => (keys.mark ? keys.mark(a) : keyMark(keys.glyph(a)));
  return {
    total: fmtInt(TOTAL_SPRINKLES),
    // the contract: the first zone's rate, and the whole donut at that rate, written out in full
    rate: fmtMoney(ZONES[0].valueMc),
    sum: fmtMoneyExact(TOTAL_SPRINKLES * ZONES[0].valueMc),
    sweep: fmtStat('sweepShare', sim.d.sweepShare),
    zones: fmtInt(ZONES.length),
    candyZone: t(zoneNameKey(WORLD_GEN.candyFirstZone)),
    away: fmtStat('awayMinutes', sim.d.awayMinutes),
    flyTip: t('unit.sec', { v: fmtInt(FLY_TIP_SECS) }),
    gustReach: fmtInt(TOOL_TUNING.gustReach),
    swap: t(sim.d.ticketSwapFree >= 1 ? 'hb.swap.free' : 'hb.swap.wait'),
    pour: keys.autoPour ? t('hb.pour.auto') : t('hb.pour.hold', { interact: k('interact') }),
    use: k('use'),
    interact: k('interact'),
    fork: k('fork'),
    gust: k('gust'),
    catalog: k('catalog'),
    map: k('map'),
    tickets: k('tickets'),
    laneLock: k('laneLock'),
    pause: k('pause'),
  };
}

export interface PageText {
  title: string;
  /** "Page 3" */
  number: string;
  /** Plain lines, key labels marked for fillRich(). */
  lines: string[];
  /** The page's closing rule, set apart; null on a page without one. */
  rule: string | null;
}

/** A page's title and lines, filled in. */
export function pageText(sim: Sim, page: number, keys: PageKeys): PageText {
  const p = HANDBOOK[page];
  const params = pageParams(sim, keys);
  const lines: string[] = [];
  for (let l = 1; l <= p.lines; l++) lines.push(t(hbLineKey(page, l), params));
  const rule = p.rule ? lines.pop()! : null;
  return { title: t(hbTitleKey(page)), number: t('hb.page', { n: fmtInt(pageNumber(page)) }), lines, rule };
}

// --- the controls page ---------------------------------------------------------------

export interface ControlLine {
  id: string;
  label: string;
  /** What it is bound to, key labels marked for fillRich(), or plain words (a stick, the mouse, a dash). */
  kbm: string;
  pad: string;
}

const STICKS: { key: 'hb.ctl.lstick' | 'hb.ctl.rstick'; codes: string[] }[] = [
  { key: 'hb.ctl.lstick', codes: ['pad:a0-', 'pad:a0+', 'pad:a1-', 'pad:a1+'] },
  { key: 'hb.ctl.rstick', codes: ['pad:a2-', 'pad:a2+', 'pad:a3-', 'pad:a3+'] },
];

function onDevice(code: string, pad: boolean): boolean {
  return code.startsWith('pad:') === pad;
}

/** One device's side of a row: its codes as key labels, or null when nothing is bound there. */
function bound(row: ControlRow, bindings: Readonly<Record<string, readonly string[]>>, pad: boolean, label: (code: string) => string): string | null {
  const per = row.actions.map((a) => (bindings[a] ?? []).filter((c) => onDevice(c, pad)));
  if (per.every((list) => list.length === 0)) return null;
  if (row.show === 'each') {
    return per
      .filter((list) => list.length > 0)
      .map((list) => list.map((c) => codeMark(c, label(c))).join(' '))
      .join(' / ');
  }
  // a stick's four directions, one each: the stick by name
  if (pad && per.every((list) => list.length === 1)) {
    const codes = per.map((list) => list[0]).sort().join();
    for (const st of STICKS) if ([...st.codes].sort().join() === codes) return t(st.key);
  }
  // read across, position by position: the first key of each, then the second of each
  const groups: string[] = [];
  const most = Math.max(...per.map((list) => list.length));
  for (let k = 0; k < most; k++) {
    if (per.some((list) => list.length <= k)) continue;
    groups.push(per.map((list) => codeMark(list[k], label(list[k]))).join(' '));
  }
  // bound unevenly (a rebinding gave one direction a second key): every key, in action order
  if (groups.length === 0) return per.map((list) => list.map((c) => codeMark(c, label(c))).join(' ')).join(' / ');
  return groups.join(' / ');
}

/** The controls page's rows from the bindings as they stand; a row for something not yet owned waits. */
export function controlLines(sim: Sim, bindings: Readonly<Record<string, readonly string[]>>, label: (code: string) => string): ControlLine[] {
  const out: ControlLine[] = [];
  CONTROL_ROWS.forEach((row, i) => {
    if (row.stat && sim.d[row.stat] < 1) return;
    const kbm = bound(row, bindings, false, label);
    const pad = bound(row, bindings, true, label);
    out.push({
      id: row.id,
      label: t(hbControlKey(i)),
      kbm: kbm ?? t(row.mouse ? 'hb.ctl.mouse' : 'hb.ctl.none'),
      pad: pad ?? t('hb.ctl.none'),
    });
  });
  return out;
}

/**
 * The most pages a hint names; more are counted instead, so the hint stays short: with three of the longest titles it
 * reached the reticle in a 1280 x 720 window at 150% text (D557).
 */
export const HINT_TITLES_MAX = 2;

/**
 * The hint for pages just issued (HANDBOOK indices, at least one): their titles (or, past
 * HINT_TITLES_MAX, how many), and where to read them: the handbook's key, or on a gamepad (no
 * button is free for it) the break card's.
 */
export function issuedHint(pages: readonly number[], pad: boolean): { key: StrKey; title: string; n: number } {
  const n = pages.length;
  if (n > HINT_TITLES_MAX) return { key: pad ? 'hint.hbManyPad' : 'hint.hbMany', title: '', n };
  // a list in the table's own separator, "{a}, {b}", folded from the left
  const title = pages.map((i) => t(hbTitleKey(i))).reduce((a, b) => t('fmt.list', { a, b }));
  const key: StrKey = n > 1 ? (pad ? 'hint.hbPagesPad' : 'hint.hbPages') : pad ? 'hint.hbPagePad' : 'hint.hbPage';
  return { key, title, n };
}

/** A key that changes whenever what the handbook would show for this shift changes (pages issued, stats in its lines). */
export function handbookKeyOf(sim: Sim): string {
  let bits = '';
  for (const p of HANDBOOK) bits += pageIssued(sim, p) ? '1' : '0';
  const d = sim.d;
  return `${bits}|${d.sweepShare}|${d.awayMinutes}|${d.ticketSwapFree}|${d.forkUnlocked}`;
}
