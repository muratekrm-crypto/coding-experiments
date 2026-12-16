// The layout check itself (layoutProblems in fixtures.ts, verification layer 7): text that rests past the
// edge of the window is found, also while an animation runs on it; a card that is on its way in, or at
// either end of its slide (at opacity 0), is not taken for it. The card is the real plaque card, earned
// with the first pluck; its slide is put at each moment through the Web Animations API.

import type { Page } from '@playwright/test';
import { BTN_USE } from '../../src/sim/index.ts';
import { expect, layoutProblems, test } from './fixtures.ts';

/** Put the plaque card's slide at `ms`: held there (rate 0), or running on from there at `rate`. */
const slide = (page: Page, ms: number, rate: number): Promise<void> =>
  page.evaluate(
    ([ms, rate]) => {
      const a = document.querySelector('.plaque-card')!.getAnimations()[0];
      if (!a) throw new Error('the plaque card is not sliding');
      a.pause();
      a.currentTime = ms;
      if (rate > 0) {
        a.playbackRate = rate;
        a.play();
      }
    },
    [ms, rate] as const,
  );

/** The card's lines that can be seen and lie past the window's right edge just now. */
const pastTheEdge = (page: Page): Promise<number> =>
  page.evaluate(() => [...document.querySelectorAll('.plaque-card .plaque-plate > *')].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().right > window.innerWidth + 1).length);

test('the layout check finds text resting past the edge, also while an animation runs, and passes over a card on its way in or out', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate((use) => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    const t = h.nearestTarget()!;
    h.look(t.yaw, t.pitch);
    h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
    h.advance(0.1, 10);
  }, BTN_USE);
  await expect(page.locator('.plaque-card')).toHaveClass(/\bshow\b/);
  const card = /^off-screen: plaque-/;

  // in place, a second and a half in: nothing to find
  await slide(page, 1500, 0);
  expect(await layoutProblems(page)).toEqual([]);

  // at the start of its slide and at its end it is past the edge at opacity 0: not seen, so not off-screen
  for (const ms of [0, 4500]) {
    await slide(page, ms, 0);
    expect(await layoutProblems(page), `at ${ms} ms`).toEqual([]);
  }

  // on its way in, slowed to a fifth: seen past the edge at the first look, in place before the check ends
  await slide(page, 60, 0.2);
  expect(await pastTheEdge(page)).toBeGreaterThan(0);
  expect(await layoutProblems(page)).toEqual([]);

  // stopped on its way in: it rests past the edge, and is found
  await slide(page, 60, 0);
  const held = await layoutProblems(page);
  expect(held.length).toBeGreaterThan(0);
  for (const p of held) expect(p).toMatch(card);

  // resting past the edge while its animation runs (in place on the slide, the card itself out of place)
  await slide(page, 1500, 0.1);
  await page.evaluate(() => document.querySelector<HTMLElement>('.plaque-card')!.style.setProperty('right', '-10rem'));
  const out = await layoutProblems(page);
  expect(out.length).toBeGreaterThan(0);
  for (const p of out) expect(p).toMatch(card);
  await page.evaluate(() => document.querySelector<HTMLElement>('.plaque-card')!.style.removeProperty('right'));
});
