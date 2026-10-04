// Dev/test page for the car models: physically based sky + sun + PMREM env, asphalt ground, view presets.
//   dev/cars.html?car=<id>&view=front34|side|rear34|top|closeup-eyes|closeup-wheel|front|rear&q=high
//   dev/cars.html?lineup=all            (all roster cars)
//   window.__show(id, view)  window.__lineup(ids)  window.__ready
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { ROSTER, BY_ID } from '../data/roster.js';
import { createCarModel, carModelStats } from '../cars/CarModel.js';

const params = new URLSearchParams(location.search);
const W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(params.get("exp") || 0.5);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, W / H, 0.05, 8000);

// ---- sky + sun
const sky = new Sky();
sky.scale.setScalar(6000);
const su = sky.material.uniforms;
su.turbidity.value = 2.2; su.rayleigh.value = 1.1; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;
if (su.cloudCoverage) { su.cloudCoverage.value = 0.25; su.cloudDensity.value = 0.35; }
const elev = Number(params.get('elev') || 38), azim = Number(params.get('azim') || 145);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(azim));
su.sunPosition.value.copy(sunDir);
scene.add(sky);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const sky2 = new Sky(); sky2.scale.setScalar(1000);
for (const k in su) if (sky2.material.uniforms[k]) sky2.material.uniforms[k].value = su[k].value;
if (sky2.material.uniforms.showSunDisc) sky2.material.uniforms.showSunDisc.value = 0;
envScene.add(sky2);
// a darker ground hemisphere in the env so reflections show a horizon line (like a real track)
const gEnv = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshBasicMaterial({ color: 0x3a3936 }));
gEnv.rotation.x = -Math.PI / 2; gEnv.position.y = -2; envScene.add(gEnv);
// a few grandstand-ish blocks / light poles in the env for richer reflections
const blk = new THREE.MeshBasicMaterial({ color: 0x8a8d92 });
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2, r = 220 + (i % 3) * 30;
  const b = new THREE.Mesh(new THREE.BoxGeometry(80, 25 + (i % 4) * 8, 20), i % 2 ? blk : new THREE.MeshBasicMaterial({ color: 0x5b5f66 }));
  b.position.set(Math.cos(a) * r, 8, Math.sin(a) * r); b.lookAt(0, 8, 0); envScene.add(b);
}
const envRT = pmrem.fromScene(envScene, 0.02, 0.1, 3000);
scene.environment = envRT.texture;
scene.environmentIntensity = Number(params.get("envi") || 1.0);

const sun = new THREE.DirectionalLight(0xfff3e2, Number(params.get("sun") || 3.2));
sun.position.copy(sunDir).multiplyScalar(40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 100;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

// ---- asphalt ground (procedural)
function asphaltTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 512, 512);
  const id = g.getImageData(0, 0, 512, 512), d = id.data;
  let s = 1234567;
  const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * 50 + (r() < 0.04 ? 40 : 0) - (r() < 0.05 ? 25 : 0);
    d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, 78 + n));
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.92, metalness: 0, color: 0x9a9a9a }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);
// painted lines for scale
for (const x of [-3.2, 3.2]) {
  const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 60), new THREE.MeshStandardMaterial({ color: 0xdedcd0, roughness: 0.7 }));
  l.rotation.x = -Math.PI / 2; l.position.set(x, 0.002, 0); l.receiveShadow = true; scene.add(l);
}

// ---- cars
const cars = [];
const quality = params.get('q') || 'high';
function clearCars() { for (const c of cars) { scene.remove(c.model.object3d); c.model.dispose(); } cars.length = 0; }
function addCar(id, x, z, yaw, q = quality) {
  const racer = BY_ID[id] || ROSTER.find((r) => r.id === id) || ROSTER[0];
  const t0 = performance.now();
  const model = createCarModel(racer, { quality: q, envMap: envRT.texture, debugTiming: true });
  const ms = performance.now() - t0;
  model.object3d.position.set(x, 0, z); model.object3d.rotation.y = yaw;
  scene.add(model.object3d);
  const st = staticState(params);
  model.update(st, 0.016);
  if (params.get('clay')) {
    const body = model.object3d.getObjectByName('body');
    const grey = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); grey.needsUpdate = true; grey.colorSpace = THREE.SRGBColorSpace;
    body.material[0].map = grey;
  }
  if (params.get('lod')) model.setLOD(Number(params.get('lod')));
  model.object3d.userData.model = model;
  cars.push({ id, model, ms });
  return model;
}
function staticState(p) {
  const steer = Number(p.get('steer') || 0);
  return {
    wheels: [0, 1, 2, 3].map((i) => ({ steer: i < 2 ? steer : 0, spin: Number(p.get('spin') || 0.4), compression: 0 })),
    brake: Number(p.get('brake') || 0), throttle: Number(p.get('throttle') || 0), speed: Number(p.get('speed') || 0), rpm: 3000,
    damage: { front: Number(p.get('dmg') || 0), rear: 0, left: Number(p.get('dmg') || 0), right: 0 }, time: 1.0,
    look: p.get('look') !== null ? Number(p.get('look')) : undefined, blink: p.get('blink') !== null ? Number(p.get('blink')) : undefined,
    mouth: p.get('mouth') !== null ? Number(p.get('mouth')) : undefined,
  };
}

