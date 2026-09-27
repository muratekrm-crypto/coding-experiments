// MSFS-class instanced airport lights — Agent F. One draw call for every point light on the
// field (edge/centerline/threshold/end/TDZ/taxiway/approach/PAPI/beacon): a billboarded quad
// whose world size grows with distance (stays visible from far final) and whose color can be
// view-angle dependent (bidirectional threshold green/red, PAPI red/white) via a per-instance
// "facing" half-space test — entirely on the GPU, no per-frame CPU work except the approach
// "rabbit" chase and the rotating beacon, which only rewrite a handful of intensities.

import * as THREE from 'three';
import { sharedUniforms } from '../../core/env.js';
import { leftOf } from './util.js';

const VERT = /* glsl */ `
attribute vec3 aColorA;
attribute vec3 aColorB;
attribute vec3 aFacing;
attribute float aIntensity;
attribute float aDayFloor;
attribute float aGrow;
uniform vec3 uCamPos;
varying vec3 vColorA;
varying vec3 vColorB;
varying vec3 vFacing;
varying vec3 vCenter;
varying float vIntensity;
varying float vDayFloor;
varying float vDist;
varying vec2 vLocal;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vColorA = aColorA; vColorB = aColorB; vFacing = aFacing;
  vIntensity = aIntensity; vDayFloor = aDayFloor;
  vLocal = position.xy;
  vec3 center = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vCenter = center;
  float baseScale = length(vec3(instanceMatrix[0][0], instanceMatrix[1][0], instanceMatrix[2][0]));
  float dist = distance(uCamPos, center);
  vDist = dist;
  float size = baseScale + dist * aGrow;
  vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
  vec3 worldPos = center + (right * position.x + up * position.y) * size;
  vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
uniform vec3 uCamPos;
uniform float uNight;
uniform float uVisibility;
varying vec3 vColorA;
varying vec3 vColorB;
varying vec3 vFacing;
varying vec3 vCenter;
varying float vIntensity;
varying float vDayFloor;
varying float vDist;
varying vec2 vLocal;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vLocal) * 2.0;
  if (r > 1.4) discard;
  float falloff = exp(-r * r * 2.4);
  vec3 col = vColorA;
  if (dot(vFacing, vFacing) > 0.01) {
    vec3 viewDir = normalize(uCamPos - vCenter);
    col = (dot(viewDir, vFacing) > 0.0) ? vColorA : vColorB;
  }
  // Daytime: fixtures read as tiny, barely-lit lenses, only close up, unless low visibility
  // (fog / marine layer) makes them operationally relevant — then they fade toward full night look.
  float fogBoost = smoothstep(8000.0, 1500.0, uVisibility);
  float effNight = max(uNight, fogBoost);
  float dayVis = smoothstep(300.0, 60.0, vDist);
  float dayFactor = mix(vDayFloor * dayVis, 1.0, effNight);
  vec3 emissive = col * (vIntensity * dayFactor * falloff);
  gl_FragColor = vec4(emissive, 1.0);
}
`;

