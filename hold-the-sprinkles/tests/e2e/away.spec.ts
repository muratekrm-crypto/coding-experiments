// Away progress in the page (docs/SPEC.md, "Time away"; M3). The wall clock
// is the browser's fake clock, moved on between leaving and coming back: a
// shift continued twenty minutes after its last save, and a page hidden for
// ten minutes, are both credited to the crew, and only to them; the shift
// clock moves on by the time credited, and the receipt prints what each crew
// did. A clock set a year ahead or a year back (the brief's known failure,
// "Away progress that trusts a clock that has jumped backwards or forwards by
// a year") is the cap or nothing, closed or hidden (the cap's receipt number
// for number what Node credits the same shift for the same absence), and
// Continue still opens the shift played last. The rules' side (the cap, the
// crew running out of work, a clock that went backwards) is tested in
// tests/rules/away.test.ts and tests/rules/clockjump.test.ts.

import type { Page } from '@playwright/test';
import { fmtInt, fmtMoney } from '../../src/i18n/index.ts';
import { MAX_ABSENCE_TICKS } from '../../src/platform/away.ts';
import { applyCommand, geom, hashState, postIdle, spotRefusal, tilesInRange } from '../../src/sim/index.ts';
import { SRC_ANTS, SRC_BOTS, SRC_POSTS, isPlayerSource, type SimEvent } from '../../src/sim/state.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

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

// ---------------------------------------------------------------------------
// A clock set a year ahead or a year back (docs/SPEC.md: away progress "treats a
// clock that went backwards or jumped by days as zero or as the cap")

const YEAR_MS = 365 * 24 * 3600_000;
/** What no screen may show: a number that is not one, or a negative one. */
const NONSENSE = /NaN|Infinity|undefined|[-\u2212]\s?\d/;

interface Credit {
  /** The 30-minute fixture's state hash: the page must have built the same shift. */
  hash: string;
  /** What the ants did in an absence held to a day, credited to the fixture as it stands: ticks, sprinkles, mc. */
  ticks: number;
  removed: number;
  mc: number;
}

let credit: Credit | null = null;

/**
 * The reference shift thirty minutes in (two ant colonies at work), and what
 * Node credits it for an absence the page holds to a day (a year away): the
 * page, starting the absence from the same state, must print the same.
 */
function creditInNode(): Credit {
  if (credit) return credit;
  const { sim } = buildFixture('30min');
  const hash = hashState(sim.s);
  sim.ev.length = 0;
  if (!applyCommand(sim, { t: 'away', ticks: MAX_ABSENCE_TICKS })) throw new Error('the ants had no work');
  const ev = sim.ev.find((e): e is Extract<SimEvent, { t: 'away' }> => e.t === 'away')!;
  credit = { hash, ticks: ev.ticks, removed: ev.removed[0], mc: ev.mc[0] };
  return credit;
}

/**
 * The 30-minute fixture on screen, held still (frames only through advance(), so
 * an absence starts from the fixture's own state), and its state.
 */
