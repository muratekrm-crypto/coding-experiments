// Physically based atmosphere (owner: R) after Hillaire 2020, "A Scalable and Production Ready Sky and
// Atmosphere Rendering Technique": transmittance LUT, multiple-scattering LUT, sky-view LUT and an
// aerial-perspective froxel volume, all computed on the GPU at runtime (no textures shipped).
//
// Conventions
//  * Atmosphere space is in km with the planet centre at the origin and the CAMERA horizontally at x=z=0
//    (the atmosphere is centred under the camera, so world +Y is always "up" and the flat world keeps a
//    level horizon). World point (m) -> atmosphere: ((x - cam.x)/1000, Rg + y/1000, (z - cam.z)/1000).
//  * Two light sources scatter in the sky: the sun and the (boosted) moon.
//  * Sky-view LUT: u = azimuth relative to the sun (sqrt-warped around the sun, full 360 deg so the moon
//    can be baked too), v = Hillaire's non-linear zenith mapping (horizon at v = 0.5).
//  * Aerial perspective: 32 depth slices (quadratic distribution up to AP_MAX_DIST) of a 48x27 froxel
//    grid, stored as a 2D slice atlas (8 x 4 tiles) with MRT: inscatter RGB + transmittance RGB.
//    One draw per frame; lookups interpolate two slices manually.
//  * LUT values are stored multiplied by `lutScale` (= exposure hint) to keep night values in the normal
//    half-float range; lookups divide by it.
import * as THREE from 'three';

export const AP_W = 48, AP_H = 27, AP_SLICES = 32, AP_TILES_X = 8, AP_TILES_Y = 4;
export const AP_MAX_DIST = 160000; // m
export const SKYVIEW_W = 256, SKYVIEW_H = 128;
export const TRANS_W = 256, TRANS_H = 64, MS_RES = 32;
export const SUN_ANGULAR_RADIUS = 0.004654; // rad (0.2666 deg)
export const MOON_ANGULAR_RADIUS = 0.00452;

const Rg = 6360, Rt = 6460; // km

// ------------------------------------------------------------------------------------------------
// GLSL: parameters + physics shared by the LUT passes
// ------------------------------------------------------------------------------------------------
const GLSL_ATMO_PARAMS = /* glsl */ `
uniform vec4 uAtm;            // Rg, Rt (km), Rayleigh scale height, Mie scale height (km)
uniform vec3 uRayleighScat;   // 1/km
uniform vec3 uMieScat;        // 1/km
uniform vec3 uMieExt;         // 1/km
uniform vec3 uOzoneAbs;       // 1/km
uniform vec4 uAtm2;           // mie g, ozone centre (km), ozone half width (km), multiple-scattering factor
uniform vec3 uGroundAlbedo;
#define ATM_PI 3.14159265359
struct AtmMedium { vec3 scat; vec3 scatR; vec3 scatM; vec3 ext; };
AtmMedium atmMedium(float hKm) {
  AtmMedium m;
  float dR = exp(-max(hKm, 0.0) / uAtm.z);
  float dM = exp(-max(hKm, 0.0) / uAtm.w);
  float dO = max(0.0, 1.0 - abs(hKm - uAtm2.y) / uAtm2.z);
  m.scatR = uRayleighScat * dR;
  m.scatM = uMieScat * dM;
  m.scat = m.scatR + m.scatM;
  m.ext = m.scatR + uMieExt * dM + uOzoneAbs * dO;
  return m;
}
float atmRayleighPhase(float c) { return 3.0 / (16.0 * ATM_PI) * (1.0 + c * c); }
float atmMiePhase(float c) {
  float g = uAtm2.x, g2 = g * g;
  return 3.0 / (8.0 * ATM_PI) * ((1.0 - g2) * (1.0 + c * c)) / ((2.0 + g2) * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}
`;

