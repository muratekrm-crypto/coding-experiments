// D: wall/roof colour histogram per facade style for a tile: node tools/D/colors.mjs x z
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
globalThis.document = { baseURI: 'file://' + ROOT + '/', querySelector: () => null };
globalThis.fetch = async (url) => { const buf = fs.readFileSync(new URL(url).pathname); return { ok: true, headers: { get: () => String(buf.length) }, body: null, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), json: async () => JSON.parse(buf.toString()), text: async () => buf.toString() }; };
const { loadCityData } = await import(ROOT + '/src/data/city.js');
const city = await loadCityData(null, null);
const [i, j] = city.tileKeyAt(Number(process.argv[2]), Number(process.argv[3]));
const t = await city.loadTile(i, j), B = t.buildings, E = city.enums;
const h = {};
for (let b = 0; b < B.count; b++) { const s = E.facadeStyle[B.style[b]]; const c = [0, 1, 2].map((k) => B.wallColor[3 * b + k]).join(','); (h[s] ||= {})[c] = (h[s][c] || 0) + 1; }
for (const [s, m] of Object.entries(h)) console.log(s, Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => `${c}:${n}`).join('  '));
const r = {}; for (let b = 0; b < B.count; b++) { const c = [0, 1, 2].map((k) => B.roofColor[3 * b + k]).join(','); r[c] = (r[c] || 0) + 1; }
console.log('roof', Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => `${c}:${n}`).join('  '));
