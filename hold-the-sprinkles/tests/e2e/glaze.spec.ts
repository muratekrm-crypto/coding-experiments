// The glaze and the candy as the player sees them, read from the picture (docs/SPEC.md, "Look"; job M7-22). What the shapes and the
// shadows come to on paper is tests/rules/farlook.test.ts and shade.test.ts, near against far is field.spec.ts; here is what would be
// easy to lose without anybody noticing:
// - the edge of work is a smooth line, no staircase of the tiles it is counted by, and its lip runs round every corner;
// - the whole donut seen from above is candy that can be made out, and no static: a piece is several pixels, and the same piece a hair later;
// - every topping has a highlight brighter than its own colour, and gold leaf, as metal does, shows another light from another side;
// - every sprinkle is drawn where the rules have it, and where two overlap, one lies whole over the other: the same one in the near field's
//   picture and in the frosting's.

import { PLATES } from '../../src/content/plates.ts';
import type { ToppingDef } from '../../src/content/toppings.ts';
import { paintedShape, sprinkleModel } from '../../src/render/shapes.ts';
import { DU, DV, GU_MASK, GU_SHIFT, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX, ringAt, slotFx, slotFy, slotHash, slotRoll, slotRot, variantOfRoll } from '../../src/sim/geom.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { H, HAND_X, LIN, W, cellOf, changeOf, frame, frostingOf, grainOf, hitAt, labOf, open, pixelOf, spot, tileOfXY, type Cam, type Frame } from './ground.ts';
import { own } from './stage.ts';

test.use({ paint: 'looked at' });

const DEG = Math.PI / 180;

/** The donut, and the second order (content/plates.ts): cheese on a crust, with pieces of its own. What is held of the one is held of the other. */
const SERVED = [[0, ''], [1, ', the second order']] as const;

// ---- the edge of work ----

/** Points a step of `ds` metres apart along a line. */
function evenly(line: [number, number][], ds: number): [number, number][] {
  const out: [number, number][] = [line[0]];
  let left = ds;
  for (let i = 1; i < line.length; i++) {
    let [x, y] = line[i - 1];
    const [bx, by] = line[i];
    let d = Math.hypot(bx - x, by - y);
    while (d >= left) {
      x += ((bx - x) / d) * left;
      y += ((by - y) / d) * left;
      out.push([x, y]);
      d = Math.hypot(bx - x, by - y);
      left = ds;
    }
    left -= d;
  }
  return out;
}

