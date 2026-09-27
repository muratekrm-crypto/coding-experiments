// Landmarks sandbox: flat water + a few stand-in hills, simple sky/sun lighting, camera presets.
//   ?view=gg | gg-under | gg-tower | gg-deck | gg-side | gg-far | gg-fort | gg-night | gg-dusk |
//         baybridge | baylights | sas | sas-night | downtown | downtown-night | alcatraz | sutro |
//         sutro-close | cranes | cranes-close | cityhall | coit | ferry | pfa | oracle | richmond |
//         sanmateo | dumbarton | overview
//   ?time=day|dusk|night  ?manual=1 (tests drive frames: await __frame(n))
//   ?pos=x,y,z&look=x,y,z (local metres) overrides the preset; ?fov=deg
// The HUD shows renderer calls/triangles and the landmarks' own frustum-culled stats.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';
import { init as initLandmarks } from '../src/world/landmarks/index.js';
import { goldenGateGeometry } from '../src/world/landmarks/goldenGate.js';

const params = new URLSearchParams(location.search);
const viewName = params.get('view') || 'gg';
const manual = params.has('manual');
let timeMode = params.get('time') || (viewName.includes('night') || viewName === 'baylights' ? 'night' : 'day');

const ctx = createContext({ container: document.body });
window.__ctx = ctx;
ctx.manual = manual;
const { scene, camera, renderer } = ctx;
camera.far = 120000;
camera.fov = Number(params.get('fov') || 55);
camera.updateProjectionMatrix();

const L = (lat, lon) => latLonToLocal(lat, lon, {});
// ------------------------------------------------------------------ camera presets
const gg = goldenGateGeometry(null);
const ggw = (s, y, t) => {
  const p = gg.frame.toWorld(s, y, t);
  return [p.x, p.y, p.z];
};
const ll = (lat, lon, y) => {
  const p = L(lat, lon);
  return [p.x, y, p.z];
};
const VIEWS = {
  gg: { pos: ll(37.8286, -122.4836, 110), look: ggw(-420, 105, 0) },
  'gg-night': { pos: ll(37.8286, -122.4836, 110), look: ggw(-420, 105, 0), time: 'night' },
  'gg-dusk': { pos: ll(37.8286, -122.4836, 110), look: ggw(-420, 105, 0), time: 'dusk' },
  'gg-under': { pos: ggw(-260, 34, 70), look: ggw(40, 62, -10) },
  'gg-tower': { pos: ggw(-560, 88, 52), look: ggw(-640, 150, 0) },
  'gg-deck': { pos: ggw(-420, 79, 4), look: ggw(-640, 140, 0) },
  'gg-side': { pos: ggw(0, 120, 1900), look: ggw(0, 110, 0) },
  'gg-far': { pos: ggw(-3500, 400, 6500), look: ggw(0, 100, 0) },
  'gg-fort': { pos: ggw(-1030, 18, 120), look: ggw(-1040, 50, 0) },
  baybridge: { pos: ll(37.8045, -122.3935, 170), look: ll(37.7975, -122.3790, 85) },
  baylights: { pos: ll(37.8025, -122.3930, 60), look: ll(37.7975, -122.3790, 85), time: 'night' },
  'sas-night': { pos: ll(37.8255, -122.3470, 140), look: ll(37.8150, -122.3590, 80), time: 'night' },
  'sutro-close': { pos: ll(37.7585, -122.4470, 380), look: ll(37.7552, -122.4528, 390) },
  'cranes-close': { pos: ll(37.7955, -122.3170, 90), look: ll(37.7978, -122.3100, 45) },
  sas: { pos: ll(37.8255, -122.3470, 140), look: ll(37.8150, -122.3590, 80) },
  downtown: { pos: ll(37.8020, -122.3870, 380), look: ll(37.7925, -122.4000, 140) },
  'downtown-night': { pos: ll(37.7930, -122.3895, 330), look: ll(37.7898, -122.3968, 290), time: 'night' },
  alcatraz: { pos: ll(37.8315, -122.4160, 130), look: ll(37.8267, -122.4230, 25) },
  sutro: { pos: ll(37.7630, -122.4420, 420), look: ll(37.7552, -122.4528, 380) },
  cranes: { pos: ll(37.8080, -122.3320, 180), look: ll(37.8000, -122.3150, 40) },
  cityhall: { pos: ll(37.7825, -122.4140, 170), look: ll(37.7793, -122.4193, 60) },
  coit: { pos: ll(37.8050, -122.4010, 180), look: ll(37.8024, -122.4058, 120) },
  ferry: { pos: ll(37.7985, -122.3895, 90), look: ll(37.7955, -122.3937, 40) },
  pfa: { pos: ll(37.8055, -122.4470, 70), look: ll(37.8029, -122.4484, 25) },
  oracle: { pos: ll(37.7810, -122.3850, 160), look: ll(37.7782, -122.3895, 10) },
  richmond: { pos: ll(37.9200, -122.4500, 300), look: ll(37.9350, -122.4400, 40) },
  sanmateo: { pos: ll(37.5600, -122.2500, 350), look: ll(37.5850, -122.2400, 30) },
  dumbarton: { pos: ll(37.4950, -122.1100, 250), look: ll(37.5060, -122.1180, 20) },
  overview: { pos: ll(37.7400, -122.5400, 2200), look: ll(37.8100, -122.4200, 0) },
};
const view = VIEWS[viewName] || VIEWS.gg;
if (view.time && !params.get('time')) timeMode = view.time;

