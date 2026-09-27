// Agent E: print building footprints in a local frame (Node). node sandbox/E-probe-parts.mjs cx cz headingDeg id1 id2 ...
import fs from 'node:fs';
import { decodeTable } from '../src/data/codec.js';
const buf = fs.readFileSync(new URL('../data/buildings.bin', import.meta.url));
const t = await decodeTable(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const C = t.columns; const [cx, cz, hd, ...ids] = process.argv.slice(2).map(Number);
const starts = new Uint32Array(C.height.length); for (let i = 1; i < starts.length; i++) starts[i] = starts[i - 1] + C.ringCount[i - 1];
const r = (hd * Math.PI) / 180, ax = Math.sin(r), az = -Math.cos(r); // axis dir
for (const id of ids) {
  const s0 = starts[id], n = C.ringCount[id]; const pts = [];
  for (let k = 0; k < n; k++) { const dx = C.vx[s0 + k] - cx, dz = C.vz[s0 + k] - cz; pts.push(`${(dx * ax + dz * az).toFixed(1)},${(dx * -az + dz * ax).toFixed(1)}`); }
  console.log(`#${id} h${C.height[id].toFixed(1)} min${C.minHeight[id].toFixed(1)} base${C.baseY[id].toFixed(1)}: ` + pts.join(' '));
}
