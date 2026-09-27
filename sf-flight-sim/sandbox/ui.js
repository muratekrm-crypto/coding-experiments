// UI sandbox: fake ctx (real renderer + simple 3D scene), fake flat-ish terrain with a rough Bay
// Area land/water mask (so the map fallback shading has shapes), scripted aircraft states.
//   ?scene=menu|flight|ils|warn|crash|pause|help|map|mission|results|cockpit  &lang=en  &units=metric
//   &touch=1  &manual=1 (frames driven by tools/shot.mjs)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal, dirFromHeading, FT, KT, FPM, WORLD_BOUNDS } from '../src/core/geo.js';
import { SPAWNS } from '../src/world/airports/spawns.js';
import { FALLBACK_RUNWAYS } from '../src/ui/missions/fallback-runways.js';
import * as ui from '../src/ui/index.js';
import { t } from '../src/ui/i18n.js';

const params = new URLSearchParams(location.search);
const scene = params.get('scene') || 'menu';
if (params.has('manual')) document.body.classList.add('shot');

// scene links for interactive use
const nav = document.getElementById('scenes');
for (const s of ['menu', 'flight', 'ils', 'warn', 'crash', 'pause', 'help', 'map', 'mission', 'results', 'cockpit']) {
  const q = new URLSearchParams(location.search);
  q.set('scene', s);
  nav.insertAdjacentHTML('beforeend', `<a href="?${q}">${s}</a>`);
}

// ---- fake data -----------------------------------------------------------------------------------
const L = (lat, lon) => latLonToLocal(lat, lon);
const poly = (pts) => pts.map(([lat, lon]) => L(lat, lon));
const LAND = [
  // SF peninsula (+ SFO) down to the south edge
  poly([
    [37.8105, -122.477], [37.807, -122.44], [37.808, -122.41], [37.8, -122.4], [37.795, -122.392], [37.776, -122.386],
    [37.745, -122.375], [37.72, -122.38], [37.683, -122.383], [37.645, -122.39], [37.632, -122.378], [37.628, -122.355],
    [37.607, -122.354], [37.6, -122.365], [37.58, -122.33], [37.555, -122.295], [37.52, -122.255], [37.49, -122.215],
    [37.45, -122.18], [37.45, -122.44], [37.5, -122.475], [37.55, -122.515], [37.6, -122.5], [37.66, -122.497],
    [37.7, -122.502], [37.735, -122.507], [37.765, -122.511], [37.781, -122.513], [37.79, -122.495],
  ]),
  // Marin
  poly([
    [37.96, -122.65], [37.9, -122.65], [37.875, -122.61], [37.85, -122.57], [37.828, -122.535], [37.826, -122.482],
    [37.845, -122.472], [37.868, -122.458], [37.885, -122.44], [37.905, -122.455], [37.925, -122.485], [37.945, -122.44], [37.96, -122.47],
  ]),
  // East Bay
  poly([
    [37.96, -122.33], [37.925, -122.375], [37.9, -122.315], [37.868, -122.306], [37.83, -122.298], [37.812, -122.325],
    [37.795, -122.325], [37.778, -122.296], [37.752, -122.262], [37.722, -122.228], [37.7, -122.205], [37.66, -122.18],
    [37.61, -122.14], [37.56, -122.1], [37.96, -122.1],
  ]),
  // Angel Island, Treasure Island / YBI, Alcatraz
  poly([[37.872, -122.44], [37.866, -122.42], [37.855, -122.418], [37.85, -122.43], [37.857, -122.447]]),
  poly([[37.832, -122.378], [37.83, -122.36], [37.81, -122.36], [37.807, -122.372], [37.812, -122.38]]),
  poly([[37.828, -122.425], [37.828, -122.4215], [37.825, -122.421], [37.825, -122.4245]]),
];
const HILLS = [
  [37.7544, -122.4477, 280, 900],
  [37.758, -122.458, 160, 500],
  [37.685, -122.435, 390, 1600],
  [37.835, -122.51, 260, 1500],
  [37.923, -122.596, 780, 2600],
  [37.82, -122.2, 420, 3200],
  [37.55, -122.4, 420, 4500],
  [37.8024, -122.4058, 70, 180],
  [37.861, -122.433, 230, 700],
].map(([lat, lon, h, s]) => ({ ...L(lat, lon), h, s }));

