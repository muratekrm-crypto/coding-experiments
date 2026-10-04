// Golden Gate Bridge — the hero landmark.
//
// Real geometry (positions from Overture bridge supports, see refData.js): towers on their real
// piers 1280.6 m apart (published main span 1280.2 m), 343 m side spans to the S1/N1 pylons,
// Fort Point arch between pylons S1–S2, curved approach viaducts. Published dimensions:
// towers 227.4 m above water; main cables Ø 0.92 m, 27.4 m apart; stiffening truss 7.6 m deep;
// suspender ropes every 15.24 m (50 ft); ~67 m clearance under mid-span; International Orange
// #C0362C.
//
// Bridge-local frame used throughout: s = metres along the axis from the south tower centre
// (+ towards Marin), v = metres across (+ = east / right when facing north), y = metres MSL.

import { Mesher } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { DeckPath, pchip } from './path.js';
import { GG_REF } from './refData.js';

export const GG_ORANGE = 0xc0362c; // official "International Orange" (Golden Gate)
// Render albedo: the official paint chip reads too magenta under a blue sky + ACES tone mapping;
// a slightly yellower albedo reproduces the orange-vermilion the towers show in photographs.
const ORANGE_ALBEDO = 0xc4472b;

/** Published / modelled dimensions (metres). */
export const GG = {
  legV: 13.75, // leg & cable plane offset from the axis (cables 27.4 m apart)
  pierTop: 10.5,
  towerTop: 227.4,
  saddleY: 223.6,
  cableLowY: 79.2, // main cable at mid-span
  cableR: 0.46,
  roadTower: 70.6, // road surface at the towers
  roadMid: 75.4, // road surface at mid-span → truss bottom ≈ 67.5 m (published clearance 67 m)
  trussDepth: 7.62,
  roadHalf: 9.5, // 6 lanes, 62 ft curb to curb
  railV: 13.2,
  panel: 7.62, // 25 ft truss panels
  suspSpacing: 15.24, // 50 ft
  deckStrutY: [58.5, 62.6], // under-deck strut between the legs (deck bearing)
  // portal struts above the deck [bottom, top] — openings shrink upwards (≈ 42, 26, 23, 15 m)
  portals: [
    [113, 125],
    [151, 160],
    [183, 191],
    [206, 222.5],
  ],
  // leg tiers: [y0, y1, along (u), across (v)] — setbacks at the top of each portal strut
  tiers: [
    [null, 125, 16.8, 10.2],
    [125, 160, 14.7, 9.6],
    [160, 191, 12.9, 9.0],
    [191, 222.5, 11.0, 8.4],
  ],
};

/**
 * Derived spec: frame, spans, deck path and elevation profile. Pure (no THREE) — shared by the
 * builder, the obstacles, the bridge paths and the tests.
 */
export function goldenGateSpec(ref = GG_REF) {
  const S = ref.southTower, N = ref.northTower;
  const dx = N.x - S.x, dz = N.z - S.z;
  const L = Math.hypot(dx, dz);
  const A = [dx / L, dz / L];
  const R = [-A[1], A[0]];
  const toXZ = (s, v) => [S.x + A[0] * s + R[0] * v, S.z + A[1] * s + R[1] * v];
  const toSV = (x, z) => [(x - S.x) * A[0] + (z - S.z) * A[1], (x - S.x) * R[0] + (z - S.z) * R[1]];
  const [sS2, sS1, sN1] = ref.pylonStations;
  const [sEndSF, sEndMarin] = ref.sEnds;

  // road surface height as a function of s (straight part) — piecewise smooth
  const south = pchip([
    [sEndSF, 57.2],
    [-560, 61.4],
    [sS2, 64.2],
    [sS1, 66.6],
    [-150, 69.0],
    [0, GG.roadTower],
  ]);
  const north = pchip([
    [L, GG.roadTower],
    [L + 150, 70.3],
    [sN1, 70.0],
    [L + 520, 70.4],
    [sEndMarin, 71.8],
  ]);
  const roadAtS = (s) => {
    if (s <= 0) return south(s);
    if (s >= L) return north(s);
    const t = (s - L / 2) / (L / 2);
    return GG.roadTower + (GG.roadMid - GG.roadTower) * (1 - t * t);
  };
  // the deck path follows the centreline (curved approaches); its stations map to s by projection
  const pts = ref.centerline;
  const path = new DeckPath(pts, () => 0);
  const st0 = path.project(...toXZ(0, 0)); // station of the south tower
  // straight part: s = station - st0 exactly; in the curves s ≈ station - st0 too (curvature is mild)
  path.elev = (st) => roadAtS(st - st0);
  const cable = (s) => {
    // main cable centre height
    if (s >= 0 && s <= L) {
      const t = (s - L / 2) / (L / 2);
      return GG.cableLowY + (GG.saddleY - GG.cableLowY) * t * t;
    }
    // side spans: parabola under the chord from the saddle to the anchorage entry at the pylon
    const s0 = s < 0 ? sS1 : L, s1 = s < 0 ? 0 : sN1;
    const y0 = s < 0 ? roadAtS(sS1) + 4.5 : GG.saddleY;
    const y1 = s < 0 ? GG.saddleY : roadAtS(sN1) + 4.5;
    const t = (s - s0) / (s1 - s0);
    const sag = 10.4;
    return y0 + (y1 - y0) * t - 4 * sag * t * (1 - t);
  };
  return { ref, S, N, L, A, R, toXZ, toSV, sS1, sS2, sN1, sEndSF, sEndMarin, roadAtS, path, st0, cable };
}

