// Static airport structures, merged into one geometry per airport (one draw call): the SFO air traffic
// control tower (2016 "torch" tower between Terminals 1 and 2), the International Terminal with its
// wing-like roof, Terminals 1–3 and Boarding Areas A/G (from Overture footprints), jet bridges, the
// ALS piers in the Bay, apron light masts, PAPI housings and windsock poles. Also returns the obstacle
// shapes for the world collision provider and the windsock / parked-aircraft placements.
import { MeshBuilder, MAT, FACADE, lin } from './builder.js';
import { runwayXZ } from './layout.js';
import { GATE_SPAWN_STAND } from './spawns.js';

const FT = 0.3048;

// deterministic PRNG (mulberry32)
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Superellipse ring (rounded rectangle), counter-clockwise in the builder's convention. */
function superRing(cx, cz, hx, hz, rot, n = 4, N = 28) {
  const pts = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const x = Math.sign(ca) * Math.abs(ca) ** (2 / n) * hx;
    const z = Math.sign(sa) * Math.abs(sa) ** (2 / n) * hz;
    pts.push([cx + x * c - z * s, cz + x * s + z * c]);
  }
  return pts;
}

// palette (linear)
const COL = {
  white: lin(0xe9e9e4),
  towerWhite: lin(0xf0efe9),
  lightGrey: lin(0xbfc2c4),
  midGrey: lin(0x8d9195),
  darkGrey: lin(0x3c3f42),
  roof: lin(0xa7a9a6),
  roofDark: lin(0x7c7e7c),
  glass: lin(0x9fb7bf),
  cab: lin(0x6f9aa0),
  bridge: lin(0xc9cbc8),
  concrete: lin(0x9a968c),
  wood: lin(0x6e6253),
  steel: lin(0x767b80),
  papi: lin(0x5b5f63),
  orange: lin(0xe06a1a),
};

/** SFO ATCT: podium, twisting tapered shaft, flared "torch" top, glass cab, roof and antenna mast. */
function buildTower(B, t, y0, obstacles) {
  const { x, z } = t;
  // 3-storey podium
  B.loft(
    [
      { y: y0 - 0.5, pts: superRing(x, z, 15, 11, 0.5, 5, 32) },
      { y: y0 + 13.5, pts: superRing(x, z, 15, 11, 0.5, 5, 32) },
    ],
    COL.white,
    MAT.curtain,
  );
  B.loft(
    [
      { y: y0 + 13.5, pts: superRing(x, z, 15.3, 11.3, 0.5, 5, 32) },
      { y: y0 + 15, pts: superRing(x, z, 15.3, 11.3, 0.5, 5, 32) },
    ],
    COL.lightGrey,
    MAT.matte,
    { capTop: true },
  );
  // shaft: rounded square, tapering and twisting (1/8 turn) up to the flare
  const rings = [];
  const N = 28;
  const ease = (f) => f * f * (3 - 2 * f);
  for (let k = 0; k <= 14; k++) {
    const f = k / 14;
    const y = 15 + f * (49 - 15);
    const half = 6.4 + (4.3 - 6.4) * f;
    rings.push({ y: y0 + y, pts: superRing(x, z, half, half * 0.82, 0.5 + f * (Math.PI / 4), 4.5, N) });
  }
  for (let k = 1; k <= 8; k++) {
    const f = k / 8;
    const y = 49 + f * 9;
    const half = 4.3 + (7.9 - 4.3) * ease(f);
    rings.push({ y: y0 + y, pts: superRing(x, z, half, half * (0.82 + 0.18 * f), 0.5 + Math.PI / 4 + f * 0.1, 4.5 - 1.5 * f, N) });
  }
  B.loft(rings, COL.towerWhite, [0.6, 0.05, 0, FACADE.PLAIN]);
  // dark vertical glazing slot up the shaft
  for (let k = 0; k < 14; k++) {
    const r0 = rings[k];
    const r1 = rings[k + 1];
    const i = 3;
    const a0 = r0.pts[i];
    const a1 = r0.pts[i + 1];
    const b1 = r1.pts[i + 1];
    const b0 = r1.pts[i];
    const out = (p, e) => {
      const dx = p[0] - x;
      const dz = p[1] - z;
      const l = Math.hypot(dx, dz);
      return [p[0] + (dx / l) * e, p[1] + (dz / l) * e];
    };
    const [p0, p1, p2, p3] = [out(a0, 0.06), out(a1, 0.06), out(b1, 0.06), out(b0, 0.06)];
    B.quad([p0[0], r0.y, p0[1]], [p3[0], r1.y, p3[1]], [p2[0], r1.y, p2[1]], [p1[0], r0.y, p1[1]], COL.glass, MAT.glass);
  }
  // catwalk slab, cab glazing (outward-leaning), roof
  const cab0 = y0 + t.cabBase - 1.5;
  B.cylinder(x, z, cab0 - 0.6, cab0, 8.4, 8.6, 20, COL.lightGrey, MAT.matte, { top: true, bottom: true });
  B.cylinder(x, z, cab0, cab0 + 5.6, 7.0, 7.9, 16, COL.cab, MAT.cab, { top: false });
  B.cylinder(x, z, cab0 + 5.6, cab0 + 6.6, 9.2, 9.0, 20, COL.darkGrey, MAT.metal, { top: true, bottom: true });
  B.cylinder(x, z, cab0 + 6.6, y0 + t.height, 4.2, 3.8, 12, COL.lightGrey, MAT.matte);
  B.cylinder(x, z, y0 + t.height, y0 + t.height + 2.8, 0.18, 0.12, 6, COL.steel, MAT.metal);
  for (const [ax, az, h] of [
    [2.6, 1.2, 5.5],
    [-2.2, -1.8, 4.5],
    [0.4, -2.9, 6.5],
  ]) {
    B.cylinder(x + ax, z + az, y0 + t.height, y0 + t.height + h, 0.09, 0.05, 5, COL.steel, MAT.metal);
  }
  obstacles.push({ kind: 'cyl', x, z, r: 15.5, y0: y0 - 1, y1: y0 + 15, name: 'sfo-atct', label: 'SFO Control Tower' });
  obstacles.push({ kind: 'cyl', x, z, r: 7.5, y0: y0 + 15, y1: cab0, name: 'sfo-atct', label: 'SFO Control Tower' });
  obstacles.push({ kind: 'cyl', x, z, r: 9.3, y0: cab0 - 1, y1: y0 + t.height + 3, name: 'sfo-atct', label: 'SFO Control Tower' });
}

