// What the layout tests share (job M6-9; docs/SPEC.md, "Eyes" and "Heads-up display"): the window sizes
// of the screenshot matrix, the heads-up display staged at its fullest, the checks that no two of its
// pieces meet, and the measure of every text's size against the floors (body text 16 px, anything 12 px).

import type { Page } from '@playwright/test';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { EN } from '../../src/content/strings/en.ts';
import { PSEUDO_FILLER, milestoneLineKey, tIn, type Locale } from '../../src/i18n/index.ts';
import { HINT_TITLES_MAX } from '../../src/ui/handbookdata.ts';
import { painting } from './paint.ts';

/** The six window sizes of the screenshot matrix (docs/SPEC.md, verification layer 7). */
export const MATRIX: readonly (readonly [number, number])[] = [
  [1280, 720],
  [1280, 800],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
];

/** The display at its fullest (fullHud) shows at least this many pieces: where there is no room for them, the hint waits and the debt, the rate panel and the performance lines give way. */
export const FULLEST = 14;
/** What gives way to nothing: seen in every look at the display at its fullest, at each of the MATRIX sizes. */
export const ALWAYS_UP = ['counter', 'rail', 'wages', 'stars', 'tool', 'stat', 'pouch', 'prompt', 'fork', 'clock', 'reticle', 'piece'];

/** A fresh shift in `lang`, the clock frozen, the text size set, then `stage` run in the page (h is the hooks). */
export async function staged(page: Page, stage: string, opts: { lang?: Locale; textScale?: number; preset?: string; photos?: boolean } = {}): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${opts.preset ?? 'test'}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  if (opts.photos) await photograph(page);
  await page.evaluate(
    ({ s, l, ts }) => {
      const h = window.__hts!;
      h.freeze(true);
      h.locale(l);
      h.settings({ textScale: ts });
      h.draw();
      new Function('h', s)(h);
    },
    { s: stage, l: opts.lang ?? 'en', ts: opts.textScale ?? 100 },
  );
  await settle(page);
}

/**
 * Have the menus' photographs taken (those whose ids hold one of `some`; everything without), a frame each as the
 * clock stands still, until the page has them: in a `?test=1` page the booth waits to be asked. Each is a frame of the
 * world as well, so a small window takes them soonest. How many were asked for.
 */
export async function photograph(page: Page, some?: string[]): Promise<number> {
  const unpainted = await page.evaluate(() => (window as Window & { __noPaint?: boolean }).__noPaint === true);
  if (unpainted) await painting(page, true);
  const asked = await page.evaluate(async (some) => {
    const h = window.__hts!;
    h.freeze(true);
    const n = h.photograph(some);
    while (h.photos().left > 0) {
      h.draw();
      await new Promise((r) => setTimeout(r, 5));
    }
    return n;
  }, some);
  if (unpainted) await painting(page, false);
  return asked;
}

/** Let the page settle: a frame drawn, transitions shown where they were going. */
export async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__hts!.draw();
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });
}

// --- the longest thing each piece of the heads-up display can say -----------------------------------------

const KEYS = Object.keys(EN) as (keyof typeof EN)[];
/** Stands on both sides of a key's name in a string: put back as a key cap in the page. */
const CAP = '\u0001';
const capped = (key: string): string => CAP + key + CAP;

function longest(loc: Locale, keys: readonly string[], params: Record<string, string> = {}): string {
  let best = '';
  for (const k of keys) {
    const s = tIn(loc, k as keyof typeof EN, params);
    if (s.length > best.length) best = s;
  }
  return best;
}

const named = (re: RegExp): string[] => KEYS.filter((k) => re.test(k));

/** Values for the placeholders, the widest the game puts there: names as `loc` has them, and as many of the handbook's pages as one hint names. */
function widest(loc: Locale): Record<string, string> {
  const pages = named(/^hb\.[a-zA-Z0-9]+\.title$/).map((k) => tIn(loc, k as keyof typeof EN)).sort((a, b) => b.length - a.length);
  return {
    zone: longest(loc, named(/^zone\.[a-z]+\.name$/)),
    tool: longest(loc, named(/^tool\.[a-zA-Z0-9]+\.name$/)),
    title: pages.slice(0, HINT_TITLES_MAX).reduce((a, b) => tIn(loc, 'fmt.list', { a, b })),
    v: '$999.9K',
    m: '20',
    n: '9,999',
    money: '$999.9K',
  };
}

