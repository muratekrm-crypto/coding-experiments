// Post-processing shaders for the HDR pipeline (owner: R). All GLSL3, full-screen triangle.
import { GLSL_LOGDEPTH } from '../../core/glsl.js';

export const VS = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const HEAD = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 fragColor;
`;

// ------------------------------------------------------------------ depth helpers
const DEPTH = /* glsl */ `
uniform float uLogDepthFC;
uniform mat4 uInvProj;
${GLSL_LOGDEPTH}
vec3 viewRay(vec2 uv) { vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 r = v.xyz / v.w; return r / -r.z; }
`;

// Full-res log depth -> half-res linear view depth (closest of the 2x2 block). Sky = 1e7.
export const FS_HALF_DEPTH = /* glsl */ `${HEAD}
uniform sampler2D tDepth;
uniform vec2 uSrcSize;
uniform float uFar;
${DEPTH}
void main() {
  vec2 base = floor(gl_FragCoord.xy) * 2.0;
  float dmin = 1.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
    vec2 p = min(base + vec2(float(i), float(j)), uSrcSize - 1.0);
    dmin = min(dmin, texelFetch(tDepth, ivec2(p), 0).r);
  }
  float z = dmin >= 1.0 ? uFar : min(logDepthToViewZ(dmin), uFar);
  fragColor = vec4(z, 0.0, 0.0, 1.0);
}
`;

// GTAO (Jimenez et al. 2016) at half resolution on linear depth.
export const FS_GTAO = /* glsl */ `${HEAD}
uniform sampler2D tHalfDepth;
uniform vec2 uSize;          // half-res size
uniform vec4 uAo;            // radius (m), falloff start fraction, projScale (px per unit at z=1, half res), max radius px
uniform int uSlices;
uniform int uSteps;
uniform float uFrame;
${DEPTH}
vec3 posAt(vec2 uv) { float z = textureLod(tHalfDepth, uv, 0.0).r; return viewRay(uv) * z; }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 uv = vUv;
  float z = textureLod(tHalfDepth, uv, 0.0).r;
  if (z > 6.0e4) { fragColor = vec4(1.0); return; }
  vec3 P = viewRay(uv) * z;
  vec2 texel = 1.0 / uSize;
  vec3 pr = posAt(uv + vec2(texel.x, 0.0)), pl = posAt(uv - vec2(texel.x, 0.0));
  vec3 pt = posAt(uv + vec2(0.0, texel.y)), pb = posAt(uv - vec2(0.0, texel.y));
  vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
  vec3 dy = abs(pt.z - P.z) < abs(P.z - pb.z) ? pt - P : P - pb;
  vec3 N = normalize(cross(dx, dy));
  vec3 V = normalize(-P);
  if (dot(N, V) < 0.0) N = -N;
  float radiusPx = min(uAo.x * uAo.z / z, uAo.w);
  if (radiusPx < 1.5) { fragColor = vec4(1.0); return; }
  float noise = ign(gl_FragCoord.xy + uFrame * 5.588238);
  float noise2 = fract(noise * 1.618034 + 0.5);
  float ao = 0.0;
  const float PI = 3.14159265;
  for (int s = 0; s < 8; s++) {
    if (s >= uSlices) break;
    float phi = (float(s) + noise) * PI / float(uSlices);
    vec2 dir = vec2(cos(phi), sin(phi));
    vec3 dir3 = vec3(dir, 0.0);
    vec3 ortho = dir3 - V * dot(dir3, V);
    vec3 axis = normalize(cross(dir3, V));
    vec3 projN = N - axis * dot(N, axis);
    float lenN = length(projN);
    float cosN = clamp(dot(projN, V) / max(lenN, 1e-4), -1.0, 1.0);
    float n = sign(dot(projN, ortho)) * acos(cosN);
    float h0 = -1.0, h1 = -1.0;
    for (int k = 0; k < 8; k++) {
      if (k >= uSteps) break;
      float t = (float(k) + noise2) / float(uSteps);
      t = t * t;
      vec2 off = dir * (1.0 + t * radiusPx) * texel;
      vec3 s0 = posAt(uv + off) - P;
      vec3 s1 = posAt(uv - off) - P;
      float l0 = length(s0), l1 = length(s1);
      float f0 = clamp((uAo.x - l0) / (uAo.x * (1.0 - uAo.y)), 0.0, 1.0);
      float f1 = clamp((uAo.x - l1) / (uAo.x * (1.0 - uAo.y)), 0.0, 1.0);
      h0 = max(h0, mix(-1.0, dot(s0, V) / max(l0, 1e-4), f0));
      h1 = max(h1, mix(-1.0, dot(s1, V) / max(l1, 1e-4), f1));
    }
    float a0 = -acos(clamp(h1, -1.0, 1.0)), a1 = acos(clamp(h0, -1.0, 1.0));
    a0 = n + max(a0 - n, -PI * 0.5);
    a1 = n + min(a1 - n, PI * 0.5);
    float sn = sin(n), cn = cos(n);
    float v0 = 0.25 * (-cos(2.0 * a0 - n) + cn + 2.0 * a0 * sn);
    float v1 = 0.25 * (-cos(2.0 * a1 - n) + cn + 2.0 * a1 * sn);
    ao += lenN * (v0 + v1);
  }
  ao /= float(uSlices);
  fragColor = vec4(clamp(ao, 0.0, 1.0), 1.0, 1.0, 1.0);
}
`;

// Depth-aware 4x4 blur of the half-res AO.
export const FS_AO_BLUR = /* glsl */ `${HEAD}
uniform sampler2D tAo;
uniform sampler2D tHalfDepth;
uniform vec2 uSize;
void main() {
  vec2 texel = 1.0 / uSize;
  float z0 = textureLod(tHalfDepth, vUv, 0.0).r;
  float sum = 0.0, wsum = 0.0;
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
    vec2 uv = vUv + (vec2(float(i), float(j)) - 0.5) * texel;
    float z = textureLod(tHalfDepth, uv, 0.0).r;
    float w = exp(-abs(z - z0) / (0.03 * z0 + 0.05));
    sum += textureLod(tAo, uv, 0.0).r * w; wsum += w;
  }
  fragColor = vec4(sum / max(wsum, 1e-4), 1.0, 1.0, 1.0);
}
`;

// Atmosphere stage: AO (bilateral upsample) + aerial perspective by depth. Sky pixels (depth 1) untouched.
export const makeAtmosphereFS = (atmosphereGlsl) => /* glsl */ `${HEAD}
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tAo;
uniform sampler2D tHalfDepth;
uniform vec2 uHalfSize;
uniform float uAoStrength;
uniform float uApEnabled;
uniform int uDebug;
${DEPTH}
${atmosphereGlsl}
float upsampleAo(vec2 uv, float z) {
  vec2 p = uv * uHalfSize - 0.5;
  vec2 f = fract(p);
  vec2 b = (floor(p) + 0.5) / uHalfSize;
  vec2 t = 1.0 / uHalfSize;
  float z00 = textureLod(tHalfDepth, b, 0.0).r, z10 = textureLod(tHalfDepth, b + vec2(t.x, 0.0), 0.0).r;
  float z01 = textureLod(tHalfDepth, b + vec2(0.0, t.y), 0.0).r, z11 = textureLod(tHalfDepth, b + t, 0.0).r;
  vec4 w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec4 dz = abs(vec4(z00, z10, z01, z11) - z) / (0.02 * z + 0.05);
  w *= 1.0 / (1.0 + dz * dz) + 1e-4;
  vec4 a = vec4(textureLod(tAo, b, 0.0).r, textureLod(tAo, b + vec2(t.x, 0.0), 0.0).r, textureLod(tAo, b + vec2(0.0, t.y), 0.0).r, textureLod(tAo, b + t, 0.0).r);
  return dot(a, w) / dot(w, vec4(1.0));
}
void main() {
  vec4 c = texture(tColor, vUv);
  float d = texture(tDepth, vUv).r;
  if (d >= 1.0) { fragColor = uDebug == 1 ? vec4(1.0) : c; return; }
  float z = logDepthToViewZ(d);
  vec3 vp = viewRay(vUv) * z;
  float dist = length(vp);
  float ao = uAoStrength > 0.0 ? upsampleAo(vUv, z) : 1.0;
  vec3 col = c.rgb * mix(1.0, ao, uAoStrength);
  if (uDebug == 1) { fragColor = vec4(vec3(ao), 1.0); return; }
  if (uApEnabled > 0.5) {
    vec3 ins, tr;
    aerialPerspectiveUv(vUv, dist, ins, tr);
    col = col * tr + ins;
  }
  fragColor = vec4(col, c.a);
}
`;

// ------------------------------------------------------------------ bloom
// 13-tap downsample (Jimenez 2014), Karis average on the first level.
export const FS_BLOOM_DOWN = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
uniform vec2 uSrcTexel;
uniform int uKaris;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec2 t = uSrcTexel, uv = vUv;
  vec3 a = texture(tSrc, uv + t * vec2(-2, 2)).rgb, b = texture(tSrc, uv + t * vec2(0, 2)).rgb, c = texture(tSrc, uv + t * vec2(2, 2)).rgb;
  vec3 d = texture(tSrc, uv + t * vec2(-2, 0)).rgb, e = texture(tSrc, uv).rgb, f = texture(tSrc, uv + t * vec2(2, 0)).rgb;
  vec3 g = texture(tSrc, uv + t * vec2(-2, -2)).rgb, h = texture(tSrc, uv + t * vec2(0, -2)).rgb, i = texture(tSrc, uv + t * vec2(2, -2)).rgb;
  vec3 j = texture(tSrc, uv + t * vec2(-1, 1)).rgb, k = texture(tSrc, uv + t * vec2(1, 1)).rgb;
  vec3 l = texture(tSrc, uv + t * vec2(-1, -1)).rgb, m = texture(tSrc, uv + t * vec2(1, -1)).rgb;
  vec3 o;
  if (uKaris == 1) {
    // Karis average over the 5 groups (anti-firefly), softened so point lights keep most of their glow
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = 0.125 / (1.0 + lum(g0) / 16.0), w1 = 0.125 / (1.0 + lum(g1) / 16.0), w2 = 0.125 / (1.0 + lum(g2) / 16.0);
    float w3 = 0.125 / (1.0 + lum(g3) / 16.0), w4 = 0.5 / (1.0 + lum(g4) / 16.0);
    o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  o = min(o, vec3(6e4));
  fragColor = vec4(max(o, vec3(0.0)), 1.0);
}
`;
// Cheap 4-tap (box) downsample for the low path.
export const FS_BLOOM_DOWN4 = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
uniform vec2 uSrcTexel;
void main() {
  vec2 t = uSrcTexel;
  vec3 o = (texture(tSrc, vUv + t * vec2(-1, -1)).rgb + texture(tSrc, vUv + t * vec2(1, -1)).rgb + texture(tSrc, vUv + t * vec2(-1, 1)).rgb + texture(tSrc, vUv + t * vec2(1, 1)).rgb) * 0.25;
  o = o / (1.0 + dot(o, vec3(0.2126, 0.7152, 0.0722)) * 0.02);
  fragColor = vec4(min(o, vec3(6e4)), 1.0);
}
`;
// 3x3 tent upsample of the smaller level + add the current level.
export const FS_BLOOM_UP = /* glsl */ `${HEAD}
uniform sampler2D tSmall;
uniform sampler2D tCur;
uniform vec2 uSmallTexel;
uniform float uRadius;
void main() {
  vec2 t = uSmallTexel * uRadius;
  vec3 s = texture(tSmall, vUv).rgb * 4.0;
  s += (texture(tSmall, vUv + vec2(-t.x, 0)).rgb + texture(tSmall, vUv + vec2(t.x, 0)).rgb + texture(tSmall, vUv + vec2(0, -t.y)).rgb + texture(tSmall, vUv + vec2(0, t.y)).rgb) * 2.0;
  s += texture(tSmall, vUv - t).rgb + texture(tSmall, vUv + t).rgb + texture(tSmall, vUv + vec2(-t.x, t.y)).rgb + texture(tSmall, vUv + vec2(t.x, -t.y)).rgb;
  fragColor = vec4(s / 16.0 + texture(tCur, vUv).rgb, 1.0);
}
`;

// ------------------------------------------------------------------ exposure
// Stage 1: block average of log2 luminance of a small bloom level into a 16x9 grid.
export const FS_METER = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
uniform vec2 uSrcSize;
void main() {
  vec2 cell = uSrcSize / vec2(16.0, 9.0);
  vec2 base = floor(gl_FragCoord.xy) * cell;
  float s = 0.0, n = 0.0;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
    vec2 p = base + (vec2(float(i), float(j)) + 0.5) * cell / 8.0;
    vec3 c = textureLod(tSrc, p / uSrcSize, 0.0).rgb;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    s += log2(max(l, 1e-6)); n += 1.0;
  }
  fragColor = vec4(s / n, 0.0, 0.0, 1.0);
}
`;
// Stage 2: centre-weighted average -> target exposure (clamped around the hint) -> eye adaptation.
export const FS_ADAPT = /* glsl */ `${HEAD}
uniform sampler2D tMeter;
uniform sampler2D tPrev;
uniform vec4 uExp;      // x: hint, y: dt, z: reset (1), w: key
uniform vec4 uExpRange; // x: min factor, y: max factor, z: speed up (brighten), w: speed down (darken)
void main() {
  float s = 0.0, wsum = 0.0;
  for (int j = 0; j < 9; j++) for (int i = 0; i < 16; i++) {
    vec2 p = (vec2(float(i), float(j)) + 0.5) / vec2(16.0, 9.0) - 0.5;
    float w = exp(-dot(p * vec2(1.6, 2.2), p * vec2(1.6, 2.2)) * 2.0) + 0.15;
    s += texelFetch(tMeter, ivec2(i, j), 0).r * w; wsum += w;
  }
  float avgLog = s / wsum;
  float target = uExp.w / exp2(avgLog);
  target = clamp(target, uExp.x * uExpRange.x, uExp.x * uExpRange.y);
  float prev = texelFetch(tPrev, ivec2(0), 0).r;
  float e;
  if (uExp.z > 0.5 || !(prev > 0.0) || prev > 1e6) e = target;
  else {
    float lp = log2(prev), lt = log2(target);
    float speed = lt > lp ? uExpRange.z : uExpRange.w;
    e = exp2(mix(lp, lt, 1.0 - exp(-uExp.y * speed)));
  }
  fragColor = vec4(e, avgLog, target, 1.0);
}
`;

