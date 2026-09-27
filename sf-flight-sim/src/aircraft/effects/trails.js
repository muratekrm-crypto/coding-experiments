// Camera-facing ribbon trails (wingtip vortices, contrails): all trails share ONE dynamic mesh.
// Points are world positions stored in Float64 and re-based on the camera each frame.
import * as THREE from 'three';
import { fxMaterial, VERT_HEAD, VERT_TAIL, FRAG_HEAD, FRAG_LOGDEPTH, FRAG_TAIL } from '../build/shader.js';

const vertexShader = /* glsl */ `
${VERT_HEAD}
attribute vec4 aData; // x alpha, y side (-1..1), z along (age 0..1), w seed
varying vec4 vData;
void main() {
  vData = aData;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
${VERT_TAIL}
}`;

const fragmentShader = /* glsl */ `
${FRAG_HEAD}
uniform vec3 uLight;
varying vec4 vData;
void main() {
${FRAG_LOGDEPTH}
  float edge = 1.0 - vData.y * vData.y;
  float wisp = 0.72 + 0.28 * sin(vData.z * 60.0 + vData.w + vData.y * 3.0) * sin(vData.z * 23.0 + vData.w * 1.7);
  float a = vData.x * edge * edge * wisp;
  gl_FragColor = vec4(uLight, a);
${FRAG_TAIL}
}`;

