// Pooled camera-facing particles: one instanced quad mesh per blend mode (1 draw call each).
// Positions are WORLD space (the mesh sits at the origin, frustum culling off). CPU simulation is
// a tight loop over typed arrays; instance attributes are re-packed for the live particles only.
import * as THREE from 'three';
import { ADDITIVE_FOG_FRAGMENT } from './glsl.js';

// per-particle CPU record layout (Float32Array stride)
const S = 20;
const PX = 0, PY = 1, PZ = 2, VX = 3, VY = 4, VZ = 5, AGE = 6, LIFE = 7, SIZE0 = 8, SIZE1 = 9;
const R = 10, G = 11, B = 12, A = 13, DRAG = 14, BUOY = 15, ROT = 16, SPIN = 17, FADEIN = 18, HEAT = 19;

let puffTexture = null;
/** 64² soft noisy puff (alpha) shared by every pool; generated with plain JS (works in Node). */
function getPuffTexture() {
  if (puffTexture) return puffTexture;
  const N = 64;
  const data = new Uint8Array(N * N * 4);
  // value noise (3 octaves) for a cauliflower edge
  const rnd = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const a = rnd(i, j), b = rnd(i + 1, j), c = rnd(i, j + 1), d = rnd(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x + 0.5) / N * 2 - 1;
      const dy = (y + 0.5) / N * 2 - 1;
      const r = Math.sqrt(dx * dx + dy * dy);
      const n = 0.55 * noise(x / 9, y / 9) + 0.3 * noise(x / 4.5 + 7, y / 4.5 + 3) + 0.15 * noise(x / 2.2 + 1, y / 2.2 + 9);
      const edge = 1 - Math.min(Math.max((r - 0.35 - 0.35 * n) / 0.3, 0), 1);
      const a = Math.max(0, Math.min(1, edge * (0.65 + 0.35 * n)));
      const k = (y * N + x) * 4;
      const shade = 200 + 55 * n * (1 - r * 0.6);
      data[k] = shade;
      data[k + 1] = shade;
      data[k + 2] = shade;
      data[k + 3] = Math.round(a * a * (3 - 2 * a) * 255);
    }
  }
  puffTexture = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  puffTexture.colorSpace = THREE.NoColorSpace;
  puffTexture.magFilter = THREE.LinearFilter;
  puffTexture.minFilter = THREE.LinearMipmapLinearFilter;
  puffTexture.generateMipmaps = true;
  puffTexture.needsUpdate = true;
  return puffTexture;
}

const VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute vec3 iPos;
attribute vec4 iColor;
attribute vec3 iSize; // size, rotation, heat
uniform float uViewH; // drawing-buffer height (px)
varying vec2 vUv;
varying vec4 vColor;
varying float vHeat;
varying float vNear;
void main() {
  vec4 mvPosition = viewMatrix * vec4(iPos, 1.0);
  // puffs fade out as the camera gets inside them (no opaque wall filling the screen)
  vNear = smoothstep(iSize.x * 0.35, iSize.x * 1.6, length(mvPosition.xyz));
  float c = cos(iSize.y);
  float s = sin(iSize.y);
  vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  // pull the billboard toward the eye along the view ray by half its size (same apparent size and
  // position): puffs no longer slice into the ground / fuselage with hard edges
  float sz = iSize.x;
  // hot specks (sparks, embers) keep a minimum on-screen size so they don't vanish sub-pixel
  float px = sz * projectionMatrix[1][1] * uViewH * 0.5 / max(-mvPosition.z, 0.1);
  if (iSize.z > 0.25 && px < 1.8) sz *= 1.8 / max(px, 1e-3);
  float z0 = min(mvPosition.z, -0.05);
  float z1 = min(z0 + sz * 0.55, -0.25);
  float k = z1 / z0;
  mvPosition.xyz *= k;
  mvPosition.xy += q * sz * k;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
  vUv = position.xy * 0.5 + 0.5;
  vColor = iColor;
  vHeat = iSize.z;
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMap;
uniform vec3 uLight;
uniform float uAdditive;
varying vec2 vUv;
varying vec4 vColor;
varying float vHeat;
varying float vNear;
void main() {
  #include <logdepthbuf_fragment>
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vColor.a * vNear;
  if (a < 0.003) discard;
  // lit smoke: scene light tint; hot particles (fire) are emissive
  vec3 col = vColor.rgb * mix(uLight * (0.55 + 0.45 * t.r), vec3(1.0), vHeat);
  gl_FragColor = vec4(col, a);
  #ifdef ENV_FOG_ADDITIVE
    // fire / sparks: the fog dims them, never tints them (also without env)
    ${ADDITIVE_FOG_FRAGMENT}
  #else
    #include <fog_fragment>
  #endif
  gl_FragColor.rgb *= gl_FragColor.a;
  if (uAdditive > 0.5) gl_FragColor.a = 0.0;
}
`;

/**
 * A pool of particles drawn as camera-facing quads.
 * @param {object} o { max, additive, ctx }
 */
export class ParticlePool {
  constructor({ max = 1024, additive = false, ctx = null, name = 'particles' } = {}) {
    this.max = max;
    this.data = new Float32Array(max * S);
    this.count = 0;
    this.additive = additive;
    /** particle description for spawn() (doubles from the start: stores stay in place) */
    this.spec = { x: 0.5, y: 0.5, z: 0.5, vx: 0.5, vy: 0.5, vz: 0.5, life: 1.5, size0: 1.5, size1: 1.5, r: 0.5, g: 0.5, b: 0.5, a: 0.5, drag: 0.5, buoyancy: 0.5, spin: 0.5, fadeIn: 0.1, heat: 0.5 };
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    quad.setAttribute('iPos', this.aPos);
    quad.setAttribute('iColor', this.aCol);
    quad.setAttribute('iSize', this.aSize);
    quad.instanceCount = 0;
    this.geometry = quad;
    const fogU = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
    this.uniforms = {
      ...fogU,
      ...(ctx?.env?.fogUniforms ?? {}),
      uMap: { value: getPuffTexture() },
      uLight: { value: new THREE.Color(1, 1, 1) },
      uAdditive: { value: additive ? 1 : 0 },
      uViewH: { value: 1080 },
    };
    this.material = new THREE.ShaderMaterial({
      name,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      fog: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      defines: additive ? { ENV_FOG_ADDITIVE: '' } : {},
    });
    this.mesh = new THREE.Mesh(quad, this.material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 11 : 10;
    this.mesh.matrixAutoUpdate = false;
  }

  /**
   * Emits one particle. p: { x,y,z, vx,vy,vz, life, size0, size1, r,g,b,a, drag, buoyancy, spin, fadeIn, heat }
   * When the pool is full the oldest-living slot is recycled. Fine for one-off bursts; per-frame
   * emitters use `spec` + spawn() instead (18 numeric arguments get boxed on every call).
   */
  emit(x, y, z, vx, vy, vz, life, size0, size1, r, g, b, a, drag = 0.5, buoyancy = 0, spin = 0, fadeIn = 0.1, heat = 0) {
    const o = this.slot();
    const d = this.data;
    d[o + PX] = x; d[o + PY] = y; d[o + PZ] = z;
    d[o + VX] = vx; d[o + VY] = vy; d[o + VZ] = vz;
    d[o + AGE] = 0; d[o + LIFE] = Math.max(life, 0.01);
    d[o + SIZE0] = size0; d[o + SIZE1] = size1;
    d[o + R] = r; d[o + G] = g; d[o + B] = b; d[o + A] = a;
    d[o + DRAG] = drag; d[o + BUOY] = buoyancy;
    d[o + ROT] = Math.random() * 6.283; d[o + SPIN] = spin;
    d[o + FADEIN] = fadeIn; d[o + HEAT] = heat;
  }

  /**
   * Emits one particle described by `this.spec` (fill its fields, then call spawn()): the
   * allocation-free path for per-frame emitters. Fields persist between calls.
   */
  spawn() {
    const p = this.spec;
    const o = this.slot();
    const d = this.data;
    d[o + PX] = p.x; d[o + PY] = p.y; d[o + PZ] = p.z;
    d[o + VX] = p.vx; d[o + VY] = p.vy; d[o + VZ] = p.vz;
    d[o + AGE] = 0; d[o + LIFE] = Math.max(p.life, 0.01);
    d[o + SIZE0] = p.size0; d[o + SIZE1] = p.size1;
    d[o + R] = p.r; d[o + G] = p.g; d[o + B] = p.b; d[o + A] = p.a;
    d[o + DRAG] = p.drag; d[o + BUOY] = p.buoyancy;
    d[o + ROT] = Math.random() * 6.283; d[o + SPIN] = p.spin;
    d[o + FADEIN] = p.fadeIn; d[o + HEAT] = p.heat;
  }

  /** Record offset of a free slot (the particle closest to its end of life when full). */
  slot() {
    let i = this.count;
    if (i >= this.max) {
      let best = 0;
      let bestLeft = Infinity;
      const d = this.data;
      for (let k = 0; k < this.max; k += 7) {
        const left = d[k * S + LIFE] - d[k * S + AGE];
        if (left < bestLeft) {
          bestLeft = left;
          best = k;
        }
      }
      i = best;
    } else {
      this.count++;
    }
    return i * S;
  }

  clear() {
    this.count = 0;
    this.geometry.instanceCount = 0;
  }

  /** Integrates and re-packs instance data. gravity in m/s² (fire/sparks use per-particle buoyancy). */
  update(dt) {
    const d = this.data;
    let n = this.count;
    if (dt > 0) {
      for (let i = 0; i < n; i++) {
        const o = i * S;
        d[o + AGE] += dt;
        if (d[o + AGE] >= d[o + LIFE]) {
          // swap-remove
          n--;
          if (i !== n) d.copyWithin(o, n * S, n * S + S);
          i--;
          continue;
        }
        const k = Math.exp(-d[o + DRAG] * dt);
        d[o + VX] *= k;
        d[o + VZ] *= k;
        d[o + VY] = d[o + VY] * k + d[o + BUOY] * dt;
        d[o + PX] += d[o + VX] * dt;
        d[o + PY] += d[o + VY] * dt;
        d[o + PZ] += d[o + VZ] * dt;
        d[o + ROT] += d[o + SPIN] * dt;
      }
      this.count = n;
    }
    const P = this.aPos.array;
    const C = this.aCol.array;
    const Z = this.aSize.array;
    for (let i = 0; i < n; i++) {
      const o = i * S;
      const t = d[o + AGE] / d[o + LIFE];
      const fi = d[o + FADEIN];
      const fade = (fi > 0 ? Math.min(t / fi, 1) : 1) * (1 - t) * (1 - t * 0.3);
      P[i * 3] = d[o + PX];
      P[i * 3 + 1] = d[o + PY];
      P[i * 3 + 2] = d[o + PZ];
      const heat = d[o + HEAT];
      // hot particles cool down from yellow-white to deep red over their life
      const cool = heat > 0 ? Math.max(0, 1 - t * 1.6) : 1;
      C[i * 4] = d[o + R];
      C[i * 4 + 1] = d[o + G] * (heat > 0 ? 0.35 + 0.65 * cool : 1);
      C[i * 4 + 2] = d[o + B] * (heat > 0 ? 0.15 + 0.85 * cool * cool : 1);
      C[i * 4 + 3] = d[o + A] * fade;
      Z[i * 3] = d[o + SIZE0] + (d[o + SIZE1] - d[o + SIZE0]) * Math.sqrt(t);
      Z[i * 3 + 1] = d[o + ROT];
      Z[i * 3 + 2] = heat * (1 - t);
    }
    this.geometry.instanceCount = n;
    if (n > 0) {
      this.aPos.clearUpdateRanges();
      this.aCol.clearUpdateRanges();
      this.aSize.clearUpdateRanges();
      this.aPos.addUpdateRange(0, n * 3);
      this.aCol.addUpdateRange(0, n * 4);
      this.aSize.addUpdateRange(0, n * 3);
      this.aPos.needsUpdate = true;
      this.aCol.needsUpdate = true;
      this.aSize.needsUpdate = true;
    }
    this.mesh.visible = n > 0;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
