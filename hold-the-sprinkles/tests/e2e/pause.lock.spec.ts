// The pause key under pointer lock (docs/SPEC.md, "Pointer lock"): Escape takes
// the lock away before the page hears the key, so a lock lost while it is still
// wanted and the window has the focus is the pause key: the break card, and the
// world stands still. A lock lost with the focus, or refused, is no pause: a
// click-to-resume prompt, and the world runs on. Escape that closes a menu over
// play (the break card, a screen) does not take the lock back: the world runs at
// once behind the click-to-resume prompt, and a click takes the pointer. Escape
// on the prompt does nothing, so two presses from anywhere close every menu
// ("Screens"). The key that opened the map closes it straight back to play,
// taking the lock again (the page, not Escape, released it). Runs in full
// Chromium (*.lock.spec.ts), where the pointer lock is real. D123.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { moving, still, type PauseState } from './pause.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the pointer lock and the state.
test.use({ paint: 'looked at' });

const state = (page: Page): Promise<PauseState> => page.evaluate(() => window.__hts!.state() as unknown as PauseState);
const overlay = async (page: Page): Promise<string> => (await state(page)).overlay;
const lockHeld = (page: Page): Promise<unknown> => page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });

test('the browser taking the pointer is a break; Escape on the break card leaves a prompt with the world running; focus lost is no break', async ({ page }) => {
  // 5.5 minutes of its 6 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(660_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.getByRole('button', { name: /clock in/i }).click();
  await lockHeld(page);
  await expect.poll(async () => (await state(page)).locked).toBe(true);
  expect(await state(page)).toMatchObject({ running: true, overlay: 'none' });
  await moving(page);

  // Escape: the browser takes the pointer and keeps the key. A test cannot press the browser's own
  // Escape, so the pointer is given back the way the browser does it: still wanted, window focused.
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(() => overlay(page)).toBe('resume');
  expect((await state(page)).onBreak).toBe(true);
  await still(page);

  // Escape on the break card reaches the page: the break is over and the world runs; the prompt
  // waits for the click a new lock needs, and offers nothing else
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('prompt');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, locked: false });
  await moving(page);
  const prompt = page.locator('.overlay');
  await expect(prompt.getByRole('button', { name: 'Click to get back to work' })).toBeVisible();
  await expect(prompt.locator('.overlay-actions')).toBeHidden();
  await expect(prompt.locator('.overlay-title')).toBeHidden();
  // Escape on the prompt does nothing: it is not a menu, and the world is already running
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false, locked: false });
  await moving(page);
  // a click on the prompt takes the pointer and gets back to work
  await page.click('.overlay .btn');
  await lockHeld(page);
  await expect.poll(() => overlay(page)).toBe('none');
  await moving(page);
  // a break again, and a click on the break card: the pointer, and back to work
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(() => overlay(page)).toBe('resume');
  await still(page);
  await page.click('.overlay .btn');
  await lockHeld(page);
  await expect.poll(() => overlay(page)).toBe('none');
  await moving(page);

  // the map's key: the map gives the pointer back and the world runs on; the same key closes it
  // straight back to play, the lock taken again without a click (the page released it, not Escape)
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe('map');
  expect(await state(page)).toMatchObject({ running: true, locked: false });
  await moving(page);
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await lockHeld(page);
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect(await state(page)).toMatchObject({ overlay: 'none', locked: true, running: true });

  // Escape from the map and from the tickets (real keys): the screen closes and the lock is not
  // taken back; the world runs behind the prompt, and a second Escape opens no menu
  for (const [key, screen] of [['KeyM', 'map'], ['KeyT', 'tickets']] as const) {
    await page.keyboard.press(key);
    await expect.poll(async () => (await state(page)).screen).toBe(screen);
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await state(page)).screen).toBe(null);
    await page.waitForTimeout(300);
    expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false, locked: false });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true, onBreak: false, locked: false, screen: null });
    await moving(page);
    await page.click('.overlay .btn');
    await lockHeld(page);
    await expect.poll(() => overlay(page)).toBe('none');
  }

  // Settings over the break card: Escape back to the card, Escape again closes every menu: the
  // prompt, the world running, no lock until the click
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(() => overlay(page)).toBe('resume');
  await prompt.getByRole('button', { name: 'Settings' }).click();
  await expect.poll(async () => (await state(page)).screen).toBe('settings');
  await still(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('resume');
  await still(page);
  await page.keyboard.press('Escape');
  await expect.poll(() => overlay(page)).toBe('prompt');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, locked: false, screen: null });
  await moving(page);
  await page.click('.overlay .btn');
  await lockHeld(page);
  await expect.poll(() => overlay(page)).toBe('none');

  // the pointer lost with the focus (another window came forward): no break, the prompt, the world runs on
  await page.evaluate(() => {
    document.hasFocus = () => false;
    document.exitPointerLock();
  });
  await expect.poll(() => overlay(page)).toBe('prompt');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false });
  await moving(page);
  await page.evaluate(() => {
    delete (document as { hasFocus?: unknown }).hasFocus;
  });
  await page.click('.overlay .btn');
  await lockHeld(page);
  await expect.poll(() => overlay(page)).toBe('none');

  // the map gives the pointer back and the world runs on; closing it asks for the pointer again,
  // and when that is refused the prompt is left, the world still running
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe('map');
  expect((await state(page)).running).toBe(true);
  await moving(page);
  await page.evaluate(() => {
    Element.prototype.requestPointerLock = function (): Promise<void> {
      queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
      return Promise.reject(new DOMException('refused for the test', 'NotAllowedError'));
    } as typeof Element.prototype.requestPointerLock;
  });
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await expect.poll(() => overlay(page)).toBe('prompt');
  expect(await state(page)).toMatchObject({ running: true, onBreak: false, locked: false });
  await moving(page);
});

