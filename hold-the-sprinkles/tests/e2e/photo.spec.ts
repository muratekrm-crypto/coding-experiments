// Photo mode (docs/SPEC.md, stretch goals: "a photo mode"; job S-3; src/app/photomode.ts, src/ui/photomode.ts), by hand:
// opened with its key and from the break card, flown with the keys, the mouse and the pad, a picture taken and read back
// from the file, and left again to where it came from. All the while the world stands still: not a tick, and the state's
// hash the same. The camera's limits at every step, furniture included, are tests/rules/photomode.test.ts; under the
// browser's own pointer lock, photo.lock.spec.ts.

import { readFileSync } from 'node:fs';
import type { Download, Page } from '@playwright/test';
import { PHOTO } from '../../src/app/photomode.ts';
import { V_MAX } from '../../src/sim/geom.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { LAST_ONE, PLUCK } from './stage.ts';
import { PAD, padHold, padIdle, padPress, padStick, padTrigger, plugInPad } from './pad.ts';

interface St {
  tick: number;
  screen: string | null;
  overlay: string;
  context: string;
  onBreak: boolean;
  running: boolean;
  player: { u: number; v: number };
  camera: { yaw: number; pitch: number };
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const camera = (page: Page) => page.evaluate(() => window.__hts!.photo()!);
const hashOf = (page: Page): Promise<string> => page.evaluate(() => window.__hts!.hash());
/** Frames of the game's own loop with the clock frozen, none of them drawn. */
const frames = (page: Page, secs = 0.1, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { noDraw: true }), [secs, fps] as const);
/** One frame, drawn. */
const drawn = (page: Page): Promise<void> => page.evaluate(() => window.__hts!.advance(1 / 60, 60));
const seen = (page: Page, sel: string): Promise<boolean> => page.locator(sel).isVisible();

const AT_WORK = { screen: null, overlay: 'none', context: 'play', onBreak: false, running: true };
const PROMPT = { screen: null, overlay: 'prompt', context: 'menu', onBreak: false, running: true };
const ON_BREAK = { screen: null, overlay: 'resume', context: 'menu', onBreak: true, running: false };
const OPEN = { screen: 'photo', overlay: 'none', context: 'menu', running: false };

/** Three hours into the shift (the glaze bare, pieces left at the edge), at work with the clock frozen. */
async function atWork(page: Page, stage = '', fixture = '3h'): Promise<void> {
  await page.addInitScript(plugInPad);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await page.evaluate(([code, f]) => new Function('h', 'f', code)(window.__hts!, f), [`h.fixture(f); h.overlay('none'); h.command({ t: 'tool', tool: 0 }); ${stage}; h.advance(1, 10, { noDraw: true });`, fixture]);
  expect(await state(page)).toMatchObject(AT_WORK);
}

/** The shutter's file: pressed by `press`, the frame it waits for drawn. */
async function taken(page: Page, press: () => Promise<void>): Promise<Download> {
  const file = page.waitForEvent('download');
  await press();
  await drawn(page);
  const d = await file;
  await page.waitForFunction(() => !window.__hts!.photo()!.busy);
  return d;
}

/** What a saved picture holds, read by the browser: its size, its colours, and how far it is from the canvas drawn again without anything of the page over it. */
async function look(page: Page, d: Download) {
  const bytes = readFileSync(await d.path());
  expect([...bytes.subarray(0, 8)], 'a PNG').toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return page.evaluate(async (b64) => {
    const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const gl = document.querySelector('canvas')!;
    const read = (from: CanvasImageSource, w: number, h: number): Uint8ClampedArray => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d')!;
      g.drawImage(from, 0, 0);
      return g.getImageData(0, 0, w, h).data;
    };
    const { width: w, height: h } = im;
    const px = read(im, w, h);
    window.__hts!.draw();
    const world = read(gl, w, h);
    const colours = new Set<number>();
    let clear = 0;
    // pixels unlike the world's, inside the border's place and in it, and how many of the border's are plain white
    let inside = 0;
    let edge = 0;
    let edgeAll = 0;
    let white = 0;
    let dark = 0;
    const short = Math.min(w, h);
    const side = Math.round(short * 0.03);
    const foot = Math.round(short * 0.11);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        colours.add((px[i] >> 3) * 1024 + (px[i + 1] >> 3) * 32 + (px[i + 2] >> 3));
        if (px[i + 3] !== 255) clear++;
        const off = Math.abs(px[i] - world[i]) + Math.abs(px[i + 1] - world[i + 1]) + Math.abs(px[i + 2] - world[i + 2]) > 24;
        if (x >= side && x < w - side && y >= side && y < h - foot) inside += off ? 1 : 0;
        else {
          edgeAll++;
          if (off) edge++;
          if (px[i] + px[i + 1] + px[i + 2] === 765) white++;
          if (px[i] + px[i + 1] + px[i + 2] < 200) dark++;
        }
      }
    return { size: [w, h], canvas: [gl.width, gl.height], colours: colours.size, clear, inside, edge: edge / edgeAll, white: white / edgeAll, dark };
  }, bytes.toString('base64'));
}

