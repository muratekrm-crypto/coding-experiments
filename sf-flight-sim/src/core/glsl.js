// Shared GLSL snippets. Import the strings and paste them into your shaders.

/**
 * Logarithmic depth buffer decode (renderer uses logarithmicDepthBuffer: true).
 * three.js writes gl_FragDepth = log2(1 + w) / log2(far + 1), w = view-space depth (>0).
 * Requires `uniform float uLogDepthFC;` (= 2 / log2(far + 1), see sharedUniforms).
 */
export const GLSL_LOGDEPTH = /* glsl */ `
float logDepthToViewZ(float d) {           // returns positive view-space depth w (meters)
  return exp2(d * (2.0 / uLogDepthFC)) - 1.0;
}
// Reconstruct view-space position from screen uv (0..1) and log depth sample.
// invProj = inverse projection matrix of the camera.
vec3 viewPosFromLogDepth(vec2 uv, float d, mat4 invProj) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec4 v = invProj * ndc;
  vec3 ray = v.xyz / v.w;          // point on far plane, view space
  float w = logDepthToViewZ(d);
  return ray * (w / -ray.z);
}
`;

/**
 * Equirectangular sky texture mapping used by env.skyEquirect.
 * u = 0.5 + atan(d.x, -d.z) / (2*PI)   (u = 0.5 looks North (-Z), increases toward East)
 * v = 0.5 + asin(d.y) / PI             (v = 1 zenith, v = 0 nadir; texture row 0 = nadir)
 */
export const GLSL_SKY_UV = /* glsl */ `
vec2 dirToSkyUV(vec3 d) {
  d = normalize(d);
  float u = 0.5 + atan(d.x, -d.z) * 0.15915494309;
  float v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) * 0.31830988618;
  return vec2(u, v);
}
vec3 skyUVToDir(vec2 uv) {
  float az = (uv.x - 0.5) * 6.28318530718;
  float el = (uv.y - 0.5) * 3.14159265359;
  return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
}
`;

/** Cheap hash / value noise / fbm helpers. */
export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
