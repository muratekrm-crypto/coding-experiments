// UI sandbox: the real UI system on a fake ctx (imagery ground plane, scripted aircraft states).
//   ui.html?scene=menu|flight|ils|warn|crash|ditch|pause|help|map|mission|results|rings|cockpit|landing|busy|behind
//          &aircraft=c172|b737|fa18 &lang=en &units=metric &touch=1 &manual=1 &fly=1 &mission=<id> &turn=0..1 &tab=<menu tab>
// window.__ctx / __ui / __scene expose handles for scripted checks (tools/shot.mjs --eval).
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal, dirFromHeading, FT, KT, FPM, NM, WORLD_BOUNDS } from '../src/core/geo.js';
import { AIRCRAFT } from '../src/flight/aircraft-configs.js';
import { RUNWAYS, getRunway, finalApproachPoint } from '../src/world/airports/runways.js';
import { SPAWNS } from '../src/world/airports/spawns.js';
import * as ui from '../src/ui/index.js';

const params = new URLSearchParams(location.search);
const sceneName = params.get('scene') ?? 'flight';
const ctx = createContext({ canvas: document.getElementById('scene') });
window.__ctx = ctx;
ctx.manual = params.has('manual');
ctx.fps = 60;
for (const k of ['lang', 'units']) if (params.has(k)) ctx.settings.set(k, params.get(k));
ctx.settings.set('showHud', true);

// ------------------------------------------------------------------ scene: sky, haze, imagery ground
const { scene, renderer } = ctx;
{
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#2f6db3');
  gr.addColorStop(0.55, '#86b7e3');
  gr.addColorStop(1, '#d9e8f3');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}
scene.fog = new THREE.Fog(0xc9dcec, 6000, 70000);
const B = WORLD_BOUNDS;
const groundMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(B.maxX - B.minX, B.maxZ - B.minZ), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set((B.minX + B.maxX) / 2, 0, (B.minZ + B.maxZ) / 2);
scene.add(ground);
const ocean = new THREE.Mesh(new THREE.PlaneGeometry(400000, 400000), new THREE.MeshBasicMaterial({ color: 0x1d3b52, toneMapped: false }));
ocean.rotation.x = -Math.PI / 2;
ocean.position.y = -1;
scene.add(ocean);
const texReady = new Promise((resolve) => {
  new THREE.TextureLoader().load(
    ctx.data.url('imagery-base.jpg'),
    (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      groundMat.map = t;
      groundMat.needsUpdate = true;
      resolve();
    },
    undefined,
    () => resolve(),
  );
});

