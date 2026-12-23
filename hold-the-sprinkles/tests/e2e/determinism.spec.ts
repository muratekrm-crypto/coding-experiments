// Verification layer 2: the same seed and the same inputs give the same state hash in Node and in the browser.
//
// - A quick one for every check: 1,500 ticks of inputs recorded while Node plays, replayed tick by tick in the page.
// - The whole log (job M7-10): every input and every command of the reference player's first shift, from the first tick
//   to the bell, recorded in Node and replayed in the page, the hashes compared every ten minutes of the shift.
// - The build that ships (dist/, served at PROD_URL, with no hook in it): the two above run the rules as the test
//   build bundles them. Here a shift goes into the shipped build as a player's would (Import), twenty minutes away are
//   credited, and then it is played with real keys and nothing else; the shift exported from the break card has the
//   hash that Node reaches from the same file with the same commands and inputs. All a test does in that page is to
//   hand out the display's frames, so that it knows which tick each key goes down on.

import { readFileSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { SETTINGS_KEY } from '../../src/platform/settings.ts';
import { RecordMaker, fromFile, restore, toFile, type SaveRecord } from '../../src/app/save.ts';
import { RunLog } from '../../src/app/runlog.ts';
import { EN } from '../../src/content/strings/en.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { TILES, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { BTN_POUR, BTN_SPRINT, BTN_USE, SRC_ANTS, SRC_BOTS, SRC_BRUSH, SRC_POSTS, SRC_SCRAPER, SRC_TWEEZERS, applyCommand, createSim, generateWorld, hashState, neutralInput, refreshDerived, step, type Command, type InputFrame, type Sim } from '../../src/sim/index.ts';
import { Bot } from '../../tools/balance/bot.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { MODELS } from '../../tools/balance/models.ts';
import { settleTick } from '../../tools/balance/sim-run.ts';
import { aimAtNearest } from '../rules/helpers.ts';
import { PROD_URL, expect, test } from './fixtures.ts';

test('the same seed and inputs give the same state hash in Node and in the browser @check', async ({ page }) => {
  const seed = 0x5eed1234;
  const sim = createSim({ seed });
  refreshDerived(sim);
  const frames: InputFrame[] = [];
  for (let i = 0; i < 1500; i++) {
    const inp = aimAtNearest(sim) ?? neutralInput(sim.s.p.yaw);
    // wander: walk in bursts, turning slowly, with the pour button held throughout
    inp.mf = i % 160 < 45 ? 1 : 0;
    inp.ms = i % 300 < 20 ? -1 : 0;
    if (inp.mf > 0) inp.yaw = Math.sin(i * 0.013) * 3;
    inp.buttons |= BTN_POUR;
    frames.push({ ...inp });
    step(sim, inp);
    sim.ev.length = 0;
  }
  expect(31_415_926 - sim.s.remaining).toBeGreaterThan(10);
  const nodeHash = hashState(sim.s);

  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const browserHash = await page.evaluate(
    ({ seed, frames }) => {
      const h = window.__hts!;
      h.freeze(true);
      h.newGame(seed);
      for (const f of frames) h.stepTicks(1, f);
      return h.hash();
    },
    { seed, frames },
  );
  expect(browserHash).toBe(nodeHash);
});

/** Ten minutes of the shift: as much of its log as goes to the page at a time. */
const PART = 36_000;
/** The numbers of an input, in the order they are packed. */
const FIELDS = ['mf', 'ms', 'yaw', 'aimYaw', 'aimPitch', 'buttons'] as const satisfies readonly (keyof InputFrame)[];

interface Part {
  /** The inputs, FIELDS after FIELDS as 64-bit floats, in base64. */
  inputs: string;
  /** The commands, each with the tick of this part it is given before. */
  commands: [tick: number, cmd: Command, ok: boolean][];
  hash: string;
}

/** The reference player's shift on `seed` as its log: what was put in on each tick, up to the one after the bell, and the state's hash after each part. */
function* recorded(seed: number): Generator<Part, { ticks: number; commands: number }> {
  const sim = createSim({ seed, world: generateWorld(seed) });
  refreshDerived(sim);
  const bot = new Bot(sim, MODELS.steady, seed);
  let commands: Part['commands'] = [];
  let total = 0;
  let i = 0;
  bot['send'] = (cmd) => {
    const ok = applyCommand(sim, cmd);
    commands.push([i, structuredClone(cmd), ok]);
    return ok;
  };
  while (sim.s.endTick < 0) {
    const buf = new Float64Array(PART * FIELDS.length);
    commands = [];
    for (i = 0; i < PART && sim.s.endTick < 0; i++) {
      const inp = bot.tick();
      FIELDS.forEach((k, j) => (buf[i * FIELDS.length + j] = inp[k]));
      step(sim, inp);
      settleTick(sim, bot);
    }
    total += commands.length;
    yield { inputs: Buffer.from(buf.buffer, 0, i * FIELDS.length * 8).toString('base64'), commands, hash: hashState(sim.s) };
  }
  return { ticks: sim.s.tick, commands: total };
}

test("the whole log of the reference player's shift, first tick to the bell, gives the same state hashes in Node and in the browser", async ({ page }) => {
  test.setTimeout(15 * 60_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((seed) => {
    window.__hts!.freeze(true);
    window.__hts!.newGame(seed);
  }, HOUSE_SEED);
  const shift = recorded(HOUSE_SEED);
  let parts = 0;
  for (;;) {
    const part = shift.next();
    if (part.done) {
      console.log(`the whole log: ${part.value.ticks} ticks and ${part.value.commands} commands, the hash the same after each of ${parts} parts`);
      // the whole of a shift, not a stretch of it: hours, with everything it buys and places on the way
      expect(part.value.ticks).toBeGreaterThan(3 * 3600 * 60);
      expect(part.value.commands).toBeGreaterThan(100);
      break;
    }
    const { hash, ...log } = part.value;
    const there = await page.evaluate(
      ({ log, fields }) => {
        const h = window.__hts!;
        const bytes = Uint8Array.from(atob(log.inputs), (c) => c.charCodeAt(0));
        const x = new Float64Array(bytes.buffer);
        const inp: Partial<Record<(typeof fields)[number], number>> = {};
        let c = 0;
        for (let i = 0; i * fields.length < x.length; i++) {
          for (; c < log.commands.length && log.commands[c][0] === i; c++) {
            const [, cmd, ok] = log.commands[c];
            if (h.command(cmd) !== ok) throw new Error(`the page answered ${JSON.stringify(cmd)} another way than Node`);
          }
          for (let j = 0; j < fields.length; j++) inp[fields[j]] = x[i * fields.length + j];
          h.stepTicks(1, inp);
        }
        return { hash: h.hash(), tick: h.state().tick as number };
      },
      { log, fields: FIELDS },
    );
    parts++;
    expect(there.hash, `part ${parts}, at tick ${there.tick}`).toBe(hash);
  }
});

/** What is held down, for how many display frames, and what it puts in: a player's keys on the shipped build. */
interface Hold {
  keys: string[];
  frames: number;
  tool?: number;
  input: Partial<InputFrame>;
}
/** Ticks in each display frame handed out (a twelfth of a second), and frames in half a minute. */
const TICKS = 5;
const HALF = 360;
const HOLDS: readonly Hold[] = [
  { keys: [], frames: HALF, input: {} },
  { keys: ['KeyU'], frames: HALF / 4, tool: 0, input: { buttons: BTN_USE } },
  { keys: ['KeyW', 'KeyU'], frames: HALF / 2, tool: 2, input: { mf: 1, buttons: BTN_USE } },
  { keys: ['KeyD', 'KeyU'], frames: HALF / 2, tool: 1, input: { ms: 1, buttons: BTN_USE } },
  { keys: ['KeyS', 'ShiftLeft', 'KeyU'], frames: HALF, input: { mf: -1, buttons: BTN_USE | BTN_SPRINT } },
  { keys: [], frames: HALF, input: {} },
];

declare global {
  interface Window {
    /** Hand out this many display frames. */
    __pump: (frames: number) => void;
  }
}

/** Display frames come from the test, each `ms` after the one before; and nothing is painted (the renderer runs all the same), which here takes most of a frame's time. */
function handFrames(ms: number): void {
  let due: FrameRequestCallback[] = [];
  let now = performance.now();
  window.requestAnimationFrame = (fn) => due.push(fn);
  window.cancelAnimationFrame = () => undefined;
  window.__pump = (n) => {
    for (; n > 0; n--) {
      now += ms;
      const run = due;
      due = [];
      for (const fn of run) fn(now);
    }
  };
  const gl = WebGL2RenderingContext.prototype as unknown as Record<string, () => void>;
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) gl[k] = () => undefined;
}

/** What has to have a part in it: the crew, and each tool the holds take in the hand. */
const AT_WORK = [SRC_TWEEZERS, SRC_BRUSH, SRC_SCRAPER, SRC_ANTS, SRC_BOTS, SRC_POSTS] as const;
/** The time away in ticks, and where the player looks (down enough for the tweezers' 2.5 m where the glaze curves away). */
const AWAY = 20 * 60 * 60;
const LOOK = { yaw: 0, pitch: -0.8 };

/** In Node what the page does: `away` ticks of absence credited, the frame that does it, and the holds. Returns the sprinkles each source took. */
function playedInNode(sim: Sim, at: { yaw: number; pitch: number }, away: number, holds = HOLDS): number[] {
  refreshDerived(sim);
  const from = [...sim.s.removedBy];
  expect(applyCommand(sim, { t: 'away', ticks: away })).toBe(true);
  const look = { yaw: at.yaw, aimYaw: at.yaw, aimPitch: at.pitch };
  const play = (n: number, inp: Partial<InputFrame> = {}): void => {
    for (let i = n * TICKS; i > 0; i--) {
      step(sim, { ...neutralInput(), ...look, ...inp, buttons: BTN_POUR | (inp.buttons ?? 0) });
      sim.ev.length = 0;
    }
  };
  play(1);
  for (const h of holds) {
    if (h.tool !== undefined) expect(applyCommand(sim, { t: 'tool', tool: h.tool })).toBe(true);
    play(h.frames, h.input);
  }
  return Array.from(sim.s.removedBy, (n, src) => n - from[src]);
}

/**
 * The player put where every tool will have work. The crew clears whole tiles while the player is away, and which ones follows
 * the reference player's shift and the prices of the day (D464), so the place is picked on a copy that has had the
 * absence and the first half minute already: the nearest tile, in a certified zone, that nobody has worked by then
 * and from which the holds, played through on a copy of their own, find something for all of AT_WORK.
 */
async function standWhereWorkIsLeft(sim: Sim): Promise<void> {
  const file = toFile(await saved(sim, LOOK));
  const { sim: later } = await opened(file);
  playedInNode(later, LOOK, AWAY, HOLDS.slice(0, 1));
  const { s, world } = later;
  const whole: { u: number; v: number; d: number }[] = [];
  for (let t = 0; t < TILES; t++) {
    if (s.zoneCert[world.tileZone[t]] !== 1 || s.tileRem[t] === 0 || s.tileRem[t] < world.tileStart[t]) continue;
    const [u, v] = [tileCenterU(t), tileCenterV(t)];
    whole.push({ u, v, d: surfDist(sim.s.p.u, sim.s.p.v, u, v) });
  }
  whole.sort((a, b) => a.d - b.d);
  for (const { u, v } of whole.slice(0, 30)) {
    const { sim: copy } = await opened(file);
    Object.assign(copy.s.p, { u, v });
    const by = playedInNode(copy, LOOK, AWAY);
    if (AT_WORK.every((src) => by[src] > 0)) {
      Object.assign(sim.s.p, { u, v });
      return;
    }
  }
  throw new Error(`no place found where every tool has work after the time away (${whole.length} tiles nobody has worked by then)`);
}

/** The game in a save file, as a page reads it. */
const opened = (text: string): ReturnType<typeof restore> => restore(fromFile(text), (seed) => generateWorld(seed));
/** The game as it comes back out of a save of it: what an export is compared with. */
async function saved(sim: Sim, extras = { yaw: 0, pitch: 0 }): Promise<SaveRecord> {
  return new RecordMaker().make({ sim, extras, log: new RunLog().toJSON() }, Date.parse('2026-12-01T12:00:00Z'));
}

/** Wait for something on the page while its frames are handed out. */
async function until(page: Page, what: string, seen: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 600; i++) {
    if (await seen()) return;
    await page.evaluate(() => window.__pump(1));
    await page.waitForTimeout(50);
  }
  throw new Error(`not seen: ${what}`);
}

