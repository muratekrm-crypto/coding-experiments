// Cloud noise textures, generated at startup (no baked assets):
//  * base  : tileable 3D Perlin-Worley (Schneider/Hillaire "cloud base shape", pre-combined into one channel), R8
//  * detail: tileable 3D Worley fBm (erosion), R8, 32^3
//  * weather: tileable 2D RGBA8 512^2 — R/G coverage fBm, B fibrous cirrus, A fBm (fog edges, top variation)
//  * blue  : 64x64 blue noise (void-and-cluster, CPU) for ray-start jitter
// Every channel is normalised on the GPU side with percentiles measured from a small calibration render,
// so the shader's coverage remaps work on a known [0,1] distribution.
import * as THREE from 'three';

const VS = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const NOISE_GLSL = /* glsl */ `
precision highp float; precision highp int;
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform int uMode;          // 0 base3D, 1 detail3D, 2 weather2D, 3 calibration
uniform float uSlice, uSize, uMaxCells;
uniform vec4 uLoA, uHiA, uLoB, uHiB;   // normalisation (A: base, detail, wR, wG; B: wB, wA)
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 h3(ivec3 p, uint s) { return vec3(pcg3d(uvec3(p) + uvec3(s * 1013u, s * 7919u + 17u, s * 3571u + 101u))) * (1.0 / 4294967296.0); }
float gc3(ivec3 c, vec3 d, int P, uint s) { return dot(h3(c % P, s) * 2.0 - 1.0, d); }
float gnoise3(vec3 p, int P, uint s) {
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = gc3(i, f, P, s), b = gc3(i + ivec3(1, 0, 0), f - vec3(1, 0, 0), P, s);
  float c = gc3(i + ivec3(0, 1, 0), f - vec3(0, 1, 0), P, s), d = gc3(i + ivec3(1, 1, 0), f - vec3(1, 1, 0), P, s);
  float e = gc3(i + ivec3(0, 0, 1), f - vec3(0, 0, 1), P, s), g = gc3(i + ivec3(1, 0, 1), f - vec3(1, 0, 1), P, s);
  float h = gc3(i + ivec3(0, 1, 1), f - vec3(0, 1, 1), P, s), k = gc3(i + ivec3(1, 1, 1), f - vec3(1, 1, 1), P, s);
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}
float pfbm3(vec3 c, int P, int oct, uint s) {
  float sum = 0.0, amp = 1.0, norm = 0.0;
  for (int o = 0; o < 6; o++) { if (o >= oct) break; sum += amp * gnoise3(c * float(P), P, s + uint(o)); norm += amp; amp *= 0.5; P *= 2; }
  return sum / norm * 0.5 + 0.5;
}
float worley3(vec3 c, int P, uint s) {
  vec3 p = c * float(P); ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i);
  float d = 1e9;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec3 o = ivec3(x, y, z);
    vec3 r = vec3(o) + h3((i + o + P) % P, s) - f;
    d = min(d, dot(r, r));
  }
  return 1.0 - clamp(sqrt(d), 0.0, 1.0);
}
float gc2(ivec2 c, vec2 d, ivec2 P, uint s) { return dot(h3(ivec3(c % P, 7), s).xy * 2.0 - 1.0, d); }
float gnoise2(vec2 p, ivec2 P, uint s) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = gc2(i, f, P, s), b = gc2(i + ivec2(1, 0), f - vec2(1, 0), P, s);
  float c = gc2(i + ivec2(0, 1), f - vec2(0, 1), P, s), d = gc2(i + ivec2(1, 1), f - vec2(1, 1), P, s);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float pfbm2(vec2 c, ivec2 P, int oct, uint s) {
  float sum = 0.0, amp = 1.0, norm = 0.0;
  for (int o = 0; o < 7; o++) { if (o >= oct) break; sum += amp * gnoise2(c * vec2(P), P, s + uint(o)); norm += amp; amp *= 0.5; P *= 2; }
  return sum / norm * 0.5 + 0.5;
}
float baseRaw(vec3 c) {
  float pf = pfbm3(c, 4, 3, 11u);
  float w0 = worley3(c, 4, 21u), w1 = worley3(c, 8, 22u), w2 = worley3(c, 16, 23u);
  float w3 = uMaxCells >= 32.0 ? worley3(c, 32, 24u) : w2;
  float wf = w0 * 0.625 + w1 * 0.25 + w2 * 0.125;
  float pw = wf + pf * (1.0 - wf);                 // remap(perlin, 0, 1, worleyFbm, 1)
  float lowf = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  return (pw - (lowf - 1.0)) / (2.0 - lowf);       // remap(pw, lowFbm - 1, 1, 0, 1)
}
float detailRaw(vec3 c) { return worley3(c, 2, 31u) * 0.625 + worley3(c, 4, 32u) * 0.25 + worley3(c, 8, 33u) * 0.125; }
vec4 weatherRaw(vec2 c) {
  float r = pfbm2(c, ivec2(4), 6, 41u);
  float g = pfbm2(c, ivec2(3), 6, 51u);
  vec2 wv = vec2(pfbm2(c, ivec2(3), 3, 61u), pfbm2(c + 0.37, ivec2(3), 3, 62u)) - 0.5;
  float b = pfbm2(c + wv * 0.12, ivec2(3, 12), 4, 71u);
  float a = pfbm2(c, ivec2(8), 5, 81u);
  return vec4(r, g, b, a);
}
vec4 norm4(vec4 v, vec4 lo, vec4 hi) { return clamp((v - lo) / max(hi - lo, vec4(1e-4)), 0.0, 1.0); }
void main() {
  if (uMode == 0) { vec3 c = vec3(vUv, (uSlice + 0.5) / uSize); oColor = vec4(norm4(vec4(baseRaw(c)), uLoA.xxxx, uHiA.xxxx).x); }
  else if (uMode == 1) { vec3 c = vec3(vUv, (uSlice + 0.5) / uSize); oColor = vec4(norm4(vec4(detailRaw(c)), uLoA.yyyy, uHiA.yyyy).x); }
  else if (uMode == 2) { vec4 w = weatherRaw(vUv); oColor = vec4(norm4(vec4(w.rg, 0.0, 0.0), uLoA.zwzw, uHiA.zwzw).xy, norm4(vec4(w.ba, 0.0, 0.0), uLoB.xyxy, uHiB.xyxy).xy); }
  else {
    // calibration: random sample positions; rows < 32: (base, detail, wR, wG); rows >= 32: (wB, wA, -, -)
    ivec2 px = ivec2(gl_FragCoord.xy);
    vec3 c = h3(ivec3(px, 3), 99u);
    if (px.y < 32) { vec4 w = weatherRaw(c.xy); oColor = vec4(baseRaw(c), detailRaw(c.zxy), w.r, w.g); }
    else { vec4 w = weatherRaw(c.yz); oColor = vec4(w.b, w.a, 0.0, 1.0); }
  }
}`;

