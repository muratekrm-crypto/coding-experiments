// Airport sandbox: flat ground at the flatten height + water at 0 m, the airports system, a stand-in
// env (day / dusk / night) and camera presets.
//   /sandbox/airport.html?view=<preset>&t=day|dusk|night&manual=1&fov=55
//   presets: 28r-threshold (default) | overhead | approach-3nm | approach-1nm | papi | gates | tower | oak |
//            runway | tdz | rubber | numbers | 01r | pier | itb | signs | windsock | intersection
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import * as airports from '../src/world/airports/index.js';
import { FLATTEN_ZONES } from '../src/world/airports/flatten.js';
import { getRunway } from '../src/world/airports/runways.js';
import { getLayout } from '../src/world/airports/layout.js';

const params = new URLSearchParams(location.search);
const ctx = createContext();
window.__ctx = ctx;
const { scene, camera, renderer } = ctx;

// ---------------------------------------------------------------- stand-in environment
const TOD = {
  day: { night: 0, sunEl: 38, sunAz: 225, sun: 0xfff4e6, sunI: 3.0, sky: 0x9ec5e8, ground: 0x6d6250, hemiI: 1.1, bg: 0x9ec5e8, fog: 0xb9cfe0, density: 0.000045 },
  dusk: { night: 0.65, sunEl: 1.5, sunAz: 290, sun: 0xff9a55, sunI: 1.2, sky: 0x44557a, ground: 0x2b2522, hemiI: 0.45, bg: 0x2a3552, fog: 0x55556a, density: 0.00005 },
  night: { night: 1, sunEl: 35, sunAz: 140, sun: 0x9fb4ff, sunI: 0.1, sky: 0x1a2438, ground: 0x0a0a0c, hemiI: 0.12, bg: 0x04060c, fog: 0x0a0f18, density: 0.00005 },
};
const tod = TOD[params.get('t')] ?? TOD.day;
const sun = new THREE.DirectionalLight(tod.sun, tod.sunI);
const el = THREE.MathUtils.degToRad(tod.sunEl);
const az = THREE.MathUtils.degToRad(tod.sunAz);
sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(5000);
scene.add(sun);
scene.add(sun.target);
const hemi = new THREE.HemisphereLight(tod.sky, tod.ground, tod.hemiI);
scene.add(hemi);
scene.background = new THREE.Color(tod.bg);
scene.fog = new THREE.FogExp2(tod.fog, tod.density);
ctx.env = {
  nightFactor: tod.night,
  sun,
  hemi,
  sunDirection: sun.position.clone().normalize(),
  timeOfDay: params.get('t') ?? 'day',
};

// ---------------------------------------------------------------- ground + water
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(80000, 80000).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x1d3a4a, roughness: 0.35, metalness: 0.0 }),
);
water.position.set(6000, 0, -4000);
scene.add(water);
for (const z of FLATTEN_ZONES) {
  const shape = new THREE.Shape(z.polygon.map(([x, zz]) => new THREE.Vector2(x, -zz)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6f7a4a, roughness: 1 }));
  m.position.y = z.height;
  scene.add(m);
}

// ---------------------------------------------------------------- airports
const sys = await airports.init(ctx);

