// Agent E: list buildings near a bridge axis or a point (Node).
//   node sandbox/E-probe-bld.mjs goldenGate 60     |  node sandbox/E-probe-bld.mjs pt x z r
import fs from 'node:fs';
import { decodeTable } from '../src/data/codec.js';
const buf = fs.readFileSync(new URL('../data/buildings.bin', import.meta.url));
const t = await decodeTable(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const C = t.columns; const f = JSON.parse(fs.readFileSync(new URL('../data/features.json', import.meta.url), 'utf8'));
if (process.argv[2] === 'cols') { console.log(Object.keys(C).join(','), Object.keys(t.header).join(',')); process.exit(0); }
const n = C.height.length; const vx = C.vx || C.x, vz = C.vz || C.z;
const names = t.header.names || [];
let rs = 0; const res = [];
const mode = process.argv[2];
const deck = f.landmarks.bridges[mode]?.deck;
const R = Number(process.argv[3] || 50);
const px = Number(process.argv[3]), pz = Number(process.argv[4]), pr = Number(process.argv[5]);
function distToDeck(x, z) { let best = 1e9; for (let i = 1; i < deck.length; i++) { const ax = deck[i - 1][0], az = deck[i - 1][2], bx = deck[i][0], bz = deck[i][2]; const dx = bx - ax, dz = bz - az; const tt = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(ax + dx * tt - x, az + dz * tt - z)); } return best; }
for (let i = 0; i < n; i++) {
  const rc = C.ringCount[i]; let cx = 0, cz = 0; for (let k = 0; k < rc; k++) { cx += vx[rs + k]; cz += vz[rs + k]; } cx /= rc; cz /= rc; const s0 = rs; rs += rc;
  const d = deck ? distToDeck(cx, cz) : Math.hypot(cx - px, cz - pz);
  if (d < (deck ? R : pr)) res.push(`#${i} c(${cx.toFixed(0)},${cz.toFixed(0)}) d${d.toFixed(0)} h${C.height[i].toFixed(1)} min${C.minHeight[i].toFixed(0)} base${C.baseY[i].toFixed(0)} cls${C.cls[i]} fl${C.flags[i]} nv${rc} ${C.name[i] >= 0 ? names[C.name[i]] : ''}`);
}
console.log(res.length + ' buildings'); console.log(res.slice(0, 60).join('\n'));
