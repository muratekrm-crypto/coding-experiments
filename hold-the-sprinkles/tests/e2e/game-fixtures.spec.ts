// The test hooks load fixtures in the page: the reference player's shift,
// played there from a fresh game, must be the state Node builds for the same
// point (tools/balance/fixtures.ts), and the game goes on from it.

import { hashState } from '../../src/sim/index.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { expect, test } from './fixtures.ts';

test('the 5- and 30-minute fixtures load in the page as the reference player left them', async ({ page }) => {
  const five = buildFixture('5min').sim.s;
  const thirty = buildFixture('30min').sim.s;

  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const got = await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    const a = h.fixture('5min');
    const b = h.fixture('30min');
    const loaded = { tick: h.state().tick as number, hash: h.hash() };
    h.advanceMs(500); // half a second of play at 60 frames a second
    return { a, b, loaded, after: h.state().tick as number };
  });

  expect(got.a).toEqual({ tick: 5 * 3600, remaining: five.remaining, hash: hashState(five) });
  expect(got.b).toEqual({ tick: 30 * 3600, remaining: thirty.remaining, hash: hashState(thirty) });
  expect(got.loaded).toEqual({ tick: 30 * 3600, hash: hashState(thirty) });
  expect(got.after).toBe(30 * 3600 + 30);
});
