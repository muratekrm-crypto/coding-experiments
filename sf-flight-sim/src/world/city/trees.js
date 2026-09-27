// Trees: instanced low-poly species models near the camera (broadleaf, Monterey cypress, pine,
// eucalyptus, palm, shrub; wind sway, shadows) + one Points impostor cloud for every tree farther
// away (sun-lit sphere sprites with ragged silhouettes). settings.treeDensity thins both.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FOLIAGE = [
  [0.075, 0.12, 0.04], [0.035, 0.062, 0.035], [0.04, 0.07, 0.04], [0.09, 0.105, 0.07], [0.09, 0.12, 0.045], [0.06, 0.095, 0.035],
];
const TRUNK = [[0.09, 0.07, 0.05], [0.08, 0.065, 0.05], [0.09, 0.07, 0.055], [0.3, 0.28, 0.24], [0.2, 0.17, 0.12], [0.08, 0.065, 0.05]];
const WIDTH = [0.62, 0.95, 0.55, 0.42, 0.5, 1.0]; // crown diameter / height

function colorize(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { a[3 * i] = c[0]; a[3 * i + 1] = c[1]; a[3 * i + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function blob(r, sx, sy, sz, x, y, z, c, seed) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  const p = g.attributes.position, nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const l = Math.hypot(vx, vy, vz) || 1;
    const j = 0.85 + 0.3 * Math.abs(Math.sin(seed * 12.9 + i * 7.1));
    nrm.setXYZ(i, vx / l, vy / l, vz / l);
    p.setXYZ(i, x + vx * sx * j, y + vy * sy * j, z + vz * sz * j);
  }
  return colorize(g, c);
}
function trunk(h0, h1, r, c) {
  const g = new THREE.CylinderGeometry(r * 0.7, r, h1 - h0, 5, 1, true);
  g.translate(0, (h0 + h1) / 2, 0);
  return colorize(g, c);
}
function palmFronds(top, c) {
  const pos = [], nrm = [];
  const N = 9;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a);
    const L = 0.3, w = 0.06;
    const pts = [[0, 0], [L * 0.5, 0.06], [L, -0.08]];
    for (let s = 0; s < 2; s++) {
      const [d0, h0] = pts[s], [d1, h1] = pts[s + 1];
      const ww0 = s === 0 ? w * 0.4 : w, ww1 = s === 0 ? w : 0.005;
      const P = (d, h, o) => [ca * d - sa * o, top + h, sa * d + ca * o];
      const q = [P(d0, h0, -ww0), P(d1, h1, -ww1), P(d1, h1, ww1), P(d0, h0, ww0)];
      for (const idx of [0, 1, 2, 0, 2, 3]) { pos.push(...q[idx]); nrm.push(0, 1, 0); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return colorize(g, c);
}

/** unit-height species models */
function speciesGeometry(t) {
  const F = FOLIAGE[t], T = TRUNK[t];
  const parts = [];
  switch (t) {
    case 0: parts.push(trunk(0, 0.5, 0.035, T), blob(0.3, 1, 0.85, 1, 0, 0.66, 0, F, 1), blob(0.22, 1, 0.9, 1, 0.14, 0.78, 0.06, F, 2), blob(0.2, 1, 0.9, 1, -0.12, 0.72, -0.1, F, 3)); break;
    case 1: parts.push(trunk(0, 0.45, 0.04, T), blob(0.34, 1.2, 0.45, 1, 0, 0.72, 0, F, 4), blob(0.26, 1.1, 0.5, 1, 0.22, 0.62, 0.1, F, 5), blob(0.24, 1.2, 0.45, 1, -0.2, 0.66, -0.12, F, 6), blob(0.18, 1, 0.5, 1, 0.05, 0.86, -0.05, F, 7)); break;
    case 2: parts.push(trunk(0, 0.62, 0.03, T), blob(0.24, 1, 0.8, 1, 0, 0.74, 0, F, 8), blob(0.18, 1, 0.8, 1, 0.12, 0.84, 0.05, F, 9), blob(0.17, 1, 0.8, 1, -0.1, 0.66, 0.08, F, 10)); break;
    case 3: parts.push(trunk(0, 0.72, 0.022, T), blob(0.17, 0.9, 1.3, 0.9, 0.03, 0.72, 0, F, 11), blob(0.14, 0.9, 1.2, 0.9, -0.06, 0.86, 0.04, F, 12), blob(0.12, 0.9, 1.3, 0.9, 0.05, 0.56, -0.05, F, 13)); break;
    case 4: parts.push(trunk(0, 0.9, 0.022, T), palmFronds(0.9, F), blob(0.05, 1, 1, 1, 0, 0.9, 0, F, 14)); break;
    default: parts.push(blob(0.45, 1.1, 0.8, 1.1, 0, 0.42, 0, F, 15), blob(0.3, 1, 0.8, 1, 0.3, 0.3, 0.1, F, 16));
  }
  const g = mergeGeometries(parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    if (q.attributes.uv) q.deleteAttribute('uv');
    return q;
  }), false);
  return g;
}

