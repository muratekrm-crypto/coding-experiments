// Headless flight tests (agent P): takeoff, climb, cruise, 30° turn, approach + landing, stall for each aircraft.
//   node tools/P/test-flight.mjs [c172p|a320|f16 ...] [--only takeoff,landing] [--json out.json]
// Flat world at 3 m elevation, 3 km x 60 m runway, standard atmosphere, no wind (unless --wind kt).
import fs from 'node:fs';
import { makeWorld, makeAircraft, runwaySpawn, airSpawn, runwayCoords, TestPilot, KT, FT, clamp, fmt } from './harness.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ids = args.filter((a) => !a.startsWith('--') && !['takeoff', 'climb', 'cruise', 'turn', 'landing', 'stall', 'supersonic'].includes(a) && !(args[args.indexOf(a) - 1] || '').startsWith('--'));
const only = (opt('only', '') || '').split(',').filter(Boolean);
const want = (t) => !only.length || only.includes(t);
const FPMs = 0.00508;
const results = {};

// Per-aircraft test parameters (knots, degrees)
const P = {
  c172p: { toFlaps: 1 / 3, vr: 55, rotPitch: 8, climbKt: 74, climbFlaps: 0, cruiseAltFt: 5000, cruiseThrottle: 0.78, cruiseKt: 105,
    turnKt: 100, appKt: 65, appFlaps: 1, flareFt: 12, tdPitch: 5, stallAltFt: 5000, gearUpFt: null, maxClimbPitch: 12, climbSpeedGain: 0.6 },
  a320: { toFlaps: 0.2, vr: 145, rotPitch: 12.5, climbKt: 250, climbFlaps: 0, cruiseAltFt: 10000, cruiseThrottle: 0.75, cruiseKt: 250,
    turnKt: 250, appKt: 137, appFlaps: 1, flareFt: 40, tdPitch: 5, stallAltFt: 10000, gearUpFt: 50, maxClimbPitch: 18, climbSpeedGain: 0.25 },
  f16: { toFlaps: 0, vr: 150, rotPitch: 11, climbKt: 350, climbFlaps: 0, cruiseAltFt: 20000, cruiseThrottle: 0.7, cruiseKt: 420,
    turnKt: 350, appKt: 155, appFlaps: 0, flareFt: 25, tdPitch: 10, stallAltFt: 15000, gearUpFt: 50, maxClimbPitch: 25, climbSpeedGain: 0.2 },
};

function steerCentreline(fm, world, pilot) {
  const s = fm.state, rc = runwayCoords(world, fm.pose.position);
  const hdgErr = ((world.runway.hdg - s.heading + 540) % 360) - 180;
  const yaw = clamp(hdgErr * 0.15 - rc.across * 0.05 - fm.fdm.getH(fm.h.r) * 57.3 * 0.1, -1, 1);
  fm.cmd.yaw = yaw; fm.cmd.steer = s.gs / KT < 40 ? yaw : yaw * 0.3;
  pilot.bankTo(0, 1 / 120);
}

