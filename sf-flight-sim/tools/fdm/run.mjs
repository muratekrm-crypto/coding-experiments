// Flight-model performance & behaviour checks (Node, no browser):
//   node tools/fdm/run.mjs [c172|a320|f18|all] [--only name,...]
// Prints metrics vs. real-aircraft targets.
import * as THREE from 'three';
import { makeEngine, makeManager, groundSpawn, airSpawn, run, customAP, releaseAP, stick, KT, FT, FPM, DEG, fmt } from './harness.mjs';

const args = process.argv.slice(2);
const which = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const onlyI = args.indexOf('--only');
const only = onlyI >= 0 ? new Set(args[onlyI + 1].split(',')) : null;
const rows = [];
const row = (type, name, value, target, unit = '') => rows.push({ type, name, value, target, unit });
const want = (n) => !only || only.has(n);

const TAKEOFF_FLAPS = { c172: 0.333, a320: 0.25, f18: 0.5 };
const ROT_PITCH = { c172: 9, a320: 14, f18: 12 };
const CLIMB = { c172: { kt: 74, thr: 1 }, a320: { kt: 250, thr: 0.85 }, f18: { kt: 350, thr: 0.88 } };

function speedHoldGamma(pl, targetKt, state) {
  // PI: pitch for speed (climb), returns flight-path command (deg)
  const e = pl.state.ias / KT - targetKt;
  state.i = Math.max(-10, Math.min(20, (state.i || 0) + e * 0.004));
  const lo = pl.state.agl < 150 ? 2 : -5;
  return Math.max(lo, Math.min(25, 4 + 0.5 * e + state.i));
}

function altHold(pl, alt) { return Math.max(-8, Math.min(8, (alt - pl.state.altitude) * 0.04 - pl.state.vs * 0.0)) ; }

function takeoff(type) {
  const eng = makeEngine();
  const mgr = makeManager(eng);
  const pl = mgr.spawn(type, groundSpawn(0, TAKEOFF_FLAPS[type]));
  const s = pl.state;
  s.controls.parkingBrake = false;
  const x0 = s.position.clone();
  let liftT = null, liftD = null, liftV = null, rotating = false, vrT = null, vrD = null;
  const sv = {};
  let climbStart = null, climbEnd = null, maxPitch = 0, tailStrike = false;
  const vr = pl.fdm.cfg.speeds.vr / KT;
  run(mgr, type === 'c172' ? 240 : 160, (t, p) => {
    const ias = s.ias / KT;
    if (!liftT) {
      stick(p, { throttle: 1, brakes: 0 });
      if (ias >= vr && !rotating) { rotating = true; vrT = t; vrD = s.position.distanceTo(x0); }
      if (rotating) {
        if (p.fdm.cfg.fcs.type === 'fbw') stick(p, { pitch: s.pitch < ROT_PITCH[type] ? 0.75 : 0 });
        else { const e = ROT_PITCH[type] - s.pitch; stick(p, { pitch: Math.max(-0.3, Math.min(0.8, 0.12 * e - 0.4 * p.fdm.omega.x)) }); }
      }
      maxPitch = Math.max(maxPitch, s.pitch);
      if (p.fdm.gear.hard.find((h) => h.name === 'tail')?.contact) tailStrike = true;
      if (rotating && !s.onGround && s.agl > 0.3) { liftT = t; liftD = s.position.distanceTo(x0); liftV = ias; stick(p, { pitch: 0 }); customAP(p, () => ({ gamma: speedHoldGamma(p, CLIMB[type].kt, sv) })); }
      return;
    }
    if (t - liftT > 3 && s.controls.gear === 1 && p.def.geometry.gear.retractable) p.systems.handleAction('gear');
    if (s.agl > 300 * FT && p.systems.flapIndex > 0 && (type === 'c172' || s.ias / KT > (type === 'a320' ? 190 : 200))) p.systems.handleAction('flapsUp');
    const thr = type === 'c172' ? 1 : s.agl > 1500 * FT ? CLIMB[type].thr : 1;
    stick(p, { throttle: thr });
    if (s.agl > 1500 * FT && !climbStart && ias > CLIMB[type].kt - 3) climbStart = { t, alt: s.altitude };
    if (climbStart && !climbEnd && t - climbStart.t > 30) { climbEnd = { t, alt: s.altitude, ias }; return 'stop'; }
  });
  const d = pl.def;
  row(type, 'Vr reached: time / distance', `${fmt(vrT, 1)} s / ${fmt(vrD, 0)} m`, '');
  row(type, 'liftoff: distance', fmt(liftD, 0), type === 'c172' ? '~290-330 (POH 293 m @max wt)' : type === 'a320' ? '1300-1800' : '~500-900 (AB)', 'm');
  row(type, 'liftoff: time / IAS', `${fmt(liftT, 1)} s / ${fmt(liftV, 0)} kt`, type === 'c172' ? '~55-60 kt' : type === 'a320' ? '~150-160 kt' : '~150-165 kt');
  row(type, 'max pitch during rotation / tail strike', `${fmt(maxPitch, 1)} deg / ${tailStrike}`, 'no tail strike');
  if (climbEnd) {
    const fpm = ((climbEnd.alt - climbStart.alt) / (climbEnd.t - climbStart.t)) / FPM;
    row(type, `climb rate @ ${CLIMB[type].kt} kt IAS thr ${CLIMB[type].thr}`, fmt(fpm, 0), type === 'c172' ? '~700-730 (Vy SL)' : type === 'a320' ? '2000-3000' : '> 15000', 'fpm');
    row(type, 'climb N1 / rpm', type === 'c172' ? fmt(s.engine.rpm, 0) + ' rpm' : fmt(s.engine.n1, 1) + ' %', '');
  } else row(type, 'climb', 'n/a: ' + (s.crashed ? s.crashed.reason : 'no'), '');
}

