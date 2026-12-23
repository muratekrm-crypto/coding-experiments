// The pointer lock taken away and given back in the middle of things (docs/SPEC.md, "Known failures", "Input that breaks
// when pointer lock changes"; VER-060, job M7-13): lost while a key is held, while the button is held, while the mouse
// moves, while a menu opens; asked for and no longer wanted by the time the browser gives it. Nothing goes on by itself,
// nothing sticks, and nothing the mouse does over a menu turns the view. Full Chromium, where the lock is real
// (*.lock.spec.ts); the game's clock is frozen and stepped, so only the browser's own answers are waited for. The cards
// and prompts themselves are pause.lock.spec.ts.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { IN_ZONE, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the pointer lock and the state.
test.use({ paint: 'looked at' });

interface St {
  screen: string | null;
  overlay: string;
  context: string;
  onBreak: boolean;
  locked: boolean;
  running: boolean;
  held: string[];
  strokes: number;
  removedBy: number[];
  player: { dist: number };
  camera: { yaw: number; pitch: number };
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const tick = (page: Page, secs = 0.1, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
/** The page has the pointer, or has not; and the game knows it. */
const lock = async (page: Page, held: boolean): Promise<void> => {
  await page.waitForFunction((h) => (document.pointerLockElement !== null) === h && (window.__hts!.state() as unknown as St).locked === h, held);
  await tick(page);
};
/** The browser's own Escape: it takes the pointer and keeps the key (a test cannot press it; pause.lock.spec.ts). */
const browserEscape = async (page: Page): Promise<void> => {
  await page.evaluate(() => document.exitPointerLock());
  await lock(page, false);
};
const walked = async (page: Page, secs = 0.5): Promise<number> => {
  const a = (await state(page)).player.dist;
  await tick(page, secs);
  return (await state(page)).player.dist - a;
};
/** The mouse moved over the page as a hand does it. */
const wave = async (page: Page): Promise<void> => {
  await page.mouse.move(420, 300);
  await page.mouse.move(820, 460, { steps: 8 });
};

async function begin(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay .btn');
  await lock(page, true);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), `${own([['brush.unlock', 1], ['carry.apron', 5]])}\n past();\n${IN_ZONE(1, 1.5)}\n h.command({ t: 'tool', tool: 1 }); h.look(0, -1);`);
  await tick(page);
  expect(await state(page)).toMatchObject({ context: 'play', overlay: 'none', locked: true });
}
/** Back from the prompt or the card by a click on it: the pointer again. */
async function back(page: Page): Promise<void> {
  await page.click('.overlay .btn');
  await lock(page, true);
  expect(await state(page)).toMatchObject({ context: 'play', overlay: 'none', onBreak: false });
}

test('lost to Escape with W and the button held and the mouse moving: all stop, the view holds, and back at work nothing goes on until it is pressed again', async ({ page }) => {
  await begin(page);
  // the brush at work on the way: the button and W held, the mouse turning the view
  const v0 = (await state(page)).camera;
  await page.mouse.move(600, 400);
  await page.keyboard.down('KeyW');
  await page.mouse.down();
  await page.mouse.move(640, 400, { steps: 4 });
  expect(await walked(page)).toBeGreaterThan(0.5);
  const a = await state(page);
  expect(a.camera.yaw, 'the mouse turns the view under the lock').not.toBe(v0.yaw);
  expect(a.strokes).toBeGreaterThan(0);
  await browserEscape(page);
  const b = await state(page);
  expect(b).toMatchObject({ overlay: 'resume', onBreak: true, running: false });
  // over the card the mouse is a cursor: the view does not turn, now or when the pointer is back
  await wave(page);
  expect(await walked(page)).toBe(0);
  expect((await state(page)).camera).toEqual(b.camera);
  await page.mouse.up();
  await back(page);
  const c = await state(page);
  expect(c.camera, 'what the mouse did over the card is not paid out').toEqual(b.camera);
  // W never let go all this while: it does not walk on by itself; pressed anew it does
  expect(c.held).toContain('moveF');
  expect(await walked(page), 'W still down from before').toBeLessThan(0.05);
  expect((await state(page)).strokes, 'the button let go over the card').toBe(c.strokes);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyW');
  expect(await walked(page)).toBeGreaterThan(0.5);
  await page.keyboard.up('KeyW');
  await tick(page, 0.5);
  expect(await walked(page)).toBeLessThan(0.05);
  // and the mouse turns the view again
  const y = (await state(page)).camera.yaw;
  await page.mouse.move(700, 400, { steps: 4 });
  await tick(page);
  expect((await state(page)).camera.yaw).not.toBe(y);
});

test('a key let go while the pointer is away does not stick; lost with the focus, everything held is let go', async ({ page }) => {
  await begin(page);
  await page.keyboard.down('KeyW');
  await page.keyboard.down('ShiftLeft');
  expect(await walked(page)).toBeGreaterThan(0.5);
  await browserEscape(page);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await back(page);
  expect((await state(page)).held).toEqual([]);
  expect(await walked(page)).toBeLessThan(0.05);
  // another window comes forward with W down: its key-up never reaches the page
  await page.keyboard.down('KeyW');
  expect(await walked(page)).toBeGreaterThan(0.5);
  await page.evaluate(() => {
    document.hasFocus = () => false;
    window.dispatchEvent(new Event('blur'));
    document.exitPointerLock();
  });
  await lock(page, false);
  await tick(page, 0.5);
  expect(await state(page)).toMatchObject({ held: [], overlay: 'prompt', onBreak: false, running: true });
  expect(await walked(page), 'the world runs on, the player stands').toBeLessThan(0.05);
  await page.evaluate(() => {
    delete (document as { hasFocus?: unknown }).hasFocus;
    window.dispatchEvent(new Event('focus'));
  });
  await back(page);
  expect(await walked(page)).toBeLessThan(0.05);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyW');
  expect(await walked(page)).toBeGreaterThan(0.5);
  await page.keyboard.up('KeyW');
});

