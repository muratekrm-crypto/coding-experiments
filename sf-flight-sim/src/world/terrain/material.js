// Terrain material: MeshStandardMaterial + onBeforeCompile.
//  vertex:   CDLOD patch -> world position (collapse + morph), height from the RG16F height/SDF
//            textures (inner/outer blend, continuous mip by distance), vertex normal.
//  fragment: per-pixel normal (normal maps), imagery macro albedo (Catmull-Rom when magnified),
//            procedural detail by land class (2 materials + slope rock, height blend, 2 scales,
//            anti-tiling), coastline wet band from the SDF, inland water, cavity AO.
// Sun light, shadows and IBL come from three's standard lighting code.

import * as THREE from 'three';
import { MAT, MAT_COUNT, MAT_PARAMS } from './detail.js';
import { INNER_BLEND, OUTER_BLEND, DEEP_FLOOR, NO_SDF } from './tdata.js';

// LANDCLASS (ARCHITECTURE §7) -> detail material
const CLASS2MAT = [
  MAT.SAND,    // 0 WATER (seabed near shore)
  MAT.URBAN,   // 1 URBAN_DENSE
  MAT.URBAN,   // 2 RESIDENTIAL
  MAT.GRASS,   // 3 GRASS
  MAT.FOREST,  // 4 FOREST
  MAT.SHRUB,   // 5 SHRUB
  MAT.SAND,    // 6 SAND
  MAT.ROCK,    // 7 ROCK
  MAT.WETLAND, // 8 WETLAND
  MAT.SOIL,    // 9 SALT_POND
  MAT.URBAN,   // 10 AIRPORT_PAVED
  MAT.GRASS,   // 11 AIRPORT_GRASS
  MAT.URBAN,   // 12 INDUSTRIAL
  MAT.GRASS,   // 13 GOLF
  MAT.SOIL,    // 14 FARMLAND
  MAT.URBAN,   // 15 PAVED
];
// Per material: x = near strength, y = far strength, z = normal strength, w = roughness
const MAT_LOOK = [
  [0.9, 0.6, 1.0, 0.95],   // grass
  [0.95, 0.5, 1.0, 0.92],  // forest
  [0.9, 0.7, 1.0, 0.92],   // shrub
  [0.7, 0.3, 1.0, 0.9],    // sand
  [0.9, 0.4, 1.0, 0.8],    // rock
  [0.55, 0.25, 0.6, 0.82], // urban
  [0.8, 0.35, 1.0, 0.95],  // soil
  [0.8, 0.35, 0.8, 0.7],   // wetland
];
// Fallback albedo (linear) when no imagery is available
const MAT_COLOR = [
  [0.16, 0.15, 0.07], [0.05, 0.075, 0.04], [0.11, 0.11, 0.07], [0.45, 0.39, 0.28],
  [0.2, 0.18, 0.16], [0.2, 0.19, 0.18], [0.22, 0.17, 0.11], [0.09, 0.11, 0.07],
];

const glslFloat = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

export const TERRAIN_COMMON_GLSL = /* glsl */`
uniform sampler2D tHsI;
uniform sampler2D tHsO;
uniform vec4 tRectI;     // minX, minZ, 1/W, 1/H
uniform vec4 tRectO;
uniform vec2 tTexel;     // texel size (m) inner, outer
uniform vec4 tHas;       // hasInner, hasOuter, innerBlend(m), outerBlend(m)
float tEdge(vec2 xz, vec4 r) { vec2 a = xz - r.xy; vec2 m = min(a, 1.0 / r.zw - a); return min(m.x, m.y); }
float tWInner(vec2 xz) { return tHas.x * smoothstep(0.0, tHas.z, tEdge(xz, tRectI) - tTexel.x); }
float tWOuter(vec2 xz) { return tHas.y * smoothstep(0.0, tHas.w, tEdge(xz, tRectO) - tTexel.y); }
`;

