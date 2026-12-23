// What the M4 house rules change on screen (docs/SPEC.md, "Gold Stars and
// perks" and "Removing friction"; M4, D144). Straggler glow: with the rule
// taken at the Pass, the last sprinkles of a tile with a tenth or less of
// them left get a gold halo on the glaze, and from further off the tile goes
// gold, so a nearly finished tile shows from across the field, at the fullest
// and at the faintest of its slow swell; put back, they are plain again.
// Ticket radar: with the rule, the compass marks where each ticket on the
// rail can be worked, named by the table that ordered it; without it, only
// the first ticket with a target, as "Order". Colonies on the move: a colony
// with nothing left in reach moves itself in the rules at once, and its box
// is carried over on screen. The fork at popping candy: with the rule, the
// gauge reads "Popping candy" and its needle leans toward the piece. The
// hooks stage the stars (sprinkles removed as the ants would), thinned or
// swept tiles, the tickets on the rail and the finds already marked; the
// frames, the compass, the gauge and the sounds are the game's own.

import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { SPAWN } from '../../src/content/pass.ts';
import { MILESTONES } from '../../src/content/milestones.ts';
import { PERKS } from '../../src/content/perks.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { t } from '../../src/i18n/index.ts';
import { tilesInRange } from '../../src/sim/crew.ts';
import { R_MAJOR, R_TUBE, ringAt, surfDist, tileCenterU, tileCenterV } from '../../src/sim/geom.ts';
import { BTN_FORK } from '../../src/sim/index.ts';
import { CARRY_LIFT, CARRY_MAX, CARRY_MIN } from '../../src/render/placed.ts';
import { STRAGGLER_PERIOD, STRAGGLER_SWELL } from '../../src/render/straggler.ts';
import { decodePng, type Image } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, COMPASS_CLEAR, RAIL_AS, hintsDone, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): the picture read is of a view that stands still.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  stars: { free: number; earned: number };
  perks: string[];
  rail: string[];
  player: { u: number; v: number };
  camera: { yaw: number; pitch: number };
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const glowing = (page: Page): Promise<number> => page.evaluate(() => window.__hts!.render().glowing);
/** Points of the straggler glow's swell (render().glowPhase): its faintest, a quarter down, and its fullest. */
const FAINTEST = 0;
const FULLEST = 0.5;

/** Load a new shift with every zone certified (and anything else asked for), past its tutorial, and be at work with the world frozen. */
async function begin(page: Page, more: readonly (readonly [string, number])[] = []): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, own([ALL_CERTS, ...more]));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

/** Take (on) or put back (off) a house rule at the Pass, through the rules, and come back to where the player stood, looking the same way. */
const atThePass = (page: Page, id: string, on: boolean): Promise<boolean> =>
  page.evaluate(
    ([id, on, rt]) => {
      const h = window.__hts!;
      const s = h.state() as unknown as State;
      h.teleport(0, 0.6 / rt);
      const ok = h.command({ t: 'perk', id, on });
      h.teleport(s.player.u, s.player.v);
      h.look(s.camera.yaw, s.camera.pitch);
      h.advance(0.3, 10);
      return ok;
    },
    [id, on, R_TUBE] as const,
  );

/**
 * Sprinkles to remove the ants' way (far off in the last zone) for the ladder milestones, a star each, to
 * have paid at least `stars`, with room to spare: read from the tables, so the stars follow the perk's price.
 */
function removalFor(stars: number): number {
  let paid = 0;
  for (const m of MILESTONES) {
    if (m.kind !== 'ladder') continue;
    paid += m.stars;
    if (paid >= stars) return m.n + 10_000;
  }
  throw new Error(`the ladder pays fewer than ${stars} stars`);
}

/** How warm a box of the frame is: the mean of red less blue (-255..255), centred at (cx, cy), w x h pixels. */
function meanWarmth(img: Image, cx: number, cy: number, w: number, h: number): number {
  let sum = 0;
  let n = 0;
  for (let y = Math.round(cy - h / 2); y < Math.round(cy + h / 2); y++) {
    for (let x = Math.round(cx - w / 2); x < Math.round(cx + w / 2); x++) {
      const o = (y * img.width + x) * 4;
      sum += img.rgba[o] - img.rgba[o + 2];
      n++;
    }
  }
  return sum / n;
}

