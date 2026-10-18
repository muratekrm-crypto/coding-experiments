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
 * Lots of ~16 x 24 m in back-to-back rows: a house toward the front of each (pitched or flat roof of
 * a random material), a yard with trees behind it, a few paved or open lots.
 */
export function jobUrbanTexture(size = 512) {
  const N = size * size;
  const tpm = size / URBAN_TILE_M; // texels per metre
  const B = new Float32Array(N);
  const H = new Float32Array(N);
  const SX = new Float32Array(N); // analytic slopes (height units per texel): roof planes, crowns —
  const SY = new Float32Array(N); // no finite differences, so no bright / dark rim around every house
  const tone = new Float32Array(N).fill(0.5);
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
  // lots: ~16 m frontage x ~24 m depth, in rows (a house toward the front of each, a yard behind it)
  const nx = Math.round(URBAN_TILE_M / 16);
  const ny = Math.round(URBAN_TILE_M / 24);
  const lw = size / nx;
  const ld = size / ny;
  for (let cj = 0; cj < ny; cj++) {
    for (let ci = 0; ci < nx; ci++) {
      const k = cj * nx + ci;
      const r = hash2(k, 1, 31);
      const x0 = ci * lw;
      const y0 = cj * ld;
      const front = cj & 1 ? 1 : -1; // rows face alternately up / down (back to back)
      // yard: lawn darker, gravel / paving lighter, per lot
      const yard = 0.4 + 0.12 * (hash2(k, 20, 31) - 0.5);
      for (let y = Math.floor(y0); y < Math.floor(y0 + ld); y++) for (let x = Math.floor(x0); x < Math.floor(x0 + lw); x++) put(x, y, yard, 0, -1);
      if (r < 0.1) {
        // paved lot (parking, court): lighter, flat
        for (let y = Math.floor(y0 + 2 * tpm); y < Math.floor(y0 + ld - 2 * tpm); y++) for (let x = Math.floor(x0 + 1.5 * tpm); x < Math.floor(x0 + lw - 1.5 * tpm); x++) put(x, y, 0.52, 0.001, -1);
        continue;
      }
      if (r < 0.16) continue; // open yard
      const w = (8 + 5 * hash2(k, 6, 31)) * tpm; // along the frontage
      const d = (9 + 6 * hash2(k, 7, 31)) * tpm; // depth
      const cx = x0 + lw / 2 + (lw - w) * 0.35 * (hash2(k, 2, 31) - 0.5);
      const cy = y0 + ld / 2 + front * (ld / 2 - d / 2 - (3 + 3 * hash2(k, 3, 31)) * tpm);
      const ridgeAlongX = hash2(k, 8, 31) < 0.6;
      const rot = 0.08 * (hash2(k, 9, 31) - 0.5);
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
          const ux = ox * c + oy * s; // house axes
          const uy = -ox * s + oy * c;
          if (Math.abs(ux) > w / 2 || Math.abs(uy) > d / 2) continue;
          if (flat) {
            put(px, py, v, 0.55, tn);
            continue;
          }
          // pitched: height falls off across the ridge (gradient -sign * 0.65 / half-width)
          const across = ridgeAlongX ? uy : ux;
          const half = (ridgeAlongX ? d : w) / 2;
          const g = (-Math.sign(across) * 0.65) / half;
          const gx = ridgeAlongX ? -s * g : c * g;
          const gy = ridgeAlongX ? c * g : s * g;
          put(px, py, v, 0.35 + 0.65 * (1 - Math.abs(across) / half), tn, gx, gy);
        }
      }
      // yard trees behind some houses
      const trees = hash2(k, 16, 31) < 0.55 ? 1 + (hash2(k, 21, 31) < 0.35 ? 1 : 0) : 0;
      for (let tI = 0; tI < trees; tI++) {
        const tx = x0 + lw * (0.2 + 0.6 * hash2(k, 17 + tI * 7, 31));
        const ty = y0 + ld / 2 - front * ld * (0.22 + 0.18 * hash2(k, 18 + tI * 7, 31));
        const tr = (2 + 2.5 * hash2(k, 19 + tI * 7, 31)) * tpm;
        const TR = Math.ceil(tr);
        for (let dy = -TR; dy <= TR; dy++) {
          for (let dx = -TR; dx <= TR; dx++) {
            const ox = Math.floor(tx) + dx + 0.5 - tx;
            const oy = Math.floor(ty) + dy + 0.5 - ty;
            const q = (ox * ox + oy * oy) / (tr * tr);
            if (q >= 1) continue;
            // dome 0.3 + 0.5 (1 - q): gradient -q' * 0.5
            put(Math.floor(tx) + dx, Math.floor(ty) + dy, 0.2 + 0.08 * hash2(dx, dy, 19), 0.3 + 0.5 * (1 - q), -1, -ox / (tr * tr), -oy / (tr * tr));
          }
        }
      }
    }
  }
  // a little mottling on everything (gravel, grass, roof wear)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      B[i] += 0.05 * (hash2(x >> 2, y >> 2, 5) - 0.5) + 0.03 * (hash2(x, y, 6) - 0.5);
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
