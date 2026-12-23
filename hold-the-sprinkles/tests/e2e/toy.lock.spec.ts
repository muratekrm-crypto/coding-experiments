// The first minutes played through real input only. A real click clocks in
// (pointer lock and audio need a real gesture) and plays the new shift's cold
// open, which a second click skips at once, plucking nothing (the world waits
// until then: not a tick has run). Relative mouse movement under
// pointer lock turns the view, the left button plucks, W walks to the chute and
// standing there pours. A second trip pays for the first purchase: Tab opens
// the Supply Locker, a real click buys, and a click on Close takes the pointer
// back; then Tab opens it and Tab closes it again, straight back to play. The
// hooks are used only to read the state and to pick the mouse sensitivity,
// never to act.
//
// Runs in full Chromium's new headless mode (*.lock.spec.ts): the lightweight
// headless shell does not deliver movement under pointer lock.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the state and the page.
test.use({ paint: 'looked at' });

interface PlayerState {
  u: number;
  v: number;
}
interface GameState {
  remaining: number;
  removed: number;
  money: number;
  tipsMc: number;
  pouchN: number;
  pouring: boolean;
  atInlet: number;
  chuteDistance: number;
  locked: boolean;
  overlay: string;
  context: string;
  player: PlayerState;
  camera: { yaw: number; pitch: number };
  aim: { ok: boolean; n: number; reach: number };
  removedBy: number[];
  levels: Record<string, number>;
  screen: string | null;
  tick: number;
  plucked: number;
  cold: { t: number } | null;
}
interface Feedback {
  flyers: number;
  shines: number;
  pours: number;
  jabs: number;
  sounds: Record<string, number>;
  audioRunning: boolean;
  counterText: string;
}

const TOTAL = 31_415_926;
const R_MAJOR = 170;
const R_TUBE = 57;
// Mouse sensitivity used by the test (the settings range is 5..200; 50 is the default).
const SENS = 200;
const RAD_PER_PX = 0.0016 * (SENS / 50);
const W = 1280;
const H = 800;

const state = (page: Page): Promise<GameState> => page.evaluate(() => window.__hts!.state() as unknown as GameState);
const feedback = (page: Page): Promise<Feedback> => page.evaluate(() => window.__hts!.feedback() as unknown as Feedback);

/** The mouse as the test drives it: every move is a real event, so the position is tracked here. */
class Mouse {
  x = 0;
  y = 0;
  private readonly page: Page;
  constructor(page: Page) {
    this.page = page;
  }

  async moveTo(x: number, y: number, steps = 1): Promise<void> {
    x = Math.max(1, Math.min(W - 2, Math.round(x)));
    y = Math.max(1, Math.min(H - 2, Math.round(y)));
    await this.page.mouse.move(x, y, { steps });
    this.x = x;
    this.y = y;
  }

  /** Turn the view toward a heading and pitch by moving the mouse, checking where the camera ended up each time. */
  async lookTo(yaw: number, pitch: number): Promise<void> {
    for (let i = 0; i < 12; i++) {
      const s = await state(this.page);
      const dYaw = Math.atan2(Math.sin(yaw - s.camera.yaw), Math.cos(yaw - s.camera.yaw));
      const dPitch = pitch - s.camera.pitch;
      if (Math.abs(dYaw) < 0.02 && Math.abs(dPitch) < 0.02) return;
      // yaw -= dx * k and pitch -= dy * k in the controls. The pointer cannot leave the
      // window, so when the short way round runs out of room, turn the long way.
      let dx = -dYaw / RAD_PER_PX;
      const alt = -(dYaw - Math.sign(dYaw) * 2 * Math.PI) / RAD_PER_PX;
      const room = (x: number): number => Math.max(0, 20 - x, x - (W - 20));
      if (room(this.x + dx) > 0 && room(this.x + alt) < room(this.x + dx)) dx = alt;
      const dy = -dPitch / RAD_PER_PX;
      await this.moveTo(this.x + dx, this.y + dy, Math.max(2, Math.ceil(Math.hypot(dx, dy) / 25)));
      await this.page.waitForTimeout(120);
    }
    const s = await state(this.page);
    throw new Error(`could not turn the view to yaw ${yaw.toFixed(3)}, pitch ${pitch.toFixed(3)}; camera is at ${s.camera.yaw.toFixed(3)}, ${s.camera.pitch.toFixed(3)}`);
  }
}

