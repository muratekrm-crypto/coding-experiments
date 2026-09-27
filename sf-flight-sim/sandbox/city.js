// City sandbox: buildings, roads, lights and trees over the real terrain (when the terrain system
// is ready; flat otherwise) with the real env (or a simple fallback sky/sun/fog).
//
//   /sandbox/city.html?view=downtown|downtown-night|ggpark|street|overview-night|sfo|mission
//                     &time=<hour>&quality=low|medium|high&fog=0..1&clouds=0..1&manual=1&hud=0
//                     &airports=0&landmarks=0 (skip those systems)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
if (params.get('hud') === '0') hud.classList.add('hidden');

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.set('quality', params.get('quality'));
if (params.has('fog')) ctx.settings.set('fog', Number(params.get('fog')));
if (params.has('clouds')) ctx.settings.set('clouds', Number(params.get('clouds')));

const P = (lat, lon, y) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, y, p.z];
};
// eye (lat, lon, alt m — or AGL when `agl`), target (lat, lon, y), clock hour
const VIEWS = {
  downtown: { eye: P(37.7842, -122.4148, 430), target: P(37.7920, -122.3985, 60), time: 16.5 },
  'downtown-night': { eye: P(37.7842, -122.4148, 430), target: P(37.7920, -122.3985, 60), time: 21 },
  bay: { eye: P(37.7968, -122.3805, 260), target: P(37.7905, -122.3990, 90), time: 17.5 },
  ggpark: { eye: P(37.7712, -122.4452, 520), target: P(37.7685, -122.4900, 0), time: 15 },
  street: { eye: P(37.7598, -122.4214, 2.2), agl: true, target: P(37.7680, -122.4221, 12), time: 11 },
  'overview-night': { eye: P(37.7250, -122.4280, 1500), target: P(37.7880, -122.4150, 0), time: 21.5 },
  overview: { eye: P(37.7250, -122.4280, 1500), target: P(37.7880, -122.4150, 0), time: 15 },
  sfo: { eye: P(37.6040, -122.3620, 650), target: P(37.6500, -122.4150, 0), time: 14 },
  freeway: { eye: P(37.7295, -122.4030, 45), agl: true, target: P(37.7345, -122.4062, 0), time: 15 },
  embarcadero: { eye: P(37.7890, -122.3860, 90), agl: true, target: P(37.7960, -122.3935, 0), time: 16 },
  'sfo-top': { eye: P(37.6120, -122.3790, 900), target: P(37.6180, -122.3860, 0), time: 13 },
  mission: { eye: P(37.7515, -122.4130, 300), target: P(37.7640, -122.4200, 0), time: 16 },
  trees: { eye: P(37.7702, -122.4700, 28), agl: true, target: P(37.7712, -122.4745, 5), time: 13 },
  dolores: { eye: P(37.7560, -122.4262, 45), agl: true, target: P(37.7600, -122.4262, 0), time: 12 },
  'street-night': { eye: P(37.7598, -122.4214, 2.2), agl: true, target: P(37.7680, -122.4221, 12), time: 21.5 },
};
const viewName = params.get('view') ?? 'downtown';
const view = VIEWS[viewName] ?? VIEWS.downtown;
const hour = params.has('time') ? Number(params.get('time')) : view.time;
ctx.settings.set('timeOfDay', hour);

// ---------------------------------------------------------------------------------------------
// env + terrain: the real systems when their owners have shipped them, fallbacks otherwise
const systems = [];
async function tryInit(path) {
  try {
    const m = await import(/* @vite-ignore */ path);
    const sys = await m.init(ctx);
    if (sys) systems.push(sys);
    return true;
  } catch (err) {
    console.warn(`[sandbox] ${path} failed`, err);
    return false;
  }
}
await tryInit('../src/env/index.js');
if (!ctx.env) setupFallbackEnv(hour);
else ctx.env.setTimeOfDay?.(hour, { immediate: true });
await tryInit('../src/world/terrain/index.js');
if (!ctx.world.terrain) setupFlatTerrain();
// same order as main.js: airports before the city (surfaces, exclusions), landmarks after it
if (params.get('airports') !== '0') await tryInit('../src/world/airports/index.js');