/** Generic terminal / boarding-area building from its footprint: curtain walls, panel parapet, roof kit. */
function buildTerminal(B, term, y0, H, rand, obstacles) {
  const outer = term.poly;
  const holes = term.holes ?? [];
  const glassTop = y0 + H - 2.4;
  B.prism(outer, holes, y0, glassTop, COL.glass, COL.roof, MAT.curtain, MAT.roof, { roof: false });
  B.prism(outer, holes, glassTop, y0 + H, COL.lightGrey, COL.roof, [0.55, 0.3, 0, FACADE.PLAIN], MAT.roof);
  // rooftop equipment
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of outer) {
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minZ = Math.min(minZ, pz);
    maxZ = Math.max(maxZ, pz);
  }
  const area = Math.abs(ringArea(outer));
  const n = Math.min(60, Math.round(area / 900));
  let placed = 0;
  for (let tries = 0; tries < n * 12 && placed < n; tries++) {
    const px = minX + rand() * (maxX - minX);
    const pz = minZ + rand() * (maxZ - minZ);
    if (!pointInRing(px, pz, outer) || !pointInRing(px + 4, pz + 4, outer) || !pointInRing(px - 4, pz - 4, outer)) continue;
    const w = 2 + rand() * 5;
    const d = 2 + rand() * 4;
    const h = 1.2 + rand() * 2.2;
    B.box(px, y0 + H + h / 2, pz, w, h, d, rand() * Math.PI, rand() < 0.5 ? COL.midGrey : COL.lightGrey, MAT.metal);
    placed++;
  }
  obstacles.push({ kind: 'poly', ring: outer, y0: y0 - 1, y1: y0 + H + 2, name: `sfo-terminal`, label: term.name });
}

function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}

/**
 * International Terminal main hall: glass curtain walls under a long-span, wing-shaped roof that rises
 * from the airside, peaks, and cantilevers over the landside departures curb, divided into modules.
 */
