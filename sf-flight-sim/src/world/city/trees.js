// Trees: deterministic placement from land-cover tree fraction (+ parks, street trees along SF
// streets, palms on the Embarcadero / Dolores St), streamed in 200 m blocks around the camera.
// Near trees are instanced low-poly species (one draw call per species), far trees are camera-facing
// impostor quads (one draw call). Wind sway in the vertex shader. ≤ maxInstances visible.
import * as THREE from 'three';
import { createTreeGeometries, SPECIES, SPECIES_COUNT, SPECIES_INFO } from './treeModels.js';
import { latLonToLocal, HI_BOUNDS } from '../../core/geo.js';
import { ROAD } from './config.js';

const BLOCK = 200;
const STEP = 9; // candidate grid spacing (m)
const MAX_INSTANCES = 60000;
const MAX_3D = 4500;

const toXZ = (pts) => pts.map(([lat, lon]) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, p.z];
});
/** Palm-lined medians (lat, lon). */
export const PALM_ROWS = [
  // The Embarcadero, Fisherman's Wharf → Ferry Building → Oracle Park
  toXZ([[37.8075, -122.4115], [37.8058, -122.4060], [37.8035, -122.4020], [37.8008, -122.3990], [37.7985, -122.3965], [37.7957, -122.3937], [37.7925, -122.3912], [37.7898, -122.3893], [37.7870, -122.3880], [37.7840, -122.3876], [37.7810, -122.3881], [37.7790, -122.3891], [37.7772, -122.3906]]),
  // Dolores Street median, Market → Cesar Chavez
  toXZ([[37.7695, -122.4268], [37.7650, -122.4264], [37.7610, -122.4260], [37.7570, -122.4257], [37.7525, -122.4253], [37.7481, -122.4249]]),
  // Dolores Park / Mission Dolores palms are part of the row; Palm Drive at the Presidio-ish SF Zoo? (kept to the two famous rows)
];

