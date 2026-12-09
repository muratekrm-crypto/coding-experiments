// The Pass furniture is solid: the player can walk up to every prop but never
// into it, and can always walk away again.

import { describe, expect, it } from 'vitest';
import { PASS_PROPS, PLAYER_RADIUS, SPAWN } from '../../src/content/pass.ts';
import { dcos, dsin, wrapPi } from '../../src/sim/dmath.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { insideProps, pushOutOfProps, resolvePropStep } from '../../src/sim/index.ts';
import { newSim, run } from './helpers.ts';

/** Distance from a point to a prop's capsule axis. */
function axisDistance(x: number, y: number, i: number): number {
  const pr = PASS_PROPS[i];
  const ax = -dsin(pr.facing);
  const ay = dcos(pr.facing);
  let k = (x - pr.x) * ax + (y - pr.y) * ay;
  k = Math.max(-pr.half, Math.min(pr.half, k));
  return Math.hypot(x - (pr.x + ax * k), y - (pr.y + ay * k));
}

describe('the Pass furniture', () => {
  it('never lets a step end inside a prop, and stops the player where a gap is too narrow', () => {
    let blocked = 0;
    let checked = 0;
    for (let gx = -4; gx <= 4; gx += 0.04) {
      for (let gy = -4; gy <= 4; gy += 0.04) {
        if (insideProps(gx, gy)) continue;
        for (let a = 0; a < 16; a++) {
          // one tick of sprinting is under 0.15 m
          const tx = gx + Math.cos((a * Math.PI) / 8) * 0.15;
          const ty = gy + Math.sin((a * Math.PI) / 8) * 0.15;
          const [x, y] = resolvePropStep(gx, gy, tx, ty);
          checked++;
          if (x === gx && y === gy) blocked++;
          for (let i = 0; i < PASS_PROPS.length; i++) {
            expect(axisDistance(x, y, i), `(${gx.toFixed(2)}, ${gy.toFixed(2)}) inside ${PASS_PROPS[i].id}`).toBeGreaterThanOrEqual(PASS_PROPS[i].radius + PLAYER_RADIUS - 1e-6);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100_000);
    expect(blocked / checked).toBeLessThan(0.01);
  });

  it('lets a player who starts inside a prop out', () => {
    for (const pr of PASS_PROPS) {
      const [x, y] = resolvePropStep(pr.x, pr.y, pr.x + 0.01, pr.y);
      expect(insideProps(x, y) && pushOutOfProps(x, y)[0] === x, pr.id).toBe(false);
    }
  });

  it('leaves the spawn point free and every prop within reach from outside it', () => {
    const [sx, sy] = pushOutOfProps(SPAWN.x, SPAWN.y);
    expect(sx).toBe(SPAWN.x);
    expect(sy).toBe(SPAWN.y);
    for (const pr of PASS_PROPS) expect(pr.radius + PLAYER_RADIUS, pr.id).toBeLessThan(pr.range);
  });

  it('stops a player who walks straight at each prop, at the prop, and lets them walk away', () => {
    for (let i = 0; i < PASS_PROPS.length; i++) {
      const pr = PASS_PROPS[i];
      const sim = newSim();
      const p = sim.s.p;
      // start 2.6 m in front of the prop, on its open side, and walk at it
      const fx = dcos(pr.facing);
      const fy = dsin(pr.facing);
      p.u = (pr.x + fx * 2.6) / R_MAJOR;
      p.v = (pr.y + fy * 2.6) / R_TUBE;
      const toward = Math.atan2(-fy, -fx);
      run(sim, 90, { mf: 1, yaw: toward });
      const x = wrapPi(p.u) * R_MAJOR;
      const y = p.v * R_TUBE;
      expect(axisDistance(x, y, i), pr.id).toBeGreaterThanOrEqual(pr.radius + PLAYER_RADIUS - 0.02);
      expect(axisDistance(x, y, i), pr.id).toBeLessThan(pr.range);
      run(sim, 60, { mf: 1, yaw: toward + Math.PI });
      expect(axisDistance(wrapPi(p.u) * R_MAJOR, p.v * R_TUBE, i), pr.id).toBeGreaterThan(1.5);
    }
  });
});
