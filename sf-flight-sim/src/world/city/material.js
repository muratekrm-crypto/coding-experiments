// Shared building material: MeshStandardMaterial + onBeforeCompile procedural facades.
//
// Windows are generated from the world position and the (flat) wall normal: floor lines every
// `floor height` metres, window columns along the wall, anti-aliased with a box-filtered pulse so
// distant facades fade to their average colour instead of shimmering. Styles (binfo.x):
//   0 rowhouse (pastel walls, white-trimmed windows)   1 mid-rise   2 glass tower (tint = glass)
//   3 industrial (sparse strip windows)                4 mechanical (no windows)   5 stone office
// At night (uniform uNight 0..1, from ctx.env.nightFactor) a hashed subset of windows glows warm/cool
// — that is the night skyline. Everything else (lights, fog, shadows, log depth) is stock three.js.
import * as THREE from 'three';

/** Uniforms shared by every building/landmark material that uses the facade shader. */
export const facadeUniforms = {
  uNight: { value: 0 },
  uTime: { value: 0 },
  uSkyColor: { value: new THREE.Color(0x9ec5e8) },
  uWindowGlow: { value: 0.62 },
};

const VERT_PARS = /* glsl */ `
attribute vec4 binfo;
varying vec4 vInfo;
varying vec3 vWPos;
`;
const VERT_MAIN = /* glsl */ `
vInfo = binfo;
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const FRAG_PARS = /* glsl */ `
uniform float uNight;
uniform float uTime;
uniform vec3 uSkyColor;
uniform float uWindowGlow;
varying vec4 vInfo;
varying vec3 vWPos;
float fHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// integral of a 1-periodic pulse that is 1 on [lo, hi]
float pulseInt(float x, float lo, float hi) {
  return floor(x) * (hi - lo) + clamp(fract(x), lo, hi) - lo;
}
// box-filtered pulse over a footprint of width w centred on x
float pulseAA(float x, float lo, float hi, float w) {
  w = max(w, 1e-3);
  float a = x - 0.5 * w;
  float k = floor(a);
  a -= k;
  float b = a + w;
  return (pulseInt(b, lo, hi) - pulseInt(a, lo, hi)) / w;
}
`;

const FRAG_MAIN = /* glsl */ `
{
  vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  diffuseColor.rgb *= 1.0 - 0.55 * uNight;
  float style = floor(vInfo.x + 0.5);
  float seed = vInfo.y;
  float floorH = max(vInfo.z * 0.1, 2.4);
  float colW = max(vInfo.w * 0.1, 1.0);
  vec3 tint = diffuseColor.rgb;
  float isRoof = step(0.6, wN.y);
  if (isRoof > 0.5) {
    float rs = fract(seed * 0.1731);
    vec3 roofC = rs < 0.45 ? vec3(0.13, 0.13, 0.13) : (rs < 0.8 ? vec3(0.32, 0.31, 0.29) : vec3(0.55, 0.55, 0.53));
    if (style > 3.5 && style < 4.5) roofC = vec3(0.28);
    diffuseColor.rgb = mix(roofC, tint * 0.6, 0.25);
    roughnessFactor = 0.95;
    metalnessFactor = 0.0;
  } else if (style < 3.5 || style > 4.5) {
    vec2 t2 = normalize(vec2(-wN.z, wN.x) + 1e-5);
    float u = dot(vWPos.xz, t2) / colW + seed * 0.37;
    float v = vWPos.y / floorH + seed * 0.013;
    float fwu = fwidth(u);
    float fwv = fwidth(v);
    vec2 cell = floor(vec2(u, v));
    // window rectangle within the (column x floor) cell, per style
    vec2 lo = vec2(0.2, 0.28);
    vec2 hi = vec2(0.8, 0.82);
    vec3 glass = vec3(0.035, 0.045, 0.055);
    vec3 wall = tint;
    float litFrac = 0.33;
    float glassy = 0.0;
    vec3 warm = vec3(1.0, 0.66, 0.34);
    vec3 cool = vec3(0.85, 0.92, 1.0);
    float coolMix = 0.15;
    if (style < 0.5) {            // rowhouse
      lo = vec2(0.24, 0.3); hi = vec2(0.76, 0.84);
      litFrac = 0.36;
    } else if (style < 1.5) {     // mid-rise
      lo = vec2(0.16, 0.26); hi = vec2(0.84, 0.8);
      glass = vec3(0.04, 0.055, 0.07);
      litFrac = 0.3; coolMix = 0.35;
    } else if (style < 2.5) {     // glass tower: tint is the glass, mullions lighter
      lo = vec2(0.06, 0.2); hi = vec2(0.94, 0.96);
      glass = tint * 0.8;
      wall = mix(tint, vec3(0.78), 0.5);
      litFrac = 0.42; glassy = 1.0; coolMix = 0.6;
    } else if (style < 3.5) {     // industrial: small high strip windows
      lo = vec2(0.1, 0.62); hi = vec2(0.42, 0.8);
      litFrac = 0.1;
    } else {                      // stone office
      lo = vec2(0.26, 0.24); hi = vec2(0.74, 0.8);
      glass = vec3(0.03, 0.04, 0.05);
      litFrac = 0.34; coolMix = 0.4;
    }
    float wx = pulseAA(u, lo.x, hi.x, fwu);
    float wy = pulseAA(v, lo.y, hi.y, fwv);
    float win = wx * wy;
    // white trim around rowhouse windows
    if (style < 0.5) {
      float tx = pulseAA(u, lo.x - 0.07, hi.x + 0.07, fwu);
      float ty = pulseAA(v, lo.y - 0.06, hi.y + 0.05, fwv);
      wall = mix(wall, vec3(0.92, 0.91, 0.88), clamp(tx * ty - win, 0.0, 1.0) * 0.85);
    }
    // sky reflection on glass (fresnel)
    vec3 V = normalize(cameraPosition - vWPos);
    float fres = pow(1.0 - clamp(dot(V, wN), 0.0, 1.0), 4.0);
    float refl = mix(0.14 + 0.16 * glassy, 0.6, fres) * (1.0 - uNight * 0.85);
    glass = mix(glass, uSkyColor, refl);
    diffuseColor.rgb = mix(wall, glass, win);
    roughnessFactor = mix(0.85, 0.18, win);
    metalnessFactor = mix(0.0, 0.25 * glassy, win);
    // night: random lit windows (per floor clusters), averaged when a pixel covers many windows
    if (uNight > 0.001) {
      litFrac *= 0.35 + 1.3 * fract(seed * 0.618034 + 0.13);
      float h1 = fHash(cell + vec2(seed * 7.13, seed * 1.91));
      float floorBias = fHash(vec2(cell.y, seed * 3.7)) * 0.9 + 0.3;
      float lit = step(h1, litFrac * floorBias);
      float far = smoothstep(0.35, 1.2, max(fwu, fwv));
      lit = mix(lit, litFrac * 0.55, far);
      float tone = fHash(cell.yx + 17.0 + seed);
      vec3 lc = mix(warm, cool, step(1.0 - coolMix, tone));
      lc *= 0.55 + 0.9 * fHash(cell * 1.37 + 5.0);
      totalEmissiveRadiance += lc * (lit * win * uNight * uWindowGlow);
    }
  }
}
`;

/**
 * Create a facade material. `flat` = true computes normals from screen-space derivatives
 * (geometry has no normal attribute — used by the merged city tiles).
 * @param {{flat?:boolean, color?:number, envMapIntensity?:number}} [opt]
 */
export function createFacadeMaterial({ flat = true, color = 0xffffff } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.0,
    flatShading: flat,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = facadeUniforms.uNight;
    shader.uniforms.uTime = facadeUniforms.uTime;
    shader.uniforms.uSkyColor = facadeUniforms.uSkyColor;
    shader.uniforms.uWindowGlow = facadeUniforms.uWindowGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_MAIN}`);
  };
  mat.customProgramCacheKey = () => `sf-facade-${flat ? 'flat' : 'smooth'}`;
  return mat;
}