export class FullscreenDrawer {
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(g, null); this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  draw(renderer, material, target, layer = 0) {
    this.mesh.material = material;
    renderer.setRenderTarget(target, layer);
    renderer.render(this.scene, this.cam);
  }
  dispose() { this.mesh.geometry.dispose(); }
}

function percentile(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))]; }

/** Generate all cloud noise textures. Returns { base, detail, weather, blue, baseSize, dispose() }. */
export function createNoiseTextures(renderer, { baseSize = 128 } = {}) {
  const fs = new FullscreenDrawer();
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: NOISE_GLSL, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { uMode: { value: 3 }, uSlice: { value: 0 }, uSize: { value: 1 }, uMaxCells: { value: baseSize / 4 },
      uLoA: { value: new THREE.Vector4(0, 0, 0, 0) }, uHiA: { value: new THREE.Vector4(1, 1, 1, 1) },
      uLoB: { value: new THREE.Vector4(0, 0, 0, 0) }, uHiB: { value: new THREE.Vector4(1, 1, 1, 1) } },
  });
  const prevTarget = renderer.getRenderTarget();
  const u = mat.uniforms;

  // --- calibration (percentiles of every channel) ---
  const CW = 128, CH = 64;
  const calRT = new THREE.WebGLRenderTarget(CW, CH, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false });
  fs.draw(renderer, mat, calRT);
  const px = new Uint8Array(CW * CH * 4);
  renderer.readRenderTargetPixels(calRT, 0, 0, CW, CH, px);
  calRT.dispose();
  const chan = (row0, row1, c) => { const a = []; for (let y = row0; y < row1; y++) for (let x = 0; x < CW; x++) a.push(px[(y * CW + x) * 4 + c] / 255); return a.sort((p, q) => p - q); };
  const lohi = (arr, plo = 0.01, phi = 0.99) => { let lo = percentile(arr, plo), hi = percentile(arr, phi); if (!(hi - lo > 0.02)) { lo = 0; hi = 1; } return [lo, hi]; };
  const cBase = lohi(chan(0, 32, 0), 0.02, 0.995), cDet = lohi(chan(0, 32, 1)), cR = lohi(chan(0, 32, 2)), cG = lohi(chan(0, 32, 3));
  const cB = lohi(chan(32, 64, 0)), cA = lohi(chan(32, 64, 1));
  u.uLoA.value.set(cBase[0], cDet[0], cR[0], cG[0]); u.uHiA.value.set(cBase[1], cDet[1], cR[1], cG[1]);
  u.uLoB.value.set(cB[0], cA[0], 0, 0); u.uHiB.value.set(cB[1], cA[1], 1, 1);

  // --- 3D textures ---
  const make3D = (n) => {
    const rt = new THREE.WebGL3DRenderTarget(n, n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false });
    const t = rt.texture;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return rt;
  };
  const baseRT = make3D(baseSize), detailRT = make3D(32);
  u.uMode.value = 0; u.uSize.value = baseSize; u.uMaxCells.value = baseSize / 4;
  for (let z = 0; z < baseSize; z++) { u.uSlice.value = z; fs.draw(renderer, mat, baseRT, z); }
  u.uMode.value = 1; u.uSize.value = 32;
  for (let z = 0; z < 32; z++) { u.uSlice.value = z; fs.draw(renderer, mat, detailRT, z); }

  // --- 2D weather / cirrus noise (mipmapped) ---
  const weatherRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  u.uMode.value = 2;
  fs.draw(renderer, mat, weatherRT);
  renderer.setRenderTarget(prevTarget);
  mat.dispose(); fs.dispose();

  const blue = blueNoiseTexture(64);
  return {
    base: baseRT.texture, detail: detailRT.texture, weather: weatherRT.texture, blue, baseSize,
    calibration: { base: cBase, detail: cDet, r: cR, g: cG, b: cB, a: cA },
    dispose() { baseRT.dispose(); detailRT.dispose(); weatherRT.dispose(); blue.dispose(); },
  };
}

