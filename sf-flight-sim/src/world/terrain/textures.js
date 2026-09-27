// GPU textures for the terrain: exact float height grids (vertex fetch), RGBA8 "shade" grids
// (normal.xz, encoded height, ambient-occlusion-ish curvature) for per-pixel lighting/colouring,
// a tileable noise texture and the landcover raster.
import * as THREE from 'three';

/** Float height grid as a R32F texture (NearestFilter unless linear requested & supported). */
export function heightTexture(level, { linear = false } = {}) {
  const tex = new THREE.DataTexture(level.data, level.width, level.height, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Half-float version (always linearly filterable in WebGL2) — fallback for heightTexture. */
export function halfHeightTexture(level) {
  const n = level.data.length;
  const half = new Uint16Array(n);
  for (let k = 0; k < n; k++) half[k] = THREE.DataUtils.toHalfFloat(level.data[k]);
  const tex = new THREE.DataTexture(half, level.width, level.height, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Separable box blur with clamped edges (running sums, O(n)). */
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const inv = 1 / (2 * r + 1);
  for (let j = 0; j < h; j++) {
    const row = j * w;
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += src[row + Math.min(w - 1, Math.max(0, i))];
    for (let i = 0; i < w; i++) {
      tmp[row + i] = acc * inv;
      acc += src[row + Math.min(w - 1, i + r + 1)] - src[row + Math.max(0, i - r)];
    }
  }
  for (let i = 0; i < w; i++) {
    let acc = 0;
    for (let j = -r; j <= r; j++) acc += tmp[Math.min(h - 1, Math.max(0, j)) * w + i];
    for (let j = 0; j < h; j++) {
      out[j * w + i] = acc * inv;
      acc += tmp[Math.min(h - 1, j + r + 1) * w + i] - tmp[Math.max(0, j - r) * w + i];
    }
  }
  return out;
}

/** Height encoding for the shade texture B channel: fine near sea level, coarse up high. */
export function encodeHeight(h) {
  const a = Math.min(Math.abs(h), 1000) / 1000;
  return 0.5 + 0.5 * Math.sign(h) * Math.sqrt(a);
}

/**
 * RGBA8 shade grid for one level: R,G = normal.x/.z * 0.5 + 0.5, B = encodeHeight(h),
 * A = local relief (h - blurred h) mapped to 0..1 (0.5 = flat; valleys < 0.5 < ridges).
 */
export function shadeTexture(level, maxAnisotropy = 1) {
  const { width: w, height: h, data, dx, dz } = level;
  const radius = Math.max(1, Math.round(110 / dx));
  const blur = boxBlur(data, w, h, radius);
  const reliefScale = 1 / 18; // m of relief -> 0.5
  const px = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const jn = j > 0 ? j - 1 : j;
    const js = j < h - 1 ? j + 1 : j;
    const invDz = 1 / ((js - jn) * dz);
    for (let i = 0; i < w; i++) {
      const iw = i > 0 ? i - 1 : i;
      const ie = i < w - 1 ? i + 1 : i;
      const k = j * w + i;
      const dhdx = (data[j * w + ie] - data[j * w + iw]) / ((ie - iw) * dx);
      const dhdz = (data[js * w + i] - data[jn * w + i]) * invDz;
      const inv = 1 / Math.sqrt(dhdx * dhdx + 1 + dhdz * dhdz);
      const o = k * 4;
      px[o] = Math.round((-dhdx * inv * 0.5 + 0.5) * 255);
      px[o + 1] = Math.round((-dhdz * inv * 0.5 + 0.5) * 255);
      px[o + 2] = Math.round(encodeHeight(data[k]) * 255);
      const rel = (data[k] - blur[k]) * reliefScale;
      px[o + 3] = Math.round(Math.min(1, Math.max(0, 0.5 + 0.5 * Math.tanh(rel))) * 255);
    }
  }
  const tex = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  // the CPU copy is only needed for the upload (saves ~20 MB of JS heap)
  tex.onUpdate = () => {
    tex.image = { data: null, width: w, height: h };
    tex.onUpdate = null;
  };
  return tex;
}

// ---------------------------------------------------------------------------------------------
// Tileable value-noise fbm (deterministic)

function hash2(i, j, seed) {
  let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function periodicNoise(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const m = (v) => ((v % period) + period) % period;
  const a = hash2(m(xi), m(yi), seed);
  const b = hash2(m(xi + 1), m(yi), seed);
  const c = hash2(m(xi), m(yi + 1), seed);
  const d = hash2(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(u, v, basePeriod, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicNoise(u * period, v * period, period, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

/** 256^2 RGBA8 repeat-wrapped noise: R,G = fbm (different seeds), B = blotchy fbm, A = fine noise. */
export function noiseTexture(maxAnisotropy = 1, size = 256) {
  const px = new Uint8Array(size * size * 4);
  const stretch = (v, k) => Math.min(1, Math.max(0, 0.5 + (v - 0.5) * k));
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size;
      const v = j / size;
      const o = (j * size + i) * 4;
      px[o] = Math.round(stretch(fbm(u, v, 4, 5, 1), 2.2) * 255);
      px[o + 1] = Math.round(stretch(fbm(u, v, 6, 5, 2), 2.2) * 255);
      px[o + 2] = Math.round(stretch(fbm(u, v, 8, 3, 3), 2.6) * 255);
      px[o + 3] = Math.round(stretch(fbm(u, v, 32, 3, 4), 2.0) * 255);
    }
  }
  const tex = new THREE.DataTexture(px, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Landcover RGBA bytes -> texture (row 0 = north = v 0). */
export function landcoverTexture(lc, maxAnisotropy = 1) {
  const src = lc.rgba ?? lc.data;
  const bytes = src instanceof Uint8Array ? src : new Uint8Array(src.buffer, src.byteOffset, src.byteLength);
  const tex = new THREE.DataTexture(bytes, lc.width, lc.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 1x1 placeholder (no landcover). */
export function blankTexture() {
  const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
}
