// Pooled world-space particle system: one InstancedBufferGeometry billboard mesh per pool
// (1 draw call), fixed capacity, oldest particles recycled first, CPU integration + depth sort.
import * as THREE from 'three';
import { createBillboardGeometry, createBillboardMaterial } from './billboard.js';

export const COLOR_CONST = 0;
export const COLOR_FIRE = 1;

const _v = new THREE.Vector3();

export class ParticlePool {
  /**
   * @param {{max:number, map:THREE.Texture, blending:'additive'|'normal', name?:string, sort?:boolean}} o
   */
  constructor({ max = 512, map, blending = 'normal', name = 'particles', sort = blending === 'normal', depthPull = 0.45 }) {
    this.max = max;
    this.sort = sort;
    this.geometry = createBillboardGeometry(max);
    this.material = createBillboardMaterial({ map, blending, depthPull });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = blending === 'normal' ? 5 : 6;
    this.mesh.matrixAutoUpdate = false;
    const f = (n = 1) => new Float32Array(max * n);
    this.p = f(3);
    this.v = f(3);
    this.age = f();
    this.life = f();
    this.s0 = f();
    this.s1 = f();
    this.col = f(3);
    this.a0 = f();
    this.drag = f();
    this.buoy = f();
    this.rot = f();
    this.spin = f();
    this.mode = new Uint8Array(max);
    this.ground = f(); // ground height to stop at (NaN = none)
    this.alive = new Uint8Array(max);
    this.count = 0;
    this.cursor = 0;
    this.light = 1;
    /** horizontal wind velocity (m/s) the particles drift towards */
    this.wind = new THREE.Vector3();
    this._order = new Int32Array(max);
    this._depth = new Float32Array(max);
    this._dp = new Float32Array(max);
    this._idx = [];
    this._cmp = (a, b) => this._dp[b] - this._dp[a];
  }

  /** Spawn one particle. Missing fields fall back to sensible defaults. */
  emit(o) {
    let i = -1;
    for (let k = 0; k < this.max; k++) {
      const j = (this.cursor + k) % this.max;
      if (!this.alive[j]) {
        i = j;
        break;
      }
    }
    if (i < 0) i = this.cursor; // recycle the oldest-ish
    this.cursor = (i + 1) % this.max;
    if (!this.alive[i]) this.count++;
    this.alive[i] = 1;
    this.p[i * 3] = o.x;
    this.p[i * 3 + 1] = o.y;
    this.p[i * 3 + 2] = o.z;
    this.v[i * 3] = o.vx || 0;
    this.v[i * 3 + 1] = o.vy || 0;
    this.v[i * 3 + 2] = o.vz || 0;
    this.age[i] = 0;
    this.life[i] = o.life || 1;
    this.s0[i] = o.size0 ?? 1;
    this.s1[i] = o.size1 ?? this.s0[i];
    this.col[i * 3] = o.r ?? 1;
    this.col[i * 3 + 1] = o.g ?? 1;
    this.col[i * 3 + 2] = o.b ?? 1;
    this.a0[i] = o.a ?? 1;
    this.drag[i] = o.drag ?? 0.5;
    this.buoy[i] = o.buoy ?? 0;
    this.rot[i] = o.rot ?? Math.random() * Math.PI * 2;
    this.spin[i] = o.spin ?? (Math.random() - 0.5) * 0.6;
    this.mode[i] = o.mode ?? COLOR_CONST;
    this.ground[i] = o.ground ?? NaN;
  }

  clear() {
    this.alive.fill(0);
    this.count = 0;
    this.geometry.instanceCount = 0;
  }

  /**
   * Integrate and upload. `light` scales colours of normal-blended particles (smoke at night).
   * @param {number} dt
   * @param {THREE.Camera} camera
   */
  update(dt, camera, light = 1) {
    const { p, v, age, life, alive } = this;
    const n = this.max;
    let live = 0;
    const order = this._order;
    const depth = this._depth;
    const cp = camera.position;
    const fwd = _v.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const wx = this.wind.x;
    const wz = this.wind.z;
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      age[i] += dt;
      if (age[i] >= life[i]) {
        alive[i] = 0;
        this.count--;
        continue;
      }
      const k = Math.exp(-this.drag[i] * dt);
      const i3 = i * 3;
      v[i3] = wx + (v[i3] - wx) * k;
      v[i3 + 1] = v[i3 + 1] * k + this.buoy[i] * dt;
      v[i3 + 2] = wz + (v[i3 + 2] - wz) * k;
      p[i3] += v[i3] * dt;
      p[i3 + 1] += v[i3 + 1] * dt;
      p[i3 + 2] += v[i3 + 2] * dt;
      const gh = this.ground[i];
      if (gh === gh && p[i3 + 1] < gh) {
        p[i3 + 1] = gh;
        if (v[i3 + 1] < 0) v[i3 + 1] *= -0.2;
      }
      this.rot[i] += this.spin[i] * dt;
      order[live] = i;
      depth[live] = (p[i3] - cp.x) * fwd.x + (p[i3 + 1] - cp.y) * fwd.y + (p[i3 + 2] - cp.z) * fwd.z;
      live++;
    }
    if (this.sort && live > 1) {
      // back-to-front (largest view depth first)
      const dp = this._dp;
      const idx = this._idx;
      idx.length = live;
      for (let k = 0; k < live; k++) {
        dp[order[k]] = depth[k];
        idx[k] = order[k];
      }
      idx.sort(this._cmp);
      for (let k = 0; k < live; k++) order[k] = idx[k];
    }
    const g = this.geometry;
    const aP = g.attributes.iPos.array;
    const aS = g.attributes.iSize.array;
    const aC = g.attributes.iColor.array;
    const aR = g.attributes.iRot.array;
    for (let k = 0; k < live; k++) {
      const i = order[k];
      const t = age[i] / life[i];
      aP[k * 3] = p[i * 3];
      aP[k * 3 + 1] = p[i * 3 + 1];
      aP[k * 3 + 2] = p[i * 3 + 2];
      const grow = 1 - (1 - t) * (1 - t);
      aS[k] = this.s0[i] + (this.s1[i] - this.s0[i]) * grow;
      aR[k] = this.rot[i];
      let r = this.col[i * 3];
      let gg = this.col[i * 3 + 1];
      let b = this.col[i * 3 + 2];
      let a = this.a0[i];
      if (this.mode[i] === COLOR_FIRE) {
        // white-yellow -> orange -> deep red -> fade
        const f = Math.min(1, t * 1.6);
        r = 1.0 * r;
        gg = (0.85 - 0.6 * f) * gg;
        b = (0.55 - 0.5 * f) * b;
        a *= t < 0.1 ? t / 0.1 : 1 - Math.pow((t - 0.1) / 0.9, 1.5);
      } else {
        a *= t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.92;
        r *= light;
        gg *= light;
        b *= light;
      }
      aC[k * 4] = r;
      aC[k * 4 + 1] = gg;
      aC[k * 4 + 2] = b;
      aC[k * 4 + 3] = Math.max(0, a);
    }
    g.instanceCount = live;
    if (live) {
      g.attributes.iPos.needsUpdate = true;
      g.attributes.iSize.needsUpdate = true;
      g.attributes.iColor.needsUpdate = true;
      g.attributes.iRot.needsUpdate = true;
    }
    this.mesh.visible = live > 0;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