const FAR_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aTree;     // height, type + rnd
uniform float uPxScale;
uniform float uNear;
uniform float uFar;
uniform float uDensity;
varying vec3 vAlb;
varying float vRnd;
void main() {
  float h = aTree.x;
  float type = floor(aTree.y);
  float rnd = fract(aTree.y);
  vRnd = rnd;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float d = length(mv.xyz);
  float w = h * (type == 1.0 ? 0.95 : type == 3.0 ? 0.45 : type == 4.0 ? 0.5 : type == 5.0 ? 1.0 : 0.62);
  float px = w * uPxScale / max(-mv.z, 1.0);
  // hide inside the 3-D instance radius, thin out with distance (sub-pixel trees)
  float thin = rnd * 1.2 + 0.4;
  if (d < uNear || d > uFar || px < thin || rnd > uDensity) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(px, 128.0);
  vec3 f = type == 0.0 ? vec3(0.075, 0.12, 0.04) : type == 1.0 ? vec3(0.035, 0.062, 0.035) : type == 2.0 ? vec3(0.04, 0.07, 0.04)
         : type == 3.0 ? vec3(0.09, 0.105, 0.07) : type == 4.0 ? vec3(0.09, 0.12, 0.045) : vec3(0.06, 0.095, 0.035);
  vAlb = f * (0.8 + 0.4 * fract(rnd * 17.3));
  #include <logdepthbuf_vertex>
}
`;
const FAR_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform vec3 uCamFwd;
varying vec3 vAlb;
varying float vRnd;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  c.y = -c.y;
  float r2 = dot(c, c);
  float ang = atan(c.y, c.x);
  float edge = 0.78 + 0.22 * sin(ang * 5.0 + vRnd * 40.0) * sin(ang * 3.0 + vRnd * 17.0);
  if (r2 > edge || c.y < -0.95) discard;
  vec3 n = normalize(uCamRight * c.x + uCamUp * c.y - uCamFwd * sqrt(max(0.0, 1.0 - r2)));
  float ndl = max(0.0, dot(n, uSunDir)) * 0.85 + 0.15;
  vec3 L = vAlb / PI * (uSunColor * ndl * 0.8 + uAmbient * (0.55 + 0.45 * n.y));
  gl_FragColor = vec4(L, 1.0);
  #include <logdepthbuf_fragment>
}
`;