export class TrailSystem {
  constructor({ maxPoints = 2400, env = null } = {}) {
    this.maxPoints = maxPoints;
    this.trails = [];
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(maxPoints * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aData = new THREE.BufferAttribute(new Float32Array(maxPoints * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aData', this.aData);
    this.index = new THREE.BufferAttribute(new Uint32Array(maxPoints * 6), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setIndex(this.index);
    geo.setDrawRange(0, 0);
    this.geometry = geo;
    this.material = fxMaterial({
      uniforms: { uLight: { value: new THREE.Color(1, 1, 1) } },
      vertexShader,
      fragmentShader,
      fog: true,
      env,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'trails';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /**
   * Creates a trail. o: { life (s), width0, width1 (m), alpha, maxPoints, minStep (m), fadeInAge (s) }
   */
  create(o) {
    const n = o.maxPoints ?? 200;
    const t = {
      life: o.life ?? 2,
      width0: o.width0 ?? 0.3,
      width1: o.width1 ?? 1.5,
      alpha: o.alpha ?? 0.3,
      fadeInAge: o.fadeInAge ?? 0,
      minStep: o.minStep ?? 1,
      cap: n,
      p: new Float64Array(n * 3),
      born: new Float64Array(n),
      k: new Float32Array(n), // per-point intensity
      head: 0,
      count: 0,
      seed: Math.random() * 100,
      emitting: false,
      lastX: NaN,
      lastY: 0,
      lastZ: 0,
    };
    this.trails.push(t);
    return t;
  }

  /** Adds a point (world) if the trail moved at least minStep (or force). */
  push(t, x, y, z, now, k = 1, force = false) {
    if (!force && t.count && Math.hypot(x - t.lastX, y - t.lastY, z - t.lastZ) < t.minStep) {
      // keep the newest point glued to the emitter so the ribbon reaches it
      const j = (t.head - 1 + t.cap) % t.cap;
      t.p[j * 3] = x;
      t.p[j * 3 + 1] = y;
      t.p[j * 3 + 2] = z;
      t.k[j] = k;
      return;
    }
    const i = t.head;
    t.p[i * 3] = x;
    t.p[i * 3 + 1] = y;
    t.p[i * 3 + 2] = z;
    t.born[i] = now;
    t.k[i] = k;
    t.head = (t.head + 1) % t.cap;
    t.count = Math.min(t.count + 1, t.cap);
    t.lastX = x;
    t.lastY = y;
    t.lastZ = z;
  }

  /** Breaks the ribbon (next push starts a new segment). */
  cut(t) {
    if (t.count) this.push(t, t.lastX, t.lastY, t.lastZ, -1e9, 0, true);
    t.lastX = NaN;
  }

  clear() {
    for (const t of this.trails) {
      t.count = 0;
      t.head = 0;
      t.lastX = NaN;
    }
    this.geometry.setDrawRange(0, 0);
  }

  update(now, dt, wind, camera) {
    const cp = camera.position;
    this.mesh.position.copy(cp);
    this.mesh.updateMatrixWorld();
    const P = this.aPos.array;
    const D = this.aData.array;
    const I = this.index.array;
    let v = 0;
    let ii = 0;
    const tmp = { x: 0, y: 0, z: 0 };
    for (const t of this.trails) {
      // age out + wind drift
      let first = t.count;
      for (let k = 0; k < t.count; k++) {
        const i = (t.head - t.count + k + t.cap) % t.cap;
        if (now - t.born[i] < t.life) {
          first = k;
          break;
        }
      }
      t.count -= first;
      for (let k = 0; k < t.count; k++) {
        const i = (t.head - t.count + k + t.cap) % t.cap;
        t.p[i * 3] += wind.x * dt;
        t.p[i * 3 + 1] += wind.y * dt;
        t.p[i * 3 + 2] += wind.z * dt;
      }
      if (t.count < 2 || v + t.count * 2 > this.maxPoints * 2) continue;
      const base = v;
      for (let k = 0; k < t.count; k++) {
        const i = (t.head - t.count + k + t.cap) % t.cap;
        const i0 = (t.head - t.count + Math.max(0, k - 1) + t.cap) % t.cap;
        const i1 = (t.head - t.count + Math.min(t.count - 1, k + 1) + t.cap) % t.cap;
        const px = t.p[i * 3] - cp.x;
        const py = t.p[i * 3 + 1] - cp.y;
        const pz = t.p[i * 3 + 2] - cp.z;
        let tx = t.p[i1 * 3] - t.p[i0 * 3];
        let ty = t.p[i1 * 3 + 1] - t.p[i0 * 3 + 1];
        let tz = t.p[i1 * 3 + 2] - t.p[i0 * 3 + 2];
        // side = tangent × view
        tmp.x = ty * pz - tz * py;
        tmp.y = tz * px - tx * pz;
        tmp.z = tx * py - ty * px;
        const l = Math.hypot(tmp.x, tmp.y, tmp.z) || 1;
        const age = Math.max(0, now - t.born[i]);
        const u = Math.min(1, age / t.life);
        const w = (t.width0 + (t.width1 - t.width0) * Math.sqrt(u)) * 0.5;
        const fin = t.fadeInAge > 0 ? Math.min(1, age / t.fadeInAge) : 1;
        const a = t.alpha * t.k[i] * fin * (1 - u) * (1 - u) * (k === t.count - 1 ? 0.3 : 1);
        for (const s of [-1, 1]) {
          P[v * 3] = px + (tmp.x / l) * w * s;
          P[v * 3 + 1] = py + (tmp.y / l) * w * s;
          P[v * 3 + 2] = pz + (tmp.z / l) * w * s;
          D[v * 4] = a;
          D[v * 4 + 1] = s;
          D[v * 4 + 2] = age * 0.05 + k * 0.002;
          D[v * 4 + 3] = t.seed;
          v++;
        }
        void tx;
        void ty;
        void tz;
      }
      for (let k = 0; k < t.count - 1; k++) {
        const a = base + k * 2;
        I[ii++] = a;
        I[ii++] = a + 1;
        I[ii++] = a + 3;
        I[ii++] = a;
        I[ii++] = a + 3;
        I[ii++] = a + 2;
      }
    }
    this.geometry.setDrawRange(0, ii);
    this.aPos.needsUpdate = true;
    this.aData.needsUpdate = true;
    this.index.needsUpdate = true;
    this.aPos.clearUpdateRanges();
    this.aPos.addUpdateRange(0, v * 3);
    this.aData.clearUpdateRanges();
    this.aData.addUpdateRange(0, v * 4);
    this.index.clearUpdateRanges();
    this.index.addUpdateRange(0, ii);
    this.mesh.visible = ii > 0;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
