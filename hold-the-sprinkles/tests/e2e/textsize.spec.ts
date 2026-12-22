// Text sizes and text scale on every screen (job M6-9; docs/SPEC.md, "Eyes"). At 100% text scale body text
// (D347: see BODY_TEXT in layoutkit.ts) is at least 16 CSS px and nothing is smaller than 12 px, at every
// window size of the screenshot matrix (CMF-031). At 80%, 100% and 150% in 1280 x 800 and 1280 x 720 every
// screen keeps inside the window, nothing overflows its box, nothing is shrunk to fit (body text at 16 px
// times the text size), and what does not fit scrolls, its end in reach (CMF-030, CMF-032). In a window
// smaller than the design the screens scroll by the wheel and by the keyboard (CMF-032).

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, layoutProblems, test } from './fixtures.ts';
import { AT_THE_PASS, MATRIX, SCREENS, openAway, openEnding, openScreen, openTitle, reach, settle, smallText, staged } from './layoutkit.ts';

const OUT = 'artifacts/layout';
const SHOTS = !!process.env.HTS_LAYOUT_SHOTS;
/** Screens pictured (HTS_LAYOUT_SHOTS=1) at each text size. */
const PICTURED = new Set(['title', 'settings 2', 'catalog', 'handbook', 'clock']);

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  const v = page.viewportSize()!;
  await page.screenshot({ path: `${OUT}/${name.replace(/ /g, '-')}-${v.width}x${v.height}.jpg`, type: 'jpeg', quality: 85 });
}

interface Pass {
  /** Problems found, by screen. */
  problems: Record<string, string[]>;
  /** Texts looked at, body texts among them, by screen. */
  seen: Record<string, [number, number]>;
}

/**
 * The title (and its settings, both tabs), the heads-up display, every screen over the game, the away receipt,
 * the ending's receipt and the break card, at `textScale`: their text sizes, their layout and (with `scroll`)
 * whether what they hold can be reached.
 */
async function everyScreen(page: Page, textScale: number, scroll: boolean): Promise<Pass> {
  const pass: Pass = { problems: {}, seen: {} };
  const look = async (name: string, root: string): Promise<void> => {
    const small = await smallText(page, root, textScale);
    const found = [...small.problems, ...(await layoutProblems(page))];
    if (scroll) found.push(...(await reach(page, root)).problems);
    if (found.length > 0) pass.problems[name] = found;
    pass.seen[name] = [small.seen, small.body];
    if (scroll && PICTURED.has(name)) await shot(page, `${name}-${textScale}`);
  };
  await openTitle(page, textScale);
  await look('title', '.title-screen');
  for (const tab of [0, 1]) {
    await openTitle(page, textScale, tab);
    await look(`settings ${tab + 1}`, '.screen.settings');
  }
  await staged(page, AT_THE_PASS, { textScale });
  await look('heads-up display', '.hud');
  for (const [name, root] of SCREENS) {
    await openScreen(page, name);
    await look(name, root);
  }
  await openEnding(page);
  await look('ending receipt', '.screen.ending');
  await openAway(page);
  await look('away receipt', '.screen.away');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen(null);
    h.overlay('resume');
    h.draw();
  });
  await settle(page);
  await look('break card', '.overlay');
  return pass;
}

/** Every screen was looked at and showed text; there was body text to measure. */
function allSeen(pass: Pass): void {
  const names = ['title', 'settings 1', 'settings 2', 'heads-up display', ...SCREENS.map(([n]) => n), 'ending receipt', 'away receipt', 'break card'];
  expect(Object.keys(pass.seen).sort()).toEqual([...names].sort());
  for (const n of names) expect(pass.seen[n][0], `texts seen on ${n}`).toBeGreaterThan(3);
  expect(Object.values(pass.seen).reduce((a, [, b]) => a + b, 0), 'body texts seen').toBeGreaterThan(40);
}

test.describe('the smallest text: body text 16 px, nothing under 12 px, at 100% (CMF-031)', () => {
  for (const [w, h] of MATRIX) {
    test(`every screen at ${w} x ${h}`, async ({ page }) => {
      // the largest windows draw slowly in software: four minutes at 3440 x 1440 with the other worker busy, and
      // 5.0 minutes of its 8 in the M6 exit's first verify (2026-12-22): about twice that (D438)
      test.setTimeout(600_000);
      await page.setViewportSize({ width: w, height: h });
      const pass = await everyScreen(page, 100, false);
      expect(pass.problems).toEqual({});
      allSeen(pass);
    });
  }
});

test.describe('every screen at each text size: it reflows or scrolls, nothing shrinks (CMF-030, CMF-032)', () => {
  for (const [w, h] of [[1280, 800], [1280, 720]] as const)
    for (const scale of [80, 100, 150]) {
      test(`at ${scale}% in ${w} x ${h}`, async ({ page }) => {
        test.setTimeout(240_000);
        await page.setViewportSize({ width: w, height: h });
        const pass = await everyScreen(page, scale, true);
        expect(pass.problems).toEqual({});
        allSeen(pass);
      });
    }
});

