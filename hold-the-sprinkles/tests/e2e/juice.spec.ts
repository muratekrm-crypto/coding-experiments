// The full feedback table (job M6-21; docs/SPEC.md, "Feedback ("juice") by event"; src/content/feedback.ts).
// "Feedback is proportional to how much the event matters, and it is aggregated when events become frequent."
//
//   - a tile finished: its stragglers leap to whoever finished it, and a gloss wipes across the tile in 300 ms;
//   - the brush and the scraper: what they take skitters before it lifts, the glaze behind them wet for a moment;
//   - the pouch: nearly full it swells and its fill tone rises; full it bounces, turns solid, thumps; a press
//     then is a dull jab;
//   - pouring: the inlet's counter spins through every number;
//   - a zone certified: one colour wave across it, seen (it waits for the locker to close and for its zone to be in sight),
//     its outline drawing itself on the map;
//   - a zone finished: a gloss wipe across all of it, confetti (none with reduced motion), the map's wipe;
//   - a purchase: the stat flash, merged into three lines at most;
//   - the shake tiers, measured on captured frames at 100, 50 and 0%;
//   - no full-screen flash at the biggest moments; with reduce flashing, the new sights within three flashes
//     a second on the brief's 10-degree fields;
//   - the caps at late-game rates: held, the rest merged, nothing dropped;
//   - the cost: the late-game frame (the 4h fixture, its crew and machines at work) measured the same way
//     before and after the job.
//
// HTS_JUICE_SHOTS=1 also writes the frames of docs/screenshots/m6/juice/ to artifacts/juice/; HTS_JUICE_DUMP=<folder>
// writes every frame the flash measures read.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { FINDS } from '../../src/content/finds.ts';
import { FEEDBACK_CAPS, FEEDBACK_TIMES } from '../../src/content/feedback.ts';
import { passProp } from '../../src/content/pass.ts';
import { TOOL_BRUSH, TOOL_SCRAPER, TOOL_VAC } from '../../src/content/tools.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, TU, TU_SHIFT, V_MAX } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { tIn } from '../../src/i18n/index.ts';
import { VAC_PIECES_PER_FRAME } from '../../src/render/renderer.ts';
import { SHAKE_HZ, SHAKE_SECS } from '../../src/render/shake.ts';
import { FLASHES_PER_SECOND, FlashMeter, FullScreenMeter } from '../../tools/flash.ts';
import { decodePng } from '../../tools/png.ts';
import { LAST_CALL_SHORT } from '../../tools/balance/fixtures.ts';
import { expect, test } from './fixtures.ts';
import { LIN, deltaE, labOf } from './ground.ts';
import { painting } from './paint.ts';
import { ACROSS_ZONE2, ALL_CERTS, BEFORE_ZONE2, BUY, CLEAR_TO, IN_ZONE, LAST_ONE, PAST, PLUCK, SETTLED, hintsDone, own, plan } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): a measure of frame after frame paints them all.
test.use({ paint: 'looked at' });

const SHOTS = process.env.HTS_JUICE_SHOTS ? 'artifacts/juice' : '';
/** HTS_JUICE_DUMP=<folder> writes every frame the flash measures read, for a look at what swung. */
const DUMP = process.env.HTS_JUICE_DUMP ?? '';
/** Save the view as `name` (only with HTS_JUICE_SHOTS). */
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, type: 'png' });
}

interface Feedback {
  flyers: number;
  skitter: number;
  leaps: number;
  puffs: number;
  puffFor: number;
  confetti: number;
  juice: { stragglers: number; leapTiles: number; leapFar: number; confettiBursts: number; confettiHeld: number };
  sheens: { rect: number; merged: number; far: number; zone: number; wave: number; now: { rect: number; zone: number; wave: number; span: number; toRoll: number } };
  trail: { laid: number; wet: number };
  counters: { inlet: number; shown: number; target: number; rolling: boolean }[];
  shakeKicks: number;
  jabs: number;
  dulls: number;
  sounds: Record<string, number>;
}

interface State {
  context: string;
  removed: number;
  remaining: number;
  removedBy: number[];
  player: { u: number; v: number; yaw: number };
  camera: { yaw: number; pitch: number };
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const feedback = (page: Page): Promise<Feedback> => page.evaluate(() => window.__hts!.feedback() as unknown as Feedback);
/** `n` display frames of a sixtieth of a second (the clock is frozen). */
const frames = (page: Page, n = 1): Promise<void> => page.evaluate((k) => window.__hts!.advance(k / 60, 60), n);

/**
 * The heads-up display hidden (or shown again) for a measure that averages what the world draws over a band of
 * the screen (D371). A measure of what the player sees as a whole (the full-screen flash) keeps it in its frames.
 */
const hideHud = (page: Page, hide: boolean): Promise<void> =>
  page.evaluate((on) => {
    const id = 'juice-hide-hud';
    document.getElementById(id)?.remove();
    if (!on) return;
    const st = document.createElement('style');
    st.id = id;
    st.textContent = '.hud, .hud * { visibility: hidden !important; }';
    document.head.append(st);
  }, hide);

/**
 * In the page, after IN_ZONE: the tile `ahead` metres in front of the player thinned by hand to just over its
 * Clean Sweep (`thin`: its index, what is left and what it began with), and the eye on its middle.
 */
const AHEAD_TILE = (ahead: number): string => `
  const zRing = ${R_MAJOR} + ${R_TUBE} * Math.sin(zv);
  const au = (((zu + (Math.cos(zAway) * ${ahead}) / zRing) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const av = zv + (Math.sin(zAway) * ${ahead}) / ${R_TUBE};
  const target = (Math.floor((av + ${V_MAX}) / ${DV} / 8) << ${TU_SHIFT}) | Math.floor(au / ${DU} / 8);
  let thin = null;
  for (const share of [0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]) {
    try {
      thin = h.thinTile(share, target, 'hand');
      break;
    } catch (e) {
      if (!String(e).includes('Clean Sweep')) throw e;
    }
  }
  if (!thin) throw new Error('no tile to thin');
  const tu = ((thin.tile & ${TU - 1}) * 8 + 4) * ${DU};
  const tv = -${V_MAX} + ((thin.tile >> ${TU_SHIFT}) * 8 + 4) * ${DV};
  h.lookAt(tu, tv);
  h.advance(0.3, 10);`;

/** Load a new shift, run the staging code in the page with the world frozen, at work without the clock-in card, and play on for 0.6 s. Returns what the staging code returned. */
async function stageAt(page: Page, body: string): Promise<unknown> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  return page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    const r = new Function('h', code)(h) as unknown;
    h.overlay('none');
    h.play(0, {}, 0.6);
    return r;
  }, body);
}

test('a tile finished: its stragglers leap to the pouch of whoever finished it, and a gloss wipes across the tile in 300 ms', async ({ page }) => {
  test.setTimeout(300_000);
  const thin = (await stageAt(page, `${own([ALL_CERTS])}\n${IN_ZONE(2)}\n${SETTLED}\n${AHEAD_TILE(4.5)}\n return thin;`)) as { tile: number; rem: number; start: number };
  // the hints the staging brought have had their turn; the view settles
  await hintsDone(page);
  await frames(page, 4);
  const f0 = await feedback(page);
  const s0 = await state(page);
  await shot(page, 'tile-0-before');
  // the tile's last pieces go by hand: the Clean Sweep takes its stragglers
  const swept = await page.evaluate((t) => {
    const h = window.__hts!;
    const left = (h.tiles([t]) as number[][])[0][0];
    h.thinTile(0, t, 'hand');
    return left;
  }, thin.tile);
  const strip: number[] = [];
  const wipeAt: number[] = [];
  for (let i = 1; i <= 30; i++) {
    await frames(page, 1);
    const f = await feedback(page);
    wipeAt.push(f.sheens.now.rect);
    if (i === 1 || i === 6 || i === 12 || i === 18 || i === 24 || i === 30) {
      strip.push(i);
      await shot(page, `tile-${strip.length}-${Math.round((i * 1000) / 60)}ms`);
    }
  }
  const f1 = await feedback(page);
  const s1 = await state(page);
  const stragglers = f1.juice.stragglers - f0.juice.stragglers;
  console.log(`[juice] tile ${thin.tile}: ${swept} left, ${stragglers} of them swept; leaps ${f1.leaps - f0.leaps}, puffs ${f1.puffs - f0.puffs} for ${f1.puffFor - f0.puffFor}; wipes ${f1.sheens.rect - f0.sheens.rect} (merged ${f1.sheens.merged - f0.sheens.merged}); sheens in their slots frame by frame ${wipeAt.join(' ')}`);
  // the Clean Sweep happened, by the player's own hand
  expect(s1.remaining).toBe(s0.remaining - swept);
  expect(stragglers).toBeGreaterThan(0);
  expect(stragglers).toBeLessThanOrEqual(swept);
  // seen: every straggler leapt (up to the frame's cap, the rest one puff) and one wipe crossed the tile, gone by 300 ms
  expect(f1.leaps - f0.leaps).toBe(Math.min(stragglers, 24));
  expect(f1.puffFor - f0.puffFor).toBe(Math.max(0, stragglers - 24));
  expect(f1.juice.leapTiles - f0.juice.leapTiles).toBe(1);
  expect(f1.sheens.rect - f0.sheens.rect).toBe(1);
  expect(wipeAt[0]).toBe(1);
  const lastLit = wipeAt.lastIndexOf(1) + 1;
  expect(lastLit / 60).toBeGreaterThanOrEqual(FEEDBACK_TIMES.tileWipe - 2 / 60);
  expect(lastLit / 60).toBeLessThanOrEqual(FEEDBACK_TIMES.tileWipe + 2 / 60);
  // heard: the tile's own sound
  expect((f1.sounds.tile ?? 0) - (f0.sounds.tile ?? 0)).toBe(1);
});

