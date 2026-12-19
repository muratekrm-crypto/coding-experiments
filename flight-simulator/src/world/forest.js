// Streamed vegetation: forests, mountain conifers and scattered field trees are planted tile by tile around the
// camera from the same land-use map the ground is painted with, so the woods seen from 3 km are the woods you fly
// over at 100 m. Near tiles use full trees that cast shadows; farther tiles swap to low-poly crowns.
import * as THREE from 'three';
import { scene, quality } from '../core/engine.js';
import { reg } from '../core/materials.js';
import { landClass, landBlocked, SURF } from './landuse.js';
import { heightAt, mountainForest } from './terrain.js';
import { hash1 } from '../core/util.js';

const TILE = 480, SPACING = 9.5;
const RANGE = 2800, NEAR = 950, SHADOW = 800;

function colored(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function merge(list) {
  const P = [], N = [], C = [];
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.getX(i), c.getY(i), c.getZ(i)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeBoundingSphere(); return g;
}
const bark = () => [0.07, 0.055, 0.04];
/* crown normals point away from the crown centre (soft, rounded shading instead of faceted) */
function crown(r, x, y, z, detail, sy = 0.85) {
  const g = new THREE.IcosahedronGeometry(r, detail).scale(1, sy, 1).translate(x, y, z).toNonIndexed();
  const p = g.attributes.position, c = new Float32Array(p.count * 3), n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) - x, dy = (p.getY(i) - y) / sy, dz = p.getZ(i) - z, l = Math.hypot(dx, dy, dz) || 1;
    n[i * 3] = dx / l; n[i * 3 + 1] = dy / l; n[i * 3 + 2] = dz / l;
    const k = (0.55 + 0.45 * Math.min(1, Math.max(0, dy / r * 0.5 + 0.6)));
    c[i * 3] = 0.075 * k; c[i * 3 + 1] = 0.12 * k; c[i * 3 + 2] = 0.04 * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
function cone(r, h, y, seg, shade) {
  const g = new THREE.ConeGeometry(r, h, seg, 1, true).translate(0, y, 0);
  return colored(g, (px, py) => { const k = shade * (0.6 + 0.4 * Math.min(1, Math.max(0, (py - 2) / 14))); return [0.03 * k, 0.062 * k, 0.034 * k]; });
}
const GEO = {
  broadHi: merge([colored(new THREE.CylinderGeometry(0.16, 0.26, 3.6, 5, 1, true).translate(0, 1.8, 0), bark), crown(2.7, 0, 6.2, 0, 1), crown(2.0, 1.2, 5.0, 0.7, 0), crown(1.9, -1.0, 5.3, -0.8, 0)]),
  broadLo: merge([crown(2.9, 0, 5.8, 0, 0, 0.95)]),
  conHi: merge([colored(new THREE.CylinderGeometry(0.12, 0.24, 4, 5, 1, true).translate(0, 2, 0), bark), cone(2.7, 7, 5.4, 7, 1), cone(2.1, 5.6, 8.6, 7, 1.05), cone(1.3, 4.4, 11.6, 6, 1.1)]),
  conLo: merge([cone(2.6, 12.5, 7.2, 5, 1)]),
};
const mat = reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.6 }), null, 'vc');
const TINTS = [[1, 1, 1], [1.15, 1.1, 0.8], [0.85, 1, 0.9], [1.3, 1.15, 0.75], [0.9, 0.95, 1.05], [1.05, 0.95, 0.7]].map(c => new THREE.Color(...c));

