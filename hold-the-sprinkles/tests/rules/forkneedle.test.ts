// The dowsing fork's needle (src/sim/fork.ts; docs/SPEC.md, "Finds": the fork's
// upgrades add a direction): it points where the find lies as seen from the
// player. Checked as the compass strip is (compassdata.test.ts), against the
// picture itself: a camera placed as the renderer places it, the find's point
// on the glaze projected into its view by three.js, at every heading that puts
// the find in front of the eye, for finds 10 m to 140 m away (the fork feels
// 25 m to 50 m with its upgrades, and up to three times that while it finds
// nothing), along the ring, round the outside of the tube and over its top. The
// bearings taken on the frosting unrolled, as the needle took them before, are
// checked against the same picture, to show what the test tells apart.

import { describe, expect, it } from 'vitest';
import { FINDS } from '../../src/content/finds.ts';
import { FORK_TUNING } from '../../src/content/tools.ts';
import { R_TUBE, ringAt, surfDist } from '../../src/sim/geom.ts';
import { BTN_FORK, MARK_PINNED, findU, findV, forkRange, type Sim } from '../../src/sim/index.ts';
import { camera, drawnAt, unrolled } from './camera.ts';
import { newSim, own, run } from './helpers.ts';

const DEG = Math.PI / 180;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Every zone certified and the fork fully upgraded (50 m), its range widened as far as it goes. */
function dowser(find: number): Sim {
  const sim = newSim();
  own(sim, { 'paper.cert': 9, 'fork.unlock': 1, 'fork.range': 3, 'fork.needle': 1, 'fork.readout': 1 });
  sim.s.forkDry = Math.ceil((FORK_TUNING.widenMax - 1) / FORK_TUNING.widenStep) * FORK_TUNING.widenEvery * 60;
  // only `find` can be felt
  for (let k = 0; k < FINDS.length; k++) if (k !== find) sim.s.findMark[k] = MARK_PINNED;
  return sim;
}

interface Case {
  name: string;
  /** The find pointed at (FINDS order; on the house seed). */
  find: number;
  /** Where it lies from the player on the frosting unrolled: metres east (+u) and south (+v). */
  east: number;
  south: number;
  /** How far off the unrolled bearing is at its worst heading, at least, in degrees. */
  unrolledOff: number;
}

const CASES: Case[] = [
  // find 4 lies a third of a radian from the top of the tube toward the hole, where the ring bends most on
  // the ground: there the unrolled bearing along it is off by about 0.18 degrees a metre
  { name: '10 m', find: 4, east: -8, south: 6, unrolledOff: 1 },
  { name: '25 m along the ring', find: 4, east: -25, south: 0, unrolledOff: 4 },
  { name: '50 m along the ring', find: 4, east: 50, south: 0, unrolledOff: 8.5 },
  // on the outside of the tube, where the glaze falls away from the eye
  { name: '40 m on the outside', find: 9, east: 30, south: 26.5, unrolledOff: 3.5 },
  // near the hole, where the ring is tightest, as far as the widened fork feels
  { name: '140 m along the ring inside', find: 13, east: -140, south: 0, unrolledOff: 10 },
  // from inside the tube to a find on its outside, over the top
  { name: '140 m over the top', find: 9, east: 41, south: 134, unrolledOff: 30 },
];

describe("the fork's needle", () => {
  for (const c of CASES) {
    it(`points where the find is drawn in the view, to within a degree, and turns with the view: ${c.name}`, () => {
      const sim = dowser(c.find);
      const tu = findU(sim, c.find);
      const tv = findV(sim, c.find);
      const p = sim.s.p;
      p.v = tv - c.south / R_TUBE;
      p.u = tu - c.east / ringAt(0.5 * (p.v + tv));
      p.ve = 0;
      p.vs = 0;
      const walk = Math.hypot(c.east, c.south);
      expect(Math.abs(surfDist(p.u, p.v, tu, tv) - walk)).toBeLessThan(0.5);
      expect(forkRange(sim)).toBeGreaterThan(walk);
      let checked = 0;
      let worst = 0;
      let worstUnrolled = 0;
      let turn: number | null = null;
      for (let k = 0; k < 72; k++) {
        run(sim, 1, { yaw: -Math.PI + (k / 72) * 2 * Math.PI, buttons: BTN_FORK });
        const f = sim.fork;
        expect(f.target, `heading ${k}`).toBe(c.find);
        expect([f.u, f.v]).toEqual([tu, tv]);
        // the needle turns exactly as the view does, the other way, also with the find behind
        const back = wrap(f.bearing - p.yaw);
        turn ??= back;
        expect(Math.abs(wrap(back - turn)), `heading ${k}`).toBeLessThan(1e-9);
        // and in front, it points where the find is drawn (positive to the right, both)
        const drawn = drawnAt(camera(p.u, p.v, p.yaw), tu, tv);
        if (drawn === null || Math.abs(drawn) > 80 * DEG) continue;
        checked++;
        worst = Math.max(worst, Math.abs(wrap(f.bearing - drawn)));
        worstUnrolled = Math.max(worstUnrolled, Math.abs(wrap(-unrolled(p.u, p.v, p.yaw, tu, tv) - drawn)));
      }
      expect(checked).toBeGreaterThanOrEqual(30);
      expect(worst).toBeLessThan(DEG);
      expect(worstUnrolled).toBeGreaterThan(c.unrolledOff * DEG);
    });
  }
});