const VIEWS = {
  front34: { pos: [4.6, 1.55, 5.6], at: [0, 0.6, 0.15], fov: 32 },
  front34r: { pos: [-4.6, 1.55, 5.6], at: [0, 0.6, 0.15], fov: 32 },
  side: { pos: [8.4, 0.95, 0.05], at: [0, 0.62, 0.05], fov: 34 },
  sideR: { pos: [-8.4, 0.95, 0.05], at: [0, 0.62, 0.05], fov: 34 },
  rear34: { pos: [-4.8, 1.7, -5.6], at: [0, 0.65, -0.2], fov: 32 },
  rear: { pos: [0, 1.4, -7.2], at: [0, 0.7, 0], fov: 30 },
  front: { pos: [0, 1.2, 7.4], at: [0, 0.65, 0], fov: 30 },
  top: { pos: [0.02, 10.5, 1.2], at: [0, 0.5, 0], fov: 34 },
  'closeup-eyes': { pos: [0.55, 1.75, 3.1], at: [0, 1.05, 0.3], fov: 32 },
  'closeup-wheel': { pos: [2.55, 0.62, 2.6], at: [0.9, 0.36, 1.35], fov: 32 },
  'closeup-face': { pos: [1.4, 0.9, 4.6], at: [0, 0.55, 1.6], fov: 34 },
  'closeup-archR': { pos: [-2.6, 0.7, 2.4], at: [-0.9, 0.4, 1.5], fov: 34 },
  'hero': { pos: [5.2, 1.25, 4.9], at: [0, 0.55, 0.0], fov: 30 },
  'heroR': { pos: [-5.0, 1.3, 5.2], at: [0, 0.55, 0.1], fov: 30 },
};
function setView(v) {
  const V = VIEWS[v] || VIEWS.front34;
  camera.fov = V.fov; camera.updateProjectionMatrix();
  camera.position.set(...V.pos); camera.lookAt(new THREE.Vector3(...V.at));
}
function render() { renderer.render(scene, camera); }

window.__info = () => { renderer.info.reset(); renderer.info.autoReset = false; render(); const r = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, textures: renderer.info.memory.textures }; renderer.info.autoReset = true; return r; };
window.__show = (id, view = 'front34') => {
  clearCars(); addCar(id, 0, 0, 0); setView(view);
  sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.updateProjectionMatrix();
  render();
  return { id, ms: Math.round(cars[0].ms), stats: carModelStats(cars[0].model) };
};
window.__lineup = (ids = ROSTER.map((r) => r.id), q = 'medium') => {
  clearCars();
  const n = ids.length, cols = Number(params.get('cols') || 9), rows = Math.ceil(n / cols);
  const dx = Number(params.get('dx') || 2.75), dz = Number(params.get('dz') || 6.4), yaw = Number(params.get('yaw') || 0.42);
  ids.forEach((id, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    addCar(id, (c - (cols - 1) / 2) * dx + r * 0.9, (r - (rows - 1) / 2) * dz, yaw, q);
  });
  const ext = Math.max(cols * dx, rows * dz) * 0.62;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.far = 200; sc.updateProjectionMatrix();
  sun.shadow.mapSize.set(4096, 4096);
  camera.fov = Number(params.get('fov') || 26); camera.updateProjectionMatrix();
  const d = Number(params.get('dist') || 40);
  camera.position.set(d * 0.32, d * 0.55, d * 0.86); camera.lookAt(0.5, 0, 0.6);
  render();
  return { n, ms: cars.map((c) => Math.round(c.ms)) };
};
window.__cars = cars;
window.__getCars = () => cars;
window.__api = { createCarModel, ROSTER, scene, renderer, render: () => renderer.render(scene, camera), camera, setView };
// boot from URL
let info;
if (params.get('lineup')) {
  const l = params.get('lineup');
  info = window.__lineup(l === 'all' ? ROSTER.map((r) => r.id) : l.split(','), params.get('q') || 'medium');
} else {
  info = window.__show(params.get('car') || 'lightning-mcqueen', params.get('view') || 'front34');
}
console.log(JSON.stringify(info));
window.__ready = true;
