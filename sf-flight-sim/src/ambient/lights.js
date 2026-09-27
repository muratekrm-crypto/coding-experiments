// Point-light sprites for every ambient vehicle (nav lights, strobes, beacons, landing lights, boat lights)
// in ONE draw call. CPU-filled each frame (a few hundred points).
//
// Sizing: a light has a physical size (m). Projected size = size·scale/dist, clamped to [minPx, maxPx]:
// up close it never balloons into a blob; far away it stays a crisp ≥ minPx dot whose brightness fades
// gently with distance (and with the env's fog via the transmittance trick below). Directional lights
// (landing lights, sectored nav lights) fade outside their cone.
import * as THREE from 'three';
import { DEPTH_BIAS_GLSL } from '../core/depth.js';
import { markRange } from './fleet.js';

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aColor;   // rgb * intensity, w = physical size (m)
attribute vec4 aDir;     // xyz = world direction, w = cos(cone half-angle); w < -1.5 → omni
uniform float uScale;    // pixels per (meter / meter) at distance 1
uniform float uMinPx;
uniform float uMaxPx;
varying vec3 vColor;
varying float vSoft;
void main() {
  vec3 transformed = position;
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 0.05);
  float px = aColor.w * uScale / dist;
  // bright lights (landing lights, strobes) keep a bigger minimum glow so they read at distance
  float peak = max(aColor.r, max(aColor.g, aColor.b));
  float minPx = uMinPx * clamp(1.0 + 0.5 * log2(1.0 + peak), 1.0, 3.6);
  float size = clamp(px, minPx, uMaxPx);
  // sub-minimum lights: keep them visible but let them dim slowly with distance
  float dim = px < minPx ? pow(max(px / minPx, 1e-4), 0.28) : 1.0;
  float dirF = 1.0;
  if (aDir.w > -1.5) {
    vec3 toCam = normalize(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz);
    float d = dot(toCam, aDir.xyz);
    dirF = smoothstep(aDir.w - 0.22, aDir.w + 0.08, d);
    dirF = 0.04 + 0.96 * dirF;
  }
  vColor = aColor.rgb * dim * dirF;
  vSoft = px > uMaxPx ? uMaxPx / px : 1.0;
  gl_PointSize = size;
  if (dot(vColor, vec3(1.0)) < 0.004) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uDepthBias;
varying vec3 vColor;
varying float vSoft;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 9.0);
  float halo = (1.0 - r2) * (1.0 - r2) * 0.22;
  float a = core + halo * vSoft;
  #include <logdepthbuf_fragment>
  ${DEPTH_BIAS_GLSL}
  // env fog, applied as transmittance (additive sprites must fade to nothing, not to the fog colour)
  vec3 T = vec3(1.0);
  #ifdef USE_FOG
  {
    gl_FragColor = vec4(1.0);
    #include <fog_fragment>
    T = gl_FragColor.rgb;
  }
  {
    gl_FragColor = vec4(0.0);
    #include <fog_fragment>
    T -= gl_FragColor.rgb;
  }
  #endif
  gl_FragColor = vec4(vColor * a * clamp(T, 0.0, 1.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Creates the sprite pool.
 * @param {{capacity?: number, fogUniforms?: object}} [opts]
 */
export function createLightSprites({ capacity = 1024, fogUniforms = null } = {}) {
  const pos = new Float32Array(capacity * 3);
  const col = new Float32Array(capacity * 4);
  const dir = new Float32Array(capacity * 4);
  const geometry = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aDir = new THREE.BufferAttribute(dir, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', aPos);
  geometry.setAttribute('aColor', aCol);
  geometry.setAttribute('aDir', aDir);
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...(fogUniforms ?? {}),
      uScale: { value: 600 },
      uMinPx: { value: 2.0 },
      uMaxPx: { value: 48.0 },
      uDepthBias: { value: 0.0025 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'ambient-lights';
  points.frustumCulled = false;
  points.renderOrder = 10;

  let n = 0;
  const api = {
    points,
    material,
    get count() {
      return n;
    },
    begin() {
      n = 0;
    },
    /** Adds a light: world position, linear colour × intensity, size (m), world dir + cone cos (or null). */
    add(x, y, z, r, g, b, size, dx = 0, dy = 0, dz = 0, cosCone = -2) {
      if (n >= capacity) return;
      const i3 = n * 3;
      const i4 = n * 4;
      pos[i3] = x;
      pos[i3 + 1] = y;
      pos[i3 + 2] = z;
      col[i4] = r;
      col[i4 + 1] = g;
      col[i4 + 2] = b;
      col[i4 + 3] = size;
      dir[i4] = dx;
      dir[i4 + 1] = dy;
      dir[i4 + 2] = dz;
      dir[i4 + 3] = cosCone;
      n++;
    },
    end() {
      geometry.setDrawRange(0, n);
      if (n > 0) {
        markRange(aPos, n * 3);
        markRange(aCol, n * 4);
        markRange(aDir, n * 4);
      }
      points.visible = n > 0;
    },
    /** Pixel scale from the viewport: drawing-buffer height / (2·tan(fov/2)). */
    setViewport(heightPx, fovDeg) {
      material.uniforms.uScale.value = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
    },
  };
  return api;
}