// ------------------------------------------------------------------ fake world / systems
ctx.world.terrain = { getHeight: () => 0, isWater: () => true, getNormal: (x, z, o) => Object.assign(o, { x: 0, y: 1, z: 0 }), bounds: B };
const LM = (id, en, tr, lat, lon, height) => ({ id, name: { en, tr }, ...latLonToLocal(lat, lon), y: 0, height });
ctx.landmarks = {
  list: [
    LM('golden-gate', 'Golden Gate Bridge', 'Golden Gate Köprüsü', 37.8199, -122.4783, 227),
    LM('bay-bridge', 'Bay Bridge', 'Bay Bridge', 37.7983, -122.3778, 160),
    LM('alcatraz', 'Alcatraz', 'Alcatraz', 37.8267, -122.423, 41),
    LM('salesforce', 'Salesforce Tower', 'Salesforce Kulesi', 37.7897, -122.3972, 326),
    LM('transamerica', 'Transamerica Pyramid', 'Transamerica Piramidi', 37.7952, -122.4028, 260),
    LM('coit', 'Coit Tower', 'Coit Kulesi', 37.8024, -122.4058, 64),
    LM('sutro', 'Sutro Tower', 'Sutro Kulesi', 37.7552, -122.4528, 298),
    LM('ferry', 'Ferry Building', 'Ferry Building', 37.7955, -122.3937, 75),
    LM('oracle', 'Oracle Park', 'Oracle Park', 37.7786, -122.3893, 30),
    LM('palace', 'Palace of Fine Arts', 'Güzel Sanatlar Sarayı', 37.8029, -122.4484, 49),
  ],
  bridgePaths: {},
};
ctx.airports = { RUNWAYS, SPAWNS };
ctx.ambient = {
  aircraft: [
    { ...latLonToLocal(37.655, -122.29), y: 900, heading: 298, type: 'a320', callsign: 'BAY412' },
    { ...latLonToLocal(37.7, -122.33), y: 1500, heading: 120, type: 'b738', callsign: 'PAC88' },
    { ...latLonToLocal(37.76, -122.24), y: 700, heading: 310, type: 'e175', callsign: 'GGA21' },
    { ...latLonToLocal(37.83, -122.47), y: 450, heading: 80, type: 'c172', callsign: 'N4521K' },
  ],
  boats: [],
};
const audioLog = [];
ctx.audio = { unlocked: false, unlock() {}, say() {}, play: (n) => audioLog.push(n), stats: () => ({}) };
const overrides = {};
const triggers = [];
ctx.input = {
  controls: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0 },
  bindings: params.has('bindings')
    ? [
        { keys: ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'], label: { tr: 'Burun aşağı / yukarı', en: 'Pitch down / up' }, group: 'flight' },
        { keys: ['KeyA', 'KeyD'], label: { tr: 'Yatış', en: 'Roll' }, group: 'flight' },
        { keys: ['KeyG'], label: { tr: 'İniş takımı', en: 'Gear' }, group: 'systems' },
      ]
    : [],
  update() {},
  reset() {},
  setAxisOverride: (a, v) => (overrides[a] = v),
  trigger: (a) => triggers.push(a),
};
window.__inputLog = { overrides, triggers, audioLog };

// ------------------------------------------------------------------ fake aircraft
const toQuat = (hdg, pitch, roll) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * THREE.MathUtils.DEG2RAD, -hdg * THREE.MathUtils.DEG2RAD, -roll * THREE.MathUtils.DEG2RAD, 'YXZ'));

function makeState(config, o) {
  const d = dirFromHeading(o.heading);
  const spd = (o.speedKt ?? 100) * KT;
  const vs = (o.vsFpm ?? 0) * FPM;
  const gh = config.gearHeight ?? 1.5;
  const y = o.y ?? (o.aglFt != null ? o.aglFt * FT + gh : gh);
  const det = o.flapsDetent ?? 0;
  const maxF = config.flapDetents?.at(-1) ?? 30;
  const gamma = Math.atan2(vs, spd) * THREE.MathUtils.RAD2DEG;
  return {
    position: new THREE.Vector3(o.x, y, o.z),
    quaternion: toQuat(o.heading, o.pitch ?? 0, o.roll ?? 0),
    velocity: new THREE.Vector3(d.x * spd, vs, d.z * spd),
    angularVelocity: new THREE.Vector3(),
    airspeed: spd,
    ias: spd,
    mach: spd / 340,
    groundSpeed: spd,
    verticalSpeed: vs,
    altitudeMSL: y,
    altitudeAGL: y - gh,
    heading: o.heading,
    pitch: o.pitch ?? 0,
    roll: o.roll ?? 0,
    aoa: (o.pitch ?? 0) - gamma,
    sideslip: o.slip ?? 0,
    gForce: o.g ?? 1,
    throttle: o.throttle ?? 0.6,
    engineRpm: o.rpm ?? 0.8,
    thrust: 0,
    afterburner: o.ab ?? 0,
    flaps: (config.flapDetents?.[det] ?? 0) / maxF,
    flapsDetent: det,
    flapsAngle: config.flapDetents?.[det] ?? 0,
    gearDown: o.gearDown ?? true,
    gearPosition: o.gearDown === false ? 0 : 1,
    gearCompression: [],
    steering: 0,
    brake: o.brake ?? 0,
    parkingBrake: !!o.parkingBrake,
    speedbrake: o.speedbrake ?? 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    trim: o.trim ?? 0.1,
    onGround: !!o.onGround,
    groundType: o.onGround ? 'runway' : null,
    scraping: false,
    stall: false,
    stallWarning: !!o.stallWarning,
    crashed: !!o.crashed,
    crashReason: o.crashReason ?? null,
    lightsOn: true,
    wind: new THREE.Vector3(),
    time: o.time ?? 42,
    config,
  };
}