export function createLightBuilder() {
  const defs = [];
  /** pos: {x,y,z}. opts: size, colorA[3], colorB[3], facing[3], intensity, dayFloor, grow. */
  function add(pos, opts = {}) {
    defs.push({
      x: pos.x, y: pos.y, z: pos.z,
      size: opts.size ?? 0.35,
      colorA: opts.colorA || [1, 1, 1],
      colorB: opts.colorB || opts.colorA || [1, 1, 1],
      facing: opts.facing || [0, 0, 0],
      intensity: opts.intensity ?? 8,
      dayFloor: opts.dayFloor ?? 0.035,
      grow: opts.grow ?? 0.0006,
    });
    return defs.length - 1;
  }
  function build() {
    const n = Math.max(1, defs.length);
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCamPos: sharedUniforms.uCamPos, uNight: sharedUniforms.uNight, uVisibility: { value: 60000 } },
      vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.name = 'airport-lights';
    mesh.frustumCulled = false;
    mesh.count = defs.length;
    const aColorA = new Float32Array(n * 3), aColorB = new Float32Array(n * 3), aFacing = new Float32Array(n * 3);
    const aIntensity = new Float32Array(n), aDayFloor = new Float32Array(n), aGrow = new Float32Array(n);
    const base = new Float32Array(n);
    const m = new THREE.Matrix4(); const s = new THREE.Vector3(); const q = new THREE.Quaternion();
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      s.set(d.size, d.size, d.size);
      m.compose(new THREE.Vector3(d.x, d.y, d.z), q, s);
      mesh.setMatrixAt(i, m);
      aColorA.set(d.colorA, i * 3); aColorB.set(d.colorB, i * 3); aFacing.set(d.facing, i * 3);
      aIntensity[i] = d.intensity; aDayFloor[i] = d.dayFloor; aGrow[i] = d.grow; base[i] = d.intensity;
    }
    mesh.instanceMatrix.needsUpdate = true;
    const g = mesh.geometry;
    g.setAttribute('aColorA', new THREE.InstancedBufferAttribute(aColorA, 3));
    g.setAttribute('aColorB', new THREE.InstancedBufferAttribute(aColorB, 3));
    g.setAttribute('aFacing', new THREE.InstancedBufferAttribute(aFacing, 3));
    const intAttr = new THREE.InstancedBufferAttribute(aIntensity, 1);
    intAttr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aIntensity', intAttr);
    g.setAttribute('aDayFloor', new THREE.InstancedBufferAttribute(aDayFloor, 1));
    g.setAttribute('aGrow', new THREE.InstancedBufferAttribute(aGrow, 1));
    return { mesh, intAttr, intensity: aIntensity, base, uVisibility: mat.uniforms.uVisibility };
  }
  return { add, build };
}

const WHITE = [1, 1, 1], YELLOW = [1, 0.8, 0.15], GREEN = [0.15, 1, 0.35], RED = [1, 0.1, 0.08], BLUE = [0.25, 0.55, 1.0];
const PAPI_DEG = [3.5, 3.1667, 2.8333, 2.5];

/**
 * Populates `lb` (a createLightBuilder() instance) with every field light: edge, centerline,
 * threshold/end (bidirectional green/red), TDZ, PAPI (4 boxes/end, correct for a 3 deg glidepath),
 * ALSF-2 approach lighting with sequenced ("rabbit") flashers on 28L/28R, and taxiway edge/centerline.
 * Returns { flashers: [{idx, stationT}] } for the per-frame rabbit chase animation.
 */