/** Void-and-cluster blue noise (Ulichney 1993), N x N, toroidal Gaussian energy (sigma 1.5). */
export function blueNoise(N = 64, sigma = 1.5) {
  const size = N * N, R = 6, K = 2 * R + 1;
  const w = new Float32Array(K * K);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) w[(y + R) * K + x + R] = Math.exp(-(x * x + y * y) / (2 * sigma * sigma));
  const E = new Float32Array(size), bits = new Uint8Array(size), rank = new Int32Array(size);
  const splat = (idx, s) => {
    const cx = idx % N, cy = (idx / N) | 0;
    for (let y = -R; y <= R; y++) { const row = ((cy + y + N) % N) * N; for (let x = -R; x <= R; x++) E[row + ((cx + x + N) % N)] += s * w[(y + R) * K + x + R]; }
  };
  const argExt = (want, max) => { let best = -1, bv = max ? -Infinity : Infinity; for (let i = 0; i < size; i++) if (bits[i] === want) { const v = E[i]; if (max ? v > bv : v < bv) { bv = v; best = i; } } return best; };
  // deterministic PRNG
  let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  const ones0 = Math.floor(size * 0.1);
  for (let n = 0; n < ones0;) { const i = Math.floor(rnd() * size); if (!bits[i]) { bits[i] = 1; splat(i, 1); n++; } }
  // relax initial pattern
  for (let it = 0; it < size; it++) {
    const c = argExt(1, true); bits[c] = 0; splat(c, -1);
    const v = argExt(0, false); bits[v] = 1; splat(v, 1);
    if (v === c) break;
  }
  const proto = bits.slice(), protoE = E.slice();
  // phase 1: rank the initial ones (remove tightest clusters)
  let ones = ones0;
  for (let r = ones0 - 1; r >= 0; r--) { const c = argExt(1, true); bits[c] = 0; splat(c, -1); rank[c] = r; }
  bits.set(proto); E.set(protoE); ones = ones0;
  // phase 2: fill voids up to half
  for (let r = ones0; r < size / 2; r++) { const v = argExt(0, false); bits[v] = 1; splat(v, 1); rank[v] = r; ones++; }
  // phase 3: invert, rank the remaining zeros by tightest clusters of zeros
  E.fill(0);
  for (let i = 0; i < size; i++) { bits[i] = bits[i] ? 0 : 1; if (bits[i]) splat(i, 1); }
  for (let r = size / 2; r < size; r++) { const c = argExt(1, true); bits[c] = 0; splat(c, -1); rank[c] = r; }
  const out = new Uint8Array(size);
  for (let i = 0; i < size; i++) out[i] = Math.floor((rank[i] + 0.5) / size * 256);
  return out;
}

function blueNoiseTexture(N) {
  const t = new THREE.DataTexture(blueNoise(N), N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false;
  t.unpackAlignment = 1; t.needsUpdate = true; t.name = 'clouds.blueNoise';
  return t;
}
