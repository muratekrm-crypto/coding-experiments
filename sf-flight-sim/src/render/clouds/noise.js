// GPU generation of the tileable 3D noise volumes used by the cloud raymarcher
// (Schneider/Hillaire "Nubis" style) + a tiny full-screen pass helper.
//
//   shape  : 128^3 R8  = Perlin-Worley remapped by a low-frequency Worley fBm (pre-combined,
//            one channel -> cache friendly). Billowy base shape of cumulus / stratocumulus.
//   detail :  32^3 R8  = Worley fBm (3 octaves). Erodes edges (wispy bottoms, cauliflower tops).
//
// Both are rendered slice by slice into WebGL3DRenderTargets (fast on any GPU: ~2M voxels once
// at start-up) and get a full mip chain so distant samples do not alias.

import * as THREE from 'three';

/** Full-screen triangle pass. `render(renderer, material, target, layer)` */
export class FullscreenPass {
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(g, null);
    this.mesh.frustumCulled = false;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(renderer, material, target, layer = 0) {
    this.mesh.material = material;
    renderer.setRenderTarget(target, layer);
    renderer.render(this.mesh, this.camera);
  }
  dispose() { this.mesh.geometry.dispose(); }
}

export const FS_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const NOISE_LIB = /* glsl */ `
precision highp float;
precision highp int;
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(vec3 c, float seed) {
  uvec3 h = pcg3d(uvec3(ivec3(c) + 4096) + uvec3(uint(seed) * 7919u));
  return vec3(h) * (1.0 / 4294967295.0);
}
// Tileable Worley F1 distance (p in [0,1)^3, 'period' cells per tile).
float worley(vec3 p, float period, float seed) {
  vec3 x = p * period, i = floor(x), f = x - i;
  float d = 1e9;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int l = -1; l <= 1; l++) {
    vec3 o = vec3(float(l), float(j), float(k));
    vec3 c = mod(i + o, period);
    vec3 r = o + hash3(c, seed) - f;
    d = min(d, dot(r, r));
  }
  return clamp(sqrt(d), 0.0, 1.0);
}
// Tileable gradient (Perlin) noise, ~[-1,1].
float gnoise(vec3 p, float period, float seed) {
  vec3 x = p * period, i = floor(x), f = x - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float v[8];
  for (int n = 0; n < 8; n++) {
    vec3 o = vec3(float(n & 1), float((n >> 1) & 1), float((n >> 2) & 1));
    vec3 g = normalize(hash3(mod(i + o, period), seed) * 2.0 - 1.0 + 1e-4);
    v[n] = dot(g, f - o);
  }
  return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y),
             mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z) * 1.6;
}
float remap(float v, float a, float b, float c, float d) { return c + (v - a) / (b - a) * (d - c); }
`;

const SHAPE_FRAG = /* glsl */ `
${NOISE_LIB}
uniform float uSlice;
uniform float uSize;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  vec3 p = vec3(floor(gl_FragCoord.xy) + 0.5, uSlice + 0.5) / uSize;
  // Perlin fBm (3 octaves, weights 1, .5, .25)
  float pn = gnoise(p, 4.0, 1.0) + 0.5 * gnoise(p, 8.0, 2.0) + 0.25 * gnoise(p, 16.0, 3.0);
  pn = clamp(pn / 1.75 * 0.5 + 0.5, 0.0, 1.0);
  // Worley fBm at the Perlin base frequency and above
  float w0 = 1.0 - worley(p, 4.0, 11.0);
  float w1 = 1.0 - worley(p, 8.0, 12.0);
  float w2 = 1.0 - worley(p, 16.0, 13.0);
  float w3 = 1.0 - worley(p, 32.0, 14.0);
  float wfbmPW = w0 * 0.625 + w1 * 0.25 + w2 * 0.125;
  float perlinWorley = remap(pn, 0.0, 1.0, wfbmPW, 1.0);        // GPU Pro 7 p.101
  float lowFbm = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  float base = remap(perlinWorley, lowFbm - 1.0, 1.0, 0.0, 1.0);
  // stretch the useful range to 0..1 (8-bit storage)
  base = clamp(remap(base, 0.35, 0.95, 0.0, 1.0), 0.0, 1.0);
  outColor = vec4(base, 0.0, 0.0, 1.0);
}
`;

const DETAIL_FRAG = /* glsl */ `
${NOISE_LIB}
uniform float uSlice;
uniform float uSize;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  vec3 p = vec3(floor(gl_FragCoord.xy) + 0.5, uSlice + 0.5) / uSize;
  float w0 = 1.0 - worley(p, 2.0, 21.0);
  float w1 = 1.0 - worley(p, 4.0, 22.0);
  float w2 = 1.0 - worley(p, 8.0, 23.0);
  float w3 = 1.0 - worley(p, 16.0, 24.0);
  float f0 = w0 * 0.625 + w1 * 0.25 + w2 * 0.125;
  float f1 = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  float f2 = w2 * 0.75 + w3 * 0.25;
  float d = f0 * 0.625 + f1 * 0.25 + f2 * 0.125;
  d = clamp(remap(d, 0.25, 0.9, 0.0, 1.0), 0.0, 1.0);
  outColor = vec4(d, 0.0, 0.0, 1.0);
}
`;

function make3DTarget(size) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, {
    format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
  });
  const t = rt.texture;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return rt;
}

function renderVolume(renderer, fs, frag, size) {
  const rt = make3DTarget(size);
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERTEX, fragmentShader: frag,
    uniforms: { uSlice: { value: 0 }, uSize: { value: size } }, depthTest: false, depthWrite: false,
  });
  // Mip chain is generated only once, after the last slice (three regenerates after every render otherwise).
  for (let z = 0; z < size; z++) {
    rt.texture.generateMipmaps = z === size - 1;
    mat.uniforms.uSlice.value = z;
    fs.render(renderer, mat, rt, z);
  }
  mat.dispose();
  return rt;
}

/** Generates { shape, detail } WebGL3DRenderTargets (use `.texture`). */
export function createNoiseVolumes(renderer, fs, { shapeSize = 128, detailSize = 32 } = {}) {
  const prevRT = renderer.getRenderTarget();
  const shape = renderVolume(renderer, fs, SHAPE_FRAG, shapeSize);
  const detail = renderVolume(renderer, fs, DETAIL_FRAG, detailSize);
  renderer.setRenderTarget(prevRT);
  return { shape, detail };
}