// ------------------------------------------------------------------ stand-in terrain
const HILLS = [
  // lat, lon, height, sigma (m)
  [37.8350, -122.4850, 140, 380], // Marin headlands (north of the GG)
  [37.8400, -122.4990, 240, 600],
  [37.8284, -122.4836, 95, 140], // Battery Spencer knoll
  [37.8240, -122.4780, 25, 60], // north tower rocks / Lime Point
  [37.8045, -122.4750, 55, 330], // Presidio bluff (GG south approach)
  [37.7990, -122.4600, 60, 700],
  [37.8267, -122.4230, 38, 110], // Alcatraz
  [37.8095, -122.3645, 100, 330], // Yerba Buena Island
  [37.8016, -122.4058, 84, 260], // Telegraph Hill
  [37.7582, -122.4545, 265, 520], // Mount Sutro
  [37.7544, -122.4477, 270, 420], // Twin Peaks
  [37.7382, -122.4545, 282, 420], // Mount Davidson
  [37.7770, -122.4180, 18, 900], // Civic Center / SoMa (low)
  [37.7900, -122.4000, 12, 700], // downtown
  [37.7800, -122.3930, 4, 500], // Mission Bay
  [37.8030, -122.2900, 5, 1600], // Oakland flats
  [37.8070, -122.3150, 4, 700], // port terminals
  [37.9380, -122.4850, 40, 900], // San Quentin
  [37.9300, -122.3900, 30, 900], // Point Molate / Richmond
  [37.5700, -122.2800, 6, 1400], // San Mateo shore
  [37.6200, -122.1400, 5, 1800], // Hayward shore
  [37.5000, -122.1350, 4, 1400], // Dumbarton west
  [37.5170, -122.1000, 4, 1400], // Dumbarton east
].map(([lat, lon, h, s]) => ({ ...L(lat, lon), h, s }));

function hillSum(x, z) {
  let h = 0;
  for (const p of HILLS) {
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (d2 > 9 * p.s * p.s) continue;
    h = Math.max(h, p.h * Math.exp(-d2 / (2 * p.s * p.s)));
  }
  return h;
}
const terrainHeight = (x, z) => {
  const H = hillSum(x, z);
  return H > 1 ? H : -12 + 13 * H;
};
ctx.world.terrain = {
  getHeight: terrainHeight,
  isWater: (x, z) => terrainHeight(x, z) < 0.5,
  bounds: { minX: -30000, maxX: 30000, minZ: -40000, maxZ: 20000 },
};

