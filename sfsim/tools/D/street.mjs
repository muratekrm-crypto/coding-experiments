// D: find a street-level camera spot: nearest road vertex of a class to (x,z) + direction along the road
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => { const buf = fs.readFileSync(new URL(url).pathname); return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() }; };
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const city = await loadCityData(null, null);
const x = Number(process.argv[2]), z = Number(process.argv[3]), want = process.argv[4] || 'residential';
const [i, j] = city.tileKeyAt(x, z); const t = await city.loadTile(i, j); const R = t.roads;
let best = null;
for (let k = 0; k < R.count; k++) {
  if (city.enums.roadClass[R.cls[k]] !== want) continue;
  for (let v = R.vertStart[k]; v < R.vertStart[k + 1] - 1; v++) {
    const wx = R.xz[2 * v] + t.x0, wz = R.xz[2 * v + 1] + t.z0, d = Math.hypot(wx - x, wz - z);
    if (!best || d < best.d) best = { d, wx, wz, y: R.y[v], nx: R.xz[2 * v + 2] + t.x0, nz: R.xz[2 * v + 3] + t.z0, name: R.name ? t.strings[R.name[k]] : '' };
  }
}
console.log(JSON.stringify(best));
