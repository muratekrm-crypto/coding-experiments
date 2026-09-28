// D: triangle budget per LOD level for a camera position (same selection as index.js): node tools/D/budget.mjs x y z [near far]
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => { const buf = fs.readFileSync(new URL(url).pathname); return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() }; };
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const { earcutFactory } = await import(ROOT + '/src/world/city/earcut.js');
const { cityBuilderFactory } = await import(ROOT + '/src/world/city/builder.js');
const city = await loadCityData(null, null); city.maxCachedTiles = 2000;
const B = cityBuilderFactory(earcutFactory());
const [cx, cy, cz] = process.argv.slice(2, 5).map(Number); const near = Number(process.argv[5] || 4000), far = Number(process.argv[6] || 20000), mid = Math.min(far, near * 2);
const S = 1024, X0 = city.x0, Z0 = city.z0, alt = Math.max(0, cy - 30);
const dist = (lv, i, j) => { const sz = S << lv, x0 = X0 + i * sz, z0 = Z0 + j * sz; const dx = Math.max(x0 - cx, 0, cx - x0 - sz), dz = Math.max(z0 - cz, 0, cz - z0 - sz); return Math.hypot(dx, dz, alt); };
const has = [new Set(), new Set(), new Set()]; for (const t of city.tiles.values()) { has[0].add(t.i + ',' + t.j); has[1].add((t.i >> 1) + ',' + (t.j >> 1)); has[2].add((t.i >> 2) + ',' + (t.j >> 2)); }
const want = [];
for (let j4 = Math.floor((cz - far - Z0) / 4096); j4 <= Math.floor((cz + far - Z0) / 4096); j4++) for (let i4 = Math.floor((cx - far - X0) / 4096); i4 <= Math.floor((cx + far - X0) / 4096); i4++) {
  if (!has[2].has(i4 + ',' + j4)) continue; const d4 = dist(2, i4, j4); if (d4 > far) continue;
  if (d4 >= mid) { want.push([2, i4, j4]); continue; }
  for (let j2 = 2 * j4; j2 < 2 * j4 + 2; j2++) for (let i2 = 2 * i4; i2 < 2 * i4 + 2; i2++) { if (!has[1].has(i2 + ',' + j2)) continue; if (dist(1, i2, j2) >= near) { want.push([1, i2, j2]); continue; }
    for (let j = 2 * j2; j < 2 * j2 + 2; j++) for (let i = 2 * i2; i < 2 * i2 + 2; i++) if (has[0].has(i + ',' + j)) want.push([dist(0, i, j) < near / 2 ? 0 : 3, i, j]); }
}
const tot = [0, 0, 0, 0], cnt = [0, 0, 0, 0], bl = [0, 0, 0, 0];
for (const [lv, i, j] of want) {
  const per = lv === 3 ? 1 : 1 << lv, tiles = [];
  for (let jj = j * per; jj < (j + 1) * per; jj++) for (let ii = i * per; ii < (i + 1) * per; ii++) { if (!city.hasTile(ii, jj)) continue; const t = await city.loadTile(ii, jj); if (t) tiles.push({ i: t.i, j: t.j, x0: t.x0, z0: t.z0, B: t.buildings, L: null, T: null }); }
  const r = B.buildNode({ id: 1, mode: ['near', 'mid', 'far', 'near2'][lv], ox: X0 + i * (S * per), oz: Z0 + j * (S * per), tiles, excl: [], opts: { midBoxMinH: Number(process.env.MIDH || 8) } });
  tot[lv] += r.msg.stats.tris; cnt[lv]++; bl[lv] += r.msg.stats.buildings;
}
console.log('nodes near/mid/far/near2', cnt.join('/'), 'buildings', bl.join('/'), 'tris', tot.map((t) => (t / 1e6).toFixed(2) + 'M').join(' / '), 'total', (tot.reduce((a, b) => a + b) / 1e6).toFixed(2) + 'M');
