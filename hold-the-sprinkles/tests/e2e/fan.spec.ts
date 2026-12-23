// The Fan Remote with real input (docs/SPEC.md, "Tools": the fan; M5). Bought,
// it says how a gust is called; G calls one at the reticle's point with any
// tool in hand: the gust lands there, clears its strip on away from the player
// and pays at once, the fan's key on the tool card drains and fills again as
// the fan comes round, and a press while it cools says so. The remote's own key
// puts it in hand, with its footer, and the strip a gust would take shows on
// the glaze; pointed beyond the fan's reach it shows the reach instead and a
// press says so. From the Glazier's seat the reticle stays up and the use
// button calls it there too. The hooks stage purchases and positions, point
// the camera and read the results; every action is a real key or button.

import type { Page } from '@playwright/test';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TOOL_FAN, TOOL_RIDE, TOOL_TUNING } from '../../src/content/tools.ts';
import { R_MAJOR, R_TUBE, ringAt, surfDist } from '../../src/sim/geom.ts';
import { SRC_FAN } from '../../src/sim/state.ts';
import { FLASHES_PER_SECOND, FlashMeter, FullScreenMeter, luminance } from '../../tools/flash.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { painting } from './paint.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): a measure of frame after frame paints them all.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  tool: number;
  earned: number;
  removedBy: number[];
  fan: { cd: number; gusts: number; going: boolean; plan: { why: string; u: number; v: number; yaw: number; len: number } };
  player: { u: number; v: number; yaw: number; rideYaw: number };
  camera: { yaw: number; pitch: number };
}

interface GustFoot {
  shown: number;
  u: number;
  v: number;
  yaw: number;
  len: number;
  fill: number;
  reach: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
/** Frames of a tenth of a second (the clock is frozen). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
/**
 * The same with one frame drawn in ten and the last (D436), for the waits where only the rules, the
 * heads-up display and the hint line are read (they run every frame, drawn or not): a software-drawn
 * frame of a late shift costs most of a second here.
 */
const wait = (page: Page, secs: number): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10, { drawEvery: 10 }), secs);
/** The fan key's charge as drawn (0 to 100) and whether it reads as ready. */
const fanKey = (page: Page): Promise<{ charge: number; ready: boolean; text: string } | null> =>
  page.evaluate(() => {
    const k = document.querySelector<HTMLElement>('.tool-slots .slot.fan');
    if (!k) return null;
    return { charge: Number.parseFloat(k.style.getPropertyValue('--charge') || '100'), ready: k.classList.contains('ready'), text: k.textContent ?? '' };
  });

/** The Fan Remote's swath as drawn on the glaze this frame. */
const foot = (page: Page): Promise<GustFoot> => page.evaluate(() => (window.__hts!.feedback() as { gustFoot: GustFoot }).gustFoot);
/** Press a key for a tenth of a second, and a tenth of a second more. */
async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.down(key);
  await tick(page, 0.1);
  await page.keyboard.up(key);
  await tick(page, 0.1);
}
/** The point `along` metres ahead along +u and `across` metres toward +v of (u, v). */
const off = (u: number, v: number, along: number, across: number): [number, number] => [u + along / ringAt(v), v + across / R_TUBE];

/**
 * Load a new shift, run the staging code in the page, and be at work with the world frozen. Returns what the
 * staging code returned, before the click on the test build's clock-in card.
 */
async function begin(page: Page, stage: string): Promise<unknown> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const staged = await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    return new Function('h', code)(h) as unknown;
  }, stage);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  return staged;
}

