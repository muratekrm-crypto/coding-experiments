// Pooled camera-facing particles: ONE instanced draw call per pool (alpha-blended smoke/spray,
// or additive fire/sparks). CPU simulation over typed arrays, no per-frame allocations. Particle
// positions are stored relative to a floating anchor (the camera) so float32 stays precise far
// from the world origin.
import * as THREE from 'three';
import { fxMaterial, VERT_HEAD, VERT_TAIL, FRAG_HEAD, FRAG_LOGDEPTH } from '../build/shader.js';

let puffTexture = null;

/** 2×2 atlas of soft irregular puffs (canvas); null without a DOM (tests). */
function getPuffTexture() {
  if (puffTexture !== null) return puffTexture;
  const S = 256;
  let c = null;
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(S, S);
  else if (typeof document !== 'undefined') c = Object.assign(document.createElement('canvas'), { width: S, height: S });
  if (!c) return (puffTexture = undefined);
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * 128 + 64;
    const oy = Math.floor(v / 2) * 128 + 64;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.8) * 30;
      const r = 12 + rnd() * 22;
      const x = ox + Math.cos(a) * d;
      const y = oy + Math.sin(a) * d;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      const k = 0.16 + rnd() * 0.16;
      grad.addColorStop(0, `rgba(255,255,255,${k})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(ox - 64, oy - 64, 128, 128);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  return (puffTexture = tex);
}

const vertexShader = /* glsl */ `
${VERT_HEAD}
attribute vec3 iPos;
attribute vec4 iColor;
attribute vec4 iMisc; // x size, y rotation, z variant, w stretch
attribute vec3 iVel;
uniform float uAspect;
varying vec2 vUv;
varying vec4 vColor;
varying float vVariant;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(iPos, 1.0);
  float size = iMisc.x;
  float c = cos(iMisc.y);
  float s = sin(iMisc.y);
  vec2 corner = position.xy; // -0.5..0.5
  vec2 off = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y) * size;
  if (iMisc.w > 0.0) {
    // velocity-aligned streak (sparks): stretch along the view-space velocity
    vec3 v = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
    vec2 dir = length(v.xy) > 1e-4 ? normalize(v.xy) : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    float len = size + length(v.xy) * iMisc.w;
    off = dir * corner.x * len + nrm * corner.y * size;
  }
  mvPosition.xy += off;
  gl_Position = projectionMatrix * mvPosition;
  vUv = position.xy + 0.5;
  vColor = iColor;
  vVariant = iMisc.z;
