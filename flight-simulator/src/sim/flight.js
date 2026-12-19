// Six-degree-of-freedom flight model: lift with a real stall break, induced / parasite / flap / gear / wave drag,
// propeller and jet thrust with density lapse and spool-up, aerodynamic moments built from control power, static
// stability and damping (so roll rate grows with airspeed, turns come from banking the lift vector, and the aircraft
// weathervanes into the relative wind), and a spring-damper undercarriage with tyre friction, brakes and nosewheel
// steering. Body axes follow three.js: forward = -z, up = +y, right = +x.
import * as THREE from 'three';
import { heightAt } from '../world/terrain.js';
import { onPavement } from '../world/airport.js';
import { effective } from './upgrades.js';

const G = 9.81, RHO0 = 1.225;
const V3 = () => new THREE.Vector3();
const tmp = { a: V3(), b: V3(), c: V3(), d: V3(), f: V3(), u: V3(), r: V3(), q: new THREE.Quaternion(), qi: new THREE.Quaternion() };
export const density = h => RHO0 * Math.exp(-Math.max(0, h) / 8500);

export function createFlight(spec, upgrades, gearPoints) {
  const perf = effective(spec.perf, upgrades), b = spec.dims.span, L = spec.dims.L, S = perf.S, AR = b * b / S;
  const CLa = 2 * Math.PI * AR / (AR + 2) * 0.92;
  const CL0 = spec.perf.glider ? 0.35 : (spec.wing.camber || 0) > 0.015 ? 0.28 : spec.wing.camber ? 0.18 : 0.05;
  const m = perf.mass;
  const qref = 0.5 * RHO0 * perf.Vcruise * perf.Vcruise;
  const aStall = (perf.clmax - CL0) / CLa;
  const aBias = Math.max(-0.02, (m * G / (qref * S) - CL0) / CLa);                  // hands-off trim: level at cruise speed
  const pitchK = perf.pitch;
  const K = {
    ail: perf.roll * Math.PI / 180 * 4.2 * perf.ctrlK, rollDamp: 4.2 * perf.dampK,
    alpha: 11 * pitchK * pitchK, pitchDamp: 0.7 * Math.sqrt(11 * pitchK * pitchK) * perf.dampK,
    yawStab: 7 * pitchK * pitchK + 0.8, yawDamp: 1.3 * Math.sqrt(7 * pitchK * pitchK + 0.8) * perf.dampK,
  };
  K.elev = K.alpha * (aStall + 0.14 - aBias) * perf.ctrlK;
  K.rud = K.yawStab * 0.22 * perf.ctrlK;
  const I = V3().set(m * (L * 0.28) ** 2, m * (0.26 * Math.hypot(L, b)) ** 2, m * (b * 0.2) ** 2);    // pitch (x), yaw (y), roll (z)
  // make sure full up-elevator can lift the nose wheel at rotation speed (tail download vs. weight moment about the mains)
  { const mainZ = Math.max(0.2, ...gearPoints.filter(g => g.main).map(g => g.z)), qnR = Math.pow(perf.Vs * 1.12 / perf.Vcruise, 2);
    const need = 3.2 * m * G * mainZ / I.x / qnR, k = Math.max(1, need / K.elev);
    K.elev *= k; K.alpha *= k; K.pitchDamp *= Math.sqrt(k); }
  // engine
  const isJet = !perf.prop;
  // contact points: gear (with springs) and airframe extremities (crash / scrape detection)
  const gear = gearPoints.map(p => ({ ...p, pos: V3().set(p.x, p.y, p.z) }));
  const F = spec.fuse, cgz = spec.cg * F.L;
  const hard = [
    { name: 'nose', pos: V3().set(0, 0, -cgz - 0.2) }, { name: 'tail', pos: V3().set(0, F.H * 0.3, F.L - cgz) },
    { name: 'belly', pos: V3().set(0, -F.H / 2, 0) },
    { name: 'right wingtip', pos: V3().set(b / 2, spec.wing.y0 + (b / 2 - spec.wing.x0) * Math.tan((spec.wing.dihedral || 0) * Math.PI / 180), spec.wing.z0 + (b / 2 - spec.wing.x0) * Math.tan((spec.wing.sweep || 0) * Math.PI / 180) - cgz) },
  ];
  hard.push({ name: 'left wingtip', pos: hard[3].pos.clone().setX(-b / 2) });
  for (const e of spec.engines || []) if (e.type === 'fan' || e.type === 'turboprop') for (const s of [1, -1]) hard.push({ name: 'engine nacelle', pos: V3().set(e.x * s, e.y - (e.R || 0.6) * (e.type === 'fan' ? 1 : 0.35), e.z + 1 - cgz) });
  if (spec.engines && spec.engines[0] && spec.engines[0].type !== 'jet' && spec.engines[0].type !== 'fan') for (const e of spec.engines) for (const s of e.x ? [1, -1] : [0]) hard.push({ name: 'propeller', pos: V3().set(e.x * s, e.y - e.R, (e.z || 0) + (e.propZ || 0) - cgz), prop: true });

  const P = {
    spec, perf, K, AR, CLa, CL0, aStall, aBias, S, m, I, isJet, taildragger: gearPoints.some(g => g.tail),
    pos: V3(), vel: V3(), q: new THREE.Quaternion(), w: V3(),           // w: body rates (x pitch-up, y yaw-left, z roll-left)
    throttle: 0, rpm: 0, flaps: 0, flapsT: 0, gearDown: true, gearT: 0, retractable: spec.gear.legs.some(l => l.retract),
    brake: 0, spoiler: 0, parkBrake: false, ctrl: { pitch: 0, roll: 0, yaw: 0 }, surf: { pitch: 0, roll: 0, yaw: 0 }, steer: 0,
    assist: true, grounded: true, crashed: null, alpha: 0, beta: 0, ias: 0, tas: 0, gs: 0, vs: 0, g: 1, mach: 0, alt: 0, agl: 0,
    stall: false, overspeed: 0, overG: 0, touchdown: null, lastVs: 0, airTime: 0, onRunway: true, belly: false, groundSpeed: 0,
    gear, hard, time: 0,
  };
  return P;
}

