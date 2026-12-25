// Layer 8, budgets: "No per-frame allocation in the hot paths and no code whose cost grows with lifetime totals"
// (docs/SPEC.md, "Drawing tens of millions of sprinkles"; job M7-10). Four hours into the reference player's shift,
// with the crew and every machine at work and the player's tools in use, a frame may allocate no more than this. What
// the code makes (things: objects, lists, closures, texts) has a limit a little above what was measured, mostly the words
// on screen that did change, so one more object, list, closure or text for each frame's every crew member, mark or
// trail shows. The numbers the engine puts on its heap by itself, whose count hangs on what it has compiled so far, have
// one of their own, above the most that was seen (D482). How it is measured, and how the two are told apart:
// allocation.ts.
//
// What happens once in a while is no steady frame's: an autosave, a ticket, a tool taken up whose code the engine has
// yet to compile. So the shift is measured three times in a row, ten seconds each, and the middle one counts (D466).
// Whether a frame's cost grows with the time played is held elsewhere: nothing kept grows without an end
// (tests/rules/growth.test.ts), and a tick costs what it did (tests/budgets/flat.test.ts).

import type { Page } from '@playwright/test';
import { allocated, listed, openPage, playOn, stand, type Allocated, type Bytes, type Run } from './allocation.ts';
import { expect, test } from './fixtures.ts';
import { noPainting } from './paint.ts';

/** Bytes a frame of the things the game's own code makes, and three.js's (measured: 4,000 to 4,150 and 2,200 in the middle stretch). */
const MOST_OWN = 6_000;
const MOST_LIBRARY = 4_000;
/** One function of the game's own (the most measured: 760). */
const MOST_ONE = 1_500;
/** Bytes a frame of the engine's numbers, the game's and three.js's together (measured: 25,000 to 28,000; on a bad day of the engine's 41,000 before D482). */
const MOST_NUMBERS = 50_000;
/** Seconds played before measuring: the engine compiles what runs often, and numbers in what it has not compiled yet are all on the heap. */
const WARM = 120;
/** Stretches measured one after another, ten seconds each: the one with the middle count is the shift's. */
const STRETCHES = 3;

/** A shift on screen, warm, measured stretch by stretch against the limits above. */
async function steady(page: Page, called: string): Promise<void> {
  const runs: Allocated[] = [];
  for (let i = 0; i < STRETCHES; i++) runs.push(await allocated(page, 10));
  const numbers = (r: Allocated): number => r.own.numbers + r.library.numbers;
  /** The stretch with the middle count of `of`. */
  const middle = (of: (r: Allocated) => number): Allocated => [...runs].sort((a, b) => of(a) - of(b))[STRETCHES >> 1];
  const each = (of: (r: Allocated) => number): string => runs.map((r) => of(r).toFixed(0)).join(', ');
  const said = (name: string, of: (r: Allocated) => Bytes): string => `${name} ${each((r) => of(r).things)} and ${each((r) => of(r).numbers)}`;
  const r = middle((x) => x.own.things);
  const n = middle(numbers);
  console.log(
    `${called}: bytes a frame, things and the engine's numbers: ${said("the game's", (x) => x.own)}; ${said("three.js's", (x) => x.library)}; ${said("the band's", (x) => x.band)}; ` +
      `${r.calls} draw calls\nthings:\n${listed(r, 'things', 12)}\nnumbers:\n${listed(n, 'numbers', 12)}`,
  );
  for (const x of runs) expect(x.frames).toBe(600);
  expect(r.own.things, `bytes a frame of what the game's code makes; most of them:\n${listed(r, 'things', 25)}`).toBeLessThan(MOST_OWN);
  expect(middle((x) => x.library.things).library.things, "bytes a frame of what three.js's code makes").toBeLessThan(MOST_LIBRARY);
  expect(numbers(n), `bytes a frame of numbers on the heap; most of the game's:\n${listed(n, 'numbers', 25)}`).toBeLessThan(MOST_NUMBERS);
  expect(r.by.filter((x) => x.own && x.things > MOST_ONE && !x.at.startsWith('src/audio/band.ts')).map((x) => `${x.at}: ${x.things.toFixed(0)}`), 'functions that make this much a frame').toEqual([]);
}

test('a steady frame late in a shift allocates next to nothing @budget', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  await noPainting(page, { leaveOut: true });
  await openPage(page);
  await stand(page, '4h');
  await playOn(page, WARM);
  await steady(page, '4h');
  // the shift goes on as the second order's: the same code, with other models, tiles and shaders in its hands
  await page.evaluate(() => window.__hts!.plate(1));
  await playOn(page, 20);
  await steady(page, 'the second order, 4h');
});

/** Photo mode flown for `secs`, sixty frames a second, there and back, a second each way. */
async function flyOn(page: Page, secs: number): Promise<Run> {
  let run: Run = { frames: 0, calls: 0, remaining: 0 };
  for (let i = 0; i < secs; i++) {
    const key = i % 2 ? 'KeyS' : 'KeyW';
    await page.keyboard.down(key);
    const { frames } = run;
    run = await page.evaluate((frames) => {
      const h = window.__hts!;
      h.advance(1, 60);
      const { calls } = h.render() as unknown as { calls: number };
      return { frames: frames + 60, calls, remaining: h.state().remaining as number };
    }, frames);
    await page.keyboard.up(key);
  }
  return run;
}

test('a frame of photo mode allocates no more than a steady frame at work @budget', async ({ page }) => {
  test.setTimeout(12 * 60_000);
  await noPainting(page, { leaveOut: true });
  await openPage(page);
  await stand(page, '2h');
  await page.evaluate(() => window.__hts!.overlay('none'));
  await page.keyboard.press('KeyP');
  await page.keyboard.press('Digit1');
  expect(await page.evaluate(() => window.__hts!.photo()?.border)).toBe(true);
  await flyOn(page, 40);
  const runs: Allocated[] = [];
  for (let i = 0; i < STRETCHES; i++) runs.push(await allocated(page, 10, flyOn));
  const middle = (of: (r: Allocated) => number): Allocated => [...runs].sort((a, b) => of(a) - of(b))[STRETCHES >> 1];
  const numbers = (r: Allocated): number => r.own.numbers + r.library.numbers;
  const r = middle((x) => x.own.things);
  const n = middle(numbers);
  console.log(`photo mode, 2h: bytes a frame: the game's ${r.own.things.toFixed(0)}, three.js's ${r.library.things.toFixed(0)}, numbers ${numbers(n).toFixed(0)}; ${r.calls} draw calls\nthings:\n${listed(r, 'things', 12)}\nnumbers:\n${listed(n, 'numbers', 12)}`);
  for (const x of runs) expect(x.frames).toBe(600);
  expect(r.own.things, `bytes a frame of what the game's code makes; most of them:\n${listed(r, 'things', 25)}`).toBeLessThan(MOST_OWN);
  expect(middle((x) => x.library.things).library.things, "bytes a frame of what three.js's code makes").toBeLessThan(MOST_LIBRARY);
  expect(numbers(n), `bytes a frame of numbers on the heap; most of the game's:\n${listed(n, 'numbers', 25)}`).toBeLessThan(MOST_NUMBERS);
  expect(r.by.filter((x) => x.own && x.things > MOST_ONE && !x.at.startsWith('src/audio/band.ts')).map((x) => `${x.at}: ${x.things.toFixed(0)}`), 'functions that make this much a frame').toEqual([]);
});