const VERT_PARS = /* glsl */`
attribute vec4 aPatch;
uniform vec4 tMorph[16];
uniform float tLodRatio;
uniform float tCamAGL;
uniform vec2 tDetailOrigin;
varying vec3 vTWorld;
varying vec2 vTDetail;
${TERRAIN_COMMON_GLSL}
uniform sampler2D tNI;
uniform sampler2D tNO;
vec2 tHSLod(vec2 xz, float lodDist) {
  vec2 hs = vec2(${glslFloat(DEEP_FLOOR)}, ${glslFloat(NO_SDF)});
  float wo = tWOuter(xz);
  if (wo > 0.0) hs = mix(hs, textureLod(tHsO, (xz - tRectO.xy) * tRectO.zw, log2(max(lodDist * tLodRatio / tTexel.y, 1.0))).rg, wo);
  float wi = tWInner(xz);
  if (wi > 0.0) hs = mix(hs, textureLod(tHsI, (xz - tRectI.xy) * tRectI.zw, log2(max(lodDist * tLodRatio / tTexel.x, 1.0))).rg, wi);
  return hs;
}
`;

const VERT_MAIN = /* glsl */`
  vec2 tP = aPatch.xy + position.xz * aPatch.z;
  vec4 tM = tMorph[int(aPatch.w + 0.5)];
  float tG = tM.z;
  tP -= mod(tP, tG);                                   // quadrant patches: collapse onto the lod grid
  float tLd0 = length(vec3(tP.x - cameraPosition.x, tCamAGL, tP.y - cameraPosition.z));
  float tH0 = tHSLod(tP, tLd0).x;
  float tDist = distance(cameraPosition, vec3(tP.x, tH0, tP.y));
  float tA = clamp((tDist - tM.x) * tM.y, 0.0, 1.0);
  vec2 tQ = tP - mod(tP, 2.0 * tG) * tA;              // morph odd vertices onto the coarser grid
  float tLd = length(vec3(tQ.x - cameraPosition.x, tCamAGL, tQ.y - cameraPosition.z));
  vec2 tHS = tHSLod(tQ, tLd);
  vTWorld = vec3(tQ.x, tHS.x, tQ.y);
  vTDetail = tQ - tDetailOrigin;
  float tNl = log2(max(tLd * tLodRatio / tTexel.x, 1.0));
  vec2 tNn = mix(mix(vec2(0.0), textureLod(tNO, (tQ - tRectO.xy) * tRectO.zw, tNl).rg * 2.0 - 1.0, tWOuter(tQ)),
                 textureLod(tNI, (tQ - tRectI.xy) * tRectI.zw, tNl).rg * 2.0 - 1.0, tWInner(tQ));
  vec3 objectNormal = normalize(vec3(tNn.x, sqrt(max(0.0, 1.0 - dot(tNn, tNn))), tNn.y));
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3(1.0, 0.0, 0.0);
  #endif
`;

