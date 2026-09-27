// Wave model for the water surface.
//  * Large waves (wind sea > ~28 m + Pacific swell): a handful of Gerstner waves evaluated
//    analytically in the vertex shader (displacement) and per pixel (normals).
//  * Small waves: two periodic "patches" (sizes 1024/36 m and 1024/150 m) re-synthesised every
//    frame on the GPU as a sum of ~48 dispersive sinusoids each (true deep-water dispersion, so
//    the ripples evolve instead of rigidly scrolling). Output RGBA16F (+ mipmaps):
//      R,G = height slopes dh/dx, dh/dz   B = height   A = Jacobian of the choppy displacement
//    (J < 1 = compressed crests -> whitecaps).
// Amplitudes follow a Phillips spectrum normalised to a significant wave height from wind.

import * as THREE from 'three';

const G = 9.81;
export const PATCH_A = 1024 / 36;    // 28.44 m
export const PATCH_B = 1024 / 150;   // 6.827 m
const K_COUNT = 64;

function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Phillips spectrum value (unnormalised) for wave vector (kx,kz), wind dir (wx,wz) unit, Lw = U^2/g. */
function phillips(kx, kz, wx, wz, Lw) {
  const k2 = kx * kx + kz * kz;
  if (k2 < 1e-10) return 0;
  const k = Math.sqrt(k2);
  const c = (kx * wx + kz * wz) / k;
  // directional spreading: mostly downwind, a little crosswind, very little upwind
  const dir = c > 0 ? 0.15 + 0.85 * c * c : 0.15 * (1 - c * c) + 0.02;
  const l = 0.0008; // damp tiny capillaries
  return (Math.exp(-1 / (k2 * Lw * Lw)) / (k2 * k2)) * dir * Math.exp(-k2 * l * l);
}

/**
 * Build the wave set for wind speed U (m/s) toward unit direction (wx, wz).
 * Returns { patchA: Float32Array(4K), patchB, varA, varB, gerstner: [{dx,dz,k,amp,omega,q,phase}], hsWind }
 */
export function buildWaves(U, wx, wz, seed = 1337) {
  U = Math.max(0.5, U);
  const Lw = (U * U) / G;
  const hs = 0.21 * (U * U) / G;         // fully developed significant wave height (open ocean)
  const sigma2Total = (hs / 4) ** 2;      // Hs = 4 sigma
  const rnd = mulberry32(seed);

  // Normalisation: integrate the continuous spectrum on a log-polar grid (k from 2pi/600 to 2pi/0.2)
  let total = 0;
  const NK = 160, NT = 48;
  const k0 = (2 * Math.PI) / 600, k1 = (2 * Math.PI) / 0.2;
  const band = { ger: 0, A: 0, B: 0 };
  for (let i = 0; i < NK; i++) {
    const ka = k0 * (k1 / k0) ** (i / NK), kb = k0 * (k1 / k0) ** ((i + 1) / NK), k = Math.sqrt(ka * kb), dk = kb - ka;
    let s = 0;
    for (let j = 0; j < NT; j++) { const t = (j / NT) * 2 * Math.PI; s += phillips(k * Math.cos(t), k * Math.sin(t), wx, wz, Lw); }
    const v = s * (2 * Math.PI / NT) * k * dk;
    total += v;
    const lam = (2 * Math.PI) / k;
    if (lam > PATCH_A) band.ger += v; else if (lam > PATCH_B / 4 + 0.05 && lam > PATCH_A / 16) band.A += v; else band.B += v;
  }
  const norm = sigma2Total / total;

  const patch = (L, mMin, mMax, targetVar) => {
    const cand = [];
    const dk = (2 * Math.PI) / L;
    for (let n = -mMax; n <= mMax; n++) for (let m = -mMax; m <= mMax; m++) {
      const r = Math.hypot(m, n);
      if (r < mMin || r > mMax) continue;
      const kx = m * dk, kz = n * dk;
      const p = phillips(kx, kz, wx, wz, Lw);
      if (p <= 0) continue;
      cand.push({ kx, kz, e: p * dk * dk, s: Math.pow(p * dk * dk, 0.6) * (0.25 + rnd()) });
    }
    cand.sort((a, b) => b.s - a.s);
    const pick = cand.slice(0, K_COUNT);
    const sumE = pick.reduce((a, c) => a + c.e, 0) || 1;
    const scale = targetVar / sumE; // redistribute the whole band's variance onto the picked waves
    const arr = new Float32Array(K_COUNT * 4);
    let slopeVar = 0;
    pick.forEach((c, i) => {
      const a = Math.sqrt(2 * c.e * scale);
      arr[i * 4] = c.kx; arr[i * 4 + 1] = c.kz; arr[i * 4 + 2] = a; arr[i * 4 + 3] = rnd() * Math.PI * 2;
      slopeVar += 0.5 * a * a * (c.kx * c.kx + c.kz * c.kz);
    });
    return { arr, count: pick.length, slopeVar };
  };
  const A = patch(PATCH_A, 1, 16, band.A * norm);
  const B = patch(PATCH_B, 4, 24, band.B * norm);

  // Gerstner: 5 wind waves sampling the >28 m band around the peak, spread +-35 deg
  const ger = [];
  const gerVar = band.ger * norm;
  const lp = Math.max(30, 2 * Math.PI * Math.SQRT2 * Lw); // Phillips peak wavelength
  const lams = [lp * 1.73, lp * 1.21, lp * 0.93, lp * 0.71, lp * 0.53].map((l) => Math.max(29, l));
  const angs = [-6, 29, -34, 52, -61];
  const w = [0.3, 0.25, 0.2, 0.14, 0.11];
  const base = Math.atan2(wz, wx);
  lams.forEach((lam, i) => {
    const a = base + (angs[i] * Math.PI) / 180;
    const k = (2 * Math.PI) / lam;
    const amp = Math.sqrt(2 * gerVar * w[i]);
    ger.push({ dx: Math.cos(a), dz: Math.sin(a), k, amp, omega: Math.sqrt(G * k), q: 0.55, phase: rnd() * 6.283, swell: 0 });
  });
  return { patchA: A.arr, countA: A.count, patchB: B.arr, countB: B.count, varA: A.slopeVar, varB: B.slopeVar, gerstner: ger, hs };
}

