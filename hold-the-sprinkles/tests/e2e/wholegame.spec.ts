// The whole game (docs/SPEC.md, "Verification", layer 6; VER-034). A full first shift on the house seed
// is played to the ending on the live game in the page: the reference player's hands (tools/balance/bot.ts)
// give every tick its input and send their commands through the rules' command interface, and the game
// runs as it always does, with time advanced frame by frame (window.__hts.drive): the ticks owed each
// frame, the hold for a milestone and the slow-down for a find, every event to the renderer, the sound,
// the heads-up display, the ending and the saves. The picture is drawn once a game minute until the end
// comes near, and every frame from there: a software-drawn frame of a late shift costs most of a second
// here. Then the checks the brief lists: the last sprinkle, the bell, the ending, the credits, the
// continued save and a Second Helping start.
//
// The same shift played headless in Node, as the balance runs play it, rings the bell on the same tick
// with the same state: over a whole shift nothing in the game's own loop changes the rules' state. D191.

import type { Page } from '@playwright/test';
import { SILENCE_SECONDS } from '../../src/app/finale.ts';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { tIn } from '../../src/i18n/index.ts';
import { hashState } from '../../src/sim/digest.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { createSim, generateWorld, refreshDerived, step } from '../../src/sim/index.ts';
import { MODE_FIRST, MODE_SECONDS } from '../../src/sim/modes.ts';
import { SRC_TWEEZERS, TICK_HZ } from '../../src/sim/state.ts';
import type { DriveResult } from '../../src/testhooks/index.ts';
import { ROLL_SPEED, ROLL_WAIT } from '../../src/ui/ending.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it plays by the rules and reads the state and the page.
test.use({ paint: 'looked at' });

interface State {
  tick: number;
  seed: number;
  context: string;
  /** The card over the world: 'start' (clock in), 'prompt', 'resume' (the break card) or 'none'. */
  overlay: string;
  screen: string | null;
  remaining: number;
  removed: number;
  removedBy: number[];
  money: number;
  earned: number;
  lastCall: number;
  lastOne: number;
  endTick: number;
  hush: number;
  bellDue: boolean;
  ending: number;
  lastTicket: boolean;
  mode: number;
  ach: string[];
  achKept: string[];
  perks: string[];
  levels: Record<string, number>;
  player: { dist: number };
}
interface Drawn {
  endHand: number;
  endAway: number;
  endLift: number;
}

/** The donut a Second Helping is laid on here (the test build reads it from the address). */
const SEED2 = 0x5eed_0003;
/** The longest the shift may take to come down to one sprinkle, game seconds (the brief's casual player takes about six hours). */
const SHIFT_CAP = 6 * 3600;

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const drawn = (page: Page): Promise<Drawn> => page.evaluate(() => window.__hts!.render() as unknown as Drawn);
/** Frames of a tenth of a second with the player's own controls (idle unless a key is held). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
/** Play on with the reference player's hands. */
const drive = (page: Page, secs: number, opts: Parameters<NonNullable<Window['__hts']>['drive']>[1]): Promise<DriveResult> =>
  page.evaluate(([secs, opts]) => window.__hts!.drive(secs, opts), [secs, opts] as const);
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
const t = (key: Parameters<typeof tIn>[1], params?: Parameters<typeof tIn>[2]): string => tIn('en', key, params);
const dialog = (page: Page) => page.locator('.dialog:not(.hidden)');
const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
/** Waits that would otherwise wait for as long as the test may run. */
const WAIT = { timeout: 60_000 };
/** The heads-up rate panel's crew rows as drawn: who, sprinkles a second, dollars a minute and the trend's class. */
const crewPanel = (page: Page): Promise<string[]> =>
  page.locator('.hud-panel .panel-row:not([data-who="you"])').evaluateAll((rows) =>
    rows.map((r) => {
      const q = (sel: string): Element => r.querySelector(sel)!;
      return `${(r as HTMLElement).dataset.who} ${q('.panel-rate').textContent} ${q('.panel-money').textContent} ${q('.panel-trend').className}`;
    }),
  );
