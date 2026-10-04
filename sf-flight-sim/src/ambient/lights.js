// Batched additive light sprites (one draw call for every ambient nav/strobe/beacon/landing light).
import * as THREE from 'three';
import { createLightMaterial, lightScale } from './materials.js';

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
    const g = this.geometry;
    g.setDrawRange(0, this.n);
    this.points.visible = this.n > 0;
    for (let k = 0; k < ATTRS.length; k++) {
      const a = g.attributes[ATTRS[k]];
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(1, this.n) * a.itemSize);
      a.needsUpdate = true;
    }
    this.material.uniforms.uScale.value = lightScale(this.ctx);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