// ------------------------------------------------------------------ tone mapping + grading
export const FS_TONEMAP = /* glsl */ `${HEAD}
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform sampler2D tExposure;
uniform float uBloom;
uniform float uBloomNorm;
uniform float uManualExposure;  // > 0 overrides auto exposure
uniform int uOperator;          // 0 ACES (Hill), 1 AgX (punchy)
uniform vec4 uGrade;            // saturation, contrast, vignette, warmth
uniform vec2 uResolution;
uniform int uOutputLdrLuma;     // 1: write luma in alpha (FXAA input)
uniform float uFrame;
vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 acesHill(vec3 c) {
  const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c = ACESInputMat * (c / 0.6);
  c = RRTAndODTFit(c);
  return clamp(ACESOutputMat * c, 0.0, 1.0);
}
vec3 agxContrast(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 agx(vec3 c) {
  const mat3 inMat = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outMat = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float minEv = -12.47393, maxEv = 4.026069;
  const mat3 toRec2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
  const mat3 fromRec2020 = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
  c = inMat * (toRec2020 * c);
  c = clamp(log2(max(c, vec3(1e-10))), minEv, maxEv);
  c = (c - minEv) / (maxEv - minEv);
  c = agxContrast(c);
  // punchy look
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, 0.0), vec3(1.35));
  c = l + 1.4 * (c - l);
  c = outMat * c;
  c = pow(max(c, 0.0), vec3(2.2));
  return clamp(fromRec2020 * c, 0.0, 1.0);
}
float srgbEncode(float x) { return x <= 0.0031308 ? 12.92 * x : 1.055 * pow(x, 1.0 / 2.4) - 0.055; }
float hashA(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  vec3 c = texture(tColor, vUv).rgb;
  vec3 b = texture(tBloom, vUv).rgb;
  c = mix(c, b * uBloomNorm, uBloom);
  float e = uManualExposure > 0.0 ? uManualExposure : texelFetch(tExposure, ivec2(0), 0).r;
  c = max(c * e, 0.0);
  // white balance / warmth before the curve
  c *= vec3(1.0 + 0.04 * uGrade.w, 1.0, 1.0 - 0.05 * uGrade.w);
  c = uOperator == 1 ? agx(c) : acesHill(c);
  // grading in display-linear
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uGrade.x), 0.0);
  c = clamp((c - 0.18) * uGrade.y + 0.18, 0.0, 1.0);
  // vignette
  vec2 q = vUv - 0.5;
  q.x *= uResolution.x / uResolution.y;
  c *= 1.0 - uGrade.z * smoothstep(0.35, 1.05, length(q));
  vec3 s = vec3(srgbEncode(c.r), srgbEncode(c.g), srgbEncode(c.b));
  // triangular dither (1/255)
  float n = hashA(gl_FragCoord.xy + fract(uFrame * 0.618) * 71.0) + hashA(gl_FragCoord.yx * 1.37 + 13.1) - 1.0;
  s += n / 255.0;
  float luma = dot(s, vec3(0.299, 0.587, 0.114));
  fragColor = vec4(s, uOutputLdrLuma == 1 ? luma : 1.0);
}
`;

