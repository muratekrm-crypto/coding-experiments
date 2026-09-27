// Final composite: bloom blend -> sun glare/ghosts -> exposure & white balance -> tone mapping
// (AgX with a gentle "punchy" look by default; ACES fitted / Khronos Neutral selectable) ->
// grade (saturation, night Purkinje shift) -> vignette -> sRGB encode -> blue-noise dither.
import * as THREE from 'three';
import { passMaterial } from './fullscreen.js';

export const TONEMAPS = { agx: 0, aces: 1, neutral: 2 };

const FRAG = /* glsl */ `
uniform sampler2D tScene, tBloom, tGlare, tBlueNoise;
uniform float uBloomStrength, uBloomNorm, uExposure, uTonemap, uLookPower, uLookSat, uSat, uVignette, uAspect, uNight;
uniform vec3 uWB;
uniform vec2 uNoiseOffset;
uniform vec4 uSun;        // xy = sun uv, z = on-screen weight, w = flare strength
uniform vec3 uSunTint;
uniform float uLumaAlpha;
varying vec2 vUv;

const mat3 SRGB_TO_REC2020 = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
const mat3 REC2020_TO_SRGB = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
const mat3 AGX_IN = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
const mat3 AGX_OUT = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);

vec3 agxContrast(vec3 x) { vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 tmAgX(vec3 c) {
  c = AGX_IN * (SRGB_TO_REC2020 * c);
  c = clamp((log2(max(c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
  c = agxContrast(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, vec3(0.0)), vec3(uLookPower));
  c = l + uLookSat * (c - l);
  c = AGX_OUT * c;
  c = pow(max(c, vec3(0.0)), vec3(2.2));
  return clamp(REC2020_TO_SRGB * c, 0.0, 1.0);
}
vec3 tmACES(vec3 c) {
  const mat3 IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = IN * (c / 0.6);
  vec3 a = c * (c + 0.0245786) - 0.000090537;
  vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081;
  return clamp(OUT * (a / b), 0.0, 1.0);
}
vec3 tmNeutral(vec3 color) {
  const float sc = 0.76, desat = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= off;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < sc) return color;
  float d = 1.0 - sc;
  float np = 1.0 - d * d / (peak + d - sc);
  color *= np / peak;
  float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
  return mix(color, vec3(np), g);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

// Subtle lens ghosts along the sun -> centre axis, driven by the (occlusion-aware) blurred HDR
// brightness at the sun position.
vec3 sunGhosts(vec2 uv) {
  if (uSun.w <= 0.0 || uSun.z <= 0.0) return vec3(0.0);
  vec3 src = texture(tGlare, uSun.xy).rgb;
  float srcL = dot(src, vec3(0.2126, 0.7152, 0.0722));
  float k = uSun.z * uSun.w * clamp(srcL / 40.0, 0.0, 1.0);
  if (k <= 0.0) return vec3(0.0);
  vec2 axis = vec2(0.5) - uSun.xy;
  vec3 acc = vec3(0.0);
  const vec3 tint[4] = vec3[4](vec3(0.55, 0.8, 1.0), vec3(1.0, 0.75, 0.45), vec3(0.6, 1.0, 0.7), vec3(0.9, 0.6, 1.0));
  const float pos[4] = float[4](0.55, 1.25, 1.62, 2.1);
  const float rad[4] = float[4](0.035, 0.07, 0.022, 0.11);
  for (int i = 0; i < 4; i++) {
    vec2 c = uSun.xy + axis * pos[i];
    vec2 dv = (uv - c) * vec2(uAspect, 1.0);
    float d = length(dv) / rad[i];
    float disc = smoothstep(1.0, 0.75, d) * (0.6 + 0.4 * smoothstep(0.2, 1.0, d));
    acc += tint[i] * disc;
  }
  // faint halo ring centred on the screen, radius tied to the sun distance
  vec2 dv = (uv - 0.5) * vec2(uAspect, 1.0);
  float ring = exp(-pow((length(dv) - 0.42) / 0.02, 2.0)) * 0.35;
  acc += vec3(0.8, 0.9, 1.0) * ring * smoothstep(0.2, 0.6, length(axis));
  return acc * k * uSunTint * 0.05;
}

void main() {
  vec3 c = texture(tScene, vUv).rgb;
  vec3 b = texture(tBloom, vUv).rgb * uBloomNorm;
  c = mix(c, b, uBloomStrength);
  c += sunGhosts(vUv);
  c *= uExposure * uWB;
  vec3 m;
  if (uTonemap < 0.5) m = tmAgX(c);
  else if (uTonemap < 1.5) m = tmACES(c);
  else m = tmNeutral(c);
  float l = dot(m, vec3(0.2126, 0.7152, 0.0722));
  m = max(mix(vec3(l), m, uSat), 0.0);
  // night: rod vision shifts dark tones toward desaturated blue (Purkinje)
  float scot = uNight * (1.0 - smoothstep(0.03, 0.4, l)) * 0.55;
  m = mix(m, l * vec3(0.62, 0.86, 1.45), scot);
  // natural (cos^4-like) vignette
  vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
  float v = 1.0 / pow(1.0 + dot(q, q) * uVignette, 2.0);
  m *= v;
  vec3 s = toSRGB(clamp(m, 0.0, 1.0));
  vec2 nuv = gl_FragCoord.xy / 64.0 + uNoiseOffset;
  vec2 n = texture(tBlueNoise, nuv).rg;
  s += (n.x + n.y - 1.0) / 255.0;
  gl_FragColor = vec4(s, uLumaAlpha > 0.5 ? dot(s, vec3(0.299, 0.587, 0.114)) : 1.0);
}`;

export function createCompositeMaterial(blueNoise) {
  return passMaterial({
    fragmentShader: FRAG,
    uniforms: {
      tScene: { value: null }, tBloom: { value: null }, tGlare: { value: null }, tBlueNoise: { value: blueNoise },
      uBloomStrength: { value: 0.04 }, uBloomNorm: { value: 1 }, uExposure: { value: 1 }, uTonemap: { value: 0 },
      uLookPower: { value: 1.12 }, uLookSat: { value: 1.12 }, uSat: { value: 1.0 }, uVignette: { value: 0.22 },
      uAspect: { value: 16 / 9 }, uNight: { value: 0 }, uWB: { value: new THREE.Vector3(1, 1, 1) },
      uNoiseOffset: { value: new THREE.Vector2() }, uSun: { value: new THREE.Vector4() }, uSunTint: { value: new THREE.Vector3(1, 1, 1) },
      uLumaAlpha: { value: 0 },
    },
  });
}
