// A new shift's cold open (job M6-8; docs/SPEC.md, "The opening"; ONB-001, ONB-002), in the headless shell
// with real clicks and keys. New Shift on the title plays it: the order ticket prints on the rail (TABLE 7 ·
// 1 DONUT, GLAZED · HOLD THE SPRINKLES), the red stamp lands on it (SPRINKLES NOT HELD), the camera lifts
// to show the whole donut while the counter rolls up to 31,415,926, comes down to the player's own eyes at
// the Pass, and the tweezers are put in the hand; control begins there, within 20 seconds. The world waits
// (no tick) until control begins. Any key, click or button skips it at once, and the press that skipped does
// nothing in the game. Continue never plays it. With reduced motion the camera only cuts (behind plain
// fades); with reduce flashing the stamp does not flash.
//
// Test pages (`?test`) start their shifts at work unless they ask for the cold open with `&coldopen`; with
// `?fresh&coldopen` the clock-in card's click plays it, as New Shift does. The display clock is frozen and
// the game's own frame function is run by the test (`advance`), a tenth of a second at a time.
//
// HTS_COLDOPEN_SHOTS=1 also writes pictures of the cold open at the `high` preset to artifacts/cold-open/
// (docs/screenshots/m6/cold-open/README.md).

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { COLD_OPEN, COLD_OPEN_CALM } from '../../src/content/coldopen.ts';
import { SPAWN } from '../../src/content/pass.ts';
import { TOOL_TWEEZERS } from '../../src/content/tools.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/index.ts';
import { expect, test } from './fixtures.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the camera, the page and the state.
test.use({ paint: 'looked at' });

const TOTAL = 31_415_926;
/** Frames a second while the test runs the cold open (each call to advance is one frame of a tenth of a second). */
const FPS = 10;

interface Cold {
  t: number;
  print: number;
  stamp: number;
  flash: number;
  jolt: number;
  hand: number;
  count: number;
  fade: number;
  end: number;
}

interface Sample {
  tick: number;
  running: boolean;
  overlay: string;
  context: string;
  screen: string | null;
  tool: number;
  plucked: number;
  buttons: number;
  coldDue: boolean;
  cold: Cold | null;
  u: number;
  v: number;
  yaw: number;
  pitch: number;
  cam: [number, number, number];
  fwd: [number, number, number];
  hand: number;
  paper: number;
  stampShown: number;
  counter: string;
  quiet: boolean;
  coldClass: boolean;
}

/** Everything the tests read, after the frame just run. */
async function sample(page: Page): Promise<Sample> {
  return page.evaluate(() => {
    const h = window.__hts!;
    const s = h.state() as Record<string, unknown> & { player: { u: number; v: number }; camera: { yaw: number; pitch: number }; cold: Cold | null };
    const r = h.render() as Record<string, number>;
    const f = h.feedback() as { counterText: string };
    const hud = document.querySelector('.hud')!;
    return {
      tick: s.tick as number,
      running: s.running as boolean,
      overlay: s.overlay as string,
      context: s.context as string,
      screen: (s.screen as string | null) ?? null,
      tool: s.tool as number,
      plucked: s.plucked as number,
      buttons: s.buttons as number,
      coldDue: s.coldDue as boolean,
      cold: s.cold,
      u: s.player.u,
      v: s.player.v,
      yaw: s.camera.yaw,
      pitch: s.camera.pitch,
      cam: [r.camX, r.camY, r.camZ] as [number, number, number],
      fwd: [r.fwdX, r.fwdY, r.fwdZ] as [number, number, number],
      hand: r.hand,
      paper: r.coldPaper,
      stampShown: r.coldStamp,
      counter: f.counterText,
      quiet: hud.classList.contains('cold-quiet'),
      coldClass: hud.classList.contains('cold-open'),
    };
  });
}

async function frame(page: Page, n = 1): Promise<Sample> {
  await page.evaluate(([k, fps]) => window.__hts!.advance(k / fps, fps), [n, FPS]);
  return sample(page);
}

