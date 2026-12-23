// The opening on a gamepad (docs/SPEC.md, "Verification": "A second test completes the same opening with a stub
// gamepad, menus included"; VER-033).
//
// The same reference player's hands as opening.lock.spec.ts, the stub gamepad's (padhands.ts) in place of mouse
// and keyboard: A on the clock-in card and on the cold open, the sticks to walk and look, the right trigger to use
// the tool, the bumpers to change it, Y, the bumpers, the d-pad and A to buy from the real Supply Locker, A at the
// perk board, A and A to set an inlet down, B to close what was opened. Not one key, click or mouse movement is
// sent. It meets the same checks: the four tutorial tickets one after another, the first-minutes bands, every
// purchase made in the locker, and agreement with the headless reference within 20% at every five minutes.
//
// `npm run check` plays the first five minutes (@check: about two minutes); the full suite plays fifteen, as the
// mouse and keyboard's opening does (about four and a half). Setting an inlet down with the pad is tested in
// gamepad.spec.ts: the reference buys its first permit near minute 13 and sets it down after the fifteenth.
//
// The gamepad needs no pointer lock: it runs in the lightweight headless shell, with the other screens' tests.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { plugInPad } from './pad.ts';
import { PAD_SETTINGS, PadHands } from './padhands.ts';
import { playOpening, type OpeningPlayer } from './opening.ts';

// The world is painted only when a picture is taken (paint.ts): it plays with the pad and reads the state and the page.
test.use({ paint: 'looked at' });

/** The stub gamepad: no dead zone, a straight response, the fastest turn (settings a player can choose). */
const PAD_PLAYER: OpeningPlayer = { hands: (page) => new PadHands(page), settings: { ...PAD_SETTINGS } };

/** The opening on the pad alone: no key, click or mouse movement, and the device the game saw last is the pad. */
async function padOpening(page: Page, mins: number): Promise<void> {
  await page.addInitScript(plugInPad);
  const hands = await playOpening(page, mins, PAD_PLAYER);
  expect(hands.log.events).toMatchObject({ keys: 0, clicks: 0, moves: 0 });
  expect(hands.log.events.pad ?? 0).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.state().device)).toBe('pad');
}

test('the first five minutes on a gamepad agree with the headless reference @check', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  await padOpening(page, 5);
});

test('the first fifteen minutes on a gamepad agree with the headless reference', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await padOpening(page, 15);
});
