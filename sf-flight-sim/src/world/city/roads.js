// Major roads: real Overture/OSM carriageways (src/data/roads.js) as thin ribbons draped on the
// terrain, with street lights that glow at night.
//  - level 0 (motorway … secondary): 4 km buckets, drawn to ~22 km
//  - level 1 (tertiary + SF residential streets): 2 km buckets, drawn to ~3.5 km
// Tunnels and the modelled landmark bridges are skipped; other bridges over water get a simple
// deck on piers, overpasses on land are draped. Log-depth safe depth bias (polygonOffset does
// nothing when the shader writes gl_FragDepth).
import * as THREE from 'three';
import { LightPoints } from './lightPoints.js';
import { nearLandmarkBridge } from '../landmarks/exclusions.js';

const RANGE = { high: [22000, 3600], medium: [16000, 2800], low: [10000, 2000] };
const BUCKET = [4000, 2000];
const STEP = 22; // max ribbon segment length (m)
const LIFT = 0.35;

// sRGB colours per class (motorway, trunk, primary, secondary, tertiary, residential)
const CLASS_COLOR = [0x55575a, 0x55575a, 0x4c4e51, 0x4a4c4f, 0x4a4b4d, 0x505153].map((h) => new THREE.Color(h));
const LIGHT_EVERY = [42, 45, 50, 60, 75, 90];
const SODIUM = [1.25, 0.58, 0.19];
const WARM = [0.95, 0.66, 0.36];

function roadMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.userData.night = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDepthBias = { value: 4e-6 };
    shader.uniforms.uNight = mat.userData.night;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <logdepthbuf_pars_fragment>', '#include <logdepthbuf_pars_fragment>\nuniform float uDepthBias;\nuniform float uNight;')
      .replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n#if defined( USE_LOGDEPTHBUF )\n\tgl_FragDepth -= uDepthBias;\n#endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * 0.06 * uNight;');
  };
  mat.customProgramCacheKey = () => 'sf-roads';
  return mat;
}

/**
 * @param {object} ctx
 * @param {THREE.Object3D} root
 * @param {{data?:object}} [opts]
 */
