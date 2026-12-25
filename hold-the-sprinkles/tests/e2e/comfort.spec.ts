// The comfort controls (docs/SPEC.md, "Comfort and accessibility" and "Controls"; job M6-23), one test per
// option, each named by its option, with real input: keys pressed, mouse buttons held and dragged, settings
// rows clicked, a gamepad stub's buttons and sticks moved (navigator.getGamepads, in the page before it
// loads). The hooks stage the shift (purchases, a place out on the frosting), freeze the display clock so
// that frames happen only through advance(), and read what happened. In the headless shell the browser
// refuses the pointer, so the mouse looks around by dragging (D120): the middle button, which nothing is
// bound to, drags here. The pointer lock itself is in comfort.lock.spec.ts. M6-14 adds more options here.
//
// HTS_COMFORT_SHOTS=1 also writes the pictures of docs/screenshots/m6/comfort/ to artifacts/comfort/.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { PAN_MAX } from '../../src/app/look.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { TOOL_TUNING } from '../../src/content/tools.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { CONFETTI_START } from '../../src/render/party.ts';
import { verticalFov } from '../../src/render/renderer.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { FLASHES_PER_SECOND, FlashMeter, FullScreenMeter } from '../../tools/flash.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { padSet, plugInPad } from './pad.ts';
import { painting } from './paint.ts';
import { ALL_CERTS, LAST_ONE, PLUCK, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the camera, the state and the page.
test.use({ paint: 'looked at' });

interface St {
  tick: number;
  endTick: number;
  context: string;
  screen: string | null;
  overlay: string;
  running: boolean;
  tool: number;
  buttons: number;
  player: { u: number; v: number; yaw: number; aimYaw: number; aimPitch: number; dist: number; rideV: number; rideYaw: number };
  camera: { yaw: number; pitch: number; reticleX: number; reticleY: number; edgeX: number; edgeY: number };
}

interface Cam {
  camX: number;
  camY: number;
  camZ: number;
  fwdX: number;
  fwdY: number;
  fwdZ: number;
  rightX: number;
  rightY: number;
  rightZ: number;
  fov: number;
  handFov: number;
  /** The canvas's drawing size, in pixels. */
  width: number;
  height: number;
}

const OUT = 'artifacts/comfort';
const SHOTS = !!process.env.HTS_COMFORT_SHOTS;
/** Radians per pixel of mouse movement at sensitivity 50 (src/app/controls.ts). */
const RAD_PER_PX = 0.0016;
/** Radians per second at full stick and sensitivity 50, and up and down's share of it (src/app/controls.ts). */
const STICK = 2.6;

const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const cam = (page: Page): Promise<Cam> => page.evaluate(() => window.__hts!.render() as unknown as Cam);
/** Display frames (the clock is frozen): `secs` of them at `fps`, the picture drawn on the last (software drawing is slow). */
const tick = (page: Page, secs = 0.1, fps = 10): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
const set = (page: Page, patch: Record<string, unknown>): Promise<void> => page.evaluate((p) => window.__hts!.settings(p), patch);
/** The difference of two headings, in (-pi, pi]. */
const turn = (a: number, b: number): number => {
  const d = a - b;
  return d - 2 * Math.PI * Math.floor(d / (2 * Math.PI) + 0.5);
};

// --- the stub gamepad (tests/e2e/pad.ts) ---------------------------------------------------------------------

/** A button down or up, and a stick's axis, read at the next frame. */
const padButton = (page: Page, b: number, down: boolean): Promise<void> => padSet(page, { buttons: { [b]: down ? 1 : 0 } });
const padAxis = (page: Page, a: number, v: number): Promise<void> => padSet(page, { axes: { [a]: v } });
/** A tap of a pad button, a frame down and a frame up. */
async function padTap(page: Page, b: number): Promise<void> {
  await padButton(page, b, true);
  await tick(page, 0.1, 10);
  await padButton(page, b, false);
  await tick(page, 0.1, 10);
}

// --- staging -------------------------------------------------------------------------------------------------

/** Load a fresh shift, run the staging code in the page (the clock frozen), and be at work. */
async function begin(page: Page, stage = '', opts: { pad?: boolean; query?: string } = {}): Promise<void> {
  if (opts.pad) await page.addInitScript(plugInPad);
  await page.goto(`./?test=1&fresh&preset=test${opts.query ?? ''}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, stage);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page);
}

/** Out on open frosting, `m` metres from the Pass along the ring, facing on along it and a little down. */
const OUT_THERE = (m = 15): string => `
  const s0 = h.state();
  h.teleport(s0.player.u + ${m} / (${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v)), s0.player.v);
  h.look(0, -0.2);
  h.advance(0.3, 10);`;

/** Hold a mouse button at the middle of the window and drag by (dx, dy) in `steps` moves; frames follow while it is held. */
async function drag(page: Page, dx: number, dy: number, opts: { steps?: number; button?: 'left' | 'middle' | 'right'; frames?: number } = {}): Promise<void> {
  const button = opts.button ?? 'middle';
  await page.mouse.move(640, 400);
  await page.mouse.down({ button });
  await page.mouse.move(640 + dx, 400 + dy, { steps: opts.steps ?? 1 });
  await tick(page, (opts.frames ?? 1) / 60, 60);
  await page.mouse.up({ button });
  await tick(page, 1 / 60, 60);
}

async function openSettingsFromBreak(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay-action[data-pause="settings"]');
  await expect.poll(async () => (await state(page)).screen).toBe('settings');
}

/** From the settings opened over the break card: Escape back to the card, and its button back to work. */
async function backToWork(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).screen).toBeNull();
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay .btn');
  await expect.poll(async () => (await state(page)).overlay).toBe('none');
  await tick(page);
}

/** Eye height over the frosting and the view's roll against it (its right along the frosting's normal), from the camera alone. */
function eyeAndRoll(c: Cam): { eye: number; roll: number } {
  const rho = Math.hypot(c.camX, c.camZ);
  const dr = rho - R_MAJOR;
  const d = Math.hypot(dr, c.camY);
  const n = [((dr / d) * c.camX) / rho, c.camY / d, ((dr / d) * c.camZ) / rho];
  return { eye: d - R_TUBE, roll: c.rightX * n[0] + c.rightY * n[1] + c.rightZ * n[2] };
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88 });
}

// --- the settings screen ---------------------------------------------------------------------------------------

test('the settings: every comfort option from the first minute, grouped as the brief groups them, nothing locked @check', async ({ page }) => {
  // the first minute of a fresh shift, from the break card
  await begin(page);
  await openSettingsFromBreak(page);
  const screen = page.locator('.screen.settings');
  await expect(screen).toBeVisible();
  // grouped as the brief groups them: hands, stomach, eyes, attention; then sound and graphics
  expect(await screen.locator('.set-page .group-title').allTextContents()).toEqual(['Language', 'Hands', 'Stomach', 'Eyes', 'Attention', 'Sound', 'Graphics']);
  // every row on the screen, by group (tests/content/settingstests.test.ts checks that this list holds every row)
  const rows: [string, string[]][] = [
    ['Language', ['language']],
    ['Hands', ['useMode', 'throttleMode', 'sprintMode', 'steadyMode', 'autoPour', 'mouseSens', 'invertYMouse', 'stickSensX', 'stickSensY', 'invertYPad', 'deadZone', 'stickCurve', 'steadySens', 'aimSmoothing']],
    ['Stomach', ['fov', 'centreDot', 'speedLimit', 'shake', 'reducedMotion', 'rideCamera', 'rideRecentre', 'tubeFade', 'brightness', 'bloom']],
    ['Eyes', ['reduceFlashing', 'colourBlind', 'textScale', 'highContrastReticle']],
    ['Attention', ['pauseOnBlur', 'shiftClock', 'paybackEstimates']],
    ['Sound', ['volMaster', 'volMusic', 'volSfx', 'volAmbience', 'volUi', 'podcast', 'music']],
    ['Graphics', ['preset', 'measure', 'renderScale', 'fullscreen', 'perfOverlay']],
  ];
  for (const [head, ids] of rows) {
    const section = screen.locator('.set-section', { has: page.locator('.group-title', { hasText: new RegExp(`^${head}$`) }) });
    for (const id of ids) await expect(section.locator(`#set-${id}`), `${head}: ${id}`).toHaveCount(1);
  }
  // nothing locked, nothing greyed out, on either page (a Default with nothing to put back is the only exception)
  await expect(screen.locator('[disabled]:not(.bind-reset):not(.bind-reset-all), [aria-disabled="true"]')).toHaveCount(0);
  // the new rows, with their defaults: shake at full, flashing and smoothing off, the clock and the overlay off,
  // the window not in full screen
  await expect(page.locator('#set-shake')).toHaveValue('100');
  for (const id of ['reduceFlashing', 'aimSmoothing', 'shiftClock', 'perfOverlay', 'fullscreen']) await expect(page.locator(`#set-${id}`), id).toHaveAttribute('aria-checked', 'false');
  // the controls page is the second tab: every action
  await page.click('.settings .menu-tab[data-tab="controls"]');
  await expect(page.locator('.bind-page')).toBeVisible();
  await expect(page.locator('.bind-row[data-action]')).toHaveCount(33);
  await page.click('.settings .menu-tab[data-tab="options"]');
  // turn the shift clock on; one press of Escape leaves the screen, and the card's button goes back to work
  await page.click('#set-shiftClock');
  await expect(page.locator('#set-shiftClock')).toHaveAttribute('aria-checked', 'true');
  await backToWork(page);
  await expect(page.locator('.hud-clock')).toBeVisible();
});

test('the settings from the title, in English and Turkish: the same screen, the four comfort groups and the controls page lay out cleanly', async ({ page }) => {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  for (const lang of ['en', 'tr'] as const) {
    await page.evaluate((l) => window.__hts!.locale(l), lang);
    await page.click('.title-btn.settings');
    await expect(page.locator('.screen.settings')).toBeVisible();
    expect(await layoutProblems(page), `options, ${lang}`).toEqual([]);
    // the comfort groups in view for the picture
    await page.locator('.set-section', { has: page.locator('#set-useMode') }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, `settings-hands-1280x800-${lang}`);
    await page.locator('.set-section', { has: page.locator('#set-fov') }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, `settings-stomach-1280x800-${lang}`);
    await page.locator('.set-section', { has: page.locator('#set-reduceFlashing') }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, `settings-eyes-attention-1280x800-${lang}`);
    await page.click('.settings .menu-tab[data-tab="controls"]');
    expect(await layoutProblems(page), `controls, ${lang}`).toEqual([]);
    await shot(page, `controls-1280x800-${lang}`);
    await page.click('.settings .menu-tab[data-tab="options"]');
    // one press of Escape goes back to the title
    await page.keyboard.press('Escape');
    await expect(page.locator('.screen.settings')).toBeHidden();
    expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
  }
  expect(await page.locator('.title-btn.settings').textContent()).toBe('Ayarlar');
});

