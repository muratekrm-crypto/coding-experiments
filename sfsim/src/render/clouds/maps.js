// Ground-bound cloud maps (local frame, fixed to geography), RGBA8 N x N over MAP_X0/Z0 + MAP_SIZE:
//   R = marine-layer presence 0..1 ("Karl the Fog" footprint: advected eastward from the Pacific, channelled
//       over water through the Golden Gate, decaying over warm land, blocked by terrain above the fog top)
//   G = city light (built-up fraction, blurred) for the warm night glow on cloud bases
//   B = terrain height / 1000 (informative), A = 1
import * as THREE from 'three';

export const MAP_X0 = -40000, MAP_Z0 = -40000, MAP_SIZE = 80000, MAP_N = 320;
const CELL = MAP_SIZE / MAP_N;
const GG = { x: -8700, z: -10600 };           // Golden Gate (strait centre)

/** Fog top (m MSL) as a function of presence (shared with the shader: top = FOG_TOP * mix(0.35, 1, p)). */
export const FOG_TOP = 240;
const fogTopOf = (p) => FOG_TOP * (0.35 + 0.65 * p);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Build the maps. `tiles` = engine.data.tiles (optional). Async + chunked so the main thread never blocks long.
 * Returns a THREE.DataTexture.
 */
export async function buildGroundMaps(tiles, { yieldEvery = 40 } = {}) {
  const N = MAP_N, H = new Float32Array(N * N), W = new Float32Array(N * N), B = new Float32Array(N * N);
  const surf = {};
  const ok = !!(tiles && typeof tiles.getHeight === 'function');
  const pause = () => new Promise((r) => setTimeout(r, 0));
  for (let j = 0; j < N; j++) {
    const z = MAP_Z0 + (j + 0.5) * CELL;
    for (let i = 0; i < N; i++) {
      const x = MAP_X0 + (i + 0.5) * CELL, k = j * N + i;
      if (ok) {
        let h = 0, w = 1, b = 0;
        try {
          h = tiles.getHeight(x, z);
          if (typeof tiles.getSurface === 'function') { tiles.getSurface(x, z, surf); w = surf.water; b = surf.builtup; } else w = h < 0.5 ? 1 : 0;
        } catch { h = 0; w = 1; b = 0; }
        H[k] = Number.isFinite(h) ? h : 0; W[k] = Number.isFinite(w) ? w : 1; B[k] = Number.isFinite(b) ? b : 0;
      } else {
        // analytic fallback: ocean west of the coast, the Bay east of the Golden Gate, SF peninsula land between
        const coast = -11300 + 900 * Math.sin(z / 7000);
        const bay = x > -3500 + 0.12 * (z + 10000) || (z < -9800 && x > -9500 && z > -16000);
        const land = x > coast && !bay;
        H[k] = land ? 60 + 180 * smooth(-9500, -6500, x) * smooth(3000, -3000, Math.abs(z + 3500)) : 0;
        W[k] = land ? 0 : 1;
        const d1 = Math.hypot(x + 3000, z + 6500), d2 = Math.hypot(x - 10000, z + 7000), d3 = Math.hypot(x - 500, z - 12000);
        B[k] = land ? Math.max(Math.exp(-d1 / 4000), 0.7 * Math.exp(-d2 / 6000), 0.6 * Math.exp(-d3 / 5000)) : 0;
      }
    }
    if (yieldEvery && j % yieldEvery === yieldEvery - 1) await pause();
  }

  // ---- marine layer: eastward advection sweep ----
  const F = new Float32Array(N * N);
  for (let j = 0; j < N; j++) F[j * N] = 1;
  for (let i = 1; i < N; i++) {
    const x = MAP_X0 + (i + 0.5) * CELL;
    // open ocean keeps the deck; from ~5 km off the coast the stratus thins (coastal + Bay waters)
    const waterDecay = 1 - 0.022 * smooth(-15500, -12500, x);
    for (let j = 0; j < N; j++) {
      const k = j * N + i;
      const up = j > 0 ? F[k - N - 1] : 0, dn = j < N - 1 ? F[k + N - 1] : 0;
      const src = Math.max(F[k - 1], 0.94 * Math.max(up, dn));
      const decay = waterDecay * W[k] + 0.955 * (1 - W[k]);
      const top = fogTopOf(src);
      const block = smooth(top * 0.75, top * 1.05, H[k]);
      F[k] = src * decay * (1 - block);
    }
  }
  if (yieldEvery) await pause();
  // lateral spreading over water (the fog tongue fans out inside the Bay)
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 1; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; F[k] = Math.max(F[k], F[k - N] * (0.965 * W[k] + 0.85 * (1 - W[k])) * (1 - smooth(fogTopOf(F[k - N]) * 0.75, fogTopOf(F[k - N]) * 1.05, H[k]))); }
    for (let j = N - 2; j >= 0; j--) for (let i = 0; i < N; i++) { const k = j * N + i; F[k] = Math.max(F[k], F[k + N] * (0.965 * W[k] + 0.85 * (1 - W[k])) * (1 - smooth(fogTopOf(F[k + N]) * 0.75, fogTopOf(F[k + N]) * 1.05, H[k]))); }
  }
  // east of the Presidio the Bay/downtown air is warmer: the tongue thins out (downtown + East Bay mostly clear)
  for (let i = 0; i < N; i++) {
    const x = MAP_X0 + (i + 0.5) * CELL, k = Math.exp(-Math.max(0, x + 8000) / 6000);
    for (let j = 0; j < N; j++) F[j * N + i] *= k;
  }
  if (yieldEvery) await pause();
  // ---- city light: built-up fraction, box-blurred (~1.3 km) twice ----
  let G = B;
  const r = 3, tmp = new Float32Array(N * N);
  for (let pass = 0; pass < 2; pass++) {
    const out = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {           // horizontal
      let s = 0, n = 0; for (let ii = Math.max(0, i - r); ii <= Math.min(N - 1, i + r); ii++) { s += G[j * N + ii]; n++; }
      tmp[j * N + i] = s / n;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {           // vertical
      let s = 0, n = 0; for (let jj = Math.max(0, j - r); jj <= Math.min(N - 1, j + r); jj++) { s += tmp[jj * N + i]; n++; }
      out[j * N + i] = s / n;
    }
    G = out;
  }
  const data = new Uint8Array(N * N * 4);
  // image row 0 = north (z = MAP_Z0) so that uv.y = (z - MAP_Z0) / MAP_SIZE (flipY off, row 0 at v = 0)
  for (let k = 0; k < N * N; k++) {
    data[k * 4] = Math.round(Math.min(1, Math.max(0, F[k])) * 255);
    data[k * 4 + 1] = Math.round(Math.min(1, G[k] * 1.6) * 255);
    data[k * 4 + 2] = Math.round(Math.min(1, Math.max(0, H[k] / 1000)) * 255);
    data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false;
  tex.needsUpdate = true; tex.name = 'clouds.groundMaps';
  tex.userData.fogAtGate = F[Math.floor((GG.z - MAP_Z0) / CELL) * N + Math.floor((GG.x - MAP_X0) / CELL)];
  tex.userData.fromTerrain = ok;
  return tex;
}

/** Baked copy of the maps (data/clouds/ground.png, written by sandbox/C-bake.md procedure); null when missing. */
export async function loadBakedGroundMaps(path = 'data/clouds/ground.png') {
  try {
    const { fetchImageBitmap } = await import('../../core/net.js');
    const bm = await fetchImageBitmap(path);
    if (!bm || bm.width !== MAP_N || bm.height !== MAP_N) return null;
    const t = new THREE.Texture(bm);
    t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false;
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true; t.name = 'clouds.groundMaps'; t.userData.baked = true;
    return t;
  } catch { return null; }
}
