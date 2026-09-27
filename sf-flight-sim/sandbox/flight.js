// Flight-model sandbox: flat mock world (runway 000, grass, water west, a tower), box aircraft with
// animated control surfaces / flaps / gear, chase camera and a state overlay.
//
//   sandbox/flight.html?aircraft=c172|b737|fa18&spawn=runway|air|final|tower|water&assist=0&wind=8,90
//                      &script=takeoff|landing&manual=1&cam=chase|side|front
//   keys: flight keys per CONTRACTS.md · 1/2/3 aircraft · Backspace reset · T assist on/off · P pause
//   tests: await __frame(n) renders n frames; __flight.run(seconds) simulates without rendering.
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { applyDepthBias } from '../src/core/depth.js';
import { KT, FPM } from '../src/core/geo.js';
import { AIRCRAFT, createFlightSim, createInput } from '../src/flight/index.js';
import { createMockWorld, RUNWAY, TOWER, WATER_X, RUNWAY_SPAWN, airSpawn } from '../src/flight/test-helpers.js';

const params = new URLSearchParams(location.search);
const P = (k, d) => (params.has(k) ? params.get(k) : d);

const ctx = createContext();
window.__ctx = ctx;
const { scene, renderer, camera } = ctx;
ctx.world = createMockWorld();
// sandbox settings are assigned directly (settings.set() would persist into the real app's storage)
const [wkt, wfrom] = P('wind', '0,270').split(',').map(Number);
ctx.settings.wind = { speedKt: wkt || 0, fromDeg: wfrom || 0 };
ctx.settings.flightAssist = P('assist', '1') !== '0';
ctx.settings.invertPitch = false;
renderer.shadowMap.enabled = false;

// ------------------------------------------------------------------ scenery
scene.background = new THREE.Color(0x9cc4e8);
scene.fog = new THREE.Fog(0x9cc4e8, 3000, 22000);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a5a3a, 1.6));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
sun.position.set(-3000, 5000, 2000);
scene.add(sun);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
function plane(w, d, color, x, y, z, bias = 0) {
  // tessellated (≤ 400 m cells): huge near-plane-clipped triangles rasterise badly with log depth
  const seg = (v) => Math.max(1, Math.ceil(v / 400));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, seg(w), seg(d)), mat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  if (bias) applyDepthBias(m.material, bias);
  scene.add(m);
  return m;
}
plane(36000, 60000, 0x6d8a4a, WATER_X + 18000, 2.9, 0); // grass east of the shoreline
plane(40000, 60000, 0x2a5b82, WATER_X - 20000, 0, 0); // Bay / Pacific
const rwLen = RUNWAY.zSouth - RUNWAY.zNorth;
plane(RUNWAY.width, rwLen, 0x3a3d42, RUNWAY.x, RUNWAY.height, (RUNWAY.zSouth + RUNWAY.zNorth) / 2, 0.0006);
{
  // centreline dashes, edge markers and distance boards
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 30), mat(0xf2f2f2), Math.floor(rwLen / 60));
  dash.rotation.x = -Math.PI / 2;
  applyDepthBias(dash.material, 0.001);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < dash.count; i++) dash.setMatrixAt(i, m4.makeTranslation(RUNWAY.x, -(RUNWAY.zSouth - 30 - i * 60), RUNWAY.height + 0.01));
  scene.add(dash);
  const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1.4, 8), mat(0xff8c1a), Math.floor(rwLen / 100) * 2);
  let k = 0;
  for (let z = RUNWAY.zSouth; z > RUNWAY.zNorth && k < cone.count; z -= 100) {
    for (const s of [-1, 1]) cone.setMatrixAt(k++, m4.makeTranslation(RUNWAY.x + s * (RUNWAY.width / 2 + 3), RUNWAY.height + 0.7, z));
  }
  scene.add(cone);
  const board = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 2.5, 0.3), mat(0xfafafa), Math.floor(rwLen / 500));
  for (let i = 0; i < board.count; i++) board.setMatrixAt(i, m4.makeTranslation(RUNWAY.x + RUNWAY.width / 2 + 12, RUNWAY.height + 1.5, RUNWAY.zSouth - (i + 1) * 500));
  scene.add(board);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.r, TOWER.r, TOWER.top, 24), mat(0xd9422f));
  tower.position.set(TOWER.x, TOWER.top / 2, TOWER.z);
  scene.add(tower);
}