// --- hands ---------------------------------------------------------------------------------------------------

test('hold or toggle: using the tool on foot', async ({ page }) => {
  await begin(page, OUT_THERE());
  const using = async (): Promise<boolean> => ((await state(page)).buttons & BTN_USE) !== 0;
  // hold (the default): on while the button is held, off when let go
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await tick(page);
  expect(await using()).toBe(true);
  await page.mouse.up();
  await tick(page);
  expect(await using()).toBe(false);
  // toggle: a click starts it and it goes on with the button up; the next click stops it
  await set(page, { useMode: 'toggle' });
  await page.mouse.click(640, 400);
  await tick(page, 0.5);
  expect(await using()).toBe(true);
  await page.mouse.click(640, 400);
  await tick(page, 0.3);
  expect(await using()).toBe(false);
});

test("hold or toggle: the Glazier's throttle, apart from walking", async ({ page }) => {
  await begin(page, `${own([['ride.unlock', 1], ALL_CERTS])}${OUT_THERE()}`);
  await set(page, { throttleMode: 'toggle' });
  // on foot the throttle's setting changes nothing: W walks while it is held
  const a = await state(page);
  await page.keyboard.down('KeyW');
  await tick(page, 0.5);
  await page.keyboard.up('KeyW');
  await tick(page, 0.3);
  const b = await state(page);
  expect(b.player.dist - a.player.dist).toBeGreaterThan(1);
  await tick(page, 1);
  expect((await state(page)).player.dist - b.player.dist).toBeLessThan(0.05);
  // on the Glazier, a press of W opens the throttle and it stays open with the key up
  await page.keyboard.press('Digit5');
  await tick(page, 0.5);
  const c = await state(page);
  await page.keyboard.press('KeyW');
  await tick(page, 2);
  const d = await state(page);
  expect(d.player.dist - c.player.dist).toBeGreaterThan(4);
  await tick(page, 1);
  const e = await state(page);
  expect(e.player.dist - d.player.dist).toBeGreaterThan(4);
  // the next press closes it: the Glazier rolls to a stop
  await page.keyboard.press('KeyW');
  await tick(page, 3);
  const f = await state(page);
  await tick(page, 1);
  expect((await state(page)).player.dist - f.player.dist).toBeLessThan(0.05);
  // hold: it stops as soon as the key is up
  await set(page, { throttleMode: 'hold' });
  await page.keyboard.down('KeyW');
  await tick(page, 1);
  await page.keyboard.up('KeyW');
  await tick(page, 3);
  const g = await state(page);
  await tick(page, 1);
  expect((await state(page)).player.dist - g.player.dist).toBeLessThan(0.05);
});

test('auto-walk: one press walks on with no key held; back stops it', async ({ page }) => {
  await begin(page, OUT_THERE());
  const a = await state(page);
  await page.keyboard.press('KeyZ');
  await tick(page, 2);
  const b = await state(page);
  expect(b.player.dist - a.player.dist).toBeGreaterThan(5);
  // it walks where the camera looks: a drag turns it
  await drag(page, 200, 0, { frames: 2 });
  await tick(page, 0.5);
  const c = await state(page);
  expect(Math.abs(turn(c.player.yaw, b.player.yaw))).toBeGreaterThan(0.2);
  await page.keyboard.press('KeyS');
  await tick(page, 0.5);
  const d = await state(page);
  await tick(page, 1);
  expect((await state(page)).player.dist - d.player.dist).toBeLessThan(0.05);
});

test('lane lock: the walk keeps its heading while the view turns', async ({ page }) => {
  await begin(page, OUT_THERE());
  const a = await state(page);
  await page.keyboard.press('KeyC');
  await tick(page);
  await page.keyboard.down('KeyW');
  await tick(page, 0.5);
  await drag(page, 400, 0, { frames: 2 });
  await tick(page, 0.5);
  const b = await state(page);
  await page.keyboard.up('KeyW');
  // the view turned; the walk did not
  expect(Math.abs(turn(b.camera.yaw, a.camera.yaw))).toBeGreaterThan(0.5);
  expect(Math.abs(turn(b.player.yaw, a.camera.yaw))).toBeLessThan(1e-9);
  // unlocked, the walk follows the view again
  await page.keyboard.press('KeyC');
  await page.keyboard.down('KeyW');
  await tick(page, 0.3);
  await page.keyboard.up('KeyW');
  const c = await state(page);
  expect(Math.abs(turn(c.player.yaw, c.camera.yaw))).toBeLessThan(1e-9);
});

test('look settings: mouse sensitivity and invert, stick sensitivity across and up and down, stick invert, dead zone and curve', async ({ page }) => {
  await begin(page, OUT_THERE(), { pad: true });
  // the mouse: exactly RAD_PER_PX a pixel at 50, twice at 100; inverted, up looks down
  for (const [sens, invert] of [[50, false], [100, false], [25, true]] as const) {
    await set(page, { mouseSens: sens, invertYMouse: invert });
    const a = await state(page);
    await drag(page, 100, -50);
    const b = await state(page);
    const k = RAD_PER_PX * (sens / 50);
    expect(turn(a.camera.yaw, b.camera.yaw), `across at ${sens}`).toBeCloseTo(100 * k, 9);
    expect(b.camera.pitch - a.camera.pitch, `up at ${sens}${invert ? ', inverted' : ''}`).toBeCloseTo((invert ? -50 : 50) * k, 9);
  }
  // the right stick: full right for half a second turns STICK x 0.5 at 50; up and down at three quarters
  const stick = async (axis: number, v: number, secs: number): Promise<{ yaw: number; pitch: number }> => {
    const a = await state(page);
    await padAxis(page, axis, v);
    await tick(page, secs, 60);
    await padAxis(page, axis, 0);
    await tick(page, 1 / 60, 60);
    const b = await state(page);
    return { yaw: turn(a.camera.yaw, b.camera.yaw), pitch: b.camera.pitch - a.camera.pitch };
  };
  await set(page, { stickCurve: 1, deadZone: 15 });
  const base = await stick(2, 1, 0.5);
  expect(base.yaw).toBeCloseTo(STICK * 0.5, 2);
  await set(page, { stickSensX: 100 });
  expect((await stick(2, 1, 0.5)).yaw).toBeCloseTo(STICK, 2);
  // up and down has its own sensitivity, and its own invert (pushed up, the view looks up)
  // (its default is 40)
  const up = await stick(3, -1, 0.2);
  expect(up.pitch).toBeCloseTo(STICK * 0.75 * 0.8 * 0.2, 2);
  await set(page, { stickSensY: 100 });
  expect((await stick(3, -1, 0.2)).pitch).toBeCloseTo(STICK * 0.75 * 2 * 0.2, 2);
  await set(page, { stickSensY: 40 });
  await set(page, { invertYPad: true });
  expect((await stick(3, -1, 0.2)).pitch).toBeCloseTo(-up.pitch, 2);
  // the dead zone: a stick resting at 10% does nothing at 15%, and turns at 5%
  await set(page, { stickSensX: 50, deadZone: 15 });
  expect(Math.abs((await stick(2, 0.1, 0.5)).yaw)).toBe(0);
  await set(page, { deadZone: 5 });
  expect(Math.abs((await stick(2, 0.1, 0.5)).yaw)).toBeGreaterThan(0.001);
  // the curve: half a push turns slower with a steeper curve, a full push the same
  await set(page, { deadZone: 0, stickCurve: 1 });
  const half1 = (await stick(2, 0.5, 0.5)).yaw;
  await set(page, { stickCurve: 2 });
  const half2 = (await stick(2, 0.5, 0.5)).yaw;
  expect(half2).toBeLessThan(half1 * 0.7);
  expect((await stick(2, 1, 0.5)).yaw).toBeCloseTo(base.yaw, 2);
});

test('no acceleration and no smoothing unless turned on: the turn is exactly proportional to the mouse at any speed; aim smoothing pays it all out', async ({ page }) => {
  await begin(page, OUT_THERE());
  // the same 300 pixels in one quick move, in thirty small ones, and over thirty frames: the same turn
  const turned = async (fn: () => Promise<void>): Promise<number> => {
    const a = await state(page);
    await fn();
    return turn(a.camera.yaw, (await state(page)).camera.yaw);
  };
  const exact = 300 * RAD_PER_PX;
  expect(await turned(() => drag(page, 300, 0, { steps: 1 }))).toBeCloseTo(exact, 9);
  expect(await turned(() => drag(page, 300, 0, { steps: 30 }))).toBeCloseTo(exact, 9);
  expect(
    await turned(async () => {
      await page.mouse.move(640, 400);
      await page.mouse.down({ button: 'middle' });
      for (let i = 1; i <= 30; i++) {
        await page.mouse.move(640 + i * 10, 400);
        await tick(page, 1 / 60, 60);
      }
      await page.mouse.up({ button: 'middle' });
      await tick(page, 1 / 60, 60);
    }),
  ).toBeCloseTo(exact, 9);
  // a slow drag and a fast one of the same length turn the same: no acceleration
  expect(await turned(() => drag(page, -40, 0, { steps: 40 }))).toBeCloseTo(-40 * RAD_PER_PX, 9);
  // with aim smoothing on, the first frame shows part of the move, and the rest arrives over the next frames
  await set(page, { aimSmoothing: true });
  const a = await state(page);
  await page.mouse.move(640, 400);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(940, 400);
  await tick(page, 1 / 60, 60);
  const part = turn(a.camera.yaw, (await state(page)).camera.yaw);
  expect(part).toBeGreaterThan(0.05 * exact);
  expect(part).toBeLessThan(0.6 * exact);
  await tick(page, 0.1, 60);
  const most = turn(a.camera.yaw, (await state(page)).camera.yaw);
  expect(most).toBeGreaterThan(0.9 * exact);
  expect(most).toBeLessThan(exact);
  await tick(page, 1, 60);
  await page.mouse.up({ button: 'middle' });
  expect(turn(a.camera.yaw, (await state(page)).camera.yaw)).toBeCloseTo(exact, 9);
});