/**
 * In the page: hold the tool's button for `frames` display frames of a sixtieth of a second, the view and the aim
 * turning `turn` radians a frame (so that a brush keeps finding pieces) and the feet walking `walk` (-1..1) ahead;
 * stops early once `until(h)` is true. Returns the frames played and, for each, the feedback's skitter count.
 */
const HOLD = (frames: number, turn = 0, walk = 0, until = 'false'): string => `
  const cam0 = h.state().camera;
  let yaw = cam0.yaw;
  const pitch = cam0.pitch;
  const skit = [];
  let k = 0;
  for (; k < ${frames}; k++) {
    if (${until}) break;
    yaw += ${turn};
    h.look(yaw, pitch);
    h.play(1, { mf: ${walk}, yaw, aimYaw: yaw, aimPitch: pitch, buttons: ${BTN_USE} }, 1 / 60);
    skit.push(h.feedback().skitter);
  }`;

/**
 * In the page, without drawing: the scraper held down and walked along a wide curve (a third of a second at a time,
 * turning 0.03 radians), until the pouch holds `share` of its room (the events of these ticks are dropped).
 */
const SCRAPE_TO = (share: number): string => `
  const sc = h.state().camera;
  let sy = sc.yaw;
  for (let k = 0; k < 600 && h.state().pouchN < ${share} * h.state().pouchCap; k++) {
    sy += 0.03;
    h.stepTicks(20, { mf: 1, yaw: sy, aimYaw: sy, aimPitch: sc.pitch, buttons: ${BTN_USE} });
  }
  if (h.state().pouchN < ${share} * h.state().pouchCap) throw new Error('the scraper filled the pouch only to ' + h.state().pouchN);
  h.look(sy, sc.pitch);
  h.advance(0.1, 10);`;

/**
 * In the page, without drawing: stroke after stroke of the tool through the rules (each `ticks` long, the aim
 * turned `turn` radians between them over fresh ground), until the pouch holds `share` of its room; then the view
 * where the aim ended. Stops short of full (the events of these ticks are dropped: h.stepTicks).
 */
const FILL_TO = (share: number, ticks = 60, turn = 0.12): string => `
  const fc = h.state().camera;
  let fy = fc.yaw;
  for (let k = 0; k < 600 && h.state().pouchN < ${share} * h.state().pouchCap; k++) {
    fy += ${turn};
    h.stepTicks(${ticks}, { yaw: fy, aimYaw: fy, aimPitch: fc.pitch, buttons: ${BTN_USE} });
  }
  h.look(fy, fc.pitch);
  h.advance(0.1, 10);`;

test('the brush and the scraper: what they take skitters a short way before it lifts, and the glaze they cleaned is left wet and glossy for a moment', async ({ page }) => {
  test.setTimeout(400_000);
  await stageAt(page, `${own([['scraper.unlock', 1], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_BRUSH} });`);
  await hintsDone(page);
  await frames(page, 4);
  const f0 = await feedback(page);
  const s0 = await state(page);
  // the brush: one stroke with the view still, its pieces caught three frames into their skitter
  const perFrame: number[] = [];
  let last = f0.skitter;
  let stroked = -1;
  for (let i = 0; i < 40; i++) {
    const r = (await page.evaluate((code) => new Function('h', code + '\n return skit;')(window.__hts!), HOLD(1))) as number[];
    perFrame.push(r[0] - last);
    last = r[0];
    if (stroked < 0 && perFrame[i] > 0) stroked = i;
    if (stroked >= 0 && i === stroked + 3) {
      await shot(page, 'brush-skitter');
      break;
    }
  }
  expect(stroked, 'the brush stroked').toBeGreaterThanOrEqual(0);
  const f1 = await feedback(page);
  const s1 = await state(page);
  // the button up and the view still: the cleaned disc is wet and glossy a moment, then dry (its glaze measured
  // with the display hidden: the median change over the disc below its middle, so that a piece still lifting
  // off it does not count)
  await page.evaluate(() => window.__hts!.play(1, {}, 1 / 60));
  await frames(page, 10);
  const wet = await feedback(page);
  await shot(page, 'brush-trail');
  const DISC = { x: 560, y: 415, width: 160, height: 50 };
  const disc = async (): Promise<Uint8Array> => {
    await hideHud(page, true);
    const img = decodePng(await page.screenshot({ type: 'png', clip: DISC }));
    await hideHud(page, false);
    return img.rgba;
  };
  const wetDisc = await disc();
  await frames(page, 90);
  const dry = await feedback(page);
  const dryDisc = await disc();
  await shot(page, 'brush-dry');
  // how far the wet glaze's colour lies from the dry's, how much more colourful it is, and how much more light and shade there is in it
  const px = wetDisc.length >> 2;
  const rgb = (a: Uint8Array, i: number): [number, number, number] => [LIN[a[i * 4]], LIN[a[i * 4 + 1]], LIN[a[i * 4 + 2]]];
  const mid = (of: (i: number) => number): number => Array.from({ length: px }, (_, i) => of(i)).sort((a, b) => a - b)[px >> 1];
  const chroma = (a: Uint8Array, i: number): number => Math.hypot(labOf(rgb(a, i))[1], labOf(rgb(a, i))[2]);
  const apart = mid((i) => deltaE(rgb(wetDisc, i), rgb(dryDisc, i)));
  const richer = mid((i) => chroma(wetDisc, i) - chroma(dryDisc, i));
  const brushed = s1.removedBy[TOOL_BRUSH] - s0.removedBy[TOOL_BRUSH];
  console.log(`[juice] brush: ${brushed} sprinkles in one stroke; skittering ${f1.skitter - f0.skitter} (most in a frame ${Math.max(...perFrame)}), puffs for ${f1.puffFor - f0.puffFor}; trail points laid ${f1.trail.laid - f0.trail.laid}, wet ${wet.trail.wet} after 0.2 s, ${dry.trail.wet} after 1.7 s; the disc's glaze ${apart.toFixed(1)} dE from the same glaze dry, ${richer.toFixed(1)} more colourful (medians)`);
  expect(brushed).toBeGreaterThan(10);
  // every piece the brush took skittered or was in the frame's puff, at most the frame's cap of them skittering
  expect(f1.skitter - f0.skitter + (f1.puffFor - f0.puffFor)).toBe(brushed);
  expect(Math.max(...perFrame)).toBeLessThanOrEqual(FEEDBACK_CAPS.skitterPerFrame);
  expect(f1.skitter - f0.skitter).toBe(Math.min(brushed, FEEDBACK_CAPS.skitterPerFrame));
  expect(f1.trail.laid - f0.trail.laid).toBeGreaterThan(0);
  expect(wet.trail.wet).toBeGreaterThan(0);
  expect(dry.trail.wet).toBe(0);
  // the wet glaze is seen to be wet: another colour than the same glaze dry by more than an eye needs (2.3), and that colour the
  // deeper one, as of anything wet (a wet one that was only paler looked like mist on it)
  expect(apart).toBeGreaterThan(2.3);
  expect(richer).toBeGreaterThan(1);

  // the scraper: walking with the button held, the blade's strip skitters along its heading
  await page.evaluate((tool) => window.__hts!.command({ t: 'tool', tool }), TOOL_SCRAPER);
  await frames(page, 12);
  const g0 = await feedback(page);
  const t0 = await state(page);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), HOLD(20, 0, 1));
  await shot(page, 'scraper-skitter');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), HOLD(20, 0, 1));
  const g1 = await feedback(page);
  const t1 = await state(page);
  // (the strip the blade clears is under and behind the player as they walk: its trail is laid as the brush's,
  // and the brush's is measured above)
  const scraped = t1.removedBy[TOOL_SCRAPER] - t0.removedBy[TOOL_SCRAPER];
  console.log(`[juice] scraper: ${scraped} sprinkles over 40 frames; skittering ${g1.skitter - g0.skitter}, puffs for ${g1.puffFor - g0.puffFor}; trail points laid ${g1.trail.laid - g0.trail.laid}`);
  expect(scraped).toBeGreaterThan(10);
  expect(g1.skitter - g0.skitter + (g1.puffFor - g0.puffFor)).toBe(scraped);
  expect(g1.trail.laid - g0.trail.laid).toBeGreaterThan(0);
});