const FRAG_PARS = /* glsl */`
varying vec3 vTWorld;
varying vec2 vTDetail;
${TERRAIN_COMMON_GLSL}
uniform sampler2D tNI;
uniform sampler2D tNO;
uniform sampler2D tImgI;
uniform sampler2D tImgO;
uniform vec4 tImgRectI;
uniform vec4 tImgRectO;
uniform vec2 tImgSizeI;
uniform vec4 tImgHas;      // hasImgI, hasImgO, gain, saturation
uniform sampler2D tLcI;
uniform sampler2D tLcO;
uniform vec4 tLcRectI;
uniform vec4 tLcRectO;
uniform vec4 tLcSize;      // cols/rows inner, cols/rows outer
uniform vec2 tLcHas;
uniform highp sampler2DArray tDetA;
uniform highp sampler2DArray tDetN;
uniform vec3 tMatPer[${MAT_COUNT}];   // periods: near, near (anti-tiling), far — all 1024/n
uniform vec4 tMatLook[${MAT_COUNT}];
uniform vec3 tMatColor[${MAT_COUNT}];
uniform vec4 tDetailDist;  // near fade start, near fade end, far fade start, far fade end
uniform float tExposure;   // coast exposure scale for wet band
uniform float tDebug;

const int T_CLASS2MAT[16] = int[16](${CLASS2MAT.join(', ')});

float tHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tVnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1, 0)), u.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), u.x), u.y);
}

// Catmull-Rom 5-tap (level 0) for magnified imagery
vec3 tCatmull(sampler2D tex, vec2 uv, vec2 size) {
  vec2 sp = uv * size;
  vec2 t1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - t1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 t12 = (t1 + w2 / w12) / size;
  vec2 t0 = (t1 - 1.0) / size, t3 = (t1 + 2.0) / size;
  vec3 r = textureLod(tex, vec2(t0.x, t12.y), 0.0).rgb * (w0.x * w12.y)
         + textureLod(tex, vec2(t12.x, t0.y), 0.0).rgb * (w12.x * w0.y)
         + textureLod(tex, t12, 0.0).rgb * (w12.x * w12.y)
         + textureLod(tex, vec2(t3.x, t12.y), 0.0).rgb * (w3.x * w12.y)
         + textureLod(tex, vec2(t12.x, t3.y), 0.0).rgb * (w12.x * w3.y);
  float ws = w0.x * w12.y + w12.x * w0.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return max(r / ws, vec3(0.0));
}

int tClassAt(sampler2D lc, ivec2 p, ivec2 size) {
  return int(texelFetch(lc, clamp(p, ivec2(0), size - 1), 0).r * 255.0 + 0.5) & 15;
}

// Dominant two detail materials around xz (noise-perturbed bilinear weights of the 4 nearest
// land class texels). Returns (matA, matB, blendB).
vec3 tMaterials(vec2 xz, vec3 macro) {
  bool useI = tLcHas.x > 0.5 && tEdge(xz, tLcRectI) > 0.0;
  bool useO = !useI && tLcHas.y > 0.5 && tEdge(xz, tLcRectO) > 0.0;
  if (!useI && !useO) {
    // no land class: guess from the imagery colour
    float l = dot(macro, vec3(0.3, 0.5, 0.2));
    float g = macro.g / max(1e-4, (macro.r + macro.b) * 0.5);
    float m = float(${MAT.GRASS});
    if (g > 1.25 && l < 0.07) m = float(${MAT.FOREST});
    else if (g > 1.12) m = float(${MAT.SHRUB});
    else if (l > 0.22 && abs(macro.r - macro.b) < 0.04) m = float(${MAT.URBAN});
    return vec3(m, m, 0.0);
  }
  vec4 rect = useI ? tLcRectI : tLcRectO;
  ivec2 size = ivec2(useI ? tLcSize.xy : tLcSize.zw);
  // organic borders: smooth domain warp of the lookup (~1.5 texels) + soft bilinear weights
  vec2 warp = vec2(tVnoise(xz * 0.021), tVnoise(xz * 0.021 + 31.7)) * 0.65 + vec2(tVnoise(xz * 0.083 + 5.3), tVnoise(xz * 0.083 + 9.1)) * 0.35 - 0.5;
  vec2 tc = (xz - rect.xy) * rect.zw * vec2(size) - 0.5 + warp * 2.2;
  vec2 b = floor(tc);
  vec2 f = smoothstep(0.15, 0.85, tc - b);
  ivec2 ib = ivec2(b);
  int c0, c1, c2, c3;
  if (useI) { c0 = tClassAt(tLcI, ib, size); c1 = tClassAt(tLcI, ib + ivec2(1, 0), size); c2 = tClassAt(tLcI, ib + ivec2(0, 1), size); c3 = tClassAt(tLcI, ib + ivec2(1, 1), size); }
  else { c0 = tClassAt(tLcO, ib, size); c1 = tClassAt(tLcO, ib + ivec2(1, 0), size); c2 = tClassAt(tLcO, ib + ivec2(0, 1), size); c3 = tClassAt(tLcO, ib + ivec2(1, 1), size); }
  int m0 = T_CLASS2MAT[c0], m1 = T_CLASS2MAT[c1], m2 = T_CLASS2MAT[c2], m3 = T_CLASS2MAT[c3];
  float w0 = (1.0 - f.x) * (1.0 - f.y), w1 = f.x * (1.0 - f.y), w2 = (1.0 - f.x) * f.y, w3 = f.x * f.y;
  // total weight per corner material
  float s0 = w0 + (m1 == m0 ? w1 : 0.0) + (m2 == m0 ? w2 : 0.0) + (m3 == m0 ? w3 : 0.0);
  float s1 = w1 + (m0 == m1 ? w0 : 0.0) + (m2 == m1 ? w2 : 0.0) + (m3 == m1 ? w3 : 0.0);
  float s2 = w2 + (m0 == m2 ? w0 : 0.0) + (m1 == m2 ? w1 : 0.0) + (m3 == m2 ? w3 : 0.0);
  float s3 = w3 + (m0 == m3 ? w0 : 0.0) + (m1 == m3 ? w1 : 0.0) + (m2 == m3 ? w2 : 0.0);
  int ma = m0; float sa = s0;
  if (s1 > sa) { ma = m1; sa = s1; }
  if (s2 > sa) { ma = m2; sa = s2; }
  if (s3 > sa) { ma = m3; sa = s3; }
  int mb = ma; float sb = 0.0;
  if (m0 != ma && s0 > sb) { mb = m0; sb = s0; }
  if (m1 != ma && s1 > sb) { mb = m1; sb = s1; }
  if (m2 != ma && s2 > sb) { mb = m2; sb = s2; }
  if (m3 != ma && s3 > sb) { mb = m3; sb = s3; }
  return vec3(float(ma), float(mb), sb / max(1e-4, sa + sb));
}

struct TDetail { vec3 mod; vec2 n; float h; float cav; };

// Sample one detail material at near (2 anti-tiling periods) + far scale; explicit gradients so it
// is safe in divergent branches.
TDetail tSampleDetail(int m, vec2 p, vec2 dpx, vec2 dpy, float nearW, float farW, float antiTile, bool two) {
  TDetail d; d.mod = vec3(1.0); d.n = vec2(0.0); d.h = 0.5; d.cav = 1.0;
  vec3 pers = tMatPer[m];
  float per = pers.x;
  vec4 look = tMatLook[m];
  float lf = float(m);
  vec3 avg = textureLod(tDetA, vec3(0.5, 0.5, lf), 16.0).rgb;
  if (nearW > 0.001) {
    vec2 uv = p / per;
    vec4 a = textureGrad(tDetA, vec3(uv, lf), dpx / per, dpy / per);
    vec4 nn = textureGrad(tDetN, vec3(uv, lf), dpx / per, dpy / per);
    if (two) {
      // second, incommensurate period (1024/n rule keeps it seamless) blended by a noise mask
      float per2 = pers.y;
      vec2 uv2 = p / per2 + 0.37;
      vec4 a2 = textureGrad(tDetA, vec3(uv2, lf), dpx / per2, dpy / per2);
      vec4 n2 = textureGrad(tDetN, vec3(uv2, lf), dpx / per2, dpy / per2);
      a = mix(a, a2, antiTile); nn = mix(nn, n2, antiTile);
    }
    d.mod = mix(vec3(1.0), a.rgb / max(avg, vec3(0.02)), look.x * nearW);
    d.n = (nn.rg * 2.0 - 1.0) * look.z * nearW;
    d.h = a.a;
    d.cav = mix(1.0, nn.b, nearW);
  }
  if (farW > 0.001) {
    float perF = pers.z;
    vec2 uvF = p / perF;
    vec4 a = textureGrad(tDetA, vec3(uvF, lf), dpx / perF, dpy / perF);
    vec4 nn = textureGrad(tDetN, vec3(uvF, lf), dpx / perF, dpy / perF);
    d.mod *= mix(vec3(1.0), a.rgb / max(avg, vec3(0.02)), look.y * farW);
    d.n += (nn.rg * 2.0 - 1.0) * look.z * 0.6 * farW;
    d.h = mix(d.h, a.a, 0.5 * farW * (1.0 - nearW));
    d.cav *= mix(1.0, nn.b, 0.6 * farW);
  }
  return d;
}
`;

