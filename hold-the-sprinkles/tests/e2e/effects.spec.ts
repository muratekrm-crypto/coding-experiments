// What the short-lived things look like, read from the picture (docs/SPEC.md, "Feedback by event"; job M7-27). When they come, how long they
// last and how many there are is juice.spec.ts and feedback.spec.ts; the marks' contrast is tests/rules/look.test.ts, the tweezers' reach
// tests/rules/hand.test.ts. Here is what would be easy to lose without anybody noticing:
// - the light that crosses a finished tile shows no edge of the tile at any moment;
// - what is poured is seen all the way from the pouch to the funnel;
// - the far end of the crumb vac's reach is a line across the candy that lies there.

import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { passProp } from '../../src/content/pass.ts';
import { TOOL_BRUSH, TOOL_TUNING, TOOL_VAC } from '../../src/content/tools.ts';
import { DU, DV, EYE_HEIGHT, R_MAJOR, R_TUBE, TU, TU_SHIFT, V_MAX, ringAt } from '../../src/sim/geom.ts';
import { BTN_USE } from '../../src/sim/state.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { type Cam, LIN, labOf } from './ground.ts';
import { ALL_CERTS, IN_ZONE, SETTLED, hintsDone, own } from './stage.ts';

test.use({ paint: 'looked at' });

/** HTS_EFFECTS_SHOTS=1 writes the frames read to artifacts/effects/. */
const SHOTS = process.env.HTS_EFFECTS_SHOTS ? 'artifacts/effects' : '';

interface Shot {
  rgba: Uint8Array;
  width: number;
  height: number;
  cam: Cam;
}

async function look(page: Page, name: string): Promise<Shot> {
  const buf = await page.screenshot({ type: 'png' });
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(`${SHOTS}/${name}.png`, buf);
  }
  const img = decodePng(buf);
  return { rgba: img.rgba, width: img.width, height: img.height, cam: (await page.evaluate(() => window.__hts!.render())) as unknown as Cam };
}

/** The pixel a point `lift` metres over the glaze is seen at, or null: behind the eye or out of the picture. */
function pixelOf(s: Shot, u: number, v: number, lift = 0): [number, number] | null {
  const c = s.cam;
  const ring = R_MAJOR + (R_TUBE + lift) * Math.sin(v);
  const x = ring * Math.cos(u) - c.camX;
  const y = (R_TUBE + lift) * Math.cos(v) - c.camY;
  const z = ring * Math.sin(u) - c.camZ;
  const ahead = x * c.fwdX + y * c.fwdY + z * c.fwdZ;
  if (ahead < 0.05) return null;
  const ty = Math.tan((c.fov * Math.PI) / 360) * ahead;
  const px = (((x * c.rightX + y * c.rightY + z * c.rightZ) / ((ty * s.width) / s.height) + 1) / 2) * s.width;
  const py = ((1 - (x * c.upX + y * c.upY + z * c.upZ) / ty) / 2) * s.height;
  return px >= 1 && py >= 1 && px < s.width - 2 && py < s.height - 2 ? [px, py] : null;
}

/** How bright the picture is about a pixel (0..255, the mean of three by three). */
function brightness(s: Shot, [x, y]: [number, number]): number {
  let sum = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const k = ((Math.round(y) + j) * s.width + Math.round(x) + i) * 4;
      sum += 0.2126 * s.rgba[k] + 0.7152 * s.rgba[k + 1] + 0.0722 * s.rgba[k + 2];
    }
  }
  return sum / 9;
}

const median = (a: number[]): number => a.slice().sort((p, q) => p - q)[a.length >> 1];

async function stageAt(page: Page, body: string): Promise<unknown> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.addStyleTag({ content: '#ui { opacity: 0 !important; }' });
  return page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    const r = new Function('h', code)(h) as unknown;
    h.overlay('none');
    h.play(0, {}, 0.6);
    return r;
  }, body);
}