test("the crumb vac: what it takes skids a short way over the glaze toward the nozzle before it lifts in, eight a frame, the rest of the frame's in a puff", async ({ page }) => {
  test.setTimeout(300_000);
  await stageAt(page, `${own([['vac.unlock', 1], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_VAC} });`);
  await hintsDone(page);
  await page.evaluate(() => {
    const h = window.__hts!;
    const cam = h.state().camera as { yaw: number };
    h.look(cam.yaw, -0.5);
  });
  await frames(page, 6);
  const f0 = await feedback(page);
  const s0 = await state(page);
  // the button held frame by frame with the view turning a little onto untouched glaze: the pieces pulled each frame,
  // and the view caught three frames into the first pull (a sixth of the way through its flight: still skidding)
  const per = (await page.evaluate(
    ([use, vac]) => {
      const h = window.__hts!;
      const cam = h.state().camera as { yaw: number; pitch: number };
      const out: { pulls: number; taken: number; skid: number }[] = [];
      let last = h.feedback() as unknown as { pulls: number; sights: Record<string, number> };
      let took = (h.state().removedBy as number[])[vac];
      for (let k = 0; k < 30; k++) {
        const yaw = cam.yaw + 0.004 * k;
        h.look(yaw, cam.pitch);
        h.play(1, { yaw, aimYaw: yaw, aimPitch: cam.pitch, buttons: use }, 1 / 60);
        const f = h.feedback() as unknown as { pulls: number; sights: Record<string, number> };
        const now = (h.state().removedBy as number[])[vac];
        out.push({ pulls: f.pulls - last.pulls, taken: now - took, skid: (f.sights.skid ?? 0) - (last.sights.skid ?? 0) });
        last = f;
        took = now;
      }
      return out;
    },
    [BTN_USE, TOOL_VAC] as const,
  )) as { pulls: number; taken: number; skid: number }[];
  const first = per.findIndex((p) => p.pulls > 0);
  expect(first, 'the vac pulled').toBeGreaterThanOrEqual(0);
  // replayed from the same staging the frames are the same, so the shot is taken on a second pass: the button let go,
  // then held again for three frames (the pull's skid lasts its first 18%: 47 ms of the 0.26 s flight)
  await page.evaluate(() => window.__hts!.play(1, {}, 1 / 60));
  await frames(page, 30);
  await page.evaluate((use) => {
    const h = window.__hts!;
    const cam = h.state().camera as { yaw: number; pitch: number };
    for (let k = 0; k < 3; k++) h.play(1, { yaw: cam.yaw, aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: use }, 1 / 60);
  }, BTN_USE);
  await shot(page, 'vac-skid');
  const f1 = await feedback(page);
  const s1 = await state(page);
  const taken = s1.removedBy[TOOL_VAC] - s0.removedBy[TOOL_VAC];
  const pulls = (f1 as unknown as { pulls: number }).pulls - (f0 as unknown as { pulls: number }).pulls;
  console.log(`[juice] vac: ${taken} sprinkles over 33 frames; pulled ${pulls} (most in a frame ${Math.max(...per.map((p) => p.pulls))}), puffs for ${f1.puffFor - f0.puffFor}; frames recorded as a skid ${per.filter((p) => p.skid > 0).length} of ${per.filter((p) => p.taken > 0).length} that took something`);
  expect(taken).toBeGreaterThan(10);
  // every frame that took something pulled pieces and recorded the skid; at most eight a frame, the rest in its puff
  for (const p of per) {
    expect(p.pulls).toBe(Math.min(p.taken, VAC_PIECES_PER_FRAME));
    expect(p.skid).toBe(p.taken > 0 ? 1 : 0);
  }
  expect(pulls + (f1.puffFor - f0.puffFor)).toBe(taken);
  // and its texture, by the rate (not one sound per piece)
  expect((f1.sounds.vac ?? 0) - (f0.sounds.vac ?? 0)).toBeGreaterThan(0);
});