/** Suspender stations (s) per span. */
function suspenderStations(spec) {
  const { L, sS1, sN1 } = spec;
  const out = [];
  const half = Math.floor(L / 2 / GG.suspSpacing);
  for (let j = -half; j <= half; j++) {
    const s = L / 2 + j * GG.suspSpacing;
    if (s > 9 && s < L - 9) out.push(s);
  }
  for (let s = -GG.suspSpacing; s > sS1 + 9; s -= GG.suspSpacing) out.push(s);
  for (let s = L + GG.suspSpacing; s < sN1 - 9; s += GG.suspSpacing) out.push(s);
  return out.sort((a, b) => a - b);
}

// --------------------------------------------------------------------------------------------
// Geometry

/** Leg cross-section: du × dv rectangle with notched corners and central flutes. Frame [u, v]. */
function legProfile(du, dv, vc) {
  const hu = du / 2, hv = dv / 2;
  const n = 0.85; // corner notch
  const g = Math.min(1.4, du * 0.09), gd = 0.55; // flute half-width / depth on the long faces
  const g2 = Math.min(0.9, dv * 0.08);
  const P = [
    [hu, -hv + n], [hu, -g2], [hu - gd, -g2], [hu - gd, g2], [hu, g2], [hu, hv - n],
    [hu - n, hv - n], [hu - n, hv],
    [g, hv], [g, hv - gd], [-g, hv - gd], [-g, hv],
    [-hu + n, hv], [-hu + n, hv - n], [-hu, hv - n],
    [-hu, g2], [-hu + gd, g2], [-hu + gd, -g2], [-hu, -g2],
    [-hu, -hv + n], [-hu + n, -hv + n], [-hu + n, -hv],
    [-g, -hv], [-g, -hv + gd], [g, -hv + gd], [g, -hv],
    [hu - n, -hv], [hu - n, -hv + n],
  ];
  return P.map(([u, v]) => [u, v + vc]);
}

const COL = {
  orange: ORANGE_ALBEDO,
  orangeDark: 0xa93a26,
  concrete: 0xb8b2a6,
  concreteDark: 0x8d877c,
  asphalt: 0x3b3b3d,
  sidewalk: 0x9a9388,
  marking: 0xe9e6da,
  lampHead: 0xdcdcd2,
  barrier: 0xc9bb6a,
  pylon: 0xc9c1b0,
  pylonDark: 0xa39b8b,
};
const ORANGE_ROUGH = 0.68;
const ORANGE_WEATHER = 0.65;

/** Night floodlight emissive for the orange paint at height y (lit from below). */
function floodEmit(m, y) {
  // floodlights at the tower bases and on the deck: brightest low on the legs, fading upwards
  const t = Math.min(1, Math.max(0, (y - 10) / 215));
  const k = 0.62 - 0.36 * t;
  m.glow(0.95 * k, 0.21 * k, 0.055 * k);
}