for (const [plate, called] of SERVED) test(`the edge of work is a smooth line, no staircase of tiles${called}`, async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 'test', 0, plate);
  // From the middle of the clearing at the Pass, where whole tiles are taken out of the first zone, a look all round: as it is, and with no
  // sprinkle left about it. Where the two pictures begin to differ is the foot of the glaze that is left.
  const YAWS = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * 45 * DEG);
  const views = async (): Promise<Frame[]> => {
    const out: Frame[] = [];
    for (const yaw of YAWS) {
      await page.evaluate((yaw) => {
        const h = window.__hts!;
        h.teleport(0, 0);
        h.look(yaw, -0.5);
        h.draw();
        h.draw();
      }, yaw);
      out.push(await frame(page));
    }
    return out;
  };
  const full = await views();
  const tiles = new Set<number>();
  for (const f of full)
    for (let y = 0; y < H; y += 8)
      for (let x = 0; x < W; x += 8) {
        const g = hitAt(f.cam, x, y, W, H, 14);
        if (g) tiles.add(tileOfXY(g.cx, g.cy));
      }
  const taken = await page.evaluate((tiles) => {
    let n = 0;
    for (const t of tiles)
      try {
        window.__hts!.thinTile(0, t);
        n++;
      } catch {
        // (cleared before)
      }
    return n;
  }, [...tiles]);
  expect(taken, 'tiles emptied').toBeGreaterThan(8);
  const bare = await views();

  const c = full[0].cam;
  const v0 = Math.atan2(Math.hypot(c.camX, c.camZ) - R_MAJOR, c.camY);
  const [px, py] = cellOf(Math.atan2(c.camZ, c.camX), v0);   // (the player stands under the camera)
  const ring = ringAt(v0);
  const bends: number[] = [];
  let longest = 0;
  for (let k = 0; k < full.length; k++) {
    const [a, b] = [full[k].rgba, bare[k].rgba];
    // how far out the line lies, every half degree about the player (0 where it is hidden or out of the picture)
    const far: number[] = [];
    for (let deg = 0; deg < 360; deg += 0.5) {
      let at = 0;
      let many = 0;
      for (let r = 1.2; r < 9 && at === 0; r += 0.01) {
        const p = pixelOf(full[k].cam, px + (r * Math.cos(deg * DEG)) / (ring * DU), py + (r * Math.sin(deg * DEG)) / (R_TUBE * DV));
        if (!p || p[0] < 40 || p[0] > HAND_X || p[1] < 40 || p[1] > H - 40) {
          if (many > 0) break;
          continue;
        }
        const i = (Math.round(p[1]) * W + Math.round(p[0])) * 4;
        many = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6 ? many + 1 : 0;
        if (many === 6) at = r - 0.05;
      }
      far.push(at);
    }
    // (one place that was read wrong counts for nothing: the middle one of five)
    const r = far.map((_, i) => [-2, -1, 0, 1, 2].map((d) => far[(i + d + far.length) % far.length]).sort((x, y) => x - y)[2]);
    let line: [number, number][] = [];
    const lines: [number, number][][] = [];
    for (let i = 0; i < r.length * 2; i++) {
      const at: [number, number] = [r[i % r.length] * Math.cos((i / 2) * DEG), r[i % r.length] * Math.sin((i / 2) * DEG)];
      const last = line[line.length - 1];
      if (r[i % r.length] > 0 && (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) < 0.35)) line.push(at);
      else {
        lines.push(line);
        line = [];
        if (i > r.length) break;
      }
    }
    for (const l of lines.filter((x) => x.length > 20)) {
      const e = evenly(l, 0.05);
      const way = (i: number, j: number): number => Math.atan2(e[j][1] - e[i][1], e[j][0] - e[i][0]);
      // how sharply it bends: the way it runs over the third of a metre before a point against the third after it
      for (let i = 7; i + 7 < e.length; i++) {
        const d = way(i - 7, i) - way(i, i + 7);
        bends.push(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / DEG);
      }
      // how far it runs straight along the tiles, or across them
      let n = 0;
      for (let i = 3; i + 3 < e.length; i++) {
        const off = Math.abs(((way(i - 3, i + 3) / DEG + 405) % 90) - 45);
        n = off < 6 ? n + 1 : 0;
        longest = Math.max(longest, n * 0.05);
      }
    }
  }
  bends.sort((x, y) => x - y);
  const half = bends[bends.length >> 1] ?? 180;
  const most = bends[Math.floor(bends.length * 0.98)] ?? 180;
  console.log(`the edge of work over ${(bends.length * 0.05).toFixed(1)} m bends by ${half.toFixed(0)} degrees over a third of a metre (all but a fiftieth of it by less than ${most.toFixed(0)}), and runs straight along the tiles for ${longest.toFixed(2)} m at most`);
  expect(bends.length * 0.05, 'metres of the edge read').toBeGreaterThan(8);
  // (the staircase it was, in half-metre steps: 39 degrees, 113, and 1.2 m)
  expect(half, 'how much it bends, degrees').toBeLessThan(20);
  expect(most, 'how much it bends where it bends most, degrees').toBeLessThan(75);
  expect(longest, 'the longest straight run along the tiles, metres').toBeLessThan(0.9);
});

