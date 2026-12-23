// Turns the 8 m canopy raster into individual trees, grouped in blocks of 64.
// Each tree is one RG32UI texel: x|z (1/16 m in its 512 m cell) , height above
// datum(0.1 m, +20)|crown height(0.2 m)<<16|kind<<24|random<<27
const CELL = 512, B = 64;
const hash = (x, z, k) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function scatterTrees(u8, fx, fz, ground) {
  const n = 1024, X0 = fx * 8192, Z0 = fz * 8192, cells = [];
  for (let cz = 0; cz < 16; cz++) for (let cx = 0; cx < 16; cx++) {
    const list = [];
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const gx = cx * 64 + i, gz = cz * 64 + j, v = u8[gz * n + gx]; if (!v) continue;
      const hc = v & 15, q = v >> 4 & 3, dense = v >> 6 & 1, wx = gx + fx * n, wz = gz + fz * n; let H = hc * 2.2 + 2;
      const put = (ox, oz, k, s) => { const x = i * 8 + ox, z = j * 8 + oz, y = ground(X0 + cx * CELL + x, Z0 + cz * CELL + z); if (y < 0.4) return; list.push([x, z, y, Math.min(48, H * s), hash(wx, wz, k + 9)]); };
      // the raster says which quarter of the cell carries the tallest canopy
      const jx = hash(wx, wz, 1), jz = hash(wx, wz, 2); put((q & 1) * 4 + 0.4 + jx * 3.2, (q >> 1) * 4 + 0.4 + jz * 3.2, 0, 0.92 + 0.2 * hash(wx, wz, 3));
      if (dense && hash(wx, wz, 4) < 0.55) put(((q & 1) ^ 1) * 4 + 0.4 + jz * 3.2, ((q >> 1) ^ (jx > 0.5 ? 1 : 0)) * 4 + 0.4 + jx * 3.2, 20, 0.72 + 0.25 * hash(wx, wz, 5));
    }
    if (list.length) cells.push([cx, cz, list]);
  }
  let nb = 0; for (const c of cells) nb += Math.ceil(c[2].length / B);
  const data = new Uint32Array(nb * B * 2), blocks = new Float32Array(nb * 9); let b = 0;
  for (const [cx, cz, list] of cells) {
    // spatial strips keep blocks compact; shuffling inside a block lets far blocks draw a fair subset
    list.sort((p, q) => (Math.floor(p[0] / 64) * 8 + Math.floor(p[1] / 64)) - (Math.floor(q[0] / 64) * 8 + Math.floor(q[1] / 64)));
    for (let s = 0; s < list.length; s += B, b++) {
      const part = list.slice(s, s + B).sort((p, q) => p[4] - q[4]); const bx = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const ox = X0 + cx * CELL, oz = Z0 + cz * CELL;
      part.forEach((t, i) => {
        const [x, z, y, h, r] = t, wx = ox + x, wz = oz + z; bx[0] = Math.min(bx[0], wx - h * 0.4); bx[1] = Math.min(bx[1], y); bx[2] = Math.min(bx[2], wz - h * 0.4); bx[3] = Math.max(bx[3], wx + h * 0.4); bx[4] = Math.max(bx[4], y + h); bx[5] = Math.max(bx[5], wz + h * 0.4);
        // tall groves on this coast are eucalyptus, cypress and pine, the canyons of Tamalpais redwood, low trees oak and street trees; kinds as in treeatlas.js
        const k = hash(Math.floor(wx / 90), Math.floor(wz / 90), 7) * 0.55 + r * 0.45, wet = wx < -8500 && wz < -9000, T = h > 19 ? (wet ? [.7, 1, .82, 3, .92, 7, 1, 5] : [.44, 3, .62, 2, .76, 7, .9, 1, 1, 0]) : h > 11 ? (wet ? [.45, 1, .75, 5, 1, 0] : [.18, 2, .32, 7, .46, 3, .64, 5, .82, 4, .95, 0, 1, 6]) : [.40, 4, .66, 5, .88, 0, .96, 2, 1, h > 7 ? 6 : 4]; let kind = 0; for (let j = 0; j < T.length; j += 2) if (k <= T[j]) { kind = T[j + 1]; break; }
        const o = (b * B + i) * 2; data[o] = (Math.round(x * 16) | Math.round(z * 16) << 16) >>> 0; data[o + 1] = (Math.round((y + 20) * 10) | Math.min(255, Math.round(h * 5)) << 16 | kind << 24 | Math.floor(r * 31.99) << 27) >>> 0;
      });
      blocks.set([ox, oz, part.length, ...bx], b * 9);
    }
  }
  return { data, blocks, count: nb };
}
