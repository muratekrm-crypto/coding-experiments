// Water GLSL (owner: T): FFT-displaced surface, LEAN-filtered wave normals, Fresnel sky reflection
// (env.skyEquirect / planar reflection), GGX sun & moon glitter (HDR), depth/turbidity body colour,
// whitecaps, Ocean-Beach-style surf bands, shoreline foam and a soft, depth-based shore transparency.

import * as THREE from 'three';

// Ocean / Bay dividing line (north -> south; west = open Pacific). Crosses water only in the Golden Gate.
export const POLY_LONLAT = [[-123.8, 40.4], [-122.62, 38.02], [-122.535, 37.905], [-122.495, 37.845], [-122.4805, 37.8325],
  [-122.4775, 37.806], [-122.47, 37.785], [-122.48, 37.70], [-122.40, 37.30], [-121.5, 35.8]];

/** Square ring of quads around the root square (±65536 m, unit scale) out to ±524288 m; y from heightFn. */
export function makeRing(seg = 16, heightFn = null) {
  const pos = [], idx = [];
  const radii = [65536, 131072, 262144, 524288];
  const ringPts = (R) => { const pts = []; for (let s = 0; s < seg; s++) pts.push([-R + (2 * R * s) / seg, -R]); for (let s = 0; s < seg; s++) pts.push([R, -R + (2 * R * s) / seg]);
    for (let s = 0; s < seg; s++) pts.push([R - (2 * R * s) / seg, R]); for (let s = 0; s < seg; s++) pts.push([-R, R - (2 * R * s) / seg]); return pts; };
  const rings = radii.map(ringPts), n = rings[0].length;
  rings.forEach((r, k) => { for (const [x, z] of r) pos.push(x, heightFn ? heightFn(x, z, k) : 0, z); });
  for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < n; s++) {
    const a = k * n + s, b = k * n + ((s + 1) % n), c = (k + 1) * n + ((s + 1) % n), d = (k + 1) * n + s;
    idx.push(a, c, b, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export const WATER_COMMON = /* glsl */ `
uniform vec4 uPoly[5];        // ocean/bay dividing polyline, 10 points (north -> south), world xz
float oceanExposure(vec2 p) {
  float best = 1e9, sg = 1.0;
  vec2 a = uPoly[0].xy;
  for (int k = 1; k < 10; k++) {
    vec4 q = uPoly[k / 2];
    vec2 b = (k % 2 == 0) ? q.xy : q.zw;
    vec2 ab = b - a, ap = p - a;
    float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
    float d = length(ap - ab * t);
    if (d < best) { best = d; sg = (ab.x * ap.y - ab.y * ap.x) >= 0.0 ? 1.0 : -1.0; }
    a = b;
  }
  return smoothstep(-1500.0, 2500.0, best * sg);
}
`;

export const WATER_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
uniform float uGrid;
uniform float uLodC;
uniform float uMorphFrac;
uniform highp sampler2DArray uDisp;
uniform highp sampler2DArray uTNormal;
uniform vec3 uCascInvL;
uniform vec4 uAmp;            // c0 bay, c0 ocean, c1, c2
uniform vec4 uDispCfg;        // fade start, fade end, fft texels, enabled
${WATER_COMMON}
#ifndef FAR_RING
attribute vec4 iNode;
attribute vec4 iHtS;
attribute vec4 iMask;
flat varying vec4 vHtS;
flat varying vec4 vMask;
#endif
varying vec3 vWorld;
varying vec2 vXZ;
varying float vExpo;

void main() {
#ifdef FAR_RING
  vec2 xz = (modelMatrix * vec4(position, 1.0)).xz;
  float sp = 4000.0;
  float depth = 100.0;
#else
  float qs = iNode.z;
  float sp = qs / uGrid;
  vec2 idx = position.xy;
  vec2 p = iNode.xy + idx * sp;
  float rEnd = uLodC * 2.0 * qs;
  float rStart = rEnd * (1.0 - uMorphFrac);
  float d0 = distance(vec3(p.x, 0.0, p.y), cameraPosition);
  float morph = clamp((d0 - rStart) / (rEnd * 0.96 - rStart), 0.0, 1.0);
  vec2 odd = fract(idx * 0.5) * 2.0;
  vec2 xz = p - odd * sp * morph;
  float depth = 100.0;
  if (iHtS.x >= 0.0) {
    vec2 st = ((xz - iHtS.yz) * iHtS.w * 128.0 + 0.5) / 129.0;
    float b = textureLod(uTNormal, vec3(st, iHtS.x), 0.0).b;
    depth = b * b * 100.0;
  }
  vHtS = iHtS; vMask = iMask;
#endif
  float ex = oceanExposure(xz);
  vExpo = ex;
  vXZ = xz;
  vec3 w = vec3(xz.x, 0.0, xz.y);
  float dist = distance(w, cameraPosition);
  float fade = uDispCfg.w * (1.0 - smoothstep(uDispCfg.x, uDispCfg.y, dist));
  if (fade > 0.0) {
    float a0 = mix(uAmp.x, uAmp.y, ex);
    float shoal = smoothstep(0.0, 4.0, depth);
    vec3 disp = vec3(0.0);
    // sample at a LOD matching the vertex spacing (avoid aliasing of sub-vertex waves)
    float l0 = max(0.0, log2(sp * uCascInvL.x * uDispCfg.z));
    float l1 = max(0.0, log2(sp * uCascInvL.y * uDispCfg.z));
    disp += textureLod(uDisp, vec3(xz * uCascInvL.x, 0.0), l0).xyz * a0;
    disp += textureLod(uDisp, vec3(xz * uCascInvL.y, 1.0), l1).xyz * uAmp.z;
    w += disp * fade * shoal;
  }
  vWorld = w;
  vec4 mvPosition = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <clipping_planes_vertex>
}
`;

export function waterFrag(lightingGLSL, noiseGLSL, skyUvGLSL) {
  return /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
uniform highp sampler2DArray uSlope;
uniform highp sampler2DArray uTNormal;
uniform highp sampler2DArray uTMask;
uniform sampler2D uSky;
uniform float uHasSky;
uniform sampler2D uRefl;
uniform float uReflOn;
uniform mat4 uReflMat;
uniform vec3 uCascInvL;
uniform vec4 uAmp;
uniform vec4 uWave;           // wind U10, whitecap J threshold, whitecap strength, fft enabled
uniform vec4 uSurf;           // period (s), band spacing (m), beach slope, strength
uniform float uMaskN;
uniform float uFarMode;
uniform float tTime;
uniform vec3 tHorizon;
uniform vec3 tZenith;
uniform vec3 uColOceanDeep;
uniform vec3 uColOceanShallow;
uniform vec3 uColBayDeep;
uniform vec3 uColBayShallow;
varying vec3 vWorld;
varying vec2 vXZ;
varying float vExpo;
#ifndef FAR_RING
flat varying vec4 vHtS;
flat varying vec4 vMask;
#endif
${noiseGLSL}
${skyUvGLSL}
${lightingGLSL}

vec3 skyColor(vec3 dir, float rough) {
  if (uHasSky > 0.5) return textureLod(uSky, dirToSkyUV(dir), rough * 5.0).rgb;
  float t = clamp(dir.y, 0.0, 1.0);
  return mix(tHorizon, tZenith, sqrt(t));
}
float D_GGX(float NdotH, float a) { float a2 = a * a; float d = NdotH * NdotH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d + 1e-7); }
float Vis_SmithGGX(float NdotV, float NdotL, float a) {
  float a2 = a * a;
  float gv = NdotL * sqrt(NdotV * NdotV * (1.0 - a2) + a2);
  float gl = NdotV * sqrt(NdotL * NdotL * (1.0 - a2) + a2);
  return 0.5 / max(gv + gl, 1e-6);
}

void main() {
  #include <clipping_planes_fragment>
  vec2 xz = vXZ;
  float waterF = 1.0, depth = 60.0;
#ifndef FAR_RING
  if (vMask.x >= 0.0) {
    vec2 mu = (xz - vMask.yz) * vMask.w;
    waterF = texture(uTMask, vec3((2.0 + mu * uMaskN) / (uMaskN + 4.0), vMask.x)).r;
  }
  if (vHtS.x >= 0.0) {
    vec2 st = ((xz - vHtS.yz) * vHtS.w * 128.0 + 0.5) / 129.0;
    vec4 nb = texture(uTNormal, vec3(st, vHtS.x));
    depth = nb.b * nb.b * 100.0;
    if (nb.a > 0.02 && depth < 0.01) waterF = min(waterF, 1.0 - smoothstep(0.0, 0.6, nb.a * 25.5));  // land above sea level
  }
#else
  if (uFarMode > 0.5 && vExpo < 0.5) discard;
#endif
  if (waterF < 0.02) discard;
  float ex = vExpo;
  float camDist = distance(vWorld, cameraPosition);

  // ---- wave normal (LEAN: mip-averaged slopes + slope variance) ----
  float a0 = mix(uAmp.x, uAmp.y, ex);
  float shoal = mix(0.35, 1.0, smoothstep(0.0, 3.0, depth));
  vec2 s = vec2(0.0);
  float var = 0.0, J = 1.0;
  if (uWave.w > 0.5) {
    vec4 t0 = texture(uSlope, vec3(xz * uCascInvL.x, 0.0));
    vec4 t1 = texture(uSlope, vec3(xz * uCascInvL.y, 1.0));
    vec4 t2 = texture(uSlope, vec3(xz * uCascInvL.z, 2.0));
    // resolved slopes of the short cascades fade into roughness with distance (calm, glittering far water)
    float dK = mix(1.0, 0.35, smoothstep(120.0, 2200.0, camDist));
    vec2 s1 = t1.xy * uAmp.z, s2 = t2.xy * uAmp.w;
    s = t0.xy * a0 + (s1 + s2) * dK;
    var = max(t0.z - dot(t0.xy, t0.xy), 0.0) * a0 * a0 + max(t1.z - dot(t1.xy, t1.xy), 0.0) * uAmp.z * uAmp.z
        + max(t2.z - dot(t2.xy, t2.xy), 0.0) * uAmp.w * uAmp.w + (1.0 - dK * dK) * (dot(s1, s1) + dot(s2, s2));
    J = 1.0 + (t0.w - 1.0) * a0 + (t1.w - 1.0) * uAmp.z;
  } else {
    // low quality: two scrolling noise normals
    vec2 q = xz * 0.35 + vec2(tTime * 0.35, tTime * 0.21);
    float h0 = vnoise(q), hx = vnoise(q + vec2(0.1, 0.0)), hz = vnoise(q + vec2(0.0, 0.1));
    s = vec2(hx - h0, hz - h0) * 1.2;
    var = 0.01;
  }
  s *= shoal;
  vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float NdotV = max(dot(N, V), 1e-3);
  float windRough = mix(0.045, 0.085, smoothstep(2.0, 12.0, uWave.x));
  float alpha = sqrt(windRough * windRough + var * shoal * shoal);
  alpha = clamp(alpha, 0.02, 0.6);

  // ---- reflection (sky or planar) ----
  float F = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 refl = skyColor(R, alpha);
  if (uReflOn > 0.5) {
    vec4 rp = uReflMat * vec4(vWorld, 1.0);
    vec2 ruv = rp.xy / rp.w + s * 0.04;
    vec4 pr = texture(uRefl, ruv);
    refl = mix(refl, pr.rgb, pr.a * (1.0 - smoothstep(0.35, 0.6, alpha)));
  }

  // ---- key light (sun, or moon at night): glitter + body lighting ----
  vec3 Ld = keyLightDir();
  vec3 E = keyLightIrradiance(vWorld) * sunShadow(vWorld, vec3(0.0, 1.0, 0.0));
  vec3 H = normalize(Ld + V);
  float NdotL = max(dot(N, Ld), 0.0), NdotH = max(dot(N, H), 0.0), VdotH = max(dot(V, H), 0.0);
  float Fh = 0.02 + 0.98 * pow(1.0 - VdotH, 5.0);
  vec3 spec = E * (NdotL * D_GGX(NdotH, alpha) * Vis_SmithGGX(NdotV, NdotL, alpha) * Fh);
  spec = min(spec, vec3(3000.0));

  // ---- water body (scattering) ----
  vec3 bay = mix(uColBayShallow, uColBayDeep, smoothstep(1.5, 14.0, depth));
  vec3 ocean = mix(uColOceanShallow, uColOceanDeep, smoothstep(4.0, 45.0, depth));
  vec3 bodyAlb = mix(bay, ocean, ex);
  vec3 Eb = skyIrradiance(vec3(0.0, 1.0, 0.0)) + E * max(Ld.y, 0.0);
  vec3 body = bodyAlb * Eb * RECIPROCAL_PI;
  // light scattered in thin wave crests (subsurface glow)
  body += bodyAlb * E * RECIPROCAL_PI * 0.3 * max(dot(-V, Ld), 0.0) * smoothstep(0.0, 0.25, length(s));

  // ---- foam: whitecaps, surf bands, shoreline ----
  float foam = 0.0;
  if (uWave.w > 0.5) foam += smoothstep(uWave.y, uWave.y - 0.45, J) * uWave.z;
  float swash = 1.0 - smoothstep(0.05, 0.7, depth);
  float nf = fbm(xz * 0.07 + vec2(tTime * 0.03, 0.0));
  foam += swash * (0.35 + 0.65 * nf) * mix(0.35, 1.0, ex);
  if (ex > 0.02 && depth < 8.0) {
    float dist = depth / uSurf.z;
    float ph = tTime / uSurf.x + dist / uSurf.y + 0.35 * fbm(xz * 0.004);
    float f = fract(ph);
    float crest = smoothstep(0.0, 0.025, f) * (1.0 - smoothstep(0.025, 0.45, f));
    float brk = smoothstep(7.5, 2.5, depth) * smoothstep(0.1, 0.5, depth);
    float along = 0.55 + 0.9 * fbm(xz * 0.012 + 3.1);
    foam += crest * brk * ex * uSurf.w * along;
    foam += 0.25 * brk * ex * uSurf.w * nf;               // residual foam in the surf zone
  }
  // bubbly structure (fades to average coverage with distance)
  float fp = fbm(xz * 0.9 + vec2(tTime * 0.05, -tTime * 0.04));
  float fine = smoothstep(0.35, 0.65, fp);
  foam = clamp(foam, 0.0, 1.0);
  foam *= mix(fine, 0.55, smoothstep(60.0, 600.0, camDist)) * 1.3;
  foam = clamp(foam, 0.0, 1.0);
  vec3 foamCol = vec3(0.8) * Eb * RECIPROCAL_PI;

  // ---- composite (blend over the seabed; shallow water is clear) ----
  float aBody = 1.0 - exp(-(depth + mix(1.2, 0.0, ex)) * mix(0.45, 0.16, ex));   // turbid bay, clear ocean
  float aOut = 1.0 - (1.0 - F) * (1.0 - aBody);
  vec3 col = (F * refl + (1.0 - F) * aBody * body) / max(aOut, 1e-3);
  col = mix(col, foamCol, foam);
  aOut = mix(aOut, 1.0, foam);
  col += spec * (1.0 - foam) / max(aOut, 1e-3);
  aOut *= smoothstep(0.05, 0.6, waterF);
  gl_FragColor = vec4(col, aOut);
  #include <logdepthbuf_fragment>
  #include <colorspace_fragment>
}
`;
}
