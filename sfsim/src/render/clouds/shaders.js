// GLSL for the cloud passes. All radiance in R's HDR scene units (docs/agents/R.md §1).
import { GLSL_LOGDEPTH } from '../../core/glsl.js';

export const VS = /* glsl */ `out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Fallback atmosphere API when engine.sky is missing (same signatures as R's GLSL_ATMOSPHERE_API). */
export const ATMOSPHERE_FALLBACK = /* glsl */ `
#ifndef SF_ATMOSPHERE_API
#define SF_ATMOSPHERE_API
vec3 atmTransmittanceToward(vec3 worldPos, vec3 dir) { return vec3(smoothstep(-0.02, 0.05, dir.y)); }
void aerialPerspectiveUv(vec2 uv, float dist, out vec3 inscatter, out vec3 transmittance) {
  transmittance = vec3(exp(-dist / 60000.0)); inscatter = vec3(0.55, 0.62, 0.75) * (1.0 - transmittance.x);
}
#endif
`;

// Shared uniforms + density model (march + shadow map).
const DENSITY = /* glsl */ `
uniform highp sampler3D tBase, tDetail;
uniform sampler2D tWeather, tMaps;
uniform vec4 uLayer;      // base (m), top (m), coverage, type (0 cumulus .. 1 stratocumulus)
uniform vec4 uLayer2;     // sigma (1/m), erosion, coverage spread, top variation
uniform vec4 uScales;     // base noise 1/m, detail 1/m, coverage A 1/m, coverage B 1/m
uniform vec4 uOffs;       // cumulus air-mass offset xz (m), fog offset xz (m)
uniform vec4 uEvo;        // coverage evolution uv offsets A.xy, B.zw
uniform vec3 uEvo3;       // base noise scroll (m)
uniform vec3 uDetailScroll;
uniform vec4 uFog;        // amount 0..1, top scale (m), sigma (1/m), max top (m)
uniform vec4 uMapXf;      // x0, z0, 1/size
float remap01(float v, float lo, float hi) { return clamp((v - lo) / (hi - lo), 0.0, 1.0); }

