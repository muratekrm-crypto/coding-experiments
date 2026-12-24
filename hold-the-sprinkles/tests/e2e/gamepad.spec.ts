// Complete gamepad play (job M6-24; CMF-010, CMF-011, TECH-015, UI-018). docs/SPEC.md, "Hands": "Complete gamepad
// play, including every menu, the catalog, the map and placement. Glyphs follow the device last used." and
// "Technology and architecture": "One input state is written by keyboard, mouse and gamepad together and read as
// abstract actions; only the prompts on screen depend on which device was used last." A stub pad stands in for a
// real one (tests/e2e/pad.ts); its buttons are pressed and its sticks pushed frame by frame with the clock frozen,
// and keys and clicks are real. The hooks stage the shift and read the state; they never press for the player.
//
// HTS_PAD_SHOTS=1 also writes the pictures of docs/screenshots/m6/gamepad/ to artifacts/gamepad/.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { t } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { BTN_POUR, BTN_USE } from '../../src/sim/state.ts';
import { expect, fullDisk, test } from './fixtures.ts';
import { AT_THE_PASS, staged } from './layoutkit.ts';
import { AXIS, PAD, padHold, padPress, padPresses, padRelease, padSet, padStick, padTrigger, padWake, plugInPad } from './pad.ts';
import { BUY } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it plays with the pad and reads the state and the page.
test.use({ paint: 'looked at' });

const SHOTS_DIR = 'artifacts/gamepad';
const SHOTS = !!process.env.HTS_PAD_SHOTS;

async function shot(page: Page, name: string, clip?: { x: number; y: number; width: number; height: number }): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    window.__hts!.draw();
  });
  await page.screenshot({ path: `${SHOTS_DIR}/${name}.png`, ...(clip ? { clip } : {}) });
}

/** The box around what `selector` matches, `margin` pixels out, inside the window. */
async function around(page: Page, selector: string, margin = 16): Promise<{ x: number; y: number; width: number; height: number }> {
  const b = (await page.locator(selector).first().boundingBox())!;
  const vp = page.viewportSize()!;
  const x = Math.max(0, b.x - margin);
  const y = Math.max(0, b.y - margin);
  return { x, y, width: Math.min(vp.width - x, b.width + 2 * margin), height: Math.min(vp.height - y, b.height + 2 * margin) };
}

interface St {
  context: string;
  overlay: string;
  screen: string | null;
  onBreak: boolean;
  running: boolean;
  device: string;
  dragLook: boolean;
  held: string[];
  inlets: number;
  levels: Record<string, number>;
  money: number;
  rail: string[];
  perks: string[];
  player: { u: number; v: number; dist: number; yaw: number };
  camera: { yaw: number; pitch: number };
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
/** Display frames with the clock frozen: `secs` of them at `fps`, the picture drawn on the last. */
const tick = (page: Page, secs = 1 / 60, fps = 60): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);

/** The pad's caps in an element, by their labels, in order; and the keyboard's caps, by their text. */
const padCaps = (page: Page, selector: string): Promise<string[]> =>
  page.locator(`${selector} kbd.keycap.pad`).evaluateAll((list) => list.map((e) => (e as HTMLElement).dataset.pad ?? ''));
const keyCaps = (page: Page, selector: string): Promise<string[]> =>
  page.locator(`${selector} kbd.keycap:not(.pad)`).evaluateAll((list) => list.map((e) => (e.textContent ?? '').trim()));

/** What has the focus: its class and text, whether its ring shows, and whether it lies inside `root`. */
const focused = (page: Page, root = 'body') =>
  page.evaluate((root) => {
    const e = document.activeElement as HTMLElement | null;
    if (!e || e === document.body) return null;
    const cs = getComputedStyle(e);
    return {
      cls: typeof e.className === 'string' ? e.className : '',
      text: (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
      // the ring: an outline, or on a tag that is a card (Lost & Found's), a line drawn inside its edge
      ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || /inset/.test(cs.boxShadow),
      inside: !!document.querySelector(root)?.contains(e),
      data: { ...e.dataset },
    };
  }, root);

/** A fresh shift (the clock frozen) staged by `stage`, clocked into with the pad's A on the clock-in card. */
async function atWorkByPad(page: Page, stage = '', lang: 'en' | 'tr' = 'en'): Promise<void> {
  await page.addInitScript(plugInPad);
  await staged(page, stage, { lang });
  expect((await state(page)).overlay).toBe('start');
  await padPress(page, PAD.A);
  const st = await state(page);
  expect(st).toMatchObject({ overlay: 'none', context: 'play', device: 'pad' });
}

/** Where the Pass's tests stand (layoutkit's AT_THE_PASS, but the clock-in card left up for the pad's A). */
const PASS = AT_THE_PASS.replace(`h.overlay('none');`, '');

/**
 * Press the d-pad down (or `button`) until every part of `root` that scrolls has been scrolled to its end on the way,
 * or `presses` run out. Returns the parts that never got there (their class names); the pad is the only input.
 */
async function padReachAll(page: Page, root: string, presses = 60, button: number = PAD.DOWN): Promise<string[]> {
  await page.evaluate((root) => {
    const w = window as unknown as { __reach: Map<Element, boolean> };
    w.__reach = new Map();
    const r = document.querySelector(root)!;
    for (const e of [r, ...r.querySelectorAll('*')]) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 2 && (e as HTMLElement).checkVisibility()) w.__reach.set(e, false);
    }
  }, root);
  for (let i = 0; i < presses; i++) {
    await padPress(page, button);
    const left = await page.evaluate(() => {
      const w = window as unknown as { __reach: Map<Element, boolean> };
      let n = 0;
      for (const [e, done] of w.__reach) {
        if (!done && e.scrollTop + e.clientHeight >= e.scrollHeight - 2) w.__reach.set(e, true);
        if (!w.__reach.get(e)) n++;
      }
      return n;
    });
    if (left === 0) break;
  }
  return page.evaluate(() => {
    const w = window as unknown as { __reach: Map<Element, boolean> };
    return [...w.__reach].filter(([, done]) => !done).map(([e]) => (typeof e.className === 'string' ? e.className : e.tagName));
  });
}

// --- one input state ------------------------------------------------------------------------------------------

