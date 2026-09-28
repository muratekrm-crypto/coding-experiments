// Terrain GLSL (owner: T). CDLOD vertex morph with vertex texture fetch from the height array, imagery
// virtual texture with fades/LOD morph, per-pixel normals, detail texturing, lighting (R's lighting API
// when present) and the distant city-light carpet at night.

/** Fallback for R's lighting API (engine.sky.lighting) — same signatures. */
export const FALLBACK_LIGHTING = /* glsl */ `
uniform vec3 tAmbient;
uniform vec3 tSunDir;
uniform vec3 tSunColor;
float sunShadow(vec3 worldPos, vec3 worldNormal) { return 1.0; }
vec3 skyIrradiance(vec3 n) { return tAmbient * (0.8 + 0.2 * n.y); }
vec3 keyLightIrradiance(vec3 worldPos) { return tSunColor; }
vec3 keyLightDir() { return tSunDir; }
`;

export const TERRAIN_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
uniform highp sampler2DArray uHeight;
uniform float uGrid;
uniform float uLodC;
uniform float uMorphFrac;
attribute vec4 iNode;   // quadrant x0, z0, size, level
attribute vec4 iHtS;    // self height tile: slot, x0, z0, 1/size
attribute vec4 iHtP;    // parent-level height tile
attribute vec4 iImgF;   // imagery (fine): slot, x0, z0, 1/size   (slot < 0: none)
attribute vec4 iImgC;   // imagery (coarse: fade/morph target)
attribute vec4 iMask;   // surface mask tile
attribute vec4 iMisc;   // fade, skirt depth, -, -
varying vec3 vWorld;
varying float vMorph;
flat varying vec4 vHtS;
flat varying vec4 vHtP;
flat varying vec4 vImgF;
flat varying vec4 vImgC;
flat varying vec4 vMask;
flat varying vec4 vMisc;

float tHeight(vec4 t, vec2 xz) {
  vec2 st = clamp((xz - t.yz) * t.w * 128.0, 0.0, 128.0);
  vec2 f = floor(st), a = st - f;
  ivec2 p0 = ivec2(f), p1 = min(p0 + 1, ivec2(128));
  int layer = int(t.x + 0.5);
  float h00 = texelFetch(uHeight, ivec3(p0, layer), 0).r;
  if (a.x == 0.0 && a.y == 0.0) return h00;               // exact at samples (crack-free seams)
  float h10 = texelFetch(uHeight, ivec3(p1.x, p0.y, layer), 0).r;
  float h01 = texelFetch(uHeight, ivec3(p0.x, p1.y, layer), 0).r;
  float h11 = texelFetch(uHeight, ivec3(p1, layer), 0).r;
  float hx0 = a.x == 0.0 ? h00 : mix(h00, h10, a.x);
  float hx1 = a.x == 0.0 ? h01 : mix(h01, h11, a.x);
  return a.y == 0.0 ? hx0 : mix(hx0, hx1, a.y);
}