test('the pouch: nearly full it swells and the fill tone rises; full it bounces and turns solid with a thump; a press then is a dull jab of the tool', async ({ page }) => {
  test.setTimeout(400_000);
  // a pouch that takes a while to fill (the scraper's requirements bring the bigger carriers), filled by the
  // scraper walked along a wide curve over untouched ground
  await stageAt(page, `${own([['scraper.unlock', 1], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_SCRAPER} });`);
  await hintsDone(page);
  await frames(page, 4);
  const f0 = await feedback(page);
  const pouch = page.locator('.hud-pouch');
  const look = (): Promise<{ near: boolean; full: boolean; bounce: boolean; scale: number; bg: string; color: string }> =>
    pouch.evaluate((e) => {
      const cs = getComputedStyle(e);
      const m = /matrix\(([^,]+),/.exec(cs.transform);
      return { near: e.classList.contains('near'), full: e.classList.contains('full'), bounce: e.classList.contains('bounce'), scale: m ? Number(m[1]) : 1, bg: cs.backgroundColor, color: cs.color };
    });
  const before = await look();
  expect(before).toMatchObject({ near: false, full: false });
  // scraped through the rules to 76%, then on with the frames drawn until the pouch holds 80%
  expect(await page.evaluate(() => window.__hts!.state().pouchCap as number)).toBeGreaterThan(400);
  await page.evaluate((code) => new Function('h', code)(window.__hts!), SCRAPE_TO(0.76));
  await page.evaluate((code) => new Function('h', code)(window.__hts!), HOLD(300, 0.0015, 1, 'h.state().pouchN >= 0.8 * h.state().pouchCap'));
  await frames(page, 12);
  const near = await look();
  const f1 = await feedback(page);
  await shot(page, 'pouch-near');
  expect(near.near).toBe(true);
  expect(near.full).toBe(false);
  expect(near.scale).toBeCloseTo(1.06, 2);
  expect((f1.sounds.fill ?? 0) - (f0.sounds.fill ?? 0)).toBe(1);
  // on until it is full: the bounce, the solid tag and the thump (the bounce is a 360 ms animation in the page's own
  // time, which goes by faster than these frames are drawn: its class is watched for as it comes)
  await page.evaluate((code) => new Function('h', code)(window.__hts!), SCRAPE_TO(0.97));
  await pouch.evaluate((e) => {
    const w = window as unknown as { __bounced: boolean };
    w.__bounced = false;
    new MutationObserver(() => {
      if (e.classList.contains('bounce')) w.__bounced = true;
    }).observe(e, { attributes: true, attributeFilter: ['class'] });
  });
  await page.evaluate((code) => new Function('h', code)(window.__hts!), HOLD(300, 0.0015, 1, 'h.state().pouchN >= h.state().pouchCap'));
  await frames(page, 1);
  const full = await look();
  const f2 = await feedback(page);
  expect(full.full).toBe(true);
  expect(await page.evaluate(() => (window as unknown as { __bounced: boolean }).__bounced)).toBe(true);
  expect(full.bg).toBe('rgb(215, 38, 61)');
  expect(full.color).toBe('rgb(250, 250, 247)');
  expect((f2.sounds.thump ?? 0) - (f1.sounds.thump ?? 0)).toBe(1);
  // the button held on against a full pouch, standing: the tool's dull jab, and its sound
  await page.evaluate((code) => new Function('h', code)(window.__hts!), HOLD(90));
  await shot(page, 'pouch-full');
  const f3 = await feedback(page);
  console.log(`[juice] pouch: near at 80% (scale ${near.scale}), full (${full.bg}); fill tones ${(f1.sounds.fill ?? 0) - (f0.sounds.fill ?? 0)}, thumps ${(f2.sounds.thump ?? 0) - (f1.sounds.thump ?? 0)}; held on full for 1.5 s: dull jabs ${f3.dulls - f2.dulls}, dull sounds ${(f3.sounds.dull ?? 0) - (f2.sounds.dull ?? 0)}`);
  expect(f3.dulls - f2.dulls).toBeGreaterThanOrEqual(1);
  expect((f3.sounds.dull ?? 0) - (f2.sounds.dull ?? 0)).toBeGreaterThanOrEqual(1);
});

test("pouring: the inlet's own counter spins up through every number as the pieces go down, and holds the pour's total", async ({ page }) => {
  test.setTimeout(400_000);
  const chute = passProp('chute');
  const stand = { x: chute.x + 1.3 * Math.cos(chute.facing), y: chute.y + 1.3 * Math.sin(chute.facing) };
  const face = { x: chute.x + 0.262 * Math.cos(chute.facing), y: chute.y + 0.262 * Math.sin(chute.facing) };
  const lift = Math.atan2(EYE_HEIGHT, 1.3 - 0.262) - Math.atan2(EYE_HEIGHT - 0.5, 1.3 - 0.262);
  // the pouch filled with the brush on untouched ground in zone 2
  await stageAt(page, `${own([['brush.unlock', 1], ALL_CERTS])}\n past();\n${IN_ZONE(2, 1.5)}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_BRUSH} });\n${FILL_TO(0.9)}`);
  await hintsDone(page);
  const n0 = (await state(page)) as unknown as { pouchN: number };
  // at the chute, looking at its tally box
  await page.evaluate(
    ([su, sv, fu, fv, l]) => {
      const h = window.__hts!;
      h.teleport(su, sv);
      h.lookAt(fu, fv, l);
      h.stepTicks(1, { buttons: 0 });
      h.advance(0.1, 10);
    },
    [stand.x / R_MAJOR, stand.y / R_TUBE, face.x / R_MAJOR, face.y / R_TUBE, lift],
  );
  const shown: number[] = [];
  const target: number[] = [];
  let since = 0;
  for (let i = 0; i < 600 && since < 40; i++) {
    const r = (await page.evaluate(() => {
      const h = window.__hts!;
      h.play(1, {}, 1 / 60);
      return { c: (h.feedback() as unknown as Feedback).counters.find((k) => k.inlet === 0) ?? null, pouring: h.state().pouring as boolean };
    })) as { c: Feedback['counters'][number] | null; pouring: boolean };
    shown.push(r.c ? r.c.shown : -1);
    target.push(r.c ? r.c.target : -1);
    if (!r.pouring && i > 10) since++;
    if (i === 30) await shot(page, 'counter-spinning');
  }
  const s1 = (await state(page)) as unknown as { pouchN: number };
  const poured = n0.pouchN - s1.pouchN;
  console.log(`[juice] pour of ${poured}: the chute's counter shows ${shown.filter((_, i) => i % 10 === 0).join(' ')} ... ${shown[shown.length - 1]}`);
  expect(poured).toBeGreaterThan(10);
  // drawn all the way, rising through the numbers and never back, ending on the pour's total
  expect(shown.every((v) => v >= 0)).toBe(true);
  for (let i = 1; i < shown.length; i++) expect(shown[i]).toBeGreaterThanOrEqual(shown[i - 1]);
  expect(new Set(shown).size).toBeGreaterThan(8);
  expect(shown[shown.length - 1]).toBe(poured);
  expect(target[target.length - 1]).toBe(poured);
});

/** The pager: purchases away from the Pass (the stages that buy where the moment is). */
const PAGER = ['legs.pager', 1] as const;

/** Frames of a sixtieth of a second up to each time in `at` (seconds from now), a picture `name-<i>-<ms>ms` at each, and the feedback after. */
async function strip(page: Page, name: string, at: readonly number[]): Promise<Feedback[]> {
  const out: Feedback[] = [];
  let done = 0;
  for (let i = 0; i < at.length; i++) {
    const n = Math.round(at[i] * 60) - done;
    if (n > 0) await frames(page, n);
    done += Math.max(0, n);
    await shot(page, `${name}-${i + 1}-${Math.round(at[i] * 1000)}ms`);
    out.push(await feedback(page));
  }
  return out;
}

test('a zone certified: a colour wave rolls once across it, and on the map its outline draws itself', async ({ page }) => {
  test.setTimeout(400_000);
  // the pager, so that the certificate is bought standing in its zone (purchases are made at the Pass without it)
  await stageAt(page, `${own([PAGER])}\n past();\n${ACROSS_ZONE2}`);
  await hintsDone(page);
  await frames(page, 4);
  const f0 = await feedback(page);
  await shot(page, 'wave-0-before');
  expect(await page.evaluate(() => window.__hts!.command({ t: 'buy', item: 'paper.cert' }))).toBe(true);
  const seen = await strip(page, 'wave', [0.15, 0.5, 0.9, 1.4, 2.0, 3.2]);
  const f1 = seen[seen.length - 1];
  console.log(`[juice] cert: waves ${f1.sheens.wave - f0.sheens.wave}; sheens in their slots ${seen.map((f) => f.sheens.now.wave).join(' ')}; chords ${(f1.sounds.chord ?? 0) - (f0.sounds.chord ?? 0)}`);
  expect(f1.sheens.wave - f0.sheens.wave).toBe(1);
  expect(seen[0].sheens.now.wave).toBe(1);
  // once: gone by the end of its time (2.4 s, and a second more for each 250 m the zone is across)
  expect(f1.sheens.now.wave).toBe(0);
  expect((f1.sounds.chord ?? 0) - (f0.sounds.chord ?? 0)).toBe(1);
  // the map, opened afterwards: the outline was waiting for it, and draws itself round the zone
  const n0 = await page.evaluate(() => window.__hts!.mapNews());
  expect(n0.waiting).toBe(1);
  // zoomed in about the player (zone 2 is small at the map's whole size)
  await page.evaluate(() => window.__hts!.screen('map'));
  await page.evaluate(() => window.__hts!.mapZoom(4));
  await page.evaluate(() => window.__hts!.advance(0.45, 20));
  const n1 = await page.evaluate(() => window.__hts!.mapNews());
  await shot(page, 'wave-map-outline');
  expect(n1.playing).toEqual([{ kind: 'outline', zones: [2], t: expect.any(Number) }]);
  await page.evaluate(() => window.__hts!.advance(1.2, 20));
  const n2 = await page.evaluate(() => window.__hts!.mapNews());
  expect(n2.playing).toEqual([]);
  expect(n2.seen.played - n0.seen.played).toBe(1);
});

/** The share of the view that two pictures of it show differently: by more than `over` of 255 levels in any of the three colours. */
function changed(a: Uint8Array, b: Uint8Array, over = 6): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > over) n++;
  return n / (a.length / 4);
}

