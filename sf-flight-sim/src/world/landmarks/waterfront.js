// Ferry Building, Alcatraz (cellhouse, lighthouse, water tower), Palace of Fine Arts, Oracle Park.
import * as THREE from 'three';
import { FOOTPRINTS } from './refData.js';
import { LL } from './path.js';
import { facadeAttrs } from './kit.js';
import { footprint, frustumGeo } from './towers.js';
import { LIGHT_COLORS } from '../city/lightPoints.js';
import { STYLE } from '../city/prepare.js';

function local(c, ang) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  return (a, b) => [c.x + a * ca - b * sa, c.z + a * sa + b * ca];
}
const polyRing = (W, r, n, phase = 0) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = phase + (k / n) * Math.PI * 2;
    out.push(W(r * Math.cos(a), r * Math.sin(a)));
  }
  return out;
};

// ------------------------------------------------------------------------------------ Ferry Building
export function buildFerryBuilding({ kit, obs, lights, ground }) {
  const name = 'Ferry Building';
  const f = footprint(FOOTPRINTS.ferry);
  const W = local(f.c, f.ang);
  const g0 = Math.max(ground(f.c.x, f.c.z), 2.5);
  // which side of the long axis faces the city (Market Street)?
  const m = LL(37.7937, -122.3960);
  const bx = -Math.sin(f.ang);
  const bz = Math.cos(f.ang);
  const city = Math.sign((m.x - f.c.x) * bx + (m.z - f.c.z) * bz) || 1;
  const hall = kit.add('facade', frustumGeo(W, g0 - 3, 99, 23, g0 + 15, 99, 23));
  facadeAttrs(hall, 0xdcd5c6, STYLE.STONE, 45, 5.2, 3.4);
  kit.add('roof', frustumGeo(W, g0 + 15, 98, 22, g0 + 21, 96, 3));
  obs.box(name, f.c.x, g0 + 8, f.c.z, 200, 26, 48, -f.ang);
  // clock tower on the city side, centred on the Market Street axis
  const T = (a, b) => W(a, b + city * 16);
  const [tx, tz] = T(0, 0);
  const tiers = [
    [g0 + 15, 6.8, g0 + 44, 6.4, 'stone'],
    [g0 + 44, 7.0, g0 + 54, 7.0, 'stone'],
    [g0 + 54, 5.8, g0 + 61.5, 5.8, 'stone'],
    [g0 + 61.5, 4.6, g0 + 66.5, 4.4, 'stone'],
    [g0 + 66.5, 3.6, g0 + 71, 0.7, 'roof'],
  ];
  for (const [y0, h0, y1, h1, key] of tiers) kit.add(key, frustumGeo(T, y0, h0, h0, y1, h1, h1));
  // clock faces + belvedere openings
  for (let k = 0; k < 4; k++) {
    const ang = (k * Math.PI) / 2;
    const [cx, cz] = T(7.05 * Math.cos(ang), 7.05 * Math.sin(ang));
    kit.box('clock', cx, g0 + 49, cz, Math.abs(Math.cos(ang)) > 0.5 ? 0.3 : 5.2, 5.2, Math.abs(Math.cos(ang)) > 0.5 ? 5.2 : 0.3, -f.ang);
    for (const o of [-2.6, 0, 2.6]) {
      const along = [-Math.sin(ang), Math.cos(ang)];
      const [ox, oz] = T(5.85 * Math.cos(ang) + along[0] * o, 5.85 * Math.sin(ang) + along[1] * o);
      kit.box('black', ox, g0 + 57.5, oz, Math.abs(Math.cos(ang)) > 0.5 ? 0.3 : 1.4, 4, Math.abs(Math.cos(ang)) > 0.5 ? 1.4 : 0.3, -f.ang);
    }
  }
  kit.cyl('black', new THREE.Vector3(tx, g0 + 71, tz), new THREE.Vector3(tx, g0 + 75, tz), 0.15, 0.1, 4);
  obs.box(name, tx, g0 + 40, tz, 14, 70, 14, -f.ang);
  lights.add(tx, g0 + 75.5, tz, LIGHT_COLORS.red, 1.5, 5, 0);
  return {};
}

