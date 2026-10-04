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
const MAX_3D = 2200;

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
 * Road segments of a block binned into a coarse grid, so the "trunk on a carriageway?" test only
 * looks at the few segments near a point (a downtown block crosses ~100 pieces).
 */
function binRoadSegments(rp, x0, z0, maxExtra) {
  const N = 10;
  const cs = BLOCK / N;
  const cells = Array.from({ length: N * N }, () => []);
  for (let q = 0; q < rp.length; q++) {
    const p = rp[q];
    const pts = p.pts;
    const hw = p.width / 2 + maxExtra;
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2], az = pts[k - 1], bx = pts[k], bz = pts[k + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - hw - x0) / cs));
      const i1 = Math.min(N - 1, Math.floor((Math.max(ax, bx) + hw - x0) / cs));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - hw - z0) / cs));
      const j1 = Math.min(N - 1, Math.floor((Math.max(az, bz) + hw - z0) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * N + i].push(ax, az, bx, bz, p.width / 2);
    }
  }
  return (x, z, extra) => {
    const i = Math.floor((x - x0) / cs);
    const j = Math.floor((z - z0) / cs);
    if (i < 0 || j < 0 || i >= N || j >= N) return false;
    const c = cells[j * N + i];
    for (let k = 0; k < c.length; k += 5) {
      const ax = c[k], az = c[k + 1];
      const dx = c[k + 2] - ax, dz = c[k + 3] - az;
      const hw = c[k + 4] + extra;
      const l2 = dx * dx + dz * dz;
      let t = l2 > 0 ? ((x - ax) * dx + (z - az) * dz) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax + dx * t - x, ez = az + dz * t - z;
      if (ex * ex + ez * ez < hw * hw) return true;
    }
    return false;
  };
}

/**
 * Generates the trees of one 200 m block, resumably: yields after every candidate row / street
 * piece so the caller can spread a block over frames (a dense downtown block costs ~10 ms).
 * The generator's return value is a Float32Array, 8 floats per tree:
 * x, y, z, height, species, rotation, tint, keep-hash.
 */
export function* generateBlockSteps(bx, bz, src) {
  const { landcover, landcoverHi, heightAt, blocked, maskAt, streets, palms, roadPieces } = src;
  const x0 = bx * BLOCK;
  const z0 = bz * BLOCK;
  const out = [];
  // road ribbons crossing this block: no trunks on carriageways (canopies may still overhang)
  const rp = roadPieces ? roadPieces(x0, z0, x0 + BLOCK, z0 + BLOCK) : null;
  const onRoad = rp && rp.length ? binRoadSegments(rp, x0, z0, 1.2) : () => false;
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
        if (onRoad(x, z, 1.2)) continue;
        const h2 = hash2(gx + 7919, gz - 104729);
        const sp = pickSpecies(x, z, lc.built, (h2 & 65535) / 65536);
        const info = SPECIES_INFO[sp];
        const hgt = info.h[0] + (info.h[1] - info.h[0]) * (((h2 >>> 16) & 255) / 255) * (0.6 + 0.4 * Math.min(1, lc.tree * 1.4));
        push(x, z, sp, hgt, h2);
      }
      yield;
    }
  }
  // street trees along residential / tertiary streets in built-up areas
  if (streets) {
    for (const p of streets(x0, z0, x0 + BLOCK, z0 + BLOCK)) {
      const pts = p.pts;
      const off = p.width / 2 + (p.flags & 16 ? 1.1 : 2.2); // RF.SIDEWALK: trees in the sidewalk, near the curb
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
          for (let side = 1; side >= -1; side -= 2) {
            const x = ax + ux * d + uz * off * side;
            const z = az + uz * d - ux * off * side;
            if (x < x0 || x >= x0 + BLOCK || z < z0 || z >= z0 + BLOCK) continue;
            const h = hash2(Math.round(x * 3), Math.round(z * 3));
            if ((h & 1023) / 1023 > 0.3) continue;
            if (maskAt && maskAt(x, z)) continue;
            if (blocked && blocked(x, z)) continue;
            if (onRoad(x, z, 0.4)) continue;
            const info = SPECIES_INFO[SPECIES.STREET];
            push(x, z, SPECIES.STREET, info.h[0] + (info.h[1] - info.h[0]) * ((h >>> 12) & 255) / 255, h);
          }
        }
      }
      yield;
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

/**
 * Generates the trees of one 200 m block in one go (see generateBlockSteps).
 * @returns {Float32Array} 8 floats per tree: x, y, z, height, species, rotation, tint, keep-hash
 */
