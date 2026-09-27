// "Karl the Fog": San Francisco's marine layer mask, baked once at start-up from world data.
//
// The fog top is an altitude field propagated from the cold Pacific inland with a max-plus
// Dijkstra (a "fog level" flows over water and low ground, loses height with distance travelled,
// and cannot climb terrain higher than itself). This naturally makes the layer pour through the
// Golden Gate, flood the Sunset/Richmond up to the Twin Peaks - Mt Sutro ridge, leak through the
// San Bruno gap and die out over the Bay before reaching the East Bay.
//
// Output texture (RGBA8, clamp-to-edge, covers MARINE_BOUNDS):
//   R = fog top altitude / TOP_SCALE,  G = density factor 0..1,
//   B = city-light glow mask 0..1 (night underside glow of clouds/fog), A = fog base / TOP_SCALE.

import * as THREE from 'three';

export const MARINE_BOUNDS = { minX: -40000, minZ: -36000, maxX: 24000, maxZ: 28000 };
export const TOP_SCALE = 600;

const PACIFIC_X = -11600;   // water west of Land's End / Ocean Beach counts as open Pacific (source)

function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(x, y) { return (vnoise(x, y) + 0.5 * vnoise(x * 2.1 + 7, y * 2.1 + 3) + 0.25 * vnoise(x * 4.3 + 1, y * 4.3 + 9)) / 1.75; }

/** Max-heap of (key, index) with lazy deletion. */
class MaxHeap {
  constructor(cap) { this.k = new Float32Array(cap); this.v = new Int32Array(cap); this.n = 0; }
  push(key, val) {
    if (this.n >= this.k.length) { const k = new Float32Array(this.k.length * 2); k.set(this.k); this.k = k; const v = new Int32Array(this.v.length * 2); v.set(this.v); this.v = v; }
    let i = this.n++;
    const K = this.k, V = this.v;
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] >= key) break; K[i] = K[p]; V[i] = V[p]; i = p; }
    K[i] = key; V[i] = val;
  }
  pop() { // returns index; key in this.topKey
    const K = this.k, V = this.v;
    const val = V[0]; this.topKey = K[0];
    const lastK = K[--this.n], lastV = V[this.n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= this.n) break;
      if (c + 1 < this.n && K[c + 1] > K[c]) c++;
      if (K[c] <= lastK) break;
      K[i] = K[c]; V[i] = V[c]; i = c;
    }
    K[i] = lastK; V[i] = lastV;
    return val;
  }
}

function blur(src, n, r) {
  const tmp = new Float32Array(n * n), out = new Float32Array(n * n);
  const w = []; let ws = 0;
  for (let i = -r; i <= r; i++) { const g = Math.exp(-(i * i) / (0.5 * r * r + 1e-6)); w.push(g); ws += g; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0; for (let i = -r; i <= r; i++) s += src[y * n + Math.min(n - 1, Math.max(0, x + i))] * w[i + r]; tmp[y * n + x] = s / ws;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let s = 0; for (let i = -r; i <= r; i++) s += tmp[Math.min(n - 1, Math.max(0, y + i)) * n + x] * w[i + r]; out[y * n + x] = s / ws;
  }
  return out;
}

/**
 * Bake the marine-layer / city-glow mask.
 * @returns {{ texture: THREE.DataTexture, size, bounds, top: Float32Array, dens: Float32Array, base: Float32Array, glow: Float32Array, sample(x,z,out) }}
 */