/** The mean change (0..255, over the three channels) between two frames in a box centred at (cx, cy), w x h pixels. */
function meanDiff(a: Image, b: Image, cx: number, cy: number, w: number, h: number): number {
  let sum = 0;
  let n = 0;
  for (let y = Math.round(cy - h / 2); y < Math.round(cy + h / 2); y++) {
    for (let x = Math.round(cx - w / 2); x < Math.round(cx + w / 2); x++) {
      const o = (y * a.width + x) * 4;
      sum += (Math.abs(a.rgba[o] - b.rgba[o]) + Math.abs(a.rgba[o + 1] - b.rgba[o + 1]) + Math.abs(a.rgba[o + 2] - b.rgba[o + 2])) / 3;
      n++;
    }
  }
  return sum / n;
}

test('straggler glow: taken at the Pass, a tile with a tenth or less left lights its last sprinkles from a distance; put back, it does not', async ({ page }) => {
  await begin(page);
  const glow = PERKS.find((p) => p.id === 'stragglerGlow')!;
  // stars for it: the ladder milestones up to its price, removed the ants' way, far off in the last zone
  await page.evaluate((n) => {
    const h = window.__hts!;
    h.crewRemove(n);
    h.advance(6, 4);
  }, removalFor(glow.price));
  const s0 = await state(page);
  expect(s0.stars.free).toBeGreaterThanOrEqual(glow.price);
  expect(s0.perks).not.toContain('stragglerGlow');

  // a tile 30 m round from the Pass thinned to 8%, looked at from 7 m and from 20 m off
  const { tile, rem, start, before } = await page.evaluate((u) => {
    const h = window.__hts!;
    h.teleport(u, 0.05);
    return { ...h.thinTile(0.08), before: h.render().glowing };
  }, 30 / ringAt(0.05));
  console.log(`tile ${tile} thinned to ${rem} of ${start}; glowing before the rule: ${before}`);
  expect(before).toBe(0);
  const tu = tileCenterU(tile);
  const tv = tileCenterV(tile);
  /**
   * Stand d metres along the ring from the tile, looking at it, and play on for 0.3 s in frames of a tenth of a
   * second. The glow swells by a quarter every STRAGGLER_PERIOD seconds of the renderer's display clock, and the
   * staging's frames leave that clock anywhere in its swell (the frames drawn on the page's own clock before the
   * test froze it move it too). So for a lit view (`at`: FAINTEST or FULLEST), one frame with no time in the world
   * first brings the display clock to where the last of those frames lands on that point of the swell (SETTLED
   * moves the clock the same way), and the renderer's phase is read back from that last frame (M6-28).
   */
  const look = async (d: number, name: string, at: number | null = null): Promise<{ img: Image; swell: number }> => {
    const swell = await page.evaluate(
      ([u, v, du, at, period]) => {
        const h = window.__hts!;
        h.teleport(u + du, v);
        h.lookAt(u, v);
        if (at !== null) {
          const ahead = (((at - h.render().glowPhase - 0.3 / period) % 1) + 2) % 1;
          if (ahead > 0) h.play(0, {}, ahead * period);
        }
        h.advance(0.3, 10);
        return h.render().glowSwell;
      },
      [tu, tv, d / ringAt(tv), at, STRAGGLER_PERIOD] as const,
    );
    const png = await page.screenshot();
    writeFileSync(test.info().outputPath(`${name}.png`), png);
    return { img: decodePng(png), swell };
  };
  const near = 7;
  const far = 20;
  expect(await glowing(page)).toBe(0);
  const plainNear = (await look(near, 'plain-near')).img;
  const plainFar = (await look(far, 'plain-far')).img;

  // taken: the tile's stragglers glow, and nothing else does; seen at the fullest and at the faintest of its swell
  expect(await atThePass(page, 'stragglerGlow', true)).toBe(true);
  const s1 = await state(page);
  expect(s1.perks).toContain('stragglerGlow');
  expect(s1.stars.free).toBe(s0.stars.free - glow.price);
  expect(await glowing(page)).toBe(1);
  const lit = {
    fullest: { near: await look(near, 'lit-near', FULLEST), far: await look(far, 'lit-far', FULLEST) },
    faintest: { near: await look(near, 'lit-near-faintest', FAINTEST), far: await look(far, 'lit-far-faintest', FAINTEST) },
  };
  for (const l of [lit.fullest.near, lit.fullest.far]) expect(l.swell).toBeCloseTo(0, 6);
  for (const l of [lit.faintest.near, lit.faintest.far]) expect(l.swell).toBeCloseTo(STRAGGLER_SWELL, 6);

  // put back for all its stars: plain again
  expect(await atThePass(page, 'stragglerGlow', false)).toBe(true);
  const s2 = await state(page);
  expect(s2.perks).not.toContain('stragglerGlow');
  expect(s2.stars.free).toBe(s0.stars.free);
  expect(await glowing(page)).toBe(0);
  const againNear = (await look(near, 'again-near')).img;

  // The tile is in the middle of the view (its far edge a little above the middle, its near edge below);
  // the glaze to either side of it at the same depth is the control.
  const vp = page.viewportSize()!;
  const cx = vp.width / 2;
  const cy = vp.height / 2;
  const boxes = { near: { w: 170, h: 40, side: 400 }, far: { w: 56, h: 8, side: 200 } } as const;
  const report = (k: keyof typeof boxes, a: Image, b: Image): { on: number; beside: number; warmer: number } => {
    const { w, h, side } = boxes[k];
    const on = meanDiff(a, b, cx, cy, w, h);
    const beside = (meanDiff(a, b, cx - side, cy, w, h) + meanDiff(a, b, cx + side, cy, w, h)) / 2;
    return { on, beside, warmer: meanWarmth(b, cx, cy, w, h) - meanWarmth(a, cx, cy, w, h) };
  };
  const rn = report('near', plainNear, lit.fullest.near.img);
  const rf = report('far', plainFar, lit.fullest.far.img);
  const qn = report('near', plainNear, lit.faintest.near.img);
  const qf = report('far', plainFar, lit.faintest.far.img);
  const rb = report('near', plainNear, againNear);
  const f = (r: { on: number; beside: number; warmer: number }): string => `changed ${r.on.toFixed(1)} on the tile, ${r.beside.toFixed(1)} beside it, ${r.warmer.toFixed(1)} warmer`;
  console.log(`lit, at its fullest, from ${near} m: ${f(rn)}; from ${far} m: ${f(rf)}`);
  console.log(`lit, at its faintest, from ${near} m: ${f(qn)}; from ${far} m: ${f(qf)}`);
  console.log(`put back: ${f(rb)}`);
  // At its fullest the glow is as strong as it gets, and about where the margins were first measured (M4: on a new
  // shift the frames fell about a fiftieth short of it, and the near view changed 9.1).
  for (const r of [rn, rf]) {
    expect(r.on).toBeGreaterThan(8);
    expect(r.warmer).toBeGreaterThan(8);
    expect(r.beside).toBeLessThan(1);
  }
  // A quarter down at its faintest, it still warms the tile as much, and nothing beside it; and it does swell.
  for (const [q, r] of [
    [qn, rn],
    [qf, rf],
  ] as const) {
    expect(q.warmer).toBeGreaterThan(8);
    expect(q.beside).toBeLessThan(1);
    expect(q.on).toBeLessThan(r.on);
    expect(q.warmer).toBeLessThan(r.warmer);
  }
  expect(rb.on).toBeLessThan(1);
});