test('the mouse and a gamepad stick look together: their turns add', async ({ page }) => {
  await begin(page, OUT_THERE(), { pad: true });
  await set(page, { stickCurve: 1, deadZone: 0 });
  // the stick alone for six frames, the mouse alone, then both in the same six frames
  const a = await state(page);
  await padAxis(page, 2, 1);
  await tick(page, 0.1, 60);
  await padAxis(page, 2, 0);
  await tick(page, 1 / 60, 60);
  const b = await state(page);
  const stickTurn = turn(a.camera.yaw, b.camera.yaw);
  await drag(page, 150, 0);
  const c = await state(page);
  const mouseTurn = turn(b.camera.yaw, c.camera.yaw);
  await page.mouse.move(640, 400);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(790, 400);
  await padAxis(page, 2, 1);
  await tick(page, 0.1, 60);
  await padAxis(page, 2, 0);
  await page.mouse.up({ button: 'middle' });
  await tick(page, 1 / 60, 60);
  const d = await state(page);
  expect(stickTurn).toBeGreaterThan(0.2);
  expect(mouseTurn).toBeCloseTo(150 * RAD_PER_PX, 9);
  expect(turn(c.camera.yaw, d.camera.yaw)).toBeCloseTo(stickTurn + mouseTurn, 6);
});

// --- rebinding -------------------------------------------------------------------------------------------------

const slot = (page: Page, action: string, device: 'kbm' | 'pad', i: number) => page.locator(`.bind-row[data-action="${action}"] .bind-slot[data-device="${device}"][data-slot="${i}"]`);

test('rebinding: bind a key, a warning that names the other action, swap, keep both, reset, Escape while listening; it survives a reload and the handbook follows', async ({ page }) => {
  await begin(page, OUT_THERE());
  await openSettingsFromBreak(page);
  await page.click('.settings .menu-tab[data-tab="controls"]');
  // Interact's first key: E. Chosen, it listens; Q binds it
  await expect(slot(page, 'interact', 'kbm', 0)).toHaveText('E');
  await slot(page, 'interact', 'kbm', 0).click();
  await expect(slot(page, 'interact', 'kbm', 0)).toHaveClass(/listening/);
  await expect(page.locator('.bind-notice')).toContainText('Interact: press a key or a mouse button, or turn the wheel.');
  await page.keyboard.press('KeyQ');
  await expect(slot(page, 'interact', 'kbm', 0)).toHaveText('Q');
  await expect(page.locator('.bind-notice')).toBeHidden();
  // a key another action holds: the warning names it, and nothing changes until the player chooses
  await slot(page, 'hop', 'kbm', 0).click();
  await page.keyboard.press('KeyM');
  const notice = page.locator('.bind-notice');
  await expect(notice).toHaveClass(/warn/);
  await expect(notice.locator('.bind-notice-text')).toHaveText('M already does Map.');
  await expect(notice.locator('.bind-notice-note')).toHaveText('Swap gives Map Space instead.');
  await shot(page, 'conflict-1280x800-en');
  await expect(slot(page, 'hop', 'kbm', 0)).toHaveText('Space');
  // swap: Hop takes M, Map takes Space
  await notice.getByRole('button', { name: 'Swap' }).click();
  await expect(slot(page, 'hop', 'kbm', 0)).toHaveText('M');
  await expect(slot(page, 'map', 'kbm', 0)).toHaveText('Space');
  // keep both: H in Hop's second slot is the handbook's too, and both keep it
  await slot(page, 'hop', 'kbm', 1).click();
  await page.keyboard.press('KeyH');
  await notice.getByRole('button', { name: 'Keep both' }).click();
  await expect(slot(page, 'hop', 'kbm', 1)).toHaveText('H');
  await expect(slot(page, 'handbook', 'kbm', 0)).toHaveText('H');
  // cancel: nothing changes
  await slot(page, 'fork', 'kbm', 0).click();
  await page.keyboard.press('KeyT');
  await expect(notice.locator('.bind-notice-text')).toHaveText('T already does Order tickets.');
  await notice.getByRole('button', { name: 'Cancel' }).click();
  await expect(slot(page, 'fork', 'kbm', 0)).toHaveText('F');
  // a mouse button and the wheel are keys too
  await slot(page, 'fork', 'kbm', 1).click();
  await page.mouse.click(300, 300, { button: 'middle' });
  await expect(slot(page, 'fork', 'kbm', 1)).toHaveText('MMB');
  // a required action is never left empty: Delete on Use's only key after its trigger was cleared is refused
  await slot(page, 'use', 'pad', 0).focus();
  await page.keyboard.press('Delete');
  await expect(slot(page, 'use', 'pad', 0)).toHaveText('–');
  await slot(page, 'use', 'kbm', 0).focus();
  await page.keyboard.press('Delete');
  await expect(slot(page, 'use', 'kbm', 0)).toHaveText('LMB');
  await expect(notice.locator('.bind-notice-text')).toHaveText('Use the tool in hand needs at least one key or button.');
  // Escape stays on Take a break
  await slot(page, 'pause', 'kbm', 0).click();
  await expect(notice.locator('.bind-notice-text')).toContainText('Escape stays on Take a break');
  // Default puts one action back; Use's trigger returns
  await page.locator('.bind-row[data-action="use"] .bind-reset').click();
  await expect(slot(page, 'use', 'pad', 0)).not.toHaveText('–');
  // Escape while a slot listens: it stops listening and leaves the settings, one press, nothing bound
  await slot(page, 'tickets', 'kbm', 0).click();
  await expect(slot(page, 'tickets', 'kbm', 0)).toHaveClass(/listening/);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).screen).toBeNull();
  expect((await state(page)).overlay).toBe('resume');
  // in play: Q interacts now and E does not; H opens the handbook, whose controls page says so at once
  await page.click('.overlay .btn');
  await expect.poll(async () => (await state(page)).overlay).toBe('none');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').bindings);
  expect(stored).toEqual({ interact: ['key:KeyQ', 'pad:b0'], hop: ['key:KeyM', 'key:KeyH', 'pad:b1'], map: ['key:Space', 'pad:b8'], fork: ['key:KeyF', 'mouse:1', 'pad:b12'] });
  await page.keyboard.press('KeyH');
  await expect.poll(async () => (await page.evaluate(() => { window.__hts!.advance(0.1, 10); return window.__hts!.state().screen; }))).toBe('handbook');
  await expect(page.locator('.hb-controls tr[data-row="interact"] .hb-kbm')).toHaveText('Q');
  await expect(page.locator('.hb-controls tr[data-row="hop"] .hb-kbm')).toHaveText(/^M\s*H$/);
  await page.keyboard.press('Escape');
  // a reload keeps it all (the settings are stored apart from the save)
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await page.click('.title-btn.settings');
  await page.click('.settings .menu-tab[data-tab="controls"]');
  await expect(slot(page, 'interact', 'kbm', 0)).toHaveText('Q');
  await expect(slot(page, 'map', 'kbm', 0)).toHaveText('Space');
  // reset all
  await page.locator('.bind-reset-all').click();
  await expect(slot(page, 'interact', 'kbm', 0)).toHaveText('E');
  await expect(slot(page, 'hop', 'kbm', 0)).toHaveText('Space');
  await expect(page.locator('.bind-reset-all')).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').bindings)).toEqual({});
});

