// Procedural, tileable ground-detail textures generated on the GPU at startup.
//   albedo array (RGBA8, sRGB-free): RGB = albedo modulation around its mean, A = height
//   normal array (RGBA8): RG = tangent-space normal xy * 0.5 + 0.5, B = cavity/AO, A = 1
// One layer per detail material (see MAT below). All noise is periodic in the tile so the
// textures wrap seamlessly; the terrain shader samples them at two world scales.

import * as THREE from 'three';

export const MAT = { GRASS: 0, FOREST: 1, SHRUB: 2, SAND: 3, ROCK: 4, URBAN: 5, SOIL: 6, WETLAND: 7 };
export const MAT_COUNT = 8;

// World tile period (m) of the near sample; must be 1024/n (see terrain shader detail origin).
// depth = bump height (m) represented by height 0..1 (normal strength).
// far = multiplier of the second (mid-distance) sampling scale
export const MAT_PARAMS = [
  { period: 2.56, depth: 0.05, far: 8 },   // grass
  { period: 25.6, depth: 5.0, far: 2 },    // forest canopy (tree crowns)
  { period: 8.0, depth: 0.9, far: 3 },     // shrub / chaparral
  { period: 2.56, depth: 0.025, far: 5 },  // sand
  { period: 6.4, depth: 0.5, far: 4 },     // rock
  { period: 12.8, depth: 0.03, far: 4 },   // urban / paved
  { period: 3.2, depth: 0.04, far: 5 },    // soil / dirt
  { period: 6.4, depth: 0.15, far: 4 },    // wetland / marsh
];

const NOISE = /* glsl */`
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
// periodic value noise, period "per" (integer) in lattice units
float pn(vec2 p, vec2 per) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h21(mod(i, per)), b = h21(mod(i + vec2(1, 0), per)), c = h21(mod(i + vec2(0, 1), per)), d = h21(mod(i + vec2(1, 1), per));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float pn(vec2 p, float per) { return pn(p, vec2(per)); }
float pfbm(vec2 uv, float per, int oct) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * pn(uv * per, per); n += a; per *= 2.0; a *= 0.5; }
  return s / n;
}
float pridge(vec2 uv, float per, int oct) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * (1.0 - abs(pn(uv * per, per) * 2.0 - 1.0)); n += a; per *= 2.0; a *= 0.5; }
  return s / n;
}
// periodic Worley: returns (F1, F2, cell id hash)
vec3 pworley(vec2 uv, float per, float jitter) {
  vec2 p = uv * per; vec2 i = floor(p), f = fract(p);
  float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 c = mod(i + g, per);
    vec2 o = g + 0.5 + (h22(c) - 0.5) * jitter - f;
    float d = dot(o, o);
    if (d < f1) { f2 = f1; f1 = d; id = h21(c + 17.0); } else if (d < f2) f2 = d;
  }
  return vec3(sqrt(f1), sqrt(f2), id);
}
`;

