// Terrain material: MeshStandardMaterial patched with onBeforeCompile, so lights, shadows (receive),
// the env system's fog chunks and the logarithmic depth buffer all keep working.
//
// Vertex stage (CDLOD): each instance is a quadrant (16x16 quads); its (x0, z0, spacing, level) is
// read from the tNodes float texture by gl_InstanceID (filled in onBeforeRender with the camera
// that is actually rendering, so camera cuts never show a stale selection).
// Heights come from R16F textures via texelFetch + manual bilinear (exactly the CPU's getHeight
// grids: hi 7.5 m inside HI, base 30 m inside the map, far 240 m elsewhere). Odd vertices morph onto
// the next coarser lattice as the camera distance approaches the level's range (crack-free).
//
// Fragment stage: per-pixel normals from RG8 normal maps, satellite imagery (hi -> base -> procedural
// beyond the map), landcover-driven detail (tree crowns, grass grain, rock on steep slopes), seabed
// colour under water, mild compensation of shadows baked into the imagery, night glow of built-up areas.
import * as THREE from 'three';
import { MAX_LEVELS } from './lod.js';
import { DETAIL_GRADIENT_GAIN } from './detail.js';

const VERT_PARS = /* glsl */ `
#define T_MAX_LEVELS ${MAX_LEVELS}
uniform highp sampler2D tNodes; // per instance (256 per row): quadrant origin x, z; vertex spacing; level
uniform highp sampler2D tHiH;
uniform highp sampler2D tBaseH;
uniform highp sampler2D tFarH;
uniform sampler2D tHiN;
uniform sampler2D tBaseN;
uniform sampler2D tFarN;
uniform vec4 uHiG;   // x0, z0, 1/dx, dx
uniform vec4 uBaseG;
uniform vec4 uFarG;
uniform vec4 uHiR;   // bilinear domain: x0, z0, x0 + (nx-1) dx, z0 + (nz-1) dx
uniform vec4 uBaseR;
uniform vec2 uMorph[T_MAX_LEVELS]; // morph start, 1 / (end - start)
uniform vec3 uLodCam;
varying vec3 vTPos;
varying vec2 vTInfo; // level, morph

bool tInRect(vec2 p, vec4 r) { return p.x >= r.x && p.y >= r.y && p.x < r.z && p.y < r.w; }

float tGridH(highp sampler2D t, vec4 g, vec2 p) {
  ivec2 sz = textureSize(t, 0);
  vec2 f = clamp((p - g.xy) * g.z, vec2(0.0), vec2(sz - 1));
  ivec2 i = min(ivec2(f), sz - 2);
  vec2 w = f - vec2(i);
  float h00 = texelFetch(t, i, 0).r;
  float h10 = texelFetch(t, i + ivec2(1, 0), 0).r;
  float h01 = texelFetch(t, i + ivec2(0, 1), 0).r;
  float h11 = texelFetch(t, i + ivec2(1, 1), 0).r;
  return mix(mix(h00, h10, w.x), mix(h01, h11, w.x), w.y);
}

float terrainHeight(vec2 p) {
  if (tInRect(p, uHiR)) return tGridH(tHiH, uHiG, p);
  if (tInRect(p, uBaseR)) return tGridH(tBaseH, uBaseG, p);
  return tGridH(tFarH, uFarG, p);
}

vec3 tDecodeN(vec2 n2) {
  n2 = n2 * 2.0 - 1.0;
  return vec3(n2.x, sqrt(max(1.0 - dot(n2, n2), 0.0)), n2.y);
}

vec2 tGridUV(vec4 g, vec2 sz, vec2 p) { return ((p - g.xy) * g.z + 0.5) / sz; }

vec3 terrainNormalV(vec2 p) {
  if (tInRect(p, uHiR)) return tDecodeN(textureLod(tHiN, tGridUV(uHiG, vec2(textureSize(tHiN, 0)), p), 0.0).rg);
  if (tInRect(p, uBaseR)) return tDecodeN(textureLod(tBaseN, tGridUV(uBaseG, vec2(textureSize(tBaseN, 0)), p), 0.0).rg);
  return tDecodeN(textureLod(tFarN, tGridUV(uFarG, vec2(textureSize(tFarN, 0)), p), 0.0).rg);
}
`;

