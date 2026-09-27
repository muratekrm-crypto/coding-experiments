// Audio sandbox: runs the real audio system (src/audio/index.js init) against a small kinematic
// stand-in for the flight model, so every sound can be auditioned by hand, through scripted
// flights, or checked with the offline render self-test. Supports ?manual=1 (startLoop).
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { init as initAudio } from '../src/audio/index.js';
import { FALLBACK_RUNWAYS } from '../src/audio/voice/runways.js';
import { makeChatter } from '../src/audio/voice/atc.js';
import { runwayFrames } from '../src/audio/voice/atc.js';
import { mulberry32 } from '../src/audio/dsp.js';

const KT = 0.514444;
const FT = 0.3048;
const FPM = 0.00508;
const D2R = Math.PI / 180;
const $ = (id) => document.getElementById(id);

// --- context + scene ----------------------------------------------------------------------------
const ctx = createContext({ canvas: $('scene') });
window.__ctx = ctx;
ctx.settings.set('volume', Number($('volume').value));
ctx.settings.set('lang', 'en');
const { scene, camera } = ctx;
scene.background = new THREE.Color(0x8fb8dc);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x445533, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-300, 800, 400);
scene.add(sun);

// Runway 28R (the fallback table the ATC director also uses when the airports system is absent).
const RW = runwayFrames(FALLBACK_RUNWAYS).find((f) => f.id === '28R');
const U = { x: RW.ux, z: RW.uz }; // along the runway (take-off direction)
const SIDE = { x: -RW.uz, z: RW.ux }; // to the right of the centre line
const at = (along, side = 0) => ({ x: RW.x + U.x * along + SIDE.x * side, z: RW.z + U.z * along + SIDE.z * side });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshLambertMaterial({ color: 0x3d5a3a }));
ground.rotation.x = -Math.PI / 2;
ground.position.set(RW.x, 0, RW.z);
scene.add(ground);
const bay = new THREE.Mesh(new THREE.PlaneGeometry(40000, 20000), new THREE.MeshLambertMaterial({ color: 0x28506e }));
bay.rotation.x = -Math.PI / 2;
bay.rotation.z = -RW.heading * D2R;
const bayC = at(-10000);
bay.position.set(bayC.x, 0.05, bayC.z);
scene.add(bay);
const runway = new THREE.Mesh(new THREE.BoxGeometry(61, 0.2, RW.length), new THREE.MeshLambertMaterial({ color: 0x3a3d42 }));
const rc = at(RW.length / 2);
runway.position.set(rc.x, 0.1, rc.z);
runway.rotation.y = -RW.heading * D2R;
scene.add(runway);
for (let a = 50; a < RW.length; a += 60) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 30), new THREE.MeshBasicMaterial({ color: 0xe8e8e8 }));
  const p = at(a);
  m.position.set(p.x, 0.12, p.z);
  m.rotation.y = -RW.heading * D2R;
  scene.add(m);
}
const TOWER = at(900, -420);
const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 60, 12), new THREE.MeshLambertMaterial({ color: 0xc9c2b4 }));
tower.position.set(TOWER.x, 30, TOWER.z);
scene.add(tower);
// a hill for the terrain-warning demo, 6 km past the runway end
const HILL = at(RW.length + 6000);
const hillH = 420;
const hillR = 1600;
const hill = new THREE.Mesh(new THREE.ConeGeometry(hillR * 1.6, hillH, 24), new THREE.MeshLambertMaterial({ color: 0x5b6b3c }));
hill.position.set(HILL.x, hillH / 2, HILL.z);
scene.add(hill);
ctx.world.terrain = {
  getHeight: (x, z) => {
    const d = Math.hypot(x - HILL.x, z - HILL.z);
    return Math.max(0, hillH * (1 - d / (hillR * 1.6)));
  },
  isWater: () => false,
  bounds: { minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 },
};

function makeAircraftMesh(id) {
  const g = new THREE.Group();
  const s = { c172: [1, 8.3, 11], b737: [3.8, 39.5, 34.3], fa18: [2.2, 17.1, 12.3] }[id];
  const mat = new THREE.MeshLambertMaterial({ color: id === 'fa18' ? 0x7d8792 : 0xf2f2f2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[0], s[1]), mat);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(s[2], s[0] * 0.15, s[1] * 0.16), mat);
  wing.position.z = id === 'c172' ? -s[1] * 0.1 : 0;
  wing.position.y = id === 'c172' ? s[0] * 0.5 : -s[0] * 0.2;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(s[0] * 0.2, s[0] * 1.3, s[1] * 0.12), mat);
  tail.position.set(0, s[0] * 0.8, s[1] * 0.44);
  g.add(body, wing, tail);
  return g;
}

