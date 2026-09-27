// Shared GLSL snippets.

/** Log-depth decode (renderer uses logarithmicDepthBuffer). Needs `uniform float uLogDepthFC;`. */
export const GLSL_LOGDEPTH = /* glsl */ `
float logDepthToViewZ(float d) { return exp2(d * (2.0 / uLogDepthFC)) - 1.0; }
vec3 viewPosFromLogDepth(vec2 uv, float d, mat4 invProj) {
  vec4 v = invProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 ray = v.xyz / v.w;
  return ray * (logDepthToViewZ(d) / -ray.z);
}
`;

/** Equirect mapping for env.skyEquirect: u=0.5 looks North(-Z) increasing toward East; v=1 zenith. */
export const GLSL_SKY_UV = /* glsl */ `
vec2 dirToSkyUV(vec3 d) {
  d = normalize(d);
  return vec2(0.5 + atan(d.x, -d.z) * 0.15915494309, 0.5 + asin(clamp(d.y, -1.0, 1.0)) * 0.31830988618);
}
vec3 skyUVToDir(vec2 uv) {
  float az = (uv.x - 0.5) * 6.28318530718, el = (uv.y - 0.5) * 3.14159265359;
  return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
}
`;

export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