test('a menu opened with the button and W held and the mouse moving: the work stops, the view holds, and closed by its key it all waits for a new press', async ({ page }) => {
  await begin(page);
  for (const [key, screen] of [
    ['KeyM', 'map'],
    ['KeyT', 'tickets'],
  ] as const) {
    await page.mouse.move(600, 400);
    await page.keyboard.down('KeyW');
    await page.mouse.down();
    await page.mouse.move(610, 400);
    expect(await walked(page), screen).toBeGreaterThan(0.5);
    await page.keyboard.press(key);
    await lock(page, false);
    await tick(page, 0.5);
    const a = await state(page);
    expect(a).toMatchObject({ screen, context: 'menu', running: true });
    await wave(page);
    expect(await walked(page), `${screen} open`).toBeLessThan(0.05);
    expect((await state(page)).camera, `${screen} open`).toEqual(a.camera);
    expect((await state(page)).strokes, `${screen} open`).toBe(a.strokes);
    await page.keyboard.press(key);
    await lock(page, true);
    const b = await state(page);
    expect(b).toMatchObject({ screen: null, context: 'play', overlay: 'none' });
    expect(b.camera).toEqual(a.camera);
    // both still down from before the menu: neither goes on
    expect(await walked(page), `${screen} closed`).toBeLessThan(0.05);
    expect((await state(page)).strokes, `${screen} closed`).toBe(a.strokes);
    await page.mouse.up();
    await page.keyboard.up('KeyW');
    await page.mouse.down();
    await tick(page, 0.6);
    expect((await state(page)).strokes, 'pressed anew').toBeGreaterThan(a.strokes);
    await page.mouse.up();
  }
});

test('the pointer asked for and no longer wanted: a menu opened, or the shift left, before the browser answers gets no lock over it', async ({ page }) => {
  await begin(page);
  await browserEscape(page);
  expect((await state(page)).overlay).toBe('resume');
  // the browser's answer held back until the menu is up
  await page.evaluate(() => {
    const w = window as unknown as { __grant: (() => void) | null };
    const real = Element.prototype.requestPointerLock;
    w.__grant = null;
    Element.prototype.requestPointerLock = function (this: Element, o?: unknown): Promise<void> {
      return new Promise((done) => {
        w.__grant = () => void Promise.resolve((real as (o?: unknown) => Promise<void> | void).call(this, o)).then(() => done(), () => done());
      });
    } as typeof Element.prototype.requestPointerLock;
  });
  await page.click('.overlay .btn');
  // still waiting: the handbook's key (it opens over the card too)
  await page.keyboard.press('KeyH');
  await tick(page);
  expect(await state(page)).toMatchObject({ screen: 'handbook', locked: false });
  await page.evaluate(() => (window as unknown as { __grant: () => void }).__grant());
  // granted after all, it goes straight back: a cursor over the handbook
  await page.waitForFunction(() => document.pointerLockElement === null);
  await tick(page, 0.3);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true);
  const st = await state(page);
  expect(st).toMatchObject({ screen: 'handbook', locked: false, context: 'menu' });
  await wave(page);
  await tick(page);
  expect((await state(page)).camera).toEqual(st.camera);
  // and out of it again, with nothing in the way
  await page.keyboard.press('Escape');
  await tick(page);
  expect((await state(page)).screen).toBeNull();
});

test('a screen opened and closed again before the browser has said that it has the pointer back: straight back to work, with no card to click', async ({ page }) => {
  await begin(page);
  const notes = (): Promise<string[]> => page.evaluate(() => (window as unknown as { __notes: string[] }).__notes);
  // every card and prompt that comes up over the shift from here on
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { __notes: string[] }).__notes = []);
    const now = (): string => (window.__hts!.state() as unknown as { overlay: string }).overlay;
    new MutationObserver(() => {
      if (now() !== 'none') seen.push(now());
    }).observe(document.getElementById('ui')!, { subtree: true, childList: true, attributes: true });
  });
  for (const presses of [2, 4, 3, 1] as const) {
    // the presses one after another in one stretch of the page's work: the browser's answer cannot come in between
    await page.evaluate((n) => {
      for (let i = 0; i < n; i++) for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyM', key: 'm', bubbles: true, cancelable: true }));
    }, presses);
    if (presses % 2 === 0) {
      await lock(page, true);
      expect(await state(page), `${presses} presses`).toMatchObject({ screen: null, context: 'play', overlay: 'none', running: true });
      // it is the real pointer: the mouse turns the view
      const { yaw } = (await state(page)).camera;
      await page.mouse.move(presses * 100 + 300, 400, { steps: 4 });
      await tick(page);
      expect((await state(page)).camera.yaw, `${presses} presses`).not.toBe(yaw);
      expect(await notes(), `${presses} presses`).toEqual([]);
    } else {
      // left open (three presses), then closed by one more: a cursor over the map, and the pointer again after it
      await lock(page, presses === 1);
      expect(await state(page), `${presses} presses`).toMatchObject({ screen: presses === 1 ? null : 'map', context: presses === 1 ? 'play' : 'menu', overlay: 'none' });
    }
  }
  expect(await notes()).toEqual([]);
});