test('one input state: an action held on the keyboard and the pad together stays held when either lets go; only the prompts follow the device @check', async ({ page }) => {
  await atWorkByPad(page);
  // the walk: W and the left stick forward together
  await page.keyboard.down('KeyW');
  await padStick(page, 'L', 0, -1);
  await tick(page);
  expect((await state(page)).held).toContain('moveF');
  // the keyboard lets go: still held, by the pad, and the Glazier walks on
  await page.keyboard.up('KeyW');
  await tick(page);
  const a = await state(page);
  expect(a.held).toContain('moveF');
  await tick(page, 0.5, 30);
  const b = await state(page);
  expect(b.held).toContain('moveF');
  expect(b.player.dist - a.player.dist).toBeGreaterThan(0.5);
  // the pad lets go: nothing holds it now, and the walk stops
  await padStick(page, 'L', 0, 0);
  await tick(page, 0.25, 30);
  const c = await state(page);
  expect(c.held).not.toContain('moveF');
  await tick(page, 0.5, 30);
  expect((await state(page)).player.dist - c.player.dist).toBeLessThan(0.05);

  // the other way round, with Use: the pad's trigger and the mouse's button
  await padTrigger(page, 'RT', 1);
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await tick(page);
  expect((await state(page)).held).toContain('use');
  await padTrigger(page, 'RT', 0);
  await tick(page);
  expect((await state(page)).held).toContain('use');
  await page.mouse.up();
  await tick(page);
  expect((await state(page)).held).not.toContain('use');

  // the prompt names the device used last: the mouse and keys were, so a key (or the mouse's button)
  await tick(page, 0.1, 30);
  const kbm = await page.locator('.hud-prompt').innerText();
  const [key] = await keyCaps(page, '.hud-prompt');
  if (SHOTS) await shot(page, 'prompt-kbm', await around(page, '.hud-prompt', 24));
  expect(await keyCaps(page, '.hud-prompt')).toHaveLength(1);
  expect(await padCaps(page, '.hud-prompt')).toEqual([]);
  // a press of the pad: the same prompt, now with the pad's button for the same action, drawn in the very frame
  // the pad was used
  const SAME: Record<string, string> = { E: 'A', LMB: 'RT', Tab: 'Y' };
  expect(Object.keys(SAME)).toContain(key);
  await padPress(page, PAD.LS);
  expect((await state(page)).device).toBe('pad');
  expect(await padCaps(page, '.hud-prompt')).toEqual([SAME[key]]);
  expect(await keyCaps(page, '.hud-prompt')).toEqual([]);
  const words = (text: string, cap: string): string => text.replace(cap, '').replace(/\s+/g, ' ').trim();
  expect(words(await page.locator('.hud-prompt').innerText(), SAME[key])).toBe(words(kbm, key));
  if (SHOTS) await shot(page, 'prompt-pad', await around(page, '.hud-prompt', 24));
});

// --- glyphs -------------------------------------------------------------------------------------------------------

/** A key no action has: a press of it is a use of the keyboard and nothing else. */
const IDLE_KEY = 'KeyO';
const hintCaps = async (page: Page) => ({ pad: await padCaps(page, '.hint'), keys: await keyCaps(page, '.hint'), text: (await page.locator('.hint').textContent()) ?? '' });

test('glyphs follow the device used last and are redrawn at once; a stick resting off centre or a trigger at rest is no use of the pad', async ({ page }) => {
  await page.addInitScript(plugInPad);
  await staged(page, '');
  // clocked in with a click: the keyboard and mouse are in use, the pointer refused (drag to look)
  await page.click('.overlay');
  await tick(page, 0.1, 30);
  expect((await state(page)).device).toBe('kbm');
  expect((await hintCaps(page)).text).toBe('Hold the mouse button and drag to look around');
  if (SHOTS) await shot(page, 'hint-look-kbm', await around(page, '.hint', 24));

  // the right stick resting a little off centre (drift past the dead zone), and both triggers resting part way in:
  // none of it is a use of the pad, whatever it does to the view
  await padSet(page, { axes: { [AXIS.RX]: 0.3, [AXIS.LY]: 0.25 }, buttons: { [PAD.LT]: 0.3, [PAD.RT]: 0.45 } });
  await tick(page, 1, 30);
  expect((await state(page)).device).toBe('kbm');
  // the stick pushed out from there: the pad is in use, and the hint says how to look and pluck with it, in the same frame
  await padStick(page, 'R', 0.8, 0);
  expect((await state(page)).device).toBe('pad');
  expect(await hintCaps(page)).toEqual({ pad: ['RT'], keys: [], text: 'Look around with the right stick. Hold RT to pluck.' });
  if (SHOTS) await shot(page, 'hint-look-pad', await around(page, '.hint', 24));
  await padSet(page, { axes: { [AXIS.RX]: 0, [AXIS.LY]: 0 }, buttons: { [PAD.LT]: 0, [PAD.RT]: 0 } });
  await tick(page);
  // a key no action has: the keyboard is in use again, and the hint goes back to the mouse at once
  await page.keyboard.press(IDLE_KEY);
  expect((await state(page)).device).toBe('kbm');
  expect((await hintCaps(page)).text).toBe('Hold the mouse button and drag to look around');

  // a hint that names a key: a page issued in the handbook names the handbook's key; with the pad, the break card's button
  await page.evaluate(() => {
    const h = window.__hts!;
    h.grant(5_000_000);
    for (const id of ['tweezers.speed', 'carry.apron', 'brush.unlock']) if (!h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
  });
  await expect
    .poll(async () => {
      await tick(page, 1, 4);
      return (await hintCaps(page)).text;
    })
    .toContain('Employee Handbook');
  const kbmHint = await hintCaps(page);
  expect(kbmHint.keys).toEqual(['H']);
  expect(kbmHint.pad).toEqual([]);
  if (SHOTS) await shot(page, 'hint-key-kbm', await around(page, '.hint', 24));
  await padWake(page);
  const padHint = await hintCaps(page);
  expect(padHint.pad).toEqual(['Menu']);
  expect(padHint.keys).toEqual([]);
  expect(padHint.text).toContain('break card');
  if (SHOTS) await shot(page, 'hint-key-pad', await around(page, '.hint', 24));

  // the break card, from the pad's Menu: its button says how to go back with the pad, and the focus is on it, ringed
  await padPress(page, PAD.MENU);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true });
  expect(await padCaps(page, '.overlay .btn')).toEqual(['B']);
  expect(await focused(page, '.overlay')).toMatchObject({ inside: true, ring: true });
  if (SHOTS) await shot(page, 'break-card-pad', await around(page, '.overlay .overlay-card, .overlay > *', 8));
  await page.keyboard.press(IDLE_KEY);
  await expect(page.locator('.overlay .btn')).toHaveText('Click to get back to work');
  await padWake(page);
  await padPress(page, PAD.B);
  expect(await state(page)).toMatchObject({ overlay: 'none', onBreak: false, context: 'play' });

  // the catalog's footer: the pad's buttons while it is in use, the keys after a key
  await page.evaluate(() => {
    window.__hts!.screen('catalog');
    window.__hts!.advance(0.25, 4);
  });
  expect(await padCaps(page, '.screen.catalog .menu-help')).toEqual(['A', 'X', 'LB', 'RB', 'B']);
  if (SHOTS) await shot(page, 'catalog-pad', await around(page, '.screen.catalog .menu-foot', 8));
  await page.keyboard.press(IDLE_KEY);
  await tick(page);
  expect(await padCaps(page, '.screen.catalog .menu-help')).toEqual([]);
  expect(await keyCaps(page, '.screen.catalog .menu-help')).toEqual(['Enter', 'Tab']);
  if (SHOTS) await shot(page, 'catalog-kbm', await around(page, '.screen.catalog .menu-foot', 8));

  // the handbook: its pages name the keys of the device in use; the controls page has both, each in its own caps
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen('handbook');
    h.handbookTurn('job');
    h.advance(0.25, 4);
  });
  const lineKeys = await keyCaps(page, '.hb-sheet');
  expect(lineKeys.length).toBeGreaterThan(0);
  expect(await padCaps(page, '.hb-sheet')).toEqual([]);
  await padWake(page);
  await tick(page);
  expect(await keyCaps(page, '.hb-sheet')).toEqual([]);
  expect((await padCaps(page, '.hb-sheet')).length).toBe(lineKeys.length);
  await page.evaluate(() => {
    window.__hts!.handbookTurn('controls');
    window.__hts!.advance(0.25, 4);
  });
  expect(await padCaps(page, '.hb-controls .hb-kbm')).toEqual([]);
  expect(await keyCaps(page, '.hb-controls .hb-pad')).toEqual([]);
  expect(await padCaps(page, '.hb-controls .hb-pad')).toEqual(expect.arrayContaining(['RT', 'A', 'B', 'Y', 'View', 'Menu', 'LB', 'RB']));
  if (SHOTS) await shot(page, 'handbook-controls', await around(page, '.screen.handbook .hb-sheet', 0));
});