const HINT_KEYS = [
  ...named(/^hint\./),
  'hud.catalogFar', 'hud.creditPaid', 'hud.fanAim', 'hud.fanCooling', 'hud.fanEdge', 'hud.lunchRush', 'hud.notCertified', 'hud.pinned', 'hud.reported', 'hud.reviewAmended', 'hud.rideOn', 'hud.ringBell', 'hud.ticketBack', 'hud.ticketGone', 'hud.tweezersOnly', 'hud.waypointReached', 'hud.fanFar', 'hud.credit', 'hud.certified', 'hud.zoneDone', 'hud.zoneDoneNoBonus', 'party.open', 'party.up', 'hud.toolNotOwned',
  ...named(/^hud\.placed\./),
];
const PROMPT_KEYS = [
  ...named(/^hud\.(place|pickup)\./),
  ...named(/^ticket\.tut\.[a-z]+\.(prompt|auto)$/),
  'hud.edge', 'hud.pouring', 'hud.pouringSlow', 'hud.unloading', 'hud.pourHold', 'hud.hopperFull', 'hud.pouchFull', 'hud.pluckLast', 'hud.pluckLastSwitch', 'hud.home', 'hud.bell', 'hud.bellEnd', 'hud.openCatalog', 'hud.openClock', 'hud.zip', 'hud.find', 'hud.tube', 'hud.openTickets', 'hud.openPerks', 'hud.openLostFound', 'hud.openPlaques', 'hud.jukebox',
];

export interface HudWords {
  hint: string;
  prompt: string;
  stat: string;
  piece: string;
  fund: string;
  fork: string;
  tool: string;
  /** The pouch's label, and what it holds and can hold at the most (the Glazier's hopper, with everything bought and found). */
  pouch: string;
  held: string;
  cap: string;
  /** The plaque, the find and the milestone with the most words on their cards (indices). */
  plaque: number;
  find: number;
  milestone: number;
}

/** The index of the row whose words (name and line) are the longest in `loc`. */
function wordiest(loc: Locale, ids: readonly string[], prefix: string): number {
  let best = 0;
  let most = -1;
  ids.forEach((id, i) => {
    const n = tIn(loc, `${prefix}.${id}.name` as keyof typeof EN).length + tIn(loc, `${prefix}.${id}.line` as keyof typeof EN).length;
    if (n > most) {
      most = n;
      best = i;
    }
  });
  return best;
}

/** The sprinkles on the fullest sales slip: merged pours seldom come to more. */
const SLIP_N = 9_999_999;

/** The most the Glazier's hopper ever holds: the largest one sold, with what the finds add. */
const HOPPER = Math.round(
  FINDS.reduce((m, f) => (f.bonus?.stat === 'hopperCap' ? m * f.bonus.mult : m), Math.max(...CATALOG.filter((i) => i.stat === 'hopperCap').flatMap((i) => i.values ?? []))),
);

/** The longest words each piece can show in `loc`. */
export function hudWords(loc: Locale): HudWords {
  const item = longest(loc, named(/^cat\.[a-zA-Z0-9.]+\.name$/));
  const wide = widest(loc);
  const hopper = HOPPER.toLocaleString(loc === 'tr' ? 'tr' : 'en');
  const point = loc === 'tr' ? ',' : '.';
  return {
    // the hint line names its keys in plain words, a prompt on caps; the button that uses a tool is a gamepad's in a hint
    hint: longest(loc, HINT_KEYS, { ...wide, key: 'G', use: 'RT', name: longest(loc, named(/^party\.[a-zA-Z0-9]+\.name$/)) }),
    prompt: longest(loc, PROMPT_KEYS, { ...wide, key: capped('E'), use: capped(tIn(loc, 'key.lmb')), back: capped('E'), name: longest(loc, named(/^music\.[a-z]+$/)) }),
    stat: tIn(loc, 'hud.stat', { item, v: `13${point}6 cm` }),
    piece: longest(loc, named(/^piece\./)),
    fund: tIn(loc, 'party.next', { money: `$999${point}9K` }),
    fork: longest(loc, named(/^fork\.(none|faint|warm|warmer|hot|candy)$/)),
    tool: wide.tool!,
    pouch: longest(loc, ['hud.pouch', 'hud.hopper', 'hud.hooked']),
    held: hopper,
    cap: tIn(loc, 'hud.pouchCap', { cap: hopper }),
    plaque: wordiest(loc, ACHIEVEMENTS.map((a) => a.id), 'ach'),
    find: wordiest(loc, FINDS.map((f) => f.id), 'find'),
    milestone: MILESTONES.reduce((b, _, i) => (tIn(loc, milestoneLineKey(i)).length > tIn(loc, milestoneLineKey(b)).length ? i : b), 0),
  };
}