test('a certificate bought behind the Supply Locker: its wave waits until the locker is closed and the new zone is in sight, rolls once, and can be seen', async ({ page }) => {
  test.setTimeout(400_000);
  const W = 640;
  const H = 400;
  await page.setViewportSize({ width: W, height: H });
  // two and a half metres short of zone 2, the eye going out over it
  await stageAt(page, `${own([PAGER])}\n past();\n${BEFORE_ZONE2(2.5)}\n window.__into = Math.atan2((near.v - h.state().player.v) * ${R_TUBE}, wrap(near.u - h.state().player.u) * ring);\n h.look(window.__into, -0.16);\n h.advance(0.2, 10);`);
  await hintsDone(page);
  await hideHud(page, true);
  await painting(page, true);
  const run = (code: string): Promise<unknown> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
  await frames(page, 4);
  const before = await grab(page, W, H);
  await frames(page, 6);
  const still = changed(before, await grab(page, W, H));
  const f0 = await feedback(page);

  // bought behind the open locker: it waits there, however long the player reads on
  await run(`h.screen('catalog');\n h.advance(0.2, 10);`);
  expect(await page.evaluate(() => window.__hts!.command({ t: 'buy', item: 'paper.cert' }))).toBe(true);
  await run('h.advance(4, 10, { noDraw: true });\n h.draw();');
  const behind = await feedback(page);
  expect([behind.sheens.wave - f0.sheens.wave, behind.sheens.now.wave, behind.sheens.now.toRoll], 'behind the locker').toEqual([0, 0, 1]);
  // closed: the browser gives no pointer here, so the prompt to click stands before the view, and the wave waits on
  await run('h.screen(null);');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().overlay)).toBe('prompt');
  await frames(page, 30);
  const prompted = await feedback(page);
  expect([prompted.sheens.wave - f0.sheens.wave, prompted.sheens.now.toRoll], 'behind the prompt').toEqual([0, 1]);
  // back at work, the player looking the other way: still waiting
  await run(`h.overlay('none');\n h.look(window.__into + Math.PI, 0.5);`);
  await frames(page, 60);
  const away = await feedback(page);
  expect([away.sheens.wave - f0.sheens.wave, away.sheens.now.toRoll], 'looking away').toEqual([0, 1]);

  // turned to the zone: it starts within a fifth of a second and passes over the ground in sight
  await run('h.look(window.__into, -0.16);');
  let began = -1;
  const seen: number[] = [];
  for (let i = 0; i < 80; i++) {
    await frames(page, 3);
    const f = await feedback(page);
    if (began < 0 && f.sheens.wave > f0.sheens.wave) began = (i + 1) * 3;
    if (began >= 0 && f.sheens.now.wave === 0) break;
    if (began >= 0 && seen.length < 20) seen.push(changed(before, await grab(page, W, H)));
    if (i === 8) await shot(page, 'wave-in-sight');
  }
  const f1 = await feedback(page);
  console.log(`[juice] wave after the locker: began ${began} frames after the zone came in sight; share of the view changed: ${(100 * still).toFixed(1)}% before, then ${seen.map((x) => (100 * x).toFixed(1)).join(' ')}%`);
  expect(began, 'frames until it starts').toBeGreaterThan(0);
  expect(began, 'frames until it starts').toBeLessThanOrEqual(12);
  expect(f1.sheens.wave - f0.sheens.wave, 'one wave').toBe(1);
  expect([f1.sheens.now.wave, f1.sheens.now.toRoll], 'over').toEqual([0, 0]);
  // seen: over a tenth of the view at its strongest, and for a third of a second no less than a twentieth
  expect(Math.max(...seen)).toBeGreaterThan(0.1 + still);
  expect(seen.filter((x) => x > 0.05 + still).length * 3).toBeGreaterThanOrEqual(20);
});

/** In the page: zone 2 certified and finished but for its tile nearest the player (`near`), which is thinned to just over its Clean Sweep. */
const ZONE2_ALL_BUT_ONE = `
  ${BEFORE_ZONE2(3)}
  for (let i = 0; i < all.length; i++) if (all[i][3] === 2 && all[i][1] > 0 && i !== near.tile && all[i][2] === 0) h.thinTile(0, i, 'crew');
  past();
  let thin = null;
  for (const share of [0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.3, 0.5]) {
    try {
      thin = h.thinTile(share, near.tile, 'hand');
      break;
    } catch (e) {
      if (!String(e).includes('Clean Sweep')) throw e;
    }
  }
  h.advance(0.2, 10);`;

/** Finish zone 2's last tile by hand; the frames of `at`; and the feedback before and after. */
async function finishZone2(page: Page, near: { tile: number }, name: string, at: readonly number[]): Promise<{ f0: Feedback; seen: Feedback[] }> {
  await hintsDone(page);
  await frames(page, 4);
  const f0 = await feedback(page);
  await page.evaluate((t) => window.__hts!.thinTile(0, t, 'hand'), near.tile);
  const seen = await strip(page, name, at);
  return { f0, seen };
}

test('a zone finished: a gloss wipe rolls across the whole zone, confetti falls, and the map shows the wipe', async ({ page }) => {
  test.setTimeout(400_000);
  const near = (await stageAt(page, `${own([['paper.cert', 1]])}\n past();\n${ZONE2_ALL_BUT_ONE}\n return near;`)) as { tile: number };
  const { f0, seen } = await finishZone2(page, near, 'zone', [0.1, 0.4, 0.8, 1.3, 1.9, 3.2]);
  const f1 = seen[seen.length - 1];
  console.log(`[juice] zone finished: zone wipes ${f1.sheens.zone - f0.sheens.zone}, tile wipes ${f1.sheens.rect - f0.sheens.rect}; confetti ${f1.confetti - f0.confetti} in ${f1.juice.confettiBursts - f0.juice.confettiBursts} burst; jingles ${(f1.sounds.jingle ?? 0) - (f0.sounds.jingle ?? 0)}; shakes ${f1.shakeKicks - f0.shakeKicks}`);
  expect(f1.sheens.zone - f0.sheens.zone).toBe(1);
  expect(seen[0].sheens.now.zone).toBe(1);
  expect(f1.sheens.now.zone).toBe(0);
  expect(f1.juice.confettiBursts - f0.juice.confettiBursts).toBe(1);
  expect(f1.confetti - f0.confetti).toBeGreaterThan(100);
  expect((f1.sounds.jingle ?? 0) - (f0.sounds.jingle ?? 0)).toBe(1);
  expect(f1.shakeKicks - f0.shakeKicks).toBe(1);
  // the map, opened now: the wipe waited for it, and crosses the zone there
  await page.evaluate(() => window.__hts!.screen('map'));
  await page.evaluate(() => window.__hts!.mapZoom(4));
  await page.evaluate(() => window.__hts!.advance(0.4, 20));
  const n1 = await page.evaluate(() => window.__hts!.mapNews());
  await shot(page, 'zone-map-wipe');
  expect(n1.playing).toEqual([{ kind: 'wipe', zones: [2], t: expect.any(Number) }]);
});

test('reduced motion: a zone finished throws no confetti, and its wipe still rolls across it', async ({ page }) => {
  test.setTimeout(400_000);
  const near = (await stageAt(page, `${own([['paper.cert', 1]])}\n past();\n h.settings({ reducedMotion: true });\n${ZONE2_ALL_BUT_ONE}\n return near;`)) as { tile: number };
  const { f0, seen } = await finishZone2(page, near, 'zone-reduced', [0.4, 1.3]);
  const f1 = seen[seen.length - 1];
  expect(f1.sheens.zone - f0.sheens.zone).toBe(1);
  expect(f1.confetti - f0.confetti).toBe(0);
  expect(f1.juice.confettiBursts - f0.juice.confettiBursts).toBe(0);
  expect((f1.sounds.jingle ?? 0) - (f0.sounds.jingle ?? 0)).toBe(1);
});

test('a purchase: the stat it changed flashes its new value on the heads-up display for 2 s; bought again, its line takes the newest value; other items share the flash, three lines at most', async ({ page }) => {
  // 3.2 minutes of its 5 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(420_000);
  await stageAt(page, `${own([['brush.unlock', 1]])}`);
  await hintsDone(page);
  const flash = page.locator('.stat-flash');
  const lines = (): Promise<string[]> => flash.evaluate((e) => (e.classList.contains('show') ? (e as HTMLElement).innerText.split('\n').filter((l) => l.trim() !== '') : []));
  const buy = (item: string): Promise<boolean> => page.evaluate((id) => window.__hts!.command({ t: 'buy', item: id }), item);
  const name = (id: string): string => tIn('en', `cat.${id}.name` as never);
  expect(await lines()).toEqual([]);
  await page.evaluate(() => window.__hts!.grant(1e11));
  // (Forgiving Tips: four levels, and none waits for another item)
  expect(await buy('tweezers.snap')).toBe(true);
  await frames(page, 1);
  const one = await lines();
  await shot(page, 'stat-flash');
  expect(one).toHaveLength(1);
  expect(one[0].startsWith(`${name('tweezers.snap')}: `)).toBe(true);
  // up for 2 s of play, then gone
  await frames(page, 110);
  expect(await lines()).toEqual(one);
  await frames(page, 12);
  expect(await lines()).toEqual([]);
  // three levels in a row: one line, the newest value
  for (let i = 0; i < 3; i++) expect(await buy('tweezers.snap')).toBe(true);
  await frames(page, 1);
  const again = await lines();
  expect(again).toHaveLength(1);
  expect(again[0]).not.toBe(one[0]);
  // other items while it is up: a line each, the newest first; past three, the oldest fold into one line
  const others = ['carry.apron', 'brush.radius', 'brush.rate'];
  for (const id of others) expect(await buy(id)).toBe(true);
  await frames(page, 1);
  const many = await lines();
  await shot(page, 'stat-flash-merged');
  console.log(`[juice] stat flash: ${JSON.stringify(one)}; three levels: ${JSON.stringify(again)}; then ${others.join(', ')}: ${JSON.stringify(many)}`);
  expect(many).toHaveLength(FEEDBACK_CAPS.statLines);
  expect(many[0].startsWith(`${name('brush.rate')}: `)).toBe(true);
  expect(many[1].startsWith(`${name('brush.radius')}: `)).toBe(true);
  expect(many[2]).toBe(tIn('en', 'hud.statMore', { n: 2 }));
});

