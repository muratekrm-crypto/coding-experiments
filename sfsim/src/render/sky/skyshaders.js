// Sky dome, stars and environment-map shaders (owner: R).
import { GLSL_SKY_UV } from '../../core/glsl.js';
import { GLSL_ATMOSPHERE_API, SUN_ANGULAR_RADIUS, MOON_ANGULAR_RADIUS } from './atmosphere.js';

// Shared night-sky / disc helpers (uniforms declared here)
const GLSL_SKY_EXTRAS = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunDiskRadiance;    // TOA sun radiance (capped), multiplied by transmittance in the shader
uniform vec3 uMoonDiskRadiance;   // moon disc radiance (full-lit albedo 1)
uniform vec3 uMoonNorth;          // world direction of the moon's north (celestial north projected)
uniform mat3 uWorldToEq;          // world -> J2000 equatorial
uniform sampler2D uMilkyWay;
uniform vec4 uNightSky;           // x: Milky Way radiance, y: airglow radiance, z: light-pollution radiance, w: night factor
uniform vec4 uWeatherSky;         // x: cloud cover, y: overcast radiance scale, z: visibility km, w: env ground albedo
float skyHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float skyNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(skyHash(i), skyHash(i + vec2(1, 0)), u.x), mix(skyHash(i + vec2(0, 1)), skyHash(i + vec2(1, 1)), u.x), u.y); }
// Crude but recognisable near-side albedo (maria as soft ellipses + noise), disc coords d in [-1,1]^2 (x east-ish, y north)
float moonAlbedo(vec2 d) {
  float m = 0.0;
  m += 0.9 * smoothstep(0.30, 0.0, length((d - vec2(-0.28, 0.42)) * vec2(1.0, 1.25)));   // Imbrium
  m += 0.8 * smoothstep(0.22, 0.0, length(d - vec2(0.22, 0.42)));                          // Serenitatis
  m += 0.8 * smoothstep(0.26, 0.0, length((d - vec2(0.38, 0.08)) * vec2(1.0, 1.2)));     // Tranquillitatis
  m += 0.8 * smoothstep(0.13, 0.0, length(d - vec2(0.72, 0.30)));                          // Crisium
  m += 0.7 * smoothstep(0.20, 0.0, length(d - vec2(0.55, -0.22)));                         // Fecunditatis
  m += 0.7 * smoothstep(0.42, 0.0, length((d - vec2(-0.58, 0.05)) * vec2(1.3, 0.8)));    // Procellarum
  m += 0.6 * smoothstep(0.22, 0.0, length(d - vec2(-0.12, -0.38)));                        // Nubium
  m += 0.5 * smoothstep(0.16, 0.0, length(d - vec2(0.05, 0.15)));                          // Vaporum/Medii
  float n = skyNoise(d * 9.0) * 0.5 + skyNoise(d * 23.0) * 0.3 + skyNoise(d * 57.0) * 0.2;
  float albedo = mix(0.16, 0.075, clamp(m, 0.0, 1.0)) * (0.85 + 0.3 * n);
  albedo += 0.12 * smoothstep(0.07, 0.0, length(d - vec2(-0.12, -0.78)));                  // Tycho
  return albedo;
}
vec3 nightSky(vec3 V, vec3 camT) {
  vec3 L = vec3(0.0);
  if (uNightSky.w <= 0.001) return L;
  float up = max(V.y, 0.0);
  // Milky Way (equatorial texture), extinguished by the atmosphere
  vec3 eq = uWorldToEq * V;
  float ra = atan(eq.y, eq.x);
  vec2 muv = vec2(fract(ra * 0.15915494 + 1.0), asin(clamp(eq.z, -1.0, 1.0)) * 0.31830989 + 0.5);
  float mw = texture(uMilkyWay, muv).r;
  mw *= 0.75 + 0.5 * skyNoise(muv * vec2(180.0, 90.0));
  L += vec3(0.80, 0.86, 1.0) * mw * uNightSky.x * camT;
  // airglow (faint greenish band a few degrees above the horizon) + light pollution of the Bay Area
  float ag = 1.0 / (up * 6.0 + 0.6) * smoothstep(-0.02, 0.02, V.y);
  L += vec3(0.55, 0.85, 0.6) * ag * uNightSky.y;
  float lp = exp(-up * 9.0) * smoothstep(-0.03, 0.01, V.y);
  L += vec3(1.0, 0.62, 0.38) * lp * uNightSky.z * (0.6 + 0.4 * uWeatherSky.x);
  // artificial night-sky floor (dark blue, brighter toward the horizon) so night skies are not black
  L += vec3(0.00045, 0.00070, 0.00135) * (0.55 + 0.45 * exp(-up * 3.0)) * smoothstep(-0.05, 0.0, V.y);
  return L * uNightSky.w;
}
// Overcast approximation for env maps (C draws the real clouds): blend the sky toward a lit grey deck.
vec3 overcastSky(vec3 V, vec3 L) {
  float cc = uWeatherSky.x;
  if (cc <= 0.01 || V.y < -0.02) return L;
  float k = smoothstep(0.1, 1.0, cc) * 0.85 * smoothstep(-0.02, 0.15, V.y);
  return mix(L, vec3(uWeatherSky.y) * vec3(0.95, 0.97, 1.0) * (0.75 + 0.25 * V.y), k);
}
`;

export const SKY_VS = /* glsl */ `
uniform mat4 uInvProj;
uniform mat4 uCamRot;
out vec3 vDir;
void main() {
  vec4 v = uInvProj * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(uCamRot) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

export const SKY_FS = /* glsl */ `
precision highp float;
${GLSL_ATMOSPHERE_API}
${GLSL_SKY_EXTRAS}
in vec3 vDir;
layout(location = 0) out vec4 fragColor;
const float SUN_R = ${SUN_ANGULAR_RADIUS.toFixed(6)};
const float MOON_R = ${MOON_ANGULAR_RADIUS.toFixed(6)};
void main() {
  vec3 V = normalize(vDir);
  vec3 L = skyRadiance(V);
  vec3 camT = atmTransmittanceToward(uAtmCamPos, V);
  // sun disc with limb darkening (Hestroffer & Magnan coefficients)
  float cs = dot(V, uSunDir);
  if (cs > cos(SUN_R * 1.5)) {
    float x = clamp(acos(min(cs, 1.0)) / SUN_R, 0.0, 2.0);
    float mu = sqrt(max(0.0, 1.0 - min(x, 1.0) * min(x, 1.0)));
    vec3 ld = vec3(1.0) - vec3(0.397, 0.503, 0.652) * (1.0 - mu);
    float edge = 1.0 - smoothstep(0.93, 1.0, x);
    L += uSunDiskRadiance * camT * ld * edge;
  }
  // moon disc lit by the sun (Lommel-Seeliger) + earthshine
  float cm = dot(V, uMoonDir);
  if (cm > cos(MOON_R * 1.4)) {
    vec3 mz = uMoonDir;
    vec3 my = normalize(uMoonNorth - mz * dot(uMoonNorth, mz));
    vec3 mx = cross(mz, my);   // viewer's right on the sky
    vec3 off = V - mz * cm;
    vec2 d = vec2(dot(off, mx), dot(off, my)) / sin(MOON_R);
    float r2 = dot(d, d);
    float edge = 1.0 - smoothstep(0.9, 1.0, sqrt(r2));
    if (edge > 0.0) {
      vec3 n = mx * d.x + my * d.y - mz * sqrt(max(0.0, 1.0 - r2));
      float mu0 = max(dot(n, uSunDir), 0.0), mu1 = max(dot(n, -V), 0.05);
      float ls = mu0 / (mu0 + mu1) * 2.0;
      float a = moonAlbedo(d);
      vec3 moonL = uMoonDiskRadiance * a / 0.12 * (ls + 0.004);
      L += moonL * camT * edge;
    }
  }
  L += nightSky(V, camT);
  fragColor = vec4(L, 1.0);
}
`;

// Stars: GL_POINTS at infinity (depth = far), additive.
export const STARS_VS = /* glsl */ `
${GLSL_ATMOSPHERE_API}
in float aMag;
in float aBV;
uniform mat3 uEqToWorld;
uniform mat4 uViewRot;        // world -> view (rotation only)
uniform mat4 uProj;
uniform float uStarScale;     // radiance scale (0 disables)
uniform float uTime;
out vec3 vColor;
out float vSize;
vec3 bvToRgb(float bv) {
  float t = 4600.0 * (1.0 / (0.92 * bv + 1.7) + 1.0 / (0.92 * bv + 0.62));
  float x = clamp((t - 2500.0) / 9000.0, 0.0, 1.0);
  vec3 warm = vec3(1.0, 0.72, 0.45), mid = vec3(1.0, 0.96, 0.9), cool = vec3(0.72, 0.82, 1.0);
  return x < 0.35 ? mix(warm, mid, x / 0.35) : mix(mid, cool, (x - 0.35) / 0.65);
}
void main() {
  vec3 dir = uEqToWorld * position;
  vec4 v = uViewRot * vec4(dir, 0.0);
  vec4 c = uProj * vec4(v.xyz, 1.0);
  c.z = c.w;                                   // at the far plane
  gl_Position = c;
  float flux = pow(10.0, -0.4 * (aMag + 1.0));
  float el = dir.y;
  float twinkle = 1.0 + 0.35 * sin(uTime * (7.0 + 5.0 * fract(aMag * 13.7 + aBV * 7.1)) + aMag * 40.0) * smoothstep(0.5, 0.0, el);
  float size = clamp(1.6 + (2.5 - aMag) * 0.45, 1.3, 3.6);
  vSize = size;
  gl_PointSize = size;
  vColor = bvToRgb(aBV) * flux * uStarScale * twinkle * (6.0 / (size * size)) * atmTransmittanceToward(uAtmCamPos, dir);
  if (el < -0.02 || uStarScale <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
export const STARS_FS = /* glsl */ `
precision highp float;
in vec3 vColor;
in float vSize;
layout(location = 0) out vec4 fragColor;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float a = exp(-dot(p, p) * 2.5);
  fragColor = vec4(vColor * a, 1.0);
}
`;

// Environment equirects. uMode 0: GLSL_SKY_UV convention (env.skyEquirect); 1: three's equirect convention (PMREM source).
export const ENV_FS = /* glsl */ `
precision highp float;
${GLSL_ATMOSPHERE_API}
${GLSL_SKY_UV}
${GLSL_SKY_EXTRAS}
uniform int uMode;
uniform vec2 uSize;
uniform float uEnvBoost;   // twilight/night ambient boost (lighting only)
layout(location = 0) out vec4 fragColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 V;
  if (uMode == 0) V = skyUVToDir(uv);
  else { float phi = (uv.x - 0.5) * 6.28318530718, th = (uv.y - 0.5) * 3.14159265359; V = vec3(cos(th) * cos(phi), sin(th), cos(th) * sin(phi)); }
  vec3 L = skyRadiance(V);
  L = overcastSky(V, L);
  vec3 camT = atmTransmittanceToward(uAtmCamPos, V);
  L += nightSky(V, camT) * 0.5;
  fragColor = vec4(L * uEnvBoost, 1.0);
}
`;
