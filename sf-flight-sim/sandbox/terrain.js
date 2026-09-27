// Terrain sandbox: terrain + simple sky/sun/fog/water + orbit camera with view presets.
//   /sandbox/terrain.html?view=gg|sfo|downtown|marin|tam|high|low|east|top|pacific
//   &q=low|medium|high  &shadow=1  &fly=120 (m/s forward, tests LOD streaming)  &wire=1  &sun=az,el
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { init as initTerrain } from '../src/world/terrain/index.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
const ctx = createContext();
if (params.has('q')) ctx.settings.quality = params.get('q');
const { renderer, scene, camera } = ctx;
renderer.shadowMap.enabled = params.get('shadow') === '1';

// ---- sky, fog, lights (stand-ins for the atmosphere system)
const skyColor = new THREE.Color(0xa9c8e6);
scene.background = skyColor;
scene.fog = new THREE.Fog(skyColor, 2000, 90000);
const [az, el] = (params.get('sun') || '235,28').split(',').map(Number);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - el), THREE.MathUtils.degToRad(az));
// setFromSphericalCoords: theta measured from +z; convert azimuth (0 = north = -z, 90 = east = +x)
sunDir.set(Math.sin(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)), Math.sin(THREE.MathUtils.degToRad(el)), -Math.cos(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.copy(sunDir).multiplyScalar(5000);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xc4dcf5, 0x6b604c, 0.9);
scene.add(hemi);
if (el < 0) {
  // night
  sun.intensity = 0.05;
  hemi.intensity = 0.06;
  skyColor.set(0x0b1422);
}
ctx.env = { sun, sunDirection: sunDir };

const water = new THREE.Mesh(
  new THREE.PlaneGeometry(400000, 400000).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x24506a, roughness: 0.18, metalness: 0.0, transparent: true, opacity: 0.86 }),
);
water.renderOrder = 1;
if (params.get('water') !== '0') scene.add(water);

// ---- views
const ll = (lat, lon, y = 0) => {
  const p = latLonToLocal(lat, lon);
  return new THREE.Vector3(p.x, y, p.z);
};
const VIEWS = {
  gg: { pos: ll(37.812, -122.535, 260), target: ll(37.8199, -122.4783, 60) }, // Golden Gate from the Pacific
  sfo: { pos: new THREE.Vector3(-1200, 420, 1800), target: new THREE.Vector3(-1607, 60, -18691) }, // skyline from over SFO
  downtown: { pos: ll(37.79, -122.36, 900), target: ll(37.7897, -122.405, 0) },
  marin: { pos: ll(37.80, -122.45, 1300), target: ll(37.835, -122.515, 100) }, // Marin Headlands
  tam: { pos: ll(37.84, -122.52, 1600), target: ll(37.9291, -122.578, 700) },
  high: { pos: ll(37.66, -122.40, 3000), target: ll(37.78, -122.44, 0) },
  low: { pos: ll(37.735, -122.445, 400), target: ll(37.765, -122.44, 150) }, // ~150 m AGL over the hills
  east: { pos: ll(37.78, -122.32, 900), target: ll(37.83, -122.2, 300) }, // Oakland / Berkeley hills
  top: { pos: ll(37.76, -122.44, 22000), target: ll(37.7601, -122.44, 0) },
  pacific: { pos: ll(37.73, -122.75, 600), target: ll(37.76, -122.45, 100) },
  space: { pos: ll(37.3, -122.2, 14000), target: ll(37.8, -122.45, 0) },
  runway: { pos: new THREE.Vector3(-300, 6, 400), target: new THREE.Vector3(-2500, 4, -800) },
  beach: { pos: ll(37.745, -122.535, 220), target: ll(37.765, -122.50, 10) }, // Ocean Beach / Sutro Baths
  headlands: { pos: ll(37.815, -122.49, 350), target: ll(37.8275, -122.4997, 150) },
  sutro: { pos: ll(37.745, -122.47, 520), target: ll(37.755, -122.4528, 260) },
};
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.499;
controls.zoomSpeed = 1.5;
controls.panSpeed = 1.2;
controls.screenSpacePanning = false;
function setView(name) {
  const v = VIEWS[name] || VIEWS.gg;
  camera.position.copy(v.pos);
  controls.target.copy(v.target);
  camera.lookAt(v.target);
  controls.update();
}
const viewsEl = document.getElementById('views');
for (const name of Object.keys(VIEWS)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => setView(name);
  viewsEl.appendChild(b);
}
setView(params.get('view') || 'gg');

// ---- terrain
const hud = document.getElementById('hud');
ctx.bus.on('loading:progress', (p) => (hud.textContent = `${p.label} ${Math.round((p.fraction ?? 0) * 100)}%`));
const t0 = performance.now();
const terrainSys = await initTerrain(ctx);
const loadMs = performance.now() - t0;
const T = ctx.world.terrain;
if (params.get('wire') === '1') T.mesh.material.wireframe = true;
if (params.get('lod') === '1') terrainSys.terrain.uniforms.uDebugLod.value = 1;
if (params.get('shadow') === '1') {
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = s.bottom = -3000;
  s.right = s.top = 3000;
  s.near = 10;
  s.far = 20000;
  T.mesh.castShadow = true;
}

// keep the camera above ground
const fly = Number(params.get('fly') || 0);
const fwd = new THREE.Vector3();
let frames = 0;
window.__sandbox = { ctx, terrain: T, setView, VIEWS, ready: false };
startLoop(ctx, [terrainSys], {
  before(dt) {
    if (fly) {
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize().multiplyScalar(fly * dt);
      camera.position.add(fwd);
      controls.target.add(fwd);
    }
    controls.update();
    const g = T.getHeight(camera.position.x, camera.position.z);
    if (camera.position.y < g + 3) camera.position.y = g + 3;
    water.position.set(camera.position.x, 0, camera.position.z);
    sun.target.position.copy(controls.target);
    sun.position.copy(controls.target).addScaledVector(sunDir, 8000);
  },
  after() {
    frames++;
    {
      const i = renderer.info.render;
      const p = camera.position;
      const agl = p.y - T.getHeight(p.x, p.z);
      hud.textContent =
        `draw calls ${i.calls}  triangles ${(i.triangles / 1e6).toFixed(2)}M\n` +
        `patches ${T.stats.instances}  by level [${T.stats.byLevel.join(' ')}]\n` +
        `cam ${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)}  AGL ${agl.toFixed(0)} m  water ${T.isWater(p.x, p.z)}\n` +
        `load ${loadMs.toFixed(0)} ms`;
      window.__sandbox.info = { calls: i.calls, triangles: i.triangles, patches: T.stats.instances, byLevel: [...T.stats.byLevel], loadMs };
    }
    if (frames > 4) window.__sandbox.ready = true;
  },
});
