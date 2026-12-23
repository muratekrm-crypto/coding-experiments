// The map with real input (docs/SPEC.md, "Interface"; M3): M opens it and M
// closes it straight back to play; a click on the frosting sets a waypoint and
// a right-click clears it; the zoom keys zoom; a right-click on a placed inlet
// and a click on the frosting move it, free; a click on a busbot and one on a
// block give it that block. At an inlet with the tube pass, Interact opens the
// map and a click on another inlet rides the tube there; at the zipline's
// tower, Interact rides across the hole. A waypoint is kept with the shift.
// The hooks stage purchases and positions and read the results; every action
// is a real key or a real click.

import type { Page } from '@playwright/test';
import { TRAVEL } from '../../src/content/travel.ts';
import { blockOfTile } from '../../src/sim/crew.ts';
import { R_MAJOR, R_TUBE, surfDist, tileAt } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the map's own canvas and the page, neither of them the world's picture.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  overlay: string;
  screen: string | null;
  inlets: number;
  player: { u: number; v: number };
  travel: { t: number; kind: number };
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const ring = (v: number): number => R_MAJOR + R_TUBE * Math.sin(v);

/** One frame of a tenth of a second (the clock is frozen), then the open screen. */
const tick = (page: Page, secs = 0.1): Promise<string | null> =>
  page.evaluate((s) => {
    window.__hts!.advance(s, 10);
    return window.__hts!.openScreen();
  }, secs);

/** Page coordinates of a point of the frosting on the open map. */
const onMap = (page: Page, u: number, v: number): Promise<[number, number]> =>
  page.evaluate(([uu, vv]) => {
    const h = window.__hts!;
    const [x, y] = h.mapPixel(uu, vv);
    return h.mapClient(x, y);
  }, [u, v] as const);

/** Page coordinates of a thing on the open map ('inlet', 'bot', ...). */
const thing = (page: Page, kind: string, index: number): Promise<[number, number]> =>
  page.evaluate(([k, i]) => {
    const h = window.__hts!;
    const p = h.mapFind(k as string, i as number);
    if (!p) throw new Error(`no ${k} ${i} on the map`);
    return h.mapClient(p.x, p.y);
  }, [kind, index] as const);

