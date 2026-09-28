// D: node smoke test of the city builder on real A2 tiles: node tools/D/test_builder.mjs [x z]
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => { const buf = fs.readFileSync(new URL(url).pathname); return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() }; };
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const { earcutFactory } = await import(ROOT + '/src/world/city/earcut.js');
const { cityBuilderFactory } = await import(ROOT + '/src/world/city/builder.js');
const city = await loadCityData(null, null);
const B = cityBuilderFactory(earcutFactory());
const x = Number(process.argv[2] ?? -1500), z = Number(process.argv[3] ?? -7000);
const [ti, tj] = city.tileKeyAt(x, z);
const pick = (t) => t ? { i: t.i, j: t.j, x0: t.x0, z0: t.z0, B: t.buildings, T: t.trees, L: t.lights } : null;
for (const mode of ['near', 'mid', 'far']) {
  const n = mode === 'near' ? 1 : mode === 'mid' ? 2 : 4;
  const i0 = Math.floor(ti / n) * n, j0 = Math.floor(tj / n) * n, tiles = [];
  for (let j = j0; j < j0 + n; j++) for (let i = i0; i < i0 + n; i++) { const t = await city.loadTile(i, j); if (t) tiles.push(pick(t)); }
  const ox = city.x0 + i0 * 1024, oz = city.z0 + j0 * 1024;
  const r = B.buildNode({ id: 1, mode, ox, oz, tiles, excl: [], hmap: null, mask: null, opts: { treeDensity: 0.85, lightsDensity: 1, midBoxMinH: 0 } });
  console.log(mode, n + 'x' + n, JSON.stringify(r.msg.stats), 'y', r.msg.minY.toFixed(1), r.msg.maxY.toFixed(1), 'MB', (r.transfer.reduce((a, b) => a + b.byteLength, 0) / 1e6).toFixed(1));
}
