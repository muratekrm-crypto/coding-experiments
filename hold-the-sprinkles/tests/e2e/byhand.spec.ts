// What a player does by hand, done by hand (docs/SPEC.md, "Known failures", "A feature that passes when called directly
// but fails with a real click or key press"; VER-066, job M7-13). The other specs reach many moments through the test
// hooks (a command, a setting, a tool chosen); here each such step that had no test of its own with a real key, click or
// wheel gets one: every row of the settings screen, the tools changed with the wheel and each area tool used with the
// button held, a hop, walking each way, the pad's buttons at work, everything that is put down taken out, set down,
// picked up and put away, the zipline and the ride home, the last sprinkle plucked, the menus' buttons nothing else
// clicked, and two lines the display says while the player works: the inlet taking all it can (LOOP-019) and the border
// notice (WLD-033). The hooks stage where the player stands and what is owned, and read; the acting is done with the
// mouse, the keys and the pad. tests/content/byhand.test.ts lists the test of each command, key and button.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CATALOG, catalogIndex } from '../../src/content/catalog.ts';
import { TRAVEL } from '../../src/content/travel.ts';
import { TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { t, type StrKey } from '../../src/i18n/index.ts';
import { DEFAULT_SETTINGS, RANGES, type Settings } from '../../src/platform/settings.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, ringAt, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { SETTING_SECTIONS } from '../../src/ui/settings.ts';
import { POUR_HELD_SECS } from '../../src/ui/pourdata.ts';
import { expect, test } from './fixtures.ts';
import { PAD, padHold, padIdle, padPress, padRelease, padStick, padTrigger, padWake, plugInPad } from './pad.ts';
import { ALL_CERTS, IN_ZONE, LAST_ONE, own, plan } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it acts by hand and reads the state and the page.
test.use({ paint: 'looked at' });

/** Where the pictures of the long pour go, if they are wanted (HTS_BYHAND_SHOTS=<dir>). */
const SHOTS = process.env.HTS_BYHAND_SHOTS ?? '';

interface St {
  remaining: number;
  removedBy: number[];
  pouchN: number;
  pouring: boolean;
  tool: number;
  tick: number;
  buttons: number;
  inlets: number;
  colonies: { u: number; v: number }[];
  flag: { u: number; v: number } | null;
  travel: { t: number; kind: number };
  player: { u: number; v: number; yaw: number; hop: number; dist: number };
  camera: { yaw: number; pitch: number; reticleX: number };
  fork: { out: boolean };
  chuteDistance: number;
  screen: string | null;
  context: string;
  overlay: string;
  hush: number;
}

const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
/** Display frames (the clock is frozen): `secs` of them at `fps`, only the last drawn (software drawing is slow). */
const tick = (page: Page, secs = 0.1, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
const prompt = (page: Page) => page.locator('.hud-prompt.show');
/** A string up to its first key cap or number, as it stands on the display. */
const before = (key: StrKey): string =>
  t(key, { key: '|', use: '|', back: '|', n: '|' })
    .split('|')
    .find((part) => part.trim() !== '')!
    .trim();

/** A fresh shift, at work by a real click, its clock frozen; then staged in the page. */
async function begin(page: Page, stage = '', lang = 'en'): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=test&lang=${lang}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), stage);
  await tick(page);
}

/** A key pressed as a finger does: down for a frame or two, then up. */
async function press(page: Page, code: string): Promise<void> {
  await page.keyboard.down(code);
  await tick(page);
  await page.keyboard.up(code);
  await tick(page);
}
/** The left button pressed the same way, at the middle of the window. */
async function click(page: Page): Promise<void> {
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await tick(page);
  await page.mouse.up();
  await tick(page);
}
/** Look along a heading, `ahead` metres in front of the feet. */
const lookAhead = (page: Page, yaw: number, ahead: number): Promise<void> => page.evaluate(([y, p]) => window.__hts!.look(y, p), [yaw, -Math.atan2(EYE_HEIGHT, ahead)] as const);