/** Four hours in, the shift clock and the performance lines on, a debt on the shift, every slot on the rail filled. Runs in the page. */
export const LATE = `h.fixture('4h');
  h.overlay('none');
  h.settings({ shiftClock: true, perfOverlay: true });
  h.owe(25_000_000_000);
  const ids = ${JSON.stringify(TICKETS.map((d) => d.id))};
  for (const id of ids) {
    const n = h.state().rail.length;
    if (n >= 3) break;
    try {
      h.dealTicket(id, n);
    } catch {
      // not one the rail can take now: the next
    }
  }
  h.advance(1.2, 4);
  if (document.querySelectorAll('.hud-rail .check').length !== 3) throw new Error('the rail shows ' + document.querySelectorAll('.hud-rail .check').length + ' tickets');
  if (document.querySelector('.hud-panel').classList.contains('hidden')) throw new Error('no rate panel four hours in');`;

/**
 * The heads-up display at its fullest, in the page after a stage: every piece that can be up at once is put
 * up with the longest words it can show (the hint line, the prompt, a purchase's stat, the name under the
 * reticle, the fork's gauge, the party fund's line), the plaque and find cards slide in and a pour's sales slip
 * prints through the game's own path, and every card, slip and banner is held where it rests. `banner`: a milestone's banner hangs under the
 * counter too. Runs in the page; `w` is hudWords().
 */
export async function fullHud(page: Page, w: HudWords, banner = false): Promise<void> {
  await page.evaluate(
    ({ w, banner, cap, SLIP_N }) => {
      const h = window.__hts!;
      // as the game puts them up: a plaque's card, a find's tag with stars and dollars, the hint line, a banner
      h.hudShow({ plaque: w.plaque, find: w.find, stars: 3, mc: 999_900_000, hint: w.hint, secs: 60, ...(banner ? { milestone: w.milestone } : {}) });
      // three frames: a card that crowds the column at the right is measured, and the column made room
      h.advance(0.15, 20);
      const q = <T extends HTMLElement>(s: string): T => {
        const e = document.querySelector<T>(s);
        if (!e) throw new Error('no ' + s);
        return e;
      };
      const rich = (e: HTMLElement, text: string): void => {
        e.textContent = '';
        text.split(cap).forEach((p, i) => {
          if (i % 2 === 0) {
            if (p) e.append(p);
            return;
          }
          const k = document.createElement('kbd');
          k.className = 'keycap';
          k.textContent = p;
          e.append(k);
        });
      };
      const up = (s: string, text?: string): HTMLElement => {
        const e = q(s);
        if (text !== undefined) rich(e, text);
        e.classList.remove('hidden');
        e.classList.add('show');
        return e;
      };
      // what the frame draws from the state is put up after it, with its longest words; the hint line, when it
      // is up, says the longest hint (a notice the staging raised may have taken its place)
      if (q('.hint').classList.contains('show')) rich(q('.hint'), w.hint);
      up('.hud-prompt', w.prompt);
      up('.stat-flash', w.stat);
      up('.reticle-name', w.piece);
      up('.money-fund', w.fund);
      // the tool card with the longest name (its small line at its widest is toolcard.spec.ts's) and the lane lock on
      rich(q('.tool-name'), w.tool);
      q('.tool-lane').classList.remove('hidden');
      // the pouch's tag with its longest label and the widest count, swollen as it is when full
      rich(q('.pouch-label'), w.pouch);
      q('.pouch-held').textContent = w.held;
      q('.pouch-cap').textContent = w.cap;
      q('.hud-pouch').classList.add('near', 'full');
      const fork = up('.hud-fork');
      q('.fork-word').textContent = w.fork;
      q('.fork-dial').classList.remove('hidden');
      const dist = q('.fork-dist');
      dist.classList.remove('hidden');
      dist.textContent = '88 m';
      fork.querySelectorAll('.fork-seg').forEach((s, i) => s.classList.toggle('lit', i < 3));
      // a pour paid as the column stands now, its slip over the pouch with the widest lines it can have (the most
      // sprinkles, a price under a cent to a hundredth of one, the credit's share); where the column leaves it no
      // room the money pops on the wages instead, as in the game
      h.hudShow({ sale: { n: SLIP_N, mc: SLIP_N * 1_250, credit: 'half' } });
      // and money popped on the foot of the wages with its note, as the mug's drip pays it
      h.hudShow({ drip: 999_900_000 });
      if (banner && !q('.hud-banner').classList.contains('show')) throw new Error('no banner');
    },
    { w, banner, cap: CAP, SLIP_N },
  );
  // a face first used by these words is fetched now, and until it is there they stand in a wider one
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await fitHud(page);
  // hold every animation where its piece rests: a card at the middle of its stay, a stat as it reads
  await page.evaluate(() => {
    const rest: [string, number][] = [
      ['.plaque-card', 1500],
      ['.find-card', 3000],
      ['.hud-banner', 1500],
      ['.stat-flash', 1000],
      ['.hud-slip', 250],
    ];
    for (const [s, ms] of rest)
      for (const e of document.querySelectorAll(s))
        for (const a of e.getAnimations()) {
          // held as a still: its look at that moment written on the piece, and the animation let go (a paused
          // animation is not always what a screenshot draws)
          a.pause();
          a.currentTime = ms;
          a.commitStyles();
          a.cancel();
        }
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });
}