function hash2(x, z) {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

// Named forest areas (lat/lon centres + radius m) → species mix overrides.
const AREAS = [
  { c: [37.7694, -122.4862], r: 2600, mix: [0.3, 0.38, 0.27, 0.03, 0.02, 0, 0] }, // Golden Gate Park
  { c: [37.7989, -122.4662], r: 2200, mix: [0.32, 0.3, 0.3, 0.05, 0.01, 0, 0.02] }, // Presidio
  { c: [37.7581, -122.4577], r: 900, mix: [0.08, 0.82, 0.05, 0.05, 0, 0, 0] }, // Sutro Forest
  { c: [37.7316, -122.4952], r: 1000, mix: [0.45, 0.25, 0.25, 0.05, 0, 0, 0] }, // Lake Merced / Harding
  { c: [37.7357, -122.4544], r: 1400, mix: [0.1, 0.6, 0.15, 0.15, 0, 0, 0] }, // Mt Davidson / Glen Canyon
  { c: [37.8970, -122.5810], r: 1800, mix: [0, 0.03, 0, 0.27, 0, 0, 0.7] }, // Muir Woods (redwoods)
  { c: [37.8100, -122.2000], r: 4500, mix: [0.03, 0.4, 0.17, 0.2, 0, 0, 0.2] }, // Oakland hills
  { c: [37.8800, -122.2400], r: 4500, mix: [0.02, 0.35, 0.15, 0.35, 0, 0, 0.13] }, // Berkeley hills
].map((a) => {
  const p = latLonToLocal(a.c[0], a.c[1]);
  return { x: p.x, z: p.z, r: a.r, mix: a.mix };
});
const DEFAULT_URBAN = [0.12, 0.12, 0.1, 0.12, 0.54, 0, 0];
const DEFAULT_WILD = [0.08, 0.22, 0.14, 0.46, 0, 0, 0.1];

function pickSpecies(x, z, built, r) {
  let mix = built > 0.35 ? DEFAULT_URBAN : DEFAULT_WILD;
  for (const a of AREAS) {
    const d = Math.hypot(x - a.x, z - a.z);
    if (d < a.r) {
      mix = a.mix;
      break;
    }
  }
  let acc = 0;
  for (let s = 0; s < mix.length; s++) {
    acc += mix[s];
    if (r < acc) return s;
  }
  return SPECIES.OAK;
}

/**
 * Generates the trees of one 200 m block.
 * @returns {Float32Array} 8 floats per tree: x, y, z, height, species, rotation, tint, keep-hash
 */
export function generateBlock(bx, bz, src) {
  const { landcover, landcoverHi, heightAt, blocked, maskAt, streets, palms } = src;
  const x0 = bx * BLOCK;
  const z0 = bz * BLOCK;
  const out = [];
  const lc = { water: 0, tree: 0, built: 0, grass: 0 };
  const hi = HI_BOUNDS;
  const push = (x, z, sp, hgt, h) => {
    const y = heightAt(x, z);
    if (y < 0.3) return;
    out.push(x, y - 0.3, z, hgt, sp, ((h >>> 8) & 1023) / 1023 * Math.PI * 2, ((h >>> 18) & 255) / 255, (h & 255) / 255);
  };
  if (landcover) {
    const n = Math.round(BLOCK / STEP);
    const step = BLOCK / n;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const gx = bx * n + i;
        const gz = bz * n + j;
        const h = hash2(gx, gz);
        const x = x0 + (i + 0.15 + 0.7 * ((h & 1023) / 1023)) * step;
        const z = z0 + (j + 0.15 + 0.7 * (((h >>> 10) & 1023) / 1023)) * step;
        const L = landcoverHi && x > hi.minX && x < hi.maxX && z > hi.minZ && z < hi.maxZ ? landcoverHi : landcover;
        L.sample(x, z, lc);
        if (lc.water > 0.3) continue;
        const p = Math.min(1, lc.tree * 1.05) * 0.9 + lc.grass * 0.035;
        const r = ((h >>> 20) & 4095) / 4096;
        if (r >= p) continue;
        if (maskAt && maskAt(x, z)) continue;
        if (blocked && blocked(x, z)) continue;
        const h2 = hash2(gx + 7919, gz - 104729);
        const sp = pickSpecies(x, z, lc.built, (h2 & 65535) / 65536);
        const info = SPECIES_INFO[sp];
        const hgt = info.h[0] + (info.h[1] - info.h[0]) * (((h2 >>> 16) & 255) / 255) * (0.6 + 0.4 * Math.min(1, lc.tree * 1.4));
        push(x, z, sp, hgt, h2);
      }
    }
  }
  // street trees along residential / tertiary streets in built-up areas
  if (streets) {
    for (const p of streets(x0, z0, x0 + BLOCK, z0 + BLOCK)) {
      const pts = p.pts;
      const off = p.width / 2 + 2.2;
      for (let k = 2; k < pts.length; k += 2) {
        const ax = pts[k - 2];
        const az = pts[k - 1];
        const dx = pts[k] - ax;
        const dz = pts[k + 1] - az;
        const len = Math.hypot(dx, dz);
        if (len < 1) continue;
        const ux = dx / len;
        const uz = dz / len;
        for (let d = 6; d < len - 3; d += 11) {
          for (const side of [1, -1]) {
            const x = ax + ux * d + uz * off * side;
            const z = az + uz * d - ux * off * side;
            if (x < x0 || x >= x0 + BLOCK || z < z0 || z >= z0 + BLOCK) continue;
            const h = hash2(Math.round(x * 3), Math.round(z * 3));
            if ((h & 1023) / 1023 > 0.3) continue;
            if (maskAt && maskAt(x, z)) continue;
            if (blocked && blocked(x, z)) continue;
            const info = SPECIES_INFO[SPECIES.STREET];
            push(x, z, SPECIES.STREET, info.h[0] + (info.h[1] - info.h[0]) * ((h >>> 12) & 255) / 255, h);
          }
        }
      }
    }
  }
  // palm rows
  if (palms) {
    for (const row of palms) {
      for (let k = 1; k < row.length; k++) {
        const [ax, az] = row[k - 1];
        const [bxp, bzp] = row[k];
        const len = Math.hypot(bxp - ax, bzp - az);
        for (let d = 0; d < len; d += 13) {
          const x = ax + ((bxp - ax) * d) / len;
          const z = az + ((bzp - az) * d) / len;
          if (x < x0 || x >= x0 + BLOCK || z < z0 || z >= z0 + BLOCK) continue;
          const h = hash2(Math.round(x), Math.round(z));
          const info = SPECIES_INFO[SPECIES.PALM];
          push(x, z, SPECIES.PALM, info.h[0] + (info.h[1] - info.h[0]) * ((h >>> 12) & 255) / 255, h);
        }
      }
    }
  }
  return Float32Array.from(out);
}

