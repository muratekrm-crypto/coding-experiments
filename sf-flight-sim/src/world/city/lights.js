// Night lights: street lamps along every road (point sprites, one draw call for the whole
// region; warm LED / neutral LED / sodium mix, freeway masts), and red aviation obstruction lights
// on the tallest buildings. Both fade with uNight; the lamp density follows settings.lightsDensity.

import * as THREE from 'three';

const LAMP_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aPack;
uniform float uNight;
uniform float uDensity;
uniform float uPxScale;
varying vec3 vColor;
varying float vI;
void main() {
  float fw = step(63.5, aPack);
  float p = aPack - fw * 64.0;
  float type = mod(p, 8.0);
  float rnd = floor(p / 8.0) / 8.0;
  if (rnd >= uDensity || uNight < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(-mv.z, 1.0);
  float size = fw > 0.5 ? 3.6 : type > 3.5 ? 1.6 : 2.4;
  float px = size * uPxScale / d;
  float I = 1.0;
  const float minPx = 1.7;
  // far lamps keep a visible point (linear, not area, falloff) -> a carpet of lights at 5-20 km
  if (px < minPx) { float k = px / minPx; I = max(k, 0.05); px = minPx; }
  gl_PointSize = min(px, 96.0);
  vec3 c = type < 0.5 ? vec3(1.0, 0.64, 0.33) : type < 1.5 ? vec3(0.86, 0.9, 1.0) : type < 2.5 ? vec3(1.0, 0.44, 0.11) : vec3(1.0, 0.62, 0.34);
  c *= 0.85 + 0.3 * fract(rnd * 13.7 + position.x * 0.013);
  vColor = c;
  vI = I * uNight * (type > 3.5 ? 0.55 : 1.0) * (1.0 + 0.4 * fw);
  #include <logdepthbuf_vertex>
}
`;
const LAMP_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uIntensity;
varying vec3 vColor;
varying float vI;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 14.0);
  float halo = exp(-r2 * 3.5) * 0.18;
  gl_FragColor = vec4(vColor * (core * uIntensity + halo * uIntensity * 0.4) * vI, 1.0);
  #include <logdepthbuf_fragment>
}
`;

const AVI_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aH;
uniform float uNight;
uniform float uTime;
uniform float uPxScale;
varying float vI;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(-mv.z, 1.0);
  float px = 4.0 * uPxScale / d;
  float I = 1.0;
  if (px < 2.4) { float k = px / 2.4; I = k * k; px = 2.4; }
  gl_PointSize = min(px, 64.0);
  // tall masts / towers: slow red flash (steady for mid-height markers)
  float ph = fract(uTime / 1.6 + fract(position.x * 0.0131 + position.z * 0.0071));
  float flash = aH > 0.0 ? smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.35, 0.45, ph)) : 1.0;
  vI = I * flash * max(uNight, 0.04);
  #include <logdepthbuf_vertex>
}
`;
const AVI_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying float vI;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float I = exp(-r2 * 9.0) * 30.0 + exp(-r2 * 2.5) * 1.5;
  gl_FragColor = vec4(vec3(1.0, 0.06, 0.03) * I * vI, 1.0);
  #include <logdepthbuf_fragment>
}
`;

export class CityLights {
  constructor(engine, group) {
    this.engine = engine;
    this.group = group;
    const su = engine.sharedUniforms;
    this.uPx = { value: 600 };
    this.lampMat = new THREE.ShaderMaterial({
      vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG,
      uniforms: { uNight: su.uNight, uDensity: { value: 1 }, uPxScale: this.uPx, uIntensity: { value: 3.6 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.aviMat = new THREE.ShaderMaterial({
      vertexShader: AVI_VERT, fragmentShader: AVI_FRAG,
      uniforms: { uNight: su.uNight, uTime: su.uTime, uPxScale: this.uPx },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.lamps = null;
    this.avi = null;
    this.count = 0;
  }

  setDensity(d) { this.lampMat.uniforms.uDensity.value = Math.max(0, Math.min(1, d)); }

  /** @param {Float32Array} arr x, y, z, packed per lamp */
  setLamps(arr) {
    if (this.lamps) { this.group.remove(this.lamps); this.lamps.geometry.dispose(); this.lamps = null; }
    if (!arr?.length) return;
    const g = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(arr, 4);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute('aPack', new THREE.InterleavedBufferAttribute(ib, 1, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.lamps = new THREE.Points(g, this.lampMat);
    this.lamps.frustumCulled = false;
    this.lamps.renderOrder = 10;
    this.lamps.matrixAutoUpdate = false;
    this.group.add(this.lamps);
    this.count = arr.length / 4;
  }

  /** @param {Float32Array} arr x, y, z, h (h < 0: steady mid-height marker) */
  setAviation(arr) {
    if (!arr?.length) return;
    const g = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(arr, 4);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0));
    g.setAttribute('aH', new THREE.InterleavedBufferAttribute(ib, 1, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.avi = new THREE.Points(g, this.aviMat);
    this.avi.frustumCulled = false;
    this.avi.renderOrder = 10;
    this.avi.matrixAutoUpdate = false;
    this.group.add(this.avi);
  }

  update(camera, heightPx, warm = false) {
    this.uPx.value = heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const night = this.engine.sharedUniforms.uNight.value;
    // stay visible during the loading warm-up so renderer.compile() builds the programs
    if (this.lamps) this.lamps.visible = warm || night > 0.01;
    if (this.avi) this.avi.visible = warm || night > 0.005;
  }

  dispose() {
    this.lamps?.geometry.dispose(); this.avi?.geometry.dispose();
    this.lampMat.dispose(); this.aviMat.dispose();
  }
}