/** Grey levels of a picture (0..255). */
function grey(img: { width: number; height: number; rgba: Uint8Array }): Float32Array {
  const g = new Float32Array(img.width * img.height);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * img.rgba[i * 4] + 0.587 * img.rgba[i * 4 + 1] + 0.114 * img.rgba[i * 4 + 2];
  return g;
}

/**
 * How far the picture `b` is moved from `a` (pixels, right and down), over the box [x0, y0, x1, y1): the whole
 * shift of up to `max` pixels each way that matches best (mean absolute difference, every second pixel), refined
 * to a tenth of a pixel by a parabola through its neighbours.
 */
function shiftOf(a: Float32Array, b: Float32Array, w: number, box: readonly [number, number, number, number], max: number): { dx: number; dy: number; r: number } {
  const [x0, y0, x1, y1] = box;
  const cost = (dx: number, dy: number): number => {
    let sum = 0;
    let n = 0;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        sum += Math.abs(b[y * w + x] - a[(y - dy) * w + (x - dx)]);
        n++;
      }
    }
    return sum / n;
  };
  let best = { dx: 0, dy: 0, c: Infinity };
  for (let dy = -max; dy <= max; dy++) {
    for (let dx = -max; dx <= max; dx++) {
      const c = cost(dx, dy);
      if (c < best.c) best = { dx, dy, c };
    }
  }
  const sub = (cm: number, c0: number, cp: number): number => {
    const d = cm - 2 * c0 + cp;
    return d > 1e-9 ? Math.max(-0.5, Math.min(0.5, (0.5 * (cm - cp)) / d)) : 0;
  };
  const dx = best.dx + sub(cost(best.dx - 1, best.dy), best.c, cost(best.dx + 1, best.dy));
  const dy = best.dy + sub(cost(best.dx, best.dy - 1), best.c, cost(best.dx, best.dy + 1));
  return { dx, dy, r: Math.hypot(dx, dy) };
}

test('shake tiers measured on captured frames: 2, 4 and 8 px at 100%, half as far at 50%, nothing at 0', async ({ page }) => {
  // 11.9 minutes of its 15 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(1_440_000);
  // the view the tiers are made for: 1280 x 800, standing at the Pass after the tutorial, its things in view
  await stageAt(page, `${own([])}\n past();`);
  await hintsDone(page);
  // a band across the middle of the view, above the hand (the display, the reticle with it, hidden), where a
  // turn of the camera moves the picture by the tier: off the middle a turn moves it further (by 1 / cos^2 of the
  // angle off the axis: 5% at a quarter of the width). Captured alone (a whole frame takes a second to capture
  // and decode), matched over all of it but the margin the largest shift needs.
  const CLIP = { x: 440, y: 290, width: 400, height: 150 };
  const W = CLIP.width;
  const BOX = [12, 12, CLIP.width - 12, CLIP.height - 12] as const;
  const capture = async (): Promise<Float32Array> => {
    await hideHud(page, true);
    const img = decodePng(await page.screenshot({ type: 'png', clip: CLIP }));
    await hideHud(page, false);
    expect(img.width).toBe(W);
    return grey(img);
  };
  // what the world draws is measured: the display hidden (D371); the pictures are taken with it
  const rows: { pct: number; tier: number; first: number; most: number }[] = [];
  for (const pct of [100, 50, 0]) {
    await page.evaluate((p) => window.__hts!.settings({ shake: p }), pct);
    await frames(page, 30);
    const ref = await capture();
    if (pct === 100 && SHOTS) await shot(page, 'shake-ref');
    for (const tier of [2, 4, 8] as const) {
      await page.evaluate(([px, secs, hz]) => window.__hts!.shake(px, secs, hz), [tier, SHAKE_SECS, SHAKE_HZ]);
      let first = 0;
      let most = 0;
      // every frame of the kick's first eight, then every fourth to its end
      for (let f = 1; f <= SHAKE_SECS * 60 + 2; f += f < 8 ? 1 : 4) {
        await frames(page, f < 8 ? 1 : 4);
        if (f === 1 && pct === 100 && SHOTS) await shot(page, `shake-${tier}px`);
        const r = shiftOf(ref, await capture(), W, BOX, tier + 3).r;
        if (f === 1) first = r;
        most = Math.max(most, r);
      }
      // settled again
      await frames(page, 30);
      const after = shiftOf(ref, await capture(), W, BOX, 3).r;
      expect(after, `still after the ${tier} px kick at ${pct}%`).toBeLessThan(0.2);
      rows.push({ pct, tier, first, most });
    }
  }
  console.log(`[juice] shake on captured frames (1280 x 800, pixels the picture moved at its first frame / the most over the kick): ${rows.map((r) => `${r.tier} px at ${r.pct}%: ${r.first.toFixed(2)} / ${r.most.toFixed(2)}`).join('; ')}`);
  for (const r of rows) {
    const size = (r.tier * r.pct) / 100;
    // within its size (a tenth of a pixel for the measure), and at its size on the first frame
    expect(r.most, `${r.tier} px at ${r.pct}%`).toBeLessThanOrEqual(size + 0.25);
    if (r.pct > 0) expect(r.first, `${r.tier} px at ${r.pct}%, first frame`).toBeGreaterThanOrEqual(size - 0.4);
    else expect(r.most).toBeLessThan(0.2);
  }
});

/** A frame source for the flash meters: the view as it is now, decoded. */
async function grab(page: Page, w: number, h: number, path = ''): Promise<Uint8Array> {
  const png = await page.screenshot({ type: 'png' });
  if (path) {
    mkdirSync(DUMP, { recursive: true });
    writeFileSync(path, png);
  }
  const img = decodePng(png);
  expect([img.width, img.height]).toEqual([w, h]);
  return img.rgba;
}

interface Flashes {
  name: string;
  frames: number;
  /** The view's light (tools/flash.ts FullScreenMeter): the most swings in a second (a full-screen flash is a pair) and the largest share swinging together. */
  wholeSwings: number;
  wholeShare: number;
  /** The brief's 10-degree fields (on the reduced-flashing runs). */
  flashes: number;
  share: number;
}

/**
 * The display's own animations (CSS animations and transitions: a banner dropping, a plate sliding in, a stamp)
 * moved on by the same sixtieth of a second as the world, and held there for the capture (`run` false: let go
 * again). They run on the wall clock, and a frame captured here takes a good part of a second of it: left alone,
 * Last Call's banner of 7 s comes and goes within a dozen captured frames, a flash the player never sees. The
 * display's own timers (a banner's time up) already count the frames' time.
 */
const domClock = (page: Page, run: boolean): Promise<void> =>
  page.evaluate((on) => {
    const w = window as unknown as { __juiceClock?: WeakSet<Animation> };
    if (!on) {
      for (const a of document.getAnimations()) if (w.__juiceClock?.has(a)) a.play();
      delete w.__juiceClock;
      return;
    }
    // those already running when the measure begins are held where they are; those begun since, from their start
    const begun = w.__juiceClock !== undefined;
    const held = (w.__juiceClock ??= new WeakSet());
    for (const a of document.getAnimations()) {
      if (!held.has(a)) {
        held.add(a);
        a.pause();
        if (begun) a.currentTime = 0;
      }
      a.currentTime = Number(a.currentTime ?? 0) + 1000 / 60;
    }
  }, run);