const SWAY_GLSL = /* glsl */ `
uniform float uTreeTime;
uniform float uWind;
vec3 treeSway(vec3 p, float sway, float phase, float height) {
  float t = uTreeTime * (1.1 + 0.4 * fract(phase * 7.0));
  float a = sin(t + phase * 6.2832) * 0.6 + sin(t * 2.3 + phase * 17.0) * 0.25;
  float amp = uWind * sway * sway * 0.018 * height;
  return p + vec3(a * amp, 0.0, a * amp * 0.6);
}
`;

function createTreeMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, flatShading: true });
  mat.name = 'city-trees';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 iPos;   // x, y, z, height
attribute vec4 iData;  // species, rotation, tint, hash
attribute float sway;
varying float vTint;
${SWAY_GLSL}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
float cr = cos(iData.y), sr = sin(iData.y);
objectNormal = vec3(cr * objectNormal.x + sr * objectNormal.z, objectNormal.y, -sr * objectNormal.x + cr * objectNormal.z);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
transformed = vec3(cr * transformed.x + sr * transformed.z, transformed.y, -sr * transformed.x + cr * transformed.z);
transformed *= iPos.w;
transformed = treeSway(transformed, sway, iData.w, iPos.w);
transformed += iPos.xyz;
vTint = iData.z;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.8 + 0.4 * vTint;');
  };
  mat.customProgramCacheKey = () => 'city-trees-v1';
  return mat;
}

function createImpostorMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, alphaTest: 0.5 });
  mat.name = 'city-tree-impostors';
  const crown = SPECIES_INFO.map((s) => new THREE.Vector3(...s.crown));
  const fol = SPECIES_INFO.map((s) => new THREE.Color(s.foliage));
  const trunkCol = SPECIES_INFO.map((s) => new THREE.Color(s.trunk));
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      uCrown: { value: crown },
      uFol: { value: fol },
      uTrunk: { value: trunkCol },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 iPos;
attribute vec4 iData;
varying vec2 vQ;
varying float vSp;
varying float vTint;
${SWAY_GLSL}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 toCam = cameraPosition - iPos.xyz;
vec2 fwd = normalize(toCam.xz + vec2(1e-4));
vec3 right = vec3(fwd.y, 0.0, -fwd.x);
vec3 objectNormal = normalize(vec3(fwd.x, 0.7, fwd.y));`,
      )
      .replace(
        '#include <begin_vertex>',
        `// cylindrical billboard: quad (x -0.5..0.5, y 0..1) faces the camera around the vertical axis
