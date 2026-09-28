// Procedural close-range detail textures (owner: T). Generated at startup, no files.
// Array of 6 tileable 256² layers (RGBA8): r = luminance modulation (0.5 = neutral), g/b = tangent
// normal x/z (0.5 = flat), a = height. Layer order: 0 grass, 1 forest floor, 2 asphalt/concrete,
// 3 sand, 4 rock, 5 bare soil. The shader only adds high frequencies: the imagery keeps the colour.
import * as THREE from 'three';

const N = 256;
export const DETAIL_LAYERS = 6;

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Periodic value-noise lattice of period p (cells), sampled at texel (x, y) of an N² texture. */
function makeNoise(seed, p) {
  const r = rng(seed), g = new Float32Array(p * p);
  for (let i = 0; i < p * p; i++) g[i] = r();
  return (x, y) => {
    const fx = (x / N) * p, fy = (y / N) * p;
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const sx = ax * ax * (3 - 2 * ax), sy = ay * ay * (3 - 2 * ay);
    const x0 = ((ix % p) + p) % p, y0 = ((iy % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], d = g[y1 * p + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
function fbm(seed, p0, oct, gain = 0.5) {
  const ns = []; for (let o = 0; o < oct; o++) ns.push(makeNoise(seed + o * 101, p0 << o));
  return (x, y) => { let s = 0, a = 1, w = 0; for (let o = 0; o < oct; o++) { s += ns[o](x, y) * a; w += a; a *= gain; } return s / w; };
}

function layer(kind) {
  const H = new Float32Array(N * N), Lm = new Float32Array(N * N);
  let bump = 1;
  if (kind === 0) {           // grass: fine blades + clumps
    const f = fbm(11, 32, 3), c = fbm(12, 4, 3), b = makeNoise(13, 128);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, cl = c(x, y);
      H[i] = 0.5 * f(x, y) + 0.5 * b(x, y);
      Lm[i] = 0.5 + 0.28 * (H[i] - 0.5) * 2 + 0.22 * (cl - 0.5) * 2;
    }
    bump = 1.2;
  } else if (kind === 1) {    // forest floor: leaves/needles, dark patches
    const f = fbm(21, 16, 4), s = makeNoise(22, 128), c = fbm(23, 4, 2);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      H[i] = 0.6 * f(x, y) + 0.4 * s(x, y);
      Lm[i] = 0.5 + 0.35 * (H[i] - 0.5) * 2 - 0.2 * Math.max(0, c(x, y) - 0.55) * 4;
    }
    bump = 1.4;
  } else if (kind === 2) {    // asphalt / concrete: grain, patches, fine cracks
    const g = makeNoise(31, 128), g2 = makeNoise(32, 64), p = fbm(33, 4, 3), cr = fbm(34, 8, 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const crack = 1 - Math.min(1, Math.abs(cr(x, y) - 0.5) * 40);
      H[i] = 0.5 * g(x, y) + 0.5 * g2(x, y) - 0.6 * crack;
      Lm[i] = 0.5 + 0.12 * (g(x, y) - 0.5) * 2 + 0.1 * (p(x, y) - 0.5) * 2 - 0.12 * crack;
    }
    bump = 0.35;
  } else if (kind === 3) {    // sand: wind ripples + grain
    const w = fbm(41, 4, 3), g = makeNoise(42, 128);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const rip = Math.sin((y / N) * Math.PI * 2 * 12 + w(x, y) * 9 + (x / N) * Math.PI * 2 * 2) * 0.5 + 0.5;
      H[i] = 0.75 * rip + 0.25 * g(x, y);
      Lm[i] = 0.5 + 0.08 * (rip - 0.5) * 2 + 0.08 * (g(x, y) - 0.5) * 2;
    }
    bump = 0.6;
  } else if (kind === 4) {    // rock: ridged fbm, cracks
    const f = fbm(51, 4, 6, 0.55), r = fbm(52, 8, 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const ridge = 1 - Math.abs(r(x, y) - 0.5) * 2;
      H[i] = 0.65 * f(x, y) + 0.35 * ridge * ridge;
      Lm[i] = 0.5 + 0.3 * (f(x, y) - 0.5) * 2 - 0.15 * Math.pow(ridge, 8);
    }
    bump = 2.2;
  } else {                    // bare soil: clods, small stones
    const f = fbm(61, 8, 4), s = makeNoise(62, 64), st = makeNoise(63, 128);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const stone = Math.max(0, st(x, y) - 0.8) * 5;
      H[i] = 0.55 * f(x, y) + 0.3 * s(x, y) + 0.3 * stone;
      Lm[i] = 0.5 + 0.22 * (f(x, y) - 0.5) * 2 + 0.12 * stone;
    }
    bump = 1.3;
  }
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const hl = H[y * N + ((x + N - 1) % N)], hr = H[y * N + ((x + 1) % N)];
    const hu = H[((y + N - 1) % N) * N + x], hd = H[((y + 1) % N) * N + x];
    let nx = (hl - hr) * bump * 4, nz = (hu - hd) * bump * 4;
    const len = Math.sqrt(nx * nx + nz * nz + 1); nx /= len; nz /= len;
    const o = i * 4;
    out[o] = Math.max(0, Math.min(255, Math.round(Lm[i] * 255)));
    out[o + 1] = Math.round((nx * 0.5 + 0.5) * 255);
    out[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    out[o + 3] = Math.max(0, Math.min(255, Math.round(H[i] * 255)));
  }
  return out;
}