let shared = null;
/** The single material shared by all city tiles. */
export function getCityMaterial() {
  if (!shared) shared = createFacadeMaterial({ flat: true });
  return shared;
}

/** Update the shared facade uniforms from the engine context (call once per frame). */
export function updateFacadeUniforms(ctx, night) {
  facadeUniforms.uNight.value = night;
  facadeUniforms.uTime.value = ctx.time?.elapsed ?? 0;
  const bg = ctx.scene?.fog?.color ?? (ctx.scene?.background?.isColor ? ctx.scene.background : null);
  if (bg) facadeUniforms.uSkyColor.value.copy(bg);
}

/**
 * Night factor 0 (day) .. 1 (night): ctx.env.nightFactor when the env system provides it,
 * otherwise derived from the sun direction or the time-of-day setting.
 */
export function getNightFactor(ctx) {
  const env = ctx.env;
  if (env && typeof env.nightFactor === 'number') return env.nightFactor;
  const sm = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  if (env?.sunDirection) return sm(0.12, -0.08, env.sunDirection.y);
  const t = ctx.settings?.timeOfDay ?? 12;
  // SF: sunrise ~6.8 h, sunset ~19.2 h (equinox-ish)
  const d = Math.min(Math.abs(t - 13), 24 - Math.abs(t - 13));
  return sm(5.6, 7.0, d);
}