test('every row of the settings, changed with the mouse and with the keyboard, changes its setting, keeps it across a reload, and is what the game then reads', async ({ page }) => {
  await begin(page);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay-action[data-pause="settings"]');
  await expect.poll(async () => (await state(page)).screen).toBe('settings');
  const stored = (): Promise<Settings> => page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}') as Settings);
  const value = async (key: keyof Settings): Promise<unknown> => (await stored())[key] ?? DEFAULT_SETTINGS[key];
  const want: Partial<Record<keyof Settings, unknown>> = {};
  // the language last: its words are what the other rows are named by nowhere here, but the page is laid out anew
  const rows = SETTING_SECTIONS.flatMap((s) => s.rows);
  expect(rows.length).toBeGreaterThan(35);
  for (const row of [...rows.filter((r) => r.key !== 'language'), ...rows.filter((r) => r.key === 'language')]) {
    // not stored: the full-screen switch and the benchmark's button have tests of their own (comfort, quality)
    if (row.kind === 'fullscreen' || row.kind === 'measure') continue;
    const at = page.locator(`#set-${row.key}`);
    await at.scrollIntoViewIfNeeded();
    if (row.kind === 'toggle') {
      const was = DEFAULT_SETTINGS[row.key];
      await at.click();
      await expect.poll(() => value(row.key), `${row.key}: a click`).toBe(!was);
      await expect(at).toHaveAttribute('aria-checked', String(!was));
      await at.press('Space');
      await expect.poll(() => value(row.key), `${row.key}: Space`).toBe(was);
      await at.press('Enter');
      await expect.poll(() => value(row.key), `${row.key}: Enter`).toBe(!was);
      want[row.key] = !was;
    } else if (row.kind === 'slider') {
      const [lo, hi, step] = RANGES[row.key];
      const was = DEFAULT_SETTINGS[row.key];
      const box = (await at.boundingBox())!;
      // pressed at a quarter of its length, or at three quarters where it stands near the quarter already: the value goes there
      const share = Math.abs((was - lo) / (hi - lo) - 0.25) > 0.15 ? 0.25 : 0.75;
      await page.mouse.click(box.x + box.width * share, box.y + box.height / 2);
      await expect.poll(() => value(row.key), `${row.key}: a click on its track`).not.toBe(was);
      const put = Number(await value(row.key));
      expect(Math.abs(put - (lo + (hi - lo) * share)), `${row.key}: where it was pressed, ${put}`).toBeLessThanOrEqual((hi - lo) * 0.08 + step);
      await at.press('ArrowRight');
      await expect.poll(async () => Number(await value(row.key)) - put, `${row.key}: an arrow key`).toBeCloseTo(step, 5);
      await expect(at).toHaveValue(String(await value(row.key)));
      want[row.key] = await value(row.key);
    } else {
      const group = await at.locator('[role="radio"]').evaluateAll((all) => all.map((b) => [(b as HTMLElement).dataset.value!, b.getAttribute('aria-checked')] as const));
      const other = group.findLast(([, on]) => on !== 'true')![0];
      await at.locator(`[data-value="${other}"]`).click();
      await expect.poll(() => value(row.key), `${row.key}: a click`).toBe(other);
      await expect(at.locator(`[data-value="${other}"]`)).toHaveAttribute('aria-checked', 'true');
      want[row.key] = other;
    }
  }
  // a mood chosen at the music's row leaves the podcast preset, which was turned on just before it
  want.podcast = false;
  const kept = await stored();
  for (const [key, v] of Object.entries(want)) expect(kept[key as keyof Settings], key).toBe(v);
  // every option the store keeps but the bindings (the Controls page: comfort.spec.ts) was reached by hand
  expect(Object.keys(want).sort()).toEqual(Object.keys(DEFAULT_SETTINGS).filter((k) => k !== 'bindings').sort());

  // after a reload the page starts from them, and the screen shows them
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay-action[data-pause="settings"]');
  for (const row of rows) {
    const v = want[row.key as keyof Settings];
    const at = page.locator(`#set-${row.key}`);
    if (row.kind === 'toggle') await expect(at, row.key).toHaveAttribute('aria-checked', String(v));
    else if (row.kind === 'slider') await expect(at, row.key).toHaveValue(String(v));
    else if (row.kind === 'choice') await expect(at.locator(`[data-value="${String(v)}"]`), row.key).toHaveAttribute('aria-checked', 'true');
  }
});

