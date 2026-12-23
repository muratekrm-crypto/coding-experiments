// The compass strip's bearings (src/ui/compassdata.ts; docs/SPEC.md, "Heads-up
// display"): each mark sits where its target lies as seen from the player.
// Checked against the picture itself: a camera placed as the renderer places it
// (render/renderer.ts, placeCamera, looking level), the target's point on the
// glaze projected into its view by three.js, near, at 20 m, at 80 m and across
// the hole, at every heading that puts the target on the strip. The bearings
// taken on the frosting unrolled, as the compass took them before (D144), are
// checked against the same picture, to show what the test tells apart.

import { describe, expect, it } from 'vitest';
import { SPAWN } from '../../src/content/pass.ts';
import { EYE_HEIGHT, R_MAJOR, R_TUBE, aimAngles, ringAt, surfDist } from '../../src/sim/geom.ts';
import { COMPASS_HALF, compassAngle, compassX } from '../../src/ui/compassdata.ts';
import { camera, drawnAt, unrolled } from './camera.ts';

const DEG = Math.PI / 180;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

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

  it('is where one would turn to look at it, from wherever the player stands now', () => {
    const aim = [0, 0];
    // every mark from one place, then the next place: the eye is worked out once for each, and never kept past a step
    for (let round = 0; round < 2; round++) {
      for (const { at: [pu, pv] } of CASES) {
        for (const { to: [tu, tv] } of CASES) {
          aimAngles(pu, pv, EYE_HEIGHT, tu, tv, aim);
          expect(compassAngle(pu, pv, 0.4, tu, tv)).toBeCloseTo(wrap(aim[0] - 0.4), 12);
        }
      }
    }
  });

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