export function generateBlock(bx, bz, src) {
  const g = generateBlockSteps(bx, bz, src);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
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

export function createTreeMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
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
flat varying float vTint;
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
      .replace('#include <common>', '#include <common>\nflat varying float vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.78 + 0.44 * vTint;');
  };
  mat.customProgramCacheKey = () => 'city-trees-v2';
  return mat;
}

/**
 * Far trees: screen-aligned (spherical) billboards pivoting on the crown centre, so canopies stay
 * round from above (a vertical cylindrical billboard would collapse to a line from an aircraft).
 * The crown silhouette and a sphere normal are procedural, lit by the scene lights like the 3D trees.
 */
export function createImpostorMaterial(uniforms) {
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
uniform vec3 uCrown[${SPECIES_COUNT}];
varying vec2 vQ;
flat varying float vSp;
flat varying float vTint;
${SWAY_GLSL}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        // camera right / up in world space (rows of the view matrix): screen-aligned quad
        `vec3 camR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
vec3 camU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
vec3 objectNormal = normalize(cross(camR, camU));`,
      )
      .replace(
        '#include <begin_vertex>',
        `int spi = int(iData.x + 0.5);
vec3 cr = uCrown[0];
for (int i = 1; i < ${SPECIES_COUNT}; i++) { if (i == spi) cr = uCrown[i]; }
float h = iPos.w;
float halfW = cr.y * 1.12;
// quad: position.x -0.5..0.5, position.y 0..1 (ground → top); pivot at the crown centre
vQ = vec2(position.x * 2.0 * halfW, position.y);
vec3 pivot = iPos.xyz + vec3(0.0, cr.x * h, 0.0);
vec3 transformed = pivot + camR * (vQ.x * h) + camU * ((position.y - cr.x) * h);
transformed = treeSway(transformed - iPos.xyz, position.y, iData.w, h) + iPos.xyz;
vSp = iData.x;
vTint = iData.z;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCrown[${SPECIES_COUNT}];
uniform vec3 uFol[${SPECIES_COUNT}];
uniform vec3 uTrunk[${SPECIES_COUNT}];
varying vec2 vQ;
flat varying float vSp;
flat varying float vTint;
float impHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  int sp = int(vSp + 0.5);
  vec3 cr = uCrown[0]; vec3 fc = uFol[0]; vec3 tc = uTrunk[0];
  for (int i = 1; i < ${SPECIES_COUNT}; i++) { if (i == sp) { cr = uCrown[i]; fc = uFol[i]; tc = uTrunk[i]; } }
  vec2 dC = vec2(vQ.x / cr.y, (vQ.y - cr.x) / cr.z);
  float ang = atan(dC.y, dC.x);
  float lumpy = 0.1 * sin(ang * 5.0 + vTint * 20.0) + 0.06 * sin(ang * 11.0 + vTint * 7.0);
  float rC = length(dC);
  float crownMask = step(rC, 1.0 + lumpy);
  float trunkMask = step(abs(vQ.x), 0.03) * step(vQ.y, cr.x);
  if (crownMask + trunkMask < 0.5) discard;
  float speck = 0.86 + 0.28 * impHash(floor(vQ * 14.0) + vTint * 13.0);
  diffuseColor.rgb = crownMask > 0.5 ? fc * speck * (0.78 + 0.44 * vTint) : tc;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
  // sphere normal of the crown in view space (dome lit by the sun / sky)
  if (crownMask > 0.5) {
    vec2 sn = clamp(dC / (1.0 + lumpy), -1.0, 1.0);
    normal = normalize(vec3(sn.x * 0.8, sn.y * 0.8 + 0.25, sqrt(max(0.0, 1.0 - dot(sn, sn))) + 0.35));
  }`,
      );
  };
  mat.customProgramCacheKey = () => 'city-tree-impostor-v2';
  return mat;
}