test('the wheel goes round the tools owned, both ways, and each area tool takes its sprinkles while the button is held; Space hops', async ({ page }) => {
  await begin(page, `${own([['brush.unlock', 1], ['scraper.unlock', 1], ['vac.unlock', 1], ['fan.unlock', 1], ['ride.unlock', 1], ['carry.apron', 5], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}`);
  const tools = [TOOL_TWEEZERS, TOOL_BRUSH, TOOL_SCRAPER, TOOL_VAC, TOOL_RIDE, TOOL_FAN];
  await page.mouse.move(640, 400);
  // round and back to where it began: every tool owned once, in the tool card's order
  for (const dir of [120, -120]) {
    const seen: number[] = [];
    for (let i = 0; i < tools.length; i++) {
      await page.mouse.wheel(0, dir);
      await tick(page, 0.3);
      seen.push((await state(page)).tool);
    }
    const round = [...tools.slice(1), tools[0]];
    expect(seen, dir > 0 ? 'the wheel down' : 'the wheel up').toEqual(dir > 0 ? round : [...tools].reverse());
  }
  for (const [code, tool] of [
    ['Digit2', TOOL_BRUSH],
    ['Digit3', TOOL_SCRAPER],
    ['Digit4', TOOL_VAC],
  ] as const) {
    await press(page, code);
    await tick(page, 0.4);
    expect((await state(page)).tool, code).toBe(tool);
    const a = await state(page);
    await page.mouse.down();
    // the scraper takes what its blade is pushed over: a few steps with it
    if (tool === TOOL_SCRAPER) await page.keyboard.down('KeyW');
    await tick(page, 1.5);
    if (tool === TOOL_SCRAPER) await page.keyboard.up('KeyW');
    await page.mouse.up();
    await tick(page, 0.2);
    const b = await state(page);
    expect(b.removedBy[tool] - a.removedBy[tool], `${code}: taken while the button was held`).toBeGreaterThan(0);
    // let go, it stops
    await tick(page, 0.6);
    expect((await state(page)).removedBy[tool], `${code}: let go`).toBe(b.removedBy[tool]);
  }
  // the rest of the number keys: the remote, the Glazier, and back to the tweezers
  for (const [code, tool] of [
    ['Digit6', TOOL_FAN],
    ['Digit5', TOOL_RIDE],
    ['Digit1', TOOL_TWEEZERS],
  ] as const) {
    await press(page, code);
    await tick(page, 0.4);
    expect((await state(page)).tool, code).toBe(tool);
  }
  // a hop: off the ground and back down
  expect((await state(page)).player.hop).toBe(0);
  await page.keyboard.down('Space');
  await tick(page, 0.15);
  await page.keyboard.up('Space');
  expect((await state(page)).player.hop).toBeGreaterThan(0.1);
  await tick(page, 1.5);
  expect((await state(page)).player.hop).toBe(0);
});

/** The way the player went between two states, against the way the camera looks: ahead, and to its right (`side`), in metres. */
function went(a: St, b: St, right: number): [ahead: number, side: number] {
  const du = Math.atan2(Math.sin(b.player.u - a.player.u), Math.cos(b.player.u - a.player.u)) * ringAt(a.player.v);
  const dv = (b.player.v - a.player.v) * R_TUBE;
  const y = b.camera.yaw;
  return [du * Math.cos(y) + dv * Math.sin(y), right * (dv * Math.cos(y) - du * Math.sin(y))];
}

