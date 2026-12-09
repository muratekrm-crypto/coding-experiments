import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROD_URL, expect, test } from './fixtures.ts';

test('the page boots with a WebGL 2 canvas @check', async ({ page }) => {
  await page.goto('./?test=1');
  await page.waitForFunction(() => !!window.__hts);
  const info = await page.evaluate(() => window.__hts!.info);
  expect(info.webgl2).toBe(true);
  expect(await page.title()).toBe('Hold the Sprinkles');
});

test('the production build contains no test hooks @check', async ({ page }) => {
  // 1. no trace of the hook module in the built files
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  const files = walk('dist').filter((f) => /\.(js|html|css)$/.test(f));
  expect(files.length).toBeGreaterThan(0);
  for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toContain('hts-test-hooks');
  // 2. and nothing on window when the production build runs
  await page.goto(PROD_URL + '?test=1');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => typeof window.__hts)).toBe('undefined');
});