function buildTower(m, lights, spec, sT, groundY) {
  const { legV, pierTop } = GG;
  // --- pier + fender (concrete) -------------------------------------------------------
  const pierBottom = Math.min(groundY, -2) - 4;
  m.paint(COL.concrete, 0.88, 0, 0.9).glow(0.05, 0.04, 0.03).thin(0);
  // pier: stadium shape 46 (v) × 25 (u)
  const pier = [];
  for (let k = 0; k <= 12; k++) {
    const a = -Math.PI / 2 + (k / 12) * Math.PI;
    pier.push([sT + Math.sin(a) * 12.5, 23 - 12.5 + Math.cos(a) * 12.5]);
  }
  for (let k = 0; k <= 12; k++) {
    const a = Math.PI / 2 + (k / 12) * Math.PI;
    pier.push([sT + Math.sin(a) * 12.5, -23 + 12.5 + Math.cos(a) * 12.5]);
  }
  m.prism(pier, pierBottom, pierTop, 2);
  // stepped plinth under each leg
  for (const side of [-1, 1]) m.box(sT - 9.6, pierTop - 0.01, side * legV - 6.2, sT + 9.6, pierTop + 1.2, side * legV + 6.2);
  if (sT < 1) {
    // the south tower stands in open water inside its fender: oval 94 × 50 m concrete wall
    m.paint(COL.concreteDark, 0.92, 0, 1.0).glow(0.03, 0.025, 0.02);
    const seg = 28;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const ring = (a, r) => [sT + Math.sin(a) * (25 - r), Math.cos(a) * (47 - r)];
      const o0 = ring(a0, 0), o1 = ring(a1, 0), i0 = ring(a0, 3), i1 = ring(a1, 3);
      const y0 = -6, y1 = 7.5;
      // outer, inner, top
      m.quad([o1[0], y0, o1[1]], [o1[0], y1, o1[1]], [o0[0], y1, o0[1]], [o0[0], y0, o0[1]]);
      m.quad([i0[0], y0, i0[1]], [i0[0], y1, i0[1]], [i1[0], y1, i1[1]], [i1[0], y0, i1[1]]);
      m.quad([o1[0], y1, o1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]], [o0[0], y1, o0[1]]);
    }
  }

  // --- legs ---------------------------------------------------------------------------
  m.paint(COL.orange, ORANGE_ROUGH, 0.0, ORANGE_WEATHER);
  for (const side of [-1, 1]) {
    const vc = side * legV;
    for (const [y0raw, y1, du, dv] of GG.tiers) {
      const y0 = y0raw ?? pierTop + 1.2;
      floodEmit(m, (y0 + y1) / 2);
      const prof = legProfile(du, dv, vc).map(([u, v]) => [sT + u, v]);
      m.prism(prof, y0, y1, 2);
    }
    // saddle housing: tapered cap with a rounded top
    floodEmit(m, 225);
    m.box(sT - 5.0, 222.5, vc - 3.9, sT + 5.0, 225.4, vc + 3.9);
    m.box(sT - 4.2, 225.4, vc - 3.3, sT + 4.2, 226.6, vc + 3.3);
    m.box(sT - 3.0, 226.6, vc - 2.6, sT + 3.0, GG.towerTop, vc + 2.6);
    lights.push([sT, GG.towerTop + 0.8, vc, 'beacon']);
    lights.push([sT + 2.5, 151, vc + side * 4.6, 'obst']);
    lights.push([sT + 10.5, GG.pierTop + 1.6, vc, 'flood']);
    lights.push([sT - 10.5, GG.pierTop + 1.6, vc, 'flood']);
    lights.push([sT - 2.5, 151, vc + side * 4.6, 'obst']);
  }

  // --- portal struts (Art Deco: recessed panels between vertical ribs) ----------------
  GG.portals.forEach(([y0, y1], pi) => {
    const tier = GG.tiers[pi];
    const dv = tier[3];
    const inner = legV - dv / 2 + 0.2; // overlap the legs a little
    const depth = tier[2] - 3.2;
    const top = pi === 3;
    floodEmit(m, (y0 + y1) / 2);
    // recessed core
    m.box(sT - depth / 2 + 0.7, y0 + 0.9, -inner, sT + depth / 2 - 0.7, y1 - 1.3, inner);
    // cornice + sill bands at full depth
    m.box(sT - depth / 2, y1 - 1.3, -inner, sT + depth / 2, y1, inner);
    m.box(sT - depth / 2 - 0.3, y1 - 0.5, -inner, sT + depth / 2 + 0.3, y1 + 0.25, inner);
    m.box(sT - depth / 2, y0, -inner, sT + depth / 2, y0 + 0.9, inner);
    // vertical ribs
    const nr = top ? 9 : 7;
    for (let k = 0; k < nr; k++) {
      const v = -inner + ((k + 0.5) / nr) * 2 * inner;
      const w = top ? 0.75 : 0.65;
      const ry1 = top && k % 2 === 1 ? y1 + 1.1 : y1 - 1.3;
      m.box(sT - depth / 2, y0 + 0.9, v - w / 2, sT + depth / 2, ry1, v + w / 2);
    }
    if (top) {
      // stepped crown of the top portal (the tower's signature silhouette)
      m.box(sT - depth / 2 + 0.6, y1 + 0.25, -inner * 0.55, sT + depth / 2 - 0.6, y1 + 1.6, inner * 0.55);
      m.box(sT - depth / 2 + 1.2, y1 + 1.6, -inner * 0.25, sT + depth / 2 - 1.2, y1 + 2.6, inner * 0.25);
    } else {
      // knee brackets where the strut meets the legs (stepped gussets)
      for (const sd of [-1, 1]) {
        m.box(sT - depth / 2 + 0.5, y0 - 2.2, sd * inner - (sd > 0 ? 2.2 : 0), sT + depth / 2 - 0.5, y0, sd * inner + (sd < 0 ? 2.2 : 0));
        m.box(sT - depth / 2 + 0.5, y0 - 3.6, sd * inner - (sd > 0 ? 1.0 : 0), sT + depth / 2 - 0.5, y0 - 2.2, sd * inner + (sd < 0 ? 1.0 : 0));
      }
    }
  });

  // --- under-deck strut (deck bearing); open between the legs below it ---------------
  {
    const dv = GG.tiers[0][3];
    const inner = legV - dv / 2 + 0.2;
    const [y0, y1] = GG.deckStrutY;
    floodEmit(m, 60);
    m.box(sT - 6.5, y0, -inner, sT + 6.5, y1, inner);
    m.box(sT - 7.2, y1 - 0.8, -inner, sT + 7.2, y1, inner);
  }
}

/** Cable centre polyline (frame-local [s, y, v]) for side v (±legV). */
function cablePoints(spec, v) {
  const pts = [];
  const { L, sS1, sN1, cable } = spec;
  const push = (s) => pts.push([s, cable(s), v]);
  for (let i = 0; i <= 40; i++) push(sS1 + ((0 - sS1) * i) / 40);
  for (let i = 1; i <= 160; i++) push((L * i) / 160);
  for (let i = 1; i <= 40; i++) push(L + ((sN1 - L) * i) / 40);
  return pts;
}

