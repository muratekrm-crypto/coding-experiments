// Physics calibration + robustness tests.  node tests/run.mjs physics
// Every test prints the measured numbers it checks (the calibration table in docs/PHYSICS.md comes from here).
import assert from 'node:assert/strict';
import { Track } from '../src/track/Track.js';
import { LAIS } from '../src/data/trackdef.js';
import { ROSTER, BY_ID } from '../src/data/roster.js';
import { CAR } from '../src/data/dims.js';
import { buildSpec, estimate } from '../src/physics/spec.js';
import { Vehicle } from '../src/physics/Vehicle.js';
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { InputShaper } from '../src/physics/InputShaper.js';
import { FlatTrack } from './helpers/flatTrack.mjs';
import { followLine, followCircle, speedControl, steerTo } from './helpers/drivers.mjs';

const MPH = 2.2369362920544, G = 9.81, DEG = Math.PI / 180;
const lais = new Track(LAIS);
const base = buildSpec({}, 'stock');
const log = (...a) => console.log('       ' + a.join(' '));
const f = (x, d = 2) => Number(x).toFixed(d);
const NO_AIDS = { abs: false, tcs: false, stability: false, steerAssist: false, autoShift: true };
const finite = (v) => Number.isFinite(v.position.x + v.position.y + v.position.z + v.velocity.x + v.velocity.y + v.velocity.z +
  v.angularVelocity.x + v.angularVelocity.y + v.angularVelocity.z + v.quaternion.w + v.rpm + v.wheels[0].omega + v.wheels[3].omega);

function setup(track, spec = base, s = 0, n = 0, speed = 0) {
  const v = new Vehicle(spec, track); v.placeOnTrack(s, n, speed);
  const w = new PhysicsWorld(track); w.add(v);
  return { v, w };
}
function run(w, seconds, fn, dt = 1 / 60) {
  let t = 0;
  while (t < seconds - 1e-9) { if (fn && fn(t) === false) break; w.step(dt); t += dt; }
  return t;
}
// in-plane (surface) lateral force of all tyres, left = +
const tyreLat = (v) => v.wheels.reduce((a, W) => a + (W.onGround ? W.Fy * Math.cos(W.steer) + W.Fx * Math.sin(W.steer) : 0), 0);

// acceleration run on flat ground (shared by several tests)
let _acc = null;
function accelRun() {
  if (_acc) return _acc;
  const { v, w } = setup(new FlatTrack());
  v.input.throttle = 1;
  const r = { t60: 0, t100: 0, vmax: 0, shifts: [], v };
  let lastGear = v.gear;
  run(w, 100, (t) => {
    if (!r.t60 && v.speed >= 26.822) r.t60 = t;
    if (!r.t100 && v.speed >= 44.704) r.t100 = t;
    if (v.gear !== lastGear) { r.shifts.push([lastGear, v.gear, Math.round(r.lastRpm)]); lastGear = v.gear; }
    r.lastRpm = v.rpm; r.vmax = Math.max(r.vmax, v.speed);
  });
  _acc = r; return r;
}

// leader held a fixed bumper gap ahead of the follower (kinematic), follower at full throttle -> terminal speed
function draftTopSpeed(gap) {
  const tr = new FlatTrack();
  const { v: F, w } = setup(tr, base, 0, 0, 80);
  const L = new Vehicle(base, tr); L.placeOnTrack(40, 0, 80); L.frozen = true; w.add(L);
  F.input.throttle = 1;
  let vmax = 0;
  run(w, 70, () => {
    const d = gap + F.frontExtent + L.rearExtent;
    L.position.x = F.position.x; L.position.y = F.position.y; L.position.z = F.position.z + d;
    L.velocity.z = F.velocity.z; L.speed = F.speed; L.s = F.s + d; L.n = F.n;
    vmax = Math.max(vmax, F.speed);
  });
  return { vmax, drafting: F.drafting, leadPen: L.draftDragMul };
}

// pure-pursuit lap driver on LAIS; returns lap stats for lap index >= 1 (flying laps)
function lapRun(spec = base, laps = 3, nLine = (s) => -4) {
  const { v, w } = setup(lais, spec, 0, nLine(0), 75);
  const est = estimate(spec);
  const st = { laps: [], minTurnV: 1e9, wall: 0, maxSlip: 0, turn: null, shifts: 0 };
  let lastS = v.s, tLap = 0, lap = 0, g = v.gear;
  run(w, laps * 45 + 5, (t) => {
    followLine(v, lais, nLine);
    const c = lais.sample(v.s + 40);
    const vt = est.maxCornerSpeed(Math.abs(c.curv), c.bank) * 0.98;
    speedControl(v, Math.min(vt, 120));
    if (v.gear !== g) { st.shifts++; g = v.gear; }
    if (v.lastImpact.type) st.wall++;
    if (lastS > lais.length - 100 && v.s < 100) { if (lap > 0) st.laps.push(t - tLap); tLap = t; lap++; if (lap > laps) return false; }
    lastS = v.s;
    const here = lais.sample(v.s);
    if (lap >= 1 && Math.abs(here.curv) > 0.0031) {
      st.minTurnV = Math.min(st.minTurnV, v.speed); st.maxSlip = Math.max(st.maxSlip, Math.abs(v.slipAngle));
      if (!st.turn && Math.abs(here.curv) > 0.0033) {
        const m = v.mass, vv = v.speed, k = here.curv, b = here.bank;
        st.turn = { v: vv, bank: b, Fy: tyreLat(v), needBank: m * (vv * vv * k * Math.cos(b) - G * Math.sin(b)), needFlat: m * vv * vv * k,
          comp: v.wheels.map((W) => W.compression), loads: v.wheels.map((W) => W.load), n: v.n };
      }
    }
  });
  st.v = v;
  return st;
}

