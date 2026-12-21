// The performance overlay and the run log, for the person with real hardware
// (docs/SPEC.md: "A performance overlay behind a key and a setting: frame time
// (median and 95th percentile), tick time, draw calls, triangles, live
// instances, long frames" and "A local run log: the time of every purchase,
// unlock, zone and milestone, and the rates once a minute ... can be exported
// as a file"). The overlay is read while the game runs on its own clock (the
// frame callback, not the tests' stepped one): each figure is a number in a
// plausible range, a frame slowed on purpose is counted as long, and its key
// and its setting both turn it on. The run log's file has the new lines. The
// production build has the overlay too.
//
// HTS_PERF_SHOTS=1 also writes the pictures of docs/screenshots/m7/perf/ to artifacts/perf/.

import { mkdirSync, readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { LONG_FRAME_MS, PERF_WINDOW_MS } from '../../src/ui/perf.ts';
import { PROD_URL, expect, layoutProblems, test } from './fixtures.ts';

const SHOTS = !!process.env.HTS_PERF_SHOTS;
const OUT = 'artifacts/perf';

/** A fresh shift, out of the click-to-resume card, the game on its own clock. */
async function start(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.click('.overlay');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().context)).toBe('play');
}

/** The overlay's figures, as it writes them on its box. */
async function figures(box: Locator): Promise<Record<string, number>> {
  const d = await box.evaluate((el) => ({ ...(el as HTMLElement).dataset }));
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [k, Number(v)]));
}

/** Wait until the overlay has redrawn its numbers at least once more (twice a second). */
async function redrawn(box: Locator): Promise<Record<string, number>> {
  const before = await box.getAttribute('data-window-ms');
  await expect.poll(() => box.getAttribute('data-window-ms'), { timeout: 10_000 }).not.toBe(before);
  return figures(box);
}

function plausible(f: Record<string, number>): void {
  for (const [k, v] of Object.entries(f)) expect(Number.isFinite(v), k).toBe(true);
  expect(f.frames).toBeGreaterThan(0);
  expect(f.windowMs).toBeGreaterThan(0);
  // the window ends with the frame that passes its length: in software rendering a frame can take a second or more
  expect(f.windowMs).toBeLessThanOrEqual(PERF_WINDOW_MS + f.p95Ms + 5000);
  expect(f.medianMs).toBeGreaterThan(0);
  expect(f.medianMs).toBeLessThanOrEqual(f.p95Ms);
  expect(f.p95Ms).toBeLessThan(10_000);
  expect(f.fps).toBeGreaterThan(0);
  expect(f.fps).toBeLessThan(1000);
  expect(f.long).toBeGreaterThanOrEqual(0);
  expect(f.long).toBeLessThanOrEqual(f.longAll);
  // the rules ran: a tick costs something, under a frame, and they take a share of the frame's time
  expect(f.tps).toBeGreaterThan(0);
  expect(f.tps).toBeLessThan(70);
  expect(f.tickMs).toBeGreaterThan(0);
  expect(f.tickMs).toBeLessThan(f.p95Ms);
  expect(f.tickShare).toBeGreaterThan(0);
  expect(f.tickShare).toBeLessThanOrEqual(100);
  expect(f.scriptMs).toBeGreaterThan(0);
  expect(f.drawMs).toBeGreaterThan(0);
  expect(f.calls).toBeGreaterThan(5);
  expect(f.calls).toBeLessThan(1000);
  expect(f.triangles).toBeGreaterThan(1000);
  // the sprinkle pieces near the player are some of the instances drawn, at the test preset not many
  expect(f.pieces).toBeGreaterThan(0);
  expect(f.instances).toBeGreaterThanOrEqual(f.pieces);
  expect(f.instances).toBeLessThan(150_000);
}

test('the performance overlay: its key turns it on, every figure the brief names is a number in range, and a slow frame is counted as long', async ({ page }) => {
  await start(page);
  const box = page.locator('.hud-perf');
  await expect(box).toBeHidden();
  await page.keyboard.press('Backquote');
  await expect(box).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').perfOverlay)).toBe(true);
  // a second and a half of frames on the game's own clock
  await page.waitForTimeout(1500);
  const f = await redrawn(box);
  plausible(f);
  // the lines a person reads: eight of them, each with a number
  const lines = await box.locator('.perf-line').allTextContents();
  expect(lines).toHaveLength(8);
  for (const l of lines) expect(l, l).toMatch(/\d/);
  expect(lines[0]).toContain('median');
  expect(lines[1]).toMatch(/^95% of frames under [\d.,]+ ms$/);
  expect(lines[2]).toContain(`Over ${LONG_FRAME_MS} ms:`);
  expect(lines[5]).toContain('draw calls');
  expect(lines[6]).toContain('live instances');
  // a frame held up on purpose (the page's thread kept busy) is a long frame, in the window and in all
  await page.evaluate((ms) => {
    const until = performance.now() + ms;
    while (performance.now() < until) {
      /* busy */
    }
  }, LONG_FRAME_MS * 4);
  await page.waitForTimeout(700);
  const g = await redrawn(box);
  expect(g.longAll).toBeGreaterThan(f.longAll);
  expect(g.long).toBeGreaterThanOrEqual(1);
  expect(g.p95Ms).toBeGreaterThanOrEqual(g.medianMs);
  expect(await layoutProblems(page)).toEqual([]);
  if (SHOTS) {
    mkdirSync(OUT, { recursive: true });
    await page.waitForTimeout(5500);
    await redrawn(box);
    await page.screenshot({ path: `${OUT}/overlay-1280x800-en.jpg`, type: 'jpeg', quality: 88 });
  }
  // and the key turns it off; nothing is timed while it is off
  await page.keyboard.press('Backquote');
  await expect(box).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').perfOverlay)).toBe(false);
});

