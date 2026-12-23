// The opening through real input (docs/SPEC.md, "Verification", real input; D115, D148).
//
// The reference player's hands (hands.ts) play the first minutes of a fresh shift through the actual
// interface with mouse and keyboard events only: a real click clocks in, relative mouse movement under
// pointer lock aims, the left button plucks and strokes, W and Shift walk, the number keys change tools,
// Tab and real clicks buy from the Supply Locker. No command is injected; the hooks only read the shift
// (and name what the reference buying rule would buy), and advance its clock. It follows the tutorial
// tickets as they come (pluck, pour, buy, finish a tile), checks the first-minutes bands, and compares
// sprinkles removed, dollars earned and purchases made with the headless reference run of the same seed
// at every five minutes: they must agree within 20%, or the simulator's model of the player is wrong.
//
// `npm run check` plays the first five minutes (@check); the full suite plays fifteen.
//
// Runs in full Chromium's new headless mode (*.lock.spec.ts): the lightweight headless shell does not
// deliver movement under pointer lock.

import { test } from './fixtures.ts';
import { Hands, SENS } from './hands.ts';
import { playOpening, type OpeningPlayer } from './opening.ts';

// The world is painted only when a picture is taken (paint.ts): it plays with the mouse and the keys and reads the state and the page.
test.use({ paint: 'looked at' });

/** Mouse and keyboard: a fast mouse. */
const KBM: OpeningPlayer = { hands: (page) => new Hands(page), settings: { mouseSens: SENS } };

test('the first five minutes through real input agree with the headless reference @check', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await playOpening(page, 5, KBM);
});

test('the first fifteen minutes through real input agree with the headless reference', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await playOpening(page, 15, KBM);
});
