// Walking on the donut. Movement is two-dimensional on the parametric surface:
// the heading is measured against the local u and v directions, so "straight
// ahead" follows the grid, lanes stay parallel, and a full loop around the ring
// or the tube returns the player exactly to where they started.

import { PASS_PROPS } from '../content/pass.ts';
import { TOOL_TUNING } from '../content/tools.ts';
import { PI, TAU, dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, V_MAX, ringAt } from './geom.ts';
import { BTN_HOP, BTN_SPRINT, DT, type InputFrame, type Sim } from './state.ts';

/** Set false only by the loop-closure test, which walks all the way around the tube. */
export const movementOptions = { edgeStop: true };

const PROP_RADIUS = 0.42;

export function movePlayer(sim: Sim, inp: InputFrame): void {
  const s = sim.s;
  const p = s.p;
  const d = sim.d;
  let mf = inp.mf;
  let ms = inp.ms;
  if (mf !== mf) mf = 0;
  if (ms !== ms) ms = 0;
  let mag = Math.sqrt(mf * mf + ms * ms);
  if (mag > 1) {
    mf /= mag;
    ms /= mag;
    mag = 1;
  }
  p.yaw = wrapPi(inp.yaw);
  p.aimYaw = wrapPi(inp.aimYaw);
  p.aimPitch = inp.aimPitch;

  const sprint = (inp.buttons & BTN_SPRINT) !== 0 && mf > 0.1;
  const speed = d.walkSpeed * (sprint ? d.sprintMult : 1);
  const cy = dcos(p.yaw);
  const sy = dsin(p.yaw);
  // forward = (cy, sy); right = (sy, -cy) in (east, south) coordinates
  const wantE = (mf * cy + ms * sy) * speed;
  const wantS = (mf * sy - ms * cy) * speed;
  const maxDv = TOOL_TUNING.walkAccel * DT;
  let dve = wantE - p.ve;
  let dvs = wantS - p.vs;
  const dn = Math.sqrt(dve * dve + dvs * dvs);
  if (dn > maxDv) {
    dve *= maxDv / dn;
    dvs *= maxDv / dn;
  }
  p.ve += dve;
  p.vs += dvs;
  if (mag === 0 && p.ve * p.ve + p.vs * p.vs < 1e-6) {
    p.ve = 0;
    p.vs = 0;
  }

  if (p.ve !== 0 || p.vs !== 0) {
    const ring = ringAt(p.v);
    let u = p.u + (p.ve * DT) / ring;
    let v = p.v + (p.vs * DT) / R_TUBE;
    if (movementOptions.edgeStop) {
      const lim = V_MAX - TOOL_TUNING.edgeMargin / R_TUBE;
      if (v > lim) {
        v = lim;
        if (p.vs > 0) {
          if (p.vs > 1) sim.ev.push({ t: 'edge' });
          p.vs = 0;
        }
      } else if (v < -lim) {
        v = -lim;
        if (p.vs < 0) {
          if (p.vs < -1) sim.ev.push({ t: 'edge' });
          p.vs = 0;
        }
      }
    } else {
      // free travel around the tube, used by the loop-closure test only
      if (v > PI) v -= TAU;
      else if (v < -PI) v += TAU;
    }
    u = wrapTau(u);
    // The furniture of the Pass is solid: slide around it.
    const px = wrapPi(u) * R_MAJOR;
    const py = v * R_TUBE;
    if (px * px + py * py < 16) {
      let x = px;
      let y = py;
      for (let i = 0; i < PASS_PROPS.length; i++) {
        const pr = PASS_PROPS[i];
        const ox = x - pr.x;
        const oy = y - pr.y;
        const o2 = ox * ox + oy * oy;
        if (o2 < PROP_RADIUS * PROP_RADIUS && o2 > 1e-9) {
          const o = Math.sqrt(o2);
          x = pr.x + (ox / o) * PROP_RADIUS;
          y = pr.y + (oy / o) * PROP_RADIUS;
        }
      }
      if (x !== px || y !== py) {
        u = wrapTau(x / R_MAJOR);
        v = y / R_TUBE;
      }
    }
    p.dist += Math.sqrt(p.ve * p.ve + p.vs * p.vs) * DT;
    p.u = u;
    p.v = v;
  }

  // The hop: it exists only because it feels good.
  if (p.hop > 0 || p.hopVel > 0) {
    p.hop += p.hopVel * DT;
    p.hopVel -= TOOL_TUNING.gravity * DT;
    if (p.hop <= 0) {
      p.hop = 0;
      p.hopVel = 0;
      sim.ev.push({ t: 'land' });
    }
  } else if ((inp.buttons & BTN_HOP) !== 0 && (p.prevButtons & BTN_HOP) === 0) {
    p.hopVel = TOOL_TUNING.hopSpeed;
    p.hop = 1e-4;
    sim.ev.push({ t: 'hop' });
  }
}
