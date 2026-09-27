// Karl the Fog — the marine layer that pours in from the Pacific.
//
// A terrain-aware "priority flood" computes, for three fog levels (inversion heights), the height of
// the fog TOP over a 300 m grid covering the Bay Area: fog sits at the inversion height over the open
// Pacific, spills through the Golden Gate and over low saddles, thins as it travels over the Bay
// (slowly) and over warm land (quickly), sinks/evaporates down lee slopes, and cannot cross ridges
// that stand above it (Twin Peaks, San Bruno Mtn, Mt Tam hold it back).
//
// Output: RGBA8 map (R/G/B = fog top at the three levels / KARL_TOP_SCALE, A = urban glow factor)
// sampled by the fog shader, plus Float32 arrays for identical CPU queries (marineDensityAt).
// Pure JS (no three.js) — unit-tested with a mock terrain.

export const KARL_TOP_SCALE = 600; // meters represented by 1.0 in the map
export const KARL_SOFT = 35; // soft edge of the fog top (m)

/**
 * Fog levels baked into the map channels. A deeper marine layer is also a stronger onshore flow,
 * so each level has its own inversion height AND penetration (loss per m travelled):
 *   0.35 "fog on the coast": offshore bank, Ocean Beach, Lands End, the western edge of the
 *        Sunset/Richmond and a tongue into the strait west of the bridge; Bay and city clear.
 *   0.6  pours through the Gate around/under the bridge (towers out), covers the Sunset/Richmond/
 *        Presidio, reaches Alcatraz/Angel Island; downtown and SFO clear.
 *   0.9  blanket over most of SF and the central Bay; Sutro Tower, the bridge towers and the
 *        downtown towers poke through.
 */
export const KARL_LEVELS = Object.freeze([
  { fog: 0.35, inversion: 190, lossWater: 0.045, lossLand: 0.11 },
  { fog: 0.6, inversion: 240, lossWater: 0.022, lossLand: 0.035 },
  { fog: 0.9, inversion: 220, lossWater: 0.009, lossLand: 0.018 },
]);

/** Map extent (local meters): the whole modelled area plus open ocean to the west. */
export const KARL_GRID = Object.freeze({ minX: -60000, minZ: -66000, cell: 300, nx: 320, nz: 360 });

/** Defaults for levels that don't set their own. */
export const KARL_PARAMS = Object.freeze({
  lossWater: 0.02, // m of fog top lost per m travelled over the Bay (cold water keeps it)
  lossLand: 0.04, // … over sun-warmed land
  lossDescent: 0.35, // extra loss per m the fog sinks down a lee slope (adiabatic warming)
  minThickness: 12, // thinner than this = no fog
});

/**
 * Open-Pacific test in local meters (SF-specific geography). South of the Golden Gate the Pacific
 * coast runs at x ≈ −12…−10.5 km (Lands End, Ocean Beach, Pacifica) while the Bay never reaches
 * west of x ≈ −7.5 km (Crissy Field); north of the Gate the Marin coast lies west of x ≈ −13 km
 * (Point Bonita) while the strait, Richardson Bay and San Pablo Bay are east of it. Everything
 * else that is wet is Bay water that the fog has to reach by flowing in.
 */
export function isOpenOcean(x, z) {
  if (z < -21000) return x < -13000; // Marin coast (Point Bonita); the strait is Bay water
  if (z < -17000) return x < -11600; // Lands End / Point Lobos; Baker & China Beach are strait water
  return x < -9800; // Ocean Beach, Pacifica, Montara
}

/**
 * Interpolation weights over the three map levels for a (time-modulated) fog value 0..1.2.
 * Below the first level the coastal bank thins and lowers toward nothing; above the last it grows
 * a little thicker (weights may exceed 1).
 */
export function karlLevelWeights(fog, out = [0, 0, 0]) {
  const f = Math.min(Math.max(fog, 0), 1.2);
  const L = KARL_LEVELS;
  out[0] = out[1] = out[2] = 0;
  if (f <= L[0].fog) {
    const t = f / L[0].fog;
    out[0] = t * t * (3 - 2 * t) * t;
  } else if (f <= L[1].fog) {
    const t = (f - L[0].fog) / (L[1].fog - L[0].fog);
    out[0] = 1 - t;
    out[1] = t;
  } else if (f <= L[2].fog) {
    const t = (f - L[1].fog) / (L[2].fog - L[1].fog);
    out[1] = 1 - t;
    out[2] = t;
  } else {
    out[2] = 1 + (f - L[2].fog) * 0.8;
  }
  return out;
}