/** place on the runway threshold (or in the air), wings level, gear settled */
export function spawn(P, { x, z, heading, alt = 0, speed = 0 }) {
  const hd = heading * Math.PI / 180;
  P.q.setFromEuler(new THREE.Euler(0, -hd + Math.PI / 2 - Math.PI / 2, 0, 'YXZ'));
  // nose (-z) must point along heading: heading 0 = north (-z), 90 = east (+x)
  P.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -hd);
  P.w.set(0, 0, 0); P.crashed = null; P.touchdown = null; P.overspeed = 0; P.overG = 0; P.belly = false;
  P.throttle = 0; P.rpm = 0; P.brake = 0; P.spoiler = 0;
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(P.q);
  if (alt > 0) {
    P.gearDown = !P.retractable || alt < 400; P.gearT = P.gearDown ? 0 : 1; P.flaps = 0; P.flapsT = 0;
    P.pos.set(x, heightAt(x, z) + alt, z); P.vel.copy(fwd).multiplyScalar(speed); P.grounded = false;
    // trim for level flight at this speed: pitch the nose up to the required angle of attack
    const rho = density(P.pos.y), CL = P.m * G / (0.5 * rho * speed * speed * P.S), a = Math.min(P.aStall * 0.8, (CL - P.CL0) / P.CLa);
    P.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a));
    P.throttle = P.rpm = P.isJet ? 0.72 : 0.75;
  } else {
    P.gearDown = true; P.gearT = 0; P.flaps = 0; P.flapsT = 0; P.vel.set(0, 0, 0); P.grounded = true;
    // taildraggers sit tail-down: pitch so that the main and tail wheels touch together
    const main = P.gear.find(g => g.main), tail = P.gear.find(g => g.tail);
    let pitch = 0; if (main && tail) pitch = Math.atan2(tail.y - main.y, tail.z - main.z);
    P.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
    const low = Math.min(...P.gear.map(g => g.pos.clone().applyQuaternion(P.q).y));
    P.pos.set(x, groundAt(x, z) - low + 0.02, z);
  }
}
export function groundAt(x, z) { return heightAt(x, z) + (onPavement(x, z) ? 0.16 : 0); }