const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => (window.__hts!.feedback() as { sounds: Record<string, number> }).sounds);
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The title with no shift saved; the display clock frozen, so the cold open moves only with the test's frames. */
async function openTitle(page: Page, preset = 'test'): Promise<void> {
  await page.goto(`./?test=1&coldopen&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.evaluate(() => window.__hts!.freeze(true));
}

/** New Shift, by a real click: the shift begins and its cold open is up, not a frame of it played yet. */
async function newShift(page: Page): Promise<Sample> {
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  return sample(page);
}

/** The clock-in card of `?fresh&coldopen`, clicked for real: the cold open starts. */
async function clockIn(page: Page): Promise<Sample> {
  await page.goto('./?test=1&fresh&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  const card = await sample(page);
  expect(card.overlay).toBe('start');
  // the card is up and the cold open is due: the world waits already
  expect(card.coldDue).toBe(true);
  expect(card.running).toBe(false);
  await page.getByRole('button', { name: /clock in/i }).click();
  const s = await sample(page);
  expect(s.cold).not.toBeNull();
  return s;
}

/** Control has begun at the Pass: the player's own view at the spawn, the tweezers in hand, the world running. */
async function expectControlAtPass(page: Page, s: Sample): Promise<void> {
  expect(s.cold).toBeNull();
  expect(s.tool).toBe(TOOL_TWEEZERS);
  expect(s.u).toBeCloseTo(SPAWN.x / R_MAJOR, 9);
  expect(s.v).toBeCloseTo(SPAWN.y / R_TUBE, 9);
  expect(s.yaw).toBeCloseTo(SPAWN.yaw, 9);
  expect(s.pitch).toBeCloseTo(SPAWN.pitch, 9);
  expect(s.running).toBe(true);
  // the picture and the heads-up display are the game's from the next frame: the tweezers in hand, no ticket
  // or stamp of the cold open's own, the HUD whole again
  const later = await frame(page, 3);
  expect(later.tick).toBeGreaterThan(s.tick);
  expect(later.hand).toBe(1);
  expect([later.paper, later.stampShown]).toEqual([0, 0]);
  expect(later.coldClass).toBe(false);
}

test('New Shift opens with the cold open: the ticket prints, the stamp lands, the camera lifts while the counter rolls up to 31,415,926, the tweezers come to hand, and control begins at the Pass within 20 seconds, the world waiting until then', async ({ page }) => {
  // 2.7 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(360_000);
  await openTitle(page);
  const s0 = await newShift(page);
  expect(s0.cold).not.toBeNull();
  expect(s0.cold!.end).toBe(COLD_OPEN.end);
  expect(s0.tick).toBe(0);
  expect(s0.running).toBe(false);
  expect(s0.overlay).toBe('none');
  expect(s0.context).toBe('menu');

  const seen: Sample[] = [];
  let s = s0;
  let t = 0;
  while (s.cold && t < 25) {
    s = await frame(page);
    t += 1 / FPS;
    seen.push(s);
  }
  const played = seen.filter((x) => x.cold);
  const last = played[played.length - 1];
  // the heads-up display shows nothing but the counter (and the skip key) while it plays
  for (const x of played) expect(x.coldClass).toBe(true);
  console.log(`cold open over after ${t.toFixed(1)} s of frames (${played.length} frames of it)`);
  // it ends on its own, within 20 seconds
  expect(s.cold).toBeNull();
  expect(t).toBeLessThanOrEqual(20);
  expect(t).toBeGreaterThanOrEqual(COLD_OPEN.end - 0.05);
  // the world waited: not one tick while it played
  for (const x of played) {
    expect(x.tick).toBe(0);
    expect(x.running).toBe(false);
  }

  // the ticket prints on the rail (the paper drawn while it comes out), then the stamp lands on it
  const printing = played.filter((x) => x.cold!.print > 0 && x.cold!.print < 1);
  expect(printing.length).toBeGreaterThan(5);
  // (the paper is drawn as far out as the print has come)
  for (const x of printing) expect(x.paper).toBeCloseTo(x.cold!.print, 9);
  const landed = played.findIndex((x) => x.cold!.stamp === 1);
  expect(landed).toBeGreaterThan(0);
  expect(played[landed].cold!.print).toBe(1);
  expect(played[landed].paper).toBe(1);
  expect(played[landed].stampShown).toBe(1);
  expect(played.slice(0, landed).some((x) => x.cold!.stamp > 0 && x.cold!.stamp < 1)).toBe(true);

  // the camera lifts away from the ticket to show the donut, and comes back down
  const start = played[0].cam;
  const far = Math.max(...played.map((x) => dist(x.cam, start)));
  console.log(`the camera rose to ${far.toFixed(1)} m from where it began`);
  expect(far).toBeGreaterThan(400);
  const top = played.findIndex((x) => dist(x.cam, start) === far);
  expect(top).toBeGreaterThan(landed);

  // the counter is hidden until the lift, then rolls up without going back, to exactly 31,415,926
  const firstShown = played.findIndex((x) => !x.quiet);
  expect(firstShown).toBeGreaterThan(landed);
  expect(played[firstShown].cold!.t).toBeGreaterThanOrEqual(COLD_OPEN.lift[0] - 1e-9);
  const counts = played.map((x) => x.cold!.count);
  for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
  expect(counts[0]).toBeLessThan(TOTAL / 100);
  expect(last.cold!.count).toBe(TOTAL);
  expect(last.counter).toBe(String(TOTAL));
  await expect(page.locator('.hud-counter .sr-only')).toHaveText('31,415,926');

  // the tweezers come to hand at the end (no hand before that), and the camera settles on the player's eyes
  const handFrom = played.findIndex((x) => x.hand === 1);
  expect(handFrom).toBeGreaterThan(top);
  expect(played[handFrom].cold!.t).toBeGreaterThanOrEqual(COLD_OPEN.hand[0] - 1e-9);
  expect(last.cold!.hand).toBe(1);
  expect(dist(last.cam, s.cam)).toBeLessThan(0.02);

  // the sounds are the bank's own: the printer, the stamp and its thump, a whoosh, the tally, a pickup
  const heard = await sounds(page);
  console.log(`sounds: ${JSON.stringify(heard)}`);
  for (const name of ['printer', 'stamp', 'thump', 'whoosh', 'tally', 'pickup']) expect(heard[name] ?? 0, name).toBeGreaterThan(0);

  // control at the Pass; in the headless shell the pointer was refused, so dragging looks and play is on
  expect(s.overlay).toBe('none');
  expect(s.context).toBe('play');
  await expectControlAtPass(page, s);
});

test('a real key skips the cold open at once and does nothing in the game: Tab at the Supply Locker opens no catalog @check', async ({ page }) => {
  const s0 = await clockIn(page);
  const s1 = await frame(page, 15);
  expect(s1.cold!.t).toBeGreaterThan(1);
  expect(s1.tick).toBe(s0.tick);
  expect(s1.running).toBe(false);
  // Tab opens the Supply Locker at work, and the Pass is in its reach
  await page.keyboard.press('Tab');
  const s2 = await sample(page);
  expect(s2.cold).toBeNull();
  expect(s2.screen).toBeNull();
  expect(s2.tick).toBe(s0.tick);
  await expectControlAtPass(page, s2);
  const s3 = await frame(page, 5);
  expect(s3.screen).toBeNull();
  // the same key, once at work, does open it: the skip took the press and nothing else
  await page.keyboard.press('Tab');
  await frame(page);
  expect((await sample(page)).screen).toBe('catalog');
});

test('a click held through the skip does not pluck: the button counts again only once it has been let go', async ({ page }) => {
  await clockIn(page);
  await frame(page, 30);
  const canvas = page.locator('canvas#view');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const s1 = await sample(page);
  expect(s1.cold).toBeNull();
  // held for a second of play: no use
  const s2 = await frame(page, 10);
  expect(s2.tick).toBeGreaterThan(0);
  expect(s2.buttons & BTN_USE).toBe(0);
  expect(s2.plucked).toBe(0);
  await page.mouse.up();
  await frame(page);
  // pressed again, it is the tool's (so the check above could fail)
  await page.mouse.down();
  const s3 = await frame(page, 2);
  expect(s3.buttons & BTN_USE).toBe(BTN_USE);
  await page.mouse.up();
});

test('Escape skips the cold open to the click-to-resume prompt with the world running, and a second Escape opens no menu', async ({ page }) => {
  await clockIn(page);
  await frame(page, 40);
  await page.keyboard.press('Escape');
  const s1 = await sample(page);
  expect(s1.cold).toBeNull();
  expect(s1.overlay).toBe('prompt');
  expect(s1.screen).toBeNull();
  expect(s1.running).toBe(true);
  await page.keyboard.press('Escape');
  const s2 = await frame(page, 3);
  expect(s2.overlay).toBe('prompt');
  expect(s2.screen).toBeNull();
  expect(s2.tick).toBeGreaterThan(s1.tick);
  // the view is the player's own at the spawn, whatever the cold open's camera was doing
  expect(s2.yaw).toBeCloseTo(SPAWN.yaw, 9);
  expect(s2.pitch).toBeCloseTo(SPAWN.pitch, 9);
  // a click takes the prompt away: at work
  await page.click('.overlay');
  await expect.poll(async () => (await sample(page)).context).toBe('play');
});

test('Continue never plays the cold open: a saved shift opens at work where it was left', async ({ page }) => {
  await openTitle(page);
  await newShift(page);
  await page.keyboard.press('KeyQ');
  let s = await frame(page, 30);
  expect(s.cold).toBeNull();
  expect(s.tick).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
  const tick = (await sample(page)).tick;
  await openTitle(page);
  await page.click('.title-btn.continue');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  s = await sample(page);
  expect(s.cold).toBeNull();
  expect(s.tick).toBe(tick);
  expect(s.running).toBe(true);
  s = await frame(page, 3);
  expect(s.cold).toBeNull();
  expect(s.coldClass).toBe(false);
  expect(s.tick).toBeGreaterThan(tick);
});

test('a Second Helping is a new shift: it opens with the cold open too', async ({ page }) => {
  test.setTimeout(240_000);
  // a finished shift in slot 1, staged on a page that starts at work: the last one plucked, the bell rung
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), LAST_ONE);
  await page.click('.overlay');
  await expect.poll(async () => (await sample(page)).context).toBe('play');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
  await page.keyboard.press('KeyE');
  await page.evaluate(() => window.__hts!.advance(0.1, 10));
  expect(await page.evaluate(() => window.__hts!.state().endTick)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
  // the title of a page that plays it: the finished shift's card offers a Second Helping
  await openTitle(page);
  await page.click('.timecard[data-slot="1"] button[data-action="seconds"]');
  await page.click('.dialog:not(.hidden) .dialog-btn[data-answer="donut"]');
  await page.click('.dialog:not(.hidden) .dialog-btn[data-answer="seconds"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  const s0 = await sample(page);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  expect(s0.cold).not.toBeNull();
  expect(s0.tick).toBe(0);
  expect(s0.running).toBe(false);
  const s1 = await frame(page, 20);
  expect(s1.cold!.t).toBeGreaterThan(1.9);
  expect(s1.tick).toBe(0);
  // skipped like the first one
  await page.keyboard.press('Space');
  const s2 = await sample(page);
  await expectControlAtPass(page, s2);
});

test('with reduced motion the camera only cuts, twice and behind a full fade, and with reduce flashing the stamp does not flash', async ({ page }) => {
  test.setTimeout(240_000);
  await openTitle(page);
  await page.evaluate(() => window.__hts!.settings({ reducedMotion: true, reduceFlashing: true }));
  const s0 = await newShift(page);
  expect(s0.cold!.end).toBe(COLD_OPEN_CALM.end);
  const seen: Sample[] = [];
  let s = s0;
  while (s.cold) {
    s = await frame(page);
    seen.push(s);
  }
  const played = seen.filter((x) => x.cold);
  // the frames at which the camera moved at all
  const moves: number[] = [];
  for (let i = 1; i < played.length; i++) if (dist(played[i].cam, played[i - 1].cam) > 1e-6 || dist(played[i].fwd, played[i - 1].fwd) > 1e-6) moves.push(i);
  console.log(`camera moves at ${moves.map((i) => played[i].cold!.t.toFixed(1) + ' s').join(', ')}`);
  expect(moves.length).toBe(2);
  // each cut is a jump (no glide), made while the picture is covered (fully at the cut itself, which falls
  // within a frame of a tenth of a second of the ones sampled here: tests/rules/coldopen.test.ts)
  for (const i of moves) {
    expect(dist(played[i].cam, played[i - 1].cam)).toBeGreaterThan(5);
    expect(Math.max(played[i].cold!.fade, played[i - 1].cold!.fade)).toBeGreaterThan(0.7);
  }
  for (const x of played) {
    expect(x.cold!.flash).toBe(0);
    expect(x.cold!.jolt).toBe(0);
  }
  // the counter is shown without rolling, and still ends at the full count; control at the Pass
  expect(played[played.length - 1].cold!.count).toBe(TOTAL);
  await expectControlAtPass(page, s);
});

test('the cold open in pictures, at the high preset (HTS_COLDOPEN_SHOTS=1)', async ({ page }) => {
  test.skip(!process.env.HTS_COLDOPEN_SHOTS, 'pictures only on request');
  test.setTimeout(300_000);
  const out = 'artifacts/cold-open';
  mkdirSync(out, { recursive: true });
  await openTitle(page, 'high');
  await newShift(page);
  const shots: [number, string][] = [
    [1.4, '1-ticket-prints'],
    [3.2, '2-stamp-lands'],
    [6.6, '3-lift-counter'],
    [10, '4-whole-donut'],
    [14.6, '5-tweezers'],
  ];
  let at = 0;
  for (const [t, name] of shots) {
    await page.evaluate(([d, fps]) => window.__hts!.advance(d, fps, { drawEvery: 1000 }), [t - at, FPS]);
    at = t;
    const s = await sample(page);
    console.log(`${name}: ${JSON.stringify(s.cold)}`);
    await page.screenshot({ path: `${out}/${name}-1280x800.jpg`, type: 'jpeg', quality: 88 });
  }
  let s = await sample(page);
  while (s.cold) s = await frame(page);
  // the first frame of control
  expect(s.tick).toBe(0);
  await page.evaluate(() => window.__hts!.draw());
  await page.screenshot({ path: `${out}/6-control-1280x800.jpg`, type: 'jpeg', quality: 88 });
});
