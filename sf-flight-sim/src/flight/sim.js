// 6-DOF rigid-body flight model (owner: flight agent). Contract: CONTRACTS.md "Flight model contract".
//
// Frames: world +X east, +Y up, +Z south. Body (three.js): nose −Z, up +Y, right +X.
// Aerodynamics are built up in the conventional FRD body/stability frame (x fwd, y right, z down;
// p roll-right, q pitch-up, r yaw-right), then mapped back:  F_three = (F_y, −F_z, −F_x),
// M_three = (M_pitch, −N_yaw, −L_roll), ω_three = (q, −r, −p).
//
// Integration: fixed 240 Hz substeps from variable frame dt, semi-implicit (symplectic) Euler,
// quaternion attitude, diagonal inertia tensor. Rendered pose is interpolated between the last
// two substeps so motion stays smooth at any display refresh rate. No allocations per step.
import * as THREE from 'three';
import { isa, createWindModel } from './atmosphere.js';
import { createEngine } from './engine.js';
import { prepareModel, liftCurve, stallAngles, flapTable, smoothstep, clamp } from './aero.js';

export const PHYSICS_HZ = 240;
const H = 1 / PHYSICS_HZ;
const G = 9.80665;
const KT = 0.514444;
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const MAX_SUBSTEPS = 30;
/** Touchdown sink rate (m/s) above which the landing counts as a crash. */
export const HARD_LANDING_MS = 4.0;
const PAVED = { runway: 1, taxiway: 1, apron: 1, paved: 1, road: 1 };

let sharedSettings = null;
/** Lets createInput(ctx) hand ctx.settings to sims created without an explicit `settings`. */
export function setDefaultSettings(s) {
  sharedSettings = s ?? null;
}

const NEUTRAL_CONTROLS = Object.freeze({
  pitch: 0,
  roll: 0,
  yaw: 0,
  throttle: 0,
  brake: 0,
  flapsDetent: 0,
  gearDown: true,
  parkingBrake: false,
  lightsOn: true,
  trim: 0,
});

/** Crash reason for water contact at (x, z): open ocean west of the Golden Gate / SF coast vs the Bay. */
export function ditchReason(x, z) {
  const pacific = x < -14000 || (x < -9300 && z > -24500);
  return pacific ? 'Ditched in the Pacific' : 'Ditched in the Bay';
}

/**
 * @param {{config:object, world:import('../core/world.js').World, bus?:object, settings?:object,
 *          getWind?:(x:number,y:number,z:number,out:{x:number,y:number,z:number})=>void}} opts
 */
