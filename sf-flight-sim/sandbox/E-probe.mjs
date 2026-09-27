// Agent E: offline probe of terrain along landmark axes (Node). Usage: node sandbox/E-probe.mjs
import fs from 'node:fs';
import { decodeRaster } from '../src/data/codec.js';
const buf = fs.readFileSync(new URL('../data/terrain_inner.bin', import.meta.url));
const T = await decodeRaster(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const f = JSON.parse(fs.readFileSync(new URL('../data/features.json', import.meta.url), 'utf8'));
export function h(x, z) {
  const fx = ((x - T.minX) / (T.maxX - T.minX)) * T.cols - 0.5, fz = ((z - T.minZ) / (T.maxZ - T.minZ)) * T.rows - 0.5;
  const c = Math.max(0, Math.min(T.cols - 2, Math.floor(fx))), r = Math.max(0, Math.min(T.rows - 2, Math.floor(fz)));
  const tx = fx - c, tz = fz - r, d = T.data, C = T.cols;
  return (d[r * C + c] * (1 - tx) + d[r * C + c + 1] * tx) * (1 - tz) + (d[(r + 1) * C + c] * (1 - tx) + d[(r + 1) * C + c + 1] * tx) * tz;
}
const which = process.argv[2] || 'goldenGate';
const step = Number(process.argv[3] || 40);
if (f.landmarks.bridges[which]) {
  const d = f.landmarks.bridges[which].deck;
  let s = 0; const out = [];
  for (let i = 0; i < d.length; i++) {
    if (i) s += Math.hypot(d[i][0] - d[i - 1][0], d[i][2] - d[i - 1][2]);
    if (i % Math.max(1, Math.round(step / 20)) === 0 || i === d.length - 1) out.push(`${s.toFixed(0)}:${d[i][1].toFixed(0)}/${h(d[i][0], d[i][2]).toFixed(0)}`);
  }
  console.log(which, 's:deckY/terrain\n' + out.join(' '));
} else {
  const [x, z, r] = process.argv.slice(2).map(Number);
  const rows = [];
  for (let dz = -r; dz <= r; dz += r / 5) { const row = []; for (let dx = -r; dx <= r; dx += r / 5) row.push(h(x + dx, z + dz).toFixed(0).padStart(4)); rows.push(row.join('')); }
  console.log(rows.join('\n'));
}
