// Layer 8, budgets: "No per-frame allocation in the hot paths and no code whose cost grows with lifetime totals"
// (docs/SPEC.md, "Drawing tens of millions of sprinkles"; job M7-10). Four hours into the reference player's shift,
// with the crew and every machine at work and the player's tools in use, a frame may allocate no more than this. What
// is left is not objects the code makes: it is numbers the engine puts on its heap by itself (a fraction handed to a
// function it has not inlined, and three.js's uniforms) and the words on screen that did change. So the limits are a
// little above what was measured, and one object, list, closure or text made for each frame, or each thing drawn in
// it, where many are drawn, shows. How it is measured: allocation.ts.
//
// What happens once in a while is no steady frame's: an autosave, a ticket, a tool taken up whose code the engine has
// yet to compile. So the shift is measured three times in a row, ten seconds each, and the middle one counts (D466).
// Whether a frame's cost grows with the time played is held elsewhere: nothing kept grows without an end
// (tests/rules/growth.test.ts), and a tick costs what it did (tests/budgets/flat.test.ts).

import { allocated, listed, openPage, playOn, stand, type Allocated } from './allocation.ts';
import { expect, test } from './fixtures.ts';
import { noPainting } from './paint.ts';

/** Bytes a frame (job M7-10 measured 18,000 to 22,000 and 10,000 to 12,500; its own were 61,500 before it). */
const MOST_OWN = 26_000;
const MOST_LIBRARY = 17_000;
/** One function of the game's own (the most measured: 2,650). */
const MOST_ONE = 4_500;
/** Seconds played before measuring: the engine compiles what runs often, and numbers in what it has not compiled yet are all on the heap. */
const WARM = 120;
/** Stretches measured one after another, ten seconds each: the one with the middle count of bytes is the shift's. */
const STRETCHES = 3;

test('a steady frame late in a shift allocates next to nothing @budget', async ({ page }) => {
  test.setTimeout(12 * 60_000);
  await noPainting(page, { leaveOut: true });
  await openPage(page);
  await stand(page, '4h');
  await playOn(page, WARM);
  const runs: Allocated[] = [];
  for (let i = 0; i < STRETCHES; i++) runs.push(await allocated(page, 10));
  const all = runs.map((x) => x.own.toFixed(0)).join(', ');
  const r = runs.sort((a, b) => a.own - b.own)[STRETCHES >> 1];
  console.log(
    `4h: ${r.own.toFixed(0)} bytes a frame of the game's own (${all}), ${r.library.toFixed(0)} of three.js's (and ${r.band.toFixed(0)} of the band's); ` +
      `${r.calls} draw calls, ${r.remaining} sprinkles left\n${listed(r, 12)}`,
  );
  expect(r.frames).toBe(600);
  expect(r.own, `bytes a frame of the game's own; most of them:\n${listed(r, 25)}`).toBeLessThan(MOST_OWN);
  expect(r.library, "bytes a frame of three.js's").toBeLessThan(MOST_LIBRARY);
  expect(r.by.filter((x) => x.own && x.bytes > MOST_ONE && !x.at.startsWith('src/audio/band.ts')).map((x) => `${x.at}: ${x.bytes.toFixed(0)}`), 'functions that allocate this much a frame').toEqual([]);
});
