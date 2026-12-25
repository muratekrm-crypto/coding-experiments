// The near and far field agree (job M6-19; ART-011, VER-067; docs/SPEC.md "Readable work": "The far field has
// to agree with the near field: no popping, no sprinkles that vanish as the player approaches, no clean-looking
// ground that turns out to be covered"). Frames are taken with the display clock frozen and read back pixel by
// pixel; tests/e2e/ground.ts finds the ground under each pixel, so the colours compared are the same patch of
// frosting drawn two ways, or the same ground at known distances.
//
//   - the hand-over: a colour profile across the near field's radius, standing and walking, lies on the curve the
//     ground nearer and farther follows (no ring); moving the field's centre a step changes few pixels (no pop);
//   - the far colour: a patch of every zone's ground drawn by the far field, and the same patch drawn as the near
//     field's pieces (h.field holds the field round it), at the same distance, day and night, normal and
//     colour-blind;
//   - sparse ground: a block of tiles with a few sprinkles left, next to a cleaned block and an untouched one, at
//     distances out to 40 m: the sparse block stays apart from the clean one, and the clean one is as clean as
//     clean ground with nothing round it;
//   - the cost: instances and the frame's work with and without the frosting and the near field (h.cost).
//
// Pictures go to artifacts/field/. HTS_FIELD_SHOTS=<tag> also writes the frames docs/screenshots/m6/field/ is
// made from to artifacts/field/pics/, each name ending in -<tag> (run once with this build and once with the
// build before the job, with tag after and before).

import { mkdirSync, writeFileSync } from 'node:fs';
import { DU, DV, R_TUBE, TU, TU_SHIFT, V_MAX, ringAt } from '../../src/sim/geom.ts';
import { H, HAND_X, LIN, Mean, W, cellMetres, cellOf, deltaE, farNear, frame, hexOf, hitAt, labOf, lookAhead, open, spot, tileOfXY, type Cam, type Frame, type Preset } from './ground.ts';
import { expect, test } from './fixtures.ts';
import { painting } from './paint.ts';
import { ALL_CERTS, IN_ZONE, SETTLED, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): the picture read is of a view that stands still.
test.use({ paint: 'looked at' });
/** The second order's plate (content/plates.ts), whose pieces, ground and crust are of its own: held to the same, where each of them shows. */
const SECOND = 1;
/** The near field per preset (renderer.ts PRESETS): its radius and the hand-over band's width. */
const FIELD: Record<Preset, { radius: number; fade: number }> = { test: { radius: 4.5, fade: 1.5 }, low: { radius: 8.5, fade: 2.5 }, high: { radius: 15, fade: 4 } };

/** The pixels (every other one each way, left of the hand) whose ground lies between lo and hi metres from (u, v): index and distance. */
function pixelsByDistance(cam: Cam, u: number, v: number, lo: number, hi: number): { i: number; d: number }[] {
  const [cx, cy] = cellOf(u, v);
  const ring = ringAt(v);
  const out: { i: number; d: number }[] = [];
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < HAND_X; x += 2) {
      const g = hitAt(cam, x, y, W, H, hi + 8);
      if (!g) continue;
      const d = cellMetres(g.cx, g.cy, cx, cy, ring);
      if (d >= lo && d < hi) out.push({ i: y * W + x, d });
    }
  }
  return out;
}

/** How much stronger, narrower or lower the spots the frosting paints may be than those of the models, or the other way round: more shows as an edge. */
const GRAIN_AGREES = 1.35;

/** L* of a pixel. */
function lightness(rgba: Uint8Array, i: number): number {
  return labOf([LIN[rgba[i * 4]], LIN[rgba[i * 4 + 1]], LIN[rgba[i * 4 + 2]]])[0];
}

/**
 * How sharply the ground changes across a line `d` metres out: the metre of ground just inside against the
 * metre just outside, in colour (CIE76 of their means) and in grain (the mean L* difference between a pixel
 * and the next one along the row, the speckle of pieces a pixel or so wide). For every line every 0.25 m;
 * a ring is a line across which the ground changes more than across lines where nothing hands over.
 */