function inPoly(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i];
    const b = p[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
const isLand = (x, z) => LAND.some((p) => inPoly(x, z, p));
const terrain = {
  bounds: WORLD_BOUNDS,
  getHeight(x, z) {
    if (!isLand(x, z)) return x < -12000 ? -50 : -12;
    let h = 6;
    for (const hl of HILLS) {
      const d2 = (x - hl.x) ** 2 + (z - hl.z) ** 2;
      h += hl.h * Math.exp(-d2 / (2 * hl.s * hl.s));
    }
    return h;
  },
  isWater: (x, z) => !isLand(x, z),
  getNormal: (x, z, out) => Object.assign(out, { x: 0, y: 1, z: 0 }),
};

const LANDMARKS = [
  ['golden-gate', 'Golden Gate Köprüsü', 'Golden Gate Bridge', 37.8199, -122.4783, 227],
  ['alcatraz', 'Alcatraz', 'Alcatraz', 37.8267, -122.423, 41],
  ['coit-tower', 'Coit Kulesi', 'Coit Tower', 37.8024, -122.4058, 64],
  ['transamerica', 'Transamerica Piramidi', 'Transamerica Pyramid', 37.7952, -122.4028, 260],
  ['salesforce', 'Salesforce Kulesi', 'Salesforce Tower', 37.7897, -122.3972, 326],
  ['ferry-building', 'Ferry Building', 'Ferry Building', 37.7955, -122.3937, 75],
  ['bay-bridge', 'Bay Bridge', 'Bay Bridge', 37.7983, -122.3778, 160],
  ['sutro-tower', 'Sutro Kulesi', 'Sutro Tower', 37.7552, -122.4528, 298],
  ['twin-peaks', 'Twin Peaks', 'Twin Peaks', 37.7544, -122.4477, 0],
  ['palace', 'Güzel Sanatlar Sarayı', 'Palace of Fine Arts', 37.8029, -122.4484, 49],
  ['oracle-park', 'Oracle Park', 'Oracle Park', 37.7786, -122.3893, 40],
  ['treasure-island', 'Treasure Island', 'Treasure Island', 37.8235, -122.3706, 0],
  ['angel-island', 'Angel Adası', 'Angel Island', 37.8609, -122.4326, 0],
  ['city-hall', 'Belediye Binası', 'City Hall', 37.7793, -122.4193, 94],
  ['pier-39', 'Pier 39', 'Pier 39', 37.8087, -122.4098, 0],
  ['lombard', 'Lombard Caddesi', 'Lombard Street', 37.8021, -122.4187, 0],
  ['mt-tam', 'Tamalpais Dağı', 'Mount Tamalpais', 37.9235, -122.5965, 784],
  ['sausalito', 'Sausalito', 'Sausalito', 37.8591, -122.4853, 0],
  ['candlestick', 'Candlestick Point', 'Candlestick Point', 37.7133, -122.3862, 0],
  ['san-bruno', 'San Bruno Dağı', 'San Bruno Mountain', 37.6879, -122.4337, 400],
].map(([id, tr, en, lat, lon, height]) => ({ id, name: { tr, en }, ...L(lat, lon), y: 0, height }));

const FAKE_AIRCRAFT = {
  c172: {
    id: 'c172', name: 'Cessna 172S Skyhawk', engine: 'piston', engineCount: 1, gearHeight: 1.2, wingspan: 11, length: 8.28,
    vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 48, stallClean: 53 }, flapDetents: [0, 10, 20, 30], retractableGear: false,
    description: { tr: 'Dünyanın en çok üretilen uçağı. Yavaş, affedici ve öğrenmesi kolay — ilk uçuş için ideal.', en: 'The most-produced aircraft ever. Slow, forgiving and easy to learn — perfect for a first flight.' },
  },
  b737: {
    id: 'b737', name: 'Boeing 737-800', engine: 'jet', engineCount: 2, gearHeight: 2.6, wingspan: 35.8, length: 39.5,
    vSpeeds: { vr: 145, vref: 142, vne: 340, stall: 115, stallClean: 150 }, flapDetents: [0, 1, 5, 15, 30, 40], retractableGear: true,
    description: { tr: 'Çift motorlu yolcu jeti. Ağır ve ağırbaşlı; SFO’ya ILS yaklaşmaları için birebir.', en: 'Twin-engine airliner. Heavy and stately — made for ILS approaches into SFO.' },
  },
  fa18: {
    id: 'fa18', name: 'F/A-18 Hornet', engine: 'jet', engineCount: 2, gearHeight: 2.2, wingspan: 12.3, length: 17.1, afterburner: true,
    vSpeeds: { vr: 150, vref: 140, vne: 750, stall: 110, stallClean: 125 }, flapDetents: [0, 1, 2], retractableGear: true,
    description: { tr: 'Süpersonik avcı uçağı. Art yakıcı, müthiş tırmanma ve jilet gibi keskin manevralar.', en: 'Supersonic fighter. Afterburners, a monster climb rate and razor-sharp handling.' },
  },
};