${VERT_TAIL}
}`;

const fragmentShader = /* glsl */ `
${FRAG_HEAD}
uniform sampler2D uMap;
uniform float uHasMap;
uniform vec3 uLight;
uniform float uAdditive;
varying vec2 vUv;
varying vec4 vColor;
varying float vVariant;
void main() {
${FRAG_LOGDEPTH}
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a;
  if (uHasMap > 0.5) {
    float v = floor(vVariant + 0.5);
    vec2 cell = vec2(mod(v, 2.0), floor(v / 2.0)) * 0.5;
    a = texture2D(uMap, cell + vUv * 0.5).a;
    a *= smoothstep(1.0, 0.6, r);
  } else {
    a = smoothstep(1.0, 0.0, r);
  }
  if (uAdditive > 0.5) {
    float core = exp(-r * r * 6.0);
    vec3 col = vColor.rgb * (a + core * 0.6);
    gl_FragColor = vec4(col * vColor.a, 1.0);
  } else {
    vec3 col = vColor.rgb * uLight;
    gl_FragColor = vec4(col, a * vColor.a);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (uAdditive < 0.5) {
    #include <fog_fragment>
  }
}`;

/**
 * @param {{max:number, additive?:boolean, env?:object, name?:string}} o
 */
export class ParticlePool {
  constructor({ max = 1000, additive = false, env = null, name = 'particles' } = {}) {
    this.max = max;
    this.additive = additive;
    const n = max;
    // simulation state
    this.p = new Float64Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);
    this.size0 = new Float32Array(n);
    this.size1 = new Float32Array(n);
    this.c0 = new Float32Array(n * 4);
    this.c1 = new Float32Array(n * 4);
    this.rot = new Float32Array(n);
    this.spin = new Float32Array(n);
    this.drag = new Float32Array(n);
    this.lift = new Float32Array(n); // upward acceleration (buoyancy, negative = gravity)
    this.variant = new Float32Array(n);
    this.stretch = new Float32Array(n);
    this.fadeIn = new Float32Array(n);
    this.ground = new Float32Array(n); // collision height (-Infinity = none)
    this.alive = 0; // particles [0, alive) are live (swap-remove keeps it compact)

    // GPU buffers
    const geo = new THREE.InstancedBufferGeometry();
    const quad = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    geo.setAttribute('position', new THREE.BufferAttribute(quad, 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aMisc = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aVel = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos);
    geo.setAttribute('iColor', this.aColor);
    geo.setAttribute('iMisc', this.aMisc);
    geo.setAttribute('iVel', this.aVel);
    geo.instanceCount = 0;
    this.geometry = geo;
    const map = getPuffTexture();
    this.material = fxMaterial({
      uniforms: {
        uMap: { value: map ?? null },
        uHasMap: { value: map && !additive ? 1 : 0 },
        uLight: { value: new THREE.Color(1, 1, 1) },
        uAdditive: { value: additive ? 1 : 0 },
        uAspect: { value: 1 },
      },
      vertexShader,
      fragmentShader,
      fog: !additive,
      env,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 5 : 4;
    this.anchor = new THREE.Vector3();
    this._order = new Uint32Array(n);
    this._dist = new Float32Array(n);
  }

  clear() {
    this.alive = 0;
    this.geometry.instanceCount = 0;
  }

  /**
   * Spawns one particle. o: { p:[x,y,z] | Vector3, v, life, size0, size1, c0:[r,g,b,a], c1, rot, spin,
   * drag, lift, variant, stretch, fadeIn, ground }
   */
  spawn(o) {
    if (this.alive >= this.max) return -1;
    const i = this.alive++;
    const p = o.p;
    this.p[i * 3] = p.x ?? p[0];
    this.p[i * 3 + 1] = p.y ?? p[1];
    this.p[i * 3 + 2] = p.z ?? p[2];
    const v = o.v ?? ZERO;
    this.v[i * 3] = v.x ?? v[0];
    this.v[i * 3 + 1] = v.y ?? v[1];
    this.v[i * 3 + 2] = v.z ?? v[2];
    this.age[i] = 0;
    this.life[i] = o.life ?? 1;
    this.size0[i] = o.size0 ?? 1;
    this.size1[i] = o.size1 ?? this.size0[i];
    const c0 = o.c0 ?? WHITE;
    const c1 = o.c1 ?? c0;
    for (let k = 0; k < 4; k++) {
      this.c0[i * 4 + k] = c0[k];
      this.c1[i * 4 + k] = c1[k];
    }
    this.rot[i] = o.rot ?? Math.random() * Math.PI * 2;
    this.spin[i] = o.spin ?? (Math.random() - 0.5) * 0.6;
    this.drag[i] = o.drag ?? 0.3;
    this.lift[i] = o.lift ?? 0;
    this.variant[i] = o.variant ?? Math.floor(Math.random() * 4);
    this.stretch[i] = o.stretch ?? 0;
    this.fadeIn[i] = o.fadeIn ?? 0.08;
    this.ground[i] = o.ground ?? -Infinity;
    return i;
  }

  _kill(i) {
    const j = --this.alive;
    if (i === j) return;
    // move particle j into slot i
    for (let k = 0; k < 3; k++) {
      this.p[i * 3 + k] = this.p[j * 3 + k];
      this.v[i * 3 + k] = this.v[j * 3 + k];
    }
    for (let k = 0; k < 4; k++) {
      this.c0[i * 4 + k] = this.c0[j * 4 + k];
      this.c1[i * 4 + k] = this.c1[j * 4 + k];
    }
    this.age[i] = this.age[j];
    this.life[i] = this.life[j];
    this.size0[i] = this.size0[j];
    this.size1[i] = this.size1[j];
    this.rot[i] = this.rot[j];
    this.spin[i] = this.spin[j];
    this.drag[i] = this.drag[j];
    this.lift[i] = this.lift[j];
    this.variant[i] = this.variant[j];
    this.stretch[i] = this.stretch[j];
    this.fadeIn[i] = this.fadeIn[j];
    this.ground[i] = this.ground[j];
  }

  /**
   * Simulates and uploads. wind: {x,y,z} m/s the particles relax towards; camera: THREE.Camera.
   */
  update(dt, wind, camera) {
    const n0 = this.alive;
    for (let i = n0 - 1; i >= 0; i--) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        this._kill(i);
        continue;
      }
      const d = this.drag[i];
      const k = 1 - Math.exp(-d * dt);
      const i3 = i * 3;
      this.v[i3] += (wind.x - this.v[i3]) * k;
      this.v[i3 + 1] += (wind.y - this.v[i3 + 1]) * k + this.lift[i] * dt;
      this.v[i3 + 2] += (wind.z - this.v[i3 + 2]) * k;
      this.p[i3] += this.v[i3] * dt;
      this.p[i3 + 1] += this.v[i3 + 1] * dt;
      this.p[i3 + 2] += this.v[i3 + 2] * dt;
      if (this.p[i3 + 1] < this.ground[i]) {
        this.p[i3 + 1] = this.ground[i];
        if (this.v[i3 + 1] < 0) this.v[i3 + 1] *= -0.25;
        this.v[i3] *= 0.6;
        this.v[i3 + 2] *= 0.6;
      }
      this.rot[i] += this.spin[i] * dt;
    }
    this._upload(camera);
  }

  _upload(camera) {
    const n = this.alive;
    this.geometry.instanceCount = n;
    if (!n) return;
    const cp = camera.position;
    this.anchor.copy(cp);
    this.mesh.position.copy(cp);
    this.mesh.updateMatrixWorld();
    const order = this._order;
    for (let i = 0; i < n; i++) order[i] = i;
    if (!this.additive && n > 1) {
      const dist = this._dist;
      for (let i = 0; i < n; i++) {
        const dx = this.p[i * 3] - cp.x;
        const dy = this.p[i * 3 + 1] - cp.y;
        const dz = this.p[i * 3 + 2] - cp.z;
        dist[i] = dx * dx + dy * dy + dz * dz;
      }
      const sub = order.subarray(0, n);
      sub.sort((a, b) => dist[b] - dist[a]); // back to front
    }
    const P = this.aPos.array;
    const C = this.aColor.array;
    const M = this.aMisc.array;
    const V = this.aVel.array;
    for (let o = 0; o < n; o++) {
      const i = order[o];
      const t = this.age[i] / this.life[i];
      P[o * 3] = this.p[i * 3] - cp.x;
      P[o * 3 + 1] = this.p[i * 3 + 1] - cp.y;
      P[o * 3 + 2] = this.p[i * 3 + 2] - cp.z;
      const fin = this.fadeIn[i] > 0 ? Math.min(1, this.age[i] / this.fadeIn[i]) : 1;
      const fout = 1 - t * t;
      for (let k = 0; k < 3; k++) C[o * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      C[o * 4 + 3] = (this.c0[i * 4 + 3] + (this.c1[i * 4 + 3] - this.c0[i * 4 + 3]) * t) * fin * fout;
      const grow = 1 - (1 - t) * (1 - t);
      M[o * 4] = this.size0[i] + (this.size1[i] - this.size0[i]) * grow;
      M[o * 4 + 1] = this.rot[i];
      M[o * 4 + 2] = this.variant[i];
      M[o * 4 + 3] = this.stretch[i];
      V[o * 3] = this.v[i * 3];
      V[o * 3 + 1] = this.v[i * 3 + 1];
      V[o * 3 + 2] = this.v[i * 3 + 2];
    }
    this.aPos.needsUpdate = true;
    this.aColor.needsUpdate = true;
    this.aMisc.needsUpdate = true;
    this.aVel.needsUpdate = true;
    this.aPos.clearUpdateRanges();
    this.aPos.addUpdateRange(0, n * 3);
    this.aColor.clearUpdateRanges();
    this.aColor.addUpdateRange(0, n * 4);
    this.aMisc.clearUpdateRanges();
    this.aMisc.addUpdateRange(0, n * 4);
    this.aVel.clearUpdateRanges();
    this.aVel.addUpdateRange(0, n * 3);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

const ZERO = [0, 0, 0];
const WHITE = [1, 1, 1, 1];