function stepsOf(f: Frame, px: { i: number; d: number }[]): { d: number; colour: number; grain: number }[] {
  const bins = new Map<number, { m: Mean; g: number; n: number }>();
  for (const p of px) {
    const k = Math.floor(p.d * 4);
    let b = bins.get(k);
    if (!b) bins.set(k, (b = { m: new Mean(), g: 0, n: 0 }));
    b.m.add(f.rgba, p.i * 4);
    b.g += Math.abs(lightness(f.rgba, p.i) - lightness(f.rgba, p.i + 1));
    b.n++;
  }
  const ks = [...bins.keys()].sort((a, b) => a - b);
  const out: { d: number; colour: number; grain: number }[] = [];
  for (let k = ks[0] + 4; k <= ks[ks.length - 1] - 3; k++) {
    const side = (a: number, b: number): { m: Mean; g: number } => {
      const m = new Mean();
      let g = 0;
      let n = 0;
      for (let j = a; j < b; j++) {
        const x = bins.get(j);
        if (!x) continue;
        m.r += x.m.r;
        m.g += x.m.g;
        m.b += x.m.b;
        m.n += x.m.n;
        g += x.g;
        n += x.n;
      }
      return { m, g: g / Math.max(1, n) };
    };
    const a = side(k - 4, k);
    const b = side(k, k + 4);
    if (a.m.n < 400 || b.m.n < 400) continue;
    out.push({ d: k / 4, colour: deltaE(a.m.rgb, b.m.rgb), grain: Math.abs(a.g - b.g) });
  }
  return out;
}

/** The steepest step inside the window [w0, w1] (the hand-over), and outside it. */
function ringOf(steps: { d: number; colour: number; grain: number }[], w0: number, w1: number): { band: number; elsewhere: number; grainBand: number; grainElsewhere: number } {
  const r = { band: 0, elsewhere: 0, grainBand: 0, grainElsewhere: 0 };
  for (const s of steps) {
    if (s.d >= w0 && s.d <= w1) {
      r.band = Math.max(r.band, s.colour);
      r.grainBand = Math.max(r.grainBand, s.grain);
    } else {
      r.elsewhere = Math.max(r.elsewhere, s.colour);
      r.grainElsewhere = Math.max(r.grainElsewhere, s.grain);
    }
  }
  return r;
}

/** Lab difference of each pixel of a region between two frames: the share over `big`, and the mean. */
function changed(a: Frame, b: Frame, px: { i: number }[], big: number): { share: number; mean: number } {
  let n = 0;
  let sum = 0;
  const pa = new Mean();
  const pb = new Mean();
  for (const p of px) {
    pa.r = pa.g = pa.b = 0;
    pa.n = 0;
    pb.r = pb.g = pb.b = 0;
    pb.n = 0;
    pa.add(a.rgba, p.i * 4);
    pb.add(b.rgba, p.i * 4);
    const e = deltaE(pa.rgb, pb.rgb);
    sum += e;
    if (e > big) n++;
  }
  return { share: n / Math.max(1, px.length), mean: sum / Math.max(1, px.length) };
}