// ------------------------------------------------------------------------------------ Alcatraz
export function buildAlcatraz({ kit, obs, lights, ground }) {
  const name = 'Alcatraz';
  // cellhouse on its real footprint
  const f = footprint(FOOTPRINTS.cellhouse);
  let gMin = Infinity;
  for (const p of f.pts) gMin = Math.min(gMin, ground(p.x, p.z));
  const gC = Math.max(ground(f.c.x, f.c.z), 2);
  const ring = f.pts.map((p) => [p.x, p.z]);
  const cell = kit.prism('facade', ring, Math.min(gMin, gC) - 2, gC + 13.5);
  facadeAttrs(cell, 0xd8d1bf, STYLE.STONE, 33, 4.5, 2.4);
  const Wc = local(f.c, f.ang);
  kit.add('roof', frustumGeo(Wc, gC + 13.5, 30, 6, gC + 16, 28, 2));
  obs.vcyl(name, f.c.x, f.c.z, Math.sqrt(f.area / Math.PI) + 4, gMin - 2, gC + 16);
  // lighthouse
  const L = footprint(FOOTPRINTS.alcatrazLight).c;
  const gL = ground(L.x, L.z);
  const WL = local(L, 0);
  kit.loft('white', [
    { y: gL - 1, ring: polyRing(WL, 3.4, 8) },
    { y: gL + 20, ring: polyRing(WL, 2.5, 8) },
  ]);
  kit.add('black', frustumGeo(WL, gL + 20, 3.3, 3.3, gL + 20.8, 3.3, 3.3));
  kit.loft('lantern', [
    { y: gL + 20.8, ring: polyRing(WL, 1.8, 8) },
    { y: gL + 23.6, ring: polyRing(WL, 1.8, 8) },
  ], { cap: false });
  kit.cyl('black', new THREE.Vector3(L.x, gL + 23.6, L.z), new THREE.Vector3(L.x, gL + 26, L.z), 2.2, 0.25, 8);
  obs.vcyl(name, L.x, L.z, 3.5, gL - 1, gL + 26);
  lights.add(L.x, gL + 22.3, L.z, LIGHT_COLORS.white, 4, 4, 0);
  // water tower
  const Wt = footprint(FOOTPRINTS.alcatrazWater).c;
  const gW = ground(Wt.x, Wt.z);
  for (const [a, b] of [[5, 5], [-5, 5], [-5, -5], [5, -5]]) {
    kit.cyl('steelDark', new THREE.Vector3(Wt.x + a, gW - 1, Wt.z + b), new THREE.Vector3(Wt.x + a * 0.8, gW + 19, Wt.z + b * 0.8), 0.45, 0.4, 6);
  }
  kit.cyl('white', new THREE.Vector3(Wt.x, gW + 18.5, Wt.z), new THREE.Vector3(Wt.x, gW + 27.5, Wt.z), 6.4, 6.4, 16);
  kit.cyl('roof', new THREE.Vector3(Wt.x, gW + 27.5, Wt.z), new THREE.Vector3(Wt.x, gW + 30, Wt.z), 6.6, 0.4, 16);
  obs.vcyl(name, Wt.x, Wt.z, 7, gW - 1, gW + 30);
  return {};
}

