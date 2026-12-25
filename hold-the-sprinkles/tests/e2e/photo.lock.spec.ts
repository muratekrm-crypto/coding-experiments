// Photo mode under the browser's own pointer lock (job S-3; full Chromium, *.lock.spec.ts): opened at work it keeps the
// pointer, the mouse looks without a button and its button takes the picture; opened from the break card it asks for the
// pointer; Escape, which the browser keeps for itself, leaves it as it leaves the other screens; and closed with its own
// key at work, play has the pointer still. Everything else of it is photo.spec.ts.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the pointer lock and the state.
test.use({ paint: 'looked at' });

interface St {
  tick: number;
  screen: string | null;
  overlay: string;
  context: string;
  onBreak: boolean;
  locked: boolean;
  running: boolean;
  camera: { yaw: number; pitch: number };
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const camera = (page: Page) => page.evaluate(() => window.__hts!.photo()!);
const tick = (page: Page, secs = 0.1, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
const lock = async (page: Page, held: boolean): Promise<void> => {
  await page.waitForFunction((h) => (document.pointerLockElement !== null) === h && (window.__hts!.state() as unknown as St).locked === h, held);
  await tick(page);
};

test('photo mode under the pointer lock: the mouse looks, its button takes the picture, and play or the break card has it back', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay .btn');
  await lock(page, true);
  await page.mouse.move(600, 400);
  await tick(page);
  const was = await state(page);
  await page.keyboard.press('KeyP');
  await tick(page);
  expect(await state(page)).toMatchObject({ screen: 'photo', context: 'menu', locked: true, running: false });
  const a = await camera(page);
  await page.mouse.move(700, 430, { steps: 4 });
  await tick(page);
  const b = await camera(page);
  expect(b.yaw).toBeLessThan(a.yaw - 0.03);
  expect(b.pitch).toBeLessThan(a.pitch);
  const file = page.waitForEvent('download');
  await page.mouse.down();
  await page.mouse.up();
  await tick(page);
  expect((await file).suggestedFilename()).toMatch(/photo.*\.png$/);
  await page.waitForFunction(() => window.__hts!.photo()!.taken === 1);
  expect((await state(page)).locked, 'and the pointer stays').toBe(true);
  // its own key: straight back to work
  await page.keyboard.press('KeyP');
  await tick(page);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'none', context: 'play', locked: true, running: true });
  expect((await state(page)).camera).toEqual(was.camera);
  // Escape over it: the browser takes the pointer and keeps the key; back as from any other screen
  await page.keyboard.press('KeyP');
  await tick(page);
  await page.evaluate(() => document.exitPointerLock());
  await lock(page, false);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'prompt', running: true });
  await page.click('.overlay .btn');
  await lock(page, true);
  // from the break card: the click on its button gives the pointer, and Escape goes back to the card
  await page.evaluate(() => document.exitPointerLock());
  await lock(page, false);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true });
  await page.click('.overlay-action[data-pause="photo"]');
  await lock(page, true);
  expect(await state(page)).toMatchObject({ screen: 'photo', onBreak: true, running: false });
  await page.evaluate(() => document.exitPointerLock());
  await lock(page, false);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume', onBreak: true, running: false });
  // left with its key instead, the card has its cursor back
  await page.click('.overlay-action[data-pause="photo"]');
  await lock(page, true);
  await page.keyboard.press('KeyP');
  await lock(page, false);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume', onBreak: true });
});