test('rebinding on the gamepad: a button and a stick direction bind, a tap of B binds B, B held goes back', async ({ page }) => {
  await begin(page, OUT_THERE(), { pad: true });
  // the break card and Settings from the pad: Menu, then the card's buttons (A on Settings)
  await openSettingsFromBreak(page);
  await padTap(page, 5);
  await expect(page.locator('.bind-page')).toBeVisible();
  // Interact's first pad slot: the South button (A). Chosen, it listens; North binds it (and warns: the catalog's)
  await slot(page, 'interact', 'pad', 0).click();
  await expect(page.locator('.bind-notice')).toContainText('press a button or push a stick one way. Hold B to stop.');
  await padTap(page, 3);
  await expect(page.locator('.bind-notice-text')).toContainText('already does Supply Locker.');
  await page.locator('.bind-notice').getByRole('button', { name: 'Keep both' }).click();
  await expect(slot(page, 'interact', 'pad', 0)).toHaveText('Y');
  // a stick direction: the left stick pushed up, into Hop's second pad slot (Walk forward has it too)
  await slot(page, 'hop', 'pad', 1).click();
  await padAxis(page, 1, -0.9);
  await tick(page, 0.1, 10);
  await padAxis(page, 1, 0);
  await tick(page, 0.1, 10);
  await expect(page.locator('.bind-notice-text')).toContainText('already does Walk forward.');
  await page.locator('.bind-notice').getByRole('button', { name: 'Cancel' }).click();
  // a tap of B binds B (East): Hop already has it, in its first slot; in the second the two change places
  await slot(page, 'fork', 'pad', 1).click();
  await padTap(page, 1);
  await expect(page.locator('.bind-notice-text')).toContainText('already does Hop.');
  await page.locator('.bind-notice').getByRole('button', { name: 'Cancel' }).click();
  // all from the pad: A on a slot listens (the A that chose it binds nothing), the d-pad's left binds it; X empties it
  await slot(page, 'fork', 'pad', 1).focus();
  await padTap(page, 0);
  await expect(slot(page, 'fork', 'pad', 1)).toHaveClass(/listening/);
  await padTap(page, 14);
  await expect(slot(page, 'fork', 'pad', 1)).not.toHaveClass(/listening/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').bindings.fork)).toEqual(['key:KeyF', 'pad:b12', 'pad:b14']);
  await padTap(page, 2);
  await expect(slot(page, 'fork', 'pad', 1)).toHaveText('–');
  // B held half a second while a slot listens: it stops, and goes back to the break card, nothing bound
  // (the hold is timed by the wall clock, as the player feels it)
  await slot(page, 'fork', 'pad', 1).click();
  await padButton(page, 1, true);
  await tick(page, 0.1, 10);
  await page.waitForTimeout(600);
  await tick(page, 0.1, 10);
  await expect.poll(async () => (await state(page)).screen).toBeNull();
  await padButton(page, 1, false);
  await tick(page, 0.1, 10);
  expect((await state(page)).overlay).toBe('resume');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').bindings)).toEqual({ interact: ['key:KeyE', 'pad:b3'] });
});

test('keys are where they are on the keyboard, whatever it writes: Z on an AZERTY keyboard walks, and the pages name it Z', async ({ page }) => {
  // the browser's layout map as on a French keyboard (W writes z, A writes q, Q writes a)
  await page.addInitScript(() => {
    const map = new Map([
      ['KeyW', 'z'],
      ['KeyA', 'q'],
      ['KeyQ', 'a'],
      ['KeyZ', 'w'],
      ['KeyS', 's'],
      ['KeyD', 'd'],
      ['KeyE', 'e'],
    ]);
    Object.defineProperty(navigator, 'keyboard', { configurable: true, value: { getLayoutMap: () => Promise.resolve(map) } });
  });
  await begin(page, OUT_THERE());
  // the key where W is on a US keyboard, writing z: walks forward (KeyboardEvent.code, not the letter)
  const cdp = await page.context().newCDPSession(page);
  const key = (type: 'keyDown' | 'keyUp'): Promise<unknown> => cdp.send('Input.dispatchKeyEvent', { type, code: 'KeyW', key: 'z', text: type === 'keyDown' ? 'z' : undefined, windowsVirtualKeyCode: 90 });
  const a = await state(page);
  await key('keyDown');
  await tick(page, 0.5);
  await key('keyUp');
  await tick(page, 0.1);
  const b = await state(page);
  expect(b.player.dist - a.player.dist).toBeGreaterThan(1);
  // forward: along the view
  expect(Math.abs(turn(b.player.yaw, a.camera.yaw))).toBeLessThan(1e-9);
  // the controls page and the handbook call it Z, and auto-walk's key W
  await openSettingsFromBreak(page);
  await page.click('.settings .menu-tab[data-tab="controls"]');
  await expect(slot(page, 'moveF', 'kbm', 0)).toHaveText('Z');
  await expect(slot(page, 'moveL', 'kbm', 0)).toHaveText('Q');
  await expect(slot(page, 'autoWalk', 'kbm', 0)).toHaveText('W');
});

// --- Steady Hands, the field of view, the view's motion -------------------------------------------------------

test('Steady Hands: the view holds still, the reticle goes to near the edge, a push past it pans slowly, and let go it glides back', async ({ page }) => {
  await begin(page, OUT_THERE());
  await set(page, { centreDot: true });
  const a = await state(page);
  // hold the right button (Steady) and drag: the camera stays, the reticle moves
  await page.mouse.move(10, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(70, 380);
  await tick(page, 1 / 60, 60);
  const b = await state(page);
  expect(b.camera.yaw).toBe(a.camera.yaw);
  expect(b.camera.pitch).toBe(a.camera.pitch);
  expect(b.camera.reticleX).toBeCloseTo(60 * RAD_PER_PX * 0.4, 9);
  expect(b.camera.reticleY).toBeCloseTo(20 * RAD_PER_PX * 0.4, 9);
  // the aim follows the reticle, not the middle of the view: what is plucked is under the reticle
  expect(turn(b.player.aimYaw, b.camera.yaw)).toBeLessThan(-0.01);
  // far to the right: it stops close to the edge (85% of the way on screen), the camera still
  await page.mouse.move(1270, 380, { steps: 4 });
  await tick(page, 1 / 60, 60);
  const c = await state(page);
  expect(c.camera.reticleX).toBeCloseTo(c.camera.edgeX, 9);
  const ring = await page.locator('.reticle').boundingBox();
  const ringX = ring!.x + ring!.width / 2;
  expect(ringX).toBeGreaterThan(640 + 0.84 * 640);
  expect(ringX).toBeLessThan(640 + 0.86 * 640);
  // the centre dot stays in the middle of the view
  const dot = await page.locator('.centre-dot').boundingBox();
  expect(Math.abs(dot!.x + dot!.width / 2 - 640)).toBeLessThan(1);
  expect(Math.abs(dot!.y + dot!.height / 2 - 400)).toBeLessThan(1);
  await shot(page, 'steady-edge-1280x800');
  // let go: the reticle glides back to the middle as the view glides to where it was, so the aim does not jump;
  // the glide eases out and never turns the view faster than GLIDE_MAX (look.ts), so from the edge it takes
  // about two seconds to settle
  await page.mouse.up({ button: 'right' });
  await tick(page, 0.1, 60);
  const d = await state(page);
  expect(d.camera.reticleX).toBeGreaterThan(0);
  expect(d.camera.reticleX).toBeLessThan(c.camera.reticleX);
  await tick(page, 2.5, 60);
  const e = await state(page);
  expect(e.camera.reticleX).toBe(0);
  expect(turn(c.camera.yaw, e.camera.yaw)).toBeCloseTo(c.camera.reticleX, 3);
  // (the aim moves less than a degree on the way: the glide turns the view by the reticle's two angles)
  expect(Math.abs(turn(e.player.aimYaw, c.player.aimYaw))).toBeLessThan(0.017);
  // Steady Hands' own sensitivity: at 100 the reticle goes twice as far for the same drag
  await set(page, { steadySens: 100 });
  await page.mouse.move(600, 400);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(660, 400);
  await tick(page, 1 / 60, 60);
  expect((await state(page)).camera.reticleX).toBeCloseTo(60 * RAD_PER_PX * 0.8, 9);
  await page.mouse.up({ button: 'right' });
  await tick(page, 2.5, 60);
  await set(page, { steadySens: 50 });
  // pushed on past the edge, the view turns slowly: as a toggle (a right click turns it on), every frame of a
  // second gets a whole window's drag to the right, and the view turns PAN_MAX in that second, no more
  await set(page, { steadyMode: 'toggle' });
  await page.mouse.click(640, 400, { button: 'right' });
  await tick(page, 1 / 60, 60);
  await drag(page, 1200, 0);
  const f = await state(page);
  expect(f.camera.reticleX).toBeCloseTo(f.camera.edgeX, 9);
  for (let i = 0; i < 60; i++) {
    await page.mouse.move(20, 400);
    await page.mouse.down({ button: 'middle' });
    await page.mouse.move(1260, 400);
    await tick(page, 1 / 60, 60);
    await page.mouse.up({ button: 'middle' });
  }
  const g = await state(page);
  expect(turn(f.camera.yaw, g.camera.yaw)).toBeCloseTo(PAN_MAX, 6);
  expect(g.camera.reticleX).toBeCloseTo(g.camera.edgeX, 9);
  // a small push past the edge turns the view by a share of it
  await drag(page, 10, 0);
  const h = await state(page);
  expect(turn(g.camera.yaw, h.camera.yaw)).toBeGreaterThan(0);
  expect(turn(g.camera.yaw, h.camera.yaw)).toBeLessThan(10 * RAD_PER_PX * 0.4);
  // the next right click turns it off: the reticle glides home, the view to where it was
  await page.mouse.click(640, 400, { button: 'right' });
  await tick(page, 2.5, 60);
  const k = await state(page);
  expect(k.camera.reticleX).toBe(0);
  expect(turn(h.camera.yaw, k.camera.yaw)).toBeCloseTo(h.camera.reticleX, 3);
});

test('the field of view: 60 to 110 degrees across, at 16:9 exactly; 21:9 sees more at the sides, not less above; the hand keeps its look', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await begin(page, OUT_THERE());
  const across = (c: Cam, aspect: number): number => (2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * aspect) * 180) / Math.PI;
  // the slider, with the keyboard: End is 110, Home 60, and the view follows at once
  await openSettingsFromBreak(page);
  await page.locator('#set-fov').focus();
  await page.keyboard.press('End');
  await expect(page.locator('#set-fov')).toHaveValue('110');
  await tick(page);
  expect(across(await cam(page), 16 / 9)).toBeCloseTo(110, 6);
  await page.keyboard.press('Home');
  await tick(page);
  expect(across(await cam(page), 16 / 9)).toBeCloseTo(60, 6);
  for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#set-fov')).toHaveValue('80');
  await backToWork(page);
  const wide16 = await cam(page);
  expect(wide16.width / wide16.height).toBeCloseTo(16 / 9, 2);
  expect(wide16.fov).toBeCloseTo(verticalFov(80, 16 / 9), 9);
  expect(across(wide16, 16 / 9)).toBeCloseTo(80, 6);
  await shot(page, 'fov80-1280x720-16x9');
  // 21:9 at the same height: the same angle up and down, more at the sides. The page hears of the new size
  // a moment later (a resize event), and the canvas is cleared then: wait for its new shape, then draw.
  await page.setViewportSize({ width: 1680, height: 720 });
  await expect.poll(async () => (await cam(page)).width / (await cam(page)).height).toBeCloseTo(1680 / 720, 2);
  await tick(page);
  const wide21 = await cam(page);
  expect(wide21.fov).toBeCloseTo(wide16.fov, 9);
  expect(across(wide21, wide21.width / wide21.height)).toBeGreaterThan(95);
  await shot(page, 'fov80-1680x720-21x9');
  // the hand's own camera does not follow the setting
  expect(wide21.handFov).toBe(wide16.handFov);
  await set(page, { fov: 110 });
  await tick(page);
  expect((await cam(page)).handFov).toBe(wide16.handFov);
});

test('no head bob, no sway, no motion blur: walking and riding, the eye stays at its height and level, and standing the view does not drift', async ({ page }) => {
  await begin(page, `${own([['ride.unlock', 1], ['legs.walk', 5], ALL_CERTS])}${OUT_THERE(20)}`);
  const sample = async (secs: number, keys: string[]): Promise<{ eye: number[]; roll: number[]; cams: Cam[] }> => {
    for (const k of keys) await page.keyboard.down(k);
    const out = { eye: [] as number[], roll: [] as number[], cams: [] as Cam[] };
    for (let i = 0; i < secs * 10; i++) {
      await tick(page, 1 / 10, 10);
      const c = await cam(page);
      const m = eyeAndRoll(c);
      out.eye.push(m.eye);
      out.roll.push(m.roll);
      out.cams.push(c);
    }
    for (const k of keys) await page.keyboard.up(k);
    return out;
  };
  const spread = (xs: number[]): number => Math.max(...xs) - Math.min(...xs);
  // walking and sprinting, straight and diagonal: the eye at EYE_HEIGHT to the millimetre, never rolled
  for (const keys of [['KeyW'], ['KeyW', 'ShiftLeft'], ['KeyW', 'KeyD']]) {
    const w = await sample(1, keys);
    expect(Math.min(...w.eye), keys.join('+')).toBeGreaterThan(EYE_HEIGHT - 0.001);
    expect(spread(w.eye), keys.join('+')).toBeLessThan(0.001);
    for (const r of w.roll) expect(Math.abs(r), keys.join('+')).toBeLessThan(1e-6);
  }
  // standing (once the last step has come to rest): nothing about the view moves at all
  await tick(page, 1);
  const still = await sample(1, []);
  const view = (c: Cam): number[] => [c.camX, c.camY, c.camZ, c.fwdX, c.fwdY, c.fwdZ, c.rightX, c.rightY, c.rightZ, c.fov];
  for (const c of still.cams) expect(view(c)).toEqual(view(still.cams[0]));
  // riding in the seat: the eye at the seat's height, level, while the Glazier drives and turns
  await set(page, { rideCamera: 'first' });
  await page.keyboard.press('Digit5');
  await tick(page, 0.5);
  // (the view is level with the frosting where the player stands, and the seat is 0.2 m behind that point: against
  // the frosting under the seat it can lean by the frosting's own curve over 0.2 m, 0.2 / R_TUBE radians at most,
  // a fifth of a degree; nothing swings)
  const r = await sample(1.5, ['KeyW', 'KeyD']);
  expect(spread(r.eye)).toBeLessThan(0.001);
  for (const x of r.roll) expect(Math.abs(x)).toBeLessThan(0.2 / R_TUBE);
  // nothing blurs with motion: the frame's passes are the same moving as standing
  const passes = await page.evaluate(() => window.__hts!.render().postPasses);
  const s2 = await sample(0.5, []);
  expect(s2.cams.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.render().postPasses)).toBe(passes);
});

