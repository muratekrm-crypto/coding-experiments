// Karl the Fog: a 2D field (fog-top height + density) shaped by the REAL terrain.
// Pure JS (no three.js) so Vitest can calibrate it against public/data/terrain.bin.
//
// Model (per settings.fog level):
//  1. The terrain is sampled on a 250 m grid that reaches far into the Pacific.
//  2. "Open ocean" = water connected to the west edge through cells at least 1.2 km from land.
//     The Golden Gate (≈1.6 km wide) breaks that connectivity, so the Bay is NOT a source.
//  3. Fog advances from the open ocean (weighted Dijkstra). Path weight per metre: 1 over water,
//     `land` over land, plus a strong south-of-the-city penalty on the Bay side (San Bruno
//     Mountain shields SFO). Fog never enters a cell whose ground is above its local top.
//  4. Fog top = T0 * exp(-D / L) - c. Thinning with distance makes it pour through the Gate as a
//     river that fades out in the central Bay, while staying thick on the coast.
//  5. Golden Gate cap (art direction): near the bridge the top is capped (`gate`, rising 55 m/km
//     away from the bridge). It is applied as a distance FLOOR inside the Dijkstra, so the fog
//     downstream of the Gate stays thinner than at the bridge (no bump behind the cap).
//  6. Blocked coastal cells (cliffs) inherit the neighbouring top so the fog hugs the shore;
//     the terrain itself hides the part of the fog surface that lies underground.
//
// Calibration targets (CONTRACTS.md "Requirements learned"):
//   0.35 coast only (offshore bank, Ocean Beach, Lands End, W edge of Sunset/Richmond, tongue in the
//        strait W of the bridge); Bay, downtown, SFO, East Bay clear.
//   0.6  through the Gate under the deck (towers out), covers Sunset/Richmond/Presidio, reaches Alcatraz.
//   0.85–1 blanket over SF and the central Bay, towers (GG, Sutro, downtown) poke through; SFO clear.

/** Grid covering the map plus a wide Pacific margin (cell = 250 m). minZ = north edge. */
export const FOG_GRID = Object.freeze({ minX: -64000, minZ: -64000, size: 104000, n: 416 });

/** Golden Gate Bridge mid-span (local m) — centre of the gate cap. */
export const GATE = Object.freeze({ x: -8791, z: -22042, r0: 500, slope: 0.055 });

/**
 * Level keyframes. T0: top at the open-ocean source (m); L: thinning length (m of path);
 * c: offset (m) so the fog ends at a finite distance; land: path weight over land;
 * gate: cap of the top at the Golden Gate Bridge (m); east: extra path weight in the warm central
 * Bay east of the bridge (keeps downtown clear at mid levels); sigma: extinction at density 1 (1/m).
 */
export const FOG_LEVELS = Object.freeze([
  { level: 0.0, T0: 0, L: 1000, c: 20, land: 3.0, gate: -60, east: 4, sigma: 0.016 },
  { level: 0.12, T0: 70, L: 1100, c: 20, land: 3.0, gate: -60, east: 4, sigma: 0.016 },
  { level: 0.25, T0: 115, L: 1600, c: 18, land: 2.2, gate: -45, east: 4, sigma: 0.018 },
  { level: 0.35, T0: 140, L: 2600, c: 16, land: 1.45, gate: -30, east: 4, sigma: 0.02 },
  { level: 0.5, T0: 160, L: 5000, c: 10, land: 1.2, gate: 30, east: 3, sigma: 0.022 },
  { level: 0.6, T0: 175, L: 8000, c: 6, land: 1.05, gate: 52, east: 2.2, sigma: 0.024 },
  { level: 0.75, T0: 175, L: 12000, c: 5, land: 1.08, gate: 115, east: 0.8, sigma: 0.026 },
  { level: 0.85, T0: 195, L: 20000, c: 5, land: 1.03, gate: 165, east: 0.15, sigma: 0.028 },
  { level: 1.0, T0: 210, L: 30000, c: 5, land: 1.0, gate: 180, east: 0, sigma: 0.03 },
]);