async function takeoff(id) {
  const p = P[id], world = makeWorld({ elev: 3, hdg: 0, length: 3000 });
  const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
  fm.spawn(runwaySpawn(world, { flaps: p.toFlaps }));
  const x0 = runwayCoords(world, fm.pose.position).along;
  fm.cmd.parkingBrake = false;
  for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = 1;
  const r = { aircraft: id };
  let t = 0, rotating = false, airborne = false, climb = null;
  for (let k = 0; k < 120 * 240 && !fm.crash; k++) {
    const kias = s.ias / KT, agl = s.altitudeAGL / FT;
    if (!rotating && kias >= p.vr) { rotating = true; r.vrTime = t; r.vrDist = runwayCoords(world, fm.pose.position).along - x0; }
    if (!airborne) {
      steerCentreline(fm, world, pilot);
      if (rotating) {
        if (fm.cfg.fbw) fm.cmd.pitch = s.pitch < p.rotPitch - 1 ? clamp(0.3 + (3 - pilot.q()) * 0.15, 0, 0.9) : clamp((p.rotPitch - s.pitch) * 0.1, -0.3, 0.3);
        else pilot.pitchTo(Math.min(p.rotPitch, s.pitch + 3 * 1.5), 1 / 120, { kp: 0.08, kd: 0.08 });
      } else fm.cmd.pitch = 0;
      if (rotating && !s.onGround && agl > 1) {
        airborne = true; r.liftoffTime = t; r.liftoffKt = kias; r.liftoffDist = runwayCoords(world, fm.pose.position).along - x0; r.liftoffPitch = s.pitch;
      }
    } else {
      fm.cmd.yaw = clamp(s.beta * 0.05, -1, 1); fm.cmd.steer = 0;
      pilot.bankTo(0, 1 / 120);
      // pitch for climb speed
      const tgt = clamp(p.rotPitch + (kias - p.climbKt) * p.climbSpeedGain, 2, p.maxClimbPitch);
      pilot.pitchTo(tgt, 1 / 120);
      if (p.gearUpFt && agl > p.gearUpFt && fm.cmd.gear > 0.5 && s.verticalSpeed > 1) { fm.cmd.gear = 0; r.gearUpAt = t; }
      if (agl > 400 && fm.cmd.flaps !== p.climbFlaps) fm.cmd.flaps = p.climbFlaps;
      if (!climb && agl > 1000) climb = { t, alt: s.altitudeMSL };
      if (climb && agl > 2000 && !r.climbFpm) { r.climbFpm = (s.altitudeMSL - climb.alt) / (t - climb.t) / FPMs; r.climbKt = kias; r.climbPitch = s.pitch; break; }
      if (id === 'a320' && agl > 1000 && fm.cmd.throttle[0] > 0.7) for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = 0.625;   // CL detent
    }
    fm.step(); t += 1 / 120;
  }
  r.crash = fm.crash?.reason || null;
  r.maxAlt = s.altitudeMSL / FT;
  fm.dispose();
  return r;
}

async function cruise(id) {
  const p = P[id], world = makeWorld();
  const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
  fm.spawn(airSpawn({ altFt: p.cruiseAltFt, hdg: 90, kt: p.cruiseKt, throttle: p.cruiseThrottle }));
  const trim = { throttle: fm.cmd.throttle[0], ok: fm.trimmed };
  const out = { trimThrottle: trim.throttle, trimmed: trim.ok };
  // full-throttle level acceleration (hold altitude)
  const fullPower = id !== 'a320';          // A320 normal law has high-speed protection: measure N1 in level flight instead
  if (fullPower) for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = id === 'f16' ? fm.cfg.abDetent : 1;
  const alt0 = s.altitudeMSL;
  let t = 0;
  for (let k = 0; k < 120 * (fullPower ? 300 : 60) && !fm.crash; k++) {
    pilot.altTo(alt0, 1 / 120);
    pilot.bankTo(0, 1 / 120); pilot.coordinate();
    if (!fullPower) { const th = clamp(fm.cmd.throttle[0] + (p.cruiseKt - s.ias / KT) * 0.0005, 0, 1); for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = th; }
    fm.step(); t += 1 / 120;
  }
  out.maxLevelKtas = s.tas / KT; out.maxLevelKias = s.ias / KT; out.mach = s.mach; out.altFt = s.altitudeMSL / FT;
  out.rpm = s.rpm[0]; out.n1 = s.n1[0];
  out.crash = fm.crash?.reason || null;
  fm.dispose();
  return out;
}

async function turn(id) {
  const p = P[id], world = makeWorld();
  const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
  fm.spawn(airSpawn({ altFt: 5000, hdg: 0, kt: p.turnKt, throttle: 0.7 }));
  const alt0 = s.altitudeMSL, spd0 = s.ias;
  let t = 0, gMax = 0, hdgPrev = s.heading, turned = 0, gSum = 0, gN = 0, altMin = alt0, altMax = alt0;
  for (let k = 0; k < 120 * 70 && !fm.crash; k++) {
    pilot.bankTo(30, 1 / 120);
    pilot.altTo(alt0, 1 / 120);
    // hold speed with throttle
    const th = clamp(fm.cmd.throttle[0] + (spd0 - s.ias) * 0.002, 0, 1); for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = th;
    pilot.coordinate();
    fm.step(); t += 1 / 120;
    const d = ((s.heading - hdgPrev + 540) % 360) - 180; hdgPrev = s.heading;
    if (t > 10) { turned += d; gSum += s.gLoad; gN++; gMax = Math.max(gMax, s.gLoad); altMin = Math.min(altMin, s.altitudeMSL); altMax = Math.max(altMax, s.altitudeMSL); }
  }
  const out = { bank: s.roll, turnRateDegS: turned / (t - 10), gAvg: gSum / gN, gMax, altDevFt: (altMax - altMin) / FT, iasKt: s.ias / KT,
    theoryRate: (9.80665 * Math.tan(30 * Math.PI / 180) / s.tas) * 180 / Math.PI, crash: fm.crash?.reason || null };
  fm.dispose();
  return out;
}

