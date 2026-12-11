// The Fan Remote with real input (docs/SPEC.md, "Tools": the fan; M5). Bought,
// it says how a gust is called; G calls one along the aim with any tool in
// hand: the gust clears its strip and pays at once, the fan's key on the tool
// card drains and fills again as the fan comes round, and a press while it
// cools says so. The remote's own key puts it in hand, with its footer. The
// hooks stage purchases and positions and read the results; every action is a
// real key.

import type { Page } from '@playwright/test';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TOOL_FAN, TOOL_TUNING } from '../../src/content/tools.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { SRC_FAN } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, own } from './stage.ts';

interface State {
  context: string;
  tool: number;
  earned: number;
  removedBy: number[];
  fan: { cd: number; gusts: number; going: boolean };
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
/** Frames of a tenth of a second (the clock is frozen). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
/** The fan key's charge as drawn (0 to 100) and whether it reads as ready. */
const fanKey = (page: Page): Promise<{ charge: number; ready: boolean; text: string } | null> =>
  page.evaluate(() => {
    const k = document.querySelector<HTMLElement>('.tool-slots .slot.fan');
    if (!k) return null;
    return { charge: Number.parseFloat(k.style.getPropertyValue('--charge') || '100'), ready: k.classList.contains('ready'), text: k.textContent ?? '' };
  });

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

test('the Fan Remote: bought, it says how; G calls a gust that clears its strip and pays; its key drains and fills; a press while it cools says so', async ({ page }) => {
  // out on open frosting, 20 m from the Pass, facing along the ring away from it
  await begin(page, `${own([['fan.unlock', 1], ALL_CERTS])}
    const s0 = h.state();
    h.teleport(s0.player.u + 20 / (${R_MAJOR} + ${R_TUBE} * Math.sin(s0.player.v)), s0.player.v);
    h.look(0, -0.2);
    h.advance(0.3, 10);`);
  const hint = page.locator('.hint');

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
  await tick(page, TOOL_TUNING.gustTravel + 0.3);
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
  await tick(page, STAT_DEFAULTS.fanCooldown / 2 - t0);
  const k2 = await fanKey(page);
  expect(k2!.charge).toBeGreaterThan(30);
  expect(k2!.charge).toBeLessThan(70);
  // then ready again
  await tick(page, STAT_DEFAULTS.fanCooldown / 2 + 0.3);
  const k3 = await fanKey(page);
  expect(k3!.ready).toBe(true);
  expect((await state(page)).fan.cd).toBe(0);
  // by now the purchase's hint has had its turn (after the refusal's): it names the key
  await expect(hint).toContainText('ceiling fan');
  await expect(hint).toContainText('G');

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