// prefer the real flight module's catalogue / bindings when it is available
const flightMod = await import('../src/flight/index.js').catch(() => null);
const AIRCRAFT = Object.keys(flightMod?.AIRCRAFT ?? {}).length >= 3 ? flightMod.AIRCRAFT : FAKE_AIRCRAFT;

const FAKE_BINDINGS = [
  { keys: ['KeyW', 'ArrowUp'], label: { tr: 'Burun aşağı', en: 'Pitch down' }, group: 'flight' },
  { keys: ['KeyS', 'ArrowDown'], label: { tr: 'Burun yukarı', en: 'Pitch up' }, group: 'flight' },
  { keys: ['KeyA', 'ArrowLeft'], label: { tr: 'Sola yatış', en: 'Roll left' }, group: 'flight' },
  { keys: ['KeyD', 'ArrowRight'], label: { tr: 'Sağa yatış', en: 'Roll right' }, group: 'flight' },
  { keys: ['KeyQ', 'KeyE'], label: { tr: 'Dümen / burun tekerleği', en: 'Rudder / nosewheel' }, group: 'flight' },
  { keys: ['PageUp', 'PageDown'], label: { tr: 'Pitch trim', en: 'Pitch trim' }, group: 'flight' },
  { keys: ['KeyR', 'KeyF'], label: { tr: 'Gaz artır / azalt', en: 'Throttle up / down' }, group: 'engine' },
  { keys: ['Shift+KeyR', 'Shift+KeyF'], label: { tr: 'Tam gaz / rölanti', en: 'Full / idle' }, group: 'engine' },
  { keys: ['BracketRight', 'KeyX'], label: { tr: 'Flap indir', en: 'Flaps down' }, group: 'systems' },
  { keys: ['BracketLeft', 'KeyZ'], label: { tr: 'Flap topla', en: 'Flaps up' }, group: 'systems' },
  { keys: ['KeyG'], label: { tr: 'İniş takımı', en: 'Landing gear' }, group: 'systems' },
  { keys: ['Space'], label: { tr: 'Tekerlek freni (basılı)', en: 'Wheel brakes (hold)' }, group: 'systems' },
  { keys: ['Period'], label: { tr: 'Park freni', en: 'Parking brake' }, group: 'systems' },
  { keys: ['KeyB'], label: { tr: 'Hava freni', en: 'Speedbrake' }, group: 'systems' },
  { keys: ['KeyL'], label: { tr: 'Işıklar', en: 'Lights' }, group: 'systems' },
];

// ---- context --------------------------------------------------------------------------------------
const ctx = createContext({ canvas: document.getElementById('scene') });
window.__ctx = ctx;
if (params.has('lang')) ctx.settings.set('lang', params.get('lang'));
else ctx.settings.set('lang', 'tr');
ctx.settings.set('units', params.get('units') === 'metric' ? 'metric' : 'imperial');
ctx.settings.set('showHud', true);
ctx.catalog = { aircraft: AIRCRAFT };
ctx.world.terrain = terrain;
ctx.airports = { RUNWAYS: FALLBACK_RUNWAYS, SPAWNS };
ctx.landmarks = { list: LANDMARKS, bridgePaths: {} };
// runway surfaces so the terrain look-ahead knows about them
ctx.world.addSurface({
  name: 'sfo',
  sample(x, z) {
    for (const r of FALLBACK_RUNWAYS) {
      const dx = r.end.x - r.threshold.x;
      const dz = r.end.z - r.threshold.z;
      const len = Math.hypot(dx, dz);
      const ux = dx / len;
      const uz = dz / len;
      const px = x - r.threshold.x;
      const pz = z - r.threshold.z;
      const along = px * ux + pz * uz;
      const lat = Math.abs(px * -uz + pz * ux);
      if (along > 0 && along < len && lat < r.widthM / 2) return { height: 4, type: 'runway', friction: 0.8 };
    }
    return null;
  },
});