/** Writes the stiffening truss + floor system along the deck path between stations [a, b]. */
function buildDeck(spec, far, mid, near, lights, a, b, opts = {}) {
  const { path } = spec;
  const P = GG.panel;
  const n = Math.max(1, Math.round((b - a) / P));
  const step = (b - a) / n;
  const f = {};
  const loc = (st, v, dy) => {
    // world-relative (bridge frame) point at station st, offset v, height road+dy
    path.at(st, f);
    const x = f.x + f.rx * v, z = f.z + f.rz * v;
    const [s, vv] = spec.toSV(x, z);
    return [s, f.y + dy, vv];
  };
  const D = GG.trussDepth;
  const V = GG.legV;
  for (let i = 0; i < n; i++) {
    const s0 = a + i * step, s1 = s0 + step;
    const sm = (s0 + s1) / 2;
    // ---- road slab, sidewalks (base mesh) ----
    far.paint(COL.asphalt, 0.92, 0, 0.35).glow(0.012, 0.009, 0.006);
    const r0a = loc(s0, -GG.roadHalf, 0), r0b = loc(s0, GG.roadHalf, 0);
    const r1a = loc(s1, -GG.roadHalf, 0), r1b = loc(s1, GG.roadHalf, 0);
    far.quad(r0a, r0b, r1b, r1a);
    // sidewalks (raised 0.2 m) + curbs
    far.paint(COL.sidewalk, 0.85, 0, 0.6).glow(0.02, 0.016, 0.01);
    for (const sd of [-1, 1]) {
      const vi = sd * GG.roadHalf, vo = sd * (GG.railV + 0.25);
      const q = [loc(s0, vi, 0.2), loc(s0, vo, 0.2), loc(s1, vo, 0.2), loc(s1, vi, 0.2)];
      if (sd < 0) far.quad(q[1], q[0], q[3], q[2]);
      else far.quad(q[0], q[1], q[2], q[3]);
      // curb face
      const c = [loc(s0, vi, 0), loc(s1, vi, 0), loc(s1, vi, 0.2), loc(s0, vi, 0.2)];
      if (sd < 0) far.quad(c[0], c[1], c[2], c[3]);
      else far.quad(c[1], c[0], c[3], c[2]);
    }
    // deck underside (orthotropic plate) — seen when flying under the bridge
    far.paint(COL.orangeDark, 0.75, 0.05, 0.8).glow(0.03, 0.008, 0.003);
    {
      const u = [loc(s0, -V, -1.2), loc(s0, V, -1.2), loc(s1, V, -1.2), loc(s1, -V, -1.2)];
      far.quad(u[1], u[0], u[3], u[2]);
    }
    // ---- far-only solid truss band (replaced by the lattice up close) ----
    opts.farOnly?.paint(COL.orange, ORANGE_ROUGH, 0.0, ORANGE_WEATHER).glow(0.08, 0.02, 0.006);
    if (opts.farOnly) {
      for (const sd of [-1, 1]) {
        const q = [loc(s0, sd * V, -D), loc(s1, sd * V, -D), loc(s1, sd * V, 0.3), loc(s0, sd * V, 0.3)];
        if (sd > 0) opts.farOnly.quad(q[0], q[1], q[2], q[3]);
        else opts.farOnly.quad(q[1], q[0], q[3], q[2]);
      }
      const bq = [loc(s0, -V, -D), loc(s0, V, -D), loc(s1, V, -D), loc(s1, -V, -D)];
      opts.farOnly.quad(bq[1], bq[0], bq[3], bq[2]);
    }
    // ---- truss lattice (mid mesh) ----
    mid.paint(COL.orange, ORANGE_ROUGH, 0.0, ORANGE_WEATHER).glow(0.1, 0.025, 0.008);
    for (const sd of [-1, 1]) {
      const v = sd * V;
      const t0 = loc(s0, v, -0.45), t1 = loc(s1, v, -0.45);
      const b0 = loc(s0, v, -D + 0.45), b1 = loc(s1, v, -D + 0.45);
      mid.thin(0.45).beam(t0, t1, 0.9, 0.9, true); // top chord
      mid.beam(b0, b1, 0.9, 0.9, true); // bottom chord
      mid.thin(0.3).beam(loc(s0, v, -0.9), loc(s0, v, -D + 0.9), 0.55, 0.6); // vertical
      // Warren diagonal alternating direction
      if (i % 2 === 0) mid.beam(loc(s0, v, -0.9), loc(s1, v, -D + 0.9), 0.5, 0.5);
      else mid.beam(loc(s0, v, -D + 0.9), loc(s1, v, -0.9), 0.5, 0.5);
      // gusset plates at the panel point
      mid.thin(0).beam(loc(s0 - 0.6, v, -D + 0.2), loc(s0 + 0.6, v, -D + 0.2), 0.95, 1.6);
    }
    // floor beam + bottom lateral X bracing
    mid.thin(0.4).beam(loc(s0, -V, -1.9), loc(s0, V, -1.9), 0.6, 1.4);
    mid.thin(0.25).beam(loc(s0, -V, -D + 0.4), loc(s1, V, -D + 0.4), 0.35, 0.35);
    mid.beam(loc(s0, V, -D + 0.4), loc(s1, -V, -D + 0.4), 0.35, 0.35);
    mid.thin(0.3).beam(loc(s0, -V, -D + 0.4), loc(s0, V, -D + 0.4), 0.45, 0.6);
    // stringers under the slab
    for (const v of [-6, 0, 6]) mid.thin(0.3).beam(loc(s0, v, -1.6), loc(s1, v, -1.6), 0.4, 0.9, true);
    mid.thin(0);

    // ---- near details: railings, median barrier, markings ----
    near.paint(COL.orange, 0.55, 0.05, 0.4).glow(0.08, 0.02, 0.006).thin(0.06);
    for (const sd of [-1, 1]) {
      const v = sd * GG.railV;
      near.beam(loc(s0, v, 1.35), loc(s1, v, 1.35), 0.14, 0.14, true);
      near.beam(loc(s0, v, 0.5), loc(s1, v, 0.5), 0.1, 0.1, true);
      // balusters every ~1.9 m (4 per panel)
      for (let k = 0; k < 4; k++) {
        const st = s0 + (k / 4) * step;
        near.beam(loc(st, v, 0.2), loc(st, v, 1.35), 0.09, 0.09, true);
      }
      // inner traffic railing between road and sidewalk
      near.beam(loc(s0, sd * (GG.roadHalf + 0.25), 0.9), loc(s1, sd * (GG.roadHalf + 0.25), 0.9), 0.12, 0.25, true);
      if (i % 2 === 0) near.beam(loc(s0, sd * (GG.roadHalf + 0.25), 0.2), loc(s0, sd * (GG.roadHalf + 0.25), 0.9), 0.12, 0.12, true);
    }
    near.thin(0);
    // movable median barrier
    near.paint(COL.barrier, 0.7, 0, 0.3).glow(0.03, 0.03, 0.01);
    near.beam(loc(s0, -0.5, 0.42), loc(s1, -0.5, 0.42), 0.5, 0.84, true);
    // lane markings: dashed lines between lanes (3 m dash, 9 m gap → one dash per panel)
    near.paint(COL.marking, 0.6, 0, 0.2).glow(0.02, 0.02, 0.02);
    for (const v of [-6.85, -3.75, 2.75, 5.85]) {
      const q = [loc(s0 + 1, v - 0.07, 0.03), loc(s0 + 1, v + 0.07, 0.03), loc(s0 + 4, v + 0.07, 0.03), loc(s0 + 4, v - 0.07, 0.03)];
      near.quad(q[0], q[1], q[2], q[3]);
    }
    // ---- lamps every 6 panels (≈ 45.7 m), staggered ----
    if (i % 4 === 0) {
      for (const sd of [-1, 1]) {
        if ((i / 4 + (sd > 0 ? 0 : 1)) % 2 === 0) continue;
        const v = sd * (GG.roadHalf + 0.6);
        near.paint(COL.orange, 0.55, 0.05, 0.3).glow(0.06, 0.015, 0.005).thin(0.12);
        near.beam(loc(sm, v, 0.2), loc(sm, v, 8.6), 0.26, 0.26);
        near.beam(loc(sm, v, 8.6), loc(sm, v - sd * 2.2, 8.9), 0.18, 0.18);
        near.thin(0).paint(COL.lampHead, 0.4, 0.1, 0).glow(1.6, 1.0, 0.45);
        const h = loc(sm, v - sd * 2.3, 8.75);
        near.boxC(h[0], h[1], h[2], 0.9, 0.25, 0.45);
        lights.push([h[0], h[1] - 0.3, h[2], 'lamp']);
      }
    }
  }
}

