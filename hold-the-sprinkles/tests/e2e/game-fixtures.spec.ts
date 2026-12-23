// The test hooks load fixtures in the page: the reference player's shift,
// played there from a fresh game, must be the state Node builds for the same
// point (tools/balance/fixtures.ts), and the game goes on from it. A state handed
// to the page by the run (played.ts, as in `npm run verify`) is that very state,
// and the game goes on from it in the same way.

import { hashState } from '../../src/sim/index.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { expect, test } from './fixtures.ts';
import { asScript, play } from './played.ts';

test('the 5- and 30-minute fixtures load in the page as the reference player left them', async ({ page }) => {
  const five = buildFixture('5min').sim.s;
  const thirty = buildFixture('30min').sim.s;

  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const got = await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    const a = h.fixture('5min', undefined, { here: true });
    const b = h.fixture('30min', undefined, { here: true });
    const loaded = { tick: h.state().tick as number, hash: h.hash() };
    h.advanceMs(500); // half a second of play at 60 frames a second
    return { a, b, loaded, after: h.state().tick as number };
  });

  expect(got.a).toEqual({ tick: 5 * 3600, remaining: five.remaining, hash: hashState(five) });
  expect(got.b).toEqual({ tick: 30 * 3600, remaining: thirty.remaining, hash: hashState(thirty) });
  expect(got.loaded).toEqual({ tick: 30 * 3600, hash: hashState(thirty) });
  expect(got.after).toBe(30 * 3600 + 30);
});

test('a state played once for the whole run and handed to the page is the one the page plays for itself, and goes on the same', async ({ page }) => {
  const points = play([{ name: '30min' }, { name: '5min', ticket: true }]);
  await page.addInitScript({ content: asScript(points) });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const got = await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    return ([['30min', false], ['5min', true]] as const).flatMap(([name, ticket]) =>
      [false, true].map((here) => {
        const at = h.fixture(name, undefined, { ticket, here });
        const looks = h.state().player;
        // two minutes more of the reference player's work, with everything that goes on beside it
        h.drive(120, { fps: 10, drawEvery: 100 });
        return { at, looks, after: h.hash() };
      }),
    );
  });
  expect(got[0]).toEqual(got[1]);
  expect(got[2]).toEqual(got[3]);
  expect(got[0].at.hash).toBe(points['30min'].hash);
  expect(got[2].at.hash).toBe(points['5min+ticket'].hash);
  // (played on until an order came in)
  expect(got[2].at.tick).toBeGreaterThan(5 * 3600);
});