test('walking with the keys: W and S, A and D, and the arrows, each the way it says of the way the camera looks', async ({ page }) => {
  await begin(page, `${own([])}\n past();\n${IN_ZONE(1, 1.5)}`);
  // a drag to the right turns the view to the right: which way that is in the rules' heading
  const a = await state(page);
  await page.mouse.move(500, 400);
  await page.mouse.down();
  await page.mouse.move(600, 400, { steps: 4 });
  await tick(page);
  await page.mouse.up();
  await tick(page);
  const turned = Math.sin((await state(page)).camera.yaw - a.camera.yaw);
  expect(Math.abs(turned)).toBeGreaterThan(0.05);
  for (const [code, ahead, side] of [
    ['KeyW', 1, 0],
    ['KeyS', -1, 0],
    ['KeyD', 0, 1],
    ['KeyA', 0, -1],
    ['ArrowUp', 1, 0],
    ['ArrowDown', -1, 0],
    ['ArrowRight', 0, 1],
    ['ArrowLeft', 0, -1],
  ] as const) {
    const from = await state(page);
    await page.keyboard.down(code);
    await tick(page, 0.6);
    await page.keyboard.up(code);
    await tick(page, 0.6);
    const [f, r] = went(from, await state(page), Math.sign(turned));
    const far = Math.hypot(f, r);
    expect(far, code).toBeGreaterThan(0.8);
    expect(f / far, `${code}: ahead`).toBeCloseTo(ahead, 1);
    expect(r / far, `${code}: to the right`).toBeCloseTo(side, 1);
  }
});

test("the pad's buttons at work: the stick walks and its click sprints, RT plucks, B hops, LB and RB change tools, the d-pad holds the fork and walks on, X locks the lane, LT steadies the view", async ({ page }) => {
  await page.addInitScript(plugInPad);
  await begin(page, `${own([['brush.unlock', 1], ['fork.unlock', 1], ['carry.apron', 5], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}`);
  await padWake(page);
  // the bumpers go through the tools, on and back
  await padPress(page, PAD.RB);
  await tick(page, 0.3);
  expect((await state(page)).tool).toBe(TOOL_BRUSH);
  await padPress(page, PAD.LB);
  await tick(page, 0.3);
  expect((await state(page)).tool).toBe(TOOL_TWEEZERS);
  // the trigger plucks what the reticle is on
  await page.evaluate(() => {
    const tg = window.__hts!.nearestTarget()!;
    window.__hts!.look(tg.yaw, tg.pitch);
  });
  const p0 = (await state(page)).removedBy[TOOL_TWEEZERS];
  await padTrigger(page, 'RT', 1);
  await tick(page, 0.3);
  await padTrigger(page, 'RT', 0);
  expect((await state(page)).removedBy[TOOL_TWEEZERS]).toBeGreaterThan(p0);
  await page.evaluate(() => window.__hts!.look(0, -0.3));
  // the left stick walks the four ways; its click makes it a sprint
  await padStick(page, 'R', 1, 0);
  const y0 = (await state(page)).camera.yaw;
  await tick(page, 0.1);
  await padStick(page, 'R', 0, 0);
  const right = Math.sign(Math.sin((await state(page)).camera.yaw - y0));
  expect(right).not.toBe(0);
  const speed: number[] = [];
  for (const [x, y, sprint] of [
    [0, -1, false],
    [0, -1, true],
    [0, 1, false],
    [1, 0, false],
    [-1, 0, false],
  ] as const) {
    if (sprint) await padHold(page, PAD.LS);
    const from = await state(page);
    await padStick(page, 'L', x, y);
    await tick(page, 0.8);
    const to = await state(page);
    await padIdle(page);
    await tick(page, 0.6);
    const [f, r] = went(from, to, right);
    const far = Math.hypot(f, r);
    speed.push(far);
    expect(f / far, `stick ${x}, ${y}: ahead`).toBeCloseTo(-y, 1);
    expect(r / far, `stick ${x}, ${y}: to the right`).toBeCloseTo(x, 1);
  }
  expect(speed[1], 'the sprint').toBeGreaterThan(speed[0] * 1.15);
  // B hops
  await padHold(page, PAD.B);
  await tick(page, 0.1);
  await padRelease(page, PAD.B);
  expect((await state(page)).player.hop).toBeGreaterThan(0.1);
  await tick(page, 1.5);
  expect((await state(page)).player.hop).toBe(0);
  // d-pad up, held: the dowsing fork is out as long as it is
  await padHold(page, PAD.UP);
  await tick(page, 0.3);
  expect((await state(page)).fork.out).toBe(true);
  await padRelease(page, PAD.UP);
  await tick(page, 0.3);
  expect((await state(page)).fork.out).toBe(false);
  // d-pad down: walks on with nothing held; the stick pulled back stops it
  const w0 = await state(page);
  await padPress(page, PAD.DOWN);
  await tick(page, 1);
  const w1 = await state(page);
  expect(w1.player.dist - w0.player.dist).toBeGreaterThan(2);
  await padStick(page, 'L', 0, 1);
  await tick(page, 0.1);
  await padIdle(page);
  await tick(page, 0.6);
  const w2 = await state(page);
  await tick(page, 1);
  expect((await state(page)).player.dist - w2.player.dist).toBeLessThan(0.05);
  // X locks the lane: the view turns, the walk does not; once more and it does
  for (const locked of [true, false]) {
    await padPress(page, PAD.X);
    const from = await state(page);
    await padStick(page, 'R', 1, 0);
    await tick(page, 0.2);
    await padStick(page, 'R', 0, 0);
    await padStick(page, 'L', 0, -1);
    await tick(page, 0.3);
    const to = await state(page);
    await padIdle(page);
    await tick(page, 0.5);
    expect(Math.abs(Math.sin(to.camera.yaw - from.camera.yaw))).toBeGreaterThan(0.1);
    if (locked) expect(to.player.yaw).toBeCloseTo(from.camera.yaw, 9);
    else expect(to.player.yaw).toBeCloseTo(to.camera.yaw, 9);
  }
  // LT held: the stick moves the reticle and the view holds still
  const s0 = await state(page);
  await padTrigger(page, 'LT', 1);
  await padStick(page, 'R', 0.6, 0);
  await tick(page, 0.1);
  const s1 = await state(page);
  expect(s1.camera.yaw).toBe(s0.camera.yaw);
  expect(s1.camera.reticleX).toBeGreaterThan(0);
  await padIdle(page);
});

