// Aircraft sandbox: the REAL aircraft + camera systems driven by a scripted flight state.
//
// URL params (all optional):
//   model=c172|b737|fa18|row   (row = the three models side by side)
//   view=front3q|rear3q|side|top|front|below|nose|tail|gear|cockpit   static camera preset
//   cam=chase|cockpit|orbit|tower|flyby|replay     use the camera system instead of a preset
//   scene=static|fly|taxi|takeoff|land|crash|ditch|scrape|vortex|contrail|loop
//   anim=1 (surfaces + gear cycle)  gear=0..1  flaps=deg  sb=0..1  rpm=0..1  ab=0..1  lights=0|1
//   night=1  t=<seconds to pre-run>  dist=<preset distance factor>  fov=<deg>  manual=1
//   fognear/fogfar=<m> (plain linear fog)  fogexp=<density> (FogExp2)  fog=0..1 (marine density for vortices)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createContext, startLoop } from '../src/core/context.js';
import { init as initAircraft } from '../src/aircraft/index.js';
import { init as initCamera } from '../src/camera/index.js';
import { buildModel } from '../src/aircraft/models/index.js';
import { createVisualState } from '../src/aircraft/replay.js';
import { AIRCRAFT } from '../src/flight/aircraft-configs.js';

const P = new URLSearchParams(location.search);
const num = (k, d) => (P.has(k) ? Number(P.get(k)) : d);
const ctx = createContext();
window.__ctx = ctx;
const { scene, camera, renderer } = ctx;
const night = P.get('night') === '1';

// ---- lighting stand-in for the env system ------------------------------------------------
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = night ? 0.06 : 0.55;
scene.background = new THREE.Color(night ? 0x0a1224 : 0x9ec5e8);
// plain three.js fog (no env system here): fognear/fogfar override it, fogexp=<density> uses FogExp2
scene.fog = P.has('fogexp') ? new THREE.FogExp2(scene.background, num('fogexp', 0.004)) : new THREE.Fog(scene.background, num('fognear', 2000), num('fogfar', 30000));
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a5348, night ? 0.05 : 0.9);
scene.add(hemi);
const sun = new THREE.DirectionalLight(night ? 0x8899cc : 0xfff1dc, night ? 0.08 : 3.0);
sun.position.set(-30, 50, -20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
ctx.env = { nightFactor: night ? 1 : 0, marineDensityAt: () => num('fog', 0) };

// ground: concrete apron grid so motion reads
function groundTexture(repeat = 2000) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#6b6e72';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const v = 100 + Math.random() * 30;
    g.fillStyle = `rgba(${v},${v},${v + 4},0.25)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  g.strokeStyle = 'rgba(40,40,44,0.6)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 512, 512);
  g.fillStyle = '#d9b32b';
  g.fillRect(250, 0, 12, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// Apron: a 120 km grid (its edge is lost in the fog even from contrail height) that is dense under
// the aircraft (≈7 m cells) and coarse far away, and follows the aircraft (snapped to whole texture
// tiles so the pattern stays fixed to the world). One huge two-triangle plane interpolated its
// logarithmic depth so badly near the camera that it hid the C172's lower gear.
const GROUND_TILE = 20; // m per texture repeat
function apronGeometry(half = 60000, n = 60, power = 2.2) {
  const coords = [];
  for (let i = -n; i <= n; i++) coords.push(Math.sign(i) * half * Math.abs(i / n) ** power);
  const m = coords.length;
  const pos = new Float32Array(m * m * 3);
  const uv = new Float32Array(m * m * 2);
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      const k = j * m + i;
      pos[k * 3] = coords[i];
      pos[k * 3 + 2] = coords[j];
      uv[k * 2] = coords[i] / GROUND_TILE;
      uv[k * 2 + 1] = -coords[j] / GROUND_TILE;
    }
  }
  const idx = [];
  for (let j = 0; j < m - 1; j++) {
    for (let i = 0; i < m - 1; i++) {
      const a = j * m + i;
      idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the "Bay" (ditching scene): a 3 km water patch north of the origin, cut out of the apron — two
// coplanar surfaces a few cm apart z-fight kilometres away
const BAY = { x: 0, z: -4000, half: 1500 };
const isWaterAt = (x, z) => Math.abs(x - BAY.x) < BAY.half && Math.abs(z - BAY.z) < BAY.half;
const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(1), roughness: 0.92 });
groundMat.onBeforeCompile = (sh) => {
  const cut = `if (abs(vApronXZ.x - (${BAY.x.toFixed(1)})) < ${(BAY.half - 2).toFixed(1)} && abs(vApronXZ.y - (${BAY.z.toFixed(1)})) < ${(BAY.half - 2).toFixed(1)}) discard;`;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vApronXZ;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvApronXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vApronXZ;')
    .replace('#include <clipping_planes_fragment>', `${cut}\n#include <clipping_planes_fragment>`);
};
const ground = new THREE.Mesh(apronGeometry(), groundMat);
ground.receiveShadow = true;
scene.add(ground);
const water = new THREE.Mesh(new THREE.PlaneGeometry(BAY.half * 2, BAY.half * 2, 48, 48), new THREE.MeshStandardMaterial({ color: 0x1d4a66, roughness: 0.15 }));
water.rotation.x = -Math.PI / 2;
water.position.set(BAY.x, 0.03, BAY.z);
scene.add(water);
/** Keeps the apron under the aircraft / camera (whole tiles: the pattern does not swim). */
function followGround(p) {
  ground.position.set(Math.round(p.x / GROUND_TILE) * GROUND_TILE, 0, Math.round(p.z / GROUND_TILE) * GROUND_TILE);
}
ctx.world.terrain = { getHeight: (x, z) => (isWaterAt(x, z) ? -5 : 0), isWater: isWaterAt, bounds: { minX: -2e4, maxX: 2e4, minZ: -2e4, maxZ: 2e4 } };

