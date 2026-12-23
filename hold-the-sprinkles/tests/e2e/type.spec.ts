// The type of the brief (docs/SPEC.md, "Type": three bundled roles, "Do not fall back to system fonts"; D266, D267).
// Every text the page shows is in one of the three bundled faces, from the page's first frame on; and digits
// that change while the player looks at them (the counters) are figures of one width.
//
// A script put in before the page's own watches every frame from the first: no text shows while a bundled face
// is still loading. Then, on the title screen (in English and in Turkish), the heads-up display and the
// menus, for every text on screen: its computed family is a bundled one, document.fonts.check says that face
// is in for that very text, and the browser itself (DevTools' platform fonts for the element) says every glyph
// of it was drawn in a bundled face, not in a system face that stood in for a glyph the face lacks. Between
// two looks at the heads-up display and at the catalog, every text whose figures changed and nothing else is
// in tabular figures (IBM Plex Mono's are tabular as they stand: tests/content/type.test.ts).
//
// Canvas text (the signs, the map) is not in the page's tree: its fonts are the table's own stacks
// (tests/content/type.test.ts) and are drawn once the faces are in (src/ui/fonts.ts).

import type { Page } from '@playwright/test';
import { TYPE } from '../../src/content/type.ts';
import { FONT_WAIT_MS } from '../../src/ui/fonts.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): what is measured is the page's text.
test.use({ paint: 'looked at' });

const FAMILIES = Object.values(TYPE).map((f) => f.family);
const MONO = TYPE.mono.family;
/** The @font-face rules: each weight of each face in a Latin file and a Latin Extended file (tests/content/type.test.ts). */
const FACES = Object.values(TYPE).reduce((n, f) => n + 2 * (f.weights.length + (f.italics?.length ?? 0)), 0);

/** One text on screen: the element that holds it, its own text and its computed type. */
interface Seen {
  /** A mark the probe leaves on the element (data-type-id), the same at every look. */
  id: string;
  cls: string;
  text: string;
  /** The first family of the computed list, unquoted: the face the element asks for. */
  family: string;
  weight: string;
  style: string;
  size: string;
  /** Computed font-variant-numeric. */
  numeric: string;
  /** document.fonts.check for the element's own font and text: the face is in for every letter of it. */
  inFace: boolean;
  /** For an italic text: a loaded italic FontFace of its family and weight is there, so the browser does not slant the upright face (true for upright text). */
  realItalic: boolean;
}

/** The first text that showed on the page, and how many of the bundled faces were in when it did. */
interface FirstText {
  text: string | null;
  /** When (ms from the start of the page); -1 while no text has shown. */
  at: number;
  /** Bundled faces in (loaded) at that frame. */
  loaded: number;
  /** When every bundled face was in (ms from the start of the page); -1 while one is not. */
  allIn: number;
}

type ProbeWindow = Window & { __type?: { first: FirstText; texts(): Seen[] } };

/**
 * Put in before the page's own scripts: window.__type, with the first text the page showed (watched at every
 * frame, before it is drawn and again after, until every bundled face is in or a text has shown) and a look at
 * every text on screen. Text for screen readers only (.sr-only) and <noscript> are not drawn and not looked at.
 */