test('the build that ships reaches the state hash Node does, from the same save with the same keys', async ({ page }, testInfo) => {
  test.setTimeout(10 * 60_000);
  // two hours in: every kind of crew but the swarm at work; the player stands where there is still work for every tool
  const { sim: start } = buildFixture('2h');
  await standWhereWorkIsLeft(start);
  const file = testInfo.outputPath('shift.json');
  writeFileSync(file, toFile(await saved(start, LOOK)));

  await page.clock.install({ time: new Date('2026-12-01T12:00:00Z') });
  await page.addInitScript(handFrames, (TICKS * 1000) / 60 + 1e-4);
  // a player's own settings: Use on a key too, the lowest preset, nothing that slows the world for a moment
  const settings = { bindings: { use: ['mouse:0', 'key:KeyU'] }, preset: 'low', renderScale: 25, reducedMotion: true };
  await page.addInitScript(([k, s]) => localStorage.setItem(k, s), [SETTINGS_KEY, JSON.stringify(settings)] as const);
  await page.goto(PROD_URL);
  expect(await page.evaluate(() => window.__hts), 'the shipped build has no hooks').toBeUndefined();
  const importing = page.locator('[data-key="1:import"]');
  await until(page, 'the title', async () => (await importing.isVisible()) && (await importing.isEnabled()));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), importing.click()]);
  await chooser.setFiles(file);
  await until(page, 'the word that it is in', async () => (await page.locator('.dialog:not(.hidden)').textContent({ timeout: 200 }).catch(() => ''))!.includes(EN['dlg.imported'].slice(0, 12)));
  await page.click('.dialog-btn[data-answer="close"]');
  // twenty minutes later the shift is taken up again
  await page.clock.setSystemTime(new Date('2026-12-01T12:20:00Z'));
  await page.click('[data-key="1:play"]');
  await expect(page.locator('.title-screen')).toBeHidden({ timeout: 60_000 });
  // the first frame credits the time away; its receipt goes with a click, and the player is at work
  let frames = 1;
  await page.evaluate(() => window.__pump(1));
  await page.locator('.screen.away').getByRole('button', { name: EN['away.close'] }).click();
  for (const h of HOLDS) {
    for (const k of h.keys) await page.keyboard.down(k);
    if (h.tool !== undefined) await page.keyboard.press(`Digit${h.tool + 1}`);
    for (let left = h.frames; left > 0; left -= 60) await page.evaluate((n) => window.__pump(n), Math.min(left, 60));
    for (const k of h.keys) await page.keyboard.up(k);
    frames += h.frames;
  }
  // the break card stops the world where it is, and the shift goes out from it
  await page.keyboard.press('Escape');
  const button = page.locator('.overlay-action[data-pause="export"]');
  await expect(button).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const there = await opened(readFileSync(await download.path(), 'utf8'));

  // the same in Node: the file as it went in, the absence as the run log has it, and the same keys' inputs
  const { sim, extras } = await opened(readFileSync(file, 'utf8'));
  const from = { tick: sim.s.tick, remaining: sim.s.remaining };
  const away = RunLog.parse(there.log, there.sim.s.tick).entries.find((e) => e.k === 'away')!;
  const by = playedInNode(sim, extras, away.n[0]);
  const here = await opened(toFile(await saved(sim)));
  console.log(`the shipped build: ${there.sim.s.tick - from.tick} ticks, ${away.n[1]} of them away and ${frames * TICKS} played, ${from.remaining - there.sim.s.remaining} sprinkles removed (by source: ${by.join(', ')})`);
  // the crew and each tool in the hand had their part in it
  for (const src of AT_WORK) expect(by[src], `source ${src}`).toBeGreaterThan(0);
  expect(there.sim.s.tick).toBe(sim.s.tick);
  expect(hashState(there.sim.s)).toBe(hashState(here.sim.s));
});