/**
 * Every ticket mark the compass shows while the player turns a full circle where they stand: eight
 * headings, a frame each (the strip shows 75 degrees either side, and taking or putting back the rule
 * makes the compass look again at once). At every heading, each label shown must lie on the strip, clear
 * of every other label and every other mark's icon (one that cannot shows its mark alone): a clash throws.
 */
const ticketMarks = (page: Page): Promise<string[]> =>
  page.evaluate(`(() => {
    const h = window.__hts;
    ${COMPASS_CLEAR}
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      h.look((i / 8) * 2 * Math.PI - Math.PI, -0.2);
      h.advance(0.05, 20);
      for (const m of document.querySelectorAll('.compass-mark.ticket:not(.hidden)')) seen.add(m.textContent ?? '');
      const clash = compassClash();
      if (clash) throw new Error(clash + ' (heading ' + i + ')');
    }
    return [...seen].sort();
  })()`);

/** A compass label as a pattern, any whole number of metres. */
function label(key: 'hud.compass.ticket' | 'hud.compass.table', n = 0): RegExp {
  const N = '\u0001';
  const escape = (x: string): string => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + escape(t(key, { n: String(n), d: t('unit.m', { v: N }) })).replace(N, '\\d+') + '$');
}

test('ticket radar: taken at the Pass, the compass marks where each ticket on the rail can be worked, named by its table; without it, only the first with a target', async ({ page }) => {
  await begin(page);
  const radar = PERKS.find((p) => p.id === 'ticketRadar')!;
  const table = (id: string): number => TICKETS.find((d) => d.id === id)!.table;
  // two slots on the rail and stars for the rule: 210,000 sprinkles removed by the crew; then a colour
  // ticket and a chain ticket on the rail, the colour one first
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.crewRemove(210_000);
    h.advance(6, 4);
    new Function('h', `${code}\nrailAs(['red200', 'chain30']);`)(h);
    h.advance(1.2, 4);
  }, RAIL_AS);
  const s0 = await state(page);
  expect(s0.rail).toEqual(['red200', 'chain30']);
  expect(s0.stars.free).toBeGreaterThanOrEqual(radar.price);
  // forty metres out along the donut, in a later zone, where neither place is underfoot
  await page.evaluate((u) => {
    const h = window.__hts!;
    h.teleport(u, 0.05);
    h.advance(0.6, 10);
  }, (SPAWN.x + 40) / R_MAJOR);

  // without the rule: the first ticket with a target (the colour one), as an order
  const before = await ticketMarks(page);
  console.log(`without the radar: ${before.join(', ')}`);
  expect(before.length).toBe(1);
  expect(before[0]).toMatch(label('hud.compass.ticket'));

  // taken: one mark for each, named by its table
  expect(await atThePass(page, 'ticketRadar', true)).toBe(true);
  expect((await state(page)).perks).toContain('ticketRadar');
  const lit = await ticketMarks(page);
  console.log(`with the radar: ${lit.join(', ')}`);
  expect(lit.length).toBe(2);
  expect(lit.filter((m) => label('hud.compass.table', table('red200')).test(m)).length).toBe(1);
  expect(lit.filter((m) => label('hud.compass.table', table('chain30')).test(m)).length).toBe(1);

  // put back for all its stars: the one order again
  expect(await atThePass(page, 'ticketRadar', false)).toBe(true);
  const after = await ticketMarks(page);
  expect(after).toEqual(before);
  expect((await state(page)).stars.free).toBe(s0.stars.free);
});