for (const preset of ['test', 'high'] as const) {
  test(`hand-over at the field's radius (${preset}): no ring standing or walking, and no pop`, async ({ page }) => {
    test.setTimeout(480_000);
    const { radius: R, fade } = FIELD[preset];
    await open(page, preset);
    // coconut: three colours, light and dark, on a green glaze
    const at = await spot(page, 8);
    expect(at.run).toBeGreaterThanOrEqual(20);
    const ring = ringAt(at.v0);
    const lo = Math.max(1, R - fade - 4);
    const hi = R + 7;
    // the band, and a metre either side for the tiles' slack
    const w0 = R - fade - 1;
    const w1 = R + 1;
    const rings: string[] = [];
    let worst = 0;
    let worstElse = 0;
    let worstGrain = 0;
    let worstGrainElse = 0;
    // standing, then four frames walking 0.3 m at a time (the field follows the camera)
    for (let k = 0; k < 5; k++) {
      const u = at.u0 + (k * 0.3) / ring;
      await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [u, at.v0]);
      await lookAhead(page, R - fade / 2);
      const f = await frame(page, k === 0 ? `ring-${preset}-standing` : k === 2 ? `ring-${preset}-walking` : undefined);
      const steps = stepsOf(f, pixelsByDistance(f.cam, u, at.v0, lo, hi));
      const r = ringOf(steps, w0, w1);
      const prof = steps.filter((s) => Math.round(s.d * 4) % 2 === 0).map((s) => `${s.d.toFixed(1)}:${s.colour.toFixed(1)}/${s.grain.toFixed(1)}`);
      rings.push(`${k === 0 ? 'standing' : `walked ${(k * 0.3).toFixed(1)} m`}: colour step in band ${r.band.toFixed(2)}, elsewhere ${r.elsewhere.toFixed(2)}; grain step ${r.grainBand.toFixed(2)}, elsewhere ${r.grainElsewhere.toFixed(2)} | ${prof.join(' ')}`);
      worst = Math.max(worst, r.band);
      worstElse = Math.max(worstElse, r.elsewhere);
      worstGrain = Math.max(worstGrain, r.grainBand);
      worstGrainElse = Math.max(worstGrainElse, r.grainElsewhere);
    }
    console.log(`[field] ${preset} ring (the steepest change across a line, colour dE / grain dL*, inside the band and elsewhere):\n  ${rings.join('\n  ')}`);
    // across the band the ground changes no more steeply than across lines elsewhere (or than a just-noticeable
    // difference, where those change less)
    expect(worst, 'colour step across the hand-over band').toBeLessThanOrEqual(Math.max(2.3, worstElse * 1.25));
    expect(worstGrain, 'grain step across the hand-over band').toBeLessThanOrEqual(Math.max(2.3, worstGrainElse * 1.25));

    // no pop: the camera still, the field's centre moved forward 0.1 m at a time, so the band sweeps over the
    // ground; the pixels of the ground round the band that change
    await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [at.u0, at.v0]);
    await lookAhead(page, R - fade / 2);
    const px = pixelsByDistance((await frame(page)).cam, at.u0, at.v0, R - fade - 1, R + 1.5);
    let prev: Frame | null = null;
    const pops: string[] = [];
    let popShare = 0;
    let popMean = 0;
    for (let k = 0; k <= 8; k++) {
      await page.evaluate(
        ([u, v]) => {
          const h = window.__hts!;
          h.field({ at: [u, v] });
          h.draw();
          h.draw();
        },
        [at.u0 + (k * 0.25) / ring, at.v0],
      );
      const f = await frame(page);
      if (prev) {
        const c = changed(prev, f, px, 10);
        pops.push(`${(c.share * 100).toFixed(2)}% (mean dE ${c.mean.toFixed(2)})`);
        popShare = Math.max(popShare, c.share);
        popMean = Math.max(popMean, c.mean);
      }
      prev = f;
    }
    await page.evaluate(() => window.__hts!.field(null));
    console.log(`[field] ${preset} pop: band pixels changing by dE > 10 for each 0.25 m the field moves: ${pops.join(', ')}; most ${(popShare * 100).toFixed(2)}%`);
    // a 0.25 m step hands over a 0.25 / fade share of the band's pieces, each to a drawing of the same piece
    expect(popMean, 'mean change of the band per 0.25 m').toBeLessThanOrEqual(2);
  });
}

/**
 * The grain of the ground in a list of pixels: how far its light and dark spots are from its mean (root mean square, CIE76), and how much of that lies between a
 * pixel and the next one beside it and the next one below: the less, the wider and the taller the spots are.
 */
interface Spots {
  strong: number;
  beside: number;
  below: number;
}

function spotsOf(f: Frame, px: { i: number }[]): Spots {
  const lab = (i: number): number[] => labOf([LIN[f.rgba[i * 4]], LIN[f.rgba[i * 4 + 1]], LIN[f.rgba[i * 4 + 2]]]);
  const off = (a: readonly number[], b: readonly number[]): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const all = px.map((p) => lab(p.i));
  const mean = [0, 1, 2].map((c) => all.reduce((t, x) => t + x[c], 0) / all.length);
  let strong = 0;
  let beside = 0;
  let below = 0;
  px.forEach((p, k) => {
    strong += off(all[k], mean);
    beside += off(all[k], lab(p.i + 1));
    below += off(all[k], lab(p.i + W));
  });
  return { strong: Math.sqrt(strong / px.length), beside: Math.sqrt(beside / (2 * strong)), below: Math.sqrt(below / (2 * strong)) };
}

