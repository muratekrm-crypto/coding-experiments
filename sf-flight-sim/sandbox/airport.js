// Airport sandbox: flat ground at the flatten height inside the airfield polygons, water elsewhere,
// the airports system, a minimal sun/sky and camera presets.
//   ?view=28r-threshold | overhead | approach | papi | tower | gates | designator | oak | piers
//   ?t=night | dusk      ?fog=0.3
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { WORLD_BOUNDS } from '../src/core/geo.js';
import { FLATTEN_ZONES, pointInZone } from '../src/world/airports/flatten.js';
import { getRunway } from '../src/world/airports/runways.js';
import { AIRPORT_DATA } from '../src/world/airports/airport-data.js';
import * as airports from '../src/world/airports/index.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'overhead';
const tod = params.get('t') || 'day';
const night = tod === 'night' ? 1 : tod === 'dusk' ? 0.65 : 0;

const ctx = createContext({ canvas: undefined });
window.__sandbox = { ctx };
const { scene, camera, renderer } = ctx;

// --- minimal env -----------------------------------------------------------------------------------
const skyDay = new THREE.Color(0x9ec5e8);
const skyNight = new THREE.Color(0x0a1020);
scene.background = skyDay.clone().lerp(skyNight, night);
const fogAmt = Number(params.get('fog') ?? 0.15);
scene.fog = new THREE.FogExp2(scene.background.clone(), 0.00002 + fogAmt * 0.00012);
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a5040, THREE.MathUtils.lerp(1.1, 0.05, night));
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dd, THREE.MathUtils.lerp(2.6, 0.02, night));
const sunDirection = new THREE.Vector3(-0.45, 0.65, 0.35).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -400;
sun.shadow.camera.right = sun.shadow.camera.top = 400;
sun.shadow.camera.far = 3000;
scene.add(sun, sun.target);
ctx.env = { sun, sunDirection, nightFactor: night };

// --- fake terrain: land inside flatten zones, water outside ----------------------------------------
const land = new THREE.Group();
for (const z of FLATTEN_ZONES) {
  const shape = new THREE.Shape(z.polygon.map(([x, zz]) => new THREE.Vector2(x, zz)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(Math.PI / 2); // (x, y=z) → (x, 0, z) ; normal flips to -Y …
  g.scale(1, 1, 1);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6f7a4a, roughness: 1, side: THREE.DoubleSide }));
  m.position.y = z.height;
  m.receiveShadow = true;
  land.add(m);
}
scene.add(land);
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD_BOUNDS.width * 1.5, WORLD_BOUNDS.depth * 1.5).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x2c4a5a, roughness: 0.35, metalness: 0.1 }),
);
scene.add(water);
ctx.world.terrain = {
  getHeight: (x, z) => {
    for (const zone of FLATTEN_ZONES) if (pointInZone(zone, x, z)) return zone.height;
    return -3;
  },
  isWater: (x, z) => !FLATTEN_ZONES.some((zone) => pointInZone(zone, x, z)),
  bounds: WORLD_BOUNDS,
};

// --- airports ------------------------------------------------------------------------------------
const t0 = performance.now();
const sys = await airports.init(ctx);
const initMs = performance.now() - t0;
window.__sandbox.sys = sys;