// simple 3D world: sky, water, a runway strip, Golden Gate towers
ctx.scene.background = new THREE.Color(0x87b5dc);
ctx.scene.fog = new THREE.Fog(0x9cc2e2, 4000, 30000);
ctx.scene.add(new THREE.HemisphereLight(0xdfefff, 0x445566, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-3000, 5000, 2000);
ctx.scene.add(sun);
const water = new THREE.Mesh(new THREE.PlaneGeometry(200000, 200000), new THREE.MeshStandardMaterial({ color: 0x2b5d80, roughness: 0.35, metalness: 0.1 }));
water.rotation.x = -Math.PI / 2;
ctx.scene.add(water);
for (const r of FALLBACK_RUNWAYS) {
  const dx = r.end.x - r.threshold.x;
  const dz = r.end.z - r.threshold.z;
  const len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(r.widthM, 1, len), new THREE.MeshStandardMaterial({ color: 0x3a3f46 }));
  m.position.set((r.threshold.x + r.end.x) / 2, 3.5, (r.threshold.z + r.end.z) / 2);
  m.rotation.y = Math.atan2(dx, dz);
  ctx.scene.add(m);
}
const land = new THREE.Mesh(new THREE.BoxGeometry(9000, 8, 26000), new THREE.MeshStandardMaterial({ color: 0x5d7050 }));
land.position.set(-5000, 0, -11000);
ctx.scene.add(land);
{
  const tower = new THREE.MeshStandardMaterial({ color: 0xc0362c, roughness: 0.6 });
  for (const [lat, lon] of [
    [37.8107, -122.4777],
    [37.8276, -122.479],
  ]) {
    const p = L(lat, lon);
    const t = new THREE.Mesh(new THREE.BoxGeometry(20, 227, 12), tower);
    t.position.set(p.x, 113, p.z);
    ctx.scene.add(t);
  }
  const a = L(37.806, -122.4775);
  const b = L(37.832, -122.4795);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(27, 8, Math.hypot(b.x - a.x, b.z - a.z)), tower);
  deck.position.set((a.x + b.x) / 2, 71, (a.z + b.z) / 2);
  deck.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  ctx.scene.add(deck);
}
// the player aircraft stand-in
const plane = new THREE.Group();
{
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.6, 14, 12), mat);
  body.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 2.4), mat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 1.4), mat);
  tail.position.z = 6;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 1.6), new THREE.MeshStandardMaterial({ color: 0xc0362c }));
  fin.position.set(0, 1.3, 6);
  plane.add(body, wing, tail, fin);
}
ctx.scene.add(plane);

// ---- fake flight model -------------------------------------------------------------------------
function makeState(config) {
  return {
    position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3(), angularVelocity: new THREE.Vector3(),
    airspeed: 0, ias: 0, mach: 0, groundSpeed: 0, verticalSpeed: 0, altitudeMSL: 0, altitudeAGL: 0, heading: 0, pitch: 0, roll: 0,
    aoa: 3, sideslip: 0, gForce: 1, throttle: 0, engineRpm: 0, thrust: 0, afterburner: 0, flaps: 0, flapsDetent: 0, flapsAngle: 0,
    gearDown: true, gearPosition: 1, gearCompression: [], steering: 0, brake: 0, parkingBrake: false, speedbrake: 0,
    surfaces: { elevator: 0, aileron: 0, rudder: 0 }, trim: 0, onGround: false, groundType: 'water', scraping: false, stall: false,
    stallWarning: false, crashed: false, crashReason: null, lightsOn: true, wind: new THREE.Vector3(-3.5, 0, -1.2), time: 30, config,
  };
}