void main() {
  float qs = iNode.z;
  float sp = qs / uGrid;
  vec2 idx = position.xy;
  vec2 p = iNode.xy + idx * sp;
  float hs = tHeight(iHtS, p);
  float rEnd = uLodC * 2.0 * qs;
  float rStart = rEnd * (1.0 - uMorphFrac);
  float d = distance(vec3(p.x, hs, p.y), cameraPosition);
  float morph = clamp((d - rStart) / (rEnd * 0.96 - rStart), 0.0, 1.0);
  vec2 odd = fract(idx * 0.5) * 2.0;
  float h = hs;
  if (morph > 0.0) {
    float hp = tHeight(iHtP, p - odd * sp);
    h = morph >= 1.0 ? hp : mix(hs, hp, morph);
  }
  vec2 xz = p - odd * sp * morph;
  h -= position.z * iMisc.y;
  vWorld = vec3(xz.x, h, xz.y);
  vMorph = morph;
  vHtS = iHtS; vHtP = iHtP; vImgF = iImgF; vImgC = iImgC; vMask = iMask; vMisc = iMisc;
  vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <clipping_planes_vertex>
}
`;

export function terrainFrag(lightingGLSL, noiseGLSL) {
  return /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
uniform highp sampler2DArray uNormal;
uniform highp sampler2DArray uImagery;
uniform highp sampler2DArray uMask;
uniform highp sampler2DArray uDetail;
uniform sampler2D uClassLUT;
uniform vec3 uImgGeo;          // border, inner, total px
uniform float uMaskN;          // mask inner size (256)
uniform vec3 uFallbackAlbedo;
uniform float uFlatten;
uniform vec4 uDetailParams;    // x: fade start, y: fade end (m), z: strength, w: enabled
uniform vec4 uNightParams;     // x: start radius, y: fade width, z: intensity
uniform float tNight;
varying vec3 vWorld;
varying float vMorph;
flat varying vec4 vHtS;
flat varying vec4 vHtP;
flat varying vec4 vImgF;
flat varying vec4 vImgC;
flat varying vec4 vMask;
flat varying vec4 vMisc;
${noiseGLSL}
${lightingGLSL}

vec2 nrmUV(vec4 t) { return ((vWorld.xz - t.yz) * t.w * 128.0 + 0.5) / 129.0; }
vec3 imageryAt(vec4 t) {
  vec2 u = (vWorld.xz - t.yz) * t.w;
  return texture(uImagery, vec3((uImgGeo.x + u * uImgGeo.y) / uImgGeo.z, t.x)).rgb;
}

// ---- close-range detail ------------------------------------------------------------------------
// uDetail layers: 0 grass, 1 forest floor, 2 asphalt/concrete, 3 sand, 4 rock, 5 bare soil.
// Each texel: r = luminance modulation (0.5 neutral), g,b = tangent normal xz (0.5 neutral), a = height.
vec4 detailSample(float layer, vec2 uv) {
  // two rotated scales, blended by macro noise, to hide tiling
  vec4 a = texture(uDetail, vec3(uv, layer));
  vec2 uv2 = mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.37 + 0.31;
  vec4 b = texture(uDetail, vec3(uv2, layer));
  float m = vnoise(uv * 0.043);
  return mix(a, b, smoothstep(0.3, 0.7, m));
}

void main() {
  #include <clipping_planes_fragment>
  // ---- normal (morph-blended) ----
  vec2 s = texture(uNormal, vec3(nrmUV(vHtS), vHtS.x)).rg;
  if (vMorph > 0.0) s = mix(s, texture(uNormal, vec3(nrmUV(vHtP), vHtP.x)).rg, vMorph);
  s = s * 2.0 - 1.0;
  vec3 N = normalize(vec3(s.x, sqrt(max(1.0 - dot(s, s), 0.0)), s.y));

  // ---- albedo from the imagery virtual texture ----
  vec3 alb = uFallbackAlbedo;
  if (vImgF.x >= 0.0) {
    alb = imageryAt(vImgF);
    float w = max(vMorph, 1.0 - vMisc.x);
    if (vImgC.x >= 0.0 && w > 0.0) alb = mix(alb, imageryAt(vImgC), w);
  }

  // ---- surface mask ----
  vec4 msk = vec4(0.0);
  float cls = 0.0;
  if (vMask.x >= 0.0) {
    vec2 mu = (vWorld.xz - vMask.yz) * vMask.w;
    vec2 muv = (2.0 + mu * uMaskN) / (uMaskN + 4.0);
    msk = texture(uMask, vec3(muv, vMask.x));
    ivec2 mt = ivec2(clamp(2.0 + mu * uMaskN, 0.0, uMaskN + 3.0));
    cls = texelFetch(uMask, ivec3(mt, int(vMask.x + 0.5)), 0).g * 255.0;
  }

  // water-covered ground (tidal flats / seabed seen through turbid water): the Sentinel imagery is too
  // green there -> desaturate toward turbid grey-green/brown (softly, by water fraction and depth)
  float wetF = max(msk.r, (abs(cls - 106.0) < 0.5) ? 0.8 : 0.0);
  if (wetF > 0.01) {
    float lum = dot(alb, vec3(0.3, 0.55, 0.15));
    vec3 turbid = lum * vec3(1.0, 1.04, 0.86);
    alb = mix(alb, turbid, wetF * smoothstep(3.0, -1.0, vWorld.y) * 0.85);
  }
  float camDist = distance(vWorld, cameraPosition);
  vec3 Nd = N;
  // ---- detail textures (close range) ----
  if (uDetailParams.w > 0.5 && camDist < uDetailParams.y && msk.r < 0.9) {
    float fadeD = 1.0 - smoothstep(uDetailParams.x, uDetailParams.y, camDist);
    vec4 lut = texture(uClassLUT, vec2((cls + 0.5) / 256.0, 0.5));
    float layer = floor(lut.r * 255.0 + 0.5);
    float slope = 1.0 - N.y;
    float rockW = smoothstep(0.28, 0.45, slope) * lut.g;
    vec2 uv = vWorld.xz * (1.0 / 8.0);
    vec4 d = detailSample(layer, uv * lut.b * 4.0);
    if (rockW > 0.01) d = mix(d, detailSample(4.0, uv * 0.5), rockW);
    float k = fadeD * uDetailParams.z * (1.0 - msk.r);
    alb *= mix(1.0, 0.72 + 0.56 * d.r, k);
    vec2 dn = (d.gb * 2.0 - 1.0) * k;
    Nd = normalize(N + vec3(dn.x, 0.0, dn.y) * 0.6);
  }

  // ---- lighting ----
  vec3 Nl = normalize(mix(Nd, vec3(0.0, 1.0, 0.0), uFlatten));
  float ndl = max(dot(Nl, keyLightDir()), 0.0);
  vec3 E = skyIrradiance(Nl);
  if (ndl > 0.0) E += keyLightIrradiance(vWorld) * ndl * sunShadow(vWorld, N);
  vec3 col = alb * E * RECIPROCAL_PI;

  // ---- night: distant city-light carpet from the built-up mask ----
  float nightK = smoothstep(0.45, 0.95, tNight);
  if (nightK > 0.0 && msk.a > 0.05) {
    float rf = smoothstep(uNightParams.x, uNightParams.x + uNightParams.y, camDist);
    if (rf > 0.0) {
      // one potential light per 20 m cell at a random spot (street-light-like dots, radius ~1.6 m);
      // when a dot gets smaller than a pixel it is replaced by its area-average (energy-preserving, no aliasing)
      vec2 cell = floor(vWorld.xz / 20.0);
      float h1 = hash12(cell), h2 = hash12(cell + 17.3);
      vec2 lp = (cell + 0.2 + 0.6 * hash22(cell + 5.1)) * 20.0;
      float lit = step(0.45, h1) * (0.5 + 0.5 * h2);
      float fw = max(length(fwidth(vWorld.xz)), 1e-3);
      float r = 1.6;
      float dotv = 1.0 - smoothstep(r - fw * 0.5, r + fw * 0.5, distance(vWorld.xz, lp));
      // seen from above most street light is shielded downward: keep the sub-pixel average dim and clustered
      float avg = 3.14159 * r * r / 400.0 * 0.55 * 0.3 * (0.3 + 1.4 * vnoise(vWorld.xz / 380.0));
      float I = mix(dotv * lit, avg, smoothstep(r * 0.5, r * 2.0, fw));
      vec3 lc = mix(vec3(1.0, 0.55, 0.22), vec3(1.0, 0.85, 0.65), step(0.7, h2));   // sodium / warm LED
      col += lc * msk.a * I * nightK * rf * uNightParams.z;
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <logdepthbuf_fragment>
  #include <colorspace_fragment>
}
`;
}

