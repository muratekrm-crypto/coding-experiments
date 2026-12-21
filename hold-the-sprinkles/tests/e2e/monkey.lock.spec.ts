// The interface monkey test (docs/SPEC.md, "Verification", layer 6; VER-036) in full Chromium, where the
// pointer lock is real: a click on the world takes the pointer, the mouse turns the camera, a screen gives
// the pointer back and takes it again when it closes, and a lock asked for too soon is refused. The
// monkey (tests/e2e/monkey.ts) clicks and presses at random through a shift two hours in, the world
// playing on between its actions. There must be no uncaught error (a refused lock included), console
// error or warning, and two presses of Escape as a real key, wherever the game is, must always leave no
// menu open, with the world running behind at most the click-to-resume prompt. The headless shell's run
// is monkey.spec.ts.

import { expect, test } from './fixtures.ts';
import { loose, newMonkey, report, rng } from './monkey.ts';

const SECONDS = Number(process.env.HTS_MONKEY_SECONDS ?? 75);
const SEED = Number(process.env.HTS_MONKEY_SEED ?? 0x6d6f6e6b);

test('the interface monkey with the pointer lock real: a shift two hours in', async ({ page, watch }) => {
  test.setTimeout(SECONDS * 1000 + 150_000);
  page.on('popup', (p) => watch.problems.push(`[popup] ${p.url()}`));
  page.on('filechooser', (fc) => void fc.setFiles([]));
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('2h');
  });
  await page.getByRole('button', { name: /clock in/i }).click();
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
  const m = newMonkey();
  await loose(page, m, rng(SEED + 3), SECONDS * 1000, watch.problems, 3);
  console.log(report('the pointer lock real', m));
  expect(m.checks).toBeGreaterThan(2);
});
