// The pause menu stops the world; nothing else does (docs/SPEC.md, "Comfort":
// "The catalog and the map do not stop the world; the pause menu does";
// "Screens": back in play means that no menu is open and the world is running,
// with at most a click-to-resume prompt on screen; two presses from anywhere
// close every menu). In the headless shell the pointer is refused, so the game
// looks around by dragging and Escape reaches the page as a key (D120); the
// browser's own Escape under pointer lock is in pause.lock.spec.ts. D123.
// Escape that closes a menu over play (a screen, or the break card) leaves the
// click-to-resume prompt with the world running, in drag-to-look mode as under
// the lock; Escape on the prompt does nothing; the key that opened the map or
// the tickets closes them straight back to play.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { moving, still, type PauseState } from './pause.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

const state = (page: Page): Promise<PauseState> => page.evaluate(() => window.__hts!.state() as unknown as PauseState);
const overlay = async (page: Page): Promise<string> => (await state(page)).overlay;

test('Escape takes a break and the world stands still; Escape again ends it on the prompt; the map does not stop the world', async ({ page }) => {
  // the world runs in real time here, every frame drawn: beside two jobs' browser tests (2026-12-21) a frame took
  // about 1.5 s and the test ran out of the default four minutes at its last click, twice (D382)
  test.setTimeout(480_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // the clock-in card is a prompt: Escape on it does nothing
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  expect(await state(page)).toMatchObject({ overlay: 'start', onBreak: false, running: true });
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
  // Escape again: no menu, the world running, the click-to-resume prompt alone on screen (as under the lock)
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('prompt');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, screen: null });
  await moving(page);
  await expect(card.getByRole('button', { name: 'Click to get back to work' })).toBeVisible();
  await expect(card.locator('.overlay-actions')).toBeHidden();
  // Escape on the prompt does nothing: it is not a menu, and the world is already running
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false });
  await moving(page);
  // a click takes the prompt away: back to work
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect(await state(page)).toMatchObject({ overlay: 'none', running: true });

  // the map does not stop the world, open or closed; its own key closes it straight back to play
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe('map');
  expect((await state(page)).running).toBe(true);
  await moving(page);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect((await state(page)).overlay).toBe('none');
  await moving(page);

  // Escape closes the map to the prompt, the world running; a second Escape opens no menu
  for (const [key, screen] of [['KeyM', 'map'], ['KeyT', 'tickets']] as const) {
    await page.keyboard.press(key);
    await expect.poll(async () => (await state(page)).screen).toBe(screen);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await state(page)).screen).toBe(null);
    expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false, screen: null });
    await moving(page);
    await page.click('.overlay');
    await expect.poll(async () => (await state(page)).context).toBe('play');
  }

  // a break, then a click on the card: back to work
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await still(page);
  await page.click('.overlay .btn');
  await expect.poll(() => overlay(page)).toBe('none');
  expect((await state(page)).running).toBe(true);
  await moving(page);

  // Settings from the break card: still a break under it; Escape back to the card, Escape closes every
  // menu: the prompt, the world running. Another key between the two presses changes nothing.
  for (const between of [null, 'KeyM']) {
    await page.keyboard.press('Escape');
    await expect.poll(() => overlay(page)).toBe('resume');
    await card.getByRole('button', { name: 'Settings' }).click();
    await expect.poll(async () => (await state(page)).screen).toBe('settings');
    await still(page);
    await page.keyboard.press('Escape');
    await expect.poll(() => overlay(page)).toBe('resume');
    expect((await state(page)).screen).toBe(null);
    await still(page);
    if (between) await page.keyboard.press(between);
    await page.keyboard.press('Escape');
    await expect.poll(() => overlay(page)).toBe('prompt');
    expect(await state(page)).toMatchObject({ running: true, onBreak: false, screen: null });
    await moving(page);
    await page.click('.overlay');
    await expect.poll(async () => (await state(page)).context).toBe('play');
  }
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
  await expect.poll(() => overlay(page)).toBe('prompt');
  await moving(page);
  // turned off while the focus is away: the world goes on at once
  await blur();
  await still(page);
  await page.evaluate(() => window.__hts!.settings({ pauseOnBlur: false }));
  await moving(page);
});

test('a hidden click-to-resume card is out of the accessibility tree; shown, it is there (M6-26)', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const resume = page.getByRole('button', { name: 'Click to get back to work' });
  const start = page.getByRole('button', { name: 'Click to clock in' });
  await expect(start).toBeVisible();
  await expect(resume).toHaveCount(0);
  await page.click('.overlay');
  await expect.poll(() => overlay(page)).toBe('none');
  // the fade is 150 ms; once it is over nothing of the card is left to find, and a click goes through it
  await expect(start).toHaveCount(0);
  await expect(resume).toHaveCount(0);
  await expect(page.locator('.overlay')).toHaveCSS('visibility', 'hidden');
  expect(await page.evaluate(() => { const o = document.querySelector('.overlay')!; const r = o.getBoundingClientRect(); return document.elementFromPoint(r.width / 2, r.height / 2)?.closest('.overlay') === null; })).toBe(true);
  // shown again by the break and its second Escape
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('prompt');
  await expect(resume).toBeVisible();
  await page.click('.overlay');
  await expect.poll(() => overlay(page)).toBe('none');
  await expect(resume).toHaveCount(0);
});