export function createDetailTexture(anisotropy) {
  const data = new Uint8Array(N * N * 4 * DETAIL_LAYERS);
  for (let k = 0; k < DETAIL_LAYERS; k++) data.set(layer(k), k * N * N * 4);
  const t = new THREE.DataArrayTexture(data, N, N, DETAIL_LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/**
 * Landcover class id -> detail params (256×1 RGBA8): r = layer, g = rock-on-steep-slope weight,
 * b = uv scale (x4 in the shader: 64 = 1.0), a = unused. `classes` = tiles.json mask.classes (id -> name).
 */
export function createClassLUT(classes) {
  const d = new Uint8Array(256 * 4);
  const set = (id, layer, rock = 1, scale = 1) => { const o = id * 4; d[o] = layer; d[o + 1] = Math.round(rock * 255); d[o + 2] = Math.round(scale * 64); d[o + 3] = 255; };
  for (let id = 0; id < 256; id++) set(id, 0, 1, 1);                 // default: grass-like
  const esa = { 10: 1, 20: 5, 30: 0, 40: 5, 50: 2, 60: 5, 70: 3, 80: 3, 90: 0, 95: 1, 100: 0 };
  for (const [id, l] of Object.entries(esa)) set(Number(id), l, l === 2 ? 0 : 1, l === 2 ? 1.5 : 1);
  for (const [id, name] of Object.entries(classes || {})) {
    const n = String(name).toLowerCase(), k = Number(id);
    if (!(k >= 0 && k < 256)) continue;
    if (/pav|road|asphalt|concrete|runway|taxi|imperv|built|urban|parking/.test(n)) set(k, 2, 0, 1.5);
    else if (/sand|beach|dune/.test(n)) set(k, 3, 0.5, 1);
    else if (/rock|cliff|stone|quarry/.test(n)) set(k, 4, 1, 0.5);
    else if (/tree|forest|wood|mangrove/.test(n)) set(k, 1, 1, 1);
    else if (/bare|soil|sparse|crop|shrub|dirt/.test(n)) set(k, 5, 1, 1);
    else if (/grass|lawn|golf|park|herb|wetland|moss|meadow/.test(n)) set(k, 0, 1, 1);
  }
  const t = new THREE.DataTexture(d, 256, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