test('its key opens photo mode at work: the display goes, the keys and the mouse fly it while not a tick passes, and its key or Escape goes back to work as it was', async ({ page }) => {
  await atWork(page);
  const was = await state(page);
  const hash = await hashOf(page);
  await page.keyboard.press('KeyP');
  await drawn(page);
  expect(await state(page)).toMatchObject(OPEN);
  expect(await seen(page, '.hud')).toBe(false);
  expect(await page.locator('.photomode .pm-btn:visible').allInnerTexts()).toEqual(['1 Border: none', 'E Take the picture', 'Esc Back'].map((s) => expect.stringMatching(new RegExp(s.replace(' ', '\\s*')))));
  expect(await layoutProblems(page)).toEqual([]);
  // from the player's eyes, looking where they looked
  const eyes = await camera(page);
  expect(eyes.away).toBeLessThan(0.05);
  expect(eyes.h).toBeGreaterThan(1);
  expect(Math.abs(Math.atan2(Math.sin(eyes.yaw - was.camera.yaw), Math.cos(eyes.yaw - was.camera.yaw)))).toBeLessThan(0.02);
  expect(eyes.pitch).toBeCloseTo(was.camera.pitch, 1);
  // it stays where it is by itself
  await frames(page, 2);
  expect(await camera(page)).toEqual(eyes);
  // each walking key its own way, and back
  const moved = async (key: string, secs = 0.5): Promise<{ ahead: number; right: number; up: number }> => {
    const a = await camera(page);
    await page.keyboard.down(key);
    await frames(page, secs);
    await page.keyboard.up(key);
    await frames(page);
    const b = await camera(page);
    const du = Math.atan2(Math.sin(b.u - a.u), Math.cos(b.u - a.u)) * 170;
    const dv = (b.v - a.v) * 57;
    const [c, s] = [Math.cos(a.yaw), Math.sin(a.yaw)];
    return { ahead: du * c + dv * s, right: du * s - dv * c, up: b.h - a.h };
  };
  const [w, d, s, a] = [await moved('KeyW'), await moved('KeyD'), await moved('KeyS'), await moved('KeyA')];
  expect(w.ahead).toBeGreaterThan(1);
  expect(Math.abs(w.right)).toBeLessThan(0.2);
  expect(d.right).toBeGreaterThan(1);
  expect(s.ahead).toBeLessThan(-1);
  expect(a.right).toBeLessThan(-1);
  for (const m of [w, d, s, a]) expect(Math.abs(m.up)).toBeLessThan(1e-9);
  expect((await moved('Space')).up).toBeGreaterThan(0.8);
  expect((await moved('ShiftLeft')).up).toBeLessThan(-0.8);
  // the mouse turns it (dragged: this browser refuses the pointer), the wheel narrows and widens the picture
  const b = await camera(page);
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(600, 340, { steps: 4 });
  await page.mouse.up();
  await frames(page);
  const c = await camera(page);
  expect(c.yaw).toBeLessThan(b.yaw - 0.05);
  expect(c.pitch).toBeLessThan(b.pitch - 0.02);
  expect(c.taken, 'dragging takes no picture').toBe(0);
  await page.mouse.wheel(0, -100);
  await frames(page);
  const near = (await camera(page)).hfov;
  expect(near).toBeCloseTo(c.hfov / PHOTO.notch, 5);
  await page.mouse.wheel(0, 100);
  await frames(page);
  expect((await camera(page)).hfov).toBeCloseTo(c.hfov, 5);
  // nothing of the shift moved
  const now = await state(page);
  expect([now.tick, now.player, now.camera]).toEqual([was.tick, was.player, was.camera]);
  expect(await hashOf(page)).toBe(hash);
  // its key closes it, back to work with the view as it was; Escape too (the click a browser wants for the pointer after it)
  await page.keyboard.press('KeyP');
  expect(await state(page)).toMatchObject({ ...AT_WORK, camera: was.camera });
  expect(await page.evaluate(() => window.__hts!.photo())).toBeNull();
  expect(await seen(page, '.hud')).toBe(true);
  await page.keyboard.press('KeyP');
  await frames(page);
  expect(await state(page)).toMatchObject(OPEN);
  await page.keyboard.press('Escape');
  expect(await state(page)).toMatchObject(PROMPT);
  await page.click('.overlay .btn');
  await frames(page, 0.5);
  const after = await state(page);
  expect(after).toMatchObject(AT_WORK);
  expect(after.tick, 'the world goes on').toBeGreaterThan(was.tick);
});