const euler = new THREE.Euler();
function syncDerived(s) {
  const d = dirFromHeading(s.heading);
  const hs = Math.cos((s.fpa * Math.PI) / 180) * s.airspeed;
  s.velocity.set(d.x * hs, s.verticalSpeed, d.z * hs);
  s.groundSpeed = hs;
  s.altitudeMSL = s.position.y;
  s.altitudeAGL = Math.max(0, s.position.y - Math.max(0, terrain.getHeight(s.position.x, s.position.z)) - (s.config.gearHeight ?? 1.5));
  euler.set((s.pitch * Math.PI) / 180, (-s.heading * Math.PI) / 180, (-s.roll * Math.PI) / 180, 'YXZ');
  s.quaternion.setFromEuler(euler);
  s.mach = s.airspeed / 340;
}

function createSim(config, script) {
  const state = makeState(config);
  return {
    state,
    reset(spawn) {
      Object.assign(state, makeState(config), { config });
      state.position.set(spawn.x, spawn.onGround ? 4 + (config.gearHeight ?? 1.5) : spawn.alt, spawn.z);
      state.heading = spawn.heading;
      state.airspeed = state.ias = spawn.speed ?? 0;
      state.fpa = 0;
      state.onGround = !!spawn.onGround;
      state.gearDown = spawn.gearDown ?? true;
      state.gearPosition = state.gearDown ? 1 : 0;
      state.throttle = spawn.throttle ?? 0;
      state.engineRpm = 0.3 + 0.65 * state.throttle;
      script?.(state);
      syncDerived(state);
    },
    update(dt) {
      if (!(dt > 0) || state.crashed) return;
      state.time += dt;
      const d = dirFromHeading(state.heading);
      const hs = state.groundSpeed;
      state.position.x += d.x * hs * dt;
      state.position.z += d.z * hs * dt;
      state.position.y += state.verticalSpeed * dt;
      if (Math.abs(state.roll) > 1 && hs > 5) state.heading = (state.heading + ((9.81 * Math.tan((state.roll * Math.PI) / 180)) / hs) * (180 / Math.PI) * dt + 360) % 360;
      syncDerived(state);
    },
  };
}

// ---- scenes -----------------------------------------------------------------------------------------
const S = {
  flight: { aircraft: 'c172', spawn: { x: -2600, z: -1900, alt: 1250 * FT, heading: 300, speed: 96 * KT }, script: (s) => Object.assign(s, { pitch: 6, roll: 14, verticalSpeed: 650 * FPM, fpa: 3.5, throttle: 0.86, engineRpm: 0.9, flaps: 0, aoa: 4.5, trim: 0.15, gForce: 1.04 }) },
  ils: { aircraft: 'b737', ils: true, script: (s) => Object.assign(s, { pitch: 2.4, roll: -3, verticalSpeed: -720 * FPM, fpa: -3, airspeed: 148 * KT, ias: 146 * KT, throttle: 0.52, engineRpm: 0.63, flaps: 0.75, flapsDetent: 4, flapsAngle: 30, gearDown: true, gearPosition: 1, aoa: 5.1, lightsOn: true }) },
  warn: { aircraft: 'b737', spawn: { x: 9000, z: 4000, alt: 360 * FT, heading: 297.8, speed: 150 * KT }, script: (s) => Object.assign(s, { pitch: 14, roll: 41, verticalSpeed: -2200 * FPM, fpa: -8, stallWarning: true, gearDown: false, gearPosition: 0, flaps: 0.4, flapsDetent: 3, flapsAngle: 15, throttle: 0.2, engineRpm: 0.35, aoa: 13.5, gForce: 1.35, speedbrake: 0.6 }) },
  crash: { aircraft: 'c172', spawn: { x: -1500, z: -18500, alt: 180, heading: 330, speed: 110 * KT }, script: (s) => Object.assign(s, { pitch: -4, roll: 20, verticalSpeed: -6, fpa: -4 }) },
  cockpit: { aircraft: 'fa18', spawn: { x: -6000, z: -16000, alt: 2400 * FT, heading: 20, speed: 330 * KT }, script: (s) => Object.assign(s, { pitch: 8, roll: -28, verticalSpeed: 2400 * FPM, fpa: 7, throttle: 1, engineRpm: 1, afterburner: 0.8, gearDown: false, gearPosition: 0, flaps: 0, aoa: 6, gForce: 2.4, lightsOn: true }) },
  map: { aircraft: 'c172', spawn: { x: -3000, z: -12000, alt: 1800 * FT, heading: 340, speed: 105 * KT }, script: (s) => Object.assign(s, { pitch: 2, roll: 0, verticalSpeed: 0, fpa: 0, throttle: 0.75, engineRpm: 0.82 }) },
  mission: { aircraft: 'c172', mission: 'gg-under' },
  results: { aircraft: 'b737', ils: true },
  pause: { aircraft: 'c172' },
  help: { aircraft: 'c172' },
  menu: { aircraft: 'c172' },
};
const cfg = S[scene] ?? S.menu;
ctx.settings.set('aircraftId', cfg.aircraft);

