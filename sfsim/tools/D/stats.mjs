// D: city data statistics around a point (node tools/D/stats.mjs x z)
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => {
  const p = new URL(url).pathname; const buf = fs.readFileSync(p);
  return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() };
};
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const city = await loadCityData(null, null);
const cx = Number(process.argv[2] ?? -1500), cz = Number(process.argv[3] ?? -6500);
const bands = [2000, 4000, 8000, 12000, 20000, 30000];
const st = bands.map(() => ({ tiles: 0, b: [0, 0, 0, 0], v: [0, 0, 0, 0], outl: 0, lights: 0, trees: 0, ms: 0 }));
const roof = {}, style = {}, flags = {};
let hMax = 0;
for (const t of city.tilesNear(cx, cz, 30000)) {
  const k = bands.findIndex((b) => t.dist <= b); const s = st[k];
  const t0 = performance.now(); const T = await city.loadTile(t.i, t.j); s.ms += performance.now() - t0; s.tiles++;
  const B = T.buildings; if (T.lights) s.lights += T.lights.count; if (T.trees) s.trees += T.trees.count;
  if (!B) continue;
  for (let b = 0; b < B.count; b++) {
    if (B.flags[b] & 8) { s.outl++; continue; }
    const l = B.lod[b]; s.b[l]++; s.v[l] += B.vertStart[B.ringStart[b + 1]] - B.vertStart[B.ringStart[b]];
    if (k <= 1) { roof[B.roofShape[b]] = (roof[B.roofShape[b]] || 0) + 1; style[B.style[b]] = (style[B.style[b]] || 0) + 1; for (let f = 1; f < 256; f <<= 1) if (B.flags[b] & f) flags[f] = (flags[f] || 0) + 1; hMax = Math.max(hMax, B.top[b] - B.ground[b]); }
  }
}
bands.forEach((b, k) => { const s = st[k]; console.log(`<=${b}m tiles ${s.tiles} decode ${s.ms.toFixed(0)}ms outlines ${s.outl} lights ${s.lights} trees ${s.trees} | lod0..3 n ${s.b.join('/')} avgVerts ${s.v.map((v, i) => (v / Math.max(1, s.b[i])).toFixed(1)).join('/')}`); });
const E = city.enums;
console.log('roof', Object.entries(roof).map(([k, v]) => `${E.roofShape[k]}:${v}`).join(' '));
console.log('style', Object.entries(style).map(([k, v]) => `${E.facadeStyle[k]}:${v}`).join(' '));
console.log('flags', JSON.stringify(flags), 'hMax', hMax.toFixed(0));
