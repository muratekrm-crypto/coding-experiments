// Ambient sandbox: flat water, a mock SFO airfield with the real runway ends, mock bridge decks, and the
// full ambient system on top. Presets: ?view=final | final-close | ferry | bridge-night | overview |
// ship | departure | gulls | chase-arr | chase-dep | heli   (+ &time=<hour> &traffic=0 &t=<seconds>)
// Manual mode (?manual=1): frames are driven by tools/shot.mjs via window.__frame(n).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createContext, startLoop } from '../src/core/context.js';
import { applyDepthBias } from '../src/core/depth.js';
import { latLonToLocal } from '../src/core/geo.js';
import { createAmbient, nightFromHour } from '../src/ambient/index.js';
import { resolveRunways, runwayFrame } from '../src/ambient/airfields.js';
import { fallbackBridgePaths } from '../src/ambient/roads.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') ?? 'overview';
const defaultHour = { 'bridge-night': 21, 'final-night': 20.6, dusk: 19.5 }[view] ?? 15.5;
const hour = params.has('time') ? Number(params.get('time')) : defaultHour;

const ctx = createContext();
window.__ctx = ctx;
const { scene, camera, renderer } = ctx;
ctx.settings.timeOfDay = hour; // direct assignment: don't persist sandbox settings
ctx.settings.traffic = params.get('traffic') !== '0';
ctx.settings.quality = params.get('quality') ?? 'high';

// --- mock env ------------------------------------------------------------------------------------------
const night = nightFromHour(hour);
ctx.env = { nightFactor: night, timeOfDay: hour };
const day = new THREE.Color(0xa9cbe6);
const dark = new THREE.Color(0x0b1322);
const sky = day.clone().lerp(dark, night);
scene.background = sky;
scene.fog = new THREE.Fog(sky.clone().lerp(new THREE.Color(0xc9d6e0), 0.3 * (1 - night)), 3000, 42000);
const sun = new THREE.DirectionalLight(0xfff1dd, 2.6 * (1 - night) + 0.08);
sun.position.set(-0.45, 0.62 - 0.5 * night, 0.55).multiplyScalar(1000);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x3a4a3a, 1.1 * (1 - night) + 0.12));
renderer.toneMappingExposure = 1.0;

// --- mock world ----------------------------------------------------------------------------------------
const runways = resolveRunways(null);
const sfo = [...runways.values()].filter((r) => r.airport === 'SFO');
const AIRFIELD = { minX: -1900, maxX: 2300, minZ: -1200, maxZ: 2000 };
const inAirfield = (x, z) => x > AIRFIELD.minX && x < AIRFIELD.maxX && z > AIRFIELD.minZ && z < AIRFIELD.maxZ;
const oak = runways.get('OAK 30');
const inOak = (x, z) => {
  const f = runwayFrame(oak, x, z, {});
  return f.along > -600 && f.along < oak.lda + 600 && Math.abs(f.cross) < 500;
};
ctx.world.terrain = {
  getHeight: (x, z) => (inAirfield(x, z) || inOak(x, z) ? 3.9 : -8),
  isWater: (x, z) => !(inAirfield(x, z) || inOak(x, z)),
  bounds: { minX: -30000, maxX: 30000, minZ: -30000, maxZ: 30000 },
};
ctx.world.addSurface({ name: 'mock-airfield', sample: (x, z) => (inAirfield(x, z) || inOak(x, z) ? { height: 4, type: 'runway', friction: 0.8 } : null) });

