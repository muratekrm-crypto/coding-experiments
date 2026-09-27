// Afterburner flames: additive nested cones behind each nozzle with animated shock diamonds.
// All flames are ONE merged mesh (1 draw call); length/intensity are uniforms.
import * as THREE from 'three';
import { fxMaterial, VERT_HEAD, VERT_TAIL, FRAG_HEAD, FRAG_LOGDEPTH } from '../build/shader.js';

const vertexShader = /* glsl */ `
${VERT_HEAD}
attribute vec2 aFlame; // x = along (0 nozzle … 1 tip), y = shell (1 outer, .5 core)
attribute vec3 aAxis;
attribute float aAlong;
uniform float uLength;
varying vec2 vF;
varying vec3 vViewN;
varying vec3 vViewP;
void main() {
  vF = aFlame;
  vec3 p = position + aAxis * aAlong * (uLength - 1.0);
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vViewP = mvPosition.xyz;
  vViewN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
${VERT_TAIL}
}`;

const fragmentShader = /* glsl */ `
${FRAG_HEAD}
uniform float uIntensity;
uniform float uTime;
uniform float uDry;
varying vec2 vF;
varying vec3 vViewN;
varying vec3 vViewP;
void main() {
${FRAG_LOGDEPTH}
  float x = vF.x;
  float facing = abs(dot(normalize(vViewN), normalize(-vViewP)));
  float edge = smoothstep(0.0, 0.6, facing);
  // shock diamonds: bright bands near the nozzle fading downstream
  float diamonds = pow(0.5 + 0.5 * cos(x * 36.0), 8.0) * exp(-x * 3.0);
  float core = exp(-x * (vF.y > 0.75 ? 3.2 : 2.0));
  float flicker = 0.86 + 0.14 * sin(uTime * 53.0 + x * 20.0) * sin(uTime * 31.0 + vF.y * 7.0);
  vec3 hot = vec3(1.0, 0.85, 0.6);
  vec3 blue = vec3(0.35, 0.45, 1.0);
  vec3 orange = vec3(1.0, 0.36, 0.06);
  vec3 col = mix(vF.y > 0.75 ? orange : blue, orange, smoothstep(0.05, 0.6, x));
  col = mix(col, hot, clamp(diamonds, 0.0, 1.0) * 0.85);
  float a = (core * 0.7 + diamonds * 1.8) * edge * flicker * (1.0 - smoothstep(0.7, 1.0, x));
  float I = uIntensity + uDry * exp(-x * 10.0) * 0.4;
  gl_FragColor = vec4(col * a * I, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * @param {Array<{center:number[], axis:number[], radius:number, length:number}>} nozzles  model frame
 */
export function createAfterburner(nozzles, env = null) {
  const pos = [];
  const nrm = [];
  const fl = [];
  const ax = [];
  const al = [];
  const idx = [];
  const segs = 20;
  const rings = 18;
  for (const n of nozzles) {
    const A = new THREE.Vector3(...n.axis).normalize();
    const E1 = new THREE.Vector3(0, 1, 0).addScaledVector(A, -A.y).normalize();
    const E2 = new THREE.Vector3().crossVectors(A, E1);
    const C = new THREE.Vector3(...n.center);
    for (const shell of [1, 0.5]) {
      const base = pos.length / 3;
      for (let i = 0; i <= rings; i++) {
        const u = i / rings;
        const r = n.radius * shell * (1 - 0.75 * u) * (1 + 0.1 * Math.sin(u * Math.PI));
        const along = u * n.length * (shell < 1 ? 0.8 : 1);
        for (let j = 0; j <= segs; j++) {
          const a = (j / segs) * Math.PI * 2;
          const p = C.clone().addScaledVector(A, along).addScaledVector(E1, Math.cos(a) * r).addScaledVector(E2, Math.sin(a) * r);
          const nn = E1.clone().multiplyScalar(Math.cos(a)).addScaledVector(E2, Math.sin(a));
          pos.push(p.x, p.y, p.z);
          nrm.push(nn.x, nn.y, nn.z);
          fl.push(u, shell);
          ax.push(A.x, A.y, A.z);
          al.push(along);
        }
      }
      for (let i = 0; i < rings; i++) {
        for (let j = 0; j < segs; j++) {
          const a = base + i * (segs + 1) + j;
          idx.push(a, a + segs + 1, a + 1, a + 1, a + segs + 1, a + segs + 2);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aFlame', new THREE.Float32BufferAttribute(fl, 2));
  g.setAttribute('aAxis', new THREE.Float32BufferAttribute(ax, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(al, 1));
  g.setIndex(idx);
  const mat = fxMaterial({
    uniforms: { uLength: { value: 1 }, uIntensity: { value: 0 }, uTime: { value: 0 }, uDry: { value: 0 } },
    vertexShader,
    fragmentShader,
    env,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'afterburner';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  let t = 0;
  return {
    mesh,
    material: mat,
    /** ab 0..1 afterburner, rpm 0..1 (dry heat shimmer at high power), dt seconds */
    update(ab, rpm, dt) {
      t += dt;
      const u = mat.uniforms;
      u.uTime.value = t;
      u.uIntensity.value = ab > 0.01 ? 0.3 + 0.75 * ab : 0;
      u.uLength.value = 0.3 + 0.7 * ab + 0.04 * Math.sin(t * 43);
      u.uDry.value = rpm > 0.55 ? (rpm - 0.55) * 1.2 : 0;
      mesh.visible = u.uIntensity.value > 0 || u.uDry.value > 0.01;
    },
    dispose() {
      g.dispose();
      mat.dispose();
    },
  };
}
