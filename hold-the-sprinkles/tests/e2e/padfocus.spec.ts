// A focus out of view (job M6-15; D379). With the pad, a list that scrolls is read to its last line: past the last
// control, the press scrolls the list and the focus stays where it was, now out of view (the order tickets read to
// the end of the spindle leave it on the last swap button). That is the player's own reading, not a resting state of
// the screen, so the screenshot matrix does not take it for a layout fault; but a control that cannot be seen is
// never pressed: A there brings the focus back into view and swaps nothing, and the next A swaps. A move back up
// brings it into view the same way before the focus moves on.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { AT_THE_PASS, focusInView, staged } from './layoutkit.ts';
import { PAD, padPress, padWake, plugInPad } from './pad.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page.
test.use({ paint: 'looked at' });

const rail = (page: Page): Promise<string[]> => page.evaluate(() => (window.__hts!.state() as unknown as { rail: string[] }).rail);

/** The order tickets opened at the Pass, the pad in use, and the d-pad's down pressed until the spindle's last line shows. */
async function readToTheEnd(page: Page): Promise<void> {
  await page.addInitScript(plugInPad);
  await staged(page, AT_THE_PASS);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen('tickets');
    h.advance(0.25, 4);
  });
  await padWake(page);
  for (let i = 0; i < 60; i++) {
    await padPress(page, PAD.DOWN);
    const end = await page.evaluate(() => {
      const box = [...document.querySelectorAll<HTMLElement>('.screen.tickets *')].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2);
      return !!box && box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    });
    if (end) return;
  }
  throw new Error('the spindle was not read to its end');
}

test('a control scrolled out of view is never pressed: read to the end of the spindle on the pad, A brings the focus back and swaps nothing, the next A swaps (D379)', async ({ page }) => {
  await readToTheEnd(page);
  // read on past the last swap button: the focus stays there, out of view
  expect(await focusInView(page)).toHaveLength(1);
  expect(await page.evaluate(() => document.activeElement?.closest('.screen.tickets') !== null)).toBe(true);
  const before = await rail(page);
  await padPress(page, PAD.A);
  expect(await focusInView(page), 'A brings the focus back into view').toEqual([]);
  expect(await rail(page), 'and swaps nothing').toEqual(before);
  await padPress(page, PAD.A);
  expect(await rail(page), 'the next A swaps the ticket it can now see').not.toEqual(before);
});

test('a move back toward a focus out of view brings it into view first (D379)', async ({ page }) => {
  await readToTheEnd(page);
  await page.evaluate(() => ((document.activeElement as HTMLElement).dataset.left = '1'));
  expect(await focusInView(page)).toHaveLength(1);
  await padPress(page, PAD.UP);
  expect(await focusInView(page)).toEqual([]);
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.left), 'the same control, now in view').toBe('1');
});
