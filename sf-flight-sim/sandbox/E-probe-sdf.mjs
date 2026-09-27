// Agent E: ASCII map of the coastline SDF (Node). node sandbox/E-probe-sdf.mjs x0 z0 x1 z1 step
import fs from 'node:fs';
import { decodeRaster } from '../src/data/codec.js';
const buf = fs.readFileSync(new URL('../data/sdf_inner.bin', import.meta.url));
const T = await decodeRaster(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const s = (x, z) => { const c = Math.floor(((x - T.minX) / (T.maxX - T.minX)) * T.cols), r = Math.floor(((z - T.minZ) / (T.maxZ - T.minZ)) * T.rows); return T.data[r * T.cols + c]; };
const [x0, z0, x1, z1, st] = process.argv.slice(2).map(Number);
let hdr = '      '; for (let x = x0; x <= x1; x += st) hdr += Math.abs(x) % (st * 5) < st ? '|' : ' '; console.log(hdr, x0, '..', x1);
for (let z = z0; z <= z1; z += st) { let row = String(z).padStart(6); for (let x = x0; x <= x1; x += st) { const v = s(x, z); row += v > 40 ? '#' : v > 0 ? '+' : v > -40 ? '-' : '.'; } console.log(row); }