// ------------------------------------------------------------------ FXAA 3.11 (quality, sRGB input with luma in alpha)
export const FS_FXAA = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uSharpen;
#define EDGE_THRESHOLD_MIN 0.0312
#define EDGE_THRESHOLD_MAX 0.125
#define ITER 10
float L(vec2 uv) { return textureLod(tSrc, uv, 0.0).a; }
void main() {
  vec2 uv = vUv;
  vec4 cc = textureLod(tSrc, uv, 0.0);
  float lC = cc.a;
  float lD = L(uv + vec2(0.0, -uTexel.y)), lU = L(uv + vec2(0.0, uTexel.y)), lLf = L(uv + vec2(-uTexel.x, 0.0)), lR = L(uv + vec2(uTexel.x, 0.0));
  float lMin = min(lC, min(min(lD, lU), min(lLf, lR))), lMax = max(lC, max(max(lD, lU), max(lLf, lR)));
  float range = lMax - lMin;
  if (range < max(EDGE_THRESHOLD_MIN, lMax * EDGE_THRESHOLD_MAX)) { fragColor = vec4(cc.rgb, 1.0); return; }
  float lDL = L(uv + vec2(-uTexel.x, -uTexel.y)), lUR = L(uv + uTexel), lUL = L(uv + vec2(-uTexel.x, uTexel.y)), lDR = L(uv + vec2(uTexel.x, -uTexel.y));
  float lDU = lD + lU, lLR = lLf + lR;
  float lLeftC = lDL + lUL, lDownC = lDL + lDR, lRightC = lDR + lUR, lUpC = lUR + lUL;
  float eH = abs(-2.0 * lLf + lLeftC) + abs(-2.0 * lC + lDU) * 2.0 + abs(-2.0 * lR + lRightC);
  float eV = abs(-2.0 * lU + lUpC) + abs(-2.0 * lC + lLR) * 2.0 + abs(-2.0 * lD + lDownC);
  bool horz = eH >= eV;
  float l1 = horz ? lD : lLf, l2 = horz ? lU : lR;
  float g1 = l1 - lC, g2 = l2 - lC;
  bool steep1 = abs(g1) >= abs(g2);
  float gScaled = 0.25 * max(abs(g1), abs(g2));
  float step = horz ? uTexel.y : uTexel.x;
  float lLocal;
  if (steep1) { step = -step; lLocal = 0.5 * (l1 + lC); } else lLocal = 0.5 * (l2 + lC);
  vec2 cuv = uv;
  if (horz) cuv.y += step * 0.5; else cuv.x += step * 0.5;
  vec2 off = horz ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
  vec2 uv1 = cuv - off, uv2 = cuv + off;
  float e1 = L(uv1) - lLocal, e2 = L(uv2) - lLocal;
  bool r1 = abs(e1) >= gScaled, r2 = abs(e2) >= gScaled;
  float Q[ITER] = float[ITER](1.0, 1.0, 1.0, 1.0, 1.5, 2.0, 2.0, 2.0, 4.0, 8.0);
  if (!r1) uv1 -= off; if (!r2) uv2 += off;
  for (int i = 1; i < ITER; i++) {
    if (r1 && r2) break;
    if (!r1) { e1 = L(uv1) - lLocal; r1 = abs(e1) >= gScaled; if (!r1) uv1 -= off * Q[i]; }
    if (!r2) { e2 = L(uv2) - lLocal; r2 = abs(e2) >= gScaled; if (!r2) uv2 += off * Q[i]; }
  }
  float d1 = horz ? uv.x - uv1.x : uv.y - uv1.y, d2 = horz ? uv2.x - uv.x : uv2.y - uv.y;
  bool dir1 = d1 < d2;
  float dFinal = min(d1, d2), len = d1 + d2;
  float pixOff = -dFinal / len + 0.5;
  bool lCSmaller = lC < lLocal;
  bool correct = ((dir1 ? e1 : e2) < 0.0) != lCSmaller;
  float finalOff = correct ? pixOff : 0.0;
  float lAvg = (1.0 / 12.0) * (2.0 * (lDU + lLR) + lLeftC + lRightC);
  float sub1 = clamp(abs(lAvg - lC) / range, 0.0, 1.0);
  float sub2 = (-2.0 * sub1 + 3.0) * sub1 * sub1;
  float subOff = sub2 * sub2 * 0.75;
  finalOff = max(finalOff, subOff);
  vec2 fuv = uv;
  if (horz) fuv.y += finalOff * step; else fuv.x += finalOff * step;
  fragColor = vec4(textureLod(tSrc, fuv, 0.0).rgb, 1.0);
}
`;

// ------------------------------------------------------------------ CAS (AMD FidelityFX contrast adaptive sharpening), sRGB in/out
export const FS_CAS = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uSharpness;
void main() {
  vec3 a = textureLod(tSrc, vUv + vec2(-uTexel.x, -uTexel.y), 0.0).rgb, b = textureLod(tSrc, vUv + vec2(0.0, -uTexel.y), 0.0).rgb, c = textureLod(tSrc, vUv + vec2(uTexel.x, -uTexel.y), 0.0).rgb;
  vec3 d = textureLod(tSrc, vUv + vec2(-uTexel.x, 0.0), 0.0).rgb, e = textureLod(tSrc, vUv, 0.0).rgb, f = textureLod(tSrc, vUv + vec2(uTexel.x, 0.0), 0.0).rgb;
  vec3 g = textureLod(tSrc, vUv + vec2(-uTexel.x, uTexel.y), 0.0).rgb, h = textureLod(tSrc, vUv + vec2(0.0, uTexel.y), 0.0).rgb, i = textureLod(tSrc, vUv + uTexel, 0.0).rgb;
  vec3 mn = min(min(min(d, e), min(f, b)), h);
  vec3 mn2 = min(mn, min(min(a, c), min(g, i)));
  mn += mn2;
  vec3 mx = max(max(max(d, e), max(f, b)), h);
  vec3 mx2 = max(mx, max(max(a, c), max(g, i)));
  mx += mx2;
  vec3 amp = sqrt(clamp(min(mn, 2.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
  vec3 w = amp * (-1.0 / mix(8.0, 5.0, uSharpness));
  vec3 o = (b * w + d * w + f * w + h * w + e) / (1.0 + 4.0 * w);
  fragColor = vec4(clamp(o, 0.0, 1.0), 1.0);
}
`;