test('photo mode from the break card, by its button and by its key, goes back to the break card', async ({ page }) => {
  await atWork(page);
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await state(page)).toMatchObject(ON_BREAK);
  const { tick } = await state(page);
  for (const [open, leave] of [
    [() => page.click('.overlay-action[data-pause="photo"]'), () => page.keyboard.press('Escape')],
    [() => page.keyboard.press('KeyP'), () => page.click('.pm-btn[data-pm="back"]')],
    [() => page.click('.overlay-action[data-pause="photo"]'), () => page.keyboard.press('KeyP')],
  ] as const) {
    await open();
    await frames(page);
    expect(await state(page)).toMatchObject({ ...OPEN, onBreak: true });
    await expect(page.locator('.overlay')).toBeHidden();
    await page.keyboard.down('KeyW');
    await frames(page, 0.5);
    await page.keyboard.up('KeyW');
    expect((await camera(page)).away).toBeGreaterThan(0.5);
    await leave();
    await frames(page);
    expect(await state(page)).toMatchObject({ ...ON_BREAK, tick });
  }
});

test('the camera keeps to its limits whichever way it is flown, and comes back inside them', async ({ page }) => {
  test.setTimeout(120_000);
  await atWork(page);
  const hash = await hashOf(page);
  await page.keyboard.press('KeyP');
  await page.keyboard.down('Space');
  await frames(page, 6);
  await page.keyboard.up('Space');
  expect((await camera(page)).h).toBe(PHOTO.high);
  let edges = 0;
  for (let k = 0; k < 8; k++) {
    await page.evaluate((yaw) => {
      const { player } = window.__hts!.state() as unknown as St;
      window.__hts!.photoPut({ u: player.u, v: player.v, yaw, pitch: -0.3 });
    }, (k * Math.PI) / 4);
    await page.keyboard.down('KeyW');
    // two hundred steps, looked at every twenty
    for (let i = 0; i < 10; i++) {
      await frames(page, 1);
      const c = await camera(page);
      expect(c.away).toBeLessThanOrEqual(PHOTO.reach + 1e-6);
      expect(Math.abs(c.v)).toBeLessThanOrEqual(V_MAX);
      expect(c.h).toBe(PHOTO.high);
    }
    await page.keyboard.up('KeyW');
    if ((await camera(page)).away > PHOTO.reach - 0.01) edges++;
  }
  expect(edges, 'ways it came to the end of its reach').toBeGreaterThan(5);
  await page.keyboard.down('ShiftLeft');
  await frames(page, 6);
  await page.keyboard.up('ShiftLeft');
  expect((await camera(page)).h).toBe(PHOTO.low);
  for (const [dir, most] of [[-100, PHOTO.narrow], [100, PHOTO.wide]] as const) {
    for (let i = 0; i < 25; i++) await page.mouse.wheel(0, dir);
    await frames(page);
    expect((await camera(page)).hfov).toBeCloseTo(most, 9);
  }
  // put past them, a step brings it back
  await page.evaluate(() => window.__hts!.photoPut({ u: 2, v: 3, h: 90, hfov: 60 }));
  await frames(page);
  const c = await camera(page);
  expect([c.away <= PHOTO.reach + 1e-6, Math.abs(c.v) <= V_MAX, c.h]).toEqual([true, true, PHOTO.high]);
  expect(await hashOf(page)).toBe(hash);
});