/** control laws: stick / throttle inputs → surface deflections (flight assist = rate / load-factor command with auto-coordination) */
function controlLaw(P, dt) {
  const c = P.ctrl, s = P.surf, K = P.K, qn = Math.max(0.02, P.qd / P.qref);
  const bank = P.bank, fwdPitch = P.pitchAngle;
  if (!P.assist || P.grounded) {
    s.roll += (c.roll - s.roll) * Math.min(1, dt * 12); s.pitch += (c.pitch - s.pitch) * Math.min(1, dt * 12);
    s.yaw += (c.yaw - s.yaw) * Math.min(1, dt * 8);
    if (P.grounded) s.yaw = c.roll * 0.8;       // rudder pedals with the steering input on the ground
    return;
  }
  // roll: commanded roll rate; wings level themselves when released (below 70° of bank)
  const pmax = P.perf.roll * Math.PI / 180 * Math.min(1.1, Math.sqrt(qn));
  let pcmd = c.roll * pmax;
  if (Math.abs(c.roll) < 0.05) pcmd = Math.abs(bank) < 70 * Math.PI / 180 ? -bank * 1.6 : 0;
  pcmd = Math.max(-pmax, Math.min(pmax, pcmd));
  const pNow = -P.w.z;
  s.roll = Math.max(-1, Math.min(1, (pcmd * K.rollDamp * Math.sqrt(qn) + (pcmd - pNow) * 5) / (K.ail * qn + 1e-3)));
  // pitch: commanded load factor. Neutral stick holds the flight path (1 g in level flight, more when banked).
  const gmax = Math.min(P.perf.gMax * 0.85, 1 + (P.perf.gMax - 1) * 0.85), gmin = -Math.min(1.5, P.perf.gMax * 0.3);
  const cosB = Math.max(0.2, Math.cos(bank));
  let ncmd = c.pitch >= 0 ? (Math.cos(P.gamma) / cosB) + c.pitch * (gmax - 1) : (Math.cos(P.gamma) / cosB) * (1 + c.pitch) + c.pitch * -gmin;
  ncmd = Math.max(gmin, Math.min(gmax, ncmd));
  const CLreq = ncmd * P.m * G / Math.max(1, P.qd * P.S);
  let acmd = (CLreq - P.CL0 - P.flapsT * 0.45) / P.CLa;
  acmd = Math.max(-P.aStall * 0.7, Math.min(P.aStall - 0.035, acmd));                 // stall protection
  const eq = (K.alpha * (acmd - P.aBias)) / K.elev;
  s.pitch = Math.max(-1, Math.min(1, eq + (acmd - P.alpha) * 2.2 - P.w.x * 0.25 / Math.sqrt(qn)));
  // yaw: turn coordination (kill sideslip)
  s.yaw = Math.max(-1, Math.min(1, P.beta * 6 + c.yaw));
  void fwdPitch;
}