float w = iPos.w * 0.95;
vec3 transformed = iPos.xyz + right * position.x * w + vec3(0.0, position.y * iPos.w, 0.0);
transformed = treeSway(transformed - iPos.xyz, position.y, iData.w, iPos.w) + iPos.xyz;
vQ = vec2(position.x, position.y);
vSp = iData.x;
vTint = iData.z;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCrown[${SPECIES_COUNT}];
uniform vec3 uFol[${SPECIES_COUNT}];
uniform vec3 uTrunk[${SPECIES_COUNT}];
varying vec2 vQ;
varying float vSp;
varying float vTint;
float impHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  int sp = int(vSp + 0.5);
  vec3 cr = uCrown[0]; vec3 fc = uFol[0]; vec3 tc = uTrunk[0];
  for (int i = 1; i < ${SPECIES_COUNT}; i++) { if (i == sp) { cr = uCrown[i]; fc = uFol[i]; tc = uTrunk[i]; } }
  vec2 d = vec2(vQ.x / cr.y, (vQ.y - cr.x) / cr.z);
  float lumpy = 0.12 * sin(atan(d.y, d.x) * 5.0 + vTint * 20.0);
  float r = length(d);
  float crownMask = step(r, 1.0 + lumpy);
  float trunkMask = step(abs(vQ.x), 0.035) * step(vQ.y, cr.x);
  if (crownMask + trunkMask < 0.5) discard;
  // fake sphere shading: top/sun-ish side brighter, bottom darker
  float shade = 0.62 + 0.38 * clamp(d.y * 0.5 + 0.55, 0.0, 1.0);
  float speck = 0.85 + 0.3 * impHash(floor(vQ * 9.0) + vTint * 13.0);
  diffuseColor.rgb = crownMask > 0.5 ? fc * shade * speck * (0.8 + 0.4 * vTint) : tc;`,
      );
  };
  mat.customProgramCacheKey = () => 'city-tree-impostor-v1';
  return mat;
}

export class TreeSystem {
  /**
   * @param {object} ctx
   * @param {object} src { landcover, landcoverHi, heightAt, blocked, maskAt, streets, palms }
   * @param {object} lod { trees, trees3d }
   */
  constructor(ctx, src, lod) {
    this.ctx = ctx;
    this.src = src;
    this.lod = lod;
    this.blocks = new Map();
    this.uniforms = { uTreeTime: { value: 0 }, uWind: { value: 1 } };
    this.group = new THREE.Group();
    this.group.name = 'city-trees';
    ctx.scene.add(this.group);
    this.geoms = createTreeGeometries();
    this.material = createTreeMaterial(this.uniforms);
    this.impMaterial = createImpostorMaterial(this.uniforms);
    // 3D instanced meshes per species
    this.near = this.geoms.map((g, s) => {
      const ig = new THREE.InstancedBufferGeometry();
      ig.index = g.index;
      for (const k of Object.keys(g.attributes)) ig.setAttribute(k, g.attributes[k]);
      const cap = s === SPECIES.PALM ? 600 : MAX_3D;
      const iPos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      const iData = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      iPos.setUsage(THREE.DynamicDrawUsage);
      iData.setUsage(THREE.DynamicDrawUsage);
      ig.setAttribute('iPos', iPos);
      ig.setAttribute('iData', iData);
      ig.instanceCount = 0;
      const m = new THREE.Mesh(ig, this.material);
      m.name = `city-trees-${SPECIES_INFO[s].name}`;
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.group.add(m);
      return { mesh: m, geo: ig, iPos, iData, cap, n: 0 };
    });
    // impostors
    const q = new THREE.InstancedBufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    q.setIndex([0, 1, 2, 0, 2, 3]);
    const iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 4), 4);
    const iData = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 4), 4);
    iPos.setUsage(THREE.DynamicDrawUsage);
    iData.setUsage(THREE.DynamicDrawUsage);
    q.setAttribute('iPos', iPos);
    q.setAttribute('iData', iData);
    q.instanceCount = 0;
    const im = new THREE.Mesh(q, this.impMaterial);
    im.name = 'city-tree-impostors';
    im.frustumCulled = false;
    this.group.add(im);
    this.far = { mesh: im, geo: q, iPos, iData, cap: MAX_INSTANCES, n: 0 };
    this._queue = [];
    this._camX = NaN;
    this._camZ = NaN;
    this._dirty = true;
    this._r3d = lod.trees3d;
    this.stats = { blocks: 0, near: 0, far: 0, genMs: 0 };
  }

  setLod(lod) {
    this.lod = lod;
    this._r3d = lod.trees3d;
    this._camX = NaN;
  }

  /** Forget generated blocks (e.g. exclusions/roads changed). */
  invalidate() {
    this.blocks.clear();
    this._camX = NaN;
  }

  _plan(cx, cz) {
    const R = this.lod.trees;
    const b0x = Math.floor((cx - R) / BLOCK);
    const b1x = Math.floor((cx + R) / BLOCK);
    const b0z = Math.floor((cz - R) / BLOCK);
    const b1z = Math.floor((cz + R) / BLOCK);
    const q = [];
    for (let bz = b0z; bz <= b1z; bz++) {
      for (let bx = b0x; bx <= b1x; bx++) {
        const dx = Math.max(0, Math.abs(cx - (bx + 0.5) * BLOCK) - BLOCK / 2);
        const dz = Math.max(0, Math.abs(cz - (bz + 0.5) * BLOCK) - BLOCK / 2);
        const d = Math.hypot(dx, dz);
        if (d > R) continue;
        const k = bx * 100003 + bz;
        if (!this.blocks.has(k)) q.push({ bx, bz, k, d });
      }
    }
    q.sort((a, b) => a.d - b.d);
    this._queue = q;
    // drop far blocks
    if (this.blocks.size > 2600) {
      for (const [k, b] of this.blocks) {
        const d = Math.hypot(cx - (b.bx + 0.5) * BLOCK, cz - (b.bz + 0.5) * BLOCK);
        if (d > R + 1500) this.blocks.delete(k);
      }
    }
  }

  _assemble(cx, cz) {
    const R = this.lod.trees;
    let r3 = this._r3d;
    const near = this.near;
    for (const n of near) n.n = 0;
    const far = this.far;
    far.n = 0;
    let n3 = 0;
    for (const b of this.blocks.values()) {
      const bcx = (b.bx + 0.5) * BLOCK;
      const bcz = (b.bz + 0.5) * BLOCK;
      const bd = Math.hypot(cx - bcx, cz - bcz);
      if (bd > R + BLOCK) continue;
      const a = b.data;
      for (let i = 0; i < a.length; i += 8) {
        const x = a[i];
        const z = a[i + 2];
        const d = Math.hypot(x - cx, z - cz);
        if (d > R) continue;
        const sp = a[i + 4];
        // density falls off with distance; survivors grow a bit to keep the canopy closed
        const keep = d < 900 ? 1 : Math.max(0.35, 1 - ((d - 900) / (R - 900)) * 0.65);
        if (a[i + 7] > keep) continue;
        const grow = keep < 1 ? Math.min(1.5, 1 / Math.sqrt(keep)) : 1;
        if (d < r3) {
          const t = near[sp];
          if (t.n >= t.cap) continue;
          const k4 = t.n * 4;
          t.iPos.array[k4] = x;
          t.iPos.array[k4 + 1] = a[i + 1];
          t.iPos.array[k4 + 2] = z;
          t.iPos.array[k4 + 3] = a[i + 3];
          t.iData.array[k4] = sp;
          t.iData.array[k4 + 1] = a[i + 5];
          t.iData.array[k4 + 2] = a[i + 6];
          t.iData.array[k4 + 3] = a[i + 7];
          t.n++;
          n3++;
        } else {
          if (far.n >= far.cap) continue;
          const k4 = far.n * 4;
          far.iPos.array[k4] = x;
          far.iPos.array[k4 + 1] = a[i + 1];
          far.iPos.array[k4 + 2] = z;
          far.iPos.array[k4 + 3] = a[i + 3] * grow;
          far.iData.array[k4] = sp;
          far.iData.array[k4 + 1] = a[i + 5];
          far.iData.array[k4 + 2] = a[i + 6];
          far.iData.array[k4 + 3] = a[i + 7];
          far.n++;
        }
      }
    }
    for (const t of near) {
      t.geo.instanceCount = t.n;
      t.iPos.needsUpdate = true;
      t.iData.needsUpdate = true;
      t.iPos.addUpdateRange?.(0, t.n * 4);
      t.iData.addUpdateRange?.(0, t.n * 4);
      t.mesh.visible = t.n > 0;
    }
    far.geo.instanceCount = far.n;
    far.iPos.needsUpdate = true;
    far.iData.needsUpdate = true;
    far.iPos.addUpdateRange?.(0, far.n * 4);
    far.iData.addUpdateRange?.(0, far.n * 4);
    far.mesh.visible = far.n > 0;
    // adapt the 3D radius to the 3D budget
    if (n3 > MAX_3D * 0.95) this._r3d = Math.max(120, r3 * 0.85);
    else if (n3 < MAX_3D * 0.6 && r3 < this.lod.trees3d) this._r3d = Math.min(this.lod.trees3d, r3 * 1.1);
    this.stats.near = n3;
    this.stats.far = far.n;
  }

  update(dt, camera, wind = 1) {
    this.uniforms.uTreeTime.value += dt;
    this.uniforms.uWind.value = wind;
    const cx = camera.position.x;
    const cz = camera.position.z;
    if (!(Math.hypot(cx - this._camX, cz - this._camZ) < 60)) {
      this._camX = cx;
      this._camZ = cz;
      this._plan(cx, cz);
      this._dirty = true;
    }
    const t0 = performance.now();
    let added = 0;
    while (this._queue.length && performance.now() - t0 < 2.5) {
      const b = this._queue.shift();
      if (this.blocks.has(b.k)) continue;
      const s = performance.now();
      const data = generateBlock(b.bx, b.bz, this.src);
      this.stats.genMs += performance.now() - s;
      this.blocks.set(b.k, { bx: b.bx, bz: b.bz, data });
      added++;
    }
    this.stats.blocks = this.blocks.size;
    if (added) this._dirty = true;
    // reassemble at most ~4×/s while streaming, immediately after a move
    this._sinceAssemble = (this._sinceAssemble ?? 0) + dt;
    if (this._dirty && (this._sinceAssemble > 0.25 || !this._queue.length || dt === 0)) {
      this._assemble(cx, cz);
      this._dirty = false;
      this._sinceAssemble = 0;
    }
  }

  get backlog() {
    return this._queue.length;
  }

  dispose() {
    for (const n of this.near) n.geo.dispose();
    this.far.geo.dispose();
    for (const g of this.geoms) g.dispose();
    this.material.dispose();
    this.impMaterial.dispose();
    this.ctx.scene.remove(this.group);
  }
}

export { ROAD };
