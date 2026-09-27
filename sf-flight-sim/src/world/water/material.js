// Water surface ShaderMaterial (log-depth aware, premultiplied-alpha blended in the opaque pass
// after all other opaque geometry).
//   vertex:   CDLOD patch (collapse + morph) + Gerstner displacement fading with distance
//   fragment: Gerstner + 2 animated wave patches -> normal; distance/footprint-aware roughness
//             (lost slope variance -> GGX roughness, avoids glitter aliasing); Fresnel sky
//             reflection (env.skyEquirect or zenith/horizon gradient); GGX sun + moon glint;
//             depth-dependent body colour (bay vs Pacific) + shallow transparency from the
//             terrain height; shoreline foam, Pacific surf lines, wind whitecaps.

import * as THREE from 'three';
import { GLSL_SKY_UV } from '../../core/glsl.js';
import { DEEP_FLOOR, NO_SDF } from '../terrain/tdata.js';
import { TERRAIN_COMMON_GLSL, SUNVIS_GLSL } from '../terrain/glsl.js';

export const MAX_GER = 8;

const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aPatch;
uniform vec4 wMorph[16];
uniform vec4 wGerA[${MAX_GER}];   // dir.x, dir.z, k, amplitude
uniform vec4 wGerB[${MAX_GER}];   // omega, Q*A (horizontal), phase, swell(1)/wind(0)
uniform int wGerN;
uniform float wTime;
uniform vec4 wExpo;               // exposure: dir.xy, start, end
uniform vec3 wAmp;                // bay wind-wave scale, swell scale, vertex fade factor
varying vec3 vWorld;
float wExposure(vec2 xz) { return smoothstep(wExpo.z, wExpo.w, dot(xz, wExpo.xy)); }
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y);
}
// wave groups: slowly drifting amplitude envelope per component (breaks the lattice look)
float wGroup(vec2 xz, float lam, float i, vec2 dir) {
  return 0.35 + 1.3 * wNoise(xz / (lam * 3.1) - dir * wTime * 0.08 + i * 7.31);
}
void main() {
  vec2 p = aPatch.xy + position.xz * aPatch.z;
  vec4 M = wMorph[int(aPatch.w + 0.5)];
  float g = M.z;
  p -= mod(p, g);
  float d0 = distance(cameraPosition, vec3(p.x, 0.0, p.y));
  float a = clamp((d0 - M.x) * M.y, 0.0, 1.0);
  vec2 q = p - mod(p, 2.0 * g) * a;
  float dist = distance(cameraPosition, vec3(q.x, 0.0, q.y));
  float expo = wExposure(q);
  vec3 disp = vec3(0.0);
  for (int i = 0; i < ${MAX_GER}; i++) {
    if (i >= wGerN) break;
    vec4 A = wGerA[i], B = wGerB[i];
    float lam = 6.2831853 / A.z;
    // vertex density at distance d is ~ d/50: keep >= 5 vertices per wavelength
    float fade = 1.0 - smoothstep(lam * wAmp.z * 0.5, lam * wAmp.z, dist);
    float sc = B.w > 0.5 ? expo * wAmp.y : mix(wAmp.x, 1.0, expo);
    float ph = A.z * dot(A.xy, q) - B.x * wTime + B.z;
    float c = cos(ph), s = sin(ph);
    float grp = B.w > 0.5 ? 1.0 : wGroup(q, lam, float(i), A.xy);
    disp.y += A.w * sc * fade * grp * c;
    disp.xz -= A.xy * (B.y * sc * fade * grp * s);
  }
  vWorld = vec3(q.x + disp.x, disp.y, q.y + disp.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
${TERRAIN_COMMON_GLSL}
${GLSL_SKY_UV}
${SUNVIS_GLSL}
uniform vec4 wGerA[${MAX_GER}];
uniform vec4 wGerB[${MAX_GER}];
uniform int wGerN;
uniform float wTime;
uniform vec4 wExpo;
uniform vec3 wAmp;
uniform sampler2D wPatchA;
uniform sampler2D wPatchB;
uniform vec4 wPatch;          // sizeA, sizeB, slope variance A, slope variance B
uniform vec4 wPatchCtl;       // enable B, texel count, gust scale, whitecap amount
uniform vec2 wWindDir;
uniform float wPixelAngle;    // radians per pixel (vertical)
uniform sampler2D wSky;
uniform float wHasSky;
uniform vec3 wZenith;
uniform vec3 wHorizon;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform float uNight;
uniform vec3 wMoonDir;
uniform vec3 wMoonColor;
uniform vec3 wBayColor;       // body "albedo" (infinite depth) of the bay
uniform vec3 wOceanColor;
uniform vec3 wBayExt;         // extinction per meter
uniform vec3 wOceanExt;
uniform float wFoamAmt;
uniform sampler2D tImgI;
uniform sampler2D tImgO;
uniform vec4 tImgRectI;
uniform vec4 tImgRectO;
uniform vec4 tImgHas;
uniform vec2 wImgBody;        // weight of the imagery water colour, gain
uniform sampler2D wRefl;      // planar reflection (ultra), alpha = coverage
uniform mat4 wReflMatrix;
uniform float wReflOn;
uniform vec3 uHazeColor;
uniform float uHazeDensity;
varying vec3 vWorld;

float wExposure(vec2 xz) { return smoothstep(wExpo.z, wExpo.w, dot(xz, wExpo.xy)); }
float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y);
}
float wGroup(vec2 xz, float lam, float i, vec2 dir) {
  return 0.35 + 1.3 * wNoise(xz / (lam * 3.1) - dir * wTime * 0.08 + i * 7.31);
}
vec3 wSkyRad(vec3 d, float rough) {
  d.y = abs(d.y);
  if (wHasSky > 0.5) {
    vec2 uv = dirToSkyUV(d);
    uv.y = max(uv.y, 0.502);
    return textureLod(wSky, uv, clamp(rough * 8.0, 0.0, 6.0)).rgb;
  }
  float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
  return mix(wHorizon, wZenith, t);
}
float wD_GGX(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-7); }
float wV_Smith(float NoV, float NoL, float a) {
  float a2 = a * a;
  float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
  float gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
  return 0.5 / max(gv + gl, 1e-5);
}
vec3 wSpec(vec3 N, vec3 V, vec3 L, vec3 col, float a, float NoV) {
  float NoL = dot(N, L);
  if (NoL <= 0.0) return vec3(0.0);
  vec3 H = normalize(L + V);
  float NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - VoH, 5.0);
  return col * (wD_GGX(NoH, a) * wV_Smith(NoV, NoL, a) * F * NoL);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 P = vWorld;
  vec3 Vv = cameraPosition - P;
  float dist = length(Vv);
  vec3 V = Vv / dist;
  vec2 xz = P.xz;

  // --- terrain below: depth + coastline distance
  float twi = tWInner(xz), two = tWOuter(xz);
  vec2 hs = mix(mix(vec2(${DEEP_FLOOR.toFixed(1)}, ${NO_SDF.toFixed(1)}), texture(tHsO, (xz - tRectO.xy) * tRectO.zw).rg, two),
                texture(tHsI, (xz - tRectI.xy) * tRectI.zw).rg, twi);
  float depth = max(0.0, -hs.x);
  float sdf = hs.y;
  if (hs.x > 0.25 && sdf > 0.5) discard;          // land (coarse far LOD may leave water under it)
  float expo = wExposure(xz);

  // --- footprint (m) of a pixel on the water, geometric mean of both axes
  float fp = dist * wPixelAngle / sqrt(max(abs(V.y), 0.03));

  // --- normal: Gerstner (analytic, per pixel) + patches
  vec2 slope = vec2(0.0);
  float J = 1.0;
  float lost = 0.0;
  for (int i = 0; i < ${MAX_GER}; i++) {
    if (i >= wGerN) break;
    vec4 A = wGerA[i], B = wGerB[i];
    float lam = 6.2831853 / A.z;
    float sc = B.w > 0.5 ? expo * wAmp.y : mix(wAmp.x, 1.0, expo);
    float vis = 1.0 - smoothstep(lam * 0.05, lam * 0.25, fp);
    float ph = A.z * dot(A.xy, xz) - B.x * wTime + B.z;
    float grp = B.w > 0.5 ? 1.0 : wGroup(xz, lam, float(i), A.xy);
    float amp = A.w * sc * grp;
    slope -= A.xy * (amp * A.z * sin(ph) * vis);
    J -= B.y * sc * grp * A.z * cos(ph) * vis;
    lost += 0.5 * (amp * A.z) * (amp * A.z) * (1.0 - vis);
  }
  // gusts / cat's paws: large-scale modulation of the small waves (also hides patch tiling)
  vec2 gp = xz / 230.0 + wWindDir * wTime * 0.035;
  float gust = mix(1.0, 0.45 + 1.1 * (wNoise(gp) * 0.65 + wNoise(gp * 2.7 + 4.0) * 0.35), wPatchCtl.z);
  float sA = mix(0.55, 1.0, expo) * gust;
  vec4 pa = texture(wPatchA, xz / wPatch.x);
  slope += pa.rg * sA;
  float lodA = log2(max(fp / (wPatch.x / wPatchCtl.y), 1.0));
  lost += wPatch.z * sA * sA * clamp(lodA / 7.0, 0.0, 1.0);
  float JA = mix(1.0, pa.a, sA);
  if (wPatchCtl.x > 0.5) {
    vec4 pb = texture(wPatchB, xz / wPatch.y + 0.31);
    float sB = mix(0.75, 1.0, expo) * gust;
    slope += pb.rg * sB;
    float lodB = log2(max(fp / (wPatch.y / wPatchCtl.y), 1.0));
    lost += wPatch.w * sB * sB * clamp(lodB / 7.0, 0.0, 1.0);
  } else {
    lost += wPatch.w * gust * gust;
  }
  // flatten toward shore (shoaling damps the chop in the last meters)
  float shoal = smoothstep(0.0, 2.5, depth);
  slope *= mix(0.35, 1.0, shoal);
  vec3 N = normalize(vec3(-slope.x, max(J, 0.3), -slope.y));
  float alpha = clamp(sqrt(0.0016 + 2.0 * lost), 0.03, 0.6);

  float NoV = max(dot(N, V), 1e-3);
  float F = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
  F = min(F, 1.0 - alpha * 0.6);                  // rough surfaces never reach mirror Fresnel
  vec3 R = reflect(-V, N);
  vec3 sky = wSkyRad(R, alpha);
  if (wReflOn > 0.5) {
    vec4 rc = wReflMatrix * vec4(P.x, 0.0, P.z, 1.0);
    vec2 ruv = rc.xy / rc.w + vec2(N.x, N.z) * (0.05 / (1.0 + dist / 120.0));
    vec4 rf = texture(wRefl, clamp(ruv, vec2(0.001), vec2(0.999)));
    // the pipeline's aerial perspective never sees the reflection: approximate haze (object is >= dist away)
    vec3 rfc = mix(rf.rgb, uHazeColor, 1.0 - exp(-dist * uHazeDensity * 1.2));
    sky = mix(sky, rfc, rf.a * (1.0 - smoothstep(0.08, 0.4, alpha)));
  }

  // --- sun & moon glint (sun disk ~0.27 deg radius widens the lobe)
  float sunVis = tSunVisAt(xz);
  float sunUp = smoothstep(-0.03, 0.02, uSunDir.y) * sunVis;
  float aS = sqrt(alpha * alpha + 0.0004);
  vec3 spec = wSpec(N, V, uSunDir, uSunColor, aS, NoV) * sunUp;
  spec += wSpec(N, V, wMoonDir, wMoonColor, sqrt(alpha * alpha + 0.0008), NoV) * step(0.0, wMoonDir.y);

  // --- water body: in-scatter + transmittance of the seabed (shallow transparency)
  vec3 bodyAlb = mix(wBayColor, wOceanColor, expo);
  // real water colour (sediment plumes, shallows) from the satellite imagery, blurred to ~40 m so
  // bridges/boats in the photo vanish; not used right at the shore (mixed land pixels)
  {
    vec2 uvI = (xz - tImgRectI.xy) * tImgRectI.zw, uvO = (xz - tImgRectO.xy) * tImgRectO.zw;
    float inI = tImgHas.x * step(0.0, min(min(uvI.x, uvI.y), 1.0 - max(uvI.x, uvI.y)));
    float inO = tImgHas.y * step(0.0, min(min(uvO.x, uvO.y), 1.0 - max(uvO.x, uvO.y)));
    float wImg = max(inI, inO) * wImgBody.x * smoothstep(-12.0, -60.0, sdf);
    if (wImg > 0.0) {
      vec3 ci = inI > 0.5 ? textureLod(tImgI, uvI, 3.5).rgb : textureLod(tImgO, uvO, 1.5).rgb;
      bodyAlb = mix(bodyAlb, ci * wImgBody.y, wImg);
    }
  }
  vec3 Ein = uSunColor * max(uSunDir.y, 0.0) * sunVis + uAmbient * 1.6;
  float cosT = sqrt(max(0.0, 1.0 - (1.0 - NoV * NoV) / 1.7778));
  float path = depth * (1.0 + 1.0 / max(cosT, 0.15));
  vec3 sig = mix(wBayExt, wOceanExt, expo);
  vec3 T = exp(-sig * path);
  float Tl = dot(T, vec3(0.25, 0.5, 0.25));
  vec3 body = bodyAlb * Ein * (1.0 / PI) * (1.0 - T);

  // --- foam
  float t = wTime;
  float foamN = wNoise(xz * 0.35 + vec2(t * 0.11, -t * 0.07)) * 0.6 + wNoise(xz * 1.3 - vec2(t * 0.05, t * 0.13)) * 0.4;
  float fpFade = 1.0 - smoothstep(4.0, 30.0, fp);            // fine patterns -> average coverage far away
  float shoreW = 3.0 + 14.0 * expo;
  float shore = (1.0 - smoothstep(0.0, shoreW, -sdf)) * step(-40.0, -depth);
  shore *= mix(0.45, smoothstep(0.35, 0.75, foamN + 0.25 * (1.0 - smoothstep(0.0, shoreW, -sdf))), fpFade);
  // Pacific surf: shore-parallel breaking crests moving in, whitewater trailing seaward,
  // broken into segments that change from wave to wave; white-water wash on the beach face
  float off = -sdf;
  float along = wNoise(xz * 0.0035 + 3.0) * 0.8 + wNoise(xz * 0.011 + 7.0) * 0.2;
  float bandPh = off / 46.0 + t / 12.5 + along * 0.6;
  float sb = fract(bandPh);
  float idx = floor(bandPh);
  float crest = (1.0 - smoothstep(0.0, 0.05, sb)) + smoothstep(0.975, 1.0, sb) * 0.5;
  float trail = exp(-sb * 5.0) * 0.8;
  float seg = smoothstep(0.38, 0.62, wNoise(xz * 0.009 + vec2(idx * 3.7, idx * 1.3))) * smoothstep(0.2, 0.5, wNoise(xz * 0.03 + idx * 5.1));
  float bubbles = smoothstep(0.3, 0.72, foamN);
  float zone = smoothstep(7.0, 2.5, depth) * (1.0 - smoothstep(70.0, 170.0, off)) * smoothstep(0.0, 8.0, off);
  float wash = (1.0 - smoothstep(0.0, 28.0, off)) * (0.35 + 0.65 * smoothstep(0.55, 0.95, fract(-off / 14.0 + t / 6.0 + along)));
  float surf = ((crest * 0.9 + trail * bubbles) * seg * zone + wash * bubbles * 0.7) * expo;
  surf *= mix(0.55, 1.0, fpFade);
  // whitecaps from the choppy Jacobian
  float wc = smoothstep(0.62, 0.2, JA) * wPatchCtl.w * mix(0.5, 1.0, expo);
  wc *= mix(0.35, smoothstep(0.3, 0.7, foamN), fpFade);
  float foam = clamp(max(shore, surf) + wc, 0.0, 1.0) * wFoamAmt;
  vec3 foamRad = vec3(0.8) * (uSunColor * max(dot(N, uSunDir), 0.0) * sunVis + uAmbient * 2.0) * (1.0 / PI);

  // subsurface glow of wave crests when looking toward a low sun
  vec3 Lh = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-5);
  float fwd = max(0.0, dot(normalize(vec3(-V.x, 0.0, -V.z) + 1e-5), Lh));
  float crestG = clamp(pa.b * 2.5 * sA + (1.0 - J) * 2.0, 0.0, 1.0);
  body += bodyAlb * uSunColor * (0.35 * fwd * fwd * fwd * crestG * (1.0 - smoothstep(0.1, 0.6, uSunDir.y)) * sunUp);
  vec3 col = F * sky + spec + (1.0 - F) * body;
  float a = 1.0 - (1.0 - F) * Tl;
  col = mix(col, foamRad, foam);
  a = mix(a, 1.0, foam);
  // beyond ~30 km fade to the plain sky reflection (keeps the horizon clean)
  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(a, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createWaterMaterial(terrainUniforms, extra = {}) {
  const u = {
    // terrain sampling (shared by reference with the terrain material)
    tHsI: terrainUniforms.tHsI, tHsO: terrainUniforms.tHsO, tRectI: terrainUniforms.tRectI, tRectO: terrainUniforms.tRectO,
    tTexel: terrainUniforms.tTexel, tHas: terrainUniforms.tHas,
    wMorph: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    wGerA: { value: Array.from({ length: MAX_GER }, () => new THREE.Vector4()) },
    wGerB: { value: Array.from({ length: MAX_GER }, () => new THREE.Vector4()) },
    wGerN: { value: 0 },
    wTime: { value: 0 },
    wExpo: { value: new THREE.Vector4(-1, 0, 7500, 11000) },
    wAmp: { value: new THREE.Vector3(0.45, 1.0, 10.0) },
    wPatchA: { value: null }, wPatchB: { value: null },
    wPatch: { value: new THREE.Vector4(28.44, 6.83, 0.01, 0.01) },
    wPatchCtl: { value: new THREE.Vector4(1, 256, 1, 0) },
    wWindDir: { value: new THREE.Vector2(1, 0) },
    wPixelAngle: { value: 0.002 },
    wSky: { value: null }, wHasSky: { value: 0 },
    wZenith: { value: new THREE.Vector3(0.2, 0.4, 0.8) },
    wHorizon: { value: new THREE.Vector3(0.7, 0.8, 0.9) },
    uSunDir: extra.uSunDir, uSunColor: extra.uSunColor, uAmbient: extra.uAmbient, uNight: extra.uNight,
    wMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    wMoonColor: { value: new THREE.Vector3() },
    wBayColor: { value: new THREE.Vector3(0.05, 0.085, 0.075) },
    wOceanColor: { value: new THREE.Vector3(0.022, 0.05, 0.075) },
    wBayExt: { value: new THREE.Vector3(0.75, 0.42, 0.45) },
    wOceanExt: { value: new THREE.Vector3(0.5, 0.18, 0.14) },
    wFoamAmt: { value: 1 },
    tImgI: terrainUniforms.tImgI || { value: null }, tImgO: terrainUniforms.tImgO || { value: null },
    tImgRectI: terrainUniforms.tImgRectI || { value: new THREE.Vector4(0, 0, 1, 1) },
    tImgRectO: terrainUniforms.tImgRectO || { value: new THREE.Vector4(0, 0, 1, 1) },
    tImgHas: terrainUniforms.tImgHas || { value: new THREE.Vector4(0, 0, 1, 1) },
    wImgBody: { value: new THREE.Vector2(0.85, 1.0) },
    tSunVisI: terrainUniforms.tSunVisI || { value: null }, tSunVisO: terrainUniforms.tSunVisO || { value: null },
    tSunVisRectI: terrainUniforms.tSunVisRectI || { value: new THREE.Vector4() },
    tSunVisRectO: terrainUniforms.tSunVisRectO || { value: new THREE.Vector4() },
    tSunVisOn: terrainUniforms.tSunVisOn || { value: 0 },
    wRefl: { value: null }, wReflMatrix: { value: new THREE.Matrix4() }, wReflOn: { value: 0 },
    uHazeColor: extra.uHazeColor, uHazeDensity: extra.uHazeDensity,
  };
  const material = new THREE.ShaderMaterial({
    name: 'water',
    uniforms: u,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: true,
    depthTest: true,
  });
  return { material, uniforms: u };
}