function buildInternationalTerminal(B, term, y0, obstacles) {
  const ring = term.poly;
  const { cx, cz, ax, bx, p0, p1, q0, q1 } = term.frame; // long axis a, short axis b (+b = landside)
  const hl = (p1 - p0) / 2;
  const pc = (p0 + p1) / 2;
  const roofH = (p, q) => {
    const s = (q - q0) / (q1 - q0); // 0 airside .. 1 landside (>1 = canopy)
    const r = (p - pc) / hl;
    const prof = Math.sin(Math.PI * Math.min(Math.max(s * 0.86 + 0.06, 0), 1)) ** 0.85;
    const modules = 1.1 * Math.abs(Math.sin(Math.PI * 2.5 * (r + 1)));
    return y0 + 24 + (13.5 - modules) * prof * (1 - 0.22 * r * r);
  };
  // walls: curtain glass up to just under the roof
  const toXZ = (p, q) => [cx + ax[0] * p + bx[0] * q, cz + ax[1] * p + bx[1] * q];
  const underside = (x, z) => {
    const p = (x - cx) * ax[0] + (z - cz) * ax[1];
    const q = (x - cx) * bx[0] + (z - cz) * bx[1];
    return roofH(p, q) - 2.2;
  };
  B.prism(ring, [], y0, underside, COL.glass, COL.roof, MAT.curtain, MAT.roof, { roof: false });
  // roof shell: grid over the rectangle + canopy, top & underside & fascia
  const NP = 36;
  const NQ = 14;
  const pa = p0 - 5;
  const pb = p1 + 5;
  const qa = q0 - 4;
  const qb = q1 + 16; // landside cantilever over the curb
  const top = [];
  for (let i = 0; i <= NP; i++) {
    const row = [];
    for (let j = 0; j <= NQ; j++) {
      const p = pa + ((pb - pa) * i) / NP;
      const q = qa + ((qb - qa) * j) / NQ;
      const [x, z] = toXZ(p, q);
      row.push([x, roofH(p, q), z]);
    }
    top.push(row);
  }
  const roofMat = [0.42, 0.55, 0, FACADE.ROOF];
  const under = (v) => [v[0], v[1] - 1.9, v[2]];
  for (let i = 0; i < NP; i++) {
    for (let j = 0; j < NQ; j++) {
      const a = top[i][j];
      const b = top[i + 1][j];
      const c = top[i + 1][j + 1];
      const d = top[i][j + 1];
      // winding: choose so that the top faces up
      B.quad(a, d, c, b, COL.white, roofMat);
      B.quad(under(a), under(b), under(c), under(d), lin(0xd8d4cc), MAT.matte);
    }
  }
  // fascia around the edge
  const edge = [];
  for (let i = 0; i <= NP; i++) edge.push(top[i][0]);
  for (let j = 1; j <= NQ; j++) edge.push(top[NP][j]);
  for (let i = NP - 1; i >= 0; i--) edge.push(top[i][NQ]);
  for (let j = NQ - 1; j >= 1; j--) edge.push(top[0][j]);
  for (let k = 0; k < edge.length; k++) {
    const a = edge[k];
    const b = edge[(k + 1) % edge.length];
    B.quad(under(b), under(a), a, b, COL.lightGrey, MAT.metal);
  }
  // structural ribs over the roof at the module boundaries (the "wings")
  for (let k = 0; k <= 5; k++) {
    const p = p0 + ((p1 - p0) * k) / 5;
    let prev = null;
    for (let j = 0; j <= NQ; j++) {
      const q = qa + ((qb - qa) * j) / NQ;
      const [x, z] = toXZ(p, q);
      const cur = [x, roofH(p, q) + 0.5, z];
      if (prev) B.beam(prev, cur, 1.2, 1.0, COL.lightGrey, MAT.metal);
      prev = cur;
    }
  }
  // canopy columns along the landside curb
  for (let i = 1; i < 8; i++) {
    const p = p0 + ((p1 - p0) * i) / 8;
    const [x, z] = toXZ(p, q1 + 12);
    B.cylinder(x, z, y0, roofH(p, q1 + 12) - 1.9, 0.6, 0.45, 8, COL.lightGrey, MAT.metal, { top: false });
  }
  obstacles.push({ kind: 'poly', ring, y0: y0 - 1, y1: y0 + 40, name: 'sfo-terminal', label: term.name });
  // roof as a slab obstacle over its rectangle (incl. canopy)
  obstacles.push({
    kind: 'obox', cx: toXZ(pc, (qa + qb) / 2)[0], cz: toXZ(pc, (qa + qb) / 2)[1], dx: ax[0], dz: ax[1],
    hl: (pb - pa) / 2, hw: (qb - qa) / 2, y0: y0 + 22, y1: y0 + 39, name: 'sfo-terminal', label: term.name,
  });
}