test('the four buttons of its bar: the border, the player at the wheel, a picture of the canvas alone in its own size, and Back', async ({ page }) => {
  test.setTimeout(180_000);
  await atWork(page, `h.teleport(6 / 170, 0.1); h.command({ t: 'tool', tool: 4 });`);
  await page.keyboard.press('KeyP');
  // beside the wheel, looking at it
  await page.evaluate(() => {
    const { player } = window.__hts!.state() as unknown as St;
    window.__hts!.photoPut({ u: player.u + 3 / 170, v: player.v + 2 / 57, h: 1.6, yaw: Math.PI + 0.6, pitch: -0.15, hfov: 70 });
  });
  await drawn(page);
  const plain = await taken(page, () => page.click('.pm-btn[data-pm="take"]'));
  expect(plain.suggestedFilename()).toBe('hold-the-sprinkles-slot-1-photo-3h00m.png');
  await expect(page.locator('.pm-said')).toHaveText("It is with the browser's downloads: hold-the-sprinkles-slot-1-photo-3h00m.png");
  const a = await look(page, plain);
  expect(a.size).toEqual(a.canvas);
  expect(a.colours, 'not one colour').toBeGreaterThan(200);
  expect(a.clear, 'see-through pixels').toBe(0);
  expect([a.inside, a.edge], 'pixels that are not the world alone').toEqual([0, 0]);
  // the player out of it: the picture is another one, and says so on the button
  await page.click('.pm-btn[data-pm="you"]');
  await expect(page.locator('.pm-btn[data-pm="you"]')).toContainText('You: out of it');
  expect((await camera(page)).driver).toBe(false);
  const empty = await taken(page, () => page.click('.pm-btn[data-pm="take"]'));
  expect(empty.suggestedFilename()).toBe('hold-the-sprinkles-slot-1-photo-3h00m-2.png');
  expect((await look(page, empty)).inside).toBe(0);
  await page.click('.pm-btn[data-pm="you"]');
  await drawn(page);
  expect((await look(page, empty)).inside, 'pixels the figure takes').toBeGreaterThan(500);
  // with the border: the world inside it as before, white round it, and dark words at its foot
  await page.click('.pm-btn[data-pm="border"]');
  await expect(page.locator('.pm-btn[data-pm="border"]')).toContainText('Border: white');
  expect(await seen(page, '.pm-border')).toBe(true);
  expect(await layoutProblems(page)).toEqual([]);
  const b = await look(page, await taken(page, () => page.click('.pm-btn[data-pm="take"]')));
  expect(b.size).toEqual(b.canvas);
  expect(b.inside).toBe(0);
  expect(b.white).toBeGreaterThan(0.75);
  expect(b.dark, 'the words').toBeGreaterThan(300);
  // the line goes by itself; Back is back at work, and the border is kept for the next time
  await frames(page, 7);
  await expect(page.locator('.pm-said')).toBeHidden();
  await page.click('.pm-btn[data-pm="back"]');
  expect((await state(page)).screen).toBeNull();
  await page.evaluate(() => window.__hts!.overlay('none'));
  await page.keyboard.press('KeyP');
  await expect(page.locator('.pm-btn[data-pm="border"]')).toContainText('Border: white');
  // and by their keys
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit2');
  expect(await camera(page)).toMatchObject({ border: false, driver: false });
  const n = (await camera(page)).taken;
  await taken(page, () => page.keyboard.press('KeyE'));
  expect((await camera(page)).taken).toBe(n + 1);
});

test('the pad alone opens photo mode from the break card, flies it, looks, zooms, sets it, takes a picture and leaves', async ({ page }) => {
  test.setTimeout(120_000);
  await atWork(page, `h.teleport(6 / 170, 0.1); h.command({ t: 'tool', tool: 4 });`);
  await padPress(page, PAD.MENU);
  await frames(page);
  expect(await state(page)).toMatchObject(ON_BREAK);
  const hash = await hashOf(page);
  for (let i = 0; i < 8 && (await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.pause)) !== 'photo'; i++) await padPress(page, PAD.DOWN);
  await padPress(page, PAD.A);
  await frames(page);
  expect(await state(page)).toMatchObject({ ...OPEN, onBreak: true });
  // the bar names the pad's buttons
  const bar = await page.locator('.pm-bar').innerText();
  for (const cap of ['RT', 'LT', 'LB', 'RB', 'X', 'Y', 'A', 'B']) expect(bar).toContain(cap);
  expect(bar).not.toContain('Esc');
  expect(await layoutProblems(page)).toEqual([]);
  const a = await camera(page);
  expect(a.taken, 'the press that opened it takes nothing').toBe(0);
  await padStick(page, 'L', 0, -1);
  await frames(page, 0.5);
  await padIdle(page);
  const b = await camera(page);
  expect(b.away - a.away !== 0 && Math.hypot((b.u - a.u) * 170, (b.v - a.v) * 57) > 1).toBe(true);
  await padStick(page, 'R', 1, 0);
  await frames(page, 0.3);
  await padIdle(page);
  expect((await camera(page)).yaw).toBeLessThan(b.yaw - 0.1);
  await padTrigger(page, 'RT', 1);
  await frames(page, 0.4);
  await padIdle(page);
  const up = (await camera(page)).h;
  expect(up).toBeGreaterThan(b.h + 0.5);
  await padTrigger(page, 'LT', 1);
  await frames(page, 0.4);
  await padIdle(page);
  expect((await camera(page)).h).toBeLessThan(up - 0.5);
  await padHold(page, PAD.LB);
  await frames(page, 0.5);
  await padIdle(page);
  const near = (await camera(page)).hfov;
  expect(near).toBeLessThan(b.hfov * 0.8);
  await padHold(page, PAD.RB);
  await frames(page, 0.5);
  await padIdle(page);
  expect((await camera(page)).hfov).toBeGreaterThan(near * 1.2);
  await padPress(page, PAD.X);
  await padPress(page, PAD.Y);
  expect(await camera(page)).toMatchObject({ border: true, driver: false });
  const d = await taken(page, () => padPress(page, PAD.A));
  expect((await look(page, d)).white).toBeGreaterThan(0.75);
  expect(await hashOf(page)).toBe(hash);
  await padPress(page, PAD.B);
  await frames(page);
  expect(await state(page)).toMatchObject(ON_BREAK);
  await padPress(page, PAD.B);
  await frames(page);
  expect(await state(page)).toMatchObject(AT_WORK);
});

