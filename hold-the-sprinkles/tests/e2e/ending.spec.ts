// The ending with real input (docs/SPEC.md, "The ending"; M5). With the last
// sprinkle plucked and the bell called, Interact at the bell ends the shift:
// the giant hand comes down to the rim, the plate goes up and is set down
// again, the hand goes, a new ticket prints (TABLE 7, "Actually... could I get
// sprinkles on that?"), and the receipt comes up with the credits rolling over
// it. All of it plays with the mechanics intact: the player walks and changes
// tools meanwhile. One press of Escape puts the receipt away; the Time Clock
// prints it again. The Hair found after the ending amends the review to five
// stars. With reduced motion the plate stays down and the credits do not roll.
// The hooks stage the reference shift's last minutes and positions and read
// the results; every action that belongs to the ending is a real key or click.

import type { Page } from '@playwright/test';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { HAIR_INDEX } from '../../src/content/finds.ts';
import { passProp } from '../../src/content/pass.ts';
import { tIn } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { ROLL_SPEED, ROLL_WAIT } from '../../src/ui/ending.ts';
import { expect, test } from './fixtures.ts';

interface State {
  context: string;
  screen: string | null;
  tool: number;
  remaining: number;
  endTick: number;
  ending: number;
  lastTicket: boolean;
  review: number;
  finds: number[];
  player: { u: number; v: number; dist: number };
}
interface Drawn {
  endHand: number;
  endAway: number;
  endLift: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const drawn = (page: Page): Promise<Drawn> => page.evaluate(() => window.__hts!.render() as unknown as Drawn);
/** Frames of a tenth of a second (the clock is frozen). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
/** Play on to `t` seconds after the bell. */
const until = async (page: Page, t: number): Promise<void> => {
  const now = (await state(page)).ending;
  if (t > now) await tick(page, t - now);
};
/** Hold a key for `secs` of display time. */
async function hold(page: Page, key: string, secs: number): Promise<void> {
  await page.keyboard.down(key);
  await tick(page, secs);
  await page.keyboard.up(key);
  await tick(page, 0.1);
}
const paperTop = (page: Page): Promise<number> => page.evaluate(() => document.querySelector('.ending-paper')!.scrollTop);

const bell = passProp('bell');

/** The reference shift at its last sprinkle: called home, and the ride home taken. */
const LAST_ONE = `
  h.freeze(true);
  h.fixture('last');
  h.command({ t: 'tool', tool: 0 });
  if (h.state().remaining !== 1) throw new Error('not one left: ' + h.state().remaining);
  if (h.state().chuteDistance > 6) {
    if (!h.command({ t: 'home' })) throw new Error('the ride home was refused');
    for (let i = 0; i < 100 && h.state().travel.t > 0; i++) h.advance(0.25, 10);
  }`;

/**
 * ... the last one plucked through the rules, the silence and the bell's own call (with its hint, the
 * player being away from the bell); then standing in front of the bell, facing it.
 */
const PLUCK = `
  const at = h.state().lastAt;
  h.lookAt(at[0], at[1], 0.12);
  h.advance(0.5, 10);
  const tg = h.nearestTarget();
  if (!tg) throw new Error('the last one is not within reach');
  h.look(tg.yaw, tg.pitch);
  h.advance(0.2, 10);
  h.play(30, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: ${BTN_USE} }, 1 / 60);
  if (h.state().remaining !== 0) throw new Error('the last one is still there');
  h.advance(1.8, 18);
  if (!h.state().bellDue) throw new Error('the bell is not due');
  h.teleport(${bell.x / R_MAJOR}, ${(bell.y + 1.2) / R_TUBE});
  h.look(-Math.PI / 2, 0.1);
  h.advance(0.2, 10);`;

/** Stage the shift, be at work (the hint the click brings goes under what follows), then pluck the last one. */
async function begin(page: Page, stage: string): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), stage);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
}

const t = (key: Parameters<typeof tIn>[1], params?: Parameters<typeof tIn>[2]): string => tIn('en', key, params);

