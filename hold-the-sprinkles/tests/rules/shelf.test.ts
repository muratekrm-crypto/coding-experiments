// The Lost & Found shelf in the diner (src/render/finds.ts): every find has its
// own place on one of the three boards, and each one, scaled to be seen and
// stood on its board with its manila label, stays inside the shelf and clear of
// its neighbours. Geometry only: no WebGL.

import { describe, expect, it } from 'vitest';
import { FINDS } from '../../src/content/finds.ts';
import { buildShelf, shelfPlace } from '../../src/render/finds.ts';

/** The shelf's frame (render/pass.ts): boards 0.32 m deep in front of a back panel at x = -0.14, side panels inside at y = +-0.44, boards 0.42 m apart. */
const INSIDE_Y = 0.44;
const BACK_X = -0.14;
const FRONT_X = 0.17;
const HEADROOM = 0.42 - 0.035;

function extentOf(k: number): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const p = buildShelf((j) => j === k).pos;
  const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i += 3) {
    e.x0 = Math.min(e.x0, p[i]);
    e.x1 = Math.max(e.x1, p[i]);
    e.y0 = Math.min(e.y0, p[i + 1]);
    e.y1 = Math.max(e.y1, p[i + 1]);
    e.z0 = Math.min(e.z0, p[i + 2]);
    e.z1 = Math.max(e.z1, p[i + 2]);
  }
  return e;
}

describe('the Lost & Found shelf', () => {
  it('has a place for every find, one find to a place, a tenth of a metre apart along each board', () => {
    const places = FINDS.map((_, k) => shelfPlace(k));
    expect(new Set(places.map((p) => `${p.top}:${p.y.toFixed(3)}`)).size).toBe(FINDS.length);
    expect(() => shelfPlace(FINDS.length)).toThrow();
    const tops = [...new Set(places.map((p) => p.top))];
    expect(tops.length).toBe(3);
    for (const top of tops) {
      const ys = places.filter((p) => p.top === top).map((p) => p.y).sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeCloseTo(0.1, 9);
      // centred on the board
      expect(ys[0] + ys[ys.length - 1]).toBeCloseTo(0, 9);
    }
  });

  it('stands each find on its board, inside the shelf, under the board above and clear of its neighbours', () => {
    const ext = FINDS.map((_, k) => extentOf(k));
    for (let k = 0; k < FINDS.length; k++) {
      const { top, y } = shelfPlace(k);
      const e = ext[k];
      const id = FINDS[k].id;
      expect(e.y0, id).toBeGreaterThanOrEqual(-INSIDE_Y);
      expect(e.y1, id).toBeLessThanOrEqual(INSIDE_Y);
      expect(e.x0, id).toBeGreaterThanOrEqual(BACK_X);
      expect(e.x1, id).toBeLessThanOrEqual(FRONT_X);
      // the label hangs on the board's front edge a little below its top; nothing sinks further
      expect(e.z0, id).toBeGreaterThanOrEqual(top - 0.035);
      expect(e.z1 - top, id).toBeGreaterThan(0.004);
      expect(e.z1 - top, id).toBeLessThan(HEADROOM);
      expect((e.y0 + e.y1) / 2, id).toBeCloseTo(y, 2);
      // big enough to be seen across the diner: at least 4 cm across
      expect(Math.max(e.y1 - e.y0, e.z1 - top), id).toBeGreaterThan(0.04);
    }
    // neighbours on a board do not touch
    for (let a = 0; a < FINDS.length; a++) {
      for (let b = 0; b < FINDS.length; b++) {
        if (a === b || shelfPlace(a).top !== shelfPlace(b).top || shelfPlace(a).y >= shelfPlace(b).y) continue;
        expect(ext[a].y1, `${FINDS[a].id} and ${FINDS[b].id}`).toBeLessThan(ext[b].y0);
      }
    }
  });

  it('shows only what was picked up', () => {
    expect(buildShelf(() => false).pos.length).toBe(0);
    const one = buildShelf((k) => k === 3).pos.length;
    const two = buildShelf((k) => k === 3 || k === 7).pos.length;
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(one);
  });
});