// ------------------------------------------------------------------------------------ Palace of Fine Arts
export function buildPalaceOfFineArts({ kit, obs, ground }) {
  const name = 'Palace of Fine Arts';
  const f = footprint(FOOTPRINTS.palace);
  const c = f.c;
  const g0 = Math.max(ground(c.x, c.z), 2);
  const W = local(c, 0);
  // rotunda: 8 piers, arches, entablature, drum and dome
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const [x, z] = W(17 * Math.cos(a), 17 * Math.sin(a));
    kit.box('ochre', x, g0 + 10, z, 4.6, 22, 4.6, -a);
    const a2 = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const [x2, z2] = W(17 * Math.cos(a2), 17 * Math.sin(a2));
    kit.beam('ochre', new THREE.Vector3(x, g0 + 22.5, z), new THREE.Vector3(x2, g0 + 22.5, z2), 3.2, 5, null);
    kit.beam('ochre', new THREE.Vector3(x, g0 + 26.5, z), new THREE.Vector3(x2, g0 + 26.5, z2), 4.2, 3, null);
  }
  kit.loft('ochre', [
    { y: g0 + 25, ring: polyRing(W, 15.5, 16) },
    { y: g0 + 31, ring: polyRing(W, 15.5, 16) },
  ], { cap: false });
  const dome = [];
  for (let k = 0; k <= 6; k++) {
    const t = (k / 6) * (Math.PI / 2) * 0.96;
    dome.push({ y: g0 + 31 + 15.5 * Math.sin(t), ring: polyRing(W, 15.5 * Math.cos(t) + 0.01, 16) });
  }
  kit.loft('terracotta', dome, { cap: true });
  kit.cyl('ochre', new THREE.Vector3(c.x, g0 + 46, c.z), new THREE.Vector3(c.x, g0 + 49.5, c.z), 2.2, 1.4, 8);
  obs.vcyl(name, c.x, c.z, 19, g0 - 1, g0 + 49.5);
  // curved peristyle colonnades around the west side of the lagoon (concave side faces east)
  const R = 95;
  const cen = { x: c.x + R, z: c.z }; // lagoon centre east of the rotunda
  let prev = null;
  for (const sgn of [-1, 1]) {
    prev = null;
    for (let d = 14; d <= 64; d += 4.2) {
      const a = Math.PI + (sgn * d * Math.PI) / 180;
      const x = cen.x + R * Math.cos(a);
      const z = cen.z + R * Math.sin(a);
      const gy = Math.max(ground(x, z), 2);
      const big = Math.round(d / 4.2) % 5 === 0;
      if (big) kit.box('ochre', x, gy + 9, z, 4, 20, 4, -a);
      else kit.cyl('ochre', new THREE.Vector3(x, gy - 1, z), new THREE.Vector3(x, gy + 15.5, z), 1.1, 0.95, 8);
      const cur = new THREE.Vector3(x, gy + 17, z);
      if (prev) {
        kit.beam('ochre', prev, cur, 3.4, 3, null);
        obs.beam(name, new THREE.Vector3(prev.x, prev.y - 9, prev.z), new THREE.Vector3(cur.x, cur.y - 9, cur.z), 4, 20);
      }
      prev = cur;
    }
  }
  return {};
}

