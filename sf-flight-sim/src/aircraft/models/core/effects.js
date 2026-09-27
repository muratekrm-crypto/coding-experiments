// Engine effects: afterburner flame (layered additive cones with shock diamonds) + nozzle glow.
import * as THREE from 'three';
import { lathe, mergeGeoms } from './geom.js';

const VS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aT;
varying float vT;
varying vec3 vN;
varying vec3 vV;
void main() {
  vT = aT;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
const FS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uAB;
uniform float uTime;
uniform float uGain;
uniform float uDiamonds;
uniform vec3 uCore;
uniform vec3 uOuter;
varying float vT;
varying vec3 vN;
varying vec3 vV;
void main() {
  #include <logdepthbuf_fragment>
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float t = clamp(vT, 0.0, 1.0);
  float d = 0.0;
  for (int i = 1; i <= 6; i++) { float c = float(i) * 0.12; d += exp(-pow((t - c) * 26.0, 2.0)) * (1.0 - float(i) * 0.14); }
  float flick = 0.86 + 0.14 * sin(uTime * 57.0 + t * 23.0) * sin(uTime * 33.0 + 1.7);
  float fall = pow(1.0 - t, 1.5) * smoothstep(0.0, 0.04, t + 0.02);
  vec3 col = mix(uCore, uOuter, smoothstep(0.05, 0.7, t));
  float I = uAB * uGain * pow(facing, 1.3) * fall * flick * (0.6 + uDiamonds * d);
  gl_FragColor = vec4(col * I, 1.0);
}`;

function cone(r0, r1, len, segs = 28) {
  const prof = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push([r0 + (r1 - r0) * Math.pow(t, 0.8) + 0.04 * Math.sin(t * Math.PI) * r0, t * len]); }
  const g = lathe(prof, { segs });
  const p = g.attributes.position, a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = p.getZ(i) / len;
  g.setAttribute('aT', new THREE.BufferAttribute(a, 1));
  return g;
}

/**
 * Afterburner for a set of nozzles. nozzles: [{x, y, z (exit), r}]. Returns {group, update(ab, power, t)}.
 */
export function makeAfterburner(nozzles) {
  const mk = (core, outer, gain, dia) => new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uAB: { value: 0 }, uTime: { value: 0 }, uGain: { value: gain }, uDiamonds: { value: dia }, uCore: { value: new THREE.Color(...core) }, uOuter: { value: new THREE.Color(...outer) } },
  });
  const layers = [
    { mat: mk([0.55, 0.7, 1.0], [1.0, 0.5, 0.18], 3.2, 2.4), geo: (n) => cone(n.r * 0.7, n.r * 0.1, 1.9) },
    { mat: mk([1.0, 0.62, 0.3], [0.9, 0.22, 0.04], 0.9, 1.0), geo: (n) => cone(n.r * 0.92, n.r * 0.3, 3.8) },
    { mat: mk([1.0, 0.78, 0.5], [1.0, 0.45, 0.15], 6, 0), geo: (n) => { const g = new THREE.CircleGeometry(n.r * 0.92, 24); g.rotateY(Math.PI); g.translate(0, 0, 0.12); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; } },
  ];
  const group = new THREE.Group(); group.name = 'afterburner';
  for (const L of layers) {
    const geo = mergeGeomsAT(nozzles.map((n) => { const g = L.geo(n); g.translate(n.x, n.y, n.z - 0.1); return g; }));
    // tiny bounds at the nozzles so Box3.setFromObject(aircraft) (camera framing) ignores the flame
    geo.boundingBox = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, nozzles[0].y, nozzles[0].z), new THREE.Vector3(0.1, 0.1, 0.1));
    const m = new THREE.Mesh(geo, L.mat); m.renderOrder = 6; m.frustumCulled = false;
    group.add(m); L.mesh = m;
  }
  const glow = layers[2];
  return {
    group,
    update(ab, power, t) {
      const on = ab > 0.01;
      layers[0].mesh.visible = layers[1].mesh.visible = on;
      layers[0].mat.uniforms.uAB.value = layers[1].mat.uniforms.uAB.value = ab;
      glow.mat.uniforms.uAB.value = Math.max(ab, 0.06 * Math.max(0, power - 0.3));
      glow.mesh.visible = glow.mat.uniforms.uAB.value > 0.002;
      for (const L of layers) L.mat.uniforms.uTime.value = t % 1000;
    },
    dispose() { for (const L of layers) { L.mesh.geometry.dispose(); L.mat.dispose(); } },
  };
}

function mergeGeomsAT(list) {
  const g = mergeGeoms(list);
  const a = [];
  for (const s of list) { const x = s.attributes.aT; for (let i = 0; i < x.count; i++) a.push(x.getX(i)); }
  g.setAttribute('aT', new THREE.Float32BufferAttribute(a, 1));
  return g;
}
