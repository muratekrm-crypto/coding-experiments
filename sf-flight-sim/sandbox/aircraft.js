// Aircraft-visuals sandbox.
// Static showroom (default):
//   ?model=all|c172|b737|fa18   ?view=3q|front|side|rear|rear3q|top|under|low|tail|cockpit   ?dist=1.7
//   ?anim=1 (sine-driven surfaces + gear cycle + rpm)  ?gear=0..1 ?flaps=0..1 ?rpm=0..1 ?thr=0..1
//   ?elev= ?ail= ?rud=   ?time=day|dusk|night
// System mode (runs the real aircraft + camera systems like main.js does):
//   ?sys=1&aircraft=c172|b737|fa18&cam=chase|cockpit|orbit|tower|flyby
//   &path=circle|ground|land|crash|ditch|pull|taxi   &t0=<seconds to fast-forward>  &time=...
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { createModel, MODEL_IDS } from '../src/aircraft/models/index.js';
import { getFallbackEnv } from '../src/aircraft/materials.js';
import { AircraftLights } from '../src/aircraft/lights.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);

const ctx = createContext();
window.__sandbox = { ctx, THREE };
const { scene, renderer, camera } = ctx;

// ---------------------------------------------------------------- environment
const time = params.get('time') || 'day';
const sunDir = time === 'dusk' ? new THREE.Vector3(-0.8, 0.1, -0.3) : time === 'night' ? new THREE.Vector3(-0.3, -0.4, 0.2) : new THREE.Vector3(-0.5, 0.8, 0.35);
sunDir.normalize();
const sun = new THREE.DirectionalLight(0xffffff, time === 'night' ? 0.04 : time === 'dusk' ? 1.4 : 3.0);
if (time === 'dusk') sun.color.set(0xffc49a);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -70;
sc.right = sc.top = 70;
sc.near = 1;
sc.far = 600;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4f0, 0x6a6456, time === 'night' ? 0.06 : time === 'dusk' ? 0.55 : 1.0);
scene.add(hemi);
scene.background = new THREE.Color(time === 'night' ? 0x070a12 : time === 'dusk' ? 0x9a8a98 : 0x9ec5e8);
scene.fog = new THREE.Fog(scene.background, 800, 9000);
ctx.env = { sun, sunDirection: sunDir };
if (params.get('env') !== '0') scene.environment = getFallbackEnv(renderer);
if (time === 'night') scene.environment = null;

// ground: grass + runway + water to the east (x > 400)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(10400, 20000), new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.x = 400 - 5200;
ground.receiveShadow = true;
scene.add(ground);
const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 20000), new THREE.MeshStandardMaterial({ color: 0x2c5a74, roughness: 0.15, metalness: 0.1 }));
water.rotation.x = -Math.PI / 2;
water.position.set(400 + 4500, 0.0, 0);
water.receiveShadow = true;
scene.add(water);
const rwy = new THREE.Mesh(new THREE.PlaneGeometry(60, 3600), new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.9 }));
rwy.rotation.x = -Math.PI / 2;
rwy.position.set(0, 0.03, -800);
rwy.receiveShadow = true;
scene.add(rwy);
const markGeo = new THREE.PlaneGeometry(0.9, 30);
markGeo.rotateX(-Math.PI / 2);
const markMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.8 });
const marks = new THREE.InstancedMesh(markGeo, markMat, 60);
for (let i = 0; i < 60; i++) marks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, 0.05, 900 - i * 60));
marks.receiveShadow = true;
scene.add(marks);
// a few boxes as scale references / obstacles
for (let i = 0; i < 12; i++) {
  const h = 10 + ((i * 37) % 40);
  const b = new THREE.Mesh(new THREE.BoxGeometry(25, h, 25), new THREE.MeshStandardMaterial({ color: 0x9a948a }));
  b.position.set(-160 - (i % 3) * 60, h / 2, -400 - Math.floor(i / 3) * 90);
  b.castShadow = b.receiveShadow = true;
  scene.add(b);
}

// ?bare=1: hide all sandbox scenery so renderer.info counts only aircraft + effects
if (params.get('bare') === '1') {
  for (const o of [...scene.children]) if (o.isMesh || o.isInstancedMesh) o.visible = false;
}