// ------------------------------------------------------------------ box aircraft
const COLORS = { c172: 0xf4f4f0, b737: 0xdfe6ee, fa18: 0x1b3b86 };
function buildModel(cfg) {
  const g = new THREE.Group();
  const L = cfg.length;
  const b = cfg.wingspan;
  const c = cfg.chord;
  const r = cfg.collisionRadius;
  const body = mat(COLORS[cfg.id] ?? 0xdddddd, { roughness: 0.5 });
  const dark = mat(0x333842, { roughness: 0.6 });
  const accent = mat(cfg.id === 'fa18' ? 0xf0c020 : 0x2b62c4, { roughness: 0.5 });
  const box = (w, h, d, m, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const wingY = cfg.id === 'c172' ? 0.75 : cfg.id === 'b737' ? -1.1 : -0.1;
  box(2 * r * 0.95, 2 * r, L, body, 0, 0, 0.05 * L); // fuselage
  box(2 * r * 0.7, 0.5 * r, 0.12 * L, dark, 0, 0.75 * r, -0.36 * L); // canopy / windscreen band
  box(b, 0.12 * c, c * 0.75, body, 0, wingY, -0.05 * c); // wing
  const hinge = (x, y, z, w, d, m) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    g.add(pivot);
    box(w, 0.08 * c, d, m, 0, 0, d / 2, pivot);
    return pivot;
  };
  const ailL = hinge(-0.38 * b, wingY, 0.32 * c, 0.22 * b, 0.25 * c, accent);
  const ailR = hinge(0.38 * b, wingY, 0.32 * c, 0.22 * b, 0.25 * c, accent);
  const flapL = hinge(-0.17 * b, wingY, 0.32 * c, 0.2 * b, 0.28 * c, dark);
  const flapR = hinge(0.17 * b, wingY, 0.32 * c, 0.2 * b, 0.28 * c, dark);
  const tailZ = 0.47 * L;
  const htY = cfg.id === 'fa18' ? 0 : 0.2 * r;
  box(0.36 * b, 0.08 * c, 0.3 * c, body, 0, htY, tailZ - 0.1 * c);
  const elev = hinge(0, htY, tailZ + 0.05 * c, 0.36 * b, 0.15 * c, accent);
  const finH = cfg.id === 'fa18' ? 0.25 * b : 0.2 * b;
  const fins = cfg.id === 'fa18' ? [-0.12 * b, 0.12 * b] : [0];
  const rudders = [];
  for (const fx of fins) {
    box(0.1, finH, 0.35 * c, body, fx, r + finH / 2, tailZ - 0.15 * c);
    const p = new THREE.Group();
    p.position.set(fx, r + finH / 2, tailZ + 0.03 * c);
    g.add(p);
    box(0.08, finH * 0.9, 0.18 * c, accent, 0, 0, 0.09 * c, p);
    rudders.push(p);
  }
  const wheels = cfg.gear.wheels.map((w) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w.radius, w.radius, w.radius * 0.8, 12), dark);
    m.rotation.z = Math.PI / 2;
    g.add(m);
    return m;
  });
  let prop = null;
  if (cfg.engine === 'piston') {
    const pp = cfg.propulsion.positions[0];
    prop = new THREE.Mesh(new THREE.BoxGeometry(cfg.propulsion.propDiameter, 0.12, 0.05), dark);
    prop.position.set(pp[0], pp[1], pp[2] - 0.35);
    g.add(prop);
  }
  const burners = cfg.propulsion.thrustAB
    ? cfg.propulsion.positions.map((pp) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.45, 4, 12), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.8 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(pp[0], pp[1], pp[2] + 2.8);
        g.add(m);
        return m;
      })
    : [];
  return { group: g, ailL, ailR, flapL, flapR, elev, rudders, wheels, prop, burners };
}

