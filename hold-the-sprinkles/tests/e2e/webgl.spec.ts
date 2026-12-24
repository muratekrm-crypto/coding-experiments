// A browser that will not draw (docs/SPEC.md, "Browsers": "If a WebGL 2 context cannot be created, or is lost while
// playing, the game says so in plain words and recovers where it can; it does not show a blank page."; job M7-1).
// Without WebGL 2 (the browser's getContext answers null, as with hardware acceleration off or a blocked GPU), or
// with a renderer that cannot be made, the page is the title with why and what to do, the language to choose, and
// the saved shifts' exports. A picture lost while playing (WEBGL_lose_context, as a driver reset loses it) is said
// where the player is looking while the world, the saves, the heads-up display and the screens go on; back, the
// picture is the one before it; not back after the wait, a reload is offered, with the shift saved first.
// HTS_WEBGL_SHOTS=<dir> also writes the pictures of these moments there.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { tIn, type Locale, type StrKey } from '../../src/i18n/index.ts';
import { PICTURE_BACK, PICTURE_WAIT } from '../../src/ui/picture.ts';
import { decodePng } from '../../tools/png.ts';
import { PROD_URL, expect, fullDisk, layoutProblems, test } from './fixtures.ts';
import { smallText } from './layoutkit.ts';

const SHOTS = process.env.HTS_WEBGL_SHOTS ?? '';

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** In the page, before anything of it runs: the browser will not start WebGL, 2 or 1. */
function noWebgl(): void {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
    if (/webgl/i.test(id)) return null;
    return (get as (...a: unknown[]) => RenderingContext | null).call(this, id, ...rest);
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

/**
 * In the page: WebGL 2 starts, but answers as a context lost at its birth does (no shader precision to give), so
 * three.js cannot be made with it: the renderer's constructor throws.
 */
function brokenWebgl(): void {
  WebGL2RenderingContext.prototype.getShaderPrecisionFormat = () => null;
}

/** The canvas's context lost as a driver reset loses it; resolves once the page has heard. */
function loseContext(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const c = document.getElementById('view') as HTMLCanvasElement;
        c.addEventListener('webglcontextlost', () => setTimeout(resolve, 0), { once: true });
        const ext = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
        (window as unknown as { __loser: WEBGL_lose_context }).__loser = ext;
        ext.loseContext();
      }),
  );
}

/** The context back; resolves once the page has heard. */
function restoreContext(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const c = document.getElementById('view') as HTMLCanvasElement;
        c.addEventListener('webglcontextrestored', () => setTimeout(resolve, 0), { once: true });
        (window as unknown as { __loser: WEBGL_lose_context }).__loser.restoreContext();
      }),
  );
}

/** One frame (the clock is frozen): what the page shows is brought up to date. */
const draw = (page: Page): Promise<void> => page.evaluate(() => window.__hts!.draw());
const note = (page: Page) => page.locator('.picture-note');

/** At work: a fresh shift half an hour in, the clock frozen, no card up. */
async function atWork(page: Page, preset = 'test', more = ''): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate((more) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', more)(h);
    h.fixture('30min');
    h.overlay('none');
    h.play(0, {}, 8);
    h.draw();
  }, more);
}

/**
 * Where the world was, the page's own colour (#ead4b6) shows, in the corner and below the middle: not the browser's
 * placeholder for a canvas without its context (in Chrome a white field with a small sad face in the corner).
 */
async function pageColourShows(page: Page, what: string): Promise<void> {
  const img = decodePng(await page.screenshot());
  for (const [x, y] of [
    [4, 4],
    [Math.round(img.width / 2), Math.round(img.height * 0.72)],
  ]) {
    const o = (y * img.width + x) * 4;
    const px = [...img.rgba.subarray(o, o + 3)];
    expect(Math.max(...px.map((c, i) => Math.abs(c - [0xea, 0xd4, 0xb6][i]))), `${what}: the colour at ${x}, ${y} is ${px}`).toBeLessThanOrEqual(2);
  }
}