const VERT_MAIN = /* glsl */ `
  vec4 aNode = texelFetch(tNodes, ivec2(gl_InstanceID & 255, gl_InstanceID >> 8), 0);
  vec2 tGrid = position.xz;               // integer lattice coordinates inside the quadrant (0..16)
  float tSp = aNode.z;
  vec2 tXZ = aNode.xy + tGrid * tSp;
  float tH0 = terrainHeight(tXZ);
  float tD = distance(vec3(tXZ.x, tH0, tXZ.y), uLodCam);
  vec2 tMc = uMorph[int(aNode.w + 0.5)];
  float tK = clamp((tD - tMc.x) * tMc.y, 0.0, 1.0);
  tXZ -= mod(tGrid, 2.0) * (tK * tSp);     // odd vertices slide onto the coarser lattice
  vec3 tPos = vec3(tXZ.x, terrainHeight(tXZ), tXZ.y);
  vTPos = tPos;
  vTInfo = vec2(aNode.w, tK);
  vec3 objectNormal = terrainNormalV(tXZ);
`;

const FRAG_PARS = /* glsl */ `
uniform sampler2D tHiN;
uniform sampler2D tBaseN;
uniform sampler2D tFarN;
uniform vec4 uHiG;
uniform vec4 uBaseG;
uniform vec4 uFarG;
uniform vec4 uHiR;
uniform vec4 uBaseR;
uniform sampler2D tImgHi;
uniform sampler2D tImgBase;
uniform vec4 uImgHiR;      // minX, minZ, maxX, maxZ
uniform vec4 uImgBaseR;
uniform vec2 uImgOn;       // hi, base availability (0..1, fades in)
uniform sampler2D tLand;   // landcover RGBA: water, tree, built-up, grass/scrub
uniform vec4 uLandR;
uniform float uLandOn;
uniform sampler2D tCanopy; // R per-crown tint, G crown brightness, BA crown relief gradient
uniform sampler2D tGround; // R grain, G streaks, BA grain relief gradient
uniform float uNight;
uniform vec3 uKeyDir;      // direction toward the key light (sun / moon), world space
uniform vec3 uS2Sun;       // sun direction of the imagery acquisitions (shadow compensation)
uniform float uAlbedoGain;
uniform float uDetail;     // detail strength 0..1
uniform float uGlow;       // night glow intensity of built-up areas
uniform sampler2D tSunNear; // key-light visibility (terrain horizon shadows), see sunshadow.js
uniform sampler2D tSunFar;
uniform vec4 uSunNearR;
uniform vec4 uSunFarR;
uniform float uSunOn;
uniform sampler2D tZones;  // flatten-zone influence atlas (R8), see rasterizeZoneMasks()
uniform vec4 uZoneR[4];    // world bounds of each zone tile
uniform vec3 uZoneV[4];    // atlas v0, v1, uMax
uniform int uZoneN;
uniform int uDebug;
varying vec3 vTPos;
varying vec2 vTInfo;

#define T_GGAIN ${DETAIL_GRADIENT_GAIN.toFixed(3)}

bool tInRect(vec2 p, vec4 r) { return p.x >= r.x && p.y >= r.y && p.x < r.z && p.y < r.w; }
vec3 tDecodeN(vec2 n2) {
  n2 = n2 * 2.0 - 1.0;
  return vec3(n2.x, sqrt(max(1.0 - dot(n2, n2), 0.0)), n2.y);
}
vec2 tGridUV(vec4 g, vec2 sz, vec2 p) { return ((p - g.xy) * g.z + 0.5) / sz; }
float tEdgeDist(vec2 p, vec4 r) { vec2 d = min(p - r.xy, r.zw - p); return min(d.x, d.y); }
// 0 at the rectangle edge -> 1 at \`band\` metres inside
float tEdgeW(vec2 p, vec4 r, float band) { return smoothstep(0.0, band, tEdgeDist(p, r)); }
vec3 tSampleN(sampler2D t, vec4 g, vec2 p, vec2 dx, vec2 dy) {
  vec2 sz = vec2(textureSize(t, 0));
  vec2 s = g.z / sz;
  return tDecodeN(textureGrad(t, tGridUV(g, sz, p), dx * s, dy * s).rg);
}
vec3 terrainNormalF(vec2 p, vec2 dx, vec2 dy) {
  vec3 n;
  if (tInRect(p, uBaseR)) {
    n = tSampleN(tBaseN, uBaseG, p, dx, dy);
    float wf = tEdgeW(p, uBaseR, 1500.0);
    if (wf < 1.0) n = normalize(mix(tSampleN(tFarN, uFarG, p, dx, dy), n, wf));
    if (tInRect(p, uHiR)) n = normalize(mix(n, tSampleN(tHiN, uHiG, p, dx, dy), tEdgeW(p, uHiR, 300.0)));
  } else {
    n = tSampleN(tFarN, uFarG, p, dx, dy);
  }
  return n;
}
// imagery: trilinear/anisotropic when minified; smooth B-spline when magnified (no texel diamonds)
vec3 tImg(sampler2D t, vec4 r, vec2 p, vec2 dx, vec2 dy, float magnify) {
  vec2 s = 1.0 / (r.zw - r.xy);
  vec2 uv = (p - r.xy) * s;
  vec3 c = textureGrad(t, uv, dx * s, dy * s).rgb;
#if T_QUALITY > 0
  if (magnify > 0.0) {
    vec2 sz = vec2(textureSize(t, 0));
    vec2 st = uv * sz - 0.5;
    vec2 i = floor(st);
    vec2 f = st - i;
    vec2 f2 = f * f;
    vec2 f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
    vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
    vec2 w3 = f3 / 6.0;
    vec2 g0 = w0 + w1;
    vec2 g1 = w2 + w3;
    vec2 h0 = (i - 0.5 + w1 / g0) / sz;
    vec2 h1 = (i + 1.5 + w3 / g1) / sz;
    vec3 b = g0.y * (g0.x * textureLod(t, vec2(h0.x, h0.y), 0.0).rgb + g1.x * textureLod(t, vec2(h1.x, h0.y), 0.0).rgb)
           + g1.y * (g0.x * textureLod(t, vec2(h0.x, h1.y), 0.0).rgb + g1.x * textureLod(t, vec2(h1.x, h1.y), 0.0).rgb);
    c = mix(c, b, magnify);
  }
#endif
  return c;
}
float tLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// airfield influence: 1 inside a flatten zone, the bake's blend weight around it, else 0
float tZone(vec2 p) {
  float w = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uZoneN) break;
    vec4 r = uZoneR[i];
    if (p.x > r.x && p.y > r.y && p.x < r.z && p.y < r.w) {
      vec2 f = (p - r.xy) / (r.zw - r.xy);
      w = max(w, texture(tZones, vec2(f.x * uZoneV[i].z, mix(uZoneV[i].x, uZoneV[i].y, f.y))).r);
    }
  }
  return w;
}
float tHash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

// Adds a detail height field with world-space gradient g = (dh/dx, dh/dz) to the surface of normal n.
vec3 tBump(vec3 n, vec2 g) {
  float ny = max(n.y, 0.08);
  return normalize(vec3(n.x / ny - g.x, 1.0, n.z / ny - g.y));
}
`;

