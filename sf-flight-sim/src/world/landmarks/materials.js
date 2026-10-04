// Shared landmark materials.
//
// ONE MeshStandardMaterial ("landmark material") renders almost every landmark: colour, roughness,
// metalness, weathering and night emissive come from per-vertex attributes written by the Mesher,
// so a whole bridge or tower is a single draw call. The onBeforeCompile patch adds:
//   * procedural weathering (blotches + vertical rain streaks) from world position — no UVs needed
//   * roughness / metalness per vertex
//   * night emissive radiance (aEmit.rgb × env nightFactor) — floodlights, lit clock faces …
//   * procedural lit windows (aEmit.a) on glass facades at night
// The light sprites (obstruction lights, deck lamps, LEDs) are THREE.Points with a custom shader
// that honours the logarithmic depth buffer and the env-owned fog (see makeLightMaterial).

/** Uniforms shared by every landmark material; updated once per frame by the landmarks system. */
export const LM_UNIFORMS = {
  uLmNight: { value: 0 },
  uLmTime: { value: 0 },
  uLmPixelAngle: { value: 0.002 }, // radians per pixel (2·tan(fov/2) / drawing-buffer height)
};

const NOISE_GLSL = /* glsl */ `
float lmHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float lmNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lmHash(i + vec3(0, 0, 0)), lmHash(i + vec3(1, 0, 0)), f.x),
                 mix(lmHash(i + vec3(0, 1, 0)), lmHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(lmHash(i + vec3(0, 0, 1)), lmHash(i + vec3(1, 0, 1)), f.x),
                 mix(lmHash(i + vec3(0, 1, 1)), lmHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float lmFbm(vec3 p) {
  return 0.55 * lmNoise(p) + 0.3 * lmNoise(p * 2.13 + 7.1) + 0.15 * lmNoise(p * 4.37 + 3.3);
}
`;

/**
 * Creates the landmark material (MeshStandardMaterial + vertex-attribute PBR/emissive patch).
 * @param {typeof import('three')} THREE
 * @param {{name?:string, side?:number, flatShading?:boolean}} [opts]
 */
export function makeLandmarkMaterial(THREE, { name = 'landmark', side = THREE.FrontSide } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    name,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side,
  });
  // many landmark surfaces are single-sided (decks, roofs): cast shadows from both sides so they
  // occlude the sun properly (otherwise the bracing UNDER a deck shadows its top)
  mat.shadowSide = THREE.DoubleSide;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLmNight = LM_UNIFORMS.uLmNight;
    shader.uniforms.uLmTime = LM_UNIFORMS.uLmTime;
    shader.uniforms.uLmPixelAngle = LM_UNIFORMS.uLmPixelAngle;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLmPixelAngle;
