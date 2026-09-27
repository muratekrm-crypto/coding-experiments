// Skyline icons: Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower.
// Positions/orientations come from the real footprints (refData.js).
import * as THREE from 'three';
import { FOOTPRINTS } from './refData.js';
import { toLocalPts, LL } from './path.js';
import { facadeAttrs } from './kit.js';
import { LIGHT_COLORS } from '../city/lightPoints.js';
import { STYLE } from '../city/prepare.js';

/** Centroid + dominant edge direction of a footprint ([lat, lon] ring). */
export function footprint(ring) {
  const pts = toLocalPts(ring);
  if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].z === pts[pts.length - 1].z) pts.pop();
  let a2 = 0;
  let cx = 0;
  let cz = 0;
  const x0 = pts[0].x;
  const z0 = pts[0].z;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const ax = p.x - x0;
    const az = p.z - z0;
    const bx = q.x - x0;
    const bz = q.z - z0;
    const c = ax * bz - bx * az;
    a2 += c;
    cx += (ax + bx) * c;
    cz += (az + bz) * c;
  }
  const c = { x: x0 + cx / (3 * a2), z: z0 + cz / (3 * a2) };
  let best = 0;
  let ang = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    if (l > best) {
      best = l;
      ang = Math.atan2(q.z - p.z, q.x - p.x);
    }
  }
  return { c, ang, pts, area: Math.abs(a2) / 2 };
}

/** Local (a, b) -> world (x, z) for a frame at c rotated by ang. */
function local(c, ang) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  return (a, b) => [c.x + a * ca - b * sa, c.z + a * sa + b * ca];
}

function roundedSquare(W, halfA, halfB, rc, nc = 4) {
  const r = Math.max(0.01, Math.min(rc, halfA - 0.01, halfB - 0.01));
  const pts = [];
  const corners = [
    [halfA - r, halfB - r, 0],
    [-halfA + r, halfB - r, Math.PI / 2],
    [-halfA + r, -halfB + r, Math.PI],
    [halfA - r, -halfB + r, (3 * Math.PI) / 2],
  ];
  for (const [ca, cb, a0] of corners) {
    for (let k = 0; k <= nc; k++) {
      const a = a0 + (k / nc) * (Math.PI / 2);
      pts.push(W(ca + r * Math.cos(a), cb + r * Math.sin(a)));
    }
  }
  return pts;
}

