// Procedural texture synthesis (CPU, typed arrays). All tileable. Colour maps are sRGB, data maps linear.
import * as THREE from 'three';
import { hash2, vnoise, fbm, dataTexture, heightToNormal, rng, clamp, smoothstep, makeCanvas, canvasTexture } from './util.js';

const L2S = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const toByteS = (lin) => Math.round(clamp(L2S(clamp(lin, 0, 1)), 0, 1) * 255);
const toByte = (v) => Math.round(clamp(v, 0, 1) * 255);

// Fast tileable value-noise field (precomputed lattice) for big textures
function makeLattice(f, seed) {
  const a = new Float32Array(f * f);
  for (let i = 0; i < f * f; i++) a[i] = hash2(i % f, (i / f) | 0, seed);
  return a;
}
function latticeNoise(lat, f, x, y) {
  // x,y in lattice units (already scaled), wraps at f
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % f) + f) % f, y0 = ((yi % f) + f) % f, x1 = (x0 + 1) % f, y1 = (y0 + 1) % f;
  const a = lat[y0 * f + x0], b = lat[y0 * f + x1], c = lat[y1 * f + x0], d = lat[y1 * f + x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm over [0,1) with lattices per octave
function makeFbm(baseF, oct, seed) {
  const lats = [];
  for (let o = 0; o < oct; o++) lats.push({ f: baseF << o, lat: makeLattice(baseF << o, seed + o * 31) });
  return (u, v) => {
    let s = 0, a = 0.5, n = 0;
    for (const L of lats) { s += a * latticeNoise(L.lat, L.f, u * L.f, v * L.f); n += a; a *= 0.5; }
    return s / n;
  };
}

// Jittered-grid "stones": for every pixel, nearest feature in a C x C grid (tileable). Returns arrays.
function stoneField(N, C, seed, jitter = 0.85) {
  const d1 = new Float32Array(N * N), id = new Float32Array(N * N), d2 = new Float32Array(N * N);
  const fx = new Float32Array(C * C), fy = new Float32Array(C * C), fr = new Float32Array(C * C), fid = new Float32Array(C * C);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const k = j * C + i;
    fx[k] = i + 0.5 + (hash2(i, j, seed) - 0.5) * jitter;
    fy[k] = j + 0.5 + (hash2(i, j, seed + 1) - 0.5) * jitter;
    fr[k] = 0.25 + 0.5 * Math.pow(hash2(i, j, seed + 2), 1.5);
    fid[k] = hash2(i, j, seed + 3);
  }
  const s = C / N;
  for (let y = 0; y < N; y++) {
    const py = (y + 0.5) * s, cy = Math.floor(py);
    for (let x = 0; x < N; x++) {
      const px = (x + 0.5) * s, cx = Math.floor(px);
      let b = 9, b2 = 9, bid = 0;
      for (let dj = -1; dj <= 1; dj++) {
        const gy = cy + dj, wy = ((gy % C) + C) % C, oy = gy - wy;
        for (let di = -1; di <= 1; di++) {
          const gx = cx + di, wx = ((gx % C) + C) % C, ox = gx - wx;
          const k = wy * C + wx;
          const dx = fx[k] + ox - px, dy = fy[k] + oy - py;
          const d = Math.sqrt(dx * dx + dy * dy) / fr[k];
          if (d < b) { b2 = b; b = d; bid = fid[k]; } else if (d < b2) b2 = d;
        }
      }
      const i = y * N + x;
      d1[i] = b; d2[i] = b2; id[i] = bid;
    }
  }
  return { d1, d2, id };
}

