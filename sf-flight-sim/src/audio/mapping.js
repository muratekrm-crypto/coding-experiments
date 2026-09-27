// Pure mapping from flight state + listener geometry to synthesis parameters. No WebAudio here:
// every curve is unit-tested in Node. The audio system calls, once per frame:
//   readState()   robust snapshot of the flight state (missing fields → sensible defaults)
//   computeView() listener geometry: interior / near / spectator, distance, pan, doppler, directivity
//   computeFrame() all voice parameters + discrete events (gear locks, afterburner light-off)
import { clamp, clamp01, finite, lerp, smoothstep, valueNoise1D } from './dsp.js';

const KT = 0.514444; // m/s per knot
export const SPEED_OF_SOUND = 343;

/** Mutable per-aircraft memory for the mapping (smoothers, hysteresis, previous values). */
export function createFrameState() {
  return {
    time: 0,
    rpmLag: null,
    prevGear: null,
    prevFlaps: null,
    gearRun: 0,
    flapRun: 0,
    overspeed: false,
    prevAb: 0,
    camValid: false,
    camX: 0,
    camY: 0,
    camZ: 0,
    cvx: 0,
    cvy: 0,
    cvz: 0,
    doppler: null,
    modeChanged: true,
  };
}

/** Output object reused every frame. */
export function createFrame() {
  return { engine: {}, airframe: {}, mech: {}, warn: {}, mix: {}, dirw: {}, ambient: { level: 0 }, events: [] };
}

/**
 * Sound-relevant snapshot of a flight state (SI units, degrees for angles).
 * Falls back gracefully when fields are missing (e.g. placeholder flight model).
 */
export function readState(st, profile, fs, dt, o = {}) {
  const vel = st.velocity;
  const throttle = clamp01(finite(st.throttle, 0));
  let rpm01 = finite(st.engineRpm, NaN);
  if (!Number.isFinite(rpm01)) {
    // No engine model: spool toward a throttle-derived target with engine-typical lag.
    const target = profile.idleRpm01 + (1 - profile.idleRpm01) * throttle;
    if (fs.rpmLag === null) fs.rpmLag = target;
    const tau = target > fs.rpmLag ? profile.spoolUp : profile.spoolDown;
    if (dt > 0) fs.rpmLag += (target - fs.rpmLag) * (1 - Math.exp(-dt / tau));
    rpm01 = fs.rpmLag;
  }
  o.crashed = !!st.crashed;
  o.rpm01 = clamp(rpm01, 0, 1.15);
  o.running = !o.crashed && o.rpm01 > 0.02;
  o.throttle = throttle;
  o.afterburner = clamp01(finite(st.afterburner, 0));
  const speed = vel ? Math.hypot(finite(vel.x), finite(vel.y), finite(vel.z)) : 0;
  o.tas = Math.max(0, finite(st.airspeed, speed));
  o.ias = Math.max(0, finite(st.ias, o.tas));
  o.mach = Math.max(0, finite(st.mach, o.tas / 340));
  o.aoa = finite(st.aoa, 0);
  o.sideslip = finite(st.sideslip, 0);
  o.gForce = finite(st.gForce, 1);
  o.onGround = !!st.onGround;
  o.groundType = typeof st.groundType === 'string' ? st.groundType : 'runway';
  o.groundSpeed = Math.max(0, finite(st.groundSpeed, vel ? Math.hypot(finite(vel.x), finite(vel.z)) : 0));
  // boolean, 0..1 intensity, or a truthy tag ('belly', 'wingtip') depending on the flight model
  o.scraping = typeof st.scraping === 'number' ? clamp01(finite(st.scraping, 0)) : st.scraping ? 1 : 0;
  o.stallWarning = !!st.stallWarning;
  o.stall = !!st.stall;
  o.gearPosition = clamp01(finite(st.gearPosition, st.gearDown === false ? 0 : 1));
  o.gearDown = typeof st.gearDown === 'boolean' ? st.gearDown : o.gearPosition > 0.5;
  o.flaps = clamp01(finite(st.flaps, 0));
  o.speedbrake = clamp01(finite(st.speedbrake, 0));
  o.agl = finite(st.altitudeAGL, 0);
  o.vs = finite(st.verticalSpeed, vel ? finite(vel.y) : 0);
  o.roll = finite(st.roll, 0);
  o.pitch = finite(st.pitch, 0);
  o.heading = finite(st.heading, 0);
  return o;
}