/** Self-contained ground albedo lookup for other modules (engine.terrain.groundTexture). */
export const GROUND_TEXTURE_GLSL = /* glsl */ `
uniform sampler2D tgPageTable;        // 256² RGBA8: slot lo, slot hi, level, valid (L8 grid over the root)
uniform highp sampler2DArray tgImagery;
uniform vec4 tgRoot;                  // x0, z0, 1/size, page table size
uniform vec3 tgImg;                   // border, inner, total px
uniform vec3 tgFallback;              // linear albedo when nothing is resident
vec3 groundAlbedo(vec2 worldXZ) {
  vec2 r = (worldXZ - tgRoot.xy) * tgRoot.z;
  if (r.x < 0.0 || r.y < 0.0 || r.x >= 1.0 || r.y >= 1.0) return tgFallback;
  vec4 pt = texelFetch(tgPageTable, ivec2(r * tgRoot.w), 0);
  if (pt.a < 0.5) return tgFallback;
  float layer = floor(pt.r * 255.0 + 0.5) + floor(pt.g * 255.0 + 0.5) * 256.0;
  vec2 u = r * exp2(floor(pt.b * 255.0 + 0.5));
  vec2 g = tgImg.y / tgImg.z * vec2(1.0);
  vec2 dx = dFdx(u) * g, dy = dFdy(u) * g;
  u -= floor(u);
  return textureGrad(tgImagery, vec3((tgImg.x + u * tgImg.y) / tgImg.z, layer), dx, dy).rgb;
}
`;