/** Steel bents supporting the approach viaducts at station st. */
function buildBent(spec, m, st, groundY) {
  const f = spec.path.at(st, {});
  const top = f.y - GG.trussDepth - 0.3;
  if (top - groundY < 3) return;
  m.paint(COL.orange, ORANGE_ROUGH, 0.0, ORANGE_WEATHER).glow(0.1, 0.025, 0.008);
  const leg = (v) => {
    const x = f.x + f.rx * v, z = f.z + f.rz * v;
    const [s, vv] = spec.toSV(x, z);
    return [s, vv];
  };
  const a = leg(-10.5), b = leg(10.5);
  const y0 = groundY - 2;
  m.thin(0.6).beam([a[0], y0, a[1]], [a[0], top, a[1]], 1.6, 2.2);
  m.beam([b[0], y0, b[1]], [b[0], top, b[1]], 1.6, 2.2);
  // cap beam + X bracing in panels of ~12 m
  m.thin(0.5).beam([a[0], top - 0.8, a[1]], [b[0], top - 0.8, b[1]], 1.2, 1.6);
  const nb = Math.max(1, Math.floor((top - y0) / 12));
  for (let k = 0; k < nb; k++) {
    const ya = top - 1.6 - (k * (top - 1.6 - y0)) / nb;
    const yb = top - 1.6 - ((k + 1) * (top - 1.6 - y0)) / nb;
    m.thin(0.25).beam([a[0], ya, a[1]], [b[0], yb, b[1]], 0.45, 0.45);
    m.beam([b[0], ya, b[1]], [a[0], yb, a[1]], 0.45, 0.45);
    m.thin(0.3).beam([a[0], yb, a[1]], [b[0], yb, b[1]], 0.55, 0.7);
  }
  m.thin(0);
}

/**
 * Art Deco concrete pylon (S1, S2, N1) straddling the deck at station s (bridge frame): a solid
 * base under the deck and two fluted towers flanking the roadway with stepped crowns.
 */