// ------------------------------------------------------------------ TAA (reprojection by depth + camera motion, variance clipping)
export const FS_TAA = /* glsl */ `${HEAD}
uniform sampler2D tCur;
uniform sampler2D tHist;
uniform sampler2D tDepth;
uniform mat4 uInvProjU;         // unjittered inverse projection
uniform mat4 uCamWorld;         // current camera world matrix
uniform mat4 uPrevViewProj;     // unjittered previous view-projection
uniform vec2 uJitter;           // uv offset of this frame's content (jittered = unjittered + uJitter)
uniform vec2 uTexel;
uniform float uReset;
uniform float uLogDepthFC;
${GLSL_LOGDEPTH}
vec3 viewRayU(vec2 uv) { vec4 v = uInvProjU * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 r = v.xyz / v.w; return r / -r.z; }
vec3 toYCoCg(vec3 c) { return vec3(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
vec3 fromYCoCg(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
vec3 tm(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 itm(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }
// 5-tap Catmull-Rom history fetch (keeps TAA sharp)
vec3 histCR(vec2 uv) {
  vec2 size = 1.0 / uTexel;
  vec2 sp = uv * size;
  vec2 t1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - t1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 t0 = (t1 - 1.0) * uTexel, t3 = (t1 + 2.0) * uTexel, t12 = (t1 + w2 / w12) * uTexel;
  vec3 r = textureLod(tHist, vec2(t12.x, t0.y), 0.0).rgb * (w12.x * w0.y)
         + textureLod(tHist, vec2(t0.x, t12.y), 0.0).rgb * (w0.x * w12.y)
         + textureLod(tHist, t12, 0.0).rgb * (w12.x * w12.y)
         + textureLod(tHist, vec2(t3.x, t12.y), 0.0).rgb * (w3.x * w12.y)
         + textureLod(tHist, vec2(t12.x, t3.y), 0.0).rgb * (w12.x * w3.y);
  float ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return max(r / ws, 0.0);
}
void main() {
  vec2 uv = vUv;
  vec3 cur = tm(max(textureLod(tCur, uv, 0.0).rgb, 0.0));
  vec3 m1 = vec3(0.0), m2 = vec3(0.0);
  float dmin = 1.0; vec2 duv = uv;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)) * uTexel;
    vec3 s = toYCoCg(tm(max(textureLod(tCur, uv + o, 0.0).rgb, 0.0)));
    m1 += s; m2 += s * s;
    float d = textureLod(tDepth, uv + o, 0.0).r;
    if (d < dmin) { dmin = d; duv = uv + o; }
  }
  m1 /= 9.0; m2 /= 9.0;
  vec3 sigma = sqrt(max(m2 - m1 * m1, 0.0));
  vec3 camPos = uCamWorld[3].xyz;
  vec4 clip;
  if (dmin >= 1.0) {
    vec3 dir = mat3(uCamWorld) * viewRayU(uv - uJitter);
    clip = uPrevViewProj * vec4(camPos + normalize(dir) * 1e6, 1.0);
  } else {
    float vz = logDepthToViewZ(dmin);
    vec3 wp = (uCamWorld * vec4(viewRayU(duv - uJitter) * vz, 1.0)).xyz;
    clip = uPrevViewProj * vec4(wp, 1.0);
  }
  vec2 prevUv = (clip.xy / clip.w) * 0.5 + 0.5 + (uv - duv);
  vec2 vel = prevUv - uv;
  if (uReset > 0.5 || clip.w <= 0.0 || any(lessThan(prevUv, vec2(0.0))) || any(greaterThan(prevUv, vec2(1.0)))) { fragColor = vec4(itm(cur), 1.0); return; }
  vec3 hist = toYCoCg(tm(histCR(prevUv)));
  vec3 mn = m1 - sigma, mx = m1 + sigma;
  vec3 cc = 0.5 * (mx + mn), ex = 0.5 * (mx - mn) + 1e-5;
  vec3 v = hist - cc;
  vec3 a = abs(v / ex);
  float ma = max(a.x, max(a.y, a.z));
  if (ma > 1.0) hist = cc + v / ma;
  float speed = length(vel / uTexel);
  float alpha = mix(0.09, 0.35, clamp(speed / 16.0, 0.0, 1.0));
  vec3 res = mix(hist, toYCoCg(cur), alpha);
  fragColor = vec4(itm(max(fromYCoCg(res), 0.0)), 1.0);
}
`;

export const FS_COPY = /* glsl */ `${HEAD}
uniform sampler2D tSrc;
void main() { fragColor = texture(tSrc, vUv); }
`;