for (const [preset, plate] of [['low', 0], ['high', 0], ['high', SECOND]] as const) {
  test(`the grain of every topping is the same on both sides of the hand-over: the same ground at its edge drawn as models and by the frosting (${preset}${plate ? ', the second order' : ''})`, async ({ page }) => {
    test.setTimeout(600_000);
    const { radius: R } = FIELD[preset];
    await open(page, preset, 0, plate);
    const lines: string[] = [];
    const off: string[] = [];
    for (let zone = 1; zone <= 10; zone++) {
      const at = await spot(page, zone, 3);
      const u = at.u0 + (Math.min(at.run, 24) / 2) * 8 * DU;
      await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [u, at.v0]);
      await lookAhead(page, R);
      const seen: Spots[] = [];
      let px: { i: number; d: number }[] = [];
      for (const radius of [R + 4, Math.max(1, R - 4)]) {
        await page.evaluate(
          (radius) => {
            const h = window.__hts!;
            h.field({ radius, fade: 0.01 });
            h.draw();
            h.draw();
          },
          radius,
        );
        const f = await frame(page, `grain-${preset}${plate ? `-plate${plate}` : ''}-${zone}-${radius > R ? 'models' : 'painted'}`);
        if (!px.length) px = pixelsByDistance(f.cam, u, at.v0, R - 1, R + 1.5);
        seen.push(spotsOf(f, px));
      }
      const [m, p] = seen;
      lines.push(`  zone ${String(zone).padStart(2)}: strong ${m.strong.toFixed(1)} | ${p.strong.toFixed(1)}, beside ${m.beside.toFixed(2)} | ${p.beside.toFixed(2)}, below ${m.below.toFixed(2)} | ${p.below.toFixed(2)}  (${px.length} pixels)`);
      for (const k of ['strong', 'beside', 'below'] as const) {
        const by = p[k] / m[k];
        if (by > GRAIN_AGREES || by < 1 / GRAIN_AGREES) off.push(`zone ${zone}, ${k}: ${m[k].toFixed(2)} as models, ${p[k].toFixed(2)} painted`);
      }
    }
    await page.evaluate(() => window.__hts!.field(null));
    console.log(`[field] ${preset}${plate ? ', the second order' : ''}: the grain ${R} m off, models | painted:\n${lines.join('\n')}`);
    expect(off, 'the spots of light and dark are of another strength or size where the frosting draws them').toEqual([]);
  });
}

const LOOKS = [
  { name: 'day', js: 'h.daylight(1); h.settings({ colourBlind: false });' },
  { name: 'night', js: 'h.daylight(3); h.settings({ colourBlind: false });' },
  { name: 'day colour-blind', js: 'h.daylight(1); h.settings({ colourBlind: true });' },
  { name: 'night colour-blind', js: 'h.daylight(3); h.settings({ colourBlind: true });' },
];

// (the second order by day alone: what the hour does to the light is one rule for both, tests/rules/farlook.test.ts)
for (const [zones, plate, looks, what] of [
  [[1, 2, 3, 4, 5], 0, LOOKS, 'day and night, normal and colour-blind'],
  [[6, 7, 8, 9, 10], 0, LOOKS, 'day and night, normal and colour-blind'],
  [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], SECOND, [LOOKS[0], LOOKS[2]], 'the second order, normal and colour-blind'],
] as const) {
  test(`far colours agree with the near pieces seen from as far (test preset): zones ${zones.join(', ')}, ${what}`, async ({ page }) => {
    test.setTimeout(600_000);
    await open(page, 'test', 0, plate);
    const lines: string[] = [];
    let worst = 0;
    let sum = 0;
    let n = 0;
    for (const z of zones) {
      const at = await spot(page, z, 1);
      lines.push(`zone ${z}: ${at.run} tiles of it ahead`);
      // (the patch lies in the zone: its run of tiles ahead is long enough)
      for (const dist of [8, 20].filter((d) => d + 3 < at.run * 8 * DU * ringAt(at.v0))) {
        const rows = await farNear(page, at, dist, [...looks], dist === 20 ? `colour-${plate ? `plate${plate}-` : ''}z${z}` : undefined);
        for (const r of rows) {
          lines.push(`zone ${z} ${dist} m ${r.name}: far ${hexOf(r.far)} near ${hexOf(r.near)} dE ${r.dE.toFixed(2)}`);
          worst = Math.max(worst, r.dE);
          sum += r.dE;
          n++;
        }
      }
    }
    console.log(`[field] far against near (mean dE ${(sum / n).toFixed(2)}, worst ${worst.toFixed(2)}):\n  ${lines.join('\n  ')}`);
    // Straight to the screen (this preset, and Low) the near pieces are anti-aliased on the screen, not in
    // light; the frosting follows that part by part (donut.ts overGlaze), but not the spread of light within
    // each part, which leaves a few looks a little apart. At High, in light, they agree more closely (below). (Before
    // job M6-19 the same comparison measured a mean of about 11 and a worst of 23: the far field was pale.)
    expect(sum / n, 'the far field against the near pieces, on the average').toBeLessThanOrEqual(3.5);
    expect(worst, 'the far field against the near pieces, at worst').toBeLessThanOrEqual(6);
  });
}