const GEN_FRAG = /* glsl */`
precision highp float;
uniform int uLayer;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 uv = vUv;
  vec3 c = vec3(0.5); float h = 0.5;
  if (uLayer == 0) {            // GRASS: tufts + clumps, green/yellow blade variation
    float fine = pfbm(uv + vec2(0.0, pn(uv * 16.0, 16.0) * 0.02), 96.0, 3);
    float blades = pn(vec2(uv.x * 220.0, uv.y * 60.0), vec2(220.0, 60.0)) * 0.5 + pn(vec2(uv.x * 70.0, uv.y * 240.0) + 3.0, vec2(70.0, 240.0)) * 0.5;
    float clump = pfbm(uv, 6.0, 4);
    float soil = smoothstep(0.34, 0.24, clump + fine * 0.2);
    h = clump * 0.45 + fine * 0.3 + blades * 0.25;
    float lum = 0.72 + 0.5 * (fine * 0.4 + blades * 0.35 + clump * 0.35);
    float hue = pfbm(uv + 0.37, 3.0, 3);
    vec3 tint = mix(vec3(1.08, 1.0, 0.78), vec3(0.9, 1.06, 0.86), smoothstep(0.35, 0.65, hue));
    c = 0.5 * lum * tint;
    c = mix(c, vec3(0.5, 0.44, 0.36) * 0.95, soil * 0.6);
    h *= 1.0 - soil * 0.5;
  } else if (uLayer == 1) {     // FOREST: tree crowns (domes) with dark gaps, per-tree tint
    vec3 w = pworley(uv + (vec2(pn(uv * 8.0, 8.0), pn(uv * 8.0 + 5.0, 8.0)) - 0.5) * 0.02, 5.0, 0.9);
    vec3 w2 = pworley(uv + 0.21, 11.0, 0.9);
    float r1 = 0.62 + 0.25 * w.z;
    float dome = sqrt(max(0.0, 1.0 - (w.x / r1) * (w.x / r1)));
    float dome2 = sqrt(max(0.0, 1.0 - (w2.x / 0.55) * (w2.x / 0.55)));
    float leaf = pfbm(uv, 64.0, 3);
    h = max(dome * (0.75 + 0.25 * w.z), dome2 * 0.55) * (0.85 + 0.3 * leaf);
    float gap = smoothstep(0.08, 0.0, h);
    float lum = 0.45 + 0.75 * h + 0.25 * (leaf - 0.5);
    vec3 tint = mix(vec3(0.9, 1.05, 0.95), vec3(1.12, 1.0, 0.8), w.z);
    tint = mix(tint, vec3(0.85, 0.95, 1.05), step(0.8, w2.z) * 0.6);
    c = 0.5 * lum * tint;
    c *= 1.0 - gap * 0.55;
  } else if (uLayer == 2) {     // SHRUB / chaparral: clumpy bushes with bare soil between
    vec3 w = pworley(uv, 7.0, 0.95);
    float bush = smoothstep(0.62, 0.15, w.x + (pfbm(uv, 24.0, 3) - 0.5) * 0.35);
    float leaf = pfbm(uv, 80.0, 3);
    h = bush * (0.7 + 0.3 * leaf);
    vec3 soilC = vec3(1.18, 1.05, 0.86) * (0.9 + 0.2 * pfbm(uv + 3.0, 40.0, 3));
    vec3 bushC = mix(vec3(0.82, 0.95, 0.8), vec3(0.95, 0.95, 0.78), w.z) * (0.6 + 0.6 * leaf);
    c = 0.5 * mix(soilC, bushC, bush);
  } else if (uLayer == 3) {     // SAND: grain + wind ripples
    float grain = pn(uv * 512.0, 512.0) * 0.5 + pn(uv * 256.0 + 7.0, 256.0) * 0.5;
    float warp = pfbm(uv, 4.0, 3);
    float rip = 0.5 + 0.5 * sin(6.2831853 * (uv.y * 14.0 + uv.x * 2.0 + warp * 2.5));
    rip = pow(rip, 1.6);
    h = rip * 0.6 + grain * 0.25 + pfbm(uv, 3.0, 3) * 0.15;
    c = vec3(0.5) * (0.9 + 0.16 * grain + 0.06 * rip) * mix(vec3(1.0), vec3(1.04, 1.0, 0.95), warp);
  } else if (uLayer == 4) {     // ROCK: ridged cracks, strata, lichen
    float r = pridge(uv + vec2(pfbm(uv, 4.0, 3) * 0.1), 4.0, 6);
    float strata = 0.5 + 0.5 * sin(6.2831853 * (uv.y * 9.0 + pfbm(uv, 3.0, 4) * 1.5));
    float cracks = smoothstep(0.93, 0.99, pridge(uv + 0.3, 6.0, 3));
    h = r * 0.7 + strata * 0.2 - cracks * 0.3 + 0.1;
    float lich = smoothstep(0.55, 0.7, pfbm(uv + 1.7, 12.0, 4));
    c = vec3(0.5) * (0.75 + 0.5 * r - cracks * 0.4) * mix(vec3(1.0, 0.98, 0.95), vec3(0.95, 1.0, 0.85), lich);
  } else if (uLayer == 5) {     // URBAN: asphalt / concrete mottling, patch repairs, faint cracks
    float grain = pn(uv * 384.0, 384.0) * 0.6 + pn(uv * 192.0 + 3.0, 192.0) * 0.4;
    float blot = pfbm(uv, 4.0, 5);
    vec3 w = pworley(uv, 6.0, 1.0);
    float patchy = smoothstep(0.1, 0.0, w.y - w.x) * 0.0 + step(0.72, w.z) * smoothstep(0.55, 0.35, w.x);
    float crack = smoothstep(0.965, 0.995, pridge(uv + 0.5, 5.0, 3));
    h = 0.5 + (grain - 0.5) * 0.35 - crack * 0.35;
    float lum = 0.94 + 0.16 * (blot - 0.5) + 0.1 * (grain - 0.5) - crack * 0.18 + patchy * 0.07;
    c = vec3(0.5 * lum) * mix(vec3(1.0), vec3(1.02, 1.0, 0.97), blot);
  } else if (uLayer == 6) {     // SOIL: clods, pebbles
    vec3 w = pworley(uv, 24.0, 1.0);
    float peb = smoothstep(0.35, 0.2, w.x) * step(0.6, w.z);
    float clod = pfbm(uv, 12.0, 5);
    h = clod * 0.7 + peb * 0.3;
    c = vec3(0.5) * (0.8 + 0.4 * clod + peb * 0.2 * (w.z - 0.5)) * mix(vec3(1.0), vec3(1.05, 0.98, 0.9), pfbm(uv + 2.0, 3.0, 3));
  } else {                      // WETLAND: marsh grass with dark wet patches
    float m = pfbm(uv, 5.0, 5);
    float wet = smoothstep(0.45, 0.3, m);
    float blades = pn(vec2(uv.x * 160.0, uv.y * 40.0), 40.0);
    h = (1.0 - wet) * (0.5 + 0.5 * blades);
    c = vec3(0.5) * mix(vec3(0.95, 1.05, 0.9) * (0.8 + 0.4 * blades), vec3(0.55, 0.6, 0.6), wet);
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), clamp(h, 0.0, 1.0));
}`;