function buildPylon(spec, m, s, groundY, anchorDir, lightSpots) {
  const road = spec.roadAtS(s);
  const base = Math.min(groundY, road - 10) - 3;
  const top = road + 18.5;
  const du = 14; // along the bridge
  const under = road - GG.trussDepth - 0.4;
  m.paint(COL.pylon, 0.86, 0, 0.75).glow(0.2, 0.16, 0.11).thin(0);
  m.box(s - du / 2 - 1.2, base, -21.5, s + du / 2 + 1.2, under, 21.5);
  m.box(s - du / 2 - 2.0, base, -22.5, s + du / 2 + 2.0, base + 6, 22.5); // plinth
  for (const sd of [-1, 1]) {
    const v0 = sd > 0 ? 14.4 : -22, v1 = sd > 0 ? 22 : -14.4;
    const inset = (k) => [s - du / 2 + k, v0 + k, s + du / 2 - k, v1 - k];
    m.box(s - du / 2, under, v0, s + du / 2, top - 5.5, v1);
    for (const [k, y0, y1] of [[0.9, top - 5.5, top - 3], [2.0, top - 3, top - 1.2], [3.1, top - 1.2, top]]) {
      const [a, b, c, d] = inset(k);
      m.box(a, y0, b, c, y1, d);
    }
    // pilaster ribs on all four faces (cast vertical shadow lines like the real pylons)
    const ribs = 5;
    for (let k = 0; k < ribs; k++) {
      const vv = v0 + 1.1 + (k * (v1 - v0 - 2.2)) / (ribs - 1);
      m.box(s - du / 2 - 0.45, base + 6, vv - 0.35, s + du / 2 + 0.45, top - 6.5, vv + 0.35);
    }
    for (let k = 0; k < 4; k++) {
      const ss = s - du / 2 + 1.4 + (k * (du - 2.8)) / 3;
      const vo = sd > 0 ? v1 : v0;
      m.box(ss - 0.35, base + 6, vo - 0.45, ss + 0.35, top - 6.5, vo + 0.45);
    }
    lightSpots.push([s + (anchorDir || 1) * (du / 2 + 3), base + 7, sd * 18, 'flood']);
  }
  // cable anchorage housing: massive block on the span side (the cables dive into it)
  if (anchorDir) {
    const a0 = s, a1 = s + anchorDir * 34;
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    m.paint(COL.pylonDark, 0.9, 0, 0.85).glow(0.1, 0.08, 0.06);
    m.box(lo, base, -19, hi, road - GG.trussDepth - 0.6, 19);
    m.box(lo + 2, base, -20.5, hi - 2, base + 8, 20.5);
  }
}

/** Fort Point arch between S2 and S1 (two trussed steel arch ribs + spandrel columns). */
function buildArch(spec, m, groundY) {
  const a = spec.sS2 + 6.5, b = spec.sS1 - 6.5;
  const span = b - a;
  const spring = Math.max(groundY + 4, 10);
  const deckBottom = (s) => spec.roadAtS(s) - GG.trussDepth - 0.2;
  const crown = deckBottom((a + b) / 2) - 1.0;
  const rise = crown - spring;
  m.paint(COL.orange, ORANGE_ROUGH, 0.0, ORANGE_WEATHER);
  const N = 18;
  for (const v of [-10.5, 10.5]) {
    const ptsIn = [], ptsOut = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const s = a + span * t;
      const yIn = spring + rise * (1 - Math.pow(2 * t - 1, 2)) * (1 - 0.06 * Math.pow(2 * t - 1, 2));
      const depth = 6.5 - 3.2 * (1 - Math.pow(2 * t - 1, 2));
      ptsIn.push([s, yIn, v]);
      ptsOut.push([s, yIn + depth, v]);
    }
    for (let i = 0; i < N; i++) {
      floodEmit(m, 30);
      m.thin(0.6).beam(ptsIn[i], ptsIn[i + 1], 1.3, 1.5, false);
      m.beam(ptsOut[i], ptsOut[i + 1], 1.2, 1.3, false);
      m.thin(0.3).beam(ptsIn[i], ptsOut[i + 1], 0.5, 0.5);
      m.beam(ptsIn[i + 1], ptsOut[i + 1], 0.5, 0.5);
      // spandrel columns up to the deck
      if (i > 0) {
        const s = ptsOut[i][0];
        m.thin(0.35).beam([s, ptsOut[i][1], v], [s, deckBottom(s), v], 0.7, 0.7);
      }
    }
    m.thin(0);
  }
  // transverse bracing between the ribs
  for (let i = 1; i < N; i += 2) {
    const t = i / N;
    const s = a + span * t;
    const y = spring + rise * (1 - Math.pow(2 * t - 1, 2)) + 1.5;
    m.thin(0.3).beam([s, y, -10.5], [s, y, 10.5], 0.5, 0.6);
  }
  m.thin(0);
}

/**
 * Builds the Golden Gate (generator — yields between parts so the caller can time-slice).
 * @param {object} kit { ground(x, z) → metres MSL }
 * @returns {Generator<undefined, {base, farOnly, mid, near, lights, origin}>}
 */
