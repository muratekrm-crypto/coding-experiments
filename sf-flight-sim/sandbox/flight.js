// Flight-model sandbox: flat world, runway, box aircraft, chase camera, state overlay.
// URL params: ?aircraft=c172|b737|fa18 &spawn=ground|air|approach &auto=takeoff|land
// Scripting (e.g. from tools/screenshot.mjs --eval):  __flight.simulate(30)  runs 30 s synchronously.
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { AIRCRAFT, createFlightSim, createInput } from '../src/flight/index.js';
import { createMockWorld } from '../src/flight/mock-world.js';
import { createTestPilot, createAutoLander } from '../src/flight/test-pilot.js';

const KT = 0.514444;
const FT = 0.3048;
const DEG = Math.PI / 180;
const params = new URLSearchParams(location.search);

const ctx = createContext({ canvas: document.getElementById('scene') });
ctx.settings.wind = params.has('wind') ? { speedKt: Number(params.get('wind')), fromDeg: 280 } : { speedKt: 0, fromDeg: 280 };
const { scene, camera } = ctx;

// ------------------------------------------------------------------ world
const RWY = { x: 0, z: 0, heading: 297.9, length: 3600, width: 60, height: 4 };
const rdir = { x: Math.sin(RWY.heading * DEG), z: -Math.cos(RWY.heading * DEG) };
const WATER_X = 3500;
const TOWER = { name: 'Test Tower', x: rdir.x * 2700, z: rdir.z * 2700, w: 40, d: 40, h: 250 };
const world = createMockWorld({ height: 4, runway: RWY, water: (x) => x > WATER_X, boxes: [TOWER] });
ctx.world = world;

scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a5a3a, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-3000, 5000, 2000);
scene.add(sun);
scene.fog = new THREE.Fog(0x9ec5e8, 4000, 30000);

const land = new THREE.Mesh(new THREE.PlaneGeometry(WATER_X + 40000, 80000), new THREE.MeshLambertMaterial({ color: 0x70885a }));
land.rotation.x = -Math.PI / 2;
land.position.set((WATER_X - 40000) / 2, 4, 0);
scene.add(land);
const water = new THREE.Mesh(new THREE.PlaneGeometry(40000, 80000), new THREE.MeshLambertMaterial({ color: 0x2d6fa3 }));
water.rotation.x = -Math.PI / 2;
water.position.set(WATER_X + 20000, 0, 0);
scene.add(water);
const grid = new THREE.GridHelper(20000, 200, 0x3d4d33, 0x5d7349);
grid.position.set(-6500, 4.05, 0);
scene.add(grid);

const runway = new THREE.Group();
runway.position.set(RWY.x, 4.06, RWY.z);
runway.rotation.y = -RWY.heading * DEG;
const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(RWY.width, RWY.length), new THREE.MeshLambertMaterial({ color: 0x3a3c40 }));
asphalt.rotation.x = -Math.PI / 2;
runway.add(asphalt);
const dashGeo = new THREE.PlaneGeometry(1, 30);
const white = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
for (let s = -RWY.length / 2 + 60; s < RWY.length / 2 - 60; s += 60) {
  const d = new THREE.Mesh(dashGeo, white);
  d.rotation.x = -Math.PI / 2;
  d.position.set(0, 0.02, s);
  runway.add(d);
}
for (let i = -6; i <= 6; i++) {
  if (i === 0) continue;
  for (const end of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(2, 40), white);
    t.rotation.x = -Math.PI / 2;
    t.position.set(i * 4, 0.02, end * (RWY.length / 2 - 30));
    runway.add(t);
  }
}
scene.add(runway);

const tower = new THREE.Mesh(new THREE.BoxGeometry(TOWER.w, TOWER.h, TOWER.d), new THREE.MeshLambertMaterial({ color: 0xb04a3a }));
tower.position.set(TOWER.x, 4 + TOWER.h / 2, TOWER.z);
scene.add(tower);