ctx.world.terrain = {
  getHeight: () => 0,
  isWater: (x) => x > 400,
  bounds: { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 },
};

const info = document.getElementById('info');

if (params.get('sys') === '1') runSystem();
else runShowroom();

// ================================================================= showroom
function runShowroom() {
  const which = params.get('model') || 'all';
  const ids = which === 'all' ? MODEL_IDS : [which];
  const layout = { c172: [-26, 0, 0], fa18: [-6, 0, 0], b737: [26, 0, 4] };
  const models = [];
  for (const id of ids) {
    const m = createModel(id, renderer);
    const pos = ids.length > 1 ? layout[id] : [0, 0, 0];
    m.group.position.set(pos[0], pos[1] + m.designGearHeight, pos[2]);
    scene.add(m.group);
    models.push({ id, m, state: fakeState(), lights: new AircraftLights(m) });
  }
  const view = params.get('view') || '3q';
  const box = new THREE.Box3();
  for (const { m } of models) box.expandByObject(m.group);
  const c = box.getCenter(new THREE.Vector3());
  const r = box.getSize(new THREE.Vector3()).length() * 0.5;
  const d = r * num('dist', 1.7);
  const dirs = {
    '3q': [-0.75, 0.35, -0.9],
    front: [0, 0.12, -1],
    side: [-1, 0.08, 0],
    rear: [0.25, 0.25, 1],
    top: [0.001, 1, 0.3],
    under: [-0.3, -0.25, -0.8],
    low: [-0.9, 0.05, -0.55],
    rear3q: [0.8, 0.35, 0.85],
  };
  if (view === 'cockpit' && models.length === 1) {
    const { m } = models[0];
    m.setCockpitView(true);
    const eye = m.info.cockpitEye.clone().add(m.group.position);
    camera.position.copy(eye);
    camera.near = 0.05;
    camera.fov = m.info.cockpitFov || 70;
    camera.updateProjectionMatrix();
    camera.lookAt(eye.clone().add(new THREE.Vector3(num('lx', 0), num('ly', -0.12), -1)));
  } else if (view === 'tail' && models.length === 1) {
    const { m } = models[0];
    const t = new THREE.Vector3(0, 1, m.info.length * 0.4).add(m.group.position);
    camera.position.copy(t).add(new THREE.Vector3(-m.info.span * 0.25, m.info.span * 0.08, m.info.length * 0.35));
    camera.lookAt(t);
  } else {
    const dv = new THREE.Vector3(...(dirs[view] || dirs['3q'])).normalize();
    camera.position.copy(c).addScaledVector(dv, d);
    camera.lookAt(c);
  }
  const animOn = params.get('anim') === '1';
  let t = num('t0', 0);
  startLoop(ctx, [
    {
      update(dt) {
        t += dt;
        for (const { m, state } of models) {
          if (animOn) {
            state.surfaces.elevator = Math.sin(t * 1.3);
            state.surfaces.aileron = Math.sin(t * 0.9);
            state.surfaces.rudder = Math.sin(t * 0.7);
            state.flaps = 0.5 + 0.5 * Math.sin(t * 0.4);
            state.gearPosition = Math.min(1, Math.max(0, 0.5 + 0.8 * Math.sin(t * 0.3)));
            state.engineRpm = 0.5 + 0.5 * Math.sin(t * 0.25);
            state.throttle = state.engineRpm;
          } else {
            state.surfaces.elevator = num('elev', 0);
            state.surfaces.aileron = num('ail', 0);
            state.surfaces.rudder = num('rud', 0);
          }
          m.animate(state, dt, t);
        }
        const dark = time === 'night' ? 1 : time === 'dusk' ? 0.6 : 0;
        for (const { lights, state } of models) lights.update(t, state, camera, dark);
        const ri = renderer.info.render;
        info.textContent = `calls ${ri.calls}  tris ${ri.triangles}\n` + models.map(({ id, m }) => `${id}: ${m.triangles} tris`).join('\n');
      },
    },
  ]);
  window.__sandbox.models = models;
  window.__sandbox.ready = true;
}

function fakeState() {
  return {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    flaps: num('flaps', 0),
    gearPosition: num('gear', 1),
    gearDown: num('gear', 1) > 0.5,
    engineRpm: num('rpm', 0.2),
    throttle: num('thr', 0.2),
    onGround: true,
    groundSpeed: 0,
    airspeed: 0,
    verticalSpeed: 0,
    lightsOn: true,
    gForce: 1,
    aoa: num('aoa', 2),
    sideslip: 0,
    crashed: false,
    crashReason: null,
  };
}

