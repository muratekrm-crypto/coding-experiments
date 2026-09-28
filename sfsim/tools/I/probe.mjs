// Node probe of A2's road graph (no browser): node tools/I/probe.mjs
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
const g = await city.loadRoadGraph();
const cls = g.roadClass; const stat = {};
for (let e = 0; e < g.edgeCount; e++) {
  const k = cls[g.cls[e]] + (g.flags[e] & 16 ? '_link' : '') + (g.flags[e] & 3 ? '_1w' : '_2w');
  stat[k] ||= { n: 0, km: 0, lanes: 0 }; stat[k].n++; stat[k].km += g.length[e] / 1000; stat[k].lanes += g.lanes[e];
}
for (const [k, v] of Object.entries(stat)) console.log(k.padEnd(22), v.n, v.km.toFixed(0) + ' km', 'avg lanes', (v.lanes / v.n).toFixed(2));
let bx = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < g.nodeCount; i++) { const x = g.nodes[3 * i], z = g.nodes[3 * i + 2]; bx = [Math.min(bx[0], x), Math.min(bx[1], z), Math.max(bx[2], x), Math.max(bx[3], z)]; }
console.log('bbox', bx.map(Math.round).join(','));
let deg = new Array(10).fill(0); for (let i = 0; i < g.nodeCount; i++) deg[Math.min(9, g.adjStart[i + 1] - g.adjStart[i])]++; console.log('exit degree hist', deg.join(' '));
// bridges
let br = 0; for (let e = 0; e < g.edgeCount; e++) if (g.flags[e] & 4) br += g.length[e]; console.log('bridge km', (br / 1000).toFixed(1));
