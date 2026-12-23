// The production build opened straight from the disk (`file://`; job M7-13): the browser refuses the page's module
// script there, and the page, which stayed blank, says so and what to do instead, in English and in Turkish, the
// browser's own language first (src/app/fromdisk.ts, put into the page by vite.config.ts). Served, the page shows none
// of it; and with scripts switched off it says what it needs. HTS_FROMDISK_SHOTS=<dir> also writes the pictures there.

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { FROM_DISK, SERVE_COMMAND } from '../../src/app/fromdisk.ts';
import { PROD_URL, expect, test, type ConsoleWatch } from './fixtures.ts';

const SHOTS = process.env.HTS_FROMDISK_SHOTS ?? '';
const PAGE = pathToFileURL(resolve('dist/index.html')).href;

/** The browser's own two refusals (the module script and the style sheet), and nothing else; then they are forgotten. */
function onlyTheRefusals(watch: ConsoleWatch): void {
  const own = watch.problems.filter((p) => !/^\[console\.error\] (?:Access to (?:script|CSS stylesheet) at 'file:\/\/.* has been blocked by CORS policy|Failed to load resource: net::ERR_FAILED)/.test(p));
  expect(own, 'console errors of the page itself').toEqual([]);
  expect(watch.problems.length, 'the browser refused the page\'s parts').toBeGreaterThan(0);
  watch.problems.length = 0;
}

for (const locale of ['en-US', 'tr-TR']) {
  test.describe(`opened from the disk by a browser in ${locale}`, () => {
    test.use({ locale });
    test('the page says why it cannot start and what to do instead, in both languages', async ({ page, watch }) => {
      await page.goto(PAGE);
      const said = page.locator('#from-disk');
      await expect(said).toBeVisible();
      const words = locale === 'tr-TR' ? [...FROM_DISK].reverse() : FROM_DISK;
      await expect(said.locator('h1')).toHaveText(words.map((w) => w.title));
      await expect(said.locator('p')).toHaveText(words.flatMap((w) => w.lines));
      expect(await said.locator('section').evaluateAll((all) => all.map((s) => (s as HTMLElement).lang))).toEqual(words.map((w) => w.lang));
      expect(await said.textContent()).toContain(SERVE_COMMAND);
      // over the empty page, readable without the style sheet, nothing cut off
      for (const p of await said.locator('p').all()) {
        await expect(p).toBeInViewport({ ratio: 1 });
        expect(await p.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
      }
      if (SHOTS) {
        mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: `${SHOTS}/from-disk-${locale.slice(0, 2)}.png` });
      }
      onlyTheRefusals(watch);
    });
  });
}

test('served, the page shows none of it and starts the game; with scripts off it says what it needs', async ({ page, browser }) => {
  await page.goto(PROD_URL);
  await expect(page.locator('.title-screen')).toBeVisible();
  await expect(page.locator('#from-disk')).toHaveCount(0);
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const plain = await ctx.newPage();
  await plain.goto(PROD_URL);
  await expect(plain.locator('noscript p')).toHaveText([EN['app.noScript'], TR['app.noScript']]);
  await expect(plain.locator('noscript p').first()).toBeVisible();
  await expect(plain.locator('#from-disk')).toHaveCount(0);
  await ctx.close();
});