// Palette: linear sRGB, calibrated against the Sentinel-2 grade of imagery-base.jpg per landcover
// class (grass ~(0.28, 0.20, 0.09), forest ~(0.095, 0.104, 0.027), urban ~(0.39, 0.33, 0.24)).
const FRAG_ALBEDO = /* glsl */ `
  vec2 tP = vTPos.xz;
  float tH = vTPos.y;
  vec2 tDx = dFdx(tP);
  vec2 tDy = dFdy(tP);
  // pixel footprint in metres: the minor axis decides what detail is resolvable (anisotropic
  // filtering takes care of the stretched major axis at grazing angles)
  float tFoot = min(length(tDx), length(tDy));
  vec3 tNg = terrainNormalF(tP, tDx, tDy);                  // geometric normal (DEM)
  float tSlope = 1.0 - tNg.y;

  // --- detail samples (tileable, mip-mapped; canopy sampled twice, rotated, against tiling)
  const mat2 tRot = mat2(0.7986, 0.6018, -0.6018, 0.7986);   // 37 degrees
  vec4 tCa = texture(tCanopy, tP / 397.0);                  // crowns 8-16 m
#if T_QUALITY > 0
  vec4 tCb = texture(tCanopy, (tRot * tP) / 311.0);
  float tSel = smoothstep(0.38, 0.62, texture(tGround, tP / 2900.0).r);
#else
  vec4 tCb = tCa;
  float tSel = 0.0;
#endif
  vec2 tCgA = (tCa.ba - 0.5) * (2.0 / T_GGAIN) * (512.0 / 397.0);
  vec2 tCgB = transpose(tRot) * ((tCb.ba - 0.5) * (2.0 / T_GGAIN) * (512.0 / 311.0));
  float tCrown = mix(tCa.g, tCb.g, tSel);
  float tTint = mix(tCa.r, tCb.r, tSel) - 0.5;
  vec2 tCrownG = mix(tCgA, tCgB, tSel);
  vec4 tGf = texture(tGround, tP / 47.0);                   // fine grain (~9 cm texels)
  vec4 tGm = texture(tGround, (tRot * tP) / 433.0);         // medium mottling
  vec2 tGfG = (tGf.ba - 0.5) * (2.0 / T_GGAIN) * (512.0 / 47.0);
  float tMacro = texture(tGround, tP / 4100.0).r - 0.5 + 0.6 * (texture(tGround, (tRot * tP) / 1370.0).r - 0.5);
  // detail fades by screen footprint (m per pixel): fine grain first, crowns later
  float tNear = uDetail * (1.0 - smoothstep(0.35, 1.6, tFoot));
  float tNearC = uDetail * (1.0 - smoothstep(1.2, 5.0, tFoot));

  // --- landcover (water, tree, built, grass/scrub) inside the map
  bool tInWorld = tInRect(tP, uImgBaseR);
  vec4 tLc = vec4(0.0);
  float tHasLc = 0.0;
  if (uLandOn > 0.5 && tInRect(tP, uLandR)) {
    vec2 s = 1.0 / (uLandR.zw - uLandR.xy);
    tLc = textureGrad(tLand, (tP - uLandR.xy) * s, tDx * s, tDy * s);
    tHasLc = tEdgeW(tP, uLandR, 600.0);
  }

  // --- procedural cover (beyond the map): oak/redwood on north-facing and higher slopes, golden
  // grass on south-facing ones, suburbs on the low flatlands, farm fields in the Central Valley
  float tNorth = -tNg.z;
  float tValley = smoothstep(45000.0, 58000.0, tP.x + 6000.0 * tMacro);
  float tForestP = 0.42 + 1.3 * tNorth * smoothstep(0.03, 0.25, tSlope) + 1.1 * tMacro
                 + 0.35 * smoothstep(150.0, 600.0, tH) + 0.25 * smoothstep(0.1, 0.35, tSlope)
                 - 0.55 * tValley - 0.3 * (1.0 - smoothstep(20.0, 120.0, tH));
  tForestP = smoothstep(0.45, 0.8, tForestP);
  float tUrbanP = (1.0 - smoothstep(30.0, 110.0, tH)) * (1.0 - smoothstep(0.025, 0.09, tSlope))
                * smoothstep(-0.15, 0.1, tMacro + 0.1) * (1.0 - tValley) * step(0.5, tH);
  float tFarmP = tValley * (1.0 - smoothstep(0.02, 0.08, tSlope)) * (1.0 - smoothstep(60.0, 250.0, tH));
  vec2 tField = floor(tP / vec2(805.0, 402.0) + vec2(0.0, step(0.5, fract(floor(tP.x / 805.0) * 0.5)) * 0.5));
  float tFh = tHash(tField);
  vec3 cField = tFh < 0.3 ? vec3(0.085, 0.12, 0.035) : tFh < 0.55 ? vec3(0.30, 0.235, 0.12) : tFh < 0.8 ? vec3(0.21, 0.17, 0.10) : vec3(0.075, 0.09, 0.035);
  vec3 cGrass = mix(vec3(0.20, 0.15, 0.07), vec3(0.33, 0.235, 0.11), clamp(0.5 + 1.6 * tMacro + (tGm.r - 0.5), 0.0, 1.0));
  vec3 cForest = mix(vec3(0.055, 0.07, 0.022), vec3(0.11, 0.115, 0.035), clamp(0.5 + 1.2 * tMacro, 0.0, 1.0));
  vec3 cUrban = mix(vec3(0.24, 0.22, 0.18), vec3(0.37, 0.32, 0.24), tGm.r) * mix(1.0, 0.8, tCrown);
  vec3 cRock = vec3(0.24, 0.21, 0.17);
  vec3 tProc = mix(cGrass, cForest, tForestP);
  tProc = mix(tProc, cUrban, tUrbanP * 0.85);
  tProc = mix(tProc, cField, tFarmP);
  tProc = mix(tProc, cRock, smoothstep(0.4, 0.7, tSlope) * 0.6);

  // cover fractions used for detail: landcover inside the map, procedural outside
  float tForest = mix(tForestP * (1.0 - tUrbanP), tLc.g, tHasLc);
  float tUrban = mix(tUrbanP, tLc.b, tHasLc);
  float tGrass = mix((1.0 - tForestP) * (1.0 - tUrbanP) * (1.0 - tFarmP), tLc.a, tHasLc);
  float tBare = mix(0.0, clamp(1.0 - tLc.r - tLc.g - tLc.b - tLc.a, 0.0, 1.0), tHasLc);

  // --- satellite imagery: hi (10 m) -> base (20 m) -> procedural (noisy boundary at the map edge)
  vec3 tAlb = tProc;
  float tImgW = 0.0;
  if (uImgOn.y > 0.0 && tInWorld) {
    // hi imagery wins inside HI_BOUNDS; the 20 m base is only sampled where it shows
    float wHi = uImgOn.x > 0.0 && tInRect(tP, uImgHiR) ? uImgOn.x * tEdgeW(tP, uImgHiR, 400.0) : 0.0;
    vec3 img = vec3(0.0);
    vec3 imgLo = vec3(0.0);
    // chroma of open ground (grass, dirt) from ~3 texels around: at close range the raw 10 m pixels
    // read as orange/pink blotches; luminance structure (tracks, mown patterns) is kept, softened
    float soft = clamp(tGrass + tBare, 0.0, 1.0) * (1.0 - tUrban) * smoothstep(6.0, 1.5, tFoot);
    if (wHi < 1.0) {
      img = tImg(tImgBase, uImgBaseR, tP, tDx, tDy, smoothstep(18.0, 6.0, tFoot));
      if (soft > 0.0) imgLo = textureLod(tImgBase, (tP - uImgBaseR.xy) / (uImgBaseR.zw - uImgBaseR.xy), 1.6).rgb;
    }
    if (wHi > 0.0) {
      img = mix(img, tImg(tImgHi, uImgHiR, tP, tDx, tDy, smoothstep(9.0, 3.0, tFoot)), wHi);
      if (soft > 0.0) imgLo = mix(imgLo, textureLod(tImgHi, (tP - uImgHiR.xy) / (uImgHiR.zw - uImgHiR.xy), 1.8).rgb, wHi);
    }
    if (soft > 0.0) {
      float lr = tLuma(img) / max(tLuma(imgLo), 1e-4);
      img = mix(img, imgLo * pow(clamp(lr, 0.25, 4.0), 0.55), soft);
    }
    // undo part of the terrain shading baked into the imagery (sun of the acquisitions)
    float s2 = (0.3 + 0.7 * max(dot(tNg, uS2Sun), 0.0)) / (0.3 + 0.7 * uS2Sun.y);
    img /= clamp(mix(1.0, s2, 0.55), 0.75, 1.35);
    float edgeD = tEdgeDist(tP, uImgBaseR);
    float edge = edgeD + 1100.0 * (tMacro + 0.35 * (tGm.r - 0.5));  // irregular, not a straight seam
    tImgW = uImgOn.y * smoothstep(250.0, 1500.0, edge) * smoothstep(0.0, 300.0, edgeD);
    tAlb = mix(tProc, img * uAlbedoGain, tImgW);
  }

  // --- airfields: fill edges are rock riprap (the imagery shows water where the zone raised the
  // bay floor), infields are mown grass
  float tAir = uZoneN > 0 ? tZone(tP) : 0.0;
  if (tAir > 0.0) {
    // water in the imagery (landcover, or a dark teal pixel mixed from water + rock at the shoreline)
    float lum = tLuma(tAlb);
    float teal = smoothstep(0.0, 0.05, tAlb.g - tAlb.r) * (1.0 - smoothstep(0.12, 0.3, lum));
    float wet = max(smoothstep(0.15, 0.55, tLc.r), teal) * smoothstep(0.15, 0.8, tH);
    vec3 rip = vec3(0.25, 0.235, 0.21) * (0.7 + 0.6 * tGf.r) * (0.85 + 0.3 * tGm.r);
    tAlb = mix(tAlb, rip, wet * tAir);
    // faint mowing stripes (8 m passes along the runways' 118 deg axis) on infield grass, close up only
    float along = dot(tP, vec2(0.4695, 0.8829)) / 16.0;
    float stripe = smoothstep(0.2, 0.3, fract(along)) - smoothstep(0.7, 0.8, fract(along));
    tAlb *= 1.0 + (stripe - 0.5) * 0.06 * tAir * clamp(tGrass + tBare, 0.0, 1.0) * (1.0 - wet) * tNear;
  }

  // --- close-up detail (albedo modulation averages to 1 so distant colours stay put)
  float tSteep = smoothstep(0.28, 0.5, tSlope);
  float tRockW = max(tSteep * (1.0 - tUrban), tBare * smoothstep(8.0, 30.0, tH));
  float tSandW = tBare * (1.0 - smoothstep(6.0, 20.0, tH));
  // tree crowns: partial cover shows as scattered trees and clearings, not a texture edge
  float tTrees = clamp(tForest, 0.0, 1.0);
  float tCover = smoothstep(1.0 - tTrees - 0.12, 1.0 - tTrees + 0.12, 0.25 + 0.5 * tGm.r + 0.25 * tCrown);
  tAlb *= mix(vec3(1.0), (0.78 + 0.44 * tCrown) * (1.0 + tTint * vec3(0.22, 0.1, -0.18)), tCover * tNearC);
  tAlb *= 1.0 + ((tGf.r - 0.5) * 0.3 + (tGm.r - 0.5) * 0.28) * tGrass * tNear;
  // every land surface gets some ground grain up close (dirt, gravel, dry grass between runways)
  float tLand = step(0.0, tH) * (1.0 - clamp(tForest + tGrass + tUrban, 0.0, 1.0));
  tAlb *= 1.0 + ((tGf.r - 0.5) * 0.22 + (tGm.r - 0.5) * 0.2) * tLand * tNear;
  // eye-level close-ups (taxiing, landing): blades / clods at centimetre scale
  float tMicroW = uDetail * (1.0 - smoothstep(0.015, 0.12, tFoot)) * step(0.0, tH) * (1.0 - 0.7 * tForest);
#if T_QUALITY == 0
  tMicroW = 0.0;
#endif
  if (tMicroW > 0.0) {
    float tGx = texture(tGround, (tRot * tP) / 6.3).r + texture(tGround, tP / 2.7).r - 1.0;
    tAlb *= 1.0 + tGx * 0.3 * tMicroW;
  }
  tAlb *= 1.0 + ((tGm.r - 0.5) * 0.22 + (tGf.r - 0.5) * 0.12) * tUrban * tNear;
  tAlb *= mix(1.0, 0.8 + 0.4 * tGf.g, tRockW * tNear);
  tAlb *= 1.0 + (tGf.r - 0.5) * 0.08 * tSandW * tNear;
  tAlb *= 1.0 + tMacro * mix(0.25, 0.1, tImgW);

  // --- seabed under the water plane (the imagery there shows the water surface, not the bottom)
  if (tH < 0.8) {
    float depth = max(-tH, 0.0);
    vec3 bed = mix(vec3(0.21, 0.19, 0.13), vec3(0.06, 0.065, 0.045), smoothstep(0.5, 14.0, depth));
    bed *= 1.0 + 0.5 * tMacro + 0.25 * (tGm.r - 0.5);
    tAlb = mix(tAlb, bed, smoothstep(0.0, 2.0, depth));
  }

  // --- detail normals: canopy relief, grass/soil grain, rock
  // crown relief: strongest in closed canopy, gentle for scattered scrub
  vec2 tG = tCrownG * ((0.35 + 0.45 * tTrees) * tCover * tNearC);
  tG += tGfG * (0.05 * tGrass + 0.35 * tRockW + 0.02 * tSandW) * tNear;
  vec3 tNw = tBump(tNg, tG);
  // detail relief cannot catch light on slopes that face away from it (ridge self-shadowing)
  tNw = normalize(mix(tNg, tNw, smoothstep(-0.02, 0.22, dot(tNg, uKeyDir))));
  if (tH < -0.5) tNw = tNg;

  float tRough = mix(0.93, 0.82, tUrban);
  tRough = mix(tRough, 0.97, clamp(tForest, 0.0, 1.0));

  // --- night: slightly darker ground + warm glow of built-up areas (street lights come from the city)
  tAlb *= mix(1.0, 0.8, uNight);
  vec3 tEmissive = vec3(0.0);
  if (uNight > 0.0) {
    // faint, patchy light-pollution underglow; denser built-up areas glow more
    float pattern = smoothstep(0.45, 0.95, texture(tGround, tP / 390.0).r + 0.3 * texture(tGround, (tRot * tP) / 83.0).r);
    tEmissive = uNight * uGlow * tUrban * tUrban * (0.25 + 1.5 * pattern) * vec3(1.0, 0.66, 0.36) * step(0.0, tH);
  }

  if (uDebug == 1) {
    float L = vTInfo.x;
    tAlb = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + L * 0.17));
    tAlb *= 0.55 + 0.45 * (1.0 - vTInfo.y);
  } else if (uDebug == 2) {
    tAlb = tNw * 0.5 + 0.5;
  }
  // terrain-scale shadow of the key light (multiplies directional light 0 below)
  float tSunVis = 1.0;
  if (uSunOn > 0.5) {
    float vf = 1.0;
    if (tInRect(tP, uSunFarR)) vf = texture(tSunFar, (tP - uSunFarR.xy) / (uSunFarR.zw - uSunFarR.xy)).r;
    tSunVis = vf;
    if (tInRect(tP, uSunNearR)) {
      float vn = texture(tSunNear, (tP - uSunNearR.xy) / (uSunNearR.zw - uSunNearR.xy)).r;
      tSunVis = mix(vf, vn, tEdgeW(tP, uSunNearR, 1500.0));
    }
  }
  diffuseColor.rgb = tAlb;
`;

