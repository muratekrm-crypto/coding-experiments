// The shadows of the pieces on the glaze (src/render/donut.ts, src/render/shapes.ts PIECE_SHADOW), and the dark line where a piece touches
// it (PIECE_TOUCH; M7-22). Close by the frosting draws each piece's; from farther off, where a piece is less than a pixel, it takes the mean darkness those shadows come to (shadeOf). The
// two have to be the same, or a band of paler glaze stands where one gives way to the other. Here the shadows are drawn as the shader draws
// them, on pieces lying where the grid's rules put them, and their mean is held against the formula.

import { describe, expect, it } from 'vitest';
import { PLATES } from '../../src/content/plates.ts';
import type { ToppingDef } from '../../src/content/toppings.ts';
import { EVENLY, PIECE_SHADOW, paintedShape, shadeOf, touchMost, touchOf, touchReach } from '../../src/render/shapes.ts';
import { DENSITY, DU, DV, GU, R_MAJOR, R_TUBE, slotFx, slotFy, slotHash, slotRot } from '../../src/sim/geom.ts';
import { hash32 } from '../../src/sim/hash.ts';

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The kinds of every plate (src/content/plates.ts). */
const KINDS: readonly ToppingDef[] = PLATES.flatMap((p) => p.toppings);

/** A quarter of a cell, metres, on the crest of the donut: one place for a piece. */
const SUB_U = (R_MAJOR * DU) / 4;
const SUB_V = (R_TUBE * DV) / 4;

/**
 * The share of the lamp's light the pieces' shadows take from the glaze that shows between them: `n` pieces a square metre, the lamp's
 * slope `slope`, the pixel `px` metres wide. `lit` and `dark` are the same for the glaze on the lamp's side of a piece and on the far side.
 * `touch`: what the pieces round about leave of the light from all round; `atFoot` and `clear`: the same right by a piece, and farther off
 * than its touch reaches.
 */
function shadeBetween(tp: ToppingDef, n: number, slope: number, px = 0.004): { mean: number; lit: number; dark: number; touch: number; atFoot: number; clear: number } {
  const { a, b, h } = paintedShape(tp);
  const { high } = shadeOf(tp);
  const share = n * SUB_U * SUB_V;
  const long = high * (PIECE_SHADOW.least + PIECE_SHADOW.slope * slope);
  let sum = 0;
  let count = 0;
  const side = [0, 0, 0, 0];
  const reach = touchReach(h);
  const most = touchMost(tp);
  let left = 0;
  const near = [0, 0, 0, 0];
  const points = 60000;
  for (let k = 0; k < points; k++) {
    const r = hash32(k * 2 + 1);
    const r2 = hash32(k * 2 + 2);
    // a point of the glaze, by the quarter cell it lies in, and the way the shadows fall
    const su = r & 1023;
    const sv = 400 + ((r >>> 10) & 127);
    const fx = ((r >>> 17) & 0x7fff) / 0x8000;
    const fy = (r2 & 0xffff) / 0x10000;
    const turn = ((r2 >>> 16) / 0x10000) * Math.PI * 2;
    const lx = long * Math.cos(turn);
    const ly = long * Math.sin(turn);
    const seenU = [smooth(0, 0.5, 1 - fx), 1, smooth(0, 0.5, fx)];
    const seenV = [smooth(0, 0.5, 1 - fy), 1, smooth(0, 0.5, fy)];
    let shadow = 0;
    let touch = 1;
    let hidden = false;
    let nearest = 1e3;
    let where = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cu = su + i;
        const cv = sv + j;
        const cell = (cv >> 2) * GU + ((cu >> 2) & (GU - 1));
        const slot = (cv & 3) * 4 + (cu & 3);
        const hash = slotHash(cell, slot);
        if (hash32(hash ^ 0x51ab) / 2 ** 32 >= share) continue;
        const dx = fx * SUB_U - (slotFx(slot, hash) * 4 - (cu & 3) + i) * SUB_U;
        const dy = fy * SUB_V - (slotFy(slot, hash) * 4 - (cv & 3) + j) * SUB_V;
        const rot = slotRot(hash);
        const ax = Math.cos(rot);
        const ay = Math.sin(rot);
        const along = Math.min(a, Math.max(-a, dx * ax + dy * ay));
        const qx = dx - ax * along;
        const qy = dy - ay * along;
        const off = Math.hypot(qx, qy) - b;
        if (off < 0) hidden = true;
        touch *= 1 - most * Math.min(1, Math.max(0, 1 - off / reach)) ** 2 * seenU[i + 1] * seenV[j + 1];
        const toLamp = qx * lx + qy * ly;
        if (off < nearest) {
          nearest = off;
          where = toLamp;
        }
        const up = Math.min(1, Math.max(0, -toLamp / Math.max(long * long, 1e-8)));
        const ex = dx + lx * up;
        const ey = dy + ly * up;
        const soft = PIECE_SHADOW.soft + 0.4 * px + PIECE_SHADOW.softer * h * up;
        const along2 = Math.min(a, Math.max(-a, ex * ax + ey * ay));
        const d = Math.hypot(ex - ax * along2, ey - ay * along2) - b * (PIECE_SHADOW.foot - PIECE_SHADOW.top * up);
        shadow = Math.max(shadow, (1 - smooth(-0.6 * soft, soft, d)) * seenU[i + 1] * seenV[j + 1]);
      }
    }
    if (hidden) continue;
    sum += shadow;
    left += touch;
    count++;
    if (nearest < 0.003 || nearest > reach) {
      near[nearest > reach ? 2 : 0] += touch;
      near[nearest > reach ? 3 : 1]++;
    }
    if (nearest < 0.012) {
      side[where > 0 ? 0 : 1] += shadow;
      side[where > 0 ? 2 : 3]++;
    }
  }
  return { mean: sum / count, lit: side[0] / side[2], dark: side[1] / side[3], touch: left / count, atFoot: near[0] / near[1], clear: near[2] / near[3] };
}

