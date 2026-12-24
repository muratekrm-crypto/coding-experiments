// The ending with real input (docs/SPEC.md, "The ending"; M5). With the last
// sprinkle plucked and the bell called, Interact at the bell ends the shift:
// the giant hand comes down to the rim, the plate goes up and is set down
// again, the hand goes, a new ticket prints (TABLE 7, "Actually... could I get
// sprinkles on that?"), and the receipt comes up with the credits rolling over
// it. All of it plays with the mechanics intact: the player walks and changes
// tools meanwhile. For whoever still looks down at the bell the hand holds off
// until they look up, and the hint line says to (D554). One press of Escape puts
// the receipt away; the Time Clock prints it again. The Hair found after the ending amends the review to five
// stars and earns its plaque: the shift carries on after the bell. So do the
// orders for a find: they hang on under the last ticket and can be filled
// (D532). With reduced motion the plate stays down and the credits do not roll.
// The hooks stage the reference shift's last minutes and positions and read
// the results; every action that belongs to the ending is a real key or click.

import type { Page } from '@playwright/test';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { HAIR_INDEX } from '../../src/content/finds.ts';
import { AFTER_BELL_SECS } from '../../src/content/tickets.ts';
import { tIn } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { ROLL_SPEED, ROLL_WAIT } from '../../src/ui/ending.ts';
import { expect, test, turnWheel } from './fixtures.ts';
import { ALL_CERTS, LAST_ONE, PLUCK, RAIL_AS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the state and the renderer's own counts.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  overlay: string;
  screen: string | null;
  tool: number;
  remaining: number;
  endTick: number;
  ending: number;
  lastTicket: boolean;
  review: number;
  finds: number[];
  ach: string[];
  player: { u: number; v: number; dist: number };
}
interface Drawn {
  hand: number;
  endHand: number;
  endAway: number;
  endLift: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const drawn = (page: Page): Promise<Drawn> => page.evaluate(() => window.__hts!.render() as unknown as Drawn);
/**
 * Frames of a tenth of a second (the clock is frozen), one drawn in ten and the last of each call always
 * (D436): a software-drawn frame of a late shift costs most of a second here, and what the tests read is
 * not eased by drawn time (the hand and the plate are drawn from the ending's own clock; the heads-up
 * display, the receipt and its credits run every frame, drawn or not).
 */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10, { drawEvery: 10 }), secs);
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

