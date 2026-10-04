// World dev page: fly camera + named shot presets for screenshots.
//   dev/world.html?shot=turn-bank&q=high&w=1280&h=720         (renders the preset, then window.__ready = true)
//   window.__shot('aerial-overview') -> renders the preset (rebuilds the world when the time of day differs)
// Keys: WASD/arrows fly, Q/E down/up, Shift fast, drag = look, 1-9 = presets, P = print camera.
import * as THREE from 'three';
import { Track } from '../track/Track.js';
import { LAIS } from '../data/trackdef.js';
import { createWorld } from '../world/World.js';

const params = new URLSearchParams(location.search);
window.addEventListener('error', (e) => { window.__ready = 'error: ' + e.message; });
const quality = params.get('q') || 'high';
const W = Number(params.get('w')) || innerWidth, H = Number(params.get('h')) || innerHeight;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const track = new Track(LAIS);
const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 9000);
let world = null, worldTime = null;
const cars = new THREE.Group();

function build(time) {
  if (world) { world.scene.remove(cars); world.dispose(); }
  const t0 = performance.now();
  world = createWorld({ renderer, track, quality, time });
  worldTime = time;
  renderer.toneMappingExposure = world.info.exposureHint;
  world.scene.add(cars);
  console.log(`[dev] world built in ${Math.round(performance.now() - t0)} ms (${quality}, ${time})`);
}

// placeholder cars for scale (Piston Cup stock car envelope 4.9 x 1.94 x 1.3)
const carColors = [0xc8102e, 0x0a6fc2, 0x2f9e44, 0xf6d51f, 0x6a3fa0, 0xff6a13, 0x1fa7a0, 0xe8e8e8];
function placeCar(s, n, color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.75, 4.9), new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1 }));
  body.position.y = 0.38 + 0.12; body.castShadow = true; body.receiveShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.2), new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.1, metalness: 0.2 }));
  cab.position.set(0, 1.0, -0.3); cab.castShadow = true;
  g.add(body, cab);
  for (const [x, z] of [[0.9, 1.4], [-0.9, 1.4], [0.9, -1.4], [-0.9, -1.4]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }));
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.355, z); w.castShadow = true; g.add(w);
  }
  const p = track.worldFromTrack(s, n);
  g.position.set(p.x, p.y, p.z);
  g.rotation.set(0, p.theta, -p.bank, 'YXZ');
  cars.add(g);
  return g;
}

// ---- camera helpers
const tp = (s, n, h = 0) => { const p = track.worldFromTrack(s, n); return new THREE.Vector3(p.x, p.y + h, p.z); };
const L = track.length;
const pit = track.pit;
const SHOTS = {
  'chase-front-straight': { fov: 62, setup() { placeCar(L - 190, -1.5, carColors[0]); placeCar(L - 150, 2.5, carColors[1]); placeCar(L - 120, -4.5, carColors[2]); return [tp(L - 197.5, -1.5, 1.2), tp(L - 120, -1.5, 1.0)]; } },
  'turn-bank': { fov: 60, setup() { placeCar(800, -3, carColors[0]); placeCar(830, 0.5, carColors[3]); return [tp(786, -3, 1.5), tp(900, -4.5, 1.2)]; } },
  'pit-road': { fov: 60, setup() { placeCar(-60 + L, pit.nLane - 1, carColors[4]); placeCar(-40, pit.nStallCentre, carColors[1]); return [tp(L - 110, pit.nLane, 1.5), tp(L - 20, pit.nLane + 1.5, 1.2)]; } },
  'start-finish': { fov: 55, setup() { placeCar(4, -2, carColors[0]); placeCar(-6, 2, carColors[1]); placeCar(-14, -3, carColors[2]); return [tp(-30 + L, 14.5, 2.6), tp(6, -40, 16)]; } },
  'aerial-overview': { fov: 50, setup() { return [new THREE.Vector3(-820, 560, 980), new THREE.Vector3(40, 0, -40)]; } },
  'stands-close': { fov: 62, setup() { placeCar(70, -6, carColors[5]); return [tp(40, -8.5, 1.6), tp(95, -60, 26)]; } },
  'infield': { fov: 58, setup() { return [new THREE.Vector3(-120, 9, 140), new THREE.Vector3(120, 0, 60)]; } },
  'skyline-horizon': { fov: 40, setup() { return [new THREE.Vector3(-775, 50, 40), new THREE.Vector3(-3700, 30, 660)]; } },
  'sunset-backlit': { fov: 60, time: 'sunset', setup() { placeCar(1580, -2, carColors[0]); placeCar(1610, 1.5, carColors[1]); return [tp(1570, -2, 1.3), tp(1700, -2.5, 1.6)]; } },
};
const presetNames = Object.keys(SHOTS);