export function* buildGoldenGate(kit, spec = goldenGateSpec()) {
  const origin = [spec.S.x, 0, spec.S.z];
  const frame = (m) => m.setFrame([0, 0, 0], [spec.A[0], 0, spec.A[1]], [0, 1, 0], [spec.R[0], 0, spec.R[1]]);
  const base = frame(new Mesher());
  const farOnly = frame(new Mesher());
  const mid = frame(new Mesher());
  const near = frame(new Mesher());
  const lightSpots = []; // [s, y, v, kind]
  const groundAt = (s, v = 0) => {
    const [x, z] = spec.toXZ(s, v);
    return kit.ground(x, z);
  };

  buildTower(base, lightSpots, spec, 0, groundAt(0));
  yield;
  buildTower(base, lightSpots, spec, spec.L, groundAt(spec.L));
  yield;

  // main cables
  base.paint(COL.orange, 0.5, 0.1, 0.35).glow(0.16, 0.04, 0.012);
  for (const v of [-GG.legV, GG.legV]) base.thin(GG.cableR).tube(cablePoints(spec, v), GG.cableR, 10);
  base.thin(0);
  // suspenders: pairs of ropes at each cable band (mid mesh) + cable bands (near)
  const stations = suspenderStations(spec);
  for (const s of stations) {
    const yc = spec.cable(s) - GG.cableR * 0.6;
    const yd = spec.roadAtS(s) - 0.3;
    if (yc - yd < 0.8) continue;
    for (const v of [-GG.legV, GG.legV]) {
      mid.paint(COL.orange, 0.55, 0.1, 0.3).glow(0.1, 0.025, 0.008).thin(0.05);
      mid.beam([s - 0.18, yc, v], [s - 0.18, yd, v], 0.1, 0.1, true);
      mid.beam([s + 0.18, yc, v], [s + 0.18, yd, v], 0.1, 0.1, true);
      near.paint(COL.orange, 0.55, 0.1, 0.3).glow(0.1, 0.025, 0.008).thin(0);
      near.beam([s - 0.6, yc + GG.cableR * 0.6, v], [s + 0.6, yc + GG.cableR * 0.6, v], 1.2, 1.2);
    }
  }
  mid.thin(0);
  yield;

  // deck along the whole path (straight + curved approaches)
  const len = spec.path.length;
  const chunk = 190;
  for (let a = 0; a < len - 1; a += chunk) {
    buildDeck(spec, base, mid, near, lightSpots, a, Math.min(len, a + chunk), { farOnly });
    yield;
  }

  // pylons, anchorages, Fort Point arch, approach bents
  buildPylon(spec, base, spec.sS2, groundAt(spec.sS2), 0, lightSpots);
  buildPylon(spec, base, spec.sS1, groundAt(spec.sS1), +1, lightSpots);
  buildPylon(spec, base, spec.sN1, groundAt(spec.sN1), -1, lightSpots);
  buildArch(spec, base, Math.max(groundAt(spec.sS2 + 8), groundAt(spec.sS1 - 8)));
  yield;
  // bents every ~48 m on both approach viaducts
  const stS2 = spec.path.project(...spec.toXZ(spec.sS2, 0));
  const stN1 = spec.path.project(...spec.toXZ(spec.sN1, 0));
  for (let st = stS2 - 46; st > 25; st -= 47.5) {
    const f = spec.path.at(st, {});
    buildBent(spec, base, st, kit.ground(f.x, f.z));
  }
  for (let st = stN1 + 44; st < len - 20; st += 45.7) {
    const f = spec.path.at(st, {});
    buildBent(spec, base, st, kit.ground(f.x, f.z));
  }
  // side-span piers under the north side span (it crosses the Marin cliffs)
  yield;

  // lights (world coordinates)
  const lights = new LightSet();
  for (const [s, y, v, kind] of lightSpots) {
    const [x, z] = spec.toXZ(s, v);
    if (kind === 'beacon') lights.add(x, y, z, LIGHT_COLORS.red, 3.2, LIGHT.BLINK, 1.6, (s > 10 ? 0.5 : 0) + (v > 0 ? 0.0 : 0.02));
    else if (kind === 'obst') lights.add(x, y, z, LIGHT_COLORS.red, 2.2, LIGHT.OBSTRUCTION);
    else if (kind === 'lamp') lights.add(x, y, z, LIGHT_COLORS.sodium, 2.2, LIGHT.STEADY);
    else if (kind === 'flood') lights.add(x, y, z, LIGHT_COLORS.warm, 2.6, LIGHT.STEADY);
  }
  // world lamps provided in bridge frame already converted above; navigation lights:
  for (const v of [-GG.legV, GG.legV]) {
    const [x, z] = spec.toXZ(spec.L / 2, v);
    lights.add(x, spec.roadAtS(spec.L / 2) - GG.trussDepth - 0.6, z, LIGHT_COLORS.green, 1.6, LIGHT.STEADY);
  }
  for (const sT of [0, spec.L]) {
    for (const v of [-24, 24]) {
      const [x, z] = spec.toXZ(sT, v);
      lights.add(x, 12.5, z, LIGHT_COLORS.red, 1.4, LIGHT.BLINK, 2.5, 0.3);
    }
  }
  return { base, farOnly, mid, near, lights, origin };
}

