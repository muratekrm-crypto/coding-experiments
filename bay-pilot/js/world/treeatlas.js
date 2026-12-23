import { rng } from '../core/geo.js';

// Grows a few trees out of leaf clusters and splats them into a small atlas:
// columns = 4 kinds x 2 variants, rows = seen from the side, from 35° and from
// 70° above. rg = normal, b = light reaching the leaf (below .15: bark), a = cover.
export const T = 128, COLS = 8, ROWS = 3, HALF = 0.56, ELEV = [0.04, 0.62, 1.22];

function grow(kind, R) {
  const leaf = [], bark = [], L = [];                       // leaf: x y z nx ny nz size light
  const lobe = (x, y, z, rx, ry) => L.push([x, y, z, rx, ry]);
  if (kind === 0) { lobe(0, 0.63, 0, 0.25, 0.27); const n = 6 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(), d = 0.17 + R() * 0.1; lobe(Math.cos(a) * d, 0.46 + R() * 0.28, Math.sin(a) * d, 0.15 + R() * 0.07, 0.13 + R() * 0.07); } }
  if (kind === 2) { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283 * 2 + R() * 0.8, d = 0.06 + 0.26 * R(), y = 0.52 + 0.4 * (i / n) + R() * 0.05; lobe(Math.cos(a) * d, y, Math.sin(a) * d, 0.17 + R() * 0.08, 0.055 + R() * 0.035); } lobe(0.03, 0.9, 0, 0.17, 0.06); }
  if (kind === 3) { const n = 13; for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), y = 0.4 + 0.54 * (i / n) + R() * 0.03, d = (0.05 + 0.17 * R()) * (1.15 - 0.6 * Math.abs(y - 0.6)); lobe(Math.cos(a) * d, y, Math.sin(a) * d, 0.08 + R() * 0.055, 0.085 + R() * 0.05); } }
  if (kind === 1) {
    for (let i = 0; i < 2600; i++) { const y = 0.1 + 0.89 * (1 - Math.sqrt(R())), tier = (y * 17 + R() * 0.3) % 1, a = R() * 6.283, r = (0.185 * Math.pow(1.02 - y, 0.82)) * (0.62 + 0.38 * (1 - tier)) * Math.pow(R(), 0.3); const s = 0.011 + 0.012 * (1 - y); leaf.push([Math.cos(a) * r, y - r * 0.28, Math.sin(a) * r, Math.cos(a) * 0.8 + (R() - 0.5) * 0.5, 0.5 + (R() - 0.5) * 0.5, Math.sin(a) * 0.8 + (R() - 0.5) * 0.5, s, 0.42 + 0.58 * Math.pow(r / (0.19 * Math.pow(1.02 - y, 0.82)), 1.6) * (0.65 + 0.35 * (1 - tier))]); }
  } else {
    const cy = L.reduce((a, q) => a + q[1], 0) / L.length, per = kind === 3 ? 170 : 300;
    for (const [x, y, z, rx, ry] of L) for (let i = 0; i < per; i++) {
      const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), k = Math.pow(R(), 0.28), nx = s * Math.cos(a), nz = s * Math.sin(a), px = x + nx * rx * k, py = y + u * ry * k, pz = z + nz * rx * k;
      const ox = px, oy = (py - cy) * 1.1, oz = pz, ol = Math.hypot(ox, oy, oz) || 1, up = (py - 0.35) / 0.6; const droop = kind === 3 ? R() * 0.05 : 0;
      leaf.push([px, py - droop, pz, nx * 0.6 + ox / ol * 0.55 + (R() - 0.5) * 0.55, u * 0.6 + oy / ol * 0.55 + 0.12 + (R() - 0.5) * 0.55, nz * 0.6 + oz / ol * 0.55 + (R() - 0.5) * 0.55, kind === 3 ? 0.013 + R() * 0.008 : 0.016 + R() * 0.013, Math.min(1, Math.max(0.2, 0.3 + 0.38 * k ** 3 + 0.24 * up + 0.16 * (u * 0.5 + 0.5) + (R() - 0.5) * 0.12))]);
    }
  }
  const limb = (a, b, r0, r1) => { const n = 26; for (let i = 0; i <= n; i++) { const t = i / n; bark.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r0 + (r1 - r0) * t]); } };
  limb([0, 0, 0], [0.01, kind === 1 ? 0.9 : 0.62, 0], kind === 3 ? 0.017 : 0.02, 0.008); if (kind !== 1) for (const [x, y, z] of L) limb([0, Math.max(0.2, y - 0.24), 0], [x, y, z], 0.01, 0.004);
  return { leaf, bark };
}