export const tests = {
  // --------------------------------------------------------------------------------------------- spec
  'spec: baseline numbers and 0-100 UI ratings'() {
    const e = base.engine;
    log(`baseline: ${f(base.massRef, 0)} kg (dry ${f(base.massDry, 0)} + fuel ${base.fuelCapacity}), ${f(e.peakPowerHp, 0)} hp @ ${e.peakPowerRpm} rpm (750-hp class, tapered spacer), ${f(e.peakTorque, 0)} Nm; CdA ${base.aero.CdA}, ClA ${base.aero.ClA}; fuelPerLap ${f(base.fuelPerLap)} kg`);
    const est = estimate(base);
    log(`estimate: top ${f(est.topSpeed, 1)} m/s (${f(est.topSpeed * MPH, 1)} mph), vmax R300/14deg ${f(est.maxCornerSpeed(1 / 300, 14 * DEG), 1)} m/s, flat R100 ${f(est.maxLateralAccel(31.3, 0) / G)} g, accel(0) ${f(est.accelAt(0) / G)} g, brake(27) ${f(est.brakeAt(26.8) / G)} g, usg ${f(est.understeerGradient, 4)} rad/(m/s2)`);
    for (const id of ['lightning-mcqueen', 'the-king', 'chick-hicks', 'crusty-rotor']) {
      const r = BY_ID[id]; const sp = buildSpec(r.perf, r.archetype);
      log(`${id.padEnd(18)} ${JSON.stringify(sp.rating)}`);
      for (const k of ['topSpeed', 'acceleration', 'handling', 'braking', 'stability']) assert.ok(sp.rating[k] >= 0 && sp.rating[k] <= 100);
    }
    const king = buildSpec(BY_ID['the-king'].perf, 'superbird'), mcq = buildSpec(BY_ID['lightning-mcqueen'].perf, 'mcqueen');
    assert.ok(king.rating.topSpeed > base.rating.topSpeed, 'King fastest in a straight line');
    assert.ok(mcq.rating.handling > base.rating.handling, 'McQueen handles better');
    for (const r of ROSTER) { const sp = buildSpec(r.perf, r.archetype); assert.ok(sp.mass > 1300 && sp.mass < 1700); }
  },

  // --------------------------------------------------------------------------------------------- statics
  'static: parked car settles at ride height, static loads, no creep'() {
    const { v, w } = setup(new FlatTrack());
    run(w, 3);
    const mp = {}; v.getModelTransform(mp);
    const L = v.wheels.map((W) => W.load), sum = L.reduce((a, b) => a + b, 0);
    const front = (L[0] + L[1]) / sum, lr = (L[0] + L[2]) / sum;
    log(`loads FL/FR/RL/RR ${L.map((x) => f(x, 0)).join('/')} N, sum ${f(sum / (v.mass * G), 4)} mg, front ${f(front * 100, 1)} %, left ${f(lr * 100, 2)} %, model origin y ${f(mp.y * 1000, 2)} mm, floor ${f((mp.y + CAR.rideHeight) * 1000, 1)} mm`);
    assert.ok(Math.abs(sum / (v.mass * G) - 1) < 0.005, 'loads carry the weight');
    assert.ok(Math.abs(front - base.frontWeight) < 0.005, 'F/R distribution');
    assert.ok(Math.abs(lr - 0.5) < 0.002, 'symmetric');
    assert.ok(Math.abs(mp.y) < 0.002, 'static ride height = CAR.rideHeight');
    // creep: flat, no brakes (neutral rolling) and on the 14 deg banking with the handbrake
    const x0 = v.position.x, z0 = v.position.z; let vmax = 0;
    run(w, 10, () => { vmax = Math.max(vmax, Math.hypot(v.velocity.x, v.velocity.z)); });
    const { v: b, w: wb } = setup(lais, base, 800, 0, 0);
    b.input.handbrake = 1; b.input.brake = 1;
    const p0 = { ...b.position }; let bmax = 0;
    run(wb, 10, () => { bmax = Math.max(bmax, Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z)); });
    const drift = Math.hypot(b.position.x - p0.x, b.position.z - p0.z);
    log(`creep flat ${vmax.toExponential(1)} m/s (moved ${f(Math.hypot(v.position.x - x0, v.position.z - z0) * 1000, 2)} mm); on 14 deg banking (brakes) ${bmax.toExponential(1)} m/s, moved ${f(drift * 1000, 1)} mm in 10 s`);
    assert.ok(vmax < 0.01 && bmax < 0.01, 'parked car stays parked');
  },

  // --------------------------------------------------------------------------------------------- longitudinal
  'acceleration: 0-60 / 0-100 mph, solo top speed, shift points'() {
    const r = accelRun();
    log(`0-60 mph ${f(r.t60)} s (target 3.6-4.4), 0-100 mph ${f(r.t100)} s (target 8-10.5), top ${f(r.vmax, 1)} m/s = ${f(r.vmax * MPH, 1)} mph (target 195-205)`);
    log(`shifts [from,to,rpm]: ${JSON.stringify(r.shifts)}  (upRpm ${JSON.stringify(base.gearbox.upRpm)})`);
    assert.ok(r.t60 >= 3.6 && r.t60 <= 4.4, '0-60');
    assert.ok(r.t100 >= 8.0 && r.t100 <= 10.5, '0-100');
    assert.ok(r.vmax * MPH >= 195 && r.vmax * MPH <= 205, 'top speed');
    assert.equal(r.shifts.length, 3, 'three clean upshifts, no hunting');
    for (const s of r.shifts) assert.ok(s[2] > 8000, 'upshift near the power peak / limiter');
  },

  'drafting: car right ahead gives >= +4 mph; leader penalty; wake falls off with distance'() {
    const solo = accelRun().vmax;
    const d3 = draftTopSpeed(3), d25 = draftTopSpeed(25), d45 = draftTopSpeed(45);
    log(`top speed solo ${f(solo * MPH, 1)} mph, draft gap 3 m ${f(d3.vmax * MPH, 1)} mph (+${f((d3.vmax - solo) * MPH, 1)}, drafting ${f(d3.drafting)}; 4th-gear limiter at ${f(9000 / 60 * 2 * Math.PI / 3.5 * CAR.wheelRadius * MPH, 1)} mph), gap 25 m ${f(d25.vmax * MPH, 1)} (+${f((d25.vmax - solo) * MPH, 1)}, drafting ${f(d25.drafting)}), gap 45 m +${f((d45.vmax - solo) * MPH, 1)} mph; leader drag x${f(d3.leadPen, 3)}`);
    assert.ok((d3.vmax - solo) * MPH >= 4, 'draft gain');
    assert.ok(d25.vmax > solo + 0.5 && d25.vmax < d3.vmax, 'weaker further back');
    assert.ok(Math.abs(d45.vmax - solo) < 0.3, 'no draft beyond ~40 m');
    assert.ok(d3.leadPen > 1.02 && d3.leadPen < 1.05, 'leader penalty ~3-4 %');
  },

  'braking: 60-0 mph with ABS (and without)'() {
    const out = [];
    for (const abs of [true, false]) {
      const { v, w } = setup(new FlatTrack(), base, 0, 0, 27.2);
      v.assists.abs = abs; v.input.brake = 1;
      let z0 = null, minK = 0;
      run(w, 8, () => { if (z0 === null && v.speed <= 26.822) z0 = v.position.z; minK = Math.min(minK, ...v.wheels.map((W) => W.slipRatio)); return v.speed > 0.02; }, 1 / 240);
      out.push({ abs, d: v.position.z - z0, minK });
    }
    log(`60-0 mph: ABS ${f(out[0].d, 1)} m (target 34-42), no ABS ${f(out[1].d, 1)} m; min slip ratio ${f(out[0].minK)} / ${f(out[1].minK)}; estimator ${f(26.822 ** 2 / 2 / estimate(base).brakeAt(20), 1)} m`);
    assert.ok(out[0].d >= 34 && out[0].d <= 42);
  },

  // --------------------------------------------------------------------------------------------- lateral
  'skidpad: max steady lateral g (R = 100 m flat, and R = 300 m with downforce)'() {
    const res = [];
    for (const R of [100, 300]) {
      const tr = new FlatTrack();
      // start on a left-hand circle around (0,0) at 1.1 g, then ramp the lateral acceleration slowly (0.03 g/s)
      let aT = 1.1 * G;
      const { v, w } = setup(tr, base, 0, -R, Math.sqrt(aT * R));
      let best = 0, settle = 0;
      run(w, 40, () => {
        followCircle(v, 0, 0, R);
        speedControl(v, Math.sqrt(aT * R));
        settle += 1 / 60;
        if (settle > 3) aT += 0.03 * G / 60;
        const r = Math.hypot(v.position.x, v.position.z);
        if (settle > 3 && Math.abs(r - R) < 1.0 && Math.abs(v.speed - Math.sqrt(aT * R)) < 0.8) best = Math.max(best, v.speed * v.speed / R);
        if (Math.abs(r - R) > 3) return false;
      });
      res.push({ R, g: best / G, v: Math.sqrt(best * R) });
    }
    const e = estimate(base);
    log(`skidpad R100: ${f(res[0].g)} g at ${f(res[0].v, 1)} m/s (target 1.4-1.7, estimator ${f(e.maxLateralAccel(res[0].v) / G)}), R300: ${f(res[1].g)} g at ${f(res[1].v, 1)} m/s (estimator ${f(e.maxLateralAccel(res[1].v) / G)})`);
    assert.ok(res[0].g >= 1.4 && res[0].g <= 1.7, 'flat skidpad');
    assert.ok(res[1].g > res[0].g, 'downforce adds grip at speed');
    assert.ok(Math.abs(res[0].g * G / e.maxLateralAccel(res[0].v) - 1) < 0.12, 'estimator within 12 %');
  },

  'LAIS: scripted lap time, turn speed, banking does work, no wall'() {
    const st = lapRun(base, 3);
    const tn = st.turn;
    log(`laps ${st.laps.map((x) => f(x)).join(' ')} s (target 39-43; avg ${f(lais.length / st.laps[0] * MPH, 0)} mph), min turn speed ${f(st.minTurnV, 1)} m/s, max body slip ${f(st.maxSlip / DEG, 1)} deg, wall contacts ${st.wall}, gear changes ${st.shifts}`);
    log(`mid-turn @${f(tn.v, 1)} m/s n=${f(tn.n, 1)} bank ${f(tn.bank / DEG, 1)} deg: tyre lateral ${f(tn.Fy, 0)} N vs needed ${f(tn.needBank, 0)} N on the banking (flat would need ${f(tn.needFlat, 0)} N); compression mm ${tn.comp.map((c) => f(c * 1000, 0)).join('/')}, loads ${tn.loads.map((x) => f(x, 0)).join('/')}`);
    const best = Math.min(...st.laps);
    assert.ok(best >= 38.5 && best <= 43, 'lap time');
    assert.ok(st.minTurnV >= 78, 'turn speed');
    assert.equal(st.wall, 0, 'no wall contact');
    assert.ok(Math.abs(tn.Fy / tn.needBank - 1) < 0.12 && tn.Fy < 0.9 * tn.needFlat, 'banking carries part of the load');
    assert.ok(tn.comp.every((c) => c > 0.003), 'suspension compressed in the banking');
    assert.ok(tn.comp[1] > tn.comp[0] && tn.comp[3] > tn.comp[2], 'outside (right) wheels more compressed');
    // grip margin: the analytic limit on this line is well above the speed actually driven
    const lim = estimate(base).maxCornerSpeed(1 / 305, 14 * DEG);
    log(`grip margin: turn limit ${f(lim, 1)} m/s vs ${f(tn.v, 1)} m/s driven (${f((lim / tn.v - 1) * 100, 0)} %)`);
    assert.ok(lim > tn.v * 1.03);
  },

  'LAIS: lift, brake and steer mid-turn and on the 11 deg front stretch at 85+ m/s'() {
    const rows = [];
    for (const [name, s0, n0, act] of [['lift T1', 620, -4, 'lift'], ['brake 0.6 T1', 620, -4, 'brake'], ['lift+jink front', 3100, -2, 'jink'], ['full brake T3', 2200, -6, 'fullbrake']]) {
      const { v, w } = setup(lais, base, s0, n0, 85);
      let maxSlip = 0, t0v = 0;
      run(w, 5, (t) => {
        followLine(v, lais, () => n0 + (act === 'jink' && t > 1 && t < 1.6 ? 2.5 : 0));
        v.input.throttle = t < 1 ? 1 : 0; v.input.brake = 0;
        if (act === 'brake' && t > 1 && t < 3) v.input.brake = 0.6;
        if (act === 'fullbrake' && t > 1 && t < 3) v.input.brake = 1;
        if (t > 1) maxSlip = Math.max(maxSlip, Math.abs(v.slipAngle));
        if (t < 1) t0v = v.speed;
      });
      rows.push(`${name}: v ${f(t0v, 1)}->${f(v.speed, 1)} m/s, max slip ${f(maxSlip / DEG, 1)} deg, n ${f(v.n, 1)}, impacts ${v.lastImpact.type || 'none'}`);
      assert.ok(maxSlip < 8 * DEG, name + ' stays composed');
      assert.equal(v.lastImpact.type, null, name + ' no wall');
    }
    rows.forEach((r) => log(r));
  },

  'drift: oversteer is catchable by counter-steer (no aids) and assists catch it alone'() {
    const out = {};
    for (const mode of ['countersteer', 'assists', 'none']) {
      const tr = new FlatTrack();
      const R = 80;
      const { v, w } = setup(tr, base, 0, -R, 30);
      v.assists = mode === 'assists' ? { abs: true, tcs: true, stability: true, steerAssist: true, autoShift: true } : { ...NO_AIDS };
      let peak = 0, recovered = -1, heading0 = 0, spun = false;
      run(w, 9, (t) => {
        if (t < 2) { followCircle(v, 0, 0, R); speedControl(v, 30); heading0 = v.heading; return; }
        // kick: handbrake + extra steer for 0.3 s
        if (t < 2.3) { v.input.handbrake = 1; v.input.steer = 0.3; v.input.throttle = 0.4; return; }
        v.input.handbrake = 0;
        const b = v.slipAngle;
        peak = Math.max(peak, Math.abs(b));
        if (mode === 'countersteer') { v.input.steer = Math.max(-1, Math.min(1, 1.6 * b / v.spec.steer.lock + 0.1 * v.yawRate * -1)); v.input.throttle = 0.25; }
        else if (mode === 'assists') { v.input.steer = 0; v.input.throttle = 0.2; }
        else { v.input.steer = 0.3; v.input.throttle = 0.6; }
        if (recovered < 0 && t > 2.4 && Math.abs(b) < 3 * DEG && Math.abs(v.yawRate) < 0.25) recovered = t - 2.3;
        if (Math.abs(b) > 90 * DEG) spun = true;
      });
      out[mode] = { peak, recovered, spun };
    }
    log(`peak body slip after kick: counter-steer ${f(out.countersteer.peak / DEG, 1)} deg -> recovered in ${f(out.countersteer.recovered)} s; assists-only ${f(out.assists.peak / DEG, 1)} deg -> ${f(out.assists.recovered)} s; no correction (steer in + throttle): peak ${f(out.none.peak / DEG, 0)} deg`);
    assert.ok(out.countersteer.peak > 12 * DEG && out.none.peak > 45 * DEG, 'kick produced a real slide that spins if not caught');
    assert.ok(out.countersteer.recovered > 0 && out.countersteer.recovered < 3 && !out.countersteer.spun, 'counter-steer catches it');
    assert.ok(out.assists.recovered > 0 && out.assists.recovered < 3.5 && !out.assists.spun, 'assists catch it');
  },

  'power oversteer: RWD on throttle without aids, TCS tames it'() {
    const res = {};
    for (const tcs of [false, true]) {
      const tr = new FlatTrack(); const R = 45;
      const { v, w } = setup(tr, base, 0, -R, 18);
      v.assists = { ...NO_AIDS, tcs };
      let maxB = 0, maxK = 0;
      run(w, 6, (t) => {
        followCircle(v, 0, 0, R);
        if (t < 3) speedControl(v, 18); else { v.input.throttle = 1; v.input.brake = 0; maxB = Math.max(maxB, -v.slipAngle); maxK = Math.max(maxK, v.wheels[2].slipRatio, v.wheels[3].slipRatio); }
      });
      res[tcs] = { maxB, maxK };
    }
    log(`full throttle at 18 m/s on R45: no TCS body slip ${f(res.false.maxB / DEG, 1)} deg, rear slip ratio ${f(res.false.maxK)}; with TCS ${f(res.true.maxB / DEG, 1)} deg, ${f(res.true.maxK)}`);
    assert.ok(res.false.maxB > 6 * DEG && res.false.maxK > 0.15, 'power oversteer');
    assert.ok(res.true.maxK < res.false.maxK * 0.6 && res.true.maxB < res.false.maxB, 'TCS limits wheelspin');
  },

  // --------------------------------------------------------------------------------------------- collisions
  'wall impact at 85 m/s / 15 deg: sane speed loss, no explosion, damage'() {
    const tr = new FlatTrack({ wallN: 12 });
    const { v, w } = setup(tr, base, 0, 0, 85);
    // yaw the car 15 deg to the right (toward the outer wall at n=-12)
    const a = -15 * DEG, q = v.quaternion;
    const c = Math.cos(a / 2), s = Math.sin(a / 2);
    q.x = 0; q.y = s; q.z = 0; q.w = c; v.velocity.x = 85 * Math.sin(a); v.velocity.z = 85 * Math.cos(a);
    v.input.throttle = 0.6;
    let maxW = 0, maxPen = 0, maxRoll = 0, impact = 0;
    run(w, 3, () => {
      if (v.lastImpact.type === 'wall') impact = Math.max(impact, v.lastImpact.speed);
      maxW = Math.max(maxW, Math.hypot(v.angularVelocity.x, v.angularVelocity.y, v.angularVelocity.z));
      maxPen = Math.max(maxPen, -12 - (v.position.x - v.boxHW));
      maxRoll = Math.max(maxRoll, Math.acos(Math.min(1, v._m[4])));
    }, 1 / 120);
    const sp = Math.hypot(v.velocity.x, v.velocity.z), d = v.damage;
    log(`after 3 s: speed ${f(sp, 1)} m/s (${f(sp / 85 * 100, 0)} % kept), heading ${f(v.heading / DEG, 1)} deg, impact ${f(impact, 1)} m/s, peak |w| ${f(maxW, 2)} rad/s (rear slap), final yaw rate ${f(v.yawRate, 2)}, max tilt ${f(maxRoll / DEG, 1)} deg, max crush ${f(maxPen, 2)} m, damage F/R/L/R ${[d.front, d.rear, d.left, d.right].map((x) => f(x)).join('/')}`);
    assert.ok(finite(v));
    assert.equal(v.lastImpact.type, 'wall');
    assert.ok(impact > 15 && impact < 32, 'normal impact speed ~ 85 sin 15 (+ rear-slap rotation)');
    assert.ok(sp > 0.45 * 85 && sp < 0.97 * 85, 'loses speed sanely');
    assert.ok(maxW < 10 && Math.abs(v.yawRate) < 1 && maxRoll < 25 * DEG, 'no explosion / no roll-over, ends along the wall');
    assert.ok(d.right > 0.05 && d.left < 0.01, 'damage on the impact side');
    assert.ok(maxPen < 0.3, 'no tunnelling into the wall');
  },

  'rear-end bump (+3 m/s) transfers momentum; car-car friction/spin'() {
    const tr = new FlatTrack();
    const A = new Vehicle(base, tr), B = new Vehicle(base, tr);
    const w = new PhysicsWorld(tr); w.add(A); w.add(B);
    A.placeOnTrack(10, 0, 30); B.placeOnTrack(10 - A.rearExtent - B.frontExtent - 0.4, 0, 33);
    A.gear = 0; B.gear = 0; A.assists.autoShift = false; B.assists.autoShift = false;  // coast in neutral
    const p0 = A.mass * A.velocity.z + B.mass * B.velocity.z;
    let hit = -1;
    run(w, 1.0, (t) => { if (hit < 0 && A.lastImpact.type === 'car') hit = t; }, 1 / 240);
    const p1 = A.mass * A.velocity.z + B.mass * B.velocity.z;
    log(`after contact: lead ${f(A.speed, 2)} m/s (was 30), follower ${f(B.speed, 2)} m/s (was 33), momentum change ${f((p1 / p0 - 1) * 100, 2)} % (drag+rolling over 1 s), impact ${f(A.lastImpact.speed, 2)} m/s at t=${f(hit, 3)}`);
    assert.ok(A.speed > 31 && B.speed < 32, 'momentum transferred');
    assert.ok(Math.abs(p1 / p0 - 1) < 0.02, 'momentum conserved (apart from drag)');
    // offset hit on the rear quarter spins the struck car
    const C = new Vehicle(base, tr), D = new Vehicle(base, tr);
    const w2 = new PhysicsWorld(tr); w2.add(C); w2.add(D);
    C.placeOnTrack(10, 0, 20); D.placeOnTrack(10 - C.rearExtent - D.frontExtent - 0.3, 1.2, 28);
    C.input.throttle = 0.3;
    let yaw = 0;
    run(w2, 1.5, () => { yaw = Math.max(yaw, Math.abs(C.yawRate)); }, 1 / 240);
    log(`rear-quarter hit at +8 m/s, 1.2 m offset: struck car peak yaw rate ${f(yaw, 2)} rad/s`);
    assert.ok(yaw > 0.4, 'off-centre hit induces yaw');
  },

  'no tunnelling: 90 m/s into a wall at 45 deg, 60 m/s closing car-car'() {
    const tr = new FlatTrack({ wallN: 10 });
    const { v, w } = setup(tr, base, 0, 0, 90);
    const a = -45 * DEG; v.quaternion.y = Math.sin(a / 2); v.quaternion.w = Math.cos(a / 2); v.velocity.x = 90 * Math.sin(a); v.velocity.z = 90 * Math.cos(a);
    let minX = 1e9;
    run(w, 2, () => { minX = Math.min(minX, v.position.x); }, 1 / 120);
    log(`wall: deepest CG x ${f(minX, 2)} (wall at -10, half width ${f(v.boxHW, 2)}), finite ${finite(v)}`);
    assert.ok(minX > -10 && finite(v));
    const tr2 = new FlatTrack();
    const A = new Vehicle(base, tr2), B = new Vehicle(base, tr2), w2 = new PhysicsWorld(tr2);
    w2.add(A); w2.add(B); A.placeOnTrack(30, 0, 0); B.placeOnTrack(0, 0.3, 0);
    // B rockets into A at 60 m/s
    B.velocity.z = 60; B.wheels.forEach((W) => { W.omega = 60 / B.r; });
    let crossed = false;
    run(w2, 1.5, () => { if (B.position.z > A.position.z) crossed = true; }, 1 / 120);
    log(`car-car 60 m/s: crossed=${crossed}, A ${f(A.speed, 1)} m/s, B ${f(B.speed, 1)} m/s, damage A.rear ${f(A.damage.rear)} B.front ${f(B.damage.front)}`);
    assert.ok(!crossed && finite(A) && finite(B));
    assert.ok(A.damage.rear > 0.3 && B.damage.front > 0.3);
  },

  // --------------------------------------------------------------------------------------------- robustness
  'robustness: 10 simulated minutes of random driving on LAIS (walls, recover), no NaN, energy sane'() {
    const { v, w } = setup(lais, base, 300, 0, 40);
    let rnd = 12345; const R = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let thr = 1, brk = 0, st = 0, recovers = 0, maxV = 0, maxW = 0, bad = 0, stuck = 0;
    const t0 = performance.now();
    run(w, 600, (t) => {
      if (R() < 0.02) { thr = R(); brk = R() < 0.3 ? R() : 0; st = (R() * 2 - 1) * (R() < 0.5 ? 1 : 0.2); }
      v.input.throttle = thr; v.input.brake = brk; v.input.steer = st; v.input.handbrake = R() < 0.003 ? 1 : 0;
      if (Math.abs(st) < 0.3) followLine(v, lais, () => 0);
      if (!finite(v)) { bad++; return false; }
      maxV = Math.max(maxV, Math.hypot(v.velocity.x, v.velocity.y, v.velocity.z));
      maxW = Math.max(maxW, Math.hypot(v.angularVelocity.x, v.angularVelocity.y, v.angularVelocity.z));
      if (v.flipped || Math.abs(v.n) > lais.hw + 6 || Math.abs(v.speed) < 1) stuck += 1 / 60; else stuck = 0;
      if (stuck > 3) { v.recover(); recovers++; stuck = 0; }
    });
    const ms = performance.now() - t0;
    log(`600 s simulated in ${f(ms / 1000, 1)} s wall; max |v| ${f(maxV, 1)} m/s, max |w| ${f(maxW, 2)} rad/s, recovers ${recovers}, damage ${JSON.stringify(Object.fromEntries(Object.entries(v.damage).map(([k, x]) => [k, +x.toFixed(2)])))}, fuel ${f(v.fuel, 1)} kg`);
    assert.equal(bad, 0); assert.ok(finite(v));
    assert.ok(maxV < 110, 'never faster than physically possible');
  },

  'energy: free coast and a dropped car never gain energy'() {
    // coast in neutral on flat ground: KE must fall monotonically
    const { v, w } = setup(new FlatTrack(), base, 0, 0, 60);
    v.gear = 0; v.assists.autoShift = false;
    let prev = 1e18, gain = 0;
    run(w, 20, () => { const e = 0.5 * v.mass * (v.velocity.x ** 2 + v.velocity.y ** 2 + v.velocity.z ** 2); if (e > prev * 1.0005) gain++; prev = e; });
    // drop from 0.6 m: bounce apex lower than the drop, settles
    const { v: d, w: wd } = setup(new FlatTrack(), base, 0, 0, 0);
    d.position.y += 0.6; d.velocity.y = 0;
    let E0 = d.mass * G * d.position.y, Emax = 0, lastY = 0, apexes = [];
    let up = false;
    run(wd, 4, () => {
      const E = d.mass * G * d.position.y + 0.5 * d.mass * (d.velocity.x ** 2 + d.velocity.y ** 2 + d.velocity.z ** 2);
      Emax = Math.max(Emax, E);
      if (d.velocity.y > 0) up = true; else if (up) { apexes.push(d.position.y); up = false; }
      lastY = d.position.y;
    }, 1 / 240);
    log(`coast 60 m/s -> ${f(v.speed, 1)} m/s in 20 s, energy gains ${gain}; drop: E0 ${f(E0, 0)} J, max E ${f(Emax, 0)} J, bounce apexes ${apexes.slice(0, 3).map((x) => f(x, 3)).join(', ')}, rest CG y ${f(lastY, 3)}`);
    assert.equal(gain, 0);
    assert.ok(Emax <= E0 * 1.001 + 50, 'no energy created by the suspension');
    assert.ok(Math.abs(d.velocity.y) < 0.01, 'settles');
  },

  // --------------------------------------------------------------------------------------------- systems
  'tyres, fuel, pit service, limiter, options'() {
    const st = lapRun(base, 3);
    const v = st.v;
    const T = v.wheels.map((W) => W.tempC), Wr = v.wheels.map((W) => W.wear);
    log(`after 3 laps: temps ${T.map((x) => f(x, 0)).join('/')} C, wear ${Wr.map((x) => f(x, 3)).join('/')} (per lap RF ${f(Wr[1] / 3.2, 4)} -> worn at ~${f(1 / (Wr[1] / 3.2), 0)} laps), fuel used ${f(base.fuelCapacity - v.fuel, 2)} kg (~${f((base.fuelCapacity - v.fuel) / 3.2, 2)} kg/lap; spec hint ${f(base.fuelPerLap, 2)}), mass ${f(v.mass, 1)} kg`);
    assert.ok(T[1] > T[0] && T[1] > 85 && T[1] < 135, 'right front works hardest');
    assert.ok(Wr[1] > Wr[0] && Wr[1] > 0.02, 'wear');
    assert.ok(v.mass < base.massRef - 2, 'fuel burn reduces mass');
    const tm = v.tireModel;
    log(`grip vs wear: new ${f(tm.wearFactor(1), 3)}, half ${f(tm.wearFactor(0.5), 3)}, worn ${f(tm.wearFactor(0), 3)}; vs temp 40/70/95/130/160 C: ${[40, 70, 95, 130, 160].map((x) => f(tm.tempFactor(x), 3)).join('/')}`);
    v.pitService({ fuel: true, tires: true, repair: 1 });
    assert.ok(v.fuel === base.fuelCapacity && v.wheels.every((W) => W.wear === 0 && W.tempC === base.tire.tempNew));
    // speed limiter (pit lane 55 mph)
    const { v: p, w } = setup(new FlatTrack(), base, 0, 0, 0);
    p.setLimiter(24.6); p.input.throttle = 1;
    let vmax = 0; run(w, 15, (t) => { if (t > 6) vmax = Math.max(vmax, p.speed); });
    log(`limiter 24.6 m/s at full throttle: max ${f(vmax, 2)} m/s, final ${f(p.speed, 2)} m/s`);
    assert.ok(vmax < 25.3 && p.speed > 23.8);
    // options: no fuel use / no wear
    const { v: o, w: wo } = setup(new FlatTrack(), base, 0, 0, 30);
    o.options.fuelScale = 0; o.options.tireWearScale = 0; o.input.throttle = 1;
    run(wo, 5);
    assert.ok(o.fuel === base.fuelCapacity && o.wheels.every((W) => W.wear === 0));
  },

  'recover(): a flipped car is put back on its wheels on the track'() {
    const { v, w } = setup(lais, base, 1200, 3, 0);
    v.quaternion.x = 0; v.quaternion.y = 0; v.quaternion.z = 1; v.quaternion.w = 0;   // upside down
    v.position.y += 1.5;
    run(w, 2);
    assert.ok(v.flipped, 'detected as flipped');
    v.recover();
    run(w, 1);
    log(`after recover: up ${f(v._m[4], 3)}, wheels on ground ${v.wheels.filter((W) => W.onGround).length}, n ${f(v.n, 2)}, speed ${f(v.speed, 3)}`);
    assert.ok(!v.flipped && v.wheels.every((W) => W.onGround) && v._m[4] > 0.9);
  },

  'InputShaper: keyboard ramps + centring, gamepad deadzone/curve, auto reverse'() {
    const { v, w } = setup(new FlatTrack());
    const sh = new InputShaper();
    const raw = { throttle: 1, brake: 0, steer: 1, handbrake: 0, shiftUp: false, shiftDown: false, device: 'keyboard' };
    sh.update(raw, 1 / 60, v);
    const t1 = v.input.throttle, s1 = v.input.steer;
    for (let i = 0; i < 30; i++) sh.update(raw, 1 / 60, v);
    const t2 = v.input.throttle, s2 = v.input.steer;
    raw.steer = 0; for (let i = 0; i < 12; i++) sh.update(raw, 1 / 60, v);
    const s3 = v.input.steer;
    log(`keyboard: throttle ${f(t1)} -> ${f(t2)}, steer ${f(s1)} -> ${f(s2)} -> released ${f(s3)} after 0.2 s`);
    assert.ok(t1 < 0.2 && t2 === 1 && s1 < 0.15 && s2 > 0.8 && Math.abs(s3) < 0.05);
    const gp = new InputShaper({ device: 'gamepad' });
    gp.update({ throttle: 0.02, brake: 0, steer: 0.05 }, 1 / 60, v); const g1 = { ...v.input };
    for (let i = 0; i < 30; i++) gp.update({ throttle: 0.5, brake: 0, steer: 0.5 }, 1 / 60, v);
    log(`gamepad: deadzone -> throttle ${f(g1.throttle)} steer ${f(g1.steer)}; 0.5 stick -> steer ${f(v.input.steer)} (curve)`);
    assert.ok(g1.throttle === 0 && g1.steer === 0 && v.input.steer < 0.45 && v.input.steer > 0.2);
    // auto reverse: hold brake at a standstill
    const sr = new InputShaper();
    for (let i = 0; i < 60; i++) { sr.update({ throttle: 0, brake: 1, steer: 0, device: 'keyboard' }, 1 / 60, v); w.step(1 / 60); }
    for (let i = 0; i < 120; i++) { sr.update({ throttle: 0, brake: 1, steer: 0, device: 'keyboard' }, 1 / 60, v); w.step(1 / 60); }
    log(`auto reverse: gear ${v.gear}, speed ${f(v.speed, 2)} m/s`);
    assert.ok(v.gear === -1 && v.speed < -1);
  },

  'estimator agrees with the simulation (corner speed, accel)'() {
    const e = estimate(base);
    const r = accelRun();
    // measured accel at 40 m/s from the acceleration run is implicit in 0-100: compare 30->44.7 m/s time
    let v = 26.822, t = 0; while (v < 44.704) { v += e.accelAt(v) * 0.005; t += 0.005; }
    const simT = r.t100 - r.t60;
    log(`60-100 mph: estimator ${f(t)} s (+shift ${base.gearbox.shiftTime}) vs sim ${f(simT)} s; top ${f(e.topSpeed, 1)} vs ${f(r.vmax, 1)} m/s`);
    assert.ok(Math.abs((t + base.gearbox.shiftTime) / simT - 1) < 0.12);
    assert.ok(Math.abs(e.topSpeed / r.vmax - 1) < 0.02);
  },

  'performance: 40 cars at 60 Hz on LAIS'() {
    const w = new PhysicsWorld(lais);
    const cars = [];
    for (let i = 0; i < 40; i++) {
      const r = ROSTER[i % ROSTER.length];
      const v = new Vehicle(buildSpec(r.perf, r.archetype), lais);
      v.placeOnTrack(i * 9 - Math.floor(i / 2) * 9 + 200, (i % 2) ? -4 : 0.5, 70);
      w.add(v); cars.push(v);
    }
    for (let i = 0; i < 40; i++) cars[i].placeOnTrack(200 + Math.floor(i / 2) * 8.5, (i % 2) ? -4.5 : 0.0, 70);
    const lanes = cars.map((c, i) => ((i % 2) ? -4.5 : 0.0));
    const frames = 600, warm = 120; let worst = 0, tPhys = 0;
    const fns = lanes.map((l) => () => l);
    for (let k = 0; k < frames + warm; k++) {
      for (let i = 0; i < 40; i++) { const v = cars[i]; followLine(v, lais, fns[i]); speedControl(v, 72); }
      const a = performance.now(); w.step(1 / 60); const dt = performance.now() - a;
      if (k >= warm) { tPhys += dt; worst = Math.max(worst, dt); }
    }
    const ms = tPhys / frames;
    const bad = cars.filter((c) => !finite(c)).length;
    log(`40 cars x 10 s (after JIT warm-up): physics ${f(ms, 2)} ms/frame mean, worst frame ${f(worst, 1)} ms, ${w.stats.steps} substeps, car pairs tested ${w.stats.carPairs}, NaN cars ${bad}`);
    assert.equal(bad, 0);
    assert.ok(ms < 6, 'budget 6 ms/frame');
  },
};
