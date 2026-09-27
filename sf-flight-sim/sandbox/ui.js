// UI + audio sandbox: fake ctx, scripted aircraft, crude procedural Bay Area terrain.
// Scenes: ?scene=menu|flight|ils|warn|crash|pause|help|settings|map|touchdown|c172|fa18
// Options: &touch=1 &lang=en &units=metric &t=<seconds to fast-forward> &terrain=fake &reason=<crash reason>
import * as THREE from 'three';
import { EventBus } from '../src/core/bus.js';
import { createSettings } from '../src/core/settings.js';
import { World } from '../src/core/world.js';
import { latLonToLocal, dirFromHeading, FT, KT, NM, WORLD_BOUNDS } from '../src/core/geo.js';
import { SPAWNS } from '../src/world/airports/spawns.js';
import { fallbackRunways, normalizeRunways } from '../src/ui/runways.js';
import * as UI from '../src/ui/index.js';
import * as AUDIO from '../src/audio/index.js';

const params = new URLSearchParams(location.search);
const scene = params.get('scene') ?? 'menu';

// ---------------------------------------------------------------- aircraft catalog (real configs when present)
const realConfigs = Object.values(import.meta.glob('../src/flight/aircraft-configs.js', { eager: true }))[0];
const FAKE_AIRCRAFT = {
  c172: {
    id: 'c172', name: 'Cessna 172 Skyhawk', engine: 'piston', maxRpm: 2700,
    vSpeeds: { vr: 55, vx: 62, vy: 74, vref: 65, vne: 163, stall: 48 }, flapDetents: [0, 10, 20, 30], retractableGear: false,
  },
  b737: {
    id: 'b737', name: 'Boeing 737-800', engine: 'jet',
    vSpeeds: { v1: 140, vr: 145, v2: 152, vref: 142, vne: 340, stall: 112 }, flapDetents: [0, 1, 5, 15, 30, 40],
  },
  fa18: {
    id: 'fa18', name: 'F/A-18 Hornet', engine: 'jet', afterburner: true,
    vSpeeds: { vr: 150, vref: 140, vne: 700, stall: 120 }, flapDetents: [0, 1, 2],
  },
};
const AIRCRAFT = realConfigs?.AIRCRAFT && Object.keys(realConfigs.AIRCRAFT).length >= 3 ? realConfigs.AIRCRAFT : FAKE_AIRCRAFT;

// ---------------------------------------------------------------- fake terrain
const P = (pts) => pts.map(([lat, lon]) => latLonToLocal(lat, lon));
const OCEAN = P([
  [37.97, -122.7], [37.905, -122.645], [37.86, -122.585], [37.83, -122.54], [37.822, -122.49], [37.815, -122.475],
  [37.808, -122.477], [37.79, -122.505], [37.76, -122.512], [37.72, -122.505], [37.66, -122.495], [37.6, -122.505],
  [37.54, -122.52], [37.49, -122.48], [37.44, -122.45], [37.44, -122.7],
]);
const BAY = P([
  [37.822, -122.478], [37.83, -122.47], [37.855, -122.475], [37.88, -122.5], [37.9, -122.49], [37.88, -122.45],
  [37.93, -122.43], [37.97, -122.43], [37.97, -122.34], [37.9, -122.31], [37.86, -122.3], [37.82, -122.29],
  [37.8, -122.28], [37.77, -122.25], [37.72, -122.21], [37.66, -122.18], [37.58, -122.14], [37.5, -122.09],
  [37.44, -122.09], [37.44, -122.19], [37.52, -122.25], [37.58, -122.3], [37.595, -122.35], [37.605, -122.352],
  [37.628, -122.357], [37.634, -122.372], [37.66, -122.385], [37.7, -122.38], [37.735, -122.37], [37.76, -122.385],
  [37.79, -122.39], [37.808, -122.41], [37.806, -122.45], [37.808, -122.477],
]);
const HILLS = [
  [37.7544, -122.4477, 270, 1400], [37.738, -122.454, 230, 1100], [37.688, -122.435, 390, 2300], [37.9235, -122.5965, 760, 3800],
  [37.835, -122.51, 280, 2300], [37.87, -122.24, 430, 2800], [37.82, -122.2, 430, 2800], [37.77, -122.16, 380, 2800],
  [37.56, -122.48, 560, 3300], [37.5, -122.38, 260, 5000], [37.6, -122.45, 250, 3500], [37.88, -122.53, 350, 3000],
].map(([lat, lon, hgt, r]) => ({ ...latLonToLocal(lat, lon), hgt, r2: r * r }));