/** Back at work: the world has the input (clicking the break card if a screen gave the pointer back). */
async function backToPlay(page: Page): Promise<void> {
  if ((await state(page)).context !== 'play') await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

test('the map: real keys and clicks set a waypoint, move an inlet, give a busbot a block, ride the tube', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);

  // staging: the tube pass, the zipline, a busbot and every certificate; two inlets 60 m apart; stand at the first
  const stage = `${own([['legs.tubePass', 1], ['legs.zipline', 1], ['crew.bots', 1], ALL_CERTS])}
    const s0 = h.state();
    const v0 = s0.player.v;
    const ring = ${R_MAJOR} + ${R_TUBE} * Math.sin(v0);
    const uA = s0.player.u + 8 / ring;
    if (!h.command({ t: 'place', kind: 'inlet', u: uA, v: v0 })) throw new Error('inlet A refused');
    if (!h.command({ t: 'place', kind: 'inlet', u: uA + 60 / ring, v: v0 })) throw new Error('inlet B refused');
    h.teleport(uA - 1.2 / ring, v0);
    h.look(Math.PI, -0.3);
    h.advance(0.5, 10);
    return { a: h.state().inlets - 2, b: h.state().inlets - 1, u: s0.player.u, v: v0 };`;
  const at = await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    return new Function('h', code)(h) as { a: number; b: number; u: number; v: number };
  }, stage);
  await page.click('.overlay');
  await backToPlay(page);

  // M opens the map
  await page.keyboard.press('KeyM');
  expect(await tick(page)).toBe('map');

  // a click on open frosting sets the waypoint there; a right-click clears it
  const wpU = at.u - 40 / ring(at.v);
  const wpV = at.v + 10 / R_TUBE;
  let [x, y] = await onMap(page, wpU, wpV);
  await page.mouse.click(x, y);
  const wp = (await page.evaluate(() => window.__hts!.mapPeek().waypoint))!;
  expect(wp).not.toBeNull();
  expect(surfDist(wp[0], wp[1], wpU, wpV)).toBeLessThan(2);
  await page.mouse.click(x, y, { button: 'right' });
  expect(await page.evaluate(() => window.__hts!.mapPeek().waypoint)).toBeNull();

  // the zoom keys
  await page.keyboard.press('Equal');
  expect(await page.evaluate(() => window.__hts!.mapPeek().zoom)).toBe(2);
  await page.keyboard.press('Minus');
  expect(await page.evaluate(() => window.__hts!.mapPeek().zoom)).toBe(1);

  // a right-click on inlet B takes it up to move (a click would ride there: we stand at A with the pass);
  // a click 10 m further out puts it down there
  [x, y] = await thing(page, 'inlet', at.b);
  await page.mouse.click(x, y, { button: 'right' });
  expect(await page.evaluate(() => window.__hts!.mapPeek().mode)).toBe('move');
  const before = (await page.evaluate((b) => window.__hts!.mapFind('inlet', b), at.b))!;
  const toU = before.u;
  const toV = before.v + 10 / R_TUBE;
  [x, y] = await onMap(page, toU, toV);
  await page.mouse.click(x, y);
  await tick(page);
  const after = (await page.evaluate((b) => window.__hts!.mapFind('inlet', b), at.b))!;
  expect(surfDist(after.u, after.v, toU, toV)).toBeLessThan(2);
  expect(surfDist(after.u, after.v, before.u, before.v)).toBeGreaterThan(8);
  expect(await page.evaluate(() => window.__hts!.mapPeek().mode)).toBe('look');

  // a click on the busbot (waiting by the Pass) chooses it; a click on a block gives it that block
  [x, y] = await thing(page, 'bot', 0);
  await page.mouse.click(x, y);
  expect(await page.evaluate(() => window.__hts!.mapPeek().mode)).toBe('assign');
  const blU = at.u - 25 / ring(at.v);
  const blV = at.v - 12 / R_TUBE;
  [x, y] = await onMap(page, blU, blV);
  await page.mouse.click(x, y);
  await tick(page);
  expect(await page.evaluate(() => window.__hts!.crew().bots[0].block)).toBe(blockOfTile(tileAt(blU, blV)));

  // M again: closed, straight back to play
  await page.keyboard.press('KeyM');
  expect(await tick(page)).toBeNull();
  expect((await state(page)).context).toBe('play');

  // at inlet A with the tube pass, Interact opens the map with the cursor on the player, and
  // Interact again closes it, straight back to play: the key that opened it (D124)
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('map');
  await expect(page.locator('.map-hint').first()).toContainText('Back to work');
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBeNull();
  expect((await state(page)).context).toBe('play');
  // open again; a click on inlet B rides the tube there
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('map');
  [x, y] = await thing(page, 'inlet', at.b);
  await page.mouse.click(x, y);
  expect(await tick(page)).toBeNull();
  const riding = await state(page);
  expect(riding.travel.kind).toBe(0);
  expect(riding.travel.t).toBeGreaterThan(0);
  // the ride covers the view, with a line that says where the player is
  await expect(page.locator('.hud-travel')).not.toHaveClass(/hidden/);
  await expect(page.locator('.hud-travel')).toContainText('Down the tube');
  await tick(page, TRAVEL.tubeTicks / 60 + 0.5);
  const arrived = await state(page);
  expect(arrived.travel.t).toBe(0);
  expect(surfDist(arrived.player.u, arrived.player.v, after.u, after.v)).toBeLessThan(TRAVEL.arriveOffset + 1);

  // at the zipline's tower, Interact rides across the hole
  await backToPlay(page);
  await page.evaluate(
    ([u, v]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.advance(0.2, 10);
    },
    [(TRAVEL.zipAnchors[0].uDeg * Math.PI) / 180 + 1 / ring((TRAVEL.zipAnchors[0].vDeg * Math.PI) / 180), (TRAVEL.zipAnchors[0].vDeg * Math.PI) / 180] as const,
  );
  await page.keyboard.press('KeyE');
  await tick(page);
  const zipping = await state(page);
  expect(zipping.travel.kind).toBe(1);
  expect(zipping.travel.t).toBeGreaterThan(0);

  // The ride itself is the rules' (tested there). The rules carry it to just
  // before the far tower; the arrival happens in real frames, after which the
  // world is still in play. (Rendering the whole ride frame by frame takes
  // half a minute under software GL, in one call that blocks the page.)
  await page.evaluate((n) => window.__hts!.stepTicks(n, {}), zipping.travel.t - 6);
  expect(await tick(page, 0.5)).toBeNull();
  const across = await state(page);
  expect(across.travel.t).toBe(0);
  expect(across.context).toBe('play');
});

test('a waypoint set on the map is kept with the shift', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const at = await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    return (h.state() as unknown as State).player;
  });
  await page.click('.overlay');
  await backToPlay(page);
  await page.keyboard.press('KeyM');
  expect(await tick(page)).toBe('map');
  const wpU = at.u + 30 / ring(at.v);
  const wpV = at.v - 8 / R_TUBE;
  const [x, y] = await onMap(page, wpU, wpV);
  await page.mouse.click(x, y);
  await page.keyboard.press('KeyM');
  expect(await tick(page)).toBeNull();
  const kept = (await page.evaluate(() => window.__hts!.mapPeek().waypoint))!;
  expect(kept).not.toBeNull();
  expect(surfDist(kept[0], kept[1], wpU, wpV)).toBeLessThan(2);
  await page.evaluate(async () => {
    if (!(await window.__hts!.save())) throw new Error('the save failed');
  });
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.click('.title-btn.continue');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  const back = (await page.evaluate(() => window.__hts!.mapPeek().waypoint))!;
  expect(back).not.toBeNull();
  expect(back[0]).toBeCloseTo(kept[0], 9);
  expect(back[1]).toBeCloseTo(kept[1], 9);
});