/**
 * What the display's next frames would do with pieces put up by hand: the boxes it watches are read again (that comes
 * with a frame of the browser), and the column at the right makes room for what stands under it now.
 */
export async function fitHud(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    await frame();
    window.__hts!.hudShow({ fit: true });
    await frame();
  });
}

/** The pieces of the heads-up display, by name: no two may meet. */
export const PIECES: Record<string, string> = {
  counter: '.hud-counter',
  compass: '.hud-compass',
  hint: '.hint',
  banner: '.hud-banner',
  rail: '.hud-rail',
  wages: '.hud-money',
  stars: '.hud-stars',
  panel: '.hud-panel',
  plaque: '.plaque-card',
  find: '.find-card',
  tool: '.hud-tool',
  stat: '.stat-flash',
  perf: '.hud-perf',
  pouch: '.hud-pouch',
  prompt: '.hud-prompt',
  fork: '.hud-fork',
  clock: '.hud-clock',
  reticle: '.reticle',
  piece: '.reticle-name',
  debt: '.money-debt',
  slip: '.hud-slip',
  pop: '.money-pop',
};

/**
 * What a piece may lie over by design. The money that pops (a tip, the drip, a find's dollars) is a two-second notice
 * on the foot of the wages' own plate, where the rate stands, which steps aside meanwhile; it covers nothing else,
 * and never what the plate says above it (WAGES_WORDS; job M7-19: it lay over the head of a plaque's card before).
 */
const PASSING: Record<string, readonly string[]> = { pop: ['wages'] };
/** The words on the wages' plate that stay in sight whatever pops on it. */
const WAGES_WORDS = ['.money-label', '.money-value'];

/** The single readouts the counter must be larger than (the rail and the panel are lists of small lines). */
const READOUTS = ['wages', 'stars', 'pouch', 'tool', 'clock'];
/** What may cover the middle of the view: the reticle and the name under it. */
const AT_CENTRE = ['reticle', 'piece'];

export interface HudLook {
  /** The pieces seen, with their boxes (CSS px). */
  boxes: Record<string, [number, number, number, number]>;
  problems: string[];
}

/**
 * The heads-up display's layout as it stands: pieces that meet (a gap under 2 px counts), pieces past the
 * window's edge, anything over the middle of the view (a box 8 rem wide from 2 rem over the window's centre to
 * 3 rem under it: the reticle, the name under it and a margin) but the
 * reticle and its name, and whether the counter is the largest thing on it (its figures the largest text,
 * its plate larger than any single readout).
 */