export function treeAtlas() {
  const R = rng(77), W = T * COLS, H = T * ROWS, px = new Uint8Array(W * H * 4), zb = new Float32Array(T * T);
  for (let c = 0; c < COLS; c++) {
    const { leaf, bark } = grow(c >> 1, R);
    for (let e = 0; e < ROWS; e++) {
      const ce = Math.cos(ELEV[e]), se = Math.sin(ELEV[e]); zb.fill(-1e9); const X0 = c * T, Y0 = e * T;
      // view frame: right = x, up = (0, ce, -se), towards viewer = (0, se, ce)
      const splat = (x, y, z, nx, ny, nz, s, light, isBark) => {
        y -= 0.5; const u = x, v = y * ce - z * se, w = y * se + z * ce, a = nx, b = ny * ce - nz * se, d = Math.max(0.05, ny * se + nz * ce), l = Math.hypot(a, b, d), cx = (u / HALF * 0.5 + 0.5) * T, cy = (v / HALF * 0.5 + 0.5) * T, r = s / HALF * 0.5 * T * (isBark ? 1 : 1.35), th = R() * 3.14, ct = Math.cos(th), st = Math.sin(th), k = isBark ? 1 : 0.62;
        for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(T - 2, Math.ceil(cy + r)); j++) for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(T - 2, Math.ceil(cx + r)); i++) {
          const p = i + 0.5 - cx, q = j + 0.5 - cy, m = p * ct + q * st, n = (-p * st + q * ct) / k; if (m * m + n * n > r * r) continue; const o = j * T + i; if (w < zb[o]) continue; zb[o] = w;
          const t = ((Y0 + j) * W + X0 + i) * 4; px[t] = 127.5 + a / l * 127; px[t + 1] = 127.5 + b / l * 127; px[t + 2] = isBark ? 18 : 46 + light * 209; px[t + 3] = 255;
        }
      };
      for (const [x, y, z, r] of bark) splat(x, y, z, 0, 0.1, 1, r, 0, true); for (const q of leaf) splat(...q, false);
    }
  }
  // mip chain that keeps the covered area of every tile constant
  const mips = [{ data: px, width: W, height: H }]; let p = px, w = W, h = H;
  while (w > COLS && h > ROWS) {
    const a = w >> 1, b = h >> 1, d = new Uint8Array(a * b * 4), tw = a / COLS, th = b / ROWS;
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { let s = 0, r0 = 0, g0 = 0, b0 = 0; for (let k = 0; k < 4; k++) { const o = ((y * 2 + (k >> 1)) * w + x * 2 + (k & 1)) * 4, A = p[o + 3]; s += A; r0 += p[o] * A; g0 += p[o + 1] * A; b0 += p[o + 2] * A; } const o = (y * a + x) * 4; if (s) { d[o] = r0 / s; d[o + 1] = g0 / s; d[o + 2] = b0 / s; } else { d[o] = d[o + 1] = 127; d[o + 2] = 120; } d[o + 3] = s / 4; }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      let want = 0; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) want += px[((r * T + j) * W + c * T + i) * 4 + 3] > 108 ? 1 : 0; want /= T * T;
      const val = []; for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) val.push(d[((r * th + j) * a + c * tw + i) * 4 + 3]); const srt = val.slice().sort((m, n) => n - m), cut = Math.max(6, srt[Math.min(srt.length - 1, Math.round(want * srt.length))]), k = Math.min(4, 108 / cut);
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) { const o = ((r * th + j) * a + c * tw + i) * 4 + 3; d[o] = Math.min(255, d[o] * k); }
    }
    mips.push({ data: d, width: a, height: b }); p = d; w = a; h = b; if (w % 2 || h % 2 || tw <= 1 || th <= 1) break;
  }
  return mips;
}