// ---------------------------------------------------------------------------------------------
// Listener geometry
// ---------------------------------------------------------------------------------------------

/** Distance attenuation for spectator cameras: ≈ −5 dB per doubling, capped close in. */
export function distanceGain(d, ref) {
  return clamp((ref / Math.max(d, 1)) ** 0.85, 0, 2);
}

/** Air absorption: low-pass cutoff falling with distance (≈ 15 kHz at 50 m, 2.4 kHz at 1 km). */
export function airAbsorptionHz(d) {
  return clamp(22000 / (1 + Math.max(0, d) / 120), 350, 20000);
}

/**
 * Doppler factor f'/f for a source moving with vs (m/s, positive = away from the listener) and a
 * listener moving with vl (positive = toward the source), both along the line of sight.
 */
export function dopplerFactor(vlToward, vsAway, c = SPEED_OF_SOUND) {
  const vl = clamp(vlToward, -0.8 * c, 0.8 * c);
  const vs = clamp(vsAway, -0.8 * c, 0.8 * c);
  return clamp((c + vl) / (c + vs), 0.5, 2);
}

/** Maps a camera mode to a listening situation. */
export function listenerMode(cameraMode, distance) {
  if (cameraMode === 'cockpit' || distance < 2.5) return 'interior';
  if (cameraMode === 'chase' || cameraMode === 'orbit') return 'near';
  if (cameraMode === 'tower' || cameraMode === 'flyby' || cameraMode === 'replay') return 'spectator';
  return distance < 120 ? 'near' : 'spectator';
}

/**
 * Listener geometry.
 * @param {{x,y,z, rx,ry,rz}} cam camera world position and right axis
 * @param {{x,y,z, vx,vy,vz, fx,fy,fz}} src aircraft position, velocity and nose direction
 * @param {string} cameraMode ctx.cameraMode
 */
export function computeView(cam, src, cameraMode, fs, dt, o = {}) {
  // Camera velocity by finite difference (smoothed). Cuts / teleports reset it and snap doppler.
  let cut = fs.modeChanged || !fs.camValid;
  if (fs.camValid && dt > 0) {
    const ivx = (cam.x - fs.camX) / dt;
    const ivy = (cam.y - fs.camY) / dt;
    const ivz = (cam.z - fs.camZ) / dt;
    if (Math.hypot(ivx, ivy, ivz) > 400) {
      fs.cvx = fs.cvy = fs.cvz = 0;
      cut = true;
    } else {
      const k = 1 - Math.exp(-dt / 0.12);
      fs.cvx += (ivx - fs.cvx) * k;
      fs.cvy += (ivy - fs.cvy) * k;
      fs.cvz += (ivz - fs.cvz) * k;
    }
  }
  fs.camX = cam.x;
  fs.camY = cam.y;
  fs.camZ = cam.z;
  fs.camValid = true;

  const dx = src.x - cam.x;
  const dy = src.y - cam.y;
  const dz = src.z - cam.z;
  const dist = Math.hypot(dx, dy, dz);
  const inv = dist > 1e-6 ? 1 / dist : 0;
  const nx = dx * inv;
  const ny = dy * inv;
  const nz = dz * inv;
  const mode = listenerMode(cameraMode, dist);
  o.mode = mode;
  o.distance = dist;
  o.pan = mode === 'interior' ? 0 : clamp(nx * cam.rx + ny * cam.ry + nz * cam.rz, -1, 1);
  // +1: listener straight ahead of the nose, −1: straight behind the tail
  o.dir = mode === 'interior' ? 0 : clamp(-(src.fx * nx + src.fy * ny + src.fz * nz), -1, 1);
  const target =
    mode === 'spectator'
      ? dopplerFactor(fs.cvx * nx + fs.cvy * ny + fs.cvz * nz, src.vx * nx + src.vy * ny + src.vz * nz)
      : 1;
  if (fs.doppler === null || cut || dt <= 0) fs.doppler = target;
  else fs.doppler += (target - fs.doppler) * (1 - Math.exp(-dt / 0.08));
  o.doppler = fs.doppler;
  o.cut = cut;
  fs.modeChanged = false;
  return o;
}