async function landing(id) {
  const p = P[id], world = makeWorld({ elev: 3, hdg: 0, length: 3000 });
  const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
  // 3 NM final, 3° path aimed 300 m past the threshold
  const dist = 3 * 1852, aim = 300, gs = 3 * Math.PI / 180;
  const alt = 3 + Math.tan(gs) * (dist + aim);
  const sp = airSpawn({ z: dist, x: 0, altFt: alt / FT, hdg: 0, kt: p.appKt, flaps: p.appFlaps ? fm.cfg.flaps[fm.cfg.flaps.length - 1] : 0, gear: 1, throttle: 0.5 });
  sp.config.flaps = fm.cfg.flaps[fm.cfg.flaps.length - 1];
  fm.spawn(sp);
  const out = { trimmed: fm.trimmed, appThrottle: fm.cmd.throttle[0] };
  let t = 0, flare = false, td = null, stopped = false;
  let thr = fm.cmd.throttle[0];
  for (let k = 0; k < 120 * 300 && !fm.crash; k++) {
    const rc = runwayCoords(world, fm.pose.position);          // along: + = past threshold (runway direction north = -z)
    const agl = s.altitudeAGL / FT, kias = s.ias / KT;
    if (!td) {
      const pathAlt = 3 + Math.tan(gs) * (aim - rc.along);        // desired altitude (m)
      const e = pathAlt - s.altitudeMSL;
      const vsTgt = -Math.tan(gs) * s.gs + clamp(e * 0.15, -3, 3);
      if (!flare && agl < p.flareFt) { flare = true; out.flareKt = kias; }
      if (!flare) {
        pilot.vsTo(vsTgt, 1 / 120);
        thr = clamp(thr + (p.appKt - kias) * 0.004 * (1 / 120) * 30, 0.02, 1);
      } else {
        thr = Math.max(0, thr - 0.5 / 120);
        const tgtVs = -Math.max(0.5, agl * 0.08) * 0.3048 * 3;
        if (fm.cfg.fbw) fm.cmd.pitch = clamp((tgtVs - s.verticalSpeed) * 0.09 + (p.tdPitch - s.pitch) * 0.02 - pilot.q() * 0.02, -0.3, 0.8);
        else pilot.pitchTo(clamp(s.pitch + (tgtVs - s.verticalSpeed) * 1.5, -2, p.tdPitch + 3), 1 / 120, { kp: 0.08, kd: 0.05, ki: 0.02 });
      }
      for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = thr;
      // lateral: track the centreline
      const hdgTgt = clamp(-rc.across * 0.05, -10, 10);
      pilot.headingTo(((hdgTgt % 360) + 360) % 360, 1 / 120, 15);
      pilot.coordinate();
    } else {
      for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = 0;
      fm.cmd.pitch = s.gs > 20 ? 0 : 0; pilot.bankTo(0, 1 / 120);
      steerCentreline(fm, world, pilot);
      if (t - td.t > 1) { fm.cmd.brakeL = fm.cmd.brakeR = 0.8; fm.cmd.speedbrake = 1; fm.cmd.spoilers = 1; }
      if (s.gs < 0.5) { stopped = true; out.rollDist = rc.along - td.along; out.rollTime = t - td.t; break; }
    }
    if (process.env.DBG && k % 600 === 0) console.log('app t', t.toFixed(0), 'along', rc.along.toFixed(0), 'alt', s.altitudeMSL.toFixed(1), 'agl', (s.altitudeAGL / FT).toFixed(0), 'vs', s.verticalSpeed.toFixed(2), 'ias', (s.ias / KT).toFixed(1), 'pitch', s.pitch.toFixed(1), 'cmd', fm.cmd.pitch.toFixed(2), 'thr', fm.cmd.throttle[0].toFixed(2), 'flare', flare);
    fm.step(); t += 1 / 120;
    for (const e of fm.events) if (e.type === 'touchdown' && !td) { td = { t, along: runwayCoords(world, fm.pose.position).along }; out.tdSinkFpm = e.sink / FPMs; out.tdKt = e.ias / KT; out.tdPitch = e.pitch; out.tdAlong = td.along; }
    fm.events.length = 0;
  }
  out.stopped = stopped; out.crash = fm.crash?.reason || null;
  fm.dispose();
  return out;
}

