// 6-DOF rigid-body flight model (owner: flight agent). See CONTRACTS.md "Flight model".
//
// Fixed 240 Hz internal substeps (semi-implicit Euler, quaternion attitude), zero allocations in
// the hot loop. Frames: world +X east, +Y up, +Z south; body nose −Z, up +Y, right wing +X.
//
// Allocation-free in V8 means more than "no `new`": a non-integer number passed to (or returned
// from) a function the optimiser does not inline is boxed on the heap, and so is a number stored
// in a closure variable. The hot loop therefore talks to its parts (aero, engine, gear, control
// laws, wind) through their own input/output objects, keeps its scratch values in object fields,
// and queries the world (groundAt / collide take plain numbers) at whole-metre coordinates where
// that is exact enough — small integers are passed without boxing.
// Aerodynamics are evaluated in conventional stability axes (x fwd, y right, z down) and mapped:
//   body (X, Y, Z) = (y_c, −z_c, −x_c);  moments (pitch M, yaw −N, roll −L).
import * as THREE from 'three';
import { createAero } from './aero.js';
import { createEngine } from './engine.js';
import { createGear } from './gear.js';
import { createControlLaws } from './control-laws.js';
import { isaAt, createWind, RHO0 } from './atmosphere.js';

const H = 1 / 240; // physics substep (s)
const G = 9.80665;
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const KT = 0.514444;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * Where did we end up in the water? x > −14000 is the Bay (incl. the Golden Gate strait); further
 * west, and anywhere west of the peninsula's ocean coast south of the Golden Gate Park latitude
 * (Ocean Beach, Pacifica: x < −10200 for z > −19000), it is the Pacific.
 */
export function ditchReason(x, z) {
  const pacific = x < -14000 || (x < -10200 && z > -19000);
  return pacific ? 'Ditched in the Pacific' : 'Ditched in the Bay';
}

// Runway identification for touchdown events and the landing flare law's approach band: the
// airports module's runwayAt(x, z, heading) and RUNWAYS, loaded lazily so the flight model never
// depends on it (a world may provide its own runwayAt / runways).
let runwayAtModule = null;
let runwaysModule = null;
import('../world/airports/runways.js')
  .then((m) => {
    if (typeof m.runwayAt === 'function') runwayAtModule = m.runwayAt;
    if (Array.isArray(m.RUNWAYS)) runwaysModule = m.RUNWAYS;
  })
  .catch(() => {});

const NO_CONTROLS = Object.freeze({});

const FLAT_WORLD = {
  obstacles: [],
  surfaces: [],
  groundAt(x, z, out = { height: 0, type: 'ground', friction: 0.8 }) {
    out.height = 0;
    out.type = 'ground';
    out.friction = 0.8;
    return out;
  },
  collide() {
    return null;
  },
};

/**
 * Creates a flight simulation for one aircraft.
 * @param {{config:object, world?:object, bus?:object, settings?:object}} opts
 * @returns {{state:object, reset(spawn:object):void, update(dt:number, controls:object):void, debug:object}}
 */
