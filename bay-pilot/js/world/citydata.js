// Turns a packed building file into GPU-ready blocks. Three kinds of primitive
// share one idea: every primitive is a single RGBA32UI texel, and an instance
// draws a whole block of 64 of them, so the city needs only a few draw calls.
import earcut from '../../vendor/earcut.js';
import { planBox, planPoly, book } from './plan.js';

export const BLOCK = 64, CHUNK = 1024;
const HALF = 512;

// box texel : x|z (1/32 m) , width|depth|height|seed , base(0.1 m)|yaw<<16|roof<<26|style<<28 , plan (plan.js)
// wall texel: x0|z0 , x1|z1 (1/16 m, +512 m bias) , base|height (0.1 m) , plan with place along the outline<<18 and courtyard<<23
// roof texel: three corners as x|z (1/16 m, +512 m bias) , top (0.1 m)|style<<16|seed<<19|height(2 m)<<24
export function decodeCity(u8, ground) {
  const dv = new DataView(u8.buffer, u8.byteOffset), nC = dv.getUint32(0, true), ch = []; let p = 4, nB = 0;
  for (let i = 0; i < nC; i++, p += 12) { const c = { x: dv.getInt16(p, true) * CHUNK, z: dv.getInt16(p + 2, true) * CHUNK, n: dv.getUint16(p + 4, true), np: dv.getUint16(p + 6, true), pb: dv.getUint32(p + 8, true) }; nB += c.n; ch.push(c); }
  const col = []; for (const k of [3, 3, 1, 1, 2, 1, 2, 1]) { const c = []; for (let j = 0; j < k; j++) { c.push(u8.subarray(p, p + nB)); p += nB; } col.push(c); }
  const zz = v => v & 1 ? -((v + 1) >>> 1) : v >>> 1;
  const kinds = { box: [[], []], wall: [[], []], roof: [[], []] };     // [near-only, seen from afar]
  const push = (kind, far, cx, cz, items) => {   // items: [x, z, top, w0..w3]; split into blocks with bounds
    for (let s = 0; s < items.length; s += BLOCK) { const e = Math.min(items.length, s + BLOCK); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, lo = 1e9, hi = -1e9; for (let i = s; i < e; i++) { const q = items[i]; if (q[0] < x0) x0 = q[0]; if (q[1] > x1) x1 = q[1]; if (q[2] < z0) z0 = q[2]; if (q[3] > z1) z1 = q[3]; if (q[4] < lo) lo = q[4]; if (q[5] > hi) hi = q[5]; }
      kinds[kind][far].push({ cx, cz, n: e - s, b: [x0 + cx, lo, z0 + cz, x1 + cx, hi, z1 + cz], items: items.slice(s, e) }); }
  };
  const colliders = [];
  let k = 0;
  for (const c of ch) {
    let x = 0, z = 0, b = 0; const near = [], far = [];
    for (let i = 0; i < c.n; i++, k++) {
      x += zz(col[0][0][k] | col[0][1][k] << 8 | col[0][2][k] << 16); z += zz(col[1][0][k] | col[1][1][k] << 8 | col[1][2][k] << 16); b += zz(col[6][0][k] | col[6][1][k] << 8);
      const w = col[2][0][k], d = col[3][0][k], a = col[4][0][k] | col[4][1][k] << 8, h0 = col[5][0][k], seed = col[7][0][k], X = x / 32, Z = z / 32, r = Math.hypot(w, d) / 8, base = b / 10 - 20, own = book(a >> 13 & 7, c.x + X, c.z + Z, h0 / 4, w * d / 16); if (own === 0) continue; const h = own?.h ? own.h * 4 : h0, st = own ? own.st : a >> 13 & 7, roof = own?.roof ?? (a >> 10 & 3);
      const it = [X - r, X + r, Z - r, Z + r, base, base + h / 4 + 4, (x | z << 16) >>> 0, (w | d << 8 | h << 16 | seed << 24) >>> 0, (b | (a & 1023) << 16 | roof << 26 | st << 28) >>> 0, planBox(st, seed, c.x + X, c.z + Z, w / 4, d / 4, h / 4, roof, st < 3 && ground ? ground(c.x + X + Math.sin((a & 1023) * Math.PI / 512) * d / 8, c.z + Z + Math.cos((a & 1023) * Math.PI / 512) * d / 8) - base : 0, own?.w)];
      (h >= 56 || w * d > 9600 ? far : near).push(it);
    }
    push('box', 0, c.x, c.z, near); push('box', 1, c.x, c.z, far);
  }
  for (const c of ch) {
    const end = p + c.pb, wall = [[], []], roof = [[], []], extra = [];
    const vi = () => { let v = 0, s = 0, b; do { b = u8[p++]; v |= (b & 127) << s; s += 7; } while (b & 128); return v >>> 0; };
    while (p < end) {
      const ss = u8[p++]; let style = ss & 7, own = null; const seed = ss >> 3, bq = u8[p] | u8[p + 1] << 8, hq = u8[p + 2] | u8[p + 3] << 8; p += 4; const nR = vi(); let x = 0, z = 0; const pts = [], holes = [];
      const base = bq / 10 - 20, top = base + hq / 10, F = hq > 130 ? 1 : 0; let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9;
      let plan = 0; for (let r = 0; r < nR; r++) {
        const n = vi(), s = pts.length / 2; if (r) holes.push(s); for (let i = 0; i < n; i++) { x += zz(vi()); z += zz(vi()); pts.push(x / 8, z / 8); }
        if (!r) { let q = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; q += pts[i * 2] * pts[j * 2 + 1] - pts[j * 2] * pts[i * 2 + 1]; } own = book(style, c.x + pts[0], c.z + pts[1], hq / 10, Math.abs(q) / 2); if (own) style = own.st; plan = planPoly(style, seed, c.x + pts[0], c.z + pts[1], hq / 10, Math.abs(q) / 2, own?.w); }
        if (own !== 0) for (let i = 0; i < n; i++) { // rings are wound so the outside is on a fixed side
          const j = (i + 1) % n, ax = pts[(s + i) * 2], az = pts[(s + i) * 2 + 1], cx = pts[(s + j) * 2], cz = pts[(s + j) * 2 + 1], L = Math.hypot(cx - ax, cz - az);
          if (ax < bx0) bx0 = ax; if (ax > bx1) bx1 = ax; if (az < bz0) bz0 = az; if (az > bz1) bz1 = az;
          if (L > 0.2) wall[F].push([Math.min(ax, cx), Math.max(ax, cx), Math.min(az, cz), Math.max(az, cz), base, top, E(ax, az), E(cx, cz), (bq | hq << 16) >>> 0, (plan | (i & 31) << 18 | (r ? 1 : 0) << 23) >>> 0]);
        }
      }
      if (own === 0) continue; if (pts.length >= 6) { let t = []; try { t = earcut(pts, holes); } catch { /* broken outline */ }
        for (let i = 0; i < t.length; i += 3) { let [a, b, d] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2]; if ((pts[b + 1] - pts[a + 1]) * (pts[d] - pts[a]) - (pts[b] - pts[a]) * (pts[d + 1] - pts[a + 1]) < 0) [b, d] = [d, b]; roof[F].push([Math.min(pts[a], pts[b], pts[d]), Math.max(pts[a], pts[b], pts[d]), Math.min(pts[a + 1], pts[b + 1], pts[d + 1]), Math.max(pts[a + 1], pts[b + 1], pts[d + 1]), top, top, E(pts[a], pts[a + 1]), E(pts[b], pts[b + 1]), E(pts[d], pts[d + 1]), (Math.min(65535, bq + hq) | style << 16 | seed << 19 | Math.min(255, Math.round(hq / 20)) << 24) >>> 0]); } }
      if (hq > 170 && (bx1 - bx0) * (bz1 - bz0) > 380) { // lift and plant room on the roof
        let A = 0, mx = 0, mz = 0, bl = 0, ya = 0; const m = holes.length ? holes[0] : pts.length / 2;
        for (let i = 0; i < m; i++) { const j = (i + 1) % m, ax = pts[i * 2], az = pts[i * 2 + 1], cx = pts[j * 2], cz = pts[j * 2 + 1], q = ax * cz - cx * az, L = Math.hypot(cx - ax, cz - az); A += q; mx += (ax + cx) * q; mz += (az + cz) * q; if (L > bl) { bl = L; ya = Math.atan2(cx - ax, cz - az); } }
        const gx = mx / (3 * A), gz = mz / (3 * A), side = Math.sqrt(Math.abs(A) / 2) * (0.34 + (seed % 5) * 0.05), ha = 3 + seed % 4;
        if (gx > 1 && gz > 1 && gx < 1023 && gz < 1023) { const w = Math.min(255, Math.round(side * 4)), d = Math.min(255, Math.round(side * (0.7 + (seed % 3) * 0.2) * 4)), yq = Math.round(((ya + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * 1024) & 1023; extra.push([gx - side, gx + side, gz - side, gz + side, top, top + ha, (Math.round(gx * 32) | Math.round(gz * 32) << 16) >>> 0, (w | d << 8 | ha * 4 << 16 | seed << 24) >>> 0, ((bq + hq) | yq << 16 | 7 << 28) >>> 0, (4 | 15 << 5 | 29 << 9 | 1 << 14 | 1 << 16) >>> 0]); }
      }
      if (hq > 250) colliders.push(c.x + bx0, c.z + bz0, c.x + bx1, c.z + bz1, base, top);
    }
    p = end; for (const f of [0, 1]) { push('wall', f, c.x, c.z, wall[f]); push('roof', f, c.x, c.z, roof[f]); } push('box', 1, c.x, c.z, extra);
  }
  const out = { transfer: [] };
  for (const kind in kinds) {
    const [a, b] = kinds[kind], all = a.concat(b), data = new Uint32Array(all.length * BLOCK * 4), blocks = new Float32Array(all.length * 10);
    all.forEach((q, i) => { for (let j = 0; j < q.items.length; j++) { const it = q.items[j], o = (i * BLOCK + j) * 4; data[o] = it[6]; data[o + 1] = it[7]; data[o + 2] = it[8]; data[o + 3] = it[9]; } blocks.set([q.cx, q.cz, q.n, i < a.length ? 0 : 1, ...q.b], i * 10); });
    out[kind] = { data, blocks, count: all.length }; out.transfer.push(data.buffer, blocks.buffer);
  }
  out.tall = new Float32Array(colliders); out.transfer.push(out.tall.buffer);
  return out;
}
const E = (x, z) => (Math.max(0, Math.min(65535, Math.round((x + HALF) * 16))) | Math.max(0, Math.min(65535, Math.round((z + HALF) * 16))) << 16) >>> 0;