function setAircraft(id, o) {
  const config = AIRCRAFT[id] ?? AIRCRAFT.c172;
  const state = makeState(config, o);
  const sim = {
    state,
    reset(spawn) {
      const ns = makeState(config, { x: spawn.x, z: spawn.z, y: spawn.onGround ? undefined : spawn.alt, heading: spawn.heading, speedKt: (spawn.speed ?? 50) / KT, onGround: spawn.onGround, gearDown: spawn.gearDown, flapsDetent: config.flapMap?.[spawn.flaps ?? 0] ?? 0, time: 0, throttle: spawn.throttle });
      Object.assign(state, ns);
    },
    update(dt) {
      if (!params.has('fly') || state.crashed || state.onGround) return;
      state.position.addScaledVector(state.velocity, dt);
      state.altitudeMSL = state.position.y;
      state.altitudeAGL = state.position.y - (config.gearHeight ?? 1.5);
      state.time += dt;
    },
  };
  ctx.aircraft = { id, config, sim, state };
  ctx.bus.emit('aircraft:changed', ctx.aircraft);
}

// aircraft visual (optional: the aircraft agent's model builder)
const holder = new THREE.Group();
scene.add(holder);
async function loadModel(id) {
  try {
    const m = await import('../src/aircraft/models/index.js');
    const model = m.buildModel(id, { quality: 'low', renderer });
    holder.clear();
    holder.add(model.group);
    return model;
  } catch (err) {
    console.warn('[ui sandbox] no aircraft model', err?.message);
    const b = new THREE.Mesh(new THREE.ConeGeometry(1.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
    b.rotation.x = -Math.PI / 2;
    holder.add(b);
    return { info: { radius: 6 } };
  }
}

// ------------------------------------------------------------------ scenarios
const ac = params.get('aircraft');
const rw28R = getRunway('28R', 'SFO');
const fwd = (rw, along) => ({ x: rw.threshold.x + rw.dir.x * along, z: rw.threshold.z + rw.dir.z * along });
const sfoClimb = { ...fwd(rw28R, 4600), aglFt: 650, heading: 297.8, pitch: 9, roll: 14, speedKt: 82, vsFpm: 720, throttle: 1, rpm: 0.93, flapsDetent: 1 };
const SCENES = {
  menu: { id: ac ?? 'c172', st: { ...fwd(rw28R, -20), heading: 297.8, onGround: true, speedKt: 0, time: 0 }, paused: true },
  flight: { id: ac ?? 'c172', st: sfoClimb },
  ils: (() => {
    const p = finalApproachPoint(rw28R, 3);
    const r = { x: -rw28R.dir.z, z: rw28R.dir.x };
    return { id: ac ?? 'b737', st: { x: p.x + r.x * 45, z: p.z + r.z * 45, y: p.y + 22, heading: 297.8 - 1.5, pitch: 2.5, roll: -3, speedKt: 146, vsFpm: -760, throttle: 0.55, rpm: 0.62, flapsDetent: 4, gearDown: true } };
  })(),
  warn: { id: ac ?? 'b737', st: { ...fwd(rw28R, -9000), aglFt: 420, heading: 270, pitch: -6, roll: 41, speedKt: 172, vsFpm: -2900, throttle: 0.1, rpm: 0.3, gearDown: false, stallWarning: true } },
  crash: { id: ac ?? 'c172', st: { ...latLonToLocal(37.7897, -122.3982), y: 180, heading: 60, speedKt: 110, vsFpm: -400, crashed: true, crashReason: 'Collided with Salesforce Tower', time: 312 }, crash: true },
  ditch: { id: ac ?? 'b737', st: { ...latLonToLocal(37.75, -122.33), y: 3, heading: 60, speedKt: 140, vsFpm: -900, crashed: true, crashReason: 'Ditched in the Bay', time: 95 }, crash: true },
  pause: { id: ac ?? 'c172', st: sfoClimb, after: () => ctx.ui.pause() },
  help: { id: ac ?? 'c172', st: sfoClimb, after: () => ctx.ui.showHelp() },
  map: { id: ac ?? 'c172', st: { ...latLonToLocal(37.775, -122.37), y: 600, heading: 320, pitch: 2, speedKt: 110 }, after: () => ctx.ui.openMap() },
  mission: { id: ac ?? 'c172', st: sfoClimb, after: () => ctx.ui.startMission(params.get('mission') ?? 'golden-gate'), prerun: 2 },
  results: {
    id: ac ?? 'b737',
    st: { ...fwd(rw28R, 900), onGround: true, heading: 297.8, speedKt: 12 },
    after: () =>
      ctx.ui.showResults({
        id: 'landing-28l',
        name: { tr: "SFO 28L'ye puanlı iniş", en: 'Scored landing, SFO 28L' },
        kind: 'landing',
        success: true,
        stars: 2,
        score: 812,
        parts: { rate: 250, centre: 214, aim: 168, speed: 180 },
        metrics: { fpm: 168, centrelineM: 3.4, aimErrorM: 142, iasKt: 149, vrefKt: 141 },
        best: { score: 744, stars: 2 },
        newBest: true,
        nextId: null,
      }),
  },
  rings: {
    id: ac ?? 'c172',
    st: sfoClimb,
    after: () =>
      ctx.ui.showResults({ id: 'alcatraz', name: { tr: 'Alcatraz turu', en: 'Alcatraz circuit' }, kind: 'rings', success: true, stars: 3, score: 968, hit: 9, total: 9, time: 131.4, par: 142, newBest: false, best: { score: 990, stars: 3 }, nextId: 'bay-bridge' }),
  },
  cockpit: { id: ac ?? 'c172', st: { ...latLonToLocal(37.812, -122.52), y: 380, heading: 75, pitch: 3, roll: -8, speedKt: 105 }, cockpit: true },
  // mission ring behind the aircraft (&turn=0..1 of a half turn): the off-screen arrow + its label
  // must stay clear of the PFD, the touch controls and the mission pill
  behind: {
    id: ac ?? 'c172',
    st: sfoClimb,
    after: () => {
      ctx.ui.startMission(params.get('mission') ?? 'golden-gate');
      const s = ctx.aircraft.state;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * Number(params.get('turn') ?? 0.97));
      s.quaternion.premultiply(q);
      s.velocity.applyQuaternion(q);
      s.heading = (s.heading - 180 * Number(params.get('turn') ?? 0.97) + 720) % 360;
    },
    prerun: 2,
  },
  landing: { id: ac ?? 'b737', st: sfoClimb, after: () => ctx.ui.startMission('landing-28l'), prerun: 2 },
  // worst case for the layout: approach guidance + mission display + three warnings + two toasts
  busy: {
    id: ac ?? 'b737',
    st: sfoClimb,
    after: () => {
      ctx.ui.startMission('landing-28l');
      const s = ctx.aircraft.state;
      s.position.y = 190;
      s.altitudeMSL = 190;
      s.altitudeAGL = 186;
      s.gearPosition = 0;
      s.gearDown = false;
      s.verticalSpeed = -15;
      s.velocity.y = -15;
      s.stallWarning = true;
      const en = ctx.settings.lang === 'en';
      ctx.ui.toast(en ? 'Flaps 15' : 'Flap 15');
      ctx.ui.toast(en ? 'Gear up' : 'İniş takımı yukarı', { kind: 'warn' });
    },
    prerun: 3,
  },
};
const S = SCENES[sceneName] ?? SCENES.flight;

// ------------------------------------------------------------------ boot
setAircraft(S.id, S.st);
const model = await loadModel(S.id);
const uiSys = await ui.init(ctx);
window.__ui = ctx.ui;
ctx.cameraMode = S.cockpit ? 'cockpit' : 'chase';
ctx.paused = !!S.paused;
ctx.ready = true;
ctx.bus.on('sim:pause', () => (ctx.paused = true));
ctx.bus.on('sim:resume', () => (ctx.paused = false));
ctx.bus.on('camera:set', (e) => {
  ctx.cameraMode = e.mode;
  ctx.bus.emit('camera:mode', { mode: e.mode });
});
// minimal stand-in for main.js: respawn on aircraft / spawn changes and on sim:reset
const respawnFromSettings = () => {
  const sp = SPAWNS.find((x) => x.id === ctx.settings.spawnId) ?? SPAWNS[0];
  setAircraft(ctx.settings.aircraftId, { x: sp.x, z: sp.z, y: sp.onGround ? undefined : sp.alt, heading: sp.heading, onGround: sp.onGround, speedKt: sp.onGround ? 0 : (AIRCRAFT[ctx.settings.aircraftId]?.vSpeeds?.vref ?? 80) + 10, gearDown: sp.gearDown, flapsDetent: 2, time: 0, vsFpm: sp.onGround ? 0 : -700 });
};
ctx.bus.on('settings:changed', ({ key }) => (key === 'aircraftId' || key === 'spawnId') && respawnFromSettings());
ctx.bus.on('sim:reset', respawnFromSettings);
ctx.bus.emit('sim:ready', ctx);
S.after?.();
if (params.has('tab')) ctx.ui.menu.setTab(params.get('tab'));
if (S.crash) ctx.bus.emit('aircraft:crash', { reason: ctx.aircraft.state.crashReason, state: ctx.aircraft.state });

// chase / cockpit camera
const cam = ctx.camera;
const camSys = {
  update(dt) {
    const a = ctx.aircraft;
    if (!a) return;
    const s = a.state;
    a.sim.update(ctx.paused ? 0 : dt);
    holder.position.copy(s.position);
    holder.quaternion.copy(s.quaternion);
    holder.visible = ctx.cameraMode !== 'cockpit';
    const R = model?.info?.radius ?? 8;
    if (ctx.cameraMode === 'cockpit') {
      const eye = new THREE.Vector3(...(a.config.cockpitEye ?? [0, 1, -2])).applyQuaternion(s.quaternion).add(s.position);
      cam.position.copy(eye);
      cam.quaternion.copy(s.quaternion);
      cam.fov = 70;
    } else {
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(s.quaternion);
      f.y = 0;
      f.normalize();
      cam.position.copy(s.position).addScaledVector(f, -R * 3.2 - 6).add(new THREE.Vector3(0, R * 0.75 + 2, 0));
      cam.lookAt(s.position.x + f.x * R * 2, s.position.y + R * 0.15, s.position.z + f.z * R * 2);
      cam.fov = 60;
    }
    cam.near = 0.1;
    cam.updateProjectionMatrix();
  },
};
const dt = 1 / 60;
for (let i = 0; i < (S.prerun ?? 0); i++) {
  camSys.update(dt);
  uiSys.update(ctx.paused ? 0 : dt, ctx);
}
if (S.crash) for (let i = 0; i < 100; i++) uiSys.update(0, ctx);
await texReady;
await Promise.race([ctx.ui.map.ready, new Promise((r) => setTimeout(r, 15000))]);
window.__scene = { name: sceneName, audioLog, triggers, overrides, camSys, uiSys };
startLoop(ctx, [camSys, { update: (d) => uiSys.update(ctx.paused ? 0 : d, ctx) }]);