/** Jet bridge from the facade to the front-left door of a parked aircraft (or retracted). */
function buildJetBridge(B, s, y0, retracted, obstacles) {
  const h = (s.heading * Math.PI) / 180;
  const fx = Math.sin(h); // toward the terminal (aircraft forward)
  const fz = -Math.cos(h);
  const lx = fz; // aircraft left
  const lz = -fx;
  const wide = s.kind === 'wide';
  const R = wide ? 3.1 : 2.0;
  const sill = wide ? 4.9 : 3.3;
  const back = wide ? 10.5 : 6.2;
  const noseX = s.x + (fx * s.length) / 2;
  const noseZ = s.z + (fz * s.length) / 2;
  // rotunda just outside the facade, shifted toward the aircraft's left
  const rx = s.door[0] - fx * 3 + lx * 7.5;
  const rz = s.door[1] - fz * 3 + lz * 7.5;
  B.cylinder(rx, rz, y0, y0 + 7.8, 2.3, 2.3, 10, COL.bridge, MAT.matte);
  B.cylinder(rx, rz, y0 + 7.8, y0 + 8.3, 2.5, 2.5, 10, COL.midGrey, MAT.matte);
  let dx;
  let dz;
  let dy;
  if (retracted) {
    // parked along the facade
    dx = rx + lx * 16 - fx * 1.5;
    dz = rz + lz * 16 - fz * 1.5;
    dy = y0 + 4.2;
  } else {
    dx = noseX - fx * back + lx * (R + 1.9);
    dz = noseZ - fz * back + lz * (R + 1.9);
    dy = y0 + sill + 1.5;
  }
  const a = [rx, y0 + 5.6, rz];
  const b = [dx, dy, dz];
  B.beam(a, b, 2.8, 3.0, COL.bridge, [0.6, 0.15, 0.35, FACADE.BANDS]);
  // cab at the aircraft end
  const yaw = Math.atan2(dx - rx, dz - rz);
  B.box(dx, dy, dz, 3.6, 3.4, 3.6, yaw, COL.midGrey, MAT.matte, { bottom: true });
  // drive column + wheel bogie at ~70 %
  const cxp = rx + (dx - rx) * 0.7;
  const czp = rz + (dz - rz) * 0.7;
  const cyp = a[1] + (dy - a[1]) * 0.7 - 1.5;
  B.box(cxp, (y0 + cyp) / 2, czp, 0.7, cyp - y0, 0.7, yaw, COL.darkGrey, MAT.metal);
  B.box(cxp, y0 + 0.6, czp, 3.2, 1.2, 1.4, yaw + Math.PI / 2, COL.darkGrey, MAT.metal);
  const L = Math.hypot(dx - rx, dz - rz);
  obstacles.push({
    kind: 'obox', cx: (rx + dx) / 2, cz: (rz + dz) / 2, dx: (dx - rx) / L, dz: (dz - rz) / L, hl: L / 2 + 1.5, hw: 1.8,
    y0: Math.min(a[1], dy) - 3.5, y1: Math.max(a[1], dy) + 1.7, name: 'jet-bridge', label: `Jet bridge ${s.ref}`,
  });
  obstacles.push({ kind: 'cyl', x: rx, z: rz, r: 2.4, y0: y0 - 1, y1: y0 + 8.3, name: 'jet-bridge', label: `Jet bridge ${s.ref}` });
}