test('the Fan Remote: bought, it says how; G calls a gust that clears its strip and pays; its key drains and fills; a press while it cools says so', async ({ page }) => {
  // out on open frosting, 20 m from the Pass, facing along the ring away from it
  const bought = await begin(page, `${own([['fan.unlock', 1], ALL_CERTS])}
    const s0 = h.state();
    h.teleport(s0.player.u + 20 / (${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v)), s0.player.v);
    h.look(0, -0.2);
    h.advance(0.3, 10);
    return document.querySelector('.hint.show')?.textContent ?? '';`);
  const hint = page.locator('.hint');
  // Bought, it says how, at once: past the tutorial, the first Gold Star's hint is not ahead of it (M5-13), and
  // the handbook page's notice waits behind it (D145, D251). Read before the click on the clock-in card, whose
  // pointer hints (the test build's start, then drag-to-look, as the browser here refuses the pointer) cover
  // it; it comes back after them with the time it had left (M6-29), as checked below.
  expect(bought).toContain('ceiling fan');
  expect(bought).toContain('G');

  // the fan's key sits on the tool card, ready
  const k0 = await fanKey(page);
  expect(k0).not.toBeNull();
  expect(k0!.text).toBe(String(TOOL_FAN + 1));
  expect(k0!.ready).toBe(true);
  expect(k0!.charge).toBe(100);

  const before = await state(page);
  expect(before.tool).not.toBe(TOOL_FAN);
  expect(before.fan.gusts).toBe(0);
  await page.keyboard.down('KeyG');
  await tick(page, 0.1);
  await page.keyboard.up('KeyG');
  await tick(page, 0.1);
  const called = await state(page);
  expect(called.fan.gusts).toBe(1);
  expect(called.fan.going).toBe(true);
  expect(called.fan.cd).toBeGreaterThan(STAT_DEFAULTS.fanCooldown - 0.5);
  // the key has drained
  const k1 = await fanKey(page);
  expect(k1!.ready).toBe(false);
  expect(k1!.charge).toBeLessThan(10);

  // the gust runs its strip in about a second and a half, clearing and paying as it goes
  await wait(page, TOOL_TUNING.gustTravel + 0.3);
  const after = await state(page);
  expect(after.fan.going).toBe(false);
  const blown = after.removedBy[SRC_FAN];
  // most of a 30 m by 6 m strip of fresh frosting (some of it may be the Pass's cleared ground)
  expect(blown).toBeGreaterThan(1000);
  expect(after.earned).toBeGreaterThan(called.earned);

  // a press while the fan comes round: nothing called, and the hint says why
  await page.keyboard.down('KeyG');
  await tick(page, 0.1);
  await page.keyboard.up('KeyG');
  await tick(page, 0.1);
  expect((await state(page)).fan.gusts).toBe(1);
  await expect(hint).toContainText('still coming round');

  // half way round, the key is half full
  const t0 = STAT_DEFAULTS.fanCooldown - (await state(page)).fan.cd;
  await wait(page, STAT_DEFAULTS.fanCooldown / 2 - t0);
  const k2 = await fanKey(page);
  expect(k2!.charge).toBeGreaterThan(30);
  expect(k2!.charge).toBeLessThan(70);
  // then ready again
  await wait(page, STAT_DEFAULTS.fanCooldown / 2 + 0.3);
  const k3 = await fanKey(page);
  expect(k3!.ready).toBe(true);
  expect((await state(page)).fan.cd).toBe(0);
  // By now the refusal's hint has gone, and so has the pointer's hint it covered (drag-to-look, as the browser
  // here refuses the pointer), which came back after it: the purchase's hint, covered at the click, is back
  // (D260, M6-29); once it has had its time, the handbook page's notice that waited behind it takes the line.
  await expect(hint).toContainText('ceiling fan');
  await expect(hint).toContainText('G');
  const next = await page.evaluate(() => {
    const h = window.__hts!;
    const said = () => document.querySelector('.hint.show')?.textContent ?? '';
    for (let i = 0; i < 90 && said().includes('ceiling fan'); i++) h.advance(0.1, 10, { noDraw: true });
    return said();
  });
  expect(next).toContain('Employee Handbook');
  expect(next).toContain('The Fan Remote');

  // the remote's own key puts it in hand, with its footer; use calls the next gust
  await page.keyboard.press(`Digit${TOOL_FAN + 1}`);
  await tick(page, 0.2);
  expect((await state(page)).tool).toBe(TOOL_FAN);
  await expect(page.locator('.tool-name')).toHaveText('Fan Remote');
  await expect(page.locator('.tool-foot')).toContainText('m gust');
  await page.mouse.down();
  await tick(page, 0.2);
  await page.mouse.up();
  await tick(page, 0.1);
  expect((await state(page)).fan.gusts).toBe(2);
});