// Lookup helpers usable by every atmosphere shader (need uAtm + LUT samplers declared)
const GLSL_ATMO_LOOKUP = /* glsl */ `
float atm_unitToSub(float u, float res) { return 0.5 / res + u * (res - 1.0) / res; }
float atm_subToUnit(float u, float res) { return (u - 0.5 / res) * res / (res - 1.0); }
// Distance to the nearest positive intersection with a sphere centred at the origin, -1 if none.
float atm_raySphere(vec3 ro, vec3 rd, float radius) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - radius * radius;
  float disc = b * b - c;
  if (disc < 0.0) return -1.0;
  float s = sqrt(disc);
  float t0 = -b - s, t1 = -b + s;
  if (t0 < 0.0 && t1 < 0.0) return -1.0;
  if (t0 < 0.0) return max(0.0, t1);
  if (t1 < 0.0) return max(0.0, t0);
  return max(0.0, min(t0, t1));
}
vec2 atm_transmittanceUv(float r, float mu) {
  float rg = uAtm.x, rt = uAtm.y;
  float H = sqrt(max(0.0, (rt - rg) * (rt + rg)));
  float rho = sqrt(max(0.0, (r - rg) * (r + rg)));
  float disc = (rt - r) * (rt + r) + r * r * mu * mu;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dMin = rt - r, dMax = rho + H;
  float xMu = clamp((d - dMin) / max(dMax - dMin, 1e-6), 0.0, 1.0);
  float xR = clamp(rho / H, 0.0, 1.0);
  return vec2(atm_unitToSub(xMu, ${TRANS_W.toFixed(1)}), atm_unitToSub(xR, ${TRANS_H.toFixed(1)}));
}
// Fraction of the light disc above the planet horizon at radius r for a light with cos zenith mu.
float atm_planetShadow(float r, float mu, float angularRadius) {
  float rg = uAtm.x;
  float sinH = rg / r;
  float muH = -sqrt(max(0.0, 1.0 - sinH * sinH));
  float a = max(angularRadius, 1e-4);
  return smoothstep(-a, a, mu - muH);
}
`;

// ------------------------------------------------------------------------------------------------
// LUT passes
// ------------------------------------------------------------------------------------------------
const VS_FULLSCREEN = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FS_TRANSMITTANCE = /* glsl */ `
precision highp float;
${GLSL_ATMO_PARAMS}
${GLSL_ATMO_LOOKUP}
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  float xMu = atm_subToUnit(gl_FragCoord.x / ${TRANS_W.toFixed(1)}, ${TRANS_W.toFixed(1)});
  float xR = atm_subToUnit(gl_FragCoord.y / ${TRANS_H.toFixed(1)}, ${TRANS_H.toFixed(1)});
  float rg = uAtm.x, rt = uAtm.y;
  float H = sqrt((rt - rg) * (rt + rg));
  float rho = H * clamp(xR, 0.0, 1.0);
  float r = sqrt(rho * rho + rg * rg);
  float dMin = rt - r, dMax = rho + H;
  float d = dMin + clamp(xMu, 0.0, 1.0) * (dMax - dMin);
  float mu = d == 0.0 ? 1.0 : (H * H - rho * rho - d * d) / (2.0 * r * d);
  mu = clamp(mu, -1.0, 1.0);
  vec3 ro = vec3(0.0, r, 0.0);
  vec3 rd = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
  float tMax = atm_raySphere(ro, rd, rt);
  const int N = 48;
  vec3 depth = vec3(0.0);
  float dt = tMax / float(N);
  for (int i = 0; i < N; i++) {
    vec3 p = ro + rd * ((float(i) + 0.5) * dt);
    depth += atmMedium(length(p) - rg).ext * dt;
  }
  outColor = vec4(exp(-depth), 1.0);
}
`;

