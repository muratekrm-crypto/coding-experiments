// GLSL for the cloud passes (all RawShaderMaterial / GLSL3, full-screen triangles).
//   DEPTH_FRAG     full-res log depth -> half-res linear view depth (km), checkerboard min/max
//   traceFrag()    raymarch (main layer + marine layer), writes (L, T) + (repDistKm, sceneKm)
//   RECON_FRAG     temporal reconstruction at half res (reprojection, neighbourhood clamp)
//   COMPOSITE_FRAG depth-aware bilateral upsample + composite over the scene
import { GLSL_LOGDEPTH, GLSL_SKY_UV } from '../../core/glsl.js';

const HEAD = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
`;

export const DENSITY_GLSL = /* glsl */ `
#define R_EARTH_M 6371000.0
uniform sampler3D tShape;
uniform sampler3D tDetail;
uniform sampler2D tWeather;
uniform sampler2D tMarine;
uniform vec3 uCamPos;
uniform vec4 uLayer;      // base (m), top (m), cloud cover, cloud-type bias
uniform vec4 uLayer2;     // sigma (1/m), density multiplier, top variation, marine layer strength
uniform vec4 uScales;     // 1/shape tile, 1/detail tile, 1/weather tile, 1/marine noise tile (1/m)
uniform vec3 uShapeOff;
uniform vec3 uDetailOff;
uniform vec2 uWeatherOff;
uniform vec3 uMarineOff;
uniform vec4 uMarineXf;   // minX, minZ, 1/sizeX, 1/sizeZ
uniform vec4 uMarine;     // sigma (1/m), top scale (m), max top (m), 0
float remap01(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
float heightGrad(float hf, float type) {
  vec4 st = vec4(0.0, 0.04, 0.14, 0.26), sc = vec4(0.0, 0.06, 0.32, 0.6), cu = vec4(0.0, 0.03, 0.5, 1.0);
  vec4 g = type < 0.5 ? mix(st, sc, type * 2.0) : mix(sc, cu, type * 2.0 - 1.0);
  return smoothstep(g.x, g.y, hf) * (1.0 - smoothstep(g.z, g.w, hf));
}
float coverage(float w) {
  float c = uLayer.z;
  float lo = 1.0 - min(1.0, c * 1.12);
  float cv = pow(remap01(w, lo, max(lo + 0.05, 1.0)), 0.75) * min(1.0, 0.35 + c);
  // overcast: a coverage floor closes the deck (occasional thinner spots remain)
  return max(cv, smoothstep(0.55, 1.0, c) * (0.7 + 0.2 * w));
}
float heightAt(vec3 p) { vec2 d = p.xz - uCamPos.xz; return p.y + dot(d, d) * (0.5 / R_EARTH_M); }

// Main cloud layer density (0..~1). 'lod' = shape mip, 'detail' = apply erosion noise.
float mainDensity(vec3 p, float h, float lod, float detail, out float hf, out float cov) {
  hf = (h - uLayer.x) / (uLayer.y - uLayer.x);
  cov = 0.0;
  if (hf <= 0.0 || hf >= 1.0) return 0.0;
  vec4 w = textureLod(tWeather, (p.xz + uWeatherOff) * uScales.z, lod * 0.5);
  cov = coverage(w.r);
  if (cov <= 0.003) return 0.0;
  float type = clamp(uLayer.w + (w.g - 0.5) * 0.5, 0.0, 1.0);
  // cloud tops: per-region variation + dome shape (thicker where coverage is high)
  float cellTop = mix(1.0, mix(0.35, 1.0, w.b), uLayer2.z) * mix(0.45, 1.0, sqrt(cov));
  float hg = heightGrad(hf / cellTop, type);
  if (hg <= 0.0) return 0.0;
  float s = textureLod(tShape, (p + uShapeOff) * uScales.x, lod).r;
  if (detail > 0.5) {   // second, ~3x finer lobe octave on primary rays: cauliflower silhouettes
    float s2 = textureLod(tShape, (p + uShapeOff * 1.3) * (uScales.x * 2.9) + 0.31, lod).r;
    s = clamp((s * 0.62 + s2 * 0.38 - 0.5) * 1.3 + 0.5, 0.0, 1.0);
  }
  float d = remap01(s * hg, 1.0 - cov, 1.0) * cov;
  if (d <= 0.0) return 0.0;
  if (detail > 0.0) {
    float dn = textureLod(tDetail, (p + uDetailOff) * uScales.y, 0.0).r;
    float dm = mix(dn, 1.0 - dn, clamp(hf * 4.0, 0.0, 1.0));
    // weaker erosion at the base -> flat, crisp cumulus bases; full erosion on the billowy upper part
    d = remap01(d, dm * 0.85 * detail * mix(0.45, 1.0, clamp(hf * 6.0, 0.0, 1.0)), 1.0);
  }
  return min(d * 2.5, 1.0);
}

// Marine layer ("Karl") density. The top is a height field: layered billow relief (~±40 m) on the
// baked fog-top altitude; thin parts of the layer are eroded into patches / torn edges.
// Outputs the local top, the city glow mask and 'crest' (0 trough .. 1 crest) for shading.
vec3 fogNoise(vec2 wxz) {
  vec2 xz = wxz + uMarineOff.xz;
  float ev = uMarineOff.y;
  return vec3(textureLod(tShape, vec3(xz * (1.0 / 5200.0), ev * 0.00015), 0.0).r,          // ~1.3 km swells
              textureLod(tShape, vec3(xz * (1.0 / 1500.0) + 0.37, 0.5 + ev * 0.0004), 0.0).r, // ~370 m billows
              textureLod(tDetail, vec3(xz * (1.0 / 620.0), 0.25 + ev * 0.001), 0.0).r);     // ~150 m lumps
}
float fogRelief(vec3 n, float thin) {
  return ((n.x - 0.5) * 40.0 + (n.y - 0.5) * 40.0 + (n.z - 0.5) * 14.0) * (0.45 + 0.55 * thin);
}
float fogDensity(vec3 p, float h, out float top, out float glow, out float crest) {
  vec4 m = textureLod(tMarine, (p.xz - uMarineXf.xy) * uMarineXf.zw, 0.0);
  glow = m.b;
  crest = 0.5;
  top = m.r * uMarine.y;
  if (top < 3.0 || m.g < 0.01) return 0.0;
  vec3 nn = fogNoise(p.xz);
  float n1 = nn.x, n2 = nn.y, n3 = nn.z;
  float thin = smoothstep(0.05, 0.7, m.g);
  float rel = fogRelief(nn, thin);
  crest = clamp(0.5 + rel / 44.0, 0.0, 1.0);
  top += rel - 14.0 * (1.0 - thin);                    // thinning fog also sinks
  if (h > top) return 0.0;
  // torn edges / patches where the layer thins (coverage-style erosion)
  float th = 1.0 - m.g;
  float e = smoothstep(th - 0.12, th + 0.12, 0.5 * n1 + 0.3 * n2 + 0.2 * n3);
  if (e <= 0.0) return 0.0;
  float base = m.a * uMarine.y;
  float d = smoothstep(top, top - 4.0 - 12.0 * n2, h) * smoothstep(base - 2.0, base + 35.0, h);
  float r = smoothstep(base, max(top, base + 1.0), h);
  d *= 0.2 + 0.8 * r * r;                              // dense sunlit "skin", thinner near the ground
  return d * e * (0.55 + 0.45 * m.g) * uLayer2.w;
}

`;

export const DEPTH_FRAG = /* glsl */ `${HEAD}
uniform sampler2D tDepth;
uniform vec2 uFullSize;
uniform float uLogDepthFC;
${GLSL_LOGDEPTH}
layout(location = 0) out vec4 oDepth;
void main() {
  ivec2 hp = ivec2(gl_FragCoord.xy);
  ivec2 b = hp * 2, m = ivec2(uFullSize) - 1;
  float d0 = texelFetch(tDepth, min(b, m), 0).x;
  float d1 = texelFetch(tDepth, min(b + ivec2(1, 0), m), 0).x;
  float d2 = texelFetch(tDepth, min(b + ivec2(0, 1), m), 0).x;
  float d3 = texelFetch(tDepth, min(b + ivec2(1, 1), m), 0).x;
  float d = ((hp.x + hp.y) & 1) == 0 ? min(min(d0, d1), min(d2, d3)) : max(max(d0, d1), max(d2, d3));
  float km = d >= 0.99999 ? 10000.0 : logDepthToViewZ(d) * 0.001;
  oDepth = vec4(km, 0.0, 0.0, 1.0);
}
`;

/** Raymarch fragment shader. `ap` = { common, lookup } GLSL from the sky module, or null. */
export function traceFrag(ap) {
  return /* glsl */ `${HEAD}
${ap ? '#define USE_AP 1\n' + ap.common + '\n' + ap.lookup : ''}
#ifndef PI
#define PI 3.14159265359
#endif

layout(location = 0) out vec4 oColor;   // rgb = in-scattered radiance (incl. aerial perspective), a = transmittance
layout(location = 1) out vec4 oAux;     // x = representative cloud distance (km), y = scene depth (km)

uniform sampler2D tDepthHalf;

uniform vec2 uHalfSize;
uniform vec2 uCheckerOffset;
uniform float uChecker;
uniform float uFrame;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;


uniform vec3 uKeyDir;     // sun (moon at night), toward the light
uniform vec3 uKeyColor;   // irradiance of the key light
uniform vec3 uAmbTop;     // sky light (radiance-ish) at cloud tops
uniform vec3 uAmbBottom;  // at cloud bases (ground bounce)
uniform vec3 uGlow;       // city light glow radiance (x nightFactor)
uniform vec4 uPhase;      // g forward, g back, back weight, powder strength
uniform vec4 uLight;      // sun scale, ambient scale, ms energy a, ms extinction b
uniform vec3 uHazeColor;
uniform float uHazeDensity;
uniform float uMaxDist;
uniform float uDetailDist;
uniform sampler2D uSkyTex;
uniform float uSkyOn;
${GLSL_SKY_UV}
${DENSITY_GLSL}
float hgPhase(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}
float phase2(float c, float k) { return mix(hgPhase(c, uPhase.x * k), hgPhase(c, uPhase.y * k), uPhase.z); }

float lightOD(vec3 p, int n) {
  float thick = uLayer.y - uLayer.x;
  float ds = clamp(thick * 0.035, 18.0, 70.0) * (n < LIGHT_STEPS ? 2.2 : 1.0);
  float od = 0.0, hf, cv;
  vec3 q = p;
  for (int i = 0; i < LIGHT_STEPS; i++) {
    if (i >= n) break;
    q += uKeyDir * ds;
    od += mainDensity(q, heightAt(q), float(i) * 0.6, i < 2 ? 1.0 : 0.0, hf, cv) * ds;
    ds *= 1.75;
  }
  return od * uLayer2.x * uLayer2.y;
}

float multiScatter(float od, float cosT) {
  float s = 0.0, a = 1.0, b = 1.0, c = 1.0;
  for (int o = 0; o < 4; o++) {
    s += a * phase2(cosT, c) * exp(-od * b);
    a *= uLight.z; b *= uLight.w; c *= 0.55;
  }
  return s;
}

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

vec2 roots(float c, float dy, float k) {           // k t^2 + dy t + c = 0, sorted; (1e30,-1e30) if none
  float disc = dy * dy - 4.0 * k * c;
  if (disc < 0.0) return vec2(1e30, -1e30);
  float s = sqrt(disc);
  float q = -0.5 * (dy + (dy >= 0.0 ? s : -s));
  q = abs(q) < 1e-12 ? -1e-12 : q;
  float r0 = q / k, r1 = c / q;
  return vec2(min(r0, r1), max(r0, r1));
}

void main() {
  vec2 tp = floor(gl_FragCoord.xy);
  vec2 hp = min(tp * uChecker + uCheckerOffset, uHalfSize - 1.0);
  vec2 uv = (hp + 0.5) / uHalfSize;
  vec4 vr = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 viewRay = vr.xyz / vr.w;
  viewRay /= -viewRay.z;
  vec3 rd = normalize(mat3(uCamWorld) * viewRay);
  float sceneKm = texelFetch(tDepthHalf, ivec2(hp), 0).x;
  float tScene = sceneKm >= 9000.0 ? 1e9 : sceneKm * 1000.0 * length(viewRay);
  float tEnd = min(tScene, uMaxDist);

  float y0 = uCamPos.y, dy = rd.y;
  float k = max(1.0 - dy * dy, 0.0) * (0.5 / R_EARTH_M) + 1e-14;

  // ray intervals inside the two altitude bands (curved shells, camera-centred)
  vec2 iv[4];
  float il[4];
  int ni = 0;
  for (int L = 0; L < 2; L++) {
    bool on = L == 0 ? uLayer.z > 0.001 : uLayer2.w > 0.001;
    if (!on) continue;
    float hb = L == 0 ? uLayer.x : -40.0;
    float ht = L == 0 ? uLayer.y : uMarine.z;
    vec2 a = roots(y0 - ht, dy, k);
    if (a.x > a.y) continue;
    vec2 b = roots(y0 - hb, dy, k);
    vec2 p0 = b.x > b.y ? a : vec2(a.x, min(a.y, b.x));
    vec2 p1 = b.x > b.y ? vec2(1e30, -1e30) : vec2(max(a.x, b.y), a.y);
    p0 = vec2(max(p0.x, 0.0), min(p0.y, tEnd));
    p1 = vec2(max(p1.x, 0.0), min(p1.y, tEnd));
    if (p0.y > p0.x) { iv[ni] = p0; il[ni] = float(L); ni++; }
    if (p1.y > p1.x) { iv[ni] = p1; il[ni] = float(L); ni++; }
  }
  // sort by entry distance (tiny bubble sort)
  for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) {
    if (j + 1 < ni && iv[j + 1].x < iv[j].x) {
      vec2 tv = iv[j]; iv[j] = iv[j + 1]; iv[j + 1] = tv;
      float tl = il[j]; il[j] = il[j + 1]; il[j + 1] = tl;
    }
  }

  float T = 1.0;
  vec3 Lr = vec3(0.0);
  float dsum = 0.0, wsum = 0.0;
  float cosT = dot(rd, uKeyDir);
  float jit = ign(tp + 5.588238 * mod(uFrame, 64.0));
  float stepMain = clamp((uLayer.y - uLayer.x) / 48.0, 12.0, 50.0);

  // sky-driven ambient (twilight / sunset tint from the real sky), one lookup pair per pixel
  vec3 ambTop = uAmbTop, ambBot = uAmbBottom;
  if (uSkyOn > 0.5) {
    // hue from the real sky (zenith + 4 azimuths at 25 deg, avoids the sun aureole),
    // magnitude from C1's sky irradiance (env.ambientColor)
    const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
    vec3 sc = textureLod(uSkyTex, dirToSkyUV(vec3(0.0, 1.0, 0.0)), 0.0).rgb * 2.0;
    sc += textureLod(uSkyTex, dirToSkyUV(vec3(0.906, 0.423, 0.0)), 0.0).rgb;
    sc += textureLod(uSkyTex, dirToSkyUV(vec3(-0.906, 0.423, 0.0)), 0.0).rgb;
    sc += textureLod(uSkyTex, dirToSkyUV(vec3(0.0, 0.423, 0.906)), 0.0).rgb;
    sc += textureLod(uSkyTex, dirToSkyUV(vec3(0.0, 0.423, -0.906)), 0.0).rgb;
    vec3 tint = sc / max(dot(sc, LW), 1e-6);
    ambTop = mix(uAmbTop, dot(uAmbTop, LW) * tint, 0.6);
    ambBot = mix(uAmbBottom, dot(uAmbBottom, LW) * tint, 0.35);
  }

  // Per-interval exponential step schedule: t(i) = t0 + L (e^{a i} - 1) / (e^{a N} - 1), with 'a'
  // solved so the first step is ~s0; fine steps near the entry, coarse far away, the whole
  // interval covered by the step budget N. Jitter = fractional start index.
  int idx = -1;
  float t0 = 0.0, L = 0.0, a = 0.0, Ni = 0.0, invDen = 1.0, fi = 0.0, tf = 0.0, s0 = 1.0, fogDeep = 0.0;
  bool fogIv = false;
  int used = 0;
  float emptyRun = 0.0;
  for (int s = 0; s < MAX_STEPS + 4; s++) {
    if (T < 0.015) break;
    if (idx < 0 || fi >= Ni) {
      idx++;
      if (idx >= ni) break;
      fogIv = il[idx] > 0.5;
      t0 = iv[idx].x; L = min(iv[idx].y - iv[idx].x, 70000.0);
      float budget = float(max(MAX_STEPS - used, 4));
      if (idx + 1 < ni) budget = max(8.0, floor(budget * 0.55));
      s0 = fogIv ? max(4.0, t0 * 0.0035) : max(stepMain, t0 * 0.008);
      Ni = budget;
      if (fogIv || L / Ni <= s0) { a = 0.0; Ni = max(2.0, ceil(L / s0)); invDen = 1.0 / Ni; }
      else {
        float lo = 1e-5, hi = 0.6;
        for (int b = 0; b < 12; b++) {
          float m = 0.5 * (lo + hi);
          if (L * m / (exp(Ni * m) - 1.0) > s0) lo = m; else hi = m;
        }
        a = 0.5 * (lo + hi); invDen = 1.0 / (exp(Ni * a) - 1.0);
      }
      fi = jit;
      emptyRun = 0.0;
      if (fogIv) { tf = t0 + jit * s0; fi = 0.0; Ni = 1.0; }
    }
    float t, dt;
    if (fogIv) {
      // jump down to (local fog top + max relief), then fine steps through the dense top skin
      vec3 pf = uCamPos + rd * tf;
      float hf0 = y0 + dy * tf + k * tf * tf;
      float lt = textureLod(tMarine, (pf.xz - uMarineXf.xy) * uMarineXf.zw, 0.0).r * uMarine.y + 52.0;
      float gap = hf0 - lt;
      if (gap > 0.0) {
        float desc = -(dy + 2.0 * k * tf);                     // descent rate of the ray (m per m)
        tf += desc > 0.004 ? clamp(gap / desc, 4.0, 4000.0) : clamp(tf * 0.25, 60.0, 4000.0);
        if (tf >= iv[idx].y) { fi = Ni; continue; }
        pf = uCamPos + rd * tf;
      }
      t = tf;
      dt = fogDeep > 0.5 ? max(4.0, t * 0.02) : max(3.0, t * 0.0035);   // coarser deep inside the body
      dt = max(dt, (iv[idx].y - t) * 0.5 / max(float(MAX_STEPS - used), 1.0));
      tf += dt;
      if (tf >= iv[idx].y) fi = Ni;
    } else {
      float e = a > 0.0 ? exp(fi * a) : 1.0;
      t = a > 0.0 ? t0 + L * (e - 1.0) * invDen : t0 + L * fi * invDen;
      dt = a > 0.0 ? L * a * e * invDen : L * invDen;
    }
    used++;
    vec3 p = uCamPos + rd * t;
    float h = y0 + dy * t + k * t * t;
    float sigma = 0.0;
    vec3 S = vec3(0.0);
    float adv = 1.0;
    if (fogIv) {
      float top, glow, crest;
      float fd = fogDensity(p, h, top, glow, crest);
      fogDeep = fd > 0.002 && top - h > 45.0 ? 1.0 : 0.0;
      if (fd > 0.002) {
        sigma = fd * uMarine.x;
        float below = max(top - h, 0.0);
        // short light march toward the key light through the billowy top (relief shading),
        // plus an analytic remainder for the deep part of the layer
        float t2, g2, c2, od = 0.0;
        od += fogDensity(p + uKeyDir * 10.0, h + uKeyDir.y * 10.0, t2, g2, c2) * 20.0;
        od += fogDensity(p + uKeyDir * 35.0, h + uKeyDir.y * 35.0, t2, g2, c2) * 32.0;
        od += fogDensity(p + uKeyDir * 90.0, h + uKeyDir.y * 90.0, t2, g2, c2) * 80.0;
        od = od * uMarine.x + uMarine.x * 0.8 * max(below - uKeyDir.y * 145.0, 0.0) / max(uKeyDir.y, 0.05);
        float tdf = 1.0 / (1.0 + 0.09 * uMarine.x * 0.45 * below / max(uKeyDir.y, 0.08));
        // Top skin: surface-like shading (albedo/pi * N.L, self-shadowed by the relief, AO in troughs,
        // forward-scatter glow when back-lit). Deeper inside: diffusion (bright, directionless glow).
        float cr = crest * crest * (3.0 - 2.0 * crest);
        float ws = 1.0 - smoothstep(0.0, 45.0, below);
        float lamb = max(uKeyDir.y, 0.0);
        if (ws > 0.0) {   // surface normal of the (exaggerated) relief height field
          vec4 mm = textureLod(tMarine, (p.xz - uMarineXf.xy) * uMarineXf.zw, 0.0);
          float thn = smoothstep(0.05, 0.7, mm.g);
          float r0 = fogRelief(fogNoise(p.xz), thn);
          float rx = fogRelief(fogNoise(p.xz + vec2(24.0, 0.0)), thn);
          float rz = fogRelief(fogNoise(p.xz + vec2(0.0, 24.0)), thn);
          vec3 nrm = normalize(vec3(-(rx - r0) / 24.0 * 3.0, 1.0, -(rz - r0) / 24.0 * 3.0));
          lamb = max(dot(nrm, uKeyDir), 0.0);
        }
        float Tl = exp(-od * 0.6);
        vec3 sunSurf = uKeyColor * (0.27 * lamb * (0.3 + 0.7 * Tl) + 0.8 * phase2(cosT, 1.0) * Tl) * (0.35 + 0.65 * cr);
        vec3 sunDeep = uKeyColor * (multiScatter(od, cosT) * uLight.x * 0.4 + clamp(uKeyDir.y, 0.08, 1.0) * tdf * 0.05 / (1.0 + 0.3 * od));
        vec3 sun = mix(sunDeep, sunSurf, ws);
        vec3 amb = ambTop * uLight.y * mix(0.55 * (0.35 + 0.65 * exp(-uMarine.x * below * 0.25)), 0.3 * (0.35 + 0.65 * cr), ws);
        vec3 gl = uGlow * glow * (0.6 + 0.4 * exp(-max(h, 0.0) / 250.0));
        S = sun + amb + gl;
      }
    } else {
      float hf, cov;
      float lod = log2(1.0 + t / 9000.0);
      float md = mainDensity(p, h, lod, 1.0 - smoothstep(uDetailDist * 0.55, uDetailDist, t), hf, cov);
      if (md > 0.002) {
        emptyRun = 0.0;
        sigma = md * uLayer2.x * uLayer2.y;
        float od = lightOD(p, LIGHT_STEPS);
        float ms = multiScatter(od, cosT);
        float powder = mix(1.0, 1.0 - exp(-sigma * 90.0), uPhase.w * (0.65 - 0.35 * cosT));
        // deep multiple scattering (diffusion): thin parts of thick decks glow, thick parts darken
        float td = 1.0 / (1.0 + 0.09 * od);
        vec3 sun = uKeyColor * (ms * powder * uLight.x + clamp(uKeyDir.y, 0.1, 1.0) * td * 0.08);
        // sky light is occluded by the cloud itself (dark flat bases, contrasty shadow side)
        vec3 amb = mix(ambBot, ambTop, pow(clamp(hf, 0.0, 1.0), 0.7)) * uLight.y * mix(0.22, 1.0, td);
        vec4 m = textureLod(tMarine, (p.xz - uMarineXf.xy) * uMarineXf.zw, 0.0);
        vec3 gl = uGlow * m.b * exp(-max(h - uLayer.x, 0.0) / 500.0);
        S = sun + amb + gl;
      } else if (cov <= 0.003) {
        emptyRun += 1.0;
        adv = min(1.0 + emptyRun * 0.5, 3.0);          // empty-space skipping in clear columns
      }
    }
    if (sigma > 0.0) {
      float Ts = exp(-sigma * dt);
      Lr += T * S * (1.0 - Ts);
      float dT = T * (1.0 - Ts);
      dsum += t * dT; wsum += dT;
      T *= Ts;
    }
    if (!fogIv) fi += adv;
  }
  if (T < 0.015) { Lr /= max(1.0 - T, 1e-3); T = 0.0; }   // renormalise early exit (avoids see-through cores)
  float rep = wsum > 1e-4 ? dsum / wsum : min(tEnd, 20000.0);
  float repKm = rep * 0.001;
#ifdef USE_AP
  vec3 inS, tr;
  aerialPerspective(rd, repKm, inS, tr);
  Lr = Lr * tr + inS * (1.0 - T);
#else
  float hz = exp(-max(uCamPos.y, 0.0) / 6000.0);
  float ta = exp(-uHazeDensity * hz * rep);
  Lr = Lr * ta + uHazeColor * 1.6 * (1.0 - ta) * (1.0 - T);
#endif
  oColor = vec4(Lr, T);
  oAux = vec4(repKm, sceneKm, 0.0, 1.0);
}
`;
}

export const RECON_FRAG = /* glsl */ `${HEAD}
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oAux;     // x = rep distance km, y = scene depth km, z = age (fresh samples)
uniform sampler2D tTrace;
uniform sampler2D tTraceAux;
uniform sampler2D tHist;
uniform sampler2D tHistAux;
uniform sampler2D tDepthHalf;
uniform vec2 uHalfSize;
uniform vec2 uTraceSize;
uniform vec2 uCheckerOffset;
uniform float uChecker;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform mat4 uReproj;
uniform float uHistValid;
uniform float uBlendMin;
// 5-tap Catmull-Rom history fetch: keeps the accumulated clouds sharp under motion
vec4 historyCR(vec2 uv) {
  vec2 sp = uv * uHalfSize, tp1 = floor(sp - 0.5) + 0.5, f = sp - tp1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, t12 = (tp1 + w2 / w12) / uHalfSize;
  vec2 t0 = (tp1 - 1.0) / uHalfSize, t3 = (tp1 + 2.0) / uHalfSize;
  vec4 r = texture(tHist, vec2(t12.x, t0.y)) * (w12.x * w0.y) + texture(tHist, vec2(t0.x, t12.y)) * (w0.x * w12.y)
         + texture(tHist, t12) * (w12.x * w12.y) + texture(tHist, vec2(t3.x, t12.y)) * (w3.x * w12.y)
         + texture(tHist, vec2(t12.x, t3.y)) * (w12.x * w3.y);
  float ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
  return max(r / ws, vec4(0.0));
}
void main() {
  ivec2 hp = ivec2(gl_FragCoord.xy);
  vec2 uv = (vec2(hp) + 0.5) / uHalfSize;
  float sceneKm = texelFetch(tDepthHalf, hp, 0).x;
  int C = int(uChecker + 0.5);
  ivec2 tmax = ivec2(uTraceSize) - 1;
  ivec2 tp = min(hp / C, tmax);
  bool fresh = C == 1 || (hp - tp * C) == ivec2(uCheckerOffset);
  vec4 cur = texelFetch(tTrace, tp, 0);
  vec4 curAux = texelFetch(tTraceAux, tp, 0);

  vec4 mn = vec4(1e9), mx = vec4(-1e9), best = cur;
  float bestD = 1e9, bestRep = curAux.x;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 q = clamp(tp + ivec2(i, j), ivec2(0), tmax);
    vec4 c = texelFetch(tTrace, q, 0);
    vec4 ax = texelFetch(tTraceAux, q, 0);
    float dd = abs(ax.y - sceneKm) / max(min(ax.y, sceneKm), 1e-3);
    if (dd < 0.1) { mn = min(mn, c); mx = max(mx, c); }
    float score = dd + 0.05 * float(abs(i) + abs(j));
    if (score < bestD) { bestD = score; best = c; bestRep = ax.x; }
  }
  if (mn.a > mx.a) { mn = best; mx = best; }
  vec4 spatial = fresh ? cur : best;
  float rep = fresh ? curAux.x : bestRep;

  vec4 vr = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 viewRay = vr.xyz / vr.w;
  viewRay /= -viewRay.z;
  vec3 rd = normalize(mat3(uCamWorld) * viewRay);
  vec4 pc = uReproj * vec4(rd * rep * 1000.0, 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  bool valid = uHistValid > 0.5 && pc.w > 0.0 && puv.x >= 0.0 && puv.y >= 0.0 && puv.x <= 1.0 && puv.y <= 1.0;
  vec4 hist = vec4(0.0, 0.0, 0.0, 1.0), hAux = vec4(0.0);
  if (valid) {
    hist = historyCR(puv);
    hAux = texelFetch(tHistAux, clamp(ivec2(puv * uHalfSize), ivec2(0), ivec2(uHalfSize) - 1), 0);
    float dd = abs(hAux.y - sceneKm) / max(min(hAux.y, sceneKm), 1e-3);
    if (dd > 0.15) valid = false;
  }
  float age = valid ? hAux.z : 0.0;
  vec4 outc;
  if (valid) {
    vec4 ext = (mx - mn) * 0.15 + vec4(0.004, 0.004, 0.004, 0.01);
    hist = clamp(hist, mn - ext, mx + ext);
    if (fresh) {
      float a = max(1.0 / (age + 1.0), uBlendMin);
      outc = mix(hist, cur, a);
      age = min(age + 1.0, 64.0);
    } else outc = hist;
  } else {
    outc = spatial;
    age = fresh ? 1.0 : 0.0;
  }
  oColor = outc;
  oAux = vec4(fresh || !valid ? rep : hAux.x, sceneKm, age, 1.0);
}
`;

export const COMPOSITE_FRAG = /* glsl */ `${HEAD}
layout(location = 0) out vec4 oColor;
uniform sampler2D tInput;
uniform sampler2D tDepth;
uniform sampler2D tCloud;
uniform sampler2D tDepthHalf;
uniform vec2 uFullSize;
uniform vec2 uHalfSize;
uniform float uLogDepthFC;
${GLSL_LOGDEPTH}
void main() {
  ivec2 fp = ivec2(gl_FragCoord.xy);
  vec4 sc = texelFetch(tInput, fp, 0);
  float d = texelFetch(tDepth, fp, 0).x;
  float wKm = d >= 0.99999 ? 10000.0 : logDepthToViewZ(d) * 0.001;
  vec2 hpf = (vec2(fp) + 0.5) / uFullSize * uHalfSize - 0.5;
  ivec2 h0 = ivec2(floor(hpf));
  vec2 f = hpf - vec2(h0);
  ivec2 hm = ivec2(uHalfSize) - 1;
  vec4 acc = vec4(0.0), best = vec4(0.0, 0.0, 0.0, 1.0);
  float ws = 0.0, bestD = 1e9;
  for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
    ivec2 q = clamp(h0 + ivec2(i, j), ivec2(0), hm);
    float qd = texelFetch(tDepthHalf, q, 0).x;
    vec4 c = texelFetch(tCloud, q, 0);
    float dd = abs(qd - wKm) / max(min(qd, wKm), 1e-3);
    float bw = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y);
    float w = bw * exp(-dd * 30.0);
    acc += c * w; ws += w;
    if (dd < bestD) { bestD = dd; best = c; }
  }
  vec4 cl = ws > 1e-3 ? acc / ws : best;
  oColor = vec4(sc.rgb * cl.a + cl.rgb, sc.a);
}
`;

/** Cloud shadow map: sun transmittance for ground points (y = 0) around the camera. */
export const SHADOW_FRAG = /* glsl */ `${HEAD}
${DENSITY_GLSL}
layout(location = 0) out vec4 oShadow;
uniform vec3 uSunDirS;
uniform vec4 uShadowXf;   // minX, minZ, size (m), texels
void main() {
  vec2 xz = uShadowXf.xy + gl_FragCoord.xy / uShadowXf.w * uShadowXf.z;
  vec3 L = normalize(vec3(uSunDirS.x, max(uSunDirS.y, 0.06), uSunDirS.z));
  float Tm = 1.0;
  if (uLayer.z > 0.001) {
    float t0 = uLayer.x / L.y, t1 = uLayer.y / L.y, dt = (t1 - t0) / 10.0, od = 0.0, hf, cv;
    for (int i = 0; i < 10; i++) {
      vec3 p = vec3(xz.x, 0.0, xz.y) + L * (t0 + (float(i) + 0.5) * dt);
      od += mainDensity(p, p.y, 1.0, 0.0, hf, cv) * dt;
    }
    Tm = exp(-od * uLayer2.x * uLayer2.y * 0.6);
  }
  vec4 m = textureLod(tMarine, (xz - uMarineXf.xy) * uMarineXf.zw, 0.0);
  float Tf = exp(-uMarine.x * 0.4 * m.g * uLayer2.w * m.r * uMarine.y / L.y);
  oShadow = vec4(Tm * Tf, Tm, Tf, 1.0);
}
`;

/**
 * GLSL helper for other modules (terrain, city, water, pipeline): multiply the direct sun term by
 * cloudShadow(worldPos, sunDir). Needs engine.clouds.shadow.uniforms (tCloudShadow, uCloudShadowXf).
 */
export const GLSL_CLOUD_SHADOW = /* glsl */ `
uniform sampler2D tCloudShadow;
uniform vec4 uCloudShadowXf;   // minX, minZ, 1/size, enabled (0/1)
float cloudShadow(vec3 p, vec3 sunDir) {
  if (uCloudShadowXf.w < 0.5) return 1.0;
  vec2 xz = p.xz - sunDir.xz / max(sunDir.y, 0.06) * max(p.y, 0.0);
  vec2 uv = (xz - uCloudShadowXf.xy) * uCloudShadowXf.z;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  return texture(tCloudShadow, uv).r;
}
`;
