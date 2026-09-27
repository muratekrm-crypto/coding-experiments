// GLSL for the physically based atmosphere (Hillaire 2020, "A Scalable and Production Ready Sky and
// Atmosphere Rendering Technique"). Units inside the atmosphere code are KILOMETRES.
// Planet-centred frame for LUT building: camera at (0, r, 0), up = +Y, sun azimuth along +X.
// World lookups use the flat world frame (up = +Y) and the sun's horizontal direction uSunHoriz.

export const SKY_LUT_W = 192;
export const SKY_LUT_H = 108;
export const AP_AZ = 32;      // azimuth texels (relative to the sun, 0..180 deg, sqrt-warped)
export const AP_EL = 64;      // elevation texels (horizon-warped like the sky-view LUT)
export const AP_SLICES = 32;  // distance slices, d = AP_MAX_KM * ((s+1)/AP_SLICES)^2
export const AP_MAX_KM = 256;
export const TRANS_W = 256, TRANS_H = 64, MS_RES = 32;

/** Uniform declarations + helpers shared by every atmosphere shader. */
export const ATMO_COMMON = /* glsl */ `
#define PI 3.14159265359
#define R_BOTTOM 6360.0
#define R_TOP 6460.0
#define SKY_RES vec2(${SKY_LUT_W}.0, ${SKY_LUT_H}.0)
#define AP_RES vec2(${AP_AZ}.0, ${AP_EL}.0)
#define AP_SLICES ${AP_SLICES}.0
#define AP_MAX_KM ${AP_MAX_KM}.0
#define TRANS_RES vec2(${TRANS_W}.0, ${TRANS_H}.0)
#define MS_RES ${MS_RES}.0

uniform vec3 uRayleighScat;   // 1/km at sea level
uniform float uRayleighH;     // km
uniform float uMieScat;       // 1/km at sea level
uniform float uMieExt;        // 1/km at sea level
uniform float uMieH;          // km
uniform float uMieG;
uniform vec3 uOzoneAbs;       // 1/km at the ozone peak
uniform vec3 uGroundAlbedo;
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;

float toSub(float u, float res) { return 0.5 / res + u * (res - 1.0) / res; }
float fromSub(float u, float res) { return (u - 0.5 / res) * res / (res - 1.0); }

// Nearest positive intersection distance with a sphere of radius R centred at the origin (-1 = miss).
float raySphere(vec3 ro, vec3 rd, float R) {
  float lr = length(ro);
  float b = dot(ro, rd);
  float c = (lr - R) * (lr + R);
  float disc = b * b - c;
  if (disc < 0.0) return -1.0;
  float s = sqrt(disc);
  float t1 = -b + s;
  if (t1 < 0.0) return -1.0;
  float t0 = -b - s;
  return t0 >= 0.0 ? t0 : t1;
}

void atmoMedium(float h, out vec3 scatR, out float scatM, out vec3 ext) {
  h = max(h, 0.0);
  float dR = exp(-h / uRayleighH);
  float dM = exp(-h / uMieH);
  float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  scatR = uRayleighScat * dR;
  scatM = uMieScat * dM;
  ext = scatR + vec3(uMieExt * dM) + uOzoneAbs * dO;
}

float rayleighPhase(float c) { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
// Cornette-Shanks (better normalised HG variant for aerosols)
float miePhase(float c) {
  float g = uMieG, g2 = g * g;
  float k = 3.0 / (8.0 * PI) * (1.0 - g2) / (2.0 + g2);
  return k * (1.0 + c * c) / pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5);
}

vec2 transmittanceUV(float r, float mu) {
  float H = sqrt(R_TOP * R_TOP - R_BOTTOM * R_BOTTOM);
  float rho = sqrt(max(0.0, (r - R_BOTTOM) * (r + R_BOTTOM)));
  float disc = r * r * (mu * mu - 1.0) + R_TOP * R_TOP;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dMin = R_TOP - r, dMax = rho + H;
  vec2 uv = vec2((d - dMin) / max(dMax - dMin, 1e-4), rho / H);
  return vec2(toSub(clamp(uv.x, 0.0, 1.0), TRANS_RES.x), toSub(clamp(uv.y, 0.0, 1.0), TRANS_RES.y));
}
vec3 transmittanceLUT(float r, float mu) { return texture(uTransLUT, transmittanceUV(r, mu)).rgb; }

// Cosine of the zenith angle of the geometric horizon seen from radius r (negative).
float horizonMu(float r) { float q = R_BOTTOM / r; return -sqrt(max(0.0, 1.0 - q * q)); }

// Soft Earth shadow for a light of angular radius ~0.27 deg: 1 = lit.
float earthShadow(float r, float muL) { float hm = horizonMu(r); return smoothstep(hm - 0.0047, hm + 0.0047, muL); }

vec3 msLUT(float r, float muS) {
  vec2 uv = vec2(muS * 0.5 + 0.5, (r - R_BOTTOM) / (R_TOP - R_BOTTOM));
  uv = clamp(uv, 0.0, 1.0);
  return texture(uMsLUT, vec2(toSub(uv.x, MS_RES), toSub(uv.y, MS_RES))).rgb;
}

// Sky-view style (azimuth, elevation) warp shared by the sky-view LUT and the aerial-perspective LUT.
vec2 skyLutUv(bool ground, float mu, float cosAz, float r, vec2 res) {
  float Vh = sqrt(max(0.0, (r - R_BOTTOM) * (r + R_BOTTOM)));
  float beta = acos(clamp(Vh / r, -1.0, 1.0));
  float zha = PI - beta;
  float z = acos(clamp(mu, -1.0, 1.0));
  float v;
  if (!ground) {
    float coord = 1.0 - clamp(z / zha, 0.0, 1.0);
    coord = 1.0 - sqrt(coord);
    v = coord * 0.5;
  } else {
    float coord = clamp((z - zha) / beta, 0.0, 1.0);
    v = sqrt(coord) * 0.5 + 0.5;
  }
  float u = sqrt(clamp(-cosAz * 0.5 + 0.5, 0.0, 1.0));
  return vec2(toSub(u, res.x), toSub(v, res.y));
}
void skyLutParams(vec2 uvSub, vec2 res, float r, out float mu, out float cosAz) {
  vec2 uv = vec2(fromSub(uvSub.x, res.x), fromSub(uvSub.y, res.y));
  float Vh = sqrt(max(0.0, (r - R_BOTTOM) * (r + R_BOTTOM)));
  float beta = acos(clamp(Vh / r, -1.0, 1.0));
  float zha = PI - beta;
  if (uv.y < 0.5) {
    float coord = 1.0 - 2.0 * uv.y;
    coord = 1.0 - coord * coord;
    mu = cos(zha * coord);
  } else {
    float coord = uv.y * 2.0 - 1.0;
    mu = cos(zha + beta * coord * coord);
  }
  float c = uv.x * uv.x;
  cosAz = -(c * 2.0 - 1.0);
}
`;