test('how to look and pluck is said once: the hint goes with the first pluck, and does not come back from under the first star\'s', async ({ page }) => {
  await atWorkByPad(page);
  await tick(page, 0.2, 30);
  const known = t('hud.pointerHint.pad', { use: 'RT' });
  const hint = page.locator('.hud > .hint');
  await expect(hint).toHaveClass(/\bshow\b/);
  expect((await hintCaps(page)).text).toBe(known);
  // ten sprinkles plucked, in well under the hint's six seconds, and the twenty seconds after them
  const said = await page.evaluate((use) => {
    const h = window.__hts!;
    const line = document.querySelector('.hud > .hint')!;
    const seen: string[] = [];
    const note = (): void => {
      const now = line.classList.contains('show') ? line.textContent! : '';
      if (seen.at(-1) !== now) seen.push(now);
    };
    note();
    for (let i = 0; i < 40 && Number(h.state().pouchN) < 10; i++) {
      const tg = h.nearestTarget()!;
      h.look(tg.yaw, tg.pitch);
      h.play(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: use }, 0);
      h.advance(1 / 60, 60, { drawEvery: 1e9 });
      note();
    }
    if (Number(h.state().pouchN) < 10) throw new Error('ten sprinkles were not plucked');
    for (let i = 0; i < 100; i++) {
      h.advance(0.2, 10, { drawEvery: 1e9 });
      note();
    }
    return seen;
  }, BTN_USE);
  expect(said[0]).toContain('Look around');
  expect(said[1]).toBe('');
  expect(said).toContain(t('hint.firstStar'));
  expect(said.slice(1).filter((s) => s.includes('Look around'))).toEqual([]);
});

test("the tutorial tickets' lines name the button of the device in use: the pad's trigger to pluck, its Y for the Supply Locker", async ({ page }) => {
  await page.addInitScript(plugInPad);
  await staged(page, '');
  await page.click('.overlay');
  const prompt = page.locator('.hud-prompt');
  const rail = async (): Promise<string[]> => (await state(page)).rail;
  await expect
    .poll(async () => {
      await tick(page, 0.5, 10);
      return rail();
    })
    .toContain('tut.pluck');
  await tick(page, 0.2, 30);
  // the first ticket: pluck, with the mouse's button; with the pad, its right trigger
  await expect(prompt).toHaveText('Aim at the sprinkles and hold LMB to pluck');
  expect(await keyCaps(page, '.hud-prompt')).toEqual(['LMB']);
  if (SHOTS) await shot(page, 'tutorial-pluck-kbm');
  await padWake(page);
  await expect(prompt).toHaveText('Aim at the sprinkles and hold RT to pluck');
  expect(await padCaps(page, '.hud-prompt')).toEqual(['RT']);
  if (SHOTS) await shot(page, 'tutorial-pluck-pad');

  // its work done through the rules (ten plucked, poured down the chute), the third: the Supply Locker, the pad's Y
  const chute = passProp('chute');
  const at = { use: BTN_USE, pour: BTN_POUR, u: (chute.x + 1.05) / R_MAJOR, v: (chute.y + 0.75) / R_TUBE };
  await page.evaluate((at) => {
    const h = window.__hts!;
    const home = (h.state() as unknown as { player: { u: number; v: number } }).player;
    const onRail = (id: string): boolean => (h.state() as unknown as { rail: string[] }).rail.includes(id);
    for (let n = 0; n < 40 && onRail('tut.pluck'); n++) {
      const tg = h.nearestTarget()!;
      h.stepTicks(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: at.use });
    }
    for (let i = 0; i < 120 && !onRail('tut.pour'); i++) h.stepTicks(1, { buttons: 0 });
    for (let n = 0; n < 40 && onRail('tut.pour'); n++) {
      h.teleport(at.u, at.v);
      h.stepTicks(30, { buttons: at.pour });
    }
    h.teleport(home.u, home.v);
    for (let i = 0; i < 120 && !onRail('tut.buy'); i++) h.stepTicks(1, { buttons: 0 });
  }, at);
  expect(await rail()).toContain('tut.buy');
  await tick(page, 0.3, 30);
  await expect(prompt).toHaveText('At the Pass, press Y to open the Supply Locker');
  expect(await padCaps(page, '.hud-prompt')).toEqual(['Y']);
  if (SHOTS) await shot(page, 'tutorial-buy-pad');
  await page.keyboard.press(IDLE_KEY);
  await tick(page);
  await expect(prompt).toHaveText('At the Pass, press Tab to open the Supply Locker');
  expect(await keyCaps(page, '.hud-prompt')).toEqual(['Tab']);
  if (SHOTS) await shot(page, 'tutorial-buy-kbm');
});

// --- every menu ---------------------------------------------------------------------------------------------------

/** Press `button` until the focus is on what `selector` matches (at most `max` presses); true when it got there. */
async function padTo(page: Page, button: number, selector: string, max = 30): Promise<boolean> {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector)) return true;
    await padPress(page, button);
  }
  return page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector);
}