test('a click on the break card straight after Escape, while the browser still refuses the pointer: back at work with it, not dragging to look', async ({ page }) => {
  // What Chromium does after the player's own Escape, as seen in a real window with a real key (job M7-26): for a second and a
  // quarter every request is refused with these words. The test's Escape is no key, so the refusal is staged with it.
  await page.addInitScript(() => {
    const ask = Element.prototype.requestPointerLock;
    const w = window as unknown as { __escaped: number; __refused: number };
    w.__escaped = -Infinity;
    w.__refused = 0;
    Element.prototype.requestPointerLock = function (this: Element, o?: PointerLockOptions): Promise<void> {
      if (performance.now() - w.__escaped >= 1250) return ask.call(this, o) as unknown as Promise<void>;
      w.__refused++;
      return Promise.reject(new DOMException('Pointer lock cannot be acquired immediately after the user has exited the lock.', 'SecurityError'));
    } as typeof Element.prototype.requestPointerLock;
  });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.getByRole('button', { name: /clock in/i }).click();
  await lockHeld(page);
  await expect.poll(async () => (await state(page)).locked).toBe(true);
  // the page's clock says when: the click comes in the same task as the card, far within the second and a quarter
  await page.evaluate(() => {
    const w = window as unknown as { __escaped: number; __took: number };
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== null) w.__took = performance.now() - w.__escaped;
      else (document.querySelector('.overlay .btn') as HTMLElement).click();
    });
    w.__escaped = performance.now();
    document.exitPointerLock();
  });
  await lockHeld(page);
  await expect.poll(() => overlay(page)).toBe('none');
  const s = (await page.evaluate(() => window.__hts!.state())) as unknown as { dragLook: boolean; locked: boolean; context: string };
  expect(s).toMatchObject({ dragLook: false, locked: true, context: 'play' });
  const { refused, took } = await page.evaluate(() => {
    const w = window as unknown as { __refused: number; __took: number };
    return { refused: w.__refused, took: w.__took };
  });
  expect(refused, 'refused at first').toBeGreaterThan(0);
  expect(took).toBeGreaterThanOrEqual(1250);
  await moving(page);
});