/** one physics step */
export function stepFlight(P, dt, env) {
  if (P.crashed) return;
  const sp = P.spec, perf = P.perf, K = P.K;
  P.time += dt;
  const qi = tmp.qi.copy(P.q).invert();
  const fwd = tmp.f.set(0, 0, -1).applyQuaternion(P.q), up = tmp.u.set(0, 1, 0).applyQuaternion(P.q), right = tmp.r.set(1, 0, 0).applyQuaternion(P.q);
  // engine
  const target = P.throttle;
  P.rpm += (target - P.rpm) * Math.min(1, dt / (P.rpm < target ? P.spoolTime || 1 : 1.2));
  if (!P.spoolTime) P.spoolTime = (P.isJet ? (perf.afterburner ? 2.5 : 4.5) : 0.6) * perf.spoolK;
  // flaps and gear move at finite speed
  P.flapsT += Math.max(-dt * 0.25, Math.min(dt * 0.25, P.flaps - P.flapsT));
  P.gearT += Math.max(-dt / 5, Math.min(dt / 5, (P.gearDown ? 0 : 1) - P.gearT));
  // air data
  P.alt = P.pos.y; const rho = density(P.alt), sigma = rho / RHO0;
  const vb = tmp.a.copy(P.vel).applyQuaternion(qi);
  const V = vb.length();
  P.tas = V; P.ias = V * Math.sqrt(sigma); P.mach = V / (340.3 - 0.0039 * Math.max(0, P.alt));
  P.alpha = V > 0.5 ? Math.atan2(-vb.y, -vb.z) : 0;
  P.beta = V > 0.5 ? Math.asin(Math.max(-1, Math.min(1, vb.x / V))) : 0;
  P.qd = 0.5 * rho * V * V; P.qref = 0.5 * RHO0 * perf.Vcruise * perf.Vcruise;
  const fh = Math.hypot(fwd.x, fwd.z);
  P.pitchAngle = Math.atan2(fwd.y, fh); P.headingRad = Math.atan2(fwd.x, -fwd.z); P.headingDeg = P.headingRad * 180 / Math.PI;
  P.bank = Math.atan2(-right.y, up.y);
  P.gamma = V > 1 ? Math.asin(Math.max(-1, Math.min(1, P.vel.y / V))) : 0;
  controlLaw(P, dt);
  const s = P.surf;
  // --- aerodynamic coefficients
  const a = P.alpha, fl = P.flapsT;
  const CL0 = P.CL0 + fl * 0.45, CLmax = perf.clmax + fl * 0.65, CLmin = -perf.clmax * 0.75;
  const aS = (CLmax - CL0) / P.CLa, aSn = (CLmin - CL0) / P.CLa;
  let CL;
  if (a > aS) { const over = a - aS; CL = CLmax * Math.max(0.55, 1 - over / 0.3); if (a > 0.6) CL = Math.max(CL * 0.4, 1.15 * Math.sin(2 * a)); }
  else if (a < aSn) { const over = aSn - a; CL = CLmin * Math.max(0.55, 1 - over / 0.3); if (a < -0.6) CL = Math.min(CL * 0.4, 1.15 * Math.sin(2 * a)); }
  else CL = CL0 + P.CLa * a;
  P.stall = a > aS * 0.97 && !P.grounded && V > 5;
  let CD = perf.cd0 + CL * CL / (Math.PI * perf.e * P.AR) + fl * 0.045 + (P.retractable ? (1 - P.gearT) * 0.018 : 0) + P.spoiler * 0.06 + 1.1 * Math.pow(Math.sin(Math.min(Math.abs(a), 1.4)), 2) * (Math.abs(a) > aS ? 1 : 0.15) + P.beta * P.beta * 0.6;
  const Mcrit = perf.afterburner ? 0.92 : 0.8; if (P.mach > Mcrit) CD += 0.25 * Math.pow(P.mach - Mcrit, 2) * 10 + (P.mach > 1 ? 0.012 : 0);
  if (P.spoiler > 0) CL *= 1 - 0.3 * P.spoiler;
  const force = tmp.b.set(0, -perf.mass * G, 0);
  if (V > 0.5) {
    const vhat = tmp.c.copy(P.vel).multiplyScalar(1 / V);
    const liftDir = tmp.d.copy(up).addScaledVector(vhat, -up.dot(vhat)).normalize();
    force.addScaledVector(liftDir, P.qd * P.S * CL);
    force.addScaledVector(vhat, -P.qd * P.S * CD);
    const sideDir = V3().copy(right).addScaledVector(vhat, -right.dot(vhat)).normalize();
    force.addScaledVector(sideDir, -P.qd * P.S * 0.9 * P.beta);
  }
  // --- thrust
  let T;
  if (!P.isJet) { const Pw = perf.power * perf.engines * perf.thrustK * P.rpm * Math.pow(sigma, 0.85); T = Math.min(Pw * 0.021, Pw * 0.8 / Math.max(V, 8)); }
  else {
    const dry = (perf.afterburner ? perf.thrust / 1.5 : perf.thrust) * perf.engines * perf.thrustK;
    const ab = perf.afterburner && P.throttle > 0.95 ? (perf.thrust - perf.thrust / 1.5) * perf.engines * perf.thrustK * Math.min(1, (P.rpm - 0.9) / 0.1) : 0;
    T = (dry * Math.min(1, P.rpm / 0.95) + Math.max(0, ab)) * Math.pow(sigma, 0.8) * (1 - 0.22 * Math.min(P.mach, 1.2));
    P.burner = ab > 0;
  }
  P.thrust = T;
  force.addScaledVector(fwd, T);
  // --- aerodynamic angular accelerations (body axes)
  const qn = P.qd / P.qref, sq = Math.sqrt(Math.max(qn, 0));
  const pR = -P.w.z, qP = P.w.x, rY = -P.w.y;                                     // roll right, pitch up, yaw right
  const stallRoll = P.stall ? Math.sin(P.time * 1.7 + 1.3) * 1.2 * qn : 0;
  const dp = K.ail * s.roll * qn - (K.rollDamp * sq + 0.3) * pR - 1.4 * P.beta * qn + stallRoll;
  const aEff = Math.max(-0.5, Math.min(0.6, a));
  const dq = K.elev * s.pitch * qn - K.alpha * (aEff - P.aBias - fl * 0.02) * qn - (K.pitchDamp * sq + 0.25) * qP;
  const dr = K.rud * s.yaw * qn + K.yawStab * P.beta * qn - (K.yawDamp * sq + 0.25) * rY - 0.04 * K.ail * s.roll * qn;
  const alpha = tmp.a.set(dq, -dr, -dp);            // back to three's body axes
  // --- undercarriage and airframe contacts
  const torque = V3();
  P.grounded = false; P.onRunway = onPavement(P.pos.x, P.pos.z);
  const ww = V3().copy(P.w).applyQuaternion(P.q);   // angular velocity in world
  let wheelLoad = 0;
  const gearOut = P.gearT < 0.05;
  for (const g of P.gear) {
    if (!gearOut && !g.fixedGear && P.retractable) continue;
    const rw = V3().copy(g.pos).applyQuaternion(P.q), pw = V3().copy(P.pos).add(rw);
    const gh = groundAt(pw.x, pw.z), pen = gh - pw.y;
    if (pen <= 0) continue;
    P.grounded = true;
    const vp = V3().copy(P.vel).add(V3().crossVectors(ww, rw));
    if (!P.touchdown && P.airTime > 1.5) P.touchdown = { vs: -vp.y, t: P.time };
    const N = Math.max(0, kSpringOf(P) * Math.min(pen, 0.6) - cDampOf(P) * vp.y);
    wheelLoad += N;
    // wheel frame on the ground: rolling direction (steered for the nose / tail wheel)
    let dir = V3().copy(fwd).setY(0).normalize();
    if (g.steer) { const st = P.steer * (g.tail ? -0.35 : 0.6) * Math.min(1, 12 / Math.max(3, P.groundSpeed)); dir.applyAxisAngle(V3().set(0, 1, 0), -st); }
    const side = V3().crossVectors(dir, V3().set(0, 1, 0)).normalize();
    const surface = P.onRunway ? 1 : 0.75;
    const vl = vp.dot(side), vf = vp.dot(dir);
    const Flat = -Math.max(-0.85 * surface * N, Math.min(0.85 * surface * N, vl * perf.mass * 1.5));
    const roll = (P.onRunway ? 0.015 : 0.06) * N, brk = g.main ? P.brake * (P.taildragger ? 0.3 : 0.55) * perf.brakeK * surface * N : 0;
    const Flon = -Math.sign(vf) * Math.min(Math.abs(vf) * perf.mass * 2, roll + brk);
    const Fc = V3().set(0, N, 0).addScaledVector(side, Flat).addScaledVector(dir, Flon);
    force.add(Fc); torque.add(V3().crossVectors(rw, Fc));
  }
  P.wheelLoad = wheelLoad;
  // airframe parts touching the ground: scrape or crash
  for (const h of P.hard) {
    if (h.prop && P.gearT > 0.5) continue;
    const rw = V3().copy(h.pos).applyQuaternion(P.q), pw = V3().copy(P.pos).add(rw);
    const pen = groundAt(pw.x, pw.z) - pw.y; if (pen <= 0) continue;
    const vp = V3().copy(P.vel).add(V3().crossVectors(ww, rw)), speed = vp.length();
    if (h.name === 'tail' && -vp.y < 2.5 && speed < 90) {                              // tail strike: scrape, don't crash
      if (!P.tailStrike) P.tailStrike = P.time;
      const Fc = V3().set(0, perf.mass * G * Math.min(pen / 0.2, 2), 0).addScaledVector(V3().copy(vp).setY(0), -perf.mass * 0.3);
      force.add(Fc); torque.add(V3().crossVectors(rw, Fc)); continue;
    }
    if (h.name === 'belly' && !gearOut && -vp.y < 3.5 && Math.abs(P.bank) < 0.35) {    // belly landing: slide
      P.belly = true; P.grounded = true;
      const N = perf.mass * G * 1.2 * Math.min(pen / 0.3, 3) - vp.y * perf.mass * 2;
      const Fc = V3().set(0, Math.max(0, N), 0).addScaledVector(V3().copy(vp).setY(0), -perf.mass * 0.6);
      force.add(Fc); torque.add(V3().crossVectors(rw, Fc)); continue;
    }
    if (speed > 6 || pen > 0.8 || h.name === 'nose' || h.name === 'propeller') return crash(P, (h.name === 'propeller' ? 'propeller strike' : h.name + ' hit the ground'));
    const Fc = V3().set(0, perf.mass * G * pen * 8, 0).addScaledVector(vp, -perf.mass * 1.5); force.add(Fc); torque.add(V3().crossVectors(rw, Fc));
  }
  if (P.touchdown && !P.touchdown.checked) {
    P.touchdown.checked = true;
    const limit = perf.mass > 20000 ? 3.2 : perf.afterburner ? 4 : 3.6;
    if (P.touchdown.vs > limit * 1.25) return crash(P, `landing gear collapsed (touchdown at ${P.touchdown.vs.toFixed(1)} m/s)`);
    if (P.gearT > 0.05 && P.retractable) { /* touched down with gear in transit */ }
  }
  // numerical safety: never let a bad value into the state (it would put the aircraft and camera at NaN)
  if (!Number.isFinite(force.x + force.y + force.z + torque.x + torque.y + torque.z + alpha.x + alpha.y + alpha.z)) { force.set(0, -perf.mass * G, 0); torque.set(0, 0, 0); alpha.set(0, 0, 0); }
  // --- integrate linear motion
  const acc = V3().copy(force).multiplyScalar(1 / perf.mass);
  P.vel.addScaledVector(acc, dt);
  P.pos.addScaledVector(P.vel, dt);
  // load factor felt by the pilot (along body up)
  P.g = (acc.dot(up) + G * up.y) / G;
  // --- angular motion: aero accelerations + contact torques through the inertia
  const tb = torque.applyQuaternion(qi);
  alpha.x += tb.x / P.I.x; alpha.y += tb.y / P.I.y; alpha.z += tb.z / P.I.z;
  if (P.grounded) { alpha.z -= P.w.z * 2.5; alpha.x -= P.w.x * 0.8; }          // tyres / gear damp roll and pitch rocking
  P.w.addScaledVector(alpha, dt);
  const wl = P.w.length();
  if (wl > 1e-6) { P.q.multiply(tmp.q.setFromAxisAngle(tmp.c.copy(P.w).multiplyScalar(1 / wl), wl * dt)); P.q.normalize(); }
  if (!Number.isFinite(P.pos.x + P.pos.y + P.pos.z + P.vel.x + P.vel.y + P.vel.z + P.q.x + P.q.y + P.q.z + P.q.w + P.w.x + P.w.y + P.w.z)) {
    if (P._good) { P.pos.copy(P._good.pos); P.vel.copy(P._good.vel); P.q.copy(P._good.q); } P.w.set(0, 0, 0);
  } else { if (!P._good) P._good = { pos: V3(), vel: V3(), q: new THREE.Quaternion() }; P._good.pos.copy(P.pos); P._good.vel.copy(P.vel); P._good.q.copy(P.q); }
  // derived
  P.vs = P.vel.y; P.groundSpeed = Math.hypot(P.vel.x, P.vel.z);
  P.agl = P.pos.y - groundAt(P.pos.x, P.pos.z);
  if (!P.grounded) P.airTime += dt; else if (P.groundSpeed < 30) P.airTime = 0;
  if (P.grounded) P.touchdown = P.touchdown && P.time - P.touchdown.t < 3 ? P.touchdown : null;
  // structural limits
  if (!P.grounded && P.ias > perf.Vne * 1.2) { P.overspeed += dt; if (P.overspeed > 2) return crash(P, 'structural failure: overspeed beyond Vne'); } else P.overspeed = Math.max(0, P.overspeed - dt);
  if (!P.grounded && (P.g > perf.gMax * 1.5 || P.g < -perf.gMax * 0.75)) { P.overG += dt; if (P.overG > 0.25) return crash(P, `structural failure at ${P.g.toFixed(1)} g`); } else P.overG = 0;
  // world obstacles
  if (env && env.hit && env.hit(P)) return crash(P, env.lastHit || 'collision');
}
function kSpringOf(P) { if (!P._k) { const nMain = Math.max(1, P.gear.filter(g => g.main).length); P._k = P.perf.mass * G / (nMain * 0.09) * 1.15; P._c = 2 * 0.6 * Math.sqrt(P._k * P.perf.mass / (nMain + 1)); } return P._k; }
function cDampOf(P) { kSpringOf(P); return P._c; }
function crash(P, why) { P.crashed = why; P.vel.set(0, 0, 0); P.w.set(0, 0, 0); return true; }