/** ALS pier: timber deck on piles along the extended centerline, light bars at each station. */
function buildPier(B, layout, r, end, sgn, pier, obstacles) {
  const y0 = layout.elevation;
  const disp = end.displacedM;
  const pad = sgn > 0 ? r.padA : r.padB;
  const uThr = sgn > 0 ? disp : r.length - disp;
  const at = (s, t) => {
    const p = runwayXZ(r, uThr + sgn * s, sgn * t);
    return [p.x, p.z];
  };
  const sStart = -(disp + pad) + 2;
  const sEnd = -(disp + pier.len);
  const deckTop = y0 - 1.0;
  const [ax, az] = at(sStart, 0);
  const [bx, bz] = at(sEnd, 0);
  B.beam([ax, deckTop - 0.35, az], [bx, deckTop - 0.35, bz], 2.4, 0.7, COL.wood, MAT.matte);
  // piles
  for (let s = sStart - 3; s > sEnd; s -= 12) {
    for (const t of [-1.0, 1.0]) {
      const [px, pz] = at(s, t);
      B.cylinder(px, pz, -6, deckTop - 0.7, 0.22, 0.22, 6, COL.concrete, MAT.matte, { top: false });
    }
  }
  // light stations (ALSF-2: every 100 ft; MALS: every 200 ft), crossbar platforms where needed
  const step = end.als === 'ALSF2' ? 100 * FT : 200 * FT;
  for (let s = -step; s > sEnd - 1; s -= step) {
    if (s > sStart) continue;
    const k = Math.round(-s / (100 * FT));
    let half = 2.6;
    if (end.als === 'ALSF2' && (k <= 9 || k === 10)) half = 14.8;
    if (end.als !== 'ALSF2' && Math.abs(s + 1000 * FT) < 1) half = 10.2;
    if (half > 3) {
      const [p, q] = [at(s, -half), at(s, half)];
      B.beam([p[0], deckTop - 0.3, p[1]], [q[0], deckTop - 0.3, q[1]], 1.6, 0.6, COL.wood, MAT.matte);
      for (const t of [-half + 0.8, half - 0.8]) {
        const [px, pz] = at(s, t);
        B.cylinder(px, pz, -6, deckTop - 0.6, 0.2, 0.2, 6, COL.concrete, MAT.matte, { top: false });
      }
    }
    // light bar frame: post + crossbar
    const [cx, cz] = at(s, 0);
    B.box(cx, deckTop + 0.95, cz, 0.25, 1.9, 0.25, 0, COL.steel, MAT.metal);
    const [l0, l1] = [at(s, -Math.min(half, 2.6)), at(s, Math.min(half, 2.6))];
    B.beam([l0[0], y0 + 0.86, l0[1]], [l1[0], y0 + 0.86, l1[1]], 0.18, 0.18, COL.steel, MAT.metal);
    if (half > 3) {
      const [m0, m1] = [at(s, -half + 0.3), at(s, half - 0.3)];
      B.beam([m0[0], y0 + 0.86, m0[1]], [m1[0], y0 + 0.86, m1[1]], 0.16, 0.16, COL.steel, MAT.metal);
      for (const t of [-half + 0.5, half - 0.5]) {
        const [px, pz] = at(s, t);
        B.box(px, deckTop + 0.95, pz, 0.2, 1.9, 0.2, 0, COL.steel, MAT.metal);
      }
    }
  }
  const L = Math.hypot(bx - ax, bz - az);
  obstacles.push({
    kind: 'obox', cx: (ax + bx) / 2, cz: (az + bz) / 2, dx: (bx - ax) / L, dz: (bz - az) / L, hl: L / 2, hw: 3,
    y0: -8, y1: y0 + 1.6, name: 'als-pier', label: `Runway ${end.id} approach light pier`,
  });
}

/** Approach-light stations without a mapped pier: a post and light bar per station beyond the pavement. */
function buildLightStands(B, layout, r, end, sgn) {
  const y0 = layout.elevation;
  const disp = end.displacedM;
  const pad = sgn > 0 ? r.padA : r.padB;
  const uThr = sgn > 0 ? disp : r.length - disp;
  const at = (s, t) => {
    const p = runwayXZ(r, uThr + sgn * s, sgn * t);
    return [p.x, p.z];
  };
  const step = end.als === 'ALSF2' ? 100 * FT : 200 * FT;
  const last = end.als === 'MALSR' ? 2400 * FT : end.als === 'ALSF2' ? 2400 * FT : 1400 * FT;
  for (let s = -step; s >= -last - 1; s -= step) {
    if (s > -(disp + pad) - 1) continue;
    const [cx, cz] = at(s, 0);
    B.box(cx, (y0 + 0.9 - 4) / 2, cz, 0.3, y0 + 0.9 + 4, 0.3, 0, COL.steel, MAT.metal);
    const [l0, l1] = [at(s, -2.6), at(s, 2.6)];
    B.beam([l0[0], y0 + 0.86, l0[1]], [l1[0], y0 + 0.86, l1[1]], 0.18, 0.18, COL.steel, MAT.metal);
  }
}

/**
 * Builds all static structures of one airport.
 * @returns {{builder: MeshBuilder, obstacles: object[], windsocks: {x,y,z}[], parked: object[]}}
 */