function spawnFor() {
  if (cfg.spawn) return { id: 'sandbox', onGround: false, gearDown: true, throttle: 0.6, ...cfg.spawn };
  if (cfg.ils) {
    // 4.3 nm final 28L, slightly high and right of course
    const r = FALLBACK_RUNWAYS[0];
    const d = dirFromHeading(r.headingTrue);
    const dist = 4.3 * 1852;
    const x = r.threshold.x - d.x * dist - d.z * 60;
    const z = r.threshold.z - d.z * dist + d.x * 60;
    return { id: 'final', x, z, alt: 4 + Math.tan((3.25 * Math.PI) / 180) * (dist + 290), heading: r.headingTrue + 1.5, speed: 146 * KT, onGround: false, gearDown: true, throttle: 0.5 };
  }
  const sp = SPAWNS.find((s) => s.id === ctx.settings.spawnId) ?? SPAWNS[0];
  return sp;
}

function spawnAircraft() {
  const id = ctx.settings.aircraftId in AIRCRAFT ? ctx.settings.aircraftId : 'c172';
  const config = AIRCRAFT[id];
  const sim = createSim(config, cfg.script);
  sim.reset(spawnFor());
  ctx.aircraft = { id, config, sim, state: sim.state };
  ctx.bus.emit('aircraft:changed', ctx.aircraft);
}

ctx.input = {
  controls: { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, speedbrake: 0, lightsOn: true, trim: 0 },
  bindings: flightMod?.BINDINGS ?? FAKE_BINDINGS,
  groups: flightMod?.BINDING_GROUPS,
  gamepadBindings: flightMod?.GAMEPAD_BINDINGS,
  overrides: {},
  update() {},
  reset() {},
  setAxisOverride(axis, v) {
    this.overrides[axis] = v;
  },
  trigger(action) {
    this.lastTrigger = action;
  },
};

// main.js-like plumbing
ctx.bus.on('sim:pause', () => (ctx.paused = true));
ctx.bus.on('sim:resume', () => (ctx.paused = false));
ctx.bus.on('sim:reset', () => spawnAircraft());
ctx.bus.on('settings:changed', ({ key }) => {
  if (key === 'aircraftId' || key === 'spawnId') spawnAircraft();
});
ctx.bus.on('camera:set', ({ mode }) => {
  ctx.cameraMode = mode;
  ctx.bus.emit('camera:mode', { mode });
});

const uiSys = await ui.init(ctx);
spawnAircraft();

// simple chase camera
const camPos = new THREE.Vector3();
const fwd = new THREE.Vector3();
function updateCamera() {
  const s = ctx.aircraft.state;
  plane.position.copy(s.position);
  plane.quaternion.copy(s.quaternion);
  plane.visible = ctx.cameraMode !== 'cockpit';
  fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
  if (ctx.cameraMode === 'cockpit') {
    ctx.camera.position.copy(s.position).addScaledVector(fwd, 2).y += 1;
    ctx.camera.quaternion.copy(s.quaternion);
  } else {
    const d = dirFromHeading(s.heading);
    camPos.set(s.position.x - d.x * 42, s.position.y + 11, s.position.z - d.z * 42);
    ctx.camera.position.copy(camPos);
    ctx.camera.lookAt(s.position.x + d.x * 30, s.position.y + 4, s.position.z + d.z * 30);
  }
  ctx.camera.updateMatrixWorld();
}