test('far colours agree with the near pieces at High: five zones, day and night', async ({ page }) => {
  test.setTimeout(600_000);
  await open(page, 'high');
  const lines: string[] = [];
  let worst = 0;
  let sum = 0;
  let n = 0;
  // (zones with a long enough run of untouched ground straight ahead of where spot() stands)
  for (const z of [3, 7, 8, 9, 10]) {
    const at = await spot(page, z, 1);
    for (const dist of [24, 40].filter((d) => d + 3 < at.run * 8 * DU * ringAt(at.v0))) {
      const rows = await farNear(page, at, dist, LOOKS.slice(0, 2), dist === 24 ? `colour-high-z${z}` : undefined);
      for (const r of rows) {
        lines.push(`zone ${z} ${dist} m ${r.name}: far ${hexOf(r.far)} near ${hexOf(r.near)} dE ${r.dE.toFixed(2)}`);
        worst = Math.max(worst, r.dE);
        sum += r.dE;
        n++;
      }
    }
  }
  console.log(`[field] far against near at High (mean dE ${(sum / n).toFixed(2)}, worst ${worst.toFixed(2)}):\n  ${lines.join('\n  ')}`);
  // (the worst is nuts, the tallest pieces, seen at two and a half degrees 40 m off)
  expect(sum / n, 'the far field against the near pieces, on the average').toBeLessThanOrEqual(3);
  expect(worst, 'the far field against the near pieces, at worst').toBeLessThanOrEqual(5.5);
});

/** Mean colour of the pixels inside each of a list of tile blocks (a margin in from their edges). */
function blockMeans(f: Frame, blocks: { tiles: Set<number>; name: string }[], dist: number, margin: number): Mean[] {
  const means = blocks.map(() => new Mean());
  for (let y = H / 2 - 220; y < H / 2 + 220; y++) {
    for (let x = 0; x < HAND_X; x++) {
      const g = hitAt(f.cam, x, y, W, H, dist + 20);
      if (!g) continue;
      // inside a block, the margin away from its edges: the tiles of the points round it are all its own
      const k = blocks.findIndex((b) => b.tiles.has(tileOfXY(g.cx, g.cy)));
      if (k < 0) continue;
      const mu = margin / (ringAt(-V_MAX + g.cy * DV) * DU);
      const mv = margin / (DV * R_TUBE);
      if (![[mu, 0], [-mu, 0], [0, mv], [0, -mv]].every(([a, b]) => blocks[k].tiles.has(tileOfXY(g.cx + a, g.cy + b)))) continue;
      means[k].add(f.rgba, (y * W + x) * 4);
    }
  }
  return means;
}

/**
 * How much lighter or darker (L*), and how different in colour (CIE76), the same ground may come out when every piece on it is drawn by a
 * farther level of detail. A step of 5 L* between two levels is a ring on the ground that goes where the player goes.
 */
const LEVELS_AGREE = { light: 2.5, colour: 3.5 };