test('the centre dot: in the middle of the view while it is on, over Steady Hands and the Glazier camera; gone when off', async ({ page }) => {
  await begin(page, `${own([['ride.unlock', 1], ALL_CERTS])}${OUT_THERE()}`);
  const dot = page.locator('.centre-dot');
  await expect(dot).toBeHidden();
  await openSettingsFromBreak(page);
  await page.click('#set-centreDot');
  await backToWork(page);
  await expect(dot).toBeVisible();
  const at = async (): Promise<[number, number]> => {
    const b = (await dot.boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  expect(await at()).toEqual([640, 400]);
  // behind the Glazier, where the reticle is not drawn, it stays
  await page.keyboard.press('Digit5');
  await tick(page, 0.6);
  await expect(dot).toBeVisible();
  expect(await at()).toEqual([640, 400]);
  // a screen over the view: it steps aside with the reticle
  await page.keyboard.press('KeyM');
  await tick(page);
  await expect(dot).toBeHidden();
  await page.keyboard.press('KeyM');
  await tick(page);
  await expect(dot).toBeVisible();
  await set(page, { centreDot: false });
  await tick(page);
  await expect(dot).toBeHidden();
});

test('the speed limiter: lower is really slower with the speed upgrades owned, walking straight or diagonal; on the Glazier the speed, not the steering', async ({ page }) => {
  await begin(page, `${own([['ride.unlock', 1], ['ride.speed', 3], ['legs.walk', 5], ['legs.skates', 4], ALL_CERTS])}${OUT_THERE(20)}`);
  const walk = async (keys: string[], secs = 1): Promise<number> => {
    for (const k of keys) await page.keyboard.down(k);
    await tick(page, 0.3);
    const a = await state(page);
    await tick(page, secs);
    const b = await state(page);
    for (const k of keys) await page.keyboard.up(k);
    await tick(page, 0.5);
    return (b.player.dist - a.player.dist) / secs;
  };
  const full = await walk(['KeyW']);
  const fullDiag = await walk(['KeyW', 'KeyD']);
  const sprint = await walk(['KeyW', 'ShiftLeft']);
  // the speed slider through the settings screen: Home is its lowest, 30%, then up to 50%
  await openSettingsFromBreak(page);
  await page.locator('#set-speedLimit').focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(page.locator('#set-speedLimit')).toHaveValue('50');
  await backToWork(page);
  expect(full).toBeGreaterThan(8);
  expect(await walk(['KeyW'])).toBeCloseTo(full / 2, 1);
  expect(await walk(['KeyW', 'KeyD'])).toBeCloseTo(fullDiag / 2, 1);
  expect(await walk(['KeyW', 'ShiftLeft'])).toBeCloseTo(sprint / 2, 1);
  // the Glazier: half its top speed, the same turn
  const ride = async (): Promise<{ speed: number; turnRate: number }> => {
    await page.keyboard.down('KeyW');
    await tick(page, 3);
    const a = await state(page);
    await page.keyboard.down('KeyD');
    await tick(page, 1);
    const b = await state(page);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyW');
    await tick(page, 3);
    return { speed: b.player.dist - a.player.dist, turnRate: Math.abs(turn(b.player.rideYaw, a.player.rideYaw)) };
  };
  await page.keyboard.press('Digit5');
  await tick(page, 0.5);
  const half = await ride();
  await set(page, { speedLimit: 100 });
  const whole = await ride();
  expect(half.speed).toBeCloseTo(whole.speed / 2, 0);
  expect(half.speed).toBeLessThan(whole.speed * 0.6);
  expect(half.turnRate).toBeCloseTo(whole.turnRate, 6);
});

test('screen shake: every shake of the view at its setting, and at 0 nothing shakes', async ({ page }) => {
  await begin(page, OUT_THERE());
  // a shake turns the camera (it does not move it): how far the picture moved at the middle of the view, in
  // pixels of a view 800 lines tall (render/shake.ts), the most over its frames
  const path = async (): Promise<number> => {
    await page.evaluate(() => window.__hts!.shake(8, 0.6, 8));
    const c0 = await cam(page);
    let most = 0;
    for (let i = 0; i < 12; i++) {
      await tick(page, 1 / 20, 20);
      const c = await cam(page);
      expect(Math.hypot(c.camX - c0.camX, c.camY - c0.camY, c.camZ - c0.camZ), 'the eye stays where it is').toBeLessThan(1e-6);
      // the angle between the two directions, exactly 0 for the same one (an acos of their dot is not: a unit
      // vector's length squared is not always 1 in floating point)
      const dot = c.fwdX * c0.fwdX + c.fwdY * c0.fwdY + c.fwdZ * c0.fwdZ;
      const cross = Math.hypot(c.fwdY * c0.fwdZ - c.fwdZ * c0.fwdY, c.fwdZ * c0.fwdX - c.fwdX * c0.fwdZ, c.fwdX * c0.fwdY - c.fwdY * c0.fwdX);
      most = Math.max(most, (400 * Math.tan(Math.atan2(cross, dot))) / Math.tan((c.fov * Math.PI) / 360));
    }
    await tick(page, 0.5);
    return most;
  };
  const full = await path();
  expect(full).toBeCloseTo(8, 1);
  // the slider at 0, by the keyboard
  await openSettingsFromBreak(page);
  await page.locator('#set-shake').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('#set-shake')).toHaveValue('0');
  await backToWork(page);
  expect(await path()).toBe(0);
  await set(page, { shake: 50 });
  expect(await path()).toBeCloseTo(full / 2, 1);
});

test('full screen: its key and its settings row both work, and the row shows the true state when the browser leaves by itself', async ({ page }) => {
  await begin(page, OUT_THERE());
  const isFull = (): Promise<boolean> => page.evaluate(() => document.fullscreenElement !== null);
  await page.keyboard.press('KeyV');
  await expect.poll(isFull).toBe(true);
  await page.keyboard.press('KeyV');
  await expect.poll(isFull).toBe(false);
  // the row in the settings
  await openSettingsFromBreak(page);
  const row = page.locator('#set-fullscreen');
  await expect(row).toHaveAttribute('aria-checked', 'false');
  await row.click();
  await expect.poll(isFull).toBe(true);
  await expect(row).toHaveAttribute('aria-checked', 'true');
  // the browser leaves full screen by itself (its own key): the row follows
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(isFull).toBe(false);
  await expect(row).toHaveAttribute('aria-checked', 'false');
  // the key works with the settings open too, and the row shows it
  await page.keyboard.press('KeyV');
  await expect.poll(isFull).toBe(true);
  await expect(row).toHaveAttribute('aria-checked', 'true');
  await row.click();
  await expect.poll(isFull).toBe(false);
  await expect(row).toHaveText('Off');
});

test('the shift clock: off by default; on, it counts the shift in minutes and seconds in both languages, stops when the world stops, and covers nothing', async ({ page }) => {
  await begin(page, OUT_THERE());
  const clock = page.locator('.hud-clock');
  await expect(clock).toBeHidden();
  await set(page, { shiftClock: true });
  await tick(page);
  await expect(clock).toBeVisible();
  const t0 = (await state(page)).tick;
  await tick(page, 65, 10);
  const t1 = (await state(page)).tick;
  const secs = (n: number): string => `${Math.floor(n / 60 / 60)}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}`;
  expect(t1 - t0).toBe(65 * 60);
  await expect(clock.locator('.clock-value')).toHaveText(secs(t1));
  await expect(clock.locator('.clock-label')).toHaveText('Shift');
  await shot(page, 'shift-clock-1280x800-en');
  // it covers nothing: not the prompt line, the tool card, the pouch or the counter
  const box = (await clock.boundingBox())!;
  for (const sel of ['.hud-tool', '.hud-pouch', '.hud-prompt', '.hud-counter']) {
    const o = await page.locator(sel).first().boundingBox();
    if (!o) continue;
    const overlap = box.x < o.x + o.width && o.x < box.x + box.width && box.y < o.y + o.height && o.y < box.y + box.height;
    expect(overlap, sel).toBe(false);
  }
  // a break stops the world, and the clock with it
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  const shown = await clock.locator('.clock-value').textContent();
  await tick(page, 5, 10);
  await expect(clock.locator('.clock-value')).toHaveText(shown!);
  // in Turkish (the language changed on the break, as from the settings), and back to work it runs on from where it stopped
  await page.evaluate(() => window.__hts!.locale('tr'));
  await expect(clock.locator('.clock-label')).toHaveText('Mesai');
  await page.click('.overlay .btn');
  await expect.poll(async () => (await state(page)).overlay).toBe('none');
  await tick(page, 2, 10);
  await expect(clock.locator('.clock-value')).toHaveText(secs(t1 + 2 * 60));
  await shot(page, 'shift-clock-1280x800-tr');
  expect(await layoutProblems(page)).toEqual([]);
});

test('the performance overlay: its key turns the setting on and off, and it shows the frame, the draws and the size', async ({ page }) => {
  await begin(page, OUT_THERE());
  const box = page.locator('.hud-perf');
  await expect(box).toBeHidden();
  await page.keyboard.press('Backquote');
  await tick(page, 1, 20);
  await expect(box).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').perfOverlay)).toBe(true);
  await expect(box.locator('.perf-line').first()).toContainText('fps');
  await expect(box).toContainText('draw calls');
  await expect(box).toContainText('Canvas 1280×800');
  await page.keyboard.press('Backquote');
  await tick(page);
  await expect(box).toBeHidden();
});

// --- M6-14: the options the tests above do not reach ----------------------------------------------------------
// One test for each option M6-23's tests left out (docs/SPEC.md, "Verification", layer 11: "For each comfort
// option, a test that shows it changes what it claims to change"). tests/content/settingstests.test.ts holds the
// whole list: every settings row and the test that shows it working, here or in another spec.
//
// HTS_SETTINGS_SHOTS=1 also writes the pictures of docs/screenshots/m6/settings/ to artifacts/settings/.

const SET_OUT = 'artifacts/settings';
const SET_SHOTS = !!process.env.HTS_SETTINGS_SHOTS;

async function setShot(page: Page, name: string): Promise<void> {
  if (!SET_SHOTS) return;
  mkdirSync(SET_OUT, { recursive: true });
  await page.screenshot({ path: `${SET_OUT}/${name}.jpg`, type: 'jpeg', quality: 88 });
}

/** Ground covered in `secs` seconds with `keys` held, from a running start (m/s); the keys let go after. */
async function pace(page: Page, keys: string[], secs = 1): Promise<number> {
  for (const k of keys) await page.keyboard.down(k);
  await tick(page, 0.3);
  const a = await state(page);
  await tick(page, secs);
  const b = await state(page);
  for (const k of keys) await page.keyboard.up(k);
  await tick(page, 0.5);
  return (b.player.dist - a.player.dist) / secs;
}

test('hold or toggle: sprinting, apart from the other actions; a toggled sprint ends when the walk does', async ({ page }) => {
  await begin(page, OUT_THERE(20));
  const walk = await pace(page, ['KeyW']);
  const sprint = await pace(page, ['KeyW', 'ShiftLeft']);
  expect(sprint).toBeGreaterThan(walk * 1.2);
  // hold (the default): a tap of Shift while walking changes nothing once it is up
  await page.keyboard.down('KeyW');
  await tick(page, 0.3);
  await page.keyboard.press('ShiftLeft');
  const held = await pace(page, ['KeyW']);
  expect(held).toBeCloseTo(walk, 1);
  // toggle, chosen on the settings row: a tap starts the sprint and it goes on with the key up
  await openSettingsFromBreak(page);
  await page.click('#set-sprintMode [data-value="toggle"]');
  await expect(page.locator('#set-sprintMode [data-value="toggle"]')).toHaveAttribute('aria-checked', 'true');
  // the other hold-or-toggle rows are their own: still hold
  for (const id of ['useMode', 'throttleMode', 'steadyMode']) await expect(page.locator(`#set-${id} [data-value="hold"]`), id).toHaveAttribute('aria-checked', 'true');
  await backToWork(page);
  await page.keyboard.down('KeyW');
  await tick(page, 0.3);
  await page.keyboard.press('ShiftLeft');
  const toggled = await pace(page, ['KeyW']);
  expect(toggled).toBeCloseTo(sprint, 1);
  // ... and stopping ended it: the next walk is a walk
  expect(await pace(page, ['KeyW'])).toBeCloseTo(walk, 1);
  // the next tap while walking starts it again, and the one after stops it
  await page.keyboard.down('KeyW');
  await tick(page, 0.2);
  await page.keyboard.press('ShiftLeft');
  await tick(page, 0.5);
  await page.keyboard.press('ShiftLeft');
  await tick(page, 0.3);
  const a = await state(page);
  await tick(page, 1);
  const b = await state(page);
  await page.keyboard.up('KeyW');
  expect(b.player.dist - a.player.dist).toBeCloseTo(walk, 1);
});

test('pouring on arrival: on, the pouch empties at an inlet with no key held; off, only while Interact is held', async ({ page }) => {
  // a fresh shift at the Pass: a few sprinkles plucked through the rules (no pour button in those frames)
  await begin(page);
  const fill = (): Promise<number> =>
    page.evaluate((use) => {
      const h = window.__hts!;
      for (let i = 0; i < 6; i++) {
        const tg = h.nearestTarget();
        if (!tg) throw new Error('nothing to pluck within reach');
        h.look(tg.yaw, tg.pitch);
        h.play(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: use }, 0);
      }
      return h.state().pouchN as number;
    }, BTN_USE);
  /** To the Pass's chute (the first inlet), within its reach. */
  const toChute = (): Promise<void> =>
    page.evaluate(() => {
      const h = window.__hts!;
      const [u, v] = h.inletsAt()[0];
      h.teleport(u, v);
      h.advance(0.05, 20);
    });
  const pouch = async (): Promise<number> => (await page.evaluate(() => window.__hts!.state().pouchN)) as number;
  const start = (await state(page)).player;
  // on (the default): standing there empties it
  expect(await fill()).toBeGreaterThan(0);
  await toChute();
  await tick(page, 3);
  expect(await pouch()).toBe(0);
  // off, from the settings row: standing there pours nothing
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-autoPour')).toHaveAttribute('aria-checked', 'true');
  await page.click('#set-autoPour');
  await expect(page.locator('#set-autoPour')).toHaveAttribute('aria-checked', 'false');
  await backToWork(page);
  // back where the shift started, among the sprinkles
  await page.evaluate(
    ([u, v]) => {
      window.__hts!.teleport(u, v);
      window.__hts!.advance(0.05, 20);
    },
    [start.u, start.v] as const,
  );
  const n = await fill();
  expect(n).toBeGreaterThan(0);
  await toChute();
  await tick(page, 3);
  expect(await pouch()).toBe(n);
  // ... until Interact is held, and it stops when it is let go
  await page.keyboard.down('KeyE');
  await tick(page, 0.3);
  await page.keyboard.up('KeyE');
  await tick(page, 0.1);
  const after = await pouch();
  expect(after).toBeLessThan(n);
  await tick(page, 2);
  expect(await pouch()).toBe(after);
});