// ------------------------------------------------------------------ aircraft + input
const input = createInput(ctx);
let current = null;
let model = null;
let spawnKind = P('spawn', 'runway');
let script = P('script', null);
const SPAWNS = {
  runway: () => RUNWAY_SPAWN,
  air: (cfg) => airSpawn({ z: 1000, alt: 700, speed: cfg.vSpeeds.cruise * KT * 0.8, flaps: 0, gearDown: !cfg.retractableGear }),
  // 3° glide path, 2.7 km before the threshold (z = 2500)
  final: (cfg) => airSpawn({ z: 5200, alt: RUNWAY.height + Math.tan((3 * Math.PI) / 180) * 2700 + cfg.gearHeight, speed: cfg.vSpeeds.vref * KT, flaps: 3, gearDown: true }),
  tower: (cfg) => airSpawn({ x: TOWER.x, z: TOWER.z + 900, alt: 180, speed: cfg.vSpeeds.cruise * KT * 0.6 }),
  water: (cfg) => airSpawn({ x: -7000, z: 0, alt: 60, heading: 270, speed: cfg.vSpeeds.vref * KT, flaps: 3, gearDown: true }),
};

function spawn(id) {
  const cfg = AIRCRAFT[id] ?? AIRCRAFT.c172;
  const sim = createFlightSim({ config: cfg, world: ctx.world, bus: ctx.bus, settings: ctx.settings });
  sim.reset((SPAWNS[spawnKind] ?? SPAWNS.runway)(cfg));
  current = { id: cfg.id, config: cfg, sim, state: sim.state };
  ctx.aircraft = current;
  input.reset(sim.state);
  if (model) scene.remove(model.group);
  model = buildModel(cfg);
  scene.add(model.group);
  pilot.reset();
  camPos.copy(sim.state.position).add(new THREE.Vector3(0, cfg.length * 0.6, cfg.length * 3));
}

// scripted pilots (drive the input's touch overrides, like a player with throttle + pitch only)
const pilot = {
  liftoff: null,
  thrI: 0,
  reset() {
    this.liftoff = null;
    this.thrI = current?.state.throttle ?? 0;
    for (const a of ['pitch', 'roll', 'yaw', 'throttle', 'brake']) input.setAxisOverride(a, null);
  },
  update() {
    if (!script || !current) return;
    const s = current.state;
    const cfg = current.config;
    if (script === 'takeoff') {
      const target = { c172: 8, b737: 8.5, fa18: 11 }[cfg.id] ?? 8;
      input.setAxisOverride('throttle', 1);
      if (!s.onGround && !this.liftoff) this.liftoff = { t: s.time, ias: s.ias / KT, z: s.position.z };
      input.setAxisOverride('pitch', s.ias >= cfg.vSpeeds.vr * KT && s.pitch < target && !this.liftoff ? 1 : 0);
      if (s.altitudeAGL > 150 && cfg.retractableGear && s.gearDown) input.trigger('gearToggle');
    } else if (script === 'landing') {
      const vref = cfg.vSpeeds.vref * KT;
      const V = Math.max(s.airspeed, 20);
      // 3° glide path blending into an exponential flare (sink ∝ height) near the ground
      const glide = Math.max(-Math.tan((3 * Math.PI) / 180) * s.groundSpeed, -(0.25 * s.altitudeAGL + 0.3));
      if (!s.onGround) {
        // lateral: bank toward the extended centreline (runway heading 000, x = 0), wings level < 10 m
        const track = (Math.atan2(s.velocity.x, -s.velocity.z) * 180) / Math.PI;
        const trackT = -Math.max(-20, Math.min(20, s.position.x * 0.25 + s.velocity.x * 1.5));
        const bankT = s.altitudeAGL > 10 ? Math.max(-15, Math.min(15, 2 * (trackT - track))) : 0;
        input.setAxisOverride('roll', Math.max(-1, Math.min(1, (bankT - s.roll) / 25)));
        input.setAxisOverride('pitch', Math.max(-1, Math.min(1, (2.5 * (glide / V - s.verticalSpeed / V)) / cfg.laws.qMax)));
        this.thrI = Math.max(0, Math.min(1, this.thrI + (0.02 * (vref - s.ias)) / 60));
        input.setAxisOverride('throttle', s.altitudeAGL < 2 ? 0 : Math.max(0, Math.min(1, this.thrI + 0.05 * (vref - s.ias))));
      } else {
        input.setAxisOverride('roll', null);
        input.setAxisOverride('pitch', 0);
        input.setAxisOverride('throttle', 0);
        input.setAxisOverride('brake', s.groundSpeed > 1 ? 1 : 0);
      }
    }
  },
};