// ------------------------------------------------------------------------------------------- asphalt
// Tile = 2 m. Returns { map (sRGB albedo), normal, rough (R=roughness, G=height, B=stone mask, A=1) }
export function asphaltTextures(N, aniso) {
  const t0 = performance.now();
  const r = rng(11);
  const stones = stoneField(N, Math.round(N / 9), 101);       // ~9 px stones (8.8 mm @ 2048 / 2 m)
  const fines = stoneField(N, Math.round(N / 3.2), 202, 1.0);  // sand-size fines
  const big = makeFbm(8, 4, 303);
  const h = new Float32Array(N * N);
  const alb = new Uint8Array(N * N * 4), rough = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const u = x / N, v = y / N;
    const st = stones.d1[i], sid = stones.id[i];
    const edge = stones.d2[i] - st;
    const stone = smoothstep(1.0, 0.55, st) * smoothstep(0.0, 0.12, edge) * 0.85;
    const fine = smoothstep(1.0, 0.4, fines.d1[i]) * 0.5;
    const m = big(u, v);
    // height: stones protrude, binder fills
    h[i] = stone * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - st * st))) + fine * 0.25 + (m - 0.5) * 0.1;
    // albedo: binder very dark, aggregate mid grey with per-stone variation (some light quartz, some dark basalt)
    const sv = sid < 0.07 ? 0.24 + sid * 1.0 : sid < 0.8 ? 0.085 + (sid - 0.07) * 0.1 : 0.045 + (sid - 0.8) * 0.12;
    const binder = 0.03 + 0.014 * m + fine * 0.03;
    let a = binder + (sv * (0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - st))) - binder) * stone;
    // dust in the low spots (between stones) lightens slightly
    a += (1 - stone) * 0.02 * (fines.id[i]);
    const warm = (sid - 0.5) * 0.012 * stone;
    alb[i * 4] = toByteS(a + warm);
    alb[i * 4 + 1] = toByteS(a + warm * 0.4);
    alb[i * 4 + 2] = toByteS(a * 0.97 - warm * 0.3);
    alb[i * 4 + 3] = 255;
    // roughness: worn stone tops are smoother
    const rg = 0.9 - stone * 0.2 * (0.6 + 0.4 * sid) - fine * 0.05;
    rough[i * 4] = toByte(rg);
    rough[i * 4 + 1] = toByte(h[i]);
    rough[i * 4 + 2] = toByte(stone);
    rough[i * 4 + 3] = 255;
  }
  const nrm = heightToNormal(h, N, N, N / 512 * 2.2);
  const res = {
    map: dataTexture(alb, N, N, { srgb: true, aniso }),
    normal: dataTexture(nrm, N, N, { aniso }),
    rough: dataTexture(rough, N, N, { aniso }),
  };
  console.log(`[world] asphalt ${N}px ${Math.round(performance.now() - t0)} ms`);
  return res;
}

// ------------------------------------------------------------------------------------------- concrete
// Tile = 4 m. Neutral light-grey detail (mean ~0.55 linear) meant to be multiplied by vertex colour.
export function concreteTextures(N, aniso) {
  const t0 = performance.now();
  const low = makeFbm(4, 5, 401), mid = makeFbm(32, 3, 402), grain = makeFbm(N >> 2, 1, 403);
  const pores = stoneField(N, Math.round(N / 14), 404, 1.0);
  const h = new Float32Array(N * N);
  const alb = new Uint8Array(N * N * 4), rough = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / N, v = y / N;
    const l = low(u, v), m = mid(u, v), g = grain(u, v);
    const pore = smoothstep(0.32, 0.12, pores.d1[i]) * (pores.id[i] > 0.55 ? 1 : 0);
    // trowel/form-board streaks (vertical in v)
    const streak = 0.5 + 0.5 * Math.sin((u * 24 + l * 3) * Math.PI * 2) * 0.15;
    let a = 0.5 + (l - 0.5) * 0.22 + (m - 0.5) * 0.12 + (g - 0.5) * 0.08 + (streak - 0.5) * 0.04 - pore * 0.22;
    // occasional water stain darkening
    a *= 1 - 0.12 * smoothstep(0.62, 0.8, low(u * 0.5 + 0.3, v * 0.5));
    h[i] = (g - 0.5) * 0.3 + (m - 0.5) * 0.4 - pore * 0.8;
    alb[i * 4] = toByteS(a * 1.01); alb[i * 4 + 1] = toByteS(a); alb[i * 4 + 2] = toByteS(a * 0.965); alb[i * 4 + 3] = 255;
    rough[i * 4] = toByte(0.82 + (g - 0.5) * 0.12 + pore * 0.1); rough[i * 4 + 1] = toByte(0.5 + h[i]); rough[i * 4 + 2] = 0; rough[i * 4 + 3] = 255;
  }
  const nrm = heightToNormal(h, N, N, N / 512 * 1.2);
  const res = { map: dataTexture(alb, N, N, { srgb: true, aniso }), normal: dataTexture(nrm, N, N, { aniso }), rough: dataTexture(rough, N, N, { aniso }) };
  console.log(`[world] concrete ${N}px ${Math.round(performance.now() - t0)} ms`);
  return res;
}

