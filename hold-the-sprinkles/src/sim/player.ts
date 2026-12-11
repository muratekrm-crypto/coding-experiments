// Walking on the donut. Movement is two-dimensional on the parametric surface:
// the heading is measured against the local u and v directions, so "straight
// ahead" follows the grid, lanes stay parallel, and a full loop around the ring
// or the tube returns the player exactly to where they started.

import { PASS_PROPS, PLAYER_RADIUS } from '../content/pass.ts';
import { TOOL_RIDE, TOOL_SCRAPER, TOOL_TUNING } from '../content/tools.ts';
import { PI, TAU, clamp, dcos, dsin, wrapPi, wrapTau } from './dmath.ts';
import { R_MAJOR, R_TUBE, V_MAX, cellAt, ringAt, tileOfCell } from './geom.ts';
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

/** Within this distance of the centre of the Pass (squared, square metres) the furniture is looked at; every prop stands well inside it. */
const PROPS_NEAR2 = 25;

/** True when a player could not stand at (u, v) because the furniture of the Pass is there. */
export function propAt(u: number, v: number): boolean {
  const x = wrapPi(u) * R_MAJOR;
  const y = v * R_TUBE;
  return x * x + y * y < PROPS_NEAR2 && insideProps(x, y);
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
  const riding = p.tool === TOOL_RIDE;
  if (riding) {
    drive(sim, inp);
  } else {
    walk(sim, mf, ms, mag, inp);
  }
  integrate(sim);
  if (riding) {
    // whatever the edge or the furniture took away is gone from the Glazier's speed too (+ 0:
    // parked, the products can both be -0, see drive)
    p.rideV = p.ve * dcos(p.rideYaw) + p.vs * dsin(p.rideYaw) + 0;
    return;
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

/**
 * The Glazier: forward and back are the throttle, left and right steer. Its
 * heading is its own, so the camera can look anywhere while it drives.
 */
function drive(sim: Sim, inp: InputFrame): void {
  const p = sim.s.p;
  const d = sim.d;
  let mf = inp.mf;
  let ms = inp.ms;
  if (mf !== mf) mf = 0;
  if (ms !== ms) ms = 0;
  mf = clamp(mf, -1, 1);
  ms = clamp(ms, -1, 1);
  // right (ms > 0) turns toward the right-hand side, which is a smaller heading
  p.rideYaw = wrapPi(p.rideYaw - ms * TOOL_TUNING.rideTurnRate * DT);
  const top = d.rideSpeed;
  let want = mf * top;
  const back = -TOOL_TUNING.rideReverse * top;
  if (want < back) want = back;
  const acc = TOOL_TUNING.rideAccel * DT;
  const dv = want - p.rideV;
  p.rideV += dv > acc ? acc : dv < -acc ? -acc : dv;
  // + 0: parked (rideV 0) facing a way whose cosine or sine is negative, the product is -0,
  // which a save writes as 0; the state must not change by being saved and loaded
  p.ve = p.rideV * dcos(p.rideYaw) + 0;
  p.vs = p.rideV * dsin(p.rideYaw) + 0;
}

function walk(sim: Sim, mf: number, ms: number, mag: number, inp: InputFrame): void {
  const p = sim.s.p;
  const d = sim.d;
  const sprint = (inp.buttons & BTN_SPRINT) !== 0 && mf > 0.1;
  let speed = d.walkSpeed * (sprint ? d.sprintMult : 1);
  // On a finished tile the player skates when the perk is held: clean glaze is for skating.
  if (d.glazeSkate !== 1 && sim.s.tileDone[tileOfCell(cellAt(p.u, p.v))] !== 0) speed *= d.glazeSkate;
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
}

/** Move by the velocity for one tick: the frosting edge stops, the furniture of the Pass slides. */
function integrate(sim: Sim): void {
  const p = sim.s.p;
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
    if (px * px + py * py < PROPS_NEAR2) {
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
}