/**
 * Gentle diurnal cycle of the marine layer (PDT hours): thickest overnight/at dawn, burning back
 * around 14:00, rolling in again in the evening — ±10 % of the slider value, so its meaning holds.
 */
export function karlDiurnal(hours) {
  return 1 - 0.1 * Math.cos((2 * Math.PI * (hours - 14)) / 24);
}

/**
 * Fog extinction coefficient (1/m) inside the layer for settings.fog: visibility ~320 m in the
 * coastal bank down to ~200 m in thick Karl — optically thick from above (a 190 m bank has τ ≈ 2.4).
 */
export function karlSigma(fog) {
  const f = Math.min(Math.max(fog, 0), 1.2);
  return 0.009 + 0.01 * f;
}

// ---- binary max-heap keyed by Float32 values -------------------------------------------
class MaxHeap {
  constructor(capacity) {
    this.idx = new Int32Array(capacity);
    this.key = new Float32Array(capacity);
    this.size = 0;
  }
  push(i, k) {
    if (this.size >= this.idx.length) {
      const ni = new Int32Array(this.idx.length * 2);
      ni.set(this.idx);
      const nk = new Float32Array(this.key.length * 2);
      nk.set(this.key);
      this.idx = ni;
      this.key = nk;
    }
    let n = this.size++;
    const idx = this.idx;
    const key = this.key;
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (key[p] >= k) break;
      idx[n] = idx[p];
      key[n] = key[p];
      n = p;
    }
    idx[n] = i;
    key[n] = k;
  }
  /** Pops the max; returns its index (key in this.lastKey). */
  pop() {
    const idx = this.idx;
    const key = this.key;
    const top = idx[0];
    this.lastKey = key[0];
    const n = --this.size;
    if (n > 0) {
      const li = idx[n];
      const lk = key[n];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && key[r] > key[l] ? r : l;
        if (key[c] <= lk) break;
        idx[i] = idx[c];
        key[i] = key[c];
        i = c;
      }
      idx[i] = li;
      key[i] = lk;
    }
    return top;
  }
}

const NEIGH = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/**
 * Generator that builds the Karl map; yields periodically so the caller can time-slice it.
 * Final value: { grid, tops: Float32Array[3], urban: Float32Array, rgba: Uint8Array }.
 * @param {{getHeight(x:number,z:number):number, isWater?(x:number,z:number):boolean}} terrain
 */