function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
const terrain = {
  bounds: WORLD_BOUNDS,
  isWater: (x, z) => inPoly(OCEAN, x, z) || inPoly(BAY, x, z),
  getHeight(x, z) {
    if (inPoly(OCEAN, x, z)) return -40;
    if (inPoly(BAY, x, z)) return -10;
    let hgt = 6;
    for (const hl of HILLS) {
      const d2 = (x - hl.x) ** 2 + (z - hl.z) ** 2;
      if (d2 < hl.r2 * 9) hgt += hl.hgt * Math.exp(-d2 / hl.r2);
    }
    return hgt;
  },
};

// ---------------------------------------------------------------- fake ctx
const bus = new EventBus();
const settings = createSettings(bus);
if (params.has('lang')) settings.set('lang', params.get('lang'));
if (params.has('units')) settings.set('units', params.get('units'));
const world = new World();
world.terrain = terrain;

// Real terrain (non-visual data loader from the terrain agent) unless ?terrain=fake
async function loadRealTerrain() {
  const dataMod = Object.values(import.meta.glob('../src/world/terrain/data.js'))[0];
  const lcMod = Object.values(import.meta.glob('../src/data/landcover.js'))[0];
  if (!dataMod) return null;
  const { FLATTEN_ZONES } = await import('../src/world/airports/flatten.js');
  const [buf, meta] = await Promise.all([
    fetch('/data/terrain.bin').then((r) => r.arrayBuffer()),
    fetch('/data/terrain.json').then((r) => r.json()),
  ]);
  let landcover = null;
  try {
    const lc = await (await lcMod()).loadLandcover('/data/landcover.png');
    landcover = { width: lc.width, height: lc.height, bounds: lc.bounds, rgba: lc.data, sample: lc.sample };
  } catch (err) {
    console.warn('landcover unavailable', err);
  }
  const t = await (await dataMod()).createTerrainData(buf, meta, { flattenZones: FLATTEN_ZONES, landcover });
  return { getHeight: t.getHeight, isWater: t.isWater, bounds: t.bounds, landcover };
}
if (params.get('terrain') !== 'fake') {
  try {
    const real = await loadRealTerrain();
    if (real) {
      world.terrain = real;
      terrain.getHeight = real.getHeight;
      terrain.isWater = real.isWater;
    }
  } catch (err) {
    console.warn('real terrain failed, using fake', err);
  }
}

const ctx = {
  THREE, bus, settings, world, aircraft: null, env: null, cameraMode: 'chase', paused: true,
  time: { elapsed: 0, dt: 0, frame: 0 }, fps: 60, camera: new THREE.PerspectiveCamera(),
  dataUrl: (name) => `/data/${name}`,
};
window.__sim = ctx;

const controls = { pitch: 0, roll: 0, yaw: 0, throttle: 0.7, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, lightsOn: true, trim: 0 };
ctx.input = {
  controls,
  bindings: [
    { keys: ['KeyW', 'ArrowUp'], label: 'Pitch down', group: 'Flight controls' },
    { keys: ['KeyS', 'ArrowDown'], label: 'Pitch up', group: 'Flight controls' },
    { keys: ['KeyA', 'ArrowLeft'], label: 'Roll left', group: 'Flight controls' },
    { keys: ['KeyD', 'ArrowRight'], label: 'Roll right', group: 'Flight controls' },
    { keys: ['KeyQ', 'KeyE'], label: 'Rudder', group: 'Flight controls' },
    { keys: ['PageUp', 'PageDown'], label: 'Pitch trim', group: 'Flight controls' },
    { keys: ['KeyR', 'KeyF'], label: 'Throttle', group: 'Engine & systems' },
    { keys: ['Shift+KeyR', 'Shift+KeyF'], label: 'Throttle full / idle', group: 'Engine & systems' },
    { keys: ['BracketRight', 'KeyX'], label: 'Flaps down', group: 'Engine & systems' },
    { keys: ['BracketLeft', 'KeyZ'], label: 'Flaps up', group: 'Engine & systems' },
    { keys: ['KeyG'], label: 'Gear toggle', group: 'Engine & systems' },
    { keys: ['Space'], label: 'Wheel brakes', group: 'Engine & systems' },
    { keys: ['Period'], label: 'Parking brake', group: 'Engine & systems' },
    { keys: ['KeyL'], label: 'Lights', group: 'Engine & systems' },
  ],
  gamepadBindings: [
    { control: 'Left stick', label: 'Pitch / roll' },
    { control: 'Right stick X · LB/RB', label: 'Rudder' },
    { control: 'LT', label: 'Wheel brakes' },
    { control: 'A', label: 'Gear toggle' },
  ],
  update() {},
  reset() {},
  setAxisOverride(axis, v) {
    dbg(`override ${axis}=${v === null ? 'null' : v.toFixed(2)}`);
  },
  trigger(action) {
    dbg(`trigger ${action}`);
    if (action === 'gearToggle') gearCmd = !gearCmd;
  },
};