const FS_MULTISCATTER = /* glsl */ `
precision highp float;
${GLSL_ATMO_PARAMS}
${GLSL_ATMO_LOOKUP}
uniform sampler2D uTransLUT;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
vec3 transm(float r, float mu) { return texture(uTransLUT, atm_transmittanceUv(r, mu)).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy / ${MS_RES.toFixed(1)};
  uv = vec2(atm_subToUnit(uv.x, ${MS_RES.toFixed(1)}), atm_subToUnit(uv.y, ${MS_RES.toFixed(1)}));
  float rg = uAtm.x, rt = uAtm.y;
  float cosSun = uv.x * 2.0 - 1.0;
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - cosSun * cosSun)), cosSun, 0.0);
  float r = rg + clamp(uv.y, 0.0, 1.0) * (rt - rg - 0.01) + 0.005;
  vec3 ro = vec3(0.0, r, 0.0);
  const int SQ = 8;
  const int STEPS = 20;
  vec3 lumTotal = vec3(0.0), fms = vec3(0.0);
  for (int a = 0; a < SQ; a++) {
    for (int b = 0; b < SQ; b++) {
      float ra = (float(a) + 0.5) / float(SQ), rb = (float(b) + 0.5) / float(SQ);
      float theta = 2.0 * ATM_PI * ra, phi = acos(1.0 - 2.0 * rb);
      vec3 rd = vec3(cos(theta) * sin(phi), cos(phi), sin(theta) * sin(phi));
      float tBottom = atm_raySphere(ro, rd, rg);
      float tTop = atm_raySphere(ro, rd, rt);
      float tMax = tBottom > 0.0 ? tBottom : tTop;
      float dt = tMax / float(STEPS);
      vec3 T = vec3(1.0), L = vec3(0.0), ms = vec3(0.0);
      for (int i = 0; i < STEPS; i++) {
        vec3 p = ro + rd * ((float(i) + 0.5) * dt);
        float pr = length(p);
        AtmMedium m = atmMedium(pr - rg);
        vec3 up = p / pr;
        float muS = dot(up, sunDir);
        vec3 Ts = transm(pr, muS) * atm_planetShadow(pr, muS, 0.0);
        vec3 S = Ts * m.scat * (1.0 / (4.0 * ATM_PI));
        vec3 Tstep = exp(-m.ext * dt);
        vec3 ext = max(m.ext, vec3(1e-7));
        L += T * (S - S * Tstep) / ext;
        ms += T * (m.scat - m.scat * Tstep) / ext;
        T *= Tstep;
      }
      if (tBottom > 0.0) {
        vec3 pg = ro + rd * tBottom;
        vec3 up = normalize(pg);
        float muS = dot(up, sunDir);
        L += T * transm(rg, muS) * max(muS, 0.0) * uGroundAlbedo / ATM_PI;
      }
      lumTotal += L;
      fms += ms;
    }
  }
  float inv = 1.0 / float(SQ * SQ);
  lumTotal *= inv;               // uniform sphere average == integral * isotropic phase
  fms *= inv;
  vec3 psi = lumTotal / (1.0 - min(fms, vec3(0.99)));
  outColor = vec4(psi * uAtm2.w, 1.0);
}
`;

// Scattering integration shared by the sky-view and AP passes (two lights).
const GLSL_INTEGRATE = /* glsl */ `
uniform sampler2D uTransLUT;
uniform sampler2D uMsLUT;
uniform vec3 uLight0Dir; uniform vec3 uLight0Illum;   // sun (TOA illuminance, scene units)
uniform vec3 uLight1Dir; uniform vec3 uLight1Illum;   // moon
uniform float uLutScale;
vec3 transm(float r, float mu) { return texture(uTransLUT, atm_transmittanceUv(r, mu)).rgb; }
vec3 msLookup(float r, float muS) {
  float rg = uAtm.x, rt = uAtm.y;
  vec2 uv = vec2(clamp(muS * 0.5 + 0.5, 0.0, 1.0), clamp((r - rg) / (rt - rg), 0.0, 1.0));
  uv = vec2(atm_unitToSub(uv.x, ${MS_RES.toFixed(1)}), atm_unitToSub(uv.y, ${MS_RES.toFixed(1)}));
  return texture(uMsLUT, uv).rgb;
}
// Integrate in-scattered radiance along ro + t rd for t in [0, tLimit] (km). Returns L; T = view transmittance.
vec3 integrate(vec3 ro, vec3 rd, float tLimit, int N, bool withGround, out vec3 Tview) {
  float rg = uAtm.x, rt = uAtm.y;
  float tBottom = atm_raySphere(ro, rd, rg);
  float tTop = atm_raySphere(ro, rd, rt);
  float tMax = tBottom > 0.0 ? tBottom : tTop;
  bool hitGround = tBottom > 0.0 && tBottom <= tLimit;
  tMax = min(max(tMax, 0.0), tLimit);
  float c0 = dot(rd, uLight0Dir), c1 = dot(rd, uLight1Dir);
  float pR0 = atmRayleighPhase(c0), pM0 = atmMiePhase(c0);
  float pR1 = atmRayleighPhase(c1), pM1 = atmMiePhase(c1);
  vec3 T = vec3(1.0), L = vec3(0.0);
  float tPrev = 0.0;
  for (int i = 0; i < 64; i++) {
    if (i >= N) break;
    float f = (float(i) + 1.0) / float(N);
    float tNew = tMax * f * f;
    float dt = tNew - tPrev;
    float t = 0.5 * (tPrev + tNew);
    tPrev = tNew;
    vec3 p = ro + rd * t;
    float pr = length(p);
    AtmMedium m = atmMedium(pr - rg);
    vec3 up = p / pr;
    float mu0 = dot(up, uLight0Dir), mu1 = dot(up, uLight1Dir);
    vec3 S = uLight0Illum * (transm(pr, mu0) * atm_planetShadow(pr, mu0, 0.0047) * (m.scatR * pR0 + m.scatM * pM0) + msLookup(pr, mu0) * m.scat)
           + uLight1Illum * (transm(pr, mu1) * atm_planetShadow(pr, mu1, 0.0047) * (m.scatR * pR1 + m.scatM * pM1) + msLookup(pr, mu1) * m.scat);
    vec3 Tstep = exp(-m.ext * dt);
    L += T * (S - S * Tstep) / max(m.ext, vec3(1e-7));
    T *= Tstep;
  }
  if (withGround && hitGround) {
    vec3 pg = ro + rd * tBottom;
    vec3 up = normalize(pg);
    float mu0 = dot(up, uLight0Dir), mu1 = dot(up, uLight1Dir);
    // Lambertian ground lit by the attenuated lights + a crude sky term (0.25 of the zenith sun)
    vec3 E = uLight0Illum * transm(rg, mu0) * atm_planetShadow(rg, mu0, 0.0047) * (max(mu0, 0.0) + 0.12 * smoothstep(-0.1, 0.3, mu0))
           + uLight1Illum * transm(rg, mu1) * atm_planetShadow(rg, mu1, 0.0047) * (max(mu1, 0.0) + 0.12 * smoothstep(-0.1, 0.3, mu1));
    L += T * E * uGroundAlbedo / ATM_PI;
  }
  Tview = T;
  return L;
}
`;