/**
 * Single + multiple scattering ray march (sun with full phase functions; moon with an isotropic
 * phase so the result stays independent of the moon azimuth). Planet-centred frame.
 * sunDir/moonDir: unit vectors in that frame. Illuminances are TOA values.
 */
export const ATMO_INTEGRATE = /* glsl */ `
uniform vec3 uSunIll;
uniform vec3 uMoonIll;
void integrateAtmosphere(vec3 ro, vec3 rd, float tMax, float nSteps, vec3 sunDir, vec3 moonDir, out vec3 L, out vec3 T) {
  float cs = dot(rd, sunDir);
  float phR = rayleighPhase(cs), phM = miePhase(cs);
  const float iso = 1.0 / (4.0 * PI);
  L = vec3(0.0); T = vec3(1.0);
  bool moonOn = dot(uMoonIll, vec3(1.0)) > 0.0;
  for (float i = 0.0; i < 40.0; i += 1.0) {
    if (i >= nSteps) break;
    float a0 = i / nSteps, a1 = (i + 1.0) / nSteps;
    float t0 = a0 * a0 * tMax, t1 = a1 * a1 * tMax;
    float dt = t1 - t0;
    vec3 p = ro + rd * (t0 + 0.3 * dt);
    float r = length(p);
    vec3 up = p / r;
    vec3 scatR; float scatM; vec3 ext;
    atmoMedium(r - R_BOTTOM, scatR, scatM, ext);
    vec3 scat = scatR + vec3(scatM);
    vec3 sT = exp(-ext * dt);
    float muS = dot(up, sunDir);
    vec3 S = uSunIll * (earthShadow(r, muS) * transmittanceLUT(r, muS) * (scatR * phR + scatM * phM) + msLUT(r, muS) * scat);
    if (moonOn) {
      float muM = dot(up, moonDir);
      S += uMoonIll * (earthShadow(r, muM) * transmittanceLUT(r, muM) * scat * iso + msLUT(r, muM) * scat);
    }
    vec3 Sint = (S - S * sT) / max(ext, vec3(1e-7));
    L += T * Sint;
    T *= sT;
  }
}
`;

/**
 * Aerial-perspective lookup for world-space shaders (AP pass, clouds, ...). Needs:
 *   uniform sampler2D uAPScatter, uAPTrans;  uniform float uCamR, uMuHorizon;  uniform vec3 uSunHoriz;
 * worldDir: unit view direction (world, up = +Y); distKm: distance in km.
 */