for (const [plate, called] of SERVED) test(`the lip along the edge of work runs round every corner of what is left${called}`, async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 'test', 0, plate);
  // Four tiles left alone in a cleared place. (The first three zones: tiles are taken only where the zone is certified.)
  const at = await page.evaluate<{ ti: number; tj: number }>(`(() => {
    const h = window.__hts;
    ${own([['paper.cert', 2]], { tutorial: false })}
    const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
    const id = (ti, tj) => (tj << ${TU_SHIFT}) | ((ti + ${TU}) & ${TU - 1});
    const about = (ti, tj) => Array.from({ length: 36 }, (_, k) => [ti - 2 + (k % 6), tj - 2 + Math.floor(k / 6)]);
    for (let k = 0; k < ${TU * (TV / 2 - 8)}; k++) {
      const [ti, tj] = [k % ${TU}, ${TV / 2} - Math.floor(k / ${TU})];
      if (!about(ti, tj).every(([i, j]) => { const t = all[id(i, j)]; return t[3] > 0 && t[3] <= 3 && t[0] > 0 && t[0] === t[1]; })) continue;
      for (const [i, j] of about(ti, tj)) if (i < ti || i > ti + 1 || j < tj || j > tj + 1) h.thinTile(0, id(i, j));
      return { ti, tj };
    }
    throw new Error('no four tiles with room about them');
  })()`);
  const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ({ cx: (at.ti + 2 * i) * 8, cy: (at.tj + 2 * j) * 8, out: [2 * i - 1, 2 * j - 1] }));
  const views = async (): Promise<Frame[]> => {
    const out: Frame[] = [];
    for (const c of CORNERS) {
      const v = c.cy * DV - V_MAX;
      await page.evaluate(
        ({ u, v, du, dv }) => {
          const h = window.__hts!;
          h.teleport(u + du, v + dv);
          h.lookAt(u, v, 0);
          h.draw();
          h.draw();
        },
        { u: c.cx * DU, v, du: (1.5 * c.out[0]) / ringAt(v), dv: (1.5 * c.out[1]) / R_TUBE },
      );
      out.push(await frame(page));
    }
    return out;
  };
  const left = await views();
  await page.evaluate(({ ti, tj, TU, TU_SHIFT }) => [0, 1, 2, 3].forEach((k) => window.__hts!.thinTile(0, ((tj + (k >> 1)) << TU_SHIFT) | ((ti + (k & 1)) & (TU - 1)))), { ...at, TU, TU_SHIFT });
  const bare = await views();
  // Out from each corner along the diagonal: how far the two pictures differ, metres.
  const reach = CORNERS.map((c, k) => {
    let far = 0;
    for (let r = 0; r < 0.6; r += 0.005) {
      const d = r * Math.SQRT1_2;
      const p = pixelOf(left[k].cam, c.cx + (c.out[0] * d) / (ringAt(c.cy * DV - V_MAX) * DU), c.cy + (c.out[1] * d) / (R_TUBE * DV));
      if (!p) continue;
      let sum = 0;
      for (let y = -1; y <= 1; y++)
        for (let x = -1; x <= 1; x++) {
          const i = ((Math.round(p[1]) + y) * W + Math.round(p[0]) + x) * 4;
          sum += Math.max(...[0, 1, 2].map((q) => Math.abs(left[k].rgba[i + q] - bare[k].rgba[i + q])));
        }
      if (sum / 9 > 6) far = r;
    }
    return far;
  });
  console.log(`the lip reaches ${reach.map((r) => (r * 100).toFixed(0)).join(', ')} cm out from the four corners`);
  // (Two of them were bitten off square once, at the sprinkles: an edge was looked for on one diagonal only.)
  for (const [k, r] of reach.entries()) expect.soft(r, `corner ${k}: how far out the lip runs, metres`).toBeGreaterThan(0.75 * Math.max(...reach));
  expect(Math.max(...reach)).toBeGreaterThan(0.08);
});