// ------------------------------------------------------------------ box aircraft
function buildAircraft(cfg) {
  const g = new THREE.Group();
  const L = cfg.length;
  const span = cfg.wingspan;
  const fw = Math.max(1.0, L * 0.1);
  const matBody = new THREE.MeshLambertMaterial({ color: cfg.id === 'fa18' ? 0x1b3a8c : 0xf4f4f4 });
  const matWing = new THREE.MeshLambertMaterial({ color: cfg.id === 'fa18' ? 0xf2c200 : 0xb8bec8 });
  const matSurf = new THREE.MeshLambertMaterial({ color: 0xd23b2b });
  const matGear = new THREE.MeshLambertMaterial({ color: 0x222222 });
  const wingY = cfg.aero.wingHeight;
  const fus = new THREE.Mesh(new THREE.BoxGeometry(fw, fw, L), matBody);
  g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(fw * 0.5, fw * 1.2, 8), matBody);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -L / 2 - fw * 0.6;
  g.add(nose);
  const chord = cfg.wingArea / span;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(span, fw * 0.12, chord), matWing);
  wing.position.set(0, wingY, 0.1 * L);
  g.add(wing);
  const mk = (w, h, d, mat, x, y, z) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.z = d / 2; // hinge at the leading edge
    pivot.add(m);
    g.add(pivot);
    return pivot;
  };
  const ailL = mk(span * 0.25, fw * 0.08, chord * 0.3, matSurf, -span * 0.35, wingY, 0.1 * L + chord / 2);
  const ailR = mk(span * 0.25, fw * 0.08, chord * 0.3, matSurf, span * 0.35, wingY, 0.1 * L + chord / 2);
  const flapL = mk(span * 0.2, fw * 0.08, chord * 0.3, matWing, -span * 0.13, wingY, 0.1 * L + chord / 2);
  const flapR = mk(span * 0.2, fw * 0.08, chord * 0.3, matWing, span * 0.13, wingY, 0.1 * L + chord / 2);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(span * 0.35, fw * 0.1, chord * 0.6), matWing);
  stab.position.set(0, 0.2 * fw, L / 2 - chord * 0.5);
  g.add(stab);
  const elev = mk(span * 0.35, fw * 0.08, chord * 0.3, matSurf, 0, 0.2 * fw, L / 2 - chord * 0.2);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.1, fw * 1.8, chord * 0.8), matWing);
  fin.position.set(0, fw * 1.2, L / 2 - chord * 0.5);
  g.add(fin);
  const rudPivot = new THREE.Group();
  rudPivot.position.set(0, fw * 1.2, L / 2 - chord * 0.1);
  const rud = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.08, fw * 1.6, chord * 0.35), matSurf);
  rud.position.z = chord * 0.175;
  rudPivot.add(rud);
  g.add(rudPivot);

  const wheels = cfg.gear.wheels.map((w) => {
    const top = -fw * 0.4;
    const bottom = -(cfg.gearHeight + w.staticCompression);
    const leg = new THREE.Group();
    leg.position.set(w.x, top, w.z);
    const len = top - bottom;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, len, 0.12), matGear);
    strut.position.y = -len / 2;
    leg.add(strut);
    const r = Math.max(0.2, cfg.gearHeight * 0.14);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.7, 12), matGear);
    tyre.rotation.z = Math.PI / 2;
    tyre.position.y = -len + r;
    leg.add(tyre);
    g.add(leg);
    return { leg, strut, tyre, len, r, cfg: w };
  });
  return { group: g, ailL, ailR, flapL, flapR, elev, rudPivot, wheels };
}