/** Interpolated parameters for a fog level 0..1. */
export function fogLevelParams(level) {
  const l = Math.min(1, Math.max(0, level));
  const K = FOG_LEVELS;
  let i = 0;
  while (i < K.length - 2 && K[i + 1].level < l) i++;
  const a = K[i];
  const b = K[i + 1];
  const t = Math.min(1, Math.max(0, (l - a.level) / (b.level - a.level)));
  const out = { level: l };
  for (const k of ['T0', 'L', 'c', 'land', 'gate', 'east', 'sigma']) out[k] = a[k] + (b[k] - a[k]) * t;
  // L interpolates geometrically (spans 1 km .. 30 km)
  out.L = Math.exp(Math.log(a.L) + (Math.log(b.L) - Math.log(a.L)) * t);
  return out;
}

/**
 * Samples the terrain on the fog grid.
 * @param {{getHeight(x,z):number, isWater?(x,z):boolean}} terrain
 * @returns {{ n, minX, minZ, cell, height: Float32Array (max of 2x2 sub-samples), water: Uint8Array }}
 */
export function sampleTerrainGrid(terrain, grid = FOG_GRID) {
  const { n, minX, minZ, size } = grid;
  const cell = size / n;
  const height = new Float32Array(n * n);
  const water = new Uint8Array(n * n);
  const q = cell * 0.25;
  for (let j = 0; j < n; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) {
      const x = minX + (i + 0.5) * cell;
      const hc = terrain.getHeight(x, z);
      let h = hc;
      // ridges matter for blocking: take the max of a few sub-samples on land
      if (hc > -5) {
        h = Math.max(h, terrain.getHeight(x - q, z - q), terrain.getHeight(x + q, z - q), terrain.getHeight(x - q, z + q), terrain.getHeight(x + q, z + q));
      }
      const k = j * n + i;
      height[k] = h;
      const wet = terrain.isWater ? terrain.isWater(x, z) : hc < 0;
      water[k] = wet && hc < 1 ? 1 : 0;
    }
  }
  return { n, minX, minZ, cell, height, water };
}

/** Chamfer distance (m) from every cell to the nearest land cell. */
function distanceToLand(g) {
  const { n, cell, water } = g;
  const INF = 1e12;
  const d = new Float64Array(n * n);
  for (let k = 0; k < n * n; k++) d[k] = water[k] ? INF : 0;
  const a = cell;
  const b = cell * Math.SQRT2;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      let v = d[k];
      if (v === 0) continue;
      if (i > 0) v = Math.min(v, d[k - 1] + a);
      if (j > 0) {
        v = Math.min(v, d[k - n] + a);
        if (i > 0) v = Math.min(v, d[k - n - 1] + b);
        if (i < n - 1) v = Math.min(v, d[k - n + 1] + b);
      }
      d[k] = v;
    }
  }
  for (let j = n - 1; j >= 0; j--) {
    for (let i = n - 1; i >= 0; i--) {
      const k = j * n + i;
      let v = d[k];
      if (v === 0) continue;
      if (i < n - 1) v = Math.min(v, d[k + 1] + a);
      if (j < n - 1) {
        v = Math.min(v, d[k + n] + a);
        if (i < n - 1) v = Math.min(v, d[k + n + 1] + b);
        if (i > 0) v = Math.min(v, d[k + n - 1] + b);
      }
      d[k] = v;
    }
  }
  return d;
}

/**
 * Open-ocean source mask: water cells >= minDist from land, flood-filled from the west edge.
 * Cached on the grid object (independent of the fog level).
 */
export function openOceanMask(g, minDist = 1200) {
  if (g._ocean) return g._ocean;
  const { n } = g;
  const dl = distanceToLand(g);
  const ok = (k) => dl[k] >= minDist;
  const mask = new Uint8Array(n * n);
  const stack = [];
  for (let j = 0; j < n; j++) {
    const k = j * n;
    if (ok(k)) {
      mask[k] = 1;
      stack.push(k);
    }
  }
  while (stack.length) {
    const k = stack.pop();
    const i = k % n;
    const j = (k - i) / n;
    const nb = [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, j > 0 ? k - n : -1, j < n - 1 ? k + n : -1];
    for (const m of nb) {
      if (m >= 0 && !mask[m] && ok(m)) {
        mask[m] = 1;
        stack.push(m);
      }
    }
  }
  g._ocean = mask;
  g._distLand = dl;
  return mask;
}