export const ATMO_AP_LOOKUP = /* glsl */ `
uniform sampler2D uAPScatter;
uniform sampler2D uAPTrans;
uniform float uCamR;
uniform float uMuHorizon;
uniform vec3 uSunHoriz;
uniform vec3 uSunSide;
vec2 apDirUv(vec3 dir) {
  vec2 h = vec2(dot(dir, uSunHoriz), dot(dir, uSunSide));
  float lh = length(h);
  float cosAz = lh > 1e-5 ? h.x / lh : 1.0;
  return skyLutUv(dir.y < uMuHorizon, dir.y, cosAz, uCamR, AP_RES);
}
void aerialPerspectiveUv(vec2 uv, float distKm, out vec3 inScatter, out vec3 trans) {
  float w = sqrt(max(distKm, 0.0) / AP_MAX_KM) * AP_SLICES - 1.0;
  float s0 = clamp(floor(w), 0.0, AP_SLICES - 1.0);
  float s1 = min(s0 + 1.0, AP_SLICES - 1.0);
  float f = clamp(w - s0, 0.0, 1.0);
  vec2 c0 = vec2((s0 + uv.x) / AP_SLICES, uv.y);
  vec2 c1 = vec2((s1 + uv.x) / AP_SLICES, uv.y);
  vec3 i0 = texture(uAPScatter, c0).rgb, i1 = texture(uAPScatter, c1).rgb;
  vec3 t0 = texture(uAPTrans, c0).rgb, t1 = texture(uAPTrans, c1).rgb;
  if (w < 0.0) { // closer than the first slice: fade from identity
    float g = clamp(w + 1.0, 0.0, 1.0);
    inScatter = i0 * g; trans = mix(vec3(1.0), t0, g);
  } else {
    inScatter = mix(i0, i1, f); trans = mix(t0, t1, f);
  }
}
void aerialPerspective(vec3 dir, float distKm, out vec3 inScatter, out vec3 trans) {
  aerialPerspectiveUv(apDirUv(dir), distKm, inScatter, trans);
}
`;

/** Full-screen triangle vertex shader (positions are clip-space already). */
export const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// ------------------------------------------------------------------------------------------------
// LUT fragment shaders

export const TRANSMITTANCE_FRAG = /* glsl */ `
${ATMO_COMMON}
varying vec2 vUv;
void main() {
  float H = sqrt(R_TOP * R_TOP - R_BOTTOM * R_BOTTOM);
  vec2 uv = vec2(fromSub(vUv.x, TRANS_RES.x), fromSub(vUv.y, TRANS_RES.y));
  float rho = H * uv.y;
  float r = sqrt(rho * rho + R_BOTTOM * R_BOTTOM);
  float dMin = R_TOP - r, dMax = rho + H;
  float d = dMin + uv.x * (dMax - dMin);
  float mu = d == 0.0 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  vec3 ro = vec3(0.0, r, 0.0);
  vec3 rd = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
  float tMax = raySphere(ro, rd, R_TOP);
  vec3 od = vec3(0.0);
  const float N = 48.0;
  float dt = tMax / N;
  for (float i = 0.0; i < N; i += 1.0) {
    vec3 p = ro + rd * ((i + 0.5) * dt);
    vec3 sR; float sM; vec3 ext;
    atmoMedium(length(p) - R_BOTTOM, sR, sM, ext);
    od += ext * dt;
  }
  gl_FragColor = vec4(exp(-od), 1.0);
}
`;