// camera
const cam = ctx.camera;
const eye = [...view.eye];
if (view.agl) eye[1] += Math.max(ctx.world.heightAt(eye[0], eye[2]), 0);
if (view.agl) view.target[1] += Math.max(ctx.world.heightAt(view.target[0], view.target[2]), 0);
cam.position.set(...eye);
cam.lookAt(new THREE.Vector3(...view.target));
cam.updateMatrixWorld();

const t0 = performance.now();
const city = await import('../src/world/city/index.js');
const citySys = await city.init(ctx, { allowMock: true });
systems.push(citySys);
const initMs = performance.now() - t0;
if (params.get('landmarks') !== '0') await tryInit('../src/world/landmarks/index.js');

let controls = null;
if (!ctx.manual) {
  controls = new OrbitControls(cam, ctx.canvas);
  controls.target.set(...view.target);
  controls.update();
}

let hudAcc = 0;
startLoop(ctx, systems, {
  before(dt) {
    controls?.update();
  },
  after(dt) {
    hudAcc += dt;
    if (hudAcc < 0.5 && !ctx.manual) return;
    hudAcc = 0;
    const info = ctx.renderer.info.render;
    const s = ctx.city?.stats?.() ?? {};
    const f = s.frame ?? { calls: 0, triangles: 0 };
    hud.textContent =
      `view ${viewName}  t=${hour}h  quality ${ctx.settings.quality}  city init ${initMs.toFixed(0)} ms\n` +
      `frame: ${info.calls} calls, ${(info.triangles / 1e3).toFixed(0)}k tris — city ${f.calls} calls, ${(f.triangles / 1e3).toFixed(0)}k tris\n` +
      JSON.stringify({ buildings: s.buildings, roads: s.roads, lights: s.lights, trees: s.trees }, null, 1).replace(/[{}"]/g, '').replace(/\n\s*\n/g, '\n');
  },
});

// ---------------------------------------------------------------------------------------------
function setupFallbackEnv(h) {
  const { scene, renderer } = ctx;
  const night = h < 6 || h > 20 ? 1 : h > 19 ? h - 19 : h < 7 ? 7 - h : 0;
  const day = 1 - night;
  const sky = new THREE.Color(0x9ec5e8).lerp(new THREE.Color(0x0b1424), night);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky.clone().lerp(new THREE.Color(0xc9d6e2), 0.4 * day), 3000, 26000);
  // mimics the env system's strategy: exposure 1, very dark night ambient, moonlight key
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5b5040, 0.9 * day + 0.03 * night);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(day > 0 ? 0xfff1dd : 0x9fb4d8, 3.0 * day + 0.25 * night);
  // afternoon sun from the south-west
  const el = THREE.MathUtils.degToRad(day > 0 ? 38 : 50);
  const az = THREE.MathUtils.degToRad(235);
  sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(1000);
  scene.add(sun);
  renderer.toneMappingExposure = 1.0;
  // simple sky environment for glass reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(0x5d8fc9).multiplyScalar(day + 0.01) }, hor: { value: new THREE.Color(0xd8e6f2).multiplyScalar(day + 0.015) }, gnd: { value: new THREE.Color(0x4a4640).multiplyScalar(day + 0.01) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top, hor, gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  envScene.add(new THREE.Mesh(g, m));
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  ctx.env = { nightFactor: night, timeOfDay: h, sun, hemi, fallback: true };
}

function setupFlatTerrain() {
  const b = { minX: -24000, maxX: 24600, minZ: -37600, maxZ: 19000 };
  ctx.world.terrain = { getHeight: () => 0, isWater: () => false, getNormal: (x, z, o) => ((o.x = 0), (o.y = 1), (o.z = 0), o), bounds: b, flat: true };
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x6f7468, roughness: 1 }),
  );
  ground.position.set((b.minX + b.maxX) / 2, -0.05, (b.minZ + b.maxZ) / 2);
  ctx.scene.add(ground);
}