test('the Fan Remote aimed: its strip shows where the reticle points; the gust lands there, away from the player; beyond the reach it shows the reach and says so; from the seat it is aimed and called too', async ({ page }) => {
  // 2.9 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(360_000);
  // out on open frosting, 20 m from the Pass, facing along the ring away from it
  await begin(page, `${own([['fan.unlock', 1], ALL_CERTS])}
    const s0 = h.state();
    h.teleport(s0.player.u + 20 / (${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v)), s0.player.v);
    h.look(0, -0.2);
    h.advance(0.3, 10);`);
  const hint = page.locator('.hint');
  const reticle = page.locator('.reticle');
  // the remote in hand, by its own key: nothing shows until it points at the glaze
  await press(page, `Digit${TOOL_FAN + 1}`);
  const s0 = await state(page);
  expect(s0.tool).toBe(TOOL_FAN);
  const { u: pu, v: pv } = s0.player;

  // point at the glaze 10 m ahead and 8 m to the left: the strip it would take shows there, ready
  const [tu, tv] = off(pu, pv, 10, 8);
  await page.evaluate(([u, v]) => window.__hts!.lookAt(u, v), [tu, tv]);
  await tick(page, 0.1);
  const f0 = await foot(page);
  expect(f0.shown).toBe(1);
  expect(surfDist(f0.u, f0.v, tu, tv)).toBeLessThan(0.4);
  expect(f0.fill).toBe(1);
  expect(f0.len).toBeCloseTo(STAT_DEFAULTS.gustLength, 3);
  // it runs on away from the player, along the bearing to the point
  expect(Math.abs(f0.yaw - Math.atan2(8, 10))).toBeLessThan(0.05);
  await expect(reticle).not.toHaveClass(/far|hidden/);

  // what lies down the strip, and round the player's feet
  const down: [number, number] = [tu + (15 * Math.cos(f0.yaw)) / ringAt(tv), tv + (15 * Math.sin(f0.yaw)) / R_TUBE];
  const count = (pts: number[]): Promise<number[]> => page.evaluate((p) => window.__hts!.discCounts(p, 1.5, 1e6), pts);
  const [down0, feet0] = await count([down[0], down[1], pu, pv]);
  expect(down0).toBeGreaterThan(500);

  // G: the gust lands at the point and is drawn landing, its front on its way
  await page.keyboard.down('KeyG');
  await tick(page, 0.1);
  await page.keyboard.up('KeyG');
  expect((await state(page)).fan.gusts).toBe(1);
  const f1 = await foot(page);
  expect(f1.shown).toBe(2);
  expect(surfDist(f1.u, f1.v, f0.u, f0.v)).toBeLessThan(0.4);
  await tick(page, TOOL_TUNING.gustTravel + 0.3);
  const after = await state(page);
  expect(after.fan.going).toBe(false);
  // the strip down from the point is bare; the ground at the player's feet is as it was
  const [down1, feet1] = await count([down[0], down[1], pu, pv]);
  expect(down1).toBeLessThan(down0 * 0.05);
  expect(feet1).toBe(feet0);
  expect(after.removedBy[SRC_FAN]).toBeGreaterThan(5000);
  // cooling down, the strip is drawn again, washed in only part way
  const f2 = await foot(page);
  expect(f2.shown).toBe(1);
  expect(f2.fill).toBeGreaterThan(0);
  expect(f2.fill).toBeLessThan(0.5);

  // pointed far beyond the reach: the reach is drawn round the feet, the reticle dims, and a press says so
  await tick(page, STAT_DEFAULTS.fanCooldown);
  expect((await state(page)).fan.cd).toBe(0);
  const [fu, fv] = off(pu, pv, TOOL_TUNING.gustReach + 12, 0);
  await page.evaluate(([u, v]) => window.__hts!.lookAt(u, v), [fu, fv]);
  await tick(page, 0.1);
  const f3 = await foot(page);
  expect(f3.shown).toBe(0);
  expect(f3.reach).toBe(1);
  await expect(reticle).toHaveClass(/far/);
  await press(page, 'KeyG');
  expect((await state(page)).fan.gusts).toBe(1);
  expect((await state(page)).fan.cd).toBe(0);
  await expect(hint).toContainText(`Too far for a gust. Point within ${TOOL_TUNING.gustReach} m.`);

  // on the Glazier, the camera behind it: the reticle stays up, the strip shows where it points,
  // and the use button calls the gust there, off to the Glazier's side
  await press(page, `Digit${TOOL_RIDE + 1}`);
  await tick(page, 0.5);
  const r0 = await state(page);
  expect(r0.tool).toBe(TOOL_RIDE);
  const [su, sv] = off(r0.player.u, r0.player.v, 2, -10);
  await page.evaluate(([u, v]) => window.__hts!.lookAt(u, v), [su, sv]);
  await tick(page, 0.1);
  await expect(reticle).not.toHaveClass(/far|hidden/);
  const f4 = await foot(page);
  expect(f4.shown).toBe(1);
  expect(surfDist(f4.u, f4.v, su, sv)).toBeLessThan(0.4);
  const side: [number, number] = [su + (12 * Math.cos(f4.yaw)) / ringAt(sv), sv + (12 * Math.sin(f4.yaw)) / R_TUBE];
  const [side0] = await count([side[0], side[1]]);
  expect(side0).toBeGreaterThan(500);
  await page.mouse.down();
  await tick(page, 0.1);
  await page.mouse.up();
  await tick(page, TOOL_TUNING.gustTravel + 0.3);
  expect((await state(page)).fan.gusts).toBe(2);
  const [side1] = await count([side[0], side[1]]);
  expect(side1).toBeLessThan(side0 * 0.05);
});