export const MULTISCAT_FRAG = /* glsl */ `
${ATMO_COMMON}
varying vec2 vUv;
void main() {
  vec2 uv = vec2(fromSub(vUv.x, MS_RES), fromSub(vUv.y, MS_RES));
  float muS = uv.x * 2.0 - 1.0;
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - muS * muS)), muS, 0.0);
  float r = R_BOTTOM + clamp(uv.y, 0.0005, 1.0) * (R_TOP - R_BOTTOM - 0.01);
  vec3 ro = vec3(0.0, r, 0.0);
  const float iso = 1.0 / (4.0 * PI);
  vec3 Lsum = vec3(0.0), fsum = vec3(0.0);
  const float SQ = 8.0;
  const float STEPS = 20.0;
  for (float i = 0.0; i < SQ; i += 1.0) {
    for (float j = 0.0; j < SQ; j += 1.0) {
      float theta = 2.0 * PI * (i + 0.5) / SQ;
      float phi = acos(1.0 - 2.0 * (j + 0.5) / SQ);
      vec3 rd = vec3(cos(theta) * sin(phi), cos(phi), sin(theta) * sin(phi));
      float tB = raySphere(ro, rd, R_BOTTOM);
      float tT = raySphere(ro, rd, R_TOP);
      float tMax = tB > 0.0 ? tB : tT;
      vec3 L = vec3(0.0), f = vec3(0.0), T = vec3(1.0);
      float t = 0.0;
      for (float s = 0.0; s < STEPS; s += 1.0) {
        float nt = tMax * (s + 0.3) / STEPS;
        float dt = nt - t; t = nt;
        vec3 p = ro + rd * t;
        float pr = length(p);
        vec3 sR; float sM; vec3 ext;
        atmoMedium(pr - R_BOTTOM, sR, sM, ext);
        vec3 scat = sR + vec3(sM);
        vec3 sT = exp(-ext * dt);
        float mu = dot(p / pr, sunDir);
        vec3 S = earthShadow(pr, mu) * transmittanceLUT(pr, mu) * scat * iso;
        vec3 e = max(ext, vec3(1e-7));
        L += T * (S - S * sT) / e;
        f += T * (scat - scat * sT) / e;
        T *= sT;
      }
      if (tB > 0.0) {
        vec3 p = ro + rd * tB;
        float pr = length(p);
        float mu = dot(p / pr, sunDir);
        L += T * transmittanceLUT(pr, mu) * max(mu, 0.0) * uGroundAlbedo / PI;
      }
      Lsum += L; fsum += f;
    }
  }
  vec3 L2 = Lsum / (SQ * SQ);
  vec3 fms = fsum / (SQ * SQ);
  gl_FragColor = vec4(L2 / max(vec3(1.0) - fms, vec3(1e-3)), 1.0);
}
`;

export const SKYVIEW_FRAG = /* glsl */ `
${ATMO_COMMON}
${ATMO_INTEGRATE}
uniform float uCamR;
uniform float uSunMu;
uniform float uMoonMu;
varying vec2 vUv;
void main() {
  float mu, cosAz;
  skyLutParams(vUv, SKY_RES, uCamR, mu, cosAz);
  float sz = sqrt(max(0.0, 1.0 - mu * mu));
  vec3 rd = vec3(sz * cosAz, mu, sz * sqrt(max(0.0, 1.0 - cosAz * cosAz)));
  vec3 ro = vec3(0.0, uCamR, 0.0);
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - uSunMu * uSunMu)), uSunMu, 0.0);
  vec3 moonDir = vec3(0.0, uMoonMu, sqrt(max(0.0, 1.0 - uMoonMu * uMoonMu)));
  float tB = raySphere(ro, rd, R_BOTTOM);
  float tT = raySphere(ro, rd, R_TOP);
  float tMax = tB > 0.0 ? tB : tT;
  vec3 L, T;
  integrateAtmosphere(ro, rd, max(tMax, 0.0), 28.0, sunDir, moonDir, L, T);
  gl_FragColor = vec4(L, 1.0);
}
`;

export const AERIAL_LUT_FRAG = /* glsl */ `
${ATMO_COMMON}
${ATMO_INTEGRATE}
uniform float uCamR;
uniform float uSunMu;
uniform float uMoonMu;
in vec2 vUv;
layout(location = 0) out vec4 outScatter;
layout(location = 1) out vec4 outTrans;
void main() {
  float sx = vUv.x * AP_SLICES;
  float slice = min(floor(sx), AP_SLICES - 1.0);
  vec2 tuv = vec2(sx - slice, vUv.y);
  float mu, cosAz;
  skyLutParams(tuv, AP_RES, uCamR, mu, cosAz);
  float sz = sqrt(max(0.0, 1.0 - mu * mu));
  vec3 rd = vec3(sz * cosAz, mu, sz * sqrt(max(0.0, 1.0 - cosAz * cosAz)));
  vec3 ro = vec3(0.0, uCamR, 0.0);
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - uSunMu * uSunMu)), uSunMu, 0.0);
  vec3 moonDir = vec3(0.0, uMoonMu, sqrt(max(0.0, 1.0 - uMoonMu * uMoonMu)));
  float a = (slice + 1.0) / AP_SLICES;
  float dist = AP_MAX_KM * a * a;
  float tB = raySphere(ro, rd, R_BOTTOM);
  float tT = raySphere(ro, rd, R_TOP);
  float tMax = min(dist, tB > 0.0 ? tB : tT);
  vec3 L, T;
  integrateAtmosphere(ro, rd, max(tMax, 0.0), 5.0 + slice * 0.6, sunDir, moonDir, L, T);
  outScatter = vec4(L, 1.0);
  outTrans = vec4(T, 1.0);
}
`;