/** Square frustum with flat faces (per-face vertices) between y0 (half h0) and y1 (half h1). */
export function frustumGeo(W, y0, a0, b0, y1, a1, b1, cap = true) {
  const q0 = [W(a0, b0), W(-a0, b0), W(-a0, -b0), W(a0, -b0)];
  const q1 = [W(a1, b1), W(-a1, b1), W(-a1, -b1), W(a1, -b1)];
  const pos = [];
  const idx = [];
  // winding check: ring should have negative signed area in (x,z) for outward faces
  let s2 = 0;
  for (let i = 0; i < 4; i++) s2 += q0[i][0] * q0[(i + 1) % 4][1] - q0[(i + 1) % 4][0] * q0[i][1];
  const order = s2 > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
  for (let k = 0; k < 4; k++) {
    const i = order[k];
    const j = order[(k + 1) % 4];
    const b = pos.length / 3;
    pos.push(q0[i][0], y0, q0[i][1], q0[j][0], y0, q0[j][1], q1[j][0], y1, q1[j][1], q1[i][0], y1, q1[i][1]);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  if (cap && (a1 > 0.05 || b1 > 0.05)) {
    const b = pos.length / 3;
    for (let k = 0; k < 4; k++) pos.push(q1[order[k]][0], y1, q1[order[k]][1]);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  // roofs must face up: flip if needed is unnecessary (winding chosen above)
  return ng;
}

// ------------------------------------------------------------------------------------ Salesforce
export function buildSalesforce({ kit, obs, lights, ground }) {
  const name = 'Salesforce Tower';
  const f = footprint(FOOTPRINTS.salesforce);
  const W = local(f.c, f.ang);
  const g0 = ground(f.c.x, f.c.z);
  const H = 326;
  const bodyTop = 296;
  const sections = [];
  for (const y of [0, 40, 90, 140, 190, 240, bodyTop]) {
    const t = y / bodyTop;
    const half = 26.6 - 4.6 * t;
    sections.push({ y: g0 - 2 + y, ring: roundedSquare(W, half, half, 7.5 + 1.5 * t) });
  }
  const body = kit.loft('facade', sections, { cap: false });
  facadeAttrs(body, 0xc9d3d8, STYLE.GLASS, 97, 4.15, 1.55);
  const crown = [];
  for (let k = 0; k <= 6; k++) {
    const t = k / 6;
    const y = bodyTop + (H - bodyTop) * t;
    const half = 22 - 7.5 * Math.pow(t, 1.7);
    crown.push({ y: g0 - 2 + y, ring: roundedSquare(W, half, half, Math.min(half - 0.5, 9 + 5 * t)) });
  }
  kit.loft('crown', crown, { cap: true });
  obs.vcyl(name, f.c.x, f.c.z, 27, g0 - 5, g0 + H);
  for (const [a, b] of [[14, 14], [-14, 14], [-14, -14], [14, -14]]) {
    const [x, z] = W(a, b);
    lights.add(x, g0 + H - 1.5, z, LIGHT_COLORS.red, 2.4, 1, 0.05);
  }
  return {};
}

// ------------------------------------------------------------------------------------ Transamerica
export function buildTransamerica({ kit, obs, lights, ground }) {
  const name = 'Transamerica Pyramid';
  const f = footprint(FOOTPRINTS.transamerica);
  const W = local(f.c, f.ang);
  const g0 = ground(f.c.x, f.c.z);
  const yRoof = 212;
  const half0 = 26.6;
  const halfR = 7.6;
  const halfAt = (y) => half0 + (halfR - half0) * (y / yRoof);
  const body = kit.add('facade', frustumGeo(W, g0 - 2, half0, half0, g0 + yRoof, halfR, halfR));
  facadeAttrs(body, 0xecebe5, STYLE.STONE, 61, 3.75, 1.75);
  // wings (elevator shaft east, stair/smoke tower west): vertical from floor 29 to above the roof
  for (const sd of [-1, 1]) {
    const aOut = halfAt(100);
    const wing = kit.add('facade', frustumGeo((a, b) => W(sd * (aOut - 6) + a, b), g0 + 98, 6, 6.2, g0 + 224, 6, 6.2));
    facadeAttrs(wing, 0xe6e4dd, STYLE.MECH, 12, 4, 4);
    const [wx, wz] = W(sd * (aOut - 6), 0);
    obs.box(name, wx, g0 + 161, wz, 12, 126, 12.4, -f.ang);
  }
  kit.add('white', frustumGeo(W, g0 + yRoof, halfR, halfR, g0 + 260, 0.25, 0.25, false));
  // collision: stacked boxes approximating the pyramid + spire
  for (let y = 0; y < yRoof; y += 30) {
    const h = halfAt(y + 15);
    obs.box(name, f.c.x, g0 + y + 15, f.c.z, 2 * h, 30, 2 * h, -f.ang);
  }
  obs.capsule(name, { x: f.c.x, y: g0 + yRoof, z: f.c.z }, { x: f.c.x, y: g0 + 260, z: f.c.z }, 4);
  lights.add(f.c.x, g0 + 261, f.c.z, LIGHT_COLORS.red, 2.6, 1, 0.5);
  return {};
}

// ------------------------------------------------------------------------------------ Coit Tower
export function buildCoit({ kit, obs, lights, ground }) {
  const name = 'Coit Tower';
  const f = footprint(FOOTPRINTS.coit);
  const W = local(f.c, f.ang);
  const g0 = ground(f.c.x, f.c.z);
  kit.add('stone', frustumGeo(W, g0 - 3, 13, 13, g0 + 8, 12.5, 12.5));
  const ring = (r, flute) => {
    const pts = [];
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      const rr = r - (k % 2 ? flute : 0);
      pts.push(W(rr * Math.cos(a), rr * Math.sin(a)));
    }
    return pts;
  };
  kit.loft('stone', [
    { y: g0 + 7, ring: ring(6.0, 0.45) },
    { y: g0 + 55, ring: ring(5.7, 0.45) },
  ], { cap: false });
  kit.loft('stone', [
    { y: g0 + 54.5, ring: ring(6.5, 0) },
    { y: g0 + 57.5, ring: ring(6.5, 0) },
    { y: g0 + 57.5, ring: ring(6.1, 0) },
    { y: g0 + 62.2, ring: ring(6.1, 0) },
    { y: g0 + 62.2, ring: ring(6.6, 0) },
    { y: g0 + 64, ring: ring(6.6, 0) },
  ]);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    const [x, z] = W(6.15 * Math.cos(a), 6.15 * Math.sin(a));
    kit.box('black', x, g0 + 59.8, z, 1.6, 3.4, 1.6, -a - f.ang);
  }
  obs.vcyl(name, f.c.x, f.c.z, 7, g0 - 3, g0 + 64);
  obs.box(name, f.c.x, g0 + 2.5, f.c.z, 26, 11, 26, -f.ang);
  lights.add(f.c.x, g0 + 65, f.c.z, LIGHT_COLORS.red, 1.6, 5, 0);
  return {};
}