// ---- scripted aircraft state ----------------------------------------------------------------
const id = ['c172', 'b737', 'fa18'].includes(P.get('model')) ? P.get('model') : 'c172';
const config = AIRCRAFT[id] ?? AIRCRAFT.c172;
const wheels = config.gear?.wheels ?? [];
const state = Object.assign(createVisualState(wheels.length), {
  position: new THREE.Vector3(0, config.gearHeight ?? 1.2, 0),
  quaternion: new THREE.Quaternion(),
  velocity: new THREE.Vector3(),
  config,
  heading: 0,
  crashReason: null,
});
const rest = wheels.map((w) => w.staticCompression ?? 0);
state.gearCompression = rest.slice();
state.flapsAngle = num('flaps', 0);
state.gearPosition = num('gear', 1);
state.speedbrake = num('sb', 0);
state.engineRpm = num('rpm', 0);
state.afterburner = num('ab', 0);
state.lightsOn = P.get('lights') !== '0';
ctx.aircraft = { id, config, sim: null, state };

const sceneName = P.get('scene') ?? (P.has('cam') ? 'fly' : 'static');
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const gh = config.gearHeight ?? 1.2;
let crashed = false;
let touched = false;
function script(t, dt) {
  const s = state;
  let pitch = 0;
  let roll = 0;
  let yaw = 0;
  s.onGround = false;
  s.scraping = false;
  const V = { c172: 55, b737: 140, fa18: 160 }[id];
  switch (sceneName) {
    case 'fly':
    case 'vortex':
    case 'contrail': {
      const alt = sceneName === 'contrail' ? 9500 : 220;
      const turn = sceneName === 'vortex' ? 0.35 : 0.06;
      yaw = t * turn;
      roll = sceneName === 'vortex' ? -1.2 : -0.25 + 0.15 * Math.sin(t * 0.5);
      pitch = sceneName === 'vortex' ? 0.15 : 0.03;
      const R = V / turn;
      s.position.set(R * Math.cos(yaw) - R, alt, -R * Math.sin(yaw));
      s.velocity.set(-V * Math.sin(yaw), 0, -V * Math.cos(yaw));
      s.aoa = sceneName === 'vortex' ? 17 : 4;
      s.gForce = sceneName === 'vortex' ? 5.5 : 1.05;
      s.gearPosition = 0;
      s.gearCompression.fill(0);
      s.engineRpm = 0.9;
      s.afterburner = num('ab', sceneName === 'vortex' && id === 'fa18' ? 1 : 0);
      break;
    }
    case 'loop': {
      const w = 0.25;
      const R = V / w;
      const a = t * w;
      s.position.set(0, 600 + R - R * Math.cos(a), -R * Math.sin(a));
      s.velocity.set(0, V * Math.sin(a), -V * Math.cos(a));
      pitch = a;
      s.gearPosition = 0;
      s.gForce = 4;
      s.aoa = 9;
      s.engineRpm = 1;
      s.afterburner = id === 'fa18' ? 1 : 0;
      break;
    }
    case 'taxi':
    case 'takeoff':
    case 'scrape': {
      const acc = sceneName === 'takeoff' ? 2.5 : 0;
      const v0 = sceneName === 'taxi' ? 8 : sceneName === 'scrape' ? 50 : 0;
      const v = v0 + acc * t;
      const d = v0 * t + 0.5 * acc * t * t;
      s.onGround = true;
      s.position.set(0, gh, -d);
      s.velocity.set(0, 0, -v);
      s.groundSpeed = v;
      s.engineRpm = sceneName === 'takeoff' ? 1 : 0.4;
      s.steering = sceneName === 'taxi' ? Math.sin(t * 0.4) * 0.5 : 0;
      yaw = sceneName === 'taxi' ? Math.sin(t * 0.4) * 0.2 : 0;
      s.gearCompression = rest.map((r) => r * (1 + 0.15 * Math.sin(t * 6)));
      if (sceneName === 'scrape') {
        s.scraping = true;
        s.position.y = gh * 0.45;
        pitch = 0.05;
        s.gearPosition = 0;
      }
      break;
    }
    case 'land':
    case 'crash':
    case 'ditch': {
      // descending approach to touchdown at t = 4 s
      const vs = sceneName === 'land' ? -3 : sceneName === 'ditch' ? -4 : -14;
      const tt = 4;
      const v = sceneName === 'crash' ? V * 1.2 : V;
      const z0 = sceneName === 'ditch' ? -4000 + v * tt : v * tt;
      const tc = Math.min(t, tt);
      s.velocity.set(0, t < tt ? vs : 0, -v);
      s.position.set(0, gh + Math.max(0, (tt - tc) * -vs), z0 - v * Math.min(t, tt + (sceneName === 'land' ? 99 : 0)));
      pitch = sceneName === 'crash' ? -0.15 : 0.08;
      s.flapsAngle = config.flapDetents?.at(-2) ?? 20;
      s.gearPosition = sceneName === 'land' ? 1 : 0;
      s.engineRpm = 0.5;
      if (t >= tt) {
        s.onGround = true;
        s.groundSpeed = v;
        s.gearCompression = rest.slice();
        if (sceneName === 'land' && !touched) {
          touched = true;
          ctx.bus.emit('aircraft:touchdown', { verticalSpeed: vs, groundSpeed: v });
        }
        if (sceneName !== 'land' && !crashed) {
          crashed = true;
          s.crashed = true;
          s.groundType = sceneName === 'ditch' ? 'water' : 'ground';
          s.crashReason = sceneName === 'ditch' ? 'Ditched in the Bay' : 'Crashed into terrain';
          ctx.bus.emit('aircraft:crash', { reason: s.crashReason, state: s });
        }
        if (sceneName !== 'land') s.velocity.set(0, 0, 0);
      }
      break;
    }
    default: {
      s.onGround = true;
      s.position.set(0, gh, 0);
      s.velocity.set(0, 0, 0);
    }
  }
  if (P.get('anim') === '1') {
    s.surfaces.elevator = Math.sin(t * 1.3);
    s.surfaces.aileron = Math.sin(t * 0.9);
    s.surfaces.rudder = Math.sin(t * 0.7);
    s.steering = Math.sin(t * 0.5);
    s.speedbrake = 0.5 + 0.5 * Math.sin(t * 0.4);
    s.flapsAngle = (0.5 - 0.5 * Math.cos(t * 0.3)) * (config.flapDetents?.at(-1) ?? 30);
    if (config.retractableGear) s.gearPosition = Math.min(1, Math.max(0, 0.5 + 0.8 * Math.cos(t * 0.25)));
  }
  euler.set(pitch, yaw, roll, 'YXZ');
  s.quaternion.setFromEuler(euler);
  s.airspeed = s.velocity.length();
  if (!s.onGround) s.groundSpeed = Math.hypot(s.velocity.x, s.velocity.z);
  s.altitudeMSL = s.position.y;
}