for (const plate of [0, SECOND]) test(`every topping is as light at each level of detail as close by: the same ground drawn by all three, looking either way, at High${plate ? ', the second order' : ''}`, async ({ page }) => {
  test.setTimeout(600_000);
  await open(page, 'high', 0, plate);
  const rings = [[4, 8], [8, 13]] as const;
  const lines: string[] = [];
  const off: string[] = [];
  for (let zone = 1; zone <= 10; zone++) {
    const at = await spot(page, zone, 3);
    // the middle of a run of its untouched tiles, so that all the ground within 13 m is this zone's
    const u = at.u0 + (Math.min(at.run, 24) / 2) * 8 * DU;
    const v = at.v0;
    const [cx, cy] = cellOf(u, v);
    const ring = ringAt(v);
    for (const yaw of [0, Math.PI]) {
      const hits: { i: number; ring: number }[] = [];
      const seen: number[][][] = [];
      for (const level of [0, 1, 2]) {
        await page.evaluate(
          ([u, v, yaw, level]) => {
            const h = window.__hts!;
            h.teleport(u, v);
            h.look(yaw, -0.19);
            h.field({ at: [u, v], lod0: level === 0 ? 99 : 0, lod1: level === 2 ? 0 : 99 });
            h.draw();
            h.draw();
          },
          [u, v, yaw, level],
        );
        const f = await frame(page);
        if (!hits.length) {
          for (let y = 0; y < H; y += 4) {
            for (let x = 0; x < HAND_X; x += 8) {
              const g = hitAt(f.cam, x, y, W, H, 20);
              if (!g) continue;
              const d = cellMetres(g.cx, g.cy, cx, cy, ring);
              const k = rings.findIndex(([lo, hi]) => d >= lo && d < hi);
              if (k >= 0) hits.push({ i: y * W + x, ring: k });
            }
          }
        }
        const means = rings.map(() => new Mean());
        for (const p of hits) means[p.ring].add(f.rgba, p.i * 4);
        for (const m of means) expect(m.n, `zone ${zone}: pixels in a ring`).toBeGreaterThan(400);
        seen.push(means.map((m) => m.rgb));
      }
      const row: string[] = [];
      for (const level of [1, 2]) {
        rings.forEach(([lo, hi], k) => {
          const dL = labOf(seen[level][k])[0] - labOf(seen[0][k])[0];
          const dE = deltaE(seen[level][k], seen[0][k]);
          row.push(`${dL >= 0 ? '+' : ''}${dL.toFixed(1)} (${dE.toFixed(1)})`);
          if (Math.abs(dL) > LEVELS_AGREE.light || dE > LEVELS_AGREE.colour) off.push(`zone ${zone}, level ${level}, ${lo} to ${hi} m, looking ${yaw ? 'back' : 'ahead'}: L* ${dL.toFixed(2)}, dE ${dE.toFixed(2)}`);
        });
      }
      lines.push(`  zone ${String(zone).padStart(2)} ${yaw ? 'back ' : 'ahead'}  level 1: ${row[0]}, ${row[1]}   level 2: ${row[2]}, ${row[3]}`);
    }
  }
  await page.evaluate(() => window.__hts!.field(null));
  console.log(`[field] each level of detail against the closest, L* (dE) at ${rings.map(([lo, hi]) => `${lo} to ${hi} m`).join(' and ')}:\n${lines.join('\n')}`);
  expect(off, 'levels of detail lighter, darker or of another colour than the closest').toEqual([]);
});