/**
 * `n` frames of a sixtieth of a second captured and measured, `act` run before frame `at` (the moment), for a
 * full-screen flash (tools/flash.ts FullScreenMeter: a pair of opposite swings of more than a quarter of the view's
 * light, read in squares of it); with `fields`, the brief's 10-degree fields too, pixel by pixel (the reduced-
 * flashing measure, D356). `each` plays a frame (by default with nothing held); the display's animations keep
 * the frames' time (domClock).
 */
async function measure(page: Page, name: string, w: number, h: number, n: number, act: () => Promise<unknown>, at = 6, fields = false, each: () => Promise<unknown> = () => frames(page, 1)): Promise<Flashes> {
  const whole = new FullScreenMeter(w, h, 60);
  const tenth = fields ? new FlashMeter(w, h, 60) : null;
  await painting(page, true);
  for (let i = 0; i < n; i++) {
    if (i === at) await act();
    await each();
    await domClock(page, true);
    const rgba = await grab(page, w, h, DUMP && `${DUMP}/${name.replace(/[^a-z0-9]+/gi, '-')}-${String(i).padStart(3, '0')}.png`);
    whole.push(rgba);
    tenth?.push(rgba);
  }
  await domClock(page, false);
  await painting(page, false);
  const a = whole.report();
  const b = tenth?.report();
  const r = { name, frames: a.frames, wholeSwings: a.maxSwings, wholeShare: a.maxShare, flashes: b ? b.flashesPerSecond : 0, share: b ? b.maxShare : 0 };
  console.log(`[juice] flash, ${name}: ${r.frames} frames; the view's light: most swings in a second ${r.wholeSwings}, largest share swinging together ${(100 * r.wholeShare).toFixed(1)}%${b ? `; 10-degree fields: flashes a second ${r.flashes}, largest share ${(100 * r.share).toFixed(1)}%` : ''}`);
  return r;
}

test('no full-screen flash at the biggest moments, reduce flashing off: a zone certified, a purchase, a zone finished, a find, a milestone with its hit-pause (and the light shifting), a candy chain', async ({ page }) => {
  test.setTimeout(1_200_000);
  const W = 640;
  const H = 400;
  await page.setViewportSize({ width: W, height: H });
  await stageAt(page, `${own([PAGER])}\n past();\n${ACROSS_ZONE2}`);
  await hintsDone(page);
  const run = (code: string): Promise<unknown> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
  const all: Flashes[] = [];
  // a zone certified: its colour wave rolls across the view
  all.push(await measure(page, 'zone certified (colour wave)', W, H, 150, () => run(`if (!h.command({ t: 'buy', item: 'paper.cert' })) throw new Error('refused');`)));
  // every other zone certified, quietly: the find lies in zone 3, and the crew clears the milestone's sprinkles from them
  const certs = plan([ALL_CERTS], [['paper.cert', 1]]);
  await run(`${BUY}${PAST}\n h.grant(${certs.mc + 10_000_000});\n for (const id of ${JSON.stringify(certs.ids)}) buy(id);\n past();`);
  // a purchase at the Supply Locker: the PAID stamp, the drawer
  await run(`h.screen('catalog');\n h.advance(0.2, 10);`);
  all.push(await measure(page, 'purchase (the catalog, PAID)', W, H, 60, () => run(`if (!h.command({ t: 'buy', item: 'tweezers.speed' })) throw new Error('refused');`)));
  await run(`h.screen(null);\n h.advance(0.3, 10);`);
  // a zone finished: its wipe, the confetti, the last tile's stragglers, the shake
  await run(`${BUY}${CLEAR_TO}${PAST}\n ${ZONE2_ALL_BUT_ONE}\n window.__near = near;`);
  await hintsDone(page);
  all.push(await measure(page, 'zone finished (wipe, confetti, stragglers, 8 px shake)', W, H, 160, () => run(`h.thinTile(0, window.__near.tile, 'hand');`)));
  // a find picked up: the slow-down, the card
  const A = FINDS.findIndex((f) => f.id === 'fortuneSlip');
  await run(`
    h.uncoverFind(${A});
    const [u, v] = h.findsView(${A}).lies;
    h.teleport(u + 1.2 / (${R_MAJOR} + ${R_TUBE} * Math.sin(v)), v);
    h.lookAt(u, v);
    h.advance(0.3, 10);`);
  await hintsDone(page);
  all.push(await measure(page, 'find picked up', W, H, 90, () => run(`if (!h.command({ t: 'takeFind', find: ${A} })) throw new Error('not taken');`)));
  // a milestone with its ceremony (the 500,000th: the first past 1%, where the morning turns to lunch)
  await run(`
    ${BUY}${CLEAR_TO}${PAST}
    const left = 499990 - h.state().removed;
    if (left > 0) h.crewRemove(left);
    past();`);
  await hintsDone(page);
  const day0 = (await page.evaluate(() => window.__hts!.render().daylight)) as unknown as number;
  const kicks0 = (await feedback(page)).shakeKicks;
  all.push(await measure(page, 'milestone 500,000 (ceremony, hit-pause, the light shifting)', W, H, 90, () => run(`h.crewRemove(20);`)));
  await frames(page, 7 * 60);
  const day1 = (await page.evaluate(() => window.__hts!.render().daylight)) as unknown as number;
  // the full ceremony: its shake was kicked
  expect((await feedback(page)).shakeKicks - kicks0).toBe(1);
  // a candy chain set off by a pluck
  await run(`
    h.command({ t: 'tool', tool: 0 });
    const pc = h.candyPiece(0, 0, 20);
    if (!pc) throw new Error('no vein of candy');
    h.teleport(pc.u + 1.6 / (${R_MAJOR} + ${R_TUBE} * Math.sin(pc.v)), pc.v);
    h.lookAt(pc.u, pc.v);
    h.advance(0.3, 10);`);
  let landed = false;
  all.push(
    await measure(page, 'candy chain', W, H, 90, async () => {
      for (let k = 0; k < 40 && !landed; k++) {
        landed = (await page.evaluate((use) => {
          const h = window.__hts!;
          const cam = h.state().camera as { yaw: number; pitch: number };
          const r0 = h.state().removed as number;
          h.play(1, { aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: use }, 1 / 60);
          return h.state().removed !== r0;
        }, BTN_USE)) as boolean;
      }
    }),
  );
  console.log(`[juice] the light: ${day0} before the 500,000th milestone, ${day1} 7 s after it`);
  expect(landed, 'the pluck set the chain off').toBe(true);
  expect([day0, day1]).toEqual([0, 1]);
  for (const r of all) expect(r.wholeSwings, `${r.name}: a pair of opposite swings of the view's light is a full-screen flash`).toBeLessThanOrEqual(1);
});

test('no full-screen flash at Last Call and at the bell, reduce flashing off', async ({ page }) => {
  test.setTimeout(1_200_000);
  const W = 640;
  const H = 400;
  await page.setViewportSize({ width: W, height: H });
  await stageAt(page, `h.fixture('lastCall');\n h.command({ t: 'tool', tool: 0 });`);
  await hintsDone(page);
  expect(((await state(page)) as unknown as { lastCall: number }).lastCall, 'Last Call is still to come').toBe(-1);
  const all: Flashes[] = [];
  const run = (code: string): Promise<unknown> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
  all.push(await measure(page, 'Last Call', W, H, 120, () => run(`h.crewRemove(${LAST_CALL_SHORT + 1});`)));
  expect(((await state(page)) as unknown as { lastCall: number }).lastCall).toBeGreaterThanOrEqual(0);
  await run(`${LAST_ONE}\n h.overlay('none');\n ${PLUCK}`);
  all.push(await measure(page, 'the bell rung (the ending begins)', W, H, 150, () => run(`if (!h.command({ t: 'bell' })) throw new Error('the bell was not rung');`)));
  for (const r of all) expect(r.wholeSwings, `${r.name}: a pair of opposite swings of the view's light is a full-screen flash`).toBeLessThanOrEqual(1);
});

