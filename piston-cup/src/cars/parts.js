// Static non-livery parts merged into ONE geometry per archetype/level (multi-part material via aPart).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getArchetype, WHEEL } from './archetypes.js';
import { PART, tagPart } from './wheels.js';

const cache = new Map();

function extrudeX(shapePts, x0, x1, bevel = 0.004, part = PART.BLACK, curveSeg = 6) {
  // shape in (z, y) extruded along X from x0 to x1
  const s = new THREE.Shape(shapePts.map(([z, y]) => new THREE.Vector2(z, y)));
  const depth = Math.abs(x1 - x0) - 2 * bevel;
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: curveSeg });
  // shape (u=z, v=y), extrusion +Zlocal -> world: x = x0 + bevel + zl, y = v, z = u
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i), w = p.getZ(i);
    p.setXYZ(i, Math.min(x0, x1) + bevel + w, v, u);
    const nu = n.getX(i), nv = n.getY(i), nw = n.getZ(i);
    n.setXYZ(i, nw, nv, nu);
  }
  // the axis swap mirrors handedness -> flip winding
  flipWinding(g);
  return tagPart(g, part);
}
function flipWinding(g) {
  if (g.index) { const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } return; }
  const n = g.attributes.position.count;
  for (const key of Object.keys(g.attributes)) {
    const A = g.attributes[key].array, k = g.attributes[key].itemSize;
    for (let i = 0; i < n; i += 3) for (let j = 0; j < k; j++) { const t = A[i * k + j]; A[i * k + j] = A[(i + 1) * k + j]; A[(i + 1) * k + j] = t; }
  }
}
function cyl(r0, r1, len, seg, part, axis = 'x') {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1, false);
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return tagPart(g, part);
}
function box(w, h, d, part) { return tagPart(new THREE.BoxGeometry(w, h, d), part); }