export function hudLook(page: Page): Promise<HudLook> {
  return page.evaluate(
    ({ pieces, readouts, atCentre, passing, wagesWords }) => {
      const out: string[] = [];
      const boxes: Record<string, [number, number, number, number]> = {};
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      for (const [name, sel] of Object.entries(pieces)) {
        const e = document.querySelector<HTMLElement>(sel);
        if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.hidden')) continue;
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        boxes[name] = [r.left, r.top, r.right, r.bottom];
        if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5) out.push(`${name} past the window's edge: ${[r.left, r.top, r.right, r.bottom].map(Math.round).join(',')}`);
      }
      const names = Object.keys(boxes);
      const meet = (a: number[], b: number[], gap: number): boolean => a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap;
      for (let i = 0; i < names.length; i++)
        for (let j = i + 1; j < names.length; j++) {
          const a = names[i];
          const b = names[j];
          // the reticle's name hangs just under it, by design
          if ((a === 'reticle' && b === 'piece') || (a === 'piece' && b === 'reticle')) continue;
          if (passing[a]?.includes(b) || passing[b]?.includes(a)) continue;
          if (meet(boxes[a], boxes[b], 2)) out.push(`${a} meets ${b}`);
        }
      // the money that pops stands clear of the words it shares a plate with
      if (boxes.pop)
        for (const sel of wagesWords) {
          const words = document.createRange();
          words.selectNodeContents(document.querySelector(sel)!);
          const r = words.getBoundingClientRect();
          if (r.width > 0 && meet(boxes.pop, [r.left, r.top, r.right, r.bottom], 0)) out.push(`pop over ${sel}`);
        }
      const centre = [vw / 2 - 4 * rem, vh / 2 - 2 * rem, vw / 2 + 4 * rem, vh / 2 + 3 * rem];
      for (const n of names) if (!atCentre.includes(n) && meet(boxes[n], centre, 0)) out.push(`${n} over the middle of the view`);
      // the counter: the largest figures, and the largest plate of any single readout
      const counter = boxes.counter;
      if (!counter) out.push('no counter');
      else {
        const area = (b: number[]): number => (b[2] - b[0]) * (b[3] - b[1]);
        for (const n of readouts) if (boxes[n] && area(boxes[n]) >= area(counter)) out.push(`${n} is as large as the counter (${Math.round(area(boxes[n]))} against ${Math.round(area(counter))} px²)`);
        const digits = parseFloat(getComputedStyle(document.querySelector('.hud-counter .wheels')!).fontSize);
        for (const e of document.querySelectorAll<HTMLElement>('.hud *')) {
          if (e.closest('.hud-counter') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          const own = [...e.childNodes].some((x) => x.nodeType === Node.TEXT_NODE && (x.textContent ?? '').trim() !== '');
          if (own && parseFloat(getComputedStyle(e).fontSize) >= digits) out.push(`${e.className} text as large as the counter's figures`);
        }
      }
      return { boxes, problems: out };
    },
    { pieces: PIECES, readouts: READOUTS, atCentre: AT_CENTRE, passing: PASSING, wagesWords: WAGES_WORDS },
  );
}

// --- text sizes ---------------------------------------------------------------------------------------------

/**
 * Body text (D347): running text that is read rather than glanced at. Descriptions, flavour lines, rules,
 * notes, help lines, the handbook's pages, the receipts' notes and flavour, the hint line, the prompt, the
 * notices, and the lines on the plaque, find and milestone cards. Any text of eight words or more (a word has
 * a letter in it: numbers and marks are not words) counts as body text, whatever its kind. Not body text: names, headings, labels, numbers and values, table cells, key
 * caps, tabs and buttons, the short typed lines of an order ticket and the lists of them.
 */
export const BODY_TEXT = [
  // the heads-up display
  '.hint',
  '.hud-prompt',
  '.picture-note',
  '.banner-line',
  '.plaque-line',
  '.find-line',
  // every screen
  '.menu-help',
  '.cat-desc',
  '.cat-flavour',
  '.cat-needs-text',
  '.map-note',
  '.map-flavour',
  '.map-status',
  '.tickets-sub',
  '.tickets-rule',
  '.card-note',
  '.lf-sub',
  '.lf-line',
  '.lf-where',
  '.plq-sub',
  '.plq-how',
  '.plq-line',
  '.perks-sub',
  '.perks-earned',
  '.perk-rule',
  '.perk-flavour',
  '.clock-suggestion',
  '.hb-sub',
  '.hb-line',
  '.hb-rule',
  '.receipt-flavour',
  '.receipt-note',
  '.receipt-quote',
  '.credit-note',
  '.overlay-sub',
  // the title's word on the picture, and the page without WebGL 2 (job M7-1)
  '.title-picture',
  // the trial shift: its line on the title, and its card
  '.title-trial',
  '.trial-sub',
  '.trial-kept',
  '.trial-on',
  '.trial-said',
];
/** Words that make any text body text. */
export const BODY_WORDS = 8;

