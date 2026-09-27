// Small instanced props shared by the city and the countryside: trees (broadleaf and conifer), parked cars, trucks.
import * as THREE from 'three';
import { reg } from '../core/materials.js';
import { Batch } from './buildings.js';

function colored(geo, fn) {       // bake a per-vertex colour (e.g. crown shading darker inside and underneath)
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const [r, gg, b] = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
function merge(list) {
  const P = [], N = [], C = [];
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.getX(i), c.getY(i), c.getZ(i)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const trunkCol = () => [0.075, 0.06, 0.045];
/** broadleaf: trunk + three overlapping crown lobes (≈ 10 m tall at scale 1) */
function broadleaf() {
  const trunk = colored(new THREE.CylinderGeometry(0.17, 0.28, 3.4, 6).translate(0, 1.7, 0), trunkCol);
  const lobe = (r, x, y, z) => colored(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.85, 1).translate(x, y, z), (px, py, pz) => {
    const shade = 0.55 + 0.45 * Math.min(1, Math.max(0, (py - 3) / 6)); const rim = 0.85 + 0.15 * Math.min(1, Math.hypot(px - x, pz - z) / r);
    const k = shade * rim; return [0.07 * k, 0.12 * k, 0.04 * k]; });
  return merge([trunk, lobe(2.6, 0, 6.3, 0), lobe(2.1, 1.3, 5.2, 0.6), lobe(2.0, -1.1, 5.4, -0.7)]);
}
/** conifer: trunk + three stacked cones (≈ 14 m tall at scale 1) */
function conifer() {
  const trunk = colored(new THREE.CylinderGeometry(0.14, 0.26, 4, 6).translate(0, 2, 0), trunkCol);
  const cone = (r, h, y) => colored(new THREE.ConeGeometry(r, h, 8, 1).translate(0, y, 0), (px, py) => { const k = 0.6 + 0.4 * Math.min(1, Math.max(0, (py - 2) / 12)); return [0.035 * k, 0.07 * k, 0.035 * k]; });
  return merge([trunk, cone(2.6, 6.5, 5.2), cone(2.0, 5.2, 8.2), cone(1.3, 4.2, 11.2)]);
}
function carGeo() {
  const part = (g, col) => colored(g, () => col);
  return merge([part(new THREE.BoxGeometry(1.78, 0.62, 4.4).translate(0, 0.62, 0), [1, 1, 1]), part(new THREE.BoxGeometry(1.6, 0.5, 2.3).translate(0, 1.18, 0.2), [0.12, 0.14, 0.16]),
    part(new THREE.BoxGeometry(1.66, 0.3, 3.9).translate(0, 0.2, 0), [0.06, 0.06, 0.06])]);
}
function truckGeo() {
  const part = (g, col) => colored(g, () => col);
  return merge([part(new THREE.BoxGeometry(2.5, 2.7, 13.6).translate(0, 2.55, 1.4), [1, 1, 1]), part(new THREE.BoxGeometry(2.5, 2.9, 2.4).translate(0, 1.95, -6.7), [0.8, 0.8, 0.82]),
    part(new THREE.BoxGeometry(2.4, 0.6, 16).translate(0, 0.5, 0), [0.08, 0.08, 0.08])]);
}
const vcMat = (rough, metal, key) => reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal }), null, key);
const leafMat = vcMat(0.9, 0, 'vc');
export const P = {
  tree: new Batch('trees', broadleaf(), leafMat, { cell: 800, dist: 3600 }),
  conifer: new Batch('conifers', conifer(), leafMat, { cell: 800, dist: 3600 }),
  car: new Batch('parked cars', carGeo(), vcMat(0.32, 0.55, 'vc-car'), { cell: 800, dist: 2400 }),
  truck: new Batch('trucks', truckGeo(), vcMat(0.5, 0.3, 'vc-truck'), { cell: 1500, dist: 4000 }),
};
const GREENS = [new THREE.Color(1, 1, 1), new THREE.Color(1.15, 1.1, 0.85), new THREE.Color(0.85, 1.0, 0.9), new THREE.Color(1.25, 1.12, 0.8), new THREE.Color(0.9, 0.95, 1.05)];
/** a tree at (x,y,z); k = size factor */
export function tree(x, y, z, k, rng, conif = false) {
  const c = GREENS[Math.floor(rng.f() * GREENS.length)];
  (conif ? P.conifer : P.tree).add(x, y, z, rng.f() * Math.PI * 2, k, k * (0.85 + rng.f() * 0.35), k, c);
}