async function stall(id) {
  const p = P[id], world = makeWorld();
  const out = {};
  for (const flapsFull of [false, true]) {
    const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
    const flaps = flapsFull ? fm.cfg.flaps[fm.cfg.flaps.length - 1] : 0;
    fm.spawn(airSpawn({ altFt: p.stallAltFt, hdg: 0, kt: p.appKt * 1.25, flaps, gear: flapsFull ? 1 : 0, throttle: 0.3 }));
    for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = 0;
    const alt0 = s.altitudeMSL;
    let t = 0, warnKt = null, stallKt = null, minKt = 999, maxAlpha = 0, stallAlpha = null;
    for (let k = 0; k < 120 * 120 && !fm.crash; k++) {
      // hold altitude -> speed bleeds ~1 kt/s
      pilot.altTo(alt0, 1 / 120, 4);
      pilot.bankTo(0, 1 / 120); pilot.coordinate();
      fm.step(); t += 1 / 120;
      const kias = s.ias / KT;
      if (s.stallWarning && warnKt === null) warnKt = kias;
      maxAlpha = Math.max(maxAlpha, s.alpha);
      minKt = Math.min(minKt, kias);
      // stall: cannot hold altitude any more (sink > 800 fpm) or nose drops with full back stick
      if (stallKt === null && (s.verticalSpeed < -800 * FPMs || (fm.cmd.pitch > 0.95 && s.verticalSpeed < -300 * FPMs))) { stallKt = kias; stallAlpha = s.alpha; }
      if (stallKt !== null && t > 5) { if (s.verticalSpeed < -2500 * FPMs || t > 110) break; }
    }
    out[flapsFull ? 'landing' : 'clean'] = { warnKt, stallKt, minKt, maxAlpha, stallAlpha, crash: fm.crash?.reason || null };
    fm.dispose();
  }
  return out;
}

async function supersonic(id) {
  if (id !== 'f16') return null;
  const world = makeWorld();
  const fm = await makeAircraft(id, world), pilot = new TestPilot(fm), s = fm.state;
  fm.spawn(airSpawn({ altFt: 30000, hdg: 90, kt: 350, throttle: 0.8 }));
  for (let i = 0; i < fm.cfg.engines; i++) fm.cmd.throttle[i] = 1;
  const alt0 = s.altitudeMSL;
  let t = 0, t1 = null;
  for (let k = 0; k < 120 * 400 && !fm.crash; k++) {
    const e = alt0 - s.altitudeMSL;
    pilot.pitchTo(s.pitch + clamp(e * 0.02 - s.verticalSpeed * 0.3, -2, 2), 1 / 120, { kp: 0.05, kd: 0.06, ki: 0.03 });
    pilot.bankTo(0, 1 / 120);
    fm.step(); t += 1 / 120;
    if (s.mach >= 1 && t1 === null) t1 = t;
    if (t1 !== null && t > t1 + 60) break;
  }
  const out = { machMax: s.mach, timeToMach1: t1, altFt: s.altitudeMSL / FT, afterburner: s.afterburner, crash: fm.crash?.reason || null };
  fm.dispose();
  return out;
}

const list = ids.length ? ids : ['c172p', 'a320', 'f16'];
for (const id of list) {
  const r = results[id] = {};
  const T = (name, fn) => want(name) ? fn(id).then((v) => { r[name] = v; console.log(id, name, JSON.stringify(v, (k, x) => (typeof x === 'number' ? Number(x.toFixed(2)) : x))); }) : null;
  await T('takeoff', takeoff);
  await T('cruise', cruise);
  await T('turn', turn);
  await T('landing', landing);
  await T('stall', stall);
  if (id === 'f16') await T('supersonic', supersonic);
}
const jsonOut = opt('json');
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1));