/** The title of a page without WebGL 2, in `loc`: the reason, what to do, Reload, and nothing that would start a shift. */
async function checkNoWebglPage(page: Page, loc: Locale, saves: boolean): Promise<void> {
  const say = (k: StrKey): string => tIn(loc, k);
  const box = page.locator('.title-picture');
  await expect(box).toBeVisible();
  await expect(box.locator('p')).toHaveText([say('app.noWebgl'), say('app.noWebglFix'), ...(saves ? [say('app.noWebglSaves')] : [])]);
  await expect(page.locator('.title-btn.reload')).toHaveText(say('app.reload'));
  await expect(page.locator('.title-btn.reload')).toBeVisible();
  await expect(page.locator('.title-name')).toHaveText(say('app.title'));
  for (const b of ['continue', 'new', 'settings', 'credits']) await expect(page.locator(`.title-btn.${b}`)).toBeHidden();
  // the time cards are there, and offer nothing but their exports
  await expect(page.locator('.timecard')).toHaveCount(3);
  for (const b of await page.locator('.timecard button').all()) expect(['export', 'exportDamaged']).toContain(await b.getAttribute('data-action'));
  expect(await page.evaluate(() => document.documentElement.lang)).toBe(loc === 'tr' ? 'tr' : 'en');
  expect(await page.title()).toBe(say('app.title'));
}

/** What tells two screenshots apart: the mean difference per channel (0-255), and the share of pixels off by more than 30 in all. */
function difference(a: Buffer, b: Buffer): { mean: number; off: number } {
  const x = decodePng(a);
  const y = decodePng(b);
  expect([y.width, y.height]).toEqual([x.width, x.height]);
  let sum = 0;
  let off = 0;
  for (let i = 0; i < x.rgba.length; i += 4) {
    const d = Math.abs(x.rgba[i] - y.rgba[i]) + Math.abs(x.rgba[i + 1] - y.rgba[i + 1]) + Math.abs(x.rgba[i + 2] - y.rgba[i + 2]);
    sum += d;
    if (d > 30) off++;
  }
  const n = x.rgba.length / 4;
  return { mean: sum / n / 3, off: off / n };
}