const camPos = new THREE.Vector3();
spawn(P('aircraft', 'c172'));

window.addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') spawn('c172');
  else if (e.code === 'Digit2') spawn('b737');
  else if (e.code === 'Digit3') spawn('fa18');
  else if (e.code === 'Backspace') spawn(current.id);
  else if (e.code === 'KeyT') ctx.settings.flightAssist = !ctx.settings.flightAssist;
  else if (e.code === 'KeyP') ctx.paused = !ctx.paused;
  else if (e.code === 'KeyO') {
    script = null;
    pilot.reset();
  }
});

// ------------------------------------------------------------------ per-frame
const hud = document.getElementById('hud');
const help = document.getElementById('help');
const banner = document.getElementById('banner');
help.textContent =
  'W/S ↑/↓ pitch · A/D ←/→ roll · Q/E rudder · R/F throttle (Shift: full/idle) · ]/[ X/Z flaps · G gear · Space brakes · . park brake · B speedbrake · PgUp/PgDn trim\n' +
  '1/2/3 aircraft · Backspace reset · T assist · O stop script · P pause';
const tmpQ = new THREE.Quaternion();
const fwd = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const camMode = P('cam', 'chase');

function simulate(dt) {
  if (ctx.paused || !current) return;
  pilot.update();
  input.update(dt);
  current.sim.update(dt, input.controls);
}

function animateModel() {
  const s = current.state;
  const cfg = current.config;
  const m = model;
  m.group.position.copy(s.position);
  m.group.quaternion.copy(s.quaternion);
  const CT = cfg.controls;
  // hinge rotations: +rotation.x moves a trailing edge down, +rotation.y moves it right
  m.ailR.rotation.x = -s.surfaces.aileron * CT.aileronMax; // right roll: right aileron up
  m.ailL.rotation.x = s.surfaces.aileron * CT.aileronMax;
  m.elev.rotation.x = -s.surfaces.elevator * CT.elevatorMax; // nose-up: trailing edge up
  for (const r of m.rudders) r.rotation.y = s.surfaces.rudder * CT.rudderMax; // nose right: TE right
  const fl = (s.flapsAngle * Math.PI) / 180;
  m.flapL.rotation.x = fl;
  m.flapR.rotation.x = fl;
  cfg.gear.wheels.forEach((w, i) => {
    const mesh = m.wheels[i];
    mesh.position.set(w.x, w.y - w.compression + s.gearCompression[i] + w.radius, w.z);
    mesh.visible = s.gearPosition > 0.02;
    mesh.scale.setScalar(Math.max(0.05, s.gearPosition));
    if (w.steerable) mesh.rotation.y = -s.steering * cfg.gear.steerMaxDeg * (Math.PI / 180);
  });
  if (m.prop) m.prop.rotation.z += s.engineRpm * 2.2;
  for (const bn of m.burners) {
    bn.visible = s.afterburner > 0.01;
    bn.scale.set(1, 0.4 + s.afterburner, 1);
  }
}

function updateCamera(dt) {
  if (camMode === 'free') return; // debugging: the camera stays where a test put it
  const s = current.state;
  const L = current.config.length;
  fwd.set(0, 0, -1).applyQuaternion(s.quaternion);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
  fwd.normalize();
  const target = lookAt.copy(s.position);
  const want = new THREE.Vector3();
  if (camMode === 'side') want.set(fwd.z, 0, -fwd.x).multiplyScalar(-L * 2.2).add(s.position).add(new THREE.Vector3(0, L * 0.25, 0));
  else if (camMode === 'front') want.copy(fwd).multiplyScalar(L * 2.5).add(s.position).add(new THREE.Vector3(0, L * 0.3, 0));
  else want.copy(fwd).multiplyScalar(-L * 2.6).add(s.position).add(new THREE.Vector3(0, L * 0.55, 0));
  const k = dt > 0 ? 1 - Math.exp(-dt * 6) : 1;
  camPos.lerp(want, k);
  const gh = ctx.world.groundAt(camPos.x, camPos.z).height;
  if (camPos.y < gh + 1.5) camPos.y = gh + 1.5;
  camera.position.copy(camPos);
  camera.lookAt(target);
}