const smooth01 = (t) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};

/**
 * Path-weight multiplier by position: south of the city on the Bay side (San Bruno Mountain shields
 * SFO: x30 by SFO) and east of the bridge (warm central Bay: 1 + east).
 */
export function regionPenalty(x, z, east) {
  // Pacific side of the peninsula ridge (Pacifica, Daly City coast): the bank may hug the coast
  const bay = smooth01((x + 9000) / 1500);
  const south = 1 + 30 * bay * smooth01((z + 10000) / 8000);
  return south * (1 + east * smooth01((x + 8800) / 6300));
}

// binary min-heap on (key, index)
class Heap {
  constructor(cap) {
    this.k = new Float64Array(cap);
    this.v = new Int32Array(cap);
    this.size = 0;
  }
  push(key, val) {
    if (this.size >= this.k.length) {
      const k2 = new Float64Array(this.k.length * 2);
      const v2 = new Int32Array(this.v.length * 2);
      k2.set(this.k);
      v2.set(this.v);
      this.k = k2;
      this.v = v2;
    }
    let i = this.size++;
    const K = this.k;
    const V = this.v;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= key) break;
      K[i] = K[p];
      V[i] = V[p];
      i = p;
    }
    K[i] = key;
    V[i] = val;
  }
  pop() {
    const K = this.k;
    const V = this.v;
    const topV = V[0];
    this.topKey = K[0];
    const key = K[--this.size];
    const val = V[this.size];
    let i = 0;
    const n = this.size;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && K[c + 1] < K[c]) c++;
      if (K[c] >= key) break;
      K[i] = K[c];
      V[i] = V[c];
      i = c;
    }
    K[i] = key;
    V[i] = val;
    return topV;
  }
}

/**
 * Computes the fog field for one level.
 * @returns {{ top: Float32Array (m, may be negative = no fog), density: Float32Array (0..1),
 *   maxTop:number, box:{minX,minZ,maxX,maxZ}, sigma:number, params }}
 */