// --- flight stand-in ------------------------------------------------------------------------------
const CONFIGS = {
  c172: { id: 'c172', name: 'Cessna 172S', engine: 'piston', engineCount: 1, gearHeight: 1.2, wingspan: 11, retractableGear: false, vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 48 } },
  b737: { id: 'b737', name: 'Boeing 737-800', engine: 'jet', engineCount: 2, gearHeight: 2.6, wingspan: 34.3, retractableGear: true, vSpeeds: { vr: 145, vref: 140, vne: 340, stall: 110 } },
  fa18: { id: 'fa18', name: 'F/A-18', engine: 'jet', engineCount: 2, gearHeight: 1.9, wingspan: 12.3, retractableGear: true, vSpeeds: { vr: 150, vref: 135, vne: 750, stall: 110 } },
};

function makeState(config) {
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
    airspeed: 0, ias: 0, mach: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0, heading: RW.heading, pitch: 0, roll: 0,
    aoa: 2, sideslip: 0, gForce: 1, throttle: 0, engineRpm: 0.25, thrust: 0, afterburner: 0, flaps: 0, flapsDetent: 0, flapsAngle: 0,
    gearDown: true, gearPosition: 1, gearCompression: [], steering: 0, brake: 0, parkingBrake: false, speedbrake: 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 }, trim: 0, onGround: true, groundType: 'runway', scraping: false, stall: false,
    stallWarning: false, crashed: false, crashReason: null, lightsOn: true, wind: new THREE.Vector3(), time: 0, config,
  };
}

/** Controls (targets) the kinematics follow; sliders and scripts write here. */
const ctl = {
  rpm: 0.26, throttle: 0, ab: 0, speedKt: 0, vsFpm: 0, aoa: 2, flaps: 0, gear: 1, speedbrake: 0, bank: 0, pitch: 0,
  heading: RW.heading, onGround: true, groundType: 'runway', stallWarning: false, scraping: false,
  // sandbox "autoland" for the scripted approaches: 3° glide path to a point 300 m past the
  // threshold, flare, thrust to idle below idleAt (ft), stall-horn chirp in the flare, roll-out braking
  autoland: false, idleAt: 0, flareHorn: false, idleRpm: 0.25,
};
let aircraftId = 'c172';
let mesh = null;

function spawn(id, pose = {}) {
  aircraftId = id;
  const config = CONFIGS[id];
  const state = makeState(config);
  const p = pose.along !== undefined ? at(pose.along, pose.side ?? 0) : at(30);
  const alt = pose.alt ?? 0;
  state.position.set(p.x, (ctl.onGround ? 0 : alt) + config.gearHeight, p.z);
  state.heading = ctl.heading;
  state.engineRpm = ctl.rpm;
  state.gearPosition = ctl.gear;
  state.gearDown = ctl.gear > 0.5;
  state.flaps = ctl.flaps;
  ctx.aircraft = { id, config, sim: null, state };
  if (mesh) scene.remove(mesh);
  mesh = makeAircraftMesh(id);
  scene.add(mesh);
  ctx.bus.emit('aircraft:changed', ctx.aircraft);
  syncUi();
}

let lastFlapsDetent = 0;
function stepFlight(dt) {
  const a = ctx.aircraft;
  if (!a || dt <= 0) return;
  const st = a.state;
  const gh = a.config.gearHeight;
  st.time += dt;
  st.throttle = ctl.throttle;
  st.engineRpm = ctl.rpm;
  st.afterburner = ctl.ab;
  st.aoa = ctl.aoa;
  st.speedbrake = ctl.speedbrake;
  st.stallWarning = ctl.stallWarning;
  st.stall = false;
  st.scraping = ctl.scraping;
  st.groundType = ctl.groundType;
  // gear: real transit time (8 s jets) so the motor and lock clunks play naturally
  const gearTarget = a.config.retractableGear ? ctl.gear : 1;
  st.gearPosition += Math.sign(gearTarget - st.gearPosition) * Math.min(Math.abs(gearTarget - st.gearPosition), dt / 8);
  st.gearDown = gearTarget > 0.5;
  const fd = Math.round(ctl.flaps * 4);
  if (fd !== lastFlapsDetent) {
    lastFlapsDetent = fd;
    ctx.bus.emit('aircraft:flaps', { detent: fd });
  }
  st.flaps += Math.sign(ctl.flaps - st.flaps) * Math.min(Math.abs(ctl.flaps - st.flaps), dt * 0.2);
  st.heading = ctl.heading;
  st.roll = ctl.bank;
  st.pitch = ctl.pitch;
  const v = ctl.speedKt * KT;
  st.ias = st.airspeed = v;
  st.mach = v / 340;
  const terrainHere = ctx.world.terrain.getHeight(st.position.x, st.position.z);
  if (ctl.autoland) autoland(st, gh, terrainHere, v, dt);
  const vs = ctl.onGround ? 0 : ctl.vsFpm * FPM;
  const h = st.heading * D2R;
  st.velocity.set(Math.sin(h) * v, vs, -Math.cos(h) * v);
  st.position.addScaledVector(st.velocity, dt);
  const terrain = ctx.world.terrain.getHeight(st.position.x, st.position.z);
  const wasOnGround = st.onGround;
  if (ctl.onGround) st.position.y = terrain + gh;
  st.onGround = ctl.onGround;
  if (!wasOnGround && st.onGround) ctx.bus.emit('aircraft:touchdown', { verticalSpeed: lastVs, groundSpeed: v });
  lastVs = vs;
  st.verticalSpeed = vs;
  st.groundSpeed = v;
  st.altitudeMSL = st.position.y;
  st.altitudeAGL = Math.max(0, st.position.y - gh - terrain);
  st.quaternion.setFromEuler(new THREE.Euler(st.pitch * D2R, -h, -st.roll * D2R, 'YXZ'));
  mesh.position.copy(st.position);
  mesh.quaternion.copy(st.quaternion);
}
let lastVs = 0;

