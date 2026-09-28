// Node smoke test of src/data/city.js against data/city (no browser): node tools/A2/test_decode.mjs [i,j]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => {
  const p = new URL(url).pathname; const buf = fs.readFileSync(p);
  return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() };
};
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const t0 = performance.now();
const city = await loadCityData(null, null);
console.log('index', city.tiles.size, 'tiles, preload ms', Math.round(performance.now() - t0));
const [i, j] = (process.argv[2] || '62,57').split(',').map(Number);
const t1 = performance.now();
const t = await city.loadTile(i, j);
const ms = performance.now() - t1;
const B = t.buildings, R = t.roads;
console.log(`tile ${i},${j} decoded in ${ms.toFixed(1)} ms:`, JSON.stringify(t.counts));
if (B) {
  let maxTop = 0, k = -1; for (let b = 0; b < B.count; b++) if (B.top[b] - B.ground[b] > maxTop) { maxTop = B.top[b] - B.ground[b]; k = b; }
  const v0 = B.vertStart[B.ringStart[k]];
  console.log('buildings', B.count, 'verts', B.xz.length / 2, 'tallest', maxTop.toFixed(1), 'm', B.names.get(k) || '', 'first vertex', B.xz[2 * v0].toFixed(2), B.xz[2 * v0 + 1].toFixed(2), 'ground', B.ground[k].toFixed(2), 'roof', city.enums.roofShape[B.roofShape[k]], 'style', city.enums.facadeStyle[B.style[k]], 'lod', B.lod?.[k]);
  let minX = 1e9, maxX = -1e9; for (let v = 0; v < B.xz.length; v += 2) { minX = Math.min(minX, B.xz[v]); maxX = Math.max(maxX, B.xz[v]); }
  console.log('x range', minX.toFixed(1), maxX.toFixed(1));
}
if (R) console.log('roads', R.count, 'verts', R.xz.length / 2, 'y[0]', R.y[0].toFixed(2), 'width[0]', R.width[0], 'class', city.enums.roadClass[R.cls[0]]);
if (t.areas) console.log('areas', t.areas.count, city.enums.areaClass[t.areas.cls[0]]);
if (t.lights) console.log('lights', t.lights.count, 'y[0]', t.lights.y[0].toFixed(1));
if (t.trees) console.log('trees', t.trees.count, 'h[0]', t.trees.height[0]);
const g = await city.loadRoadGraph();
if (g) console.log('graph nodes', g.nodeCount, 'edges', g.edgeCount, 'pts', g.pts.length / 3, 'edge0 len', g.length[0].toFixed(1), 'first pt', Array.from(g.pts.slice(0, 3)).map((v) => v.toFixed(1)).join(','));
const L = await city.lightsNear(-1480, -7188, 300); console.log('lightsNear', L.count);