// cumulus coverage at air-mass position q: x = local coverage (0 = none), y = local top (m)
vec2 cloudCoverage(vec2 q) {
  vec4 wa = texture(tWeather, q * uScales.z + uEvo.xy);
  vec4 wb = texture(tWeather, q * uScales.w + uEvo.zw);
  float n = wa.r * 0.6 + wb.g * 0.4;
  float cov = clamp(uLayer.z * 1.05 + (n - 0.5) * uLayer2.z, 0.0, 1.0);
  return vec2(cov, uLayer.y - (uLayer.y - uLayer.x) * uLayer2.w * (1.0 - wb.a));
}
float cloudShape(vec3 p, vec2 cv, bool hi, out float hf) {
  hf = 0.0;
  if (p.y <= uLayer.x || cv.x <= 0.01) return 0.0;
  hf = (p.y - uLayer.x) / max(cv.y - uLayer.x, 1.0);
  if (hf >= 1.0) return 0.0;
  vec2 q = p.xz - uOffs.xy;
  vec3 pq = vec3(q.x, p.y, q.y);
  float base = texture(tBase, (pq + uEvo3) * uScales.x).r;
  if (base <= 1.0 - cv.x) return 0.0;
  // second, 3.1x octave carves turrets / concavities into the single-cell blobs (cumulus look)
  float base2 = texture(tBase, (pq + uEvo3) * (uScales.x * 3.1) + vec3(0.37, 0.11, 0.73)).r;
  float cells = remap01(base - (1.0 - base2) * 0.22 * (1.0 - 0.6 * uLayer.w), 1.0 - cv.x, 1.0);
  if (cells <= 0.0) return 0.0;
  // cumulus: flat base, dome top (a cell of strength c reaches hf ~ c); stratocumulus: flatter, fuller, lumpy top
  float cu = smoothstep(0.0, 0.05, hf) * clamp((cells - hf) * 1.6, 0.0, 1.0);
  float sc = smoothstep(0.0, 0.14, hf) * clamp((cells + 0.3 - hf * 1.3) * 2.2, 0.0, 1.0);   // no flat plates at the ceiling
  float s = mix(cu, sc, uLayer.w);
  if (s <= 0.0) return 0.0;
  if (hi) {
    float dn = texture(tDetail, (pq + uDetailScroll) * uScales.y).r;
    float m = mix(dn, 1.0 - dn, clamp(hf * 4.0, 0.0, 1.0));
    s = remap01(s, m * uLayer2.y, 1.0);
    s *= s * (3.0 - 2.0 * s);   // sharper billow edges
  }
  return s * uLayer2.x;
}
float cloudLayer(vec3 p, bool hi, out float hf, out vec2 cv) {
  hf = 0.0; cv = vec2(0.0);
  if (p.y <= uLayer.x || p.y >= uLayer.y || uLayer.z <= 0.0) return 0.0;
  cv = cloudCoverage(p.xz - uOffs.xy);
  return cloudShape(p, cv, hi, hf);
}
// marine layer presence (footprint map x wind-scrolled breakup noise)
float fogPresence(vec2 xz) {
  float pres = texture(tMaps, (xz - uMapXf.xy) * uMapXf.z).r;
  float en = texture(tWeather, (xz - uOffs.zw) * (1.0 / 5200.0)).a;
  return clamp(pres - (1.0 - uFog.x) * 0.55 + (en - 0.5) * 0.4, 0.0, 1.0);
}
float fogShape(vec3 p, float pres, bool hi, out float hf) {
  hf = 0.0;
  if (pres <= 0.02 || p.y >= uFog.w) return 0.0;
  vec2 fq = p.xz - uOffs.zw;
  float bn = texture(tBase, vec3(fq.x, p.y * 2.5 + uEvo3.y, fq.y) * (1.0 / 2400.0)).r;
  float top = uFog.y * mix(0.35, 1.0, pres) + (bn - 0.5) * 0.5 * uFog.y;
  hf = p.y / max(top, 1.0);
  if (hf >= 1.0) return 0.0;
  float s = (1.0 - smoothstep(0.7, 1.0, hf)) * smoothstep(0.03, 0.35, pres);
  if (hi) {
    float dn = texture(tDetail, (vec3(fq.x, p.y * 1.6, fq.y) + uDetailScroll) * (1.0 / 380.0)).r;
    s = remap01(s, dn * 0.55 * smoothstep(0.45, 1.0, hf), 1.0);
  }
  return s * uFog.z;
}
float fogLayer(vec3 p, bool hi, out float hf, out float pres) {
  hf = 0.0; pres = 0.0;
  if (uFog.x <= 0.0 || p.y >= uFog.w) return 0.0;
  pres = fogPresence(p.xz);
  return fogShape(p, pres, hi, hf);
}
`;

export const MARCH_FS = (atmosphereGlsl) => /* glsl */ `
precision highp float; precision highp int; precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 oColor;   // cloud radiance (incl. aerial perspective), transmittance
layout(location = 1) out vec4 oDepth;   // x: representative cloud distance (km)
${atmosphereGlsl}
${DENSITY}
uniform sampler2D tDepth;        // linear view depth (m) at march resolution (R32F: sky 1e7; R16F: sky 6.5e4)
uniform sampler2D tBlue, tShadow;
uniform mat4 uInvProj, uCamWorld;
uniform vec3 uCamPos;
uniform float uFrame;
uniform vec4 uCirrus;            // amount, height (m), offset xz (m)
uniform vec2 uCirrusDir;         // unit wind direction (xz) for fibre alignment
uniform vec3 uKeyDir, uKeyTOA;   // key light (sun, moon at night) direction + top-of-atmosphere illuminance
uniform vec3 uAmbTop, uAmbBottom, uCityGlow;
uniform vec4 uLight;             // sun scale, ambient scale, g forward, g backward
uniform vec4 uLight2;            // back-lobe weight, powder, ms extinction a, ms contribution b
uniform vec4 uMarch;             // max steps, light steps, max distance (m), detail (0/1)
uniform vec4 uMarch2;            // octaves, min step (m), -, -
uniform vec4 uShadowXf;          // cx, cz, 1/size, enabled
uniform int uLightSteps;
float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.5663706 * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5)); }
vec2 slab(float y0, float dy, float hb, float ht) {
  if (abs(dy) < 1e-6) return (y0 >= hb && y0 <= ht) ? vec2(0.0, 1e9) : vec2(1e9, -1.0);
  float t0 = (hb - y0) / dy, t1 = (ht - y0) / dy;
  return vec2(max(min(t0, t1), 0.0), max(t0, t1));
}
float density(vec3 p, bool hi, out float hf, out float fog, out vec2 cv, out float pres) {
  float h1, h2;
  float d1 = cloudLayer(p, hi, h1, cv);
  float d2 = fogLayer(p, hi, h2, pres);
  fog = d2 > d1 ? 1.0 : 0.0; hf = d2 > d1 ? h2 : h1;
  return d1 + d2;
}
// optical depth toward the key light through the sample's own layer (reuses its coverage / fog presence)
float lightDepth(vec3 p, vec2 cv, float pres, bool isFog) {
  float tau = 0.0, t = 0.0, dt = 28.0, hf;
  for (int i = 0; i < uLightSteps; i++) {
    vec3 q = p + uKeyDir * (t + dt * 0.5);
    tau += (isFog ? fogShape(q, pres, false, hf) : cloudShape(q, cv, false, hf)) * dt;
    t += dt; dt *= 2.0;
  }
  return tau;
}
void main() {
  vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
  vec3 dirV = normalize(vp.xyz / vp.w);
  vec3 rd = normalize(mat3(uCamWorld) * dirV);
  vec3 ro = uCamPos;
  float zs = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r;
  bool isSky = zs > 1.0e6 || zs > 6.45e4;
  float tScene = isSky ? 1.0e9 : zs / max(-dirV.z, 1e-4);
  float tMax = min(tScene, uMarch.z);
  float jit = fract(texelFetch(tBlue, ivec2(gl_FragCoord.xy) & 63, 0).r + uFrame * 0.61803398875);

  float cosT = dot(rd, uKeyDir);
  float ph0 = mix(hg(cosT, uLight.z), hg(cosT, uLight.w), uLight2.x);
  float ph1 = mix(hg(cosT, uLight.z * 0.5), hg(cosT, uLight.w * 0.5), uLight2.x);
  float ph2 = mix(hg(cosT, uLight.z * 0.25), hg(cosT, uLight.w * 0.25), uLight2.x);
  float ph3 = 0.0795775;
  float powderView = uLight2.y * (0.5 - 0.5 * cosT);

  // ray segments through the fog slab and the cloud slab, front to back
  vec2 sA = vec2(1e9, -1.0), sB = vec2(1e9, -1.0);
  if (uFog.x > 0.0) sA = slab(ro.y, rd.y, -1.0, uFog.w);
  if (uLayer.z > 0.0) sB = slab(ro.y, rd.y, uLayer.x, uLayer.y);
  sA.y = min(sA.y, tMax); sB.y = min(sB.y, tMax);
  vec2 s0 = sA.x <= sB.x ? sA : sB, s1 = sA.x <= sB.x ? sB : sA;
  if (s0.y > s0.x && s1.y > s1.x && s1.x < s0.y) { s0.y = max(s0.y, s1.y); s1 = vec2(1e9, -1.0); }

  vec3 L = vec3(0.0); float T = 1.0, dAcc = 0.0, wAcc = 0.0;
  bool v0 = s0.y > s0.x, v1 = s1.y > s1.x;
  float firstT = v0 ? s0.x : (v1 ? s1.x : 1e9);
  float len0 = max(s0.y - s0.x, 0.0), len1 = max(s1.y - s1.x, 0.0);
  float n0 = v0 ? clamp(ceil(len0 / uMarch2.y), 6.0, uMarch.x) : 0.0;
  float n1 = v1 ? clamp(ceil(len1 / uMarch2.y), 6.0, uMarch.x) : 0.0;
  float pw0 = 1.0 + clamp(log2(max(len0, 1.0) / (s0.x + 300.0)) * 0.2, 0.0, 1.0);
  float pw1 = 1.0 + clamp(log2(max(len1, 1.0) / (s1.x + 300.0)) * 0.2, 0.0, 1.0);
  bool hiQ = uMarch.w > 0.5;
  int total = int(n0 + n1);
  for (int i = 0; i < total; i++) {
    if (T < 0.01) break;
    bool first = float(i) < n0;
    float fi = first ? float(i) : float(i) - n0;
    float n = first ? n0 : n1, pw = first ? pw0 : pw1, len = first ? len0 : len1, t0 = first ? s0.x : s1.x;
    float t = t0 + len * pow((fi + jit) / n, pw);
    float dt = len * (pow((fi + 1.0) / n, pw) - pow(fi / n, pw));
    vec3 p = ro + rd * t;
    float hf, fg, pres; vec2 cv;
    float sig = density(p, hiQ, hf, fg, cv, pres);
    if (sig <= 1e-6) continue;
    float tau = lightDepth(p, cv, pres, fg > 0.5);
    float sh = 1.0;
    // cumulus shadow on the fog deck (lateral multiple scattering keeps shadowed fog at >= 30 %)
    if (uShadowXf.w > 0.0 && p.y < uLayer.x) sh = mix(0.3, 1.0, texture(tShadow, (p.xz - uShadowXf.xy) * uShadowXf.z + 0.5).r);
    vec3 Ek = uKeyTOA * atmTransmittanceToward(p, uKeyDir) * sh;
    float a = uLight2.z, b = uLight2.w;
    float ms = ph0 * exp(-tau) + b * ph1 * exp(-tau * a);
    if (uMarch2.x > 2.5) ms += b * b * ph2 * exp(-tau * a * a);
    if (uMarch2.x > 3.5) ms += b * b * b * ph3 * exp(-tau * a * a * a);
    float sN = sig / max(fg > 0.5 ? uFog.z : uLayer2.x, 1e-5);
    float powder = 1.0 - powderView * exp(-sN * 6.0);
    vec3 amb = mix(uAmbBottom, uAmbTop, clamp(hf, 0.0, 1.0));
    if (uCityGlow.r > 0.0) amb += uCityGlow * texture(tMaps, (p.xz - uMapXf.xy) * uMapXf.z).g * (1.0 - 0.8 * clamp(hf, 0.0, 1.0));
    vec3 S = (Ek * (ms * powder * uLight.x) + amb * uLight.y) * sig;
    float Ts = exp(-sig * dt);
    L += T * (S - S * Ts) / sig;
    float aw = T * (1.0 - Ts);
    dAcc += aw * t; wAcc += aw;
    T *= Ts;
  }
  float dist = wAcc > 1e-5 ? dAcc / wAcc : min(firstT, 3.0e4);
  if (T < 0.9999) { vec3 ins, tr; aerialPerspectiveUv(vUv, dist, ins, tr); L = L * tr + (1.0 - T) * ins; }

  // cirrus (thin 2D layer), behind the volumetric layers
  if (uCirrus.x > 0.0 && rd.y > 0.0 && ro.y < uCirrus.y && T > 0.01) {
    float tc = (uCirrus.y - ro.y) / rd.y;
    if (tc < tScene && tc < 2.5e5) {
      vec3 pc = ro + rd * tc;
      vec2 cq = pc.xz - uCirrus.zw;
      vec2 rq = vec2(dot(cq, uCirrusDir), dot(cq, vec2(-uCirrusDir.y, uCirrusDir.x)));
      float f1 = texture(tWeather, rq * (1.0 / 38000.0)).b;
      float f2 = texture(tWeather, rq * (1.0 / 9500.0) + 0.31).b;
      float patchy = texture(tWeather, cq * (1.0 / 70000.0) + 0.57).r;
      float c = f1 * 0.65 + f2 * 0.35;
      float thr = 1.0 - uCirrus.x * (0.55 + 0.6 * patchy);
      float alpha = smoothstep(thr, thr + 0.35, c) * 0.55 * smoothstep(0.0, 0.06, rd.y);
      if (alpha > 0.002) {
        vec3 Ek = uKeyTOA * atmTransmittanceToward(pc, uKeyDir);
        float phc = mix(hg(cosT, 0.7), 0.0795775, 0.55);
        vec3 Lc = (Ek * phc * uLight.x * 0.9 + uAmbTop * uLight.y * 0.8) * alpha;
        vec3 ins, tr; aerialPerspectiveUv(vUv, tc, ins, tr);
        Lc = Lc * tr + alpha * ins;
        L += T * Lc;
        if (wAcc <= 1e-5 || T > 0.9) dist = tc;
        T *= 1.0 - alpha;
      }
    }
  }
  oColor = vec4(L, T);
  oDepth = vec4(dist * 0.001, 0.0, 0.0, 1.0);
}`;

export const SHADOW_FS = /* glsl */ `
precision highp float; precision highp int; precision highp sampler3D;
in vec2 vUv;
layout(location = 0) out vec4 oColor;
${DENSITY}
uniform vec3 uKeyDir;
uniform vec4 uShadowMap;   // centre x, z, size (m), softness
void main() {
  vec2 xz = uShadowMap.xy + (vUv - 0.5) * uShadowMap.z;
  vec3 L = normalize(vec3(uKeyDir.x, max(uKeyDir.y, 0.12), uKeyDir.z));
  float t0 = uLayer.x / L.y, t1 = uLayer.y / L.y, dt = (t1 - t0) / 10.0;
  float tau = 0.0, hf;
  vec2 cv = cloudCoverage(xz + L.xz * (0.5 * (t0 + t1)) - uOffs.xy);
  for (int i = 0; i < 10; i++) {
    vec3 p = vec3(xz.x, 0.0, xz.y) + L * (t0 + (float(i) + 0.5) * dt);
    tau += cloudShape(p, cv, false, hf) * dt;
  }
  float T = mix(exp(-tau), exp(-tau * 0.12), uShadowMap.w);   // thick clouds still pass some diffuse forward light
  oColor = vec4(T, uLayer.y, 0.0, 1.0);
}`;

export const DOWNSAMPLE_FS = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform sampler2D tSrc;
uniform ivec2 uSrcMax;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) * 2;
  float a = texelFetch(tSrc, min(p, uSrcMax), 0).r, b = texelFetch(tSrc, min(p + ivec2(1, 0), uSrcMax), 0).r;
  float c = texelFetch(tSrc, min(p + ivec2(0, 1), uSrcMax), 0).r, d = texelFetch(tSrc, min(p + ivec2(1, 1), uSrcMax), 0).r;
  oColor = vec4(min(min(min(a, b), min(c, d)), 6.5e4));
}`;