for (const [preset, plate] of [['test', 0], ['high', 0], ['high', SECOND]] as const) {
  test(`sparse ground reads as not clean from afar, and clean ground never as covered (${preset}${plate ? ', the second order' : ''})`, async ({ page }) => {
    test.setTimeout(600_000);
    await open(page, preset, 0, plate);
    // (the crew can thin a zone only once it is certified: every certificate bought, as a late shift has)
    await page.evaluate((code) => new Function('h', code)(window.__hts!), own([ALL_CERTS]));
    const at = await spot(page, 8);
    expect(at.run).toBeGreaterThanOrEqual(34);
    // three blocks side by side across the view, each 3 tiles deep and 2 wide, starting 30 tiles ahead
    const ti0 = at.ti + 30;
    const block = (j0: number): number[] => {
      const out: number[] = [];
      for (let j = j0; j < j0 + 2; j++) for (let i = ti0; i < ti0 + 3; i++) out.push((j << TU_SHIFT) | (i & (TU - 1)));
      return out;
    };
    // (left to right as seen: untouched, sparse, cleaned over the middle of the view, untouched again; the
    // hand covers the right of the frame)
    const full = block(at.tj + 3);
    const sparse = block(at.tj + 1);
    const clean = block(at.tj - 1);
    const left = await page.evaluate(
      ({ sparse, clean }) => {
        const h = window.__hts!;
        const kept = sparse.map((t) => h.thinTile(0.05, t).rem);
        for (const t of clean) h.thinTile(0, t);
        return kept;
      },
      { sparse, clean },
    );
    console.log(`[field] ${preset} sparse block keeps ${left.join(', ')} sprinkles a tile (of about 480)`);
    const uStart = ti0 * 8 * DU;
    const ring = ringAt(at.v0);
    const dists = [5, 10, 20, 40];
    const blocks = [
      { name: 'sparse', tiles: new Set(sparse) },
      { name: 'clean', tiles: new Set(clean) },
      { name: 'full', tiles: new Set(full) },
    ];
    const seen: { d: number; s: number[]; c: number[]; f: number[] }[] = [];
    for (const d of dists) {
      await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [uStart - d / ring, at.v0]);
      await lookAhead(page, d + 2.5);
      const f = await frame(page, `sparse-${preset}${plate ? `-plate${plate}` : ''}-${d}m`);
      const [s, c, fl] = blockMeans(f, blocks, d, 0.3);
      expect(s.n, `sparse pixels at ${d} m`).toBeGreaterThan(20);
      seen.push({ d, s: s.rgb, c: c.rgb, f: fl.rgb });
    }
    // the same with the sparse and the full blocks cleaned too: the clean block with nothing round it
    await page.evaluate(
      ({ tiles }) => {
        const h = window.__hts!;
        for (const t of tiles) h.thinTile(0, t);
      },
      { tiles: [...sparse, ...full] },
    );
    const lines: string[] = [];
    let minSparse = Infinity;
    let maxClean = 0;
    for (const row of seen) {
      await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [uStart - row.d / ring, at.v0]);
      await lookAhead(page, row.d + 2.5);
      const f = await frame(page);
      const [, c2] = blockMeans(f, blocks, row.d, 0.3);
      const sc = deltaE(row.s, row.c);
      const sf = deltaE(row.s, row.f);
      const cc = deltaE(row.c, c2.rgb);
      minSparse = Math.min(minSparse, sc);
      maxClean = Math.max(maxClean, cc);
      lines.push(`${row.d} m: sparse ${hexOf(row.s)} clean ${hexOf(row.c)} full ${hexOf(row.f)} | sparse-clean dE ${sc.toFixed(2)}, sparse-full ${sf.toFixed(2)}, clean against clean alone ${cc.toFixed(2)} (L ${labOf(row.s)[0].toFixed(1)} / ${labOf(row.c)[0].toFixed(1)})`);
    }
    console.log(`[field] ${preset} sparse ground:\n  ${lines.join('\n  ')}`);
    expect(minSparse, 'a sparse block against a clean one, at the distance where they are closest').toBeGreaterThanOrEqual(5);
    expect(maxClean, 'a clean block next to sprinkles against the same block with none round it').toBeLessThanOrEqual(2);
  });
}

test('cost of the near and far field at the test preset and at High', async ({ page }) => {
  test.setTimeout(480_000);
  const lines: string[] = [];
  // zone 8 (coconut, about 7.3 sprinkles a cell), and the densest, zone 10 (gold leaf, 8.3)
  // (and the second order's heaviest pieces, its peppercorns in zone 6 and its salt in zone 9)
  for (const [preset, zone, plate] of [['test', 8, 0], ['high', 8, 0], ['high', 10, 0], ['high', 6, SECOND], ['high', 9, SECOND]] as const) {
    await open(page, preset, 0, plate);
    await spot(page, zone);
    await lookAhead(page, FIELD[preset].radius - FIELD[preset].fade / 2);
    await painting(page, true);
    const cost = await page.evaluate(() => window.__hts!.cost(5));
    const st = await page.evaluate(() => window.__hts!.render());
    lines.push(`${preset}, zone ${zone}${plate ? ' of the second order' : ''}: frame ${cost.all.toFixed(1)} ms, frosting ${(cost.all - cost.noDonut).toFixed(1)} ms, near field ${(cost.all - cost.noField).toFixed(1)} ms, instances ${st.instances}, field draws ${st.fieldDraws}, draw calls ${st.calls}, triangles ${st.triangles}`);
    if (preset === 'high') {
      // the brief's budget for the densest view at High (docs/SPEC.md, performance budgets)
      expect(st.instances, 'live instances at High').toBeLessThanOrEqual(150_000);
      expect(st.triangles, 'triangles at High').toBeLessThanOrEqual(1_200_000);
      expect(st.calls, 'draw calls at High').toBeLessThanOrEqual(200);
    }
  }
  console.log(`[field] cost (software rendering, 1280 x 800, median of 5):\n  ${lines.join('\n  ')}`);
});

