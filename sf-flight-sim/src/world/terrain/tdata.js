// Terrain data preparation: GPU textures (height+SDF, normals, imagery, land class),
// the min/max pyramid used by the CDLOD selector and the CPU samplers (height / normal /
// water) that mirror the shader exactly (same inner/outer blend + ocean-floor fade).
//
// Raster convention (ARCHITECTURE §3): texel-center, row 0 = North (minZ), u = (x-minX)/W.

import * as THREE from 'three';

export const INNER_BLEND = 900;     // m: inner -> outer cross-fade width at the inner edge
export const OUTER_BLEND = 4000;    // m: outer -> ocean floor fade width at the outer edge
export const DEEP_FLOOR = -60;      // m: sea floor beyond the data
export const NO_SDF = -2000;        // "far out at sea" when no data

// ---------------------------------------------------------------- half floats
const _f32 = new Float32Array(1);
const _u32 = new Uint32Array(_f32.buffer);
const HBASE = new Uint32Array(512), HSHIFT = new Uint32Array(512);
for (let i = 0; i < 256; ++i) {
  const e = i - 127;
  if (e < -27) { HBASE[i] = 0; HBASE[i | 256] = 0x8000; HSHIFT[i] = 24; HSHIFT[i | 256] = 24; }
  else if (e < -14) { HBASE[i] = 0x400 >> (-e - 14); HBASE[i | 256] = (0x400 >> (-e - 14)) | 0x8000; HSHIFT[i] = -e - 1; HSHIFT[i | 256] = -e - 1; }
  else if (e <= 15) { HBASE[i] = (e + 15) << 10; HBASE[i | 256] = ((e + 15) << 10) | 0x8000; HSHIFT[i] = 13; HSHIFT[i | 256] = 13; }
  else { HBASE[i] = 0x7c00; HBASE[i | 256] = 0xfc00; HSHIFT[i] = 24; HSHIFT[i | 256] = 24; }
}
/** Interleave two Float32 grids into a RG half-float Uint16Array (round to nearest). */
function packRGHalf(a, b, n) {
  const out = new Uint16Array(n * 2);
  const fa = new Float32Array(1), ua = new Uint32Array(fa.buffer);
  for (let i = 0; i < n; i++) {
    let v = a[i]; v = v > 65000 ? 65000 : v < -65000 ? -65000 : v;
    fa[0] = v; let u = ua[0] + 0x1000; let e = (u >>> 23) & 0x1ff;
    out[2 * i] = HBASE[e] + ((u & 0x7fffff) >>> HSHIFT[e]);
    v = b ? b[i] : 0; v = v > 65000 ? 65000 : v < -65000 ? -65000 : v;
    fa[0] = v; u = ua[0] + 0x1000; e = (u >>> 23) & 0x1ff;
    out[2 * i + 1] = HBASE[e] + ((u & 0x7fffff) >>> HSHIFT[e]);
  }
  return out;
}

/** 2x2 box downsample of a Float32 grid (handles odd sizes by clamping). */
function downsample(src, w, h) {
  const w2 = Math.max(1, w >> 1), h2 = Math.max(1, h >> 1);
  const out = new Float32Array(w2 * h2);
  for (let y = 0; y < h2; y++) {
    const y0 = Math.min(h - 1, 2 * y), y1 = Math.min(h - 1, 2 * y + 1);
    for (let x = 0; x < w2; x++) {
      const x0 = Math.min(w - 1, 2 * x), x1 = Math.min(w - 1, 2 * x + 1);
      out[y * w2 + x] = 0.25 * (src[y0 * w + x0] + src[y0 * w + x1] + src[y1 * w + x0] + src[y1 * w + x1]);
    }
  }
  return { data: out, w: w2, h: h2 };
}