test('the title on the pad: the focus starts on New shift and moves in reading order with its ring; the language steps; Settings and Credits open and B comes back; Import says why it cannot; A starts the shift at work at once', async ({ page }) => {
  // 2.6 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(360_000);
  await page.addInitScript(plugInPad);
  // as with a real pad, a press of it is no user activation: the sound cannot start (D318)
  await page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { configurable: true, get: () => ({ hasBeenActive: false, isActive: false }) }));
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    return document.fonts.ready.then(() => undefined);
  });
  await tick(page, 0.5, 10);
  expect(await focused(page, '.title-screen')).toMatchObject({ cls: expect.stringContaining('new'), inside: true });
  await expect(page.locator('.title-note.sound')).toBeHidden();
  if (SHOTS) await shot(page, 'title-focus-new', await around(page, '.title-screen .title-menu', 24));

  // the d-pad: the focus moves down the menu, ringed; the pad is in use and the title says the sound waits
  await padPress(page, PAD.DOWN);
  expect(await focused(page, '.title-screen')).toMatchObject({ cls: expect.stringContaining('settings'), ring: true });
  if (SHOTS) await shot(page, 'title-focus-settings', await around(page, '.title-screen .title-menu', 24));
  await expect(page.locator('.title-note.sound')).toBeVisible();
  await expect(page.locator('.title-note.sound')).toHaveText('No sound yet: the browser starts it at the first key press or click.');
  if (SHOTS) await shot(page, 'title-pad');

  // the language: reached in reading order, stepped with the d-pad's right and back with its left
  expect(await padTo(page, PAD.DOWN, '.title-lang-btn')).toBe(true);
  await padPress(page, PAD.RIGHT);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await padPress(page, PAD.LEFT);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Settings: A opens them over the title; the bumpers change the tab; B goes back with the focus where it was
  expect(await padTo(page, PAD.UP, '.title-btn.settings')).toBe(true);
  await padPress(page, PAD.A);
  expect((await state(page)).screen).toBe('settings');
  expect(await focused(page, '.screen.settings')).toMatchObject({ inside: true, ring: true });
  await expect(page.locator('.screen.settings .menu-help')).toContainText('change');
  expect(await padCaps(page, '.screen.settings .menu-help')).toEqual(['D↑', 'D↓', 'D←', 'D→', 'LB', 'RB', 'B']);
  // a slider steps with the d-pad's left and right
  expect(await padTo(page, PAD.DOWN, '.screen.settings input[type="range"]')).toBe(true);
  const before = Number(await page.evaluate(() => (document.activeElement as HTMLInputElement).value));
  await padPress(page, PAD.LEFT);
  const after = Number(await page.evaluate(() => (document.activeElement as HTMLInputElement).value));
  expect(after).toBeLessThan(before);
  await padPress(page, PAD.RIGHT);
  expect(Number(await page.evaluate(() => (document.activeElement as HTMLInputElement).value))).toBe(before);
  if (SHOTS) await shot(page, 'settings-pad');
  await padPress(page, PAD.RB);
  await expect(page.locator('.screen.settings .menu-tab.current')).toHaveAttribute('data-tab', 'controls');
  await padPress(page, PAD.LB);
  await expect(page.locator('.screen.settings .menu-tab.current')).toHaveAttribute('data-tab', 'options');
  // every list on both pages is read to its last line with the d-pad
  expect(await padReachAll(page, '.screen.settings', 80)).toEqual([]);
  await padPress(page, PAD.RB);
  expect(await padReachAll(page, '.screen.settings', 120)).toEqual([]);
  await padPress(page, PAD.B);
  expect((await state(page)).screen).toBeNull();
  expect(await focused(page, '.title-screen')).toMatchObject({ cls: expect.stringContaining('settings'), inside: true });

  // Credits: A opens them, the d-pad reads them to the end, B comes back
  await padPress(page, PAD.DOWN);
  expect(await focused(page, '.title-screen')).toMatchObject({ cls: expect.stringContaining('credits') });
  await padPress(page, PAD.A);
  expect((await state(page)).screen).toBe('credits');
  expect(await padReachAll(page, '.screen.credits', 80)).toEqual([]);
  await padPress(page, PAD.B);
  expect((await state(page)).screen).toBeNull();

  // Import on a time card: the browser opens its file window only for a click or a key, so the pad's A says so
  expect(await padTo(page, PAD.DOWN, '[data-action="import"]', 40)).toBe(true);
  await padPress(page, PAD.A);
  await expect(page.locator('.title-screen .dialog')).toBeVisible();
  await expect(page.locator('.title-screen .dialog-lines')).toHaveText('The browser opens its file window only for a click or a key (Enter on Import), not for a gamepad.');
  if (SHOTS) await shot(page, 'title-import-pad', await around(page, '.title-screen .dialog-card', 16));
  await padPress(page, PAD.B);
  await expect(page.locator('.title-screen .dialog')).toBeHidden();

  // a key: the keyboard is in use, and the note about the sound goes (a key or a click would start it)
  await page.keyboard.press(IDLE_KEY);
  await tick(page);
  await expect(page.locator('.title-note.sound')).toBeHidden();

  // New shift with the pad's A: at work at once, no pointer asked for and no prompt to click, the world running
  await padWake(page);
  expect(await padTo(page, PAD.UP, '.title-btn.new')).toBe(true);
  await padPress(page, PAD.A);
  // (the shift is opened from its slot, which takes a moment: frames run until it is)
  await expect
    .poll(async () => {
      await tick(page, 0.1, 30);
      return page.evaluate(() => window.__hts!.mode());
    })
    .toBe('play');
  await tick(page, 0.25, 30);
  expect(await state(page)).toMatchObject({ context: 'play', overlay: 'none', running: true, device: 'pad' });
  await expect.poll(async () => (await hintCaps(page)).text).toBe('Look around with the right stick. Hold RT to pluck.');

  // the title's word that there is no sound yet went with the title: after that hint the line says it here (D555)
  const silent = 'No sound yet: the browser starts it at the first key press or click.';
  const saidWithin = async (secs: number, text: string): Promise<boolean> => {
    for (let s = 0; s < secs; s += 0.5) {
      if ((await page.locator('.hint.show').allTextContents()).includes(text)) return true;
      await tick(page, 0.5, 4);
    }
    return false;
  };
  expect(await saidWithin(12, silent), 'the hint line says why it is silent').toBe(true);
  if (SHOTS) await shot(page, 'silent-hint', await around(page, '.hint', 16));
  // a key starts the sound, and there is nothing left to say
  await page.keyboard.press(IDLE_KEY);
  await tick(page, 0.1, 30);
  await expect(page.locator('.hint.show', { hasText: silent })).toHaveCount(0);
});

/** Open screen `name` with the hooks (the ones Interact opens where the player stands), drawn. */
const hookOpen = (page: Page, name: string): Promise<void> =>
  page.evaluate((n) => {
    const h = window.__hts!;
    h.screen(n as Parameters<typeof h.screen>[0]);
    h.advance(0.25, 4);
    if (h.openScreen() !== n) throw new Error(`${n} did not open: ${h.openScreen()}`);
  }, name);

/** Back at work: no screen, no card, the world running. */
async function atWork(page: Page): Promise<void> {
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'none', onBreak: false, context: 'play', running: true });
}

