// Shared materials for ambient life: one instanced "body" material for aircraft and boats (livery
// zones, gear retraction, rotors, dithered fades, night window glow) and one additive light-sprite
// material (nav/strobe/beacon/landing lights, boat nav lights). Built-in MeshStandardMaterial +
// onBeforeCompile so the env-owned fog and the logarithmic depth buffer work unchanged.
import * as THREE from 'three';

/** 4×4 ordered-dither threshold in [0,1) from gl_FragCoord (screen-door transparency). */
export const BAYER_GLSL = /* glsl */ `
float ambBayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  // 0 8 2 10 / 12 4 14 6 / 3 11 1 9 / 15 7 13 5
  float v = 0.0;
  if (i < 0.5) v = 0.0; else if (i < 1.5) v = 8.0; else if (i < 2.5) v = 2.0; else if (i < 3.5) v = 10.0;
  else if (i < 4.5) v = 12.0; else if (i < 5.5) v = 4.0; else if (i < 6.5) v = 14.0; else if (i < 7.5) v = 6.0;
  else if (i < 8.5) v = 3.0; else if (i < 9.5) v = 11.0; else if (i < 10.5) v = 1.0; else if (i < 11.5) v = 9.0;
  else if (i < 12.5) v = 15.0; else if (i < 13.5) v = 7.0; else if (i < 14.5) v = 13.0; else v = 5.0;
  return (v + 0.5) / 16.0;
}
`;

/**
 * Instanced body material. Per-instance attributes (InstancedBufferAttribute, itemSize 4):
 *   iLivA = (primary rgb linear, style 0..3)   iLivB = (secondary rgb linear, alpha 0..1 dithered fade)
 *   iState = (gear 0..1, rotor angle rad, heel/extra, unused)
 * Uniform `uNight` (0 day … 1 night) is shared through material.userData.uniforms.
 */