const tiles = new Map();
const key = (i, j) => i * 100000 + j;
/** plant one tile: returns { broad: InstancedMesh|null, con: ... } */
function plant(i, j) {
  const x0 = i * TILE, z0 = j * TILE, lists = { broad: [], con: [] };
  const n = Math.round(TILE / SPACING);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
    const cell = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) ^ Math.imul(a * 64 + b + 1, 83492791), h1 = hash1(cell), h2 = hash1(cell + 0x9e3779b9);
    const x = x0 + (a + 0.15 + h1 * 0.7) * SPACING, z = z0 + (b + 0.15 + h2 * 0.7) * SPACING;
    const lc = landClass(x, z);
    let kind = null, s = 0.8 + h1 * 0.55;
    if (lc.forest > 0.5) kind = h2 < 0.28 ? 'con' : 'broad';
    else {
      const mf = mountainForest(x, z);
      if (mf > 0 && h2 < mf * 0.95) { kind = 'con'; s = 0.75 + h1 * 0.6; }
      else if ((lc.surf === SURF.MEADOW && h1 * h2 < 0.0035) || (lc.surf !== SURF.WATER && lc.surf !== SURF.URBAN && lc.surf !== SURF.AIRFIELD && h1 * h2 < 0.0006)) {
        if (!landBlocked(x, z, 20)) { kind = h2 < 0.08 ? 'con' : 'broad'; s = 0.9 + h1 * 0.6; }
      }
    }
    if (!kind) continue;
    lists[kind].push(x, heightAt(x, z) - 0.3, z, h2 * 6.283, s, (h1 * 977) % 1);
  }
  const out = {};
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (const k of ['broad', 'con']) {
    const L = lists[k], cnt = L.length / 6;
    if (!cnt) { out[k] = null; continue; }
    const mesh = new THREE.InstancedMesh(GEO[k + 'Lo'], mat, cnt);
    for (let t = 0; t < cnt; t++) { const o = t * 6, s = L[o + 4];
      mesh.setMatrixAt(t, m4.compose(p.set(L[o], L[o + 1], L[o + 2]), q.setFromEuler(e.set(0, L[o + 3], 0)), sc.set(s, s * (0.9 + L[o + 5] * 0.3), s)));
      const tint = TINTS[Math.floor(L[o + 5] * TINTS.length)]; mesh.setColorAt(t, col.copy(tint).multiplyScalar(0.9 + ((L[o + 5] * 7.3) % 1) * 0.2)); }
    mesh.computeBoundingSphere(); mesh.matrixAutoUpdate = false; mesh.name = 'trees'; mesh.receiveShadow = true;
    scene.add(mesh); out[k] = mesh;
  }
  return out;
}
export const forestStats = { tiles: 0, trees: 0 };
/** keep tiles planted around the camera (a few per frame), swap near tiles to full trees, drop far ones */
export function updateForest(pos, budget = 2) {
  const f = quality.detail[quality.level], R = RANGE * f, ci = Math.floor(pos.x / TILE), cj = Math.floor(pos.z / TILE), r = Math.ceil(R / TILE) + 1;
  const hgt = Math.max(0, pos.y - heightAt(pos.x, pos.z));
  if (hgt > 3500) budget = Math.min(budget, 1);
  const want = [];
  for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
    const d = Math.hypot(Math.max(0, Math.abs(pos.x - (i + 0.5) * TILE) - TILE / 2), Math.max(0, Math.abs(pos.z - (j + 0.5) * TILE) - TILE / 2));
    if (d < R + 400) want.push([d, i, j]);                    // tiles are kept a little beyond the planting range
  }
  want.sort((a, b) => a[0] - b[0]);
  let built = 0; const keep = new Set();
  for (const [d, i, j] of want) {
    const k = key(i, j); keep.add(k); let t = tiles.get(k);
    if (!t) { if (d > R || (built >= budget && budget >= 0)) continue; t = plant(i, j); tiles.set(k, t); built++; }
    const near = d < NEAR * f, shadow = d < SHADOW * f;
    for (const s of ['broad', 'con']) { const m = t[s]; if (!m) continue;
      const g = near ? GEO[s + 'Hi'] : GEO[s + 'Lo']; if (m.geometry !== g) m.geometry = g; m.castShadow = shadow; }
  }
  for (const [k, t] of tiles) if (!keep.has(k)) {
    for (const s of ['broad', 'con']) if (t[s]) { scene.remove(t[s]); t[s].dispose(); }
    tiles.delete(k);
  }
  forestStats.tiles = tiles.size;
  return built;
}
