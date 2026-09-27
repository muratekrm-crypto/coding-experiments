// Airfield lights as one THREE.Points draw call per airport. Every light is a screen-space sprite whose
// size follows its physical size with distance but is clamped to a few pixels (lights stay crisp
// pinpoints far away and NEVER turn into big blobs up close). Colour, directionality (uni/bidirectional
// beams), sequenced flashers, REIL strobes, wig-wags, the rotating beacon and the per-viewer PAPI
// red/white logic are all evaluated in the vertex shader. Intensity scales with ctx.env.nightFactor
// (subtle in daylight). Fog: transmittance of the env-owned fog chunk (works with any linear fog blend).
import * as THREE from 'three';
import { PAPI_GLSL } from './papi.js';

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec4 aColor;
attribute vec4 aColor2;
attribute vec4 aDir;
attribute vec4 aParams;
uniform float uTime;
uniform float uNight;
uniform float uProjScale;   // pixels per (meter at 1 m distance)
uniform float uMinPx;
uniform float uMaxPx;
uniform float uGain;
uniform float uHalo;
varying vec3 vColor;
varying float vSharp;
${PAPI_GLSL}

float pulse(float d) { return smoothstep(0.0, 0.01, d) * (1.0 - smoothstep(0.022, 0.06, d)); }