// ---- the whole donut ----

for (const [preset, plate, called] of [['low', 0, ''], ['high', 0, ''], ['high', 1, ', the second order']] as const)
  test(`the whole donut from above is candy that can be made out, and no static (${preset}${called})`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto(`./?test=1&fresh&coldopen&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate((plate) => {
      const h = window.__hts!;
      h.freeze(true);
      if (plate) h.plate(plate);
    }, plate);
    await page.getByText(/clock in/i).first().click();
    await page.addStyleTag({ content: '#ui { opacity: 0 !important; }' });
    const at = async (dt: number): Promise<Frame> => {
      await page.evaluate((dt) => window.__hts!.advance(dt, 60, { drawEvery: 100000 }), dt);
      await page.evaluate(() => window.__hts!.draw());
      return { cam: (await page.evaluate(() => window.__hts!.render())) as unknown as Cam, rgba: decodePng(await page.screenshot({ type: 'png' })).rgba };
    };

    // 9 m from the glaze, looking across the hole at the far side, where every piece is less than a pixel: sugar with a soft grain. (With
    // every piece and tile told apart from there it is static, 3.8 from one pixel to the next on Low and 4.8 on High.)
    let a = await at(6.45);
    let b = await at(1 / 60);
    let gone = 6.45 + 1 / 60;
    let step = 0;
    let change = 0;
    let n = 0;
    for (let y = Math.round(H * 0.42); y < H * 0.9; y++)
      for (let x = Math.round(W * 0.12); x < W * 0.88; x++) {
        const i = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          step += Math.abs(a.rgba[i + c] - a.rgba[i + 4 + c]);
          change += Math.abs(a.rgba[i + c] - b.rgba[i + c]);
        }
        n += 3;
      }
    console.log(`${preset}, 6.45 s into the cold open: ${(step / n).toFixed(2)} from one pixel to the next, ${(change / n).toFixed(2)} a sixtieth of a second later (of 255)`);
    expect.soft(step / n, 'one pixel to the next, 6.45 s in').toBeLessThan(3.3);
    expect.soft(change / n, 'a few centimetres on, 6.45 s in').toBeLessThan(5);

    // On up from there the candy is drawn larger than life (src/render/afar.ts): 55 m from the glaze and 130; at the highest, the whole of it
    // from 510 m off; and 76 m on the way down. It has to be candy, several pixels to a piece, and the same candy a sixtieth of a second later.
    for (const [t, moves] of [[7.55, true], [8, true], [9.8, false], [12, true]] as const) {
      a = await at(t - gone);
      b = await at(1 / 60);
      gone = t + 1 / 60;
      const { on, at: cells } = frostingOf(a.cam, Math.round(H * 0.42), Math.round(H * 0.9));
      const g = grainOf(a.rgba, on);
      const later = changeOf(a.rgba, b.rgba, on, cells, b.cam);
      console.log(`${preset}, ${t} s into the cold open: ${g.next.toFixed(1)} from one pixel to the next, ${g.third.toFixed(1)} to the third, ${g.left.toFixed(1)} left once blurred; the same places ${later.toFixed(2)} different a sixtieth of a second later (of 255)`);
      // (Static comes to 2.8 to 3.6 here on both presets, for all that its pixels differ; and the smooth sugar this was until job M7-30, in
      // which nobody could make out a sprinkle, to 2.8 to 3.7.)
      expect.soft(g.left, `what can be made out, ${t} s in`).toBeGreaterThan(12);
      // (static 0.86 to 0.92 on the way; candy 0.47 to 0.63)
      expect.soft(g.next / g.third, `one pixel to the next against one to the third, ${t} s in`).toBeLessThan(0.72);
      // (static 0.60 to 0.65 of what it differs by anyway; candy, some of it on its turn, 0.25 to 0.29. At rest nothing moves.)
      if (moves) expect.soft(later / g.third, `how much of it is another picture a moment later, ${t} s in`).toBeLessThan(0.4);
      else expect.soft(later, `at rest, ${t} s in`).toBeLessThan(0.5);
    }
  });

// ---- the candy ----

const lab = (hex: string): [number, number, number] => labOf([1, 3, 5].map((i) => LIN[parseInt(hex.slice(i, i + 2), 16)]));
const lum = (rgba: Uint8Array, i: number): number => 0.2126 * LIN[rgba[i]] + 0.7152 * LIN[rgba[i + 1]] + 0.0722 * LIN[rgba[i + 2]];

/** The pixels of a part of the picture that are plainly of one of a topping's colours, by colour: nearer it in hue and strength than the frosting or any other. */
function pixelsOf(rgba: Uint8Array, cam: Cam, plate: number, zone: number, far: number): number[][] {
  const { zones, toppings } = PLATES[plate];
  const tp = toppings[zones[zone - 1].topping];
  const colours = [...tp.variants.map((v) => lab(v.color)), lab(zones[zone - 1].frosting)];
  const out: number[][] = tp.variants.map(() => []);
  for (let y = Math.round(H * 0.4); y < H; y++)
    for (let x = 0; x < HAND_X; x++) {
      const i = (y * W + x) * 4;
      const g = (x + y) % 16 === 0 ? hitAt(cam, x, y, W, H, 40) : null;
      if ((x + y) % 16 === 0 && (!g || g.t > far)) continue;
      const p = labOf([LIN[rgba[i]], LIN[rgba[i + 1]], LIN[rgba[i + 2]]]);
      let best = -1;
      let d = 1e9;
      for (let k = 0; k < colours.length; k++) {
        const q = Math.hypot((p[0] - colours[k][0]) * 0.5, p[1] - colours[k][1], p[2] - colours[k][2]);
        if (q < d) {
          d = q;
          best = k;
        }
      }
      if (best < out.length) out[best].push(i);
    }
  return out;
}

for (const [plate, called] of SERVED) test(`every topping has a highlight brighter than its own colour${called}`, async ({ page }) => {
  test.setTimeout(400_000);
  await open(page, 'high', 0, plate);
  for (const z of PLATES[plate].zones) {
    await spot(page, z.id, 2);
    await page.evaluate(() => {
      const h = window.__hts!;
      h.look(0, -0.75);
      h.draw();
      h.draw();
    });
    const f = await frame(page);
    const tp = PLATES[plate].toppings[z.topping];
    // (its deepest colour: on white nothing is brighter)
    const own = tp.variants.map((v) => lum(new Uint8Array([1, 3, 5].map((i) => parseInt(v.color.slice(i, i + 2), 16))), 0));
    const k = own.indexOf(Math.min(...own));
    const seen = pixelsOf(f.rgba, f.cam, plate, z.id, 4)[k].map((i) => lum(f.rgba, i)).sort((a, b) => a - b);
    const mid = seen[Math.floor(seen.length * 0.5)];
    const top = seen[Math.floor(seen.length * 0.995)];
    console.log(`${tp.id} (${tp.variants[k].key}): ${seen.length} pixels, ${mid.toFixed(3)} in the middle, ${top.toFixed(3)} at its brightest (${(top / mid).toFixed(2)}), its own colour ${own[k].toFixed(3)} (${(top / own[k]).toFixed(2)})`);
    expect.soft(seen.length, `${tp.id}: pixels of its deepest colour`).toBeGreaterThan(1500);
    expect.soft(top / own[k], `${tp.id}: its highlight against its own colour`).toBeGreaterThan(1.1);
    expect.soft(top / mid, `${tp.id}: its highlight against the middle of what is seen of it`).toBeGreaterThan(1.3);
  }
});

test('gold leaf shows another light from another side, as metal does', async ({ page }) => {
  const { zones: ZONES, toppings: TOPPINGS } = PLATES[0];
  test.setTimeout(240_000);
  await open(page, 'high');
  const seen: Record<string, number> = {};
  for (const zone of [10, 7]) {
    const at = await spot(page, zone, 2);
    const ring = ringAt(at.v0);
    // the same ground from two sides, 70 degrees of the way round it, two metres off
    const [cx, cy] = [(at.u0 + 6 / ring) / DU, (at.v0 + V_MAX) / DV];
    const views: { rgba: Uint8Array; cam: Cam }[] = [];
    for (const a of [-35, 35]) {
      await page.evaluate(
        ([u, v, yaw]) => {
          const h = window.__hts!;
          h.teleport(u, v);
          h.look(yaw, -0.7);
          h.draw();
          h.draw();
        },
        [cx * DU - (2 * Math.cos(a * DEG)) / ring, at.v0 - (2 * Math.sin(a * DEG)) / R_TUBE, a * DEG],
      );
      views.push(await frame(page));
    }
    // every 1.5 cm of a square metre and a half: the same colour of candy in both views, as bright or not
    const gone: number[] = [];
    const cols = TOPPINGS[ZONES[zone - 1].topping].variants.map((v) => lab(v.color));
    const frost = lab(ZONES[zone - 1].frosting);
    const kind = (rgba: Uint8Array, i: number): number => {
      const p = labOf([LIN[rgba[i]], LIN[rgba[i + 1]], LIN[rgba[i + 2]]]);
      const d = [...cols, frost].map((q) => Math.hypot((p[0] - q[0]) * 0.4, p[1] - q[1], p[2] - q[2]));
      return d.indexOf(Math.min(...d));
    };
    for (let y = -0.75; y < 0.75; y += 0.015)
      for (let x = -0.75; x < 0.75; x += 0.015) {
        const p = views.map((w) => pixelOf(w.cam, cx + x / (ring * DU), cy + y / (R_TUBE * DV)));
        if (p.some((q) => !q || q[0] < 1 || q[0] > HAND_X || q[1] < 1 || q[1] > H - 2)) continue;
        const [i, j] = p.map((q) => (Math.round(q![1]) * W + Math.round(q![0])) * 4);
        const ki = kind(views[0].rgba, i);
        if (ki === cols.length || ki !== kind(views[1].rgba, j)) continue;
        gone.push(Math.abs(labOf([LIN[views[0].rgba[i]], LIN[views[0].rgba[i + 1]], LIN[views[0].rgba[i + 2]]])[0] - labOf([LIN[views[1].rgba[j]], LIN[views[1].rgba[j + 1]], LIN[views[1].rgba[j + 2]]])[0]));
      }
    seen[TOPPINGS[ZONES[zone - 1].topping].id] = gone.reduce((a, b) => a + b, 0) / gone.length;
    console.log(`${TOPPINGS[ZONES[zone - 1].topping].id}: ${gone.length} places seen from two sides, their lightness differs by ${seen[TOPPINGS[ZONES[zone - 1].topping].id].toFixed(1)} on the average`);
    expect(gone.length).toBeGreaterThan(300);
  }
  expect(seen.goldleaf, 'gold leaf seen from another side').toBeGreaterThan(8);
});

// ---- where pieces lie, and one over another ----

/** A sprinkle that lies at a point: its layer (src/render/glsl.ts, layerOf), its colour, and how far inside its outline the point is (metres; outside, below nothing). */
interface Over {
  layer: number;
  variant: number;
  inside: number;
}

/**
 * How far inside a kind's outline from above a point is (metres; outside, below nothing), from the piece's middle, along it and across: a capsule as
 * the frosting paints it, or, for what has one end unlike the other (a seed), the line round its closest model.
 */
function insideOf(tp: ToppingDef): (x: number, y: number) => number {
  if (tp.shape !== 'drop') {
    const { a, b } = paintedShape(tp);
    return (x, y) => b - Math.hypot(x - Math.max(-a, Math.min(a, x)), y);
  }
  const at = sprinkleModel(tp, 0).getAttribute('position');
  const all = Array.from({ length: at.count }, (_, i): [number, number] => [at.getX(i), at.getY(i)]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  /** The points that turn left all the way: half the line round them. */
  const half = (points: [number, number][]): [number, number][] => {
    const line: [number, number][] = [];
    for (const p of points) {
      for (; line.length > 1; line.pop()) {
        const [q, r] = [line[line.length - 1], line[line.length - 2]];
        if ((q[0] - r[0]) * (p[1] - r[1]) - (q[1] - r[1]) * (p[0] - r[0]) > 1e-12) break;
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  const round = [...half(all), ...half([...all].reverse())];
  return (x, y) =>
    Math.min(
      ...round.map((p, i) => {
        const q = round[(i + 1) % round.length];
        return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / Math.hypot(q[0] - p[0], q[1] - p[1]);
      }),
    );
}

/** The sprinkles whose outlines a point (cell coordinates) lies in or within 6 mm of; `cells`: which of a cell's sixteen places have one, by cell. */
function overAt(tp: ToppingDef, insideIt: (x: number, y: number) => number, cx: number, cy: number, cells: Map<number, number>): Over[] {
  const mu = ringAt(cy * DV - V_MAX) * DU;
  const mv = R_TUBE * DV;
  const out: Over[] = [];
  const sx = Math.floor(cx * 4);
  const sy = Math.floor(cy * 4);
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const x = sx + i;
      const y = sy + j;
      const slot = (y & 3) * 4 + (x & 3);
      const cell = ((y >> 2) << GU_SHIFT) | ((x >> 2) & GU_MASK);
      if ((((cells.get(cell) ?? 0) >> slot) & 1) === 0) continue;
      const h = slotHash(cell, slot);
      const dx = (cx - (x >> 2) - slotFx(slot, h)) * mu;
      const dy = (cy - (y >> 2) - slotFy(slot, h)) * mv;
      const c = Math.cos(slotRot(h));
      const s = Math.sin(slotRot(h));
      const inside = insideIt(dx * c + dy * s, dy * c - dx * s);
      if (inside > -0.006) out.push({ layer: (slot & 1) | ((slot >> 1) & 2), variant: variantOfRoll(slotRoll(h), tp.variants.length), inside });
    }
  return out;
}

for (const [plate, called, zones] of [[0, '', [3, 1]], [1, ', the second order', [6, 1]]] as const) test(`sprinkles are drawn where the rules have them, and where two overlap one lies whole over the other, near and painted alike${called}`, async ({ page }) => {
  test.setTimeout(300_000);
  await open(page, 'high', 0, plate);
  // round flat pieces and long ones (of the second order round ones and long flat ones: peppercorns and sesame)
  for (const zone of zones) {
    const tp = PLATES[plate].toppings[PLATES[plate].zones[zone - 1].topping];
    const insideIt = insideOf(tp);
    const at = await spot(page, zone, 3);
    // which places have a sprinkle, on the tiles round the player
    const cells = new Map(
      await page.evaluate(
        ({ ti, tj, TU, TU_SHIFT, GU_SHIFT }) => {
          const out: [number, number][] = [];
          for (let j = -2; j <= 2; j++)
            for (let i = -2; i <= 2; i++) {
              const u = (ti + i + TU) & (TU - 1);
              window.__hts!.tileCells(((tj + j) << TU_SHIFT) | u).forEach((bits, k) => out.push([(((tj + j) * 8 + (k >> 3)) << GU_SHIFT) | (u * 8 + (k & 7)), bits]));
            }
          return out;
        },
        { ti: at.ti, tj: at.tj, TU, TU_SHIFT, GU_SHIFT },
      ),
    );
    const pictures: Frame[] = [];
    for (const painted of [false, true]) {
      await page.evaluate(
        ({ at, painted }) => {
          const h = window.__hts!;
          h.look(0, -1.4);
          // (the near field held elsewhere: here the frosting paints every piece)
          h.field(painted ? { at: [at.u0 + 1, at.v0] } : null);
          h.draw();
          h.draw();
        },
        { at, painted },
      );
      pictures.push(await frame(page));
    }
    await page.evaluate(() => window.__hts!.field(null));
    const cam = pictures[0].cam;
    const colours = tp.variants.map((v) => lab(v.color));
    const far = (rgba: Uint8Array, i: number, k: number): number => {
      const p = labOf([LIN[rgba[i]], LIN[rgba[i + 1]], LIN[rgba[i + 2]]]);
      return Math.hypot((p[0] - colours[k][0]) * 0.5, p[1] - colours[k][1], p[2] - colours[k][2]);
    };
    // Seen from nearly above, 4 mm inside the outlines and clear of any other: where one piece lies, and where two of different colours and
    // layers overlap. (Not every pixel can be right: a near piece is up to a tenth longer or shorter than the outline, and has a highlight.
    // Drawn 3 cm off, as sprinkles were once, and cutting through each other, all these shares were between 0.37 and 0.75.)
    const one = { n: 0, right: [0, 0] };
    const two = { n: 0, right: [0, 0], same: 0 };
    for (let y = Math.round(H * 0.25); y < H * 0.85; y++)
      for (let x = Math.round(W * 0.12); x < HAND_X * 0.9; x++) {
        const g = hitAt(cam, x, y, W, H, 4);
        if (!g) continue;
        const over = overAt(tp, insideIt, g.cx, g.cy, cells);
        const i = (y * W + x) * 4;
        if (over.length === 1 && over[0].inside > 0.004) {
          one.n++;
          pictures.forEach((f, k) => {
            if (colours.every((_, c) => c === over[0].variant || far(f.rgba, i, over[0].variant) < far(f.rgba, i, c))) one.right[k]++;
          });
        }
        if (over.length !== 2 || over[0].layer === over[1].layer || over[0].variant === over[1].variant || Math.min(over[0].inside, over[1].inside) < 0.004) continue;
        const [top, under] = over[0].layer > over[1].layer ? over : [over[1], over[0]];
        const [near, painted] = pictures.map((f) => far(f.rgba, i, top.variant) < far(f.rgba, i, under.variant));
        two.n++;
        if (near) two.right[0]++;
        if (painted) two.right[1]++;
        if (near === painted) two.same++;
      }
    const pc = (k: number, n: number): string => `${((100 * k) / n).toFixed(1)}%`;
    console.log(`zone ${zone}: where one sprinkle lies its colour is seen in ${pc(one.right[0], one.n)} near and ${pc(one.right[1], one.n)} painted (${one.n} pixels); where two overlap the higher one in ${pc(two.right[0], two.n)} and ${pc(two.right[1], two.n)}, the same one in both in ${pc(two.same, two.n)} (${two.n} pixels)`);
    expect.soft(one.right[0] / one.n, `zone ${zone}, near: a sprinkle drawn where the rules have it`).toBeGreaterThan(0.9);
    expect.soft(one.right[1] / one.n, `zone ${zone}, painted: a sprinkle drawn where the rules have it`).toBeGreaterThan(0.97);
    expect.soft(two.right[0] / two.n, `zone ${zone}, near: the piece of the higher layer on top`).toBeGreaterThan(0.9);
    expect.soft(two.right[1] / two.n, `zone ${zone}, painted: the piece of the higher layer on top`).toBeGreaterThan(0.85);
    expect.soft(two.same / two.n, `zone ${zone}: the same piece on top near and painted`).toBeGreaterThan(0.85);
    expect.soft(two.n, `zone ${zone}: pixels where two pieces overlap`).toBeGreaterThan(200);
  }
});
