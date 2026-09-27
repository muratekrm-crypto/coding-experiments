// Aircraft-visuals sandbox.
//   ?model=all|c172|b737|fa18   ?view=3q|front|side|rear|top|under|tail|cockpit|low
//   ?anim=1 (sine-driven surfaces + gear cycle)  ?gear=0..1  ?flaps=0..1  ?rpm=0..1  ?thr=0..1
//   ?time=day|dusk|night   ?crash=<seconds>  ?touch=<seconds>  ?vapour=1
//   ?sys=1 -> runs the real aircraft + camera systems on a scripted flight (&cam=chase|cockpit|orbit|tower|flyby)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { createModel, MODEL_IDS } from '../src/aircraft/models/index.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);

const ctx = createContext();
window.__sandbox = { ctx, THREE };
const { scene, renderer, camera } = ctx;

// ---------------------------------------------------------------- environment
const time = params.get('time') || 'day';
const sun = new THREE.DirectionalLight(0xffffff, time === 'night' ? 0.05 : time === 'dusk' ? 1.2 : 3.0);
const sunDir = time === 'dusk' ? new THREE.Vector3(-0.8, 0.12, -0.3) : new THREE.Vector3(-0.5, 0.8, 0.35);
sunDir.normalize();
sun.position.copy(sunDir).multiplyScalar(200);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -60;
sc.right = sc.top = 60;
sc.near = 1;
sc.far = 500;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4f0, 0x4a4436, time === 'night' ? 0.04 : time === 'dusk' ? 0.5 : 1.0);
scene.add(hemi);
scene.background = new THREE.Color(time === 'night' ? 0x05070c : time === 'dusk' ? 0x8a7a88 : 0x9ec5e8);
scene.fog = new THREE.Fog(scene.background, 400, 4000);
ctx.env = { sun, sunDirection: sunDir };

// ground: grass + runway
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x55703a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const rwy = new THREE.Mesh(new THREE.PlaneGeometry(60, 3000), new THREE.MeshStandardMaterial({ color: 0x3a3b3d, roughness: 0.9 }));
rwy.rotation.x = -Math.PI / 2;
rwy.position.y = 0.01;
rwy.receiveShadow = true;
scene.add(rwy);
for (let z = -1400; z < 1400; z += 60) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 30), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.02, z);
  scene.add(m);
}

// flat world for groundAt
ctx.world.terrain = {
  getHeight: () => 0,
  isWater: (x) => x > 400,
  bounds: { minX: -1e5, maxX: 1e5, minZ: -1e5, maxZ: 1e5 },
};

// ---------------------------------------------------------------- models
const which = params.get('model') || 'all';
const ids = which === 'all' ? MODEL_IDS : [which];
const layout = { c172: [-26, 0, 0], fa18: [-6, 0, 0], b737: [26, 0, 4] };
const models = [];
for (const id of ids) {
  const m = createModel(id, renderer);
  const pos = ids.length > 1 ? layout[id] : [0, 0, 0];
  m.group.position.set(pos[0], pos[1] + m.designGearHeight, pos[2]);
  scene.add(m.group);
  const state = fakeState();
  models.push({ id, m, state });
}

function fakeState() {
  return {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    velocity: new THREE.Vector3(),
    surfaces: { elevator: 0, aileron: 0, rudder: 0 },
    flaps: num('flaps', 0),
    gearPosition: num('gear', 1),
    gearDown: num('gear', 1) > 0.5,
    engineRpm: num('rpm', 0.2),
    throttle: num('thr', 0.2),
    onGround: true,
    groundSpeed: 0,
    lightsOn: true,
    gForce: 1,
    aoa: 2,
    airspeed: 0,
    crashed: false,
  };
}

// ---------------------------------------------------------------- camera views
const view = params.get('view') || '3q';
function frame() {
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
    return;
  }
  if (view === 'tail' && models.length === 1) {
    const { m } = models[0];
    const t = new THREE.Vector3(0, 1, m.info.length * 0.4).add(m.group.position);
    camera.position.copy(t).add(new THREE.Vector3(-m.info.span * 0.25, m.info.span * 0.08, m.info.length * 0.35));
    camera.lookAt(t);
    return;
  }
  const dv = new THREE.Vector3(...(dirs[view] || dirs['3q'])).normalize();
  camera.position.copy(c).addScaledVector(dv, d);
  camera.lookAt(c);
}
frame();

// ---------------------------------------------------------------- loop
const animOn = params.get('anim') === '1';
let t = num('t0', 0);
const info = document.getElementById('info');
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
      const ri = renderer.info.render;
      info.textContent = `calls ${ri.calls}  tris ${ri.triangles}\n` + models.map(({ id, m }) => `${id}: ${m.triangles} tris`).join('\n');
    },
  },
]);
window.__sandbox.models = models;
window.__sandbox.ready = true;