test("the Glazier's camera rows: behind it by default and not turned with it; the seat when chosen; recentring only when asked", async ({ page }) => {
  await begin(page, `${own([['ride.unlock', 1], ALL_CERTS])}${OUT_THERE()}`);
  const camAway = (): Promise<number> => page.evaluate(() => window.__hts!.render().camAway);
  // the rows' defaults: third person, recentring off
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-rideCamera [data-value="third"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#set-rideRecentre')).toHaveAttribute('aria-checked', 'false');
  await backToWork(page);
  await page.keyboard.press('Digit5');
  await tick(page, 0.6);
  expect(await camAway()).toBeGreaterThan(3);
  // driving and turning: the view stays where the player put it
  const a = await state(page);
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyD');
  await tick(page, 0.6);
  await page.keyboard.up('KeyD');
  await tick(page, 1.5);
  const b = await state(page);
  expect(Math.abs(turn(b.player.rideYaw, a.player.rideYaw))).toBeGreaterThan(0.3);
  expect(b.camera.yaw).toBe(a.camera.yaw);
  // recentring on, from its row: driving on swings the view round behind the Glazier
  await page.keyboard.up('KeyW');
  await openSettingsFromBreak(page);
  await page.click('#set-rideRecentre');
  await backToWork(page);
  const gap0 = Math.abs(turn(b.camera.yaw, b.player.rideYaw));
  expect(gap0).toBeGreaterThan(0.3);
  await page.keyboard.down('KeyW');
  await tick(page, 2);
  const c = await state(page);
  await page.keyboard.up('KeyW');
  expect(Math.abs(turn(c.camera.yaw, c.player.rideYaw))).toBeLessThan(gap0 * 0.25);
  // first person, from its row: the camera sits in the seat
  await openSettingsFromBreak(page);
  await page.click('#set-rideCamera [data-value="first"]');
  await backToWork(page);
  await tick(page, 0.5);
  expect(await camAway()).toBeLessThan(0.01);
  // and third again
  await set(page, { rideCamera: 'third' });
  await tick(page, 0.5);
  expect(await camAway()).toBeGreaterThan(3);
});

test('the tube fade: off, the ride down the tube; on, a plain fade in its place; with reduced motion always a fade, the zipline too', async ({ page }) => {
  await begin(page, `${own([['carry.hookup', 1], ['legs.tubePass', 1], ['legs.zipline', 1], ALL_CERTS])}
    const s0 = h.state();
    const v0 = s0.player.v;
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(v0);
    const uA = s0.player.u + 8 / ring;
    if (!h.command({ t: 'place', kind: 'inlet', u: uA, v: v0 })) throw new Error('inlet A refused');
    if (!h.command({ t: 'place', kind: 'inlet', u: uA + 60 / ring, v: v0 })) throw new Error('inlet B refused');
    window.__inlets = h.inletsAt().length;
    h.teleport(uA - 1.2 / ring, v0);
    h.look(Math.PI, 0.3);
    h.advance(0.3, 10);`);
  const travel = page.locator('.hud-travel');
  /** Ride to the other placed inlet and back: how the first trip looks just after its start and deep in the pipe (before half way, when the place it goes to is drawn). */
  const ride = async (shot = ''): Promise<{ fade: boolean[]; pipe: boolean[]; world: boolean[]; opacity: number[] }> => {
    const out = { fade: [] as boolean[], pipe: [] as boolean[], world: [] as boolean[], opacity: [] as number[] };
    const n = await page.evaluate(() => (window as unknown as { __inlets: number }).__inlets);
    const at = (await page.evaluate(() => window.__hts!.state().player)) as { u: number };
    const ok = await page.evaluate((to) => window.__hts!.command({ t: 'tube', to }), n - 1);
    expect(ok, 'the tube ride was refused').toBe(true);
    for (const secs of [0.1, 0.7]) {
      await tick(page, secs, 30);
      const look = await travel.evaluate((el) => {
        const r = window.__hts!.rideView();
        // (nothing of it in the page moves by itself, ride or fade)
        if (el.getAnimations({ subtree: true }).length > 0) throw new Error('something of the trip is animated');
        return { fade: el.classList.contains('fade'), pipe: r.shown, world: !r.whole, opacity: Number.parseFloat((el as HTMLElement).style.opacity) };
      });
      await expect(travel).toBeVisible();
      out.fade.push(look.fade);
      out.pipe.push(look.pipe);
      out.world.push(look.world);
      out.opacity.push(look.opacity);
      if (shot && secs > 0.5) await setShot(page, shot);
    }
    await tick(page, TRAVEL.tubeTicks / 60, 10);
    await expect(travel).toBeHidden();
    // and back to inlet A, to ride again from where this one started
    const p = (await page.evaluate(() => window.__hts!.state().player)) as { u: number };
    expect(p.u).not.toBeCloseTo(at.u, 3);
    const back = await page.evaluate((to) => window.__hts!.command({ t: 'tube', to }), n - 2);
    expect(back, 'the ride back was refused').toBe(true);
    await tick(page, TRAVEL.tubeTicks / 60 + 0.5, 10);
    return out;
  };
  // off (the default): the ride down the pipe, its mouth coming up over the place it starts from, then nothing but it
  const plain = await ride('tube-ride-1280x800');
  expect(plain.fade).toEqual([false, false]);
  expect(plain.pipe).toEqual([true, true]);
  expect(plain.world).toEqual([true, false]);
  // on, from its row: a plain fade, nothing moving, in over the first quarter and out over the last
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-tubeFade')).toHaveAttribute('aria-checked', 'false');
  await page.click('#set-tubeFade');
  await backToWork(page);
  const faded = await ride('tube-fade-1280x800');
  expect(faded.fade).toEqual([true, true]);
  expect(faded.pipe).toEqual([false, false]);
  expect(faded.opacity[0]).toBeGreaterThan(0);
  expect(faded.opacity[0]).toBeLessThan(1);
  expect(faded.opacity[1]).toBe(1);
  // off again, and reduced motion on: a fade all the same
  await set(page, { tubeFade: false, reducedMotion: true });
  const calm = await ride();
  expect(calm.fade).toEqual([true, true]);
  expect(calm.pipe).toEqual([false, false]);
  // the zipline with reduced motion: a fade, and the camera does not fly along the cable
  const a = TRAVEL.zipAnchors[0];
  const zv = (a.vDeg * Math.PI) / 180;
  await page.evaluate(
    ([uu, vv]) => {
      window.__hts!.teleport(uu, vv);
      window.__hts!.advance(0.2, 10);
    },
    [(a.uDeg * Math.PI) / 180 + 1 / (R_MAJOR + R_TUBE * Math.sin(zv)), zv] as const,
  );
  const c0 = await cam(page);
  expect(await page.evaluate(() => window.__hts!.command({ t: 'zip' }))).toBe(true);
  await tick(page, 1, 10);
  await expect(travel).toHaveClass(/\bfade\b/);
  const c1 = await cam(page);
  expect(Math.hypot(c1.camX - c0.camX, c1.camY - c0.camY, c1.camZ - c0.camZ)).toBeLessThan(0.01);
  await tick(page, TRAVEL.zipTicks / 60, 10);
  await expect(travel).toBeHidden();
});

test('reduce flashing: a ride down the tube holds to three flashes a second, from pale frosting to the darkest; without it, the whole view does not flash', async ({ page }) => {
  test.setTimeout(600_000);
  // the brief's reference view: a 10-degree field is about 341 x 256 px of it
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  for (const calm of [true, false]) {
    // the fourth hour: from an inlet in zone 8 (coconut, on pale green) to one in zone 10 (gilded, the darkest). The
    // reference puts its inlets where its work is, so one of them is moved to zone 8, as from the map
    await page.evaluate(
      ([calm, code]) => {
        const h = window.__hts!;
        h.freeze(true);
        h.overlay('none');
        h.settings({ reduceFlashing: calm as boolean });
        h.fixture('4h');
        new Function('h', code as string)(h);
        h.look(2.2, -0.15);
        h.advance(1, 10);
      },
      [
        calm,
        `const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
        const mid = (i) => [((i & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((i >> ${TU_SHIFT}) * 8 + 4) * ${DV}];
        const zone = ([u, v]) => all[(Math.floor(u / (8 * ${DU})) & ${TU - 1}) | (Math.floor((v + ${V_MAX}) / (8 * ${DV})) << ${TU_SHIFT})][3];
        const inlets = h.inletsAt();
        const to = inlets.findIndex((at) => zone(at) === 10);
        if (to < 0) throw new Error('no inlet in zone 10 at four hours');
        // well inside the zone (three tiles from its borders), as near the crown as it goes
        const deep = (i) => {
          for (let j = (i >> ${TU_SHIFT}) - 3; j <= (i >> ${TU_SHIFT}) + 3; j++)
            for (let k = i - 3; k <= i + 3; k++) if (j < 0 || j >= ${TV} || all[(j << ${TU_SHIFT}) | (k & ${TU - 1})][3] !== 8) return false;
          return true;
        };
        const spots = all.flatMap((t, i) => (t[3] === 8 && deep(i) ? [mid(i)] : [])).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
        const from = inlets.findIndex((at, i) => at[2] === 1 && i !== to);
        if (!spots.some(([u, v]) => h.command({ t: 'move', kind: 'inlet', index: from, u, v }))) throw new Error('no place for an inlet in zone 8');
        window.__to = to;
        const at = h.inletsAt()[from];
        h.teleport(at[0], at[1] + 0.02);`,
      ] as const,
    );
    const fields = new FlashMeter(1024, 768, 60);
    const whole = new FullScreenMeter(1024, 768, 60);
    const zones = [0, 0];
    await painting(page, true);
    for (let i = 0; i < 132; i++) {
      await page.evaluate((i) => {
        const h = window.__hts!;
        if (i === 6 && !h.command({ t: 'tube', to: (window as unknown as { __to: number }).__to })) throw new Error('the ride was refused');
        h.advance(1 / 60, 60);
      }, i);
      if (i === 60) zones.splice(0, 2, ...(await page.evaluate(() => window.__hts!.rideView().zones)));
      const { rgba } = decodePng(await page.screenshot());
      fields.push(rgba);
      whole.push(rgba);
    }
    await painting(page, false);
    const f = fields.report();
    const w = whole.report();
    console.log(`[the tube] reduce flashing ${calm ? 'on' : 'off'}, zone ${zones.join(' to ')}: flashes a second ${f.flashesPerSecond}, the whole view: swings in a second ${w.maxSwings}, largest share together ${(100 * w.maxShare).toFixed(1)}%`);
    expect(zones).toEqual([8, 10]);
    // (the brief's limit is for the setting; the figure without it is printed for docs/KNOWN_ISSUES.md)
    if (calm) expect(f.flashesPerSecond).toBeLessThanOrEqual(FLASHES_PER_SECOND);
    // a flash of the whole view is a pair of opposite swings
    expect(w.maxSwings).toBeLessThan(2);
  }
});

test('reduced motion: the confetti is already down and the mirror ball still; the title, the one menu whose camera moves, stands still', async ({ page }) => {
  test.setTimeout(300_000);
  // the title: its picture drifts, very slowly and never rolling (M7-24; how slowly: tests/rules/titleshot.test.ts), and
  // with reduced motion it stands still
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await page.evaluate(() => window.__hts!.freeze(true));
  // one frame drawn, with no time passing, before the first look: on a busy machine the page can be frozen
  // before its own loop has drawn once, and the camera is placed only when a frame is drawn (D439)
  await page.evaluate(() => window.__hts!.draw());
  const view = (c: Cam): number[] => [c.camX, c.camY, c.camZ, c.fwdX, c.fwdY, c.fwdZ, c.rightX, c.rightY, c.rightZ];
  const t0 = view(await cam(page));
  await tick(page, 3, 10);
  const t1 = view(await cam(page));
  expect(t1).not.toEqual(t0);
  // (under a degree in three seconds, and the horizon level)
  expect(t0[3] * t1[3] + t0[4] * t1[4] + t0[5] * t1[5]).toBeGreaterThan(Math.cos(Math.PI / 180));
  expect(Math.abs(t1[7])).toBeLessThan(1e-6);
  await set(page, { reducedMotion: true });
  await tick(page, 0.1, 10);
  const t2 = view(await cam(page));
  await tick(page, 3, 10);
  expect(view(await cam(page))).toEqual(t2);
  await set(page, { reducedMotion: false });
  // the last sprinkle, every decoration of the Staff Party up, confetti and the mirror ball among them
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), LAST_ONE);
  await page.evaluate((mc) => window.__hts!.grant(mc), partyMc(PARTY.length - 1));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 0.3);
  // the mirror ball turns
  const party = (): Promise<{ confetti: number; confettiAloft: number; ballTurn: number }> =>
    page.evaluate(() => window.__hts!.render() as unknown as { confetti: number; confettiAloft: number; ballTurn: number });
  const b0 = (await party()).ballTurn;
  await tick(page, 1);
  const b1 = (await party()).ballTurn;
  expect(Math.abs(b1 - b0)).toBeGreaterThan(0.01);
  // a menu over the world: the camera stays the player's, and still (the map and the break card)
  const v0 = view(await cam(page));
  await page.keyboard.press('KeyM');
  await tick(page, 1);
  expect(view(await cam(page))).toEqual(v0);
  await page.keyboard.press('KeyM');
  await tick(page, 0.2);
  // the last one plucked and the bell rung: the confetti falls, pieces in the air for a while
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).endTick).toBeGreaterThan(0);
  await tick(page, CONFETTI_START + 0.6);
  const falling = await party();
  expect(falling.confetti).toBe(1);
  expect(falling.confettiAloft).toBeGreaterThan(20);
  // reduced motion on, mid-fall: every piece is down at once, and the ball stops
  await set(page, { reducedMotion: true });
  await tick(page, 0.1);
  const calm = await party();
  expect(calm.confetti).toBe(1);
  expect(calm.confettiAloft).toBe(0);
  await tick(page, 1);
  expect((await party()).ballTurn).toBe(calm.ballTurn);
  // off again: the ball turns on (the confetti, already down, stays down)
  await set(page, { reducedMotion: false });
  await tick(page, 1);
  expect((await party()).ballTurn).not.toBe(calm.ballTurn);
  expect((await party()).confettiAloft).toBe(0);
});

