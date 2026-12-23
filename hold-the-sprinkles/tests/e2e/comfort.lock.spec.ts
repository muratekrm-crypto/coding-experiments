// The comfort controls under a real pointer lock (docs/SPEC.md, "Hands" and "Pointer lock"; job M6-23), in
// full Chromium (*.lock.spec.ts), where the lock is the browser's own. The game asks for unaccelerated
// movement first; a browser that refuses it (the request rejected with NotSupportedError, as Chromium does
// where the platform has no raw input) gets the plain request, and the game holds the pointer all the same.
// Under the lock the turn is exactly proportional to the mouse's movement, quick or slow, in one move or
// many. The refusal is put in by a script before the page loads; every press and move is real input.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the camera and the page.
test.use({ paint: 'looked at' });

/** Radians per pixel of mouse movement at sensitivity 50 (src/app/controls.ts). */
const RAD_PER_PX = 0.0016;

interface St {
  locked: boolean;
  context: string;
  camera: { yaw: number; pitch: number };
}

type LockWindow = Window & { __lockAsks?: string[] };

const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const turn = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

test('pointer lock: a refused request for unaccelerated movement falls back to the plain one, and under the lock the turn is exactly proportional to the mouse', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as LockWindow;
    w.__lockAsks = [];
    const real = Element.prototype.requestPointerLock;
    Element.prototype.requestPointerLock = function (this: Element, opts?: { unadjustedMovement?: boolean }): Promise<void> {
      if (opts?.unadjustedMovement) {
        w.__lockAsks!.push('unadjusted: refused');
        queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
        return Promise.reject(new DOMException('unadjusted movement is not supported here', 'NotSupportedError'));
      }
      w.__lockAsks!.push('plain');
      return real.call(this) as Promise<void>;
    } as typeof Element.prototype.requestPointerLock;
  });
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.mouse.move(640, 400);
  await page.getByRole('button', { name: /clock in/i }).click();
  await page.waitForFunction(() => document.pointerLockElement !== null, null, { timeout: 10_000 });
  await expect.poll(async () => (await state(page)).locked).toBe(true);
  expect(await page.evaluate(() => (window as LockWindow).__lockAsks)).toEqual(['unadjusted: refused', 'plain']);
  // the refusal did not drop the game into drag-to-look: it holds the pointer and plays
  expect(await page.evaluate(() => document.pointerLockElement?.tagName)).toBe('CANVAS');
  expect((await state(page)).context).toBe('play');

  // under the lock: 200 pixels to the right in one move, in forty, and over ten frames all turn the same
  const tick = (): Promise<void> => page.evaluate(() => window.__hts!.advance(1 / 60, 60, { drawEvery: 1e9 }));
  // the pointer back to a known place (the click was on the button), and that movement spent
  await page.mouse.move(640, 400);
  await page.waitForTimeout(100);
  await tick();
  let x = 640;
  const turned = async (moves: number[]): Promise<number> => {
    const a = await state(page);
    for (const dx of moves) {
      x += dx;
      await page.mouse.move(x, 400);
    }
    // the moves reach the page before the frame that reads them
    await page.waitForTimeout(100);
    await tick();
    return turn(a.camera.yaw, (await state(page)).camera.yaw);
  };
  expect(await turned([200])).toBeCloseTo(200 * RAD_PER_PX, 9);
  expect(await turned(Array.from({ length: 40 }, () => -5))).toBeCloseTo(-200 * RAD_PER_PX, 9);
  const a = await state(page);
  for (let i = 0; i < 10; i++) {
    x += 20;
    await page.mouse.move(x, 400);
    await page.waitForTimeout(30);
    await tick();
  }
  await page.waitForTimeout(100);
  await tick();
  expect(turn(a.camera.yaw, (await state(page)).camera.yaw)).toBeCloseTo(200 * RAD_PER_PX, 9);
  await page.evaluate(() => document.exitPointerLock());
});