/** Posts and colonies the flag's requirements bring beyond the one the test puts down (the unlocks bring one each). */
const SPARE = (['post', 'colony'] as const).map((kind) => {
  const { ids } = plan([['crew.flag', 1]]);
  const row = kind === 'post' ? 'crew.postCount' : 'crew.colonies';
  return [kind, CATALOG[catalogIndex(row)].values![ids.filter((id) => id === row).length - 1]] as const;
});

test('everything that is put down, by hand: taken out with Interact, set down with a click, picked up, put away and set down again', async ({ page }) => {
  await begin(page, `${own([['legs.permits', 1], ['crew.flag', 1], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}\n h.settings({ autoPour: false });
    // one of each left to put down (the flag's requirements bring more posts and colonies): the others stand further along
    const { u, v } = h.state().player;
    for (const [kind, n] of ${JSON.stringify(SPARE)}) for (let left = n, k = 5; left > 0 && k < 60; k++) if (h.command({ t: 'place', kind, u: u + (4 * k) / ${R_MAJOR}, v })) left--;`);
  const down0 = await state(page);
  const kinds = [
    ['inlet', (s: St) => s.inlets - down0.inlets],
    ['post', (s: St) => s.inlets - down0.inlets - 1],
    ['colony', (s: St) => s.colonies.length - down0.colonies.length],
    ['flag', (s: St) => Number(s.flag !== null)],
  ] as const;
  // each in turn to another side, 3.5 metres off (they are set down within 4): Interact offers them in this order
  for (const [k, [kind, down]] of kinds.entries()) {
    const yaw = (k * Math.PI) / 2;
    await lookAhead(page, yaw, 3.5);
    await tick(page);
    await expect(prompt(page), kind).toContainText(before(`hud.place.ready.${kind}`));
    await press(page, 'KeyE');
    await expect(prompt(page), kind).toContainText(before(`hud.place.${kind}`));
    // put away with Interact: nothing is down, and it is offered again
    await press(page, 'KeyE');
    expect(down(await state(page)), `${kind}: put away`).toBe(0);
    await expect(prompt(page), kind).toContainText(before(`hud.place.ready.${kind}`));
    await press(page, 'KeyE');
    await click(page);
    expect(down(await state(page)), `${kind}: set down`).toBe(1);
  }
  // each picked up where it stands, and set down once more a little nearer
  for (const [k, [kind]] of kinds.entries()) {
    const yaw = (k * Math.PI) / 2;
    const a = await state(page);
    await lookAhead(page, yaw, 3.5);
    await tick(page);
    await expect(prompt(page), kind).toContainText(before(`hud.pickup.${kind}`));
    await press(page, 'KeyE');
    await expect(prompt(page), kind).toContainText(before(`hud.place.${kind}`));
    const up = await state(page);
    expect(up.inlets + up.colonies.length + Number(up.flag !== null), `${kind}: picked up`).toBe(a.inlets + a.colonies.length + Number(a.flag !== null) - 1);
    await lookAhead(page, yaw, 3);
    await tick(page);
    await click(page);
    const b = await state(page);
    expect([b.inlets, b.colonies.length, b.flag !== null], `${kind}: set down again`).toEqual([a.inlets, a.colonies.length, a.flag !== null]);
  }
});