test('the text size: the row moves the root size at once, as the window scale times the size, and it is kept across a reload', async ({ page }) => {
  await begin(page, OUT_THERE());
  const root = (): Promise<number> => page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
  const fit = (w: number, h: number): number => Math.max(1, Math.min(w / 1280, h / 800));
  expect(await root()).toBeCloseTo(16, 6);
  await openSettingsFromBreak(page);
  const row = page.locator('#set-textScale');
  await row.focus();
  // End: 150%, at once, with no reload: 16 px x 1 x 1.5
  await page.keyboard.press('End');
  await expect(row).toHaveValue('150');
  expect(await root()).toBeCloseTo(24, 6);
  // the screen itself grew with it: its title is half as large again
  const title150 = await page.locator('.settings .menu-title').evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize));
  // Home: 80%
  await page.keyboard.press('Home');
  await expect(row).toHaveValue('80');
  expect(await root()).toBeCloseTo(12.8, 6);
  const title80 = await page.locator('.settings .menu-title').evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize));
  expect(title150 / title80).toBeCloseTo(150 / 80, 2);
  // a larger window: the window scale and the size multiply (1920 x 1080: the smaller of 1.5 and 1.35)
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(row).toHaveValue('100');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(root).toBeCloseTo(16 * fit(1920, 1080), 4);
  await page.keyboard.press('End');
  await expect.poll(root).toBeCloseTo(16 * fit(1920, 1080) * 1.5, 4);
  // kept across a reload (the settings are stored apart from the save)
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true);
  expect(await root()).toBeCloseTo(16 * fit(1920, 1080) * 1.5, 4);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').textScale)).toBe(150);
  // the layout at 80, 100 and 150%: tests/e2e/hudlayout.spec.ts and tests/e2e/textsize.spec.ts
});