// ---- systems -------------------------------------------------------------------------------
const t0 = performance.now();
const aircraftSys = await initAircraft(ctx);
const buildMs = performance.now() - t0;
const useCam = P.has('cam');
const cameraSys = useCam ? await initCamera(ctx) : null;
if (useCam && P.get('cam') !== 'replay') cameraSys.setMode(P.get('cam'));
window.__aircraft = aircraftSys;
window.__camera = cameraSys;

// row of all three models
const row = [];
if (P.get('model') === 'row') {
  ctx.aircraftVisual.holder.visible = false;
  let x = -30;
  for (const mid of ['c172', 'fa18', 'b737']) {
    const m = buildModel(mid, { config: AIRCRAFT[mid], renderer });
    const h = new THREE.Group();
    const span = m.info.wingspan ?? 12;
    x += span / 2 + 4;
    h.position.set(x, AIRCRAFT[mid].gearHeight, mid === 'b737' ? 6 : 0);
    x += span / 2 + 4;
    h.add(m.group);
    scene.add(h);
    row.push(m);
  }
}

// static camera presets
const R = ctx.aircraftVisual.info?.radius ?? 8;
const views = {
  front3q: [-1.1, 0.35, -1.25],
  rear3q: [1.2, 0.45, 1.2],
  side: [1.8, 0.12, 0.0],
  top: [0.01, 2.2, 0.01],
  front: [0, 0.12, -1.8],
  below: [0.7, -0.05, -0.9],
  nose: [-0.45, 0.1, -0.85],
  tail: [0.6, 0.25, 0.85],
  gear: [0.55, -0.02, -0.25],
};
function placeStatic() {
  const v = views[P.get('view') ?? 'front3q'] ?? views.front3q;
  const dist = num('dist', 1.6);
  const target = new THREE.Vector3(0, gh * 0.8, P.get('view') === 'nose' ? -R * 0.5 : P.get('view') === 'tail' ? R * 0.55 : 0);
  if (P.has('campos')) {
    // free camera in BODY coordinates (CG at the origin, nose -Z)
    const c = P.get('campos').split(',').map(Number);
    const t = (P.get('target') ?? '0,0,0').split(',').map(Number);
    camera.position.set(c[0], c[1] + gh, c[2]);
    target.set(t[0], t[1] + gh, t[2]);
  } else if (P.get('model') === 'row') {
    camera.position.set(0, 14, -75);
    target.set(0, 3, 0);
  } else {
    camera.position.set(v[0] * R * dist, gh + v[1] * R * dist, v[2] * R * dist);
  }
  if (camera.position.y < 0.25) camera.position.y = 0.25;
  camera.fov = num('fov', 45);
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  camera.lookAt(target);
}