test('the frame winks as a picture is taken, never with reduced flashing or reduced motion', async ({ page }) => {
  await atWork(page);
  await page.keyboard.press('KeyP');
  const winks = async (set: Record<string, boolean>): Promise<boolean> => {
    await page.evaluate((s) => {
      window.__hts!.settings(s);
      document.querySelector('.pm-wink')!.classList.remove('go');
    }, set);
    // (asked as it is pressed: it lasts 180 ms)
    const went = page.evaluate(() => {
      const e = document.querySelector('.pm-wink')!;
      return new Promise<boolean>((resolve) => {
        document.querySelector('.pm-btn[data-pm="take"]')!.addEventListener('click', () => queueMicrotask(() => resolve(e.getAnimations().length > 0)), { once: true });
      });
    });
    await taken(page, () => page.click('.pm-btn[data-pm="take"]'));
    return went;
  };
  expect(await winks({ reduceFlashing: false, reducedMotion: false })).toBe(true);
  expect(await winks({ reduceFlashing: true, reducedMotion: false })).toBe(false);
  expect(await winks({ reduceFlashing: false, reducedMotion: true })).toBe(false);
});

test('photo mode looks by the look settings, and its key can be bound to another', async ({ page }) => {
  await atWork(page);
  await page.keyboard.press('KeyP');
  const drag = async (set: Record<string, unknown>): Promise<[number, number]> => {
    await page.evaluate((s) => window.__hts!.settings(s), set);
    const a = await camera(page);
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(540, 330, { steps: 3 });
    await page.mouse.up();
    await frames(page);
    const b = await camera(page);
    return [b.yaw - a.yaw, b.pitch - a.pitch];
  };
  const [x, y] = await drag({ mouseSens: 50, invertYMouse: false });
  const [x2, y2] = await drag({ mouseSens: 100, invertYMouse: true });
  expect(x2 / x).toBeCloseTo(2, 1);
  expect(y2 / y).toBeCloseTo(-2, 1);
  await page.keyboard.press('KeyP');
  await page.evaluate(() => window.__hts!.settings({ bindings: { photo: ['key:KeyO'] } }));
  await page.keyboard.press('KeyP');
  expect((await state(page)).screen).toBeNull();
  await page.keyboard.press('KeyO');
  expect((await state(page)).screen).toBe('photo');
});