const water = new THREE.Mesh(
  new THREE.PlaneGeometry(140000, 140000, 140, 140).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2a5068).lerp(new THREE.Color(0x0a1520), night), roughness: 0.75, metalness: 0.0 }),
);
scene.add(water);
const grass = new THREE.MeshStandardMaterial({ color: 0x6f7d5a, roughness: 0.95 });
const field = new THREE.Mesh(new THREE.BoxGeometry(AIRFIELD.maxX - AIRFIELD.minX, 4, AIRFIELD.maxZ - AIRFIELD.minZ), grass);
field.position.set((AIRFIELD.minX + AIRFIELD.maxX) / 2, 1.95, (AIRFIELD.minZ + AIRFIELD.maxZ) / 2);
scene.add(field);
const asphalt = applyDepthBias(new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.9 }), 0.0004);
const addRunway = (r, extraBack = 0) => {
  const len = r.length + extraBack;
  const g = new THREE.PlaneGeometry(r.width, len).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, asphalt);
  const cx = r.sx + (r.ux * r.length) / 2;
  const cz = r.sz + (r.uz * r.length) / 2;
  m.position.set(cx, 4.0, cz);
  m.rotation.y = -r.heading * (Math.PI / 180);
  scene.add(m);
  // centreline dashes (white), merged into one mesh per runway
  const pos = [];
  for (let s = 120; s < r.length - 60; s += 60) {
    const cx = r.sx + r.ux * s;
    const cz = r.sz + r.uz * s;
    const ax = r.ux * 15;
    const az = r.uz * 15;
    const bx = r.nx * 0.45;
    const bz = r.nz * 0.45;
    pos.push(cx - ax - bx, 4.01, cz - az - bz, cx - ax + bx, 4.01, cz - az + bz, cx + ax + bx, 4.01, cz + az + bz);
    pos.push(cx - ax - bx, 4.01, cz - az - bz, cx + ax + bx, 4.01, cz + az + bz, cx + ax - bx, 4.01, cz + az - bz);
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scene.add(new THREE.Mesh(g2, dashMat));
};
const dashMat = applyDepthBias(new THREE.MeshBasicMaterial({ color: 0xdedede, side: THREE.DoubleSide }), 0.0008);
for (const r of sfo) addRunway(r);
const oakField = new THREE.Mesh(new THREE.BoxGeometry(1000, 4, oak.length + 1200), grass);
oakField.position.set(oak.sx + (oak.ux * oak.length) / 2, 1.95, oak.sz + (oak.uz * oak.length) / 2);
oakField.rotation.y = -oak.heading * (Math.PI / 180);
scene.add(oakField);
addRunway(oak);

// mock bridge decks (the landmarks system provides the real ones in the app)
const bridges = fallbackBridgePaths();
const deckMat = new THREE.MeshStandardMaterial({ color: 0x4d4f52, roughness: 0.85, side: THREE.DoubleSide });
const ggMat = new THREE.MeshStandardMaterial({ color: 0xb4432a, roughness: 0.6, side: THREE.DoubleSide });
for (const [key, b] of Object.entries(bridges)) {
  for (const lane of b.lanes) {
    const w = (b.lanesPerDirection ?? 3) * 3.6 + 1.5;
    const pos = [];
    for (let i = 0; i < lane.length - 1; i++) {
      const p = lane[i];
      const q = lane[i + 1];
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const l = Math.hypot(dx, dz);
      const nx = (-dz / l) * (w / 2);
      const nz = (dx / l) * (w / 2);
      const y0 = p.y - 0.1;
      const y1 = q.y - 0.1;
      pos.push(p.x - nx, y0, p.z - nz, q.x - nx, y1, q.z - nz, q.x + nx, y1, q.z + nz, p.x - nx, y0, p.z - nz, q.x + nx, y1, q.z + nz, p.x + nx, y0, p.z + nz);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, deckMat));
    if (key === 'goldenGate') scene.add(new THREE.Mesh(g.clone().translate(0, -3, 0), ggMat));
  }
}
for (const [lat, lon] of [[37.8108, -122.4775], [37.8255, -122.4791]]) {
  const p = latLonToLocal(lat, lon);
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(10, 227, 10), ggMat);
    t.position.set(p.x + s * 14, 113, p.z);
    scene.add(t);
  }
}

// --- ambient ------------------------------------------------------------------------------------------
const amb = createAmbient(ctx, { seed: Number(params.get('seed') ?? 1), fallbackBridges: true });
const api = amb.api;
const flights = api.debug.flights;
const boats = api.debug.boats;

// --- view presets -----------------------------------------------------------------------------------------
const ll = (lat, lon) => latLonToLocal(lat, lon);
const r28L = runways.get('SFO 28L');
const r28R = runways.get('SFO 28R');
const r1R = runways.get('SFO 1R');
const fr = {};