const FRAG_NORMAL = /* glsl */ `
  float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
  vec3 normal = normalize( ( viewMatrix * vec4( tNw, 0.0 ) ).xyz );
  vec3 nonPerturbedNormal = normal;
`;

/**
 * @param {object} p
 * @param {object} p.grids { hi, base, far } Grid objects (for the uniforms)
 * @param {object} p.textures { nodes, hiH, baseH, farH, hiN, baseN, farN, canopy, ground }
 * @param {object} [p.ranges] CDLOD ranges (createRanges)
 * @param {'low'|'medium'|'high'} [p.quality]
 * @returns {{material: THREE.MeshStandardMaterial, uniforms: object}}
 */
export function createTerrainMaterial({ grids, textures, ranges, quality = 'high' }) {
  const gvec = (g) => new THREE.Vector4(g.x0, g.z0, 1 / g.dx, g.dx);
  const rect = (g) => new THREE.Vector4(g.x0, g.z0, g.x0 + (g.nx - 1) * g.dx, g.z0 + (g.nz - 1) * g.dx);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;
  const morph = [];
  for (let L = 0; L < MAX_LEVELS; L++) morph.push(new THREE.Vector2(1e9, 1));
  const uniforms = {
    tNodes: { value: textures.nodes },
    tHiH: { value: textures.hiH },
    tBaseH: { value: textures.baseH },
    tFarH: { value: textures.farH },
    tHiN: { value: textures.hiN },
    tBaseN: { value: textures.baseN },
    tFarN: { value: textures.farN },
    uHiG: { value: gvec(grids.hi) },
    uBaseG: { value: gvec(grids.base) },
    uFarG: { value: gvec(grids.far) },
    uHiR: { value: rect(grids.hi) },
    uBaseR: { value: rect(grids.base) },
    uMorph: { value: morph },
    uLodCam: { value: new THREE.Vector3() },
    tImgHi: { value: black },
    tImgBase: { value: black },
    uImgHiR: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgBaseR: { value: new THREE.Vector4(0, 0, 1, 1) },
    uImgOn: { value: new THREE.Vector2(0, 0) },
    tLand: { value: black },
    uLandR: { value: new THREE.Vector4(0, 0, 1, 1) },
    uLandOn: { value: 0 },
    tCanopy: { value: textures.canopy },
    tGround: { value: textures.ground },
    uNight: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() },
    // Sentinel-2 overpass ~10:40 local solar time, Aug–Oct composite: sun azimuth ~150 deg, elevation ~48 deg
    uS2Sun: { value: new THREE.Vector3(0.334, 0.743, 0.579).normalize() },
    uAlbedoGain: { value: 1.0 },
    uDetail: { value: 1.0 },
    uGlow: { value: 0.009 },
    tSunNear: { value: black },
    tSunFar: { value: black },
    uSunNearR: { value: new THREE.Vector4(0, 0, 1, 1) },
    uSunFarR: { value: new THREE.Vector4(0, 0, 1, 1) },
    uSunOn: { value: 0 },
    tZones: { value: black },
    uZoneR: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
    uZoneV: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)) },
    uZoneN: { value: 0 },
    uDebug: { value: 0 },
  };
  if (ranges) setMorphUniforms(uniforms, ranges);

  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0, envMapIntensity: 0.6 });
  material.name = 'terrain';
  setMaterialQuality(material, quality);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', VERT_MAIN)
      .replace('#include <begin_vertex>', 'vec3 transformed = tPos;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_ALBEDO)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
      .replace('#include <normal_fragment_begin>', FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += tEmissive;')
      .replace('#include <lights_fragment_begin>', keyLightPatched());
  };
  material.customProgramCacheKey = () => `sf-terrain-v1-q${material.defines.T_QUALITY}`;
  return { material, uniforms };
}

