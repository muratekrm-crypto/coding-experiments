// Sky shading (used by the sky dome in the main scene, the env-map capture scene and the
// equirect pass). Linear HDR radiance output, scene-referred (same units as the sun light).
import { ATMO_COMMON, ATMO_AP_LOOKUP } from './atmosphereGLSL.js';
import { GLSL_SKY_UV } from '../../core/glsl.js';

export const SKY_FUNCS = /* glsl */ `
${ATMO_COMMON}
${ATMO_AP_LOOKUP}
uniform sampler2D uSkyViewLUT;
uniform vec3 uSunDirW;          // world, toward the sun
uniform vec3 uMoonDirW;         // world, toward the moon
uniform vec3 uSunDiskRadiance;  // TOA disk radiance (already capped for display)
uniform float uSunRadius;       // angular radius (rad)
uniform vec3 uMoonRadiance;     // radiance of a fully lit lunar highland patch (artistic)
uniform float uMoonRadius;
uniform vec3 uMoonRight;        // world, sky-west on the moon disc
uniform vec3 uMoonUp;           // world, celestial north on the moon disc
uniform vec3 uMoonAureole;      // Mie glow strength around the moon
uniform vec3 uNightZenith;      // airglow radiance at the zenith
uniform vec3 uCityGlow;         // light-pollution radiance at the horizon
uniform vec3 uCityDir;          // world horizontal direction of the brightest glow
uniform float uCamH;            // camera altitude (km)
uniform vec3 uGroundIrr;        // irradiance reaching the ground (sun + sky), for the fallback ground
uniform vec3 uGroundAlb;        // albedo of that fallback ground (ocean/city mix)
uniform float uOvercast;        // 0..1 overcast blend (env capture)
uniform vec3 uOvercastZenith;   // overcast zenith radiance

vec3 skyViewLUT(vec3 dir) {
  vec2 h = vec2(dot(dir, uSunHoriz), dot(dir, uSunSide));
  float lh = length(h);
  float cosAz = lh > 1e-5 ? h.x / lh : 1.0;
  bool ground = dir.y < uMuHorizon;
  return texture(uSkyViewLUT, skyLutUv(ground, dir.y, cosAz, uCamR, SKY_RES)).rgb;
}

// Transmittance from the camera to space along dir (0 if the ray hits the planet).
vec3 viewTransmittance(vec3 dir) {
  float vis = smoothstep(uMuHorizon - 0.002, uMuHorizon + 0.002, dir.y);
  return transmittanceLUT(uCamR, dir.y) * vis;
}

vec3 nightGlow(vec3 dir) {
  float mu = max(dir.y, 0.0);
  // airglow brightens toward the horizon (van Rhijn), light pollution is a low warm dome
  vec3 air = uNightZenith * (1.0 + 2.2 * pow(1.0 - mu, 3.0));
  vec2 hd = normalize(vec2(dir.x, dir.z) + 1e-6);
  float toward = dot(hd, normalize(uCityDir.xz + 1e-6)) * 0.5 + 0.5;
  float azw = 0.45 + 0.55 * toward * toward;
  float el = asin(clamp(dir.y, -1.0, 1.0));
  float dome = exp(-max(el, 0.0) / 0.10) * 0.8 + exp(-max(el, 0.0) / 0.35) * 0.2;
  return air + uCityGlow * dome * azw;
}

// --- Moon -----------------------------------------------------------------------------------
float mare(vec2 ll, vec2 c, vec2 r, float n) {
  vec2 d = (ll - c) / r;
  return 1.0 - smoothstep(0.55, 1.05, length(d) + n);
}
float mhash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float mnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mhash(i), mhash(i + vec2(1, 0)), u.x), mix(mhash(i + vec2(0, 1)), mhash(i + vec2(1, 1)), u.x), u.y);
}
// Very rough map of the near side (selenographic lat, lon in degrees, lon + = east limb = sky-west).
float moonAlbedo(vec2 ll) {
  float n = (mnoise(ll * 0.18) - 0.5) * 0.35 + (mnoise(ll * 0.55) - 0.5) * 0.15;
  float m = 0.0;
  m = max(m, mare(ll, vec2(33.0, -16.0), vec2(16.0, 19.0), n));  // Imbrium
  m = max(m, mare(ll, vec2(28.0, 17.5), vec2(10.0, 11.0), n));   // Serenitatis
  m = max(m, mare(ll, vec2(8.5, 31.0), vec2(12.0, 14.0), n));    // Tranquillitatis
  m = max(m, mare(ll, vec2(17.0, 59.0), vec2(8.0, 9.5), n));     // Crisium
  m = max(m, mare(ll, vec2(-7.8, 51.0), vec2(11.0, 8.5), n));    // Fecunditatis
  m = max(m, mare(ll, vec2(-15.2, 35.5), vec2(5.5, 5.5), n));    // Nectaris
  m = max(m, mare(ll, vec2(-21.0, -16.5), vec2(9.5, 10.5), n));  // Nubium
  m = max(m, mare(ll, vec2(-24.4, -38.6), vec2(6.0, 6.5), n));   // Humorum
  m = max(m, mare(ll, vec2(15.0, -55.0), vec2(26.0, 16.0), n));  // Procellarum
  m = max(m, mare(ll, vec2(-2.0, -40.0), vec2(14.0, 12.0), n));  // Procellarum south
  m = max(m, mare(ll, vec2(56.0, 0.0), vec2(4.5, 30.0), n));     // Frigoris
  m = max(m, mare(ll, vec2(13.0, 4.0), vec2(4.0, 5.0), n));      // Vaporum
  m = max(m, mare(ll, vec2(-9.0, -22.0), vec2(6.5, 7.0), n));    // Cognitum / Insularum
  m = max(m, mare(ll, vec2(7.0, -30.0), vec2(7.0, 8.0), n));
  float a = mix(0.155, 0.075, m) * (0.88 + 0.24 * mnoise(ll * 1.7));
  // bright young craters: Tycho (with ray halo), Copernicus, Aristarchus, Kepler
  float ty = length((ll - vec2(-43.3, -11.2)) * vec2(1.0, 0.75));
  a += 0.12 * exp(-ty * ty / 3.0) + 0.018 * exp(-ty / 14.0);
  a += 0.06 * exp(-dot(ll - vec2(9.6, -20.1), ll - vec2(9.6, -20.1)) / 2.5);
  a += 0.09 * exp(-dot(ll - vec2(23.7, -47.4), ll - vec2(23.7, -47.4)) / 1.2);
  a += 0.04 * exp(-dot(ll - vec2(8.1, -38.0), ll - vec2(8.1, -38.0)) / 1.5);
  return a;
}

// Returns premultiplied moon radiance (rgb) and coverage (a).
vec4 moonDisk(vec3 dir) {
  float c = dot(dir, uMoonDirW);
  float ang = acos(clamp(c, -1.0, 1.0));
  float rpx = uMoonRadius;
  if (ang > rpx * 1.15) return vec4(0.0);
  vec2 q = vec2(dot(dir, uMoonRight), dot(dir, uMoonUp)) / rpx;
  float r2 = dot(q, q);
  float edgeW = fwidth(sqrt(r2)) * 1.2 + 1e-4;
  float cov = 1.0 - smoothstep(1.0 - edgeW, 1.0 + edgeW, sqrt(r2));
  if (cov <= 0.0) return vec4(0.0);
  float z = sqrt(max(0.0, 1.0 - min(r2, 1.0)));
  vec3 n = normalize(uMoonRight * q.x + uMoonUp * q.y - uMoonDirW * z);   // surface normal (world)
  float mu0 = dot(n, uSunDirW);                  // incidence
  float muE = z;                                  // emission (toward the observer)
  vec2 ll = vec2(asin(clamp(q.y, -1.0, 1.0)), atan(q.x, z)) * 57.2958;
  float alb = moonAlbedo(ll);
  // Lommel-Seeliger (flat-looking full moon) with a soft terminator
  float ls = mu0 > 0.0 ? 2.0 * mu0 / (mu0 + muE) : 0.0;
  ls *= smoothstep(-0.02, 0.06, mu0);
  float earthshine = 0.0035;
  vec3 L = uMoonRadiance * (alb / 0.12) * (ls + earthshine);
  return vec4(L * cov, cov);
}

// Ground seen below the horizon when no geometry covers it (also the lower hemisphere of the env map).
vec3 groundRadiance(vec3 dir) {
  float d = min(uCamH / max(-dir.y, 1e-4), AP_MAX_KM);
  vec3 ins, tr;
  aerialPerspective(dir, d, ins, tr);
  return ins + tr * uGroundAlb / PI * uGroundIrr;
}

// Full sky radiance. disks: include sun/moon discs (main view only).
vec3 skyRadiance(vec3 dir, bool disks, float night) {
  if (dir.y < uMuHorizon) return groundRadiance(dir);
  vec3 L = skyViewLUT(dir);
  L += nightGlow(dir) * night;
  if (!disks && uOvercast > 0.0) {   // overcast only in env captures; the main view gets C2's clouds
    vec3 oc = uOvercastZenith * (1.0 + 2.0 * max(dir.y, 0.0)) / 3.0;
    L = mix(L, oc + nightGlow(dir) * night * 1.8, uOvercast);
  }
  vec3 T = viewTransmittance(dir);
  // Mie aureole around the moon (moonlight scattered by haze)
  float cm = dot(dir, uMoonDirW);
  L += uMoonAureole * T * (miePhase(cm) - 0.08) * step(0.0, cm);
  if (disks) {
    float cs = dot(dir, uSunDirW);
    float ang = acos(clamp(cs, -1.0, 1.0));
    if (ang < uSunRadius * 1.3) {
      float x = clamp(ang / uSunRadius, 0.0, 1.0);
      float mu = sqrt(max(0.0, 1.0 - x * x));
      vec3 ld = pow(vec3(max(mu, 1e-3)), vec3(0.397, 0.503, 0.652));
      float w = fwidth(ang) * 1.5 + 1e-6;
      float cov = 1.0 - smoothstep(uSunRadius - w, uSunRadius + w, ang);
      L += uSunDiskRadiance * ld * T * cov;
    }
    vec4 m = moonDisk(dir);
    if (m.a > 0.0) L = L * (1.0 - m.a * 0.85) + m.rgb * T;
  }
  return L;
}
`;

