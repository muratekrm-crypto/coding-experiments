// Walking on the glaze: an ordinary-sized person at a brisk 5 m/s, a sprint
// and a small hop that exist because they feel good, and sprinkles that never
// get in the way (brief, "The donut and the world").

import { describe, expect, it } from 'vitest';
import { BTN_HOP, BTN_SPRINT, step, neutralInput } from '../../src/sim/index.ts';
import { DT } from '../../src/sim/state.ts';
import { EYE_HEIGHT, R_TUBE, ringAt } from '../../src/sim/geom.ts';
import { STAT_DEFAULTS } from '../../src/content/stats.ts';
import { TOOL_TUNING } from '../../src/content/tools.ts';
import { wrapPi } from '../../src/sim/dmath.ts';
import { newSim } from './helpers.ts';

/** Put the player well away from the Pass and its furniture, on the crest. */
function awayFromPass(): ReturnType<typeof newSim> {
  const sim = newSim();
  sim.s.p.u = 0.6;
  sim.s.p.v = 0.05;
  return sim;
}

/** Walk for a number of ticks and return the metres covered in the last second. */
function lastSecond(sim: ReturnType<typeof newSim>, ticks: number, buttons = 0): number {
  const inp = { ...neutralInput(0.4), mf: 1, buttons };
  let u0 = 0;
  let v0 = 0;
  for (let i = 0; i < ticks; i++) {
    if (i === ticks - 60) {
      u0 = sim.s.p.u;
      v0 = sim.s.p.v;
    }
    step(sim, inp);
    sim.ev.length = 0;
  }
  const de = wrapPi(sim.s.p.u - u0) * ringAt(0.5 * (sim.s.p.v + v0));
  const ds = (sim.s.p.v - v0) * R_TUBE;
  return Math.sqrt(de * de + ds * ds);
}

describe('movement', () => {
  it('walks at 5 m/s with eyes 1.7 m up, and sprints faster', () => {
    expect(EYE_HEIGHT).toBe(1.7);
    expect(STAT_DEFAULTS.walkSpeed).toBe(5);
    const walked = lastSecond(awayFromPass(), 180);
    expect(walked).toBeGreaterThan(4.95);
    expect(walked).toBeLessThan(5.05);
    const sprinted = lastSecond(awayFromPass(), 180, BTN_SPRINT);
    expect(sprinted).toBeGreaterThan(walked * 1.25);
    expect(sprinted).toBeCloseTo(5 * STAT_DEFAULTS.sprintMult, 1);
  });

  it('is not slowed by sprinkles: the same speed over a full patch and over bare glaze', () => {
    const full = awayFromPass();
    const bare = awayFromPass();
    bare.s.rem.fill(0);
    expect(lastSecond(full, 180)).toBeCloseTo(lastSecond(bare, 180), 9);
  });

  it('hops once per press, rises a little and lands', () => {
    const sim = awayFromPass();
    const hold = { ...neutralInput(0), buttons: BTN_HOP };
    let top = 0;
    let landed = -1;
    let hops = 0;
    for (let i = 0; i < 120; i++) {
      step(sim, hold);
      for (const ev of sim.ev) {
        if (ev.t === 'hop') hops++;
        if (ev.t === 'land' && landed < 0) landed = i;
      }
      sim.ev.length = 0;
      top = Math.max(top, sim.s.p.hop);
    }
    // holding the key does not bounce: one hop per press
    expect(hops).toBe(1);
    const expectedTop = TOOL_TUNING.hopSpeed ** 2 / (2 * TOOL_TUNING.gravity);
    expect(top).toBeGreaterThan(expectedTop * 0.9);
    expect(top).toBeLessThan(expectedTop * 1.1);
    expect(top).toBeLessThan(0.6);
    // about half a second in the air (the fixed-step integration lands a tick or two late)
    const flight = (landed + 1) * DT;
    const ideal = (2 * TOOL_TUNING.hopSpeed) / TOOL_TUNING.gravity;
    expect(flight).toBeGreaterThan(ideal - 0.02);
    expect(flight).toBeLessThan(ideal + 0.07);
    expect(sim.s.p.hop).toBe(0);
  });
});