/** Sounds played so far, by name. */
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);

test('colonies on the move: taken at the Pass, a colony with nothing left in reach moves itself at once in the rules; on screen its box is carried there over a few seconds, a little off the glaze, and set down, its trail starting again; said once, heard near', async ({ page }) => {
  await begin(page, [['crew.ants', 1]]);
  // a colony 30 m round from the Pass with every tile in its reach swept clean: nothing left to carry
  const cu = 30 / R_MAJOR;
  const cv = 0.05;
  const reach = [...tilesInRange(cu, cv, STAT_DEFAULTS.antRange)];
  // stars enough for the rule, and the hints they bring (the stars', the handbook's notice of new pages), have had their turn
  await page.evaluate((n) => {
    const h = window.__hts!;
    h.crewRemove(n);
    h.advance(6, 4);
  }, removalFor(PERKS.find((p) => p.id === 'colonyMove')!.price));
  await hintsDone(page);
  await page.evaluate(
    ([cu, cv, rt, ring, reach]) => {
      const h = window.__hts!;
      h.teleport(0, 0.6 / rt);
      if (!h.command({ t: 'perk', id: 'colonyMove', on: true })) throw new Error('could not take the rule');
      if (!h.command({ t: 'place', kind: 'colony', u: cu, v: cv })) throw new Error('colony refused');
      for (const t of reach) h.thinTile(0, t);
      // three metres off it, looking at it
      h.teleport(cu - 3 / ring, cv);
      h.lookAt(cu, cv);
      h.advance(1, 10);
    },
    [cu, cv, R_TUBE, ringAt(cv), reach] as const,
  );
  expect((await state(page)).perks).toContain('colonyMove');
  const pick0 = (await sounds(page)).pickup ?? 0;
  // up to the rules' next look for new ground (every ten seconds of crew time), then a tick a frame
  type Spot = { u: number; v: number };
  const moved = await page.evaluate(() => {
    const h = window.__hts!;
    const st = h.state() as unknown as { tick: number; colonies: Spot[] };
    const from = st.colonies[0];
    const still = h.placed();
    const left = 600 - (st.tick % 600);
    if (left > 3) h.stepTicks(left - 3, {});
    for (let i = 0; i < 8; i++) {
      h.advance(1 / 60, 60);
      const to = (h.state() as unknown as { colonies: Spot[] }).colonies[0];
      if (to.u !== from.u || to.v !== from.v) return { from, to, still, carried: h.placed().carried };
    }
    return null;
  });
  expect(moved, 'the colony did not move').not.toBeNull();
  const far = surfDist(moved!.from.u, moved!.from.v, moved!.to.u, moved!.to.v);
  console.log(`moved ${far.toFixed(1)} m`);
  // before: standing, with no trail (nothing in reach); the rules have it at its new place at once, the box is on its way
  expect(moved!.still.carried).toBe(0);
  expect(moved!.still.trails).toBe(0);
  expect(far).toBeGreaterThan(STAT_DEFAULTS.antRange - 1);
  expect(far).toBeLessThan(STAT_DEFAULTS.antRange + 4);
  expect(moved!.carried).toBe(1);
  expect(((await sounds(page)).pickup ?? 0) - pick0).toBe(1);
  // carried for the rest: off the glaze, its trail waiting; then set down, its ants at work from there
  const log = await page.evaluate((hint) => {
    const h = window.__hts!;
    const out: { t: number; carried: number; lift: number; trails: number }[] = [];
    let said = 0;
    for (let i = 1; i <= 80; i++) {
      h.advance(0.1, 10);
      const pl = h.placed();
      out.push({ t: i / 10, carried: pl.carried, lift: pl.carryLift, trails: pl.trails });
      if (document.querySelector('.hint.show')?.textContent === hint) said++;
    }
    return { out, said };
  }, t('hint.colonyMoved'));
  const carriedFor = log.out.filter((o) => o.carried === 1).length / 10;
  const top = Math.max(...log.out.filter((o) => o.carried === 1).map((o) => o.lift));
  console.log(`carried ${carriedFor.toFixed(1)} s more, riding up to ${(top * 100).toFixed(1)} cm; the hint shown ${log.said} frames`);
  const dur = Math.min(CARRY_MAX, Math.max(CARRY_MIN, far * 0.5));
  expect(carriedFor).toBeGreaterThan(dur - 0.4);
  expect(carriedFor).toBeLessThan(dur + 0.2);
  expect(top).toBeGreaterThan(CARRY_LIFT * 0.9);
  for (const o of log.out) if (o.carried === 1) expect(o.trails).toBe(0);
  const last = log.out[log.out.length - 1];
  expect(last.carried).toBe(0);
  expect(last.trails).toBe(1);
  expect(log.said).toBeGreaterThan(0);
});