export function createBodyMaterial() {
  const uniforms = { uNight: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = uniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
attribute float aPaint;
attribute vec4 aAnim;
attribute vec4 aZone;
attribute vec4 iLivA;
attribute vec4 iLivB;
attribute vec4 iState;
varying float vPaint;
varying vec3 vLocal;
varying vec4 vZone;
varying vec4 vLivA;
varying vec4 vLivB;
vec3 ambAnimate(vec3 p, bool isNormal) {
  float mode = aAnim.x;
  if (mode > 0.5 && mode < 1.5) {
    if (!isNormal) { p.y += (1.0 - iState.x) * aAnim.y; p.x *= mix(aAnim.z, 1.0, iState.x); }
    return p;
  }
  if (mode < 1.5) return p;
  float a = iState.y;
  vec3 piv = vec3(0.0);
  if (mode > 4.5) { a = iState.z * aAnim.z; mode = 2.0; } // sail trim: yaw by iState.z × k about (y, w)
  if (mode < 2.5) { piv = vec3(aAnim.y, 0.0, aAnim.w); }
  else if (mode < 3.5) { a *= 4.7; piv = vec3(0.0, aAnim.z, aAnim.w); }
  else { a *= 1.9; piv = vec3(aAnim.y, aAnim.z, 0.0); }
  float c = cos(a), s = sin(a);
  vec3 q = isNormal ? p : p - piv;
  if (mode < 2.5) q = vec3(q.x * c + q.z * s, q.y, -q.x * s + q.z * c);
  else if (mode < 3.5) q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c);
  else q = vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z);
  return isNormal ? q : q + piv;
}`,
      )
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = ambAnimate(objectNormal, true);')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
transformed = ambAnimate(transformed, false);
vPaint = aPaint; vLocal = transformed; vZone = aZone; vLivA = iLivA; vLivB = iLivB;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNight;
varying float vPaint;
varying vec3 vLocal;
varying vec4 vZone;
varying vec4 vLivA;
varying vec4 vLivB;
${BAYER_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
float ambDither = ambBayer4(gl_FragCoord.xy);
if (vLivB.w < 0.999 && vLivB.w <= ambDither) discard;
int paint = int(vPaint + 0.5);
float style = floor(vLivA.w + 0.5);
vec3 prim = vLivA.rgb;
vec3 sec = vLivB.rgb;
vec3 col = diffuseColor.rgb;
float glass = 0.0;
float winGlow = 0.0;
float tailGlow = 0.0;
if (paint == 1) {
  col = prim;
  float u = vLocal.y * 0.55 + vLocal.z * 0.5;
  if (style < 0.5) { if (fract(u * 0.16) < 0.22) col = sec; }
  else if (style < 1.5) { if (vLocal.y - vZone.x > 4.6 * vZone.y * 0.5) col = sec; }
  else if (style > 2.5) { if (fract(u * 0.12) > 0.7) col = vec3(0.92); }
  tailGlow = 1.0;
} else if (paint == 2) {
  col = sec;
} else if (paint == 3) {
  float yr = (vLocal.y - vZone.x) / max(vZone.y, 0.01);
  vec3 body = vec3(0.88, 0.9, 0.92);
  if (style < 0.5) { if (yr < -0.55) body = vec3(0.7, 0.73, 0.76); if (yr > -0.34 && yr < -0.27) body = sec; }
  else if (style < 1.5) { if (yr < -0.18) body = prim; if (yr > -0.18 && yr < -0.1) body = sec; }
  else if (style < 2.5) { if (yr > -0.1 && yr < 0.07) body = sec; if (yr > -0.2 && yr < -0.13) body = prim; if (yr < -0.6) body = vec3(0.7, 0.73, 0.76); }
  else { if (yr > -0.3) body = prim; else body = vec3(0.86, 0.87, 0.88); if (yr > -0.38 && yr < -0.3) body = sec; }
  col = body;
  bool side = abs(vLocal.x) > 0.5 * vZone.y;
  if (side && vLocal.z > vZone.z && vLocal.z < vZone.w && yr > 0.17 && yr < 0.36) {
    if (fract(vLocal.z / 0.53) < 0.45) { col = vec3(0.05, 0.06, 0.08); winGlow = 1.0; }
  }
  if (vLocal.z > vZone.z - 3.0 && vLocal.z < vZone.z - 1.35 && yr > 0.1 && yr < 0.52) { col = vec3(0.03, 0.04, 0.06); glass = 1.0; }
} else if (paint == 4 || paint == 7) {
  glass = 1.0;
} else if (paint == 5) {
  if (ambDither < 0.8) discard;
} else if (paint == 8) {
  winGlow = 1.0;
} else if (paint == 9) {
  col = prim;
} else if (paint == 10) {
  col = sec;
} else if (paint == 12) {
  // boat hull: antifouling below the waterline, dark boot top, livery colour, optional sheer stripe
  float y = vLocal.y;
  col = prim;
  if (vZone.z > 0.0 && y > vZone.y && y < vZone.y + vZone.z) col = sec;
  if (y < vZone.x) col = vec3(0.035, 0.037, 0.04);
  if (y < -0.15) col = vec3(0.32, 0.06, 0.045);
} else if (paint == 13) {
  // containers: corrugation + box seams on the vertex colour
  float seamX = step(fract(vLocal.x / 2.44 + 0.5), 0.07);
  float seamY = step(fract(vLocal.y / 2.59), 0.06);
  float seamZ = step(fract(vLocal.z / 12.4 + 0.5), 0.025);
  float corr = 0.92 + 0.08 * step(0.5, fract(vLocal.z * 3.3 + vLocal.x * 3.3));
  col = diffuseColor.rgb * corr * (1.0 - 0.45 * max(max(seamX, seamY), seamZ));
} else if (paint == 14) {
  // superstructure facade: rows of windows (glow at night)
  float fy = fract(vLocal.y / 2.8);
  float fx = fract((vLocal.x + vLocal.z) / 1.7);
  if (fy > 0.42 && fy < 0.74 && fx > 0.28) { col = vec3(0.06, 0.08, 0.1); winGlow = step(0.35, fract(sin(floor((vLocal.x + vLocal.z) / 1.7) * 12.9898 + floor(vLocal.y / 2.8) * 78.233) * 43758.5453)); glass = 0.6; }
}
diffuseColor.rgb = col;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.08, glass);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.6, glass);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
totalEmissiveRadiance += uNight * (winGlow * vec3(1.0, 0.78, 0.48) * 1.6 + tailGlow * diffuseColor.rgb * 0.22);`,
      );
  };
  mat.customProgramCacheKey = () => 'ambient-body-v2';
  mat.userData.uniforms = uniforms;
  return mat;
}

