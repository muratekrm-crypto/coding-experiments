// Decodes one 8192 m square of streets (worker side) into straight pieces, ten numbers each:
// ax az bx bz | distance along at a | half width, pavement width | flags | distance to the street corner before a and after b.
export const SEG = 10, CELL = 256, CN = 38;   // cells reach 3 past the square on every side
export function decodeStreets(u8, fx, fz) {
  const dv = new DataView(u8.buffer, u8.byteOffset), n = dv.getUint32(0, true); let p = 4, px = fx * 65536, pz = fz * 65536; const out = [];
  const vu = () => { let v = 0, s = 0, b; do { b = u8[p++]; v += (b & 127) * 2 ** s; s += 7; } while (b & 128); return v; }, zz = v => v & 1 ? -((v + 1) / 2) : v / 2;
  for (let i = 0; i < n; i++) {
    const f = u8[p++], hw = u8[p++] / 8, q = u8[p++], sw = (q & 63) / 8, lv = q >> 6, k = vu(), X = [], Z = [], J = [];
    for (let j = 0; j < k; j++) { const a = vu(), c = a % 2; px += zz((a - c) / 2); pz += zz(vu()); X.push(px / 8); Z.push(pz / 8); J.push(c ? u8[p++] / 8 : 0); }
    const S = [0]; for (let j = 1; j < k; j++) S.push(S[j - 1] + Math.hypot(X[j] - X[j - 1], Z[j] - Z[j - 1]));
    const A = [], B = []; let e = 1e3; for (let j = 0; j < k; j++) { if (j) e += S[j] - S[j - 1]; if (J[j]) e = -J[j]; A.push(e); } e = 1e3; for (let j = k - 1; j >= 0; j--) { if (j < k - 1) e += S[j + 1] - S[j]; if (J[j]) e = -J[j]; B.push(e); }
    const id = (Math.imul(i + 1, 2654435761) >>> 20) & 31, s0 = ((i * 37) % 512);
    for (let j = 0; j < k - 1; j++) out.push(X[j], Z[j], X[j + 1], Z[j + 1], s0 + S[j], hw, sw, f | lv << 7 | id << 9, Math.min(A[j], 900), Math.min(B[j + 1], 900));
  }
  const seg = new Float32Array(out), m = seg.length / SEG, cnt = new Uint32Array(CN * CN + 1), box = new Int16Array(m * 4), x0 = fx * 8192, z0 = fz * 8192, c = v => Math.max(0, Math.min(CN - 1, Math.floor(v / CELL) + 3));
  for (let i = 0; i < m; i++) { const o = i * SEG, w = seg[o + 5] + 9; box[i * 4] = c(Math.min(seg[o], seg[o + 2]) - w - x0); box[i * 4 + 1] = c(Math.max(seg[o], seg[o + 2]) + w - x0); box[i * 4 + 2] = c(Math.min(seg[o + 1], seg[o + 3]) - w - z0); box[i * 4 + 3] = c(Math.max(seg[o + 1], seg[o + 3]) + w - z0); for (let v = box[i * 4 + 2]; v <= box[i * 4 + 3]; v++) for (let u = box[i * 4]; u <= box[i * 4 + 1]; u++) cnt[v * CN + u + 1]++; }
  for (let i = 0; i < CN * CN; i++) cnt[i + 1] += cnt[i]; const at = cnt.slice(), list = new Uint32Array(cnt[CN * CN]);
  for (let i = 0; i < m; i++) for (let v = box[i * 4 + 2]; v <= box[i * 4 + 3]; v++) for (let u = box[i * 4]; u <= box[i * 4 + 1]; u++) list[at[v * CN + u]++] = i;
  return { seg, start: cnt, list, transfer: [seg.buffer, cnt.buffer, list.buffer] };
}