/** steady-state performance estimates for the hangar (sea level, ISA) */
export function estimate(spec, upgrades) {
  const perf = effective(spec.perf, upgrades), S = perf.S, AR = spec.dims.span ** 2 / S, m = perf.mass;
  const thrustAt = V => perf.prop ? Math.min(perf.power * perf.engines * perf.thrustK * 0.021, perf.power * perf.engines * perf.thrustK * 0.8 / Math.max(V, 8))
    : perf.thrust * perf.engines * perf.thrustK * (1 - 0.22 * Math.min(V / 340, 1.2));
  const dragAt = V => { const q = 0.5 * RHO0 * V * V, CL = m * G / (q * S); let CD = perf.cd0 + CL * CL / (Math.PI * perf.e * AR); const M = V / 340, Mc = perf.afterburner ? 0.92 : 0.8; if (M > Mc) CD += 0.25 * (M - Mc) ** 2 * 10 + (M > 1 ? 0.012 : 0); return q * S * CD; };
  let vmax = 0, climb = 0; for (let V = 10; V < 700; V += 1) { const T = thrustAt(V), D = dragAt(V); if (T > D) vmax = V; climb = Math.max(climb, (T - D) * V / (m * G)); }
  const vs = Math.sqrt(2 * m * G / (RHO0 * S * perf.clmax));
  return { vmax: Math.min(vmax, perf.Vne), vs, climb, tw: thrustAt(0) / (m * G), roll: perf.roll * perf.ctrlK, gMax: perf.gMax, mass: m, glide: perf.glider ? Math.round(0.5 * Math.sqrt(Math.PI * perf.e * AR / perf.cd0)) : null };
}