function typeProbe(arg: { families: string[]; faces: number }): void {
  const families = new Set(arg.families);
  const unquote = (s: string): string => s.trim().replace(/^["']|["']$/g, '');
  let next = 0;
  /** Each element with text of its own on screen, with that text. */
  const shown = (): [HTMLElement, string][] => {
    const out = new Map<HTMLElement, string>();
    if (!document.body) return [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!text || !el || el.closest('noscript, .sr-only')) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const before = out.get(el);
      out.set(el, before === undefined ? text : `${before} ${text}`);
    }
    return [...out];
  };
  const loaded = (): number => {
    let n = 0;
    document.fonts.forEach((f) => {
      if (families.has(unquote(f.family)) && f.status === 'loaded') n++;
    });
    return n;
  };
  const first: FirstText = { text: null, at: -1, loaded: 0, allIn: -1 };
  /** True once there is nothing more to watch: every face in, or a text on screen. */
  const look = (): boolean => {
    const n = loaded();
    if (n >= arg.faces) {
      first.allIn = performance.now();
      return true;
    }
    const s = shown();
    if (s.length === 0) return false;
    first.text = s[0][1];
    first.at = performance.now();
    first.loaded = n;
    return true;
  };
  // before each frame is drawn, and once more after it (a text put in by another frame callback)
  const frame = (): void => {
    if (look()) return;
    setTimeout(() => {
      if (!look()) requestAnimationFrame(frame);
    }, 0);
  };
  requestAnimationFrame(frame);
  const texts = (): Seen[] =>
    shown().map(([el, text]) => {
      if (!el.dataset.typeId) el.dataset.typeId = String(++next);
      const cs = getComputedStyle(el);
      const family = unquote(cs.fontFamily.split(',')[0]);
      return {
        id: el.dataset.typeId,
        cls: typeof el.className === 'string' && el.className ? el.className : el.tagName.toLowerCase(),
        text,
        family,
        weight: cs.fontWeight,
        style: cs.fontStyle,
        size: cs.fontSize,
        numeric: cs.fontVariantNumeric,
        realItalic:
          cs.fontStyle !== 'italic' ||
          [...document.fonts].some((f) => unquote(f.family) === family && f.style === 'italic' && f.weight === cs.fontWeight && f.status === 'loaded'),
        inFace: document.fonts.check(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} "${family}"`, text),
      };
    });
  (window as ProbeWindow).__type = { first, texts };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(typeProbe, { families: FAMILIES, faces: FACES });
});

/** A font DevTools says a text was drawn in. */
interface Drawn {
  familyName: string;
  isCustomFont: boolean;
  glyphCount: number;
}

/**
 * Every text on screen: the face it asks for is a bundled one and in, and every glyph of it was drawn in a
 * bundled face (DevTools' platform fonts: a system face standing in for a missing glyph shows there); and no
 * tooltip anywhere. Returns the texts, for a later look at their figures.
 */
async function inBundledFaces(page: Page, where: string): Promise<Seen[]> {
  const seen = await page.evaluate(() => (window as ProbeWindow).__type!.texts());
  expect(seen.length, `${where}: texts on screen`).toBeGreaterThan(3);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const wrong: string[] = [];
  const used = new Map<string, number>();
  for (const s of seen) {
    const what = `${s.cls} "${s.text.slice(0, 40)}"`;
    if (!FAMILIES.includes(s.family)) wrong.push(`${what}: asks for ${s.family}`);
    if (!s.realItalic) wrong.push(`${what}: italic ${s.weight} ${s.family} has no bundled italic face (a faux italic)`);
    if (!s.inFace) wrong.push(`${what}: ${s.style} ${s.weight} ${s.family} is not in for its text`);
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-type-id="${s.id}"]` });
    const fonts = nodeId ? ((await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts as Drawn[]) : [];
    if (fonts.length === 0) wrong.push(`${what}: drawn in no font DevTools knows`);
    for (const f of fonts) {
      used.set(f.familyName, (used.get(f.familyName) ?? 0) + f.glyphCount);
      if (!f.isCustomFont || !FAMILIES.some((family) => f.familyName.startsWith(family))) wrong.push(`${what}: ${f.glyphCount} glyphs drawn in ${f.familyName}`);
    }
  }
  await cdp.detach();
  const faces = [...used].map(([name, n]) => `${name} ${n}`).join(', ');
  console.log(`${where}: ${seen.length} texts, glyphs by face: ${faces}`);
  expect(wrong, `${where}: text not in a bundled face`).toEqual([]);
  // nor a tooltip, which the browser draws in the system's own face
  const tips = await page.evaluate(() => [...document.querySelectorAll('body [title], body svg title')].map((e) => `${e.getAttribute('class') ?? e.tagName}: ${e.getAttribute('title') ?? e.textContent}`));
  expect(tips, `${where}: tooltips`).toEqual([]);
  return seen;
}

/** The shape of a text with every number in it masked: "$1,234.50 a minute" and "$999.00 a minute" are alike. */
const shape = (text: string): string => text.replace(/\d[\d.,]*/g, '#');

/** A text that changed between two looks in its numbers alone: a counter. */
interface Counter {
  was: string;
  now: Seen;
}

/** The texts that changed between two looks in their numbers alone. */
function counters(a: Seen[], b: Seen[]): Counter[] {
  const before = new Map(a.map((s) => [s.id, s.text]));
  const out: Counter[] = [];
  for (const s of b) {
    const was = before.get(s.id);
    if (was !== undefined && was !== s.text && /\d/.test(was) && /\d/.test(s.text) && shape(was) === shape(s.text)) out.push({ was, now: s });
  }
  return out;
}

/** Counters keep their width as they change: each in tabular figures, or in the monospace (tabular as it stands). */
function tabular(where: string, found: Counter[]): void {
  for (const { was, now } of found) console.log(`${where}: counter ${now.cls} "${was}" -> "${now.text}" (${now.family}, ${now.numeric})`);
  const proportional = found.filter(({ now }) => now.family !== MONO && !now.numeric.split(' ').includes('tabular-nums'));
  expect(
    proportional.map(({ now }) => `${now.cls} "${now.text}" (${now.family}, ${now.numeric})`),
    `${where}: counters in figures of more than one width`,
  ).toEqual([]);
}

const has = (found: Counter[], cls: string): boolean => found.some(({ now }) => now.cls.split(' ').includes(cls));

const look = (page: Page): Promise<Seen[]> => page.evaluate(() => (window as ProbeWindow).__type!.texts());

/** No text before every bundled face was in. */
async function noEarlyText(page: Page): Promise<void> {
  const first = await page.evaluate(() => (window as ProbeWindow).__type!.first);
  console.log(`faces all in at ${first.allIn.toFixed(0)} ms; first text before them: ${first.text === null ? 'none' : `"${first.text}" at ${first.at.toFixed(0)} ms`}`);
  expect(first.text, `a text showed with ${first.loaded} of the ${FACES} bundled faces in`).toBeNull();
  expect(first.allIn).toBeGreaterThan(0);
}

// Frames are drawn in software here, about a second each: the steps below tick the game as long as they need
// and draw only their last frame (drawEvery).
for (const lang of ['en', 'tr'] as const) {
  test(`shows no text before its faces, and the title (${lang}) only in the bundled faces`, async ({ page }) => {
    await page.goto(`./?test=1&preset=test&lang=${lang}`);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
    await noEarlyText(page);
    await inBundledFaces(page, `title (${lang})`);
  });

  test(`puts the heads-up display and the menus (${lang}) only in the bundled faces, with counters in figures of one width`, async ({ page }) => {
    await page.goto(`./?test=1&fresh&preset=test&lang=${lang}`);
    await page.waitForFunction(() => window.__hts?.ready === true);
    await noEarlyText(page);
    await page.evaluate((code) => {
      const h = window.__hts!;
      h.freeze(true);
      new Function('h', code)(h);
    }, own([ALL_CERTS]));
    await page.click('.overlay');
    await expect.poll(async () => page.evaluate(() => (window.__hts!.state() as { context: string }).context)).toBe('play');

    // the heads-up display: the count, the money, the stars and the tickets, as the crew clears and the wages come in
    const work = async (removed: number, mc: number, du: number, dv: number): Promise<void> => {
      await page.evaluate(
        ([n, m, a, b]) => {
          const h = window.__hts!;
          h.crewRemove(n);
          h.grant(m);
          const s = h.state() as { player: { u: number; v: number } };
          h.teleport(s.player.u + a, s.player.v + b);
          h.advance(3, 10, { drawEvery: 30 });
        },
        [removed, mc, du, dv] as const,
      );
    };
    await work(60_000, 5_000_000_000, 0.05, 0);
    const a = await inBundledFaces(page, `HUD (${lang})`);
    await work(260_000, 123_456_789, 0.03, 0.1);
    const b = await inBundledFaces(page, `HUD (${lang}), later`);
    const hud = counters(a, b);
    tabular(`HUD (${lang})`, hud);
    expect(has(hud, 'money-value'), 'the money changed in its figures').toBe(true);

    // the compass: turned to a heading where a mark is labelled with its distance, then half a metre at a time
    // until a label has shown two distances
    const heading = await page.evaluate(() => {
      const h = window.__hts!;
      for (let i = 0; i < 8; i++) {
        h.look((i / 8) * 2 * Math.PI - Math.PI, -0.2);
        h.advance(0.05, 20);
        const shown = [...document.querySelectorAll('.compass-mark:not(.hidden) .compass-label')];
        if (shown.some((l) => /\d/.test(l.textContent ?? '') && l.checkVisibility())) return i;
      }
      return -1;
    });
    expect(heading, 'a heading where the compass labels a mark').toBeGreaterThanOrEqual(0);
    let before = await look(page);
    const compass: Counter[] = [];
    for (let i = 0; i < 12 && !has(compass, 'compass-label'); i++) {
      await page.evaluate(() => {
        const h = window.__hts!;
        const s = h.state() as { player: { u: number; v: number } };
        h.teleport(s.player.u + 0.003, s.player.v + 0.009);
        h.advance(0.05, 20);
      });
      const after = await look(page);
      compass.push(...counters(before, after));
      before = after;
    }
    tabular(`compass (${lang})`, compass);
    expect(has(compass, 'compass-label'), "a compass label changed in its figures").toBe(true);

    // the catalog (its payback times change with the wages), then every other menu once
    await page.evaluate(() => {
      const h = window.__hts!;
      h.screen('catalog');
      h.advance(0.5, 10, { drawEvery: 5 });
    });
    const d = await inBundledFaces(page, `catalog (${lang})`);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.command({ t: 'buy', item: 'tweezers.speed' });
      h.crewRemove(5_000);
      h.grant(1_234_567);
      h.advance(2, 10, { drawEvery: 20 });
    });
    const catalog = counters(d, await look(page));
    tabular(`catalog (${lang})`, catalog);
    expect(has(catalog, 'cat-payback'), "the catalog's payback changed in its figures").toBe(true);
    for (const name of ['clock', 'tickets', 'perks', 'lostfound', 'plaques', 'handbook', 'settings', 'credits'] as const) {
      await page.evaluate((n) => {
        const h = window.__hts!;
        h.screen(null);
        h.screen(n);
        h.advance(0.5, 10, { drawEvery: 5 });
      }, name);
      await inBundledFaces(page, `${name} (${lang})`);
    }
  });
}