test('every screen at the Pass on the pad: opened by its button where it has one, the focus ringed and never lost, every list read to its last line, and one B back to work', async ({ page }) => {
  await atWorkByPad(page, PASS);

  // the Supply Locker: Y (North) at the Pass; the d-pad goes down the rows to the last line; B back to work
  await padPress(page, PAD.Y);
  expect((await state(page)).screen).toBe('catalog');
  await expect(page.locator('.screen.catalog .cat-row.focus')).toHaveCount(1);
  expect(await padReachAll(page, '.screen.catalog', 80)).toEqual([]);
  await padPress(page, PAD.B);
  await atWork(page);

  // the map: View; B back to work
  await padPress(page, PAD.VIEW);
  expect((await state(page)).screen).toBe('map');
  await padPress(page, PAD.B);
  await atWork(page);

  // the order tickets: the right stick's click; the swap buttons and the spindle below the rail, read to the end
  await padPress(page, PAD.RS);
  expect((await state(page)).screen).toBe('tickets');
  expect(await focused(page, '.screen.tickets')).toMatchObject({ inside: true, ring: true });
  expect(await padReachAll(page, '.screen.tickets', 60)).toEqual([]);
  if (SHOTS) await shot(page, 'tickets-pad');
  await padPress(page, PAD.B);
  await atWork(page);

  // what Interact (the pad's A) opens where the player stands: Lost & Found, the plaques, the house rules, the Time Clock
  for (const [name, sel] of [
    ['lostfound', '.screen.lostfound'],
    ['plaques', '.screen.plaques'],
    ['perks', '.screen.perks'],
    ['clock', '.screen.timeclock'],
  ] as const) {
    await hookOpen(page, name);
    await padWake(page);
    const f = await focused(page, sel);
    expect(f, name).toMatchObject({ inside: true, ring: true });
    expect(await padReachAll(page, sel, 60), name).toEqual([]);
    expect(await padCaps(page, `${sel} .menu-help`), name).toContain('B');
    await padPress(page, PAD.B);
    await atWork(page);
  }

  // the Time Clock's foot: the focus starts on Close, the d-pad's left and right go along the buttons, A presses
  await hookOpen(page, 'clock');
  await tick(page);
  expect(await focused(page, '.screen.timeclock')).toMatchObject({ cls: expect.stringContaining('menu-close'), ring: true });
  await padPress(page, PAD.LEFT);
  expect(await focused(page, '.screen.timeclock')).toMatchObject({ cls: expect.stringContaining('menu-link') });
  await padPress(page, PAD.RIGHT);
  await padPress(page, PAD.A);
  await atWork(page);

  // the away receipt: A (or B) closes it
  await page.evaluate(() => {
    const h = window.__hts!;
    h.command({ t: 'away', ticks: 20 * 3600 });
    h.advance(0.5, 4);
  });
  expect((await state(page)).screen).toBe('away');
  expect(await padReachAll(page, '.screen.away', 20)).toEqual([]);
  await padPress(page, PAD.A);
  await atWork(page);
});

test('the press of A that opens something chooses nothing in it, nor does the stick still held from walking there: nothing is bought at the locker, no ticket swapped at the rail, no rule taken at the board, and the Time Clock and the map at a tube\'s mouth stay open; the next press is the first that counts (D547)', async ({ page }) => {
  // at two hours, with the tube pass bought, money for anything on show and stars to spare
  await atWorkByPad(page, `${PASS}
  h.grant(50_000_000_000);
  ${BUY}
  if (!h.state().levels['legs.tubePass']) buy('legs.tubePass');
  h.advance(3, 4);`);
  const stand = (x: number, y: number, yaw: number): Promise<void> =>
    page.evaluate(([u, v, yaw]) => {
      window.__hts!.teleport(u, v);
      window.__hts!.look(yaw, -0.2);
      window.__hts!.advance(0.25, 20, { drawEvery: 1e9 });
    }, [x / R_MAJOR, y / R_TUBE, yaw] as const);
  /** What a press could change. */
  const things = async () => {
    const st = await state(page);
    return { levels: st.levels, rail: st.rail, perks: st.perks, inlets: st.inlets };
  };
  // something that can be bought is chosen in the locker, which keeps its row from one opening to the next
  await padPress(page, PAD.Y);
  const sale = (await page.locator('.screen.catalog .menu-page:not(.hidden) .cat-row.affordable:not(.hidden)').first().getAttribute('data-item'))!;
  await catTo(page, sale);
  expect((await catRows(page)).at, 'rows above the one chosen').toBeGreaterThan(0);
  await padPress(page, PAD.B);
  await atWork(page);
  for (const [id, name] of [['locker', 'catalog'], ['rail', 'tickets'], ['board', 'perks'], ['clock', 'clock']] as const) {
    const p = passProp(id);
    // half a metre before it, on the side of the pad's middle, looking at it
    const near = 1 - 0.5 / Math.hypot(p.x, p.y);
    await stand(p.x * near, p.y * near, Math.atan2(p.y, p.x));
    const was = await things();
    // walked up to, the stick pushed forward until a moment after the button: held on in a menu it goes up the rows, by
    // the browser's own clock, which the frozen one does not stop
    await padStick(page, 'L', 0, -1);
    await padPress(page, PAD.A);
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(150);
      await tick(page, 0.05, 20);
    }
    expect.soft((await state(page)).screen, `${id}: A`).toBe(name);
    expect.soft(await things(), `${id}: A`).toEqual(was);
    const rows = id === 'locker' ? await catRows(page) : null;
    if (rows) expect.soft(rows.items[rows.at], 'the row chosen').toBe(sale);
    await padStick(page, 'L', 0, 0);
    // the same button again presses what is chosen: the row on sale, the first ticket's swap, the first rule, or Close
    await padPress(page, PAD.A);
    await tick(page, 0.2, 10);
    if (id === 'clock') await atWork(page);
    else {
      expect(await things(), `${id}: A again`).not.toEqual(was);
      await padPress(page, PAD.B);
      await atWork(page);
    }
  }
  // a tube's mouth out on the glaze, the pouch poured out there and the back turned to it: the map opens and stays; A on
  // oneself closes it (D124)
  const [u, v] = await page.evaluate(() => {
    const i = window.__hts!.inletsAt().find((i) => i[2] === 1)!;
    return [i[0], i[1]] as const;
  });
  await stand(u * R_MAJOR, v * R_TUBE - 1, -Math.PI / 2);
  for (let i = 0; i < 20 && (await page.evaluate(() => Number(window.__hts!.state().pouchN))) > 0; i++) await tick(page, 1, 10);
  await padPress(page, PAD.A);
  await tick(page, 0.2, 10);
  expect((await state(page)).screen, 'the tube: A').toBe('map');
  await padPress(page, PAD.A);
  await tick(page, 0.2, 10);
  await atWork(page);
});