export class CityTrees {
  constructor(engine, group, T) {
    this.engine = engine;
    this.T = T;
    this.group = group;
    this.near = 380;
    this.far = 6000;
    this.density = 1;
    this.meshes = [];
    this.last = new THREE.Vector3(1e9, 0, 0);
    this.timer = 0;
    this.nearCount = 0;
    if (!T?.count) return;
    const su = engine.sharedUniforms;
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    this.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = su.uTime;
      shader.uniforms.uWind = su.uWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
            float ph = ip.x * 0.071 + ip.z * 0.053;
            float k = max(transformed.y - 0.3, 0.0);
            float amp = (0.012 + 0.004 * length(uWind)) * k * k;
            transformed.x += sin(uTime * 1.7 + ph) * amp;
            transformed.z += cos(uTime * 1.3 + ph * 1.3) * amp * 0.7;
          }`);
    };
    this.mat.customProgramCacheKey = () => 'city-tree';
    this.cap = 4096;
    for (let t = 0; t < 6; t++) this._makeMesh(t, this.cap);
    this.lists = Array.from({ length: 6 }, () => []);
    // far impostors: all trees in one Points cloud
    const n = T.count;
    const pos = new Float32Array(3 * n), at = new Float32Array(2 * n);
    for (let i = 0; i < n; i++) {
      const h = T.height[i] || 8;
      pos[3 * i] = T.x[i]; pos[3 * i + 1] = T.y[i] + h * (T.type[i] === 4 ? 0.9 : 0.62); pos[3 * i + 2] = T.z[i];
      at[2 * i] = h; at[2 * i + 1] = Math.min(5, T.type[i]) + ((i * 0.6180339887) % 1) * 0.999;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aTree', new THREE.BufferAttribute(at, 2));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.uCam = { r: { value: new THREE.Vector3() }, u: { value: new THREE.Vector3() }, f: { value: new THREE.Vector3() } };
    this.farMat = new THREE.ShaderMaterial({
      vertexShader: FAR_VERT, fragmentShader: FAR_FRAG,
      uniforms: {
        uPxScale: { value: 600 }, uNear: { value: 300 }, uFar: { value: 6000 }, uDensity: { value: 1 },
        uSunDir: su.uSunDir, uSunColor: su.uSunColor, uAmbient: su.uAmbient,
        uCamRight: this.uCam.r, uCamUp: this.uCam.u, uCamFwd: this.uCam.f,
      },
    });
    this.points = new THREE.Points(g, this.farMat);
    this.points.frustumCulled = false;
    this.points.matrixAutoUpdate = false;
    group.add(this.points);
  }

  _makeMesh(t, cap) {
    if (this.meshes[t]) { this.group.remove(this.meshes[t]); this.meshes[t].dispose(); }
    const geo = this._geos?.[t] || speciesGeometry(t);
    (this._geos ||= [])[t] = geo;
    const m = new THREE.InstancedMesh(geo, this.mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * cap), 3).setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.meshes[t] = m;
    this.group.add(m);
  }

  setParams({ near, far, density }) {
    if (near !== undefined) this.near = near;
    if (far !== undefined) this.far = far;
    if (density !== undefined) this.density = density;
    this.last.set(1e9, 0, 0);
  }

  update(dt, camera, heightPx) {
    if (!this.T?.count) return;
    const cam = camera.position;
    const u = this.farMat.uniforms;
    u.uPxScale.value = heightPx / (2 * Math.tan((camera.fov * Math.PI) / 360));
    u.uNear.value = this.near * 0.92;
    u.uFar.value = this.far;
    u.uDensity.value = this.density;
    const e = camera.matrixWorld.elements;
    this.uCam.r.value.set(e[0], e[1], e[2]);
    this.uCam.u.value.set(e[4], e[5], e[6]);
    this.uCam.f.value.set(-e[8], -e[9], -e[10]);
    this.timer += dt;
    if (this.last.distanceToSquared(cam) < 30 * 30 && this.timer < 2) return;
    this.timer = 0;
    this.last.copy(cam);
    this._rebuildNear(cam);
  }

  _rebuildNear(cam) {
    const T = this.T, G = T.grid, R = this.near;
    for (const l of this.lists) l.length = 0;
    const ground = T.y ? 0 : 0;
    const agl = cam.y - ground;
    if (G && agl < R * 1.2) {
      const c0 = Math.max(0, Math.floor((cam.x - R - G.minX) / G.cellSize)), c1 = Math.min(G.cols - 1, Math.floor((cam.x + R - G.minX) / G.cellSize));
      const r0 = Math.max(0, Math.floor((cam.z - R - G.minZ) / G.cellSize)), r1 = Math.min(G.rows - 1, Math.floor((cam.z + R - G.minZ) / G.cellSize));
      const R2 = R * R;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const cell = r * G.cols + c;
          for (let k = G.start[cell]; k < G.start[cell + 1]; k++) {
            const i = G.items[k];
            const dx = T.x[i] - cam.x, dz = T.z[i] - cam.z, dy = T.y[i] - cam.y;
            if (dx * dx + dz * dz + dy * dy > R2) continue;
            if (((i * 0.6180339887) % 1) > this.density) continue;
            this.lists[Math.min(5, T.type[i])].push(i);
          }
        }
      }
    }
    let total = 0;
    for (let t = 0; t < 6; t++) {
      const list = this.lists[t];
      let m = this.meshes[t];
      if (list.length > this.cap) { this.cap = Math.ceil(list.length * 1.5); for (let s = 0; s < 6; s++) this._makeMesh(s, this.cap); m = this.meshes[t]; return this._rebuildNear(cam); }
      const a = m.instanceMatrix.array, col = m.instanceColor.array;
      const wf = WIDTH[t];
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        const h = T.height[i] || 8;
        const rr = (i * 0.754877666) % 1, r2 = (i * 0.569840291) % 1;
        const yaw = rr * Math.PI * 2, cs = Math.cos(yaw), sn = Math.sin(yaw);
        const sw = h * (0.85 + 0.3 * r2) * (wf / WIDTH[t]);
        const o = 16 * k;
        a[o] = cs * sw; a[o + 1] = 0; a[o + 2] = -sn * sw; a[o + 3] = 0;
        a[o + 4] = 0; a[o + 5] = h; a[o + 6] = 0; a[o + 7] = 0;
        a[o + 8] = sn * sw; a[o + 9] = 0; a[o + 10] = cs * sw; a[o + 11] = 0;
        a[o + 12] = T.x[i]; a[o + 13] = T.y[i] - 0.3; a[o + 14] = T.z[i]; a[o + 15] = 1;
        const v = 0.78 + 0.44 * rr;
        col[3 * k] = v * (0.95 + 0.1 * r2); col[3 * k + 1] = v; col[3 * k + 2] = v * (0.9 + 0.1 * rr);
      }
      m.count = list.length;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, 16 * list.length); m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, 3 * list.length); m.instanceColor.needsUpdate = true;
      m.visible = list.length > 0;
      total += list.length;
    }
    this.nearCount = total;
  }

  dispose() {
    for (const m of this.meshes) { this.group.remove(m); m.dispose(); }
    for (const g of this._geos || []) g.dispose();
    this.points?.geometry.dispose();
    this.mat?.dispose(); this.farMat?.dispose();
  }
}
