// Instanced light sprites for landmark night lighting (lamps, aviation obstruction lights,
// lighthouse, necklace lights). One draw call for all points. Brightness calibration (ARCH §5):
// street-lamp core 4-10, beacons 20-60 (bloom makes the glow). Sprites keep a minimum pixel
// size so distant lights stay visible; their intensity is scaled down (linearly) when clamped.
import * as THREE from 'three';
import { sharedUniforms } from '../../../core/env.js';
import { wireUniforms } from './wires.js';

export const LIGHT_MODE = { STEADY: 0, BLINK: 1, STROBE: 2, BEAM: 3 };

export class LightSprites {
  constructor() { this.pos = []; this.col = []; this.par = []; this.par2 = []; this.count = 0; }

  /**
   * @param {number} x,y,z world position
   * @param {object} o { color:[r,g,b] linear, intensity, size (m), minPx, mode, period (s), duty (0..1),
   *                     phase (s), day (0..1 visibility during the day) }
   */
  add(x, y, z, o = {}) {
    const c = o.color || [1, 0.6, 0.3];
    this.pos.push(x, y, z);
    this.col.push(c[0], c[1], c[2], o.intensity ?? 6);
    this.par.push(o.size ?? 0.8, o.minPx ?? 2.2, o.mode ?? 0, o.phase ?? 0);
    this.par2.push(o.period ?? 1.5, o.duty ?? 0.5, o.day ?? 0, 0);
    this.count++;
  }

  build() {
    if (!this.count) return null;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(this.col), 4));
    g.setAttribute('aPar', new THREE.InstancedBufferAttribute(new Float32Array(this.par), 4));
    g.setAttribute('aPar2', new THREE.InstancedBufferAttribute(new Float32Array(this.par2), 4));
    g.instanceCount = this.count;
    const box = new THREE.Box3();
    for (let i = 0; i < this.pos.length; i += 3) box.expandByPoint(new THREE.Vector3(this.pos[i], this.pos[i + 1], this.pos[i + 2]));
    box.expandByScalar(50);
    g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: sharedUniforms.uTime, uNight: sharedUniforms.uNight, uCamPos: sharedUniforms.uCamPos, uPixelAngle: wireUniforms.uPixelAngle },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.name = 'landmark-lights';
    mesh.renderOrder = 10;
    mesh.userData.hasDay = this.par2.some((v, i) => i % 4 === 2 && v > 0);
    return mesh;
  }
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aPos; attribute vec4 aCol; attribute vec4 aPar; attribute vec4 aPar2;
uniform float uTime; uniform float uNight; uniform float uPixelAngle; uniform vec3 uCamPos;
varying vec2 vUv; varying vec3 vColor;
void main() {
  vec4 mv = viewMatrix * vec4(aPos, 1.0);
  float dist = max(-mv.z, 0.1);
  float size = max(aPar.x, aPar.y * dist * uPixelAngle);
  float k = aPar.x / size;
  float mode = aPar.z; float t = uTime + aPar.w;
  float on = 1.0;
  if (mode > 0.5 && mode < 1.5) on = step(fract(t / aPar2.x), aPar2.y);
  else if (mode > 1.5 && mode < 2.5) { float f = fract(t / aPar2.x) * aPar2.x; on = exp(-f * 14.0) * 1.6; }
  else if (mode > 2.5) {
    float ang = t * 6.2831853 / aPar2.x;
    vec2 vd = normalize(uCamPos.xz - aPos.xz + 1e-3);
    float c = dot(vec2(cos(ang), sin(ang)), vd);
    on = 0.12 + pow(max(c, 0.0), 60.0) * 9.0 + pow(max(-c, 0.0), 60.0) * 9.0;
    size *= 1.0 + 1.5 * pow(max(abs(c), 0.0), 60.0);
  }
  float vis = mix(aPar2.z, 1.0, uNight);
  vColor = aCol.rgb * aCol.w * max(k, 0.04) * on * vis;
  vUv = position.xy;
  mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
  if (vis * on < 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv; varying vec3 vColor;
void main() {
  #include <logdepthbuf_fragment>
  float r2 = dot(vUv, vUv);
  float a = exp(-r2 * 10.0) + 0.1 * exp(-r2 * 2.2);
  if (r2 > 1.0) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}`;