function cruise(type, mode) {
  const alt = type === 'f18' ? 9144 : type === 'a320' ? 3048 : 914;
  const kt = type === 'c172' ? 110 : type === 'a320' ? 250 : 400;
  const mgr = makeManager(makeEngine());
  const pl = mgr.spawn(type, airSpawn(alt, kt));
  const s = pl.state;
  customAP(pl, () => ({ gamma: altHold(pl, alt) }));
  let thr = s.controls.throttle;
  const T = type === 'f18' ? 150 : 150;
  run(mgr, T, (t, p) => {
    if (mode === 'p75') thr += (0.75 - s.engine.power) * 0.2 / 120;
    else if (mode === 'max') thr = 1;
    stick(p, { throttle: Math.max(0, Math.min(1, thr)) });
  });
  const tas = s.tas / KT;
  if (type === 'c172') row(type, mode === 'p75' ? 'cruise TAS @75% power, 3000 ft' : 'max level TAS full thr, 3000 ft', `${fmt(tas, 0)} kt (IAS ${fmt(s.ias / KT, 0)}, ${fmt(s.engine.rpm, 0)} rpm)`, mode === 'p75' ? '115-120 kt' : '~120-125 kt');
  else if (type === 'f18') row(type, 'max level speed full AB, 30000 ft (150 s)', `M ${fmt(s.mach, 2)} (${fmt(tas, 0)} kt TAS)`, 'supersonic, M 1.4-1.6');
  else row(type, 'max level speed TOGA 10000 ft', `${fmt(s.ias / KT, 0)} kt IAS, M ${fmt(s.mach, 2)}`, 'overspeed > 350 kt possible');
}

function stall(type, flaps) {
  const mgr = makeManager(makeEngine());
  const sp = type === 'c172' ? (flaps ? 58 : 65) : type === 'a320' ? (flaps ? 140 : 200) : 180;
  const pl = mgr.spawn(type, airSpawn(1500, sp, 0, flaps, flaps ? 1 : 0));
  const s = pl.state;
  const alt0 = s.altitude;
  let vmin = 999, vstall = null, stallT = null, warnV = null;
  customAP(pl, () => ({ gamma: Math.max(-2, Math.min(6, (alt0 - s.altitude) * 0.05)) }));
  run(mgr, 120, (t, p) => {
    stick(p, { throttle: 0 });
    const ias = s.ias / KT;
    if (s.altitude > alt0 - 15) vmin = Math.min(vmin, ias);
    if (s.warnings.stall && warnV === null) warnV = ias;
    if ((s.stall || s.altitude < alt0 - 40) && vstall === null) { vstall = ias; stallT = t; }
    if (vstall !== null && t - stallT > 3) return 'stop';
  });
  const tgt = type === 'c172' ? (flaps ? '~40 kt (vs0)' : '~48 kt (vs1)') : type === 'a320' ? (flaps ? 'alpha-prot ~110-115 kt' : 'alpha-prot ~150 kt') : '~120-130 kt';
  row(type, `stall ${flaps ? 'full flaps' : 'clean'}: min IAS level / at break / warn`, `${fmt(vmin, 0)} / ${fmt(vstall, 0)} / ${fmt(warnV, 0)} kt`, tgt);
}

function rollRate(type) {
  const kt = type === 'c172' ? 100 : type === 'a320' ? 250 : 350;
  const mgr = makeManager(makeEngine());
  const pl = mgr.spawn(type, airSpawn(1500, kt));
  const s = pl.state;
  let pmax = 0, t45 = null;
  run(mgr, 3, (t, p) => {
    stick(p, { roll: 1 });
    pmax = Math.max(pmax, -p.fdm.omega.z / DEG);
    if (t45 === null && s.roll > 45) t45 = t;
  });
  row(type, `roll: peak rate / time to 45 deg @ ${kt} kt`, `${fmt(pmax, 0)} deg/s / ${fmt(t45, 2)} s`, type === 'c172' ? '~40-60 deg/s, ~1.5 s' : type === 'a320' ? '15 deg/s (normal law)' : '~200 deg/s');
}