test('the break card and what opens over it, on the pad: Menu opens it, focus on its first button; Settings and the handbook open with A and B comes back to the card; two presses close every menu from anywhere', async ({ page }) => {
  await atWorkByPad(page, PASS);
  await padPress(page, PAD.MENU);
  expect(await state(page)).toMatchObject({ overlay: 'resume', onBreak: true, running: false });
  expect(await focused(page, '.overlay')).toMatchObject({ cls: expect.stringContaining('btn'), ring: true });
  // down to Settings, A: the settings over the card; B: back to the card, the focus on Settings again
  expect(await padTo(page, PAD.DOWN, '.overlay-action[data-pause="settings"]')).toBe(true);
  if (SHOTS) await shot(page, 'break-card-focus-settings', await around(page, '.overlay .overlay-card, .overlay > *', 8));
  await padPress(page, PAD.A);
  expect(await state(page)).toMatchObject({ screen: 'settings', onBreak: true, running: false });
  await padPress(page, PAD.B);
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume', onBreak: true });
  expect(await focused(page, '.overlay')).toMatchObject({ data: { pause: 'settings' }, ring: true });
  // the handbook from the card: the d-pad turns its pages, the bumpers too; every list read to its end
  expect(await padTo(page, PAD.UP, '.overlay-action[data-pause="handbook"]')).toBe(true);
  await padPress(page, PAD.A);
  expect(await state(page)).toMatchObject({ screen: 'handbook', onBreak: true });
  const first = (await page.evaluate(() => window.__hts!.handbook())).page;
  await padPress(page, PAD.RB);
  expect((await page.evaluate(() => window.__hts!.handbook())).page).not.toBe(first);
  await padPress(page, PAD.LB);
  expect((await page.evaluate(() => window.__hts!.handbook())).page).toBe(first);
  // the page read on with the d-pad's down; the index of pages to its end by turning them (right)
  expect(await padReachAll(page, '.screen.handbook .hb-sheet', 60)).toEqual([]);
  expect(await padReachAll(page, '.screen.handbook .hb-index', 40, PAD.RIGHT)).toEqual([]);
  // two presses of B from the handbook over the card: no menu left, the world running
  await padPresses(page, [PAD.B, PAD.B]);
  await atWork(page);
  // and two presses of Menu from the settings over the card, the same
  await padPress(page, PAD.MENU);
  expect(await padTo(page, PAD.DOWN, '.overlay-action[data-pause="settings"]')).toBe(true);
  await padPress(page, PAD.A);
  expect((await state(page)).screen).toBe('settings');
  await padPresses(page, [PAD.MENU, PAD.MENU]);
  await atWork(page);
  // from a screen opened over play, one press of B or of Menu: back at work (the pad needs no pointer)
  await padPress(page, PAD.Y);
  await padPress(page, PAD.MENU);
  await atWork(page);
});

test('a shift that cannot be saved, on the pad: clocking out asks, B goes back to the card, and the question is answered with the d-pad and A', async ({ page }) => {
  await atWorkByPad(page, PASS);
  await fullDisk(page, true);
  await tick(page, 1, 10);
  const leave = '.overlay-action[data-pause="leave"]';
  const question = page.locator('.dialog:not(.hidden)');
  await padPress(page, PAD.MENU);
  expect(await padTo(page, PAD.DOWN, leave)).toBe(true);
  await padPress(page, PAD.A);
  await expect(question).toBeVisible();
  expect(await focused(page, '.dialog')).toMatchObject({ data: { answer: 'export' }, ring: true });
  // the work's own buttons do nothing while it stands; B is Cancel, and the card has its focus back
  await padPresses(page, [PAD.Y, PAD.VIEW]);
  await expect(question).toBeVisible();
  await padPress(page, PAD.B);
  await expect(question).toBeHidden();
  expect(await state(page)).toMatchObject({ screen: null, overlay: 'resume', onBreak: true });
  expect(await focused(page, '.overlay')).toMatchObject({ data: { pause: 'leave' }, ring: true });
  // asked again, and left without saving
  await padPress(page, PAD.A);
  await expect(question).toBeVisible();
  expect(await padTo(page, PAD.RIGHT, '.dialog-btn[data-answer="leave"]')).toBe(true);
  await padPress(page, PAD.A);
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
});

// --- the Supply Locker ------------------------------------------------------------------------------------------

const price = (id: string, level: number): number => priceMc(CATALOG[CATALOG_INDEX.get(id)!], level);
/** The catalog's rows on the page shown: the focused one's index, and each row's item. */
const catRows = (page: Page) =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll<HTMLElement>('.screen.catalog .menu-page:not(.hidden) .cat-row:not(.hidden)')];
    return { at: rows.findIndex((r) => r.classList.contains('focus')), items: rows.map((r) => r.dataset.item!) };
  });
/** Move the catalog's focus to `id`'s row on the page shown with the d-pad. */
async function catTo(page: Page, id: string): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const r = await catRows(page);
    const want = r.items.indexOf(id);
    expect(want, `no row for ${id}`).toBeGreaterThanOrEqual(0);
    if (r.at === want) return;
    await padPress(page, r.at < want ? PAD.DOWN : PAD.UP);
  }
  throw new Error(`the d-pad did not reach ${id}`);
}
const level = async (page: Page, id: string): Promise<number> => (await state(page)).levels[id] ?? 0;

