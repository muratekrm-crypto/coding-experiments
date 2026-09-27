// Shared material patch for every instanced ambient vehicle (aircraft, boats, gulls).
//
// Built-in MeshStandard/Lambert materials (so lighting, shadows, env fog and log depth all work) patched
// via onBeforeCompile to read the per-vertex part attributes from models/geomkit.js and a per-instance
// `iState` vec4:
//   aircraft: (gear 0..1, flaps 0..1, fade 0..1, rotor phase)
//   boats:    (—,         —,        fade,     boom/sail angle rad)
//   gulls:    (flap amplitude rad, flap rate rad/s, fade, flap phase)
// fade < 1 is rendered as an ordered-dither dissolve (no transparency sorting needed).
import * as THREE from 'three';

const VERT_PARS = /* glsl */ `
attribute float aPart;
attribute vec3 aPivot;
attribute float aParam;
attribute float aAccent;
attribute vec4 iState;
uniform float uTime;
uniform float uNight;
uniform float uFlap;
uniform vec3 uWindow;
varying float vFade;
varying vec3 vEmit;
varying vec2 vDisc;
mat3 ambRotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 ambRotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 ambRotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
bool ambIs(float p) { return abs(aPart - p) < 0.5; }
mat3 ambPartRot() {
  if (ambIs(2.0)) return ambRotX(iState.y * uFlap * aParam);                 // flaps (trailing edge down)
  if (ambIs(3.0)) return ambRotY(uTime * aParam + iState.w);                  // main rotor
  if (ambIs(4.0)) return ambRotY(iState.w * aParam);                          // sails / boom
  if (ambIs(7.0)) {                                                           // gull wings
    float side = position.x > aPivot.x ? 1.0 : -1.0;
    return ambRotZ(side * (iState.x * sin(uTime * iState.y + iState.w) + 0.12));
  }
  if (ambIs(8.0)) return ambRotX(uTime * aParam + iState.w * 3.0);            // tail rotor
  return mat3(1.0);
}
vec3 ambTransform(vec3 p) {
  if (ambIs(1.0)) return mix(aPivot, p, iState.x);                            // gear collapses into its well
  vec3 d = p - aPivot;
  if (ambIs(2.0)) d *= 0.12 + 0.88 * iState.y;                                // Fowler flaps slide out
  return aPivot + ambPartRot() * d;
}
`;

const FRAG_PARS = /* glsl */ `
varying float vFade;
varying vec3 vEmit;
varying vec2 vDisc;
float ambDither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`;

const FRAG_DISCARD = /* glsl */ `
{
  float ambN = ambDither();
  if (vFade < 0.999 && ambN >= vFade) discard;
  if (vDisc.x > 0.5 && ambN >= vDisc.y) discard;                               // see-through prop / rotor disc
}
`;

/**
 * Patches a built-in material for the ambient vehicle attributes. Returns the shared uniforms
 * ({uTime, uNight, uFlap, uWindow}) — update them every frame.
 * @param {THREE.Material} material MeshStandardMaterial / MeshLambertMaterial / MeshDepthMaterial
 * @param {{flapDeg?: number, windowColor?: number, uniforms?: object, depthOnly?: boolean}} [opts]
 */
export function patchVehicleMaterial(material, { flapDeg = 32, windowColor = 0xffd49a, uniforms, depthOnly = false } = {}) {
  const u = uniforms ?? {
    uTime: { value: 0 },
    uNight: { value: 0 },
    uFlap: { value: (flapDeg * Math.PI) / 180 },
    uWindow: { value: new THREE.Color(windowColor).multiplyScalar(1.6) },
  };
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    Object.assign(shader.uniforms, u);
    let vs = shader.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`);
    vs = vs.replace('#include <begin_vertex>', 'vec3 transformed = ambTransform(position);');
    if (!depthOnly) {
      vs = vs.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = ambIs(1.0) ? normal : ambPartRot() * normal;');
      vs = vs.replace(
        '#include <color_vertex>',
        /* glsl */ `
        vColor = vec4(1.0);
        #ifdef USE_COLOR
          vColor.rgb = color.rgb;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb = mix(vColor.rgb, instanceColor.rgb, aAccent);
        #endif
        vEmit = ambIs(5.0) ? uWindow * uNight : vec3(0.0);`,
      );
    }
    vs = vs.replace('#include <project_vertex>', '#include <project_vertex>\nvFade = iState.z;\nvDisc = vec2(ambIs(6.0) ? 1.0 : 0.0, aParam);');
    shader.vertexShader = vs;
    let fs = shader.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`);
    fs = fs.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_DISCARD}`);
    if (!depthOnly) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmit;');
    shader.fragmentShader = fs;
  };
  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|ambientVehicle${depthOnly ? 'Depth' : ''}`;
  material.userData.ambient = u;
  material.needsUpdate = true;
  return u;
}

/**
 * Standard material for a vehicle class + matching shadow depth material (same vertex animation).
 * @returns {{material: THREE.Material, depth: THREE.MeshDepthMaterial, uniforms: object}}
 */
export function createVehicleMaterial({ roughness = 0.5, metalness = 0.05, lambert = false, flapDeg, windowColor, envMapIntensity = 0.8 } = {}) {
  const material = lambert
    ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide, envMapIntensity });
  const uniforms = patchVehicleMaterial(material, { flapDeg, windowColor });
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); // r186 shadow maps use a DepthTexture
  patchVehicleMaterial(depth, { uniforms, depthOnly: true });
  return { material, depth, uniforms };
}