// ================================================================= system mode
async function runSystem() {
  const id = params.get('aircraft') || 'c172';
  let config = { id, gearHeight: undefined, wingspan: undefined };
  try {
    const flight = await import('../src/flight/index.js');
    if (flight.AIRCRAFT?.[id]) config = flight.AIRCRAFT[id];
  } catch (err) {
    console.warn('flight module unavailable', err);
  }
  const path0 = params.get('path') || 'circle';
  let state = fakeState();
  state.config = config;
  let sim = { state, reset() {}, update() {} };
  let realStep = null;
  if (path0 === 'sim' || path0 === 'simair') {
    // the real flight model + a tiny autopilot (or keyboard with &keys=1)
    const flight = await import('../src/flight/index.js');
    sim = flight.createFlightSim({ config, world: ctx.world, bus: ctx.bus });
    const air = path0 === 'simair';
    sim.reset({ x: 0, z: 800, heading: 0, onGround: !air, alt: 400, speed: air ? undefined : 0, flaps: air ? 0 : 1, gearDown: !air, throttle: air ? 0.7 : 0 });
    state = sim.state;
    const input = flight.createInput(ctx);
    ctx.input = input;
    input.reset?.(state);
    const auto = params.get('keys') !== '1';
    const KT = 0.514444;
    let was = false;
    realStep = (dt) => {
      input.update(dt);
      const c = input.controls;
      if (auto) {
        const vr = (config.vSpeeds?.vr ?? 60) * KT;
        c.throttle = 1;
        c.roll = Math.max(-0.5, Math.min(0.5, -(state.roll ?? 0) * 0.04));
        c.pitch = state.onGround ? (state.airspeed > vr ? 0.6 : 0) : Math.max(-0.6, Math.min(0.6, (10 - (state.pitch ?? 0)) * 0.06));
        if ((state.altitudeAGL ?? 0) > 40) c.gearDown = false;
        if ((state.altitudeAGL ?? 0) > 120) c.flapsDetent = 0;
        c.lightsOn = true;
      }
      sim.update(dt, c);
      if (state.crashed && !was) ctx.bus.emit('aircraft:crash', { reason: state.crashReason, state });
      was = state.crashed;
    };
  }
  ctx.aircraft = { id, config, sim, state };
  if (params.has('cam')) ctx.cameraMode = params.get('cam');
  const aircraftSys = await (await import('../src/aircraft/index.js')).init(ctx);
  const cameraMod = await import('../src/camera/index.js');
  const cameraSys = await cameraMod.init(ctx);
  window.__sandbox.camera = cameraMod;
  const path = params.get('path') || 'circle';
  const gh = config.gearHeight ?? ctx.aircraftVisual.model.designGearHeight;
  const cruise = { c172: 55, b737: 120, fa18: 180 }[id] ?? 60;
  const S = { t: 0, crashed: false, touched: false, v: 0, x: 0, z: 0, y: gh, h: 0 };
  const euler = new THREE.Euler();
  const setAtt = (headingDeg, pitch, bank) => {
    euler.set(pitch, (-headingDeg * Math.PI) / 180, -bank, 'YXZ');
    state.quaternion.setFromEuler(euler);
    state.heading = headingDeg;
  };
  const step = (dt) => {
    S.t += dt;
    const t = S.t;
    if (realStep) {
      realStep(dt);
      return;
    }
    state.lightsOn = time !== 'day' || params.get('lights') === '1' || path === 'land';
    switch (path) {
      case 'ground':
      case 'taxi': {
        const v = path === 'taxi' ? 8 : 0;
        state.position.set(0, gh, 600 - t * v);
        state.velocity.set(0, 0, -v);
        setAtt(0, 0, 0);
        Object.assign(state, { onGround: true, groundSpeed: v, airspeed: v, engineRpm: 0.35, throttle: 0.2, flaps: 0, gearPosition: 1 });
        break;
      }
      case 'circle':
      case 'pull': {
        const R = path === 'pull' ? cruise * cruise / (9.81 * 6) : cruise * 14;
        const w = cruise / R;
        const a = t * w;
        state.position.set(R * Math.cos(a), 350, -R * Math.sin(a) - 400);
        state.velocity.set(-cruise * Math.sin(a), 0, -cruise * Math.cos(a));
        const hdg = (Math.atan2(state.velocity.x, -state.velocity.z) * 180) / Math.PI;
        const bank = Math.atan((cruise * cruise) / (9.81 * R));
        setAtt(hdg, path === 'pull' ? 0.25 : 0.03, -bank);
        const g = 1 / Math.cos(bank);
        Object.assign(state, {
          onGround: false, groundSpeed: cruise, airspeed: cruise, gForce: g, aoa: path === 'pull' ? 18 : 3,
          engineRpm: path === 'pull' ? 1 : 0.8, throttle: path === 'pull' ? 1 : 0.75, flaps: 0, gearPosition: 0, gearDown: false,
          surfaces: { elevator: path === 'pull' ? 0.8 : 0.15, aileron: 0, rudder: 0 },
        });
        break;
      }
      case 'land': {
        // 3° approach from 2 km south, touchdown near z = 0, roll-out north
        const va = { c172: 33, b737: 72, fa18: 70 }[id] ?? 40;
        if (!S.touched) {
          S.z = 2000 - t * va;
          S.y = gh + Math.max(0, S.z) * Math.tan((3 * Math.PI) / 180) - 0.0;
          state.velocity.set(0, -va * Math.tan((3 * Math.PI) / 180), -va);
          if (S.y <= gh + 0.001) {
            S.touched = true;
            S.v = va;
            ctx.bus.emit('aircraft:touchdown', { verticalSpeed: -va * 0.052, groundSpeed: va });
          }
          setAtt(0, 0.05, 0);
          Object.assign(state, { onGround: false, groundSpeed: va, airspeed: va, flaps: 1, gearPosition: 1, engineRpm: 0.45, throttle: 0.35, aoa: 5 });
        } else {
          S.v = Math.max(0, S.v - dt * 3);
          S.z -= S.v * dt;
          S.y = gh;
          state.velocity.set(0, 0, -S.v);
          setAtt(0, 0, 0);
          Object.assign(state, { onGround: true, groundSpeed: S.v, airspeed: S.v, engineRpm: 0.3, throttle: 0 });
        }
        state.position.set(0, S.y, S.z);
        break;
      }
      case 'crash':
      case 'ditch': {
        const x0 = path === 'ditch' ? 1200 : 0;
        const v = cruise * 0.9;
        const dive = 0.45;
        if (!S.crashed) {
          const d = t * v;
          state.position.set(x0, 180 - d * Math.sin(dive), 800 - d * Math.cos(dive));
          state.velocity.set(0, -v * Math.sin(dive), -v * Math.cos(dive));
          setAtt(0, -dive, 0.3);
          Object.assign(state, { onGround: false, airspeed: v, groundSpeed: v, engineRpm: 0.9, throttle: 0.9, gearPosition: 0 });
          if (state.position.y <= gh * 0.6) {
            S.crashed = true;
            state.crashed = true;
            state.crashReason = path === 'ditch' ? 'Ditched in the bay' : 'Terrain impact';
            state.velocity.set(0, 0, 0);
            ctx.bus.emit('aircraft:crash', { reason: state.crashReason, state });
          }
        }
        break;
      }
    }
  };
  // fast-forward (e.g. to screenshot a crash a few seconds after impact)
  const t0 = num('t0', 0);
  const ff = 1 / 30;
  for (let k = 0; k < t0 / ff; k++) {
    ctx.time.dt = ff;
    step(ff);
    aircraftSys.update(ff);
    cameraSys.update(ff);
  }
  const every = [
    {
      update(dt) {
        step(dt);
        aircraftSys.update(dt);
        cameraSys.update(dt);
        const ri = renderer.info.render;
        info.textContent = `calls ${ri.calls}  tris ${ri.triangles}  cam ${ctx.cameraMode}  t ${S.t.toFixed(1)}\npos ${state.position.toArray().map((v) => v.toFixed(0)).join(',')}  camY ${camera.position.y.toFixed(1)}`;
      },
    },
  ];
  startLoop(ctx, every);
  window.__sandbox.state = state;
  window.__sandbox.ready = true;
}