/** Pacific swell (exposure-weighted in the shader): long crests from ~285 deg true. */
export function swellWaves() {
  const mk = (lam, headingFromDeg, amp, phase) => {
    const toRad = ((headingFromDeg + 180) * Math.PI) / 180; // travels toward
    const dx = Math.sin(toRad), dz = -Math.cos(toRad);
    const k = (2 * Math.PI) / lam;
    return { dx, dz, k, amp, omega: Math.sqrt(G * k), q: 0.35, phase, swell: 1 };
  };
  return [mk(230, 286, 0.75, 0.3), mk(160, 275, 0.45, 2.1), mk(120, 296, 0.25, 4.4)];
}

const PATCH_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const PATCH_FRAG = /* glsl */`
precision highp float;
uniform vec4 uWaves[${K_COUNT}];
uniform int uCount;
uniform float uTime;
uniform float uSize;
uniform float uChop;
varying vec2 vUv;
void main() {
  vec2 x = vUv * uSize;
  float h = 0.0, jxx = 0.0, jzz = 0.0, jxz = 0.0;
  vec2 s = vec2(0.0);
  for (int i = 0; i < ${K_COUNT}; i++) {
    if (i >= uCount) break;
    vec4 w = uWaves[i];
    float k = length(w.xy);
    float ph = dot(w.xy, x) - sqrt(9.81 * k) * uTime + w.w;
    float c = cos(ph), sn = sin(ph);
    h += w.z * c;
    s -= w.xy * (w.z * sn);
    vec2 kh = w.xy / k;
    float ac = uChop * w.z * c;
    jxx -= kh.x * w.x * ac; jzz -= kh.y * w.y * ac; jxz -= kh.x * w.y * ac;
  }
  float J = (1.0 + jxx) * (1.0 + jzz) - jxz * jxz;
  gl_FragColor = vec4(s, h, J);
}`;

/** GPU wave patches, re-rendered every frame. */
export class WavePatches {
  constructor(renderer, size = 256) {
    this.renderer = renderer;
    this.size = size;
    const mk = () => {
      const rt = new THREE.WebGLRenderTarget(size, size, {
        type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
        generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
      });
      rt.texture.colorSpace = THREE.NoColorSpace;
      rt.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
      return rt;
    };
    this.rtA = mk();
    this.rtB = mk();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.matA = this._mat(PATCH_A);
    this.matB = this._mat(PATCH_B);
    this.mesh = new THREE.Mesh(geo, this.matA);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.enabledB = true;
  }

  _mat(size) {
    return new THREE.ShaderMaterial({
      vertexShader: PATCH_VERT, fragmentShader: PATCH_FRAG, depthTest: false, depthWrite: false,
      uniforms: { uWaves: { value: Array.from({ length: K_COUNT }, () => new THREE.Vector4()) }, uCount: { value: 0 }, uTime: { value: 0 }, uSize: { value: size }, uChop: { value: 0.9 } },
    });
  }

  setWaves(w) {
    const set = (mat, arr, count) => {
      const v = mat.uniforms.uWaves.value;
      for (let i = 0; i < K_COUNT; i++) v[i].set(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2], arr[i * 4 + 3]);
      mat.uniforms.uCount.value = count;
    };
    set(this.matA, w.patchA, w.countA);
    set(this.matB, w.patchB, w.countB);
  }

  render(time) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    const prevAuto = r.autoClear;
    const prevXr = r.xr?.enabled;
    if (r.xr) r.xr.enabled = false;
    r.autoClear = false;
    this.matA.uniforms.uTime.value = time;
    this.mesh.material = this.matA;
    r.setRenderTarget(this.rtA);
    r.render(this.scene, this.cam);
    if (this.enabledB) {
      this.matB.uniforms.uTime.value = time;
      this.mesh.material = this.matB;
      r.setRenderTarget(this.rtB);
      r.render(this.scene, this.cam);
    }
    r.setRenderTarget(prev);
    r.autoClear = prevAuto;
    if (r.xr) r.xr.enabled = prevXr;
  }

  dispose() { this.rtA.dispose(); this.rtB.dispose(); this.matA.dispose(); this.matB.dispose(); this.mesh.geometry.dispose(); }
}