function trimHold(type) {
  const kt = type === 'c172' ? 110 : type === 'a320' ? 250 : 350;
  const mgr = makeManager(makeEngine());
  const pl = mgr.spawn(type, airSpawn(900, kt, 90));
  const s = pl.state;
  const a0 = s.altitude, h0 = s.heading, v0 = s.ias;
  run(mgr, 60);
  row(type, 'hands-off 60 s after airborne spawn: dAlt / dHdg / dIAS', `${fmt(s.altitude - a0, 1)} m / ${fmt(s.heading - h0, 1)} deg / ${fmt((s.ias - v0) / KT, 1)} kt`, '|dAlt| < 30 m');
}

function landing(type) {
  const vapp = type === 'c172' ? 62 : type === 'a320' ? 135 : 140;
  const eng = makeEngine();
  const mgr = makeManager(eng);
  const dist = type === 'c172' ? 1750 : type === 'f18' ? 1500 : 3500;
  const alt = 4 + Math.tan(3 * DEG) * dist + 3;
  const sp = airSpawn(alt, vapp, 0, 1, 1, 'test-final');
  sp.position.z = dist;
  const pl = mgr.spawn(type, sp);
  const s = pl.state;
  let tdVs = null, tdV = null, tdZ = null, stopZ = null, flare = false, tdT = null, n1app = [];
  const flareH = type === 'c172' ? 6 : type === 'a320' ? 12 : 8;   // F/A-18: Navy no-flare technique (hands-off path hold)
  if (type !== 'f18') customAP(pl, () => {
    const gpAlt = 4 + Math.tan(3 * DEG) * Math.max(0, s.position.z) + 2;
    return { gamma: -3 + Math.max(-3, Math.min(3, (gpAlt - s.altitude) * 0.15)) };
  });
  let thr = s.controls.throttle, vsum = 0, vn = 0;
  run(mgr, 180, (t, p) => {
    const ias = s.ias / KT;
    if (!flare) {
      thr += ((vapp - ias) * (type === 'f18' ? 0.01 : 0.05)) / 120; thr = Math.max(0, Math.min(1, thr));
      stick(p, { throttle: thr });
      if (s.agl < 200 && s.agl > 30) { n1app.push(type === 'c172' ? s.engine.rpm : s.engine.n1); vsum += s.vs; vn++; }
      if (s.agl < flareH) { flare = true; releaseAP(p); }
      return;
    }
    if (tdVs === null) {
      const target = -Math.max(0.6, s.agl * 0.25);
      const fbw = p.fdm.cfg.fcs.type === 'fbw';
      const cmd = fbw ? Math.max(-0.2, Math.min(0.45, (target - s.vs) * 0.25 - 1.5 * p.fdm.omega.x)) : Math.max(-0.5, Math.min(1, (target - s.vs) * 0.5));
      if (type === 'f18') stick(p, { pitch: 0 }); else stick(p, { throttle: 0, pitch: cmd });
      if (p.fdm.gear.wheels[1].contact || p.fdm.gear.wheels[2].contact) { tdVs = -p.fdm.gear.wheels[1].tdSpeed; tdV = ias; tdZ = s.position.z; tdT = t; }
      return;
    }
    const noseDown = p.fdm.gear.wheels[0].contact;
    if (noseDown && !p._nd) p._nd = t;
    stick(p, { pitch: t - tdT < 1.5 ? 0.15 : 0, throttle: 0, brakes: p._nd && t - p._nd > 0.5 ? 1 : 0 });
    if (s.gs < 0.3 && stopZ === null) { stopZ = s.position.z; return 'stop'; }
  });
  const avg = n1app.length ? n1app.reduce((a, b) => a + b, 0) / n1app.length : NaN;
  row(type, `approach 3 deg @ ${vapp} kt, full flaps+gear: VS / ${type === 'c172' ? 'rpm' : 'N1'}`, `${fmt(vn ? vsum / vn / FPM : NaN, 0)} fpm / ${fmt(avg, type === 'c172' ? 0 : 1)}`, type === 'a320' ? '~ -700 fpm / 45-55 % N1' : type === 'c172' ? '~ -330 fpm (3 deg @ 62 kt)' : '~ -740 fpm');
  row(type, 'touchdown: sink / IAS', `${fmt(tdVs !== null ? -tdVs / FPM : NaN, 0)} fpm / ${fmt(tdV, 0)} kt`, s.crashed ? 'CRASH ' + s.crashed.reason : 'no bounce, no crash');
  row(type, 'rollout with brakes (touchdown -> stop)', `${fmt(tdZ !== null && stopZ !== null ? tdZ - stopZ : NaN, 0)} m`, type === 'c172' ? '~120-170 m' : type === 'a320' ? '~800-1300 m (no rev)' : '~700-1100 m');
}

