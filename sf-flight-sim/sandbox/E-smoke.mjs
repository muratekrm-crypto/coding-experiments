// Agent E: Node smoke test of the landmark builders (no GPU). node sandbox/E-smoke.mjs
import fs from 'node:fs';
import * as THREE from 'three';
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, fillRect() {}, clearRect() {}, fillStyle: '' }) }) };
const { decodeRaster } = await import('../src/data/codec.js');
const buf = fs.readFileSync(new URL('../data/terrain_inner.bin', import.meta.url));
const T = await decodeRaster(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const sampleHeight = (x, z) => { const fx = ((x - T.minX) / (T.maxX - T.minX)) * T.cols - 0.5, fz = ((z - T.minZ) / (T.maxZ - T.minZ)) * T.rows - 0.5;
  const c = Math.max(0, Math.min(T.cols - 2, Math.floor(fx))), r = Math.max(0, Math.min(T.rows - 2, Math.floor(fz))), tx = fx - c, tz = fz - r, d = T.data, C = T.cols;
  return (d[r * C + c] * (1 - tx) + d[r * C + c + 1] * tx) * (1 - tz) + (d[(r + 1) * C + c] * (1 - tx) + d[(r + 1) * C + c + 1] * tx) * tz; };
const features = JSON.parse(fs.readFileSync(new URL('../data/features.json', import.meta.url), 'utf8'));
const { World } = await import('../src/core/world.js');
const { Emitter } = await import('../src/core/events.js');
const engine = { scene: new THREE.Scene(), data: { landmarks: features.landmarks, sampleHeight }, world: null, events: new Emitter(),
  settings: { get: (k) => (k === 'traffic' ? 0.85 : 'high') }, camera: new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 250000), sharedUniforms: { uResolution: { value: new THREE.Vector2(1920, 1080) } }, env: { nightFactor: 0 } };
engine.world = new World(engine);
engine.world.setTerrain({ getHeight: sampleHeight, getNormal: (x, z, o) => o.set(0, 1, 0), isWater: (x, z) => sampleHeight(x, z) < 0 });
const { create } = await import('../src/world/landmarks/index.js');
const t0 = Date.now();
const sys = await create(engine, {});
let tris = 0, meshes = 0; const per = {};
sys.root.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); tris += n; per[o.name] = Math.round(n); } });
console.log('built in', Date.now() - t0, 'ms; meshes', meshes, 'tris', Math.round(tris));
console.log(JSON.stringify(per));
console.log('surfaces', engine.world.surfaces.length, 'exclusions', engine.world.exclusions.length, 'colliders', sys.colliders.items.length);
const q = (x, y, z, r = 2) => { const h = engine.world.collideSphere(new THREE.Vector3(x, y, z), r); return h ? h.name : '-'; };
const gg = sys.get('goldenGate')?.info;
if (gg) {
  const m = gg.mid; console.log('GG heading', gg.heading.toFixed(2), 'towerS', gg.towerS.toArray().map(Math.round), 'mid', m.toArray().map((v) => v.toFixed(1)), 'U0', gg.U0.toFixed(0), 'U1', gg.U1.toFixed(0));
  console.log('under deck mid (y=60):', q(m.x, 60, m.z), '| deck (y=72):', q(m.x, 72, m.z), '| tower top:', q(gg.towerS.x, 200, gg.towerS.z), '| above deck between cables:', q(m.x, 82, m.z));
  console.log('ground on deck:', JSON.stringify(engine.world.getGround(m.x, m.z, 90)).slice(0, 120));
  console.log('excluded fort point?', engine.world.isBuildingExcluded(-8561, -9496), 'excluded tower part?', engine.world.isBuildingExcluded(-8644, -9879));
}
