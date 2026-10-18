// Batched additive light sprites (one draw call for every ambient nav/strobe/beacon/landing light).
import * as THREE from 'three';
import { createLightMaterial, applyLightScale, createScaleState } from './materials.js';
import { markRange } from './attrs.js';

const ATTRS = ['position', 'aColor', 'aDir', 'aSize'];

export class LightBatch {
  /**
   * @param {object} ctx engine context
   * @param {number} max maximum lights per frame
   */
  constructor(ctx, max = 768) {
    this.ctx = ctx;
    this.max = max;
    this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.dir = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    const attr = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', attr(this.pos, 3));
    g.setAttribute('aColor', attr(this.col, 4));
    g.setAttribute('aDir', attr(this.dir, 4));
    g.setAttribute('aSize', attr(this.size, 1));
    g.setDrawRange(0, 0);
    this.geometry = g;
    this.material = createLightMaterial(ctx);
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    this.points.name = 'ambient-lights';
    this.uScale = this.material.uniforms.uScale;
    this.scaleState = createScaleState();
    // handles taken once: end() does not read three.js objects (see index.js)
    this.attrs = ATTRS.map((k) => g.attributes[k]);
    this.range = g.drawRange;
    /**
     * Scratch light for the allocation-free path: fill the fields, then call push(). (Passing a
     * dozen floats as arguments boxes each one into a heap number when the call is not inlined.)
     */
    // (leading brand key: a private hidden class, so other systems' `{ x, y, z, … }` literals can't
    // generalize these float fields to boxed ones — see boatTraffic.js createBoatEnv)
    this.tmp = { ambLight: 1, x: 0.5, y: 0.5, z: 0.5, r: 0.5, g: 0.5, b: 0.5, I: 0.5, size: 0.5, dx: 0.5, dy: 0.5, dz: 0.5, pow: 0.5 };
  }

  /** Adds the light described by `this.tmp` (zero allocations). */
  push() {
    const t = this.tmp;
    if (this.n >= this.max || t.I <= 0.001) return;
    const i = this.n++;
    const i3 = i * 3;
    const i4 = i * 4;
    this.pos[i3] = t.x;
    this.pos[i3 + 1] = t.y;
    this.pos[i3 + 2] = t.z;
    this.col[i4] = t.r;
    this.col[i4 + 1] = t.g;
    this.col[i4 + 2] = t.b;
    this.col[i4 + 3] = t.I;
    this.dir[i4] = t.dx;
    this.dir[i4 + 1] = t.dy;
    this.dir[i4 + 2] = t.dz;
    this.dir[i4 + 3] = t.pow;
    this.size[i] = t.size;
  }

  begin() {
    this.n = 0;
  }

  /**
   * Adds one light. Intensity I is linear HDR (1 ≈ a white pixel); size is the physical glow size (m).
   * (dx,dy,dz,pow): beam direction and falloff exponent for directional lights (pow 0 = omni).
   */
  add(x, y, z, r, g, b, I, size, dx = 0, dy = 0, dz = 0, pow = 0) {
    if (this.n >= this.max || I <= 0.001) return;
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.col[i * 4] = r;
    this.col[i * 4 + 1] = g;
    this.col[i * 4 + 2] = b;
    this.col[i * 4 + 3] = I;
    this.dir[i * 4] = dx;
    this.dir[i * 4 + 1] = dy;
    this.dir[i * 4 + 2] = dz;
    this.dir[i * 4 + 3] = pow;
    this.size[i] = size;
  }

  end() {
    const n = this.n;
    this.range.count = n;
    this.points.visible = n > 0;
    const attrs = this.attrs;
    for (let k = 0; k < attrs.length; k++) markRange(attrs[k], n);
    applyLightScale(this.uScale, this.ctx, this.scaleState);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
