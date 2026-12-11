// Away progress in the page (docs/SPEC.md, "Time away"; M3). The wall clock
// is the browser's fake clock, moved on between leaving and coming back: a
// shift continued twenty minutes after its last save, and a page hidden for
// ten minutes, are both credited to the crew, and only to them; the shift
// clock moves on by the time credited, and the receipt prints what each crew
// did. The rules' side (the cap, the crew running out of work, a clock that
// went backwards) is tested in tests/rules/away.test.ts.

import type { Page } from '@playwright/test';
import { applyCommand, geom, hashState, postIdle, spotRefusal, tilesInRange } from '../../src/sim/index.ts';
import { SRC_ANTS, SRC_BOTS, SRC_POSTS, isPlayerSource } from '../../src/sim/state.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { expect, test } from './fixtures.ts';

interface State {
  tick: number;
  removed: number;
  removedBy: number[];
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const openScreen = (page: Page): Promise<string | null> => page.evaluate(() => window.__hts!.openScreen());

// A headless page cannot be hidden for real (another tab), so the document says
// it is, and the browser's event is sent as it would be.

/** The page is hidden now; returns the wall-clock time it was hidden. */
const hide = (page: Page): Promise<number> =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    return Date.now();
  });

/** The page is shown again `ms` after it was hidden at `at`. */
async function show(page: Page, at: number, ms: number): Promise<void> {
  await page.clock.setSystemTime(at + ms);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

interface Staging {
  /** The fixture's state hash: the page must have built the same shift. */
  hash: string;
  /** Map moves for the posts that have cleared their circles, each to where its circle holds the most work. */
  moves: { index: number; u: number; v: number }[];
}

let staging: Staging | null = null;

/**
 * Two hours into the reference shift the ants and busbots are at work, but its
 * suction post has just cleared its circle (the reference player moves it on
 * the map a minute later). So the shift is left the way a player who wants
 * every crew at work would leave it: the post moved on the map first, to the
 * spot where its circle holds the most work. The spot is found here in Node
 * on the same fixture, which the page builds to the same hash.
 */
function stage(): Staging {
  if (staging) return staging;
  const { sim } = buildFixture('2h');
  const s = sim.s;
  const hash = hashState(s);
  const work = (u: number, v: number): number => {
    let n = 0;
    for (const t of tilesInRange(u, v, sim.d.postRadius)) if (s.tileDone[t] === 0 && s.zoneCert[sim.world.tileZone[t]] === 1) n += s.tileRem[t];
    return n;
  };
  const moves: Staging['moves'] = [];
  for (let i = 0; i < s.inlets.length; i++) {
    if (s.inlets[i].kind !== 2 || !postIdle(sim, i)) continue;
    let best = { u: 0, v: 0, n: 0 };
    for (let t = 0; t < s.tileRem.length; t++) {
      const u = geom.tileCenterU(t);
      const v = geom.tileCenterV(t);
      if (spotRefusal(sim, 'post', u, v, i) !== null) continue;
      const n = work(u, v);
      if (n > best.n) best = { u, v, n };
    }
    if (!applyCommand(sim, { t: 'move', kind: 'post', index: i, u: best.u, v: best.v })) throw new Error(`post ${i}: no spot to move it to`);
    moves.push({ index: i, u: best.u, v: best.v });
  }
  staging = { hash, moves };
  return staging;
}

/**
 * The fixture in the page, its idle posts moved, and its state once the
 * Glazier the reference player was riding has rolled to a stop (it coasts a
 * moment with no one at the controls: the player's own work, not the crew's).
 */
const leaveReady = (page: Page, st: Staging): Promise<State> =>
  page.evaluate((st) => {
    const h = window.__hts!;
    if (h.fixture('2h').hash !== st.hash) throw new Error('the page built another shift than Node did');
    for (const m of st.moves) {
      if (!h.command({ t: 'move', kind: 'post', index: m.index, u: m.u, v: m.v })) throw new Error(`post ${m.index} was not moved`);
    }
    h.overlay('none');
    const rideV = (): number => (h.state().player as { rideV: number }).rideV;
    for (let i = 0; i < 20 && rideV() !== 0; i++) h.advance(0.5);
    if (rideV() !== 0) throw new Error('the Glazier did not stop');
    return h.state();
  }, st) as unknown as Promise<State>;

/** A fresh shift two hours in (ants, busbots and posts at work), on screen, and its state. */
async function twoHoursIn(page: Page): Promise<State> {
  const st = stage();
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  return leaveReady(page, st);
}

/** What the player's own tools removed, and what the crew did. */
function split(s: State): { player: number; crew: number[] } {
  let player = 0;
  for (let src = 0; src < s.removedBy.length; src++) if (isPlayerSource(src)) player += s.removedBy[src];
  return { player, crew: [SRC_ANTS, SRC_BOTS, SRC_POSTS].map((k) => s.removedBy[k]) };
}

/** The shift as checked after an absence of `minutes`: crew time on the clock, the crew's work, the receipt. */
async function checkAway(page: Page, before: State, minutes: number): Promise<void> {
  await expect.poll(() => openScreen(page)).toBe('away');
  const after = await state(page);
  // the shift clock moved on by the absence (under the 30-minute cap), plus the moments of play since
  const ticks = after.tick - before.tick;
  expect(ticks).toBeGreaterThanOrEqual(minutes * 3600);
  expect(ticks).toBeLessThan(minutes * 3600 + 3600);
  // every crew type worked meanwhile; the player's own tools did not
  const was = split(before);
  const now = split(after);
  expect(now.player).toBe(was.player);
  for (let k = 0; k < 3; k++) expect(now.crew[k], `crew ${k}`).toBeGreaterThan(was.crew[k]);
  // the counter is honest: everything removed meanwhile is the crew's
  expect(after.removed - before.removed).toBe(now.crew.reduce((a, b) => a + b, 0) - was.crew.reduce((a, b) => a + b, 0));

  // the receipt: how long, how much went on the clock, a row for each crew, the total
  const receipt = page.locator('.screen.away');
  await expect(receipt).toBeVisible();
  await expect(receipt.locator('.receipt-title')).toHaveText('While you were away');
  const rows = receipt.locator('.receipt-row');
  await expect(rows.filter({ hasText: 'Away' }).first()).toContainText(`${minutes}`);
  for (const crew of ['Ants', 'Busbots', 'Suction posts']) await expect(rows.filter({ hasText: crew })).toHaveCount(1);
  await expect(rows.filter({ hasText: 'Total' })).toHaveCount(1);
  // Back to work closes it
  await receipt.getByRole('button', { name: 'Back to work' }).click();
  await expect.poll(() => openScreen(page)).toBeNull();
}

test('a shift continued twenty minutes after its last save: the crew worked meanwhile, and the receipt says what they did', async ({ page }) => {
  // two hours into the reference shift: ants, busbots and posts at work; saved
  await twoHoursIn(page);
  const saved = await page.evaluate(async () => {
    const h = window.__hts!;
    if (!(await h.save())) throw new Error('the save failed');
    return { at: Date.now(), s: h.state() as unknown };
  });
  const before = saved.s as State;
  // the page is closed; twenty minutes later the shift is continued from the title
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.clock.setSystemTime(saved.at + 20 * 60_000);
  await page.click('.title-btn.continue');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await checkAway(page, before, 20);
});

test('a page hidden for ten minutes: the crew worked meanwhile, and the player found the receipt on coming back', async ({ page }) => {
  const before = await twoHoursIn(page);
  // the page is hidden (another tab), ten minutes pass, it is shown again
  await show(page, await hide(page), 10 * 60_000);
  await checkAway(page, before, 10);
});

test('a page hidden and then closed: the time it spent hidden counts as time away too', async ({ page }) => {
  const before = await twoHoursIn(page);
  // hidden: the shift is saved then (once a save already under way is done)
  const at = await hide(page);
  await expect.poll(() => page.evaluate(() => window.__hts!.saving()?.lastSavedAt ?? 0)).toBeGreaterThanOrEqual(at);
  const savedAt = await page.evaluate(() => window.__hts!.saving()!.lastSavedAt);
  // twenty minutes later the hidden page is closed. The browser says so with pagehide; a save
  // begun then may not outlive the page, so the event is sent first with the page kept, and a
  // save it began would have finished within the five seconds given (one takes a second or two).
  await page.clock.setSystemTime(savedAt + 20 * 60_000);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
  await page.waitForTimeout(5000);
  // the shift was not saved again over the save made when it was hidden
  expect(await page.evaluate(() => window.__hts!.saving()!.lastSavedAt)).toBe(savedAt);
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  // five minutes after that the shift is continued: twenty-five minutes away in all
  await page.clock.setSystemTime(savedAt + 25 * 60_000);
  await page.click('.title-btn.continue');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await checkAway(page, before, 25);
});

test('a second absence while the receipt is still up is added to it, and one held to a day reads as at least a day', async ({ page }) => {
  const before = await twoHoursIn(page);
  await show(page, await hide(page), 10 * 60_000);
  await expect.poll(() => openScreen(page)).toBe('away');
  const receipt = page.locator('.screen.away');
  const rows = receipt.locator('.receipt-row');
  await expect(rows.filter({ hasText: 'Away' }).first()).toContainText('10 min');
  // hidden again with the receipt still up, for three days: the page measures a day of it at most
  await show(page, await hide(page), 3 * 24 * 3600_000);
  // still one receipt, now for both absences: ten minutes and at least a day, ten plus thirty minutes credited
  await expect(rows.filter({ hasText: 'Away' }).first()).toContainText('at least 24 h 10 min');
  await expect(rows.filter({ hasText: 'Crew time' })).toContainText('40 min');
  await expect(receipt.locator('.receipt-note').first()).toContainText('at most');
  expect(await openScreen(page)).toBe('away');
  const after = await state(page);
  expect(after.tick - before.tick).toBeGreaterThanOrEqual(40 * 3600);
  expect(after.tick - before.tick).toBeLessThan(41 * 3600);
});