export function computeFogField(g, level) {
  const p = fogLevelParams(level);
  const { n, cell, minX, minZ, height, water } = g;
  const N = n * n;
  const top = new Float32Array(N).fill(-100);
  const density = new Float32Array(N);
  const out = { top, density, D: null, maxTop: 0, box: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 }, sigma: p.sigma, params: p };
  if (p.T0 <= 1) return out;
  const ocean = openOceanMask(g);
  const topOf = (D) => p.T0 * Math.exp(-D / p.L) - p.c;
  const D = new Float64Array(N).fill(Infinity);
  const heap = new Heap(N);
  for (let k = 0; k < N; k++) {
    if (ocean[k]) {
      D[k] = 0;
      heap.push(0, k);
    }
  }
  const penalty = new Float32Array(N);
  for (let j = 0; j < n; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) penalty[j * n + i] = regionPenalty(minX + (i + 0.5) * cell, z, p.east);
  }
  // gate cap as a distance floor: D >= the distance at which topOf(D) equals the cap
  const Dfloor = new Float32Array(N);
  for (let j = 0; j < n; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < n; i++) {
      const x = minX + (i + 0.5) * cell;
      const r = Math.hypot(x - GATE.x, z - GATE.z);
      const cap = p.gate + GATE.slope * Math.max(0, r - GATE.r0);
      const ratio = (cap + p.c) / p.T0;
      Dfloor[j * n + i] = ratio >= 1 ? 0 : ratio <= 1e-6 ? 1e9 : -p.L * Math.log(ratio);
    }
  }
  const di = [-1, 1, 0, 0, -1, 1, -1, 1];
  const dj = [0, 0, -1, 1, -1, -1, 1, 1];
  const dl = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
  while (heap.size > 0) {
    const k = heap.pop();
    const dk = heap.topKey;
    if (dk > D[k]) continue;
    if (topOf(dk) < -40) continue; // the fog has died out along this path
    const i = k % n;
    const j = (k - i) / n;
    for (let e = 0; e < 8; e++) {
      const ii = i + di[e];
      const jj = j + dj[e];
      if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const m = jj * n + ii;
      const w = (water[m] ? 1 : p.land) * 0.5 * (penalty[k] + penalty[m]);
      const nd = Math.max(dk + dl[e] * cell * w, Dfloor[m]);
      if (nd >= D[m]) continue;
      // terrain blocking: fog cannot flow into ground above its top
      if (!water[m] && height[m] > topOf(nd) - 4) continue;
      D[m] = nd;
      heap.push(nd, m);
    }
  }
  for (let k = 0; k < N; k++) {
    if (D[k] === Infinity) continue;
    top[k] = Math.max(-100, topOf(D[k]));
  }
  // let the fog hug cliffs: unreached cells next to fog whose ground is above the neighbour top
  // take that top (the terrain hides the part of the surface that is underground)
  for (let pass = 0; pass < 2; pass++) {
    const src = top.slice();
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const k = j * n + i;
        if (D[k] !== Infinity || src[k] > -99) continue;
        let best = -100;
        for (let e = 0; e < 8; e++) best = Math.max(best, src[k + dj[e] * n + di[e]]);
        if (best > 0 && height[k] >= best - 2) top[k] = best;
      }
    }
  }
  let maxTop = 0;
  let bx0 = Infinity;
  let bz0 = Infinity;
  let bx1 = -Infinity;
  let bz1 = -Infinity;
  for (let k = 0; k < N; k++) {
    const t = top[k];
    if (t <= -99) continue;
    const dens = Math.min(1, Math.max(0, (t + 10) / 30));
    density[k] = dens;
    if (dens > 0) {
      if (t > maxTop) maxTop = t;
      const i = k % n;
      const j = (k - i) / n;
      bx0 = Math.min(bx0, i);
      bx1 = Math.max(bx1, i);
      bz0 = Math.min(bz0, j);
      bz1 = Math.max(bz1, j);
    }
  }
  out.maxTop = maxTop;
  out.D = D;
  if (maxTop > 0) {
    // cells on the grid border extend to infinity (clamp-to-edge sampling)
    out.box.minX = bx0 === 0 ? -1e7 : minX + (bx0 - 1) * cell;
    out.box.maxX = bx1 === n - 1 ? 1e7 : minX + (bx1 + 2) * cell;
    out.box.minZ = bz0 === 0 ? -1e7 : minZ + (bz0 - 1) * cell;
    out.box.maxZ = bz1 === n - 1 ? 1e7 : minZ + (bz1 + 2) * cell;
  }
  return out;
}

/**
 * Bilinear sample of a field at world (x, z) -> {top, density}. Matches the GPU's LinearFilter with
 * clamp-to-edge (texel centres at +0.5).
 */
export function sampleField(field, g, x, z, out = { top: -100, density: 0 }) {
  const { n, cell, minX, minZ } = g;
  let fx = (x - minX) / cell - 0.5;
  let fz = (z - minZ) / cell - 0.5;
  fx = Math.min(n - 1, Math.max(0, fx));
  fz = Math.min(n - 1, Math.max(0, fz));
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fz);
  const i1 = Math.min(n - 1, i0 + 1);
  const j1 = Math.min(n - 1, j0 + 1);
  const tx = fx - i0;
  const tz = fz - j0;
  const lerp2 = (A) =>
    (A[j0 * n + i0] * (1 - tx) + A[j0 * n + i1] * tx) * (1 - tz) + (A[j1 * n + i0] * (1 - tx) + A[j1 * n + i1] * tx) * tz;
  out.top = lerp2(field.top);
  out.density = lerp2(field.density);
  return out;
}

// float32 -> float16 bits, table-driven exactly like THREE.DataUtils.toHalfFloat (truncating), in
// pure JS so the worker can pack the GPU texture data without importing three.js.
const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
const _base = new Uint32Array(512);
const _shift = new Uint32Array(512);
for (let i = 0; i < 256; i++) {
  const e = i - 127;
  let b;
  let sh;
  if (e < -27) [b, sh] = [0x0000, 24];
  else if (e < -14) [b, sh] = [0x0400 >> (-e - 14), -e - 1];
  else if (e <= 15) [b, sh] = [(e + 15) << 10, 13];
  else if (e < 128) [b, sh] = [0x7c00, 24];
  else [b, sh] = [0x7c00, 13];
  _base[i] = b;
  _base[i | 0x100] = b | 0x8000;
  _shift[i] = sh;
  _shift[i | 0x100] = sh;
}
/** IEEE half-float bits of v (identical to THREE.DataUtils.toHalfFloat, without the range warning). */
export function toHalf(v) {
  _f32[0] = Math.min(65504, Math.max(-65504, v));
  const f = _u32[0];
  const e = (f >> 23) & 0x1ff;
  return _base[e] + ((f & 0x007fffff) >> _shift[e]);
}