function updateHud() {
  const s = current.state;
  const cfg = current.config;
  const f = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '—');
  const lines = [
    `${cfg.name}   assist ${ctx.settings.flightAssist ? 'ON' : 'off'}   wind ${ctx.settings.wind.speedKt} kt from ${ctx.settings.wind.fromDeg}°${script ? `   script: ${script}` : ''}`,
    `IAS ${f(s.ias / KT)} kt  TAS ${f(s.airspeed / KT)} kt  GS ${f(s.groundSpeed / KT)} kt  M ${f(s.mach, 2)}`,
    `ALT ${f(s.altitudeMSL / 0.3048)} ft  AGL ${f(s.altitudeAGL / 0.3048)} ft  VS ${f(s.verticalSpeed / FPM)} fpm  G ${f(s.gForce, 2)}`,
    `HDG ${f(s.heading)}°  PITCH ${f(s.pitch, 1)}°  ROLL ${f(s.roll, 1)}°  AOA ${f(s.aoa, 1)}°  β ${f(s.sideslip, 1)}°`,
    `THR ${f(s.throttle * 100)}%  RPM ${f(s.engineRpm * 100)}%  THRUST ${f(s.thrust / 1000, 1)} kN${s.afterburner > 0 ? `  AB ${f(s.afterburner * 100)}%` : ''}`,
    `FLAPS ${cfg.flapNames?.[s.flapsDetent] ?? s.flapsDetent} (${f(s.flapsAngle)}°)  GEAR ${s.gearDown ? 'DOWN' : 'UP'} ${f(s.gearPosition * 100)}%  SPDBRK ${f(s.speedbrake * 100)}%  TRIM ${f(s.trim, 2)}`,
    `ELEV ${f(s.surfaces.elevator, 2)}  AIL ${f(s.surfaces.aileron, 2)}  RUD ${f(s.surfaces.rudder, 2)}  STEER ${f(s.steering, 2)}  BRAKE ${f(s.brake, 1)}${s.parkingBrake ? ' PARK' : ''}`,
    `${s.onGround ? `ON GROUND (${s.groundType})` : 'AIRBORNE'}  x ${f(s.position.x, 1)}  z ${f(s.position.z)}${s.scraping ? '  <span class="warn">SCRAPING</span>' : ''}${s.stall ? '  <span class="bad">STALL</span>' : s.stallWarning ? '  <span class="warn">STALL WARNING</span>' : ''}`,
  ];
  if (pilot.liftoff) lines.push(`lift-off at ${f(pilot.liftoff.ias, 1)} kt after ${f(RUNWAY_SPAWN.z - pilot.liftoff.z)} m`);
  hud.innerHTML = lines.join('\n');
  banner.textContent = s.crashed ? `CRASH — ${s.crashReason}` : '';
}

const system = {
  update(dt) {
    simulate(dt);
    animateModel();
    updateCamera(dt);
    updateHud();
  },
};

window.__flight = {
  ctx,
  input,
  get sim() {
    return current.sim;
  },
  get state() {
    return current.state;
  },
  spawn,
  /** Simulates `seconds` at 60 Hz without rendering (scripts keep flying). */
  run(seconds, dt = 1 / 60) {
    const n = Math.round(seconds / dt);
    for (let i = 0; i < n; i++) simulate(dt);
    animateModel();
    updateCamera(0);
    updateHud();
    const s = current.state;
    return { ias: s.ias / KT, agl: s.altitudeAGL, x: s.position.x, z: s.position.z, onGround: s.onGround, crashed: s.crashed, reason: s.crashReason, liftoff: pilot.liftoff };
  },
};

startLoop(ctx, [system]);