test('while the ending plays nothing is offered to be put down, and Interact puts nothing down; on the clean donut it is offered again (M7-19)', async ({ page }) => {
  test.setTimeout(240_000);
  await begin(page, LAST_ONE);
  const flag = t('hud.place.ready.flag', { key: '' }).trim();
  const prompt = page.locator('.hud-prompt.show');
  const said = (): Promise<string[]> => page.evaluate(() => [...document.querySelectorAll('.hud-prompt.show, .hint.show')].map((e) => e.textContent ?? ''));
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).ending).toBeGreaterThan(0);
  // at the bell the Supply Locker is in reach: its prompt does not stand under the show either (its key still opens it)
  expect(await said(), 'at the bell').toEqual([]);

  // off the Pass, where nothing else is in reach of Interact: the player walks away from the bell backwards
  const look = (pitch: number): Promise<void> => page.evaluate((p) => window.__hts!.look(Math.PI / 2, p), pitch);
  await page.evaluate((v) => window.__hts!.teleport(0.05, v), 6 / R_TUBE);
  await look(-0.45);
  // with the eyes on the glaze the hand holds off, and the hint line says where to look (D554): that is all it says, and
  // Interact puts nothing down here either
  await until(page, ENDING_SHOW.reachIn);
  await tick(page, 3);
  expect((await state(page)).ending, 'the ending holds off').toBe(ENDING_SHOW.reachIn);
  expect((await drawn(page)).endHand).toBe(0);
  expect((await drawn(page)).hand, 'the tool is still in the hand').toBe(1);
  expect(await said(), 'the hand holds off').toEqual([t('hud.lookUp')]);
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect(await said(), 'the hand holds off, Interact pressed').toEqual([t('hud.lookUp')]);
  await page.evaluate(() => window.__hts!.locale('tr'));
  await tick(page, 0.1);
  expect(await said(), 'the hand holds off, in Turkish').toEqual([tIn('tr', 'hud.lookUp')]);
  await page.evaluate(() => window.__hts!.locale('en'));
  // looked up: the line is gone and the hand comes, and it goes on when they look down again
  await look(0);
  await tick(page, 0.2);
  expect(await said(), 'the player looks up').toEqual([]);
  expect((await state(page)).ending).toBeGreaterThan(ENDING_SHOW.reachIn);
  expect((await drawn(page)).endHand).toBe(1);
  await look(-0.45);
  for (const at of [ENDING_SHOW.reachIn + 0.5, ENDING_SHOW.up, ENDING_SHOW.receipt - 0.3]) {
    await until(page, at);
    expect(await said(), `${at} s after the bell`).toEqual([]);
    // and the key does nothing: no ghost of a flag comes to hand
    await page.keyboard.press('KeyE');
    await tick(page, 0.1);
    expect(await said(), `${at} s after the bell, Interact pressed`).toEqual([]);
    // while the giant's hand has the plate, the tool is out of its way, and so is what the display has nothing left to say
    // with (M7-24); the tool is back the moment the player reaches for one, and stays
    if (at === ENDING_SHOW.up) {
      await tick(page, 0.3);
      expect((await drawn(page)).hand).toBe(0);
      for (const what of ['.hud-compass', '.hud-panel']) await expect(page.locator(what)).toHaveCSS('opacity', '0');
      await expect(page.locator('.hud-counter')).toBeVisible();
      await hold(page, 'Digit2', 0.1);
      expect((await drawn(page)).hand).toBe(1);
      await hold(page, 'Digit1', 0.1);
      expect((await drawn(page)).hand).toBe(1);
    }
  }

  // the receipt put away, the clean donut is the player's, and so is the flag
  await until(page, ENDING_SHOW.receipt + 0.3);
  expect((await state(page)).screen).toBe('ending');
  await page.keyboard.press('Escape');
  await tick(page, 0.2);
  await expect(page.locator('.hud')).not.toHaveClass(/ending-on/);
  await expect(prompt).toContainText(flag);
  if ((await state(page)).context !== 'play') await page.click('.overlay');
  await tick(page, 0.1);
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  await expect(prompt).not.toContainText(flag);
  await expect(prompt).toContainText(t('hud.place.flag', { use: '\u0001', back: '\u0001' }).split('\u0001')[0].trim());
});

test('the ending: the bell rung, the hand takes the plate, the last ticket, the receipt with the credits rolling; Escape, the Time Clock, the Hair after', async ({ page }) => {
  test.setTimeout(240_000);
  // the Hair still out there, whatever the reference player came across: the card is four stars
  await begin(page, `${LAST_ONE}
    h.layBack(${HAIR_INDEX});`);

  // at the bell, Interact says what it will do; the call to ring it is up from before
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.bellEnd', { key: '' }).trim());
  await expect(page.locator('.hint.show')).toHaveText(t('hud.ringBell'));
  const before = await state(page);
  expect(before.endTick).toBe(-1);
  expect(before.review).toBe(0);
  expect(before.finds[HAIR_INDEX]).toBe(1);

  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  const rung = await state(page);
  expect(rung.endTick).toBeGreaterThan(0);
  expect(rung.ending).toBeGreaterThan(0);
  expect(rung.review).toBe(4);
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
  await expect(paper.locator('.receipt-star:not(.off)')).toHaveCount(4);
  await expect(paper).toContainText(t('credits.maker'));
  await expect(paper.locator('.receipt-graph-line')).toHaveCount(1);

  // the credits roll after a moment, at their own pace, until the player takes the paper
  expect(await paperTop(page)).toBe(0);
  await tick(page, ROLL_WAIT + 2);
  const rolled = await paperTop(page);
  expect(rolled).toBeGreaterThan(ROLL_SPEED * 1.5);
  expect(rolled).toBeLessThan(ROLL_SPEED * 2.5);
  await turnWheel(page, paper, 120);
  await tick(page, 0.2);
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
  // closed by Escape: the world runs on behind the click-to-resume prompt, and a click gets back to work
  expect((await state(page)).overlay).toBe('prompt');
  await page.click('.overlay');
  await tick(page, 0.1);
  expect((await state(page)).context).toBe('play');

  // in Turkish, the last ticket and the receipt
  await page.evaluate(() => window.__hts!.locale('tr'));
  await tick(page, 0.1);
  await expect(last.locator('.check-quote')).toHaveText(tIn('tr', 'ticket.last.line'));
  await page.evaluate(() => window.__hts!.locale('en'));
  await tick(page, 0.1);

  // the Hair, found after the ending: the review is amended to five stars, said once, and its plaque goes up
  // on the shift that carries on
  {
    expect((await state(page)).ach).not.toContain('theHair');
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
    expect(amended.ach).toContain('theHair');
    // the find's own card and hints come first; the amended review is said among them, and the plaque's card
    // comes up in its turn
    let said = false;
    let plaque = false;
    for (let i = 0; i < 40 && !(said && plaque); i++) {
      said ||= (await page.locator('.hint.show').textContent())?.includes(t('hud.reviewAmended')) ?? false;
      plaque ||= await page.evaluate(
        (name) => document.querySelector('.plaque-card.show .plaque-title')?.textContent === name,
        t('ach.theHair.name'),
      );
      if (!(said && plaque)) await tick(page, 0.5);
    }
    expect(said).toBe(true);
    expect(plaque).toBe(true);
    await page.evaluate(() => window.__hts!.screen('ending'));
    await tick(page, 0.1);
    await expect(paper.locator('.receipt-star:not(.off)')).toHaveCount(5);
    await expect(paper).toContainText(t('receipt.review.5'));
  }
});

