// "Karl the Fog" — the marine layer that rolls in from the Pacific through the Golden Gate.
//
// Model: a 2.5-D volume. A penetration field `pen(x,z)` (0 = far out on the Pacific … 1 = far inland)
// is computed once with Dijkstra over the terrain: moving over water is cheap, climbing ridges is
// expensive, so fog pours through the Golden Gate gap and over the flat Sunset/Richmond districts
// while Twin Peaks, San Bruno Mountain and the Marin ridges hold it back. The fog setting maps to a
// "reach" threshold on that field (the bank creeps inland as settings.fog grows). A tiling noise
// texture adds billows to the top surface and ragged edges. The shading/ray-march lives in fog.js.
import * as THREE from 'three';
import { tileableFbm, normalize01 } from './noise.js';

/** Mask grid (cell centred) — covers the Pacific approach, the Gate, SF, Marin headlands, central Bay. */
export const MARINE_GRID = Object.freeze({ minX: -50000, minZ: -44000, maxX: 8000, maxZ: 14000, n: 256 });
const PEN_SCALE = 60000; // metres of "fog distance" mapped to pen = 1
const NOISE_SIZE = 256;
const NOISE_PERIOD = 6000; // metres per noise tile

/** Crude Bay Area height model, only used if the terrain system never provides getHeight(). */
export function fallbackHeight(x, z) {
  let coast;
  if (z < -21000) coast = -13200;
  else if (z < -17400) coast = -11800;
  else if (z < 0) coast = -11700 + ((z + 17400) / 17400) * 1500;
  else coast = -10200 + (z / 18000) * 5700;
  if (x < coast) return -30;
  if (z > -22700 && z < -21300 && x < -7600) return -60; // Golden Gate strait
  if (x > -7600 && x < 9000 && z > -30000 && z < -19200) return -10; // central / north bay
  if (x > -1500 && x < 12000 && z > -19200 && z < 19000) return -5; // south bay
  return 60;
}

/**
 * Penetration field on MARINE_GRID from a height function (metres, water <= 0).
 * @param {(x:number, z:number) => number} heightFn
 * @returns {{pen: Float32Array, height: Float32Array}}
 */
export function buildMarineField(heightFn, grid = MARINE_GRID) {
  const n = grid.n;
  const cx = (grid.maxX - grid.minX) / n;
  const cz = (grid.maxZ - grid.minZ) / n;
  const N = n * n;
  const cost = new Float32Array(N);
  const height = new Float32Array(N);
  for (let j = 0; j < n; j++) {
    const z = grid.minZ + (j + 0.5) * cz;
    for (let i = 0; i < n; i++) {
      const x = grid.minX + (i + 0.5) * cx;
      let h = heightFn(x, z);
      if (!Number.isFinite(h)) h = x < -20000 ? -50 : 80;
      height[j * n + i] = h;
      // water is cheap; land costs more (warm air burns fog off) and ridges block it
      cost[j * n + i] = h <= 1 ? 1 : 1.7 + Math.max(0, h - 35) / 28;
    }
  }
  const dist = new Float32Array(N).fill(Infinity);
  // binary min-heap with lazy deletion
  let cap = N * 4;
  let hk = new Float32Array(cap);
  let hv = new Int32Array(cap);
  let size = 0;
  const push = (k, v) => {
    if (size >= cap) {
      cap *= 2;
      const nk = new Float32Array(cap);
      nk.set(hk);
      hk = nk;
      const nv = new Int32Array(cap);
      nv.set(hv);
      hv = nv;
    }
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hk[p] <= k) break;
      hk[i] = hk[p];
      hv[i] = hv[p];
      i = p;
    }
    hk[i] = k;
    hv[i] = v;
  };
  const pop = () => {
    const v = hv[0];
    const lk = hk[--size];
    const lv = hv[size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= size) break;
      if (c + 1 < size && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= lk) break;
      hk[i] = hk[c];
      hv[i] = hv[c];
      i = c;
    }
    hk[i] = lk;
    hv[i] = lv;
    return v;
  };
  for (let j = 0; j < n; j++) {
    dist[j * n] = 0;
    push(0, j * n);
  }
  const diag = Math.hypot(cx, cz);
  const nb = [
    [1, 0, cx],
    [-1, 0, cx],
    [0, 1, cz],
    [0, -1, cz],
    [1, 1, diag],
    [1, -1, diag],
    [-1, 1, diag],
    [-1, -1, diag],
  ];
  while (size > 0) {
    const k = hk[0];
    const v = pop();
    if (k > dist[v]) continue;
    const i = v % n;
    const j = (v - i) / n;
    for (let q = 0; q < 8; q++) {
      const ii = i + nb[q][0];
      const jj = j + nb[q][1];
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const w = jj * n + ii;
      const nd = k + nb[q][2] * 0.5 * (cost[v] + cost[w]);
      if (nd < dist[w]) {
        dist[w] = nd;
        push(nd, w);
      }
    }
  }
  const pen = new Float32Array(N);
  for (let i = 0; i < N; i++) pen[i] = Math.min(1, dist[i] / PEN_SCALE);
  return { pen, height };
}