test('photo mode opens neither while something is staged or put down, nor on a ride, nor over another screen, and the card says so', async ({ page }) => {
  test.setTimeout(120_000);
  await atWork(page, '', '2h');
  const shut = async (why: string): Promise<void> => {
    await page.keyboard.press('KeyP');
    await frames(page);
    expect(await page.evaluate(() => window.__hts!.photo()), why).toBeNull();
  };
  await page.keyboard.press('KeyH');
  await shut('over the Handbook');
  expect((await state(page)).screen).toBe('handbook');
  await page.keyboard.press('KeyH');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.overlay('none');
    if (!h.command({ t: 'pickup', kind: 'inlet', index: h.inletsAt().map((x) => x[2]).lastIndexOf(1) })) throw new Error('no placed inlet to take up');
    h.teleport(7 / 170, 1.5 / 57);
    h.startPlacing('inlet');
    h.advance(0.3, 10, { noDraw: true });
  });
  await shut('something being put down');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen('catalog');
    h.screen(null);
    h.overlay('none');
    const at = h.inletsAt();
    h.teleport(at[0][0] + 1.3 / 170, at[0][1] + 0.4 / 57);
    h.advance(0.2, 10, { noDraw: true });
    if (!h.command({ t: 'tube', to: at.length - 1 })) throw new Error('the ride was refused');
    h.advance(0.2, 20, { noDraw: true });
  });
  await shut('down a tube');
  // a break in the middle of the ride: the button is there and off
  await page.keyboard.press('Escape');
  await frames(page);
  expect(await state(page)).toMatchObject(ON_BREAK);
  await expect(page.locator('.overlay-action[data-pause="photo"]')).toBeDisabled();
  await shut('a break during the ride');
  await page.evaluate(() => {
    window.__hts!.overlay('none');
    window.__hts!.advance(6, 20, { noDraw: true });
  });
  await page.keyboard.press('KeyP');
  await frames(page);
  expect((await state(page)).screen, 'once the ride is over').toBe('photo');
});

test('photo mode does not open during the cold open, nor from the title', async ({ page }) => {
  await page.goto('./?test=1&fresh&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.getByText(/clock in/i).first().click();
  await frames(page, 2);
  await page.keyboard.press('KeyP');
  await frames(page, 0.1);
  expect(await page.evaluate(() => window.__hts!.photo())).toBeNull();
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await page.keyboard.press('KeyP');
  expect(await page.evaluate(() => window.__hts!.openScreen())).toBeNull();
});

test('photo mode does not open in the silence after the last sprinkle, nor while the ending is staged; before, between and after it does', async ({ page }) => {
  test.setTimeout(180_000);
  await atWork(page, '', 'lastCall');
  const run = (code: string): Promise<void> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
  const opens = async (): Promise<boolean> => {
    await page.keyboard.press('KeyP');
    await frames(page);
    return page.evaluate(() => window.__hts!.photo() !== null);
  };
  await run(`for (let i = 0; i < 300 && h.state().lastCall < 0; i++) h.advance(0.1, 10, { noDraw: true }); ${LAST_ONE};`);
  // the last one alone in its spotlight can be photographed; the silence as it is plucked is not cut into; the wait for the bell can
  expect(await opens(), 'the last one').toBe(true);
  await page.keyboard.press('KeyP');
  await run(`h.overlay('none')`);
  const [pluck, silence] = PLUCK.split('h.advance(1.8, 18);');
  expect(silence).toBeTruthy();
  await run(pluck);
  expect(await opens(), 'in the silence').toBe(false);
  await run(`h.advance(1.8, 18, { noDraw: true }); ${silence}`);
  expect(await opens(), 'the bell due').toBe(true);
  await page.keyboard.press('KeyP');
  await run(`h.overlay('none')`);
  await run(`if (!h.command({ t: 'bell' })) throw new Error('no bell'); h.advance(1, 20, { noDraw: true });`);
  expect(await opens(), 'the plate on its way up').toBe(false);
  await run(`for (let i = 0; i < 120 && h.openScreen() !== 'ending'; i++) h.advance(0.5, 20, { noDraw: true }); if (h.openScreen() !== 'ending') throw new Error('no receipt'); h.screen(null); h.overlay('none'); h.advance(0.5, 20, { noDraw: true });`);
  expect(await opens(), 'at the party after it').toBe(true);
});

test('at the largest text size, in the longest words, the bar at the Glazier and the line over it are all in view and apart', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await atWork(page, `h.command({ t: 'tool', tool: 4 });`);
  await page.evaluate(() => {
    window.__hts!.settings({ textScale: 150 });
    window.__hts!.locale('pseudo');
  });
  await page.keyboard.press('KeyP');
  await page.keyboard.press('Digit1');
  await taken(page, () => page.keyboard.press('KeyE'));
  await expect(page.locator('.pm-said')).toBeVisible();
  expect(await layoutProblems(page)).toEqual([]);
  for (const e of await page.locator('.pm-said, .pm-hint, .pm-btn:visible').all()) {
    const b = (await e.boundingBox())!;
    expect([b.x >= 0, b.y >= 0, b.x + b.width <= 1280, b.y + b.height <= 720]).toEqual([true, true, true, true]);
  }
});
