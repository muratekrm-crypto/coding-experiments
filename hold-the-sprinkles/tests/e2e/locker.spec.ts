// The Supply Locker's lamp blinks until the locker has been opened once, slowly
// (well under three flashes a second); with reduced flashing it glows steadily
// instead; once the locker has been opened it is off, and stays off in the
// saved shift. The hooks stage display time and observe the lamp; the locker is
// opened with the real key, and the shift continued with a real click.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/**
 * The lamp over 2.4 seconds of display time (two of its periods), one frame
 * every tenth of a second (1 lit, 0 dark). One frame per step, not six: with
 * software WebGL every frame drawn is real work for the GPU process, and a
 * backlog of hundreds keeps the page from answering for minutes.
 */
const sample = (page: Page): Promise<number[]> =>
  page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    const out: number[] = [];
    for (let i = 0; i < 24; i++) {
      h.advance(0.1, 10);
      out.push(h.render().lampLit);
    }
    return out;
  });

/** Press a key, then let one frame pass (the clock is frozen) and wait for the screen that should be open. */
async function pressFor(page: Page, key: string, screen: string | null): Promise<void> {
  await page.keyboard.press(key);
  await expect
    .poll(() =>
      page.evaluate(() => {
        window.__hts!.advance(0.1, 10);
        return window.__hts!.state().screen;
      }),
    )
    .toBe(screen);
}

/** Times the lamp comes on, per second of the sample. */
const flashesPerSecond = (lit: number[]): number => {
  let ons = 0;
  for (let i = 1; i < lit.length; i++) if (lit[i] === 1 && lit[i - 1] === 0) ons++;
  return ons / (lit.length * 0.1);
};

test('the Supply Locker blinks until it is opened once, glows steadily with reduced flashing, then stays off', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');

  const blinking = await sample(page);
  expect(blinking).toContain(1);
  expect(blinking).toContain(0);
  expect(flashesPerSecond(blinking)).toBeGreaterThan(0);
  expect(flashesPerSecond(blinking)).toBeLessThan(3);

  await page.evaluate(() => window.__hts!.settings({ reduceFlashing: true }));
  expect(new Set(await sample(page))).toEqual(new Set([1]));
  await page.evaluate(() => window.__hts!.settings({ reduceFlashing: false }));

  // Tab at the Pass opens the locker; Escape closes it again
  await pressFor(page, 'Tab', 'catalog');
  await pressFor(page, 'Escape', null);
  expect(new Set(await sample(page))).toEqual(new Set([0]));

  // the shift remembers: after a reload and Continue the lamp stays off
  await page.evaluate(async () => {
    if (!(await window.__hts!.save())) throw new Error('the save failed');
  });
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await clockIn(page, '.title-btn.continue');
  expect(new Set(await sample(page))).toEqual(new Set([0]));
});