function rest(type) {
  const mgr = makeManager(makeEngine());
  const pl = mgr.spawn(type, groundSpawn());
  const s = pl.state;
  const p0 = s.position.clone(), q0 = s.pitch;
  let vmax = 0;
  run(mgr, 30, (t, p) => { vmax = Math.max(vmax, p.fdm.vel.length()); });
  row(type, 'at rest 30 s, parking brake, idle: drift / max speed / dPitch', `${fmt(s.position.distanceTo(p0) * 1000, 1)} mm / ${fmt(vmax * 1000, 1)} mm/s / ${fmt(s.pitch - q0, 3)} deg`, '< 5 mm, no jitter');
  s.controls.parkingBrake = false;
  const p1 = s.position.clone();
  run(mgr, 20, (t, p) => stick(p, { throttle: 0 }));
  row(type, 'brakes released at idle 20 s: roll distance', `${fmt(s.position.distanceTo(p1), 2)} m (gs ${fmt(s.gs / KT, 1)} kt)`, 'slow idle taxi creep OK');
  const m2 = makeManager(makeEngine());
  const p2 = m2.spawn(type, groundSpawn());
  const x0 = p2.state.position.clone();
  run(m2, 15, (t, p) => stick(p, { throttle: type === 'f18' ? 0.9 : 1 }));
  row(type, 'parking brake at full dry power 15 s: movement', `${fmt(p2.state.position.distanceTo(x0), 2)} m`, type === 'c172' ? 'holds (<0.5 m)' : 'may slide');
}

function crosswind(type) {
  const kt = 20;
  const eng = makeEngine({ wind: [-kt * KT, 0, 0], turbulence: 0.2 });
  const mgr = makeManager(eng);
  const pl = mgr.spawn(type, groundSpawn(0, 0));
  const s = pl.state;
  s.controls.parkingBrake = false;
  let thr = 0.3, maxDev = 0, maxRoll = 0;
  const target = 12;
  run(mgr, 60, (t, p) => {
    thr += ((target - s.gs / KT) * 0.02) / 120 * 5; thr = Math.max(0, Math.min(1, thr));
    stick(p, { throttle: thr });
    if (t > 5) { maxDev = Math.max(maxDev, Math.abs(((s.heading + 540) % 360) - 180)); maxRoll = Math.max(maxRoll, Math.abs(s.roll)); }
  });
  row(type, `taxi 12 kt, ${kt} kt crosswind + gusts, no inputs: max hdg dev / lateral drift / max roll`, `${fmt(maxDev, 1)} deg / ${fmt(s.position.x, 1)} m / ${fmt(maxRoll, 1)} deg`, 'tracks straight, no tip-over');
}

function f18Accel() {
  const mgr = makeManager(makeEngine());
  const pl = mgr.spawn('f18', airSpawn(3048, 250));
  const s = pl.state;
  customAP(pl, () => ({ gamma: altHold(pl, 3048) }));
  let t500 = null;
  run(mgr, 90, (t, p) => { stick(p, { throttle: 1 }); if (s.ias / KT >= 500 && t500 === null) { t500 = t; return 'stop'; } });
  row('f18', 'accel 250 -> 500 kt IAS, full AB, 10000 ft', `${fmt(t500, 1)} s`, '~25-35 s');
}

const types = which === 'all' ? ['c172', 'a320', 'f18'] : [which];
for (const t of types) {
  const t0 = performance.now();
  if (want('rest')) rest(t);
  if (want('takeoff')) takeoff(t);
  if (want('cruise')) { if (t === 'c172') { cruise(t, 'p75'); cruise(t, 'max'); } else if (t === 'f18') cruise(t, 'max'); }
  if (want('stall')) { stall(t, 0); if (t !== 'f18') stall(t, 1); }
  if (want('roll')) rollRate(t);
  if (want('trim')) trimHold(t);
  if (want('landing')) landing(t);
  if (want('xwind')) crosswind(t);
  if (want('accel') && t === 'f18') f18Accel();
  rows.push({ type: t, name: `(runtime ${fmt((performance.now() - t0) / 1000, 1)} s)`, value: '', target: '' });
}
const w = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.type.padEnd(5)} ${r.name.padEnd(w)}  ${String(r.value + (r.unit ? ' ' + r.unit : '')).padEnd(34)} ${r.target}`);
