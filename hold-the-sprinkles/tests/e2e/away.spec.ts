// Away progress in the page (docs/SPEC.md, "Time away"; M3). The wall clock
// is the browser's fake clock, moved on between leaving and coming back: a
// shift continued twenty minutes after its last save, and a page hidden for
// ten minutes, are both credited to the crew, and only to them; the shift
// clock moves on by the time credited, and the receipt prints what each crew
// did. The rules' side (the cap, the crew running out of work, a clock that
// went backwards) is tested in tests/rules/away.test.ts.

import type { Page } from '@playwright/test';
import { SRC_ANTS, SRC_BOTS, SRC_POSTS, isPlayerSource } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';

interface State {
  tick: number;
  removed: number;
  removedBy: number[];
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const openScreen = (page: Page): Promise<string | null> => page.evaluate(() => window.__hts!.openScreen());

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
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // two hours into the reference shift: ants, busbots and posts at work; saved
  const saved = await page.evaluate(async () => {
    const h = window.__hts!;
    h.fixture('2h');
    h.overlay('none');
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
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const before = (await page.evaluate(() => {
    const h = window.__hts!;
    h.fixture('2h');
    h.overlay('none');
    return h.state();
  })) as unknown as State;
  // The page is hidden (another tab), ten minutes pass, it is shown again. A
  // headless page cannot be hidden for real, so the document says it is, and
  // the browser's event is sent as it would be.
  const at = await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    return Date.now();
  });
  await page.clock.setSystemTime(at + 10 * 60_000);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkAway(page, before, 10);
});
