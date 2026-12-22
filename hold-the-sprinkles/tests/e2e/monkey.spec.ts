// The interface monkey test (docs/SPEC.md, "Verification", layer 6; VER-036), in the headless shell: the
// pointer is refused, so the game looks around by dragging and Escape always reaches the page as a key
// (D120). For several minutes a monkey clicks and presses at random (tests/e2e/monkey.ts) over three
// stretches of a shift, the world playing on between its actions: a new shift from its first minute (its
// cold open, the first tickets, the title after a clock-out); a shift with every system out, just
// short of Last Call; and the end (the last sprinkle plucked, the bell rung with a real key, the hand, the
// receipt and the credits, the Time Clock, a Second Helping offered). There must be no uncaught error,
// console error or warning, and two presses of Escape as a real key, wherever the game is, must always
// leave no menu open, with the world running behind at most the click-to-resume prompt. The full
// Chromium run, with the pointer lock real, is
// monkey.lock.spec.ts. HTS_MONKEY_SECONDS sets each stretch's length; HTS_MONKEY_SEED the monkey's seed.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { loose, newMonkey, report, rng } from './monkey.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

const SECONDS = Number(process.env.HTS_MONKEY_SECONDS ?? 75);
const SEED = Number(process.env.HTS_MONKEY_SEED ?? 0x6d6f6e6b);

/** Nothing opens a new page, and a file chooser gets no file. */
function guard(page: Page, problems: string[]): void {
  page.on('popup', (p) => problems.push(`[popup] ${p.url()}`));
  page.on('filechooser', (fc) => void fc.setFiles([]));
}

async function open(page: Page, stage?: string): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  if (stage) await page.evaluate((code) => new Function('h', code)(window.__hts!), stage);
}

/**
 * A new shift as a player meets it: clocked in with a real click, its cold open playing (the world waits)
 * when the monkey is let loose, and New Shift from the title after a clock-out playing it again.
 */
async function openNew(page: Page): Promise<void> {
  await page.goto('./?test=1&fresh&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.getByRole('button', { name: /clock in/i }).click();
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().cold)) !== null).toBe(true);
}

test('the interface monkey, briefly: twenty seconds of a new shift @check', async ({ page, watch }) => {
  guard(page, watch.problems);
  await openNew(page);
  const m = newMonkey();
  await loose(page, m, rng(SEED ^ 0x5eed), 20_000, watch.problems);
  console.log(report('briefly', m));
});

test('the interface monkey: a new shift from its first minute, the title after a clock-out', async ({ page, watch }) => {
  test.setTimeout(SECONDS * 1000 + 120_000);
  guard(page, watch.problems);
  await openNew(page);
  const m = newMonkey();
  await loose(page, m, rng(SEED), SECONDS * 1000, watch.problems, 3);
  console.log(report('the first minutes', m));
  expect(m.checks).toBeGreaterThan(2);
});

test('the interface monkey: a shift with every system out, just short of Last Call', async ({ page, watch }) => {
  test.setTimeout(SECONDS * 1000 + 180_000);
  guard(page, watch.problems);
  await open(page, `h.freeze(true); h.fixture('lastCall');`);
  await page.click('.overlay');
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().context)) as string).toBe('play');
  const m = newMonkey();
  await loose(page, m, rng(SEED + 1), SECONDS * 1000, watch.problems, 3);
  console.log(report('every system out', m));
  expect(m.checks).toBeGreaterThan(2);
});

test('the interface monkey: the end, from the bell rung with a real key to the receipt and after', async ({ page, watch }) => {
  // 2.8 minutes of its 4.25 in the M6 exit's first verify, beside a second worker (2026-12-22): its stretch and five minutes (D438)
  test.setTimeout(SECONDS * 1000 + 300_000);
  guard(page, watch.problems);
  await open(page, LAST_ONE);
  await page.click('.overlay');
  await expect.poll(async () => (await page.evaluate(() => window.__hts!.state().context)) as string).toBe('play');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
  // at the bell, facing it: Interact rings it, and the ending plays on under the monkey
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect(await page.evaluate(() => window.__hts!.state().endTick)).toBeGreaterThan(0);
  const m = newMonkey();
  await loose(page, m, rng(SEED + 2), SECONDS * 1000, watch.problems, 3);
  console.log(report('the end', m));
  expect(m.checks).toBeGreaterThan(2);
});