attribute vec4 aPbr;
attribute vec4 aEmit;
varying vec3 vLmPbr;
varying vec4 vLmEmit;
varying vec3 vLmPos;
varying vec3 vLmN;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if (aPbr.w > 0.0) {
  // slender member: inflate along the normal so it stays >= ~1.2 px wide at any distance
  vec4 lmMv = modelViewMatrix * vec4(transformed, 1.0);
  float lmMinR = -lmMv.z * uLmPixelAngle * 0.6;
  transformed += normalize(objectNormal) * max(0.0, lmMinR - aPbr.w);
}`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vLmPbr = aPbr.xyz;
vLmEmit = vec4(aEmit.rgb * aEmit.rgb, aEmit.a) * 4.0; // rgb sqrt-encoded, × EMIT_SCALE (mesher.js)
{
  vec4 lp = vec4(transformed, 1.0);
  vec3 ln = objectNormal;
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
  ln = mat3(instanceMatrix) * ln;
#endif
  vLmPos = (modelMatrix * lp).xyz;
  vLmN = normalize(mat3(modelMatrix) * ln);
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uLmNight;
uniform float uLmTime;
varying vec3 vLmPbr;
varying vec4 vLmEmit;
varying vec3 vLmPos;
varying vec3 vLmN;
${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float lmW = vLmPbr.z;
float lmBlot = lmFbm(vLmPos * 0.31);
float lmStreak = lmNoise(vec3(vLmPos.x * 1.9, vLmPos.y * 0.045, vLmPos.z * 1.9));
float lmFine = lmNoise(vLmPos * 3.7);
diffuseColor.rgb *= 1.0 + lmW * (0.30 * (lmBlot - 0.5) + 0.08 * (lmFine - 0.5) - 0.20 * smoothstep(0.55, 0.92, lmStreak));
// windows: facade grid in world metres (3.0 m bays × 3.9 m floors) along the facade tangent.
// aEmit.a: (0, 1] lit-window amount · 2 = animated LED screen (Salesforce crown) · 3 = clock face
float lmWin = 0.0;
vec3 lmWinCol = vec3(0.0);
vec3 lmLed = vec3(0.0);
float lmMode = vLmEmit.a;
if (lmMode > 0.0 && lmMode <= 1.0) {
  vec3 n = normalize(vLmN);
  vec2 t2 = normalize(vec2(-n.z, n.x) + vec2(1e-4, 0.0));
  float fx = dot(vLmPos.xz, t2);
  vec2 fc = vec2(fx / 3.0, vLmPos.y / 3.9);
  vec2 cell = floor(fc);
  vec2 f = fract(fc);
  float frame = step(0.12, f.x) * step(f.x, 0.92) * step(0.18, f.y) * step(f.y, 0.86);
  float h = lmHash(vec3(cell, floor(vLmPos.x * 0.01 + vLmPos.z * 0.013)));
  float lit = step(h, 0.47) * (0.5 + 0.5 * lmHash(vec3(cell.yx, 3.0)));
  lmWin = frame * (1.0 - step(0.9, abs(n.y)));
  lmWinCol = mix(vec3(1.0, 0.78, 0.5), vec3(0.85, 0.92, 1.0), step(0.8, h)) * lit * lmWin * lmMode;
  diffuseColor.rgb *= 1.0 - 0.22 * lmWin * lmMode;
} else if (lmMode > 1.5 && lmMode < 2.5) {
  // LED screen: drifting figures (large soft blobs) on a 0.9 m pixel grid
  vec3 q = floor(vLmPos / 0.9) * 0.9;
  float a = lmNoise(vec3(q.x * 0.045 + uLmTime * 0.35, q.y * 0.07 - uLmTime * 0.05, q.z * 0.045 - uLmTime * 0.2));
  float b = lmNoise(vec3(q.x * 0.11 - uLmTime * 0.6, q.y * 0.11, q.z * 0.11 + uLmTime * 0.4));
  float px = smoothstep(0.52, 0.78, a * 0.7 + b * 0.45);
  lmLed = vec3(0.85, 0.92, 1.0) * (0.06 + 2.2 * px);
} else if (lmMode > 2.5) {
  // clock face: glowing disc with a darker ring of numerals
  lmLed = vec3(1.0, 0.93, 0.78) * 1.4;
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor = clamp(vLmPbr.x + lmW * 0.18 * (lmBlot - 0.5), 0.03, 1.0);`,
      )
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vLmPbr.y;`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// floodlighting: vertical faces catch the (upward-aimed) floodlights, tops and soffits less;
// a little noise breaks up the flat glow
float lmFlood = (0.42 + 0.58 * (1.0 - abs(normalize(vLmN).y))) * (0.85 + 0.3 * lmBlot);
totalEmissiveRadiance += vLmEmit.rgb * uLmNight * lmFlood;
totalEmissiveRadiance += lmWinCol * uLmNight * 1.25 + lmLed * uLmNight;`,
      );
  };
  mat.customProgramCacheKey = () => `lm-material-v5-${name}`;
  return mat;
}

/**
 * Fragment tail shared by the additive sprite shaders: env fog only ATTENUATES them
 * (ENV_FOG_ADDITIVE, see src/env/fogShader.js); without env, classic fog attenuation.
 * Sprites are not tone mapped (saturated LED / obstruction colours) but are colour-space encoded.
 */
const SPRITE_TAIL = /* glsl */ `
  #ifdef ENV_FOG_PARS
    #include <fog_fragment>
  #elif defined( USE_FOG )
    #ifdef FOG_EXP2
      gl_FragColor.rgb *= exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      gl_FragColor.rgb *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
    #endif
  #endif
  #include <colorspace_fragment>
`;

function spriteUniforms(THREE, fogUniforms, extra) {
  return { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(fogUniforms ?? {}), ...extra };
}

/**
 * Light sprites: THREE.Points material. Attributes:
 *   position, color (linear rgb × intensity), aLight (size m, period s, phase 0..1, mode)
 *   mode: 0 steady (night only) · 1 obstruction blink (also faintly by day) · 2 steady obstruction
 *         (day dim, night full) · 3 short white flash (lighthouse) · 4 shimmer
 * Sizes are in metres, converted to pixels and CLAMPED (never a big blob up close; never < ~1.5 px:
 * smaller lights dim instead of shrinking, which keeps distant lights crisp).
 * @param {{maxPx?:number, minPx?:number, fogUniforms?:object}} [opts] fogUniforms = ctx.env.fogUniforms
 */