export function partsGeometry(archName, level = 'hi') {
  const k = archName + ':' + level;
  if (cache.has(k)) return cache.get(k);
  const a = getArchetype(archName);
  const L = [];
  const lo = level === 'lo';
  const seg = lo ? 6 : level === 'mid' ? 10 : 16;
  // ---- front splitter (thin black blade following the nose plan shape)
  if (a.name !== 'superbird') {
    const zF = a.zF, n = lo ? 4 : 10;
    const pts = [];
    const z0 = zF - 0.42;
    for (let i = 0; i <= n; i++) { const z = z0 + ((zF + 0.035 - z0) * i) / n; const w = Math.min(a.hw(Math.min(z, zF)) - 0.03, 0.93) * (z > zF ? 1 - (z - zF) * 2.2 : 1); pts.push([w, z]); }
    const shape = [...pts.map(([w, z]) => [z, w]), ...pts.reverse().map(([w, z]) => [z, -w])];
    // shape in (z, x) extruded along y: build manually as an extrudeX in a rotated frame
    const s = new THREE.Shape(shape.map(([z, x]) => new THREE.Vector2(z, x)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 4 });
    const p = g.attributes.position, nn = g.attributes.normal;
    const yb = a.floor(zF) - 0.035;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), w = p.getZ(i); p.setXYZ(i, v, yb + w, u); const nu = nn.getX(i), nv = nn.getY(i), nw = nn.getZ(i); nn.setXYZ(i, nv, nw, nu); }
    L.push(tagPart(g, PART.BLACK));
    // splitter supports
    if (!lo) for (const x of [-0.45, 0.45]) { const b = box(0.012, 0.06, 0.012, PART.BLACK); b.translate(x, yb + 0.03, zF - 0.02); L.push(b); }
  } else {
    // Superbird: chin spoiler under the nose cone
    const zF = a.zF, yb = a.floor(zF) - 0.02;
    L.push(extrudeX([[zF - 0.55, yb], [zF - 0.02, yb], [zF - 0.04, yb + 0.03], [zF - 0.55, yb + 0.05]], -0.42, 0.42, 0.004, PART.BLACK));
  }
  // ---- rear diffuser fins + valance
  {
    const zR = a.zR, yb = a.floor(zR + 0.15);
    for (const x of lo ? [-0.3, 0.3] : [-0.6, -0.3, 0, 0.3, 0.6]) {
      L.push(extrudeX([[zR + 0.5, a.floor(zR + 0.5) + 0.005], [zR + 0.06, yb - 0.035], [zR + 0.06, yb + 0.02], [zR + 0.5, a.floor(zR + 0.5) + 0.025]], x - 0.005, x + 0.005, 0, PART.BLACK));
    }
  }
  // ---- side exhaust (right side, ahead of the rear wheel)
  {
    const z = WHEEL.zR + a.arch.rz + 0.14, x = -(a.hw(z) - 0.03);
    for (const dz of [0, 0.085]) {
      const p1 = cyl(0.034, 0.034, 0.1, seg, PART.EXHAUST); p1.translate(x - 0.02, a.floor(z) + 0.075, z + dz); L.push(p1);
      if (!lo) { const p2 = cyl(0.026, 0.026, 0.1, seg, PART.BLACK); p2.translate(x - 0.025, a.floor(z) + 0.075, z + dz); L.push(p2); }
    }
  }
  // ---- tow hooks (front + rear, small loops)
  if (!lo) {
    for (const [z, y, dir] of [[a.zF - 0.02, a.floor(a.zF) + 0.06, 1], [a.zR + 0.03, a.floor(a.zR) + 0.03, -1]]) {
      const t = new THREE.TorusGeometry(0.03, 0.007, 6, 12); t.rotateY(Math.PI / 2); t.translate(-0.3, y, z + dir * 0.02);
      L.push(tagPart(t, PART.CHROME));
    }
  }
  // ---- roof antenna (right rear of the roof)
  if (!lo) {
    const z = a.zRoofBack + 0.18, y = a.top(z);
    const ant = cyl(0.003, 0.004, 0.32, 5, PART.BLACK, 'y'); ant.rotateX(-0.35); ant.translate(-0.3, y + 0.14, z - 0.05); L.push(ant);
  }
  // ---- Superbird: tall rear wing on two swept uprights + front fender scoops
  if (a.wing) {
    const w = a.wing;
    const top = w.top, xu = 0.80;
    const zb0 = -1.86, zb1 = -2.36, yb = a.deck(-2.1) - 0.01;
    const up = [[zb0, yb], [zb1, yb - 0.01], [w.z - 0.2, top - 0.04], [w.z + 0.14, top - 0.03], [w.z + 0.1, top - 0.12], [zb0 + 0.02, yb + 0.12]];
    for (const s of [1, -1]) L.push(extrudeX(up, s * xu - 0.018, s * xu + 0.018, 0.006, PART.BODY));
    const ch = w.chord, zc = w.z, tth = 0.045;
    const foil = [];
    const nf = lo ? 6 : 14;
    for (let i = 0; i <= nf; i++) { const t = i / nf; foil.push([zc + ch / 2 - t * ch, top - 0.03 + tth * 0.5 * Math.sin(Math.PI * Math.pow(t, 0.7)) - t * 0.03]); }
    for (let i = nf; i >= 0; i--) { const t = i / nf; foil.push([zc + ch / 2 - t * ch, top - 0.03 - tth * 0.25 * Math.sin(Math.PI * Math.pow(t, 0.7)) - t * 0.03]); }
    L.push(extrudeX(foil, -w.span / 2, w.span / 2, 0.004, PART.BODY));
    // gurney strip
    L.push(extrudeX([[zc - ch / 2 + 0.005, top - 0.065], [zc - ch / 2 - 0.006, top - 0.065], [zc - ch / 2 - 0.006, top - 0.02], [zc - ch / 2 + 0.005, top - 0.03]], -w.span / 2 + 0.03, w.span / 2 - 0.03, 0, PART.BLACK));
    // fender scoops (rear-facing) on top of the front fenders
    for (const s of [1, -1]) {
      const z = WHEEL.zF + 0.12, y = a.belt(z) - 0.012, x = s * 0.8;
      L.push(extrudeX([[z + 0.16, y], [z - 0.08, y], [z - 0.08, y + 0.045], [z + 0.0, y + 0.042]], x - 0.055, x + 0.055, 0.006, PART.BODY));
      L.push(extrudeX([[z - 0.078, y + 0.008], [z - 0.084, y + 0.008], [z - 0.084, y + 0.038], [z - 0.078, y + 0.038]], x - 0.045, x + 0.045, 0, PART.BLACK));
    }
  }
  const geo = mergeGeometries(L, false);
  geo.computeBoundingSphere();
  cache.set(k, geo);
  return geo;
}