function applyShot(name) {
  const sh = SHOTS[name];
  if (!sh) throw new Error('unknown shot ' + name);
  const time = sh.time || params.get('time') || 'afternoon';
  if (!world || worldTime !== time) build(time);
  cars.clear();
  const [pos, tgt] = sh.setup();
  camera.fov = sh.fov || 60;
  camera.position.copy(pos);
  camera.lookAt(tgt);
  camera.updateProjectionMatrix();
  yaw = Math.atan2(-(tgt.x - pos.x), -(tgt.z - pos.z));
  pitch = Math.atan2(tgt.y - pos.y, Math.hypot(tgt.x - pos.x, tgt.z - pos.z));
  return renderOnce();
}

function renderOnce() {
  camera.updateMatrixWorld();
  world.update(1 / 60, camera, camera.position);
  const t0 = performance.now();
  renderer.render(world.scene, camera);
  const gl = renderer.getContext(); gl.finish();
  const info = renderer.info;
  const stats = {
    calls: info.render.calls, triangles: info.render.triangles, textures: info.memory.textures, geometries: info.memory.geometries,
    programs: info.programs?.length, frameMs: Math.round(performance.now() - t0), buildMs: world.info.buildMs, ...world.info.stats,
  };
  window.__stats = stats;
  console.log('[dev] stats ' + JSON.stringify(stats));
  return stats;
}

window.__shot = (name) => applyShot(name);
// per-object triangle estimate for objects inside the camera frustum (instances x tris)
window.__tris = () => {
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const rows = [];
  world.scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const g = o.geometry; if (!g) return;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    const inst = o.isInstancedMesh ? o.count : 1;
    if (o.frustumCulled) { if (!g.boundingSphere) g.computeBoundingSphere(); const sp = (o.isInstancedMesh && o.boundingSphere ? o.boundingSphere : g.boundingSphere).clone().applyMatrix4(o.matrixWorld); if (!fr.intersectsSphere(sp)) return; }
    rows.push([o.name || o.type, Math.round(tris * inst), o.castShadow ? 'S' : '']);
  });
  rows.sort((a, b) => b[1] - a[1]);
  const tot = rows.reduce((a, r) => a + r[1], 0);
  return 'total ' + tot + ' | ' + rows.slice(0, 14).map((r) => r.join(':')).join(' ');
};
window.__world = () => world;
window.__camera = camera;
window.__renderer = renderer;
window.__render = renderOnce;
window.__setCam = (px, py, pz, tx, ty, tz, fov) => { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } return renderOnce(); };

// ---- fly camera (interactive use)
let yaw = 0, pitch = 0;
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  const k = Number(e.key);
  if (k >= 1 && k <= presetNames.length) applyShot(presetNames[k - 1]);
  if (e.code === 'KeyP') console.log(`camera ${camera.position.toArray().map((v) => v.toFixed(1))} yaw ${yaw.toFixed(3)} pitch ${pitch.toFixed(3)}`);
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => {
  if (!drag) return;
  yaw -= (e.clientX - drag[0]) * 0.004; pitch -= (e.clientY - drag[1]) * 0.004;
  pitch = Math.max(-1.5, Math.min(1.5, pitch)); drag = [e.clientX, e.clientY];
});

const shotParam = params.get('shot');
if (shotParam) {
  applyShot(shotParam);
  window.__ready = true;
} else {
  build(params.get('time') || 'afternoon');
  applyShot('chase-front-straight');
  window.__ready = true;
  if (!params.has('static')) {
    let last = performance.now();
    const loop = () => {
      const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const sp = (keys.has('ShiftLeft') ? 120 : 25) * dt;
      const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      if (keys.has('KeyW') || keys.has('ArrowUp')) camera.position.addScaledVector(fwd, sp);
      if (keys.has('KeyS') || keys.has('ArrowDown')) camera.position.addScaledVector(fwd, -sp);
      if (keys.has('KeyD') || keys.has('ArrowRight')) camera.position.addScaledVector(right, sp);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) camera.position.addScaledVector(right, -sp);
      if (keys.has('KeyE')) camera.position.y += sp; if (keys.has('KeyQ')) camera.position.y -= sp;
      camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
      camera.updateMatrixWorld();
      world.update(dt, camera, camera.position);
      renderer.render(world.scene, camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