/**
 * Coarse seabed texture data for the water, RGBA half floats on the fog grid: R = height (m),
 * G = open-ocean weight (blurred ~1.5 km so it fades through the Golden Gate), B = distance to the
 * nearest land cell (m: the surf zone needs the SHORE, not just shallow water — the Bay's mudflats
 * are 1–4 m deep kilometres from any beach), A = 1.
 * @returns {Uint16Array} n*n*4
 */
export function buildSeabedData(g) {
  const { n, height } = g;
  const N = n * n;
  const ocean = openOceanMask(g);
  const dl = g._distLand;
  const o = new Float32Array(N);
  for (let k = 0; k < N; k++) o[k] = ocean[k];
  const tmp = new Float32Array(N);
  const R = 5;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < n; j++) {
      let acc = 0;
      for (let i = -R; i <= R; i++) acc += o[j * n + Math.min(n - 1, Math.max(0, i))];
      for (let i = 0; i < n; i++) {
        tmp[j * n + i] = acc / (2 * R + 1);
        acc += o[j * n + Math.min(n - 1, i + R + 1)] - o[j * n + Math.max(0, i - R)];
      }
    }
    for (let i = 0; i < n; i++) {
      let acc = 0;
      for (let j = -R; j <= R; j++) acc += tmp[Math.min(n - 1, Math.max(0, j)) * n + i];
      for (let j = 0; j < n; j++) {
        o[j * n + i] = acc / (2 * R + 1);
        acc += tmp[Math.min(n - 1, j + R + 1) * n + i] - tmp[Math.max(0, j - R) * n + i];
      }
    }
  }
  const data = new Uint16Array(N * 4);
  const one = toHalf(1);
  for (let k = 0; k < N; k++) {
    data[4 * k] = toHalf(Math.max(-500, Math.min(2000, height[k])));
    data[4 * k + 1] = toHalf(Math.min(1, o[k] * 1.4));
    data[4 * k + 2] = toHalf(Math.min(60000, dl[k]));
    data[4 * k + 3] = one;
  }
  return data;
}

/**
 * Packs a field as interleaved half floats (top, density) — one RG half of the fog texture.
 * @returns {Uint16Array} length 2N
 */
export function packField(top, density, out = new Uint16Array(top.length * 2)) {
  for (let k = 0; k < top.length; k++) {
    out[2 * k] = toHalf(top[k]);
    out[2 * k + 1] = toHalf(density[k]);
  }
  return out;
}

/** Half-height (m) of the fog-top ramp — keep in sync with fogShader.js TOP_RAMP. */
export const FIELD_TOP_RAMP = 14;

/**
 * Fog density fraction (0..1) at a point — the same profile the shader integrates:
 * density * clamp((top' - y + a) / 2a, 0, 1) with top' = top * topScale + billow * (noise - 0.5) * density.
 * @param {object} field computeFogField() result (or any {top, density} arrays on the grid)
 * @param {object} g the grid (sampleTerrainGrid)
 * @param {{topScale?:number, billowAt?:(x:number,z:number)=>number, billow?:number}} [opts]
 *   billowAt returns the noise value 0..1 at (x, z) (the GPU's billow texture), billow its amplitude (m)
 */
export function marineDensity(field, g, x, y, z, opts = {}) {
  const s = sampleField(field, g, x, z, _s);
  if (s.density <= 0.002) return 0;
  let top = s.top * (opts.topScale ?? 1);
  if (opts.billowAt) top += (opts.billowAt(x, z) - 0.5) * (opts.billow ?? 0) * s.density;
  const a = FIELD_TOP_RAMP;
  const r = Math.min(1, Math.max(0, (top - y + a) / (2 * a)));
  return s.density * r;
}
const _s = { top: 0, density: 0 };