const FS_SKYVIEW = /* glsl */ `
precision highp float;
${GLSL_ATMO_PARAMS}
${GLSL_ATMO_LOOKUP}
${GLSL_INTEGRATE}
uniform float uCamR;       // camera radius (km)
uniform float uSunAzimuth; // rad (compass, from north toward east)
in vec2 vUv;
layout(location = 0) out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(${SKYVIEW_W.toFixed(1)}, ${SKYVIEW_H.toFixed(1)});
  uv = vec2(atm_subToUnit(uv.x, ${SKYVIEW_W.toFixed(1)}), atm_subToUnit(uv.y, ${SKYVIEW_H.toFixed(1)}));
  float rg = uAtm.x;
  float r = uCamR;
  float vHorizon = sqrt(max(0.0, (r - rg) * (r + rg)));
  float beta = acos(clamp(vHorizon / r, -1.0, 1.0));
  float zenithHorizon = ATM_PI - beta;
  float zen;
  if (uv.y < 0.5) { float c = 1.0 - 2.0 * uv.y; c *= c; zen = zenithHorizon * (1.0 - c); }
  else { float c = uv.y * 2.0 - 1.0; c *= c; zen = zenithHorizon + beta * c; }
  float s = uv.x * 2.0 - 1.0;
  float dAz = sign(s) * s * s * ATM_PI;
  float az = uSunAzimuth + dAz;
  vec3 rd = vec3(sin(az) * sin(zen), cos(zen), -cos(az) * sin(zen));
  vec3 ro = vec3(0.0, r, 0.0);
  vec3 T;
  vec3 L = integrate(ro, rd, 1e9, 32, true, T);
  outColor = vec4(L * uLutScale, 1.0);
}
`;

