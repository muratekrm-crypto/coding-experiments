// Point lights rendered as glowing sprites (one draw call per LightPoints object).
// Used for aviation obstruction lights, bridge/road lamps, the Bay Lights, the Alcatraz beacon and
// the distant-city glow at night. ShaderMaterial with log-depth + fog chunks (see CONTRACTS.md).
//
// Per-point attributes: position, aColor (linear RGB, may exceed 1 for HDR glow), aSize (world
// metres), aPhase (0..1 or a curve parameter), aMode:
//   0 lamp        steady, night only
//   1 obstruction red blinking (~1 Hz), dim by day, full at night
//   2 bay lights  animated LED sculpture pattern (aPhase = position along the bridge 0..1), night only
//   3 city glow   night only, fades IN beyond uNearFade (where individual buildings stop being drawn)
//   4 beacon      short white flash every 5 s (lighthouse), night + dusk
//   5 steady red  (always on, dim by day)
import * as THREE from 'three';

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec3 aColor;
attribute float aSize;
attribute float aPhase;
attribute float aMode;
uniform float uTime;
uniform float uNight;
uniform float uScale;
uniform float uMinPx;
uniform float uMaxPx;
uniform float uNearFade;
varying vec3 vColor;
varying float vI;
float lpHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 0.1);
  float I = uNight;
  float minPx = uMinPx;
  if (aMode < 0.5) {
    I = uNight;
  } else if (aMode < 1.5) {
    float ph = fract(uTime * 0.9 + aPhase);
    I = step(ph, 0.5) * mix(0.35, 1.0, uNight);
    minPx = uMinPx + 1.0;
  } else if (aMode < 2.5) {
    float s = aPhase;
    float wave = 0.5 + 0.5 * sin(s * 60.0 - uTime * 1.3 + 2.5 * sin(uTime * 0.21 + s * 9.0));
    float sparkle = step(0.93, lpHash(floor(uTime * 6.0) + position.y * 3.1 + s * 977.0));
    I = uNight * (0.15 + 0.85 * pow(wave, 3.0) + sparkle);
  } else if (aMode < 3.5) {
    I = uNight * smoothstep(uNearFade * 0.75, uNearFade, dist);
  } else if (aMode < 4.5) {
    float ph = fract(uTime / 5.0 + aPhase);
    I = smoothstep(0.0, 0.02, ph) * (1.0 - smoothstep(0.05, 0.12, ph)) * max(uNight, 0.25) * 3.0;
    minPx = uMinPx + 2.0;
  } else {
    I = mix(0.35, 1.0, uNight);
    minPx = uMinPx + 1.0;
  }
  float px = aSize * uScale / dist;
  gl_PointSize = clamp(px, minPx, uMaxPx);
  // keep the energy of sub-pixel lights roughly constant instead of letting them vanish
  vI = I * clamp(px / minPx, 0.12, 1.0);
  vColor = aColor;
  if (I <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // cull
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
varying float vI;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord - 0.5;
  float d2 = dot(c, c) * 4.0;
  if (d2 > 1.0) discard;
  float core = exp(-d2 * 5.0);
  float fogF = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  gl_FragColor = vec4(vColor * vI * core * (1.0 - fogF * 0.85), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Shared uniforms: updated once per frame by updateLightUniforms(). */
export const lightUniforms = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uScale: { value: 600 },
  uMinPx: { value: 1.6 },
  uMaxPx: { value: 48 },
  uNearFade: { value: 3000 },
};

let sharedMat = null;
export function getLightMaterial() {
  if (sharedMat) return sharedMat;
  sharedMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  // share the animated uniforms by reference
  Object.assign(sharedMat.uniforms, lightUniforms);
  return sharedMat;
}

export function updateLightUniforms(ctx, night, nearFade) {
  lightUniforms.uTime.value = ctx.time?.elapsed ?? 0;
  lightUniforms.uNight.value = night;
  const cam = ctx.camera;
  const h = ctx.renderer?.domElement?.height || window.innerHeight || 720;
  lightUniforms.uScale.value = h / (2 * Math.tan(((cam?.fov ?? 65) * Math.PI) / 360));
  if (nearFade != null) lightUniforms.uNearFade.value = nearFade;
}

/** Accumulates light points, then builds one THREE.Points. */
export class LightPoints {
  constructor() {
    this.p = [];
    this.c = [];
    this.s = [];
    this.ph = [];
    this.m = [];
  }
  get count() {
    return this.s.length;
  }
  /**
   * @param {number} x @param {number} y @param {number} z
   * @param {number[]|THREE.Color} color linear rgb (values > 1 glow harder)
   * @param {number} size world size in metres
   * @param {number} mode see header
   * @param {number} [phase]
   */
  add(x, y, z, color, size, mode = 0, phase = Math.random()) {
    this.p.push(x, y, z);
    if (Array.isArray(color)) this.c.push(color[0], color[1], color[2]);
    else this.c.push(color.r, color.g, color.b);
    this.s.push(size);
    this.ph.push(phase);
    this.m.push(mode);
  }
  build(name = 'lights') {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(this.ph, 1));
    g.setAttribute('aMode', new THREE.Float32BufferAttribute(this.m, 1));
    g.computeBoundingSphere();
    const pts = new THREE.Points(g, getLightMaterial());
    pts.name = name;
    pts.frustumCulled = true;
    pts.renderOrder = 5;
    pts.raycast = () => {};
    return pts;
  }
}

export const LIGHT_COLORS = {
  red: [3.2, 0.12, 0.06],
  sodium: [2.2, 1.05, 0.35],
  warm: [2.0, 1.35, 0.7],
  led: [1.7, 1.75, 1.8],
  white: [2.5, 2.5, 2.4],
  bay: [1.6, 1.7, 1.9],
};