/** Hold the left button and sweep the reticle slowly across the sprinkles until the pouch holds n. */
async function pluckUntil(page: Page, mouse: Mouse, n: number): Promise<void> {
  await page.mouse.down();
  let dir = 1;
  const sweepX0 = mouse.x;
  for (let i = 0; i < 900; i++) {
    const s = await state(page);
    if (s.pouchN >= n) break;
    const nx = mouse.x + dir * 3;
    if (Math.abs(nx - sweepX0) > 60) dir = -dir;
    await mouse.moveTo(mouse.x + dir * 3, mouse.y);
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
}

/** The angle a - b, the short way round (u wraps at 2 pi). */
const wrap = (d: number): number => Math.atan2(Math.sin(d), Math.cos(d));

/** Face a point on the donut and hold W until the player stands within `near` metres of it. */
async function walkTo(page: Page, mouse: Mouse, u: number, v: number, near: number, pitch = -0.3): Promise<void> {
  const p = (await state(page)).player;
  await mouse.lookTo(Math.atan2((v - p.v) * R_TUBE, wrap(u - p.u) * R_MAJOR), pitch);
  await page.keyboard.down('KeyW');
  try {
    await expect
      .poll(
        async () => {
          const q = (await state(page)).player;
          return Math.hypot(wrap(q.u - u) * R_MAJOR, (q.v - v) * R_TUBE);
        },
        { timeout: 30_000, intervals: [40] },
      )
      .toBeLessThan(near);
  } finally {
    await page.keyboard.up('KeyW');
  }
}

test('the first minutes through real input: clock in, pluck, pour, get paid, buy from the Supply Locker @check', async ({ page }) => {
  // 2.5 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // Settings a player could choose: a fast mouse, and half resolution so that software rendering keeps up.
  await page.evaluate((sens) => window.__hts!.settings({ mouseSens: sens, renderScale: 50 }), SENS);

  const s0 = await state(page);
  expect(s0.remaining).toBe(TOTAL);
  expect(s0.money).toBe(0);
  expect(s0.pouchN).toBe(0);
  expect(s0.locked).toBe(false);
  expect(s0.overlay).toBe('start');
  await expect(page.locator('.hud-counter .sr-only')).toHaveText('31,415,926');
  await expect(page.locator('.counter-caption')).toContainText('0% cleared');

  // Clock in: a real click on the overlay's button takes the pointer and starts the audio.
  const button = page.getByRole('button', { name: /clock in/i });
  await expect(button).toBeVisible();
  const box = (await button.boundingBox())!;
  const mouse = new Mouse(page);
  mouse.x = Math.round(box.x + box.width / 2);
  mouse.y = Math.round(box.y + box.height / 2);
  await page.mouse.click(mouse.x, mouse.y);
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
  await expect.poll(async () => (await state(page)).locked).toBe(true);
  expect((await state(page)).overlay).toBe('none');
  // The cold open plays, the world waiting; a real click skips it and does nothing else.
  const c0 = await state(page);
  expect(c0.cold).not.toBeNull();
  expect(c0.tick).toBe(0);
  await page.mouse.click(mouse.x, mouse.y);
  await expect.poll(async () => (await state(page)).cold).toBeNull();
  const c1 = await state(page);
  expect(c1.locked).toBe(true);
  expect(c1.overlay).toBe('none');
  expect(c1.context).toBe('play');
  expect(c1.plucked).toBe(0);
  // what the cold open played, so that the sounds below are counted from here
  const heard0 = (await feedback(page)).sounds;
  const heard = (f: Feedback, name: string): number => (f.sounds[name] ?? 0) - (heard0[name] ?? 0);

  const t0 = Date.now();
  const mark = (what: string): void => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s: ${what}`);
  // Turn away from the Pass toward the nearest sprinkles and look down at them.
  const start = await state(page);
  await mouse.lookTo(start.camera.yaw + Math.PI, -0.62);
  await expect.poll(async () => (await state(page)).aim.ok, { timeout: 10_000 }).toBe(true);

  mark('turned to the sprinkles');
  // Hold the left button and sweep the reticle slowly across the sprinkles.
  await pluckUntil(page, mouse, 10);

  const s1 = await state(page);
  mark(`plucked ${s1.pouchN}`);
  expect(s1.pouchN).toBeGreaterThanOrEqual(10);
  // The counter is honest: every sprinkle in the pouch is one fewer on the donut, by the tweezers.
  expect(s1.removed).toBe(s1.pouchN);
  expect(s1.remaining).toBe(TOTAL - s1.pouchN);
  expect(s1.removedBy[0]).toBe(s1.pouchN);
  expect(s1.money).toBe(0);
  // The pluck row of the feedback table fired for each pluck: flyer, shine, jab and the tick.
  const f1 = await feedback(page);
  expect(f1.audioRunning).toBe(true);
  expect(f1.flyers).toBeGreaterThanOrEqual(s1.pouchN);
  expect(f1.shines).toBeGreaterThanOrEqual(s1.pouchN);
  expect(f1.jabs).toBeGreaterThanOrEqual(s1.pouchN);
  const ticks = Object.entries(f1.sounds)
    .filter(([k]) => k.startsWith('tick'))
    .reduce((a, [, n]) => a + n, 0);
  expect(ticks).toBeGreaterThanOrEqual(s1.pouchN);
  await expect.poll(async () => (await feedback(page)).counterText.replace(/\D/g, '')).toBe(String(TOTAL - s1.pouchN));

  // Walk to the chute: face it and hold W until the player stands at it; the pour starts by itself.
  const chute = { x: -1.6, y: -0.5 };
  const p = s1.player;
  const heading = Math.atan2(chute.y - p.v * R_TUBE, chute.x - p.u * R_MAJOR);
  await mouse.lookTo(heading, -0.3);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).atInlet, { timeout: 30_000, intervals: [50] }).toBeGreaterThanOrEqual(0);
  await page.keyboard.up('KeyW');
  mark('at the chute');

  // Standing at the chute, the pouch pours and money rises; the counter does not move.
  await expect.poll(async () => (await state(page)).pouchN, { timeout: 60_000 }).toBe(0);
  const s2 = await state(page);
  mark('poured');
  expect(s2.money).toBeGreaterThan(0);
  expect(s2.remaining).toBe(s1.remaining);
  expect(s2.removed).toBe(s1.removed);
  const f2 = await feedback(page);
  expect(heard(f2, 'register')).toBeGreaterThanOrEqual(1);
  expect(heard(f2, 'tally')).toBeGreaterThanOrEqual(1);
  // the stream: a piece for each sprinkle poured (a fast pour would merge them, but this pouch is small)
  expect(f2.pours).toBe(s1.pouchN);
  await expect(page.locator('.hud-money')).not.toContainText('$0.00');

  // A second trip: back to the sprinkles, enough of them to afford the cheapest item.
  const PRICE = 25_000; // Forgiving Tips, level 1: $0.25 in mc
  // what a sprinkle poured paid (the tutorial's tickets pay tips on top)
  const perSprinkle = (s2.money - s2.tipsMc) / s1.pouchN;
  const need = Math.max(1, Math.ceil((PRICE - s2.money) / perSprinkle));
  expect(need).toBeLessThanOrEqual(20);
  await walkTo(page, mouse, s1.player.u, s1.player.v, 0.4);
  await mouse.lookTo(start.camera.yaw + Math.PI, -0.62);
  await expect.poll(async () => (await state(page)).aim.ok, { timeout: 10_000 }).toBe(true);
  await pluckUntil(page, mouse, need);
  const s3 = await state(page);
  mark(`plucked ${s3.pouchN} more`);
  expect(s3.pouchN).toBeGreaterThanOrEqual(need);
  const q = s3.player;
  await mouse.lookTo(Math.atan2(chute.y - q.v * R_TUBE, wrap(chute.x / R_MAJOR - q.u) * R_MAJOR), -0.3);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).atInlet, { timeout: 30_000, intervals: [50] }).toBeGreaterThanOrEqual(0);
  await page.keyboard.up('KeyW');
  await expect.poll(async () => (await state(page)).pouchN, { timeout: 60_000 }).toBe(0);
  const s4 = await state(page);
  mark('poured again');
  expect(s4.money).toBeGreaterThanOrEqual(PRICE);

  // Tab at the Pass opens the Supply Locker over the running world and gives the pointer back.
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await state(page)).screen).toBe('catalog');
  await page.waitForFunction(() => document.pointerLockElement === null, null, { timeout: 10_000 });
  const buy = page.getByRole('button', { name: /^Buy Forgiving Tips, \$0\.25$/ });
  await expect(buy).toBeVisible();
  const bb = (await buy.boundingBox())!;
  await page.mouse.click(Math.round(bb.x + bb.width / 2), Math.round(bb.y + bb.height / 2));
  await expect.poll(async () => (await state(page)).levels['tweezers.snap'] ?? 0).toBe(1);
  const s5 = await state(page);
  mark('bought Forgiving Tips');
  // exactly the price, once: a click is not a hold (the tutorial's "buy something" ticket pays its tip on top)
  expect(s5.tipsMc).toBeGreaterThan(s4.tipsMc);
  expect(s5.money).toBe(s4.money - PRICE + (s5.tipsMc - s4.tipsMc));
  expect(s5.remaining).toBe(s4.remaining);
  await expect(page.locator('.cat-stamp.show')).toHaveCount(1);
  expect(heard(await feedback(page), 'stamp')).toBeGreaterThanOrEqual(1);
  // the next level's price is on the button now
  await expect(page.getByRole('button', { name: /^Buy Forgiving Tips, \$0\.30$/ })).toBeVisible();

  // A click on Close shuts the screen and takes the pointer back (the click is the gesture it needs).
  const close = page.getByRole('button', { name: /^close$/i });
  const cb = (await close.boundingBox())!;
  mouse.x = Math.round(cb.x + cb.width / 2);
  mouse.y = Math.round(cb.y + cb.height / 2);
  await page.mouse.click(mouse.x, mouse.y);
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
  await expect.poll(async () => (await state(page)).locked).toBe(true);
  mark('back at work');

  // Tab opens the Supply Locker and Tab again closes it, straight back to play.
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await state(page)).screen).toBe('catalog');
  await page.waitForFunction(() => document.pointerLockElement === null, null, { timeout: 10_000 });
  // The game hears of it from an event in the frame after. A second Tab in between, a few milliseconds here and as long as
  // a frame, finds it still holding the pointer (input.ts, requestLock), and the player gets the card to click instead.
  await expect.poll(async () => (await state(page)).locked).toBe(false);
  await page.keyboard.press('Tab');
  await expect.poll(async () => (await state(page)).screen).toBe(null);
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
  const s6 = await state(page);
  expect(s6.locked).toBe(true);
  expect(s6.overlay).toBe('none');
  // nothing was bought on the way through
  expect(s6.money).toBe(s5.money);
  mark('Tab, Tab: back in play');
});
