// Popping candy in the browser (docs/SPEC.md, "Popping candy", the feedback
// table's chain row and "Reduce flashing"; M4). A piece of popping candy is
// drawn as its own model among the toppings, and plucking it sets off its
// vein: the pieces pop ring by ring, each with sparks and a burst, the pieces
// around them blown off, paid at once and counted to the tweezers; each pop is
// heard on its own until they come faster than a dozen a second, then a
// crackle follows them. With reduced flashing there are no bursts and the
// sparks are dimmer, and on frames captured with the camera still the chain
// holds to three flashes a second (CMF-023..026; the gust is M5's). The hooks
// stage where the vein is; the pluck goes through the input state the mouse
// writes.

import type { Page } from '@playwright/test';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/index.ts';
import { FLASHES_PER_SECOND, FlashMeter } from '../../tools/flash.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { painting } from './paint.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): a measure of frame after frame paints them all.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  remaining: number;
  removed: number;
  removedBy: number[];
  money: number;
  pouchN: number;
  camera: { yaw: number; pitch: number };
  player: { u: number; v: number };
  aim: { ok: boolean; n: number };
}
interface CandyView {
  sparks: number;
  bursts: number;
  blasts: number;
  drawn: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const view = (page: Page): Promise<CandyView> => page.evaluate(() => window.__hts!.candyView());
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);

/** Load a new shift past its tutorial with every zone certified, and be at work with the world frozen. */
async function begin(page: Page, reduceFlashing: boolean): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(
    ([code, calm]) => {
      const h = window.__hts!;
      h.freeze(true);
      if (calm) h.settings({ reduceFlashing: true });
      new Function('h', code)(h);
    },
    [own([ALL_CERTS]), reduceFlashing] as const,
  );
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

/** Stand `d` metres from the nearest piece of popping candy whose chain is at least `min` pieces long, looking at it. */
const standBy = (page: Page, d: number, min: number): Promise<{ chain: number }> =>
  page.evaluate(
    ([d, min, rm, rt]) => {
      const h = window.__hts!;
      h.advance(0.3, 10);
      const pc = h.candyPiece(0, 0, min);
      if (!pc) throw new Error(`no vein of popping candy ${min} pieces long in the certified zones`);
      h.teleport(pc.u + d / (rm + rt * Math.sin(pc.v)), pc.v);
      h.lookAt(pc.u, pc.v);
      h.advance(0.3, 10);
      return { chain: pc.chain };
    },
    [d, min, R_MAJOR, R_TUBE] as const,
  );

/** One tick of holding the use button where the camera looks, and one frame drawn; true once something left the glaze. */
const holdUse = (page: Page): Promise<boolean> =>
  page.evaluate((use) => {
    const h = window.__hts!;
    const cam = h.state().camera as { yaw: number; pitch: number };
    const r0 = h.state().removed;
    h.play(1, { aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: use }, 1 / 60);
    return h.state().removed !== r0;
  }, BTN_USE);

