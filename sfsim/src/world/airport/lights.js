// F — airport lights: one instanced sprite field (HDR additive), directional colours, PAPI, sequenced flashers,
// beacons, guard lights. Units per docs/agents/R.md (runway 10–40, approach/PAPI/strobes 60–300).
import * as THREE from 'three';

export const COL = {
  white: [1.0, 0.92, 0.8], alsWhite: [1.0, 0.88, 0.7], strobe: [0.85, 0.92, 1.0], yellow: [1.0, 0.62, 0.12],
  red: [1.0, 0.06, 0.03], green: [0.12, 1.0, 0.42], blue: [0.12, 0.28, 1.0], amber: [1.0, 0.5, 0.05],
};
const ZERO = [0, 0, 0];
// modes: 0 steady, 1 flash sequence (y phase 0..1, z Hz), 2 PAPI (y switch angle rad), 3 pulse (y phase, z Hz),
//        4 rotating beacon (y phase rad, z rev/s), 5 on/off flash (y phase, z Hz)
export class LightSet {
  constructor() { this.data = []; this.count = 0; }
  /** p [x,y,z]; dir [x,y,z] (unit, faces observers of colA; null = omni); colA/colB rgb (already × intensity) */
  add(p, dir, colA, iA, colB = ZERO, iB = 0, { size = 0.4, mode = 0, a = 0, b = 0, day = 0.25, beam = 2 } = {}) {
    const d = dir || ZERO;
    this.data.push(p[0], p[1], p[2], d[0], d[1], d[2], colA[0] * iA, colA[1] * iA, colA[2] * iA, size,
      colB[0] * iB, colB[1] * iB, colB[2] * iB, beam, mode, a, b, day);
    this.count++;
  }
}
const STRIDE = 18;

const VS = /* glsl */ `
attribute vec3 aPos; attribute vec3 aDir; attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aAnim;
uniform float uTime, uNight, uPixelAngle, uMinPx, uGain, uFalloff, uVis;
varying vec3 vCol; varying vec2 vUv;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec3 toCam = cameraPosition - aPos; float d = max(length(toCam), 0.01); vec3 v = toCam / d;
  vec3 col = aColA.rgb; float w = 1.0;
  if (dot(aDir, aDir) > 0.5) {
    float c = dot(v, aDir);
    col = c >= 0.0 ? aColA.rgb : aColB.rgb;
    w = aColB.a > 0.0 ? mix(0.04, 1.0, pow(clamp(abs(c), 0.0, 1.0), aColB.a)) : 1.0;
  }
  int mode = int(aAnim.x + 0.5);
  if (mode == 1) { float ph = fract(uTime * aAnim.z - aAnim.y); w *= (1.0 - smoothstep(0.02, 0.06, ph)) * 3.0; }
  else if (mode == 2) { float el = asin(clamp(v.y, -1.0, 1.0)); col = mix(aColB.rgb, aColA.rgb, smoothstep(aAnim.y - 0.0008, aAnim.y + 0.0008, el)); }
  else if (mode == 3) { w *= 0.08 + 0.92 * pow(0.5 + 0.5 * sin((uTime * aAnim.z + aAnim.y) * 6.2831853), 2.0); }
  else if (mode == 4) {
    float az = atan(v.x, -v.z), beam = uTime * aAnim.z * 6.2831853 + aAnim.y;
    float dA = abs(mod(az - beam + 3.14159265, 6.2831853) - 3.14159265);
    float dB = abs(mod(az - beam, 6.2831853) - 3.14159265);
    col = dA < dB ? aColA.rgb : aColB.rgb; float dd = min(dA, dB);
    w *= exp(-dd * dd / 0.006) * 1.5 + 0.02;
  } else if (mode == 5) { w *= step(fract(uTime * aAnim.z + aAnim.y), 0.45); }
  float night = mix(aAnim.w, 1.0, uNight);
  float size = aColA.a;
  float px = d * uPixelAngle;
  float s = max(size, uMinPx * px);
  float k = size / s;
  vCol = col * (w * night * uGain * uVis * pow(k, uFalloff));
  vUv = position.xy * 2.0;
  if (max(vCol.r, max(vCol.g, vCol.b)) < 1e-4) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = aPos + v * min(0.5 * d, 0.8 + 0.004 * d);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += position.xy * s * 3.0;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const FS = /* glsl */ `
varying vec3 vCol; varying vec2 vUv;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 30.0) * 1.0, halo = exp(-r2 * 7.0) * 0.12 * (1.0 - r2);
  gl_FragColor = vec4(vCol * (core + halo), 1.0);
}`;

export function createLightField(engine, set, { name = 'lights', gain = 1, falloff = 1.3, minPx = 2.2 } = {}) {
  if (!set.count) return null;
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const arr = new Float32Array(set.data);
  const ib = new THREE.InstancedInterleavedBuffer(arr, STRIDE);
  quad.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 3, 0));
  quad.setAttribute('aDir', new THREE.InterleavedBufferAttribute(ib, 3, 3));
  quad.setAttribute('aColA', new THREE.InterleavedBufferAttribute(ib, 4, 6));
  quad.setAttribute('aColB', new THREE.InterleavedBufferAttribute(ib, 4, 10));
  quad.setAttribute('aAnim', new THREE.InterleavedBufferAttribute(ib, 4, 14));
  quad.instanceCount = set.count;
  // bounds (for frustum culling)
  const box = new THREE.Box3();
  for (let i = 0; i < arr.length; i += STRIDE) box.expandByPoint(new THREE.Vector3(arr[i], arr[i + 1], arr[i + 2]));
  quad.boundingBox = box; quad.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); quad.boundingSphere.radius += 50;
  const mat = new THREE.ShaderMaterial({
    name, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: engine.sharedUniforms.uTime, uNight: { value: 0 }, uPixelAngle: { value: 0.002 }, uMinPx: { value: minPx },
      uGain: { value: gain }, uFalloff: { value: falloff }, uVis: { value: 1 } },
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.name = name; mesh.renderOrder = 30; mesh.frustumCulled = true;
  return { mesh, material: mat, count: set.count };
}
