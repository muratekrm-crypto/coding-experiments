// The Employee Handbook (ONB-004, ONB-005, UI-017, FIC-005). Its key opens it on
// the controls page, which lists every control as it is bound at that moment;
// one press of Escape closes it. A page is issued when its system appears: one
// hint names it, and the break card's Handbook button carries a still dot until
// the page has been opened. From the break card the handbook opens over the card
// and closing it goes back there, the world still standing. Pages read stay read
// in the saved shift. With a gamepad (no button is free for the handbook) the
// hint points to the break card, A opens it there, the d-pad turns the pages and
// B goes back to the card. Keys are pressed, buttons clicked and the gamepad's
// buttons held for real; the hooks stage a purchase, the clock and observe.

import type { Page } from '@playwright/test';
import { HANDBOOK } from '../../src/content/handbook.ts';
import { expect, test } from './fixtures.ts';

interface FakePad {
  id: string;
  index: number;
  connected: boolean;
  mapping: string;
  timestamp: number;
  axes: number[];
  buttons: { pressed: boolean; touched: boolean; value: number }[];
}

type PadWindow = Window & { __pad?: FakePad };

/** In the page, before it loads: one standard gamepad, connected and idle, that the test presses. */
function plugInPad(): void {
  const pad: FakePad = {
    id: 'test pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    timestamp: 0,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
  };
  (window as PadWindow).__pad = pad;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
}

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

/** Start or continue a shift with a click on the title, then stop the display clock: frames happen only through advance(). */
async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    window.__hts!.advance(0.1, 10);
  });
}

/** Press a key, then let frames pass (the clock is frozen) until the expected screen is open, or none. */
async function pressFor(page: Page, key: string, screen: string | null): Promise<void> {
  await page.keyboard.press(key);
  await expect
    .poll(() =>
      page.evaluate(() => {
        window.__hts!.advance(0.1, 10);
        return window.__hts!.state().screen;
      }),
    )
    .toBe(screen);
}

/**
 * Let display time pass (the clock is frozen), a second at each look, until the hint under the
 * counter says this: a hint that is queued waits for the one on screen to go.
 */
async function hintSays(page: Page, text: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        window.__hts!.advance(1, 4);
        return document.querySelector('.hint.show')?.textContent ?? '';
      }),
    )
    .toBe(text);
}

/** Every hint shown over the next few seconds of display time, looked at every quarter second. */
const hintsFor = (page: Page, seconds: number) =>
  page.evaluate((secs) => {
    const seen = new Set<string>();
    for (let i = 0; i < secs * 4; i++) {
      window.__hts!.advance(0.25, 4);
      const h = document.querySelector('.hint.show');
      if (h) seen.add(h.textContent ?? '');
    }
    return [...seen];
  }, seconds);

/** The drawn arrows in an element, in order (the bundled fonts have none, so key caps draw them). */
const arrowsIn = (page: Page, selector: string) =>
  page.locator(`${selector} .icon-arrow`).evaluateAll((list) => list.map((e) => (e.getAttribute('class') ?? '').replace(/.*arrow-(\w+).*/, '$1')));

/** Hold a gamepad button for a frame, then let it go for a frame. */
async function padPress(page: Page, button: number): Promise<void> {
  await page.evaluate((b) => {
    const pad = (window as PadWindow).__pad!;
    pad.buttons[b] = { pressed: true, touched: true, value: 1 };
    window.__hts!.advance(1 / 60, 60);
    pad.buttons[b] = { pressed: false, touched: false, value: 0 };
    window.__hts!.advance(1 / 60, 60);
  }, button);
}

const peek = (page: Page) => page.evaluate(() => window.__hts!.handbook());
const state = (page: Page) => page.evaluate(() => window.__hts!.state() as { screen: string | null; overlay: string; onBreak: boolean; running: boolean });
const cell = (page: Page, row: string, col: 'hb-kbm' | 'hb-pad') => page.locator(`.hb-controls tr[data-row="${row}"] .${col}`).innerText();
const dotted = (page: Page) => page.evaluate(() => document.querySelector('.overlay-action[data-pause="handbook"]')!.classList.contains('has-new'));

/** Stage the brush's arrival: the two purchases it needs, then the brush (the player starts at the Pass). */
const buyBrush = (page: Page) =>
  page.evaluate(() => {
    const h = window.__hts!;
    h.grant(5_000_000);
    for (const id of ['tweezers.speed', 'carry.apron', 'brush.unlock']) if (!h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
    h.advance(0.1, 10);
  });

const FROM_START = ['controls', 'job', 'contract', 'locker', 'tickets', 'tiles', 'zones', 'map', 'clock'];

test('its key opens the Employee Handbook on the controls page, as the keys are bound; one Escape closes it', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');

  await pressFor(page, 'KeyH', 'handbook');
  const v = await peek(page);
  expect(v.page).toBe('controls');
  // the pages issued from the start; the rest of the binder, up to the handbook's last page as its table
  // stands (it grows with the game), folded into one line of the index
  expect(v.issued).toEqual(FROM_START);
  expect(v.unread).toEqual([]);
  expect(v.index).toHaveLength(FROM_START.length + 1);
  expect(v.index.at(-1)).toBe(`Pages ${FROM_START.length + 1} to ${HANDBOOK.length}: not yet issued`);
  await expect(page.locator('.hb-sheet .hb-title')).toHaveText('Controls');
  // a row for every control but the fork's, which is not owned yet
  await expect(page.locator('.hb-controls tbody tr')).toHaveCount(18);
  await expect(page.locator('.hb-controls tr[data-row="fork"]')).toHaveCount(0);
  expect(await cell(page, 'walk', 'hb-kbm')).toMatch(/^W\s*A\s*S\s*D\s*\/\s*$/);
  expect(await arrowsIn(page, '.hb-controls tr[data-row="walk"] .hb-kbm')).toEqual(['up', 'left', 'down', 'right']);
  expect(await cell(page, 'walk', 'hb-pad')).toBe('Left stick');
  expect(await cell(page, 'handbook', 'hb-kbm')).toBe('H');
  expect(await cell(page, 'handbook', 'hb-pad')).toBe('–');
  expect(await cell(page, 'pause', 'hb-pad')).toBe('Menu');

  // right turns the page, left turns it back
  await page.keyboard.press('KeyD');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect((await peek(page)).page).toBe('job');
  await page.keyboard.press('KeyA');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect((await peek(page)).page).toBe('controls');

  // the handbook's key moved to J: the page says so at once, J opens and closes it, H does nothing
  await page.evaluate(() => window.__hts!.settings({ bindings: { handbook: ['key:KeyJ'] } }));
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect(await cell(page, 'handbook', 'hb-kbm')).toBe('J');
  // Escape closes it to the click-to-resume prompt, the world running; the screens' keys still work there
  await pressFor(page, 'Escape', null);
  expect(await state(page)).toMatchObject({ overlay: 'prompt', running: true });
  await page.keyboard.press('KeyH');
  await page.evaluate(() => window.__hts!.advance(0.2, 10));
  expect((await state(page)).screen).toBeNull();
  await pressFor(page, 'KeyJ', 'handbook');
  await pressFor(page, 'KeyJ', null);
});

