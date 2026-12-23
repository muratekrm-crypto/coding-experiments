// The zones' outlines and the frosting's colour boundary (docs/SPEC.md, "Zones": "warp which tiles belong to
// which zone with noise so that the outlines look organic, and soften the colour boundary in the shader";
// job M6-7). Pictures of zone boundaries from the ground near the Pass and far out, in colour-blind mode, from
// the Glazier's seat and on the map, written to artifacts/screens/ (copied into docs/screenshots/m6/zones/).

import { mkdirSync } from 'node:fs';
import { DU, DV, R_MAJOR, R_TUBE, TU, TU_SHIFT, TV, V_MAX } from '../../src/sim/geom.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { ALL_CERTS, SETTLED, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): its pictures are looked at by eye, one for each stage.
test.use({ paint: 'looked at' });

const OUT = 'artifacts/screens';

/**
 * In the page: `edgeOf(a, b, near)` finds a stretch of the boundary between zones a and b, near the crest of the
 * tube and, with `near`, as near the Pass as it runs: the middle of an a tile with a b tile beside it, and the way
 * across (metres along u and v, from a to b). `stand(e, back, side)` puts the player `back` metres on a's side of
 * it and `side` metres along it, looking at it.
 */
const EDGE = `
  const all = h.tiles(Array.from({ length: ${TU * TV} }, (_, i) => i));
  const zoneOf = (ti, tj) => (tj < 0 || tj >= ${TV} ? -1 : all[(tj << ${TU_SHIFT}) | ((ti + ${TU}) & ${TU - 1})][3]);
  const centre = (ti, tj) => [(ti * 8 + 4) * ${DU}, -${V_MAX} + (tj * 8 + 4) * ${DV}];
  const ringAt = (v) => ${R_MAJOR} + ${R_TUBE} * Math.sin(v);
  const zoneUnder = (p) => zoneOf(Math.floor(((p.u / ${DU}) % ${TU * 8} + ${TU * 8}) % ${TU * 8} / 8), Math.floor((p.v + ${V_MAX}) / ${DV} / 8));
  const edgeOf = (a, b, near) => {
    let best = null;
    let score = -1e9;
    for (let tj = 1; tj < ${TV - 1}; tj++) {
      for (let ti = 0; ti < ${TU}; ti++) {
        if (zoneOf(ti, tj) !== a) continue;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (zoneOf(ti + di, tj + dj) !== b) continue;
          // a straight-ish stretch: the a tiles behind and the b tiles beyond, three deep
          let ok = true;
          for (let k = 1; k <= 3 && ok; k++) ok = zoneOf(ti - di * k, tj - dj * k) === a && zoneOf(ti + di * (k + 1), tj + dj * (k + 1)) === b;
          if (!ok) continue;
          const [u, v] = centre(ti, tj);
          const uw = u > Math.PI ? u - 2 * Math.PI : u;
          const d = Math.hypot(uw * ${R_MAJOR}, v * ${R_TUBE});
          const s = -Math.abs(v) * ${R_TUBE} * 2 - (near ? d : 0) - (d < 6 ? 1e3 : 0);
          if (s > score) {
            score = s;
            const [u2, v2] = centre(ti + di, tj + dj);
            const m = [di * 8 * ${DU} * ringAt(v), dj * 8 * ${DV} * ${R_TUBE}];
            const l = Math.hypot(m[0], m[1]);
            best = { u: (u + u2) / 2, v: (v + v2) / 2, across: [m[0] / l, m[1] / l], ti, tj };
          }
        }
      }
    }
    if (!best) throw new Error('no boundary between zones ' + a + ' and ' + b);
    return best;
  };
  const at = (e, back, side) => {
    const r = ringAt(e.v);
    const mu = -e.across[0] * back - e.across[1] * side;
    const mv = -e.across[1] * back + e.across[0] * side;
    return [e.u + mu / r, e.v + mv / ${R_TUBE}];
  };
  const stand = (e, back, side, lift = 0) => {
    const [u, v] = at(e, back, side);
    h.teleport(u, v);
    h.play(1, {}, 0);
    h.lookAt(e.u, e.v, lift);
    h.play(1, {}, 0);
  };
  // every tile within r metres of the boundary point, swept clean (a clear that stands for hours of work)
  const sweepRound = (e, r) => {
    for (let tj = 0; tj < ${TV}; tj++) {
      for (let ti = 0; ti < ${TU}; ti++) {
        const [u, v] = centre(ti, tj);
        let du = u - e.u;
        du -= 2 * Math.PI * Math.round(du / (2 * Math.PI));
        if (Math.hypot(du * ringAt(v), (v - e.v) * ${R_TUBE}) > r) continue;
        const t = (tj << ${TU_SHIFT}) | ti;
        const row = h.tiles([t])[0];
        if (row[1] > 0 && row[2] === 0) h.thinTile(0, t);
      }
    }
    h.stepTicks(1, {});
  };
`;