// ---------------------------------------------------------------- scripted aircraft
const q = new THREE.Quaternion();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');
function makeState(config) {
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(), airspeed: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0,
    heading: 0, pitch: 0, roll: 0, aoa: 0, sideslip: 0, gForce: 1, throttle: 0.7, engineRpm: 0.7, flaps: 0, flapsDetent: 0,
    gearDown: true, gearPosition: 1, brake: 0, parkingBrake: false, surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    onGround: false, stall: false, crashed: false, crashReason: null, lightsOn: true, config,
  };
}

const aircraftId = params.get('aircraft') ?? { c172: 'c172', fa18: 'fa18', menu: settings.aircraftId }[scene] ?? 'b737';
let gearCmd = true;
let simT = Number(params.get('t') ?? 0);

function spawn() {
  const id = AIRCRAFT[settings.aircraftId] && scene === 'menu' ? settings.aircraftId : aircraftId;
  const config = AIRCRAFT[id];
  const state = makeState(config);
  ctx.aircraft = { id, config, sim: null, state };
  bus.emit('aircraft:changed', ctx.aircraft);
}

const runwayMod = Object.values(import.meta.glob('../src/world/airports/runways.js', { eager: true }))[0];
const r28r = (runwayMod?.RUNWAYS ? normalizeRunways(runwayMod.RUNWAYS) : fallbackRunways()).find((e) => e.ident === '28R' && e.airport === 'SFO');
function setPose(s, { x, y, z, heading, pitch, roll, aoa = 3, airspeed, vs }) {
  s.position.set(x, y, z);
  s.heading = ((heading % 360) + 360) % 360;
  s.pitch = pitch;
  s.roll = roll;
  s.aoa = aoa;
  eul.set(pitch * THREE.MathUtils.DEG2RAD, -heading * THREE.MathUtils.DEG2RAD, -roll * THREE.MathUtils.DEG2RAD, 'YXZ');
  s.quaternion.setFromEuler(eul);
  const d = dirFromHeading(heading);
  const hs = Math.sqrt(Math.max(0, airspeed * airspeed - vs * vs));
  s.velocity.set(d.x * hs, vs, d.z * hs);
  s.airspeed = airspeed;
  s.groundSpeed = hs;
  s.verticalSpeed = vs;
  s.altitudeMSL = y;
  s.altitudeAGL = y - Math.max(0, terrain.getHeight(x, z));
}