// The lines the interface sets in italic (the check's quote, the receipt's quote and its credit, the map's line) are
// drawn in a bundled italic face, not in the upright face slanted by the browser. The map is the real screen; the
// ending's receipt and the last check come after the bell, so their rules are put on screen in the containers the
// game gives them (the same classes; the staged receipt and map pictures are tests/e2e/screens.spec.ts).
for (const lang of ['en', 'tr'] as const) {
  test(`draws the italic lines (${lang}) in the bundled italic faces`, async ({ page }) => {
    await page.goto(`./?test=1&fresh&preset=test&lang=${lang}`);
    await page.waitForFunction(() => window.__hts?.ready === true);
    await noEarlyText(page);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.freeze(true);
      h.screen('map');
      h.advance(0.5, 10, { drawEvery: 5 });
    });
    const map = await inBundledFaces(page, `map (${lang})`);
    expect(map.filter((s) => s.cls === 'map-flavour' && s.style === 'italic' && s.realItalic).length, 'the map line is italic').toBe(1);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.screen(null);
      const box = document.createElement('div');
      box.id = 'italic-probe';
      box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;width:30rem;background:#fff';
      box.innerHTML =
        '<div class="receipt"><div class="receipt-quote">Çağrı ışığı, İstanbul’da şöyle ğüzel</div><div class="receipt-credit-maker">Ömür boyu Şükrü</div></div>' +
        '<div class="check check-last"><div class="check-order check-quote">Çok iyi, ığ İŞ ÖÜ</div></div>';
      document.body.append(box);
    });
    const seen = await inBundledFaces(page, `italic lines (${lang})`);
    for (const cls of ['receipt-quote', 'receipt-credit-maker', 'check-quote']) {
      expect(seen.filter((s) => s.cls.split(' ').includes(cls) && s.style === 'italic' && s.family === MONO && s.realItalic).length, cls).toBe(1);
    }
    // 500 for the check's quote, 400 for the receipt's lines: the weights the table bundles in italic
    expect(seen.find((s) => s.cls.includes('check-quote'))!.weight).toBe('500');
    expect(TYPE.mono.italics).toEqual([400, 500]);
  });
}

test('starts all the same, a moment later, when the faces cannot be had', async ({ page }) => {
  // the font files never answer: the page waits for them no longer than FONT_WAIT_MS, then shows its text
  await page.route('**/*.woff2', () => undefined);
  await page.goto('./?test=1&preset=test', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  const first = await page.evaluate(() => (window as ProbeWindow).__type!.first);
  console.log(`no faces: first text "${first.text}" at ${first.at.toFixed(0)} ms, ${first.loaded} faces in`);
  expect(first.loaded).toBe(0);
  expect(first.at).toBeGreaterThanOrEqual(FONT_WAIT_MS);
  // and the title works: a new shift starts
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
});