function autoland(st, gh, terrain, v, dt) {
  const agl = st.position.y - gh - terrain;
  if (!ctl.onGround) {
    const along = (st.position.x - RW.x) * U.x + (st.position.z - RW.z) * U.z; // < 0 before the threshold
    const slope = Math.tan(3 * D2R);
    const target = Math.max(0, (300 - along) * slope) + gh + RW.elevation;
    let vs = -v * slope + (target - st.position.y) * 0.4;
    if (agl < 12) vs = Math.max(vs, -0.7 - agl * 0.12); // flare
    ctl.vsFpm = vs / FPM;
    if (ctl.idleAt && agl / FT < ctl.idleAt) {
      ctl.throttle = Math.max(0, ctl.throttle - dt * 0.6);
      ctl.rpm = Math.max(ctl.idleRpm, ctl.rpm - dt * 0.15);
    }
    ctl.stallWarning = ctl.flareHorn && agl < 1.5;
    if (agl < 6) ctl.pitch = 3;
    if (agl <= 0.05) {
      ctl.onGround = true;
      ctl.stallWarning = false;
      ctl.pitch = 0;
      ctl.speedbrake = aircraftId === 'c172' ? 0 : 1;
      ctl.throttle = 0;
    }
  } else {
    ctl.rpm = Math.max(ctl.idleRpm, ctl.rpm - dt * 0.2);
    const floor = 12;
    if (ctl.speedKt > floor) ctl.speedKt = Math.max(floor, ctl.speedKt - (dt * (aircraftId === 'c172' ? 1.6 : 2.3)) / KT);
    if (ctl.speedKt <= floor + 0.5) ctl.speedbrake = Math.max(0, ctl.speedbrake - dt);
  }
}

