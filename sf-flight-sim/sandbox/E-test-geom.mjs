// Agent E: winding sanity test for GeoBuilder primitives (Node): every face must point away from the centroid.
import * as THREE from 'three';
import { GeoBuilder, roundRect, circlePts } from '../src/world/landmarks/lib/geom.js';
function check(name, fn, frame) {
  const g = new GeoBuilder(); if (frame) g.setFrame(...frame); fn(g); const geo = g.build();
  const P = geo.attributes.position.array, N = geo.attributes.normal.array; const c = new THREE.Vector3();
  for (let i = 0; i < P.length; i += 3) c.add(new THREE.Vector3(P[i], P[i + 1], P[i + 2])); c.divideScalar(P.length / 3);
  let bad = 0, badN = 0, n = 0;
  for (let i = 0; i < P.length; i += 9) {
    const a = new THREE.Vector3(P[i], P[i + 1], P[i + 2]), b = new THREE.Vector3(P[i + 3], P[i + 4], P[i + 5]), d = new THREE.Vector3(P[i + 6], P[i + 7], P[i + 8]);
    const fn_ = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)); if (fn_.lengthSq() < 1e-12) continue; fn_.normalize();
    const m = a.clone().add(b).add(d).divideScalar(3); n++;
    if (fn_.dot(m.clone().sub(c)) < -1e-6) bad++;
    if (fn_.dot(new THREE.Vector3(N[i], N[i + 1], N[i + 2])) < 0) badN++;
  }
  console.log(name.padEnd(10), 'tris', n, 'inward', bad, 'normalMismatch', badN);
}
const h = (354.69 * Math.PI) / 180, ax = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)), up = new THREE.Vector3(0, 1, 0), lat = new THREE.Vector3().crossVectors(ax, up);
const fr = [new THREE.Vector3(100, 5, -30), ax, up, lat];
check('box', (g) => g.box(-1, 0, -2, 3, 5, 2), fr);
check('prism', (g) => g.prism(roundRect(5, 3, 1), 0, 4), fr);
check('prismRev', (g) => g.prism(roundRect(5, 3, 1).reverse(), 0, 4), fr);
check('loft', (g) => g.loft([{ b: 0, pts: circlePts(0, 0, 5, 12) }, { b: 10, pts: circlePts(0, 0, 3, 12) }], { smooth: true, capTop: true, capBottom: true }), fr);
check('cyl', (g) => g.cylinder([0, 0, 0], [3, 8, 1], 1, 0.5, 10, true), fr);
check('beam', (g) => g.beam([0, 0, 0], [10, 3, 2], 1, 2), fr);
