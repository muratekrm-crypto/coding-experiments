// Shared helpers for the world module: seeded RNG, value/gradient noise for CPU texture synthesis,
// geometry builders (merged boxes / extrusions) and small maths utilities.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ seeded RNG (mulberry32)
export function rng(seed = 1) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
  f.gauss = () => { let u = 0, v = 0; while (u === 0) u = f(); v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}

// integer hash -> [0,1)
export function hash2(x, y, seed = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + seed * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// Tileable value noise on a period (px, py) lattice
export function vnoise(x, y, px, py, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py;
  const x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Tileable fbm over [0,1)^2 with base frequency f (integer), returns ~[0,1]
export function fbm(u, v, f, oct = 4, seed = 0, gain = 0.5) {
  let sum = 0, amp = 0.5, norm = 0, fr = f;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u * fr, v * fr, fr, fr, seed + o * 17);
    norm += amp; amp *= gain; fr *= 2;
  }
  return sum / norm;
}

// Cellular (Worley F1) tileable noise, returns distance to closest feature point (in cell units) and its id
export function worley(u, v, f, seed = 0, out = {}) {
  const x = u * f, y = v * f;
  const xi = Math.floor(x), yi = Math.floor(y);
  let best = 9, best2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const wx = ((cx % f) + f) % f, wy = ((cy % f) + f) % f;
    const px = cx + hash2(wx, wy, seed), py = cy + hash2(wx, wy, seed + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < best) { best2 = best; best = d; id = hash2(wx, wy, seed + 13); } else if (d < best2) best2 = d;
  }
  out.d = best; out.d2 = best2; out.id = id;
  return out;
}

// ------------------------------------------------------------------ texture helpers
export function dataTexture(data, w, h, { srgb = false, repeat = true, aniso = 8, mips = true, format = THREE.RGBAFormat } = {}) {
  const t = new THREE.DataTexture(data, w, h, format, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mips;
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function canvasTexture(canvas, { srgb = true, repeat = false, aniso = 8, mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.generateMipmaps = mips;
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// height field (Float32Array w*h, tileable) -> tangent-space normal map RGBA bytes
export function heightToNormal(hf, w, h, strength, out) {
  out = out || new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym = ((y - 1 + h) % h) * w, yp = ((y + 1) % h) * w, y0 = y * w;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w, xp = (x + 1) % w;
      const dx = (hf[y0 + xp] - hf[y0 + xm]) * strength;
      const dy = (hf[yp + x] - hf[ym + x]) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y0 + x) * 4;
      out[i] = (-dx * inv * 0.5 + 0.5) * 255;
      out[i + 1] = (dy * inv * 0.5 + 0.5) * 255; // +y up in texture space (three uses OpenGL convention)
      out[i + 2] = (inv * 0.5 + 0.5) * 255;
      out[i + 3] = 255;
    }
  }
  return out;
}

// sRGB <-> linear for colour math on the CPU
export const srgbToLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const linToSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
export function hexToRgb(hex) {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

// ------------------------------------------------------------------ geometry helpers
export function merge(geos) {
  const g = mergeGeometries(geos.filter(Boolean), false);
  for (const x of geos) if (x) x.dispose();
  return g;
}

// Ensures every geometry carries position/normal/uv (+ optional color) so they can be merged.
export function normalizeGeo(g, color) {
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (color) {
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = color[0]; a[i * 3 + 1] = color[1]; a[i * 3 + 2] = color[2]; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

// Box geometry positioned by a matrix; uv scaled in metres (worldUV) so tiling textures stay uniform
export function boxGeo(w, h, d, m, color, uvScale = 1) {
  let g = new THREE.BoxGeometry(w, h, d);
  if (uvScale) {
    // box uvs in metres per face
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (ax > 0.5) uv.setXY(i, z * uvScale, y * uvScale);
      else if (ay > 0.5) uv.setXY(i, x * uvScale, z * uvScale);
      else uv.setXY(i, x * uvScale, y * uvScale);
    }
  }
  if (m) g.applyMatrix4(m);
  return normalizeGeo(g, color);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _e = new THREE.Euler();
// matrix from position + yaw (rotation about +Y) (+ optional pitch/roll)
export function mat(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = 1, sz = 1) {
  _e.set(pitch, yaw, roll, 'YXZ');
  _q.setFromEuler(_e);
  _v.set(x, y, z); _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_v, _q, _s);
}

export function colorArr(hex, mul = 1) {
  const c = new THREE.Color(hex); // three converts hex (sRGB) to linear working space
  return [c.r * mul, c.g * mul, c.b * mul];
}

// Track-frame helper: yaw for an object aligned with the track direction at s (three's rotation.y)
// track heading theta: forward = (sin th, cos th) in (x,z). An object whose local +Z should point forward needs yaw = theta.
export function yawForTheta(theta) { return theta; }