// --- camera presets ------------------------------------------------------------------------------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
const r28R = getRunway('28R');
const P = (rw, along, lateral, y) => {
  const right = { x: -rw.dir.z, z: rw.dir.x };
  return new THREE.Vector3(rw.threshold.x + rw.dir.x * along + right.x * lateral, y, rw.threshold.z + rw.dir.z * along + right.z * lateral);
};
function preset(name) {
  camera.near = 0.5;
  camera.far = 120000;
  const deg = Math.PI / 180;
  switch (name) {
    case '28r-threshold': {
      camera.position.copy(P(r28R, -60, 0, 4 + 5));
      controls.target.copy(P(r28R, 400, 0, 4));
      break;
    }
    case 'cockpit': {
      camera.position.copy(P(r28R, -80, 0, 4 + 3.2));
      controls.target.copy(P(r28R, 1500, 0, 4));
      break;
    }
    case 'designator': {
      camera.position.copy(P(r28R, 40, 0, 4 + 140));
      controls.target.copy(P(r28R, 75, 0, 4));
      break;
    }
    case 'approach': {
      const d = 3 * 1852;
      camera.position.copy(P(r28R, -d, 0, 4 + 17 + d * Math.tan(3 * deg)));
      controls.target.copy(P(r28R, 300, 0, 4));
      camera.fov = 40;
      break;
    }
    case 'papi': {
      // ?gs=<deg>: eye elevation angle seen from the PAPI bar (3 = on slope → 2 white / 2 red)
      const gs = Number(params.get('gs') ?? 3);
      const d = 1852;
      const papi = new THREE.Vector3(r28R.papi.x, 4.9, r28R.papi.z);
      const from = P(r28R, -d, 0, 0);
      const h = Math.hypot(from.x - papi.x, from.z - papi.z);
      camera.position.set(from.x, 4.9 + h * Math.tan(gs * deg), from.z);
      controls.target.copy(P(r28R, 250, -45, 4));
      camera.fov = Number(params.get('fov') ?? 6);
      break;
    }
    case 'hold': {
      // the holding position marking nearest to 28R's touchdown zone
      const want = P(r28R, 700, 0, 0);
      const h = AIRPORT_DATA.SFO.holds.slice().sort((a, b) => Math.hypot(a.x - want.x, a.z - want.z) - Math.hypot(b.x - want.x, b.z - want.z))[0];
      camera.position.set(h.x - h.dx * 25, 22, h.z - h.dz * 25);
      controls.target.set(h.x + h.dx * 10, 4, h.z + h.dz * 10);
      break;
    }
    case 'sock': {
      const k = sys.structures.sockSites[0];
      camera.position.set(k.x + 9, k.y + 7, k.z + 12);
      controls.target.set(k.x, k.y + 5, k.z);
      break;
    }
    case 'plane': {
      const g = AIRPORT_DATA.SFO.gates.filter((q) => q.occupied && q.type === 'narrow')[3];
      const r = (g.heading * Math.PI) / 180;
      camera.position.set(g.x - Math.sin(r) * 45 + Math.cos(r) * 30, 14, g.z + Math.cos(r) * 45 + Math.sin(r) * 30);
      controls.target.set(g.x, 4, g.z);
      break;
    }
    case 'tower-close': {
      const t = sys.structures.towerTop;
      camera.position.set(t[0] + 45, 52, t[2] + 70);
      controls.target.set(t[0], 45, t[2]);
      break;
    }
    case 'oblique': {
      camera.position.set(2600, 1100, 2600);
      controls.target.set(200, 0, 300);
      break;
    }
    case 'rabbit': {
      camera.position.copy(P(r28R, -1300, 0, 4 + 17 + 1300 * Math.tan(3 * deg)));
      controls.target.copy(P(r28R, 0, 0, 4));
      camera.fov = 35;
      break;
    }
    case 'signs': {
      const want = P(r28R, 700, 0, 0);
      const h = AIRPORT_DATA.SFO.holds.slice().sort((a, b) => Math.hypot(a.x - want.x, a.z - want.z) - Math.hypot(b.x - want.x, b.z - want.z))[0];
      const L = { x: h.dz, z: -h.dx };
      camera.position.set(h.x - h.dx * 30 + L.x * 4, 7, h.z - h.dz * 30 + L.z * 4);
      controls.target.set(h.x + L.x * 20, 4.5, h.z + L.z * 20);
      break;
    }
    case 'drs': {
      camera.position.copy(P(r28R, 900, 5, 7));
      controls.target.copy(P(r28R, 1400, 55, 4));
      break;
    }
    case 'piers': {
      camera.position.copy(P(r28R, -1200, 260, 60));
      controls.target.copy(P(r28R, -300, 0, 4));
      break;
    }
    case 'tower': {
      const t = sys.structures.towerTop;
      camera.position.set(t[0] + 160, 45, t[2] + 140);
      controls.target.set(t[0], 35, t[2]);
      break;
    }
    case 'gates': {
      camera.position.set(-300, 180, 900);
      controls.target.set(-650, 4, 600);
      break;
    }
    case 'oak': {
      const r = getRunway('30', 'OAK');
      camera.position.copy(P(r, -900, 200, 250));
      controls.target.copy(P(r, 800, 0, 3));
      break;
    }
    case 'overhead':
    default:
      camera.position.set(250, 2900, 1300);
      controls.target.set(250, 0, 300);
      break;
  }
  camera.updateProjectionMatrix();
  controls.update();
}
preset(view);

const info = document.getElementById('info');
let frames = 0;
startLoop(ctx, [sys, { update: () => controls.update() }], {
  after: () => {
    frames++;
    const ri = renderer.info.render;
    if (frames > 2) window.__sandbox.stats = { calls: ri.calls, triangles: ri.triangles, points: ri.points, initMs, lights: sys.lights.count };
    if (frames % 10 === 3) {
      info.textContent = `view=${view} t=${tod}\ninit ${initMs.toFixed(0)} ms  lights ${sys.lights.count}  planes ${sys.structures.planeCount}\ncalls ${ri.calls}  tris ${ri.triangles}  points ${ri.points}`;
    }
    if (frames > 3) window.__ready = true;
  },
});
