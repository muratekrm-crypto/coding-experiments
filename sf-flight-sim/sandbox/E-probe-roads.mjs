// Agent E: list tunnel/bridge road segments near a point (Node). node sandbox/E-probe-roads.mjs x z r
import fs from 'node:fs';
import { decodeTable } from '../src/data/codec.js';
const buf = fs.readFileSync(new URL('../data/roads.bin', import.meta.url));
const t = await decodeTable(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const C = t.columns; const [x0, z0, r] = process.argv.slice(2).map(Number);
const names = t.header.names || t.header.meta?.names || [];
console.log(Object.keys(C).join(','));
let start = 0; const n = C.npts.length;
for (let i = 0; i < n; i++) {
  const np = C.npts[i]; const s = start; start += np;
  const fl = C.flags[i]; if (!(fl & 3)) continue;
  const px = C.pts ? null : null;
  const X = (k) => C.px[k], Y = (k) => C.py[k], Z = (k) => C.pz[k];
  let near = false; for (let k = s; k < s + np; k++) if (Math.hypot(X(k) - x0, Z(k) - z0) < r) { near = true; break; }
  if (!near) continue;
  const e = s + np - 1;
  console.log(`#${i} cls${C.cls[i]} fl${fl} lv${C.level?.[i]} w${C.width[i]} (${X(s).toFixed(0)},${Y(s).toFixed(0)},${Z(s).toFixed(0)})->(${X(e).toFixed(0)},${Y(e).toFixed(0)},${Z(e).toFixed(0)}) n${np}`);
}