/** Forward/aft/side radiation weights from the listener direction (engines are directional). */
export function directivityWeights(view, o = {}) {
  if (view.mode === 'interior') {
    o.front = 1;
    o.rear = 1;
    o.side = 1;
    return o;
  }
  const d = view.mode === 'near' ? view.dir * 0.6 : view.dir;
  const f = (1 + d) / 2; // 1 = in front
  o.front = 0.3 + 0.7 * f ** 1.3;
  o.rear = 0.35 + 0.65 * (1 - f) ** 1.2;
  o.side = 0.65 + 0.35 * (1 - Math.abs(d));
  return o;
}

/** View-dependent bus levels. */
export function mixParams(view, profile, o = {}) {
  const d = view.distance;
  o.cockpitHz = profile.cockpitHz;
  o.radioGain = 1;
  if (view.mode === 'interior') {
    o.intGain = 1;
    o.extGain = 0;
    o.warnGain = 1;
    o.airHz = 20000;
    o.pan = 0;
    o.worldHz = 700;
    o.worldGain = 0.5;
    o.ambient = 0;
  } else if (view.mode === 'near') {
    o.intGain = 0;
    o.extGain = clamp(Math.sqrt(profile.refDistance / Math.max(d, 1)), 0.5, 1.3);
    o.warnGain = 0.7;
    o.airHz = airAbsorptionHz(d);
    o.pan = view.pan * 0.5;
    o.worldHz = 20000;
    o.worldGain = 1;
    o.ambient = 0.2;
  } else {
    o.intGain = 0;
    o.extGain = distanceGain(d, profile.refDistance) * profile.spectatorGain;
    o.warnGain = 0.2;
    o.airHz = airAbsorptionHz(d);
    o.pan = view.pan * 0.8;
    o.worldHz = 20000;
    o.worldGain = 1;
    o.ambient = 1;
  }
  return o;
}

// ---------------------------------------------------------------------------------------------
// Engines
// ---------------------------------------------------------------------------------------------

/** Piston engine + propeller. firingHz = rpm/60 × cylinders/2 (4-stroke). */
export function pistonParams(s, p, w, doppler = 1, o = {}) {
  const rpm = s.rpm01 * p.maxRpm;
  const on = s.running && rpm > 150 ? 1 : 0;
  const rpmN = clamp01((rpm - 600) / (p.maxRpm - 600));
  const load = s.throttle;
  o.type = 'piston';
  o.rpm = rpm;
  o.cycleHz = rpm / 120; // one 4-stroke cycle = 2 crank revolutions
  o.firingHz = o.cycleHz * p.cylinders;
  o.bladePassHz = (rpm / 60) * p.propBlades;
  o.jitterHz = o.cycleHz * lerp(0.014, 0.004, rpmN);
  const pm = smoothstep(0.05, 0.85, 0.55 * load + 0.45 * rpmN);
  o.idleMix = Math.cos((pm * Math.PI) / 2);
  o.powerMix = Math.sin((pm * Math.PI) / 2);
  o.drive = lerp(0.55, 1.0, load ** 1.2);
  o.lowpassHz = 1500 + 3500 * (0.35 * rpmN + 0.65 * load);
  const exhaustDir = lerp(w.rear, 1, 0.5);
  o.exhaustGain = on * (0.7 + 0.3 * rpmN ** 0.9) * (0.8 + 0.2 * load) * 0.33 * exhaustDir;
  o.raspGain = on * (0.7 + 0.45 * load ** 1.5) * (0.6 + 0.4 * rpmN) * 0.3 * exhaustDir;
  o.propGain = on * (0.15 + 0.4 * rpmN ** 2.5) * 0.2 * w.side;
  o.thrumGain = on * (0.2 + 0.25 * rpmN ** 2) * 0.36 * w.side;
  o.rumbleGain = on * (0.35 + 0.65 * rpmN) * (0.6 + 0.4 * load) * 0.12;
  o.doppler = doppler;
  return o;
}