const _m4 = new THREE.Matrix4();
const _sphere = new THREE.Sphere();
const _fwd = new THREE.Vector3();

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
      m.visible = false;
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
    im.visible = false;
    this.group.add(im);
    this.far = { mesh: im, geo: q, iPos, iData, cap: MAX_INSTANCES, n: 0 };
    // staging lists for the resumable assembly (published in one copy when complete)
    this._stage = {
      nearN: new Int32Array(this.near.length),
      nearPos: this.near.map((t) => new Float32Array(t.cap * 4)),
      nearData: this.near.map((t) => new Float32Array(t.cap * 4)),
      farPos: new Float32Array(MAX_INSTANCES * 4),
      farData: new Float32Array(MAX_INSTANCES * 4),
    };
    this._frustum = new THREE.Frustum();
    this._gen = null; // block being generated { b, it, ms }
    this._asm = null; // running assembly (generator)
    this._deadline = 0;
    this._queue = [];
    this._camX = NaN;
    this._camY = NaN;
    this._camZ = NaN;
    this._fwd = new THREE.Vector3(0, 0, -1);
    this._dirty = true;
    this._r3d = lod.trees3d;
    // a slightly wider culling camera: trees just outside the view are already there when it turns
    this._cullCam = new THREE.PerspectiveCamera();
    this.stats = { blocks: 0, near: 0, far: 0, genMs: 0, assembleMs: 0 };
  }

  setLod(lod) {
    this.lod = lod;
    this._r3d = lod.trees3d;
    this._camX = NaN;
  }

  /** Forget generated blocks (e.g. exclusions/roads changed). */
  invalidate() {
    this.blocks.clear();
    this._gen = null;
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

  /**
   * Rebuilds the instance lists (3D near / impostor far) for the current camera, RESUMABLY: blocks
   * are written into staging arrays, a few at a time between deadline checks, and the finished
   * lists are copied into the instance attributes in one go (the previous lists stay on screen
   * meanwhile). ~1000 blocks / up to ~300k candidates within the tree radius at high quality.
   */
  *_assembleSteps(camera, pos) {
    const t0 = performance.now();
    let work = 0;
    const cx = pos.x;
    const cy = pos.y;
    const cz = pos.z;
    const R = this.lod.trees;
    const r3 = this._r3d;
    const r3sq = r3 * r3;
    // culling frustum (fov + 20 %, the pose at the start of the assembly)
    let frustum = null;
    if (camera.isPerspectiveCamera) {
      const cc = this._cullCam;
      cc.fov = Math.min(170, camera.fov * 1.2);
      cc.aspect = camera.aspect;
      cc.near = 1;
      cc.far = R + 400;
      cc.updateProjectionMatrix();
      camera.updateMatrixWorld();
      _m4.multiplyMatrices(cc.projectionMatrix, camera.matrixWorldInverse);
      frustum = this._frustum.setFromProjectionMatrix(_m4);
    }
    const st = this._stage;
    const nearN = st.nearN.fill(0);
    let farN = 0;
    let n3 = 0;
    const farCap = this.far.cap;
    const heightAt = this.src.heightAt;
    let k = 0;
    for (const b of this.blocks.values()) {
      if ((++k & 3) === 0 && performance.now() > this._deadline) {
        work += performance.now() - t0;
        yield;
      }
      const bcx = (b.bx + 0.5) * BLOCK;
      const bcz = (b.bz + 0.5) * BLOCK;
      const bd = Math.hypot(cx - bcx, cz - bcz);
      if (bd > R + BLOCK || !b.data.length) continue;
      if (frustum) {
        if (b.y === undefined) b.y = heightAt(bcx, bcz);
        _sphere.center.set(bcx, b.y + 10, bcz);
        _sphere.radius = BLOCK * 0.75 + 40;
        if (!frustum.intersectsSphere(_sphere)) continue;
      }
      const a = b.data;
      for (let i = 0; i < a.length; i += 8) {
        const x = a[i];
        const z = a[i + 2];
        const dx = x - cx;
        const dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2);
        // density falls off with distance; survivors grow a bit to keep the canopy closed
        const keep = d < 900 ? 1 : Math.max(0.3, 1 - ((d - 900) / (R - 900)) * 0.7);
        if (a[i + 7] > keep) continue;
        const sp = a[i + 4];
        const dy = a[i + 1] - cy;
        let P, D, k4;
        let hgt = a[i + 3];
        if (d2 + dy * dy < r3sq) {
          if (nearN[sp] >= this.near[sp].cap) continue;
          k4 = nearN[sp]++ * 4;
          P = st.nearPos[sp];
          D = st.nearData[sp];
          n3++;
        } else {
          if (farN >= farCap - n3) continue;
          if (keep < 1) hgt *= Math.min(1.45, 1 / Math.sqrt(keep));
          k4 = farN++ * 4;
          P = st.farPos;
          D = st.farData;
        }
        P[k4] = x;
        P[k4 + 1] = a[i + 1];
        P[k4 + 2] = z;
        P[k4 + 3] = hgt;
        D[k4] = sp;
        D[k4 + 1] = a[i + 5];
        D[k4 + 2] = a[i + 6];
        D[k4 + 3] = a[i + 7];
      }
    }
    // publish (a few typed-array copies)
    const near = this.near;
    for (let sp = 0; sp < near.length; sp++) {
      const t = near[sp];
      const n = nearN[sp];
      t.n = n;
      t.iPos.array.set(st.nearPos[sp].subarray(0, n * 4));
      t.iData.array.set(st.nearData[sp].subarray(0, n * 4));
      t.geo.instanceCount = n;
      t.iPos.clearUpdateRanges?.();
      t.iData.clearUpdateRanges?.();
      t.iPos.addUpdateRange?.(0, n * 4);
      t.iData.addUpdateRange?.(0, n * 4);
      t.iPos.needsUpdate = true;
      t.iData.needsUpdate = true;
      t.mesh.visible = n > 0;
    }
    const far = this.far;
    far.n = farN;
    far.iPos.array.set(st.farPos.subarray(0, farN * 4));
    far.iData.array.set(st.farData.subarray(0, farN * 4));
    far.geo.instanceCount = farN;
    far.iPos.clearUpdateRanges?.();
    far.iData.clearUpdateRanges?.();
    far.iPos.addUpdateRange?.(0, farN * 4);
    far.iData.addUpdateRange?.(0, farN * 4);
    far.iPos.needsUpdate = true;
    far.iData.needsUpdate = true;
    far.mesh.visible = farN > 0;
    // adapt the 3D radius to the 3D budget
    if (n3 > MAX_3D * 0.95) this._r3d = Math.max(120, r3 * 0.85);
    else if (n3 < MAX_3D * 0.6 && r3 < this.lod.trees3d) this._r3d = Math.min(this.lod.trees3d, r3 * 1.1);
    this.stats.near = n3;
    this.stats.far = farN;
    this.stats.assembleMs = work + (performance.now() - t0);
  }

  /** Synchronous assembly (tests / tools). */
  _assemble(camera, pos) {
    this._deadline = Infinity;
    const g = this._assembleSteps(camera, pos);
    while (!g.next().done);
  }

  /**
   * @param {number} dt
   * @param {THREE.Camera|{position:THREE.Vector3}} camera the render camera (frustum-culled assembly)
   * @param {number} wind sway strength
   * @param {THREE.Vector3} [pos] camera world position (default camera.position)
   * @param {number} [budgetMs] main-thread time for block generation + assembly this frame
   */
  update(dt, camera, wind = 1, pos = camera.position, budgetMs = 2.5) {
    this.uniforms.uTreeTime.value += dt;
    this.uniforms.uWind.value = wind;
    const p = pos;
    const cx = p.x;
    const cz = p.z;
    if (!(Math.hypot(cx - this._camX, cz - this._camZ) < 60)) {
      this._camX = cx;
      this._camZ = cz;
      this._plan(cx, cz);
      this._dirty = true;
    }
    if (!(Math.abs(p.y - this._camY) < 40)) {
      this._camY = p.y;
      this._dirty = true;
    }
    // re-cull when the view direction changed noticeably
    if (camera.getWorldDirection) {
      camera.getWorldDirection(_fwd);
      if (_fwd.dot(this._fwd) < 0.995) {
        this._fwd.copy(_fwd);
        this._dirty = true;
      }
    }
    const t0 = performance.now();
    this._deadline = t0 + budgetMs;
    // block generation: resumable, row by row, nearest block first
    let added = 0;
    while (performance.now() < this._deadline) {
      if (!this._gen) {
        if (!this._queue.length) break;
        const b = this._queue.shift();
        if (this.blocks.has(b.k)) continue;
        this._gen = { b, it: generateBlockSteps(b.bx, b.bz, this.src), ms: 0 };
      }
      const s = performance.now();
      const r = this._gen.it.next();
      const g = this._gen;
      g.ms += performance.now() - s;
      if (r.done) {
        this.stats.genMs += g.ms;
        if (g.ms > (this.stats.genMax ?? 0)) this.stats.genMax = g.ms;
        this.blocks.set(g.b.k, { bx: g.b.bx, bz: g.b.bz, data: r.value });
        this._gen = null;
        added++;
      }
    }
    this.stats.blocks = this.blocks.size;
    if (added) this._dirty = true;
    // reassemble at most ~5×/s while streaming / moving (resumable, shares the frame budget)
    this._sinceAssemble = (this._sinceAssemble ?? 0) + dt;
    if (!this._asm && this._dirty && (this._sinceAssemble > 0.2 || (!this._queue.length && !this._gen) || dt === 0)) {
      this._asm = this._assembleSteps(camera, p);
      this._dirty = false;
      this._sinceAssemble = 0;
    }
    if (this._asm) {
      // at least one step per frame so an assembly always progresses
      this._deadline = Math.max(this._deadline, performance.now() + 0.5);
      if (this._asm.next().done) this._asm = null;
      while (this._asm && performance.now() < this._deadline) if (this._asm.next().done) this._asm = null;
    }
  }

  /** Blocks waiting / being generated + a pending or running assembly (0 = settled). */
  get backlog() {
    return this._queue.length + (this._gen ? 1 : 0) + (this._asm ? 1 : 0) + (this._dirty ? 1 : 0);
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