test('the Supply Locker on the pad: the d-pad goes down the rows, A buys, A held buys again, a purchase refused says why, the bumpers turn the pages, X takes out what a row places', async ({ page }) => {
  // a fresh shift at the Pass with the wages for the first two of Forgiving Tips' levels (none waits for another item)
  // and a little over, and an inlet permit
  const wages = price('tweezers.snap', 1) + price('tweezers.snap', 2) + 1_000;
  await atWorkByPad(
    page,
    `${BUY}
    h.grant(${price('carry.apron', 1) + price('carry.apron', 2) + price('carry.apron', 3) + price('carry.apron', 4) + price('legs.permits', 1)});
    buy('carry.apron', 4); buy('legs.permits');
    h.grant(${wages});
    h.teleport(0, 0.6 / 57);
    h.look(0, -1.2);`,
  );
  const money0 = (await state(page)).money;
  await padPress(page, PAD.Y);
  expect((await state(page)).screen).toBe('catalog');
  // the first page, its focused row ringed
  await expect(page.locator('.screen.catalog .menu-tab.current')).toHaveAttribute('data-branch', 'hands');
  expect(await focused(page, '.screen.catalog')).toMatchObject({ cls: expect.stringContaining('cat-buy'), inside: true, ring: true });
  await catTo(page, 'tweezers.snap');
  if (SHOTS) await shot(page, 'catalog-focus-pad');

  // A: bought, one level
  await padPress(page, PAD.A);
  await tick(page, 0.1, 30);
  expect(await level(page, 'tweezers.snap')).toBe(1);
  // A held: after a moment it buys again, and stops quietly when the wages run out (the next level costs more)
  await padHold(page, PAD.A);
  await tick(page, 1.5, 30);
  await padRelease(page, PAD.A);
  expect(await level(page, 'tweezers.snap')).toBe(2);
  expect((await state(page)).money).toBe(money0 - price('tweezers.snap', 1) - price('tweezers.snap', 2));
  await expect(page.locator('.screen.catalog .menu-message')).toHaveText('');
  // A once more: refused, and the locker says why
  await padPress(page, PAD.A);
  await tick(page, 0.1, 30);
  expect(await level(page, 'tweezers.snap')).toBe(2);
  await expect(page.locator('.screen.catalog .menu-message')).toHaveText('Not enough wages yet.');
  if (SHOTS) await shot(page, 'catalog-refused-pad', await around(page, '.screen.catalog .menu-foot', 8));

  // the bumpers: the next page and back; the focus starts at the top of each page
  await padPress(page, PAD.RB);
  await expect(page.locator('.screen.catalog .menu-tab.current')).toHaveAttribute('data-branch', 'carry');
  expect((await catRows(page)).at).toBe(0);
  await padPress(page, PAD.RB);
  await expect(page.locator('.screen.catalog .menu-tab.current')).toHaveAttribute('data-branch', 'legs');
  await padPress(page, PAD.LB);
  await expect(page.locator('.screen.catalog .menu-tab.current')).toHaveAttribute('data-branch', 'carry');
  await padPress(page, PAD.RB);

  // X on the permits' row: the locker closes and the inlet is out, to be set down; here at the Pass it is refused, and
  // the prompt says why; B puts it away
  await catTo(page, 'legs.permits');
  await expect(page.locator('.screen.catalog [data-item="legs.permits"] .cat-place')).toBeVisible();
  await padPress(page, PAD.X);
  await tick(page, 0.1, 30);
  expect((await state(page)).screen).toBeNull();
  expect(await page.evaluate(() => window.__hts!.placed().ghost)).toBe(true);
  await expect(page.locator('.hud-prompt')).toHaveText('Not on the Pass.');
  const inlets = (await state(page)).inlets;
  await padPress(page, PAD.A);
  await tick(page, 0.1, 30);
  expect((await state(page)).inlets).toBe(inlets);
  await padPress(page, PAD.B);
  await tick(page, 0.1, 30);
  expect(await page.evaluate(() => window.__hts!.placed().ghost)).toBe(false);
  await atWork(page);
});

// --- placement ------------------------------------------------------------------------------------------------

test('placement on the pad: A takes out an inlet, the right stick aims, a spot refused says why and A does nothing there, A sets it down; A picks it up again (free), it is set down elsewhere, and B puts it away', async ({ page }) => {
  // seven metres out from the Pass with an inlet permit, looking down the slope; a sprinkle plucked where the shift
  // begins, so that the first tutorial ticket's line (until its action is done once) leaves the prompt to the inlet
  await atWorkByPad(
    page,
    `${BUY}
    const tg = h.nearestTarget();
    h.stepTicks(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} });
    h.grant(${price('carry.apron', 1) + price('carry.apron', 2) + price('carry.apron', 3) + price('carry.apron', 4) + price('legs.permits', 1)});
    buy('carry.apron', 4); buy('legs.permits');
    const s0 = h.state();
    h.teleport(s0.player.u + 7 / ${R_MAJOR}, s0.player.v + 1.5 / ${R_TUBE});
    h.look(0, -0.55);`,
  );
  await tick(page, 0.2, 30);
  const prompt = page.locator('.hud-prompt');
  await expect(prompt).toHaveText('A Place a tube inlet (1 free)');
  expect(await padCaps(page, '.hud-prompt')).toEqual(['A']);
  const s0 = await state(page);
  const money0 = s0.money;

  // A: the inlet is out, its ghost where the reticle is; the prompt names the pad's buttons
  await padPress(page, PAD.A);
  await tick(page, 0.1, 30);
  expect(await page.evaluate(() => window.__hts!.placed().ghost)).toBe(true);
  await expect(prompt).toHaveText('Tube inlet: A to set it down · B to put it away');
  expect(await padCaps(page, '.hud-prompt')).toEqual(['A', 'B']);
  if (SHOTS) await shot(page, 'placing-pad');

  // the right stick up: the reticle leaves the frosting within reach; refused, and the prompt says why
  await padStick(page, 'R', 0, -1);
  await tick(page, 0.6, 30);
  await padStick(page, 'R', 0, 0);
  await tick(page, 0.1, 30);
  await expect(prompt).toHaveText('Too far away. Look at the frosting nearby.');
  await padPress(page, PAD.A);
  await tick(page, 0.1, 30);
  expect((await state(page)).inlets).toBe(s0.inlets);
  if (SHOTS) await shot(page, 'placing-refused-pad');

  // back down with the stick: A sets it down, and the inlet is placed
  await padStick(page, 'R', 0, 1);
  await tick(page, 0.6, 30);
  await padStick(page, 'R', 0, 0);
  await tick(page, 0.1, 30);
  await expect(prompt).toHaveText('Tube inlet: A to set it down · B to put it away');
  await padPress(page, PAD.A);
  await tick(page, 0.2, 30);
  const s1 = await state(page);
  expect(s1.inlets).toBe(s0.inlets + 1);
  const at1 = await page.evaluate(() => window.__hts!.inletsAt().at(-1)!);

  // the reticle on it: A picks it up (a move costs nothing), it is set down a little to the right with A
  await expect(prompt).toContainText('A');
  expect(await padCaps(page, '.hud-prompt')).toEqual(['A']);
  await padPress(page, PAD.A);
  await tick(page, 0.2, 30);
  expect((await state(page)).inlets).toBe(s0.inlets);
  await expect(prompt).toHaveText('Tube inlet: A to set it down · B to put it away');
  await padStick(page, 'R', 1, 0);
  await tick(page, 0.2, 30);
  await padStick(page, 'R', 0, 0);
  await tick(page, 0.1, 30);
  await padPress(page, PAD.A);
  await tick(page, 0.2, 30);
  expect((await state(page)).inlets).toBe(s0.inlets + 1);
  const at2 = await page.evaluate(() => window.__hts!.inletsAt().at(-1)!);
  expect(Math.abs(at2[0] - at1[0]) + Math.abs(at2[1] - at1[1])).toBeGreaterThan(1e-3);
  expect((await state(page)).money).toBe(money0);

  // picked up once more and put away with B: the permit free again, nothing spent
  await padPress(page, PAD.A);
  await tick(page, 0.2, 30);
  expect(await page.evaluate(() => window.__hts!.placed().ghost)).toBe(true);
  await padPress(page, PAD.B);
  await tick(page, 0.2, 30);
  expect(await page.evaluate(() => window.__hts!.placed().ghost)).toBe(false);
  expect((await state(page)).inlets).toBe(s0.inlets);
  await expect(prompt).toHaveText('A Place a tube inlet (1 free)');
  expect((await state(page)).money).toBe(money0);
  await atWork(page);
});

