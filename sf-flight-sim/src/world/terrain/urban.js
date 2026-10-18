// Built-up micro-structure for the terrain's detail array (layer DETAIL_LAYERS.urban). Magnified
// 10-20 m imagery reads as soft blobs at low altitude (one pixel spans ~30 screen pixels below
// ~500 m), so the shader re-samples built-up imagery through a field of small CELLS: every cell takes
// its colour from a point up to a third of an imagery texel away (shaders.js, "jittered-cell"
// resampling). The colours stay the imagery's own and the structure stays where the imagery has it —
// nothing is invented (no fake houses that would clash with the city's real buildings) — but the
// smooth bilinear ramps between pixel centres become crisp, irregular cell edges: roofs, lots,
// containers, parking rows at the sub-pixel scale.
// Pure JS (worker / Node).

/** Ground size (m) of one tile of the urban texture. */
export const URBAN_TILE_M = 192;
/** Largest cell offset, in imagery texels, that a texel value of 0 / 255 encodes (shaders.js). */
export const URBAN_JITTER_TEXELS = 0.6;

function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Cell layers of the "rectangle soup", painted in order (later ones cover earlier ones): sizes (m) and
 * how many times their total area covers the tile. Lots of overlapping rectangles leave only short
 * edges: no long straight seam, no lattice of lots that would repeat visibly every tile.
 */
const SOUP = Object.freeze([
  { min: 1.5, max: 4.5, cover: 2.0, aspect: 2.5 }, // small stuff everywhere (sheds, cars, patches)
  { min: 4, max: 11, cover: 1.2, aspect: 2.5 }, // houses, roofs, lots
  { min: 10, max: 24, cover: 0.8, aspect: 2.2 }, // large roofs, paved yards
]);

/**
 * Tileable urban cell texture (size×size RGBA8, one tile = URBAN_TILE_M metres):
 *   R, G cell offset x / y (0.5 = none; 0 / 1 = ∓URBAN_JITTER_TEXELS / 2 imagery texels, uniform),
 *   B per-cell brightness (0.5 = the tile mean, ±1 over the full range), A 0.5 (spare).
 * Offsets and brightness are constant inside each cell and exactly mean-centred over the tile (no
 * drift of the imagery, mean-preserving brightness); mip levels converge to "no offset".
 * @param {number} [size] texels per side (power of two)
 * @returns {{data:Uint8Array, size:number, cells:number}}
 */
export function jobUrbanTexture(size = 512) {
  const N = size * size;
  const tpm = size / URBAN_TILE_M; // texels per metre
  const ox = new Float32Array(N);
  const oy = new Float32Array(N);
  const tone = new Float32Array(N);
  let cells = 0;
  let k = 0;
  for (const [li, L] of SOUP.entries()) {
    const meanArea = ((L.min + L.max) / 2) ** 2;
    const count = Math.round(((URBAN_TILE_M * URBAN_TILE_M) / meanArea) * L.cover);
    for (let n = 0; n < count; n++, k++) {
      const s = L.min + (L.max - L.min) * hash2(k, 1, 51 + li);
      const a = Math.exp((hash2(k, 2, 51 + li) * 2 - 1) * Math.log(L.aspect)); // aspect 1/A .. A
      const w = s * Math.sqrt(a) * tpm;
      const h = Math.min((s / Math.sqrt(a)) * tpm, L.max * 1.5 * tpm);
      const cx = hash2(k, 3, 51 + li) * size;
      const cy = hash2(k, 4, 51 + li) * size;
      const x0 = Math.round(cx - w / 2);
      const x1 = Math.round(cx + w / 2);
      const y0 = Math.round(cy - h / 2);
      const y1 = Math.round(cy + h / 2);
      if (x1 <= x0 || y1 <= y0) continue;
      const vx = hash2(k, 5, 51 + li) - 0.5;
      const vy = hash2(k, 6, 51 + li) - 0.5;
      const vt = hash2(k, 7, 51 + li) * 2 - 1;
      for (let y = y0; y < y1; y++) {
        const row = (((y % size) + size) % size) * size;
        for (let x = x0; x < x1; x++) {
          const i = row + (((x % size) + size) % size);
          ox[i] = vx;
          oy[i] = vy;
          tone[i] = vt;
        }
      }
      cells++;
    }
  }
  // exact mean-centring (the imagery must not drift; brightness mean-preserving)
  let mx = 0;
  let my = 0;
  let mt = 0;
  for (let i = 0; i < N; i++) {
    mx += ox[i];
    my += oy[i];
    mt += tone[i];
  }
  mx /= N;
  my /= N;
  mt /= N;
  const enc = (v) => Math.max(0, Math.min(255, Math.round((v + 0.5) * 255)));
  const out = new Uint8Array(N * 4);
  for (let i = 0, o = 0; i < N; i++, o += 4) {
    out[o] = enc(ox[i] - mx);
    out[o + 1] = enc(oy[i] - my);
    out[o + 2] = enc((tone[i] - mt) * 0.5);
    out[o + 3] = 128;
  }
  return { data: out, size, cells };
}
