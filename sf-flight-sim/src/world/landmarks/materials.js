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
vLmEmit = aEmit;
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
// windows: facade grid in world metres (3.0 m bays × 3.9 m floors)
float lmWin = 0.0;
vec3 lmWinCol = vec3(0.0);
if (vLmEmit.a > 0.0) {
  vec3 n = normalize(vLmN);
  float fx = abs(n.x) > abs(n.z) ? vLmPos.z : vLmPos.x;
  vec2 fc = vec2(fx / 3.0, vLmPos.y / 3.9);
  vec2 cell = floor(fc);
  vec2 f = fract(fc);
  float frame = step(0.12, f.x) * step(f.x, 0.92) * step(0.18, f.y) * step(f.y, 0.86);
  float h = lmHash(vec3(cell, floor(vLmPos.x * 0.01 + vLmPos.z * 0.013)));
  float lit = step(h, 0.58) * (0.55 + 0.45 * lmHash(vec3(cell.yx, 3.0)));
  lmWin = frame * (1.0 - step(0.9, abs(n.y)));
  lmWinCol = mix(vec3(1.0, 0.78, 0.5), vec3(0.85, 0.92, 1.0), step(0.8, h)) * lit * lmWin;
  diffuseColor.rgb *= 1.0 - 0.25 * lmWin * vLmEmit.a;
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
totalEmissiveRadiance += vLmEmit.rgb * uLmNight;
totalEmissiveRadiance += lmWinCol * vLmEmit.a * uLmNight * 1.6;`,
      );
  };
  mat.customProgramCacheKey = () => `lm-material-v2-${name}`;
  return mat;
}

/**
 * Light sprites: THREE.Points material. Attributes:
 *   position, color (linear rgb × intensity), aLight (size m, period s, phase 0..1, mode)
 *   mode: 0 steady (night only, dayVis 0) · 1 obstruction blink (also by day, dimmer)
 *         2 steady obstruction (day+night) · 3 slow strobe white (day) / red (night) · 4 shimmer (Bay Lights)
 * Sizes are in metres, converted to pixels and CLAMPED (never a big blob up close; never < ~1.6 px).
 * Fog: env's fog chunk is evaluated twice (on black and on white) to get the per-channel
 * transmittance, so additive lights fade into fog correctly without knowing env internals.
 */
export function makeLightMaterial(THREE, { maxPx = 14, minPx = 1.6 } = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uLmNight: LM_UNIFORMS.uLmNight,
    uLmTime: LM_UNIFORMS.uLmTime,
    uPxScale: { value: 500 },
    uMaxPx: { value: maxPx },
    uMinPx: { value: minPx },
  };
  return new THREE.ShaderMaterial({
    name: 'landmark-lights',
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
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
  if (mode > 0.5 && mode < 1.5) { on = step(fract(t), 0.45); day = 0.45; }
  else if (mode > 1.5 && mode < 2.5) { day = 0.45; }
  else if (mode > 2.5 && mode < 3.5) { on = step(fract(t), 0.08); day = 0.8; }
  else if (mode > 3.5) {
    float w = sin(t * 6.2831 + position.y * 0.15) * 0.5 + 0.5;
    on = 0.25 + 0.75 * w * w;
  }
  float vis = mix(day, 1.0, uLmNight) * on;
  float dist = max(-mvPosition.z, 0.1);
  float px = aLight.x * uPxScale / dist;
  // lights smaller than the minimum size dim instead of shrinking (keeps distant lights crisp)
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
  float halo = (1.0 - r2) * 0.35;
  vec3 c = vCol * (core * 1.6 + halo);
  vec3 fog0 = vec3(0.0);
  vec3 fog1 = vec3(1.0);
  { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    #include <fog_fragment>
    fog0 = gl_FragColor.rgb; }
  { gl_FragColor = vec4(1.0);
    #include <fog_fragment>
    fog1 = gl_FragColor.rgb; }
  vec3 trans = clamp(fog1 - fog0, 0.0, 1.0);
  gl_FragColor = vec4(c * trans, 1.0);
}`,
  });
}

/**
 * Bay Lights LED strands: LineSegments material. Per-vertex attribute aS = position along the
 * bridge (m) used to animate travelling patterns; y comes from the position.
 */
export function makeLedMaterial(THREE) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uLmNight: LM_UNIFORMS.uLmNight,
    uLmTime: LM_UNIFORMS.uLmTime,
  };
  return new THREE.ShaderMaterial({
    name: 'landmark-leds',
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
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
  vVis = uLmNight;
  if (uLmNight < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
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
  // three layered travelling patterns (falling rain, sweeping waves, slow breathing), like the
  // generative sequences of the real installation
  float wave = 0.5 + 0.5 * sin(vS * 0.018 - t * 0.9);
  float rain = smoothstep(0.75, 1.0, fract(vY * 0.025 + t * 0.35 + fract(sin(floor(vS / 15.0) * 12.9898) * 43758.5) ));
  float sweep = smoothstep(0.82, 1.0, 0.5 + 0.5 * sin(vS * 0.006 + t * 0.55 - vY * 0.01));
  float b = 0.12 + 0.45 * wave * wave + 0.6 * rain + 0.7 * sweep;
  vec3 c = vec3(0.92, 0.95, 1.0) * b * vVis * 0.9;
  vec3 fog0 = vec3(0.0);
  vec3 fog1 = vec3(1.0);
  { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    #include <fog_fragment>
    fog0 = gl_FragColor.rgb; }
  { gl_FragColor = vec4(1.0);
    #include <fog_fragment>
    fog1 = gl_FragColor.rgb; }
  gl_FragColor = vec4(c * clamp(fog1 - fog0, 0.0, 1.0), 1.0);
}`,
  });
}