export function createFlightSim({ config, world, bus, settings } = {}) {
  const cfg = config;
  world ??= FLAT_WORLD;
  const aero = createAero(cfg);
  const engine = createEngine(cfg);
  const gear = createGear(cfg, world);
  const laws = createControlLaws(cfg);
  const io = laws.io;
  const wind = createWind();
  const S = cfg.wingArea;
  const b = cfg.wingspan;
  const c = cfg.chord;
  const m = cfg.mass;
  const Ix = cfg.inertia.pitch; // body X (right wing) = pitch axis
  const Iy = cfg.inertia.yaw; // body Y (up) = yaw axis
  const Iz = cfg.inertia.roll; // body Z (tail) = roll axis
  const thrustY = cfg.engineSpec.thrustOffsetY ?? 0;
  const surf = cfg.surfaces;
  const maxFlap = cfg.flapDetents[cfg.flapDetents.length - 1] || 1;
  const nWheels = cfg.gear.wheels.length;
  // broad-phase radius: the whole airframe (+0.3 m travel between tests, +0.9 m for testing at
  // whole-metre coordinates)
  const boundR = cfg.spheres.reduce((r, s) => Math.max(r, Math.sqrt(s.x * s.x + s.y * s.y + s.z * s.z) + s.r), 0);
  const broadR = Math.ceil(boundR + 0.3 + 0.9) | 0;
  // config values used per substep, as closure constants (the configs differ in shape between
  // aircraft: polymorphic loads of numbers from them could box)
  const wingY = cfg.aero.wingY ?? 0;
  const sbRate = surf.speedbrakeRate || 1;
  const elevRate = surf.elevatorRate;
  const ailRate = surf.aileronRate;
  const rudRate = surf.rudderRate;
  const gearHeight = cfg.gearHeight;
  const reach = cfg.reach;
  const hasSpeedbrake = !!cfg.speedbrake;
  const flapRate = cfg.flapRate;
  const flapDetents = cfg.flapDetents;
  const retractable = !!cfg.retractableGear;
  const gearRate = cfg.gearRate;
  const maxSinkRate = cfg.gear.maxSinkRate;
  const fbw = !!cfg.fbw;
  const firstFlap = cfg.flapDetents[1] > 0 ? cfg.flapDetents[1] : 1;
  const alphaMargin = cfg.assist.alphaMargin * DEG; // AoA protection limit below the stall AoA
  const yawInertia = Iy;
  const wheelbase = cfg.gear.wheelbase;
  const aeroK = cfg.aero.K; // induced-drag factor

  /** Public state — mutated in place, never replaced (CONTRACTS.md). */
  const state = {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    airspeed: 0,
    ias: 0,
    mach: 0,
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
    throttle: 0,
    engineRpm: 0,
    thrust: 0,
    afterburner: 0,
    flaps: 0,
    flapsDetent: 0,
    flapsAngle: 0,
    gearDown: true,
    gearPosition: 1,
    gearCompression: new Array(nWheels).fill(0),
    steering: 0,
    brake: 0,
    parkingBrake: false,
    speedbrake: 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    trim: 0,
    onGround: true,
    groundType: 'ground',
    scraping: false,
    stall: false,
    stallWarning: false,
    crashed: false,
    crashReason: null,
    lightsOn: true,
    wind: new THREE.Vector3(),
    time: 0,
    config: cfg,
    // extras (not in the contract, handy for HUD/debug)
    assistMode: 'direct',
    headingHold: false,
    density: RHO0,
    stallSpeed: 0, // current-configuration 1 g stall speed (m/s IAS)
  };

  // ---- internal state ------------------------------------------------------------------
  const B = {
    pos: state.position,
    vel: state.velocity,
    quat: state.quaternion,
    omega: state.angularVelocity,
    wW: new THREE.Vector3(),
    fW: new THREE.Vector3(),
    tW: new THREE.Vector3(),
  };
  const atm = { rho: RHO0, temperature: 288.15, pressure: 101325, a: 340.3, sigma: 1, h: NaN };
  const ain = aero.inp; // aero inputs (written field by field: no boxed arguments)
  const ein = engine.inp;
  const win = wind.inp;
  const gCG = { height: 0, type: 'ground', friction: 0.8 };
  const gLook = { height: 0, type: 'ground', friction: 0.8 }; // look-ahead ground sample
  const windV = state.wind;
  const v2 = new THREE.Vector3();
  const fB = new THREE.Vector3(); // body force (aero + thrust)
  const mB = new THREE.Vector3(); // body moment
  const euler = new THREE.Euler();
  const gearIn = { h: H, brake: 0, steerAngle: 0, gearDown: true, fresh: false };
  // body → world rotation matrix of the current substep
  const M3 = { xx: 1, xy: 0, xz: 0, yx: 0, yy: 1, yz: 0, zx: 0, zy: 0, zz: 1 };
  io.h = H;

  const sim = {
    acc: 0,
    throttle: 0,
    flapIdx: 0,
    flapAngle: 0,
    gearCmd: true,
    gearPos: 1,
    prevCtlGear: true,
    brake: 0,
    sbCmd: 0,
    sb: 0,
    elev: 0,
    ail: 0,
    rud: 0,
    steer: 0,
    trim: 0,
    alpha: 0,
    beta: 0,
    V: 0,
    qbar: 0,
    nLoad: 1,
    alphaPrev: 0,
    alphaDot: 0, // rad/s (filtered): the alpha-dot pitch damping
    mach: 0,
    spoiler: 0,
    hWing: 1e3,
    airTime: 0,
    wheelAirTime: 0,
    obsMotion: 1, // airframe travel since the last obstacle test (m); ≥ 0.3 tests immediately
    obsTime: 0,
    contactNow: false,
    groundAGL: 0,
    lookH: 0, // ground height just ahead of the airframe (look-ahead sample)
    near: true, // contact pass active (the airframe can reach the ground)
    stall: false,
    step: 0,
    silent: false,
    spawnX: 0,
    spawnZ: 0,
    ignoreNames: [],
    pendingTouchdown: null,
    lastFlapEmit: -1,
    accAir: 0, // aero + thrust acceleration along the air path (m/s², no gravity)
    approach: false, // on final to a runway end (flare law approach band)
    apprStep: 0, // substeps until the next approach check
    apprIdx: -1, // packed index of the runway end being approached (-1: none)
  };

  // Runway centreline for the assist's ground heading hold (looked up at most twice a second, not
  // per step): the runway end under (x, z) within maxDiff of the heading psiRef, or null
  const holdLine = { psi: 0, x: 0, z: 0 };
  io.lineProvider = (x, z, psiRef, maxDiff = 20 * DEG) => {
    const lookup = typeof world.runwayAt === 'function' ? world.runwayAt.bind(world) : runwayAtModule;
    if (!lookup) return null;
    let rw = null;
    try {
      rw = lookup(x, z, psiRef * RAD);
    } catch {
      rw = null;
    }
    if (!rw || !rw.dir || !rw.threshold) return null;
    const rpsi = Math.atan2(rw.dir.x, -rw.dir.z);
    let d = rpsi - psiRef;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) > maxDiff) return null;
    holdLine.psi = rpsi;
    holdLine.x = rw.threshold.x;
    holdLine.z = rw.threshold.z;
    return holdLine;
  };

  // Runway ends for the flare law's approach band, packed per end as (threshold x, z, direction
  // x, z, landing distance, half width + 20 m, elevation) and rebuilt when the list changes (the
  // airports module loads lazily; a world may bring its own `runways`). The check itself runs
  // inside substep(): a rarely called helper would stay unoptimised and box every number it computes.
  const APPR_STRIDE = 7;
  let apprList = null;
  let apprData = new Float64Array(0);
  let apprN = 0;
  function packRunways(list) {
    apprList = list;
    apprN = 0;
    sim.apprIdx = -1;
    if (!list || !list.length) return;
    apprData = new Float64Array(list.length * APPR_STRIDE);
    for (const rw of list) {
      if (!rw || !rw.threshold || !rw.dir) continue;
      const vals = [rw.threshold.x, rw.threshold.z, rw.dir.x, rw.dir.z, rw.ldaM ?? rw.lengthM ?? 0, (rw.widthM ?? 45) * 0.5 + 20, rw.elevation];
      // a malformed entry (NaN coordinates, no direction) never selects a runway
      if (!vals.slice(0, 6).every(Number.isFinite) || Math.abs(Math.hypot(vals[2], vals[3]) - 1) > 0.05) continue;
      if (!Number.isFinite(vals[6])) vals[6] = world.groundAt(vals[0], vals[1], gTmp).height;
      const o = apprN * APPR_STRIDE;
      for (let k = 0; k < APPR_STRIDE; k++) apprData[o + k] = vals[k];
      apprN++;
    }
  }

  const emit = (type, payload) => {
    if (!sim.silent) bus?.emit?.(type, payload);
  };

  function assistOn() {
    return settings?.flightAssist ?? true;
  }

  /** Jet idle schedule: 0 ground, 1 flight, 2 approach (airborne with flaps or gear out). */
  function idleMode() {
    if (sim.contactNow) return 0;
    return sim.flapIdx > 0 || (retractable && sim.gearCmd) ? 2 : 1;
  }

  // ---- attitude helpers ----------------------------------------------------------------
  /** Air-relative velocity in the body frame → vb (inverse quaternion rotation, inlined). */
  const vb = { x: 0, y: 0, z: 0 };
  function airBody() {
    const q = B.quat;
    const qx = -q.x;
    const qy = -q.y;
    const qz = -q.z;
    const qw = q.w;
    const vx = B.vel.x - windV.x;
    const vy = B.vel.y - windV.y;
    const vz = B.vel.z - windV.z;
    const tx = 2 * (qy * vz - qz * vy);
    const ty = 2 * (qz * vx - qx * vz);
    const tz = 2 * (qx * vy - qy * vx);
    vb.x = vx + qw * tx + qy * tz - qz * ty;
    vb.y = vy + qw * ty + qz * tx - qx * tz;
    vb.z = vz + qw * tz + qx * ty - qy * tx;
  }

  // Euler angles of the current attitude (an object, not closure variables: see the top)
  const att = { theta: 0, phi: 0, psi: 0 };
  function attitude() {
    const q = B.quat;
    // forward f = q·(0,0,−1), right r = q·(1,0,0), up u = q·(0,1,0)
    const fx = -(2 * (q.x * q.z + q.w * q.y));
    const fy = -(2 * (q.y * q.z - q.w * q.x));
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const ry = 2 * (q.x * q.y + q.w * q.z);
    const uy = 1 - 2 * (q.x * q.x + q.z * q.z);
    att.theta = Math.asin(fy > 1 ? 1 : fy < -1 ? -1 : fy);
    att.psi = Math.atan2(fx, -fz);
    att.phi = Math.atan2(-ry, uy);
  }

  // ---- forces ----------------------------------------------------------------------------
  /**
   * Aero + thrust forces/moments in the body frame for the current state → fB, mB (and sim.V,
   * alpha, beta, qbar, mach). Reads sim.spoiler (ground lift dump) and sim.hWing (wing height).
   */
  function bodyForces() {
    airBody();
    const u = -vb.z;
    const vv = vb.x;
    const w = -vb.y;
    const V = Math.sqrt(u * u + vv * vv + w * w);
    sim.V = V;
    const alpha = V > 0.5 ? Math.atan2(w, u) : 0;
    let sb = V > 0.5 ? vv / V : 0;
    sb = sb > 1 ? 1 : sb < -1 ? -1 : sb;
    const beta = Math.asin(sb);
    sim.alpha = alpha;
    sim.beta = beta;
    const qbar = 0.5 * atm.rho * V * V;
    sim.qbar = qbar;
    const Vn = V > 3 ? V : 3;
    const mach = V / atm.a;
    sim.mach = mach;
    ain.alpha = alpha;
    ain.beta = beta;
    ain.pHat = (-B.omega.z * b) / (2 * Vn);
    ain.qHat = (B.omega.x * c) / (2 * Vn);
    ain.rHat = (-B.omega.y * b) / (2 * Vn);
    ain.adHat = (sim.alphaDot * c) / (2 * Vn);
    ain.de = sim.elev + sim.trim;
    ain.da = sim.ail;
    ain.dr = sim.rud;
    ain.flap = sim.flapAngle;
    ain.gear = sim.gearPos;
    ain.sb = sim.sb;
    ain.mach = mach;
    ain.hWing = sim.hWing;
    ain.spoiler = sim.spoiler;
    aero.evaluate();
    const co = aero.out;
    const qS = qbar * S;
    let Fxc = 0;
    let Fyc = 0;
    let Fzc = 0;
    if (V > 0.05) {
      let sAW = Math.sqrt(u * u + w * w);
      if (!(sAW > 0)) sAW = 1;
      const Lx = w / sAW;
      const Lz = -u / sAW;
      Fxc = qS * (co.CL * Lx - (co.CD * u) / V);
      Fyc = qS * (co.CY - (co.CD * vv) / V);
      Fzc = qS * (co.CL * Lz - (co.CD * w) / V);
    }
    const T = engine.state.thrust;
    fB.x = Fyc;
    fB.y = -Fzc;
    fB.z = -Fxc - T;
    // pitch M, yaw −N, roll −L
    mB.x = qS * c * co.Cm - thrustY * T;
    mB.y = -(qS * b * co.Cn + engine.state.yawMoment);
    mB.z = -(qS * b * co.Cl + engine.state.rollMoment);
  }

  function crash(reason) {
    if (state.crashed) return;
    state.crashed = true;
    state.crashReason = reason;
    B.vel.set(0, 0, 0);
    B.omega.set(0, 0, 0);
    engine.stop();
  }

  const gTmp = { height: 0, type: 'ground', friction: 0.8 };
  const vrefMs = (cfg.vSpeeds.vref ?? 100) * KT;
  /**
   * Crash reason for an impact the contact model attributes to the landing gear, the belly, the
   * prop or a wingtip ("Hard landing", "Gear-up landing", "Prop strike", "Wingtip struck the
   * ground"): those names are kept for landing-like arrivals only — near-level attitude, landing
   * speeds, a sink rate a landing could have, on gentle ground. Anything else (controlled flight
   * into a hillside, a dive, a cliff face) is "Crashed into terrain" / "Crashed on the airfield".
   * Runs once per crash, never in the hot loop.
   */
  function impactReason(reason, groundType) {
    if (reason !== 'Hard landing' && reason !== 'Gear-up landing' && reason !== 'Prop strike' && reason !== 'Wingtip struck the ground') {
      return reason;
    }
    const vel = B.vel;
    attitude();
    const ias = sim.V * Math.sqrt(atm.sigma);
    const sink = -vel.y;
    // local slope of the ground at the deepest contact (finite differences over ±4 m; surfaces
    // included). A landing strut bottoms out a few decimetres deep; metres means a cliff face.
    const gr = gear.result;
    const px = gr.penMax > 0 ? gr.penX : B.pos.x;
    const pz = gr.penMax > 0 ? gr.penZ : B.pos.z;
    const d = 4;
    const hE = world.groundAt(px + d, pz, gTmp).height;
    const hW = world.groundAt(px - d, pz, gTmp).height;
    const hS = world.groundAt(px, pz + d, gTmp).height;
    const hN = world.groundAt(px, pz - d, gTmp).height;
    const gx = (hE - hW) / (2 * d);
    const gz = (hS - hN) / (2 * d);
    const slope = Math.atan(Math.sqrt(gx * gx + gz * gz));
    // airframe velocity into the ground along its normal (n ∝ (−gx, 1, −gz))
    const nl = Math.sqrt(gx * gx + 1 + gz * gz);
    const vIntoGround = -(vel.x * -gx + vel.y + vel.z * -gz) / nl;
    const landingLike =
      ias < 1.45 * vrefMs &&
      Math.abs(att.theta) < 15 * DEG &&
      Math.abs(att.phi) < 30 * DEG &&
      sink < 2 * maxSinkRate &&
      slope < 10 * DEG &&
      vIntoGround < 2 * maxSinkRate &&
      gr.penMax < cfg.gear.maxCompression + 1.5;
    if (landingLike) return reason;
    const t = groundType ?? gCG.type;
    return t === 'runway' || t === 'taxiway' || t === 'apron' ? 'Crashed on the airfield' : 'Crashed into terrain';
  }

  // ---- one physics substep ---------------------------------------------------------------
  function substep() {
    const h = H;
    const pos = B.pos;
    const dAlt = pos.y - atm.h;
    if (!(dAlt < 0.25 && dAlt > -0.25)) isaAt(pos, atm); // (isaAt caches too; this skips the call)
    // ground under the CG: whole-metre query (no boxed arguments; the contact points sample their
    // own ground exactly) — used for the wind profile, ground effect and the contact gate
    world.groundAt(Math.round(pos.x) + 0, Math.round(pos.z) + 0, gCG);
    const agl = pos.y - gCG.height;
    sim.groundAGL = agl;
    // look-ahead ground sample (once per 60 Hz frame): the ground the airframe reaches next — a
    // cliff or a steep ridge ahead opens the contact pass before the nose is inside the rock
    if ((sim.step & 3) === 0) {
      const vx = B.vel.x;
      const vz = B.vel.z;
      const vh = Math.sqrt(vx * vx + vz * vz);
      if (vh > 1) {
        const ahead = (reach + vh * 4 * H + 1) / vh;
        world.groundAt(Math.round(pos.x + vx * ahead) + 0, Math.round(pos.z + vz * ahead) + 0, gLook);
        sim.lookH = gLook.height;
      } else sim.lookH = gCG.height;
    }
    win.t = state.time;
    win.agl = agl - gearHeight;
    wind.step(settings?.wind, windV);
    attitude();

    // control laws need alpha/beta/rates from the previous force evaluation; refresh them cheaply
    airBody();
    {
      const u = -vb.z;
      const w = -vb.y;
      const vx = vb.x;
      const V = Math.sqrt(u * u + vx * vx + w * w);
      sim.V = V;
      const alpha = V > 0.5 ? Math.atan2(w, u) : 0;
      // alpha-dot (filtered) for the downwash-lag pitch damping; meaningless without a real
      // forward airflow (taxiing, a crosswind at standstill swings alpha around wildly)
      let ad = (alpha - sim.alphaPrev) / h;
      ad = u > 15 ? (ad > 3 ? 3 : ad < -3 ? -3 : ad) : 0;
      sim.alphaDot += (ad - sim.alphaDot) * 0.3;
      sim.alphaPrev = alpha;
      sim.alpha = alpha;
      let sb = V > 0.5 ? vx / V : 0;
      sb = sb > 1 ? 1 : sb < -1 ? -1 : sb;
      sim.beta = Math.asin(sb);
      sim.qbar = 0.5 * atm.rho * V * V;
    }
    const vel = B.vel;
    const gs = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
    io.assist = assistOn();
    io.theta = att.theta;
    io.phi = att.phi;
    io.psi = att.psi;
    io.p = -B.omega.z;
    io.q = B.omega.x;
    io.r = -B.omega.y;
    io.alpha = sim.alpha;
    io.beta = sim.beta;
    io.V = sim.V;
    let sg = sim.V > 1 ? (vel.y - windV.y) / sim.V : 0;
    sg = sg > 1 ? 1 : sg < -1 ? -1 : sg;
    io.gamma = Math.asin(sg);
    io.ias = sim.V * Math.sqrt(atm.sigma);
    io.qbar = sim.qbar;
    const gr = gear.result;
    io.onGround = sim.contactNow;
    io.mainsOnGround = gr.mainsContact;
    io.noseOnGround = gr.noseContact && gr.noseLoad > 0.05 * m * G * 0.1;
    io.throttle = sim.throttle;
    io.groundSpeed = gs;
    io.trackPsi = gs > 0.1 ? Math.atan2(vel.x, -vel.z) : att.psi;
    io.posX = pos.x;
    io.posZ = pos.z;
    ain.flap = sim.flapAngle;
    aero.syncFlaps();
    io.alphaPeak = aero.out.alphaPeak;
    io.vs1g = Math.sqrt((2 * m * G) / (RHO0 * S * aero.out.CLmax));
    io.nLoad = sim.nLoad;
    io.trim = sim.trim;
    io.vy = vel.y;
    io.airTime = sim.airTime;
    io.agl = agl - gearHeight;
    // runway pavement under the CG (the flare law forces a sink only where that ends on a runway:
    // never onto a taxiway, an apron or the terminal area)
    io.paved = gCG.type === 'runway';
    io.gearDown = sim.gearPos > 0.98;
    io.flapK = sim.flapAngle >= firstFlap ? 1 : sim.flapAngle / firstFlap;
    // tail height above the ground (tail-strike protection); far away when the contacts are idle
    io.tailAGL = gear.tailPoint && sim.near ? gear.tailPoint.agl : 1e3;
    // on final to a runway end (the flare law's approach band), checked 8 times a second: inside
    // a funnel around an extended centreline (half the width + 20 m, widening by 12 % of the
    // distance before the threshold, up to 3 km out) or over the runway, tracking within ≈ 25° of
    // it (the best-centred end when several qualify); and the level-flight acceleration of the
    // previous step (the law's energy measure)
    sim.apprStep--;
    if (sim.apprStep <= 0) {
      sim.apprStep = 30;
      const list = world.runways ?? runwaysModule;
      if (list !== apprList) packRunways(list);
      let best = -1;
      let bestK = 2;
      const gvx = vel.x;
      const gvz = vel.z;
      const gsq = gvx * gvx + gvz * gvz;
      const gsI = gsq > 25 ? 1 / Math.sqrt(gsq) : 0;
      for (let i = 0; i < apprN; i++) {
        const o = i * APPR_STRIDE;
        const dx = pos.x - apprData[o];
        const dz = pos.z - apprData[o + 1];
        const ux = apprData[o + 2];
        const uz = apprData[o + 3];
        const along = dx * ux + dz * uz;
        const cross = dz * ux - dx * uz;
        const half = apprData[o + 5] + (along < 0 ? -along * 0.12 : 0);
        const kc = (cross < 0 ? -cross : cross) / half;
        const fin = along > -3000 && along < apprData[o + 4] && kc < 1 && (gvx * ux + gvz * uz) * gsI > 0.9;
        if (fin && kc < bestK) {
          best = i;
          bestK = kc;
        }
      }
      sim.apprIdx = best;
      sim.approach = best >= 0;
    }
    // (without any runway list — a world without airports — runway pavement alone counts)
    io.approach = apprN > 0 ? sim.approach : io.paved;
    // the approached runway end in its own frame: distance past the threshold and the wheels'
    // height above its pavement (the law forces a sink only where that still lands on the runway)
    {
      const o = sim.apprIdx * APPR_STRIDE;
      const ok = sim.apprIdx >= 0;
      io.rwyOk = ok;
      io.rwyAlong = ok ? (pos.x - apprData[o]) * apprData[o + 2] + (pos.z - apprData[o + 1]) * apprData[o + 3] : 0;
      io.rwyHgt = ok ? pos.y - gearHeight - apprData[o + 6] : 0;
    }
    io.accAir = sim.accAir;
    laws.update();
    sim.trim = io.trim;

    // actuators (rate limited; written out: a helper returning a number would box it)
    let st = elevRate * h;
    let d = io.elevator - sim.elev;
    sim.elev += d > st ? st : d < -st ? -st : d;
    st = ailRate * h;
    d = io.aileron - sim.ail;
    sim.ail += d > st ? st : d < -st ? -st : d;
    st = rudRate * h;
    d = io.rudder - sim.rud;
    sim.rud += d > st ? st : d < -st ? -st : d;
    // nosewheel steering actuator: centres twice as fast as it deflects
    d = io.steer - sim.steer;
    st = (io.steer * sim.steer <= 0 || (io.steer < 0 ? -io.steer : io.steer) < (sim.steer < 0 ? -sim.steer : sim.steer) ? 6 : 3) * h;
    sim.steer += d > st ? st : d < -st ? -st : d;
    st = sbRate * h;
    d = (hasSpeedbrake ? sim.sbCmd : 0) - sim.sb;
    sim.sb += d > st ? st : d < -st ? -st : d;
    st = flapRate * h;
    d = flapDetents[sim.flapIdx] - sim.flapAngle;
    sim.flapAngle += d > st ? st : d < -st ? -st : d;
    if (retractable) {
      st = gearRate * h;
      d = (sim.gearCmd ? 1 : 0) - sim.gearPos;
      sim.gearPos += d > st ? st : d < -st ? -st : d;
    } else sim.gearPos = 1;

    // engine
    ein.h = h;
    ein.thr = sim.throttle;
    ein.V = sim.V;
    ein.sigma = atm.sigma;
    ein.mach = sim.V / atm.a;
    ein.idleMode = idleMode();
    engine.step();

    // aero + thrust (body)
    sim.spoiler = sim.contactNow && sim.sb > 0 && sim.throttle < 0.3 ? sim.sb : 0;
    sim.hWing = agl + wingY;
    bodyForces();

    // to world: forces, angular velocity (rotation matrix of the attitude, inlined)
    const q = B.quat;
    {
      const x = q.x;
      const y = q.y;
      const z = q.z;
      const w = q.w;
      M3.xx = 1 - 2 * (y * y + z * z);
      M3.xy = 2 * (x * y - w * z);
      M3.xz = 2 * (x * z + w * y);
      M3.yx = 2 * (x * y + w * z);
      M3.yy = 1 - 2 * (x * x + z * z);
      M3.yz = 2 * (y * z - w * x);
      M3.zx = 2 * (x * z - w * y);
      M3.zy = 2 * (y * z + w * x);
      M3.zz = 1 - 2 * (x * x + y * y);
    }
    const fW = B.fW;
    fW.x = M3.xx * fB.x + M3.xy * fB.y + M3.xz * fB.z;
    fW.y = M3.yx * fB.x + M3.yy * fB.y + M3.yz * fB.z;
    fW.z = M3.zx * fB.x + M3.zy * fB.y + M3.zz * fB.z;
    // aero + thrust acceleration along the air path (no gravity, no ground), out of ground
    // effect: the deceleration the aircraft would have flying level in free air — the flare law
    // tells a powered low pass from a landing by it (a C172 at approach power floats in ground
    // effect; that is not a low pass)
    {
      const Va = sim.V > 1 ? sim.V : 1;
      const hw = sim.hWing;
      let r = (16 * (hw > 0.3 ? hw : 0.3)) / b;
      r *= r;
      const phiGE = hw < b ? r / (1 + r) : 1;
      const CL = aero.out.CL;
      const dGE = sim.qbar * S * aeroK * CL * CL * (1 - phiGE); // induced drag the ground saves (N)
      sim.accAir = ((fW.x * (vel.x - windV.x) + fW.y * (vel.y - windV.y) + fW.z * (vel.z - windV.z)) / Va - dGE) / m;
    }
    const tW = B.tW;
    tW.x = 0;
    tW.y = 0;
    tW.z = 0;
    const om = B.omega;
    B.wW.x = M3.xx * om.x + M3.xy * om.y + M3.xz * om.z;
    B.wW.y = M3.yx * om.x + M3.yy * om.y + M3.yz * om.z;
    B.wW.z = M3.zx * om.x + M3.zy * om.y + M3.zz * om.z;

    // ground contacts, only when the airframe can reach the ground: under the CG (the ground
    // within the airframe's reach is at most `reach` higher on natural slopes) or just ahead
    let contact = false;
    const lookAGL = pos.y - sim.lookH;
    sim.near = agl < 2 * reach + 2 || lookAGL < reach + 2;
    if (sim.near) {
      gearIn.h = h;
      // rising ground just ahead: every contact point samples its ground afresh
      gearIn.fresh = lookAGL < reach + 2 && sim.lookH > gCG.height + 2;
      gearIn.brake = state.parkingBrake ? 1 : sim.brake;
      gearIn.steerAngle = sim.steer * io.steerMax;
      gearIn.gearDown = sim.gearPos > 0.98;
      const res = gear.compute(B, gearIn);
      contact = res.anyWheel || res.anyPoint;
      if (res.waterContact) return crash(ditchReason(pos.x, pos.z));
      if (res.crash) return crash(impactReason(res.crash, res.groundType));
      state.scraping = res.scraping;
      if (res.newWheelContact && sim.wheelAirTime > 0.3 && !sim.silent) {
        const vs = vel.y;
        if (-vs > maxSinkRate) return crash(impactReason('Hard landing', res.groundType));
        sim.pendingTouchdown = { verticalSpeed: vs, groundSpeed: gs, groundType: res.groundType };
      }
      // taxiing: at walking pace the tyres keep the airframe on its kinematic path (yaw rate =
      // speed × tan(nosewheel angle) / wheelbase, reached with a 0.15 s tyre lag) — a heavy jet
      // answers the tiller in about a second and stops turning within a few degrees when it is
      // centred, instead of sliding on its nose tyre
      if (res.noseContact && res.mainsContact) {
        const vFwd = -(vel.x * M3.xz + vel.z * M3.zz);
        const av = vFwd < 0 ? -vFwd : vFwd;
        if (av < 10) {
          const w = av < 6 ? 1 : (10 - av) / 4;
          const rKin = (vFwd * Math.tan(gearIn.steerAngle)) / wheelbase; // nose right +
          mB.y += (yawInertia * (-rKin - B.omega.y) * w) / 0.15;
        }
      }
    } else {
      gear.idle();
      state.scraping = false;
    }
    sim.contactNow = contact;
    sim.airTime = contact ? 0 : sim.airTime + h;
    // time since any WHEEL touched: a tail scrape before the mains touch still gives a touchdown
    sim.wheelAirTime = gear.result.anyWheel ? 0 : sim.wheelAirTime + h;

    // load factor (specific force along body up, without gravity)
    sim.nLoad = (fW.x * M3.xy + fW.y * M3.yy + fW.z * M3.zy) / (m * G);

    // torques: contacts (world) → body (transpose of the rotation)
    mB.x += M3.xx * tW.x + M3.yx * tW.y + M3.zx * tW.z;
    mB.y += M3.xy * tW.x + M3.yy * tW.y + M3.zy * tW.z;
    mB.z += M3.xz * tW.x + M3.yz * tW.y + M3.zz * tW.z;
    fW.y -= m * G;

    // integrate (semi-implicit Euler)
    const ox = om.x;
    const oy = om.y;
    const oz = om.z;
    const dwx = (mB.x - (Iz - Iy) * oy * oz) / Ix;
    const dwy = (mB.y - (Ix - Iz) * oz * ox) / Iy;
    const dwz = (mB.z - (Iy - Ix) * ox * oy) / Iz;
    om.x += dwx * h;
    om.y += dwy * h;
    om.z += dwz * h;
    vel.x += (fW.x / m) * h;
    vel.y += (fW.y / m) * h;
    vel.z += (fW.z / m) * h;
    pos.x += vel.x * h;
    pos.y += vel.y * h;
    pos.z += vel.z * h;
    {
      const qx = q.x;
      const qy = q.y;
      const qz = q.z;
      const qw = q.w;
      const hh = 0.5 * h;
      const nx = qx + hh * (qw * om.x + qy * om.z - qz * om.y);
      const ny = qy + hh * (qw * om.y + qz * om.x - qx * om.z);
      const nz = qz + hh * (qw * om.z + qx * om.y - qy * om.x);
      const nw = qw + hh * (-qx * om.x - qy * om.y - qz * om.z);
      const il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
      q.x = nx * il;
      q.y = ny * il;
      q.z = nz * il;
      q.w = nw * il;
    }

    // obstacles: tested whenever any part of the airframe has moved ~0.3 m since the last test
    // (translation + rotation × size: every substep at 70 m/s, rarely while parked) and at least
    // every 0.5 s (moving obstacles)
    sim.step++;
    const om2 = om.x * om.x + om.y * om.y + om.z * om.z;
    sim.obsMotion += (Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z) + Math.sqrt(om2) * boundR) * h;
    sim.obsTime += h;
    if ((sim.obsMotion >= 0.3 || sim.obsTime >= 0.5) && world.obstacles && world.obstacles.length) {
      sim.obsMotion = 0;
      sim.obsTime = 0;
      // broad phase: one sphere around the whole airframe, at whole-metre coordinates (small
      // integers: no boxed arguments; the radius covers the rounding); the per-part spheres are
      // only tested when it touches something
      if (world.collide(Math.round(pos.x) | 0, Math.round(pos.y) | 0, Math.round(pos.z) | 0, broadR)) checkObstacles();
    }
    state.time += h;
  }

  const sp = new THREE.Vector3();
  /** Per-part spheres (fuselage, wings, tails) after a broad-phase hit: crash on the first hit. */
  function checkObstacles() {
    const p = B.pos;
    const spheres = cfg.spheres;
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      sp.set(s.x, s.y, s.z).applyQuaternion(B.quat).add(p);
      const hit = world.collide(sp.x, sp.y, sp.z, s.r);
      if (!hit) continue;
      if (sim.ignoreNames.length && isIgnored(hit)) continue;
      crash(`Collided with ${hit.label || hit.name || 'an obstacle'}`);
      return;
    }
  }

  function isIgnored(hit) {
    const dx = B.pos.x - sim.spawnX;
    const dz = B.pos.z - sim.spawnZ;
    if (dx * dx + dz * dz > 150 * 150) {
      sim.ignoreNames.length = 0;
      return false;
    }
    return sim.ignoreNames.includes(hit.name);
  }

  // ---- controls → commands ----------------------------------------------------------------
  function readControls(ctl) {
    // (Math.min/max are compiled inline; a clamp() helper might box its result)
    io.pitchIn = Math.min(Math.max(+ctl.pitch || 0, -1), 1);
    io.rollIn = Math.min(Math.max(+ctl.roll || 0, -1), 1);
    io.yawIn = Math.min(Math.max(+ctl.yaw || 0, -1), 1);
    io.trimIn = Math.min(Math.max(+ctl.trim || 0, -1), 1);
    sim.throttle = Math.min(Math.max(Number.isFinite(ctl.throttle) ? ctl.throttle : sim.throttle, 0), 1);
    sim.brake = Math.min(Math.max(+ctl.brake || 0, 0), 1);
    sim.sbCmd = hasSpeedbrake ? Math.min(Math.max(+ctl.speedbrake || 0, 0), 1) : 0;
    state.parkingBrake = !!ctl.parkingBrake;
    if (ctl.lightsOn !== undefined) state.lightsOn = !!ctl.lightsOn;
    // flaps: level command (index into flapDetents)
    if (Number.isFinite(ctl.flapsDetent)) {
      const idx = clamp(Math.round(ctl.flapsDetent), 0, cfg.flapDetents.length - 1);
      if (idx !== sim.flapIdx) {
        sim.flapIdx = idx;
        emit('aircraft:flaps', { detent: idx, angle: cfg.flapDetents[idx] });
      }
    }
    // gear: edge-triggered so a refused "up" on the ground does not retract later by itself
    if (ctl.gearDown !== undefined && !!ctl.gearDown !== sim.prevCtlGear) {
      sim.prevCtlGear = !!ctl.gearDown;
      if (cfg.retractableGear) {
        const want = !!ctl.gearDown;
        const wow = sim.contactNow && gear.result.anyWheel;
        if (want !== sim.gearCmd && (want || !wow)) {
          sim.gearCmd = want;
          emit('aircraft:gear', { down: want });
        }
      }
    }
  }

  // ---- derived (per frame) state ----------------------------------------------------------
  function derive() {
    attitude();
    const vel = B.vel;
    state.heading = (((att.psi * RAD) % 360) + 360) % 360;
    state.pitch = att.theta * RAD;
    state.roll = att.phi * RAD;
    const V = sim.V;
    state.airspeed = V;
    state.ias = V * Math.sqrt(atm.sigma);
    state.mach = V / atm.a;
    state.density = atm.rho;
    state.groundSpeed = Math.sqrt(vel.x * vel.x + vel.z * vel.z);
    state.verticalSpeed = vel.y;
    state.altitudeMSL = B.pos.y;
    // like real vanes: meaningless at taxi speeds (a crosswind at standstill is not 40° of AoA)
    const vaneV = sim.contactNow ? 15 : 2;
    state.aoa = V > vaneV ? sim.alpha * RAD : 0;
    state.sideslip = V > vaneV ? sim.beta * RAD : 0;
    state.gForce = sim.nLoad;
    state.throttle = sim.throttle;
    state.engineRpm = engine.state.rpm;
    state.thrust = engine.state.thrust;
    state.afterburner = engine.state.afterburner;
    state.flapsDetent = sim.flapIdx;
    state.flapsAngle = sim.flapAngle;
    state.flaps = sim.flapAngle / maxFlap;
    state.gearDown = sim.gearCmd;
    state.gearPosition = sim.gearPos;
    for (let i = 0; i < nWheels; i++) state.gearCompression[i] = gear.wheels[i].compression;
    state.steering = sim.steer;
    state.brake = state.parkingBrake ? 1 : sim.brake;
    state.speedbrake = sim.sb;
    state.surfaces.elevator = sim.elev;
    state.surfaces.aileron = sim.ail;
    state.surfaces.rudder = sim.rud;
    state.trim = sim.trim;
    state.onGround = sim.contactNow;
    state.groundType = gCG.type;
    state.assistMode = io.mode;
    state.headingHold = io.headingHold;
    ain.flap = sim.flapAngle;
    aero.syncFlaps();
    state.stallSpeed = Math.sqrt((2 * m * G) / (RHO0 * S * aero.out.CLmax));
    // AGL of the lowest gear/airframe point (world-up row of the rotation matrix)
    const q = B.quat;
    const ryx = 2 * (q.x * q.y + q.w * q.z);
    const ryy = 1 - 2 * (q.x * q.x + q.z * q.z);
    const ryz = 2 * (q.y * q.z - q.w * q.x);
    let low = Infinity;
    const useWheels = sim.gearPos > 0.98;
    if (useWheels) {
      for (let i = 0; i < nWheels; i++) {
        const w = gear.wheels[i];
        const y = ryx * w.bx + ryy * w.by + ryz * w.bz;
        if (y < low) low = y;
      }
    } else {
      for (let i = 0; i < gear.points.length; i++) {
        const p = gear.points[i];
        const y = ryx * p.x + ryy * p.y + ryz * p.z;
        if (y < low) low = y;
      }
    }
    const aglLow = B.pos.y + low - gCG.height;
    state.altitudeAGL = aglLow > 0 ? aglLow : 0;
    // stall
    const airborne = !sim.contactNow;
    const ap = aero.out.alphaPeak;
    const aoa = sim.alpha;
    // stall warning 3° (FBW 4°) short of the stall; with the AoA protection active (assist or
    // FBW) only once the AoA overruns the protection limit by 0.5° — holding the AoA at the
    // limit in a steep turn or a flare is the protection working, not an approaching stall
    let warnAt = ap - (fbw ? 4 : 3) * DEG;
    const protAt = ap - alphaMargin + 0.5 * DEG;
    const prot = fbw || assistOn();
    if (prot && protAt > warnAt) warnAt = protAt;
    // … but near the ground it warns when the protection no longer holds the aircraft up: below
    // the 1 g stall speed between 3 and 300 m (whatever limits the AoA: the protection or the
    // landing attitude cap — the last metres are the hold-off, in ground effect), or at the AoA
    // limit below 60 m sinking faster than 3 m/s — a mush toward the ground is an approaching
    // stall, not the protection working (high up, full aft stick at the limit stays silent)
    const lowAgl = state.altitudeAGL;
    const mush = prot && ((lowAgl > 3 && lowAgl < 300 && state.ias < state.stallSpeed) || (lowAgl < 60 && vel.y < -3 && aoa > ap - alphaMargin - 0.5 * DEG));
    state.stallWarning = airborne && !state.crashed && V > 5 && (aoa > warnAt || mush);
    const stallNow = airborne && !state.crashed && V > 5 && (sim.stall ? aoa > ap - 1 * DEG : aoa > ap);
    if (stallNow !== sim.stall) {
      sim.stall = stallNow;
      emit('aircraft:stall', { stall: stallNow });
    }
    state.stall = sim.stall;
  }

  // ---- public API ------------------------------------------------------------------------
  function update(dt, controls) {
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    if (state.crashed) {
      state.time += dt;
      return;
    }
    readControls(controls ?? NO_CONTROLS);
    sim.acc += dt;
    while (sim.acc >= H - 1e-9) {
      sim.acc -= H;
      substep();
      if (state.crashed) break;
    }
    derive();
    if (sim.pendingTouchdown && !state.crashed) {
      const td = sim.pendingTouchdown;
      sim.pendingTouchdown = null;
      const payload = {
        verticalSpeed: td.verticalSpeed,
        groundSpeed: td.groundSpeed,
        ias: state.ias,
        pitch: state.pitch,
        heading: state.heading,
        x: B.pos.x,
        z: B.pos.z,
        groundType: td.groundType,
      };
      if (td.groundType === 'runway') payload.runway = findRunway();
      emit('aircraft:touchdown', payload);
    }
  }

  /**
   * Runway under the aircraft (touchdown events only — not in the hot loop): the RUNWAYS entry
   * best aligned with the heading ({airport, id, headingTrue, threshold, …}), or {airport, id: null}
   * on runway pavement the airports module does not know.
   */
  function findRunway() {
    const lookup = typeof world.runwayAt === 'function' ? world.runwayAt.bind(world) : runwayAtModule;
    let rw = null;
    try {
      rw = lookup ? lookup(B.pos.x, B.pos.z, state.heading) : null;
    } catch {
      rw = null;
    }
    if (rw) return rw;
    for (const s of world.surfaces || []) {
      let r = null;
      try {
        r = s.sample(B.pos.x, B.pos.z);
      } catch {
        r = null;
      }
      if (r && r.type === 'runway') return { airport: s.airport ?? null, id: null, name: s.name };
    }
    return { airport: null, id: null };
  }

  /** Common reset of everything that is not position/attitude. */
  function resetCommon(spawn) {
    state.crashed = false;
    state.crashReason = null;
    state.scraping = false;
    state.stall = false;
    state.stallWarning = false;
    state.time = 0;
    state.lightsOn = true;
    sim.acc = 0;
    sim.stall = false;
    sim.step = 0;
    sim.obsMotion = 1;
    sim.obsTime = 0;
    sim.pendingTouchdown = null;
    sim.elev = 0;
    sim.ail = 0;
    sim.rud = 0;
    sim.steer = 0;
    sim.sb = 0;
    sim.sbCmd = 0;
    sim.brake = 0;
    sim.nLoad = 1;
    sim.alphaDot = 0;
    sim.spoiler = 0;
    sim.accAir = 0;
    sim.approach = false;
    sim.apprStep = 0;
    sim.apprIdx = -1;
    atm.h = NaN;
    B.omega.set(0, 0, 0);
    gear.reset();
    const nFlaps = cfg.flapDetents.length;
    const generic = clamp(Math.round(spawn.flaps ?? 0), 0, 3);
    sim.flapIdx = clamp(cfg.flapMap?.[generic] ?? generic, 0, nFlaps - 1);
    sim.flapAngle = cfg.flapDetents[sim.flapIdx];
    sim.lastFlapEmit = sim.flapIdx;
  }

  function placeOnGround(spawn) {
    const hdg = (spawn.heading ?? 0) * DEG;
    world.groundAt(spawn.x, spawn.z, gCG);
    B.pos.set(spawn.x, gCG.height + cfg.gearHeight, spawn.z);
    euler.set(0, -hdg, 0, 'YXZ');
    B.quat.setFromEuler(euler);
    B.vel.set(0, 0, 0);
    B.omega.set(0, 0, 0);
  }

  function reset(spawn = {}) {
    spawn = { x: 0, z: 0, alt: 0, heading: 0, onGround: true, speed: 0, flaps: 0, gearDown: true, throttle: 0, ...spawn };
    resetCommon(spawn);
    sim.silent = true;
    sim.spawnX = spawn.x;
    sim.spawnZ = spawn.z;
    const hdg = spawn.heading * DEG;
    windV.set(0, 0, 0);
    if (spawn.onGround) {
      sim.gearCmd = true;
      sim.gearPos = 1;
      sim.prevCtlGear = true;
      sim.throttle = clamp(spawn.throttle ?? 0, 0, 1);
      sim.trim = cfg.takeoffTrim ?? 0;
      state.parkingBrake = spawn.parkingBrake ?? /gate|park|apron/i.test(spawn.id ?? '');
      placeOnGround(spawn);
      isaAt(B.pos, atm);
      engine.setSteady(sim.throttle, 0, atm.sigma, 0);
      sim.contactNow = true;
      sim.airTime = 0;
      sim.wheelAirTime = 0;
      // settle on the struts with the brakes on (no bounce, no creep at start)
      const pb = state.parkingBrake;
      state.parkingBrake = true;
      laws.reset(0, 0, hdg, spawn.x, spawn.z);
      const neutral = io;
      neutral.pitchIn = 0;
      neutral.rollIn = 0;
      neutral.yawIn = 0;
      neutral.trimIn = 0;
      for (let i = 0; i < 360; i++) {
        substep();
        if (state.crashed) break;
      }
      state.crashed = false;
      state.crashReason = null;
      state.parkingBrake = pb;
      B.vel.set(0, 0, 0);
      B.omega.set(0, 0, 0);
      B.pos.x = spawn.x;
      B.pos.z = spawn.z;
      sim.trim = cfg.takeoffTrim ?? 0;
      sim.elev = 0;
      sim.ail = 0;
      sim.rud = 0;
      sim.steer = 0;
      sim.alphaDot = 0;
      attitude();
      laws.reset(att.theta, 0, att.psi, spawn.x, spawn.z);
    } else {
      const gearDown = cfg.retractableGear ? spawn.gearDown !== false : true;
      sim.gearCmd = gearDown;
      sim.gearPos = gearDown ? 1 : 0;
      sim.prevCtlGear = gearDown;
      state.parkingBrake = false;
      trimAir(spawn, hdg);
      sim.contactNow = false;
      sim.airTime = 10;
      sim.wheelAirTime = 10;
      attitude();
      laws.reset(att.theta, 0, att.psi, spawn.x, spawn.z);
    }
    state.time = 0;
    sim.acc = 0;
    sim.step = 0;
    // obstacles we already overlap at the spawn point (gate, jet bridge…) don't count as crashes
    sim.ignoreNames.length = 0;
    if (world.obstacles && world.obstacles.length) {
      for (const s of cfg.spheres) {
        sp.set(s.x, s.y, s.z).applyQuaternion(B.quat).add(B.pos);
        const hit = world.collide(sp.x, sp.y, sp.z, s.r);
        if (hit && !sim.ignoreNames.includes(hit.name)) sim.ignoreNames.push(hit.name);
      }
    }
    sim.silent = false;
    derive();
  }

  // ---- trim solver (air spawns): level, unaccelerated flight -------------------------------
  const trimRes = [0, 0, 0];
  function residuals(alpha, de, T, Vt, hdg) {
    euler.set(alpha, -hdg, 0, 'YXZ');
    B.quat.setFromEuler(euler);
    // air-relative velocity along the heading (level), ground velocity adds the wind
    B.vel.set(Math.sin(hdg) * Vt + windV.x, windV.y, -Math.cos(hdg) * Vt + windV.z);
    B.omega.set(0, 0, 0);
    sim.elev = 0;
    sim.trim = de;
    engine.state.thrust = T;
    engine.state.yawMoment = 0;
    engine.state.rollMoment = 0;
    sim.spoiler = 0;
    sim.hWing = B.pos.y - gCG.height + wingY;
    sim.alphaDot = 0;
    bodyForces();
    v2.copy(fB).applyQuaternion(B.quat);
    v2.y -= m * G;
    // along-track (horizontal, heading direction) and vertical force, pitching moment
    trimRes[0] = (v2.x * Math.sin(hdg) - v2.z * Math.cos(hdg)) / (m * G);
    trimRes[1] = v2.y / (m * G);
    trimRes[2] = mB.x / (0.5 * atm.rho * Vt * Vt * S * c);
    return trimRes;
  }

  function trimAir(spawn, hdg) {
    B.pos.set(spawn.x, spawn.alt, spawn.z);
    world.groundAt(spawn.x, spawn.z, gCG);
    isaAt(B.pos, atm);
    wind.sample(0, B.pos.y - gCG.height - cfg.gearHeight, settings?.wind, windV);
    aero.setFlaps(sim.flapAngle);
    const vsIas = Math.sqrt((2 * m * G) / (RHO0 * S * aero.out.CLmax));
    // type-appropriate cruise speed for generic (C172-friendly) cruise spawns
    const kindSpeed = spawn.speedKind === 'cruise' ? (cfg.spawnSpeeds?.cruise ?? 0) * KT : 0;
    const ias = Math.max(spawn.speed || 0, kindSpeed, 1.3 * vsIas);
    const Vt = ias / Math.sqrt(atm.sigma);
    const qbar = 0.5 * atm.rho * Vt * Vt;
    const a = cfg.aero;
    let alpha = clamp((m * G) / (qbar * S) - aero.out.CL0, -0.5, 1.5) / a.CLa;
    let de = 0;
    let T = qbar * S * (a.CD0 + 0.05);
    const x = [alpha, de, T];
    const J = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const r0 = [0, 0, 0];
    for (let it = 0; it < 40; it++) {
      const r = residuals(x[0], x[1], x[2], Vt, hdg);
      r0[0] = r[0];
      r0[1] = r[1];
      r0[2] = r[2];
      if (Math.abs(r0[0]) < 1e-7 && Math.abs(r0[1]) < 1e-7 && Math.abs(r0[2]) < 1e-7) break;
      const steps = [1e-4, 1e-4, Math.max(1, x[2] * 1e-4)];
      for (let j = 0; j < 3; j++) {
        const save = x[j];
        x[j] = save + steps[j];
        const rj = residuals(x[0], x[1], x[2], Vt, hdg);
        for (let i = 0; i < 3; i++) J[i][j] = (rj[i] - r0[i]) / steps[j];
        x[j] = save;
      }
      const d = solve3(J, r0);
      if (!d) break;
      x[0] -= clamp(d[0], -3 * DEG, 3 * DEG);
      x[1] -= clamp(d[1], -0.2, 0.2);
      x[2] -= clamp(d[2], -m * G * 0.2, m * G * 0.2);
      x[1] = clamp(x[1], -1, 1);
      x[2] = Math.max(x[2], -m * G);
    }
    alpha = x[0];
    de = x[1];
    T = x[2];
    // throttle that gives this thrust in the steady state
    const mach = Vt / atm.a;
    let lo = 0;
    let hi = 1;
    sim.contactNow = false;
    const im = idleMode();
    if (engine.steadyThrust(1, Vt, atm.sigma, mach, im) <= T) lo = hi = 1;
    else if (engine.steadyThrust(0, Vt, atm.sigma, mach, im) >= T) lo = hi = 0;
    else {
      for (let i = 0; i < 40; i++) {
        const mid = 0.5 * (lo + hi);
        if (engine.steadyThrust(mid, Vt, atm.sigma, mach, im) < T) lo = mid;
        else hi = mid;
      }
    }
    sim.throttle = 0.5 * (lo + hi);
    // final state: level at alpha, elevator neutral, trim carries the moment
    residuals(alpha, de, T, Vt, hdg);
    engine.setSteady(sim.throttle, Vt, atm.sigma, mach, im);
    sim.trim = de;
    sim.elev = 0;
    sim.V = Vt;
    sim.alpha = alpha;
    sim.alphaPrev = alpha;
    sim.alphaDot = 0;
    sim.beta = 0;
  }

  return {
    state,
    reset,
    update,
    /** Internal handles for tests and the sandbox (not part of the contract). */
    debug: { sim, io, aero, engine, gear, atm, laws, H },
  };
}

function solve3(A, r) {
  const [a, b, c] = A[0];
  const [d, e, f] = A[1];
  const [g, h, i] = A[2];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-14) return null;
  const x = (r[0] * (e * i - f * h) - b * (r[1] * i - f * r[2]) + c * (r[1] * h - e * r[2])) / det;
  const y = (a * (r[1] * i - f * r[2]) - r[0] * (d * i - f * g) + c * (d * r[2] - r[1] * g)) / det;
  const z = (a * (e * r[2] - r[1] * h) - b * (d * r[2] - r[1] * g) + r[0] * (d * h - e * g)) / det;
  return [x, y, z];
}

export { H as SUBSTEP, KT };