export function createFlightSim({ config, world, bus = null, settings = null, getWind = null } = {}) {
  if (!config) throw new Error('createFlightSim: config required');
  const M = prepareModel(config);
  const A = M.a;
  const wheels = M.wheels;
  const contacts = M.contacts;
  const spheres = M.spheres;
  const engine = createEngine(M.pp, M.engineCount);
  const windModel = createWindModel(0x5f1e);
  const atm = isa(0, {});
  const gq = { height: 0, type: 'ground', friction: 0.8 };
  const windOut = { x: 0, y: 0, z: 0 };
  const fbw = M.fbw;
  const isPiston = M.pp.type === 'piston';
  const minSphereR = spheres.reduce((m, s) => Math.min(m, s.r), 1e9);

  const state = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    airspeed: 0,
    ias: 0,
    groundSpeed: 0,
    verticalSpeed: 0,
    altitudeMSL: 0,
    altitudeAGL: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    aoa: 0,
    sideslip: 0,
    gForce: 1,
    mach: 0,
    throttle: 0,
    engineRpm: 0,
    thrust: 0,
    afterburner: 0,
    flaps: 0,
    flapsAngle: 0,
    flapsDetent: 0,
    gearDown: true,
    gearPosition: 1,
    brake: 0,
    parkingBrake: false,
    trim: 0, // effective pitch trim (pilot trim + assist auto-trim), −1..1
    autoTrim: 0, // part of `trim` set by the stability assist
    steering: 0, // nosewheel steering, −1..1 of the maximum angle
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    onGround: true,
    groundType: 'ground',
    stall: false,
    stallWarning: false,
    crashed: false,
    crashReason: null,
    lightsOn: true,
    gearCompression: wheels.map(() => 0),
    scraping: false,
    wind: new THREE.Vector3(),
    time: 0,
    config,
  };

  // ---------------------------------------------------------------- internal physics state
  let px = 0, py = 0, pz = 0;
  let vx = 0, vy = 0, vz = 0;
  let qx = 0, qy = 0, qz = 0, qw = 1;
  let wbx = 0, wby = 0, wbz = 0; // body angular velocity (three frame)
  let ppx = 0, ppy = 0, ppz = 0, pqx = 0, pqy = 0, pqz = 0, pqw = 1; // previous substep (interpolation)
  let acc = 0;
  let m00 = 1, m01 = 0, m02 = 0, m10 = 0, m11 = 1, m12 = 0, m20 = 0, m21 = 0, m22 = 1;

  // air data (updated each substep)
  let u = 0, vS = 0, w = 0, V = 0, alpha = 0, beta = 0, mach = 0;
  let p = 0, q = 0, r = 0;
  let stallDepth = 0;
  let CLwing = 0;

  // controls / systems
  let de = 0, da = 0, dr = 0, trim = 0, steer = 0;
  let throttle = 0, brake = 0, parking = false, lights = true;
  let flapDeg = 0, flapIdx = 0;
  let gearPos = 1, gearCmd = true, lastGearCtl = true;
  let CL0f = A.CL0, CLmaxf = A.CLmax, aPos = 0.3, aNeg = -0.3, dCDf = 0, dCmf = 0;
  const angles = { pos: 0, neg: 0 };

  // controllers
  let fbwActive = false, fbwQI = 0;
  let rollHold = 0, rollHolding = false, rollI = 0;
  let autoTrim = 0, pitchHold = null; // assist: attitude hold + auto-trim
  let groundHold = null; // assist: heading hold during the take-off / landing roll
  let stallClearT = 0;
  let nzFilt = 1;
  let stallBias = 1;

  // wind
  let windX = 0, windY = 0, windZ = 0, rollGust = 0;

  // accumulators
  let FbX = 0, FbY = 0, FbZ = 0, MbX = 0, MbY = 0, MbZ = 0;
  let Fx = 0, Fy = 0, Fz = 0, Tx = 0, Ty = 0, Tz = 0;

  // ground / events
  let groundH = 0, groundType = 'ground';
  let wow = false; // weight on wheels
  let anyContact = false;
  let airTime = 10;
  let scraping = false;
  let crashed = false, crashReason = null;
  let collideTimer = 0, collideDist = 0;
  let stall = false, stallWarning = false;
  let simTime = 0;
  let evFlaps = false, evGear = false, evStall = false, evTouch = false;
  let tdVs = 0, tdGs = 0;

  const S = () => settings ?? sharedSettings;
  /** Debug values from the last substep (forces in N). */
  const debug = { CL: 0, CD: 0, lift: 0, drag: 0, qbar: 0 };

  // ---------------------------------------------------------------- helpers
  function updateMatrix() {
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    m00 = 1 - (yy + zz); m01 = xy - wz; m02 = xz + wy;
    m10 = xy + wz; m11 = 1 - (xx + zz); m12 = yz - wx;
    m20 = xz - wy; m21 = yz + wx; m22 = 1 - (xx + yy);
  }

  /** Sets the attitude from heading / pitch / roll (radians; heading 0 = north, roll + = right bank). */
  function setAttitude(hdg, pitch, roll) {
    // body = Ry(−hdg) · Rx(pitch) · Rz(−roll)
    const hy = -hdg * 0.5, hx = pitch * 0.5, hz = -roll * 0.5;
    const cy = Math.cos(hy), sy = Math.sin(hy);
    const cx = Math.cos(hx), sx = Math.sin(hx);
    const cz = Math.cos(hz), sz = Math.sin(hz);
    // q = qy * qx * qz
    const ax = cy * sx, ay = sy * cx, az = -sy * sx, aw = cy * cx; // qy*qx
    qx = ax * cz + ay * sz;
    qy = ay * cz - ax * sz;
    qz = aw * sz + az * cz;
    qw = aw * cz - az * sz;
    updateMatrix();
  }

  function updateFlapCoefs() {
    const det = M.flapDetents;
    CL0f = A.CL0 + flapTable(det, A.flapCL0, flapDeg);
    CLmaxf = A.CLmax + flapTable(det, A.flapCLmax, flapDeg);
    dCDf = flapTable(det, A.flapCD, flapDeg);
    dCmf = flapTable(det, A.flapCm, flapDeg);
    stallAngles(CL0f, A.CLa, CLmaxf, A.CLmin, M.stallRound, angles);
    aPos = angles.pos;
    aNeg = angles.neg;
  }

  function crash(reason) {
    if (crashed) return;
    crashed = true;
    crashReason = reason;
    vx = vy = vz = 0;
    wbx = wby = wbz = 0;
  }

  function airData() {
    const vax = vx - windX, vay = vy - windY, vaz = vz - windZ;
    const bX = m00 * vax + m10 * vay + m20 * vaz;
    const bY = m01 * vax + m11 * vay + m21 * vaz;
    const bZ = m02 * vax + m12 * vay + m22 * vaz;
    u = -bZ;
    vS = bX;
    w = -bY;
    V = Math.sqrt(u * u + vS * vS + w * w);
    alpha = u === 0 && w === 0 ? 0 : Math.atan2(w, u);
    beta = V > 0.1 ? Math.asin(clamp(vS / V, -1, 1)) : 0;
    mach = V / atm.a;
    p = -wbz;
    q = wbx;
    r = -wby;
  }

  // ---------------------------------------------------------------- systems & control laws
  function systems(h, ctl) {
    throttle = clamp(+ctl.throttle || 0, 0, 1);
    brake = clamp(+ctl.brake || 0, 0, 1);
    parking = !!ctl.parkingBrake;
    if (ctl.lightsOn !== undefined) lights = !!ctl.lightsOn;
    trim = fbw ? 0 : clamp(+ctl.trim || 0, -1, 1);

    // flaps
    const nDet = M.flapDetents.length;
    const di = clamp(Math.round(+ctl.flapsDetent || 0), 0, nDet - 1);
    if (di !== flapIdx) {
      flapIdx = di;
      evFlaps = true;
    }
    const target = M.flapDetents[flapIdx];
    if (flapDeg !== target) {
      const stepDeg = M.flapRate * h;
      flapDeg = Math.abs(target - flapDeg) <= stepDeg ? target : flapDeg + Math.sign(target - flapDeg) * stepDeg;
      updateFlapCoefs();
    }

    // landing gear (weight-on-wheels interlock: cannot retract on the ground)
    if (M.retractable) {
      const cmd = ctl.gearDown !== false;
      if (cmd !== lastGearCtl) {
        lastGearCtl = cmd;
        if (!(cmd === false && wow) && cmd !== gearCmd) {
          gearCmd = cmd;
          evGear = true;
        }
      }
      const tgt = gearCmd ? 1 : 0;
      if (gearPos !== tgt) {
        const s = h / M.gearTransit;
        gearPos = Math.abs(tgt - gearPos) <= s ? tgt : gearPos + Math.sign(tgt - gearPos) * s;
      }
    }
  }

  function controlLaws(h, ctl) {
    const pitchIn = clamp(+ctl.pitch || 0, -1, 1);
    const rollIn = clamp(+ctl.roll || 0, -1, 1);
    const yawIn = clamp(+ctl.yaw || 0, -1, 1);
    let cE = pitchIn;
    let cA = rollIn;
    let cR = yawIn;
    const air = !wow;
    const qbar = 0.5 * atm.rho * V * V;
    const gs = clamp(M.refQbar / Math.max(qbar, 50), 0.15, 6);
    const phi = Math.atan2(-m10, m11);
    const cth = Math.sqrt(Math.max(0, 1 - m12 * m12));
    const Vc = Math.max(V, 30);
    const assistOn = S()?.flightAssist !== false;

    // roll attitude hold target (captured when the roll input is released)
    const rollActive = Math.abs(rollIn) > 0.03;
    if (!air) pitchHold = null;
    if (rollActive || !air) {
      rollHolding = false;
    } else if (!rollHolding) {
      rollHolding = true;
      rollHold = phi + p * (fbw ? 0.02 : 0.08);
      if (Math.abs(rollHold) < 6 * DEG) rollHold = 0;
    }
    const rCoord = (G * Math.sin(phi) * cth) / Vc;

    // rudder travel limiter (airliners/fighters limit rudder authority with airspeed)
    const rudLim = M.rudderLimit > 0 && V > M.rudderLimit ? (M.rudderLimit / V) ** 2 : 1;
    cR = yawIn * rudLim;
    const holdErr = rollHold - phi;

    if (fbw && air && V > 30) {
      if (!fbwActive) {
        fbwActive = true;
        fbwQI = de;
      }
      // pitch: rate command / attitude hold with level-turn compensation, g and AoA limiting
      const up = pitchIn >= 0;
      const qLim = Math.min(fbw.qMax, ((up ? fbw.nMax - 1 : 1 - fbw.nMin) * G) / Vc);
      let qCmd = pitchIn * qLim;
      const cphi = Math.cos(phi);
      if (cphi > 0.3) qCmd += ((G / Vc) * (1 / cphi - cphi)) * cth;
      if (alpha > fbw.alphaMax) qCmd -= (alpha - fbw.alphaMax) * 5;
      if (nzFilt > fbw.nMax) qCmd -= (nzFilt - fbw.nMax) * 0.2;
      else if (nzFilt < fbw.nMin) qCmd += (fbw.nMin - nzFilt) * 0.2;
      const err = qCmd - q;
      fbwQI = clamp(fbwQI + err * h * 5 * gs, -1, 1);
      cE = fbwQI + err * 1.2 * gs;
      // roll: rate command / bank hold
      let pCmd;
      if (rollActive) {
        pCmd = rollIn * fbw.pMax;
      } else if (Math.abs(phi) < 75 * DEG) {
        rollI = clamp(rollI + holdErr * h * 0.6, -0.15, 0.15);
        pCmd = clamp(holdErr * 2.0 + rollI, -0.8, 0.8);
      } else {
        pCmd = 0;
      }
      const ff = (-A.Clp * pCmd * M.b) / (2 * Vc) / A.Clda;
      cA = ff + (pCmd - p) * 0.8 * gs;
      // yaw: damper + turn coordination
      const damp = clamp((beta * 3 + (rCoord - r) * 1.5) * gs, -0.6, 0.6);
      cR += (1 - Math.abs(yawIn)) * damp;
    } else {
      fbwActive = false;
      if (assistOn && air && V > 15) {
        const as = M.assist;
        if (!rollActive && Math.abs(phi) < 60 * DEG && as.roll > 0) {
          rollI = clamp(rollI + holdErr * h * 0.5 * gs, -0.12, 0.12);
          const hold = clamp((holdErr * 1.2 - p * 0.8) * gs + rollI, -0.35, 0.35) * as.roll;
          cA = rollIn + hold;
        }
        if (as.yaw > 0) {
          const damp = clamp((beta * 2 + (rCoord - r) * 1.0) * gs, -0.4, 0.4) * as.yaw;
          cR += (1 - Math.abs(yawIn)) * damp;
        }
        // pitch: attitude hold when the pilot lets go (keyboard-friendly), with auto-trim slowly
        // absorbing the hold's elevator; never holds the nose up into a stall
        if ((as.pitch ?? 1) > 0 && Math.abs(phi) < 50 * DEG) {
          const theta = Math.asin(clamp(-m12, -1, 1));
          if (Math.abs(pitchIn) > 0.02) {
            pitchHold = null;
          } else {
            if (pitchHold === null) pitchHold = theta + q * 0.08;
            if (stallWarning) pitchHold = Math.min(pitchHold, theta - 2 * DEG);
            let hold = clamp(((pitchHold - theta) * 2.0 - q * 1.5) * gs, -0.4, 0.4) * (as.pitch ?? 1);
            if (stallWarning) hold = Math.min(hold, 0);
            autoTrim = clamp(autoTrim + (hold * h * 0.5) / M.trimGain, -1 - trim, 1 - trim);
            cE = pitchIn + hold;
          }
        } else {
          pitchHold = null;
        }
      }
    }

    cE = clamp(cE, -1, 1);
    cA = clamp(cA, -1, 1);
    cR = clamp(cR, -1, 1);
    const sE = M.elevatorRate * h, sA = M.aileronRate * h, sR = M.rudderRate * h;
    de += clamp(cE - de, -sE, sE);
    da += clamp(cA - da, -sA, sA);
    dr += clamp(cR - dr, -sR, sR);

    // nosewheel steering from the rudder pedals, reduced with speed
    const gsp = Math.hypot(vx, vz);
    const f = clamp(gsp / M.steerFade, 0, 1);
    // assist: with the pedals neutral on the ground, hold the heading so the roll stays on the
    // centreline (crosswind weathervaning would otherwise run keyboard pilots off the runway)
    let gYaw = 0;
    if (assistOn && !air && Math.abs(yawIn) < 0.03 && gsp > 2) {
      const psi = Math.atan2(-m02, m22);
      if (groundHold === null) groundHold = psi;
      let e = groundHold - psi;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      gYaw = clamp(e * 6 - r * 2, -0.6, 0.6);
      dr = clamp(dr + clamp(gYaw - dr, -M.rudderRate * h, M.rudderRate * h) * 0.5, -1, 1);
    } else {
      groundHold = null;
    }
    steer = (yawIn + gYaw) * (M.steerMax + (M.steerMin - M.steerMax) * f);
  }

  // ---------------------------------------------------------------- forces
  function aeroForces(hAG) {
    let fx = 0, fy = 0, fz = 0, Lm = 0, Mm = 0, Nm = 0;
    stallDepth = 0;
    CLwing = 0;
    if (V > 0.3) {
      const rho = atm.rho;
      const qS = 0.5 * rho * V * V * M.S;
      const inv2V = 1 / (2 * Math.max(V, 1));
      const phat = (p - rollGust) * M.b * inv2V;
      const qhat = q * M.c * inv2V;
      const rhat = r * M.b * inv2V;
      const CLw = liftCurve(alpha, CL0f, A.CLa, CLmaxf, A.CLmin, aPos, aNeg, M.stallRound, M.stallDecay);
      CLwing = CLw;
      // ground effect (McCormick): less induced drag, slightly more lift
      let ge = 1;
      let geL = 1;
      const hw = hAG + A.wingHeight;
      if (hw < M.b) {
        const x = (16 * Math.max(hw, 0.2)) / M.b;
        ge = (x * x) / (1 + x * x);
        geL = 1 + 0.1 * (1 - ge);
      }
      let sep = 0;
      let cmStall = 0;
      if (alpha > aPos - 3 * DEG) {
        stallDepth = alpha > aPos ? smoothstep(0, M.stallDecay, alpha - aPos) : 0;
        sep = smoothstep(aPos - 3 * DEG, aPos + 10 * DEG, alpha);
        cmStall = A.stallCm * stallDepth;
      } else if (alpha < aNeg + 3 * DEG) {
        stallDepth = alpha < aNeg ? smoothstep(0, M.stallDecay, aNeg - alpha) : 0;
        sep = smoothstep(-aNeg - 3 * DEG, -aNeg + 10 * DEG, -alpha);
        cmStall = -A.stallCm * stallDepth;
      }
      const sa = Math.sin(alpha);
      const sb = Math.sin(beta);
      const CL = CLw * geL + A.CLq * qhat + A.CLde * de;
      let CD = A.CD0 + dCDf + A.CDgear * gearPos + M.K * ge * CLw * CLw + 1.5 * sa * sa * sep + 0.5 * sb * sb;
      if (mach > A.dragDivergenceMach) CD += A.waveDrag * smoothstep(A.dragDivergenceMach, A.dragDivergenceMach + 0.25, mach);
      const CY = A.CYb * sb + A.CYdr * dr;
      const effA = 1 - 0.5 * stallDepth;
      const trimEff = fbw ? 0 : (trim + autoTrim) * M.trimGain;
      const Cl = A.Clb * sb + A.Clp * phat + A.Clr * rhat + A.Clda * da * effA + A.Cldr * dr + A.stallRoll * stallDepth * stallBias;
      const Cm = A.Cm0 + A.Cma * sa + A.Cmq * qhat + A.Cmde * (de + trimEff) + dCmf + cmStall;
      const Cn = A.Cnb * sb + A.Cnr * rhat + A.Cnp * phat + A.Cndr * dr + A.Cnda * da;
      const uw2 = u * u + w * w;
      const uw = Math.sqrt(uw2);
      const Lift = CL * 0.5 * rho * uw2 * M.S; // lift from the plane-of-symmetry flow
      const D = CD * qS;
      const invV = 1 / V;
      fx = -D * u * invV;
      fy = -D * vS * invV + CY * qS;
      fz = -D * w * invV;
      if (uw > 1e-4) {
        fx += (Lift * w) / uw;
        fz -= (Lift * u) / uw;
      }
      Lm = Cl * qS * M.b;
      Mm = Cm * qS * M.c;
      Nm = Cn * qS * M.b;
      debug.CL = CL;
      debug.CD = CD;
      debug.lift = Lift;
      debug.drag = D;
      debug.qbar = qS / M.S;
    }
    // thrust along the body x axis, thrust line offset → pitch moment
    const T = engine.thrust;
    fx += T;
    Mm -= T * M.thrustY;
    if (isPiston) {
      Lm -= M.pp.torqueRoll * engine.torque; // prop torque reaction rolls left
      Nm -= M.pp.pFactor * T * (0.1 + 3 * clamp(alpha, 0, 0.3)); // P-factor + slipstream swirl: yaw left
    }
    FbX = fy;
    FbY = -fz;
    FbZ = -fx;
    MbX = Mm;
    MbY = -Nm;
    MbZ = -Lm;
  }

  function isGearLocked() {
    return !M.retractable || gearPos >= 0.999;
  }

  function contactForces(h) {
    const owx = m00 * wbx + m01 * wby + m02 * wbz;
    const owy = m10 * wbx + m11 * wby + m12 * wbz;
    const owz = m20 * wbx + m21 * wby + m22 * wbz;
    let tWx = 0, tWy = 0, tWz = 0;
    const locked = isGearLocked();
    const upY = m11;
    const brakeIn = parking ? 1 : brake;
    const nfx = -m02, nfz = -m22; // nose, horizontal part
    const rtx = m00, rtz = m20; // right wing, horizontal part
    let wheelContact = false;
    let firstTouch = false;
    let tdVcy = 0;

    for (let i = 0; i < wheels.length; i++) {
      const wh = wheels[i];
      if (!locked) {
        wh.contact = false;
        wh.comp = 0;
        wh.dLon = wh.dLat = 0;
        continue;
      }
      const rx = m00 * wh.x + m01 * wh.y + m02 * wh.z;
      const ry = m10 * wh.x + m11 * wh.y + m12 * wh.z;
      const rz = m20 * wh.x + m21 * wh.y + m22 * wh.z;
      const cx = px + rx, cy = py + ry, cz = pz + rz;
      world.groundAt(cx, cz, gq);
      const pen = gq.height - cy;
      if (pen <= 0 || upY < 0.25) {
        wh.contact = false;
        wh.comp = 0;
        wh.dLon = wh.dLat = 0;
        continue;
      }
      if (gq.type === 'water') {
        crash(ditchReason(cx, cz));
        return;
      }
      const vcx = vx + owy * rz - owz * ry;
      const vcy = vy + owz * rx - owx * rz;
      const vcz = vz + owx * ry - owy * rx;
      const comp = pen / upY;
      const compRate = -vcy / upY;
      let N = wh.k * comp + (compRate > 0 ? wh.cComp : wh.cExt) * compRate;
      if (comp > wh.maxCompression) {
        N += wh.k * 25 * (comp - wh.maxCompression) + wh.cComp * 3 * Math.max(0, compRate);
        if (comp > wh.maxCompression * 1.8) {
          const paved = PAVED[gq.type] === 1;
          crash(!paved && Math.hypot(vx, vz) > 25 ? 'Crashed into terrain' : 'Landing gear collapsed');
          return;
        }
      }
      if (N < 0) N = 0;
      if (!wh.contact && airTime > 0.25) {
        firstTouch = true;
        tdVcy = Math.min(tdVcy, vcy);
      }
      wh.contact = true;
      wh.comp = comp;
      wheelContact = true;

      // wheel rolling direction (horizontal), nosewheel steered
      let fxh = nfx, fzh = nfz;
      if (wh.steer && steer !== 0) {
        const cs = Math.cos(steer), sn = Math.sin(steer);
        fxh = nfx * cs + rtx * sn;
        fzh = nfz * cs + rtz * sn;
      }
      const fl = Math.sqrt(fxh * fxh + fzh * fzh);
      let Flon = 0, Flat = 0, lhx = 0, lhz = 0;
      if (fl > 1e-3) {
        fxh /= fl;
        fzh /= fl;
        lhx = -fzh;
        lhz = fxh;
        const vLon = vcx * fxh + vcz * fzh;
        const vLat = vcx * lhx + vcz * lhz;
        const mu = gq.friction ?? 0.8;
        const paved = PAVED[gq.type] === 1;
        const moving = vLon > 0.08 || vLon < -0.08;
        const rollMu = paved ? (moving ? 0.025 : 0.035) : moving ? 0.07 : 0.1;
        // lateral: tyre "bristle" with relaxation length → slip-angle cornering force at speed,
        // a stiff spring at rest (no creep)
        const aRel = Math.abs(vLon) / M.relax;
        if (aRel * h > 1e-6) {
          const e = Math.exp(-aRel * h);
          wh.dLat = wh.dLat * e + (vLat * (1 - e)) / aRel;
        } else {
          wh.dLat += vLat * h;
        }
        const fade = Math.max(0, 1 - Math.abs(vLon) * 0.5);
        Flat = -wh.kt * wh.dLat - wh.ct * fade * vLat;
        const maxLat = mu * N;
        if (Flat > maxLat || Flat < -maxLat) {
          Flat = Flat > 0 ? maxLat : -maxLat;
          wh.dLat = -Flat / wh.kt;
        }
        // longitudinal: rolling resistance (+ brakes), static breakout, anti-skid limited
        wh.dLon += vLon * h;
        let cap = N * (rollMu + (wh.brake ? brakeIn * M.brakeMu : 0));
        if (cap > mu * N) cap = mu * N;
        Flon = -wh.kt * wh.dLon - wh.ct * vLon;
        if (Flon > cap || Flon < -cap) {
          Flon = Flon > 0 ? cap : -cap;
          wh.dLon = -Flon / wh.kt;
        }
        const tot = Math.sqrt(Flon * Flon + Flat * Flat);
        const lim = mu * N;
        if (tot > lim) {
          const s = lim / tot;
          Flon *= s;
          Flat *= s;
          wh.dLon = -Flon / wh.kt;
          wh.dLat = -Flat / wh.kt;
        }
      }
      const Fwx = Flon * fxh + Flat * lhx;
      const Fwy = N;
      const Fwz = Flon * fzh + Flat * lhz;
      Fx += Fwx;
      Fy += Fwy;
      Fz += Fwz;
      tWx += ry * Fwz - rz * Fwy;
      tWy += rz * Fwx - rx * Fwz;
      tWz += rx * Fwy - ry * Fwx;
    }

    // hard points: nose, belly, tail, engines, wingtips → scrape or crash
    let pointContact = false;
    scraping = false;
    for (let i = 0; i < contacts.length; i++) {
      const cp = contacts[i];
      const rx = m00 * cp.x + m01 * cp.y + m02 * cp.z;
      const ry = m10 * cp.x + m11 * cp.y + m12 * cp.z;
      const rz = m20 * cp.x + m21 * cp.y + m22 * cp.z;
      const cx = px + rx, cy = py + ry, cz = pz + rz;
      world.groundAt(cx, cz, gq);
      const pen = gq.height - cy;
      if (pen <= 0) {
        cp.contact = false;
        continue;
      }
      if (gq.type === 'water') {
        crash(ditchReason(cx, cz));
        return;
      }
      const vcx = vx + owy * rz - owz * ry;
      const vcy = vy + owz * rx - owx * rz;
      const vcz = vz + owx * ry - owy * rx;
      const vn = -vcy;
      const vh = Math.sqrt(vcx * vcx + vcz * vcz);
      const paved = PAVED[gq.type] === 1;
      if (!cp.contact) {
        cp.contact = true;
        let reason = null;
        const fuselage = cp.kind === 'belly' || cp.kind === 'engine' || cp.kind === 'nose' || cp.kind === 'prop';
        if (vn > 12 || (vn > 8 && (locked || !fuselage))) reason = paved ? 'Crashed into the runway' : 'Crashed into terrain';
        else if (fuselage) {
          if (!locked) reason = 'Gear-up landing';
          else if (cp.kind === 'prop') reason = 'Propeller strike';
          else if (cp.kind === 'engine') reason = 'Engine pod struck the ground';
          else if (cp.kind === 'nose') reason = paved ? 'Nose struck the ground' : 'Crashed into terrain';
          else reason = 'Hard landing';
        } else if (cp.kind === 'tail') {
          // a rotation tail strike scrapes (sparks) — only a hard slam destroys the aircraft
          if (vn > 6) reason = 'Tail strike';
        } else if (cp.kind === 'wingtip') {
          if (vn > 2 || vh > 8) reason = 'Wingtip struck the ground';
        } else if (vn > 3) {
          reason = paved ? 'Crashed into the runway' : 'Crashed into terrain';
        }
        // gear not down & locked: whatever touches first (tail, belly, engine, tip) it is a gear-up landing
        if (!locked && M.retractable && vn <= 12 && (reason || vh > 5)) reason = 'Gear-up landing';
        if (!paved && reason && vh > 25 && reason !== 'Gear-up landing') reason = 'Crashed into terrain';
        if (reason) {
          crash(reason);
          return;
        }
      } else if (cp.kind === 'wingtip' && vh > 8) {
        crash('Wingtip struck the ground');
        return;
      }
      pointContact = true;
      scraping = scraping || vh > 1;
      let N = M.contactK * pen + (vn > 0 ? M.contactC * vn : 0);
      if (N < 0) N = 0;
      const fr = (0.45 * N) / Math.max(vh, 0.5);
      const Fwx = -vcx * fr, Fwy = N, Fwz = -vcz * fr;
      Fx += Fwx;
      Fy += Fwy;
      Fz += Fwz;
      tWx += ry * Fwz - rz * Fwy;
      tWy += rz * Fwx - rx * Fwz;
      tWz += rx * Fwy - ry * Fwx;
    }

    // touchdown event / hard landing
    if (firstTouch) {
      tdVs = Math.min(vy, tdVcy);
      tdGs = Math.hypot(vx, vz);
      evTouch = true;
      if (-tdVs > HARD_LANDING_MS) {
        const paved = PAVED[groundType] === 1;
        crash(!paved && tdGs > 25 && -tdVs > 8 ? 'Crashed into terrain' : 'Hard landing');
        return;
      }
    }
    wow = wheelContact;
    anyContact = wheelContact || pointContact;

    Tx += m00 * tWx + m10 * tWy + m20 * tWz;
    Ty += m01 * tWx + m11 * tWy + m21 * tWz;
    Tz += m02 * tWx + m12 * tWy + m22 * tWz;
  }

  function clearContacts() {
    for (let i = 0; i < wheels.length; i++) {
      const wh = wheels[i];
      wh.contact = false;
      wh.comp = 0;
      wh.dLon = wh.dLat = 0;
    }
    for (let i = 0; i < contacts.length; i++) contacts[i].contact = false;
    wow = false;
    anyContact = false;
    scraping = false;
  }

  function checkCollisions(h) {
    if (world.obstacles.length === 0) return;
    collideTimer += h;
    collideDist += Math.sqrt(vx * vx + vy * vy + vz * vz) * h;
    if (collideTimer < 1 / 60 && collideDist < minSphereR * 0.8) return;
    collideTimer = 0;
    collideDist = 0;
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      const x = px + m00 * s.x + m01 * s.y + m02 * s.z;
      const y = py + m10 * s.x + m11 * s.y + m12 * s.z;
      const z = pz + m20 * s.x + m21 * s.y + m22 * s.z;
      const hit = world.collide(x, y, z, s.r);
      if (hit) {
        crash(`Collided with ${hit.label ?? (hit.name === 'building' ? 'a building' : hit.name) ?? 'an obstacle'}`);
        return;
      }
    }
  }

  // ---------------------------------------------------------------- one physics substep
  function step(h, ctl) {
    updateMatrix();
    world.groundAt(px, pz, gq);
    groundH = gq.height;
    groundType = gq.type;
    const hAG = py - groundH;

    airData();
    systems(h, ctl);
    controlLaws(h, ctl);
    engine.update(h, throttle, u, atm.rho, atm.sigma, mach);
    aeroForces(hAG);

    Fx = m00 * FbX + m01 * FbY + m02 * FbZ;
    Fy = m10 * FbX + m11 * FbY + m12 * FbZ;
    Fz = m20 * FbX + m21 * FbY + m22 * FbZ;
    Tx = MbX;
    Ty = MbY;
    Tz = MbZ;

    if (hAG < M.extent + 1.5 + Math.max(0, -vy) * 0.05) {
      contactForces(h);
      if (crashed) return;
    } else if (anyContact || wheels[0].contact) {
      clearContacts();
    }
    if (anyContact) airTime = 0;
    else airTime += h;

    // load factor along body up (specific force), lightly filtered
    const nz = (Fx * m01 + Fy * m11 + Fz * m21) / M.weight;
    nzFilt += (nz - nzFilt) * Math.min(1, h / 0.04);

    // --- integrate translation (semi-implicit Euler)
    const invM = 1 / M.mass;
    vx += Fx * invM * h;
    vy += (Fy * invM - G) * h;
    vz += Fz * invM * h;
    px += vx * h;
    py += vy * h;
    pz += vz * h;

    // --- integrate rotation: I ω̇ = τ − ω × Iω (diagonal I in the three body frame)
    const Ix = M.Ipitch, Iy = M.Iyaw, Iz = M.Iroll;
    const hx = Ix * wbx, hy = Iy * wby, hz = Iz * wbz;
    wbx += ((Tx - (wby * hz - wbz * hy)) / Ix) * h;
    wby += ((Ty - (wbz * hx - wbx * hz)) / Iy) * h;
    wbz += ((Tz - (wbx * hy - wby * hx)) / Iz) * h;
    wbx = clamp(wbx, -12, 12);
    wby = clamp(wby, -12, 12);
    wbz = clamp(wbz, -12, 12);
    const ox = 0.5 * h * wbx, oy = 0.5 * h * wby, oz = 0.5 * h * wbz;
    const nqx = qx + (qw * ox + qy * oz - qz * oy);
    const nqy = qy + (qw * oy - qx * oz + qz * ox);
    const nqz = qz + (qw * oz + qx * oy - qy * ox);
    const nqw = qw - (qx * ox + qy * oy + qz * oz);
    const inv = 1 / Math.sqrt(nqx * nqx + nqy * nqy + nqz * nqz + nqw * nqw);
    qx = nqx * inv;
    qy = nqy * inv;
    qz = nqz * inv;
    qw = nqw * inv;

    checkCollisions(h);
    if (crashed) return;

    // --- stall state (airborne only), with hysteresis; warning ≈ 8–10 % above the stall speed
    if (!wow && V > 12) {
      const wasStall = stall;
      if (!stall && (alpha > aPos + 0.3 * DEG || alpha < aNeg - 0.3 * DEG)) {
        stall = true;
        stallBias = -stallBias; // wing drop alternates unless sideslip decides which wing goes
        if (vS > 0.5) stallBias = -1;
        else if (vS < -0.5) stallBias = 1;
      } else if (stall && alpha < aPos - 1 * DEG && alpha > aNeg + 1 * DEG) {
        stallClearT += h;
        if (stallClearT > 0.4) stall = false; // debounce: no flicker while the wing buffets
      } else {
        stallClearT = 0;
      }
      if (stall !== wasStall) evStall = true;
      stallWarning = stall || CLwing > 0.84 * CLmaxf || alpha > aPos - 1.5 * DEG;
    } else {
      if (stall) evStall = true;
      stall = false;
      stallWarning = false;
    }
    simTime += h;
  }

  // ---------------------------------------------------------------- output
  function writeState(t) {
    let ix = px, iy = py, iz = pz, iqx = qx, iqy = qy, iqz = qz, iqw = qw;
    if (t > 0 && t < 1) {
      ix = ppx + (px - ppx) * t;
      iy = ppy + (py - ppy) * t;
      iz = ppz + (pz - ppz) * t;
      const d = pqx * qx + pqy * qy + pqz * qz + pqw * qw;
      const s = d < 0 ? -1 : 1;
      iqx = pqx + (s * qx - pqx) * t;
      iqy = pqy + (s * qy - pqy) * t;
      iqz = pqz + (s * qz - pqz) * t;
      iqw = pqw + (s * qw - pqw) * t;
      const n = 1 / Math.sqrt(iqx * iqx + iqy * iqy + iqz * iqz + iqw * iqw);
      iqx *= n;
      iqy *= n;
      iqz *= n;
      iqw *= n;
    }
    state.position.set(ix, iy, iz);
    state.quaternion.set(iqx, iqy, iqz, iqw);
    state.velocity.set(vx, vy, vz);
    state.angularVelocity.set(wbx, wby, wbz);
    updateMatrix();
    state.airspeed = V;
    state.ias = V * Math.sqrt(atm.sigma);
    state.groundSpeed = Math.hypot(vx, vz);
    state.verticalSpeed = vy;
    state.altitudeMSL = py;
    state.altitudeAGL = Math.max(0, py - groundH - M.gearHeight);
    const nx = -m02, ny = -m12, nzz = -m22;
    state.heading = ((Math.atan2(nx, -nzz) * RAD) % 360 + 360) % 360;
    state.pitch = Math.asin(clamp(ny, -1, 1)) * RAD;
    state.roll = Math.atan2(-m10, m11) * RAD;
    state.aoa = V > 1 ? alpha * RAD : 0; // undefined flow direction when (nearly) still
    state.sideslip = V > 1 ? beta * RAD : 0;
    state.gForce = nzFilt;
    state.mach = mach;
    state.throttle = throttle;
    state.engineRpm = engine.rpm;
    state.thrust = engine.thrust;
    state.afterburner = engine.afterburner;
    state.flapsAngle = flapDeg;
    state.flaps = flapDeg / M.flapMax;
    state.flapsDetent = flapIdx;
    state.gearDown = gearCmd;
    state.gearPosition = gearPos;
    state.brake = parking ? 1 : brake;
    state.parkingBrake = parking;
    state.trim = fbw ? 0 : clamp(trim + autoTrim, -1, 1);
    state.autoTrim = autoTrim;
    state.steering = steer / M.steerMax;
    state.surfaces.elevator = clamp(de + (fbw ? 0 : (trim + autoTrim) * M.trimGain), -1, 1);
    state.surfaces.aileron = da;
    state.surfaces.rudder = dr;
    state.onGround = wow;
    state.groundType = groundType;
    state.stall = stall;
    state.stallWarning = stallWarning;
    state.crashed = crashed;
    state.crashReason = crashReason;
    state.lightsOn = lights;
    for (let i = 0; i < wheels.length; i++) state.gearCompression[i] = wheels[i].comp;
    state.scraping = scraping;
    state.wind.set(windX, windY, windZ);
    state.time = simTime;
  }

  function emitEvents() {
    if (!bus) {
      evFlaps = evGear = evStall = evTouch = false;
      return;
    }
    if (evFlaps) bus.emit('aircraft:flaps', { detent: flapIdx });
    if (evGear) bus.emit('aircraft:gear', { down: gearCmd });
    if (evStall) bus.emit('aircraft:stall', { stall });
    if (evTouch) bus.emit('aircraft:touchdown', { verticalSpeed: tdVs, groundSpeed: tdGs });
    evFlaps = evGear = evStall = evTouch = false;
  }

  function updateWind(dt) {
    if (getWind) {
      windOut.x = windOut.y = windOut.z = 0;
      getWind(px, py, pz, windOut);
      windX = windOut.x || 0;
      windY = windOut.y || 0;
      windZ = windOut.z || 0;
      rollGust = 0;
      return;
    }
    const wset = S()?.wind ?? null;
    const wm = windModel.update(dt, wset, Math.max(0, py - groundH), V, M.b);
    windX = wm.x;
    windY = wm.y;
    windZ = wm.z;
    rollGust = wm.rollGust;
  }

  // ---------------------------------------------------------------- trim (airborne spawns)
  const trimCtl = { ...NEUTRAL_CONTROLS };
  const res = [0, 0, 0];
  function trimResidual(hdg, Vt, a, el, thr, out) {
    setAttitude(hdg, a, 0);
    vx = Math.sin(hdg) * Vt;
    vy = 0;
    vz = -Math.cos(hdg) * Vt;
    wbx = wby = wbz = 0;
    windX = windY = windZ = rollGust = 0;
    airData();
    if (fbw) {
      de = el;
      trim = 0;
    } else {
      de = 0;
      trim = el / M.trimGain;
    }
    da = dr = 0;
    engine.reset(thr, u, atm.rho, atm.sigma, mach);
    aeroForces(1e4);
    const fX = m00 * FbX + m01 * FbY + m02 * FbZ;
    const fY = m10 * FbX + m11 * FbY + m12 * FbZ;
    const fZ = m20 * FbX + m21 * FbY + m22 * FbZ;
    out[0] = (fY - M.weight) / M.weight;
    out[1] = (fX * Math.sin(hdg) - fZ * Math.cos(hdg)) / M.weight;
    out[2] = MbX / (0.5 * atm.rho * Vt * Vt * M.S * M.c);
    return out;
  }

  function solveTrim(hdg, Vt) {
    const qbar = 0.5 * atm.rho * Vt * Vt;
    let a = clamp((M.weight / (qbar * M.S) - CL0f) / A.CLa, -0.2, aPos - 0.02);
    let el = -(A.Cm0 + A.Cma * Math.sin(a) + dCmf) / A.Cmde;
    let thr = 0.5;
    const J = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const r0 = [0, 0, 0];
    const r1 = [0, 0, 0];
    const eps = [1e-4, 1e-4, 1e-3];
    for (let it = 0; it < 40; it++) {
      trimResidual(hdg, Vt, a, el, thr, r0);
      if (Math.abs(r0[0]) < 1e-7 && Math.abs(r0[1]) < 1e-7 && Math.abs(r0[2]) < 1e-8) break;
      const x = [a, el, thr];
      for (let j = 0; j < 3; j++) {
        const xs = x.slice();
        xs[j] += eps[j];
        trimResidual(hdg, Vt, xs[0], xs[1], xs[2], r1);
        for (let i = 0; i < 3; i++) J[i * 3 + j] = (r1[i] - r0[i]) / eps[j];
      }
      const d = solve3(J, -r0[0], -r0[1], -r0[2]);
      if (!d) break;
      a += clamp(d[0], -0.05, 0.05);
      el += clamp(d[1], -0.2, 0.2);
      thr += clamp(d[2], -0.3, 0.3);
      a = clamp(a, aNeg + 0.01, aPos - 0.005);
      el = clamp(el, -1.5, 1.5);
      thr = clamp(thr, 0, 1);
    }
    trimResidual(hdg, Vt, a, el, thr, res);
    return { alpha: a, elevator: el, throttle: thr };
  }

  // ---------------------------------------------------------------- reset / spawn
  function minSafeSpeed() {
    const rho = atm.rho;
    const vs = Math.sqrt((2 * M.weight) / (rho * M.S * CLmaxf));
    return vs * 1.3;
  }

  function reset(spawn = {}) {
    crashed = false;
    crashReason = null;
    stall = stallWarning = false;
    evFlaps = evGear = evStall = evTouch = false;
    acc = 0;
    simTime = 0;
    collideTimer = collideDist = 0;
    windModel.reset();
    windX = windY = windZ = rollGust = 0;
    fbwActive = false;
    fbwQI = 0;
    rollHold = 0;
    rollHolding = false;
    rollI = 0;
    autoTrim = 0;
    pitchHold = null;
    stallClearT = 0;
    nzFilt = 1;
    de = da = dr = steer = 0;
    trim = 0;
    brake = 0;
    parking = !!spawn.parkingBrake;
    lights = spawn.lightsOn ?? true;
    for (const wh of wheels) {
      wh.dLon = wh.dLat = wh.comp = 0;
      wh.contact = false;
    }
    for (const cp of contacts) cp.contact = false;

    // flaps: spawns use a C172-style notch (0..3) mapped to this aircraft's detents
    const nDet = M.flapDetents.length;
    const sf = Math.round(spawn.flaps ?? 0);
    const map = config.spawnFlapMap;
    flapIdx = clamp(map ? map[clamp(sf, 0, map.length - 1)] : sf, 0, nDet - 1);
    flapDeg = M.flapDetents[flapIdx];
    updateFlapCoefs();

    const hdg = (spawn.heading ?? 0) * DEG;
    const x0 = spawn.x ?? 0;
    const z0 = spawn.z ?? 0;
    px = x0;
    pz = z0;
    world.groundAt(x0, z0, gq);
    groundH = gq.height;
    groundType = gq.type;

    if (spawn.onGround !== false) {
      gearCmd = true;
      gearPos = 1;
      lastGearCtl = true;
      // take-off trim: trimmed for the climb-out speed so the aircraft flies itself off at Vr
      let toTrim = 0;
      if (!fbw) {
        py = groundH + 50;
        isa(py, atm);
        const vs = config.vSpeeds ?? {};
        const vTo = (vs.vy ?? (vs.v2 ? vs.v2 + 15 : vs.vr * 1.25)) * KT;
        toTrim = clamp(solveTrim(hdg, Math.max(vTo, minSafeSpeed())).elevator / M.trimGain, -1, 1);
      }
      throttle = clamp(spawn.throttle ?? 0, 0, 1);
      py = groundH + M.gearHeight;
      isa(py, atm);
      setAttitude(hdg, 0, 0);
      vx = vy = vz = 0;
      wbx = wby = wbz = 0;
      engine.reset(throttle, 0, atm.rho, atm.sigma, 0);
      // settle onto the struts (and tyres) with brakes on, then move back onto the spawn point:
      // every spring — struts, tyre deflection under idle thrust — starts in equilibrium
      const ctl = { ...NEUTRAL_CONTROLS, throttle, brake: 1, flapsDetent: flapIdx, parkingBrake: parking };
      airTime = 0;
      for (let i = 0; i < 1440; i++) {
        step(H, ctl);
        if (crashed) break;
        if (i > 360 && Math.abs(vx) + Math.abs(vy) + Math.abs(vz) < 1e-7 && Math.abs(wbx) + Math.abs(wby) + Math.abs(wbz) < 1e-8) break;
      }
      crashed = false;
      crashReason = null;
      const pitch = Math.asin(clamp(-m12, -1, 1));
      const roll = Math.atan2(-m10, m11);
      setAttitude(hdg, pitch, roll);
      px = x0;
      pz = z0;
      vx = vy = vz = 0;
      wbx = wby = wbz = 0;
      brake = 0;
      trim = toTrim;
      simTime = 0;
      de = da = dr = 0;
      const sp = Math.max(0, spawn.speed ?? 0);
      if (sp > 0) {
        vx = Math.sin(hdg) * sp;
        vz = -Math.cos(hdg) * sp;
      }
      airData();
      wow = true;
      airTime = 0;
      stall = false;
    } else {
      gearCmd = M.retractable ? spawn.gearDown !== false : true;
      gearPos = gearCmd ? 1 : 0;
      lastGearCtl = gearCmd;
      py = Math.max(spawn.alt ?? 300, groundH + M.gearHeight + 30);
      isa(py, atm);
      const Vt = Math.max(spawn.speed ?? (config.vSpeeds?.cruise ?? 100) * KT, minSafeSpeed());
      const t = solveTrim(hdg, Vt);
      alpha = t.alpha;
      if (fbw) {
        de = t.elevator;
        fbwQI = t.elevator;
        fbwActive = true;
        trim = 0;
      } else {
        de = 0;
        trim = clamp(t.elevator / M.trimGain, -1, 1);
      }
      throttle = t.throttle;
      setAttitude(hdg, t.alpha, 0);
      vx = Math.sin(hdg) * Vt;
      vy = 0;
      vz = -Math.cos(hdg) * Vt;
      wbx = wby = wbz = 0;
      engine.reset(throttle, Vt, atm.rho, atm.sigma, Vt / atm.a);
      // start in the ambient wind: keep the trimmed airspeed
      const wset = S()?.wind;
      if (!getWind && wset && wset.speedKt > 0) {
        const wm = windModel.update(0, wset, py - groundH, Vt, M.b);
        vx += wm.x;
        vz += wm.z;
        windX = wm.x;
        windZ = wm.z;
      }
      airData();
      clearContacts();
      airTime = 10;
    }
    ppx = px; ppy = py; ppz = pz;
    pqx = qx; pqy = qy; pqz = qz; pqw = qw;
    writeState(1);
    evFlaps = evGear = evStall = evTouch = false;
  }

  // ---------------------------------------------------------------- per-frame update
  function update(dt, controls) {
    if (crashed) {
      state.crashed = true;
      state.crashReason = crashReason;
      return;
    }
    dt = +dt;
    if (!(dt > 0)) return;
    if (dt > 0.1) dt = 0.1;
    const ctl = controls ?? NEUTRAL_CONTROLS;
    isa(py, atm);
    updateWind(dt);
    acc += dt;
    let n = 0;
    while (acc >= H && n < MAX_SUBSTEPS) {
      ppx = px; ppy = py; ppz = pz;
      pqx = qx; pqy = qy; pqz = qz; pqw = qw;
      step(H, ctl);
      acc -= H;
      n++;
      if (crashed) break;
    }
    if (n >= MAX_SUBSTEPS) acc = 0;
    if (!Number.isFinite(px + py + pz + vx + vy + vz + qx + qy + qz + qw)) crash('Numerical failure');
    writeState(crashed ? 1 : acc / H);
    emitEvents();
  }

  return {
    state,
    config,
    model: M,
    debug,
    physicsHz: PHYSICS_HZ,
    reset,
    update,
    /** Debug/testing: runs `seconds` of simulation synchronously with fixed controls. */
    advance(seconds, controls) {
      const n = Math.round(seconds / H);
      for (let i = 0; i < n && !crashed; i++) update(H, controls);
    },
    /** Level-flight trim residuals after the last airborne reset (debug). */
    trimResiduals: res,
    dispose() {},
  };
}

function solve3(J, b0, b1, b2) {
  const [a, b, c, d, e, f, g, h, i] = J;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-14) return null;
  const x = (b0 * (e * i - f * h) - b * (b1 * i - f * b2) + c * (b1 * h - e * b2)) / det;
  const y = (a * (b1 * i - f * b2) - b0 * (d * i - f * g) + c * (d * b2 - b1 * g)) / det;
  const z = (a * (e * b2 - b1 * h) - b * (d * b2 - b1 * g) + b0 * (d * h - e * g)) / det;
  return [x, y, z];
}