/** Tiling billow noise: R = large billows (warped fBm), G = fine detail. */
export function buildMarineNoise(seed = 7) {
  const big = normalize01(tileableFbm(NOISE_SIZE, { baseCells: 4, octaves: 5, gain: 0.5, seed, warp: 0.12 }));
  const fine = normalize01(tileableFbm(NOISE_SIZE, { baseCells: 16, octaves: 3, gain: 0.5, seed: seed + 5 }));
  // billowy: fold the large noise a little (cauliflower-ish tops)
  for (let i = 0; i < big.length; i++) big[i] = 1 - Math.pow(1 - big[i], 1.6);
  return { big, fine };
}

function bilinear(arr, n, u, v, wrap) {
  let x = u * n - 0.5;
  let y = v * n - 0.5;
  if (!wrap) {
    x = Math.min(Math.max(x, 0), n - 1);
    y = Math.min(Math.max(y, 0), n - 1);
  }
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const idx = (xx, yy) => {
    if (wrap) {
      xx = ((xx % n) + n) % n;
      yy = ((yy % n) + n) % n;
    } else {
      xx = Math.min(Math.max(xx, 0), n - 1);
      yy = Math.min(Math.max(yy, 0), n - 1);
    }
    return arr[yy * n + xx];
  };
  const a = idx(x0, y0);
  const b = idx(x0 + 1, y0);
  const c = idx(x0, y0 + 1);
  const d = idx(x0 + 1, y0 + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Marine layer controller: owns the textures and the CPU mirror of the density.
 * @param {typeof import('./fog.js').envFogValue} fogValue
 */
export function createMarineLayer(fogValue) {
  const g = MARINE_GRID;
  const n = g.n;
  const noise = buildMarineNoise();
  const noiseData = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    noiseData[i * 4] = Math.round(noise.big[i] * 255);
    noiseData[i * 4 + 1] = Math.round(noise.fine[i] * 255);
    noiseData[i * 4 + 2] = 0;
    noiseData[i * 4 + 3] = 255;
  }
  const noiseTex = new THREE.DataTexture(noiseData, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;

  const maskData = new Uint16Array(n * n * 4);
  const maskTex = new THREE.DataTexture(maskData, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  maskTex.wrapS = maskTex.wrapT = THREE.ClampToEdgeWrapping;
  maskTex.magFilter = maskTex.minFilter = THREE.LinearFilter;
  maskTex.generateMipmaps = false;

  let field = null;
  let source = 'none';

  fogValue.marineMask = maskTex;
  fogValue.marineNoise = noiseTex;
  fogValue.marineBox.set(g.minX, g.minZ, g.maxX, g.maxZ);
  fogValue.marineB.y = 1 / NOISE_PERIOD;

  function setField(f, src) {
    field = f;
    source = src;
    const toHalf = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < n * n; i++) {
      maskData[i * 4] = toHalf(f.pen[i]);
      maskData[i * 4 + 1] = toHalf(Math.max(-1, Math.min(4, f.height[i] / 250)));
      maskData[i * 4 + 2] = 0;
      maskData[i * 4 + 3] = toHalf(1);
    }
    maskTex.needsUpdate = true;
    lastReach = -1;
  }

  let lastReach = -1;
  /** Recompute the xz box that can contain fog for the current reach (ray-march clip). */
  function updateReachBox(reach, edgeW) {
    if (!field || Math.abs(reach - lastReach) < 1e-4) return;
    lastReach = reach;
    const lim = reach + edgeW * 1.2;
    let i0 = n;
    let i1 = -1;
    let j0 = n;
    let j1 = -1;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        if (field.pen[j * n + i] < lim) {
          if (i < i0) i0 = i;
          if (i > i1) i1 = i;
          if (j < j0) j0 = j;
          if (j > j1) j1 = j;
        }
      }
    }
    const cx = (g.maxX - g.minX) / n;
    const cz = (g.maxZ - g.minZ) / n;
    if (i1 < 0) {
      fogValue.marineReach.set(0, 0, 0, 0);
      return;
    }
    const pad = 400;
    fogValue.marineReach.set(
      i0 <= 0 ? -1e7 : g.minX + i0 * cx - pad,
      j0 <= 0 ? -1e7 : g.minZ + j0 * cz - pad,
      i1 >= n - 1 ? 1e7 : g.minX + (i1 + 1) * cx + pad,
      j1 >= n - 1 ? 1e7 : g.minZ + (j1 + 1) * cz + pad,
    );
  }

  const api = {
    get source() {
      return source;
    },
    maskTex,
    noiseTex,
    /** Build the field from a height function (terrain getHeight or the fallback). */
    build(heightFn, src = 'terrain') {
      const t0 = performance.now();
      setField(buildMarineField(heightFn, g), src);
      return performance.now() - t0;
    },
    /**
     * Update shader parameters.
     * @param {number} fog settings.fog (0..1)
     */
    update({ fog, steps, windDrift }) {
      const amount = smoothstep(0.16, 0.95, fog);
      const reach = 0.52 + 0.34 * Math.sqrt(amount); // ~0.64 ≈ Ocean Beach, ~0.8 = mid-Bay
      const edgeW = 0.03;
      fogValue.marineA.set(amount > 0.001 ? (1 / 150 + (1 / 38 - 1 / 150) * amount) * Math.min(1, amount * 8) : 0, 185 + 300 * amount, reach, edgeW);
      fogValue.marineB.x = steps;
      fogValue.marineB.z = windDrift.x;
      fogValue.marineB.w = windDrift.y;
      updateReachBox(reach, edgeW);
      api.amount = amount;
    },
    amount: 0,
    /** CPU mirror of the marine density: 0 (clear) .. 1 (inside thick fog). */
    densityAt(x, y, z) {
      if (!field || fogValue.marineA.x <= 0) return 0;
      const u = (x - g.minX) / (g.maxX - g.minX);
      const v = (z - g.minZ) / (g.maxZ - g.minZ);
      const pen = bilinear(field.pen, n, u, v, false);
      const nu = (x + fogValue.marineB.z) / NOISE_PERIOD;
      const nv = (z + fogValue.marineB.w) / NOISE_PERIOD;
      const nr = bilinear(noise.big, NOISE_SIZE, nu, nv, true);
      const ng = bilinear(noise.fine, NOISE_SIZE, nu, nv, true);
      const A = fogValue.marineA;
      const edge = A.z + (nr - 0.5) * A.w * 2.2;
      const cov = smoothstep(edge, edge - A.w, pen);
      const top = A.y * (0.8 + 0.3 * nr + 0.26 * (ng - 0.5)) * (0.5 + 0.5 * cov);
      if (y > top) return 0;
      return cov * cov * smoothstep(0, 30, top - y + 8);
    },
    /** Approximate horizontal visibility (m) at a point, including the haze. */
    visibilityAt(x, y, z) {
      const d = api.densityAt(x, y, z) * fogValue.marineA.x + fogValue.haze.x * Math.exp(-Math.max(0, y) * fogValue.haze.y);
      return Math.min(100000, 3.9 / Math.max(d, 1e-6));
    },
  };
  return api;
}