const FRAG_MAP = /* glsl */`
  vec2 tXZ = vTWorld.xz;
  vec3 tView = vTWorld - cameraPosition;
  float tDist = length(tView);
  float twi = tWInner(tXZ), two = tWOuter(tXZ);
  // height + sdf (fragment rate, hardware mips)
  vec2 tHs = mix(mix(vec2(${glslFloat(DEEP_FLOOR)}, ${glslFloat(NO_SDF)}), texture(tHsO, (tXZ - tRectO.xy) * tRectO.zw).rg, two),
                 texture(tHsI, (tXZ - tRectI.xy) * tRectI.zw).rg, twi);
  // macro normal
  vec2 tNn = mix(mix(vec2(0.0), texture(tNO, (tXZ - tRectO.xy) * tRectO.zw).rg * 2.0 - 1.0, two),
                 texture(tNI, (tXZ - tRectI.xy) * tRectI.zw).rg * 2.0 - 1.0, twi);
  vec3 tN = normalize(vec3(tNn.x, sqrt(max(0.0, 1.0 - dot(tNn, tNn))), tNn.y));
  // imagery
  vec2 tUvI = (tXZ - tImgRectI.xy) * tImgRectI.zw;
  vec2 tUvO = (tXZ - tImgRectO.xy) * tImgRectO.zw;
  vec2 tTpp = fwidth(tUvI * tImgSizeI);
  float tMag = max(tTpp.x, tTpp.y);
  vec3 tCI = texture(tImgI, tUvI).rgb;
  vec3 tCO = texture(tImgO, tUvO).rgb;
#if T_DETAIL >= 2
  if (tMag < 1.0 && twi > 0.0) tCI = mix(tCatmull(tImgI, tUvI, tImgSizeI), tCI, smoothstep(0.5, 1.0, tMag));
#endif
#if T_DETAIL >= 1
  // unsharp mask: restores local contrast of the 10 m imagery (fades out where it is minified)
  {
    vec3 blurI = textureLod(tImgI, tUvI, log2(max(tMag, 0.5)) + 1.8).rgb;
    tCI = max(vec3(0.0), tCI + (tCI - blurI) * 0.45 * (1.0 - smoothstep(1.0, 3.0, tMag)));
  }
#endif
  float twiImg = twi * tImgHas.x, twoImg = two * tImgHas.y;
  vec3 tMacro = mix(tCO, tCI, twiImg / max(1e-4, twiImg + twoImg * (1.0 - twiImg)));
  bool tHasImg = (twiImg + twoImg) > 0.001;
  tMacro *= tImgHas.z;
  float tLum = dot(tMacro, vec3(0.2126, 0.7152, 0.0722));
  tMacro = max(vec3(0.0), mix(vec3(tLum), tMacro, tImgHas.w));

  // materials
  vec3 tMats = tMaterials(tXZ, tMacro);
  int tMa = int(tMats.x + 0.5), tMb = int(tMats.y + 0.5);
  float tBl = tMats.z;
  // the 10 m imagery knows better than the land cover where the trees are: dark green pixels on
  // vegetated classes get the tree-canopy material, pale dry pixels get grass
  if (tHasImg && (tMa == ${MAT.GRASS} || tMa == ${MAT.SHRUB} || tMa == ${MAT.FOREST} || tMa == ${MAT.WETLAND})) {
    float g = tMacro.g / max(1e-4, 0.5 * (tMacro.r + tMacro.b));
    float tree = smoothstep(0.11, 0.06, tLum) * smoothstep(1.02, 1.2, g);
    float dry = smoothstep(0.1, 0.16, tLum) * smoothstep(1.1, 0.95, g);
    if (tree > 0.5 && tMa != ${MAT.FOREST}) { tMb = tMa; tMa = ${MAT.FOREST}; tBl = 1.0 - tree; }
    else if (dry > 0.5 && tMa == ${MAT.FOREST}) { tMb = tMa; tMa = ${MAT.GRASS}; tBl = 1.0 - dry; }
  }
  if (!tHasImg) tMacro = mix(tMatColor[tMa], tMatColor[tMb], tBl);

  float tSlope = 1.0 - tN.y;
  float tRockW = smoothstep(0.22, 0.4, tSlope) * (tMa == ${MAT.URBAN} ? 0.3 : 1.0);
  vec3 tAlbedo = tMacro;
  vec3 tNw = tN;
  float tCav = 1.0;
  float tRough = mix(tMatLook[tMa].w, tMatLook[tMb].w, tBl);
#if T_DETAIL >= 1
  vec2 tDpx = dFdx(vTDetail), tDpy = dFdy(vTDetail);
  float tNearW = 1.0 - smoothstep(tDetailDist.x, tDetailDist.y, tDist);
  float tFarW = 1.0 - smoothstep(tDetailDist.z, tDetailDist.w, tDist);
  if (tFarW > 0.001) {
    float tAnti = smoothstep(0.35, 0.65, tVnoise(tXZ * 0.031) * 0.7 + tVnoise(tXZ * 0.11) * 0.3);
    TDetail dA = tSampleDetail(tMa, vTDetail, tDpx, tDpy, tNearW, tFarW, tAnti, T_DETAIL >= 2);
    TDetail d = dA;
    if (tBl > 0.01) {
      TDetail dB = tSampleDetail(tMb, vTDetail, tDpx, tDpy, tNearW, tFarW, tAnti, false);
      // height-blend: the taller detail wins at the transition (grass between rocks, etc.)
      float ha = dA.h * 0.6 + (1.0 - tBl), hb = dB.h * 0.6 + tBl;
      float hm = max(ha, hb) - 0.18;
      float ba = max(ha - hm, 0.0), bb = max(hb - hm, 0.0);
      float k = bb / max(1e-4, ba + bb);
      d.mod = mix(dA.mod, dB.mod, k); d.n = mix(dA.n, dB.n, k); d.cav = mix(dA.cav, dB.cav, k); d.h = mix(dA.h, dB.h, k);
      tRough = mix(tMatLook[tMa].w, tMatLook[tMb].w, k);
      if (!tHasImg) tAlbedo = mix(tMatColor[tMa], tMatColor[tMb], k);
    }
    if (tRockW > 0.01) {
      TDetail dR = tSampleDetail(${MAT.ROCK}, vTDetail, tDpx, tDpy, tNearW, tFarW, tAnti, false);
      float k = clamp(tRockW + (dR.h - d.h) * 0.6 * tRockW * (1.0 - tRockW) * 4.0, 0.0, 1.0);
      d.mod = mix(d.mod, dR.mod, k); d.n = mix(d.n, dR.n, k); d.cav = mix(d.cav, dR.cav, k);
      tRough = mix(tRough, tMatLook[${MAT.ROCK}].w, k);
      tAlbedo = mix(tAlbedo, tAlbedo * vec3(1.05, 1.0, 0.95) * 0.85, k * 0.5);
    }
    tAlbedo *= d.mod;
    tCav = d.cav;
    tNw = normalize(vec3(tN.x + d.n.x * tN.y, tN.y, tN.z + d.n.y * tN.y));
  }
#endif
  // coastline: wet band along the waterline + darker, tinted seabed below sea level
  float tSdf = tHs.y, tH = tHs.x;
  float tWetW = 6.0 + 10.0 * tExposure;
  float tWet = (1.0 - smoothstep(0.0, tWetW, tSdf + (tVnoise(tXZ * 0.08) - 0.5) * tWetW * 0.8)) * step(-30.0, tSdf);
  tWet *= smoothstep(4.0, 1.0, tH); // only near sea level
  tAlbedo *= mix(1.0, 0.55, tWet);
  tRough = mix(tRough, 0.28, tWet);
  if (tH < 0.0) { float u = clamp(-tH / 4.0, 0.0, 1.0); tAlbedo *= mix(vec3(0.75, 0.8, 0.8), vec3(0.35, 0.5, 0.52), u); tRough = 0.3; }
  // inland water (reservoirs / lakes above sea level)
  if (tSdf < -3.0 && tH > 0.5) { tAlbedo = vec3(0.015, 0.025, 0.026); tRough = 0.06; tNw = tN; tCav = 1.0; }
  tAlbedo *= mix(1.0, tCav, 0.6);
  if (tDebug > 0.5) {
    vec3 mc[8] = vec3[8](vec3(0.2,0.6,0.1), vec3(0.0,0.25,0.0), vec3(0.45,0.5,0.2), vec3(0.9,0.8,0.5), vec3(0.5,0.4,0.35), vec3(0.5), vec3(0.45,0.3,0.15), vec3(0.1,0.5,0.5));
    tAlbedo = tDebug < 1.5 ? vec3(0.25) * tAlbedo / max(tMacro, vec3(0.01)) : mix(mc[tMa], mc[tMb], tBl);
  }
  diffuseColor.rgb = clamp(tAlbedo, 0.0, 1.0);
  float tAO = mix(1.0, tCav, 0.5);
`;