/** 'low' compiles a cheaper fragment shader (no bicubic imagery, single canopy sample, no micro layer). */
export function setMaterialQuality(material, quality) {
  const q = quality === 'low' ? 0 : quality === 'medium' ? 1 : 2;
  material.defines = { ...(material.defines ?? {}), T_QUALITY: q };
  material.needsUpdate = true;
}

/** lights_fragment_begin with the key light (first directional / sun light) scaled by tSunVis. */
function keyLightPatched() {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const out = chunk
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tif ( UNROLLED_LOOP_INDEX == 0 ) directLight.color *= tSunVis;')
    .replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight );\n\t\tif ( UNROLLED_LOOP_INDEX == 0 ) directLight.color *= tSunVis;');
  if (out === chunk) console.warn('[terrain] could not patch lights_fragment_begin: terrain-scale sun shadows disabled');
  return out;
}

/**
 * Depth material for the shadow pass: same CDLOD vertex stage (so the shadow caster is exactly the
 * rendered surface), sharing the colour material's uniform objects.
 */
export function createTerrainDepthMaterial(uniforms) {
  const material = new THREE.MeshDepthMaterial();
  material.name = 'terrain-depth';
  const keys = ['tNodes', 'tHiH', 'tBaseH', 'tFarH', 'tHiN', 'tBaseN', 'tFarN', 'uHiG', 'uBaseG', 'uFarG', 'uHiR', 'uBaseR', 'uMorph', 'uLodCam'];
  material.onBeforeCompile = (shader) => {
    for (const k of keys) shader.uniforms[k] = uniforms[k];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `${VERT_MAIN}\nvec3 transformed = tPos;`);
  };
  material.customProgramCacheKey = () => 'sf-terrain-depth-v1';
  return material;
}

/** Writes the CDLOD morph bands into the uniforms. */
export function setMorphUniforms(uniforms, ranges) {
  const m = uniforms.uMorph.value;
  for (let L = 0; L < m.length; L++) {
    if (L < ranges.levels) m[L].set(ranges.morphStart[L], 1 / Math.max(ranges.morphEnd[L] - ranges.morphStart[L], 1e-3));
    else m[L].set(1e12, 1);
  }
}