test('the ending: the bell rung, the hand takes the plate, the last ticket, the receipt with the credits rolling; Escape, the Time Clock, the Hair after', async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page, LAST_ONE);

  // at the bell, Interact says what it will do; the call to ring it is up from before
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.bellEnd', { key: '' }).trim());
  await expect(page.locator('.hint.show')).toHaveText(t('hud.ringBell'));
  const before = await state(page);
  expect(before.endTick).toBe(-1);
  expect(before.review).toBe(0);
  // the reference shift never comes across the Hair (Last Call does not point to it), so the card is four stars
  const hairOut = before.finds[HAIR_INDEX] !== 2;
  expect(hairOut).toBe(true);

  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  const rung = await state(page);
  expect(rung.endTick).toBeGreaterThan(0);
  expect(rung.ending).toBeGreaterThan(0);
  expect(rung.review).toBe(hairOut ? 4 : 5);
  // the call to ring the bell is done with
  await expect(page.locator('.hint.show')).toHaveCount(0);

  // the mechanics stay: a few steps and a change of tool while the hand comes down
  await hold(page, 'KeyS', 0.6);
  await hold(page, 'Digit2', 0.1);
  const moving = await state(page);
  expect(moving.player.dist).toBeGreaterThan(rung.player.dist + 0.5);
  expect(moving.tool).toBe(1);
  await hold(page, 'Digit1', 0.1);

  // the hand comes down to the rim, holds it while the plate is up, and goes
  await until(page, ENDING_SHOW.reachIn + 0.8);
  let d = await drawn(page);
  expect(d.endHand).toBe(1);
  expect(d.endAway).toBeGreaterThan(0);
  expect(d.endAway).toBeLessThan(1);
  expect(d.endLift).toBe(0);
  await until(page, (ENDING_SHOW.up + ENDING_SHOW.lower) / 2);
  d = await drawn(page);
  expect(d.endHand).toBe(1);
  expect(d.endAway).toBe(0);
  expect(d.endLift).toBeCloseTo(1, 6);
  // not one sprinkle comes back while the plate is up
  expect((await state(page)).remaining).toBe(0);
  await until(page, ENDING_SHOW.ticket + 0.2);
  d = await drawn(page);
  expect(d.endLift).toBe(0);
  expect(d.endAway).toBeGreaterThan(0);

  // the last ticket, on the heads-up display's rail
  const last = page.locator('.hud-rail .check-last');
  await expect(last).toHaveCount(1);
  await expect(last.locator('.check-table')).toContainText(t('ticket.order.table'));
  await expect(last.locator('.check-quote')).toHaveText(t('ticket.last.line'));
  expect((await state(page)).lastTicket).toBe(true);

  await until(page, ENDING_SHOW.gone + 0.1);
  expect((await drawn(page)).endHand).toBe(0);
  expect((await state(page)).screen).toBeNull();

  // the receipt comes up by itself
  await until(page, ENDING_SHOW.receipt + 0.2);
  expect((await state(page)).screen).toBe('ending');
  const paper = page.locator('.ending-paper');
  await expect(page.locator('#ending-title')).toHaveText(t('receipt.title'));
  await expect(paper).toContainText(t('receipt.stamp'));
  await expect(paper.locator('.receipt-row', { hasText: t('receipt.removed') }).locator('.receipt-value')).toHaveText(TOTAL_SPRINKLES.toLocaleString('en-US'));
  await expect(paper.locator('.receipt-star:not(.off)')).toHaveCount(hairOut ? 4 : 5);
  await expect(paper).toContainText(t('credits.maker'));
  await expect(paper.locator('.receipt-graph-line')).toHaveCount(1);

  // the credits roll after a moment, at their own pace, until the player takes the paper
  expect(await paperTop(page)).toBe(0);
  await tick(page, ROLL_WAIT + 2);
  const rolled = await paperTop(page);
  expect(rolled).toBeGreaterThan(ROLL_SPEED * 1.5);
  expect(rolled).toBeLessThan(ROLL_SPEED * 2.5);
  const box = (await paper.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 120);
  await tick(page, 0.2);
  // the wheel's own scroll may ease in over a few real frames
  await page.waitForTimeout(400);
  const held = await paperTop(page);
  expect(held).toBeGreaterThan(rolled);
  await tick(page, 2);
  expect(await paperTop(page)).toBe(held);

  // one press of Escape puts it away, and the shift goes on
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBeNull();
  await tick(page, 3);
  expect((await state(page)).screen).toBeNull();

  // the Time Clock prints it again
  await page.evaluate(() => window.__hts!.screen('clock'));
  await tick(page, 0.1);
  const reprint = page.locator('.menu-link[data-key="clock.reprint"]');
  await expect(reprint).toBeVisible();
  await reprint.click();
  await tick(page, 0.1);
  expect((await state(page)).screen).toBe('ending');
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBeNull();

  // in Turkish, the last ticket and the receipt
  await page.evaluate(() => window.__hts!.locale('tr'));
  await tick(page, 0.1);
  await expect(last.locator('.check-quote')).toHaveText(tIn('tr', 'ticket.last.line'));
  await page.evaluate(() => window.__hts!.locale('en'));
  await tick(page, 0.1);

  // the Hair, found after the ending: the review is amended to five stars, said once
  {
    await page.evaluate(
      ([k, rm, rt]) => {
        const h = window.__hts!;
        if (!h.findsView(k).lies) h.uncoverFind(k);
        const [u, v] = h.findsView(k).lies!;
        h.teleport(u + 1 / (rm + rt * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.2, 10);
      },
      [HAIR_INDEX, R_MAJOR, R_TUBE] as const,
    );
    await expect(page.locator('.hud-prompt')).toContainText(t('hud.find', { key: '' }).trim());
    await page.keyboard.press('KeyE');
    await tick(page, 0.5);
    const amended = await state(page);
    expect(amended.finds[HAIR_INDEX]).toBe(2);
    expect(amended.review).toBe(5);
    // the find's own card and hints come first; the amended review is said among them
    let said = false;
    for (let i = 0; i < 40 && !said; i++) {
      said = (await page.locator('.hint.show').textContent())?.includes(t('hud.reviewAmended')) ?? false;
      if (!said) await tick(page, 0.5);
    }
    expect(said).toBe(true);
    await page.evaluate(() => window.__hts!.screen('ending'));
    await tick(page, 0.1);
    await expect(paper.locator('.receipt-star:not(.off)')).toHaveCount(5);
    await expect(paper).toContainText(t('receipt.review.5'));
  }
});

test('the ending with reduced motion: the hand still comes and goes, the plate stays down, and the credits do not roll', async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page, `${LAST_ONE}
    h.settings({ reducedMotion: true });`);
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).endTick).toBeGreaterThan(0);
  let handSeen = false;
  for (let s = 0.5; s <= ENDING_SHOW.gone; s += 0.5) {
    await until(page, s);
    const d = await drawn(page);
    expect(d.endLift).toBe(0);
    if (d.endHand === 1) handSeen = true;
  }
  expect(handSeen).toBe(true);
  await until(page, ENDING_SHOW.receipt + 0.2);
  expect((await state(page)).screen).toBe('ending');
  await tick(page, ROLL_WAIT + 3);
  expect(await paperTop(page)).toBe(0);
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBeNull();
});