// ------------------------------------------------------------------------------------ Sutro Tower
export function buildSutro({ kit, obs, lights, ground }) {
  const name = 'Sutro Tower';
  const c = LL(37.75524, -122.45285);
  const g0 = ground(c.x, c.z);
  const H = 298;
  const az0 = (60 * Math.PI) / 180;
  const legR = (y) => {
    if (y <= 160) return 33 + (9.5 - 33) * (y / 160);
    if (y <= 228) return 9.5;
    if (y <= 250) return 9.5 + (16 - 9.5) * ((y - 228) / 22);
    return 16;
  };
  const P = (k, y, rOverride) => {
    const a = az0 + (k * 2 * Math.PI) / 3;
    const r = rOverride ?? legR(y);
    return new THREE.Vector3(c.x + r * Math.sin(a), g0 + y, c.z - r * Math.cos(a));
  };
  const band = 22;
  for (let k = 0; k < 3; k++) {
    // legs in red/white aviation bands
    const ys = [0, 160, 228, 250, H - 6];
    let yPrev = 0;
    while (yPrev < H - 6 - 0.01) {
      const y1 = Math.min(yPrev + band, H - 6);
      // split at the profile breakpoints so the leg follows the kinks
      const cuts = [yPrev, ...ys.filter((v) => v > yPrev && v < y1), y1];
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = P(k, cuts[i]);
        const b = P(k, cuts[i + 1]);
        const w = cuts[i] < 160 ? 4.4 - cuts[i] / 100 : 2.4;
        kit.beam(Math.round(yPrev / band) % 2 ? 'sutroRed' : 'sutroWhite', a, b, w, w, null);
        obs.capsule(name, a, b, w * 0.7);
      }
      yPrev = y1;
    }
    // top antenna mast
    kit.cyl('sutroWhite', P(k, H - 6), P(k, H), 0.9, 0.5, 6);
    lights.add(P(k, H + 0.8).x, g0 + H + 0.8, P(k, H + 0.8).z, LIGHT_COLORS.red, 2.4, 1, k * 0.33);
    // horizontal truss rings + outriggers
    for (const y of [55, 110, 160, 228, 250, 272]) {
      const a = P(k, y);
      const b = P((k + 1) % 3, y);
      kit.beam(y >= 228 ? 'sutroRed' : 'sutroWhite', a, b, 1.6, 1.6, null);
      obs.capsule(name, a, b, 1.2);
      if (y >= 228) {
        const o = P(k, y, 30);
        kit.beam('sutroWhite', a, o, 1.3, 1.3, null);
        kit.cyl('sutroRed', new THREE.Vector3(o.x, o.y - 4, o.z), new THREE.Vector3(o.x, o.y + 6, o.z), 0.7, 0.7, 6);
        obs.capsule(name, a, o, 1.2);
        lights.add(o.x, o.y + 7, o.z, LIGHT_COLORS.red, 1.8, 1, 0.5 + k * 0.1);
      }
    }
    lights.add(P(k, 160).x, g0 + 162, P(k, 160).z, LIGHT_COLORS.red, 1.8, 5);
    lights.add(P(k, 80).x, g0 + 82, P(k, 80).z, LIGHT_COLORS.red, 1.6, 5);
    // diagonal bracing between legs in the lower part
    for (const [y0, y1] of [[0, 55], [55, 110], [110, 160]]) {
      kit.beam('sutroWhite', P(k, y0 + 2), P((k + 1) % 3, y1 - 2), 0.9, 0.9, null);
    }
    // concrete foundation pads
    const f = P(k, 0);
    kit.box('concrete', f.x, g0 - 1, f.z, 10, 4, 10);
  }
  // central platform at the waist
  kit.cyl('sutroRed', new THREE.Vector3(c.x, g0 + 157, c.z), new THREE.Vector3(c.x, g0 + 163, c.z), 9, 9, 3);
  return {};
}