test('orders for a find outlast the bell: one hangs on under the last ticket and a find fills it, the one in the deck prints after the show, and then the tickets screen says there are no more', async ({ page }) => {
  test.setTimeout(240_000);
  interface Rail {
    rail: string[];
    filled: number;
  }
  const rail = (): Promise<Rail> => page.evaluate(() => window.__hts!.state() as unknown as Rail);
  // a shift with its two orders for a find still open: one on the rail beside an order for plucks, one in the deck
  await begin(
    page,
    `h.freeze(true);
    ${own([ALL_CERTS, ['fork.unlock', 1], ['fork.needle', 1]])}
    ${RAIL_AS}
    railAs(['find4', 'hand1k']);
    clearTo(${(TOTAL_SPRINKLES - 1) / TOTAL_SPRINKLES});
    h.advance(1, 10);
    if (h.state().remaining !== 1) throw new Error('not one left: ' + h.state().remaining);`,
  );
  const checks = page.locator('.hud-rail .check:not(.leaving)');
  expect((await rail()).rail.slice(0, 2)).toEqual(['find4', 'hand1k']);
  await page.keyboard.press('KeyE');
  await tick(page, 0.5);
  expect((await rail()).rail).toEqual(['find4']);
  await expect(checks).toHaveCount(1);
  await until(page, ENDING_SHOW.ticket + 0.5);
  await expect(checks).toHaveCount(2);
  await expect(checks.first().locator('.check-quote')).toHaveText(t('ticket.last.line'));
  await expect(checks.last().locator('.check-order')).toHaveText(t('ticket.find4.order'));
  await until(page, ENDING_SHOW.receipt + 0.3);
  expect((await state(page)).screen).toBe('ending');
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  if ((await state(page)).context !== 'play') await page.click('.overlay');
  await tick(page, 0.1);

  // a find picked up fills the order, with its real key
  const pickUp = async (k: number): Promise<void> => {
    await page.evaluate(
      ([i, rm, rt]) => {
        const h = window.__hts!;
        const [u, v] = h.findsView(i).lies!;
        h.teleport(u + 1 / (rm + rt * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.2, 10);
      },
      [k, R_MAJOR, R_TUBE] as const,
    );
    await page.keyboard.press('KeyE');
    await tick(page, 0.3);
    expect((await state(page)).finds[k]).toBe(2);
  };
  const { filled } = await rail();
  await pickUp(0);
  expect(await rail()).toMatchObject({ rail: [], filled: filled + 1 });
  // the other prints once the show is well over
  await until(page, AFTER_BELL_SECS + 1.5);
  expect((await rail()).rail).toEqual(['find3']);
  await pickUp(1);
  expect(await rail()).toMatchObject({ rail: [], filled: filled + 2 });
  await tick(page, 2);
  await expect(checks).toHaveCount(1);
  await page.evaluate(() => window.__hts!.screen('tickets'));
  await tick(page, 0.1);
  await expect(page.locator('.tickets-empty')).toHaveText(t('tickets.emptyDone'));
  await page.evaluate(() => window.__hts!.locale('tr'));
  await tick(page, 0.1);
  await expect(page.locator('.tickets-empty')).toHaveText(tIn('tr', 'tickets.emptyDone'));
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