test('the zipline, and the ride home with one sprinkle left, each taken with Interact; the last one plucked with a click', async ({ page }) => {
  const a = TRAVEL.zipAnchors[0];
  const v = (a.vDeg * Math.PI) / 180;
  const u = (a.uDeg * Math.PI) / 180 + 1 / (R_MAJOR + R_TUBE * Math.sin(v));
  await begin(page, `${own([['legs.zipline', 1], ALL_CERTS])}\n h.teleport(${u}, ${v}); h.advance(0.3, 10);`);
  await expect(prompt(page)).toContainText(before('hud.zip'));
  await press(page, 'KeyE');
  expect((await state(page)).travel.t).toBeGreaterThan(0);
  for (let i = 0; i < 40 && (await state(page)).travel.t > 0; i++) await tick(page, 0.5, 10);
  const there = await state(page);
  expect(there.travel.t).toBe(0);
  expect(Math.abs(there.player.u - u) * R_MAJOR, 'metres round the ring').toBeGreaterThan(50);

  // one left, the player away from the Pass
  await page.evaluate(
    (at) => {
      const h = window.__hts!;
      h.fixture('last');
      h.command({ t: 'tool', tool: 0 });
      h.teleport(at, 0);
      h.advance(0.5, 10);
    },
    40 / R_MAJOR,
  );
  await expect(prompt(page)).toContainText(before('hud.home'));
  await press(page, 'KeyE');
  expect((await state(page)).travel.t).toBeGreaterThan(0);
  for (let i = 0; i < 40 && (await state(page)).travel.t > 0; i++) await tick(page, 0.5, 10);
  expect((await state(page)).chuteDistance).toBeLessThan(8);
  await page.evaluate((code) => {
    const h = window.__hts!;
    new Function('h', code)(h);
  }, `${LAST_ONE.replace("h.fixture('last');", '')}
    const at = h.state().lastAt;
    h.lookAt(at[0], at[1], 0.12);
    h.advance(0.5, 10);
    const tg = h.nearestTarget();
    if (!tg) throw new Error('the last one is not within reach');
    h.look(tg.yaw, tg.pitch);
    h.advance(0.2, 10);`);
  expect((await state(page)).remaining).toBe(1);
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await tick(page, 0.4, 60);
  await page.mouse.up();
  const end = await state(page);
  expect(end.remaining).toBe(0);
  expect(end.hush, 'and it is quiet').toBeGreaterThan(0);
});