test('with reduced flashing, every new sight holds to three flashes a second on frames captured with the camera still: the colour wave, the zone wipe with its confetti and stragglers, the brush skitter and its trail', async ({ page }) => {
  test.setTimeout(1_200_000);
  const W = 1024;
  const H = 768;
  await page.setViewportSize({ width: W, height: H });
  await stageAt(page, `${own([['brush.unlock', 1], PAGER])}\n past();\n h.settings({ reduceFlashing: true });\n${ACROSS_ZONE2}`);
  await hintsDone(page);
  const run = (code: string): Promise<unknown> => page.evaluate((c) => new Function('h', c)(window.__hts!), code);
  const all: Flashes[] = [];
  all.push(await measure(page, 'colour wave, reduced flashing', W, H, 150, () => run(`if (!h.command({ t: 'buy', item: 'paper.cert' })) throw new Error('refused');`), 6, true));
  await run(`${BUY}${CLEAR_TO}${PAST}\n ${ZONE2_ALL_BUT_ONE}\n window.__near = near;`);
  await hintsDone(page);
  all.push(await measure(page, 'zone wipe, confetti and stragglers, reduced flashing', W, H, 160, () => run(`h.thinTile(0, window.__near.tile, 'hand');`), 6, true));
  // the brush in zone 1, over untouched ground
  await run(`${IN_ZONE(1, 1.5)}\n h.command({ t: 'tool', tool: ${TOOL_BRUSH} });\n h.advance(0.3, 10);`);
  await hintsDone(page);
  // the brush held down, the camera still: a stroke a second
  const cam = (await state(page)).camera;
  const stroke = (): Promise<unknown> =>
    page.evaluate(([y, p, use]) => window.__hts!.play(1, { aimYaw: y, aimPitch: p, buttons: use }, 1 / 60), [cam.yaw, cam.pitch, BTN_USE] as const);
  const r0 = (await state(page)).removed;
  all.push(await measure(page, 'brush skitter and trail, reduced flashing', W, H, 150, () => Promise.resolve(), 0, true, stroke));
  expect((await state(page)).removed - r0, 'the brush took pieces').toBeGreaterThan(0);
  for (const r of all) {
    expect(r.flashes, r.name).toBeLessThanOrEqual(FLASHES_PER_SECOND);
    expect(r.wholeSwings, r.name).toBeLessThanOrEqual(1);
  }
});

test('caps at late-game rates (the 4h fixture: the Glazier, the crew, busbots, posts, the flies at work): leaps, skitters and pulls held to their caps, the rest merged into puffs, nothing dropped', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // the player on untouched ground with the scraper, the widest area tool they own at four hours
  await page.evaluate(
    (code) => {
      const h = window.__hts!;
      h.freeze(true);
      h.fixture('4h');
      new Function('h', code)(h);
      h.advance(2, 15);
    },
    `let placed = 0;
    for (const z of [10, 9, 8, 7, 6, 5, 4, 3]) {
      try {
        ${IN_ZONE(0, 1.6).replaceAll('=== 0 &&', '=== z &&').replaceAll('zone 0', "zone ' + z + '")}
        placed = z;
        break;
      } catch (e) {
        if (!String(e).includes('zone')) throw e;
      }
    }
    if (!placed) throw new Error('no untouched ground anywhere at four hours');
    if (!h.command({ t: 'tool', tool: ${TOOL_SCRAPER} })) throw new Error('no scraper at four hours');`,
  );
  const r = (await page.evaluate((use) => {
    const h = window.__hts!;
    const fb = () => h.feedback() as unknown as Feedback & { juice: Record<string, number> };
    const a = fb();
    const s0 = h.state() as unknown as { removed: number; tilesDone: number };
    let leapMost = 0;
    let skitMost = 0;
    let last = a;
    // the player at work too, the tool they hold held down where they look
    const cam = h.state().camera as { yaw: number; pitch: number };
    for (let i = 0; i < 180; i++) {
      h.play(1, { mf: 0.6, yaw: cam.yaw, aimYaw: cam.yaw, aimPitch: cam.pitch, buttons: use }, 1 / 60);
      const f = fb();
      leapMost = Math.max(leapMost, f.leaps - last.leaps);
      skitMost = Math.max(skitMost, f.skitter - last.skitter);
      last = f;
    }
    const s1 = h.state() as unknown as { removed: number; tilesDone: number };
    const b = last;
    const d = (k: string): number => (b.juice[k] ?? 0) - (a.juice[k] ?? 0);
    return {
      secs: 3,
      removed: s1.removed - s0.removed,
      tiles: s1.tilesDone - s0.tilesDone,
      stragglers: d('stragglers'),
      leapt: d('leapt'),
      leapPuffed: d('leapPuffed'),
      leapUnseen: d('leapUnseen'),
      leapOver: d('leapOver'),
      fxFull: d('fxFull'),
      area: d('areaPieces'),
      areaSkitter: d('areaSkitter'),
      areaPuffed: d('areaPuffed'),
      areaVac: d('areaVac'),
      wipes: b.sheens.rect - a.sheens.rect,
      merged: b.sheens.merged - a.sheens.merged,
      far: b.sheens.far - a.sheens.far,
      puffs: b.puffs - a.puffs,
      puffFor: b.puffFor - a.puffFor,
      pulls: (b as unknown as { pulls: number }).pulls - (a as unknown as { pulls: number }).pulls,
      leapMost,
      skitMost,
      audio: h.audio() as unknown as Record<string, number>,
    };
  }, BTN_USE)) as unknown as Record<string, number> & { audio: Record<string, number> };
  console.log(`[juice] late game, 3 s of the 4h fixture: ${r.removed} sprinkles, ${r.tiles} tiles finished; stragglers ${r.stragglers}: leapt ${r.leapt}, in puffs ${r.leapPuffed}, beyond view ${r.leapUnseen}, tiles past the queue ${r.leapOver}; frames whose list of pieces came full ${r.fxFull}; area tools ${r.area}: skittered ${r.areaSkitter}, in puffs ${r.areaPuffed}, the vac's ${r.areaVac}; tile wipes ${r.wipes} (merged ${r.merged}, beyond view ${r.far}); puffs ${r.puffs} standing for ${r.puffFor}; pulls ${r.pulls}; most leaps in a frame ${r.leapMost}, most skitters ${r.skitMost}; sound voices at most ${r.audio.peakVoices} of ${r.audio.cap}, merged ${r.audio.merged}, gave way ${r.audio.gaveWay}, dropped ${r.audio.dropped}`);
  expect(r.tiles).toBeGreaterThan(0);
  expect(r.leapMost).toBeLessThanOrEqual(FEEDBACK_CAPS.leapsPerFrame);
  expect(r.skitMost).toBeLessThanOrEqual(FEEDBACK_CAPS.skitterPerFrame);
  // every straggler the frames saw is drawn (with the pieces taken from its tile in the frame it was finished):
  // leaping, in a puff, or beyond view (merged, not dropped)
  expect(r.leapt + r.leapPuffed + r.leapUnseen).toBeGreaterThanOrEqual(r.stragglers);
  // no frame's list of pieces from the rules came full
  expect(r.fxFull).toBe(0);
  expect(r.area).toBe(r.areaSkitter + r.areaPuffed + r.areaVac);
  expect(r.leapOver).toBe(0);
});

/** The 4h fixture at work for two seconds, then `n` frames of a sixtieth of a second: the renderer's own time for each. */
const LATE_SCENE = (n: number) => `
  h.freeze(true);
  h.fixture('4h');
  h.advance(2, 15);
  const cpu = [];
  const inst = [];
  for (let i = 0; i < ${n}; i++) {
    h.advance(1 / 60, 60);
    const st = h.render();
    cpu.push(st.cpuMs);
    inst.push(st.instances);
  }
  cpu.sort((a, b) => a - b);
  const st = h.render();
  return { cpu: cpu[cpu.length >> 1], cpuHi: cpu[Math.floor(cpu.length * 0.9)], calls: st.calls, triangles: st.triangles, instances: Math.max(...inst) };
`;

test('cost: the late-game frame (4h fixture, the crew and machines at work)', async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const r = (await page.evaluate((code) => new Function('h', code)(window.__hts!), LATE_SCENE(40))) as { cpu: number; cpuHi: number; calls: number; triangles: number; instances: number };
  await painting(page, true);
  const { all } = await page.evaluate(() => window.__hts!.cost(5));
  console.log(`[juice] late-game frame (4h fixture, test preset, 1280 x 800): renderer ${r.cpu.toFixed(2)} ms median, ${r.cpuHi.toFixed(2)} ms 90th centile; whole frame ${all.toFixed(1)} ms (median of 5); draw calls ${r.calls}, triangles ${r.triangles}, instances up to ${r.instances}`);
  expect(r.calls).toBeGreaterThan(0);
});