const FS_AERIAL = /* glsl */ `
precision highp float;
${GLSL_ATMO_PARAMS}
${GLSL_ATMO_LOOKUP}
${GLSL_INTEGRATE}
uniform float uCamR;
uniform mat4 uInvViewProjRot;  // inverse(projection * viewRotation): NDC -> world direction
in vec2 vUv;
layout(location = 0) out vec4 outInscatter;
layout(location = 1) out vec4 outTransmittance;
void main() {
  vec2 fc = gl_FragCoord.xy;
  float tileX = floor(fc.x / ${AP_W.toFixed(1)}), tileY = floor(fc.y / ${AP_H.toFixed(1)});
  vec2 local = fc - vec2(tileX * ${AP_W.toFixed(1)}, tileY * ${AP_H.toFixed(1)});
  float slice = tileY * ${AP_TILES_X.toFixed(1)} + tileX;
  vec2 uv = local / vec2(${AP_W.toFixed(1)}, ${AP_H.toFixed(1)});
  vec4 h = uInvViewProjRot * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(h.xyz / h.w);
  float f = (slice + 1.0) / ${AP_SLICES.toFixed(1)};
  float tKm = ${(AP_MAX_DIST / 1000).toFixed(1)} * f * f;
  vec3 ro = vec3(0.0, uCamR, 0.0);
  vec3 T;
  int N = int(clamp(slice + 2.0, 4.0, 20.0));
  vec3 L = integrate(ro, rd, tKm, N, false, T);
  outInscatter = vec4(L * uLutScale, 1.0);
  outTransmittance = vec4(T, 1.0);
}
`;

// ------------------------------------------------------------------------------------------------
// Public GLSL (engine.sky.atmosphere.glsl): skyRadiance / sunTransmittance / aerialPerspective
// ------------------------------------------------------------------------------------------------
export const GLSL_ATMOSPHERE_API = /* glsl */ `
// ---- engine.sky.atmosphere (R) ----
#ifndef SF_ATMOSPHERE_API
#define SF_ATMOSPHERE_API
uniform sampler2D uAtmTransLUT;
uniform sampler2D uAtmSkyView;
uniform sampler2D uAtmApInscatter;
uniform sampler2D uAtmApTransmittance;
uniform vec4 uAtm;           // Rg, Rt (km), rayleigh H, mie H
uniform vec3 uAtmCamPos;     // camera world position (m) the LUTs were built for
uniform mat4 uAtmViewProj;   // main camera view-projection (unjittered) of the AP volume
uniform vec4 uAtmParams;     // x: sun azimuth (rad), y: 1/lutScale, z: camera radius (km), w: AP max distance (m)
uniform vec3 uAtmSunDir;     // unit world direction toward the sun
${GLSL_ATMO_LOOKUP}
vec3 skyRadiance(vec3 dir) {
  dir = normalize(dir);
  float rg = uAtm.x, r = uAtmParams.z;
  float vHorizon = sqrt(max(0.0, (r - rg) * (r + rg)));
  float beta = acos(clamp(vHorizon / r, -1.0, 1.0));
  float zenithHorizon = 3.14159265359 - beta;
  float zen = acos(clamp(dir.y, -1.0, 1.0));
  float v;
  if (zen < zenithHorizon) { float c = zen / zenithHorizon; v = (1.0 - sqrt(max(0.0, 1.0 - c))) * 0.5; }
  else { float c = (zen - zenithHorizon) / max(beta, 1e-5); v = sqrt(clamp(c, 0.0, 1.0)) * 0.5 + 0.5; }
  float az = atan(dir.x, -dir.z);
  float d = az - uAtmParams.x;
  d = mod(d + 3.14159265359, 6.28318530718) - 3.14159265359;
  float u = 0.5 + 0.5 * sign(d) * sqrt(abs(d) / 3.14159265359);
  vec2 uv = vec2(atm_unitToSub(u, ${SKYVIEW_W.toFixed(1)}), atm_unitToSub(v, ${SKYVIEW_H.toFixed(1)}));
  return texture(uAtmSkyView, uv).rgb * uAtmParams.y;
}
vec3 atmTransmittanceToward(vec3 worldPos, vec3 dir) {
  vec3 p = vec3((worldPos.x - uAtmCamPos.x) * 0.001, uAtm.x + max(worldPos.y, 0.5) * 0.001, (worldPos.z - uAtmCamPos.z) * 0.001);
  float r = length(p);
  float mu = dot(p / r, dir);
  return texture(uAtmTransLUT, atm_transmittanceUv(r, mu)).rgb * atm_planetShadow(r, mu, 0.0047);
}
vec3 sunTransmittance(vec3 worldPos) { return atmTransmittanceToward(worldPos, uAtmSunDir); }
vec2 atmApAtlasUv(vec2 uv, float slice) {
  uv = clamp(uv, vec2(0.5 / ${AP_W.toFixed(1)}, 0.5 / ${AP_H.toFixed(1)}), vec2(1.0 - 0.5 / ${AP_W.toFixed(1)}, 1.0 - 0.5 / ${AP_H.toFixed(1)}));
  float tx = mod(slice, ${AP_TILES_X.toFixed(1)}), ty = floor(slice / ${AP_TILES_X.toFixed(1)});
  return (vec2(tx, ty) + uv) / vec2(${AP_TILES_X.toFixed(1)}, ${AP_TILES_Y.toFixed(1)});
}
// Aerial perspective lookup for a screen uv (of the AP camera) and a distance (m) from the camera.
void aerialPerspectiveUv(vec2 uv, float dist, out vec3 inscatter, out vec3 transmittance) {
  float w = clamp(sqrt(max(dist, 0.0) / uAtmParams.w) * ${AP_SLICES.toFixed(1)} - 1.0, -1.0, ${(AP_SLICES - 1).toFixed(1)});
  float s0 = min(floor(w), ${(AP_SLICES - 2).toFixed(1)});
  float fw = w - s0;
  vec3 i1 = texture(uAtmApInscatter, atmApAtlasUv(uv, s0 + 1.0)).rgb;
  vec3 t1 = texture(uAtmApTransmittance, atmApAtlasUv(uv, s0 + 1.0)).rgb;
  vec3 i0 = vec3(0.0), t0 = vec3(1.0);
  if (s0 >= 0.0) {
    i0 = texture(uAtmApInscatter, atmApAtlasUv(uv, s0)).rgb;
    t0 = texture(uAtmApTransmittance, atmApAtlasUv(uv, s0)).rgb;
  }
  inscatter = mix(i0, i1, fw) * uAtmParams.y;
  transmittance = mix(t0, t1, fw);
}
void aerialPerspective(vec3 worldPos, out vec3 inscatter, out vec3 transmittance) {
  vec4 c = uAtmViewProj * vec4(worldPos, 1.0);
  vec2 uv = c.w > 1e-4 ? (c.xy / c.w) * 0.5 + 0.5 : vec2(0.5);
  aerialPerspectiveUv(uv, length(worldPos - uAtmCamPos), inscatter, transmittance);
}
#endif
// ---- end engine.sky.atmosphere ----
`;