export function buildAirfieldLights(lb, runways, twSegs) {
  const flashers = [];
  for (const rw of runways) {
    const half = rw.width / 2;
    const l = leftOf(rw.dir.x, rw.dir.z);
    for (const sign of [-1, 1]) {
      for (let s = 0; s <= rw.length; s += 60) {
        const cx = rw.A.x + rw.dir.x * s + l.x * sign * half, cz = rw.A.z + rw.dir.z * s + l.z * sign * half;
        const yellow = Math.min(s, rw.length - s) < 610;
        lb.add({ x: cx, y: rw.elev + 0.3, z: cz }, { size: 0.36, colorA: yellow ? YELLOW : WHITE, intensity: 13, dayFloor: 0.035, grow: 0.0008 });
      }
    }
    let i = 0;
    for (let s = 15; s < rw.length; s += 30, i++) {
      const cx = rw.A.x + rw.dir.x * s, cz = rw.A.z + rw.dir.z * s;
      const dMin = Math.min(s, rw.length - s);
      const colorA = dMin < 305 ? RED : dMin < 914 ? (i % 2 === 0 ? RED : WHITE) : WHITE;
      lb.add({ x: cx, y: rw.elev + 0.3, z: cz }, { size: 0.3, colorA, intensity: 13, dayFloor: 0.035, grow: 0.0007 });
    }
    for (const end of rw.ends) {
      const el = leftOf(end.dir.x, end.dir.z);
      const n = 9;
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * (rw.width / (n - 1));
        const cx = end.thresholdPos.x + el.x * off, cz = end.thresholdPos.z + el.z * off;
        lb.add({ x: cx, y: end.thresholdPos.y + 0.3, z: cz }, {
          size: 0.42, colorA: GREEN, colorB: RED, facing: [-end.dir.x, 0, -end.dir.z], intensity: 17, dayFloor: 0.06, grow: 0.001,
        });
      }
      const halfLen = rw.length / 2 - 60;
      for (let s = 30.5; s < Math.min(914, halfLen); s += 30.5) {
        const cx = end.thresholdPos.x + end.dir.x * s, cz = end.thresholdPos.z + end.dir.z * s;
        for (const side of [-1, 1]) {
          const ox = el.x * side * 9, oz = el.z * side * 9;
          lb.add({ x: cx + ox, y: end.thresholdPos.y + 0.25, z: cz + oz }, { size: 0.28, colorA: WHITE, intensity: 10, dayFloor: 0.035, grow: 0.0006 });
        }
      }
      for (let k = 0; k < 4; k++) {
        const off = half + 16 + k * 3.2;
        const cx = end.thresholdPos.x + end.dir.x * 300 + el.x * off, cz = end.thresholdPos.z + end.dir.z * 300 + el.z * off;
        const th = (PAPI_DEG[k] * Math.PI) / 180;
        const facing = [end.dir.x * Math.sin(th), Math.cos(th), end.dir.z * Math.sin(th)];
        lb.add({ x: cx, y: end.thresholdPos.y + 0.9, z: cz }, { size: 0.5, colorA: WHITE, colorB: RED, facing, intensity: 19, dayFloor: 0.10, grow: 0.0012 });
      }
      if (end.ident === '28L' || end.ident === '28R') {
        const nStations = Math.round(900 / 30.5);
        for (let st = 1; st <= nStations; st++) {
          const s = st * 30.5;
          const cx = end.thresholdPos.x - end.dir.x * s, cz = end.thresholdPos.z - end.dir.z * s;
          const wide = Math.abs(s - 305) < 3;
          const spread = wide ? 9 : 3.2, count = wide ? 9 : 3;
          for (let k = 0; k < count; k++) {
            const off = (k - (count - 1) / 2) * (spread / (((count - 1) / 2) || 1));
            lb.add({ x: cx + el.x * off, y: end.thresholdPos.y + 0.4, z: cz + el.z * off }, { size: 0.4, colorA: WHITE, intensity: 16, dayFloor: 0.08, grow: 0.0009 });
          }
          const idx = lb.add({ x: cx, y: end.thresholdPos.y + 0.6, z: cz }, { size: 0.55, colorA: WHITE, intensity: 10, dayFloor: 0.08, grow: 0.0014 });
          flashers.push({ idx, stationT: s / 900 });
        }
      }
    }
  }
  // Sparser + dimmer than runway lights on purpose: at night the runways must read as the
  // brightest, clearest feature, with the taxiway grid as quiet background texture (real airports
  // look this way — dense taxiway lighting would otherwise turn the whole field into "confetti").
  for (const s of twSegs) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz); if (L < 1) continue;
    const fx = dx / L, fz = dz / L; const l = leftOf(fx, fz);
    const n = Math.max(1, Math.round(L / 55));
    for (let k = 0; k <= n; k++) {
      const t = (k / n) * L; const cx = s.ax + fx * t, cz = s.az + fz * t;
      lb.add({ x: cx, y: s.y + 0.25, z: cz }, { size: 0.18, colorA: GREEN, intensity: 4, dayFloor: 0.03, grow: 0.00035 });
      for (const side of [-1, 1]) {
        const ox = l.x * side * (s.width / 2 - 0.2), oz = l.z * side * (s.width / 2 - 0.2);
        lb.add({ x: cx + ox, y: s.y + 0.25, z: cz + oz }, { size: 0.18, colorA: BLUE, intensity: 4, dayFloor: 0.03, grow: 0.00035 });
      }
    }
  }
  return { flashers };
}