/**
 * Text under `root` that is too small: body text under 16 px, anything under 12 px, both times the text size
 * (`textScale`, %: at 150% body text is 24 px, nothing is shrunk to fit). Only text that can be seen counts; a
 * key cap inside a sentence is a key cap. `seen` counts the texts looked at, `body` the body texts among them.
 * `pseudo`: the page is in the pseudo-locale, whose padding words do not make a label body text.
 */
export function smallText(page: Page, root: string, textScale = 100, pseudo = false): Promise<{ problems: string[]; seen: number; body: number }> {
  return page.evaluate(
    ({ root, body, words, s, filler }) => {
      const out: string[] = [];
      // in the pseudo-locale (`pseudo`) its padding words are no words of the string: a label stays a label in it (job M6-15)
      const pad = new RegExp(filler ?? '(?!)', 'u');
      let seen = 0;
      let bodies = 0;
      for (const r of document.querySelectorAll<HTMLElement>(root))
        for (const e of [r, ...r.querySelectorAll<HTMLElement>('*')]) {
          if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.hidden, .sr-only')) continue;
          const own = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').join('').trim();
          if (!own) continue;
          const b = e.getBoundingClientRect();
          if (b.width === 0 || b.height === 0) continue;
          seen++;
          const px = parseFloat(getComputedStyle(e).fontSize);
          const label = `${typeof e.className === 'string' && e.className ? e.className : e.tagName} "${own.slice(0, 40)}"`;
          const isBody = !e.closest('.keycap') && (body.some((x) => e.closest(x) !== null) || own.split(/\s+/).filter((x) => /\p{L}/u.test(x) && !pad.test(x)).length >= words);
          if (isBody) bodies++;
          if (isBody && px < 16 * s - 0.01) out.push(`body text at ${px} px: ${label}`);
          else if (px < 12 * s - 0.01) out.push(`text at ${px} px: ${label}`);
        }
      return { problems: out, seen, body: bodies };
    },
    { root, body: BODY_TEXT, words: BODY_WORDS, s: textScale / 100, filler: pseudo ? PSEUDO_FILLER.source : null },
  );
}

// --- every screen ---------------------------------------------------------------------------------------------

/**
 * Two hours in, a ticket waiting, the tweezers in hand, at the Pass: where every screen can be opened. Runs in the
 * page. The half second is the hand's: the clock is frozen, and the hand changes its tool over the frames drawn.
 */
export const AT_THE_PASS = `h.fixture('2h', undefined, { ticket: true });
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not take the tweezers in hand');
  h.teleport(0, 0.6 / 57);
  h.overlay('none');
  h.advance(0.5, 4);`;

/**
 * The screens over the game, in the order they are opened at the Pass: name (as the hooks open it), and the
 * selector of what it shows. The away receipt and the ending's receipt come last: they are opened as the game
 * opens them (an absence; the ending's screen).
 */
export const SCREENS: readonly (readonly [string, string])[] = [
  ['catalog', '.screen.catalog'],
  ['map', '.screen.map'],
  ['tickets', '.screen.tickets'],
  ['lostfound', '.screen.lostfound'],
  ['plaques', '.screen.plaques'],
  ['perks', '.screen.perks'],
  ['clock', '.screen.timeclock'],
  ['handbook', '.screen.handbook'],
];

/** Open screen `name` at the Pass (after AT_THE_PASS), the frame drawn and transitions finished. */
export async function openScreen(page: Page, name: string): Promise<void> {
  await page.evaluate((n) => {
    const h = window.__hts!;
    h.screen(null);
    h.screen(n as Parameters<typeof h.screen>[0]);
    h.advance(0.5, 4);
    if (h.openScreen() !== n) throw new Error(`${n} did not open: ${h.openScreen()}`);
  }, name);
  await settle(page);
}

/**
 * The away receipt: the game closed for twenty hours. Any card is taken down first: a screen opened over the break
 * card (settings, the handbook) closes back to it, and on a break the shift stands still, so the absence would wait.
 */
