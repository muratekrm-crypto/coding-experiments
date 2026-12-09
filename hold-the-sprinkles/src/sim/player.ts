// Walking on the donut. Movement is two-dimensional on the parametric surface:
// the heading is measured against the local u and v directions, so "straight
// ahead" follows the grid, lanes stay parallel, and a full loop around the ring
// or the tube returns the player exactly to where they started.

import { PASS_PROPS, PLAYER_RADIUS } from '../content/pass.ts';
import { TOOL_SCRAPER, TOOL_TUNING } from '../content/tools.ts';
import { PI, TAU, dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, V_MAX, ringAt } from './geom.ts';
import { BTN_HOP, BTN_SPRINT, BTN_USE, DT, type InputFrame, type Sim } from './state.ts';

/** Set false only by the loop-closure test, which walks all the way around the tube. */
export const movementOptions = { edgeStop: true };

// Each prop's capsule axis (across its front), worked out once with the deterministic sine.
const PROP_AXES = PASS_PROPS.map((pr) => [-dsin(pr.facing), dcos(pr.facing)] as const);

/**
 * Push a point (metres from the centre of the Pass) out of every prop's
 * capsule, inflated by the player's radius. Two passes settle corners where
 * two props nearly touch.
 */
export function pushOutOfProps(px: number, py: number): [number, number] {
  let x = px;
  let y = py;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < PASS_PROPS.length; i++) {
      const pr = PASS_PROPS[i];
      const [ax, ay] = PROP_AXES[i];
      // nearest point of the segment to (x, y)
      let k = (x - pr.x) * ax + (y - pr.y) * ay;
      if (k > pr.half) k = pr.half;
      else if (k < -pr.half) k = -pr.half;
      const cx = pr.x + ax * k;
      const cy = pr.y + ay * k;
      const ox = x - cx;
      const oy = y - cy;
      const o2 = ox * ox + oy * oy;
      const r = pr.radius + PLAYER_RADIUS;
      if (o2 < r * r) {
        moved = true;
        if (o2 > 1e-12) {
          const o = Math.sqrt(o2);
          x = cx + (ox / o) * r;
          y = cy + (oy / o) * r;
        } else {
          // dead centre: step out toward the open side of the U
          x = cx;
          y = cy + r;
        }
      }
    }
    if (!moved) break;
  }
  return [x, y];
}

/** True when the player standing at (x, y) would overlap a prop. */
export function insideProps(x: number, y: number): boolean {
  for (let i = 0; i < PASS_PROPS.length; i++) {
    const pr = PASS_PROPS[i];
    const [ax, ay] = PROP_AXES[i];
    let k = (x - pr.x) * ax + (y - pr.y) * ay;
    if (k > pr.half) k = pr.half;
    else if (k < -pr.half) k = -pr.half;
    const ox = x - (pr.x + ax * k);
    const oy = y - (pr.y + ay * k);
    const r = pr.radius + PLAYER_RADIUS - 1e-9;
    if (ox * ox + oy * oy < r * r) return true;
  }
  return false;
}

/**
 * One step of movement near the Pass, in metres around it: slide around the
 * furniture, and where two props leave a gap too narrow for the player, stay
 * where they were. A player who somehow starts inside a prop is let out.
 */
export function resolvePropStep(fromX: number, fromY: number, toX: number, toY: number): [number, number] {
  const [x, y] = pushOutOfProps(toX, toY);
  if (insideProps(x, y) && !insideProps(fromX, fromY)) return [fromX, fromY];
  return [x, y];
}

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
  let speed = d.walkSpeed * (sprint ? d.sprintMult : 1);
  // A loaded scraper blade slows the walk; its levels win the speed back.
  if (p.tool === TOOL_SCRAPER && p.load > 0 && (inp.buttons & BTN_USE) !== 0 && speed > d.pushSpeed) speed = d.pushSpeed;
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

  p.stepE = 0;
  p.stepS = 0;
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
    if (px * px + py * py < 25) {
      const [x, y] = resolvePropStep(wrapPi(p.u) * R_MAJOR, p.v * R_TUBE, px, py);
      if (x !== px || y !== py) {
        u = wrapTau(x / R_MAJOR);
        v = y / R_TUBE;
        // whatever the furniture took away from the step is gone from the velocity too
        const ke = (wrapPi(u - p.u) * ring) / DT;
        const ks = ((v - p.v) * R_TUBE) / DT;
        p.ve = ke * p.ve <= 0 ? 0 : Math.abs(ke) < Math.abs(p.ve) ? ke : p.ve;
        p.vs = ks * p.vs <= 0 ? 0 : Math.abs(ks) < Math.abs(p.vs) ? ks : p.vs;
      }
    }
    // distance actually covered, for the stats and the scraper's blade
    const de = wrapPi(u - p.u) * ring;
    const ds = (v - p.v) * R_TUBE;
    p.dist += Math.sqrt(de * de + ds * ds);
    p.stepE = de;
    p.stepS = ds;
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