export function makeLightMaterial(THREE, { maxPx = 11, minPx = 1.5, fogUniforms = null } = {}) {
  const uniforms = spriteUniforms(THREE, fogUniforms, {
    uLmNight: LM_UNIFORMS.uLmNight,
    uLmTime: LM_UNIFORMS.uLmTime,
    uPxScale: { value: 500 },
    uMaxPx: { value: maxPx },
    uMinPx: { value: minPx },
  });
  return new THREE.ShaderMaterial({
    name: 'landmark-lights',
    uniforms,
    defines: { ENV_FOG_ADDITIVE: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec3 color;
attribute vec4 aLight;
uniform float uLmNight;
uniform float uLmTime;
uniform float uPxScale;
uniform float uMaxPx;
uniform float uMinPx;
varying vec3 vCol;
void main() {
  vec3 transformed = position;
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
  float mode = aLight.w;
  float t = uLmTime / max(aLight.y, 0.001) + aLight.z;
  float on = 1.0;
  float day = 0.0;
  if (mode > 0.5 && mode < 1.5) { on = step(fract(t), 0.45); day = 0.28; }
  else if (mode > 1.5 && mode < 2.5) { day = 0.22; }
  else if (mode > 2.5 && mode < 3.5) { on = smoothstep(0.0, 0.03, fract(t)) * (1.0 - smoothstep(0.06, 0.16, fract(t))); day = 0.5; }
  else if (mode > 3.5) {
    float w = sin(t * 6.2831 + position.y * 0.15) * 0.5 + 0.5;
    on = 0.25 + 0.75 * w * w;
  }
  float vis = mix(day, 1.0, uLmNight) * on;
  float dist = max(-mvPosition.z, 0.1);
  float px = aLight.x * uPxScale / dist;
  float dim = clamp(px / uMinPx, 0.0, 1.0);
  gl_PointSize = clamp(px, uMinPx, uMaxPx);
  vCol = color * vis * mix(dim * dim, dim, 0.5);
  if (vis <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
varying vec3 vCol;
void main() {
  #include <logdepthbuf_fragment>
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 7.0);
  float halo = (1.0 - r2) * 0.3;
  gl_FragColor = vec4(vCol * (core * 1.6 + halo), 1.0);
  ${SPRITE_TAIL}
}`,
  });
}

/**
 * Bay Lights LED strands: LineSegments material. Per-vertex attribute aS = position along the
 * bridge (m) used to animate travelling patterns; y comes from the position.
 */
export function makeLedMaterial(THREE, { fogUniforms = null } = {}) {
  const uniforms = spriteUniforms(THREE, fogUniforms, {
    uLmNight: LM_UNIFORMS.uLmNight,
    uLmTime: LM_UNIFORMS.uLmTime,
  });
  return new THREE.ShaderMaterial({
    name: 'landmark-leds',
    uniforms,
    defines: { ENV_FOG_ADDITIVE: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute float aS;
uniform float uLmTime;
uniform float uLmNight;
varying float vS;
varying float vY;
varying float vVis;
void main() {
  vec3 transformed = position;
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
  vS = aS;
  vY = position.y;
  vVis = smoothstep(0.35, 0.8, uLmNight);
  if (vVis < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uLmTime;
varying float vS;
varying float vY;
varying float vVis;
void main() {
  #include <logdepthbuf_fragment>
  float t = uLmTime;
  // layered travelling patterns (falling rain, sweeping waves, slow breathing), like the generative
  // sequences of the real installation
  float wave = 0.5 + 0.5 * sin(vS * 0.018 - t * 0.9);
  float rain = smoothstep(0.75, 1.0, fract(vY * 0.025 + t * 0.35 + fract(sin(floor(vS / 9.0) * 12.9898) * 43758.5)));
  float sweep = smoothstep(0.82, 1.0, 0.5 + 0.5 * sin(vS * 0.006 + t * 0.55 - vY * 0.01));
  float b = 0.1 + 0.4 * wave * wave + 0.55 * rain + 0.7 * sweep;
  gl_FragColor = vec4(vec3(0.92, 0.95, 1.0) * b * vVis * 0.85, 1.0);
  ${SPRITE_TAIL}
}`,
  });
}