/**
 * Fog for ADDITIVE sprites: only attenuates (never adds fog colour). Uses the env fog when its
 * chunks are installed (ENV_FOG_ADDITIVE define), else attenuates with three's stock fog factor.
 * Place right before tonemapping_fragment; needs fog_pars_fragment.
 */
export const ADDITIVE_FOG_GLSL = /* glsl */ `
#ifdef USE_FOG
  #ifdef ENV_FOG_PARS
    #include <fog_fragment>
  #else
    #ifdef FOG_EXP2
      float ambFogF = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      float ambFogF = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    gl_FragColor.rgb *= 1.0 - ambFogF;
  #endif
#endif
`;

/**
 * Additive light sprites (THREE.Points). Attributes:
 *   position (world), aColor (rgb, intensity), aDir (unit direction, power; power 0 = omni), aSize (m).
 * Sprites keep their physical size up close (no blobs) and a minimum pixel size far away.
 */
export function createLightMaterial(ctx) {
  const env = ctx?.env;
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(env?.fogUniforms ?? {}),
    uScale: { value: 400 },
    uMinPx: { value: 1.6 },
    uMaxPx: { value: 22 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aColor;
attribute vec4 aDir;
attribute float aSize;
uniform float uScale;
uniform float uMinPx;
uniform float uMaxPx;
varying vec4 vCol;
void main() {
  vec3 transformed = position;
  vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 0.05);
  float px = aSize * uScale / dist;
  float dirF = 1.0;
  if (aDir.w > 0.0) {
    vec3 toCam = normalize(cameraPosition - worldPosition.xyz);
    dirF = mix(0.035, 1.0, pow(max(dot(toCam, aDir.xyz), 0.0), aDir.w));
  }
  float size = clamp(px, uMinPx, uMaxPx);
  // energy: far lights shrink to uMinPx and dim gently instead of vanishing
  float far = clamp(px / uMinPx, 0.0, 1.0);
  float I = aColor.w * dirF * mix(0.35, 1.0, sqrt(far));
  vCol = vec4(aColor.rgb * I, px / size);
  gl_PointSize = size * 2.2;
  if (I < 0.002) gl_PointSize = 0.0;
  #include <logdepthbuf_vertex>
  {
    #include <fog_vertex>
  }
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
varying vec4 vCol;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c) * 4.84; // 2.2 sprite oversize -> core radius 1
  float core = exp(-d2 * 2.2);
  float halo = exp(-d2 * 0.45) * 0.22;
  float a = core + halo;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol.rgb * a, 1.0);
  ${ADDITIVE_FOG_GLSL}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
  });
  return mat;
}

/** Pixel scale for light sprites: viewport height / (2 tan(fov/2)) in device pixels. */
export function lightScale(ctx) {
  const cam = ctx.camera;
  const h = ctx.renderer.domElement.height || 540;
  return h / (2 * Math.tan((cam.fov * Math.PI) / 360));
}

/** Record of the last light scale written by applyLightScale (one per uniform). */
export function createScaleState() {
  const st = { ambScale: 1, v: -1.5 }; // brand: private hidden class (see boatTraffic.js createBoatEnv)
  return st;
}

/**
 * Writes lightScale(ctx) into `uniform.value` (no boxed return value on the per-frame path).
 * `st` (createScaleState) remembers the last value written: the per-frame code compares against it
 * instead of reading three.js uniform objects (shared app-wide hidden classes: see index.js).
 */
export function applyLightScale(uniform, ctx, st) {
  const cam = ctx.camera;
  const h = ctx.renderer.domElement.height || 540;
  const v = h / (2 * Math.tan((cam.fov * Math.PI) / 360));
  // write only on a visible change (> 0.3 %): `value` is a tagged field, so every store of a new
  // double is a fresh heap number — and the camera director eases the FOV a little every frame
  if (Math.abs(st.v - v) > v * 0.003) {
    st.v = v;
    uniform.value = v;
  }
}
