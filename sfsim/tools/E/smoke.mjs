// Node smoke test for E's landmark builders (no browser): builds everything with a stub engine and
// prints build times, triangle counts, surfaces, lanes. usage: node tools/E/smoke.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// --- minimal browser stubs
const ctx2d = () => new Proxy({}, { get: (o, k) => (k === 'createImageData' || k === 'getImageData') ? (a, b, w, h) => ({ width: w ?? a, height: h ?? b, data: new Uint8ClampedArray((w ?? a) * (h ?? b) * 4) }) : (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return ctx2d(); } };
globalThis.document = { baseURI: 'http://x/', querySelector: () => null, createElement: () => new globalThis.OffscreenCanvas(1, 1) };
globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
globalThis.fetch = async (url) => { const p = path.join(ROOT, new URL(url).pathname); if (!fs.existsSync(p)) return { ok: false, status: 404 }; const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString(), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { World } = await import(path.join(ROOT, 'src/core/world.js'));
const { sharedUniforms } = await import(path.join(ROOT, 'src/core/env.js'));
const { Emitter } = await import(path.join(ROOT, 'src/core/events.js'));
const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), sharedUniforms, events: new Emitter(),
  renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { get: (k) => ({ quality: 'high', msaa: 4 })[k] } };
engine.world = new World(engine);
const t0 = Date.now();
const mod = await import(path.join(ROOT, 'src/world/landmarks/index.js'));
const sys = await mod.create(engine, { onProgress: () => {} });
console.log('create ms', Date.now() - t0);
console.log(JSON.stringify(sys.getStats()));
let tri = 0, draws = 0; const per = {};
sys.root.traverse((o) => { if (o.isMesh || o.isPoints) { const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); tri += n; draws++; per[o.name] = Math.round(n); } });
console.log('meshes', draws, 'tris', Math.round(tri)); console.log(per);
const lanes = sys.getLanePaths(); console.log('lanes', lanes.map((l) => `${l.name}:${l.lanes.length}x${l.lanes[0].length}`).join(' '));
// collider probe: GG south tower top, mid-span cable
const probe = (x, y, z) => engine.world.collideSphere(new THREE.Vector3(x, y, z), 2)?.name || null;
console.log('probe leg', probe(-8616.5, 150, -9881.3), 'cable mid', probe(-8689.2 + 13.66, 80.3, -10517.4 - 1.27), 'air', probe(-8630, 300, -9880));
console.log('ground on deck', JSON.stringify(engine.world.getGround(-8690, -10520, 200)));
// lane continuity check: max gap between consecutive points per lane
for (const l of lanes) { let mg = 0, my = [Infinity, -Infinity]; for (const pl of l.lanes) for (let i = 1; i < pl.length; i++) { mg = Math.max(mg, Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][2] - pl[i - 1][2])); my[0] = Math.min(my[0], pl[i][1]); my[1] = Math.max(my[1], pl[i][1]); } console.log('lane', l.name, 'max gap', mg.toFixed(0), 'y', my.map((v) => v.toFixed(1)).join('..')); }
// Bay Bridge probes: W2 tower leg (t = +10) at 120 m, SAS tower, deck from below, clear air
const W2 = [-513.36, -7298.02], dir = [0.647916, -0.761712], rt = [-dir[1], dir[0]];
console.log('bay tower', probe(W2[0] + rt[0] * 10, 120, W2[1] + rt[1] * 10), 'sas', probe(1894.9, 100, -10018.6), 'bay deck below', probe(W2[0] + dir[0] * 350, 55, W2[1] + dir[1] * 350), 'bay air', probe(W2[0] + dir[0] * 350, 120, W2[1] + dir[1] * 350));
console.log('ground upper', engine.world.getGround(W2[0] + dir[0] * 350, W2[1] + dir[1] * 350, 200).height.toFixed(1), 'lower', engine.world.getGround(W2[0] + dir[0] * 350, W2[1] + dir[1] * 350, 65).height.toFixed(1));
