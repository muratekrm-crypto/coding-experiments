// The donut is drawn in sectors, and of each only the rows facing the eye (src/render/donut.ts, rowsFacing). Nothing that would
// have been seen may be left out: every triangle that faces the eye is among the rows drawn, from anywhere a camera goes.

import { describe, expect, test } from 'vitest';
import { DONUT_ROWS, MESH_U, SECTORS, buildDonutGeometry, rowsFacing } from '../../src/render/donut.ts';
import { TAU } from '../../src/sim/dmath.ts';
import { DU, DV, R_MAJOR, R_TUBE, V_MAX } from '../../src/sim/geom.ts';

const sectors = buildDonutGeometry();
const wide = MESH_U / SECTORS;

/** The corners as the shader sets them (torusPos). */
const corners = ((): Float64Array => {
  const cell = sectors[0].getAttribute('aCell').array;
  const out = new Float64Array((cell.length / 2) * 3);
  for (let i = 0; i < cell.length / 2; i++) {
    const u = cell[i * 2] * DU;
    const v = -V_MAX + cell[i * 2 + 1] * DV;
    const ring = R_MAJOR + R_TUBE * Math.sin(v);
    out.set([ring * Math.cos(u), R_TUBE * Math.cos(v), ring * Math.sin(u)], i * 3);
  }
  return out;
})();

/** The first and the last row (one past it) of a sector with a triangle that faces the eye. */
function facing(sector: number, eye: readonly number[]): [number, number] {
  const idx = sectors[sector].getIndex()!.array;
  let first = DONUT_ROWS;
  let last = 0;
  const p = (i: number, k: number): number => corners[idx[i] * 3 + k];
  for (let i = 0; i < idx.length; i += 3) {
    const a = [0, 1, 2].map((k) => p(i + 1, k) - p(i, k));
    const b = [0, 1, 2].map((k) => p(i + 2, k) - p(i, k));
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    if (n[0] * (eye[0] - p(i, 0)) + n[1] * (eye[1] - p(i, 1)) + n[2] * (eye[2] - p(i, 2)) <= 0) continue;
    const row = Math.floor(i / 6 / wide);
    first = Math.min(first, row);
    last = Math.max(last, row + 1);
  }
  return [first, last];
}

describe('the rows of the donut that are drawn', () => {
  test('its sectors are the whole mesh, each triangle once', () => {
    expect(sectors).toHaveLength(SECTORS);
    expect(sectors.reduce((n, g) => n + g.getIndex()!.count, 0)).toBe(MESH_U * DONUT_ROWS * 6);
    const quads = new Set(sectors.flatMap((g) => Array.from(g.getIndex()!.array).filter((_, i) => i % 6 === 0)));
    expect(quads.size).toBe(MESH_U * DONUT_ROWS);
  });

  test('a sector is left out of view by a ball that holds all of it', () => {
    for (const g of sectors) {
      const { center, radius } = g.boundingSphere!;
      let far = 0;
      for (const i of new Set(g.getIndex()!.array)) far = Math.max(far, Math.hypot(corners[i * 3] - center.x, corners[i * 3 + 1] - center.y, corners[i * 3 + 2] - center.z));
      expect(far).toBeLessThan(radius);
      expect(far, 'and hardly more').toBeGreaterThan(radius - 2);
    }
  });

  test('every triangle that faces the eye is drawn, and far from all of the rest', () => {
    let s = 7;
    const rnd = (): number => {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      return s / 2 ** 32;
    };
    const rows: [number, number] = [0, 0];
    let drawn = 0;
    let needed = 0;
    let looks = 0;
    // the player's eye all over the frosting, the camera behind a vehicle, one far overhead, and the ending's
    const heights = [0.9, 1.7, 1.7, 3, 8, 30, 120, 500];
    for (let i = 0; i < 48; i++) {
      const u = rnd() * TAU;
      const v = (rnd() - 0.5) * 2 * V_MAX;
      const far = R_TUBE + heights[i % heights.length];
      const ring = R_MAJOR + far * Math.sin(v);
      const eye = [ring * Math.cos(u), far * Math.cos(v), ring * Math.sin(u)];
      for (let k = 0; k < SECTORS; k++) {
        const [first, last] = facing(k, eye);
        rowsFacing(k, eye[0], eye[1], eye[2], rows);
        expect(rows[0]).toBeGreaterThanOrEqual(0);
        expect(rows[1]).toBeLessThanOrEqual(DONUT_ROWS);
        if (last > first) {
          expect(rows[0], `sector ${k} from ${eye.map((x) => x.toFixed(2)).join(' ')}`).toBeLessThanOrEqual(first);
          expect(rows[1], `sector ${k} from ${eye.map((x) => x.toFixed(2)).join(' ')}`).toBeGreaterThanOrEqual(last);
        }
        drawn += rows[1] - rows[0];
        needed += Math.max(0, last - first);
        looks++;
      }
    }
    console.log(`rows of ${DONUT_ROWS} a sector: ${(needed / looks).toFixed(1)} face the eye, ${(drawn / looks).toFixed(1)} drawn`);
    expect(drawn / looks).toBeLessThan(DONUT_ROWS / 2);
  });
});