// Reduce flashing and the gust (docs/SPEC.md, "Reduce flashing": "Test it on captured frames, with the camera
// still, while a chain and a gust fire"; the chain is in candy.spec.ts). The frames are measured as the chain's
// are (tools/flash.ts): the brief's reference view of 1024 x 768, the camera and the player still, a frame every
// sixtieth of a second while a gust called 8 m ahead runs its strip away from the player, with the setting off
// and on. On, the gust holds to three flashes a second; its wind streaks are fainter, so the picture changes less
// from frame to frame than with the setting off. Off, it makes no full-screen flash: the view's light, as squares
// of it, never swings there and back over a quarter of it (tools/flash.ts FullScreenMeter; JUICE-017).
test('with reduced flashing, a gust holds to three flashes a second on frames captured with the camera still; off and on measured', async ({ page }) => {
  // 10.4 minutes of its 15 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(1_260_000);
  await page.setViewportSize({ width: 1024, height: 768 });
  const measure = async (calm: boolean): Promise<{ flashes: number; swings: number; share: number; change: number; blown: number; whole: number }> => {
    await begin(page, `${own([['fan.unlock', 1], ALL_CERTS])}
      ${calm ? `h.settings({ reduceFlashing: true });` : ''}
      const s0 = h.state();
      const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v);
      h.teleport(s0.player.u + 20 / ring, s0.player.v);
      h.advance(0.3, 10);
      const s1 = h.state();
      h.lookAt(s1.player.u + 8 / ring, s1.player.v);
      h.advance(0.5, 10);`);
    // the hints the purchase and the click brought have gone by
    await tick(page, 12);
    const s0 = await state(page);
    const meter = new FlashMeter(1024, 768, 60);
    const wholeView = new FullScreenMeter(1024, 768, 60);
    let last: Float32Array | null = null;
    let change = 0;
    const capture = async (): Promise<void> => {
      const img = decodePng(await page.screenshot());
      expect([img.width, img.height]).toEqual([1024, 768]);
      meter.push(img.rgba);
      wholeView.push(img.rgba);
      const lum = new Float32Array(img.width * img.height);
      for (let i = 0; i < lum.length; i++) lum[i] = luminance(img.rgba[i * 4], img.rgba[i * 4 + 1], img.rgba[i * 4 + 2]);
      if (last) for (let i = 0; i < lum.length; i++) change += Math.abs(lum[i] - last[i]);
      last = lum;
    };
    const frame = (): Promise<void> => page.evaluate(() => window.__hts!.advance(1 / 60, 60));
    await painting(page, true);
    for (let i = 0; i < 6; i++) {
      await frame();
      await capture();
    }
    // G calls the gust where the camera looks; the frames go on while it runs its strip and the pieces fly
    await page.keyboard.down('KeyG');
    await frame();
    await capture();
    await page.keyboard.up('KeyG');
    for (let i = 0; i < TOOL_TUNING.gustTravel * 60 + 24; i++) {
      await frame();
      await capture();
    }
    const s1 = await state(page);
    expect(s1.fan.gusts, 'the gust was called').toBe(1);
    // the camera and the player did not move while the frames were captured
    expect(s1.camera).toEqual(s0.camera);
    expect(s1.player).toEqual(s0.player);
    const r = meter.report();
    const whole = wholeView.report();
    const blown = s1.removedBy[SRC_FAN] - s0.removedBy[SRC_FAN];
    // mean change of relative luminance from one frame to the next, per pixel, over the whole view
    const per = change / ((r.frames - 1) * 1024 * 768);
    console.log(
      `gust, reduce flashing ${calm ? 'on' : 'off'}: ${blown} sprinkles over ${r.frames} frames; most window swings in a second ${r.maxSwings}, flashes ${r.flashesPerSecond}, largest share swinging together ${(100 * r.maxShare).toFixed(1)}%, mean change a frame ${(per * 1000).toFixed(3)} thousandths; the whole view: most swings in a second ${whole.maxSwings}, largest share swinging together ${(100 * whole.maxShare).toFixed(1)}%`,
    );
    return { flashes: r.flashesPerSecond, swings: r.maxSwings, share: r.maxShare, change: per, blown, whole: whole.maxSwings };
  };
  const off = await measure(false);
  const on = await measure(true);
  // the same gust both times: the rules took the same strip
  expect(off.blown).toBeGreaterThan(1000);
  expect(on.blown).toBe(off.blown);
  // on: within the brief's threshold; and the gust's light is gentler than with the setting off
  expect(on.flashes).toBeLessThanOrEqual(FLASHES_PER_SECOND);
  expect(on.change).toBeLessThan(off.change);
  // off: no full-screen flash (a pair of opposite swings of the whole view)
  expect(off.whole).toBeLessThanOrEqual(1);
});