/** Twin high-bypass turbofan. engineRpm is read as N1 (0..1). */
export function turbofanParams(s, p, w, doppler = 1, time = 0, o = {}) {
  const n1 = clamp(s.rpm01, 0, 1.1);
  const on = s.running && n1 > 0.03 ? 1 : 0;
  const thr = clamp01((n1 - 0.2) / 0.8);
  o.type = 'turbofan';
  o.n1 = n1;
  o.shaftHz = (n1 * p.n1MaxRpm) / 60;
  o.bpfHz = o.shaftHz * p.fanBlades;
  o.detune = 0.0011 + 0.0007 * valueNoise1D(time * 0.07, 3); // engines never quite in sync
  const spin = smoothstep(0.02, 0.15, n1);
  o.fanGain = on * spin * (0.45 + 0.35 * thr) * 0.3 * w.front;
  o.buzzGain = on * smoothstep(0.8, 0.97, n1) * 0.4 * w.front;
  o.whineHz = (0.58 + 0.42 * n1) * p.n2WhineHz;
  o.whineGain = on * spin * 0.012 * (0.5 + 0.5 * w.front);
  o.roarGain = on * (0.15 + 0.9 * thr ** 1.7) * 0.5 * w.rear;
  o.roarHz = 600 + 3400 * thr ** 1.2;
  o.hissGain = on * (0.015 + 0.06 * n1 * n1) * 0.5 * (0.6 + 0.4 * w.rear);
  o.rumbleGain = on * (0.15 + 0.8 * thr ** 1.4) * 0.5;
  o.doppler = doppler;
  return o;
}

/** Twin afterburning fighter engines. */
export function fighterParams(s, p, w, doppler = 1, time = 0, o = {}) {
  const n1 = clamp(s.rpm01, 0, 1.1);
  const on = s.running && n1 > 0.03 ? 1 : 0;
  const thr = clamp01((n1 - 0.25) / 0.75);
  const ab = on * s.afterburner;
  o.type = 'fighter';
  o.n1 = n1;
  o.whineHz = 1100 + 3000 * n1 ** 1.5;
  o.detune = 0.004 + 0.002 * valueNoise1D(time * 0.09, 5);
  o.whineGain = on * smoothstep(0.02, 0.15, n1) * (0.1 + 0.08 * n1) * 0.7 * w.front;
  o.roarGain = on * (0.2 + 0.8 * thr ** 1.5 + 0.35 * ab) * 0.55 * w.rear;
  o.roarHz = 900 + 4600 * thr + 1500 * ab;
  o.tearGain = on * (0.02 + 0.25 * thr * thr) * 0.5 * w.rear;
  o.hissGain = on * (0.02 + 0.07 * n1 * n1) * 0.5;
  o.rumbleGain = on * (0.1 + 0.5 * thr + 0.8 * ab) * 0.4;
  o.abRumbleGain = ab * 0.55 * (0.5 + 0.5 * w.rear);
  o.abCrackleGain = ab * 0.3 * w.rear;
  o.abRoarGain = ab * 0.4 * w.rear;
  o.crackleRate = 0.8 + 0.5 * ab;
  o.doppler = doppler;
  return o;
}