// ------------------------------------------------------------------------------------------- grass turf
// Tile = 2.5 m. Blades as short random strokes over soil, plus clover/dry patches.
export function grassTextures(N, aniso) {
  const t0 = performance.now();
  const r = rng(77);
  const col = new Float32Array(N * N * 3), h = new Float32Array(N * N);
  const soil = makeFbm(16, 3, 501), patch = makeFbm(4, 3, 502);
  for (let i = 0; i < N * N; i++) {
    const u = (i % N) / N, v = ((i / N) | 0) / N;
    const s = soil(u, v);
    col[i * 3] = 0.06 + s * 0.03; col[i * 3 + 1] = 0.05 + s * 0.025; col[i * 3 + 2] = 0.03 + s * 0.015;
    h[i] = 0;
  }
  const blades = Math.round(N * N * 0.09);
  for (let b = 0; b < blades; b++) {
    let x = r() * N, y = r() * N;
    const len = (0.004 + r() * 0.01) * N, ang = r() * Math.PI * 2;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const p = patch(x / N, y / N);
    const dry = smoothstep(0.55, 0.75, p) * r();
    const lum = 0.55 + r() * 0.6;
    const cr = (0.045 + dry * 0.12) * lum, cg = (0.11 + dry * 0.06) * lum, cb = (0.028 + dry * 0.02) * lum;
    const steps = Math.max(2, Math.round(len));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const xi = ((Math.round(x + dx * k) % N) + N) % N, yi = ((Math.round(y + dy * k) % N) + N) % N;
      const i = yi * N + xi;
      const sh = 0.75 + 0.5 * t; // tip brighter
      col[i * 3] = cr * sh; col[i * 3 + 1] = cg * sh; col[i * 3 + 2] = cb * sh;
      h[i] = 0.3 + 0.7 * t;
    }
  }
  const alb = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { alb[i * 4] = toByteS(col[i * 3]); alb[i * 4 + 1] = toByteS(col[i * 3 + 1]); alb[i * 4 + 2] = toByteS(col[i * 3 + 2]); alb[i * 4 + 3] = 255; }
  const nrm = heightToNormal(h, N, N, N / 512 * 1.0);
  console.log(`[world] grass ${N}px ${Math.round(performance.now() - t0)} ms`);
  return { map: dataTexture(alb, N, N, { srgb: true, aniso }), normal: dataTexture(nrm, N, N, { aniso }) };
}

// ------------------------------------------------------------------------------------------- dirt / sand
export function dirtTextures(N, aniso) {
  const t0 = performance.now();
  const low = makeFbm(8, 5, 601);
  const pebbles = stoneField(N, Math.round(N / 10), 602, 1.0);
  const h = new Float32Array(N * N), alb = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, u = x / N, v = y / N;
    const l = low(u, v);
    const peb = smoothstep(0.55, 0.25, pebbles.d1[i]) * (pebbles.id[i] > 0.6 ? 1 : 0);
    const a = 0.24 + (l - 0.5) * 0.14 + peb * (pebbles.id[i] - 0.75) * 0.5;
    h[i] = l * 0.6 + peb * 0.7;
    alb[i * 4] = toByteS(a * 1.08); alb[i * 4 + 1] = toByteS(a * 0.93); alb[i * 4 + 2] = toByteS(a * 0.74); alb[i * 4 + 3] = 255;
  }
  const nrm = heightToNormal(h, N, N, N / 512 * 1.5);
  console.log(`[world] dirt ${N}px ${Math.round(performance.now() - t0)} ms`);
  return { map: dataTexture(alb, N, N, { srgb: true, aniso }), normal: dataTexture(nrm, N, N, { aniso }) };
}