// A tile alone among candy, and one whose neighbours were all finished before it: there the light has clean glaze to stop short on, on
// every side, and an edge of it would show the whole length of the tile.
for (const among of ['candy', 'finished tiles'] as const) test(`the gloss wipe across a tile finished among ${among}: its light runs across the middle, and no border of the tile shows as an edge in it at any moment`, async ({ page }) => {
  test.setTimeout(300_000);
  const ahead = 3.4;
  const tile = (await stageAt(
    page,
    `${own([ALL_CERTS])}\n${IN_ZONE(2)}\n${SETTLED}
     const au = (((zu + (Math.cos(zAway) * ${ahead}) / (${R_MAJOR} + ${R_TUBE} * Math.sin(zv))) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
     const av = zv + (Math.sin(zAway) * ${ahead}) / ${R_TUBE};
     const target = (Math.floor((av + ${V_MAX}) / ${DV} / 8) << ${TU_SHIFT}) | Math.floor(au / ${DU} / 8);
     let thin = null;
     for (const share of [0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.3, 0.4]) {
       try { thin = h.thinTile(share, target, 'hand'); break; } catch (e) { if (!String(e).includes('Clean Sweep')) throw e; }
     }
     if (!thin) throw new Error('no tile to thin');
     if (${among === 'finished tiles'}) {
       for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
         const next = (((thin.tile >> ${TU_SHIFT}) + j) << ${TU_SHIFT}) | (((thin.tile & ${TU - 1}) + i) & ${TU - 1});
         if (i || j) h.thinTile(0, next, 'hand');
       }
       h.advance(12, 20); // their own wipes over, their glaze run level and dry
     }
     h.lookAt(((thin.tile & ${TU - 1}) * 8 + 4) * ${DU}, -${V_MAX} + ((thin.tile >> ${TU_SHIFT}) * 8 + 4) * ${DV});
     h.command({ t: 'tool', tool: 0 });
     h.advance(0.3, 10);
     return thin.tile;`,
  )) as number;
  await hintsDone(page);
  await page.evaluate((t) => void window.__hts!.thinTile(0, t, 'hand'), tile);
  const seen: Shot[] = [];
  for (let i = 1; i <= 9; i++) {
    await page.evaluate(() => window.__hts!.advance(2 / 60, 60));
    seen.push(await look(page, `wipe-${among.slice(0, 5)}-${i * 2}`));
  }
  // everything over: the light gone, the glaze run level and dry
  await page.evaluate(() => window.__hts!.advance(12, 20));
  const still = await look(page, `wipe-${among.slice(0, 5)}-after`);
  const x0 = (tile & (TU - 1)) * 8;
  const y0 = (tile >> TU_SHIFT) * 8;
  // points 6 and 18 cm inside and outside of each of its four borders, in fours across it, and a grid over its middle
  const at = (cx: number, cy: number): [number, number] | null => pixelOf(still, cx * DU, cy * DV - V_MAX);
  const mv = 0.06 / (DV * R_TUBE);
  const mu = 0.06 / (DU * ringAt((y0 + 4) * DV - V_MAX));
  const borders = ([['near', 0], ['far', 1], ['left', 2], ['right', 3]] as const).map(([name, side]) => {
    const across: [number, number][][] = [];
    for (let k = 0; k <= 90; k++) {
      const s = 0.6 + (6.8 * k) / 90;
      const line: [number, number, number, number] = side < 2 ? [x0 + s, y0 + side * 8, 0, side === 0 ? -mv : mv] : [x0 + (side - 2) * 8, y0 + s, side === 2 ? -mu : mu, 0];
      const four = [-3, -1, 1, 3].map((w) => at(line[0] + w * line[2], line[1] + w * line[3]));
      if (four.every((q) => q !== null)) across.push(four);
    }
    return { name, across };
  });
  const middle: [number, number][] = [];
  for (let j = 1; j < 8; j++) for (let i = 1; i < 8; i++) if (at(x0 + i, y0 + j)) middle.push(at(x0 + i, y0 + j)!);
  let most = 0;
  let edge = 0;
  let read = 0;
  const lights: number[] = [];
  for (const [i, s] of seen.entries()) {
    const gain = (p: [number, number]): number => brightness(s, p) - brightness(still, p);
    // (a fifth of the middle is as bright as this or brighter: more than the pieces in the air ever cover)
    const lit = middle.map(gain).sort((p, q) => q - p)[Math.floor(middle.length / 5)];
    most = Math.max(most, lit);
    lights.push(lit);
    const steps = borders.map((b) => {
      if (b.across.length < 40) return 0;
      read++;
      // An edge is a step in the light that is sharper at the border than on either side of it: a soft band lying along the border has a
      // slope there too, but the same one beside it. (The median along it: a piece in the air over a few of the points says nothing.)
      const step = (k: number): number => Math.abs(median(b.across.map((q) => gain(q[k]) - gain(q[k + 1]))));
      return Math.max(0, step(1) - Math.max(step(0), step(2)));
    });
    console.log(`[effects] wipe, ${((i + 1) * 100) / 3} ms: a fifth of its middle ${lit.toFixed(1)} brighter or more; edges at its borders ${steps.map((x) => x.toFixed(1)).join(' ')}`);
    edge = Math.max(edge, ...steps);
  }
  expect(read).toBeGreaterThanOrEqual(18);
  expect(most).toBeGreaterThan(12);
  // it passes: at its start and at its end the middle is as it will stay, or nearly
  expect(Math.abs(lights[0])).toBeLessThan(most / 2);
  expect(Math.abs(lights[8])).toBeLessThan(most / 2);
  expect(edge).toBeLessThan(2.5);
});