for (const lang of ['en', 'tr'] as const) {
  test(`a pour that takes a while says that the intake is taking all it can, as long as it runs; a short one does not (${lang}; LOOP-019)`, async ({ page }) => {
    // the first bigger pouch, nothing of the funnel or the intake: a full pouch takes over two seconds
    await begin(
      page,
      `${own([['carry.apron', 2]])}
      h.stepTicks(1, {});
      const fill = (n) => {
        for (let i = 0; i < 400 && h.state().pouchN < n; i++) {
          const tg = h.nearestTarget();
          if (!tg) throw new Error('nothing within reach to pluck');
          h.stepTicks(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: 1 });
        }
      };
      window.__fill = fill;
      fill(${Math.ceil(20 * POUR_HELD_SECS) + 10});
      const s = h.state();
      h.look(s.player.v > 0 ? -Math.PI / 2 : Math.PI / 2, -0.3);`,
      lang,
    );
    const words = await page.evaluate(() => document.documentElement.lang);
    expect(words).toBe(lang);
    const slow = lang === 'en' ? 'Pouring. The intake is taking all it can.' : 'Boşaltılıyor. Boru ağzı ancak bu kadar yutuyor.';
    const plain = lang === 'en' ? 'Pouring' : 'Boşaltılıyor';
    /** Walk to the chute with W, then read the line at every tenth of a second of the pour. */
    const pour = async (): Promise<string[]> => {
      await page.evaluate(() => {
        const h = window.__hts!;
        const s = h.state() as unknown as { player: { u: number; v: number } };
        const c = h.inletsAt()[0];
        const du = Math.atan2(Math.sin(c[0] - s.player.u), Math.cos(c[0] - s.player.u));
        h.look(Math.atan2((c[1] - s.player.v) * 57, du * 170), -0.3);
      });
      await page.keyboard.down('KeyW');
      for (let i = 0; i < 100 && !(await state(page)).pouring; i++) await tick(page, 0.1);
      await page.keyboard.up('KeyW');
      const said: string[] = [];
      for (let i = 0; i < 100 && (await state(page)).pouring; i++) {
        said.push((await prompt(page).textContent()) ?? '');
        if (SHOTS && said.length === 8) {
          await page.evaluate(() => window.__hts!.draw());
          mkdirSync(SHOTS, { recursive: true });
          await page.screenshot({ path: `${SHOTS}/pour-${lang}.png` });
        }
        await tick(page, 0.1);
      }
      return said;
    };
    const long = await pour();
    expect(long.length / 10, 'seconds the pour took').toBeGreaterThan(POUR_HELD_SECS * 0.8);
    expect(new Set(long)).toEqual(new Set([slow]));
    // the pouch empty, the line goes with the pour
    expect((await state(page)).pouchN).toBe(0);
    await tick(page, 0.2);
    expect(await page.evaluate(() => document.querySelector('.hud-prompt.show')?.textContent ?? '')).not.toContain(slow);

    // a few sprinkles: the pour's own word, and no more
    await page.evaluate(() => {
      const h = window.__hts!;
      const s = h.state() as unknown as { player: { u: number; v: number } };
      h.teleport(s.player.u, s.player.v + 6 / 57);
      (window as unknown as { __fill: (n: number) => void }).__fill(12);
    });
    const short = await pour();
    expect(short.length).toBeGreaterThan(1);
    expect(new Set(short)).toEqual(new Set([plain]));
  });
}

test("a press of a tool over the next zone's border says that it is not certified yet, and takes nothing (WLD-033)", async ({ page }) => {
  // zone 1's edge toward zone 2, with only zone 1 certified: the tweezers aimed at a piece past it
  await begin(
    page,
    `const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
    let at = null;
    for (let tj = 1; tj < ${TV - 1} && !at; tj++)
      for (let ti = 0; ti < ${TU} && !at; ti++) {
        const zone = (i, j) => all[(j << ${TU_SHIFT}) | ((i + ${TU}) & ${TU - 1})][3];
        if (zone(ti, tj) === 1 && zone(ti + 1, tj) === 2 && zone(ti + 2, tj) === 2 && all[(tj << ${TU_SHIFT}) | ((ti + 1) & ${TU - 1})][0] > 20) at = [((ti + 1) * 8 + 4) * ${DU}, -${V_MAX} + (tj * 8 + 4) * ${DV}];
      }
    if (!at) throw new Error('no border');
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(at[1]);
    h.teleport(at[0] - 1.6 / ring, at[1]);
    h.advance(0.2, 10);
    h.lookAt(at[0], at[1]);
    h.advance(0.2, 10);
    if (h.tiles([0])[0].length !== 5) throw new Error('tiles');`,
  );
  const hint = page.locator('.hint.show');
  const notice = t('hud.notCertified');
  const a = await state(page);
  // stage's own hints go first, so that the notice is the press's
  for (let i = 0; i < 60 && (await hint.count()) > 0; i++) await tick(page, 0.5, 4);
  await expect(hint).toHaveCount(0);
  await click(page);
  await expect(hint).toHaveText(notice);
  const b = await state(page);
  expect(b.remaining, 'nothing taken').toBe(a.remaining);
  // it goes by itself
  await tick(page, 6, 10);
  await expect(page.locator('.hint.show', { hasText: notice })).toHaveCount(0);
});