/** Sky dome: full-screen triangle at the far plane, drawn after opaque geometry (early-z). */
export const SKY_DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec2 p = position.xy;
  vec3 viewDir = vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
  vDir = transpose(mat3(viewMatrix)) * viewDir;
  gl_Position = vec4(p, 1.0, 1.0);
}
`;

export const SKY_DOME_FRAG = /* glsl */ `
${SKY_FUNCS}
uniform float uNightF;
varying vec3 vDir;
void main() {
  vec3 dir = normalize(vDir);
  #ifdef ENV_CAPTURE
    vec3 L = skyRadiance(dir, false, uNightF);
  #else
    vec3 L = skyRadiance(dir, true, uNightF);
  #endif
  gl_FragColor = vec4(max(L, vec3(0.0)), 1.0);
}
`;

/** Equirect (GLSL_SKY_UV convention) render of the sky, no discs. */
export const SKY_EQUIRECT_FRAG = /* glsl */ `
${SKY_FUNCS}
${GLSL_SKY_UV}
uniform float uNightF;
varying vec2 vUv;
void main() {
  vec3 dir = skyUVToDir(vUv);
  gl_FragColor = vec4(max(skyRadiance(dir, false, uNightF), vec3(0.0)), 1.0);
}
`;

/** Tiny probe: averages used to fill engine.env colours on the CPU (read back asynchronously). */
export const SKY_PROBE_FRAG = /* glsl */ `
${SKY_FUNCS}
uniform float uNightF;
varying vec2 vUv;
void main() {
  int px = int(floor(vUv.x * 8.0));
  vec3 res = vec3(0.0);
  if (px == 0) {                      // zenith radiance
    res = skyRadiance(vec3(0.0, 1.0, 0.0), false, uNightF);
  } else if (px == 1) {               // horizon radiance (el 3 deg, 16 azimuths)
    for (float i = 0.0; i < 16.0; i += 1.0) {
      float a = i / 16.0 * 6.2831853;
      res += skyRadiance(normalize(vec3(cos(a), 0.052, sin(a))), false, uNightF);
    }
    res /= 16.0;
  } else if (px == 2) {               // irradiance on an up-facing surface (sky only)
    for (float i = 0.0; i < 8.0; i += 1.0) {
      for (float j = 0.0; j < 16.0; j += 1.0) {
        float ct = sqrt((i + 0.5) / 8.0);            // cosine-weighted rings
        float st = sqrt(max(0.0, 1.0 - ct * ct));
        float a = (j + 0.5) / 16.0 * 6.2831853;
        res += skyRadiance(vec3(st * cos(a), ct, st * sin(a)), false, uNightF);
      }
    }
    res *= PI / 128.0;
  } else if (px == 3) {               // haze colour: in-scatter / (1 - T) over 20 km horizontal paths
    vec3 si = vec3(0.0), tt = vec3(0.0);
    for (float i = 0.0; i < 8.0; i += 1.0) {
      float a = i / 8.0 * 6.2831853;
      vec3 ins, tr;
      aerialPerspective(normalize(vec3(cos(a), -0.002, sin(a))), 20.0, ins, tr);
      si += ins; tt += tr;
    }
    res = si / max(vec3(8.0) - tt, vec3(1e-4));
  } else if (px == 4) {               // irradiance from below (ground-reflected), for info
    for (float i = 0.0; i < 8.0; i += 1.0) {
      float a = i / 8.0 * 6.2831853;
      res += skyRadiance(normalize(vec3(cos(a), -0.5, sin(a))), false, uNightF);
    }
    res *= PI / 8.0;
  }
  gl_FragColor = vec4(res, 1.0);
}
`;
