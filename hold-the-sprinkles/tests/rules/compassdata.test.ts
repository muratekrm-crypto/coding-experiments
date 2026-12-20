// The compass strip's bearings (src/ui/compassdata.ts; docs/SPEC.md, "Heads-up
// display"): each mark sits where its target lies as seen from the player.
// Checked against the picture itself: a camera placed as the renderer places it
// (render/renderer.ts, placeCamera, looking level), the target's point on the
// glaze projected into its view by three.js, near, at 20 m, at 80 m and across
// the hole, at every heading that puts the target on the strip. The bearings
// taken on the frosting unrolled, as the compass took them before (D144), are
// checked against the same picture, to show what the test tells apart.

import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SPAWN } from '../../src/content/pass.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, ringAt, surfDist, surfaceFrame, surfacePoint } from '../../src/sim/geom.ts';
import { COMPASS_HALF, compassAngle, compassX } from '../../src/ui/compassdata.ts';

const DEG = Math.PI / 180;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The view of a player standing at (u, v) and looking along `yaw`, level, as the renderer places its camera:
 * the eye over the feet, forward cos(yaw) Tu + sin(yaw) Tv, right sin(yaw) Tu - cos(yaw) Tv, up the normal.
 */
function camera(u: number, v: number, yaw: number): PerspectiveCamera {
  const f = new Float64Array(9);
  surfaceFrame(u, v, f);
  const e = new Float64Array(3);
  surfacePoint(u, v, EYE_HEIGHT, e);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const w = [cy * f[0] + sy * f[3], cy * f[1] + sy * f[4], cy * f[2] + sy * f[5]];
  const r = [sy * f[0] - cy * f[3], sy * f[1] - cy * f[4], sy * f[2] - cy * f[5]];
  const m = new Matrix4().set(r[0], f[6], -w[0], e[0], r[1], f[7], -w[1], e[1], r[2], f[8], -w[2], e[2], 0, 0, 0, 1);
  const cam = new PerspectiveCamera(80, 1280 / 800, 0.05, 5000);
  cam.matrixAutoUpdate = false;
  cam.matrix.copy(m);
  cam.matrixWorld.copy(m);
  cam.matrixWorldInverse.copy(m).invert();
  return cam;
}

/** Where the glaze at (tu, tv) is drawn across the view: the angle from the middle, positive to the right; null behind the eye. */
function drawnAt(cam: PerspectiveCamera, tu: number, tv: number): number | null {
  const p = new Float64Array(3);
  surfacePoint(tu, tv, 0, p);
  const at = new Vector3(p[0], p[1], p[2]);
  if (at.clone().applyMatrix4(cam.matrixWorldInverse).z >= 0) return null;
  const ndc = at.project(cam);
  return Math.atan(ndc.x * Math.tan((cam.fov * DEG) / 2) * cam.aspect);
}

/** The bearing the compass took before: on the frosting unrolled, as the map draws it (D144); positive to the left. */
function unrolled(pu: number, pv: number, yaw: number, tu: number, tv: number): number {
  const dx = wrap(tu - pu) * ringAt(0.5 * (pv + tv));
  const dy = (tv - pv) * R_TUBE;
  return wrap(Math.atan2(dy, dx) - yaw);
}

const PU = SPAWN.x / R_MAJOR;
const PV = SPAWN.y / R_TUBE;

interface Case {
  name: string;
  at: readonly [number, number];
  to: readonly [number, number];
  /** The walk to it on the frosting unrolled, metres, as the label gives it. */
  walk: number;
  /** How far off the unrolled bearing is at its worst heading, at least, in degrees (0: not checked). */
  unrolledOff: number;
}