/** Nearest/bilinear resample of a grid onto another resolution covering the same rect. */
function resampleGrid(src, sw, sh, dw, dh) {
  if (sw === dw && sh === dh) return src;
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, ((y + 0.5) * sh) / dh - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < dw; x++) {
      const fx = Math.min(sw - 1, Math.max(0, ((x + 0.5) * sw) / dw - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
      const a = src[y0 * sw + x0] * (1 - tx) + src[y0 * sw + x1] * tx;
      const b = src[y1 * sw + x0] * (1 - tx) + src[y1 * sw + x1] * tx;
      out[y * dw + x] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

/** Signed distance (m, + land) from a height grid (h > 0 = land) — 2-pass exact EDT (Felzenszwalb). */
function sdfFromHeights(h, w, hh, cell) {
  const INF = 1e20;
  const edt = (inside) => {
    const f = new Float64Array(w * hh);
    for (let i = 0; i < w * hh; i++) f[i] = (h[i] > 0) === inside ? 0 : INF; // distance to the set where cond holds
    const n = Math.max(w, hh), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
    const pass = (len, get, set) => {
      for (let q = 0; q < len; q++) g[q] = get(q);
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < len; q++) {
        let s;
        for (;;) { const r = v[k]; s = ((g[q] + q * q) - (g[r] + r * r)) / (2 * q - 2 * r); if (s <= z[k] && k > 0) k--; else break; }
        if (s <= z[k]) { k = 0; v[0] = q; z[0] = -INF; z[1] = INF; continue; }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + g[r]; }
      for (let q = 0; q < len; q++) set(q, d[q]);
    };
    for (let x = 0; x < w; x++) pass(hh, (q) => f[q * w + x], (q, val) => { f[q * w + x] = val; });
    for (let y = 0; y < hh; y++) pass(w, (q) => f[y * w + q], (q, val) => { f[y * w + q] = val; });
    return f;
  };
  const toLand = edt(true), toWater = edt(false);
  const out = new Float32Array(w * hh);
  for (let i = 0; i < w * hh; i++) out[i] = h[i] > 0 ? Math.sqrt(toWater[i]) * cell - 0.5 * cell : -(Math.sqrt(toLand[i]) * cell - 0.5 * cell);
  return out;
}

// ---------------------------------------------------------------- inland water
/**
 * Water texels (h < -0.5) not connected (4-neighbour) to the raster edge are inland lakes /
 * reservoirs / ponds that a sea-level hydro-flattening pushed down to -1 m, which would render
 * as deep pits. Fill each such component flat at its lowest shore height (in place, so every
 * consumer of the shared height array sees the fix). Returns the number of filled texels.
 */
function fillInlandWater(g) {
  const { cols: w, rows: h, data } = g;
  const n = w * h;
  const state = new Uint8Array(n); // 1 = sea water, 2 = processed lake
  const q = new Int32Array(n);
  let qt = 0;
  const seed = (i) => { if (data[i] < -0.5 && !state[i]) { state[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  for (let qh = 0; qh < qt; qh++) {
    const i = q[qh], x = i % w;
    if (x > 0) seed(i - 1);
    if (x < w - 1) seed(i + 1);
    if (i >= w) seed(i - w);
    if (i < n - w) seed(i + w);
  }
  let filled = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (data[s0] >= -0.5 || state[s0]) continue;
    // flood this lake component (reuse q as the component list)
    let ct = 0, shore = Infinity;
    state[s0] = 2; q[ct++] = s0;
    for (let k = 0; k < ct; k++) {
      const i = q[k], x = i % w;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < n - w ? i + w : -1];
      for (const j of nb) {
        if (j < 0) continue;
        if (data[j] < -0.5) { if (!state[j]) { state[j] = 2; q[ct++] = j; } }
        else if (data[j] < shore) shore = data[j];
      }
    }
    if (!Number.isFinite(shore)) continue;
    const level = Math.max(0.35, shore - 0.15);
    for (let k = 0; k < ct; k++) data[q[k]] = level;
    filled += ct;
  }
  return filled;
}

// ---------------------------------------------------------------- grids + CPU sampling
function makeGrid(src) {
  if (!src || !src.data || !src.cols) return null;
  const g = {
    cols: src.cols, rows: src.rows, minX: src.minX, minZ: src.minZ, maxX: src.maxX, maxZ: src.maxZ,
    data: src.data,
  };
  g.dx = (g.maxX - g.minX) / g.cols;
  g.dz = (g.maxZ - g.minZ) / g.rows;
  g.texel = Math.max(g.dx, g.dz);
  return g;
}

/** Bilinear (texel-center) sample of a Float32 grid. */
export function gridSample(g, arr, x, z) {
  let fx = (x - g.minX) / g.dx - 0.5, fz = (z - g.minZ) / g.dz - 0.5;
  const cm = g.cols - 1, rm = g.rows - 1;
  fx = fx < 0 ? 0 : fx > cm ? cm : fx;
  fz = fz < 0 ? 0 : fz > rm ? rm : fz;
  const x0 = Math.floor(fx), z0 = Math.floor(fz);
  const x1 = x0 < cm ? x0 + 1 : cm, z1 = z0 < rm ? z0 + 1 : rm;
  const tx = fx - x0, tz = fz - z0;
  const r0 = z0 * g.cols, r1 = z1 * g.cols;
  const a = arr[r0 + x0] + (arr[r0 + x1] - arr[r0 + x0]) * tx;
  const b = arr[r1 + x0] + (arr[r1 + x1] - arr[r1 + x0]) * tx;
  return a + (b - a) * tz;
}

function smooth01(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
/** distance (m) from (x,z) to the nearest edge of grid rect (negative outside) minus a 1-texel margin */
function edgeDist(g, x, z) {
  return Math.min(x - g.minX, g.maxX - x, z - g.minZ, g.maxZ - z) - g.texel;
}

// ---------------------------------------------------------------- textures
function hsTexture(g, sdf) {
  // RG16F (height, sdf) with a CPU box-filtered mip chain (float render targets are not
  // guaranteed for generateMipmap on half floats).
  const mipmaps = [];
  let hw = g.cols, hh = g.rows, hd = g.data, sd = sdf;
  for (;;) {
    mipmaps.push({ data: packRGHalf(hd, sd, hw * hh), width: hw, height: hh });
    if (hw === 1 && hh === 1) break;
    const a = downsample(hd, hw, hh);
    const b = sd ? downsample(sd, hw, hh) : null;
    hd = a.data; sd = b ? b.data : null; hw = a.w; hh = a.h;
  }
  const t = new THREE.DataTexture(mipmaps[0].data, g.cols, g.rows, THREE.RGFormat, THREE.HalfFloatType);
  t.mipmaps = mipmaps;
  t.internalFormat = 'RG16F';
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function normalTexture(g) {
  // RG8: world normal x,z * 0.5 + 0.5 (y reconstructed). Central differences on the Float32 grid.
  const { cols: w, rows: h, data } = g;
  const out = new Uint8Array(w * h * 2);
  const idx2 = 1 / (2 * g.dx), idz2 = 1 / (2 * g.dz);
  for (let y = 0; y < h; y++) {
    const ym = (y > 0 ? y - 1 : 0) * w, yp = (y < h - 1 ? y + 1 : h - 1) * w, yr = y * w;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
      const sx = (data[yr + xp] - data[yr + xm]) * idx2;
      const sz = (data[yp + x] - data[ym + x]) * idz2;
      const il = 1 / Math.sqrt(sx * sx + sz * sz + 1);
      const o = (yr + x) * 2;
      out[o] = Math.round((-sx * il * 0.5 + 0.5) * 255);
      out[o + 1] = Math.round((-sz * il * 0.5 + 0.5) * 255);
    }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function imageryTexture(img, maxAniso) {
  if (!img || !img.image) return null;
  const src = img.image;
  const t = src.data ? new THREE.DataTexture(src.data, src.width, src.height, THREE.RGBAFormat) : new THREE.Texture(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

function landclassTexture(lc) {
  if (!lc || !lc.data) return null;
  const t = new THREE.DataTexture(lc.data, lc.cols, lc.rows, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.unpackAlignment = 1;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function dummy(format, type, data) {
  const t = new THREE.DataTexture(data, 1, 1, format, type);
  t.needsUpdate = true;
  return t;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * Build everything the terrain + water need from engine.data (any field may be missing).
 * @returns {Promise<object>} td
 */
export async function prepareTerrainData(engine, src, onProgress = () => {}) {
  const td = { ok: false };
  const inner = makeGrid(src?.terrain?.inner);
  const outer = makeGrid(src?.terrain?.outer);
  td.inner = inner; td.outer = outer;
  for (const g of [inner, outer]) {
    if (!g) continue;
    const f = fillInlandWater(g);
    if (f) console.info(`[terrain] filled ${f} inland-water texels (${g.cols}x${g.rows}) to their shore level`);
  }

  // SDF: provided (resampled to the height grid) or computed from heights.
  const sdfFor = (g, s) => {
    if (!g) return null;
    if (s && s.data && s.cols) return resampleGrid(s.data, s.cols, s.rows, g.cols, g.rows);
    return sdfFromHeights(g.data, g.cols, g.rows, g.texel);
  };
  onProgress(0.05, 'terrain sdf');
  await tick();
  if (inner) inner.sdf = sdfFor(inner, src?.waterSdf?.inner);
  if (outer) outer.sdf = sdfFor(outer, src?.waterSdf?.outer);

  // Textures
  const maxAniso = engine.renderer.capabilities.getMaxAnisotropy?.() || 1;
  const tex = {};
  onProgress(0.2, 'terrain heights');
  await tick();
  tex.hsI = inner ? hsTexture(inner, inner.sdf) : null;
  tex.hsO = outer ? hsTexture(outer, outer.sdf) : null;
  onProgress(0.45, 'terrain normals');
  await tick();
  tex.nI = inner ? normalTexture(inner) : null;
  tex.nO = outer ? normalTexture(outer) : null;
  onProgress(0.65, 'terrain imagery');
  await tick();
  const img = src?.imagery;
  tex.imgI = imageryTexture(img?.inner, Math.min(16, maxAniso));
  tex.imgO = imageryTexture(img?.outer, Math.min(16, maxAniso));
  td.imgRectI = img?.inner ? img.inner : inner;
  td.imgRectO = img?.outer ? img.outer : outer;
  const lcI = src?.landclass?.inner?.data ? src.landclass.inner : null;
  tex.lcI = landclassTexture(lcI);
  td.lcRectI = lcI;
  const lcO = src?.landclass?.outer?.data ? src.landclass.outer : null;
  tex.lcO = landclassTexture(lcO);
  td.lcRectO = lcO;

  // dummies so samplers are always bound
  const dRG16 = () => { const t = dummy(THREE.RGFormat, THREE.HalfFloatType, new Uint16Array([0xd380 /* -60 */, 0xe7d0 /* -2000 */])); t.internalFormat = 'RG16F'; return t; };
  tex.hsI = tex.hsI || dRG16();
  tex.hsO = tex.hsO || dRG16();
  tex.nI = tex.nI || dummy(THREE.RGFormat, THREE.UnsignedByteType, new Uint8Array([128, 128]));
  tex.nO = tex.nO || dummy(THREE.RGFormat, THREE.UnsignedByteType, new Uint8Array([128, 128]));
  const grey = () => { const t = dummy(THREE.RGBAFormat, THREE.UnsignedByteType, new Uint8Array([90, 96, 80, 255])); t.colorSpace = THREE.SRGBColorSpace; return t; };
  td.hasImgI = !!tex.imgI; td.hasImgO = !!tex.imgO;
  tex.imgI = tex.imgI || grey();
  tex.imgO = tex.imgO || grey();
  td.hasLcI = !!tex.lcI; td.hasLcO = !!tex.lcO;
  tex.lcI = tex.lcI || dummy(THREE.RedFormat, THREE.UnsignedByteType, new Uint8Array([3]));
  tex.lcO = tex.lcO || dummy(THREE.RedFormat, THREE.UnsignedByteType, new Uint8Array([3]));
  td.tex = tex;

  onProgress(0.8, 'terrain bounds');
  await tick();
  buildMinMax(td);
  td.ok = !!(inner || outer);
  onProgress(1, 'terrain');
  return td;
}

// ---------------------------------------------------------------- min/max pyramid
const MM_CELL = 256;       // m, finest min/max cell
const MM_EXTENT = 65536;   // covers [-EXT, EXT]^2
function buildMinMax(td) {
  const n = (2 * MM_EXTENT) / MM_CELL; // 512
  const mn = new Float32Array(n * n).fill(Infinity), mx = new Float32Array(n * n).fill(-Infinity);
  const acc = (g, blendW, skipInner) => {
    if (!g) return;
    const { cols, rows, data } = g;
    for (let r = 0; r < rows; r++) {
      const z = g.minZ + (r + 0.5) * g.dz;
      const cz = Math.floor((z + MM_EXTENT) / MM_CELL);
      if (cz < 0 || cz >= n) continue;
      for (let c = 0; c < cols; c++) {
        const x = g.minX + (c + 0.5) * g.dx;
        if (skipInner && skipInner(x, z)) continue;
        const cx = Math.floor((x + MM_EXTENT) / MM_CELL);
        if (cx < 0 || cx >= n) continue;
        const v = data[r * cols + c], i = cz * n + cx;
        if (v < mn[i]) mn[i] = v;
        if (v > mx[i]) mx[i] = v;
      }
    }
  };
  const I = td.inner, O = td.outer;
  acc(I);
  // outer texels fully inside the inner core (beyond the blend band) don't contribute
  acc(O, 0, I ? (x, z) => edgeDist(I, x, z) > INNER_BLEND + 2 * O.texel : null);
  for (let cz = 0; cz < n; cz++) {
    for (let cx = 0; cx < n; cx++) {
      const i = cz * n + cx;
      const x0 = -MM_EXTENT + cx * MM_CELL, z0 = -MM_EXTENT + cz * MM_CELL;
      // the fade to the ocean floor near/outside the outer edge
      let fadeZone = true;
      if (O) {
        const e = Math.min(edgeDist(O, x0, z0), edgeDist(O, x0 + MM_CELL, z0), edgeDist(O, x0, z0 + MM_CELL), edgeDist(O, x0 + MM_CELL, z0 + MM_CELL));
        fadeZone = e < OUTER_BLEND + MM_CELL;
      } else if (I) {
        const e = Math.min(edgeDist(I, x0, z0), edgeDist(I, x0 + MM_CELL, z0 + MM_CELL), edgeDist(I, x0 + MM_CELL, z0), edgeDist(I, x0, z0 + MM_CELL));
        fadeZone = e < INNER_BLEND + MM_CELL;
      }
      if (fadeZone) { mn[i] = Math.min(mn[i], DEEP_FLOOR); mx[i] = Math.max(mx[i], DEEP_FLOOR); }
      if (mn[i] === Infinity) { mn[i] = DEEP_FLOOR; mx[i] = DEEP_FLOOR; }
      // padding (mip filtering footprint, blending)
      const pad = 3 + 0.03 * (mx[i] - mn[i]);
      mn[i] -= pad; mx[i] += pad;
    }
  }
  // dilate by one cell (mip filter footprints reach into neighbours)
  const dil = (src, fn) => {
    const out = new Float32Array(n * n);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let v = src[z * n + x];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, zz = z + dz;
        if (xx >= 0 && zz >= 0 && xx < n && zz < n) v = fn(v, src[zz * n + xx]);
      }
      out[z * n + x] = v;
    }
    return out;
  };
  const levels = [{ n, min: dil(mn, Math.min), max: dil(mx, Math.max) }];
  while (levels[levels.length - 1].n > 1) {
    const p = levels[levels.length - 1], m = p.n >> 1;
    const a = new Float32Array(m * m), b = new Float32Array(m * m);
    for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) {
      const i0 = 2 * z * p.n + 2 * x, i1 = i0 + 1, i2 = i0 + p.n, i3 = i2 + 1;
      a[z * m + x] = Math.min(p.min[i0], p.min[i1], p.min[i2], p.min[i3]);
      b[z * m + x] = Math.max(p.max[i0], p.max[i1], p.max[i2], p.max[i3]);
    }
    levels.push({ n: m, min: a, max: b });
  }
  td.minmax = { cell: MM_CELL, extent: MM_EXTENT, levels };
}

/**
 * Conservative [min, max] terrain height inside the square (x0, z0, size). Writes into out.
 * Areas outside the pyramid are ocean floor.
 */
export function boundsOf(td, x0, z0, size, out) {
  const mm = td.minmax;
  if (!mm) { out[0] = DEEP_FLOOR; out[1] = DEEP_FLOOR; return out; }
  const E = mm.extent;
  if (x0 >= E || z0 >= E || x0 + size <= -E || z0 + size <= -E) { out[0] = DEEP_FLOOR - 3; out[1] = DEEP_FLOOR + 3; return out; }
  let li = 0, cell = mm.cell;
  while (cell < size && li < mm.levels.length - 1) { cell *= 2; li++; }
  const L = mm.levels[li];
  const c0 = Math.max(0, Math.floor((x0 + E) / cell)), c1 = Math.min(L.n - 1, Math.floor((x0 + size - 1e-3 + E) / cell));
  const r0 = Math.max(0, Math.floor((z0 + E) / cell)), r1 = Math.min(L.n - 1, Math.floor((z0 + size - 1e-3 + E) / cell));
  let a = Infinity, b = -Infinity;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const i = r * L.n + c;
    if (L.min[i] < a) a = L.min[i];
    if (L.max[i] > b) b = L.max[i];
  }
  // partially outside the pyramid -> include the ocean floor
  if (x0 < -E || z0 < -E || x0 + size > E || z0 + size > E) { a = Math.min(a, DEEP_FLOOR - 3); b = Math.max(b, DEEP_FLOOR + 3); }
  out[0] = a; out[1] = b;
  return out;
}

/**
 * CPU samplers mirroring the shader's tSampleHS() (inner/outer blend + ocean-floor fade).
 */
export function createSampler(td) {
  const I = td.inner, O = td.outer;
  const hs = (x, z, wantSdf) => {
    let h = DEEP_FLOOR, s = NO_SDF;
    if (O) {
      const wo = smooth01(edgeDist(O, x, z) / OUTER_BLEND);
      if (wo > 0) {
        h += (gridSample(O, O.data, x, z) - h) * wo;
        if (wantSdf && O.sdf) s += (gridSample(O, O.sdf, x, z) - s) * wo;
      }
    }
    if (I) {
      const wi = smooth01(edgeDist(I, x, z) / (O ? INNER_BLEND : OUTER_BLEND));
      if (wi > 0) {
        h += (gridSample(I, I.data, x, z) - h) * wi;
        if (wantSdf && I.sdf) s += (gridSample(I, I.sdf, x, z) - s) * wi;
      }
    }
    return wantSdf ? s : h;
  };
  const getHeight = (x, z) => hs(x, z, false);
  const getSdf = (x, z) => hs(x, z, true);
  const getNormal = (x, z, out = new THREE.Vector3()) => {
    const e = I && edgeDist(I, x, z) > 0 ? I.texel : O ? O.texel : 10;
    const sx = (getHeight(x + e, z) - getHeight(x - e, z)) / (2 * e);
    const sz = (getHeight(x, z + e) - getHeight(x, z - e)) / (2 * e);
    return out.set(-sx, 1, -sz).normalize();
  };
  const hasSdf = !!((I && I.sdf) || (O && O.sdf));
  // only sea-level water is 'water' (inland lakes are flat ground at their surface level)
  const isWater = (x, z) => getHeight(x, z) < 0.2 && (hasSdf ? getSdf(x, z) < 0 : true);
  return { getHeight, getNormal, isWater, getSdf };
}