export const RESOLVE_FS = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform sampler2D tCur, tCurDepth, tHist;
uniform mat4 uPrevViewProj, uInvProj, uCamWorld;
uniform vec3 uCamPos;
uniform vec2 uTexel;
uniform float uBlend;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy), mx2 = textureSize(tCur, 0) - 1;
  vec4 cur = texelFetch(tCur, ip, 0);
  vec4 mn = cur, mx = cur;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    vec4 c = texelFetch(tCur, clamp(ip + ivec2(x, y), ivec2(0), mx2), 0);
    mn = min(mn, c); mx = max(mx, c);
  }
  float dkm = texelFetch(tCurDepth, ip, 0).r;
  vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, -1.0, 1.0);
  vec3 rd = normalize(mat3(uCamWorld) * normalize(vp.xyz / vp.w));
  vec4 pc = uPrevViewProj * vec4(uCamPos + rd * (dkm * 1000.0), 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  float w = uBlend;
  if (pc.w <= 0.0 || puv.x < 0.0 || puv.x > 1.0 || puv.y < 0.0 || puv.y > 1.0) w = 1.0;
  vec4 h = clamp(texture(tHist, puv), mn, mx);
  oColor = mix(h, cur, w);
}`;

export const COMPOSITE_FS = /* glsl */ `
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform sampler2D tColor, tDepth, tClouds, tLowDepth;
uniform float uLogDepthFC;
${GLSL_LOGDEPTH}
void main() {
  vec3 col = texture(tColor, vUv).rgb;
  float d = texture(tDepth, vUv).r;
  float z = d >= 1.0 ? 1.0e7 : logDepthToViewZ(d);
  if (z > 6.45e4) z = 1.0e7;
  ivec2 lsz = textureSize(tClouds, 0);
  vec2 p = vUv * vec2(lsz) - 0.5;
  vec2 f = fract(p); ivec2 i0 = ivec2(floor(p));
  vec4 acc = vec4(0.0); float wsum = 0.0, best = 1e20; vec4 bestC = vec4(0.0, 0.0, 0.0, 1.0);
  for (int k = 0; k < 4; k++) {
    ivec2 o = ivec2(k & 1, k >> 1);
    ivec2 q = clamp(i0 + o, ivec2(0), lsz - 1);
    vec4 c = texelFetch(tClouds, q, 0);
    float zl = texelFetch(tLowDepth, q, 0).r;
    if (zl > 6.45e4) zl = 1.0e7;
    float bw = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y);
    float dz = abs(z - zl) / max(min(z, zl), 1.0);
    float w = bw * exp(-dz * 6.0) + 1e-6;
    acc += c * w; wsum += w;
    if (dz < best) { best = dz; bestC = c; }
  }
  vec4 cl = best > 0.5 ? bestC : acc / wsum;
  oColor = vec4(col * cl.a + cl.rgb, 1.0);
}`;