// ------------------------------------------------------------------ lighting / sky
const TIMES = {
  day: { sky: 0x9ec5e8, horizon: 0xdfe9f2, sunEl: 38, sunAz: 235, sun: 3.2, hemi: 0.9, fog: 0xb7cde0, night: 0, exposure: 1.0 },
  dusk: { sky: 0x4a5f86, horizon: 0xf0a060, sunEl: 3, sunAz: 265, sun: 1.6, hemi: 0.35, fog: 0x8f8a95, night: 0.55, exposure: 1.1 },
  night: { sky: 0x050a16, horizon: 0x1a2438, sunEl: 35, sunAz: 140, sun: 0.12, hemi: 0.06, fog: 0x0c1220, night: 1, exposure: 1.25 },
};
const T = TIMES[timeMode] || TIMES.day;
renderer.toneMappingExposure = T.exposure;
scene.background = new THREE.Color(T.sky);
scene.fog = new THREE.Fog(T.fog, 3000, 70000);

const sun = new THREE.DirectionalLight(timeMode === 'night' ? 0x9fb3d9 : 0xfff1dc, T.sun);
const el = THREE.MathUtils.degToRad(T.sunEl);
const az = THREE.MathUtils.degToRad(T.sunAz);
const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
sun.position.copy(sunDir).multiplyScalar(1000);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(T.sky, 0x4a4238, T.hemi);
scene.add(hemi);
ctx.env = { nightFactor: T.night, sun, sunDirection: sunDir, hemi, visibilityAt: () => (timeMode === 'night' ? 40000 : 45000) };

// environment map from a gradient sky dome (PMREM)
{
  const envScene = new THREE.Scene();
  const g = new THREE.SphereGeometry(100, 32, 16);
  const cols = [];
  const top = new THREE.Color(T.sky);
  const hor = new THREE.Color(T.horizon);
  const ground = new THREE.Color(timeMode === 'night' ? 0x05070a : 0x3e4a52);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 100;
    const c = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(ground, Math.min(1, -y * 4));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  envScene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  if (timeMode !== 'night') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7, 6) }));
    s.position.copy(sunDir).multiplyScalar(90);
    envScene.add(s);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = timeMode === 'night' ? 0.25 : 1.0;
}

// water
{
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(160000, 160000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: timeMode === 'night' ? 0x0a1620 : 0x24495c, roughness: 0.18, metalness: 0.0 }),
  );
  water.position.y = 0;
  water.name = 'water';
  scene.add(water);
}
// hills (one grid mesh per hill, only where above water)
{
  const mat = new THREE.MeshStandardMaterial({ color: timeMode === 'night' ? 0x1b1f1a : 0x7b8a5a, roughness: 0.95, flatShading: false });
  for (const h of HILLS) {
    const R = h.s * 3;
    const n = 48;
    const g = new THREE.PlaneGeometry(2 * R, 2 * R, n, n).rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + h.x;
      const z = pos.getZ(i) + h.z;
      pos.setY(i, Math.max(-3, terrainHeight(x, z)));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.position.set(h.x, 0, h.z);
    scene.add(m);
  }
}

const pos = params.get('pos')?.split(',').map(Number) || view.pos;
const look = params.get('look')?.split(',').map(Number) || view.look;
camera.position.set(pos[0], pos[1], pos[2]);
camera.lookAt(look[0], look[1], look[2]);

// ------------------------------------------------------------------ landmarks + loop
const hud = document.getElementById('hud');
const landmarks = await initLandmarks(ctx);
window.__landmarks = { ctx, system: landmarks };

let controls = null;
if (!manual) {
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(look[0], look[1], look[2]);
  controls.update();
}
let acc = 0;
let frames = 0;
startLoop(ctx, [landmarks], {
  before: () => controls?.update(),
  after: (dt) => {
    acc += dt;
    frames++;
    if (acc > 0.5 || manual) {
      const i = renderer.info.render;
      hud.textContent = `${viewName} (${timeMode})  calls ${i.calls}  tris ${i.triangles}  fps ${(frames / Math.max(acc, 1e-3)).toFixed(0)}\n${JSON.stringify(ctx.landmarks.stats(camera))}`;
      acc = 0;
      frames = 0;
    }
  },
});
