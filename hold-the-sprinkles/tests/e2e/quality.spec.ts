// The graphics' Automatic in a browser (docs/SPEC.md: "Provide Low, Medium and High presets, choose one on first run
// from a two-second benchmark, and scale the resolution down automatically if frames run long"; job M7-8). This
// machine draws in software, a frame a second or so, so what it measures itself can only come out at Low; the other
// answers are given costs in place of the measured ones (`&bench=` and the hooks' forceCost), and everything else is
// the game's own. The arithmetic is tested in tests/rules/quality.test.ts.
//
// HTS_QUALITY_SHOTS=<folder> also writes the pictures there.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { PROD_URL, expect, layoutProblems, test } from './fixtures.ts';

const OUT = process.env.HTS_QUALITY_SHOTS;
const note = (page: Page) => page.locator('.title-note.quality');
const measured = (page: Page) => page.locator('#set-measure-label');
const stored = (page: Page): Promise<string | null> => page.evaluate(() => (JSON.parse(localStorage.getItem('hts.quality.v1') ?? 'null') as { preset: string } | null)?.preset ?? null);
const quality = (page: Page) => page.evaluate(() => window.__hts!.quality());

async function shot(page: Page, name: string): Promise<void> {
  if (!OUT) return;
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

/**
 * The title, its buttons working, with these costs in place of the measured ones ('' for the measured ones, and this
 * machine's own renderer). A frame counts as `frame` ms: at 200, ten or so make the two seconds.
 */
async function title(page: Page, cost: string, frame = 200): Promise<void> {
  await page.goto(`./?test=1&bench${cost ? `=${cost},frame:${frame}` : ''}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.cards().length === 3);
}

test.describe('the benchmark', () => {
  // a small window: every frame is drawn by the processor here
  test.use({ viewport: { width: 640, height: 400 } });

  test('a software renderer is Low by its name; the settings have it measured again, for real, and say what was chosen @check', async ({ page }) => {
    await title(page, '');
    await expect(note(page)).toHaveText('Graphics set to Low for this device. You can change it in Settings.');
    expect(await quality(page)).toMatchObject({ preset: 'low', chosen: 'low', measuring: false, costs: {} });
    expect(await stored(page)).toBe('low');
    // the button, pressed as a player presses it; the preset chosen by hand gives way to Automatic
    await page.click('.title-btn.settings');
    await page.click('#set-preset [data-value="medium"]');
    await expect(note(page)).toBeHidden();
    await page.locator('#set-measure').scrollIntoViewIfNeeded();
    await page.click('#set-measure');
    await expect(page.locator('#set-preset [data-value="auto"]')).toHaveAttribute('aria-checked', 'true');
    await expect(measured(page)).toHaveText('Measuring…');
    await expect(measured(page)).toHaveText('Automatic chose Low for this device', { timeout: 60_000 });
    const q = await quality(page);
    expect(q).toMatchObject({ preset: 'low', chosen: 'low' });
    // the picture was timed: a Medium frame made to finish takes software far more than a frame's time
    expect(q.costs.medium!.picture).toBeGreaterThan(20);
    expect(q.costs.medium!.script).toBeGreaterThan(0);
    expect(q.costs.medium!.script).toBeLessThan(q.costs.medium!.picture);
  });

  for (const [cost, preset] of [
    ['script:1,medium:3,high:5', 'high'],
    ['script:1,medium:5,high:12', 'medium'],
    ['script:1,medium:12,high:20', 'low'],
  ] as const) {
    test(`the first visit, on a machine for ${preset}: timed behind the title, said there, stored, and not timed again`, async ({ page }) => {
      await title(page, cost, 50);
      const button = await page.locator('.title-btn.new').boundingBox();
      // while it runs the title says so, and its buttons work
      await expect(note(page)).toHaveText('Timing the graphics. Two seconds, and no need to wait.');
      await expect(page.locator('.title-btn.new')).toBeEnabled();
      await page.click('.title-btn.credits');
      await expect(page.locator('.screen.credits')).toBeVisible();
      await page.keyboard.press('Escape');
      const word = { low: 'Low', medium: 'Medium', high: 'High' }[preset];
      await expect(note(page)).toHaveText(`Graphics set to ${word} for this device. You can change it in Settings.`, { timeout: 90_000 });
      expect(await stored(page)).toBe(preset);
      // (and what the title says never moved a button)
      expect(await page.locator('.title-btn.new').boundingBox()).toEqual(button);
      // it reaches the picture at the next frame: the post pass is there or not
      await expect.poll(() => page.evaluate(() => window.__hts!.render().postPasses > 0)).toBe(preset !== 'low');
      // the next visit has it from the start, and says nothing
      await title(page, cost);
      expect(await quality(page)).toMatchObject({ preset, chosen: preset, measuring: false, costs: {} });
      await page.waitForTimeout(1500);
      expect((await quality(page)).costs).toEqual({});
      await expect(note(page)).toBeHidden();
    });
  }

  test('a player who starts a shift while it runs is at work at once, on the best it could say; nothing is kept as chosen', async ({ page }) => {
    await title(page, 'script:1,medium:12', 10);
    await expect.poll(async () => (await quality(page)).measuring).toBe(true);
    await page.click('.title-btn.new');
    await page.waitForFunction(() => window.__hts!.mode() === 'play' && !window.__hts!.quality().measuring);
    expect(await stored(page)).toBeNull();
    expect((await quality(page)).chosen).toBeNull();
  });
});

test('the production build settles on Low here, by the renderer\'s name, with its buttons working', async ({ page }) => {
  await page.goto(PROD_URL);
  await expect(page.locator('.title-btn.new')).toBeEnabled({ timeout: 60_000 });
  await expect(note(page)).toHaveText('Graphics set to Low for this device. You can change it in Settings.');
  expect(await stored(page)).toBe('low');
});

test('the resolution goes down when frames run long and comes back with room, with no empty frame, and keeps still for the last sprinkle and for a scale the player set', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 });
  await page.goto('./?test=1&fresh&bench=script:2,medium:8');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    h.settings({ perfOverlay: true });
  });
  /**
   * `secs` x 60 frames of the game's loop, none drawn but the last (the forced costs say how long each took); then the
   * overlay's words brought up to date (twice a second), and the canvas and the scale.
   */
  const play = (secs: number, low: number | null): Promise<{ width: number; height: number; scale: number; shown: string }> =>
    page.evaluate(
      ([secs, low]) => {
        const h = window.__hts!;
        if (low !== null) h.forceCost({ script: 2, medium: low });
        h.advance(secs!, 60, { noDraw: true });
        const until = performance.now() + 510;
        while (performance.now() < until);
        h.draw();
        const r = h.render();
        return { width: r.width, height: r.height, scale: h.quality().scale, shown: document.querySelector<HTMLElement>('.hud-perf')!.dataset.scale! };
      },
      [secs, low],
    );
  expect(await play(5, 8)).toMatchObject({ width: 800, height: 500, scale: 100 });
  // 24 ms a picture: two refreshes a frame, and at 70% it fits in one
  expect(await play(4, 24)).toMatchObject({ width: 560, height: 350, scale: 70 });
  await expect(page.locator('.hud-perf .perf-line').last()).toHaveText('Canvas 560×350 · Medium · 70%');
  // the picture lost and back: the same preset and the same scale
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const c = document.getElementById('view') as HTMLCanvasElement;
        const ext = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
        c.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 50), { once: true });
        c.addEventListener('webglcontextrestored', () => setTimeout(resolve, 0), { once: true });
        ext.loseContext();
      }),
  );
  expect(await play(0.1, null)).toMatchObject({ width: 560, height: 350, scale: 70 });
  // a scale the player set is left alone; Automatic starts again at full
  await page.evaluate(() => window.__hts!.settings({ renderScale: 80 }));
  expect(await play(10, null)).toMatchObject({ width: 640, height: 400 });
  await page.evaluate(() => window.__hts!.settings({ renderScale: 0 }));
  expect(await play(0.1, null)).toMatchObject({ width: 800, height: 500, scale: 100 });
  // every frame of a change drawn: none is empty (a canvas is emptied when its size changes), down or up
  const frames = (secs: number): Promise<{ widths: number[]; empty: number }> =>
    page.evaluate((secs) => {
      const h = window.__hts!;
      const c = document.getElementById('view') as HTMLCanvasElement;
      const gl = c.getContext('webgl2')!;
      const px = new Uint8Array(4);
      const widths: number[] = [];
      let empty = 0;
      for (let i = 0; i < secs * 60; i++) {
        const was = c.width;
        // drawn only round a change: a frame takes this machine a good part of a second
        const near = i > 0 && h.quality().scale !== Math.round((was / 800) * 100);
        h.advance(1 / 60, 60, { noDraw: !near });
        if (c.width === was) continue;
        widths.push(c.width);
        gl.readPixels(c.width >> 1, c.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (px[0] + px[1] + px[2] === 0) empty++;
      }
      return { widths, empty };
    }, secs);
  expect(await frames(4)).toEqual({ widths: [560], empty: 0 });
  await page.evaluate(() => window.__hts!.forceCost({ script: 2, medium: 5 }));
  // (ten seconds and a look between two raises)
  expect(await frames(45)).toEqual({ widths: [640, 720, 800], empty: 0 });
  // the last sprinkle, alone in its spotlight: the picture keeps its size, however long the frames
  await page.evaluate(() => {
    window.__hts!.fixture('last');
    window.__hts!.overlay('none');
  });
  expect(await play(10, 60)).toMatchObject({ width: 800, height: 500, scale: 100 });
});

test('what the title and the settings say of it lays out cleanly, in English, Turkish and the pseudo-locale', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await title(page, 'script:1,medium:5,high:12');
  await expect(note(page)).toHaveText('Graphics set to Medium for this device. You can change it in Settings.', { timeout: 90_000 });
  for (const lang of ['en', 'tr', 'pseudo'] as const) {
    await page.evaluate((l) => window.__hts!.locale(l), lang);
    await expect(note(page)).toBeVisible();
    expect(await layoutProblems(page), `the title, ${lang}`).toEqual([]);
    // the whole of it in view, with no scrolling
    const b = (await note(page).boundingBox())!;
    expect(b.y + b.height, lang).toBeLessThanOrEqual(720);
    await shot(page, `title-${lang}`);
    await page.click('.title-btn.settings');
    const row = page.locator('.set-section', { has: page.locator('#set-measure') });
    await row.evaluate((el) => el.scrollIntoView({ block: 'end' }));
    if (lang === 'tr') {
      await expect(measured(page)).toHaveText('Otomatik bu cihaz için Orta kaliteyi seçti');
      await expect(row.locator('output')).toHaveText('Otomatik, %100');
    }
    expect(await layoutProblems(page), `the settings, ${lang}`).toEqual([]);
    await shot(page, `settings-graphics-${lang}`);
    await page.keyboard.press('Escape');
  }
});