/** Finds the first time T ≥ t0 where pred(flight) holds for some active flight. */
function findFlight(pred, t0 = 0, t1 = 1500, step = 1) {
  for (let T = t0; T < t1; T += step) {
    flights.update(T, null, hour);
    for (let i = 0; i < flights.count; i++) if (pred(flights.flights[i])) return { T, f: { ...flights.flights[i] } };
  }
  return null;
}
function findBoat(pred, t0 = 0, t1 = 4000, step = 5) {
  for (let T = t0; T < t1; T += step) {
    boats.update(T);
    for (let i = 0; i < boats.count; i++) if (pred(boats.boats[i])) return { T, b: { ...boats.boats[i] } };
  }
  return null;
}
const along = (r, f) => runwayFrame(r, f.x, f.z, fr).along;

let T = Number(params.get('t') ?? 0);
const cam = new THREE.Vector3(0, 800, 3000);
const tgt = new THREE.Vector3(0, 0, 0);
let follow = null;
camera.fov = 55;

switch (view) {
  case 'final':
  case 'final-night': {
    const r = r28L;
    const hit = findFlight((f) => f.runwayId === '28L' && f.phase !== 'taxi' && along(r, f) > -1300 && along(r, f) < -800, T);
    if (hit) T = hit.T;
    cam.set(r.x - r.ux * 150 - r.nx * 170, 12, r.z - r.uz * 150 - r.nz * 170);
    if (hit) tgt.set(hit.f.x, hit.f.y, hit.f.z);
    else tgt.set(r.x - r.ux * 1000, 60, r.z - r.uz * 1000);
    camera.fov = 45;
    break;
  }
  case 'final-close': {
    const hit = findFlight((f) => f.runwayId === '28L' && along(r28L, f) > -420 && along(r28L, f) < -250, T);
    if (hit) T = hit.T;
    const r = r28L;
    cam.set(r.x + r.ux * 60 - r.nx * 120, 6, r.z + r.uz * 60 - r.nz * 120);
    tgt.set(r.x - r.ux * 330, 22, r.z - r.uz * 330);
    camera.fov = 50;
    break;
  }
  case 'departure': {
    const r = r1R;
    const hit = findFlight((f) => f.runwayId === '1R' && f.phase === 'takeoff' && runwayFrame(r, f.x, f.z, fr).along > 1150, T);
    if (hit) T = hit.T;
    cam.set(r.sx + r.ux * 1750 + r.nx * 230, 9, r.sz + r.uz * 1750 + r.nz * 230);
    if (hit) tgt.set(hit.f.x, hit.f.y + 6, hit.f.z);
    else tgt.set(r.sx + r.ux * 1500, 30, r.sz + r.uz * 1500);
    camera.fov = 45;
    break;
  }
  case 'wake': {
    const hit = findBoat((b) => (b.type === 'ferry' || b.type === 'smallferry') && b.speed > 8, T);
    if (hit) {
      T = hit.T;
      const h = (hit.b.heading * Math.PI) / 180;
      const fx = Math.sin(h);
      const fz = -Math.cos(h);
      // above and to the right of the boat, looking at the water 80 m behind the stern
      cam.set(hit.b.x - fz * 140 - fx * 20, 95, hit.b.z + fx * 140 - fz * 20);
      tgt.set(hit.b.x - fx * 80, 0, hit.b.z - fz * 80);
    }
    camera.fov = 60;
    break;
  }
  case 'chase-arr':
  case 'chase-dep':
  case 'heli':
  case 'ga': {
    const want = { 'chase-arr': (f) => f.phase === 'final' && f.type === 'airliner', 'chase-dep': (f) => f.phase === 'climb' && f.y > 120 && f.y < 300, heli: (f) => f.type === 'heli', ga: (f) => f.type === 'ga' }[view];
    const hit = findFlight(want, T);
    if (hit) {
      T = hit.T;
      follow = { id: hit.f.id, side: view === 'chase-dep' ? 70 : 55 };
    }
    break;
  }
  case 'ferry': {
    const c = ll(37.7995, -122.3868);
    cam.set(c.x, 22, c.z);
    const hit = findBoat((b) => b.type === 'ferry' && b.speed > 5 && Math.hypot(b.x - c.x, b.z - c.z) < 700 && Math.hypot(b.x - c.x, b.z - c.z) > 250, T);
    if (hit) {
      T = hit.T;
      tgt.set(hit.b.x, 0, hit.b.z);
    } else tgt.set(c.x + 500, 0, c.z - 500);
    camera.fov = 50;
    break;
  }
  case 'ship': {
    const hit = findBoat((b) => b.type === 'container' && b.speed > 3 && b.x > -12000 && b.x < 3000, T, 20000, 20);
    if (hit) {
      T = hit.T;
      const h = (hit.b.heading * Math.PI) / 180;
      cam.set(hit.b.x + Math.cos(h) * 420 - Math.sin(h) * 250, 70, hit.b.z + Math.sin(h) * 420 + Math.cos(h) * 250);
      tgt.set(hit.b.x, 15, hit.b.z);
    }
    camera.fov = 50;
    break;
  }
  case 'sail': {
    const hit = findBoat((b) => b.type === 'sailboat' && Math.abs(b.roll) > 12, T, 3000, 3);
    if (hit) {
      T = hit.T;
      const h = (hit.b.heading * Math.PI) / 180;
      cam.set(hit.b.x + Math.cos(h) * 45 - Math.sin(h) * 20, 9, hit.b.z + Math.sin(h) * 45 + Math.cos(h) * 20);
      tgt.set(hit.b.x, 5, hit.b.z);
    }
    camera.fov = 50;
    break;
  }
  case 'bridge-night':
  case 'bridge': {
    const s = ll(37.8065, -122.4745);
    const n = ll(37.8185, -122.4787);
    cam.set(s.x + 95, 92, s.z - 40);
    tgt.set(n.x, 62, n.z);
    camera.fov = 50;
    break;
  }
  case 'gulls': {
    const c = ll(37.8105, -122.4095);
    cam.set(c.x - 35, 30, c.z + 25);
    tgt.set(c.x, 28, c.z);
    camera.fov = 60;
    break;
  }
  default: {
    // overview: high over the Bay looking north-west at the city side
    const c = ll(37.715, -122.33);
    cam.set(c.x, 2600, c.z);
    const t = ll(37.8, -122.41);
    tgt.set(t.x, 0, t.z);
    camera.fov = 60;
  }
}
if (params.has('cam')) {
  const [x, y, z, tx, ty, tz] = params.get('cam').split(',').map(Number);
  cam.set(x, y, z);
  tgt.set(tx, ty, tz);
}
api.debug.setTime(T);
camera.position.copy(cam);
camera.lookAt(tgt);
camera.updateProjectionMatrix();

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(tgt);
controls.update();