test('pausing in the background: off, the world runs on with the window blurred and the page hidden; on, it stops, and goes on when the page is back', async ({ page }) => {
  await begin(page, OUT_THERE());
  const away = (): Promise<void> =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
  const back = (): Promise<void> =>
    page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
  const run = async (secs: number): Promise<number> => {
    const a = (await state(page)).tick;
    await tick(page, secs, 10);
    return (await state(page)).tick - a;
  };
  // off (the default): the world runs on in the background, a tick for each sixtieth of a second
  await away();
  expect((await state(page)).running).toBe(true);
  expect(await run(1)).toBe(60);
  await back();
  expect(await run(1)).toBe(60);
  // on, from its row: blurred and hidden, the world stands still, and it goes on when the page is back
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-pauseOnBlur')).toHaveAttribute('aria-checked', 'false');
  await page.click('#set-pauseOnBlur');
  await expect(page.locator('#set-pauseOnBlur')).toHaveAttribute('aria-checked', 'true');
  await backToWork(page);
  await away();
  expect((await state(page)).running).toBe(false);
  expect(await run(1)).toBe(0);
  expect((await state(page)).overlay).toBe('none');
  await back();
  expect((await state(page)).running).toBe(true);
  expect(await run(1)).toBe(60);
  // the focus alone, with the page in view: stopped too (tests/e2e/pause.spec.ts goes through that one)
});

test("the page hidden stops the player's own tools, whatever is toggled or locked: the tool toggled on, the lane lock and auto-walk on; shown again, none of it is on, and the player did nothing meanwhile", async ({ page }) => {
  // docs/SPEC.md, "Away progress": "The player's own tools stop the moment the page is hidden, whatever is toggled or
  // locked." Out on the frosting, the tweezers aimed at the nearest sprinkle. The page is hidden as the background test
  // above hides it (the window blurred, then the page hidden), and frames go on while it is hidden: a hidden page draws
  // none, but if it did, the player's tools would still take nothing. (Eight metres out the frosting is still the first
  // zone's, where the tweezers work.)
  await begin(page, `${OUT_THERE(8)}
    const tg = h.nearestTarget();
    if (!tg) throw new Error('nothing within reach to pluck');
    h.look(tg.yaw, tg.pitch);
    h.advance(0.2, 10);`);
  const away = (): Promise<void> =>
    page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
  const back = (): Promise<void> =>
    page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
  interface Mine {
    tick: number;
    plucked: number;
    pouchN: number;
    money: number;
    removedBy: number[];
    player: St['player'];
    buttons: number;
    aim: { n: number };
  }
  const mine = (): Promise<Mine> => page.evaluate(() => window.__hts!.state() as unknown as Mine);
  /** What the player has taken and earned and where they stand: unchanged while the page is hidden (the world's tick moves on). */
  const theirs = (m: Mine) => ({ plucked: m.plucked, pouchN: m.pouchN, money: m.money, removedBy: m.removedBy, u: m.player.u, v: m.player.v, dist: m.player.dist });
  const using = (m: Mine): boolean => (m.buttons & BTN_USE) !== 0;
  const lane = page.locator('.hud-tool .tool-lane');

  // --- the tool toggled on ---
  await openSettingsFromBreak(page);
  await page.click('#set-useMode [data-value="toggle"]');
  await expect(page.locator('#set-useMode [data-value="toggle"]')).toHaveAttribute('aria-checked', 'true');
  await backToWork(page);
  const a = await mine();
  await page.mouse.click(640, 400);
  await tick(page, 1.5);
  const b = await mine();
  // on with the button up, and plucking
  expect(using(b)).toBe(true);
  expect(b.plucked).toBeGreaterThan(a.plucked);
  // the tweezers take what is under the reticle a little at a time: aimed at the next sprinkle (a staged look, no
  // frame between it and the page hidden), so that there is something for them to take while it is hidden
  await page.evaluate(() => {
    const tg = window.__hts!.nearestTarget();
    if (!tg) throw new Error('nothing within reach to pluck');
    window.__hts!.look(tg.yaw, tg.pitch);
  });
  // hidden: the tool stops at once; two seconds of frames take nothing, though the world goes on and the sprinkle
  // is under the reticle all the while
  await away();
  await tick(page, 2);
  const c = await mine();
  expect(using(c)).toBe(false);
  expect(c.tick - b.tick).toBeGreaterThanOrEqual(120);
  expect(c.aim.n).toBeGreaterThan(0);
  expect(theirs(c)).toEqual(theirs(b));
  // shown again: still off, and still nothing taken
  await back();
  await tick(page, 1);
  const d = await mine();
  expect(using(d)).toBe(false);
  expect(d.aim.n).toBeGreaterThan(0);
  expect(theirs(d)).toEqual(theirs(b));
  // it was there to take: the next click toggles the tool on again and it plucks; one more puts it away
  await page.mouse.click(640, 400);
  await tick(page, 1.5);
  const e = await mine();
  expect(using(e)).toBe(true);
  expect(e.plucked).toBeGreaterThan(d.plucked);
  await page.mouse.click(640, 400);
  await tick(page, 0.3);
  expect(using(await mine())).toBe(false);

  // --- the lane lock and auto-walk on ---
  await page.keyboard.press('KeyC');
  await tick(page);
  await expect(lane).toBeVisible();
  await expect(lane).toHaveText('Lane lock');
  await page.keyboard.press('KeyZ');
  await tick(page, 1);
  const f0 = await mine();
  await tick(page, 0.5);
  const f = await mine();
  const pace = (f.player.dist - f0.player.dist) / 0.5;
  expect(pace).toBeGreaterThan(1);
  // hidden: the walk stops at once (no further than the stride stops in: from the pace, at the walk's deceleration),
  // and then nothing of the player moves for two seconds of frames
  await away();
  await tick(page, 0.1);
  const g = await mine();
  expect(g.player.dist - f.player.dist).toBeLessThanOrEqual((pace * pace) / (2 * TOOL_TUNING.walkAccel) + pace / 60 + 1e-6);
  await tick(page, 2);
  const g2 = await mine();
  expect(g2.tick - g.tick).toBeGreaterThanOrEqual(120);
  expect(theirs(g2)).toEqual(theirs(g));
  await expect(lane).toBeHidden();
  // shown again: no auto-walk (standing still with no key held) and no lane lock (the walk follows the view again)
  await back();
  await tick(page, 1);
  const h = await mine();
  expect(theirs(h)).toEqual(theirs(g));
  await expect(lane).toBeHidden();
  await page.keyboard.down('KeyW');
  await tick(page, 0.3);
  await drag(page, 400, 0, { frames: 2 });
  await tick(page, 0.3);
  await page.keyboard.up('KeyW');
  const k = await state(page);
  expect(k.player.dist - h.player.dist).toBeGreaterThan(0.5);
  expect(Math.abs(turn(k.camera.yaw, g.player.yaw))).toBeGreaterThan(0.5);
  expect(Math.abs(turn(k.player.yaw, k.camera.yaw))).toBeLessThan(1e-9);
});

test('payback estimates: on, the Supply Locker says when a purchase pays for itself; off, it says nothing of it', async ({ page }) => {
  await begin(page, `h.fixture('5min');`);
  const lines = async (): Promise<string[]> => {
    await page.evaluate(() => {
      window.__hts!.screen('catalog');
      window.__hts!.advance(1.2, 6);
    });
    const out = await page.locator('.screen.catalog .cat-payback').evaluateAll((els) => els.map((e) => e.textContent ?? '').filter((s) => s !== ''));
    await page.evaluate(() => {
      window.__hts!.screen(null);
      window.__hts!.advance(0.1, 10);
    });
    return out;
  };
  const on = await lines();
  expect(on.length).toBeGreaterThan(0);
  console.log(`payback lines on: ${on.length} (${on.slice(0, 3).join(' | ')})`);
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-paybackEstimates')).toHaveAttribute('aria-checked', 'true');
  await page.click('#set-paybackEstimates');
  await backToWork(page);
  expect(await lines()).toEqual([]);
  await set(page, { paybackEstimates: true });
  expect((await lines()).length).toBe(on.length);
});

test('the graphics rows: the preset chosen is the one the picture is drawn with, and the render scale sets the drawing size', async ({ page }) => {
  await begin(page, OUT_THERE());
  const drawn = (): Promise<{ postPasses: number; width: number; height: number }> =>
    page.evaluate(() => {
      window.__hts!.draw();
      return window.__hts!.render() as unknown as { postPasses: number; width: number; height: number };
    });
  // automatic here (the test build forces the test preset): no post pass, the window's size
  expect((await drawn()).postPasses).toBe(0);
  expect([(await drawn()).width, (await drawn()).height]).toEqual([1280, 800]);
  await openSettingsFromBreak(page);
  await expect(page.locator('#set-preset [data-value="auto"]')).toHaveAttribute('aria-checked', 'true');
  // High: thirteen post passes; Low: none; Auto: back to the automatic one
  await page.click('#set-preset [data-value="high"]');
  expect((await drawn()).postPasses).toBe(13);
  await page.click('#set-preset [data-value="low"]');
  expect((await drawn()).postPasses).toBe(0);
  await page.click('#set-preset [data-value="high"]');
  expect((await drawn()).postPasses).toBe(13);
  await page.click('#set-preset [data-value="auto"]');
  expect((await drawn()).postPasses).toBe(0);
  // the render scale: 50% draws a quarter of the pixels; Auto (0) the window's own
  const scale = page.locator('#set-renderScale');
  await scale.focus();
  await page.keyboard.press('Home');
  await expect(scale).toHaveValue('0');
  await expect(page.locator('.set-row', { has: scale }).locator('.set-value')).toHaveText('Automatic, 100%');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await expect(scale).toHaveValue('50');
  expect(await drawn()).toMatchObject({ width: 640, height: 400 });
  await page.keyboard.press('End');
  expect(await drawn()).toMatchObject({ width: 1280, height: 800 });
  await page.keyboard.press('Home');
  expect(await drawn()).toMatchObject({ width: 1280, height: 800 });
  await backToWork(page);
});