// ---------------------------------------------------------------------------------------------
// Airframe, mechanics, warnings
// ---------------------------------------------------------------------------------------------

/** Surface acoustics: level, brightness, roughness (AM depth), thump spacing (m) and level. */
export const SURFACES = {
  runway: { level: 1.0, bright: 1.0, rough: 0.12, spacing: 15.24, thump: 0.5, swish: 0 },
  taxiway: { level: 0.95, bright: 0.95, rough: 0.15, spacing: 15.24, thump: 0.35, swish: 0 },
  apron: { level: 0.9, bright: 0.9, rough: 0.12, spacing: 6, thump: 0.15, swish: 0 },
  ground: { level: 1.25, bright: 0.6, rough: 0.6, spacing: 1, thump: 0, swish: 0.8 },
  grass: { level: 1.25, bright: 0.6, rough: 0.6, spacing: 1, thump: 0, swish: 0.8 },
  water: { level: 0, bright: 0.5, rough: 0.3, spacing: 1, thump: 0, swish: 0 },
};

export function airframeParams(s, p, doppler = 1, o = {}) {
  const ias = s.crashed ? 0 : s.ias;
  const q = Math.min((ias / p.windRef) ** 2, 2.5);
  // sideslip and high AoA make the flow noisier (separated, turbulent air)
  const slip = 1 + 0.03 * Math.min(Math.abs(s.sideslip), 20) + 0.02 * clamp(s.aoa - 5, 0, 20);
  o.windGain = q * p.windScale * slip * 0.5;
  o.windHz = clamp(260 + ias * 16, 200, 3600);
  o.hissGain = clamp((ias / (p.windRef * 1.4)) ** 3, 0, 1.5) * 0.12 * p.hissScale;
  o.windLowGain = q * 0.35 * p.interiorWind;
  const airborne = !s.onGround && !s.crashed;
  const buffet = smoothstep(p.buffetAoa[0], p.buffetAoa[1], s.aoa) + (s.stall ? 0.6 : 0);
  // deployed speedbrakes shake the airframe too (∝ dynamic pressure)
  const sbBuffet = s.speedbrake * p.speedbrakeDrag * Math.min(q, 2) * 0.35;
  o.buffetGain = airborne ? (clamp(buffet, 0, 1.4) * clamp(ias / 30, 0, 1.2) + sbBuffet) * 0.6 : 0;
  o.dragGain = Math.min(q, 2.2) * (s.gearPosition * p.gearDrag + s.flaps * p.flapDrag + s.speedbrake * p.speedbrakeDrag) * 0.35;
  const gs = s.onGround && !s.crashed ? s.groundSpeed : 0;
  const surf = SURFACES[s.groundType] ?? SURFACES.ground;
  o.rollGain = s.onGround ? smoothstep(0.3, 6, gs) * (0.25 + 0.75 * clamp01(gs / 60)) * surf.level * p.rollScale * 0.45 : 0;
  o.rollHz = 150 + 9 * Math.min(gs, 90) * surf.bright;
  o.roughness = surf.rough;
  o.roughRate = 0.2 + gs / 8;
  o.thumpHz = gs / surf.spacing;
  o.thumpGain = s.onGround ? surf.thump * smoothstep(2, 12, gs) * (0.5 + 0.5 * clamp01(gs / 50)) * 0.8 : 0;
  o.swishGain = s.onGround ? surf.swish * clamp01(gs / 25) * 0.3 : 0;
  o.scrapeGain = s.scraping > 0 && !s.crashed ? clamp01(0.25 + s.groundSpeed / 35) * s.scraping * 0.5 : 0;
  o.cabinGain = s.crashed ? 0 : p.cabin;
  o.doppler = doppler;
  return o;
}

/**
 * Gear / flap actuator activity. Motors run while the surfaces move (and for a short minimum
 * time after the bus events, in case the flight model moves them instantly). Pushes
 * 'gearDownLock' / 'gearUpLock' into `events` at the end of travel.
 */