/**
 * @returns {{ material: THREE.MeshStandardMaterial, uniforms: object, setDetail(level:number):void }}
 */
export function createTerrainMaterial(td, detailTex, sel) {
  const tex = td.tex;
  const rect = (g) => (g ? new THREE.Vector4(g.minX, g.minZ, 1 / (g.maxX - g.minX), 1 / (g.maxZ - g.minZ)) : new THREE.Vector4(0, 0, 1, 1));
  const I = td.inner, O = td.outer;
  const u = {
    tHsI: { value: tex.hsI }, tHsO: { value: tex.hsO }, tNI: { value: tex.nI }, tNO: { value: tex.nO },
    tRectI: { value: rect(I) }, tRectO: { value: rect(O) },
    tTexel: { value: new THREE.Vector2(I ? I.texel : 1, O ? O.texel : 1) },
    tHas: { value: new THREE.Vector4(I ? 1 : 0, O ? 1 : 0, O ? INNER_BLEND : OUTER_BLEND, OUTER_BLEND) },
    tMorph: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    tLodRatio: { value: 0.01 },
    tCamAGL: { value: 100 },
    tDetailOrigin: { value: new THREE.Vector2() },
    tImgI: { value: tex.imgI }, tImgO: { value: tex.imgO },
    tImgRectI: { value: rect(td.imgRectI) }, tImgRectO: { value: rect(td.imgRectO) },
    tImgSizeI: { value: new THREE.Vector2(tex.imgI.image?.width || 1, tex.imgI.image?.height || 1) },
    tImgHas: { value: new THREE.Vector4(td.hasImgI ? 1 : 0, td.hasImgO ? 1 : 0, 1.0, 1.0) },
    tLcI: { value: tex.lcI }, tLcO: { value: tex.lcO },
    tLcRectI: { value: rect(td.lcRectI) }, tLcRectO: { value: rect(td.lcRectO) },
    tLcSize: { value: new THREE.Vector4(td.lcRectI?.cols || 1, td.lcRectI?.rows || 1, td.lcRectO?.cols || 1, td.lcRectO?.rows || 1) },
    tLcHas: { value: new THREE.Vector2(td.hasLcI ? 1 : 0, td.hasLcO ? 1 : 0) },
    tDetA: { value: detailTex?.albedo || null }, tDetN: { value: detailTex?.normal || null },
    tMatPer: { value: MAT_PARAMS.map((p) => { const n = Math.round(1024 / p.period); return new THREE.Vector3(1024 / n, 1024 / Math.round(n / 1.2857), 1024 / Math.max(1, Math.round(n / p.far))); }) },
    tMatLook: { value: MAT_LOOK.map((a) => new THREE.Vector4(...a)) },
    tMatColor: { value: MAT_COLOR.map((a) => new THREE.Vector3(...a)) },
    tDetailDist: { value: new THREE.Vector4(600, 1500, 3000, 8000) },
    tExposure: { value: 1.0 },
    tDebug: { value: 0 },
  };
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.0 });
  material.name = 'terrain';
  let detail = 2;
  material.defines = { T_DETAIL: detail };
  material.customProgramCacheKey = () => `terrain-v1-${material.defines.T_DETAIL}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', VERT_MAIN)
      .replace('#include <begin_vertex>', 'vec3 transformed = vTWorld;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
      .replace('#include <normal_fragment_begin>', `
        float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
        vec3 normal = normalize((viewMatrix * vec4(tNw, 0.0)).xyz);
        vec3 nonPerturbedNormal = normal;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= tAO; reflectedLight.indirectSpecular *= tAO;`);
  };
  return {
    material,
    uniforms: u,
    setDetail(level) {
      level = Math.max(0, Math.min(3, level | 0));
      const d = level >= 2 ? 2 : level;
      if (d !== detail) { detail = d; material.defines.T_DETAIL = d; material.needsUpdate = true; }
      const s = [0.6, 0.85, 1.0, 1.4][level];
      u.tDetailDist.value.set(600 * s, 1500 * s, 3000 * s, 8000 * s);
    },
  };
}