test("the menus' buttons that have a quicker way too, each clicked: Place on a catalog row, a handbook tab, and the map's Choose, Cancel, Clear waypoint and list of what is left", async ({ page }) => {
  test.setTimeout(480_000);
  await begin(page, own([['legs.permits', 1], ['crew.bots', 1], ALL_CERTS]));
  const open = async (name: 'catalog' | 'handbook' | 'map'): Promise<void> => {
    await page.evaluate((n) => window.__hts!.screen(n), name);
    await tick(page, 0.3, 10);
    expect((await state(page)).screen).toBe(name);
  };
  // the Supply Locker: Place on the permits' row closes it with the inlet in the hand
  await open('catalog');
  await page.click('.screen.catalog .menu-tab[data-branch="legs"]');
  await tick(page);
  await page.click('.screen.catalog [data-item="legs.permits"] .cat-place');
  await tick(page);
  expect(await state(page)).toMatchObject({ screen: null, context: 'play' });
  const inHand = () => page.evaluate(() => window.__hts!.placed().ghost);
  expect(await inHand()).toBe(true);
  await press(page, 'KeyE');
  await tick(page);
  expect(await inHand()).toBe(false);
  // the Employee Handbook: a tab turns to its page
  await open('handbook');
  const tabs = page.locator('.screen.handbook .hb-tab');
  const second = await tabs.nth(1).locator('.hb-tab-title').textContent();
  await expect(tabs.nth(1)).not.toHaveClass(/current/);
  await tabs.nth(1).click();
  await tick(page);
  await expect(page.locator('.screen.handbook .hb-tab.current .hb-tab-title')).toHaveText(second!);
  await page.click('.screen.handbook .menu-close');
  await tick(page);
  // the map: a busbot chosen from its list, and let go again
  await open('map');
  const map = page.locator('.screen.map');
  const peek = () => page.evaluate(() => window.__hts!.mapPeek());
  await expect(map.locator('[data-key="map.cancel"]')).toBeHidden();
  await map.locator('.map-bot-btn').first().click();
  await tick(page);
  expect((await peek()).mode).toBe('assign');
  await map.locator('[data-key="map.cancel"]').click();
  await tick(page);
  expect((await peek()).mode).toBe('look');
  // a waypoint set with a click on open frosting, and cleared with its button
  await expect(map.locator('[data-key="map.clearWaypoint"]')).toBeHidden();
  const [x, y] = await page.evaluate((far) => {
    const h = window.__hts!;
    const p = (h.state() as unknown as { player: { u: number; v: number } }).player;
    const [px, py] = h.mapPixel(p.u - far, p.v);
    return h.mapClient(px, py);
  }, 45 / R_MAJOR);
  await page.mouse.click(x, y);
  await tick(page);
  expect((await peek()).waypoint).not.toBeNull();
  await map.locator('[data-key="map.clearWaypoint"]').click();
  await tick(page);
  expect((await peek()).waypoint).toBeNull();
  // Last Call: a patch in the list of what is left, clicked, is the waypoint
  await page.evaluate(() => {
    const h = window.__hts!;
    h.screen(null);
    h.fixture('lastCall');
    h.overlay('none');
    for (let i = 0; i < 300 && (h.state().lastCall as number) < 0; i++) h.advance(0.1, 10, { drawEvery: 1e9 });
    if ((h.state().lastCall as number) < 0) throw new Error('Last Call did not begin in 30 seconds of play');
  });
  await open('map');
  const row = await page.evaluate(() => window.__hts!.left(3).rows[1]);
  await map.locator('.map-left-row').nth(1).click();
  await tick(page);
  const wp = (await peek()).waypoint!;
  expect(wp[0]).toBeCloseTo(row.u, 3);
  expect(wp[1]).toBeCloseTo(row.v, 3);
});