test.describe('without WebGL 2', () => {
  test('the production build shows the title with why and what to do, and nothing goes wrong in the console @check', async ({ page }) => {
    await page.addInitScript(noWebgl);
    await page.goto(PROD_URL);
    await checkNoWebglPage(page, 'en', false);
    expect(await page.evaluate(() => typeof window.__hts)).toBe('undefined');
    // nothing of the game was started behind it
    expect(await page.evaluate(() => document.getElementById('view')!.hasAttribute('data-engine'))).toBe(false);
    await expect(page.locator('.hud')).toHaveCount(0);
  });

  test('the page fits, in English and the pseudo-locale, at the smallest and the widest windows; Reload reloads; a language chosen there is taken', async ({ page }) => {
    await page.addInitScript(noWebgl);
    for (const loc of ['en', 'pseudo'] as const) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`./?test=1&preset=test&lang=${loc}`);
      await checkNoWebglPage(page, loc, false);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      if (loc === 'en') await shot(page, 'nowebgl-en');
      for (const [w, h] of [
        [1280, 720],
        [3440, 1440],
      ] as const) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(100);
        expect(await layoutProblems(page), `${loc} at ${w} x ${h}`).toEqual([]);
        const small = await smallText(page, '.title-screen', 100, loc === 'pseudo');
        expect(small.problems, `${loc} at ${w} x ${h}`).toEqual([]);
        expect(small.body).toBeGreaterThanOrEqual(2);
      }
    }
    // Reload: the page asks the browser again (here it still says no)
    await Promise.all([page.waitForEvent('load'), page.click('.title-btn.reload')]);
    await checkNoWebglPage(page, 'pseudo', false);
    // the language buttons work, and the choice is kept for the game (a page without the forced language)
    await page.goto('./?test=1&preset=test');
    await checkNoWebglPage(page, 'en', false);
    await page.click('.title-lang-btn[data-locale="tr"]');
    await checkNoWebglPage(page, 'tr', false);
    await page.reload();
    await checkNoWebglPage(page, 'tr', false);
  });

  test.describe('in a Turkish browser', () => {
    test.use({ locale: 'tr-TR' });
    test('the page speaks Turkish, and fits at the smallest and the widest windows', async ({ page }) => {
      await page.addInitScript(noWebgl);
      await page.goto('./?test=1&preset=test');
      await checkNoWebglPage(page, 'tr', false);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await shot(page, 'nowebgl-tr');
      for (const [w, h] of [
        [1280, 720],
        [3440, 1440],
      ] as const) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(100);
        expect(await layoutProblems(page), `at ${w} x ${h}`).toEqual([]);
        expect((await smallText(page, '.title-screen')).problems, `at ${w} x ${h}`).toEqual([]);
      }
    });
  });

  test('the shifts saved in the browser are kept, and each can be exported from the page', async ({ page }) => {
    // a shift saved in slot 1 the usual way
    await page.goto('./?test=1&fresh&preset=test');
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
    expect(
      await page.evaluate(async () => {
        const h = window.__hts!;
        h.freeze(true);
        h.fixture('30min');
        return h.save();
      }),
    ).toBe(true);
    // the same browser, now without WebGL 2
    await page.addInitScript(noWebgl);
    await page.goto('./?test=1&preset=test');
    await checkNoWebglPage(page, 'en', true);
    const card = page.locator('.timecard[data-slot="1"]');
    await expect(card.locator('.tc-line')).not.toHaveCount(0);
    await expect(card.locator('button')).toHaveText([EN['card.export']]);
    await expect(page.locator('.timecard[data-slot="2"] button')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await shot(page, 'nowebgl-saves-en');
    const [download] = await Promise.all([page.waitForEvent('download'), card.locator('[data-action="export"]').click()]);
    expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-\d+h\d\dm\.json$/);
    expect(JSON.parse(readFileSync(await download.path(), 'utf8'))).toMatchObject({ game: 'hold-the-sprinkles', kind: 'shift', file: 1 });
  });

  test('a renderer that cannot be made with the WebGL 2 it was given: the same page, and the console says why', async ({ page, watch }) => {
    await page.addInitScript(brokenWebgl);
    await page.goto('./?test=1&preset=test');
    await checkNoWebglPage(page, 'en', false);
    // logged for whoever looks into it (three.js's word, then the game's); nothing thrown past the page
    const said = watch.problems.splice(0);
    expect(said.some((p) => p.startsWith('[console.error] Hold the Sprinkles: the renderer could not be made.')), said.join('\n')).toBe(true);
    expect(said.every((p) => p.startsWith('[console.error] Hold the Sprinkles:') || p.startsWith('[console.error] THREE.WebGLRenderer:')), said.join('\n')).toBe(true);
    expect(said.length).toBeLessThanOrEqual(2);
  });
});