// scene setup
const startPaused = scene === 'menu';
ctx.paused = startPaused;
if (scene === 'cockpit') {
  ctx.cameraMode = 'cockpit';
}
ctx.bus.emit('sim:ready', ctx);
ctx.ready = true;
ctx.fps = 60;

if (params.get('touch') === '1') ctx.ui.setTouch(true);
if (scene === 'menu' && params.has('tab')) ctx.ui.showStart({ tab: params.get('tab'), missionId: params.get('mission') ?? null });
if (scene === 'cockpit') ctx.bus.emit('camera:mode', { mode: 'cockpit' });
if (scene === 'pause') ctx.ui.pause();
if (scene === 'help') ctx.ui.openHelp();
if (scene === 'map') ctx.ui.openMap();
if (scene === 'mission') {
  ctx.ui.startMission(params.get('mission') || 'gg-under');
  const s = ctx.aircraft.state;
  Object.assign(s, { pitch: -2, roll: 0, verticalSpeed: -2, fpa: -1.5, throttle: 0.7, engineRpm: 0.8 });
  // &ring=k&dist=m: put the aircraft `dist` m before ring k (close-up of the course)
  if (params.has('ring')) {
    const a = ctx.ui.runner.active;
    const k = Number(params.get('ring'));
    const r = a.rings[k];
    const dist = Number(params.get('dist') || 500);
    a.index = k;
    ctx.ui.runner.rings.setCurrent(k);
    s.position.set(r.x - r.nx * dist, r.y + 6, r.z - r.nz * dist);
    s.heading = (Math.atan2(r.nx, -r.nz) * 180) / Math.PI;
    Object.assign(s, { verticalSpeed: -0.3, fpa: -0.3, pitch: 1 });
  }
}
// actions that must run after the first frames (so the UI has seen a live state)
const afterFrames = [];
if (scene === 'crash') {
  afterFrames.push(() => {
    const s = ctx.aircraft.state;
    s.crashed = true;
    s.crashReason = params.get('reason') || 'Collided with Salesforce Tower';
    ctx.bus.emit('aircraft:crash', { reason: s.crashReason, state: s });
  });
}
if (scene === 'results' && params.get('kind') === 'rings') {
  const def = ctx.ui.missions.find((m) => m.id === 'gg-under');
  ctx.ui.showResults({
    def,
    success: true,
    newBest: false,
    prevBest: { total: 100, grade: 'S', stars: 3, timeS: 74.2 },
    result: { total: 91, stars: 2, grade: 'A', timeS: 81.6, missed: 1, rings: 6, parS: 78.5 },
  });
} else if (scene === 'results' && params.get('kind') === 'fail') {
  const def = ctx.ui.missions.find((m) => m.id === 'sfo-28l');
  ctx.ui.showResults({ def, success: false, reason: { key: 'fail.wrongRunway', params: { rwy: '28R' } } });
} else if (scene === 'results') {
  const def = ctx.ui.missions.find((m) => m.id === 'sfo-28l');
  ctx.ui.showResults({
    def,
    success: true,
    newBest: true,
    prevBest: { total: 71, grade: 'B', stars: 2 },
    result: { total: 88, stars: 3, grade: 'A', parts: { rate: 24, centreline: 22, aim: 19, speed: 23 }, sinkFpm: 132, lateralM: 2.1, fromAimM: 64, speedKt: 139, vrefKt: 142, timeS: 96 },
  });
}
if (scene === 'flight' || scene === 'ils' || scene === 'cockpit') {
  ctx.ui.toast({ text: t('toast.flaps', { n: 2, deg: 20 }), icon: 'flaps', key: 'flaps' });
}
if (scene === 'ils') {
  ctx.ui.toast({ text: t('td.butter'), sub: '\u221285 fpm', icon: 'wheel', tone: 'good', key: 'td', big: true });
}

let frameNo = 0;
startLoop(ctx, [
  {
    update(dt) {
      if (++frameNo === 2) afterFrames.splice(0).forEach((f) => f());
      const pdt = ctx.paused ? 0 : dt;
      ctx.aircraft?.sim.update(pdt);
    },
  },
  { update: (dt) => uiSys.update(ctx.paused ? 0 : dt, ctx) },
  { update: () => updateCamera() },
]);