test('pouring: the pieces are seen all the way from the pouch to the funnel', async ({ page }) => {
  test.setTimeout(300_000);
  const chute = passProp('chute');
  const stand = { x: chute.x + 1.3 * Math.cos(chute.facing), y: chute.y + 1.3 * Math.sin(chute.facing) };
  await stageAt(
    page,
    `${own([['brush.unlock', 1], ['carry.tub', 1], ['carry.funnel', 2], ALL_CERTS])}\n${IN_ZONE(1, 1.5)}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_BRUSH} });
     const fc = h.state().camera; let fy = fc.yaw;
     for (let k = 0; k < 600 && h.state().pouchN < 0.9 * h.state().pouchCap; k++) { fy += 0.12; h.stepTicks(60, { yaw: fy, aimYaw: fy, aimPitch: fc.pitch, buttons: ${BTN_USE} }); }`,
  );
  await hintsDone(page);
  const pouring = await page.evaluate(
    ([su, sv, fu, fv, l]) => {
      const h = window.__hts!;
      h.teleport(su, sv);
      h.lookAt(fu, fv, l);
      // (whoever stands at a funnel pours: nothing to press)
      for (let i = 0; i < 40 && !(h.state().pouring as boolean); i++) h.play(1, {}, 1 / 60);
      for (let i = 0; i < 20; i++) h.play(1, {}, 1 / 60);
      return h.state().pouring as boolean;
    },
    [stand.x / R_MAJOR, stand.y / R_TUBE, chute.x / R_MAJOR, chute.y / R_TUBE, Math.atan2(EYE_HEIGHT, 1.3) - Math.atan2(EYE_HEIGHT - 0.8, 1.3)],
  );
  expect(pouring).toBe(true);
  const s = await look(page, 'pour');
  // the same view with all of it down
  await page.evaluate(() => {
    const h = window.__hts!;
    for (let i = 0; i < 40 && (h.state().pouring as boolean); i++) h.play(30, {}, 0.5);
    h.play(120, {}, 2);
  });
  const after = await look(page, 'pour-after');
  // from where the pouch is held out (at the foot of the view, a little right of the middle) to over the funnel's mouth
  const c = s.cam;
  const ty = Math.tan((c.fov * Math.PI) / 360) * 0.55;
  const from = [((0.1 / ((ty * s.width) / s.height) + 1) / 2) * s.width, ((1 + 0.27 / ty) / 2) * s.height];
  const to = pixelOf(s, chute.x / R_MAJOR, chute.y / R_TUBE, 0.95)!;
  const share: number[] = [];
  for (let k = 0; k < 5; k++) {
    // (from a fifth of the way on, as the first of it is at the picture's edge; the arc runs over the straight line)
    const w = 0.2 + (0.7 * k) / 4;
    const x = from[0] + (to[0] - from[0]) * w;
    const y = from[1] + (to[1] - from[1]) * w;
    let n = 0;
    let all = 0;
    for (let j = Math.round(y) - 110; j < y + 40; j++) {
      for (let i = Math.round(x) - 60; i < x + 60; i++) {
        if (i < 0 || j < 0 || i >= s.width || j >= s.height) continue;
        all++;
        const q = (j * s.width + i) * 4;
        const [r, g, b] = [s.rgba[q], s.rgba[q + 1], s.rgba[q + 2]];
        const other = Math.abs(r - after.rgba[q]) + Math.abs(g - after.rgba[q + 1]) + Math.abs(b - after.rgba[q + 2]);
        // (candy's colours: neither the steel nor the wood of the tool, which tips as it pours)
        if (other > 90 && Math.max(r, g, b) - Math.min(r, g, b) > 80) n++;
      }
    }
    share.push(n / all);
  }
  console.log(`[effects] pour: candy seen along its way ${share.map((x) => (x * 100).toFixed(1)).join(' ')} % of five fields from the pouch to the funnel`);
  for (const x of share) expect(x).toBeGreaterThan(0.02);
});