function script(dt) {
  const a = ctx.aircraft;
  const s = a.state;
  const cfg = a.config;
  simT += dt;
  const t = simT;
  if (s.crashed) return;
  if (scene === 'ils' || scene === 'touchdown') {
    const d = dirFromHeading(r28r.heading);
    const along = Math.max(300, 4.6 * NM - t * 72);
    const cross = 60 + 20 * Math.sin(t / 3);
    const nx = Math.cos((r28r.heading * Math.PI) / 180);
    const nz = Math.sin((r28r.heading * Math.PI) / 180);
    const hgt = Math.tan((3.25 * Math.PI) / 180) * (along + 300) + 4;
    setPose(s, {
      x: r28r.x - d.x * along + nx * cross, y: hgt, z: r28r.z - d.z * along + nz * cross,
      heading: r28r.heading + 2 + Math.sin(t / 4), pitch: 2.5, roll: 2 * Math.sin(t / 2.5), aoa: 5.5, airspeed: 142 * KT, vs: -3.9,
    });
    s.gearDown = true;
    s.gearPosition = 1;
    s.flapsDetent = 4;
    s.flaps = 0.75;
    s.throttle = 0.55;
    s.engineRpm = 0.62;
    s.lightsOn = true;
  } else if (scene === 'warn') {
    // low, slow, gear up and sinking fast toward the bay: STALL + PULL UP + GEAR
    const p0 = latLonToLocal(37.60, -122.30);
    setPose(s, { x: p0.x - t * 55, y: 420 * FT, z: p0.z, heading: 270, pitch: 12, roll: -8, aoa: 14, airspeed: 108 * KT, vs: -26 });
    s.gearDown = false;
    s.gearPosition = 0;
    s.flapsDetent = 2;
    s.flaps = 0.4;
    s.throttle = 0.3;
    s.engineRpm = 0.45;
    s.stall = true;
  } else if (scene === 'c172') {
    const hdg = 60 + 25 * Math.sin(t / 15);
    const p0 = latLonToLocal(37.8105, -122.535);
    const d = dirFromHeading(hdg);
    setPose(s, {
      x: p0.x + d.x * t * 50, y: 1050 * FT + t * 1.2, z: p0.z + d.z * t * 50, heading: hdg,
      pitch: 3 + 2 * Math.sin(t / 5), roll: -18 * Math.sin(t / 7), aoa: 4, airspeed: 96 * KT + 3 * Math.sin(t), vs: 1.2 + 1.5 * Math.sin(t / 5),
    });
    s.throttle = 0.85;
    s.engineRpm = 0.88 + 0.01 * Math.sin(t * 2);
    s.flapsDetent = 1;
    s.flaps = 0.33;
    s.gearDown = true;
    s.gearPosition = 1;
    s.sideslip = 2 * Math.sin(t / 3);
  } else if (scene === 'fa18') {
    const hdg = 75 + t * 6;
    const p0 = latLonToLocal(37.80, -122.56);
    setPose(s, {
      x: p0.x + t * 180, y: 900 + 30 * Math.sin(t / 3), z: p0.z, heading: hdg, pitch: 8 + 5 * Math.sin(t / 3), roll: 62 + 8 * Math.sin(t / 2),
      aoa: 11, airspeed: 420 * KT, vs: 12 * Math.sin(t / 3),
    });
    s.throttle = 1;
    s.engineRpm = 1.02;
    s.gearDown = false;
    s.gearPosition = 0;
    s.gForce = 5.4 + 0.4 * Math.sin(t);
    s.flapsDetent = 0;
    s.flaps = 0;
  } else {
    // generic flight: bank/pitch sine, climbing, gear transitions
    const hdg = 20 + 10 * Math.sin(t / 12);
    const p0 = latLonToLocal(37.64, -122.39);
    const d = dirFromHeading(hdg);
    const vs = 1400 * FT / 60;
    setPose(s, {
      x: p0.x + d.x * t * 95, y: 2500 * FT + t * vs, z: p0.z + d.z * t * 95, heading: hdg,
      pitch: 6 + 3 * Math.sin(t / 5), roll: 22 * Math.sin(t / 6), aoa: 4.5 + Math.sin(t / 4), airspeed: 205 * KT + 12 * Math.sin(t / 7), vs,
    });
    s.throttle = 0.86;
    s.engineRpm = 0.88;
    s.sideslip = Math.sin(t / 2);
    s.gForce = 1 / Math.cos((s.roll * Math.PI) / 180);
    s.trim = 0.25 + 0.1 * Math.sin(t / 8);
    s.autoTrim = 0.2;
    // gear cycles every 10 s
    const want = Math.floor(t / 10) % 2 === 0;
    if (want !== gearCmd) {
      gearCmd = want;
      bus.emit('aircraft:gear', { down: want });
    }
    s.gearDown = gearCmd;
    s.gearPosition = Math.max(0, Math.min(1, s.gearPosition + (gearCmd ? dt : -dt) / 4));
    const det = Math.floor(t / 7) % 3;
    if (det !== s.flapsDetent) {
      s.flapsDetent = det;
      bus.emit('aircraft:flaps', { detent: det });
    }
    const target = det / (cfg.flapDetents.length - 1);
    s.flaps += Math.sign(target - s.flaps) * Math.min(Math.abs(target - s.flaps), dt * 0.2);
  }
}