// ------------------------------------------------------------------------------------------------
// JS side
// ------------------------------------------------------------------------------------------------
function makeRT(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...opts,
  });
  for (const t of rt.textures) { t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  return rt;
}

export class Atmosphere {
  constructor(renderer) {
    this.renderer = renderer;
    this.Rg = Rg; this.Rt = Rt;
    // Physical parameters (per km). Mie is driven by visibility (setVisibility).
    this.params = {
      rayleighScat: new THREE.Vector3(5.802e-3, 13.558e-3, 33.1e-3),
      rayleighH: 8.0, mieH: 1.2, mieG: 0.8,
      mieScat: new THREE.Vector3(3.996e-3, 3.996e-3, 3.996e-3),
      mieExt: new THREE.Vector3(4.40e-3, 4.40e-3, 4.40e-3),
      ozoneAbs: new THREE.Vector3(0.650e-3, 1.881e-3, 0.085e-3),
      groundAlbedo: new THREE.Vector3(0.1, 0.11, 0.1),
    };
    const p = this.params;
    this.common = {
      uAtm: { value: new THREE.Vector4(Rg, Rt, p.rayleighH, p.mieH) },
      uRayleighScat: { value: p.rayleighScat }, uMieScat: { value: p.mieScat }, uMieExt: { value: p.mieExt },
      uOzoneAbs: { value: p.ozoneAbs }, uAtm2: { value: new THREE.Vector4(p.mieG, 25, 15, 1) }, uGroundAlbedo: { value: p.groundAlbedo },
    };
    this.transRT = makeRT(TRANS_W, TRANS_H);
    this.msRT = makeRT(MS_RES, MS_RES);
    this.skyRT = makeRT(SKYVIEW_W, SKYVIEW_H);
    this.apRT = makeRT(AP_W * AP_TILES_X, AP_H * AP_TILES_Y, { count: 2 });
    this.transRT.texture.name = 'atm.transmittance'; this.msRT.texture.name = 'atm.multiscatter'; this.skyRT.texture.name = 'atm.skyview';

    this._scene = new THREE.Scene();
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this._quad = new THREE.Mesh(geo, null); this._quad.frustumCulled = false; this._scene.add(this._quad);

    const mat = (fs, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS_FULLSCREEN, fragmentShader: fs,
      uniforms: { ...this.common, ...extra }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.lightUniforms = {
      uTransLUT: { value: this.transRT.texture }, uMsLUT: { value: this.msRT.texture },
      uLight0Dir: { value: new THREE.Vector3(0, 1, 0) }, uLight0Illum: { value: new THREE.Vector3(4, 4, 4) },
      uLight1Dir: { value: new THREE.Vector3(0, -1, 0) }, uLight1Illum: { value: new THREE.Vector3() },
      uLutScale: { value: 1 }, uCamR: { value: Rg + 0.5 },
    };
    this.matTrans = mat(FS_TRANSMITTANCE);
    this.matMs = mat(FS_MULTISCATTER, { uTransLUT: this.lightUniforms.uTransLUT });
    this.matSky = mat(FS_SKYVIEW, { ...this.lightUniforms, uSunAzimuth: { value: 0 } });
    this.matAp = mat(FS_AERIAL, { ...this.lightUniforms, uInvViewProjRot: { value: new THREE.Matrix4() } });

    // Public API uniforms (shared by reference with every consumer)
    this.uniforms = {
      uAtmTransLUT: { value: this.transRT.texture },
      uAtmSkyView: { value: this.skyRT.texture },
      uAtmApInscatter: { value: this.apRT.textures[0] },
      uAtmApTransmittance: { value: this.apRT.textures[1] },
      uAtm: this.common.uAtm,
      uAtmCamPos: { value: new THREE.Vector3() },
      uAtmViewProj: { value: new THREE.Matrix4() },
      uAtmParams: { value: new THREE.Vector4(0, 1, Rg + 0.5, AP_MAX_DIST) },
      uAtmSunDir: { value: new THREE.Vector3(0, 1, 0) },
    };
    this.glsl = GLSL_ATMOSPHERE_API;
    this.visibility = -1;
    this._m4 = new THREE.Matrix4(); this._m4b = new THREE.Matrix4();
    this.staticDirty = true;
  }

  /** Visibility (m) -> Mie density (Koschmieder with a softening factor). */
  setVisibility(visM, humidity = 0.5) {
    if (Math.abs(visM - this.visibility) < 0.01 * Math.max(1, this.visibility)) return;
    this.visibility = visM;
    const vKm = Math.max(0.5, visM / 1000);
    const betaR = 13.558e-3;                          // ~550 nm Rayleigh extinction at sea level (1/km)
    const k = 0.62;                                   // MSFS-like: haze a little lighter than strict Koschmieder
    const ext = Math.max(1.2e-3, k * (3.912 / vKm - betaR));
    const albedo = 0.9 + 0.05 * humidity;             // marine aerosol: weakly absorbing
    this.params.mieExt.setScalar(ext);
    this.params.mieScat.setScalar(ext * albedo);
    // thicker, lower haze layer when visibility is poor
    this.params.mieH = THREE.MathUtils.clamp(0.9 + vKm / 120, 0.9, 1.6);
    this.common.uAtm.value.w = this.params.mieH;
    this.staticDirty = true;
  }

  _draw(material, target) {
    const r = this.renderer;
    this._quad.material = material;
    r.setRenderTarget(target);
    r.render(this._scene, this._cam);
  }

  /** Recompute the transmittance + multiple-scattering LUTs (on start and when the medium changes). */
  updateStatic() {
    const r = this.renderer, prevTarget = r.getRenderTarget(), prevAutoClear = r.autoClear;
    r.autoClear = false;
    this._draw(this.matTrans, this.transRT);
    this._draw(this.matMs, this.msRT);
    r.setRenderTarget(prevTarget); r.autoClear = prevAutoClear;
    this.staticDirty = false;
  }

  /**
   * Per-frame LUTs for a camera. sun/moon: { dir: Vector3 (world), illum: Vector3 (TOA illuminance) }.
   */
  updateFrame(camera, sunDir, sunIllum, moonDir, moonIllum, lutScale, { skyView = true, aerial = true } = {}) {
    if (this.staticDirty) this.updateStatic();
    const r = this.renderer, lu = this.lightUniforms, u = this.uniforms;
    const camAltKm = THREE.MathUtils.clamp(camera.position.y * 0.001, 0.002, 60);
    lu.uCamR.value = Rg + camAltKm;
    lu.uLight0Dir.value.copy(sunDir); lu.uLight0Illum.value.copy(sunIllum);
    lu.uLight1Dir.value.copy(moonDir); lu.uLight1Illum.value.copy(moonIllum);
    lu.uLutScale.value = lutScale;
    const sunAz = Math.atan2(sunDir.x, -sunDir.z);
    this.matSky.uniforms.uSunAzimuth.value = sunAz;
    // AP camera: direction-only inverse view-projection (rotation, no translation)
    this._m4.extractRotation(camera.matrixWorld);                 // view -> world rotation
    this._m4b.copy(camera.projectionMatrixInverse);               // NDC -> view
    this.matAp.uniforms.uInvViewProjRot.value.multiplyMatrices(this._m4, this._m4b);
    const prevTarget = r.getRenderTarget(), prevAutoClear = r.autoClear;
    r.autoClear = false;
    if (skyView) this._draw(this.matSky, this.skyRT);
    if (aerial) this._draw(this.matAp, this.apRT);
    r.setRenderTarget(prevTarget); r.autoClear = prevAutoClear;
    // public uniforms
    u.uAtmCamPos.value.copy(camera.position);
    u.uAtmViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uAtmParams.value.set(sunAz, 1 / lutScale, Rg + camAltKm, AP_MAX_DIST);
    u.uAtmSunDir.value.copy(sunDir);
  }

  // ---------------- CPU mirror of the medium (for env.sunColor etc.) ----------------
  _extAt(hKm, out) {
    const p = this.params;
    const dR = Math.exp(-Math.max(hKm, 0) / p.rayleighH), dM = Math.exp(-Math.max(hKm, 0) / p.mieH);
    const dO = Math.max(0, 1 - Math.abs(hKm - 25) / 15);
    out[0] = p.rayleighScat.x * dR + p.mieExt.x * dM + p.ozoneAbs.x * dO;
    out[1] = p.rayleighScat.y * dR + p.mieExt.y * dM + p.ozoneAbs.y * dO;
    out[2] = p.rayleighScat.z * dR + p.mieExt.z * dM + p.ozoneAbs.z * dO;
    return out;
  }
  /** Transmittance from altitude hKm toward a direction with cos zenith mu (with planet occlusion). out: [r,g,b] */
  transmittance(hKm, mu, out = [0, 0, 0], angularRadius = SUN_ANGULAR_RADIUS) {
    const r = Rg + Math.max(hKm, 0.001);
    const sinH = Rg / r, muH = -Math.sqrt(Math.max(0, 1 - sinH * sinH));
    const x = (mu - muH) / angularRadius;
    const shadow = x <= -1 ? 0 : x >= 1 ? 1 : ((t) => t * t * (3 - 2 * t))((x + 1) / 2);
    if (shadow <= 0) { out[0] = out[1] = out[2] = 0; return out; }
    const muC = Math.max(mu, muH + 1e-4);
    const disc = (Rt - r) * (Rt + r) + r * r * muC * muC;
    const tMax = -r * muC + Math.sqrt(Math.max(disc, 0));
    const N = 40, dt = tMax / N, e = this._e || (this._e = [0, 0, 0]);
    let d0 = 0, d1 = 0, d2 = 0;
    const sx = Math.sqrt(Math.max(0, 1 - muC * muC));
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) * dt;
      const px = sx * t, py = r + muC * t;
      const h = Math.sqrt(px * px + py * py) - Rg;
      this._extAt(h, e);
      d0 += e[0] * dt; d1 += e[1] * dt; d2 += e[2] * dt;
    }
    out[0] = Math.exp(-d0) * shadow; out[1] = Math.exp(-d1) * shadow; out[2] = Math.exp(-d2) * shadow;
    return out;
  }
  /** Extinction coefficient (1/m, green) at an altitude (m): used for env.hazeDensity. */
  extinctionAt(altM) { const e = this._extAt(altM / 1000, [0, 0, 0]); return e[1] / 1000; }

  dispose() {
    for (const rt of [this.transRT, this.msRT, this.skyRT, this.apRT]) rt.dispose();
    for (const m of [this.matTrans, this.matMs, this.matSky, this.matAp]) m.dispose();
    this._quad.geometry.dispose();
  }
}
