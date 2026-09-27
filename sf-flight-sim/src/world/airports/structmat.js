// Material for the merged airport structures: MeshStandardMaterial (vertex colours) + facade shader.
// aMat = (roughness, metalness, night-glow strength, facade type); aFacade = (along-wall m, height m).
// Curtain walls get mullions/transoms and warm interior light at night, the tower cab a dim green
// glow, jet-bridge windows a lit band.
import * as THREE from 'three';
import { COVERAGE_GLSL, NOISE_GLSL } from './glsl.js';

const PARS_V = /* glsl */ `
attribute vec4 aMat;
attribute vec2 aFacade;
varying vec4 vMat;
varying vec2 vFac;
`;
const MAIN_V = /* glsl */ `
vMat = aMat;
vFac = aFacade;
`;
const PARS_F = /* glsl */ `
uniform float uNight;
varying vec4 vMat;
varying vec2 vFac;
${COVERAGE_GLSL}
${NOISE_GLSL}
`;
const MAP_F = /* glsl */ `
vec3 sGlow = vec3(0.0);
float sRough = vMat.x;
float sMetal = vMat.y;
{
  float ftype = vMat.w;
  vec2 f = vFac;
  vec2 fw = max(fwidth(f), vec2(1e-3));
  if (ftype > 0.5 && ftype < 1.5) {
    // curtain wall: 1.8 m mullions, 4.5 m floors
    float mull = max(periodicCov(f.x + 0.06, 1.8, 0.12, fw.x), periodicCov(f.y + 0.2, 4.5, 0.4, fw.y));
    vec2 cell = floor(vec2(f.x / 1.8, f.y / 4.5));
    float h = hash12(cell);
    vec3 glass = diffuseColor.rgb * (0.34 + 0.16 * h);
    diffuseColor.rgb = mix(glass, vec3(0.5, 0.52, 0.53), mull);
    // evenly lit concourses with gentle pane-to-pane variation, a few dark bays
    float bay = hash12(floor(vec2(f.x / 14.4, f.y / 4.5)) + 1.3);
    float lit = (0.55 + 0.45 * hash12(cell + 3.3)) * (bay < 0.12 ? 0.15 : 1.0);
    sGlow = vec3(1.0, 0.82, 0.58) * lit * (1.0 - mull) * vMat.z * 0.32;
    sRough = mix(vMat.x, 0.55, mull);
    sMetal = mix(vMat.y, 0.3, mull);
  } else if (ftype > 1.5 && ftype < 2.5) {
    // jet bridge: window band along the tunnel
    float band = boxCov(f.x, 0.9, 1.9, fw.x) * periodicCov(f.y, 1.6, 1.1, fw.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.05, 0.055), band);
    sGlow = vec3(1.0, 0.88, 0.68) * band * vMat.z * 0.5;
    sRough = mix(vMat.x, 0.15, band);
  } else if (ftype > 2.5 && ftype < 3.5) {
    // tower cab glazing: sloped panes, slim mullions
    float mull = periodicCov(f.x + 0.05, 2.3, 0.1, fw.x);
    diffuseColor.rgb = mix(diffuseColor.rgb * 0.28, vec3(0.3), mull);
    sGlow = vec3(0.35, 0.6, 0.5) * (1.0 - mull) * 0.5 * vMat.z;
  } else if (ftype > 3.5) {
    // roofs: weathering
    float n = fbm3(vFac * 0.15 + 3.0);
    diffuseColor.rgb *= 0.85 + 0.25 * n;
  }
}
`;

/** Shared structure material (one per system; uNight updated per frame). */
export function createStructureMaterial() {
  const uniforms = { uNight: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  material.name = 'airport-structures';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS_V}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MAIN_V}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS_F}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${MAP_F}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = sRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = sMetal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += sGlow * uNight * 1.3;
        #ifndef USE_ENVMAP
        // no environment map (sandbox / env not ready): fake sky reflection on glass
        if (sMetal > 0.5 || (vMat.w > 0.5 && vMat.w < 1.5 && sRough < 0.3)) {
          vec3 toEye = normalize(vViewPosition);
          vec3 rv = inverseTransformDirection(reflect(-toEye, normal), viewMatrix);
          float fres = 0.25 + 0.75 * pow(1.0 - max(dot(normal, toEye), 0.0), 3.0);
          vec3 sky = mix(vec3(0.16, 0.17, 0.18), vec3(0.42, 0.55, 0.7), smoothstep(-0.15, 0.4, rv.y));
          totalEmissiveRadiance += sky * fres * (1.0 - uNight) * 0.55;
        }
        #endif`);
  };
  material.customProgramCacheKey = () => 'airport-structures-v1';
  material.userData.uniforms = uniforms;
  return material;
}