async function thirtyMinutesIn(page: Page): Promise<State> {
  const node = creditInNode();
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const { hash, s } = await page.evaluate(() => {
    const h = window.__hts!;
    const f = h.fixture('30min');
    h.overlay('none');
    h.freeze(true);
    return { hash: f.hash, s: h.state() as unknown };
  });
  expect(hash, 'the page built another shift than Node did').toBe(node.hash);
  return s as State;
}

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/** Escape, then Leave on the break card: the shift is saved and the title is back. */
async function clockOut(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  await page.click('.overlay-action[data-pause="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
}

/**
 * The receipt of an absence over a clock a year ahead: at least a day away, the
 * cap on the shift clock, the ants' work exactly as Node credits it, nothing absurd.
 */
async function checkCapped(page: Page): Promise<void> {
  const node = creditInNode();
  expect(node.ticks).toBe(30 * 3600);
  await expect.poll(() => openScreen(page)).toBe('away');
  const receipt = page.locator('.screen.away');
  const rows = receipt.locator('.receipt-row');
  await expect(rows.filter({ hasText: 'Away' }).first()).toContainText('at least 24 h 0 min');
  await expect(rows.filter({ hasText: 'Crew time' })).toContainText('30 min 0 s');
  await expect(receipt.locator('.receipt-note').first()).toContainText('at most');
  const ants = rows.filter({ hasText: 'Ants' });
  await expect(ants).toHaveCount(1);
  await expect(ants).toContainText(fmtInt(node.removed));
  await expect(ants).toContainText(fmtMoney(node.mc));
  expect(await receipt.innerText()).not.toMatch(NONSENSE);
}

/** After `from`, a second of play passes with no receipt and less than a minute on the shift clock: no time away was credited. */
async function checkNothing(page: Page, from: number): Promise<void> {
  await expect.poll(async () => (await state(page)).tick).toBeGreaterThan(from + 60);
  expect(await openScreen(page)).toBeNull();
  expect((await state(page)).tick - from).toBeLessThan(3600);
}

/** The Time Clock shows nothing absurd either. */
async function checkTimeClock(page: Page): Promise<void> {
  await page.evaluate(() => window.__hts!.screen('clock'));
  const clock = page.locator('.screen.timeclock');
  await expect(clock).toBeVisible();
  expect(await clock.innerText()).not.toMatch(NONSENSE);
  await page.evaluate(() => window.__hts!.screen(null));
  await expect.poll(() => openScreen(page)).toBeNull();
}

const continueLabel = (page: Page) => page.locator('.title-btn.continue small');
const lastPunch = (page: Page, slot: number) => page.locator(`.timecard[data-slot="${slot}"] .tc-line.when dd`);

test('a closed shift opened with the clock a year ahead gets the cap and no more; a year behind, nothing, and Continue still opens the shift played last', async ({ page }) => {
  // slot 1: the shift thirty minutes in, saved as it stands
  const saved = await thirtyMinutesIn(page);
  const savedAt = await page.evaluate(async () => {
    const h = window.__hts!;
    if (!(await h.save())) throw new Error('the save failed');
    return h.saving()!.lastSavedAt;
  });

  // closed (left first: the time away counts from there, D562), and opened again with the clock a year ahead
  await page.goto('about:blank');
  await page.clock.setSystemTime(savedAt + YEAR_MS);
  await openTitle(page);
  await expect(lastPunch(page, 1)).toContainText('2026');
  expect(await page.locator('.timecard[data-slot="1"]').innerText()).not.toMatch(NONSENSE);
  await clockIn(page, '.title-btn.continue');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
  const begun = (await page.evaluate(() => window.__hts!.begun()))!;
  expect(begun.hash).toBe(creditInNode().hash);
  // the receipt holds the cap: thirty minutes of crew work, as Node credits it, and the shift clock gains them and no more
  await checkCapped(page);
  const after = await state(page);
  expect(after.tick - begun.tick).toBeGreaterThanOrEqual(30 * 3600);
  expect(after.tick - begun.tick).toBeLessThan(31 * 3600);
  expect(after.removedBy[SRC_ANTS]).toBeGreaterThan(saved.removedBy[SRC_ANTS]);
  await page.locator('.screen.away').getByRole('button', { name: 'Back to work' }).click();
  await expect.poll(() => openScreen(page)).toBeNull();
  await checkTimeClock(page);
  // clocked out a year ahead; then a new shift in slot 2, the shift played last (once the title has
  // made the untouched world's parts, as a player reading it would wait: its first save is then quick)
  await clockOut(page);
  await expect(lastPunch(page, 1)).toContainText('2027');
  await page.waitForFunction(() => window.__hts!.savePartsReady());
  await clockIn(page, '.title-btn.new');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  await clockOut(page);
  await expect(continueLabel(page)).toContainText('Slot 2');

  // closed, and opened again with the clock set back a year: both stamps are a year ahead of it
  const ahead = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(ahead - YEAR_MS);
  await openTitle(page);
  for (const slot of [1, 2]) {
    await expect(lastPunch(page, slot)).toContainText('2027');
    expect(await page.locator(`.timecard[data-slot="${slot}"]`).innerText()).not.toMatch(NONSENSE);
  }
  await expect(continueLabel(page)).toContainText('Slot 2');
  // slot 1 opened from its card: no time away, no receipt
  await clockIn(page, '[data-key="1:play"]');
  const back = (await page.evaluate(() => window.__hts!.begun()))!;
  await checkNothing(page, back.tick);
  await checkTimeClock(page);
  // played last, its stamp now a year older than slot 2's: Continue opens it all the same (the
  // title read the cards again from storage after the clock-out)
  await clockOut(page);
  await expect(lastPunch(page, 1)).toContainText('2026');
  await expect(lastPunch(page, 2)).toContainText('2027');
  await expect(continueLabel(page)).toContainText('Slot 1');
  await clockIn(page, '.title-btn.continue');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
  await checkNothing(page, (await page.evaluate(() => window.__hts!.begun()))!.tick);
});

test('a page hidden while the clock is set a year ahead gets the cap and no more; hidden while it is set a year back, nothing; then time away counts again', async ({ page }) => {
  const before = await thirtyMinutesIn(page);
  // hidden, and shown again a year later by the clock; one frame applies the credit, then the world runs on
  await show(page, await hide(page), YEAR_MS);
  await page.evaluate(() => window.__hts!.advance(1 / 60));
  await checkCapped(page);
  await page.evaluate(() => window.__hts!.freeze(false));
  const after = await state(page);
  expect(after.tick - before.tick).toBeGreaterThanOrEqual(30 * 3600);
  expect(after.tick - before.tick).toBeLessThan(31 * 3600);
  expect(after.removedBy[SRC_ANTS]).toBeGreaterThan(before.removedBy[SRC_ANTS]);
  await page.locator('.screen.away').getByRole('button', { name: 'Back to work' }).click();
  await expect.poll(() => openScreen(page)).toBeNull();
  // hidden again, and shown with the clock set back a year: nothing credited, no receipt
  const mid = await state(page);
  await show(page, await hide(page), -YEAR_MS);
  await checkNothing(page, mid.tick);
  await checkTimeClock(page);
  // from there the clock is read afresh: ten minutes hidden are ten minutes away
  const later = await state(page);
  await show(page, await hide(page), 10 * 60_000);
  await expect.poll(() => openScreen(page)).toBe('away');
  const rows = page.locator('.screen.away .receipt-row');
  await expect(rows.filter({ hasText: 'Away' }).first()).toContainText('10 min');
  await expect(rows.filter({ hasText: 'Crew time' })).toContainText('10 min');
  expect(await page.locator('.screen.away').innerText()).not.toMatch(NONSENSE);
  const end = await state(page);
  expect(end.tick - later.tick).toBeGreaterThanOrEqual(10 * 3600);
  expect(end.tick - later.tick).toBeLessThan(11 * 3600);
});
