// D: collider provider smoke test (node tools/D/test_collider.mjs)
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => { const buf = fs.readFileSync(new URL(url).pathname); return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() }; };
const THREE = await import('three');
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const { createBuildingCollider } = await import(ROOT + '/src/world/city/colliders.js');
const data = await loadCityData(null, null);
const excl = [];
const engine = { world: { isBuildingExcluded: (x, z) => excl.some((e) => (x - e.x) ** 2 + (z - e.z) ** 2 < e.radius ** 2) } };
const f = createBuildingCollider(engine, data);
const [i, j] = data.tileKeyAt(-1446, -7181); await data.loadTile(i, j);
const q = (x, y, z, r) => { const t0 = performance.now(); const h = f(new THREE.Vector3(x, y, z), r); return { hit: h ? { name: h.name, depth: +h.depth.toFixed(2), n: h.normal.toArray().map((v) => +v.toFixed(2)) } : null, us: +((performance.now() - t0) * 1000).toFixed(0) }; };
console.log('inside Salesforce 200m', JSON.stringify(q(-1446, 200, -7181, 5)));
console.log('above Salesforce 400m', JSON.stringify(q(-1446, 400, -7181, 5)));
console.log('beside at 5m radius', JSON.stringify(q(-1446 + 40, 200, -7181, 5)));
let t0 = performance.now(); for (let k = 0; k < 10000; k++) f(new THREE.Vector3(-1446 + (k % 100), 150, -7181 + k / 100), 8); console.log('10k queries ms', (performance.now() - t0).toFixed(1));
{ const t = data.getTile(i, j), B = t.buildings; let k = -1, H = 0;
  for (let b = 0; b < B.count; b++) if (!(B.flags[b] & 8) && B.top[b] - B.ground[b] > H) { H = B.top[b] - B.ground[b]; k = b; }
  const v0 = B.vertStart[B.ringStart[k]], v1 = B.vertStart[B.ringStart[k] + 1]; let mx = 0, mz = 0; for (let v = v0; v < v1; v++) { mx += B.xz[2 * v]; mz += B.xz[2 * v + 1]; } mx = mx / (v1 - v0) + t.x0; mz = mz / (v1 - v0) + t.z0;
  console.log('tallest', H.toFixed(0), B.names.get(k) || '', 'at', mx.toFixed(0), mz.toFixed(0), 'base', B.base[k].toFixed(1), 'top', B.top[k].toFixed(1), 'flags', B.flags[k], '->', JSON.stringify(q(mx, B.base[k] + H / 2, mz, 5))); }
excl.push({ x: -1494, z: -7189, radius: 60 });
const f2 = createBuildingCollider(engine, data);
console.log('excluded', JSON.stringify(f2(new THREE.Vector3(-1494, 168, -7189), 5)));