export function* buildKarlMap(terrain, { grid = KARL_GRID, params = KARL_PARAMS, levels = KARL_LEVELS, yieldEvery = 6000 } = {}) {
  const { minX, minZ, cell, nx, nz } = grid;
  const n = nx * nz;
  const heights = new Float32Array(n);
  const water = new Uint8Array(n); // 0 land, 1 bay/lake water, 2 open ocean
  let work = 0;
  for (let j = 0; j < nz; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) {
      const x = minX + (i + 0.5) * cell;
      const h = terrain.getHeight(x, z);
      heights[j * nx + i] = h;
      const wet = terrain.isWater ? terrain.isWater(x, z) && h < 1 : h < 0;
      water[j * nx + i] = wet ? (isOpenOcean(x, z) ? 2 : 1) : 0;
    }
    work += nx;
    if (work >= yieldEvery) {
      work = 0;
      yield;
    }
  }

  const tops = [];
  const heap = new MaxHeap(1 << 16);
  for (const level of levels) {
    const H = level.inversion;
    const lossWater = level.lossWater ?? params.lossWater;
    const lossLand = level.lossLand ?? params.lossLand;
    const lossDescent = level.lossDescent ?? params.lossDescent;
    const top = new Float32Array(n).fill(-1e9);
    heap.size = 0;
    for (let c = 0; c < n; c++) {
      if (water[c] === 2 && heights[c] < H - params.minThickness) {
        top[c] = H;
        heap.push(c, H);
      }
    }
    while (heap.size > 0) {
      const c = heap.pop();
      const tc = heap.lastKey;
      if (tc < top[c]) continue; // stale entry
      const ci = c % nx;
      const cj = (c - ci) / nx;
      const hc = heights[c];
      for (let k = 0; k < 8; k++) {
        const ii = ci + NEIGH[k][0];
        const jj = cj + NEIGH[k][1];
        if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
        const nb = jj * nx + ii;
        if (water[nb] === 2) continue; // ocean cells are seeds already at full height
        const hn = heights[nb];
        const d = cell * NEIGH[k][2];
        let loss = d * (water[nb] ? lossWater : lossLand);
        if (!water[nb] && hc > hn) loss += (hc - Math.max(hn, 0)) * lossDescent;
        const cand = tc - loss;
        if (cand < Math.max(hn, 0) + params.minThickness) continue; // the ground stands above the fog here
        if (cand > top[nb] + 0.01) {
          top[nb] = cand;
          heap.push(nb, cand);
        }
      }
      if (++work >= yieldEvery) {
        work = 0;
        yield;
      }
    }
    for (let c = 0; c < n; c++) if (top[c] < 0) top[c] = 0;
    tops.push(top);
  }

  // urban glow (night underglow of the fog): low, gentle land; the Marin/Headlands parkland is dark
  const urban = new Float32Array(n);
  for (let j = 0; j < nz; j++) {
    const z = minZ + (j + 0.5) * cell;
    for (let i = 0; i < nx; i++) {
      const x = minX + (i + 0.5) * cell;
      const c = j * nx + i;
      const h = heights[c];
      if (water[c]) continue;
      let u = smooth(1, 8, h) * (1 - smooth(90, 200, h));
      if (z < -22500 && x < -4000) u *= 0.35; // Marin
      if (x < -40000 || z < -55000 || z > 35000) u *= 0.3; // outside the metro area
      urban[c] = u;
    }
  }
  // light pollution spreads for kilometres through the fog (and over the water off the city)
  const blurred = boxBlur(boxBlur(urban, nx, nz, 3), nx, nz, 3).map((v) => Math.min(1, v * 1.4));

  const rgba = new Uint8Array(n * 4);
  for (let c = 0; c < n; c++) {
    for (let l = 0; l < 3; l++) rgba[c * 4 + l] = Math.round(Math.min(tops[l][c] / KARL_TOP_SCALE, 1) * 255);
    rgba[c * 4 + 3] = Math.round(Math.min(blurred[c], 1) * 255);
  }
  return { grid, tops, urban: blurred, rgba, heights, water };
}

/** Runs buildKarlMap to completion (tests, manual mode). */
export function buildKarlMapSync(terrain, opts) {
  const it = buildKarlMap(terrain, opts);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

function smooth(a, b, x) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

function boxBlur(src, nx, nz, r) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let s = 0;
      let c = 0;
      for (let k = -r; k <= r; k++) {
        const ii = i + k;
        if (ii < 0 || ii >= nx) continue;
        s += src[j * nx + ii];
        c++;
      }
      tmp[j * nx + i] = s / c;
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let s = 0;
      let c = 0;
      for (let k = -r; k <= r; k++) {
        const jj = j + k;
        if (jj < 0 || jj >= nz) continue;
        s += tmp[jj * nx + i];
        c++;
      }
      out[j * nx + i] = s / c;
    }
  }
  return out;
}

/**
 * CPU mirror of the shader's fog-top lookup: bilinear over the map (clamped at the edges like the
 * GPU texture) blended with the level weights. `billow` (−0.5..0.5 noise × amplitude) is added
 * where fog exists, exactly like the shader.
 */
export function karlTopAt(map, weights, x, z, billow = 0) {
  const { minX, minZ, cell, nx, nz } = map.grid;
  const fx = Math.min(Math.max((x - minX) / cell - 0.5, 0), nx - 1);
  const fz = Math.min(Math.max((z - minZ) / cell - 0.5, 0), nz - 1);
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fz);
  const i1 = Math.min(i0 + 1, nx - 1);
  const j1 = Math.min(j0 + 1, nz - 1);
  const tx = fx - i0;
  const tz = fz - j0;
  let top = 0;
  for (let l = 0; l < 3; l++) {
    const w = weights[l];
    if (!w) continue;
    const t = map.tops[l];
    const a = t[j0 * nx + i0] + (t[j0 * nx + i1] - t[j0 * nx + i0]) * tx;
    const b = t[j1 * nx + i0] + (t[j1 * nx + i1] - t[j1 * nx + i0]) * tx;
    top += w * (a + (b - a) * tz);
  }
  return top + billow * smooth(0, 30, top);
}

/** Fraction (0..1) of full fog density at height y below a fog top (soft top edge). */
export function karlProfile(y, top, soft = KARL_SOFT) {
  return Math.min(Math.max((top - y) / soft, 0), 1);
}