test('the performance overlay: its setting turns it on from the break card, with every figure in range', async ({ page }) => {
  await start(page);
  const box = page.locator('.hud-perf');
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().overlay)).toBe('resume');
  await page.click('.overlay-action[data-pause="settings"]');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().screen)).toBe('settings');
  await page.locator('#set-perfOverlay').scrollIntoViewIfNeeded();
  await page.click('#set-perfOverlay');
  await expect(page.locator('#set-perfOverlay')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().screen)).toBeNull();
  await page.click('.overlay .btn');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().overlay)).toBe('none');
  await expect(box).toBeVisible();
  await page.waitForTimeout(1500);
  plausible(await redrawn(box));
});

test.describe('in a browser set to Turkish', () => {
  test.use({ locale: 'tr-TR' });
  test('the performance overlay speaks Turkish, with the same figures', async ({ page }) => {
    await start(page);
    const box = page.locator('.hud-perf');
    await page.keyboard.press('Backquote');
    await expect(box).toBeVisible();
    await page.waitForTimeout(1500);
    plausible(await redrawn(box));
    const lines = await box.locator('.perf-line').allTextContents();
    expect(lines[0]).toContain('ortanca');
    expect(lines[1]).toMatch(/^Karelerin %95'i [\d.,]+ ms altında$/);
    expect(lines[5]).toContain('çizim çağrısı');
    expect(await layoutProblems(page)).toEqual([]);
    if (SHOTS) {
      mkdirSync(OUT, { recursive: true });
      await page.waitForTimeout(5500);
      await redrawn(box);
      await page.screenshot({ path: `${OUT}/overlay-1280x800-tr.jpg`, type: 'jpeg', quality: 88 });
    }
  });
});

test('the run log comes out of the Time Clock with its new lines: the unlock after its purchase, the milestone, and each minute\'s rates by source @check', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.grant(5_000_000);
    for (const item of ['tweezers.speed', 'carry.apron', 'brush.unlock']) if (!h.command({ t: 'buy', item })) throw new Error(`${item} refused`);
    h.advance(0.1, 10); // the purchases reach the run log, and the brush's page with them
    h.crewRemove(1200); // the ants' work, through the rules: the first rung of the ladder is passed
    h.advance(0.1, 10);
    h.stepTicks(61 * 60, {}); // a minute of play, not drawn
    h.advance(0.1, 10); // the next frame writes the minute's total line
    h.overlay('none');
    h.screen('clock');
  });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.screen.timeclock .menu-link[data-key="clock.exportLog"]')]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-run-log-0h01m\.csv$/);
  const lines = readFileSync(await download.path(), 'utf8').trim().split('\n');
  const head = lines[0].split(',');
  const col = (name: string): number => head.indexOf(name);
  const rows = lines.slice(1).map((l) => l.split(','));
  for (const r of rows) expect(r).toHaveLength(head.length);
  const of = (kind: string): string[][] => rows.filter((r) => r[col('event')] === kind);
  // bought, then unlocked: the brush's page at the same second as its purchase
  const buy = of('buy').find((r) => r[col('what')] === 'brush.unlock');
  const unlock = of('unlock').find((r) => r[col('what')] === 'brush');
  expect(buy && unlock).toBeTruthy();
  expect(unlock![col('seconds')]).toBe(buy![col('seconds')]);
  expect(rows.indexOf(unlock!)).toBeGreaterThan(rows.indexOf(buy!));
  expect(of('milestone').map((r) => [r[col('what')], r[col('stars')]])).toEqual([['1000 removed', '1']]);
  // the minute's rates: the ants' sprinkles a second over its span, and all of them together
  const [total] = of('total');
  const span = Number(total[col('span_s')]);
  expect(span).toBeGreaterThanOrEqual(60);
  // (the ants' share takes whole cells, so a few more than asked for)
  const ants = Number(total[col('ants_sprinkles_per_s')]) * span;
  expect(ants).toBeGreaterThanOrEqual(1200 - 0.01 * span);
  expect(ants).toBeLessThan(1300);
  expect(Number(total[col('all_sprinkles_per_s')])).toBeGreaterThanOrEqual(Number(total[col('ants_sprinkles_per_s')]));
  expect(Number(total[col('ants_usd_per_min')])).toBeGreaterThan(0);
  // no clock time in the file but the session's date
  expect(lines.join('\n').match(/T\d\d:\d\d/g)).toHaveLength(1);
});

test('the production build has the overlay too: its key works on the title, and the setting is kept', async ({ page }) => {
  await page.goto(PROD_URL);
  await page.waitForSelector('.title-btn.new');
  expect(await page.evaluate(() => (window as unknown as { __hts?: unknown }).__hts === undefined)).toBe(true);
  await expect(page.locator('.hud-perf')).toHaveCount(1);
  await page.keyboard.press('Backquote');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').perfOverlay)).toBe(true);
});
