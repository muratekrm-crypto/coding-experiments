// The map's projection (src/ui/mapgeom.ts): the frosting unrolled into a ring,
// the Pass at six o'clock, u running clockwise as seen from above, distance
// across the ring proportional to v, and every tile with real area on it.

import { describe, expect, it } from 'vitest';
import { SPAWN } from '../../src/content/pass.ts';
import { BLOCKS, blockCenterU, blockCenterV } from '../../src/sim/crew.ts';
import { R_MAJOR, R_TUBE, TILES, V_MAX, surfDist, tileAt } from '../../src/sim/geom.ts';
import { blockBounds, fromMap, mapCircle, mapHeading, mapProj, mapRadius, mapScale, pixelTiles, toMap, zoomKey } from '../../src/ui/mapgeom.ts';
import { MAP_BASE } from '../../src/ui/map.ts';

const TAU = Math.PI * 2;
const p = mapProj(MAP_BASE);
const uPass = SPAWN.x / R_MAJOR;

/** Smallest difference between two angles. */
const angleGap = (a: number, b: number): number => Math.abs(((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI);

describe('map projection', () => {
  it('puts the frosting edges on the rims and the crest half way across', () => {
    expect(mapRadius(p, -V_MAX)).toBeCloseTo(p.rIn, 9);
    expect(mapRadius(p, V_MAX)).toBeCloseTo(p.rOut, 9);
    expect(mapRadius(p, 0)).toBeCloseTo((p.rIn + p.rOut) / 2, 9);
    // distance across the ring is proportional to v
    expect(mapRadius(p, 0.5) - mapRadius(p, 0)).toBeCloseTo(mapRadius(p, 1) - mapRadius(p, 0.5), 9);
  });

  it('puts the Pass at six o\'clock, with u running clockwise from it', () => {
    const q = [0, 0];
    toMap(p, uPass, 0, q);
    expect(q[0]).toBeCloseTo(p.c, 6);
    expect(q[1]).toBeGreaterThan(p.c);
    // a little further along u: left of six o'clock on the sheet (clockwise, y down)
    toMap(p, uPass + 0.05, 0, q);
    expect(q[0]).toBeLessThan(p.c);
    // the hole side is the inside: walking toward -v goes toward the middle
    toMap(p, uPass, -1, q);
    expect(Math.hypot(q[0] - p.c, q[1] - p.c)).toBeLessThan(mapRadius(p, 0));
  });

  it('reads back every point it draws', () => {
    const q = [0, 0];
    const uv = [0, 0];
    for (let i = 0; i < 40; i++) {
      for (let j = 0; j <= 20; j++) {
        const u = (i / 40) * TAU;
        const v = -V_MAX + (j / 20) * 2 * V_MAX;
        toMap(p, u, v, q);
        expect(fromMap(p, q[0], q[1], uv)).toBe(true);
        expect(angleGap(uv[0], u)).toBeLessThan(1e-9);
        expect(uv[1]).toBeCloseTo(v, 9);
      }
    }
    // the hole and the table are not frosting
    expect(fromMap(p, p.c, p.c, uv)).toBe(false);
    expect(fromMap(p, 0, 0, uv)).toBe(false);
  });

  it('turns headings the way the player turns: +u along the ring, +v outward', () => {
    // at the Pass, facing +u: along the ring, clockwise, which at six o'clock points left on the sheet
    expect(angleGap(mapHeading(p, uPass, 0, 0), Math.PI)).toBeLessThan(1e-9);
    // facing +v (toward the outer side): straight down the sheet at six o'clock
    expect(angleGap(mapHeading(p, uPass, 0, Math.PI / 2), Math.PI / 2)).toBeLessThan(1e-9);
    // a quarter of the way round (nine o'clock), +u points up the sheet
    expect(angleGap(mapHeading(p, uPass + Math.PI / 2, 0, 0), -Math.PI / 2)).toBeLessThan(1e-9);
  });

  it('draws a range circle at its radius in metres', () => {
    const out: number[] = [];
    const u = 1.2;
    const v = 0.3;
    const metres = 12;
    mapCircle(p, u, v, metres, 24, out);
    expect(out.length).toBe(48);
    const q = [0, 0];
    toMap(p, u, v, q);
    const { su, sv } = mapScale(p, v);
    for (let k = 0; k < 24; k++) {
      const d = Math.hypot(out[2 * k] - q[0], out[2 * k + 1] - q[1]);
      // between the two scales (the map is not a true top view), give or take curvature
      expect(d).toBeGreaterThan(metres * Math.min(su, sv) * 0.9);
      expect(d).toBeLessThan(metres * Math.max(su, sv) * 1.1);
    }
  });

  it('bounds each busbot block around its centre', () => {
    for (const b of [0, 1, 63, 64, 500, BLOCKS - 1]) {
      const bb = blockBounds(b);
      expect(bb.u0).toBeLessThan(blockCenterU(b));
      expect(bb.u1).toBeGreaterThan(blockCenterU(b));
      expect(bb.v0).toBeLessThan(blockCenterV(b));
      expect(bb.v1).toBeGreaterThan(blockCenterV(b));
    }
  });

  it('gives every tile real area on the map, and each pixel the tile under it', () => {
    const pt = pixelTiles(p);
    const seen = new Uint8Array(TILES);
    const uv = [0, 0];
    let ring = 0;
    for (let y = 0; y < MAP_BASE; y++) {
      for (let x = 0; x < MAP_BASE; x++) {
        const t = pt[y * MAP_BASE + x];
        const on = fromMap(p, x + 0.5, y + 0.5, uv);
        expect(t >= 0).toBe(on);
        if (t < 0) continue;
        ring++;
        seen[t] = 1;
        // spot checks: the tile is the one at that point
        if ((x * 31 + y * 17) % 997 === 0) expect(t).toBe(tileAt(uv[0], Math.min(uv[1], V_MAX - 1e-9)));
      }
    }
    let covered = 0;
    for (let t = 0; t < TILES; t++) covered += seen[t];
    expect(covered).toBe(TILES);
    expect(ring).toBeGreaterThan(TILES * 4);
  });

  it('keeps a waypoint reachable: near points on the frosting are near on the map', () => {
    // two points 3 m apart on the glaze are a few pixels apart, never across the sheet
    const a = [0, 0];
    const b = [0, 0];
    const u = 2.5;
    const v = -0.8;
    const du = 3 / (R_MAJOR + R_TUBE * Math.sin(v));
    expect(surfDist(u, v, u + du, v)).toBeCloseTo(3, 1);
    toMap(p, u, v, a);
    toMap(p, u + du, v, b);
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    expect(d).toBeGreaterThan(1);
    expect(d).toBeLessThan(12);
  });
});

describe('map keys', () => {
  it('zooms by the character typed, so + and − work wherever the layout puts them', () => {
    // US: the = key, with or without Shift, and -
    expect(zoomKey('=', 'Equal')).toBe(2);
    expect(zoomKey('+', 'Equal')).toBe(2);
    expect(zoomKey('-', 'Minus')).toBe(0.5);
    // Turkish Q: the key in the US = position types -, and + is Shift+4
    expect(zoomKey('-', 'Equal')).toBe(0.5);
    expect(zoomKey('+', 'Digit4')).toBe(2);
    // German: + and - have keys of their own; the keys in the US positions type other things
    expect(zoomKey('+', 'BracketRight')).toBe(2);
    expect(zoomKey('-', 'Slash')).toBe(0.5);
    expect(zoomKey('Dead', 'Equal')).toBe(0);
    expect(zoomKey('ß', 'Minus')).toBe(0);
    // the number pad on any layout; other keys do nothing
    expect(zoomKey('+', 'NumpadAdd')).toBe(2);
    expect(zoomKey('-', 'NumpadSubtract')).toBe(0.5);
    expect(zoomKey('r', 'KeyR')).toBe(0);
  });
});
