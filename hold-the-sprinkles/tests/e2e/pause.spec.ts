// The pause menu stops the world; nothing else does (docs/SPEC.md, "Comfort":
// "The catalog and the map do not stop the world; the pause menu does";
// "Screens": back in play means that no menu is open and the world is running,
// with at most a click-to-resume prompt on screen; two presses from anywhere
// close every menu). In the headless shell the pointer is refused, so the game
// looks around by dragging and Escape reaches the page as a key (D120); the
// browser's own Escape under pointer lock is in pause.lock.spec.ts. D123.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { moving, still, type PauseState } from './pause.ts';

const state = (page: Page): Promise<PauseState> => page.evaluate(() => window.__hts!.state() as unknown as PauseState);
const overlay = async (page: Page): Promise<string> => (await state(page)).overlay;

test('Escape takes a break and the world stands still; Escape again ends it; the map does not stop the world', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // clock in with a real click; the shell refuses the pointer, so dragging looks around
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, overlay: 'none' });
  await moving(page);

  // Escape: the break card, and the world stands still under it
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  expect((await state(page)).onBreak).toBe(true);
  await still(page);
  const card = page.locator('.overlay');
  await expect(card.locator('.overlay-title')).toHaveText('On break');
  await expect(card.locator('.overlay-sub')).toHaveText('The sprinkles will wait.');
  for (const name of ['Settings', 'Export this shift', 'Save and clock out']) await expect(card.getByRole('button', { name })).toBeVisible();
  // the window getting the focus back does not end a break
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await still(page);
  // the map's key does nothing on the break card: it is a menu of its own
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(200);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume' });
  // Escape again: back in play, no menu and no prompt, the world running
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('none');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, context: 'play' });
  await moving(page);

  // the map does not stop the world, open or closed
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe('map');
  expect((await state(page)).running).toBe(true);
  await moving(page);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await moving(page);

  // a break, then a click on the card: back to work
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await still(page);
  await page.click('.overlay .btn');
  await expect.poll(() => overlay(page)).toBe('none');
  expect((await state(page)).running).toBe(true);
  await moving(page);

  // Settings from the break card: still a break under it; Escape back to the card, Escape back to work
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await card.getByRole('button', { name: 'Settings' }).click();
  await expect.poll(async () => (await state(page)).screen).toBe('settings');
  await still(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  expect((await state(page)).screen).toBe(null);
  await still(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('none');
  expect((await state(page)).running).toBe(true);
  await moving(page);
});


test('losing the focus stops nothing, unless Pause on focus loss is on; getting it back ends no break', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  const blur = (): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event('blur')));
  const focus = (): Promise<void> => page.evaluate(() => void window.dispatchEvent(new Event('focus')));
  // off, as it starts: the window losing the focus changes nothing
  await blur();
  expect((await state(page)).running).toBe(true);
  await moving(page);
  await focus();
  // on: the world stands still while the focus is elsewhere (no card), and goes on when it is back
  await page.evaluate(() => window.__hts!.settings({ pauseOnBlur: true }));
  await blur();
  await still(page);
  expect((await state(page)).overlay).toBe('none');
  await focus();
  await moving(page);
  // a break, the focus away and back: still a break
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await blur();
  await focus();
  await still(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('none');
  await moving(page);
  // turned off while the focus is away: the world goes on at once
  await blur();
  await still(page);
  await page.evaluate(() => window.__hts!.settings({ pauseOnBlur: false }));
  await moving(page);
});