/** From the end on the crew have stopped, and the panel counts only since then (D197): every crew row reads nothing, with no arrow. */
function expectStopped(rows: string[] | null, when: string): void {
  expect(rows?.length ?? 0, `crew rows on the panel ${when}`).toBeGreaterThan(0);
  for (const row of rows!) expect(row, when).toMatch(/^\w+ 0\.0\/s \$0\.00\/min panel-trend trend-flat$/);
}

/**
 * The reference player's shift played headless, as the balance runs play it (tools/balance/sim-run.ts),
 * to just after the bell was rung: the tick it rang, the tick one sprinkle was left, and the state's hash
 * at that moment (taken where the drive hook takes it).
 */
function headlessToBell(seed: number): { endTick: number; lastOne: number; hash: string } {
  const sim = createSim({ seed, world: generateWorld(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, seed);
  const s = sim.s;
  for (;;) {
    const input = bot.tick();
    if (s.endTick >= 0) return { endTick: s.endTick, lastOne: s.lastOne, hash: hashState(s) };
    if (s.tick > SHIFT_CAP * TICK_HZ) throw new Error('the headless shift did not ring the bell');
    step(sim, input);
    settleTick(sim, bot);
  }
}

test('the whole game: a full shift played to the ending on the live game, then the last sprinkle, the bell, the ending, the credits, the continued save and a Second Helping start', async ({ page }) => {
  test.setTimeout(40 * 60_000);
  const t0 = Date.now();
  // where the test is, with the minutes it has taken so far (a whole shift takes a while)
  const progress = (what: string): void => console.log(`whole game, ${((Date.now() - t0) / 60_000).toFixed(1)} min: ${what}`);
  const ref = headlessToBell(HOUSE_SEED);
  progress(`the headless shift rang the bell at tick ${ref.endTick}`);

  await page.goto(`./?test=1&fresh&preset=test&seed2=${SEED2}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  // the clock is frozen and the shift begun again at its first tick: the world runs behind the card that
  // waits for the first click, so a few ticks may already have gone by with nobody at the controls
  await page.evaluate((seed) => {
    const h = window.__hts!;
    h.freeze(true);
    h.newGame(seed);
  }, HOUSE_SEED);
  await page.click('.overlay', WAIT);
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect((await state(page)).tick).toBe(0);
  progress('clocked in at tick 0');

  // The shift, five game minutes at a time, down to the protected sprinkle: saved as it goes, with no
  // trouble, and Last Call on the way.
  let r: DriveResult | null = null;
  for (let i = 0; i * 300 < SHIFT_CAP; i++) {
    r = await drive(page, 300, { drawEvery: 240, until: 'lastOne' });
    const saving = await page.evaluate(() => window.__hts!.saving());
    expect(saving?.trouble ?? null).toBeNull();
    if (i % 6 === 5 || r.lastOne >= 0) progress(`tick ${r.tick}, ${r.remaining} left`);
    if (r.lastOne >= 0) break;
  }
  expect(r!.lastOne).toBe(ref.lastOne);
  const saving = await page.evaluate(() => window.__hts!.saving());
  expect(saving!.saves).toBeGreaterThan(5);
  let s = await state(page);
  expect(s.remaining).toBe(1);
  expect(s.lastCall).toBeGreaterThanOrEqual(0);
  expect(s.lastCall).toBeLessThan(s.lastOne);
  expect(s.ach).toContain('lastCall');

  // The last sprinkle: the counter reads 1 and the call home goes up, the crew stopped on the rate panel;
  // then the pluck, every frame drawn.
  let banner = false;
  let one = false;
  let stopped: string[] | null = null;
  for (let i = 0; i < 120 && s.remaining > 0; i++) {
    await drive(page, 0.5, { fps: 10, until: 'cleared' });
    s = await state(page);
    if (s.remaining === 1) {
      one ||= (await page.locator('.hud-counter .sr-only').textContent()) === '1';
      banner ||= await page.evaluate(() => {
        const b = document.querySelector<HTMLElement>('.hud-banner')!;
        return b.classList.contains('show') && b.dataset.kind === 'lastOne';
      });
      stopped ??= await crewPanel(page);
    }
  }
  progress(`the last one plucked at tick ${s.tick}`);
  expect(one).toBe(true);
  expect(banner).toBe(true);
  expectStopped(stopped, 'with one left');
  expect(s.remaining).toBe(0);
  const plucked = s.tick;
  // every one of them removed, each one counted once, the last by hand
  expect(s.removed).toBe(TOTAL_SPRINKLES);
  expect(sum(s.removedBy)).toBe(TOTAL_SPRINKLES);
  expect(s.removedBy[SRC_TWEEZERS]).toBeGreaterThan(0);
  await expect(page.locator('.hud-counter .sr-only')).toHaveText('0');
  // ...and everything falls silent
  expect(s.hush).toBeGreaterThan(0);
  expect(s.bellDue).toBe(false);
  expect(s.endTick).toBe(-1);

  // The bell: it calls by itself once the silence is over, and the reference player rings it.
  let called = false;
  for (let i = 0; i < 120 && s.endTick < 0; i++) {
    r = await drive(page, 0.2, { fps: 10 });
    s = await state(page);
    if (s.endTick < 0 && s.bellDue) called = true;
  }
  progress(`the bell rung at tick ${s.endTick}`);
  expect(called).toBe(true);
  expect(s.endTick).toBeGreaterThan(0);
  expect((s.endTick - plucked) / TICK_HZ).toBeGreaterThanOrEqual(SILENCE_SECONDS - 0.1);
  expect(s.ach).toContain('bell');
  // the same tick and the same state as the shift played headless
  expect(r!.endTick).toBe(ref.endTick);
  expect(r!.bellHash).toBe(ref.hash);
  // the shift's time is the best of its kind on this device (D181)
  const best = await page.evaluate(() => localStorage.getItem('hts.best.v1'));
  expect(JSON.parse(best!)[MODE_FIRST]).toBe(s.endTick);

  // The ending: the hand comes down to the rim, the plate goes up and is set down, the last ticket prints,
  // the hand goes, and the receipt comes up by itself. (The player looks up from the bell: the hand holds off until then, D554.)
  await page.evaluate(() => window.__hts!.look(-Math.PI / 2, 0));
  await until(page, ENDING_SHOW.reachIn + 0.8);
  let d = await drawn(page);
  expect(d.endHand).toBe(1);
  expect(d.endAway).toBeGreaterThan(0);
  await until(page, (ENDING_SHOW.up + ENDING_SHOW.lower) / 2);
  d = await drawn(page);
  expect(d.endLift).toBeCloseTo(1, 6);
  expect((await state(page)).remaining).toBe(0);
  expectStopped(await crewPanel(page), 'with the plate held up after the bell');
  await until(page, ENDING_SHOW.ticket + 0.2);
  const last = page.locator('.hud-rail .check-last');
  await expect(last).toHaveCount(1);
  await expect(last.locator('.check-table')).toContainText(t('ticket.order.table'));
  await expect(last.locator('.check-quote')).toHaveText(t('ticket.last.line'));
  expect((await state(page)).lastTicket).toBe(true);
  await until(page, ENDING_SHOW.gone + 0.1);
  expect((await drawn(page)).endHand).toBe(0);
  await until(page, ENDING_SHOW.receipt + 0.2);
  expect((await state(page)).screen).toBe('ending');
  progress('the receipt is up');

  // The credits, over the receipt: the whole count removed, the maker, and the roll after a moment.
  const paper = page.locator('.ending-paper');
  await expect(page.locator('#ending-title')).toHaveText(t('receipt.title'));
  await expect(paper.locator('.receipt-row', { hasText: t('receipt.removed') }).locator('.receipt-value')).toHaveText(TOTAL_SPRINKLES.toLocaleString('en-US'));
  await expect(paper.locator('.receipt-row', { hasText: t('receipt.shift') })).toHaveCount(1);
  await expect(paper).toContainText(t('receipt.bestMine'));
  await expect(paper).toContainText(t('credits.maker'));
  expect(await paperTop(page)).toBe(0);
  await tick(page, ROLL_WAIT + 2);
  expect(await paperTop(page)).toBeGreaterThan(ROLL_SPEED * 1.5);

  // One press of Escape puts it away, and the shift goes on after the bell behind the click-to-resume
  // prompt; a click on it, and the player turns round (the counter of the Pass stands before them) and walks off.
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBeNull();
  expect((await state(page)).overlay).toBe('prompt');
  await page.click('.overlay');
  await tick(page, 0.1);
  expect((await state(page)).context).toBe('play');
  await page.evaluate(() => window.__hts!.look(Math.PI / 2, 0));
  const before = (await state(page)).player.dist;
  await hold(page, 'KeyW', 0.6);
  expect((await state(page)).player.dist).toBeGreaterThan(before + 0.5);

  // The continued save: saved, the page loaded again, and the finished shift opened from its time card
  // exactly as it was saved, with nothing of the ending staged again.
  const rung = await state(page);
  progress('saving, and loading the page again');
  expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
  const saved = await page.evaluate(() => ({ tick: window.__hts!.state().tick as number, hash: window.__hts!.hash() }));
  await page.goto(`./?test=1&preset=test&seed2=${SEED2}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title', null, WAIT);
  const card1 = page.locator('.timecard[data-slot="1"]');
  await expect(card1.locator('.tc-line.finished')).toHaveCount(1);
  await expect(card1.locator('button[data-action="seconds"]')).toHaveText(t('card.seconds'));
  await page.evaluate(() => window.__hts!.freeze(true));
  await card1.locator('button[data-action="play"]').click(WAIT);
  await page.waitForFunction(() => window.__hts!.mode() === 'play', null, WAIT);
  progress('the finished shift opened from its time card');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
  const begun = await page.evaluate(() => window.__hts!.begun());
  expect(begun).toMatchObject({ tick: saved.tick, hash: saved.hash, fromBackup: false });
  s = await state(page);
  expect([s.remaining, s.endTick, s.mode]).toEqual([0, rung.endTick, MODE_FIRST]);
  expect(s.ach).toEqual(rung.ach);
  if ((await state(page)).overlay !== 'none') await page.click('.overlay', WAIT);
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await page.evaluate((secs) => window.__hts!.advance(secs, 4), ENDING_SHOW.receipt + 2);
  expect((await state(page)).screen).toBeNull();
  expect((await drawn(page)).endHand).toBe(0);
  const there = (await state(page)).player.dist;
  await hold(page, 'KeyW', 0.6);
  expect((await state(page)).player.dist).toBeGreaterThan(there + 0.5);

  // A Second Helping from the reprinted receipt: a new donut in the next slot, the plaques and the house
  // rules brought along; and it starts, the reference player at work on it.
  await page.evaluate(() => window.__hts!.screen('clock'));
  await tick(page, 0.1);
  await page.locator('.menu-link[data-key="clock.reprint"]').click(WAIT);
  await tick(page, 0.1);
  expect((await state(page)).screen).toBe('ending');
  await page.locator('.ending-seconds').click(WAIT);
  await expect(dialog(page)).toContainText(t('dlg.seconds'));
  await page.click('.dialog-btn[data-answer="donut"]', WAIT);
  await page.click('.dialog-btn[data-answer="seconds"]', WAIT);
  await page.waitForFunction(() => window.__hts!.mode() === 'play', null, WAIT);
  progress('a Second Helping begun');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  s = await state(page);
  expect(s.mode).toBe(MODE_SECONDS);
  expect(s.seed).toBe(SEED2);
  expect([s.removed, s.money, s.endTick]).toEqual([0, 0, -1]);
  expect(s.levels).toEqual({});
  expect([...s.achKept].sort()).toEqual([...rung.ach].sort());
  expect(s.perks).toEqual(rung.perks);
  if ((await state(page)).overlay !== 'none') await page.click('.overlay', WAIT);
  const start = await drive(page, 120, { drawEvery: 240 });
  expect(start.endTick).toBe(-1);
  s = await state(page);
  expect(s.removed).toBeGreaterThan(0);
  expect(s.earned).toBeGreaterThan(0);
});