// ---------------------------------------------------------------- background "camera view"
const bg = document.getElementById('bg');
const bgc = bg.getContext('2d');
function drawBg() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (bg.width !== W || bg.height !== H) {
    bg.width = W;
    bg.height = H;
  }
  const s = ctx.aircraft?.state;
  bgc.save();
  bgc.translate(W / 2, H / 2);
  bgc.rotate(((-(s?.roll ?? 0) * Math.PI) / 180) * 0.8);
  bgc.translate(0, (s?.pitch ?? 0) * H * 0.012);
  const sky = bgc.createLinearGradient(0, -H, 0, 0);
  sky.addColorStop(0, '#3f6fa8');
  sky.addColorStop(0.7, '#9ec1e0');
  sky.addColorStop(1, '#dfe8ee');
  bgc.fillStyle = sky;
  bgc.fillRect(-W * 2, -H * 2, W * 4, H * 2);
  const sea = bgc.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#9fb3bf');
  sea.addColorStop(0.15, '#476b7e');
  sea.addColorStop(1, '#1d3a4c');
  bgc.fillStyle = sea;
  bgc.fillRect(-W * 2, 0, W * 4, H * 2);
  // a few "hills" on the horizon
  bgc.fillStyle = '#56685c';
  bgc.beginPath();
  bgc.moveTo(-W, 0);
  for (let x = -W; x <= W; x += 40) bgc.lineTo(x, -18 - 22 * Math.abs(Math.sin(x / 170)) - 10 * Math.sin(x / 57));
  bgc.lineTo(W, 0);
  bgc.fill();
  bgc.restore();
  // a stand-in aircraft silhouette in the middle (chase view)
  bgc.fillStyle = 'rgba(235,238,242,0.95)';
  bgc.save();
  bgc.translate(W / 2, H * 0.56);
  bgc.rotate(((s?.roll ?? 0) * Math.PI) / 180 * 0.2);
  bgc.fillRect(-90, -4, 180, 8);
  bgc.fillRect(-10, -16, 20, 34);
  bgc.fillRect(-30, -24, 60, 6);
  bgc.restore();
}

// ---------------------------------------------------------------- boot
const dbgEl = document.getElementById('dbg');
function dbg(msg) {
  dbgEl.textContent = msg;
}

spawn();
bus.on('settings:changed', ({ key }) => (key === 'aircraftId' || key === 'spawnId') && spawn());
bus.on('sim:pause', () => (ctx.paused = true));
bus.on('sim:resume', () => (ctx.paused = false));
bus.on('sim:reset', () => {
  simT = 0;
  spawn();
});

const ui = await UI.init(ctx, {
  aircraft: AIRCRAFT,
  spawns: SPAWNS,
  touch: params.has('touch') ? params.get('touch') === '1' : undefined,
});
let audio = null;
try {
  audio = await AUDIO.init(ctx);
  window.__audio = audio;
} catch (err) {
  console.error('audio init failed', err);
}

const flying = scene !== 'menu';
ctx.paused = !flying;
script(0.016);
bus.emit('sim:ready', ctx);

if (scene === 'crash') {
  setTimeout(() => {
    ctx.aircraft.state.crashed = true;
    ctx.aircraft.state.crashReason = params.get('reason') ?? 'Golden Gate Bridge';
    bus.emit('aircraft:crash', { reason: ctx.aircraft.state.crashReason, state: ctx.aircraft.state });
  }, 600);
}
if (scene === 'pause') setTimeout(() => ctx.ui.pause(), 300);
if (scene === 'help') setTimeout(() => ctx.ui.pause('help'), 300);
if (scene === 'settings') setTimeout(() => ctx.ui.pause('settings'), 300);
if (scene === 'map') setTimeout(() => ctx.ui.openMap(), 300);
if (scene === 'touchdown' || scene === 'flight') {
  setTimeout(() => bus.emit('aircraft:touchdown', { verticalSpeed: -0.85, groundSpeed: 66 }), 1700);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  ctx.time.dt = dt;
  ctx.time.elapsed += dt;
  ctx.time.frame++;
  ctx.fps = ctx.fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  if (!ctx.paused) script(dt);
  // chase camera ~30 m behind the aircraft (for audio distance/doppler)
  const st = ctx.aircraft?.state;
  if (st) {
    const d = dirFromHeading(st.heading);
    ctx.camera.position.set(st.position.x - d.x * 30, st.position.y + 8, st.position.z - d.z * 30);
  }
  drawBg();
  ui.update(ctx.paused ? 0 : dt, ctx);
  audio?.update?.(ctx.paused ? 0 : dt, ctx);
}
requestAnimationFrame(frame);