/** The part of the open screen that scrolls the most: its selector path is not needed, its numbers are. */
async function scroller(page: Page, root: string): Promise<{ top: number; room: number; x: number; y: number } | null> {
  return page.evaluate((root) => {
    let best: HTMLElement | null = null;
    for (const e of document.querySelectorAll<HTMLElement>(`${root}, ${root} *`)) {
      if (!/(auto|scroll)/.test(getComputedStyle(e).overflowY) || e.scrollHeight <= e.clientHeight + 2) continue;
      if (!best || e.scrollHeight - e.clientHeight > best.scrollHeight - best.clientHeight) best = e;
    }
    if (!best) return null;
    best.dataset.scroller = '1';
    const b = best.getBoundingClientRect();
    return { top: best.scrollTop, room: best.scrollHeight - best.clientHeight, x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, root);
}

const scrollTop = (page: Page): Promise<number> => page.evaluate(() => document.querySelector<HTMLElement>('[data-scroller]')!.scrollTop);

/** The last line of what scrolls stands whole in its view. */
const lastInView = (page: Page): Promise<boolean> =>
  page.evaluate(() => {
    const e = document.querySelector<HTMLElement>('[data-scroller]')!;
    const eb = e.getBoundingClientRect();
    let bottom = -Infinity;
    let at = 0;
    for (const x of e.querySelectorAll<HTMLElement>('*')) {
      if (!x.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || ![...x.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '')) continue;
      const b = x.getBoundingClientRect();
      // the last line in the list's own order (its scroll position taken off)
      if (b.bottom + e.scrollTop > bottom) {
        bottom = b.bottom + e.scrollTop;
        at = b.bottom;
      }
    }
    return at <= eb.bottom + 1 && at >= eb.top;
  });

test.describe('in a window smaller than the design the screens scroll, by the wheel and by the keyboard (CMF-032)', () => {
  for (const [w, h, scale] of [[1024, 600, 100], [1280, 720, 150]] as const) {
    test(`${w} x ${h} at ${scale}%`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.setViewportSize({ width: w, height: h });
      await staged(page, AT_THE_PASS, { textScale: scale });
      // nothing is shrunk: the root stays at the design size times the text size
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBeCloseTo(16 * (scale / 100), 2);
      const done: string[] = [];
      // (the handbook's down key reads on through its page, then turns it: its page is what is scrolled)
      for (const [name, root] of [['catalog', '.screen.catalog'], ['handbook', '.screen.handbook .hb-sheet'], ['clock', '.screen.timeclock'], ['plaques', '.screen.plaques'], ['lostfound', '.screen.lostfound']] as const) {
        await openScreen(page, name);
        if (name === 'handbook') {
          // its longest page: the controls, a row for each
          await page.evaluate(() => {
            if (!window.__hts!.handbookTurn('controls')) throw new Error('no controls page');
            window.__hts!.advance(0.2, 2);
          });
        }
        const s = await scroller(page, root);
        expect(s, `${name} scrolls in a short window`).not.toBeNull();
        // the wheel, over the list, from its top to its end
        await page.evaluate(() => {
          document.querySelector<HTMLElement>('[data-scroller]')!.scrollTop = 0;
        });
        await page.mouse.move(s!.x, s!.y);
        for (let i = 0; i < 60 && (await scrollTop(page)) < s!.room - 1; i++) {
          await page.mouse.wheel(0, 240);
          await page.waitForTimeout(60);
        }
        expect(await scrollTop(page), `${name}: the wheel reaches the end`).toBeGreaterThanOrEqual(s!.room - 1);
        await shot(page, `scrolled-${name}-${scale}`);
        // back to the top, then the keyboard's down key (the menus' own movement), to its end
        await page.evaluate(() => {
          document.querySelector<HTMLElement>('[data-scroller]')!.scrollTop = 0;
        });
        await page.mouse.move(2, 2);
        expect(await lastInView(page)).toBe(false);
        let presses = 0;
        for (; presses < 160 && !(await lastInView(page)); presses++) {
          await page.keyboard.press('ArrowDown');
          await page.evaluate(() => window.__hts!.advance(0.05, 1));
        }
        expect(await scrollTop(page), `${name}: the down key scrolls`).toBeGreaterThan(s!.room / 2);
        expect(await lastInView(page), `${name}: the down key reaches the last line (${presses} presses)`).toBe(true);
        await page.evaluate(() => delete document.querySelector<HTMLElement>('[data-scroller]')!.dataset.scroller);
        done.push(name);
      }
      expect(done).toHaveLength(5);
    });
  }
});