const hud = document.getElementById('hud');
// preset links for interactive use (captures pass their own query strings)
const PRESETS = [
  ['row', 'model=row'],
  ['C172', 'model=c172&view=front3q&dist=0.9'],
  ['737', 'model=b737&view=front3q&dist=0.9'],
  ['Hornet', 'model=fa18&view=front3q&dist=0.9'],
  ['surfaces+gear', `model=${id}&anim=1&view=rear3q&dist=0.9`],
  ['cockpit', `model=${id}&view=cockpit`],
  ['night lights', `model=${id}&night=1&view=front3q&dist=1.2`],
  ['chase', `model=${id}&cam=chase`],
  ['orbit', `model=${id}&cam=orbit`],
  ['flyby', `model=${id}&cam=flyby`],
  ['tower', `model=${id}&cam=tower`],
  ['replay', `model=${id}&cam=replay&scene=fly&t=12`],
  ['takeoff', `model=${id}&cam=chase&scene=takeoff`],
  ['touchdown', `model=${id}&cam=flyby&scene=land`],
  ['crash', `model=${id}&cam=chase&scene=crash`],
  ['ditch', `model=${id}&cam=chase&scene=ditch`],
  ['sparks', `model=${id}&cam=chase&scene=scrape`],
  ['vortices', `model=${id}&cam=chase&scene=vortex`],
  ['contrail', `model=${id}&cam=chase&scene=contrail`],
  ['loop (AB)', `model=${id}&cam=chase&scene=loop`],
  ['plain fog (AB + lights)', 'model=fa18&ab=1&rpm=1&campos=60,4,200&target=0,0,0&fov=6&fognear=0&fogfar=330'],
  ['crash in fog', `model=${id}&cam=chase&scene=crash&t=4.4&fognear=0&fogfar=400`],
];
const nav = document.getElementById('presets');
if (nav && !P.has('manual')) for (const [label, q] of PRESETS) nav.insertAdjacentHTML('beforeend', `<a href="?${q}">${label}</a>`);
const preRun = num('t', 0);
let simT = 0;
function step(dt) {
  simT += dt;
  script(simT, dt);
  aircraftSys.update(dt, ctx);
  if (cameraSys) cameraSys.update(dt, ctx);
  else if (P.get('view') === 'cockpit') {
    const e = ctx.aircraftVisual.info.cockpitEye;
    camera.position.set(e[0], e[1], e[2]).applyQuaternion(state.quaternion).add(state.position);
    camera.quaternion.copy(state.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((ctx.aircraftVisual.info.cockpitPitch ?? 0) + num('pitch', 0), num('yaw', 0), 0, 'YXZ')));
    camera.fov = num('fov', ctx.aircraftVisual.info.cockpitFov ?? 65);
    camera.near = 0.05;
    camera.updateProjectionMatrix();
  } else placeStatic();
  for (const m of row) m.animate(state, dt);
  // the sun's shadow box and the apron follow the aircraft
  followGround(state.position);
  sun.target.position.copy(state.position);
  sun.position.copy(state.position).add(new THREE.Vector3(-30, 50, -20));
}
if (P.get('view') === 'cockpit') ctx.bus.emit('camera:mode', { mode: 'cockpit' });
for (let i = 0; i < Math.round(preRun * 30); i++) {
  ctx.time.dt = 1 / 30;
  step(1 / 30);
}
if (P.get('cam') === 'replay') ctx.aircraftVisual.replay.start();
const st = ctx.aircraftVisual.stats();
startLoop(ctx, [{ update: (dt) => step(dt) }], {
  after: () => {
    const info = renderer.info.render;
    hud.textContent = `${id} build ${buildMs.toFixed(0)} ms  body tris ${st.triangles}  calls ${info.calls} tris ${info.triangles}  cam ${ctx.cameraMode}`;
  },
});
/** CPU cost of the aircraft (+ camera) system update per frame, in ms (no rendering). */
window.__perf = (n = 300) => {
  const t0 = performance.now();
  for (let i = 0; i < n; i++) {
    ctx.time.dt = 1 / 60;
    step(1 / 60);
  }
  return { msPerFrame: +((performance.now() - t0) / n).toFixed(3), stats: ctx.aircraftVisual.stats() };
};
window.__buildModel = (mid) => {
  const t0 = performance.now();
  const m = buildModel(mid, { config: AIRCRAFT[mid], renderer });
  const r = { total: Math.round(performance.now() - t0), timings: m.timings };
  m.dispose();
  return r;
};
window.__ready = true;
