// Shared GLSL (ES 3.00) chunks. Every material in the game is a RawShaderMaterial
// assembled from these, so lighting, fog and the output transform agree
// everywhere, and the slot hash matches src/sim/geom.ts bit for bit.

import { DU, DV, GU, GV, R_MAJOR, R_TUBE, SLOT_JITTER, SLOT_SALT, V_MAX } from '../sim/geom.ts';

const f = (x: number): string => {
  const s = String(x);
  return /[.e]/.test(s) ? s : s + '.0';
};

export const HEADER = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp usampler2D;
`;

export const TORUS = /* glsl */ `
const float R_MAJOR = ${f(R_MAJOR)};
const float R_TUBE = ${f(R_TUBE)};
const float V_MAX = ${f(V_MAX)};
const float GU = ${f(GU)};
const float GV = ${f(GV)};
const float DU = ${f(DU)};
const float DV = ${f(DV)};
const float CELL_H = ${f(R_TUBE * DV)};
const float PI = 3.141592653589793;
const float TAU = 6.283185307179586;

vec3 torusPos(float u, float v, float h) {
  float sv = sin(v);
  float ring = R_MAJOR + (R_TUBE + h) * sv;
  return vec3(ring * cos(u), (R_TUBE + h) * cos(v), ring * sin(u));
}
vec3 torusNormal(float u, float v) {
  float sv = sin(v);
  return vec3(sv * cos(u), cos(v), sv * sin(u));
}
// Tangent along +u, tangent along +v.
vec3 torusTu(float u) { return vec3(-sin(u), 0.0, cos(u)); }
vec3 torusTv(float u, float v) { float cv = cos(v); return vec3(cv * cos(u), -sin(v), cv * sin(u)); }
`;

export const HASH = /* glsl */ `
uint hash32(uint x) {
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return x ^ (x >> 16u);
}
uint slotHash(uint cell, uint slot) {
  return hash32(((cell << 4u) | slot) ^ ${SLOT_SALT >>> 0}u);
}
// Position of a slot inside its cell, in cell units [0,1).
vec2 slotPos(uint slot, uint h) {
  float jx = (float(h & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  float jy = (float((h >> 8u) & 255u) / 255.0 - 0.5) * ${f(2 * SLOT_JITTER)};
  return vec2(float(slot & 3u) + 0.5 + jx, float(slot >> 2u) + 0.5 + jy) * 0.25;
}
float slotRot(uint h) { return float((h >> 16u) & 255u) * (6.283185307179586 / 256.0); }
uint slotRoll(uint h) { return h >> 24u; }
uint popcount16(uint x) {
  x = x - ((x >> 1u) & 0x5555u);
  x = (x & 0x3333u) + ((x >> 2u) & 0x3333u);
  x = (x + (x >> 4u)) & 0x0f0fu;
  return (x + (x >> 8u)) & 0x1fu;
}
float hash1(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(hash32(q.x * 0x9e3779b1u ^ (q.y + 0x7f4a7c15u)) >> 8u) / 16777216.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash1(i);
  float b = hash1(i + vec2(1.0, 0.0));
  float c = hash1(i + vec2(0.0, 1.0));
  float d = hash1(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// Value noise with quintic easing and its exact gradient: (value, d/dx, d/dy).
// Slopes taken from the gradient are continuous, so a glossy surface bent by
// them shows no lattice.
vec3 vnoiseD(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 dw = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = hash1(i);
  float b = hash1(i + vec2(1.0, 0.0));
  float c = hash1(i + vec2(0.0, 1.0));
  float d = hash1(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(a + k1 * w.x + k2 * w.y + k4 * w.x * w.y, dw * vec2(k1 + k4 * w.y, k2 + k4 * w.x));
}
`;

/**
 * The Fan Remote's swath (renderer.ts, gustFootprint), drawn on the glaze
 * (donut.ts) and on the pieces lying in it (field.ts). Needs TORUS.
 */
export const GUST = /* glsl */ `
uniform vec4 uGust;      // where it touches down (cell x, cell y), half width, length (metres)
uniform vec4 uGustDir;   // its heading (cos, sin in metres along u, v), strength (0: not drawn), share of its length washed in
uniform vec4 uGustK;     // the front of a gust on its way, metres from where it touched down (-1: none on its way)

// Metres along the swath from where it touches down, and across it, for a point in cell coordinates.
vec2 gustFrame(vec2 cc) {
  float du = cc.x - uGust.x;
  du -= GU * round(du / GU);
  float vm = -V_MAX + 0.5 * (cc.y + uGust.y) * DV;
  vec2 d = vec2(du * (R_MAJOR + R_TUBE * sin(vm)) * DU, (cc.y - uGust.y) * CELL_H);
  vec2 f = uGustDir.xy;
  return vec2(dot(d, f), f.x * d.y - f.y * d.x);
}
`;

/**
 * Lighting, environment, fog and the output transform. The light rig is the
 * diner: a warm key from the pendant lamps, a cool fill from the window, and a
 * soft bounce from the plate so that no side of the donut is ever dark.
 */
export const LIGHTING = /* glsl */ `
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uKeyDir;
uniform vec3 uKeyCol;
uniform vec3 uFillDir;
uniform vec3 uFillCol;
uniform vec3 uSkyCol;
uniform vec3 uGroundCol;
uniform vec3 uFogCol;
uniform float uFogDensity;
uniform float uExposure;
uniform float uBrightness;
uniform vec3 uNeon;
uniform vec4 uShade;    // a soft round shadow from something falling onto the glaze: world centre, radius in metres
uniform float uShadeK;  // how dark at its middle (0: none)
uniform vec4 uSpot;     // the light narrowed to a spotlight on the last sprinkle: world centre, radius in metres
uniform float uSpotK;   // how far it has narrowed (0: not at all)
uniform vec3 uSpotLevels; // at full narrowing: light outside the circle, on the room beyond the donut, inside the circle

// The spotlight on the last sprinkle (render/spotlight.ts): a little more light inside its circle, less outside.
float spotAt(vec3 p) {
  if (uSpotK <= 0.0) return 1.0;
  float inside = 1.0 - smoothstep(uSpot.w * 0.78, uSpot.w, length(p - uSpot.xyz));
  return mix(1.0, mix(uSpotLevels.x, uSpotLevels.z, inside), uSpotK);
}

// ... and the room beyond the donut, under it.
float spotRoom() {
  return mix(1.0, uSpotLevels.y, uSpotK);
}

// The falling drip's shadow (render/moments.ts): 1 away from it, darker toward its middle; and the spotlight.
float shadeAt(vec3 p) {
  float k = spotAt(p);
  if (uShadeK <= 0.0) return k;
  return k * (1.0 - uShadeK * (1.0 - smoothstep(uShade.w * 0.3, uShade.w, length(p - uShade.xyz))));
}

vec3 srgbToLinear(vec3 c) { return pow(c, vec3(2.2)); }

// Procedural diner environment for reflections: ceiling glow, pendant lamps, the window, the counter below.
vec3 envColor(vec3 d) {
  float up = d.y;
  vec3 col = mix(uGroundCol * 0.9, uSkyCol, smoothstep(-0.35, 0.5, up));
  // three pendant lamps overhead
  vec3 l1 = normalize(vec3(0.25, 0.95, 0.15));
  vec3 l2 = normalize(vec3(-0.45, 0.85, -0.25));
  vec3 l3 = normalize(vec3(0.1, 0.8, -0.6));
  float lamps = smoothstep(0.985, 0.997, dot(d, l1)) + smoothstep(0.988, 0.997, dot(d, l2)) * 0.8 + smoothstep(0.99, 0.998, dot(d, l3)) * 0.7;
  col += uKeyCol * lamps * 3.0;
  // the window: a tall cool rectangle off to one side
  vec3 w = normalize(uFillDir);
  float win = smoothstep(0.9, 0.97, dot(d, w)) * smoothstep(-0.05, 0.25, up);
  col += uFillCol * win * 1.6;
  col += uNeon * smoothstep(0.93, 0.99, dot(d, normalize(vec3(-w.x, 0.25, -w.z)))) * 0.6;
  return col;
}

// Soft wrap diffuse from the rig. n is the world normal.
vec3 diffuseLight(vec3 n) {
  float k = max(dot(n, uKeyDir) * 0.6 + 0.4, 0.0);
  float fl = max(dot(n, uFillDir) * 0.5 + 0.5, 0.0);
  vec3 hemi = mix(uGroundCol, uSkyCol, n.y * 0.5 + 0.5);
  return uKeyCol * k * k + uFillCol * fl * 0.55 + hemi * 0.6;
}

float specTerm(vec3 n, vec3 v, vec3 l, float shininess) {
  vec3 h = normalize(l + v);
  return pow(max(dot(n, h), 0.0), shininess) * (shininess + 8.0) / 25.0;
}

vec3 applyFog(vec3 col, float dist) {
  float fog = 1.0 - exp(-dist * uFogDensity);
  return mix(col, uFogCol, fog);
}

// Khronos PBR Neutral tone mapping: keeps candy colours saturated.
vec3 toneMap(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

// Every fragment shader ends by calling this.
#ifdef HDR_TARGET
vec4 finalize(vec3 hdr) { return vec4(hdr, 1.0); }
#else
vec4 finalize(vec3 hdr) { return vec4(linearToSrgb(toneMap(hdr * uExposure) * uBrightness), 1.0); }
#endif
`;