test('the fork at popping candy: with the rule and every find already marked, held near popping candy the gauge reads "Popping candy", its needle leaning toward the nearest piece by as much as it lies off the view, its readout giving how far; put back, nothing nearby', async ({ page }) => {
  await begin(page, [['fork.unlock', 1], ['fork.needle', 1], ['fork.readout', 1]]);
  type Fork = { out: boolean; target: number; candy: number; dist: number; bearing: number; u: number; v: number };
  type Held = { fork: Fork; nearest: number; word: string; dial: boolean; needle: string; opacity: string; dist: string };
  // stars enough for the rule; every find marked (the fork feels only unmarked ones); four metres from popping candy 40 m round from the Pass
  await page.evaluate(
    ([u, v, rt, rm, need]) => {
      const h = window.__hts!;
      h.crewRemove(need);
      h.advance(6, 4);
      const n = (h.state() as unknown as { finds: unknown[] }).finds.length;
      for (let k = 0; k < n; k++) h.markFind(k);
      const p = h.candyPiece(u, v);
      if (!p) throw new Error('no popping candy');
      h.teleport(p.u - 4 / (rm + rt * Math.sin(p.v)), p.v);
      h.lookAt(p.u, p.v);
      h.advance(0.3, 10);
    },
    [40 / R_MAJOR, 0.05, R_TUBE, R_MAJOR, removalFor(PERKS.find((p) => p.id === 'forkCandy')!.price)] as const,
  );
  // held out for two thirds of a second; what the rules feel, the nearest candy still in place, and the gauge
  const hold = (): Promise<Held> =>
    page.evaluate((btn) => {
      const h = window.__hts!;
      for (let i = 0; i < 4; i++) h.play(10, { buttons: btn }, 0.25);
      const st = h.state() as unknown as { fork: Fork; player: { u: number; v: number } };
      const g = document.querySelector('.hud-fork')!;
      const needle = g.querySelector<SVGGElement>('.dial-needle')!;
      return {
        fork: st.fork,
        nearest: h.candyPiece(st.player.u, st.player.v)?.cell ?? -1,
        word: g.querySelector('.fork-word')!.textContent ?? '',
        dial: !g.querySelector('.fork-dial')!.classList.contains('hidden'),
        needle: needle.getAttribute('transform') ?? '',
        opacity: needle.style.opacity,
        dist: g.querySelector('.fork-dist')!.textContent ?? '',
      };
    }, BTN_FORK);
  // without the rule: nothing to feel
  const off = await hold();
  expect(off.fork.out).toBe(true);
  expect(off.fork.candy).toBe(-1);
  expect(off.word).toBe(t('fork.none'));
  // taken: it points at the nearest piece of popping candy
  expect(await atThePass(page, 'forkCandy', true)).toBe(true);
  const first = await hold();
  expect(first.fork.candy).toBeGreaterThanOrEqual(0);
  expect(first.fork.candy).toBe(first.nearest);
  expect(first.fork.target).toBe(-1);
  // looking half a radian to the left of that piece: the needle leans right by as much
  await page.evaluate(([u, v]) => {
    const h = window.__hts!;
    h.lookAt(u, v);
    const c = h.state().camera as { yaw: number };
    h.look(c.yaw + 0.5, -0.4);
    // ordinary frames, so the player turns with the view (the scripted ticks keep the player's heading)
    h.advance(0.3, 10);
  }, [first.fork.u, first.fork.v] as const);
  const on = await hold();
  console.log(`with the rule: ${on.word}, bearing ${on.fork.bearing.toFixed(3)} rad, ${on.dist}, needle ${on.needle}`);
  expect(on.fork.candy).toBe(first.fork.candy);
  expect(on.word).toBe(t('fork.candy'));
  expect(on.dial).toBe(true);
  expect(on.opacity).toBe('1');
  expect(Math.abs(on.fork.bearing - 0.5)).toBeLessThan(0.03);
  expect(on.needle).toBe(`rotate(${((on.fork.bearing * 180) / Math.PI).toFixed(1)})`);
  // the readout: the distance to the piece, in tenths within ten metres
  const shown = Number((on.dist.match(/[\d.]+/) ?? ['NaN'])[0]);
  expect(Math.abs(shown - on.fork.dist)).toBeLessThanOrEqual(0.051);
  expect(on.fork.dist).toBeLessThan(4.5);
  // put back: nothing nearby again
  expect(await atThePass(page, 'forkCandy', false)).toBe(true);
  const back = await hold();
  expect(back.fork.candy).toBe(-1);
  expect(back.word).toBe(t('fork.none'));
});
