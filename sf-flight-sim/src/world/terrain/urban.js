// Procedural built-up micro-structure for the terrain's detail array (layer DETAIL_LAYERS.urban): the
// imagery's 10-20 m pixels cannot show single houses, so near the camera built-up ground gets a
// mean-preserving clutter of roofs (pitched, so the sun lights one side), yards, paving and yard trees.
// Pure JS (worker / Node). The shader modulates the imagery with it (shaders.js), never replaces it.

/** Ground size (m) of one tile of the urban texture. */
export const URBAN_TILE_M = 192;
/** Roof relief (m) of one unit of the urban texture's height (slope channels). */
export const URBAN_ROOF_M = 2.4;

function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const encSlope = (v) => Math.max(0, Math.min(255, Math.round((0.5 + 0.5 * Math.max(-1, Math.min(1, v))) * 255)));

/**
 * Tileable urban texture (size×size RGBA8, one tile = URBAN_TILE_M metres):
 *   R brightness (0.5 = the tile mean: roofs lighter or darker, yards / paving / tree crowns),
 *   G per-roof tone 0..1 (0.5 off roofs) · B, A = d(height)/dx, d(height)/dy per texel (encoded like
 *   the canopy: 0.5 + 0.5 * slope / 0.35), height in units of URBAN_ROOF_M.
 * Houses sit on a jittered ~15 m lot lattice in rows (a few empty / paved lots), each a rotated
 * rectangle with a ridge along its long side; trees fill some yards.
 */
export function jobUrbanTexture(size = 512) {
  const N = size * size;
  const tpm = size / URBAN_TILE_M; // texels per metre
  const B = new Float32Array(N);
  const H = new Float32Array(N);
  const SX = new Float32Array(N); // analytic slopes (height units per texel): roof planes, crowns —
  const SY = new Float32Array(N); // no finite differences, so no bright / dark rim around every house
  const tone = new Float32Array(N).fill(0.5);
  // ground: yards / paving, a little mottled
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const n = hash2(x >> 3, y >> 3, 5) * 0.5 + hash2(x >> 1, y >> 1, 6) * 0.5;
      B[i] = 0.4 + 0.08 * (n - 0.5);
    }
  }
  const put = (px, py, v, h, tn, sx = 0, sy = 0) => {
    const i = (((py % size) + size) % size) * size + (((px % size) + size) % size);
    if (h >= H[i]) {
      H[i] = h;
      B[i] = v;
      SX[i] = sx;
      SY[i] = sy;
      if (tn >= 0) tone[i] = tn;
    }
  };
  const lots = Math.round(URBAN_TILE_M / 15); // ~15 m lots
  const cell = size / lots;
  for (let cj = 0; cj < lots; cj++) {
    for (let ci = 0; ci < lots; ci++) {
      const k = cj * lots + ci;
      const r = hash2(k, 1, 31);
      const cx = (ci + 0.5 + 0.18 * (hash2(k, 2, 31) - 0.5)) * cell;
      const cy = (cj + 0.5 + 0.18 * (hash2(k, 3, 31) - 0.5)) * cell;
      if (r < 0.12) {
        // paved lot / driveway: a lighter rectangle at ground level
        const w = (4 + 6 * hash2(k, 4, 31)) * tpm;
        const d = (5 + 7 * hash2(k, 5, 31)) * tpm;
        for (let dy = -d / 2; dy < d / 2; dy++) for (let dx = -w / 2; dx < w / 2; dx++) put(Math.floor(cx + dx), Math.floor(cy + dy), 0.5, 0.001, -1);
        continue;
      }
      if (r < 0.2) continue; // open yard
      // house: rotated rectangle, ridge along the long side
      const w = (7 + 5 * hash2(k, 6, 31)) * tpm; // across the ridge
      const d = (9 + 7 * hash2(k, 7, 31)) * tpm; // along the ridge
      const rot = (hash2(k, 8, 31) < 0.3 ? Math.PI / 2 : 0) + 0.12 * (hash2(k, 9, 31) - 0.5);
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const m = hash2(k, 10, 31);
      // roof materials: mid grey composition / tar, light (gravel, white), dark (slate)
      const v = m < 0.5 ? 0.48 + 0.12 * hash2(k, 11, 31) : m < 0.78 ? 0.68 + 0.2 * hash2(k, 12, 31) : 0.26 + 0.1 * hash2(k, 13, 31);
      const tn = hash2(k, 14, 31);
      const flat = hash2(k, 15, 31) < 0.25; // flat roofs: no ridge
      const R = Math.ceil(Math.hypot(w, d) / 2) + 1;
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const px = Math.floor(cx) + dx;
          const py = Math.floor(cy) + dy;
          const ox = px + 0.5 - cx;
          const oy = py + 0.5 - cy;
          const u = ox * c + oy * s; // across the ridge
          const a = -ox * s + oy * c; // along the ridge
          if (Math.abs(u) > w / 2 || Math.abs(a) > d / 2) continue;
          if (flat) {
            put(px, py, v, 0.55, tn);
            continue;
          }
          // pitched: height falls off across the ridge; slope = -sign(u) * 0.65 / (w / 2) along u
          const g = (-Math.sign(u) * 0.65) / (w / 2);
          put(px, py, v, 0.35 + 0.65 * (1 - Math.abs(u) / (w / 2)), tn, g * c, g * s);
        }
      }
      // a yard tree next to some houses
      if (hash2(k, 16, 31) < 0.45) {
        const ang = hash2(k, 17, 31) * 6.2832;
        const dist = (0.5 * Math.max(w, d) / tpm + 2.5) * tpm;
        const tx = cx + Math.cos(ang) * dist;
        const ty = cy + Math.sin(ang) * dist;
        const tr = (2 + 2.5 * hash2(k, 18, 31)) * tpm;
        const TR = Math.ceil(tr);
        for (let dy = -TR; dy <= TR; dy++) {
          for (let dx = -TR; dx <= TR; dx++) {
            const ox = Math.floor(tx) + dx + 0.5 - tx;
            const oy = Math.floor(ty) + dy + 0.5 - ty;
            const q = (ox * ox + oy * oy) / (tr * tr);
            if (q >= 1) continue;
            // dome 0.3 + 0.5 (1 - q): gradient -q' * 0.5
            put(Math.floor(tx) + dx, Math.floor(ty) + dy, 0.2 + 0.08 * hash2(dx, dy, 19), 0.3 + 0.5 * (1 - q), -1, (-ox / (tr * tr)), (-oy / (tr * tr)));
          }
        }
      }
    }
  }
  // normalise: the tile's mean brightness maps to 0.5 (the shader's modulation is mean-preserving)
  let mean = 0;
  for (let i = 0; i < N; i++) mean += B[i];
  mean /= N;
  const out = new Uint8Array(N * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const o = i * 4;
      out[o] = Math.round(Math.max(0, Math.min(1, 0.5 + (B[i] - mean))) * 255);
      out[o + 1] = Math.round(tone[i] * 255);
      out[o + 2] = encSlope(SX[i] / 0.35);
      out[o + 3] = encSlope(SY[i] / 0.35);
    }
  }
  return { data: out, size, mean };
}
