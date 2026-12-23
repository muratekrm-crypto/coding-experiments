// The Glazier and the M3 lines on the HUD, with real input (docs/SPEC.md,
// "Tools" (the ride-on) and "Interface"; M3). The Glazier's key climbs on and
// says how to climb off; its camera sits behind it by default, does not swing
// round behind it unless that option is on, and sits in the seat when that is
// chosen; another tool's key climbs off. Within hookup range the pouch reads
// as hooked up; at an inlet with the tube pass, and at the zipline's tower,
// the prompt says what Interact does there. The hooks stage purchases and
// positions and read the results; every action is a real key.

import type { Page } from '@playwright/test';
import { TOOL_RIDE, TOOL_TUNING, TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the state, the camera and the page.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  tool: number;
  player: { u: number; v: number; rideYaw: number; rideV: number };
  camera: { yaw: number; pitch: number };
  levels: Record<string, number>;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const ring = (v: number): number => R_MAJOR + R_TUBE * Math.sin(v);
/** The difference between two headings, in (-pi, pi]. */
const turn = (a: number, b: number): number => {
  const d = a - b;
  return d - 2 * Math.PI * Math.floor(d / (2 * Math.PI) + 0.5);
};

/** Frames of a tenth of a second (the clock is frozen). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
/** How far the camera sits from the eye this frame, metres. */
const camAway = (page: Page): Promise<number> => page.evaluate(() => window.__hts!.render().camAway);

/** Load a fresh shift, run the staging code in the page, and be at work with the world frozen. */
async function begin(page: Page, stage: string): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, stage);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

test('the Glazier: its key climbs on; the camera sits behind it, turns with it only when asked, and sits in the seat when chosen', async ({ page }) => {
  // out on open frosting, 15 m from the Pass, facing along the ring away from it
  await begin(page, `${own([['ride.unlock', 1], ALL_CERTS])}
    const s0 = h.state();
    h.teleport(s0.player.u + 15 / (${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v)), s0.player.v);
    h.look(0, -0.2);
    h.advance(0.3, 10);`);
  const hint = page.locator('.hint');

  // on foot the camera is the eye
  expect(await camAway(page)).toBeLessThan(0.01);

  // its key climbs on, and the hint says how to climb off
  await page.keyboard.press('Digit5');
  await tick(page);
  expect((await state(page)).tool).toBe(TOOL_RIDE);
  await expect(hint).toHaveText('On the Glazier. Choose another tool to climb off.');
  await expect(hint).toHaveClass(/show/);

  // by default the camera eases out to sit behind it
  await tick(page, 0.5);
  expect(await camAway(page)).toBeGreaterThan(3);

  // throttle and a turn: the Glazier turns, the camera stays where the player put it
  const c0 = await state(page);
  await page.keyboard.down('KeyW');
  await page.keyboard.down('KeyD');
  await tick(page, 0.5);
  await page.keyboard.up('KeyD');
  await tick(page, 0.5);
  const c1 = await state(page);
  expect(c1.player.rideV).toBeGreaterThan(2);
  // right turns toward a smaller heading, at the turn rate, for the half second D was held
  expect(turn(c1.player.rideYaw, c0.player.rideYaw)).toBeLessThan(-0.6 * TOOL_TUNING.rideTurnRate * 0.5);
  expect(c1.camera.yaw).toBe(c0.camera.yaw);

  // with the option on, driving on swings the view round behind it
  await page.evaluate(() => window.__hts!.settings({ rideRecentre: true }));
  const gap0 = Math.abs(turn(c1.camera.yaw, c1.player.rideYaw));
  expect(gap0).toBeGreaterThan(0.5);
  await tick(page, 2);
  const c2 = await state(page);
  await page.keyboard.up('KeyW');
  expect(Math.abs(turn(c2.camera.yaw, c2.player.rideYaw))).toBeLessThan(gap0 * 0.25);

  // from the seat when that is chosen, and behind again when that is
  await page.evaluate(() => window.__hts!.settings({ rideRecentre: false, rideCamera: 'first' }));
  await tick(page, 0.5);
  expect(await camAway(page)).toBeLessThan(0.01);
  await page.evaluate(() => window.__hts!.settings({ rideCamera: 'third' }));
  await tick(page, 0.5);
  expect(await camAway(page)).toBeGreaterThan(3);

  // another tool's key climbs off, and the camera is the eye again
  await page.keyboard.press('Digit1');
  await tick(page, 0.5);
  expect((await state(page)).tool).toBe(TOOL_TWEEZERS);
  expect(await camAway(page)).toBeLessThan(0.01);
});

test('the M3 lines: hooked up near an inlet, the tube at an inlet with the pass, the zipline at its tower', async ({ page }) => {
  // the hookup, the tube pass and the zipline; two inlets 60 m apart; stand by the first, looking up and away from it
  await begin(page, `${own([['carry.hookup', 1], ['legs.tubePass', 1], ['legs.zipline', 1], ['legs.pager', 1], ALL_CERTS])}
    const s0 = h.state();
    const v0 = s0.player.v;
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(v0);
    const uA = s0.player.u + 8 / ring;
    if (!h.command({ t: 'place', kind: 'inlet', u: uA, v: v0 })) throw new Error('inlet A refused');
    if (!h.command({ t: 'place', kind: 'inlet', u: uA + 60 / ring, v: v0 })) throw new Error('inlet B refused');
    h.teleport(uA - 1.2 / ring, v0);
    h.look(Math.PI, 0.7);
    h.advance(0.3, 10);`);
  const prompt = page.locator('.hud-prompt');
  const label = page.locator('.pouch-label');

  // by an inlet: hooked up, and Interact rides the tube from here
  await expect(label).toHaveText('Hooked up: straight down the tube');
  await expect(prompt).toContainText('Ride the tube: pick where on the map');
  await expect(prompt).toHaveClass(/show/);

  // out of hookup range of both: a pouch again, and no tube (a hidden prompt keeps its last words)
  const at = await state(page);
  await page.evaluate(
    ([u, v]) => {
      window.__hts!.teleport(u, v);
      window.__hts!.advance(0.2, 10);
    },
    [at.player.u + 30 / ring(at.player.v), at.player.v] as const,
  );
  await expect(label).toHaveText('Pouch');
  await expect
    .poll(() => page.evaluate(() => {
      const el = document.querySelector('.hud-prompt')!;
      return el.classList.contains('show') && el.textContent!.includes('Ride the tube');
    }))
    .toBe(false);
  // the pager opens the Supply Locker from out here, but its reminder stays at the Pass (D119)
  expect((await state(page)).levels['legs.pager']).toBe(1);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => {
    const el = document.querySelector('.hud-prompt')!;
    return el.classList.contains('show') && el.textContent!.includes('Supply Locker');
  })).toBe(false);

  // at the zipline's tower
  const a = TRAVEL.zipAnchors[0];
  const v = (a.vDeg * Math.PI) / 180;
  await page.evaluate(
    ([uu, vv]) => {
      window.__hts!.teleport(uu, vv);
      window.__hts!.advance(0.2, 10);
    },
    [(a.uDeg * Math.PI) / 180 + 1 / ring(v), v] as const,
  );
  await expect(prompt).toContainText('Ride the zipline across the hole');
  await expect(prompt).toHaveClass(/show/);
});
