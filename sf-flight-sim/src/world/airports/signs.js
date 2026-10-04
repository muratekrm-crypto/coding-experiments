// Airfield guidance signs at every runway holding position: a location panel (black, yellow
// inscription) next to the mandatory runway-holding sign (red, white inscription), on both sides of
// the taxiway, facing the taxiing aircraft. One merged mesh + one canvas atlas; internally lit at night.
import * as THREE from 'three';
import { createSignAtlas } from './glyphs.js';

const FACE_H = 0.95;
const BASE_Y = 0.35;
const DEPTH = 0.32;

export function buildSigns(renderer, fields) {
  const entries = [];
  for (const f of fields) {
    for (const h of f.data.holds ?? []) entries.push({ loc: (h.ref || '').slice(0, 3), text: h.label, h, f });
  }
  if (!entries.length) return null;
  const atlas = createSignAtlas(renderer, entries);
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  const quad = (p0, p1, p2, p3, n, uvs) => {
    const b = pos.length / 3;
    for (const p of [p0, p1, p2, p3]) pos.push(p[0], p[1], p[2]);
    for (let i = 0; i < 4; i++) nrm.push(n[0], n[1], n[2]);
    uv.push(...uvs);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const dark = [0.001, 0.001, 0.002, 0.002];
  for (const e of entries) {
    const { h, f } = e;
    const cell = atlas.cells.get(`${e.loc}|${e.text}`);
    if (!cell) continue;
    const len = FACE_H * cell.aspect * 0.82;
    const y0 = f.elevation + BASE_Y;
    const y1 = y0 + FACE_H;
    // facing the aircraft approaching the hold: normal = -taxi direction
    const fx = -h.dx;
    const fz = -h.dz;
    const rx = -fz; // right of the facing direction... (x east, z south): right of (fx, fz) = (-fz, fx)
    const rz = fx;
    for (const side of [-1, 1]) {
      const off = h.w / 2 + 9.5;
      // centre on the taxiway side, a few metres before the hold bars
      const cx = h.x - h.dz * side * off - h.dx * 3;
      const cz = h.z + h.dx * side * off - h.dz * 3;
      // viewer looks along +taxi dir, sign face spans along the viewer's left->right = (-dz, dx)·(-1)?
      // viewer's right = right of (dx, dz) = (-dz, dx) = -(rx, rz)
      const vx = -rx;
      const vz = -rz;
      const a = [cx - vx * len * 0.5, cz - vz * len * 0.5];
      const b = [cx + vx * len * 0.5, cz + vz * len * 0.5];
      const ox = fx * DEPTH * 0.5;
      const oz = fz * DEPTH * 0.5;
      // front face (toward the approaching aircraft): left edge a -> right edge b
      quad([a[0] + ox, y0, a[1] + oz], [b[0] + ox, y0, b[1] + oz], [b[0] + ox, y1, b[1] + oz], [a[0] + ox, y1, a[1] + oz], [fx, 0, fz], [cell.u0, cell.v0, cell.u1, cell.v0, cell.u1, cell.v1, cell.u0, cell.v1]);
      // back face (seen leaving the runway): same inscription, mirrored geometry so it reads correctly
      quad([b[0] - ox, y0, b[1] - oz], [a[0] - ox, y0, a[1] - oz], [a[0] - ox, y1, a[1] - oz], [b[0] - ox, y1, b[1] - oz], [-fx, 0, -fz], [cell.u0, cell.v0, cell.u1, cell.v0, cell.u1, cell.v1, cell.u0, cell.v1]);
      // top + ends (dark housing)
      quad([a[0] + ox, y1, a[1] + oz], [b[0] + ox, y1, b[1] + oz], [b[0] - ox, y1, b[1] - oz], [a[0] - ox, y1, a[1] - oz], [0, 1, 0], [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]]);
      quad([a[0] - ox, y0, a[1] - oz], [a[0] + ox, y0, a[1] + oz], [a[0] + ox, y1, a[1] + oz], [a[0] - ox, y1, a[1] - oz], [-vx, 0, -vz], [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]]);
      quad([b[0] + ox, y0, b[1] + oz], [b[0] - ox, y0, b[1] - oz], [b[0] - ox, y1, b[1] - oz], [b[0] + ox, y1, b[1] + oz], [vx, 0, vz], [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]]);
      // two legs
      for (const t of [0.2, 0.8]) {
        const lx = a[0] + (b[0] - a[0]) * t;
        const lz = a[1] + (b[1] - a[1]) * t;
        const w = 0.07;
        quad([lx - vx * w, f.elevation, lz - vz * w], [lx + vx * w, f.elevation, lz + vz * w], [lx + vx * w, y0, lz + vz * w], [lx - vx * w, y0, lz - vz * w], [fx, 0, fz], [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]]);
        quad([lx + vx * w, f.elevation, lz + vz * w], [lx - vx * w, f.elevation, lz - vz * w], [lx - vx * w, y0, lz - vz * w], [lx + vx * w, y0, lz + vz * w], [-fx, 0, -fz], [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({
    map: atlas.texture,
    emissiveMap: atlas.texture,
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.55,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'airport-signs';
  return {
    mesh,
    count: entries.length * 2,
    update(night) {
      mat.emissiveIntensity = 0.05 + 0.9 * night;
    },
    dispose() {
      g.dispose();
      mat.dispose();
      atlas.texture.dispose();
    },
  };
}