const NRM_FRAG = /* glsl */`
precision highp float;
uniform sampler2DArray uSrc;
uniform int uLayer;
uniform float uDepthOverTile; // bump depth / tile size
uniform float uSize;
varying vec2 vUv;
void main() {
  float l = float(uLayer);
  float t = 1.0 / uSize;
  float hx0 = texture(uSrc, vec3(vUv - vec2(t, 0.0), l)).a, hx1 = texture(uSrc, vec3(vUv + vec2(t, 0.0), l)).a;
  float hz0 = texture(uSrc, vec3(vUv - vec2(0.0, t), l)).a, hz1 = texture(uSrc, vec3(vUv + vec2(0.0, t), l)).a;
  float h = texture(uSrc, vec3(vUv, l)).a;
  // slopes in "meters per meter": dh(0..1)*depth / (2 texels * tile/size)
  float sx = (hx1 - hx0) * uDepthOverTile * uSize * 0.5;
  float sz = (hz1 - hz0) * uDepthOverTile * uSize * 0.5;
  vec3 n = normalize(vec3(-sx, -sz, 1.0));
  // cavity: height relative to a wider neighbourhood
  float blur = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    blur += texture(uSrc, vec3(vUv + vec2(cos(a), sin(a)) * t * 6.0, l)).a;
  }
  blur /= 8.0;
  float cav = clamp(1.0 + (h - blur) * 1.6, 0.35, 1.0);
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, cav, 1.0);
}`;

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/**
 * Generate the detail texture arrays. Returns { albedo: DataArrayTexture-like, normal, size, dispose() }.
 */
export function generateDetailTextures(renderer, size = 512) {
  const mk = () => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, MAT_COUNT, {
      type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    });
    rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
    rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
    rt.texture.colorSpace = THREE.NoColorSpace;
    return rt;
  };
  const albedo = mk(), normal = mk();
  // full screen triangle
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const genMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: GEN_FRAG, uniforms: { uLayer: { value: 0 } }, depthTest: false, depthWrite: false });
  const nrmMat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: NRM_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uSrc: { value: albedo.texture }, uLayer: { value: 0 }, uDepthOverTile: { value: 0 }, uSize: { value: size } },
  });
  const mesh = new THREE.Mesh(geo, genMat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const prevRT = renderer.getRenderTarget();
  const prevAuto = renderer.autoClear;
  renderer.autoClear = false;
  for (let l = 0; l < MAT_COUNT; l++) {
    genMat.uniforms.uLayer.value = l;
    renderer.setRenderTarget(albedo, l);
    renderer.render(scene, cam);
  }
  mesh.material = nrmMat;
  for (let l = 0; l < MAT_COUNT; l++) {
    nrmMat.uniforms.uLayer.value = l;
    nrmMat.uniforms.uDepthOverTile.value = MAT_PARAMS[l].depth / MAT_PARAMS[l].period;
    renderer.setRenderTarget(normal, l);
    renderer.render(scene, cam);
  }
  renderer.setRenderTarget(prevRT);
  renderer.autoClear = prevAuto;
  genMat.dispose(); nrmMat.dispose(); geo.dispose();
  return {
    albedo: albedo.texture, normal: normal.texture, size,
    dispose() { albedo.dispose(); normal.dispose(); },
  };
}