test.describe('a picture lost while playing', () => {
  test('at work: said where the world was; the world, the saves, the heads-up display, the screens and the map go on; back, every piece drawn is in the grid', async ({ page }) => {
    await atWork(page);
    await loseContext(page);
    await draw(page);
    await expect(note(page)).toBeVisible();
    await expect(note(page)).toHaveText(EN['picture.lost']);
    await pageColourShows(page, 'lost');
    await shot(page, 'lost-play');

    // the world goes on: the ants work, the counter on the screen goes down, the autosave comes round
    const was = await page.evaluate(() => ({ hash: window.__hts!.hash(), removed: window.__hts!.state().removed as number, saves: window.__hts!.saving()!.saves }));
    const counter = await page.locator('.hud-counter .sr-only').textContent();
    await page.evaluate(() => window.__hts!.advance(31, 10));
    const now = await page.evaluate(() => ({ hash: window.__hts!.hash(), removed: window.__hts!.state().removed as number }));
    expect(now.removed).toBeGreaterThan(was.removed);
    expect(now.hash).not.toBe(was.hash);
    await expect(page.locator('.hud-counter .sr-only')).not.toHaveText(counter!);
    await expect.poll(() => page.evaluate(() => window.__hts!.saving()!.saves)).toBeGreaterThan(was.saves);
    expect(await page.evaluate(() => window.__hts!.saving()!.trouble)).toBeNull();

    // a screen over the world covers the card, as it would the world, and works as ever
    await page.evaluate(() => {
      window.__hts!.screen('catalog');
      window.__hts!.draw();
    });
    await expect(page.locator('.screen.catalog')).toBeVisible();
    await expect(note(page)).toBeHidden();
    const tab = page.locator('.screen.catalog [role="tab"]').nth(1);
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await page.evaluate(() => {
      window.__hts!.screen(null);
      window.__hts!.draw();
    });
    await expect(note(page)).toHaveText(EN['picture.lost']);

    // the map has a canvas of its own, and draws on it
    await page.evaluate(() => {
      window.__hts!.screen('map');
      window.__hts!.draw();
    });
    await expect(page.locator('.screen.map')).toBeVisible();
    await expect(note(page)).toBeHidden();
    const inked = await page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('.screen.map canvas')!;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n / (d.length / 4);
    });
    expect(inked).toBeGreaterThan(0.3);
    await page.evaluate(() => {
      window.__hts!.screen(null);
      window.__hts!.draw();
    });

    // the break card says it in its second line; reloading is not offered while the picture may yet come back
    await page.evaluate(() => {
      window.__hts!.overlay('resume');
      window.__hts!.draw();
    });
    await expect(page.locator('.overlay-sub')).toHaveText(EN['picture.lost']);
    await expect(page.locator('.overlay-action[data-pause="reload"]')).toBeHidden();
    await expect(note(page)).toBeHidden();
    await page.evaluate(() => {
      window.__hts!.overlay('none');
      window.__hts!.draw();
    });
    await expect(page.locator('.overlay-sub')).not.toHaveClass(/picture/);

    // back: said for a moment, counted from the first frame that shows it however long that frame took (read with that frame: on a
    // busy machine the moment is over before the next look), and the picture is made again from the rules' state as it is now
    await restoreContext(page);
    const said = await page.evaluate(() => {
      const from = performance.now();
      while (performance.now() - from < 3200) void 0;
      window.__hts!.draw();
      return document.querySelector('.picture-note')!.textContent;
    });
    expect(said).toBe(EN['picture.back']);
    const honest = await page.evaluate(() => window.__hts!.honesty());
    expect(honest).toMatchObject({ missing: 0, extra: 0, twice: 0, densityWrong: 0, colourWrong: 0, gpuMaskWrong: 0, gpuDensityWrong: 0, gpuColourWrong: 0 });
    expect(honest.drawn).toBeGreaterThan(0);
    expect(honest.gpuChecked).toBeGreaterThan(0);
    await page.waitForTimeout(PICTURE_BACK * 1000 + 300);
    await draw(page);
    await expect(note(page)).toBeHidden();
  });

  test('back, it is the picture before it: the same draw calls and pieces, the same state, the same pixels (medium, colour-blind ground, render scale 60%)', async ({ page }) => {
    await atWork(page, 'medium', `h.settings({ colourBlind: true, renderScale: 60 });`);
    await page.waitForTimeout(300);
    const before = await page.screenshot();
    const was = await page.evaluate(() => ({ r: window.__hts!.render(), hash: window.__hts!.hash() }));
    expect(was.r.width).toBe(768); // 60% of 1280
    await loseContext(page);
    await page.evaluate(() => {
      window.__hts!.draw();
      window.__hts!.draw();
    });
    await restoreContext(page);
    await draw(page);
    await page.waitForTimeout(PICTURE_BACK * 1000 + 300);
    await draw(page);
    await expect(note(page)).toBeHidden();
    await page.waitForTimeout(300);
    const after = await page.screenshot();
    const now = await page.evaluate(() => ({ r: window.__hts!.render(), hash: window.__hts!.hash() }));
    expect(now.hash).toBe(was.hash);
    for (const k of ['calls', 'triangles', 'instances', 'fieldDraws', 'postPasses', 'width', 'height', 'patternsNear', 'patternsPainted', 'plates', 'hand', 'outlined'] as const) expect(now.r[k], k).toBe(was.r[k]);
    const d = difference(before, after);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      writeFileSync(`${SHOTS}/restored-before.png`, before);
      writeFileSync(`${SHOTS}/restored-after.png`, after);
      writeFileSync(`${SHOTS}/restored-difference.json`, JSON.stringify(d));
    }
    expect(d.mean, 'mean difference per channel').toBeLessThan(1);
    expect(d.off, 'share of pixels off by more than 30').toBeLessThan(0.001);
  });

  test('the card reads well at the smallest and the widest windows, in English, Turkish and the pseudo-locale; the picture comes back after the window changed', async ({ page }) => {
    // (The wait for the picture is held: on a busy machine the six looks take longer than its ten seconds, and then the break card comes up
    // in this card's place, as it should. That is the test above.)
    await page.addInitScript((wait) => {
      const set = window.setTimeout.bind(window) as (f: TimerHandler, ms?: number, ...args: unknown[]) => number;
      window.setTimeout = ((f: TimerHandler, ms?: number, ...args: unknown[]) => set(f, ms === wait ? 1e9 : ms, ...args)) as typeof window.setTimeout;
    }, PICTURE_WAIT * 1000);
    await atWork(page);
    const was = await page.evaluate(() => window.__hts!.render());
    await loseContext(page);
    for (const [w, h] of [
      [1280, 720],
      [3440, 1440],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      for (const loc of ['en', 'tr', 'pseudo'] as const) {
        await page.evaluate((loc) => {
          window.__hts!.locale(loc);
          window.__hts!.draw();
        }, loc);
        await expect(note(page)).toHaveText(tIn(loc, 'picture.lost'));
        // the window and the language changed around the canvas: still the page's colour where the world was
        await pageColourShows(page, `${loc} at ${w} x ${h}`);
        expect(await layoutProblems(page), `${loc} at ${w} x ${h}`).toEqual([]);
        const small = await smallText(page, '.picture-note', 100, loc === 'pseudo');
        expect(small.problems, `${loc} at ${w} x ${h}`).toEqual([]);
        expect(small.body).toBe(1);
        // inside the window, clear of the counter at the top, and above the reticle, which still names what it is on
        const box = (await note(page).boundingBox())!;
        const counter = (await page.locator('.hud-counter').boundingBox())!;
        const reticle = (await page.locator('.reticle').boundingBox())!;
        expect(box.x, `${loc} at ${w} x ${h}`).toBeGreaterThan(0);
        expect(box.x + box.width, `${loc} at ${w} x ${h}`).toBeLessThan(w);
        expect(box.y, `${loc} at ${w} x ${h}`).toBeGreaterThan(counter.y + counter.height);
        expect(box.y + box.height, `${loc} at ${w} x ${h}`).toBeLessThan(reticle.y);
        if (loc === 'tr' && w === 1280) await shot(page, 'lost-play-tr-1280x720');
      }
    }
    // back in the window it was lost in, after all that: drawn as before the loss, and honest
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => window.__hts!.locale('en'));
    await restoreContext(page);
    // (the first frame back makes the diner's picture again and counts that too, room.spec.ts: the one after it is compared)
    await draw(page);
    await draw(page);
    const now = await page.evaluate(() => ({ r: window.__hts!.render(), honest: window.__hts!.honesty() }));
    for (const k of ['calls', 'triangles', 'instances', 'fieldDraws', 'width', 'height'] as const) expect(now.r[k], k).toBe(was[k]);
    expect(now.honest).toMatchObject({ missing: 0, extra: 0, twice: 0, gpuMaskWrong: 0, gpuDensityWrong: 0, gpuColourWrong: 0 });
  });

  test('on the title: said under the menu, which works; not back after the wait, Reload is offered and brings it back', async ({ page }) => {
    await page.goto('./?test=1&preset=test');
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await loseContext(page);
    const box = page.locator('.title-picture');
    await expect(box.locator('p')).toHaveText([EN['picture.lostTitle']]);
    await expect(page.locator('.title-btn.reload')).toBeHidden();
    await expect(page.locator('.title-btn.new')).toBeVisible();
    await shot(page, 'lost-title');
    // the menu works: the settings open over the title and close again
    await page.click('.title-btn.settings');
    await expect(page.locator('.screen.settings')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.screen.settings')).toBeHidden();
    // not back after the wait
    await expect(box.locator('p')).toHaveText([EN['picture.gone']], { timeout: (PICTURE_WAIT + 10) * 1000 });
    await expect(page.locator('.title-btn.reload')).toBeVisible();
    await expect(page.locator('.title-btn.reload')).toHaveText(EN['app.reload']);
    expect(await layoutProblems(page)).toEqual([]);
    await shot(page, 'gone-title');
    await Promise.all([page.waitForEvent('load'), page.click('.title-btn.reload')]);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await expect(box).toBeHidden();
    expect(await page.evaluate(() => (document.getElementById('view') as HTMLCanvasElement).getContext('webgl2')!.isContextLost())).toBe(false);
  });

  test('not back at work: the break card comes up once and offers Save and reload, in English and Turkish; the page reloads only once the shift is saved, and a save that fails says so', async ({ page }) => {
    await page.goto('./?test=1&preset=test');
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await page.click('.title-btn.new');
    await page.waitForFunction(() => window.__hts!.mode() === 'play');
    await page.evaluate(() => {
      const h = window.__hts!;
      h.freeze(true);
      h.overlay('none');
      h.advance(2, 10);
    });
    await loseContext(page);
    await draw(page);
    await expect(note(page)).toHaveText(EN['picture.lost']);
    await page.waitForTimeout(PICTURE_WAIT * 1000 + 500);
    await draw(page);
    expect(await page.evaluate(() => window.__hts!.state().overlay)).toBe('resume');
    await expect(page.locator('.overlay-sub')).toHaveText(EN['picture.gone']);
    const reload = page.locator('.overlay-action[data-pause="reload"]');
    await expect(reload).toBeVisible();
    await expect(reload).toHaveText(EN['pause.reload']);
    await expect(page.locator('.overlay-action[data-pause="export"]')).toBeVisible();
    await expect(note(page)).toBeHidden();
    expect(await layoutProblems(page)).toEqual([]);
    await shot(page, 'gone-break-en');

    // once: back at work the card stays down, and the words stay where the world was
    await page.evaluate(() => {
      window.__hts!.overlay('none');
      window.__hts!.draw();
      window.__hts!.draw();
    });
    expect(await page.evaluate(() => window.__hts!.state().overlay)).toBe('none');
    await expect(note(page)).toHaveText(EN['picture.gone']);

    // in Turkish
    await page.evaluate(() => {
      window.__hts!.locale('tr');
      window.__hts!.overlay('resume');
      window.__hts!.draw();
    });
    await expect(page.locator('.overlay-sub')).toHaveText(TR['picture.gone']);
    await expect(reload).toHaveText(TR['pause.reload']);
    expect(await layoutProblems(page)).toEqual([]);
    await shot(page, 'gone-break-tr');
    await page.evaluate(() => window.__hts!.locale('en'));

    // a save that fails (the storage full): the page is not reloaded, and the card says so and what to do
    await page.evaluate(() => {
      (window as unknown as { __page: number }).__page = 1;
    });
    await fullDisk(page, true);
    await reload.click();
    await expect(page.locator('.overlay-sub')).toHaveText(EN['picture.notSaved']);
    await expect(page.locator('.overlay-action[data-pause="export"]')).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __page?: number }).__page)).toBe(1);
    await fullDisk(page, false);
    await page.evaluate(() => {
      window.__hts!.overlay('none');
      window.__hts!.draw();
    });
    await expect(note(page)).toHaveText(EN['picture.notSaved']);
    await page.evaluate(() => {
      window.__hts!.overlay('resume');
      window.__hts!.draw();
    });

    // Save and reload: the shift saved, then the page reloaded
    const tick = await page.evaluate(() => window.__hts!.state().tick as number);
    expect(tick).toBeGreaterThan(0);
    await Promise.all([page.waitForEvent('load'), reload.click()]);
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
    expect((await page.evaluate(() => window.__hts!.cards()))[0]).toMatchObject({ state: 'ok', tick });
    await expect(page.locator('.title-picture')).toBeHidden();
  });
});