// ------------------------------------------------------------------------------------ Oracle Park
export function buildOraclePark({ kit, obs, lights, ground }) {
  const name = 'Oracle Park';
  const f = footprint(FOOTPRINTS.oraclePark);
  const C = f.c;
  const g0 = Math.max(ground(C.x, C.z), 1.5);
  const poly = f.pts;
  // home plate: the south-west corner (3rd & King)
  let hp = poly[0];
  for (const p of poly) if (p.z - p.x > hp.z - hp.x) hp = p;
  const dx = C.x - hp.x;
  const dz = C.z - hp.z;
  const dl = Math.hypot(dx, dz);
  const d = { x: dx / dl, z: dz / dl }; // towards centre field
  // resample the outline
  const per = [];
  let L = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    per.push(L);
    L += Math.hypot(b.x - a.x, b.z - a.z);
  }
  const N = 72;
  const outer = [];
  for (let k = 0; k < N; k++) {
    const t = (k / N) * L;
    let i = 0;
    while (i < poly.length - 1 && per[i + 1] <= t) i++;
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const segL = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const u = (t - per[i]) / segL;
    outer.push({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
  }
  const inner = [];
  const H = [];
  for (const o of outer) {
    const ox = o.x - C.x;
    const oz = o.z - C.z;
    const ol = Math.hypot(ox, oz) || 1;
    const cosPhi = -(ox * d.x + oz * d.z) / ol; // 1 behind home plate, -1 in centre field
    const w = Math.pow(0.5 + 0.5 * cosPhi, 0.8);
    const depth = Math.min(ol * 0.55, 14 + 44 * w);
    inner.push({ x: o.x - (ox / ol) * depth, z: o.z - (oz / ol) * depth });
    H.push(9 + 27 * w);
  }
  // seating bowl + outer wall
  const pos = [];
  const idx = [];
  for (let k = 0; k < N; k++) {
    pos.push(inner[k].x, g0 + 3, inner[k].z, outer[k].x, g0 + H[k], outer[k].z);
  }
  let a2 = 0;
  for (let i = 0; i < N; i++) {
    const p = outer[i];
    const q = outer[(i + 1) % N];
    a2 += p.x * q.z - q.x * p.z;
  }
  const flip = a2 > 0;
  for (let k = 0; k < N; k++) {
    const k1 = (k + 1) % N;
    const i0 = 2 * k;
    const o0 = 2 * k + 1;
    const i1 = 2 * k1;
    const o1 = 2 * k1 + 1;
    if (flip) idx.push(i0, o1, o0, i0, i1, o1);
    else idx.push(i0, o0, o1, i0, o1, i1);
  }
  const bowl = new THREE.BufferGeometry();
  bowl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bowl.setIndex(idx);
  bowl.computeVertexNormals();
  kit.add('seats', bowl);
  // outer facade (brick) as a prism ring
  for (let k = 0; k < N; k++) {
    const a = outer[k];
    const b = outer[(k + 1) % N];
    const h = (H[k] + H[(k + 1) % N]) / 2;
    const A = new THREE.Vector3(a.x, g0 - 1 + (h + 1) / 2, a.z);
    const B = new THREE.Vector3(b.x, g0 - 1 + (h + 1) / 2, b.z);
    kit.beam('brick', A, B, 1.2, h + 1, null);
    // collision: the stands between inner and outer rings
    const mi = { x: (inner[k].x + inner[(k + 1) % N].x) / 2, z: (inner[k].z + inner[(k + 1) % N].z) / 2 };
    const mo = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    obs.beam(name, new THREE.Vector3(mi.x, g0 + h / 2, mi.z), new THREE.Vector3(mo.x, g0 + h / 2, mo.z), Math.hypot(b.x - a.x, b.z - a.z) + 1, h);
  }
  // field
  kit.prism('grass', inner.map((p) => [p.x, p.z]), g0 - 1, g0 + 0.3);
  const hpF = { x: hp.x + d.x * 0, z: hp.z + d.z * 0 };
  // start the diamond just in front of the backstop (inner ring point nearest home plate)
  let best = inner[0];
  for (const p of inner) if (Math.hypot(p.x - hp.x, p.z - hp.z) < Math.hypot(best.x - hp.x, best.z - hp.z)) best = p;
  hpF.x = best.x + d.x * 9;
  hpF.z = best.z + d.z * 9;
  const Wd = local({ x: hpF.x + d.x * 20, z: hpF.z + d.z * 20 }, Math.atan2(d.z, d.x) + Math.PI / 4);
  kit.add('dirt', frustumGeo(Wd, g0 + 0.3, 18.5, 18.5, g0 + 0.36, 18.5, 18.5));
  kit.add('grass', frustumGeo(Wd, g0 + 0.36, 12.5, 12.5, g0 + 0.42, 12.5, 12.5));
  // light towers
  for (let k = 0; k < N; k += 12) {
    const o = outer[(k + 5) % N];
    const top = new THREE.Vector3(o.x, g0 + H[(k + 5) % N] + 16, o.z);
    kit.cyl('steelDark', new THREE.Vector3(o.x, g0 + H[(k + 5) % N] - 2, o.z), top, 0.8, 0.8, 6);
    kit.box('white', top.x, top.y + 2, top.z, 7, 4, 7, 0);
    obs.vcyl(name, o.x, o.z, 4, g0, top.y + 4);
    for (const off of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) lights.add(top.x + off[0], top.y + 1, top.z + off[1], LIGHT_COLORS.white, 5, 0);
  }
  return {};
}