// ------------------------------------------------------------------ sim + input
let camMode = 0;
let camInit = false;
let aircraftId = AIRCRAFT[params.get('aircraft')] ? params.get('aircraft') : 'c172';
let sim = null;
let model = null;
let pilot = null;
let lander = null;
let auto = params.get('auto') || '';
const input = createInput(ctx);
const apControls = { pitch: 0, roll: 0, yaw: 0, throttle: 0, brake: 0, flapsDetent: 0, gearDown: true, parkingBrake: false, lightsOn: true, trim: 0 };
const events = [];
ctx.bus.on('aircraft:touchdown', (e) => events.push(`touchdown vs ${e.verticalSpeed.toFixed(2)} m/s @ ${(e.groundSpeed / KT).toFixed(0)} kt`));
ctx.bus.on('aircraft:stall', (e) => events.push(`stall ${e.stall}`));
ctx.bus.on('aircraft:gear', (e) => events.push(`gear ${e.down ? 'down' : 'up'}`));
ctx.bus.on('aircraft:flaps', (e) => events.push(`flaps ${e.detent}`));

function spawnDef(kind, cfg) {
  const start = { x: RWY.x - rdir.x * (RWY.length / 2 - 60), z: RWY.z - rdir.z * (RWY.length / 2 - 60) };
  if (kind === 'air') return { x: start.x, z: start.z, heading: RWY.heading, onGround: false, alt: 600, speed: cfg.vSpeeds.cruise * KT * 0.8, flaps: 0, gearDown: false };
  if (kind === 'approach') {
    const d = 2600;
    return { x: start.x - rdir.x * d, z: start.z - rdir.z * d, heading: RWY.heading, onGround: false, alt: 4 + cfg.gearHeight + d * Math.tan(3 * DEG), speed: (cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true };
  }
  return { ...start, heading: RWY.heading, onGround: true, flaps: 1, throttle: 0 };
}

let spawnKind = params.get('spawn') || 'ground';
function spawn(kind = spawnKind) {
  spawnKind = kind;
  const cfg = AIRCRAFT[aircraftId];
  if (!sim || sim.config !== cfg) {
    if (model) scene.remove(model.group);
    sim = createFlightSim({ config: cfg, world, bus: ctx.bus, settings: ctx.settings });
    model = buildAircraft(cfg);
    scene.add(model.group);
  }
  sim.reset(spawnDef(kind, cfg));
  ctx.aircraft = { id: aircraftId, config: cfg, sim, state: sim.state };
  input.reset(sim.state);
  Object.assign(apControls, input.controls);
  pilot = createTestPilot(sim);
  lander = createAutoLander(sim, { flareHeight: aircraftId === 'b737' ? 12 : undefined });
  events.length = 0;
  camInit = false;
}

function autopilot(h) {
  const s = sim.state;
  const c = apControls;
  const cfg = sim.config;
  if (auto === 'takeoff') {
    c.brake = 0;
    c.throttle = 1;
    c.trim = s.trim;
    const target = { c172: 9, b737: 10, fa18: 12 }[cfg.id];
    let hErr = RWY.heading - s.heading;
    hErr = ((hErr + 540) % 360) - 180;
    if (s.onGround) {
      // rotate at Vr: direct pitch law (the ground reaction needs a firm pull)
      c.pitch = s.airspeed >= cfg.vSpeeds.vr * KT
        ? Math.max(-1, Math.min(1, (target - s.pitch) * 0.2 - s.angularVelocity.x * 57.3 * 0.08))
        : 0;
      c.yaw = Math.max(-1, Math.min(1, hErr * 0.3 + s.angularVelocity.y * 57.3 * 0.1));
    } else {
      c.pitch = pilot.pitchFor(target, h);
      c.yaw = 0;
      if (s.altitudeAGL > 15 && cfg.retractableGear) c.gearDown = false;
    }
    c.roll = pilot.rollFor(Math.max(-15, Math.min(15, hErr * 2)), h);
  } else if (auto === 'land') {
    lander.step(c, h);
    c.roll = pilot.rollFor(0, h);
  }
}

/** Runs `seconds` of simulation synchronously (autopilot active if set). */
function simulate(seconds, dt = 1 / 60) {
  for (let t = 0; t < seconds; t += dt) {
    if (auto) autopilot(dt);
    sim.update(dt, auto ? apControls : input.controls);
    if (sim.state.crashed) break;
  }
  return summary();
}

function summary() {
  const s = sim.state;
  return {
    aircraft: aircraftId,
    t: +s.time.toFixed(2),
    kias: +(s.ias / KT).toFixed(1),
    altAGLft: +(s.altitudeAGL / FT).toFixed(0),
    vsFpm: +((s.verticalSpeed / FT) * 60).toFixed(0),
    pitch: +s.pitch.toFixed(1),
    roll: +s.roll.toFixed(1),
    heading: +s.heading.toFixed(1),
    onGround: s.onGround,
    gear: s.gearPosition,
    crashed: s.crashed,
    reason: s.crashReason,
    events: [...events],
  };
}

document.getElementById('ac').value = aircraftId;
document.getElementById('ac').addEventListener('change', (e) => {
  aircraftId = e.target.value;
  spawn();
  e.target.blur();
});
for (const b of document.querySelectorAll('[data-spawn]')) b.addEventListener('click', () => { spawn(b.dataset.spawn); b.blur(); });
for (const b of document.querySelectorAll('[data-auto]')) b.addEventListener('click', () => { auto = b.dataset.auto; if (auto === 'land' && spawnKind !== 'approach') spawn('approach'); b.blur(); });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Backspace') spawn();
  if (e.code === 'KeyV') camMode = (camMode + 1) % 3;
});
document.getElementById('help').textContent = [
  ...input.bindings.map((b) => `${b.keys.join(' / ').padEnd(24)} ${b.label}`),
  'Backspace'.padEnd(24) + ' reset',
  'V'.padEnd(24) + ' camera (chase/side/tower)',
].join('\n');