const CASES: Case[] = [
  // at the Pass, an inlet five metres off to the side
  { name: 'near', at: [PU, PV], to: [PU + 4 / ringAt(PV), PV + 3 / R_TUBE], walk: 5, unrolledOff: 0 },
  // on the outside of the tube, where the glaze falls away from the eye
  { name: '20 m', at: [PU, 0.6], to: [PU + 14 / ringAt(0.6), 0.6 + 14 / R_TUBE], walk: 20, unrolledOff: 1.5 },
  { name: '80 m', at: [PU + 0.3, 0.3], to: [PU + 0.3 + 60 / ringAt(0.6), 0.3 + 53 / R_TUBE], walk: 82, unrolledOff: 10 },
  // on the inside of the tube, where the glaze rises toward the hole
  { name: '80 m inside', at: [PU + 1, -1.2], to: [PU + 1 + 56 / ringAt(-0.8), -1.2 + 57 / R_TUBE], walk: 81, unrolledOff: 10 },
  // from the inside, the far side of the hole: high overhead, 340 m round the ring on foot
  { name: 'across the hole', at: [PU, -1.3], to: [PU + Math.PI - 0.25, -1.05], walk: 340, unrolledOff: 45 },
];

describe('the compass strip', () => {
  for (const c of CASES) {
    it(`puts a mark where its target is drawn in the view, to within a degree: ${c.name}`, () => {
      const [pu, pv] = c.at;
      const [tu, tv] = c.to;
      expect(Math.abs(surfDist(pu, pv, tu, tv) - c.walk)).toBeLessThan(1);
      let checked = 0;
      let worst = 0;
      let worstUnrolled = 0;
      for (let k = 0; k < 72; k++) {
        const yaw = -Math.PI + (k / 72) * 2 * Math.PI;
        const drawn = drawnAt(camera(pu, pv, yaw), tu, tv);
        const angle = compassAngle(pu, pv, yaw, tu, tv);
        // shown on the strip exactly when the view has it within the strip's reach (a degree's grace at the ends)
        if (drawn === null || Math.abs(drawn) > COMPASS_HALF + DEG) expect(Math.abs(angle), `heading ${k}`).toBeGreaterThan(COMPASS_HALF);
        if (drawn === null || Math.abs(drawn) > COMPASS_HALF) continue;
        if (Math.abs(drawn) < COMPASS_HALF - DEG) expect(Math.abs(angle), `heading ${k}`).toBeLessThanOrEqual(COMPASS_HALF);
        checked++;
        // the compass's angle is positive to the left, the view's to the right
        worst = Math.max(worst, Math.abs(wrap(-angle - drawn)));
        worstUnrolled = Math.max(worstUnrolled, Math.abs(wrap(-unrolled(pu, pv, yaw, tu, tv) - drawn)));
        // and the strip is laid out evenly by angle: the middle straight ahead, the ends at the strip's reach
        expect(Math.abs(compassX(angle) - (50 + (drawn / COMPASS_HALF) * 50)), `heading ${k}`).toBeLessThan((DEG / COMPASS_HALF) * 50);
      }
      expect(checked).toBeGreaterThanOrEqual(20);
      expect(worst).toBeLessThan(DEG);
      if (c.unrolledOff > 0) expect(worstUnrolled).toBeGreaterThan(c.unrolledOff * DEG);
    });
  }

  it('turns with the view, and lays the strip out by angle: straight ahead in the middle, the reach at the ends', () => {
    const [tu, tv] = [PU + 30 / ringAt(PV), PV + 10 / R_TUBE];
    const a0 = compassAngle(PU, PV, 0, tu, tv);
    // turning the view by an angle turns every mark by it, the other way
    for (const turn of [-1, -0.25, 0.25, 1]) expect(compassAngle(PU, PV, turn, tu, tv)).toBeCloseTo(wrap(a0 - turn), 12);
    // positive is to the left: a mark to the left of the heading sits left of the middle
    expect(compassX(0)).toBe(50);
    expect(compassX(COMPASS_HALF / 4)).toBeCloseTo(37.5, 9);
    expect(compassX(-COMPASS_HALF / 4)).toBeCloseTo(62.5, 9);
    expect(compassX(COMPASS_HALF)).toBe(0);
    expect(compassX(-COMPASS_HALF)).toBe(100);
  });
});