export async function openAway(page: Page): Promise<void> {
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen(null);
    h.overlay('none');
    h.command({ t: 'away', ticks: 20 * 3600 });
    h.advance(0.5, 4);
    if (h.openScreen() !== 'away') throw new Error(`no away receipt: ${h.openScreen()}`);
  });
  await settle(page);
}

/** The ending's receipt, as its screen shows it. */
export async function openEnding(page: Page): Promise<void> {
  await openScreen(page, 'ending');
}

/** The title screen, and its settings on tab `tab` (0 or 1) when given. */
export async function openTitle(page: Page, textScale = 100, tab?: number): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate((ts) => window.__hts!.settings({ textScale: ts }), textScale);
  await page.waitForTimeout(300);
  if (tab !== undefined) {
    await page.click('.title-btn.settings');
    await page.waitForTimeout(200);
    await page.locator('.screen.settings .menu-tab').nth(tab).click();
  }
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });
}

/**
 * What a screen shows can all be reached: every list or page in it that scrolls stands inside the window,
 * shows at least three lines of its text (4.5 rem), and when scrolled to its end shows its last line.
 * Returns the problems, and how many of its parts scroll. Leaves each scrolled back to the top.
 */
export function reach(page: Page, root: string): Promise<{ problems: string[]; scrolling: number }> {
  return page.evaluate((root) => {
    const out: string[] = [];
    let scrolling = 0;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const r = document.querySelector<HTMLElement>(root);
    if (!r) return { problems: [`no ${root}`], scrolling };
    for (const e of [r, ...r.querySelectorAll<HTMLElement>('*')]) {
      const cs = getComputedStyle(e);
      if (!/(auto|scroll)/.test(cs.overflowY) || e.scrollHeight <= e.clientHeight + 2) continue;
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      scrolling++;
      const name = typeof e.className === 'string' ? e.className : e.tagName;
      const b = e.getBoundingClientRect();
      if (b.left < -1 || b.top < -1 || b.right > vw + 1 || b.bottom > vh + 1) out.push(`${name}: scrolls, but stands past the window's edge`);
      if (e.clientHeight < 4.5 * rem) out.push(`${name}: shows only ${Math.round(e.clientHeight)} px of its text`);
      e.scrollTop = e.scrollHeight;
      const texts = [...e.querySelectorAll<HTMLElement>('*')].filter(
        (x) => x.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && [...x.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''),
      );
      const last = texts.reduce<HTMLElement | null>((a, x) => (!a || x.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? x : a), null);
      if (last) {
        const lb = last.getBoundingClientRect();
        const eb = e.getBoundingClientRect();
        if (lb.bottom > eb.bottom + 1 || lb.bottom > vh + 1) out.push(`${name}: its last line cannot be scrolled into view`);
      }
      e.scrollTop = 0;
    }
    return { problems: out, scrolling };
  }, root);
}

/**
 * The focus is where the player can see it (job M6-15): the control that has the focus, if the interface holds one,
 * stands whole inside the window and inside every part around it that clips or scrolls (1 px of slack). Taken with
 * the gamepad in use, where the focus is the only pointer the player has; the read-on state, where the pad has
 * scrolled a list past its last control to read what follows (D379), is not a resting state of a screen, and A there
 * brings the focus back into view before it presses anything (src/ui/focusnav.ts pressFocused).
 */
export function focusInView(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const e = document.activeElement as HTMLElement | null;
    const root = document.getElementById('ui');
    if (!e || !root || e === document.body || !root.contains(e)) return [];
    const r = e.getBoundingClientRect();
    const box = [r.left, r.top, r.right, r.bottom];
    const clips: number[][] = [[0, 0, window.innerWidth, window.innerHeight]];
    for (let a = e.parentElement; a && a !== root; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = a.getBoundingClientRect();
      clips.push([b.left, b.top, b.right, b.bottom]);
    }
    const out = clips.some((c) => box[0] < c[0] - 1 || box[1] < c[1] - 1 || box[2] > c[2] + 1 || box[3] > c[3] + 1);
    return out ? [`the focus is out of view: ${e.className || e.tagName} "${(e.textContent ?? '').trim().slice(0, 30)}" at ${box.map(Math.round).join(',')}`] : [];
  });
}