spawn(spawnKind);

// ------------------------------------------------------------------ camera + overlay
const camPos = new THREE.Vector3();
const tmp = new THREE.Vector3();
const hud = document.getElementById('hud');
let physMs = 0;

function updateModel() {
  const s = sim.state;
  model.group.position.copy(s.position);
  model.group.quaternion.copy(s.quaternion);
  const sf = s.surfaces;
  model.ailL.rotation.x = sf.aileron * 0.35;
  model.ailR.rotation.x = -sf.aileron * 0.35;
  // pivots hinge at the leading edge, surface extends aft (+Z): +rotation.x = trailing edge down
  model.elev.rotation.x = -sf.elevator * 0.4;
  model.rudPivot.rotation.y = sf.rudder * 0.4;
  model.flapL.rotation.x = s.flapsAngle * DEG;
  model.flapR.rotation.x = s.flapsAngle * DEG;
  model.wheels.forEach((w, i) => {
    w.leg.visible = s.gearPosition > 0.02;
    w.leg.scale.y = Math.max(0.05, s.gearPosition);
    const comp = s.gearCompression[i] ?? 0;
    w.tyre.position.y = -w.len + w.r + comp;
    w.strut.scale.y = Math.max(0.05, (w.len - comp) / w.len);
    w.strut.position.y = -(w.len - comp) / 2;
    if (w.cfg.steer) w.leg.rotation.y = -s.steering * (sim.model.steerMax);
  });
}

function updateCamera(dt) {
  const s = sim.state;
  const L = sim.config.length;
  if (camMode === 0) {
    const hd = s.heading * DEG;
    const fx = Math.sin(hd), fz = -Math.cos(hd);
    const dist = L * 2.2 + 12;
    tmp.set(s.position.x - fx * dist, s.position.y + L * 0.45 + 3, s.position.z - fz * dist);
    if (!camInit) camPos.copy(tmp);
    camPos.lerp(tmp, Math.min(1, dt * 4));
    camera.position.copy(camPos);
    camera.lookAt(s.position.x + fx * L, s.position.y + L * 0.1, s.position.z + fz * L);
  } else if (camMode === 1) {
    const hd = (s.heading + 90) * DEG;
    camera.position.set(s.position.x + Math.sin(hd) * L * 2.5, s.position.y + 2, s.position.z - Math.cos(hd) * L * 2.5);
    camera.lookAt(s.position);
  } else {
    camera.position.set(RWY.x - rdir.z * 300, 40, RWY.z + rdir.x * 300);
    camera.lookAt(s.position);
  }
  camInit = true;
  const far = Math.max(8000, s.position.y * 20);
  if (camera.far < far) {
    camera.far = far;
    camera.updateProjectionMatrix();
  }
}

