// Airfield guidance signs at every runway holding position: a location panel (black, yellow
// inscription) outboard of the mandatory runway-holding sign (red, white inscription), on both sides
// of the taxiway, facing the taxiing aircraft. The back faces (seen when leaving the runway) carry the
// designators the other way round ("28R-10L"): the left one is always the runway end to the viewer's
// left. US style: no leading zeros ("1R-19L"). One merged mesh + one canvas atlas; internally lit at night.
import * as THREE from 'three';
import { createSignAtlas } from './glyphs.js';

const FACE_H = 0.95;
const BASE_Y = 0.35;
const DEPTH = 0.32;

/** Sign inscription of a hold label: US style without leading zeros ('01R-19L' -> '1R-19L'). */
export function signText(label) {
  return String(label).replace(/(^|-)0(\d)/g, '$1$2');
}

/** The same runway seen from the other side: '10L-28R' -> '28R-10L'. */
export function reverseSignText(text) {
  return text.split('-').reverse().join('-');
}

export function buildSigns(renderer, fields) {
  const entries = [];
  for (const f of fields) {
    for (const h of f.data.holds ?? []) entries.push({ loc: (h.ref || '').slice(0, 3), text: signText(h.label), h, f });
  }
  if (!entries.length) return null;
  const atlas = createSignAtlas(renderer, [...entries, ...entries.map((e) => ({ loc: e.loc, text: reverseSignText(e.text) }))]);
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
  const darkUv = [dark[0], dark[1], dark[2], dark[1], dark[2], dark[3], dark[0], dark[3]];
  const S = FACE_H * 0.82; // metres per unit of panel aspect (panel height FACE_H, slightly condensed)
  /**
   * One sign face: panels laid out left→right as seen by the viewer looking along -n, starting at
   * point `a` and running along unit vector (vx, vz); `o` pushes the face out of the housing.
   */
  const face = (a, vx, vz, ox, oz, n, y0, y1, cells) => {
    let t = 0;
    for (const c of cells) {
      const w = c.aspect * S;
      const p0 = [a[0] + vx * t + ox, a[1] + vz * t + oz];
      const p1 = [a[0] + vx * (t + w) + ox, a[1] + vz * (t + w) + oz];
      quad([p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], n, [c.u0, c.v0, c.u1, c.v0, c.u1, c.v1, c.u0, c.v1]);
      t += w;
    }
  };
  for (const e of entries) {
    const { h, f } = e;
    const loc = e.loc ? atlas.cells.get(`loc:${e.loc}`) : null;
    const man = atlas.cells.get(`man:${e.text}`);
    if (!man) continue;
    const manBack = atlas.cells.get(`man:${reverseSignText(e.text)}`) ?? man;
    // location panel OUTBOARD of the holding-position panel on both sides (FAA AC 150/5340-18)
    const leftSign = loc ? [loc, man] : [man]; // sign left of the taxiway: outboard = viewer's left
    const rightSign = loc ? [man, loc] : [man];
    const leftBack = loc ? [loc, manBack] : [manBack];
    const rightBack = loc ? [manBack, loc] : [manBack];
    const len = (man.aspect + (loc?.aspect ?? 0)) * S;
    const y0 = f.elevation + BASE_Y;
    const y1 = y0 + FACE_H;
    // facing the aircraft approaching the hold: normal = -taxi direction
    const fx = -h.dx;
    const fz = -h.dz;
    // the approaching viewer's right = right of the taxi direction (x east, z south) = (-dz, dx)
    const vx = -h.dz;
    const vz = h.dx;
    for (const side of [-1, 1]) {
      // side -1 = left of the taxiing aircraft, +1 = right
      const off = h.w / 2 + 9.5;
      // centre on the taxiway side, a few metres before the hold bars
      const cx = h.x + vx * side * off - h.dx * 3;
      const cz = h.z + vz * side * off - h.dz * 3;
      const a = [cx - vx * len * 0.5, cz - vz * len * 0.5];
      const b = [cx + vx * len * 0.5, cz + vz * len * 0.5];
      const ox = fx * DEPTH * 0.5;
      const oz = fz * DEPTH * 0.5;
      // front face (toward the approaching aircraft), left edge a -> right edge b
      face(a, vx, vz, ox, oz, [fx, 0, fz], y0, y1, side < 0 ? leftSign : rightSign);
      // back face (seen leaving the runway): from behind this sign sits on the other side of the
      // taxiway, so its location panel is outboard the other way, and the runway ends swap sides;
      // left edge is b for that viewer
      face(b, -vx, -vz, -ox, -oz, [-fx, 0, -fz], y0, y1, side < 0 ? rightBack : leftBack);
      // top + ends (dark housing)
      quad([a[0] + ox, y1, a[1] + oz], [b[0] + ox, y1, b[1] + oz], [b[0] - ox, y1, b[1] - oz], [a[0] - ox, y1, a[1] - oz], [0, 1, 0], darkUv);
      quad([a[0] - ox, y0, a[1] - oz], [a[0] + ox, y0, a[1] + oz], [a[0] + ox, y1, a[1] + oz], [a[0] - ox, y1, a[1] - oz], [-vx, 0, -vz], darkUv);
      quad([b[0] + ox, y0, b[1] + oz], [b[0] - ox, y0, b[1] - oz], [b[0] - ox, y1, b[1] - oz], [b[0] + ox, y1, b[1] + oz], [vx, 0, vz], darkUv);
      // two legs
      for (const t of [0.2, 0.8]) {
        const lx = a[0] + (b[0] - a[0]) * t;
        const lz = a[1] + (b[1] - a[1]) * t;
        const w = 0.07;
        quad([lx - vx * w, f.elevation, lz - vz * w], [lx + vx * w, f.elevation, lz + vz * w], [lx + vx * w, y0, lz + vz * w], [lx - vx * w, y0, lz - vz * w], [fx, 0, fz], darkUv);
        quad([lx + vx * w, f.elevation, lz + vz * w], [lx - vx * w, f.elevation, lz - vz * w], [lx - vx * w, y0, lz - vz * w], [lx + vx * w, y0, lz + vz * w], [-fx, 0, -fz], darkUv);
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