/** Registers collision primitives (world coordinates) into an ObstacleSet. */
export function goldenGateObstacles(set, spec = goldenGateSpec()) {
  const { toXZ, A, L } = spec;
  const ax = A[0], az = A[1];
  // towers: legs per tier, portals, deck strut, piers
  for (const sT of [0, L]) {
    for (const side of [-1, 1]) {
      for (const [y0raw, y1, du, dv] of GG.tiers) {
        const y0 = y0raw ?? GG.pierTop;
        const [x, z] = toXZ(sT, side * GG.legV);
        set.obb(x, (y0 + y1) / 2, z, du / 2, (y1 - y0) / 2, dv / 2, ax, az);
      }
      const [x, z] = toXZ(sT, side * GG.legV);
      set.obb(x, 225, z, 5, 2.5, 3.9, ax, az);
    }
    GG.portals.forEach(([y0, y1], pi) => {
      const [x, z] = toXZ(sT, 0);
      set.obb(x, (y0 + y1) / 2, z, (GG.tiers[pi][2] - 3.2) / 2, (y1 - y0) / 2 + 0.5, GG.legV, ax, az);
    });
    const [x, z] = toXZ(sT, 0);
    set.obb(x, (GG.deckStrutY[0] + GG.deckStrutY[1]) / 2, z, 7.2, (GG.deckStrutY[1] - GG.deckStrutY[0]) / 2, GG.legV, ax, az);
    set.obb(x, -10, z, 12.5, 20.5, 23, ax, az); // pier
  }
  // south tower fender ring (7.5 m high oval wall around the pier)
  {
    const seg = 14;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const p0 = toXZ(Math.sin(a0) * 23.5, Math.cos(a0) * 45.5);
      const p1 = toXZ(Math.sin(a1) * 23.5, Math.cos(a1) * 45.5);
      set.obbAlong(p0[0], p0[1], p1[0], p1[1], 1.8, -6, 7.5);
    }
  }
  // deck: OBB chain along the path from truss bottom to railing top (±railV)
  const { path } = spec;
  const f0 = {}, f1 = {};
  const step = 25;
  for (let st = 0; st < path.length; st += step) {
    const st1 = Math.min(path.length, st + step);
    path.at(st, f0);
    path.at(st1, f1);
    const yTop = Math.max(f0.y, f1.y) + 1.4;
    const yBot = Math.min(f0.y, f1.y) - GG.trussDepth;
    set.obbAlong(f0.x, f0.z, f1.x, f1.z, GG.legV + 0.6, yBot, yTop);
  }
  // main cables (capsule chains, coarser than the render mesh)
  for (const v of [-GG.legV, GG.legV]) {
    const pts = [];
    const add = (s) => {
      const [x, z] = toXZ(s, v);
      pts.push([x, spec.cable(s), z]);
    };
    for (let i = 0; i <= 12; i++) add(spec.sS1 + ((0 - spec.sS1) * i) / 12);
    for (let i = 1; i <= 64; i++) add((L * i) / 64);
    for (let i = 1; i <= 12; i++) add(L + ((spec.sN1 - L) * i) / 12);
    set.capsuleChain(pts, GG.cableR + 0.3);
  }
  // suspender rows (main span + side spans), one row per cable per span
  const st = suspenderStations(spec);
  const spans = [st.filter((s) => s < 0), st.filter((s) => s > 0 && s < L), st.filter((s) => s > L)];
  for (const row of spans) {
    if (row.length < 2) continue;
    const sp = row[1] - row[0];
    const y0 = row.map((s) => spec.roadAtS(s));
    const y1 = row.map((s) => spec.cable(s));
    for (const v of [-GG.legV, GG.legV]) {
      const [ox, oz] = toXZ(row[0], v);
      set.row(ox, oz, ax, az, sp, y0, y1, 0.35);
    }
  }
  // pylons
  for (const [s, anchor] of [[spec.sS2, 0], [spec.sS1, 1], [spec.sN1, -1]]) {
    const road = spec.roadAtS(s);
    const [x, z] = toXZ(s, 0);
    set.obb(x, (road + 14.6 - 40) / 2, z, 6.5, (road + 14.6 + 40) / 2, 21.5, ax, az);
    if (anchor) {
      const [x2, z2] = toXZ(s + anchor * 17, 0);
      set.obb(x2, (road - 8 - 40) / 2, z2, 17, (road - 8 + 40) / 2, 18, ax, az);
    }
  }
  // Fort Point arch volume (below the deck between S2 and S1)
  {
    const a = spec.sS2 + 6.5, b = spec.sS1 - 6.5;
    const sm = (a + b) / 2;
    const [x, z] = toXZ(sm, 0);
    const top = spec.roadAtS(sm) - GG.trussDepth;
    // two rib slabs; the arch interior (over the fort) stays flyable only for tiny craft — keep ribs only
    for (const v of [-10.5, 10.5]) {
      const [xr, zr] = toXZ(sm, v);
      set.obb(xr, (top + 8) / 2, zr, (b - a) / 2, (top - 8) / 2, 1.2, ax, az);
    }
    void x;
    void z;
  }
  return set;
}

/** bridgePaths entry: one lane polyline per direction at road-surface height (3 lanes each). */
export function goldenGateLanes(spec = goldenGateSpec()) {
  const { path } = spec;
  // centreline stations run SF -> Marin (northbound). NB lanes on the right (+v).
  const nb = path.lane(4.7, { step: 25 });
  const sb = path.lane(-4.7, { step: 25, reverse: true });
  return { lanes: [nb, sb], speedKmh: 72, lanesPerDirection: 3, laneWidth: 3.1, directions: ['north', 'south'] };
}

/**
 * Fly-under gate at the centre of the main span: { x, z, heading (passage direction, deg true,
 * eastbound into the Bay), maxY (truss underside, m MSL), clearance, axisDeg (deck axis), halfWidth }.
 */
export function goldenGateFlyUnder(spec = goldenGateSpec()) {
  const [x, z] = spec.toXZ(spec.L / 2, 0);
  const axisDeg = (Math.atan2(spec.A[0], -spec.A[1]) * 180) / Math.PI;
  const axis = (axisDeg + 360) % 360;
  const maxY = Math.round((spec.roadAtS(spec.L / 2) - GG.trussDepth - 0.4) * 10) / 10;
  return {
    x: Math.round(x * 10) / 10,
    z: Math.round(z * 10) / 10,
    heading: Math.round(((axis + 90) % 360) * 10) / 10,
    passageHeading: Math.round(((axis + 90) % 360) * 10) / 10,
    axisDeg: Math.round(axis * 100) / 100,
    maxY,
    clearance: maxY,
    halfWidth: Math.round(spec.L / 2 - 30),
  };
}
