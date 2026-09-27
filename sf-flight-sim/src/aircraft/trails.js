// Camera-facing ribbon trail in world space (wingtip vapour). One draw call per ribbon.
import * as THREE from 'three';

const _t = new THREE.Vector3();
const _e = new THREE.Vector3();
const _s = new THREE.Vector3();

let edgeTex = null;
function getEdgeTexture() {
  if (edgeTex) return edgeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 64, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.5, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 4);
  edgeTex = new THREE.CanvasTexture(c);
  return edgeTex;
}

export class Ribbon {
  constructor(max = 48, { life = 1.1, color = 0xffffff } = {}) {
    this.max = max;
    this.life = life;
    this.pts = new Float32Array(max * 3);
    this.alpha = new Float32Array(max);
    this.width = new Float32Array(max);
    this.age = new Float32Array(max);
    this.n = 0;
    this.head = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(max * 2 * 3), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(max * 2 * 4), 4);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.col.setUsage(THREE.DynamicDrawUsage);
    const uv = new Float32Array(max * 2 * 2);
    for (let i = 0; i < max; i++) {
      uv[i * 4] = 0;
      uv[i * 4 + 1] = i / (max - 1);
      uv[i * 4 + 2] = 1;
      uv[i * 4 + 3] = i / (max - 1);
    }
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.col);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = [];
    for (let i = 0; i < max - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    this.geometry = g;
    const c = new THREE.Color(color);
    this.rgb = [c.r, c.g, c.b];
    this.material = new THREE.MeshBasicMaterial({
      map: getEdgeTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'vapour-trail';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }

  clear() {
    this.n = 0;
    this.mesh.visible = false;
  }

  push(p, alpha, width) {
    const h = this.head;
    this.pts[h * 3] = p.x;
    this.pts[h * 3 + 1] = p.y;
    this.pts[h * 3 + 2] = p.z;
    this.alpha[h] = alpha;
    this.width[h] = width;
    this.age[h] = 0;
    this.head = (h + 1) % this.max;
    this.n = Math.min(this.max, this.n + 1);
  }

  update(dt, camera, light = 1) {
    const { max, n } = this;
    if (n < 2) {
      this.mesh.visible = false;
      return;
    }
    let any = false;
    const P = this.pos.array;
    const C = this.col.array;
    const cam = camera.position;
    // newest first
    for (let k = 0; k < n; k++) {
      const i = (this.head - 1 - k + max * 2) % max;
      this.age[i] += dt;
      const ip = (this.head - 1 - Math.max(0, k - 1) + max * 2) % max;
      const inx = (this.head - 1 - Math.min(n - 1, k + 1) + max * 2) % max;
      _t.set(this.pts[ip * 3] - this.pts[inx * 3], this.pts[ip * 3 + 1] - this.pts[inx * 3 + 1], this.pts[ip * 3 + 2] - this.pts[inx * 3 + 2]);
      _e.set(cam.x - this.pts[i * 3], cam.y - this.pts[i * 3 + 1], cam.z - this.pts[i * 3 + 2]);
      _s.crossVectors(_t, _e);
      const l = _s.length() || 1;
      const hw = this.width[i] * 0.5 * (1 + this.age[i] * 1.5);
      _s.multiplyScalar(hw / l);
      const o = k * 6;
      P[o] = this.pts[i * 3] + _s.x;
      P[o + 1] = this.pts[i * 3 + 1] + _s.y;
      P[o + 2] = this.pts[i * 3 + 2] + _s.z;
      P[o + 3] = this.pts[i * 3] - _s.x;
      P[o + 4] = this.pts[i * 3 + 1] - _s.y;
      P[o + 5] = this.pts[i * 3 + 2] - _s.z;
      const fade = Math.max(0, 1 - this.age[i] / this.life) * (k === 0 ? 0 : 1) * Math.min(1, (n - 1 - k) / 3);
      const a = this.alpha[i] * fade;
      if (a > 0.003) any = true;
      for (let s = 0; s < 2; s++) {
        const q = k * 8 + s * 4;
        C[q] = this.rgb[0] * light;
        C[q + 1] = this.rgb[1] * light;
        C[q + 2] = this.rgb[2] * light;
        C[q + 3] = a;
      }
    }
    this.pos.needsUpdate = true;
    this.col.needsUpdate = true;
    this.geometry.setDrawRange(0, (n - 1) * 6);
    this.mesh.visible = any;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