test('a page is issued when its system appears: one hint, a still dot on the break card until it is read, and read it stays', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  expect(await dotted(page)).toBe(false);

  await buyBrush(page);
  await hintSays(page, 'New page in the Employee Handbook: The brush. Press H to read it.');
  expect((await peek(page)).unread).toEqual(['brush']);

  // the break card: its Handbook button carries a dot that does not move
  await pressFor(page, 'Escape', null);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true, running: false });
  expect(await dotted(page)).toBe(true);
  const dot = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('.overlay-action[data-pause="handbook"]')!, '::after');
    return { content: cs.content, animation: cs.animationName, transition: cs.transitionDuration };
  });
  expect(dot.content).not.toBe('none');
  expect(dot.animation).toBe('none');

  // the button opens the handbook over the card, on the new page; the world still stands
  await page.click('.overlay-action[data-pause="handbook"]');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect(await state(page)).toMatchObject({ screen: 'handbook', onBreak: true, running: false });
  const v = await peek(page);
  expect(v.page).toBe('brush');
  expect(v.unread).toEqual([]);
  await expect(page.locator('.hb-sheet .hb-title')).toHaveText('The brush');
  await expect(page.locator('.hb-sheet .hb-rule')).toHaveText(/^Rule \d+\. /);
  await expect(page.locator('.hb-tab.current')).toContainText('The brush');

  // down reads on: the brush is the last page issued, so it stays; left goes back a page
  await page.keyboard.press('KeyS');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect((await peek(page)).page).toBe('brush');
  await page.keyboard.press('KeyA');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect((await peek(page)).page).toBe('clock');

  // one Escape: back to the break card, the dot gone; another: no menu, the world running behind the
  // click-to-resume prompt
  await pressFor(page, 'Escape', null);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true, running: false });
  expect(await dotted(page)).toBe(false);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect(await state(page)).toMatchObject({ overlay: 'prompt', onBreak: false, running: true });

  // the shift remembers what was read: after a reload and Continue, no dot and no hint
  await page.evaluate(async () => {
    if (!(await window.__hts!.save())) throw new Error('the save failed');
  });
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await clockIn(page, '.title-btn.continue');
  expect((await peek(page)).unread).toEqual([]);
  expect(await dotted(page)).toBe(false);
  expect((await hintsFor(page, 12)).filter((h) => h.includes('Employee Handbook'))).toEqual([]);
});

test('with a gamepad the hint points to the break card; A opens the handbook there, the d-pad turns it, B goes back to the card', async ({ page }) => {
  await page.addInitScript(plugInPad);
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  // the right stick nudged: the gamepad is the device in use
  await page.evaluate(() => {
    const pad = (window as PadWindow).__pad!;
    pad.axes[2] = 0.4;
    window.__hts!.advance(1 / 60, 60);
    pad.axes[2] = 0;
    window.__hts!.advance(1 / 60, 60);
  });

  await buyBrush(page);
  await hintSays(page, 'New page in the Employee Handbook: The brush. It is on the break card (Menu).');

  // Menu: the break card; down twice reaches its Handbook button (under the resume button); A presses it
  await padPress(page, 9);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true });
  await padPress(page, 13);
  await padPress(page, 13);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.pause)).toBe('handbook');
  await padPress(page, 0);
  expect(await state(page)).toMatchObject({ screen: 'handbook', onBreak: true, running: false });
  expect((await peek(page)).page).toBe('brush');
  // the help line names the gamepad's buttons: the d-pad's four (drawn arrows) and B
  expect(await arrowsIn(page, '.hb-menu .menu-help')).toEqual(['up', 'down', 'left', 'right']);
  await expect(page.locator('.hb-menu .menu-help')).toHaveText(/^D\s*D\s*Read · D\s*D\s*Turn the page · B\s*Close$/);

  // the d-pad turns the page back and on
  await padPress(page, 14);
  expect((await peek(page)).page).toBe('clock');
  await padPress(page, 15);
  expect((await peek(page)).page).toBe('brush');

  // B: back to the break card and no further; B again: back to work
  await padPress(page, 1);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume', onBreak: true, running: false });
  await padPress(page, 1);
  expect(await state(page)).toMatchObject({ overlay: 'none', onBreak: false, running: true });
});