test('a long view across the donut at High', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 'high');
  await spot(page, 1);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.look(0, -0.05);
    h.draw();
    h.draw();
  });
  await frame(page, 'long-view');
});

test('the frames of docs/screenshots/m6/field/ (HTS_FIELD_SHOTS=<tag>)', async ({ page }) => {
  const tag = process.env.HTS_FIELD_SHOTS;
  test.skip(!tag, 'pictures only on request');
  test.setTimeout(900_000);
  const dir = 'artifacts/field/pics';
  mkdirSync(dir, { recursive: true });
  const save = async (name: string): Promise<void> => writeFileSync(`${dir}/${name}-${tag}.png`, await page.screenshot({ type: 'png' }));
  const draw = (): Promise<void> =>
    page.evaluate(() => {
      const h = window.__hts!;
      h.draw();
      h.draw();
    });
  // the field's radius at High, standing, and 0.6 m on (as the hand-over test)
  await open(page, 'high');
  let at = await spot(page, 8);
  let ring = ringAt(at.v0);
  for (const [name, step] of [['radius-standing', 0], ['radius-walking', 0.6]] as const) {
    await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [at.u0 + step / ring, at.v0]);
    await lookAhead(page, 13);
    await save(name);
  }
  // far colours at High: 24 m ahead in four zones, as the far field draws it, and the patch as near pieces
  for (const zone of [2, 3, 7, 9]) {
    at = await spot(page, zone);
    ring = ringAt(at.v0);
    await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [at.u0, at.v0]);
    await lookAhead(page, 24);
    await save(`colours-z${zone}-far`);
    await page.evaluate(([u, v]) => window.__hts!.field({ at: [u, v], radius: 2.44, fade: 0.01, lod0: 99, lod1: 99 }), [at.u0 + 24 / ring, at.v0]);
    await draw();
    await save(`colours-z${zone}-near`);
    await page.evaluate(() => window.__hts!.field(null));
  }
  // sparse ground at High: a block thinned to 5% beside a cleaned one, 10, 20 and 40 m off
  await open(page, 'high');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), own([ALL_CERTS]));
  at = await spot(page, 8);
  ring = ringAt(at.v0);
  const ti0 = at.ti + 30;
  const block = (j0: number): number[] => {
    const out: number[] = [];
    for (let j = j0; j < j0 + 2; j++) for (let i = ti0; i < ti0 + 3; i++) out.push((j << TU_SHIFT) | (i & (TU - 1)));
    return out;
  };
  await page.evaluate(
    ({ sparse, clean }) => {
      const h = window.__hts!;
      for (const t of sparse) h.thinTile(0.05, t);
      for (const t of clean) h.thinTile(0, t);
    },
    { sparse: block(at.tj + 1), clean: block(at.tj - 1) },
  );
  for (const d of [10, 20, 40]) {
    await page.evaluate(([u, v]) => window.__hts!.teleport(u, v), [ti0 * 8 * DU - d / ring, at.v0]);
    await lookAhead(page, d + 2.5);
    await save(`sparse-${d}m`);
  }
  // the long view across the hole at High
  await open(page, 'high');
  await spot(page, 1);
  await page.evaluate(() => window.__hts!.look(0, -0.05));
  await draw();
  await save('long-view');
  // the painted field at the test preset: the colour-blind test's view (5.6 to 7.8 m in its top rows), and the
  // same with the near field's pieces held out past it
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(
    ({ body }) => {
      const h = window.__hts!;
      h.freeze(true);
      new Function('h', body)(h);
      h.play(0, {}, 0.6);
      h.draw();
    },
    { body: `${own([ALL_CERTS])}\n${IN_ZONE(1)}\n${SETTLED}` },
  );
  await save('painted');
  await page.evaluate(() => window.__hts!.field({ radius: 10, fade: 0.01, lod0: 99, lod1: 99 }));
  await draw();
  await save('painted-near');
});