// ------------------------------------------------------------------------------------------- low-frequency noise (RGBA, linear)
// R,G,B,A = independent fbm fields of different character; 512^2, tile used at many scales in shaders.
export function noiseTexture(N = 512) {
  const a = makeFbm(4, 6, 701), b = makeFbm(8, 5, 702), c = makeFbm(16, 4, 703), d = makeFbm(2, 6, 704);
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    data[i] = toByte(a(u, v)); data[i + 1] = toByte(b(u, v)); data[i + 2] = toByte(c(u, v)); data[i + 3] = toByte(d(u, v));
  }
  // stretch contrast of each channel to ~[0,1]
  for (let ch = 0; ch < 4; ch++) {
    let mn = 255, mx = 0;
    for (let i = ch; i < data.length; i += 4) { mn = Math.min(mn, data[i]); mx = Math.max(mx, data[i]); }
    for (let i = ch; i < data.length; i += 4) data[i] = Math.round(((data[i] - mn) / (mx - mn)) * 255);
  }
  return dataTexture(data, N, N, { aniso: 4 });
}

// ------------------------------------------------------------------------------------------- chain-link fence (alpha)
// Diamond mesh 5 cm, wire 3.5 mm; tile = 0.5 m (texture N px). RGB = galvanised grey, A = coverage.
export function fenceTexture(N = 256) {
  const data = new Uint8Array(N * N * 4);
  const cells = 10; // 10 diamonds per tile -> 5 cm
  const w = 0.035 * cells / 0.5 * 0.5; // wire half-width in cell units
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * cells, v = (y + 0.5) / N * cells;
    // two diagonal wire families
    const d1 = Math.abs(((u + v) % 1 + 1) % 1 - 0.5), d2 = Math.abs(((u - v) % 1 + 1) % 1 - 0.5);
    const cov = Math.max(smoothstep(0.5 - 0.07, 0.5 - 0.03, d1), smoothstep(0.5 - 0.07, 0.5 - 0.03, d2));
    const i = (y * N + x) * 4;
    const g = 0.55 + 0.1 * Math.sin(u * 7.0);
    data[i] = toByteS(g * 0.55); data[i + 1] = toByteS(g * 0.56); data[i + 2] = toByteS(g * 0.58); data[i + 3] = toByte(cov);
  }
  return dataTexture(data, N, N, { srgb: true, aniso: 16 });
}

// ------------------------------------------------------------------------------------------- text / logos (canvas)
export function drawLogo(ctx, text, x, y, w, h, style) {
  const { bg = '#ffffff', fg = '#c8102e', accent = null, font = 'Impact, "Arial Black", Arial, sans-serif', italic = true, stroke = null, shape = 'rect' } = style;
  ctx.save();
  ctx.fillStyle = bg;
  if (shape === 'rect') ctx.fillRect(x, y, w, h);
  if (accent) { ctx.fillStyle = accent; ctx.fillRect(x, y + h * 0.82, w, h * 0.18); ctx.fillRect(x, y, w, h * 0.06); }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = h * 0.62;
  ctx.font = `${italic ? 'italic ' : ''}900 ${size}px ${font}`;
  let tw = ctx.measureText(text).width;
  const maxW = w * 0.9;
  if (tw > maxW) { size *= maxW / tw; ctx.font = `${italic ? 'italic ' : ''}900 ${size}px ${font}`; }
  if (stroke) { ctx.lineWidth = size * 0.08; ctx.strokeStyle = stroke; ctx.strokeText(text, x + w / 2, y + h * 0.47); }
  ctx.fillText(text, x + w / 2, y + h * 0.47);
  ctx.restore();
}