// --- the map ----------------------------------------------------------------------------------------------------

test('the map on the pad: View opens it; the left stick moves the cursor and the right one reads the panel beside it; the triggers zoom; the bumpers go from thing to thing; A sets a waypoint, X clears it; X picks an inlet up and A moves it, free; B closes', async ({ page }) => {
  await atWorkByPad(page, PASS);
  await padPress(page, PAD.VIEW);
  expect((await state(page)).screen).toBe('map');
  const peek = () => page.evaluate(() => window.__hts!.mapPeek());
  expect(await padCaps(page, '.screen.map .menu-help')).toEqual(['A', 'X', 'RT', 'LT', 'LB', 'RB', 'R↑', 'R↓', 'B']);
  const m0 = await peek();
  expect(m0.hover).toBe('you:0');
  // the cursor is the pad's on the map: no button of the panel has the focus (A would not press it)
  await tick(page, 0.1, 30);
  expect(await focused(page)).toBeNull();

  // the left stick: the cursor moves
  await padStick(page, 'L', 1, 0);
  await tick(page, 0.5, 30);
  await padStick(page, 'L', 0, 0);
  const m1 = await peek();
  expect(m1.cursor[0]).toBeGreaterThan(m0.cursor[0] + 10);
  if (SHOTS) await shot(page, 'map-pad');
  // the right stick: the cursor stays, and the panel beside the map reads on
  const side = page.locator('.screen.map .map-side');
  const room = await side.evaluate((e) => e.scrollHeight - e.clientHeight);
  await padStick(page, 'R', 0, 1);
  await tick(page, 0.5, 30);
  await padStick(page, 'R', 0, 0);
  expect((await peek()).cursor).toEqual(m1.cursor);
  expect(room, 'the panel beside the map has more than it shows (two hours in, at 1280 by 800)').toBeGreaterThan(2);
  expect(await side.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);

  // the triggers: RT zooms in about the cursor, LT out
  await padPress(page, PAD.RT);
  expect((await peek()).zoom).toBe(2 * m0.zoom);
  await padPress(page, PAD.LT);
  expect((await peek()).zoom).toBe(m0.zoom);

  // A where nothing is (the d-pad steps the cursor down off whatever it is on): a waypoint; X: cleared
  for (let i = 0; i < 12 && (await peek()).hover !== null; i++) await padPress(page, PAD.DOWN);
  expect((await peek()).hover).toBeNull();
  await padPress(page, PAD.A);
  await expect(page.locator('.screen.map .map-message')).toHaveText('Waypoint set. Follow it on the compass.');
  expect((await peek()).waypoint).not.toBeNull();
  await padPress(page, PAD.X);
  await expect(page.locator('.screen.map .map-message')).toHaveText('Waypoint cleared.');
  expect((await peek()).waypoint).toBeNull();

  // the bumpers: from thing to thing, the cursor on each; on to a placed inlet
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    await padPress(page, PAD.RB);
    const h = (await peek()).hover;
    expect(h).not.toBeNull();
    seen.push(h!);
    if (h!.startsWith('inlet:') && (await page.evaluate((i) => window.__hts!.inletsAt()[i][2], Number(h!.split(':')[1]))) === 1) break;
  }
  const inlet = seen.at(-1)!;
  expect(inlet).toMatch(/^inlet:/);
  expect(new Set(seen).size).toBe(seen.length);
  await padPress(page, PAD.LB);
  if (seen.length > 1) expect((await peek()).hover).toBe(seen.at(-2));
  await padPress(page, PAD.RB);
  expect((await peek()).hover).toBe(inlet);
  // X picks it up; the left stick moves it on a little; A sets it down there: moved, no charge
  const money = (await state(page)).money;
  const idx = Number(inlet.split(':')[1]);
  const before = await page.evaluate((i) => window.__hts!.inletsAt()[i], idx);
  await padPress(page, PAD.X);
  expect((await peek()).mode).toBe('move');
  await padStick(page, 'L', 0.6, 0);
  await tick(page, 0.25, 30);
  await padStick(page, 'L', 0, 0);
  await padPress(page, PAD.A);
  await tick(page, 0.2, 30);
  await expect(page.locator('.screen.map .map-message')).toHaveText('Moved. No charge.');
  const after = await page.evaluate((i) => window.__hts!.inletsAt()[i], idx);
  expect(Math.abs(after[0] - before[0]) + Math.abs(after[1] - before[1])).toBeGreaterThan(1e-3);
  expect((await state(page)).money).toBeGreaterThanOrEqual(money);

  // B: back to work
  await padPress(page, PAD.B);
  await atWork(page);
});

// --- the ending's receipt -----------------------------------------------------------------------------------------

test("the ending's receipt on the pad: the focus on its button, ringed; the d-pad reads it to the end; A closes it", async ({ page }) => {
  await atWorkByPad(page, PASS);
  await hookOpen(page, 'ending');
  await padWake(page);
  expect(await focused(page, '.screen.ending')).toMatchObject({ cls: expect.stringContaining('ending-close'), inside: true, ring: true });
  expect(await padReachAll(page, '.screen.ending', 80)).toEqual([]);
  expect(await focused(page, '.screen.ending')).toMatchObject({ inside: true });
  await padPress(page, PAD.A);
  await atWork(page);
});

// --- in Turkish ---------------------------------------------------------------------------------------------------

test('in Turkish on the pad: the same buttons in the locker, on the break card and in the settings, the words Turkish', async ({ page }) => {
  await atWorkByPad(page, PASS, 'tr');
  await padPress(page, PAD.Y);
  expect((await state(page)).screen).toBe('catalog');
  expect(await padCaps(page, '.screen.catalog .menu-help')).toEqual(['A', 'X', 'LB', 'RB', 'B']);
  await expect(page.locator('.screen.catalog .menu-help')).not.toContainText('buy');
  if (SHOTS) await shot(page, 'catalog-pad-tr');
  await padPress(page, PAD.B);
  await padPress(page, PAD.MENU);
  expect(await padCaps(page, '.overlay .btn')).toEqual(['B']);
  expect(await focused(page, '.overlay')).toMatchObject({ inside: true, ring: true });
  if (SHOTS) await shot(page, 'break-card-pad-tr');
  expect(await padTo(page, PAD.DOWN, '.overlay-action[data-pause="settings"]')).toBe(true);
  await padPress(page, PAD.A);
  expect((await state(page)).screen).toBe('settings');
  expect(await padCaps(page, '.screen.settings .menu-help')).toEqual(['D↑', 'D↓', 'D←', 'D→', 'LB', 'RB', 'B']);
  await expect(page.locator('.screen.settings .menu-help')).toContainText('değiştir');
  await padPress(page, PAD.DOWN);
  await padPress(page, PAD.DOWN);
  if (SHOTS) await shot(page, 'settings-pad-tr');
  await padPresses(page, [PAD.B, PAD.B]);
  await atWork(page);
});
