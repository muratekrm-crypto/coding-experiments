// No hole in the picture (docs/SPEC.md, "Verification": what a player sees is judged from pictures; job M7-19).
//
// The world is one canvas, and the page's own colour lies behind it: where that colour shows, a piece of the world is
// missing. It did, as a flat beige strip over the Employee Handbook and the Supply Locker (src/ui/screens.css,
// .screen, says how the browser came to cut it out). No colour is guessed here: the page behind the canvas is made a
// loud magenta that nothing in the game wears, and no pixel of it, plain or under a screen's scrim, may be in the
// picture of any screen: at three window sizes, with the keyboard and with the pad, each opened twice, its lists at
// the top and at the bottom; and once more, at one size, with every part of every card made a layer of its own, which is what
// the browser does of itself wherever it sees a reason to.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { AT_THE_PASS, SCREENS, fullHud, hudWords, settle } from './layoutkit.ts';
import { padWake, plugInPad } from './pad.ts';

const SIZES = [
  [1280, 800],
  [1920, 1080],
  [1024, 600],
] as const;

const LOUD = 'html, body { background: #ff00ff !important; }';
/** Every part of a card a layer of its own, as the browser makes a part that scrolls, or one that lies over it. */
const LAYERS = '.screen .menu > *, .screen .receipt > *, .overlay-card > * { will-change: transform; }';

/** The box of the pixels in the page's picture that are the page behind the canvas, or null when there are none. */
async function hole(page: Page): Promise<string | null> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      // magenta, bright or dimmed: red and blue alike, and green far under both
      if (Math.min(d[i], d[i + 2]) - d[i + 1] < 120 || Math.abs(d[i] - d[i + 2]) > 45) continue;
      const x = (i / 4) % c.width;
      const y = (i / 4 / c.width) | 0;
      n++;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    // (a pixel here and there could be a piece of candy; a hole is a block of them)
    return n > 100 ? `${n} px of the page behind the world, x ${x0} to ${x1}, y ${y0} to ${y1}` : null;
  }, png);
}

/** Every list and page that scrolls in what is open, at its top or its bottom. */
const scrollAll = (page: Page, end: boolean): Promise<void> =>
  page.evaluate((end) => {
    for (const e of document.querySelectorAll<HTMLElement>('.screen:not(.hidden) *')) if (/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = end ? e.scrollHeight : 0;
  }, end);

class Look {
  readonly page: Page;
  readonly found: Record<string, string> = {};
  taken = 0;
  constructor(page: Page) {
    this.page = page;
  }
  async at(what: string): Promise<void> {
    await settle(this.page);
    const h = await hole(this.page);
    this.taken++;
    if (h) this.found[what] = h;
  }
}

/** Every screen over the shift, opened, scrolled to its end, closed, opened again. */
async function everyScreen(l: Look, device: string): Promise<void> {
  const open = (name: string | null): Promise<void> =>
    l.page.evaluate((n) => {
      const h = window.__hts!;
      h.screen(null);
      h.overlay('none');
      if (n) h.screen(n as Parameters<typeof h.screen>[0]);
      h.advance(0.5, 4, { drawEvery: 1000 });
      if (h.openScreen() !== n) throw new Error(`${n} did not open: ${h.openScreen()}`);
    }, name);
  for (const name of [...SCREENS.map(([n]) => n), 'settings', 'credits', 'ending']) {
    await open(name);
    await l.at(`${name}, ${device}`);
    await scrollAll(l.page, true);
    await l.at(`${name}, ${device}, scrolled down`);
    await open(name);
    await l.at(`${name}, ${device}, opened again`);
    await scrollAll(l.page, false);
    await l.at(`${name}, ${device}, scrolled up`);
  }
  await open(null);
  for (const card of ['start', 'prompt', 'resume'] as const) {
    await l.page.evaluate((c) => window.__hts!.overlay(c), card);
    await l.at(`the card '${card}', ${device}`);
  }
  await open(null);
}

test.describe('no hole in the picture: the world is whole round every card (M7-19)', () => {
  for (const [w, h] of SIZES)
    for (const device of ['keyboard', 'pad'] as const)
      test(`at ${w} x ${h}, with the ${device}`, async ({ page }) => {
        test.setTimeout(600_000);
        await page.addInitScript(plugInPad);
        await page.setViewportSize({ width: w, height: h });
        const l = new Look(page);

        // the title, with its settings and the credits over it
        await page.goto('./?test=1&preset=test');
        await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
        await page.addStyleTag({ content: LOUD });
        // the measure sees what it looks for
        await page.addStyleTag({ content: '#view { visibility: hidden; }' });
        expect(await hole(page), 'the page behind the world is seen when the canvas is gone').not.toBeNull();
        await page.evaluate(() => document.head.lastElementChild!.remove());
        await page.evaluate(() => window.__hts!.freeze(true));
        if (device === 'pad') await padWake(page);
        await l.at('title');
        for (const s of ['settings', 'credits'] as const) {
          await page.evaluate((s) => window.__hts!.screen(s), s);
          await l.at(`${s} over the title`);
          await page.evaluate(() => window.__hts!.screen(null));
        }

        // two hours in at the Pass: every screen, every card
        await page.goto('./?test=1&fresh&preset=test');
        await page.waitForFunction(() => window.__hts?.ready === true);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        await page.addStyleTag({ content: LOUD });
        await page.evaluate((s) => {
          window.__hts!.freeze(true);
          new Function('h', s)(window.__hts!);
        }, AT_THE_PASS);
        if (device === 'pad') await padWake(page);
        await everyScreen(l, device);
        if (device === 'keyboard') {
          await fullHud(page, hudWords('en'));
          await l.at('the display at its fullest');
        }
        if (device === 'keyboard' && w === 1280) {
          await page.addStyleTag({ content: LAYERS });
          await everyScreen(l, 'every part a layer');
        }
        await page.evaluate(() => window.__hts!.command({ t: 'away', ticks: 20 * 3600 }));
        await page.evaluate(() => window.__hts!.advance(0.5, 4, { drawEvery: 1000 }));
        expect(await page.evaluate(() => window.__hts!.openScreen())).toBe('away');
        await l.at('the away receipt');
        expect(l.found).toEqual({});
        expect(l.taken).toBeGreaterThan(40);
      });
});