// ---------------------------------------------------------------- camera presets
camera.fov = Number(params.get('fov') ?? 55);
camera.near = 0.5;
const rw28r = getRunway('28R');
const sfo = getLayout('SFO');
const at = (rwy, s, h) => ({
  x: rwy.threshold.x + rwy.dir.x * s,
  y: rwy.elevation + h,
  z: rwy.threshold.z + rwy.dir.z * s,
});
function place(p, t) {
  camera.position.set(p.x, p.y, p.z);
  camera.lookAt(t.x, t.y, t.z);
}
const views = {
  '28r-threshold': () => place(at(rw28r, -140, 14), at(rw28r, 700, 0)),
  runway: () => place(at(rw28r, -60, 3.2), at(rw28r, 900, 0)),
  tdz: () => place(at(rw28r, 60, 22), at(rw28r, 420, 0)),
  pier: () => {
    const p = at(rw28r, -650, 40);
    const left = { x: rw28r.dir.z, z: -rw28r.dir.x };
    place({ x: p.x + left.x * 260, y: p.y, z: p.z + left.z * 260 }, at(rw28r, -500, 0));
  },
  signs: () => {
    const h = sfo.holds.find((q) => q.taxiway && q.sign.includes('28R')) ?? sfo.holds[0];
    const lx = h.dz;
    const lz = -h.dx;
    const p = { x: h.x - h.dx * 38 + lx * 4, y: sfo.elevation + 4.5, z: h.z - h.dz * 38 + lz * 4 };
    place(p, { x: h.x + lx * 10, y: sfo.elevation + 0.5, z: h.z + lz * 10 });
  },
  windsock: () => {
    const p = at(rw28r, 290, 0);
    const left = { x: rw28r.dir.z, z: -rw28r.dir.x };
    const ws = { x: p.x + left.x * 115, y: rw28r.elevation + 5, z: p.z + left.z * 115 };
    place({ x: ws.x - 14, y: ws.y + 2, z: ws.z + 9 }, ws);
  },
  rubber: () => place(at(rw28r, 150, 70), at(rw28r, 520, 0)),
  intersection: () => {
    camera.position.set(640, 260, 560);
    camera.lookAt(470, 4, 300);
  },
  numbers: () => place(at(rw28r, -40, 38), at(rw28r, 75, 0)),
  '01r': () => {
    const r = getRunway('1R');
    place({ x: r.threshold.x - r.dir.x * 60, y: r.elevation + 30, z: r.threshold.z - r.dir.z * 60 }, { x: r.threshold.x + r.dir.x * 150, y: 4, z: r.threshold.z + r.dir.z * 150 });
  },
  overhead: () => {
    camera.position.set(300, 4200, 1350);
    camera.lookAt(300, 0, 250);
  },
  'approach-3nm': () => {
    const d = 3 * 1852;
    place(at(rw28r, -d, 16.76 + d * Math.tan((3 * Math.PI) / 180)), at(rw28r, 350, 0));
  },
  'approach-1nm': () => {
    const d = 1852;
    place(at(rw28r, -d, 16.76 + d * Math.tan((3 * Math.PI) / 180)), at(rw28r, 350, 0));
  },
  papi: () => {
    const d = 700;
    camera.fov = 18;
    const p = rw28r.papi;
    place(at(rw28r, -d, 16.76 + d * Math.tan((3 * Math.PI) / 180)), { x: p.x, y: rw28r.elevation, z: p.z });
  },
  gates: () => {
    const s = sfo.stands.find((q) => q.ref === 'G5');
    camera.position.set(s.x + 160, 70, s.z - 170);
    camera.lookAt(s.x - 40, 4, s.z + 40);
  },
  itb: () => {
    camera.position.set(-640, 55, 760);
    camera.lookAt(-900, 22, 600);
  },
  tower: () => {
    const t = sfo.tower;
    camera.position.set(t.x + 3, sfo.elevation + t.cabBase + 1.7, t.z);
    camera.lookAt(500, 4, 300);
  },
  oak: () => {
    const r = getRunway('30', 'OAK');
    const d = 2 * 1852;
    place(at(r, -d, 16.76 + d * Math.tan((3 * Math.PI) / 180)), at(r, 400, 0));
  },
};
(views[params.get('view')] ?? views['28r-threshold'])();
camera.updateProjectionMatrix();

let controls = null;
if (!params.has('manual')) {
  controls = new OrbitControls(camera, renderer.domElement);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  controls.target.copy(camera.position).addScaledVector(dir, 200);
  controls.update();
}

const hud = document.getElementById('hud');
let acc = 0;
startLoop(ctx, [sys], {
  after(dt) {
    controls?.update();
    acc += dt;
    if (acc > 0.5) {
      acc = 0;
      const i = renderer.info.render;
      hud.textContent = `calls ${i.calls}  tris ${i.triangles}  night ${ctx.env.nightFactor}`;
    }
  },
});
window.__airportReady = true;