interface Shot {
  name: string;
  stage: string;
}

/** On foot, `back` metres on zone a's side of its boundary with b, looking at it; swept clean round it or not. */
const GROUND = (a: number, b: number, near: boolean, clean: boolean, cb = false, back = 5, lift = 0): string => `${own([ALL_CERTS])}${EDGE}
  h.settings({ colourBlind: ${cb} });
  const e = edgeOf(${a}, ${b}, ${near});
  ${clean ? 'sweepRound(e, 16);' : ''}
  h.overlay('none');
  stand(e, ${back}, 0, ${lift});
  ${SETTLED}
  return [zoneUnder(h.state().player), ${a}];`;

/** From the Glazier's seat (first person), 5 m back from the boundary, looking down at it. */
const SEAT = (a: number, b: number, clean: boolean): string => `${own([['ride.unlock', 1], ALL_CERTS])}${EDGE}
  h.settings({ rideCamera: 'first' });
  const e = edgeOf(${a}, ${b}, true);
  ${clean ? 'sweepRound(e, 20);' : ''}
  h.overlay('none');
  stand(e, 5, 0);
  if (!h.command({ t: 'tool', tool: 4 })) throw new Error('ride refused');
  const [u, v] = at(e, 5, 0);
  h.teleport(u, v);
  h.lookAt(e.u, e.v, -0.15);
  h.play(1, {}, 0.05);
  ${SETTLED}
  return [zoneUnder(h.state().player), ${a}];`;

/** The map, zoomed in on the boundary between a and b (swept clean round it), the cursor on it. */
const MAP = (a: number, b: number, zoom: number): string => `${own([ALL_CERTS])}${EDGE}
  const e = edgeOf(${a}, ${b}, true);
  sweepRound(e, 12);
  h.overlay('none');
  h.screen('map');
  h.mapZoom(1);
  h.advance(0.3, 3);
  const p = h.mapPixel(e.u, e.v);
  h.mapPoint(p[0], p[1]);
  h.mapZoom(${zoom});
  h.advance(0.3, 3);
  return [h.openScreen(), 'map'];`;

const SHOTS: Shot[] = [
  // near the Pass: zones 1 and 2, covered as at the start, then swept clean round the boundary, then from above
  { name: 'zones-near', stage: GROUND(1, 2, true, false) },
  { name: 'zones-near-clean', stage: GROUND(1, 2, true, true) },
  { name: 'zones-near-clean-down', stage: GROUND(1, 2, true, true, false, 2.5) },
  // far out: zones 7 and 8 the same way, and 6 and 7 (the darkest frosting next to the palest) swept
  { name: 'zones-far', stage: GROUND(7, 8, false, false, false, 6) },
  { name: 'zones-far-clean', stage: GROUND(7, 8, false, true, false, 6) },
  { name: 'zones-far-clean-down', stage: GROUND(7, 8, false, true, false, 2.5) },
  { name: 'zones-far-down', stage: GROUND(7, 8, false, false, false, 2.5) },
  { name: 'zones-far-67-clean', stage: GROUND(6, 7, false, true, false, 6) },
  // colour-blind mode (it changes the pieces, not the frosting)
  { name: 'zones-near-cb', stage: GROUND(1, 2, true, false, true) },
  { name: 'zones-far-cb', stage: GROUND(7, 8, false, false, true, 6) },
  // the Glazier's seat, over zones 2 and 3
  { name: 'zones-seat', stage: SEAT(2, 3, false) },
  { name: 'zones-seat-clean', stage: SEAT(2, 3, true) },
  // the map, zoomed in on zones 1 and 2, and on 3 and 4
  { name: 'zones-map', stage: MAP(1, 2, 4) },
  { name: 'zones-map-34', stage: MAP(3, 4, 2) },
];

for (const f of SHOTS) {
  test(`zones picture: ${f.name}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.goto('./?test=1&fresh&preset=high');
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // the stage says where it stands: the zone under the player (or the screen open) and the one it should be
    const [got, want] = await page.evaluate((stage) => {
      const h = window.__hts!;
      h.freeze(true);
      h.locale('en');
      h.draw();
      return new Function('h', stage)(h) as [unknown, unknown];
    }, f.stage);
    expect(got).toBe(want);
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.__hts!.draw();
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
    });
    await page.screenshot({ path: `${OUT}/${f.name}.jpg`, type: 'jpeg', quality: 88 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
