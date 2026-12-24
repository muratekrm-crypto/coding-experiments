// What a look meets on the donut: the zone at the end of a ray from the eye. Used while a colour wave waits for its zone to
// come into sight (sheen.ts, D543), a few rays a frame. No three.js here beyond the shape of a point, so tests ask it directly.

import { R_MAJOR, R_TUBE, V_MAX, tileAt, uvOfPoint } from '../sim/geom.ts';

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Farther than any point of the donut from any other, metres. */
const FAR = 2 * (R_MAJOR + R_TUBE) + 40;
const _uv = new Float64Array(2);

/** The zone of the frosting that a ray from `from` along `dir` (of length 1) meets first; 0 when it meets the dough or nothing. */
export function zoneAhead(from: Point, dir: Point, tileZone: ArrayLike<number>): number {
  let t = 0;
  // step by step by how far off the donut is at the least: never through it, and with few steps where it is far
  for (let i = 0; i < 160 && t < FAR; i++) {
    const x = from.x + dir.x * t;
    const y = from.y + dir.y * t;
    const z = from.z + dir.z * t;
    const d = Math.hypot(Math.hypot(x, z) - R_MAJOR, y) - R_TUBE;
    if (d < 0.02 + t * 0.0005) {
      uvOfPoint(x, y, z, _uv);
      return Math.abs(_uv[1]) < V_MAX ? tileZone[tileAt(_uv[0], _uv[1])] : 0;
    }
    t += d;
  }
  return 0;
}