describe('the shadows of the pieces (M7-22)', () => {
  it('darken the glaze from afar, where pieces are too small to draw, as much as they do close by', () => {
    for (const tp of KINDS) {
      const { high, perMetre, rim } = shadeOf(tp);
      let sum = 0;
      for (const slope of [0.15, 0.47, 0.8]) {
        for (const n of [DENSITY, DENSITY * 0.5]) {
          const drawn = shadeBetween(tp, n, slope).mean;
          const formula = 1 - Math.exp(-n * Math.max(0, high * (PIECE_SHADOW.least + PIECE_SHADOW.slope * slope) * perMetre + rim));
          expect(Math.abs(formula - drawn), `${tp.id}, ${n} a square metre, slope ${slope}: drawn ${drawn}, formula ${formula}`).toBeLessThan(0.02);
          sum += formula - drawn;
        }
      }
      expect(Math.abs(sum / 6), `${tp.id}, on average`).toBeLessThan(0.008);
    }
  });

  it('are dark all round where a piece touches the glaze, and the same from afar as close by', () => {
    for (const tp of KINDS) {
      for (const n of [DENSITY, DENSITY * 0.5]) {
        const { touch, atFoot, clear } = shadeBetween(tp, n, 0.47);
        const formula = Math.exp(-n * (1 + EVENLY * n * SUB_U * SUB_V) * touchOf(tp));
        expect(Math.abs(formula - touch), `${tp.id}, ${n} a square metre: drawn ${touch}, formula ${formula}`).toBeLessThan(0.006);
        // (a thin curl has light under it: its line is fainter, but it has one)
        expect(clear - atFoot, `${tp.id}: right by a piece ${atFoot}, off it ${clear}`).toBeGreaterThan(tp.finish.foot > 0.5 ? 0.06 : 0.3);
      }
    }
  });

  it('lie on the side away from the lamp', () => {
    for (const tp of KINDS) {
      const { lit, dark } = shadeBetween(tp, DENSITY * 0.2, 0.47);
      expect(dark, `${tp.id}: the glaze beside a piece, on the far side`).toBeGreaterThan(0.12);
      expect(lit, `${tp.id}: on the lamp's side`).toBeLessThan(0.3 * dark);
    }
  });
});