void main() {
  vec3 transformed = position;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPosition.xyz;
  float dist = max(length(toEye), 0.01);
  vec3 e = toEye / dist;
  int type = int(aParams.x + 0.5);

  // --- beam pattern / colour by viewing direction ---
  vec3 col = aColor.rgb;
  float beam = aColor.a;
  float c = dot(e, aDir.xyz);
  float k = 1.0;
  if (aDir.w > 1.5) {            // bidirectional: back hemisphere shows colour 2
    if (c < 0.0) { col = aColor2.rgb; c = -c; }
    k = smoothstep(beam - 0.15, beam + 0.1, c);
  } else if (aDir.w > 0.5) {     // unidirectional
    k = smoothstep(beam - 0.15, beam + 0.1, c);
  }

  // --- animation ---
  float sizeMul = 1.0;
  if (type == 1) {               // sequenced flasher: sweep toward the threshold twice a second
    float q = fract(uTime * 2.0);
    float p = pulse(fract(q - aParams.y));
    k *= p;
    sizeMul = 1.0 + 0.5 * p;
  } else if (type == 2) {        // PAPI: white above the box angle, red below (per viewer)
    float elevDeg = degrees(asin(clamp(e.y, -1.0, 1.0)));
    col = mix(aColor2.rgb, aColor.rgb, papiWhiteness(elevDeg, aParams.y));
  } else if (type == 3) {        // rotating beacon, two beams 180° apart, 12 rpm
    float az = atan(e.x, e.z);
    float th = uTime * 1.2566;
    float b1 = pow(max(cos(az - th), 0.0), 90.0);
    float b2 = pow(max(cos(az - th + 3.14159), 0.0), 90.0);
    col = aColor.rgb * b1 + aColor2.rgb * b2 + aColor.rgb * 0.02;
    sizeMul = 1.0 + 1.5 * (b1 + b2);
  } else if (type == 4) {        // runway guard lights: alternate ~48 flashes/min
    float w = 0.5 + 0.5 * cos(6.2832 * (uTime * 0.8 + aParams.y));
    k *= smoothstep(0.3, 0.9, w);
  } else if (type == 5) {        // REIL: synchronised white strobes, 2 Hz
    float p = pulse(fract(uTime * 2.0 - aParams.y));
    k *= p;
    sizeMul = 1.0 + 0.5 * p;
  } else if (type == 6) {        // floodlight head: bright seen from below/around, dim from above
    k *= 0.3 + 0.7 * smoothstep(-0.3, 0.5, -e.y);
  }

  // --- intensity: day/night, distance ---
  float vis = mix(aParams.w, 1.0, uNight);
  float natural = aParams.z * uProjScale / dist * 2.6 * sizeMul;
  float px = clamp(natural, uMinPx, uMaxPx * (type == 3 || type == 1 || type == 5 ? 1.3 : 1.0));
  // far lights: shrink energy smoothly instead of popping; near: never a blob
  float energy = pow(clamp(natural / px, 0.0, 1.0), 0.45);
  energy = max(energy, 0.3);
  float near = smoothstep(1.0, 6.0, dist);
  vColor = col * k * vis * energy * near * uGain;
  vSharp = clamp(px / uMaxPx, 0.0, 1.0);

  if (dot(vColor, vec3(1.0)) < 1e-4) {
    gl_Position = vec4(0.0, 0.0, -10.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  // Pull the sprite toward the camera so the ground just in front of a light does not cut the lower
  // half of its screen-aligned sprite at grazing angles. The pull is what the sprite's core needs at
  // this viewing angle (tiny when looking down from above, so terminals and aircraft still occlude
  // the lights behind them) and never more than 60 m (hills still occlude distant lights).
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float below = asin(clamp(e.y, -1.0, 1.0));          // light's angle below the eye's horizon
  float coreRad = 0.75 * px / uProjScale;             // radius of the core + inner glare (radians)
  float pull = below > 0.0 ? dist * coreRad / (max(below, 0.002) + coreRad) : dist * 0.01;
  pull = min(0.4 + pull, 60.0);
  mvPosition.xyz *= max(1.0 - pull / dist, 0.02);
  gl_Position = projectionMatrix * mvPosition;
  // the sprite is larger than the light: the outer part carries a faint glare halo (distant lights)
  gl_PointSize = px * uHalo;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform float uHalo;
varying vec3 vColor;
varying float vSharp;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  // hot core (the light itself, 1/uHalo of the sprite) + faint glare halo that fades on large
  // (close) sprites so lights never read as blobs
  float rc2 = r2 * uHalo * uHalo;
  float core = exp(-rc2 * 2.2);
  float glare = exp(-r2 * 6.0) * (1.0 - r2) * mix(0.3, 0.04, vSharp);
  vec3 col = vColor * (core + glare);
  #include <logdepthbuf_fragment>
  vec3 T = vec3(1.0);
  #ifdef USE_FOG
  {
    gl_FragColor = vec4(1.0);
    #include <fog_fragment>
    T = gl_FragColor.rgb;
  }
  {
    vec3 c1 = T;
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    #include <fog_fragment>
    T = clamp(c1 - gl_FragColor.rgb, 0.0, 1.0);
  }
  #endif
  gl_FragColor = vec4(col * T, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * @param {object} ctx engine context (fog uniforms from ctx.env when present)
 * @param {ReturnType<import('./lightlist.js').generateLights>} data
 */
export function createLights(ctx, data, name = 'airport-lights') {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(data.color, 4));
  g.setAttribute('aColor2', new THREE.BufferAttribute(data.color2, 4));
  g.setAttribute('aDir', new THREE.BufferAttribute(data.dir, 4));
  g.setAttribute('aParams', new THREE.BufferAttribute(data.params, 4));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 50;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(ctx.env?.fogUniforms ?? {}),
    uTime: { value: 0 },
    uNight: { value: 0 },
    uProjScale: { value: 900 },
    uMinPx: { value: 1.6 },
    uMaxPx: { value: 11 },
    uGain: { value: 1 },
    uHalo: { value: 2.4 },
  };
  const material = new THREE.ShaderMaterial({
    name,
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const points = new THREE.Points(g, material);
  points.name = name;
  points.renderOrder = 20;
  points.matrixAutoUpdate = false;
  points.updateMatrix();
  return points;
}

const _size = new THREE.Vector2();

/** Per-frame uniforms shared by all light sets. */
export function updateLightUniforms(u, ctx, time) {
  const cam = ctx.camera;
  ctx.renderer.getDrawingBufferSize(_size);
  const h = _size.y || 540;
  u.uProjScale.value = h / (2 * Math.tan(((cam.fov ?? 60) * Math.PI) / 360));
  const k = Math.max(h / 1080, 0.5);
  u.uMinPx.value = 2.2 * Math.max(k, 0.75);
  u.uMaxPx.value = 11 * k + 3;
  u.uTime.value = time;
  const night = ctx.env?.nightFactor ?? 0;
  u.uNight.value = night;
  // glare halos belong to the night; in daylight lights are small and crisp
  u.uHalo.value = 1.3 + 1.1 * Math.min(Math.max(night, 0), 1);
}