// --- loop --------------------------------------------------------------------------------------------------
const hud = document.getElementById('hud');
const followPos = new THREE.Vector3();
function placeFollow() {
  if (!follow) return;
  const a = api.aircraft.find((o) => o.id === follow.id);
  if (!a) return;
  const h = (a.heading * Math.PI) / 180;
  followPos.set(a.x, a.y + 3, a.z);
  const side = Number(params.get('side') ?? follow.side);
  const back = Number(params.get('back') ?? 25);
  const up = Number(params.get('up') ?? 8);
  camera.position.set(a.x + Math.cos(h) * side - Math.sin(h) * back, a.y + up, a.z + Math.sin(h) * side + Math.cos(h) * back);
  camera.lookAt(followPos);
  controls.target.copy(followPos);
}
let frames = 0;
startLoop(ctx, [
  {
    update(dt) {
      amb.update(dt);
      placeFollow();
      if (!ctx.manual) controls.update();
      if (++frames % 20 === 0 || ctx.manual) {
        const s = api.stats();
        const info = renderer.info.render;
        hud.textContent = `view ${view}  t=${api.time.toFixed(1)}s  ${hour.toFixed(2)}h  night ${night.toFixed(2)}\naircraft ${s.aircraft}  boats ${s.boats}  vehicles ${s.vehicles}  lights ${s.lights}  gulls ${s.birds}\nambient draw objects ${s.drawCalls}  frame calls ${info.calls}  tris ${info.triangles}`;
      }
    },
  },
]);
window.__ambient = api;