test('a pluck sets off a vein of popping candy: rings of pops with sparks, bursts and pieces blown off, paid at once, heard pop by pop and then as a crackle', async ({ page }) => {
  // 3.1 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(420_000);
  await begin(page, false);
  const { chain } = await standBy(page, 1.1, 30);
  const s0 = await state(page);
  const v0 = await view(page);
  // the pieces near the player are drawn as popping candy, and the tweezers are on one
  expect(v0.drawn).toBeGreaterThan(0);
  expect(s0.aim.ok).toBe(true);
  expect(s0.aim.n).toBeGreaterThanOrEqual(1);
  // past the tutorial (M5-13): its sprinkles are gone and its pouch poured, so the pluck's are counted from here
  expect(s0.pouchN).toBe(0);
  const snd0 = await sounds(page);
  const pops = (s: Record<string, number>): number => [0, 1, 2, 3].reduce((a, k) => a + (s[`pop${k}`] ?? 0) - (snd0[`pop${k}`] ?? 0), 0);

  let landed = false;
  for (let i = 0; i < 60 && !landed; i++) landed = await holdUse(page);
  expect(landed, 'the pluck landed').toBe(true);

  // the wave: the pieces go over many frames, ring after ring, not all at once, and then it is over
  // (a ring every 40 ms: a vein of 41 in a line would take 1.6 s)
  const removed: number[] = [];
  for (let i = 0; i < 50; i++) {
    await page.evaluate(() => window.__hts!.advance(0.05, 60));
    removed.push((await state(page)).removed);
  }
  const steps = removed.filter((r, i) => i > 0 && r > removed[i - 1]).length;
  expect(steps, `removed by 50 ms: ${removed.join(', ')}`).toBeGreaterThanOrEqual(6);
  expect(removed[removed.length - 1], `removed by 50 ms: ${removed.join(', ')}`).toBe(removed[removed.length - 11]);

  const s1 = await state(page);
  const v1 = await view(page);
  const took = s1.removed - s0.removed;
  console.log(`removed by 50 ms: ${removed.join(', ')}`);
  console.log(`chain of ${chain}: ${took} sprinkles; sparks ${v1.sparks}, bursts ${v1.bursts}, pieces blown off ${v1.blasts}, candy drawn ${v0.drawn} -> ${v1.drawn}`);
  // honest: every one of them is one fewer on the donut, to the tweezers' name, and paid without the pouch
  expect(took).toBeGreaterThan(chain);
  expect(s1.remaining).toBe(TOTAL_SPRINKLES - s1.removed);
  expect(s1.removedBy[0] - s0.removedBy[0]).toBe(took);
  expect(s1.pouchN).toBe(1);
  expect(s1.money).toBeGreaterThan(s0.money);
  await expect.poll(async () => String(await page.evaluate(() => window.__hts!.feedback().counterText)).replace(/\D/g, '')).toBe(String(s1.remaining));
  // seen: sparks capped, a burst for most pieces, and pieces blown off the glaze around them
  expect(v1.sparks).toBeGreaterThan(chain);
  expect(v1.bursts).toBeGreaterThan(chain / 2);
  expect(v1.bursts).toBeLessThanOrEqual(chain);
  expect(v1.blasts).toBeGreaterThan(chain);
  expect(v1.drawn).toBeLessThan(v0.drawn);
  // heard: the first pops each on their own, then the crackle once they come faster
  const s = await sounds(page);
  expect(pops(s)).toBeGreaterThanOrEqual(4);
  expect(pops(s)).toBeLessThan(chain);
  expect((s.crackle ?? 0) - (snd0.crackle ?? 0)).toBeGreaterThanOrEqual(1);
});

test('with reduced flashing, a chain holds to three flashes a second on frames captured with the camera still', async ({ page }) => {
  test.setTimeout(300_000);
  // the brief's reference view: a 10-degree field is about 341 x 256 px of it
  await page.setViewportSize({ width: 1024, height: 768 });
  await begin(page, true);
  const { chain } = await standBy(page, 1.6, 30);
  const s0 = await state(page);
  const meter = new FlashMeter(1024, 768, 60);
  const capture = async (): Promise<void> => {
    const img = decodePng(await page.screenshot());
    expect([img.width, img.height]).toEqual([1024, 768]);
    meter.push(img.rgba);
  };
  // a few frames before, then the pluck and 1.4 s of the chain, at 60 frames a second
  await painting(page, true);
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.__hts!.advance(1 / 60, 60));
    await capture();
  }
  let landed = false;
  for (let i = 0; i < 90; i++) {
    if (!landed) landed = await holdUse(page);
    else await page.evaluate(() => window.__hts!.advance(1 / 60, 60));
    await capture();
  }
  expect(landed, 'the pluck landed').toBe(true);
  const s1 = await state(page);
  const v1 = await view(page);
  const r = meter.report();
  console.log(`chain of ${chain}: ${s1.removed - s0.removed} sprinkles over ${r.frames} frames; most window swings in a second ${r.maxSwings}, flashes ${r.flashesPerSecond}, largest share swinging together ${(100 * r.maxShare).toFixed(1)}%`);
  // the camera did not move while the frames were captured
  expect(s1.camera).toEqual(s0.camera);
  expect(s1.player).toEqual(s0.player);
  // the chain went off in view: sparks and pieces blown off, but no bursts
  expect(s1.removed - s0.removed).toBeGreaterThan(chain);
  expect(v1.sparks).toBeGreaterThan(0);
  expect(v1.blasts).toBeGreaterThan(0);
  expect(v1.bursts).toBe(0);
  expect(r.flashesPerSecond).toBeLessThanOrEqual(FLASHES_PER_SECOND);
});