export async function initRoads(ctx, root, opts = {}) {
  let data = opts.data ?? null;
  if (!data) {
    const mod = await import('../../data/roads.js');
    data = await mod.loadRoads(ctx.dataUrl('roads.bin'));
  }
  const terrain = ctx.world.terrain;
  const gh = (x, z) => {
    const h = terrain ? terrain.getHeight(x, z) : 0;
    return Number.isFinite(h) ? h : 0;
  };
  const buckets = new Map();
  const bucket = (level, x, z) => {
    const s = BUCKET[level];
    const key = `${level}:${Math.floor(x / s)}:${Math.floor(z / s)}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { level, pos: [], col: [], idx: [], minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, mesh: null }));
    return b;
  };
  const lights = new LightPoints();
  const { xs, zs, start, length, cls, isBridge, isTunnel } = data;
  const halfW = [7, 6, 5.5, 4.5, 4, 3.5];
  let segs = 0;
  // scratch arrays for one resampled polyline
  const px = [];
  const pz = [];
  for (let i = 0; i < data.count; i++) {
    if (isTunnel[i]) continue;
    const c = cls[i];
    const s0 = start[i];
    const n = length[i];
    const mid = s0 + (n >> 1);
    const bridge = isBridge[i] === 1;
    if (bridge && (nearLandmarkBridge(xs[s0], zs[s0]) || nearLandmarkBridge(xs[mid], zs[mid]) || nearLandmarkBridge(xs[s0 + n - 1], zs[s0 + n - 1]))) continue;
    // resample to <= STEP metre segments
    px.length = 0;
    pz.length = 0;
    for (let k = 0; k < n; k++) {
      const x = xs[s0 + k];
      const z = zs[s0 + k];
      if (k > 0) {
        const x0 = px[px.length - 1];
        const z0 = pz[pz.length - 1];
        const d = Math.hypot(x - x0, z - z0);
        if (d < 0.5) continue;
        const m = Math.ceil(d / STEP);
        for (let j = 1; j < m; j++) {
          px.push(x0 + ((x - x0) * j) / m);
          pz.push(z0 + ((z - z0) * j) / m);
        }
      }
      px.push(x);
      pz.push(z);
    }
    const m = px.length;
    if (m < 2) continue;
    const level = c <= 3 ? 0 : 1;
    const b = bucket(level, px[m >> 1], pz[m >> 1]);
    const hw = halfW[c];
    // over water? (bridges elsewhere in the Bay: Richmond–San Rafael, Dumbarton…)
    let wet = false;
    if (bridge) for (let k = 0; k < m; k += 3) if (gh(px[k], pz[k]) < -0.5) wet = true;
    const col = CLASS_COLOR[c];
    const base = b.pos.length / 3;
    for (let k = 0; k < m; k++) {
      // miter-ish normal: average of adjacent segment directions
      const ka = Math.max(0, k - 1);
      const kb = Math.min(m - 1, k + 1);
      let tx = px[kb] - px[ka];
      let tz = pz[kb] - pz[ka];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const nx = -tz * hw;
      const nz = tx * hw;
      const lx = px[k] + nx;
      const lz = pz[k] + nz;
      const rx = px[k] - nx;
      const rz = pz[k] - nz;
      let yl;
      let yr;
      if (wet) {
        const y = Math.max(gh(px[k], pz[k]), 0) + 9;
        yl = y;
        yr = y;
      } else {
        yl = gh(lx, lz) + LIFT;
        yr = gh(rx, rz) + LIFT;
        const yc = gh(px[k], pz[k]) + LIFT;
        if (yc > yl) yl = (yl + yc) / 2;
        if (yc > yr) yr = (yr + yc) / 2;
      }
      b.pos.push(lx, yl, lz, rx, yr, rz);
      b.col.push(col.r, col.g, col.b, col.r, col.g, col.b);
      if (lx < b.minX) b.minX = lx;
      if (lx > b.maxX) b.maxX = lx;
      if (lz < b.minZ) b.minZ = lz;
      if (lz > b.maxZ) b.maxZ = lz;
      if (k > 0) {
        const a0 = base + (k - 1) * 2;
        // left, right, left', right' — keep the ribbon facing up
        b.idx.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3);
        segs++;
      }
      if (wet && k % 3 === 0) {
        // simple pier for generic bridges over water
        const g = gh(px[k], pz[k]);
        const yp = Math.max(g, 0) + 8.6;
        const p0 = b.pos.length / 3;
        const w = 1.2;
        for (const [ox, oz] of [[-w, -w], [w, -w], [w, w], [-w, w]]) {
          b.pos.push(px[k] + ox, g, pz[k] + oz, px[k] + ox, yp, pz[k] + oz);
          b.col.push(0.45, 0.44, 0.42, 0.45, 0.44, 0.42);
        }
        for (let q = 0; q < 4; q++) {
          const a = p0 + q * 2;
          const c2 = p0 + ((q + 1) % 4) * 2;
          b.idx.push(a, c2 + 1, c2, a, a + 1, c2 + 1);
        }
      }
    }
    // street lights
    const every = LIGHT_EVERY[c];
    let acc = every * 0.5;
    for (let k = 1; k < m; k++) {
      acc += Math.hypot(px[k] - px[k - 1], pz[k] - pz[k - 1]);
      if (acc < every) continue;
      acc = 0;
      const sideSign = k % 2 ? 1 : -1;
      const tx = px[k] - px[k - 1];
      const tz = pz[k] - pz[k - 1];
      const tl = Math.hypot(tx, tz) || 1;
      const lx = px[k] + (-tz / tl) * (hw + 1) * sideSign;
      const lz = pz[k] + (tx / tl) * (hw + 1) * sideSign;
      const y = wet ? Math.max(gh(px[k], pz[k]), 0) + 16 : gh(lx, lz) + 8.5;
      lights.add(lx, y, lz, c <= 1 ? SODIUM : WARM, c <= 1 ? 3 : 2.2, 0);
    }
  }

  const mat = roadMaterial();
  const group = new THREE.Group();
  group.name = 'roads';
  for (const b of buckets.values()) {
    if (!b.idx.length) continue;
    const g = new THREE.BufferGeometry();
    const nv = b.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(nv * 3).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.raycast = () => {};
    mesh.name = `roads-L${b.level}`;
    b.mesh = mesh;
    b.pos = b.col = b.idx = null;
    group.add(mesh);
  }
  const points = lights.build('street-lights');
  group.add(points);
  root.add(group);
  const bl = [...buckets.values()].filter((b) => b.mesh);
  const cam = new THREE.Vector3();
  return {
    segments: segs,
    lights: lights.count,
    update(dt, c, night) {
      mat.userData.night.value = night;
      points.visible = night > 0.01;
      c.camera.getWorldPosition(cam);
      const R = RANGE[c.settings?.quality] ?? RANGE.high;
      for (const b of bl) {
        const dx = Math.max(b.minX - cam.x, 0, cam.x - b.maxX);
        const dz = Math.max(b.minZ - cam.z, 0, cam.z - b.maxZ);
        const d = Math.hypot(dx, dz, Math.max(0, cam.y - 300) * 0.5);
        b.mesh.visible = d < R[b.level];
      }
    },
  };
}