export function bakeMarineMask(engine, size = 512) {
  const B = MARINE_BOUNDS;
  const n = size, N = n * n;
  const cw = (B.maxX - B.minX) / n, ch = (B.maxZ - B.minZ) / n;
  const data = engine.data;
  const world = engine.world;
  let warned = false;
  const height = (x, z) => {
    try {
      if (data?.sampleHeight) return data.sampleHeight(x, z);
      if (world?.terrain) return world.getTerrainHeight(x, z);
    } catch { /* fall through */ }
    if (!warned) { warned = true; console.warn('[clouds] no terrain data for the marine layer mask; using a flat fallback'); }
    return x < PACIFIC_X ? -20 : 5;
  };
  const sdf = (x, z) => {
    try {
      if (data?.sampleSdf) return data.sampleSdf(x, z);
      if (world?.terrain) return world.isWater(x, z) ? -50 : 50;
    } catch { /* ignore */ }
    return x < PACIFIC_X ? -1000 : 100;
  };
  const cls = data?.sampleClass ? (x, z) => { try { return data.sampleClass(x, z); } catch { return 0; } } : null;

  const terr = new Float32Array(N), land = new Uint8Array(N), sd = new Float32Array(N);
  const glow = new Float32Array(N);
  const GLOW_W = { 1: 1.0, 2: 0.5, 10: 0.9, 12: 0.55, 15: 0.7 };
  for (let j = 0; j < n; j++) {
    const z = B.minZ + (j + 0.5) * ch;
    for (let i = 0; i < n; i++) {
      const x = B.minX + (i + 0.5) * cw, k = j * n + i;
      const s = sdf(x, z);
      sd[k] = s; land[k] = s > 0 ? 1 : 0;
      terr[k] = Math.max(0, height(x, z));
      if (cls) glow[k] = GLOW_W[cls(x, z)] || 0;
    }
  }

  // --- fog propagation -------------------------------------------------------------------
  const top = new Float32Array(N).fill(-1);
  const pathT = new Float32Array(N), pathL = new Float32Array(N);
  const heap = new MaxHeap(N);
  const src = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    const i = k % n, x = B.minX + (i + 0.5) * cw;
    if (!land[k] && x < PACIFIC_X && sd[k] < -300) {
      // deeper offshore (inversion rises away from the cold upwelling coast)
      const off = Math.min(1, Math.max(0, (-sd[k] - 1200) / 11000));
      const zj = Math.floor(k / n);
      top[k] = 160 + off * 160 + (fbm(i * 0.03, zj * 0.03) - 0.5) * 24;   // ~160 m at the coast, ~320 m far offshore
      src[k] = 1;
      heap.push(top[k], k);
    }
  }
  const DECAY_WATER = 0.0045, DECAY_LAND = 0.006, CLEAR = 12;
  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (heap.n > 0) {
    const k = heap.pop();
    if (heap.topKey < top[k]) continue;
    const i = k % n, j = (k - i) / n;
    for (const [di, dj] of nb) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const m = jj * n + ii;
      if (src[m]) continue;
      const len = di && dj ? Math.hypot(cw, ch) : di ? cw : ch;
      const cand = top[k] - len * (land[m] ? DECAY_LAND : DECAY_WATER);
      if (cand <= terr[m] + CLEAR || cand <= top[m]) continue;
      top[m] = cand;
      pathT[m] = pathT[k] + len;
      pathL[m] = pathL[k] + (land[m] ? len : 0);
      heap.push(cand, m);
    }
  }

  // --- density / base / noise -------------------------------------------------------------
  const dens = new Float32Array(N), base = new Float32Array(N), topF = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if (top[k] <= 0) continue;
    const i = k % n, j = (k - i) / n;
    const nz = fbm(i * 0.045 + 3.1, j * 0.045 + 8.7);          // ~2.8 km fingers
    const nz2 = fbm(i * 0.11 + 1.3, j * 0.11 + 4.2);
    const pt = pathT[k] + (nz - 0.5) * 4000;
    const pl = pathL[k] + (nz2 - 0.5) * 2500;
    const fBay = 1 - smooth(4000, 9000, pt);                    // tongue through the Gate dies near Alcatraz
    const fLand = 1 - smooth(3500, 8000, pl);                   // covers Sunset/Richmond, burns off toward downtown
    // far offshore the bank breaks into patches; the mask fades out toward its borders (no infinite sheet)
    const offshore = land[k] ? 0 : Math.max(0, -sd[k]);
    const patch = smooth(0.42, 0.62, fbm(i * 0.012 + 5.3, j * 0.012 + 1.7));
    const fOff = 1 - smooth(12000, 26000, offshore) * (1 - patch);
    const bd = Math.min(i, j, n - 1 - i, n - 1 - j);
    const fEdge = smooth(4, 40, bd);
    dens[k] = Math.max(0, Math.min(1, fBay * fLand * fOff * fEdge * (0.85 + 0.3 * nz2)));
    // thinning fog also sinks: the top drops toward the ground/water where the layer dies out
    const floor = Math.max(0, terr[k]);
    topF[k] = dens[k] > 0.02 ? floor + (top[k] - floor) * (0.35 + 0.65 * smooth(0.0, 0.7, dens[k])) : 0;
    base[k] = land[k] ? Math.min(Math.max(0, (pathL[k] - 1800) * 0.03), Math.max(0, top[k] - 80)) : 0;
  }
  const topB = blur(topF, n, 3), densB = blur(dens, n, 4), baseB = blur(base, n, 3);
  const glowB = blur(glow, n, 6);
  let gmax = 0.001; for (let k = 0; k < N; k++) gmax = Math.max(gmax, glowB[k]);

  const tex8 = new Uint8Array(N * 4);
  for (let k = 0; k < N; k++) {
    tex8[k * 4] = Math.round(Math.min(1, topB[k] / TOP_SCALE) * 255);
    tex8[k * 4 + 1] = Math.round(Math.min(1, densB[k]) * 255);
    tex8[k * 4 + 2] = Math.round(Math.min(1, (glowB[k] / gmax) * 1.3) * 255);
    tex8[k * 4 + 3] = Math.round(Math.min(1, baseB[k] / TOP_SCALE) * 255);
  }
  const texture = new THREE.DataTexture(tex8, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false; texture.colorSpace = THREE.NoColorSpace; texture.flipY = false;
  texture.needsUpdate = true;

  const glowN = new Float32Array(N); for (let k = 0; k < N; k++) glowN[k] = tex8[k * 4 + 2] / 255;
  /** Bilinear CPU sample: out = { top, dens, base, glow } (meters / 0..1). */
  function sample(x, z, out = {}) {
    const fx = (x - B.minX) / cw - 0.5, fz = (z - B.minZ) / ch - 0.5;
    const x0 = Math.max(0, Math.min(n - 2, Math.floor(fx))), z0 = Math.max(0, Math.min(n - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - x0)), tz = Math.max(0, Math.min(1, fz - z0));
    const bl = (a) => (a[z0 * n + x0] * (1 - tx) + a[z0 * n + x0 + 1] * tx) * (1 - tz) + (a[(z0 + 1) * n + x0] * (1 - tx) + a[(z0 + 1) * n + x0 + 1] * tx) * tz;
    out.top = bl(topB); out.dens = bl(densB); out.base = bl(baseB); out.glow = bl(glowN);
    return out;
  }
  let maxTop = 0; for (let k = 0; k < N; k++) maxTop = Math.max(maxTop, topB[k]);
  return { texture, size: n, bounds: B, sample, maxTop };
}

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