// On High and Medium real pieces stand at the end of the crumb vac's reach and hide the line pressed into the glaze between them, so those
// that lie on it take its light (D519). Zones 3 and 5 have the most pale pieces, among which a pale line is lost soonest.
test("the far end of the crumb vac's reach is a line across the candy that lies there", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&preset=high');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.addStyleTag({ content: '#ui { opacity: 0 !important; }' });
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
    h.overlay('none');
  }, `${own([['vac.range', 3], ALL_CERTS], { tutorial: false })}\n${SETTLED}\n h.command({ t: 'tool', tool: ${TOOL_VAC} });`);
  const yaw = 0.4;
  for (const [zone, v] of [[3, -0.405], [5, -0.915]] as const) {
    const u = 0.0061;
    const vac = await page.evaluate(
      ([u, v, yaw]) => {
        const h = window.__hts!;
        h.teleport(u, v);
        h.look(yaw, -0.45);
        h.play(0, {}, 1);
        const d = h.derived();
        return { reach: d.vacRange, half: (d.vacCone * Math.PI) / 180 };
      },
      [u, v, yaw],
    );
    const s = await look(page, `vac-far-${zone}`);
    const at = (r: number, a: number): [number, number] => {
      const v1 = v + (TOOL_TUNING.vacNozzle * Math.sin(yaw) + r * Math.sin(yaw + a)) / R_TUBE;
      return [u + (TOOL_TUNING.vacNozzle * Math.cos(yaw) + r * Math.cos(yaw + a)) / ringAt((v + v1) / 2), v1];
    };
    // (what the eye follows is a run of pale pixels: the mean colour of a whole row of candy is pale as well)
    /** The share of the picture that is pale along the arc `off` metres past the end of its reach (short of it: below nothing), its corners left out. */
    const pale = (off: number): number => {
      let n = 0;
      let all = 0;
      for (let k = 0; k <= 400; k++) {
        const px = pixelOf(s, ...at(vac.reach + off, (k / 200 - 1) * 0.85 * vac.half), 0.015);
        if (!px) continue;
        const i = (Math.round(px[1]) * s.width + Math.round(px[0])) * 4;
        const [L, a, b] = labOf([LIN[s.rgba[i]], LIN[s.rgba[i + 1]], LIN[s.rgba[i + 2]]]);
        all++;
        if (L > 75 && Math.hypot(a, b) < 24) n++;
      }
      expect(all).toBeGreaterThan(300);
      return n / all;
    };
    const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
    const line = mean([-0.1, 0, 0.1].map(pale));
    const about = mean([-1.2, -1, -0.8, -0.6, 0.6, 0.8, 1, 1.2].map(pale));
    test.info().annotations.push({ type: 'measured', description: `zone ${zone}: ${(100 * line).toFixed(0)}% of a line 0.2 m broad is pale, ${(100 * about).toFixed(0)}% of the candy about it (reach ${vac.reach.toFixed(1)} m)` });
    expect(line, `zone ${zone}`).toBeGreaterThan(0.7);
    expect(about, `zone ${zone}`).toBeLessThan(0.5);
  }
});