const f = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '—');
function updateHud() {
  const s = sim.state;
  const cfg = sim.config;
  const lines = [
    `${cfg.name}  [${auto || 'manual'}]  cam ${['chase', 'side', 'tower'][camMode]}`,
    `IAS ${f(s.ias / KT)} kt  TAS ${f(s.airspeed / KT)} kt  GS ${f(s.groundSpeed / KT)} kt  M ${f(s.mach, 2)}`,
    `ALT ${f(s.altitudeMSL / FT)} ft MSL  AGL ${f(s.altitudeAGL / FT)} ft  VS ${f((s.verticalSpeed / FT) * 60)} fpm`,
    `HDG ${f(s.heading, 1)}  PITCH ${f(s.pitch, 1)}  ROLL ${f(s.roll, 1)}  AOA ${f(s.aoa, 1)}  β ${f(s.sideslip, 1)}  G ${f(s.gForce, 2)}`,
    `THR ${f(s.throttle * 100)}%  ${cfg.engine === 'jet' ? 'N1' : 'RPM'} ${f(s.engineRpm * 100)}%  T ${f(s.thrust / 1000, 1)} kN${cfg.afterburner ? `  AB ${f(s.afterburner * 100)}%` : ''}`,
    `FLAPS ${cfg.flapLabels?.[s.flapsDetent] ?? s.flapsDetent} (${f(s.flapsAngle, 1)}°)  GEAR ${s.gearDown ? 'DN' : 'UP'} ${f(s.gearPosition * 100)}%  BRK ${f(s.brake * 100)}%${s.parkingBrake ? ' PARK' : ''}  TRIM ${f(s.trim, 2)}`,
    `ELEV ${f(s.surfaces.elevator, 2)} AIL ${f(s.surfaces.aileron, 2)} RUD ${f(s.surfaces.rudder, 2)} STEER ${f(s.steering, 2)}`,
    `${s.onGround ? `ON GROUND (${s.groundType})` : 'AIRBORNE'}  struts ${s.gearCompression.map((c) => f(c * 100)).join('/')} cm${s.scraping ? '  SCRAPE' : ''}`,
    `wind ${f(s.wind.length() / KT, 1)} kt   physics ${f(physMs, 2)} ms/frame   fps ${f(ctx.fps ?? 0)}`,
  ];
  let html = lines.join('\n');
  if (s.stall) html += '\n<span class="bad">STALL</span>';
  else if (s.stallWarning) html += '\n<span class="warn">STALL WARNING</span>';
  if (s.crashed) html += `\n<span class="bad">CRASHED: ${s.crashReason}  (Backspace to reset)</span>`;
  if (events.length) html += `\n${events.slice(-4).join('\n')}`;
  hud.innerHTML = html;
}

let fpsT = 0, fpsN = 0;
startLoop(ctx, [], {
  before(dt) {
    fpsT += dt;
    fpsN++;
    if (fpsT > 0.5) {
      ctx.fps = fpsN / fpsT;
      fpsT = 0;
      fpsN = 0;
    }
    input.update(dt);
    if (auto) autopilot(dt);
    const t0 = performance.now();
    sim.update(dt, auto ? apControls : input.controls);
    physMs = physMs * 0.9 + (performance.now() - t0) * 0.1;
    updateModel();
    updateCamera(dt);
    updateHud();
  },
});

window.__flight = {
  ctx,
  get sim() { return sim; },
  input,
  spawn,
  setAircraft(id) { aircraftId = id; spawn(); },
  setAuto(mode) { auto = mode; },
  setCamera(mode) { camMode = mode; },
  simulate,
  summary,
};