export function buildStructures(layout, { occupancy = 0.8, seed = 7 } = {}) {
  const B = new MeshBuilder();
  const obstacles = [];
  const y0 = layout.elevation;
  const rand = rng(seed + layout.code.charCodeAt(0));

  // ---- SFO buildings
  if (layout.tower) buildTower(B, layout.tower, y0 - 0.1, obstacles);
  if (layout.terminals) {
    const T = layout.terminals;
    const H = { t1: 16.5, t2: 16.5, t3: 16.5, 'itb-a': 19, 'itb-g': 19 };
    for (const [key, term] of Object.entries(T)) {
      if (key === 'itb') continue;
      buildTerminal(B, term, y0 - 0.1, term.link ? 13 : (H[key] ?? 16), rand, obstacles);
    }
    if (T.itb) buildInternationalTerminal(B, T.itb, y0 - 0.1, obstacles);
  }

  // ---- stands: jet bridges + parked aircraft
  const parked = [];
  for (const s of layout.stands) {
    const isSpawn = layout.code === 'SFO' && s.ref === GATE_SPAWN_STAND;
    const occupied = !isSpawn && rand() < occupancy;
    buildJetBridge(B, s, y0, !occupied, obstacles);
    if (occupied) parked.push(s);
  }

  // ---- ALS: piers in the Bay where mapped (SFO 28L/28R/19L, OAK 30), otherwise light stands
  for (const r of layout.runways) {
    for (const [end, sgn] of [
      [r.a, 1],
      [r.b, -1],
    ]) {
      if (!end.als) continue;
      const pier = layout.piers.find((q) => q.end === end.id);
      if (pier) buildPier(B, layout, r, end, sgn, pier, obstacles);
      else buildLightStands(B, layout, r, end, sgn);
    }
  }

  // ---- apron floodlight masts
  for (const [mx, mz] of layout.masts) {
    B.cylinder(mx, mz, y0 - 0.5, y0 + 25, 0.42, 0.24, 8, COL.steel, MAT.metal, { top: true });
    const yaw = rand() * Math.PI;
    B.box(mx, y0 + 25.4, mz, 3.4, 0.9, 0.7, yaw, COL.darkGrey, [0.5, 0.3, 0.8, FACADE.PLAIN]);
    obstacles.push({ kind: 'cyl', x: mx, z: mz, r: 1.8, y0: y0 - 1, y1: y0 + 27, name: 'light-mast', label: 'Apron light mast' });
  }

  // ---- PAPI housings (4 boxes left of the touchdown zone)
  for (const r of layout.runways) {
    for (const end of [r.a, r.b]) {
      if (!end.papi) continue;
      const yaw = Math.atan2(end.dir.x, end.dir.z);
      for (let k = 0; k < 4; k++) {
        const x = end.papi.x + end.dir.z * k * 9;
        const z = end.papi.z - end.dir.x * k * 9;
        B.box(x, y0 + 0.75, z, 1.5, 0.8, 1.1, yaw, COL.papi, MAT.matte, { bottom: true });
        for (const lx of [-0.55, 0.55]) B.box(x + Math.cos(yaw) * lx, y0 + 0.18, z - Math.sin(yaw) * lx, 0.1, 0.36, 0.1, yaw, COL.steel, MAT.metal);
      }
    }
  }

  // ---- windsocks: one per runway end pair region, left of the touchdown zone
  const windsocks = [];
  const socks = layout.code === 'SFO' ? ['28R', '1R', '10L', '19L'] : ['30', '12'];
  for (const id of socks) {
    for (const r of layout.runways) {
      for (const [end, sgn] of [
        [r.a, 1],
        [r.b, -1],
      ]) {
        if (end.id !== id) continue;
        const uThr = sgn > 0 ? end.displacedM : r.length - end.displacedM;
        const off = id === '28R' ? 115 : r.width / 2 + 70;
        const p = runwayXZ(r, uThr + sgn * 290, -sgn * off);
        B.cylinder(p.x, p.z, y0 - 0.2, y0 + 6.2, 0.1, 0.06, 6, lin(0xd9d6cf), MAT.metal);
        B.cylinder(p.x, p.z, y0 - 0.2, y0 + 0.15, 1.8, 1.8, 16, lin(0xd8d0bd), MAT.matte);
        windsocks.push({ x: p.x, y: y0 + 6.0, z: p.z });
        obstacles.push({ kind: 'cyl', x: p.x, z: p.z, r: 0.6, y0: y0 - 1, y1: y0 + 6.5, name: 'windsock', label: 'Windsock' });
      }
    }
  }
  return { builder: B, obstacles, windsocks, parked };
}
