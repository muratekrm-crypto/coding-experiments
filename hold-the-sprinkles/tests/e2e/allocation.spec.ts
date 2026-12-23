// Layer 8, budgets: "No per-frame allocation in the hot paths and no code whose cost grows with lifetime totals"
// (docs/SPEC.md, "Drawing tens of millions of sprinkles"; job M7-10). Four hours into the reference player's shift,
// with the crew and every machine at work and the player's tools in use, a frame may allocate no more than this. What
// is left is not objects the code makes: it is numbers the engine puts on its heap by itself (a fraction handed to a
// function it has not inlined, and three.js's uniforms) and the words on screen that did change. So the limits are a
// little above what was measured, and one object, list, closure or text made for each frame, or each thing drawn in
// it, where many are drawn, shows. How it is measured: allocation.ts.

import { allocated, listed, noPainting, openPage, playOn, stand, type Allocated } from './allocation.ts';
import { expect, test } from './fixtures.ts';

/** Bytes a frame (job M7-10 measured 18,000 to 22,000 and 10,000 to 12,500; its own were 61,500 before it). */
const MOST_OWN = 26_000;
const MOST_LIBRARY = 17_000;
/** One function of the game's own (the most measured: 2,650). */
const MOST_ONE = 4_500;
/** How much more a frame's work may take late in the shift than two hours before: a noisy machine's share, not a growing cost's. */
const MOST_LATER = 1.6;
/** Seconds played before measuring: the engine compiles what runs often, and numbers in what it has not compiled yet are all on the heap. */
const WARM = 60;

test('a steady frame late in a shift allocates next to nothing, and its work takes what an earlier one does @budget', async ({ page }) => {
  test.setTimeout(12 * 60_000);
  await noPainting(page);
  await openPage(page);
  const measured: Allocated[] = [];
  for (const name of ['2h', '4h'] as const) {
    await stand(page, name);
    await playOn(page, WARM);
    const r = await allocated(page, 10);
    measured.push(r);
    console.log(
      `${name}: ${r.own.toFixed(0)} bytes a frame of the game's own, ${r.library.toFixed(0)} of three.js's (and ${r.band.toFixed(0)} of the band's); ` +
        `${r.ms.toFixed(2)} ms of work a frame, ${r.calls} draw calls, ${r.remaining} sprinkles left\n${listed(r, 12)}`,
    );
  }
  const [early, late] = measured;
  expect(late.frames).toBe(600);
  expect(late.own, `bytes a frame of the game's own; most of them:\n${listed(late, 25)}`).toBeLessThan(MOST_OWN);
  expect(late.library, "bytes a frame of three.js's").toBeLessThan(MOST_LIBRARY);
  expect(late.by.filter((x) => x.own && x.bytes > MOST_ONE && !x.at.startsWith('src/audio/band.ts')).map((x) => `${x.at}: ${x.bytes.toFixed(0)}`), 'functions that allocate this much a frame').toEqual([]);
  // the shift gone on for two hours more, with twenty million fewer sprinkles left: a frame takes no longer for it
  expect(late.ms / early.ms, "a late frame's work, in earlier ones").toBeLessThan(MOST_LATER);
});