// --- camera modes ---------------------------------------------------------------------------------
let viewMode = 'chase';
let flybyPos = null;
const tmp = new THREE.Vector3();
const fwdV = new THREE.Vector3();
function setView(mode) {
  viewMode = mode;
  flybyPos = null;
  ctx.cameraMode = mode;
  ctx.bus.emit('camera:mode', { mode });
  syncUi();
}
function stepCamera(dt) {
  const st = ctx.aircraft.state;
  const fwd = fwdV.set(0, 0, -1).applyQuaternion(st.quaternion);
  const dist = Number($('dist')?.value ?? 30);
  if (viewMode === 'cockpit') {
    camera.position.copy(st.position).addScaledVector(fwd, aircraftId === 'b737' ? 16 : 1).add(new THREE.Vector3(0, aircraftId === 'b737' ? 1.5 : 0.6, 0));
    camera.quaternion.copy(st.quaternion);
  } else if (viewMode === 'chase' || viewMode === 'orbit') {
    const ang = viewMode === 'orbit' ? ctx.time.elapsed * 0.3 : 0;
    const back = new THREE.Vector3(-fwd.x, 0, -fwd.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    camera.position.copy(st.position).addScaledVector(back, dist).add(new THREE.Vector3(0, dist * 0.25, 0));
    camera.lookAt(st.position);
  } else if (viewMode === 'tower') {
    camera.position.set(TOWER.x, 62, TOWER.z);
    camera.lookAt(st.position);
  } else if (viewMode === 'flyby') {
    const v = st.velocity.length();
    if (!flybyPos || (v > 1 && tmp.subVectors(st.position, flybyPos).dot(st.velocity) > 400 * v)) {
      const lead = Math.max(200, v * 4);
      const dir = v > 1 ? st.velocity.clone().normalize() : fwd.clone();
      flybyPos = st.position.clone().addScaledVector(dir, lead).add(new THREE.Vector3(SIDE.x * 35, 0, SIDE.z * 35));
      flybyPos.y = Math.max(ctx.world.terrain.getHeight(flybyPos.x, flybyPos.z) + 3, st.position.y - 8);
    }
    camera.position.copy(flybyPos);
    camera.lookAt(st.position);
  }
  camera.updateMatrixWorld();
}

// --- AI traffic demo ----------------------------------------------------------------------------
const traffic = [
  { kind: 'jet', position: new THREE.Vector3(), velocity: new THREE.Vector3(), t0: 0 },
  { kind: 'jet', position: new THREE.Vector3(), velocity: new THREE.Vector3(), t0: 11 },
  { kind: 'prop', position: new THREE.Vector3(), velocity: new THREE.Vector3(), t0: 5 },
];
function stepTraffic() {
  if (!$('traffic').checked) {
    ctx.ambient = null;
    return;
  }
  ctx.ambient = { aircraft: traffic };
  const c = camera.position;
  const t = ctx.time.elapsed;
  traffic.forEach((a, i) => {
    const period = 24;
    const u = ((t + a.t0) % period) / period - 0.5; // -0.5..0.5
    const speed = a.kind === 'prop' ? 55 : 110;
    const dir = i === 1 ? { x: -SIDE.x, z: -SIDE.z } : { x: U.x, z: U.z };
    const off = i === 1 ? { x: U.x * 300, z: U.z * 300 } : { x: SIDE.x * (250 + 150 * i), z: SIDE.z * (250 + 150 * i) };
    a.position.set(c.x + off.x + dir.x * u * speed * period, 180 + 90 * i, c.z + off.z + dir.z * u * speed * period);
    a.velocity.set(dir.x * speed, 0, dir.z * speed);
  });
}

// --- scripted flights ------------------------------------------------------------------------------
// keys: [time, {ctl changes}] linearly interpolated (numbers) / stepped (others); do: [time, fn]
const SCRIPTS = {
  'C172 circuit': {
    aircraft: 'c172',
    view: 'cockpit',
    start: { along: 30, ctl: { rpm: 0.26, throttle: 0, speedKt: 0, onGround: true, flaps: 0.25, gear: 1, vsFpm: 0 } },
    keys: [
      [7, { rpm: 0.26, throttle: 0 }],
      [9, { rpm: 0.85, throttle: 1 }],
      [10, { speedKt: 0 }],
      [26, { speedKt: 56, rpm: 0.87 }],
      [26.1, { onGround: false, vsFpm: 0, aoa: 6 }],
      [29, { vsFpm: 700, speedKt: 68, aoa: 8, pitch: 7 }],
      [40, { speedKt: 74, flaps: 0.25 }],
      [44, { flaps: 0, rpm: 0.9 }],
      [52, { rpm: 0.9 }],
    ],
    // then: a short final to 28R, landing with the stall horn chirping in the flare
    do: [[56, () => spawnFinal('c172', 1500, 95, { rpm: 0.55, throttle: 0.25, speedKt: 66, flaps: 1, aoa: 5, onGround: false, autoland: true, idleAt: 40, flareHorn: true, idleRpm: 0.26 })]],
    keys2: [],
    end: 120,
  },
  '737 approach & landing': {
    aircraft: 'b737',
    view: 'cockpit',
    start: { final: [6600, 372], ctl: { rpm: 0.56, throttle: 0.5, speedKt: 152, flaps: 1, gear: 1, onGround: false, aoa: 4, autoland: true, idleAt: 16, idleRpm: 0.21 } },
    keys: [],
    end: 128,
  },
  'F/A-18 fly-by (tower)': {
    aircraft: 'fa18',
    view: 'tower',
    start: { along: -2600, alt: 60, ctl: { rpm: 1, throttle: 1, ab: 1, speedKt: 430, vsFpm: 0, gear: 0, flaps: 0, onGround: false, aoa: 2 } },
    keys: [
      [0, { ab: 0 }],
      [0.6, { ab: 1 }],
      [16, { vsFpm: 0, pitch: 0 }],
      [18, { vsFpm: 9000, pitch: 25 }],
    ],
    end: 26,
  },
  '737 take-off': {
    aircraft: 'b737',
    view: 'cockpit',
    start: { along: 60, ctl: { rpm: 0.21, throttle: 0, speedKt: 0, onGround: true, flaps: 0.25, gear: 1, vsFpm: 0 } },
    keys: [
      [5, { rpm: 0.21, throttle: 0 }],
      [6, { throttle: 0.95 }],
      [12, { rpm: 0.95 }],
      [7, { speedKt: 0 }],
      [37, { speedKt: 150, pitch: 0 }],
      [37.1, { onGround: false, vsFpm: 0 }],
      [40, { vsFpm: 2400, pitch: 12, speedKt: 160 }],
      [41, { gear: 1 }],
      [41.1, { gear: 0 }],
      [55, { flaps: 0.25 }],
      [60, { flaps: 0, rpm: 0.9, throttle: 0.85 }],
    ],
    end: 72,
  },
  'GPWS warnings': {
    // straight at the hill: "terrain, terrain" → "pull up" → climb away → "bank angle";
    // then a gear-up descent elsewhere: "sink rate" → "too low, gear"
    aircraft: 'b737',
    view: 'chase',
    start: { along: RW.length + 2500, alt: 300, ctl: { rpm: 0.6, throttle: 0.6, speedKt: 230, vsFpm: -1500, gear: 0, flaps: 0, onGround: false, aoa: 3 } },
    keys: [
      [0, { vsFpm: -1500 }],
      [10.8, { vsFpm: -1500, pitch: 0 }],
      [12, { vsFpm: 3500, pitch: 15, rpm: 0.95, throttle: 1 }],
      [27, { vsFpm: 3500 }],
      [28, { vsFpm: 0, pitch: 0, bank: 0 }],
      [29, { bank: 45 }],
      [35, { bank: 45 }],
      [36.5, { bank: 0 }],
    ],
    do: [[40, () => spawnAt('b737', -9000, 430, { rpm: 0.45, throttle: 0.3, speedKt: 180, vsFpm: -3400, gear: 0, flaps: 0, onGround: false, aoa: 3, bank: 0, pitch: -4 })]],
    keys2: [
      [40, { vsFpm: -3400 }],
      [46, { vsFpm: -3400 }],
      [47, { vsFpm: -2200, pitch: -2 }],
      [61, { vsFpm: -2200 }],
      [63, { vsFpm: -500, pitch: 0 }],
    ],
    end: 70,
  },
};

let script = null;
/** Respawn mid-script somewhere along the extended centre line (negative = before 28R). */
function spawnAt(id, along, alt, c) {
  Object.assign(ctl, c, { heading: RW.heading });
  spawn(id, {});
  const p = at(along, 3000);
  const st = ctx.aircraft.state;
  st.position.set(p.x, alt + CONFIGS[id].gearHeight, p.z);
  st.onGround = false;
  if (script) script.keys = script.def.keys2 ?? script.keys;
}
function spawnFinal(id, dist, alt, c) {
  Object.assign(ctl, c, { heading: RW.heading });
  const p = at(-dist);
  spawn(id, {});
  const st = ctx.aircraft.state;
  st.position.set(p.x, alt + CONFIGS[id].gearHeight, p.z);
  st.onGround = false;
  if (script) script.keys = script.def.keys2 ?? script.keys;
}

function runScript(name) {
  const def = SCRIPTS[name];
  Object.assign(
    ctl,
    { ab: 0, speedbrake: 0, bank: 0, pitch: 0, aoa: 2, stallWarning: false, scraping: false, groundType: 'runway', heading: RW.heading, autoland: false, idleAt: 0, flareHorn: false, idleRpm: 0.25 },
    def.start.ctl,
  );
  script = { name, def, t: 0, keys: def.keys, done: new Set() };
  prevGear = ctl.gear;
  if (def.start.final) spawnFinal(def.aircraft, def.start.final[0], def.start.final[1], def.start.ctl);
  else {
    spawn(def.aircraft, { along: def.start.along, alt: def.start.alt ?? 0 });
    if (!ctl.onGround) ctx.aircraft.state.onGround = false;
  }
  setView(def.view);
  lastFlapsDetent = Math.round(ctl.flaps * 4);
  ctx.audio.unlock();
}

function stepScript(dt) {
  if (!script) return;
  script.t += dt;
  const t = script.t;
  for (const [tt, fn] of script.def.do ?? []) {
    if (t >= tt && !script.done.has(tt)) {
      script.done.add(tt);
      fn();
    }
  }
  // per field: last key ≤ t and next key > t → interpolate numbers
  const fields = new Set(script.keys.flatMap(([, o]) => Object.keys(o)));
  for (const f of fields) {
    let prev = null;
    let next = null;
    for (const k of script.keys) {
      if (!(f in k[1])) continue;
      if (k[0] <= t) prev = k;
      else if (!next) next = k;
    }
    if (!prev) continue;
    const pv = prev[1][f];
    if (next && typeof pv === 'number' && typeof next[1][f] === 'number') {
      const u = (t - prev[0]) / (next[0] - prev[0]);
      ctl[f] = pv + (next[1][f] - pv) * u;
    } else ctl[f] = pv;
  }
  if (f0(ctl.gear) !== f0(prevGear)) {
    ctx.bus.emit('aircraft:gear', { down: ctl.gear > 0.5 });
  }
  prevGear = ctl.gear;
  if (t > script.def.end) script = null;
  syncSliders();
}
let prevGear = 1;
const f0 = (x) => (x > 0.5 ? 1 : 0);

// --- UI ------------------------------------------------------------------------------------------
const SLIDERS = [
  ['rpm', 'RPM / N1', 0, 1.05, 0.01, (v) => (aircraftId === 'c172' ? `${Math.round(v * 2700)}` : `${Math.round(v * 100)}%`)],
  ['throttle', 'Throttle', 0, 1, 0.01, (v) => v.toFixed(2)],
  ['ab', 'Afterburner', 0, 1, 0.01, (v) => v.toFixed(2)],
  ['speedKt', 'IAS (kt)', 0, 550, 1, (v) => v.toFixed(0)],
  ['vsFpm', 'V/S (fpm)', -5000, 5000, 50, (v) => v.toFixed(0)],
  ['aoa', 'AoA (°)', -5, 30, 0.5, (v) => v.toFixed(1)],
  ['bank', 'Bank (°)', -80, 80, 1, (v) => v.toFixed(0)],
  ['flaps', 'Flaps', 0, 1, 0.25, (v) => v.toFixed(2)],
  ['speedbrake', 'Speedbrake', 0, 1, 0.01, (v) => v.toFixed(2)],
  ['dist', 'Cam distance (m)', 5, 400, 1, (v) => v.toFixed(0)],
];
const sliderEls = {};
for (const [key, label, min, max, step, fmt] of SLIDERS) {
  const l = document.createElement('label');
  l.className = 'sl';
  l.innerHTML = `<span>${label}</span><input type="range" id="${key}" min="${min}" max="${max}" step="${step}" /><output></output>`;
  $('sliders').appendChild(l);
  const input = l.querySelector('input');
  const out = l.querySelector('output');
  input.value = key === 'dist' ? 30 : ctl[key];
  const show = () => (out.textContent = fmt(Number(input.value)));
  input.addEventListener('input', () => {
    if (key !== 'dist') {
      ctl[key] = Number(input.value);
      script = null;
    }
    show();
  });
  sliderEls[key] = { input, show };
  show();
}
function syncSliders() {
  for (const [key, { input, show }] of Object.entries(sliderEls)) {
    if (key === 'dist' || document.activeElement === input) continue;
    input.value = ctl[key];
    show();
  }
  $('onGround').checked = ctl.onGround;
  $('stallWarning').checked = ctl.stallWarning;
  $('scraping').checked = ctl.scraping;
}
for (const id of ['onGround', 'stallWarning', 'scraping']) {
  $(id).addEventListener('change', (e) => {
    ctl[id] = e.target.checked;
    if (id === 'onGround' && !ctl.onGround) ctx.aircraft.state.position.y += 30;
  });
}
$('groundType').addEventListener('change', (e) => (ctl.groundType = e.target.value));

function button(parent, text, fn, cls) {
  const b = document.createElement('button');
  b.textContent = text;
  if (cls) b.className = cls;
  b.addEventListener('click', fn);
  $(parent).appendChild(b);
  return b;
}
const acButtons = {};
for (const id of Object.keys(CONFIGS)) {
  acButtons[id] = button('aircraftBtns', CONFIGS[id].name, () => {
    script = null;
    spawn(id, { along: 30 });
  });
}
const viewButtons = {};
for (const m of ['cockpit', 'chase', 'orbit', 'flyby', 'tower']) viewButtons[m] = button('viewBtns', m, () => setView(m));
for (const name of Object.keys(SCRIPTS)) button('scriptBtns', `▶ ${name}`, () => runScript(name));
button('scriptBtns', '■ stop', () => (script = null));

const td = (vs) => () => {
  ctx.audio.unlock();
  ctx.bus.emit('aircraft:touchdown', { verticalSpeed: vs, groundSpeed: 60 });
};
button('shotBtns', 'Touchdown soft', td(-0.4));
button('shotBtns', 'firm', td(-1.8));
button('shotBtns', 'hard', td(-3.5));
button('shotBtns', 'Gear ↓/↑', () => {
  ctl.gear = ctl.gear > 0.5 ? 0 : 1;
  prevGear = ctl.gear;
  ctx.bus.emit('aircraft:gear', { down: ctl.gear > 0.5 });
});
button('shotBtns', 'Flaps +', () => (ctl.flaps = Math.min(1, ctl.flaps + 0.25)));
button('shotBtns', 'Flaps −', () => (ctl.flaps = Math.max(0, ctl.flaps - 0.25)));
button('shotBtns', 'Gear lock clunk', () => ctx.audio.play('gearDownLock'));
button('shotBtns', 'Up-lock thud', () => ctx.audio.play('gearUpLock'));
button('shotBtns', 'AB light', () => ctx.audio.play('abLight'));
button('shotBtns', 'Crash', () => ctx.bus.emit('aircraft:crash', { reason: 'Collided with Salesforce Tower', state: ctx.aircraft.state }));
button('shotBtns', 'Ditch', () => ctx.bus.emit('aircraft:crash', { reason: 'Ditched in the Bay', state: ctx.aircraft.state }));
button('shotBtns', 'Respawn', () => spawn(aircraftId, { along: 30 }));
button('shotBtns', 'Ring', () => (ctx.audio.unlock(), ctx.audio.play('ring')));
button('shotBtns', 'Mission complete', () => (ctx.audio.unlock(), ctx.audio.play('missionComplete')));
button('shotBtns', 'Mission fail', () => (ctx.audio.unlock(), ctx.audio.play('missionFail')));

const gpws = (text, priority = 2) => () => {
  ctx.audio.unlock();
  ctx.audio.say(text, { role: aircraftId === 'fa18' ? 'betty' : 'gpws', priority, radio: false });
};
for (const t of ['one thousand', 'five hundred', 'minimums', 'one hundred']) button('gpwsBtns', t, gpws(t));
button('gpwsBtns', '50…10', () => {
  ['fifty', 'forty', 'thirty', 'twenty', 'ten'].forEach((t, i) => setTimeout(gpws(t), i * 900));
});
button('gpwsBtns', 'pull up', gpws('pull up', 5));
button('gpwsBtns', 'terrain', gpws('terrain, terrain', 4));
button('gpwsBtns', 'bank angle', gpws('bank angle, bank angle', 2.5));
button('gpwsBtns', 'too low gear', gpws('too low, gear', 3.5));
button('gpwsBtns', 'sink rate', gpws('sink rate', 3));

const say = (text, role) => () => {
  ctx.audio.unlock();
  ctx.audio.say(text, { role });
};
button('atcBtns', 'Take-off clearance', say('SF Bay one, San Francisco tower, runway two eight right, wind two eight zero at eight, cleared for takeoff.', 'tower'));
button('atcBtns', 'Contact departure', say('SF Bay one, contact NorCal departure. Good day.', 'tower'));
button('atcBtns', 'Cleared to land', say('SF Bay one, San Francisco tower, runway two eight right, wind two eight zero at eight, cleared to land.', 'tower'));
const rng = mulberry32(Date.now() % 100000);
button('atcBtns', 'Random tower chatter', () => {
  ctx.audio.unlock();
  for (const m of makeChatter(rng, { kind: 'tower', airport: 'SFO' }, { frames: runwayFrames(FALLBACK_RUNWAYS), wind: ctx.settings.wind })) ctx.audio.speech.say({ ...m, priority: 1 });
});
button('atcBtns', 'Random NorCal chatter', () => {
  ctx.audio.unlock();
  for (const m of makeChatter(rng, { kind: 'approach', airport: 'SFO' }, { frames: runwayFrames(FALLBACK_RUNWAYS), wind: ctx.settings.wind })) ctx.audio.speech.say({ ...m, priority: 1 });
});

$('start').addEventListener('click', () => {
  ctx.audio.unlock();
  syncUi();
});
$('pause').addEventListener('click', () => {
  ctx.paused = !ctx.paused;
  ctx.bus.emit(ctx.paused ? 'sim:pause' : 'sim:resume');
  syncUi();
});
$('volume').addEventListener('input', (e) => {
  ctx.settings.set('volume', Number(e.target.value));
  e.target.nextElementSibling.textContent = Number(e.target.value).toFixed(2);
});
$('volume').nextElementSibling.textContent = Number($('volume').value).toFixed(2);

function syncUi() {
  for (const [id, b] of Object.entries(acButtons)) b.classList.toggle('on', id === aircraftId);
  for (const [m, b] of Object.entries(viewButtons)) b.classList.toggle('on', m === viewMode);
  $('pause').textContent = ctx.paused ? 'Resume' : 'Pause';
  $('pause').classList.toggle('on', !!ctx.paused);
}

// --- self-test (offline renders) --------------------------------------------------------------
$('selftest').addEventListener('click', async () => {
  $('selftestInfo').textContent = ' rendering…';
  const H = await import('../src/audio/testing/harness.js');
  const rows = [];
  const check = async (name, spec, analysis, verdict) => {
    const r = await H.renderAndAnalyze({ seconds: 2, ...spec }, analysis);
    const [ok, value] = verdict(r);
    rows.push(`<tr><td>${name}</td><td>${value}</td><td class="${ok ? 'pass' : 'fail'}">${ok ? 'pass' : 'FAIL'}</td></tr>`);
    $('tests').innerHTML = `<table>${rows.join('')}</table>`;
  };
  const t0 = performance.now();
  for (const rpm of [1200, 2400]) {
    const f = (rpm / 60) * 2;
    await check(`C172 ${rpm} rpm firing ${f.toFixed(0)} Hz`, { aircraft: 'c172', state: { engineRpm: rpm / 2700, throttle: 0.6 }, tap: { voice: 'engine', out: 'ext' }, seconds: 3 }, { fftSize: 65536, peaks: [['p', 15, 400]] }, (r) => [Math.abs(r.peaks.p.hz / f - 1) < 0.02, `${r.peaks.p.hz.toFixed(1)} Hz`]);
  }
  for (const n1 of [0.3, 0.95]) {
    const bpf = (24 * n1 * 5175) / 60;
    await check(`737 N1 ${n1 * 100}% fan ${bpf.toFixed(0)} Hz`, { aircraft: 'b737', state: { engineRpm: n1 }, tap: { voice: 'engine', out: 'ext' } }, { peaks: [['p', bpf * 0.8, bpf * 1.2]] }, (r) => [Math.abs(r.peaks.p.hz / bpf - 1) < 0.015, `${r.peaks.p.hz.toFixed(1)} Hz`]);
  }
  await check('F/A-18 AB level / peak', { aircraft: 'fa18', state: { engineRpm: 1, afterburner: 1, ias: 200 }, view: { mode: 'chase', distance: 20 } }, {}, (r) => [r.peak < 0.95 && r.nonFinite === 0, `${r.dbA.toFixed(1)} dBA, pk ${r.peak.toFixed(2)}`]);
  await check('Crash one-shot', { aircraft: 'b737', state: { engineRpm: 0 }, view: { mode: 'cockpit' }, events: [{ at: 0.2, name: 'crash' }], seconds: 3 }, {}, (r) => [r.peak > 0.1 && r.peak < 0.98, `pk ${r.peak.toFixed(2)}`]);
  const ramp = await H.rampProbe('param');
  rows.push(`<tr><td>Param ramp max step</td><td>${ramp.maxStep.toFixed(4)} (sine ${ramp.naturalStep.toFixed(4)})</td><td class="${ramp.maxStep < ramp.naturalStep * 1.35 ? 'pass' : 'fail'}">${ramp.maxStep < ramp.naturalStep * 1.35 ? 'pass' : 'FAIL'}</td></tr>`);
  $('tests').innerHTML = `<table>${rows.join('')}</table>`;
  $('selftestInfo').textContent = ` done in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
});

// --- scope + status ---------------------------------------------------------------------------
let analyser = null;
let freqData = null;
const scope = $('scope');
const g2 = scope.getContext('2d');
function drawScope() {
  const eng = ctx.audio.engine;
  if (eng && !analyser) {
    analyser = eng.ac.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.7;
    eng.mixer.mute.connect(analyser);
    freqData = new Float32Array(analyser.frequencyBinCount);
  }
  const W = scope.width;
  const H = scope.height;
  g2.clearRect(0, 0, W, H);
  g2.fillStyle = '#9fb0c2';
  g2.font = '20px system-ui';
  if (!analyser) {
    g2.fillText('spectrum (starts with audio)', 16, 32);
    return;
  }
  analyser.getFloatFrequencyData(freqData);
  const sr = eng.ac.sampleRate;
  const fx = (f) => (Math.log10(f / 20) / Math.log10(20000 / 20)) * W;
  g2.strokeStyle = '#ffffff22';
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
    g2.beginPath();
    g2.moveTo(fx(f), 0);
    g2.lineTo(fx(f), H);
    g2.stroke();
    g2.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, fx(f) + 3, H - 8);
  }
  g2.strokeStyle = '#e0523f';
  g2.lineWidth = 2;
  g2.beginPath();
  for (let k = 1; k < freqData.length; k++) {
    const f = (k * sr) / analyser.fftSize;
    if (f < 20) continue;
    const y = H - ((freqData[k] + 110) / 100) * H;
    if (k === 1) g2.moveTo(fx(f), y);
    else g2.lineTo(fx(f), y);
  }
  g2.stroke();
}

let statusTimer = 0;
function status(dt) {
  statusTimer -= dt;
  if (statusTimer > 0) return;
  statusTimer = 0.25;
  const s = ctx.audio.stats();
  const f = ctx.audio.frame;
  const e = f.engine;
  const eng =
    e.type === 'piston'
      ? `rpm <b>${e.rpm?.toFixed(0)}</b> · firing <b>${e.firingHz?.toFixed(1)} Hz</b>`
      : e.type === 'turbofan'
        ? `N1 <b>${(e.n1 * 100).toFixed(0)}%</b> · fan BPF <b>${e.bpfHz?.toFixed(0)} Hz</b> · buzzsaw ${e.buzzGain?.toFixed(2)}`
        : e.type === 'fighter'
          ? `N1 <b>${(e.n1 * 100).toFixed(0)}%</b> · whine <b>${e.whineHz?.toFixed(0)} Hz</b> · AB rumble ${e.abRumbleGain?.toFixed(2)}`
          : '';
  const st = ctx.aircraft?.state;
  $('status').innerHTML = [
    `audio <b>${s.state}</b> ${s.sampleRate ? `@ ${s.sampleRate} Hz` : '(click Start)'} · profile <b>${s.profile}</b>`,
    `view <b>${s.view.mode}</b> ${s.view.distance.toFixed(0)} m · doppler <b>${s.view.doppler.toFixed(2)}</b> · pan ${s.view.pan.toFixed(2)}`,
    eng,
    st ? `IAS ${(st.ias / KT).toFixed(0)} kt · AGL ${(st.altitudeAGL / FT).toFixed(0)} ft · V/S ${(st.verticalSpeed / FPM).toFixed(0)} fpm · gear ${st.gearPosition.toFixed(2)} · flaps ${st.flaps.toFixed(2)}` : '',
    `speech ${s.speech.supported ? `${s.speech.voices} voices` : 'unsupported'} ${s.speech.busy ? '· <b>speaking</b>' : ''} · ATC <b>${s.atcPhase}</b> · terrain ${Number.isFinite(s.probe.tti) ? `${s.probe.tti.toFixed(1)} s` : '—'}`,
    script ? `script <b>${script.name}</b> t=${script.t.toFixed(1)} s` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// --- boot --------------------------------------------------------------------------------------
/** Scripting handle for automated checks. */
window.__sandbox = {
  get script() {
    return script ? { name: script.name, t: script.t } : null;
  },
  runScript,
  setView,
  ctl,
};
const audioSystem = await initAudio(ctx);
spawn('c172', { along: 30 });
setView('chase');
stepFlight(1 / 60);
stepCamera(1 / 60);
startLoop(ctx, [audioSystem], {
  before: (dt) => {
    const sdt = ctx.paused ? 0 : dt;
    stepScript(sdt);
    stepFlight(sdt);
    stepCamera(dt);
    stepTraffic();
  },
  after: (dt) => {
    drawScope();
    status(dt);
  },
});