export function mechParams(s, p, fs, dt, o = {}, events = []) {
  if (p.retractableGear) {
    const g = s.gearPosition;
    if (fs.prevGear === null) fs.prevGear = g;
    if (Math.abs(g - fs.prevGear) > 1e-4) fs.gearRun = Math.max(fs.gearRun, 0.25);
    if (fs.prevGear < 0.985 && g >= 0.985) events.push('gearDownLock');
    if (fs.prevGear > 0.015 && g <= 0.015) events.push('gearUpLock');
    fs.prevGear = g;
  } else {
    fs.gearRun = 0;
  }
  const f = s.flaps;
  if (fs.prevFlaps === null) fs.prevFlaps = f;
  if (Math.abs(f - fs.prevFlaps) > 1e-4) fs.flapRun = Math.max(fs.flapRun, 0.2);
  fs.prevFlaps = f;
  const gear = fs.gearRun > 0 ? 1 : 0;
  const flap = fs.flapRun > 0 ? 1 : 0;
  fs.gearRun = Math.max(0, fs.gearRun - dt);
  fs.flapRun = Math.max(0, fs.flapRun - dt);
  const hyd = p.motor === 'hydraulic';
  o.gearMotor = gear;
  o.flapMotor = flap;
  o.hydraulicLevel = s.crashed ? 0 : Math.max(gear, hyd ? flap * 0.6 : 0);
  o.electricLevel = s.crashed || hyd ? 0 : flap;
  return o;
}

/** Stall horn / stick shaker from state.stallWarning; overspeed clacker with hysteresis. */
export function warnParams(s, p, fs, o = {}) {
  const sw = s.stallWarning && !s.crashed;
  o.horn = p.stallWarning === 'horn' && sw ? 1 : 0;
  o.shaker = p.stallWarning === 'shaker' && sw ? 1 : 0;
  if (p.overspeed && !s.crashed) {
    const kt = s.ias / KT;
    const over = kt > p.vne + 1 || (p.mmo && s.mach > p.mmo + 0.005);
    const clear = kt < p.vne - 3 && (!p.mmo || s.mach < p.mmo - 0.005);
    if (over) fs.overspeed = true;
    else if (clear) fs.overspeed = false;
  } else {
    fs.overspeed = false;
  }
  o.clacker = fs.overspeed ? 1 : 0;
  return o;
}

/**
 * All voice parameters for one frame. `frame.events` is refilled with discrete events
 * ('gearDownLock' | 'gearUpLock' | 'abLight').
 */
export function computeFrame(s, profile, view, fs, dt, frame) {
  fs.time += dt;
  frame.events.length = 0;
  const w = directivityWeights(view, frame.dirw);
  const d = view.doppler;
  if (profile.engine === 'piston') pistonParams(s, profile, w, d, frame.engine);
  else if (profile.engine === 'turbofan') turbofanParams(s, profile, w, d, fs.time, frame.engine);
  else fighterParams(s, profile, w, d, fs.time, frame.engine);
  airframeParams(s, profile, d, frame.airframe);
  mechParams(s, profile, fs, dt, frame.mech, frame.events);
  warnParams(s, profile, fs, frame.warn);
  mixParams(view, profile, frame.mix);
  if (profile.engine === 'fighter') {
    const ab = s.running ? s.afterburner : 0;
    if (ab > 0.08 && fs.prevAb <= 0.08) frame.events.push('abLight');
    fs.prevAb = ab;
  }
  return frame;
}

/** Touchdown one-shot intensity 0..1 from sink rate (m/s, negative down) and ground speed. */
export function touchdownIntensity(verticalSpeed, groundSpeed) {
  const sink = Math.max(0, -finite(verticalSpeed, 0));
  return clamp01(0.15 + 0.6 * clamp01(sink / 3) + 0.25 * clamp01(finite(groundSpeed, 0) / 70));
}
