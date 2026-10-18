// San Francisco–Oakland Bay Bridge.
//
// WEST SPAN (1936): two complete suspension bridges joined at the concrete centre anchorage W4.
// Positions of the SF anchorage W1, towers W2/W3/W5/W6, W4 and the Yerba Buena Island anchorage
// come from Overture bridge supports (refData.js). Published figures: main spans 704 m (2310 ft),
// side spans 354 m, towers ≈ 160 m above water, clearance ≈ 67 m (220 ft), double-deck stiffening
// truss (upper deck westbound, lower deck eastbound, 5 lanes each), suspenders every 9.14 m (30 ft),
// cables ≈ 0.73 m. "The Bay Lights" LED sculpture runs on the north-side suspenders.
// YERBA BUENA ISLAND: double-deck tunnel (Art Deco portals).
// EAST SPAN (2013): self-anchored suspension span (single 160 m tower T1, main span 385 m, back
// span 180 m, single cable looping around E2, two side-by-side decks), then the Skyway (concrete
// box girders on twin piers, ≈ 160 m spans) descending to the Oakland touchdown.
//
// Bridge frame for the west span: s = metres from W1 towards Yerba Buena Island, v = metres to
// the right (south-east), y = metres MSL.

import { Mesher, concreteFlood } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { DeckPath, pchip } from './path.js';
import { BB_REF } from './refData.js';
import { worldMesher, buildDeck, buildDeckChunked, buildPiers, deckLamps, deckObstacles, pierObstacles, profileAlong, at, sweep, stations, ROAD_DY as APPROACH_ROAD_DY } from './viaduct.js';

/** Lane layout shared by the decks and the bridgePaths: 5 lanes of 12 ft, centred on the deck axis. */
export const BB_LANE = { width: 3.66, count: 5, lines: [-5.49, -1.83, 1.83, 5.49] };

const COL = {
  steel: 0x8f979c, // Bay Bridge grey
  steelDark: 0x6c7377,
  concrete: 0xb3aea3,
  concreteDark: 0x8f8a80,
  asphalt: 0x3e3f42,
  white: 0xe6e6e1,
  sasDeck: 0xc9c9c3,
};

// ---------------------------------------------------------------------------------------------
// West span spec

/** Pure geometry/profile spec of the west span (shared by builder, collision, lanes, tests). */
export function bayWestSpec(ref = BB_REF) {
  const W = ref.west;
  const O = W.W1;
  const dx = W.YBI[0] - O[0], dz = W.YBI[1] - O[1];
  const Lt = Math.hypot(dx, dz);
  const A = [dx / Lt, dz / Lt];
  const R = [-A[1], A[0]];
  const toXZ = (s, v) => [O[0] + A[0] * s + R[0] * v, O[1] + A[1] * s + R[1] * v];
  const toSV = (x, z) => [(x - O[0]) * A[0] + (z - O[1]) * A[1], (x - O[0]) * R[0] + (z - O[1]) * R[1]];
  const st = {};
  for (const k of Object.keys(W)) st[k] = toSV(W[k][0], W[k][1])[0];
  const towers = [st.W2, st.W3, st.W5, st.W6];
  const mid1 = (st.W2 + st.W3) / 2, mid2 = (st.W5 + st.W6) / 2;
  // Yerba Buena Island tunnel: Overture's tunnel segment carries vertices at both portals (163 m
  // apart — the published bore is 540 ft / 165 m); the truss runs on over the island's west slope
  // (on steel bents) from the YBI anchorage up to the west portal
  const tunS = ref.tunnelEB.map(([x, z]) => toSV(x, z)[0]).sort((a, b) => a - b);
  const portalW = tunS.length >= 4 ? tunS[1] : st.YBI + 120;
  const portalE = tunS.length >= 4 ? tunS[tunS.length - 2] : portalW + 163;
  const sEnd = portalW; // the double-deck truss ends at the west portal
  // lower deck road (eastbound) along the truss; upper = lower + DECK_GAP
  const lowerRoad = pchip([
    [0, 49.5], [st.W2 * 0.5, 55.5], [st.W2, 61.5], [mid1, 69.6], [st.W3, 62], [st.W4, 61], [st.W5, 62],
    [mid2, 69.6], [st.W6, 61.5], [(st.W6 + st.YBI) / 2, 59], [st.YBI, 57.5], [sEnd + 200, 57],
  ]);
  const DECK_GAP = 9.1;
  const upperRoad = (s) => lowerRoad(s) + DECK_GAP;
  // main cables: saddles at the towers, anchorages at W1, W4 (centre) and YBI
  const SADDLE = 153.5;
  const anchor = { W1: [st.W1 + 8, 66], W4a: [st.W4 - 13, 91], W4b: [st.W4 + 13, 91], YBI: [st.YBI - 9, 76] };
  const lowMain = (m) => upperRoad(m) + 4.6;
  const parab = (s, s0, y0, s1, y1, sag) => {
    const t = (s - s0) / (s1 - s0);
    return y0 + (y1 - y0) * t - 4 * sag * t * (1 - t);
  };
  const mainSpan = (s, a, b) => {
    const mid = (a + b) / 2;
    const t = (s - mid) / ((b - a) / 2);
    return lowMain(mid) + (SADDLE - lowMain(mid)) * t * t;
  };
  const cable = (s) => {
    if (s < st.W2) return parab(s, anchor.W1[0], anchor.W1[1], st.W2, SADDLE, 7);
    if (s <= st.W3) return mainSpan(s, st.W2, st.W3);
    if (s < st.W4) return parab(s, st.W3, SADDLE, anchor.W4a[0], anchor.W4a[1], 6);
    if (s < st.W5) return parab(s, anchor.W4b[0], anchor.W4b[1], st.W5, SADDLE, 6);
    if (s <= st.W6) return mainSpan(s, st.W5, st.W6);
    return parab(s, st.W6, SADDLE, anchor.YBI[0], anchor.YBI[1], 6.5);
  };
  /** cable segments [s0, s1] (between anchorages / saddles) */
  const cableRuns = [
    [anchor.W1[0], st.W2], [st.W2, st.W3], [st.W3, anchor.W4a[0]],
    [anchor.W4b[0], st.W5], [st.W5, st.W6], [st.W6, anchor.YBI[0]],
  ];
  const trussPath = new DeckPath([toXZ(-40, 0), toXZ(sEnd, 0)], (s) => lowerRoad(s - 40));
  const tunnelPath = new DeckPath([toXZ(portalW, 0), toXZ(portalE, 0)], (s) => lowerRoad(portalW + s));
  return {
    ref, O, A, R, Lt, toXZ, toSV, st, towers, mid1, mid2, sEnd, portalW, portalE, lowerRoad, upperRoad, DECK_GAP, cable, cableRuns,
    SADDLE, anchor, trussPath, tunnelPath,
    CABLE_V: 11.6, // cable planes (± m) — just outside the truss
    LEG_V: 13.4, // tower leg centres (the truss passes between the legs)
    TRUSS_V: 10.0, // truss planes
    TOWER_TOP: 160,
  };
}

/** Approach viaduct paths (west of W1) with road profiles. */
export function bayApproachSpec(spec = bayWestSpec()) {
  const { ref, st, toXZ } = spec;
  // upper approach (westbound): Overture polyline reversed to run SF -> W1 (station increasing east)
  const up = ref.upper.slice().reverse();
  const cutUp = cutAtS(up, spec, st.W1 + 2);
  const upper = new DeckPath(cutUp);
  upper.elev = profileAlong(upper, [
    [up[0][0], up[0][1], 24], [-1400, -17985, 33], [-1200, -18150, 43.5], [-1018, -18320, 53], [...toXZ(st.W1, 0), spec.upperRoad(st.W1)],
  ]);
  const lo = cutAtS(ref.lower, spec, st.W1 + 2);
  const lower = new DeckPath(lo);
  lower.elev = profileAlong(lower, [
    [lo[0][0], lo[0][1], 21], [-1216, -18152, 31], [-1079, -18257, 41], [...toXZ(st.W1, 0), spec.lowerRoad(st.W1)],
  ]);
  return { upper, lower };
}

/** Truncates an SF->east polyline where its projection on the truss axis reaches sMax; ends on the axis. */
function cutAtS(pts, spec, sMax) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [s] = spec.toSV(pts[i][0], pts[i][1]);
    if (s >= sMax) {
      const [sp] = spec.toSV(pts[i - 1][0], pts[i - 1][1]);
      const t = (sMax - sp) / (s - sp);
      const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
      const z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
      out.push([x, z]);
      break;
    }
    out.push(pts[i]);
  }
  // snap the last point onto the truss axis so the approach meets the truss deck
  const last = out[out.length - 1];
  const [s] = spec.toSV(last[0], last[1]);
  out[out.length - 1] = spec.toXZ(s, 0);
  return out;
}

/** Suspender stations of the west span (every 9.14 m where the cable clears the upper deck). */
export function bayWestSuspenders(spec = bayWestSpec()) {
  const out = [];
  const { st } = spec;
  const P = 9.144;
  const runs = [
    [st.W1 + 14, st.W2 - 6], [st.W2 + 6, st.W3 - 6], [st.W3 + 6, st.W4 - 16],
    [st.W4 + 16, st.W5 - 6], [st.W5 + 6, st.W6 - 6], [st.W6 + 6, st.YBI - 12],
  ];
  for (const [a, b] of runs) {
    const n = Math.floor((b - a) / P);
    const off = (b - a - n * P) / 2;
    for (let i = 0; i <= n; i++) {
      const s = a + off + i * P;
      if (spec.cable(s) - spec.upperRoad(s) > 1.2) out.push(s);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// West span geometry (bridge frame: local [s, y, v])

function frameOf(m, spec, origin) {
  const o = [spec.O[0] - origin[0], -origin[1], spec.O[1] - origin[2]];
  return m.setFrame(o, [spec.A[0], 0, spec.A[1]], [0, 1, 0], [spec.R[0], 0, spec.R[1]]);
}

function buildWestTower(m, spec, sT, lightSpots, groundY) {
  const V = spec.LEG_V;
  const C = spec.CABLE_V;
  const lowRoad = spec.lowerRoad(sT);
  const top = spec.TOWER_TOP;
  // concrete pier with a rounded nose up/down stream
  m.paint(COL.concrete, 0.9, 0, 0.9).glow(0.03, 0.028, 0.024).thin(0);
  const pier = [];
  for (let k = 0; k <= 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * Math.PI;
    pier.push([sT + Math.sin(a) * 12, 22 - 12 + Math.cos(a) * 12]);
  }
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI;
    pier.push([sT + Math.sin(a) * 12, -22 + 12 + Math.cos(a) * 12]);
  }
  const pierTop = 13;
  m.prism(pier, Math.min(groundY, -4) - 6, pierTop, 2);
  // steel legs: tapered cellular boxes with corner setbacks every ~40 m
  m.paint(COL.steel, 0.55, 0.35, 0.55).glow(0.05, 0.055, 0.06);
  const tiers = [[pierTop, 52, 9.6, 7.6], [52, 92, 8.8, 7.0], [92, 126, 8.0, 6.4], [126, top - 3, 7.2, 5.8]];
  for (const sd of [-1, 1]) {
    for (const [y0, y1, du, dv] of tiers) {
      m.box(sT - du / 2, y0, sd * V - dv / 2, sT + du / 2, y1, sd * V + dv / 2, 0);
      // vertical stiffener ribs on the long faces
      for (const k of [-1, 1]) m.box(sT + k * du * 0.22 - 0.3, y0, sd * V - dv / 2 - 0.25, sT + k * du * 0.22 + 0.3, y1, sd * V + dv / 2 + 0.25);
    }
    // saddle housing + cap (over the cable, on the inner part of the leg top)
    m.box(sT - 4.4, top - 3, sd * V - 3.6, sT + 4.4, top - 0.6, sd * V + 3.6);
    m.box(sT - 3.2, top - 0.6, sd * C - 2.2, sT + 3.2, top, sd * C + 2.2);
    lightSpots.push([sT, top + 0.6, sd * V, 'beacon']);
    lightSpots.push([sT + 4.8, 105, sd * (V + 3.6), 'obst']);
  }
  // horizontal struts
  const inner = V - 3.0; // leg inner faces (≈ ±10.4: the truss passes between them)
  const strut = (y, h, d = 5.2) => m.box(sT - d / 2, y - h / 2, -inner, sT + d / 2, y + h / 2, inner);
  const beamV = (y0, v0, y1, v1, w = 1.7) => m.thin(0.6).beam([sT, y0, v0], [sT, y1, v1], w, w);
  strut(pierTop + 1.5, 3);
  const under = lowRoad - 3.5;
  strut(under, 3.4, 7);
  const levels = [spec.upperRoad(sT) + 13, 106, 130, top - 4];
  for (const y of levels) strut(y, 3.2);
  m.thin(0);
  // X bracing: below the deck and in each panel above it
  const panels = [[pierTop + 3, (pierTop + under) / 2], [(pierTop + under) / 2, under - 1.7]];
  for (let i = 0; i < levels.length - 1; i++) panels.push([levels[i] + 1.6, levels[i + 1] - 1.6]);
  for (const [y0, y1] of panels) {
    beamV(y0, -inner, y1, inner);
    beamV(y0, inner, y1, -inner);
  }
  m.thin(0);
}

function buildAnchorage(m, spec, s0, s1, top, base, halfV, lightSpots, opts = {}) {
  const { housing = true, glow = 0.04 } = opts;
  // night: a dim wash from floodlights at the base fading upwards; pilasters brighter than the
  // recessed walls so the Art Deco massing reads instead of a flat pale block
  const lowRoad = spec.lowerRoad((s0 + s1) / 2);
  const baseY = Math.max(base, 0) + 6;
  const wall = concreteFlood(baseY, glow, 0.7, 26);
  const rib = concreteFlood(baseY, glow, 1.3, 26);
  m.paint(COL.concrete, 0.88, 0, 0.9).glow(0, 0, 0).thin(0).emitBy(wall);
  // body under the decks
  m.box(s0, base, -halfV, s1, lowRoad - 2.2, halfV);
  if (housing) {
    // cable housings on both sides of the truss, rising above the upper deck (Art Deco steps)
    for (const sd of [-1, 1]) {
      const v0 = sd > 0 ? spec.TRUSS_V + 1.2 : -halfV;
      const v1 = sd > 0 ? halfV : -(spec.TRUSS_V + 1.2);
      m.emitBy(wall);
      m.box(s0, lowRoad - 2.3, v0, s1, top - 4, v1);
      m.emitBy(concreteFlood(baseY, glow, 0.5, 26)); // stepped cornices: lit from below only faintly
      m.box(s0 + 1.2, top - 4, v0 + (sd > 0 ? 0 : 1.2), s1 - 1.2, top - 1.5, v1 - (sd > 0 ? 1.2 : 0));
      m.box(s0 + 2.6, top - 1.5, v0 + (sd > 0 ? 0.6 : 2.6), s1 - 2.6, top, v1 - (sd > 0 ? 2.6 : 0.6));
      // pilaster ribs on the outer face
      m.emitBy(rib);
      const vo = sd > 0 ? v1 : v0;
      for (let k = 0; k < 5; k++) {
        const s = s0 + 3 + (k * (s1 - s0 - 6)) / 4;
        m.box(s - 0.5, lowRoad - 2, vo - 0.4, s + 0.5, top - 5, vo + 0.4);
      }
      lightSpots.push([(s0 + s1) / 2, top + 0.5, sd * (halfV - 2), 'obst']);
    }
    // portal beam over the decks
    m.emitBy(concreteFlood(baseY, glow, 0.5, 26));
    m.box(s0 + 2, top - 7, -(spec.TRUSS_V + 1.3), s1 - 2, top - 3, spec.TRUSS_V + 1.3);
  }
  m.emitBy(null);
}

/** Double-deck stiffening truss + decks between stations a and b (frame [s, y, v]). */
function buildTruss(far, farOnly, mid, near, spec, a, b, lightSpots) {
  const P = 9.144; // panel length (= suspender spacing)
  const n = Math.max(1, Math.round((b - a) / P));
  const step = (b - a) / n;
  const V = spec.TRUSS_V;
  const lo = spec.lowerRoad, up = spec.upperRoad;
  for (let i = 0; i < n; i++) {
    const s0 = a + i * step, s1 = s0 + step;
    const L0 = lo(s0), L1 = lo(s1), U0 = up(s0), U1 = up(s1);
    // upper deck: asphalt top, steel edge girders
    far.paint(COL.asphalt, 0.9, 0, 0.3).glow(0.006, 0.005, 0.004);
    far.quad([s0, U0, -V + 0.6], [s0, U0, V - 0.6], [s1, U1, V - 0.6], [s1, U1, -V + 0.6].map((x) => x));
    far.paint(COL.steelDark, 0.7, 0.3, 0.6).glow(0.01, 0.011, 0.012);
    far.quad([s0, U0 - 0.9, V - 0.6], [s0, U0 - 0.9, -V + 0.6], [s1, U1 - 0.9, -V + 0.6], [s1, U1 - 0.9, V - 0.6]);
    // lower deck slab (inside the truss) — top and bottom
    far.paint(COL.asphalt, 0.9, 0, 0.3).glow(0.006, 0.005, 0.004);
    far.quad([s0, L0, -V + 0.6], [s0, L0, V - 0.6], [s1, L1, V - 0.6], [s1, L1, -V + 0.6]);
    far.paint(COL.steelDark, 0.75, 0.3, 0.7).glow(0.008, 0.009, 0.01);
    far.quad([s0, L0 - 1.6, V], [s0, L0 - 1.6, -V], [s1, L1 - 1.6, -V], [s1, L1 - 1.6, V]);
    // far-only: solid truss walls
    if (farOnly) {
      farOnly.paint(COL.steel, 0.6, 0.35, 0.6).glow(0.03, 0.033, 0.036);
      for (const sd of [-1, 1]) {
        const q = [[s0, L0 - 1.6, sd * V], [s1, L1 - 1.6, sd * V], [s1, U1 + 0.2, sd * V], [s0, U0 + 0.2, sd * V]];
        if (sd > 0) farOnly.quad(q[0], q[1], q[2], q[3]);
        else farOnly.quad(q[1], q[0], q[3], q[2]);
      }
    }
    // lattice (mid tier): chords, verticals, Warren diagonals, floor beams, sway bracing
    mid.paint(COL.steel, 0.58, 0.35, 0.6).glow(0.03, 0.033, 0.036);
    for (const sd of [-1, 1]) {
      const v = sd * V;
      mid.thin(0.45).beam([s0, U0 - 0.4, v], [s1, U1 - 0.4, v], 0.9, 1.0, true);
      mid.beam([s0, L0 - 1.3, v], [s1, L1 - 1.3, v], 0.9, 1.1, true);
      mid.beam([s0, L0 - 1.0, v], [s0, U0 - 0.8, v], 0.7, 0.7);
      if (i % 2 === 0) mid.thin(0.3).beam([s0, U0 - 0.8, v], [s1, L1 - 1.0, v], 0.55, 0.55);
      else mid.thin(0.3).beam([s0, L0 - 1.0, v], [s1, U1 - 0.8, v], 0.55, 0.55);
    }
    // lower-deck railing posts are hidden; upper sway frame every other panel
    if (i % 2 === 0) mid.thin(0.25).beam([s0, U0 - 1.6, -V], [s0, U0 - 1.6, V], 0.5, 0.8);
    mid.thin(0.3).beam([s0, L0 - 1.6, -V], [s1, L1 - 1.6, V], 0.4, 0.4);
    mid.beam([s0, L0 - 1.6, V], [s1, L1 - 1.6, -V], 0.4, 0.4);
    mid.thin(0);
    // near: upper deck railings + lane lines
    near.paint(COL.steel, 0.5, 0.4, 0.4).glow(0.02, 0.02, 0.022).thin(0.06);
    for (const sd of [-1, 1]) {
      near.beam([s0, U0 + 1.05, sd * (V - 0.35)], [s1, U1 + 1.05, sd * (V - 0.35)], 0.14, 0.2, true);
      near.beam([s0, U0 + 0.1, sd * (V - 0.35)], [s0, U0 + 1.05, sd * (V - 0.35)], 0.12, 0.12, true);
    }
    near.thin(0).paint(0xdedbd0, 0.6, 0, 0.2).glow(0.008, 0.008, 0.008);
    // upper deck (westbound) and lower deck (eastbound) lane lines; heights follow the grade
    const ka = 1 / step, kb = 4 / step;
    for (const [y0, y1] of [[U0, U1], [L0, L1]]) {
      const ya = y0 + (y1 - y0) * ka + 0.03, yb = y0 + (y1 - y0) * kb + 0.03;
      for (const v of BB_LANE.lines) near.quad([s0 + 1, ya, v - 0.08], [s0 + 1, ya, v + 0.08], [s0 + 4, yb, v + 0.08], [s0 + 4, yb, v - 0.08]);
    }
    if (i % 5 === 0) {
      // upper-deck lamps (pairs) + lower-deck ceiling lights
      for (const sd of [-1, 1]) {
        lightSpots.push([s0 + step / 2, U0 + 9.5, sd * (V - 2.2), 'lamp']);
        near.paint(COL.steelDark, 0.5, 0.5, 0.2).glow(0, 0, 0).thin(0.1);
        near.beam([s0 + step / 2, U0, sd * (V - 0.5)], [s0 + step / 2, U0 + 9.8, sd * (V - 0.5)], 0.24, 0.24);
        near.beam([s0 + step / 2, U0 + 9.8, sd * (V - 0.5)], [s0 + step / 2, U0 + 9.9, sd * (V - 2.4)], 0.18, 0.18);
        near.thin(0);
      }
      lightSpots.push([s0 + step / 2, L0 + 6.2, 0, 'lowlamp']);
    }
  }
}

/** Quad a-b-c-d (frame-local) with its front face turned towards direction n. */
function quadToward(m, a, b, c, d, n) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) m.quad(a, b, c, d);
  else m.quad(a, d, c, b);
}

/** Depth (m) of the modelled bore behind each Yerba Buena Island tunnel portal. */
export const YBI_BORE = 18;

/**
 * Large portal of the Yerba Buena Island tunnel at station s; the bore runs from s towards +dir
 * (into the hill). groundSV(s, v) = terrain height. The head wall goes into `m`; the bore behind
 * it (lining, both road decks, a dark end wall) is built from INWARD-facing surfaces only, in the
 * near tier (`near`, no shadows): seen through the arch it reads as a dark tunnel, while from
 * outside the hill nothing of it can show where the smoothed DEM over the bore is lower than the
 * lining (back faces are culled) — no box sticking out of the hillside.
 */
function buildPortal(m, near, spec, s, dir, lightSpots, groundSV = () => -100) {
  const lo = spec.lowerRoad(s), upr = spec.upperRoad(s);
  const y0 = lo - 4, y1 = upr + 15;
  const halfW = 22, thick = 4;
  const oHalf = 12.2, spring = upr + 1.5, rise = 6.5;
  const arch = (v) => {
    const t = v / oHalf;
    return spring + rise * Math.sqrt(Math.max(0, 1 - t * t));
  };
  m.paint(COL.concrete, 0.88, 0, 0.85).glow(0, 0, 0).thin(0).emitBy(concreteFlood(lo, 0.08, 1, 18));
  const N = 16;
  const vs = [-halfW];
  for (let k = 0; k <= N; k++) vs.push(-oHalf + (2 * oHalf * k) / N);
  vs.push(halfW);
  const sF = s, sB = s - dir * thick; // front face at s, wall extends back into the hill
  const face = (sf, flip) => {
    for (let i = 0; i < vs.length - 1; i++) {
      const va = vs[i], vb = vs[i + 1];
      const inA = Math.abs(va) <= oHalf + 1e-6 && Math.abs(vb) <= oHalf + 1e-6;
      const ya = inA ? arch(va) : y0, yb = inA ? arch(vb) : y0;
      const q = [[sf, ya, va], [sf, yb, vb], [sf, y1, vb], [sf, y1, va]];
      if (flip) m.quad(q[1], q[0], q[3], q[2]);
      else m.quad(q[0], q[1], q[2], q[3]);
    }
  };
  // front faces toward -dir; quad orientation flips with dir
  face(sF, dir > 0);
  face(sB, dir < 0);
  // intrados of the arch + jambs
  for (let k = 0; k < N; k++) {
    const va = -oHalf + (2 * oHalf * k) / N, vb = -oHalf + (2 * oHalf * (k + 1)) / N;
    const q = [[sF, arch(va), va], [sB, arch(va), va], [sB, arch(vb), vb], [sF, arch(vb), vb]];
    if (dir > 0) m.quad(q[0], q[1], q[2], q[3]);
    else m.quad(q[1], q[0], q[3], q[2]);
  }
  for (const sd of [-1, 1]) {
    const v = sd * oHalf;
    quadToward(m, [sB, y0, v], [sF, y0, v], [sF, spring, v], [sB, spring, v], [0, 0, -sd]);
  }
  // top, sides, Art Deco fins and a stepped parapet
  m.box(Math.min(sF, sB), y1, -halfW - 0.5, Math.max(sF, sB), y1 + 1.6, halfW + 0.5);
  m.box(Math.min(sF, sB) + (dir > 0 ? 0 : 1), y1 + 1.6, -halfW * 0.45, Math.max(sF, sB) - (dir > 0 ? 1 : 0), y1 + 3.6, halfW * 0.45);
  for (const v of [-halfW + 1.5, -oHalf - 2.2, oHalf + 2.2, halfW - 1.5]) {
    m.box(sF - dir * 0.01 - 0.6, y0, v - 0.9, sF + 0.6, y1 + 0.8, v + 0.9);
  }
  m.emitBy(null);
  // ---- the bore (inward-facing only) ------------------------------------------------------------
  const sE = s + dir * YBI_BORE;
  const back = [-dir, 0, 0]; // towards the portal
  // dark end wall: in the base tier so the arch never shows daylight through the hill from afar
  // (it lies wholly under the island's surface, so its shadow can't fall on anything visible)
  m.paint(0x141311, 0.95, 0, 0).glow(0.004, 0.0035, 0.003);
  quadToward(m, [sE, lo - 0.6, -oHalf - 0.2], [sE, lo - 0.6, oHalf + 0.2], [sE, spring + rise + 0.2, oHalf + 0.2], [sE, spring + rise + 0.2, -oHalf - 0.2], back);
  // lining walls + vaulted ceiling (concrete, faintly lit by the tunnel lamps at night)
  near.paint(0x6b675f, 0.95, 0, 0.5).glow(0.035, 0.03, 0.02).thin(0);
  for (const sd of [-1, 1]) {
    const v = sd * oHalf;
    quadToward(near, [s, lo - 0.5, v], [sE, lo - 0.5, v], [sE, spring, v], [s, spring, v], [0, 0, -sd]);
  }
  for (let k = 0; k < N; k++) {
    const va = -oHalf + (2 * oHalf * k) / N, vb = -oHalf + (2 * oHalf * (k + 1)) / N;
    const vm = (va + vb) / 2;
    const ya = arch(va), yb = arch(vb);
    // inward = down and towards the bore axis
    quadToward(near, [s, ya, va], [sE, ya, va], [sE, yb, vb], [s, yb, vb], [0, -1, -vm * 0.2]);
  }
  // the two road decks inside (asphalt tops, the upper deck's soffit over the lower roadway)
  near.paint(0x2f2f31, 0.92, 0, 0.3).glow(0.01, 0.009, 0.007);
  quadToward(near, [s, lo, -oHalf], [sE, lo, -oHalf], [sE, lo, oHalf], [s, lo, oHalf], [0, 1, 0]);
  quadToward(near, [s, upr, -oHalf], [sE, upr, -oHalf], [sE, upr, oHalf], [s, upr, oHalf], [0, 1, 0]);
  near.paint(0x4a4741, 0.95, 0, 0.4).glow(0.03, 0.026, 0.018);
  quadToward(near, [s, upr - 1.4, -oHalf], [sE, upr - 1.4, -oHalf], [sE, upr - 1.4, oHalf], [s, upr - 1.4, oHalf], [0, -1, 0]);
  // deck edge (front face of the upper deck slab at the portal)
  quadToward(near, [s, upr - 1.4, -oHalf], [s, upr - 1.4, oHalf], [s, upr, oHalf], [s, upr, -oHalf], back);
  void groundSV;
  lightSpots.push([s - dir * 2, y1 - 3, -oHalf - 2.2, 'flood']);
  lightSpots.push([s - dir * 2, y1 - 3, oHalf + 2.2, 'flood']);
  lightSpots.push([s + dir * 8, lo + 5.5, 0, 'lowlamp']);
  lightSpots.push([s + dir * 8, upr + 5.5, 0, 'lowlamp']);
}

/** Truss support bents on Yerba Buena Island's west slope: [{ s, ground }]. Pure. */
export function ybiSlopeBents(spec, groundSV) {
  const out = [];
  const s0 = spec.st.YBI + 6, s1 = spec.portalW - 6;
  const n = Math.max(1, Math.round((s1 - s0) / 30));
  for (let i = 1; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    const ground = Math.min(groundSV(s, -spec.TRUSS_V), groundSV(s, spec.TRUSS_V));
    if (spec.lowerRoad(s) - 1.6 - ground > 2) out.push({ s, ground });
  }
  return out;
}

function buildSlopeBent(m, spec, s, ground) {
  const top = spec.lowerRoad(s) - 1.6;
  const V = spec.TRUSS_V;
  m.paint(COL.steel, 0.55, 0.35, 0.55).glow(0.012, 0.013, 0.014).thin(0.5);
  for (const sd of [-1, 1]) m.beam([s, ground - 2, sd * V], [s, top, sd * V], 1.4, 1.8);
  m.beam([s, top - 0.6, -V - 0.6], [s, top - 0.6, V + 0.6], 1.6, 1.2);
  if (top - ground > 6) {
    m.thin(0.25).beam([s, ground, -V], [s, top - 1.2, V], 0.45, 0.45);
    m.beam([s, ground, V], [s, top - 1.2, -V], 0.45, 0.45);
  }
  m.thin(0);
  m.paint(COL.concrete, 0.9, 0, 0.8).glow(0.01, 0.01, 0.01);
  for (const sd of [-1, 1]) m.box(s - 2, ground - 3, sd * V - 2, s + 2, ground + 0.6, sd * V + 2);
}

/**
 * Builds the west span + approaches + YBI tunnel portals (generator).
 * @returns {Generator<undefined, {base, farOnly, mid, near, lights, leds, origin}>}
 */
export function* buildBayWest(kit, spec = bayWestSpec()) {
  const origin = [spec.ref.west.W4[0], 0, spec.ref.west.W4[1]];
  const mk = () => frameOf(new Mesher(), spec, origin);
  const base = mk(), farOnly = mk(), mid = mk(), near = mk();
  const spots = [];
  const groundSV = (s, v = 0) => {
    const [x, z] = spec.toXZ(s, v);
    return kit.ground(x, z);
  };
  const { st } = spec;
  for (const sT of spec.towers) {
    buildWestTower(base, spec, sT, spots, groundSV(sT));
    yield;
  }
  // anchorages: W1 (SF waterfront), W4 (centre), YBI
  buildAnchorage(base, spec, st.W1 - 14, st.W1 + 14, 68, Math.min(groundSV(st.W1), 0) - 2, 20, spots, { glow: 0.045 });
  buildAnchorage(base, spec, st.W4 - 30, st.W4 + 30, 95, -8, 21, spots, { glow: 0.045 });
  buildAnchorage(base, spec, st.YBI - 16, st.YBI + 6, 79, Math.min(groundSV(st.YBI), 30) - 4, 20, spots, { glow: 0.045 });
  yield;
  // cables (tube polylines) + suspenders
  for (const v of [-spec.CABLE_V, spec.CABLE_V]) {
    for (let r = 0; r < spec.cableRuns.length; r++) {
      const [a, b] = spec.cableRuns[r];
      const pts = [];
      const n = Math.max(8, Math.round((b - a) / 12));
      for (let i = 0; i <= n; i++) {
        const s = a + ((b - a) * i) / n;
        pts.push([s, spec.cable(s), v]);
      }
      base.paint(COL.steel, 0.45, 0.6, 0.35).glow(0.02, 0.022, 0.024);
      base.thin(0.37).tube(pts, 0.37, 8);
      base.thin(0);
      if (r % 2 === 1) yield;
    }
  }
  const leds = { pos: [], s: [] };
  const sus = bayWestSuspenders(spec);
  const ledP = [0, 0, 0];
  for (let k = 0; k < sus.length; k++) {
    const s = sus[k];
    if (k % 40 === 39) yield;
    const yc = spec.cable(s) - 0.3;
    const yd = spec.upperRoad(s) - 0.4;
    for (const v of [-spec.CABLE_V, spec.CABLE_V]) {
      mid.paint(COL.steel, 0.5, 0.5, 0.3).glow(0.01, 0.011, 0.012).thin(0.04);
      mid.beam([s - 0.15, yc, v], [s - 0.15, yd, v], 0.08, 0.08, true);
      mid.beam([s + 0.15, yc, v], [s + 0.15, yd, v], 0.08, 0.08, true);
      // short outrigger from the truss to the cable plane
      mid.thin(0.2).beam([s, yd + 0.2, v], [s, yd + 0.2, Math.sign(v) * spec.TRUSS_V], 0.35, 0.45);
      mid.thin(0);
    }
    // Bay Lights: LED strand on the north-side (−v) suspender
    const v = -spec.CABLE_V - 0.25;
    const a = frameWorld(spec, s, yd + 1.0, v, ledP);
    leds.pos.push(a[0], a[1], a[2]);
    const b = frameWorld(spec, s, yc - 0.6, v, ledP);
    leds.pos.push(b[0], b[1], b[2]);
    leds.s.push(s, s);
  }
  yield;
  // double-deck truss W1 → tunnel portal, in chunks
  const a0 = st.W1 + 2, a1 = spec.sEnd - 2;
  for (let a = a0; a < a1; a += 90) {
    buildTruss(base, farOnly, mid, near, spec, a, Math.min(a1, a + 90), spots);
    yield;
  }
  // steel bents carrying the truss over the island's west slope (YBI anchorage → west portal)
  for (const sb of ybiSlopeBents(spec, groundSV)) buildSlopeBent(base, spec, sb.s, sb.ground);
  yield;
  buildPortal(base, near, spec, spec.portalW, 1, spots, groundSV);
  // east portal of the Yerba Buena Island tunnel (the east span's transition decks start here)
  buildPortal(base, near, spec, spec.portalE, -1, spots, groundSV);
  yield;
  // approaches (world-frame meshers share the same mesh via a frame switch)
  const app = bayApproachSpec(spec);
  const wf = (m) => m.setFrame([-origin[0], -origin[1], -origin[2]]);
  for (const m of [base, mid, near]) wf(m);
  for (const [path, key] of [[app.upper, 'upper'], [app.lower, 'lower']]) {
    // (the generator may pause between pieces: nothing else touches these meshers meanwhile)
    yield* buildDeckChunked(base, path, 0, path.length, { halfW: 10.2, depth: 2.6, structure: COL.steel, lines: BB_LANE.lines, soffitInset: 0.8 }, 400);
    const sts = [];
    for (let s = 12; s < path.length - 8; s += 34) sts.push(s);
    buildPiers(base, path, sts, {
      halfW: key === 'upper' ? 13 : 9.4, depth: 2.6, ground: (x, z) => kit.ground(x, z), color: COL.steel, style: 'twin', colW: 2.0,
    });
    const lights = new LightSet();
    deckLamps(near, lights, path, 0, path.length, { halfW: 10.2, spacing: 46, origin });
    for (let i = 0; i < lights.count; i++) spots.push(['world', lights.pos[i * 3], lights.pos[i * 3 + 1], lights.pos[i * 3 + 2]]);
  }
  for (const m of [base, mid, near]) frameOf(m, spec, origin);
  yield;
  // lights → world
  const lights = new LightSet();
  for (const sp of spots) {
    if (sp[0] === 'world') {
      lights.add(sp[1], sp[2], sp[3], LIGHT_COLORS.sodium, 1.3, LIGHT.STEADY);
      continue;
    }
    const [s, y, v, kind] = sp;
    const [x, z] = spec.toXZ(s, v);
    if (kind === 'beacon') lights.add(x, y, z, LIGHT_COLORS.red, 3.0, LIGHT.BLINK, 1.5, (s * 0.001) % 1);
    else if (kind === 'obst') lights.add(x, y, z, LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
    else if (kind === 'lamp') lights.add(x, y, z, LIGHT_COLORS.sodium, 1.3, LIGHT.STEADY);
    else if (kind === 'lowlamp') lights.add(x, y, z, LIGHT_COLORS.warm, 0.9, LIGHT.STEADY);
    else if (kind === 'flood') lights.add(x, y, z, LIGHT_COLORS.warm, 1.6, LIGHT.STEADY);
  }
  return { base, farOnly, mid, near, lights, leds, origin };
}

function frameWorld(spec, s, y, v, out) {
  const [x, z] = spec.toXZ(s, v);
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

/** West span collision primitives (world coordinates). */
export function bayWestObstacles(set, spec = bayWestSpec(), kit = { ground: () => 0 }) {
  const { st, toXZ, A } = spec;
  const ax = A[0], az = A[1];
  const V = spec.CABLE_V;
  for (const sT of spec.towers) {
    for (const sd of [-1, 1]) {
      const [x, z] = toXZ(sT, sd * spec.LEG_V);
      set.obb(x, (13 + spec.TOWER_TOP) / 2, z, 5, (spec.TOWER_TOP - 13) / 2, 4, ax, az);
    }
    const [x, z] = toXZ(sT, 0);
    set.obb(x, -2, z, 12, 15, 22, ax, az); // pier
    // struts + bracing panels: thin walls between the legs (X bracing is not flyable)
    set.obb(x, (13 + spec.lowerRoad(sT) - 2) / 2, z, 1.6, (spec.lowerRoad(sT) - 15) / 2, spec.LEG_V - 3, ax, az);
    const y0 = spec.upperRoad(sT) + 11.5;
    set.obb(x, (y0 + spec.TOWER_TOP) / 2, z, 2.6, (spec.TOWER_TOP - y0) / 2, spec.LEG_V - 3, ax, az);
  }
  // anchorages
  for (const [s0, s1, top] of [[st.W1 - 14, st.W1 + 14, 68], [st.W4 - 30, st.W4 + 30, 95], [st.YBI - 16, st.YBI + 6, 79]]) {
    const [x, z] = toXZ((s0 + s1) / 2, 0);
    set.obb(x, (top - 20) / 2, z, (s1 - s0) / 2, (top + 20) / 2, 21, ax, az);
  }
  // truss support bents on the island's west slope (legs + bracing plane)
  for (const { s, ground } of ybiSlopeBents(spec, (s, v) => kit.ground(...toXZ(s, v)))) {
    const top = spec.lowerRoad(s) - 1.6;
    const [x, z] = toXZ(s, 0);
    set.obb(x, (top + ground - 2) / 2, z, 1.0, (top - ground + 2) / 2, spec.TRUSS_V + 1.2, ax, az);
  }
  // tunnel portals (facades)
  for (const [sp, dir] of [[spec.portalW, 1], [spec.portalE, -1]]) {
    const [x, z] = toXZ(sp - dir * 2, 0);
    const lo = spec.lowerRoad(sp), upr = spec.upperRoad(sp);
    // two piers either side of the bore + the lintel above it (the bore itself stays open)
    for (const sd of [-1, 1]) {
      const [xs, zs] = toXZ(sp - dir * 2, sd * 17.1);
      set.obb(xs, (lo - 4 + upr + 18.6) / 2, zs, 2.6, (upr + 18.6 - lo + 4) / 2, 4.9, ax, az);
    }
    set.obb(x, (upr + 8 + upr + 18.6) / 2, z, 2.6, (upr + 18.6 - upr - 8) / 2, 12.3, ax, az);
  }
  // truss (both decks) as an OBB chain
  for (let s = st.W1; s < spec.sEnd; s += 30) {
    const e = Math.min(spec.sEnd, s + 30);
    const [x0, z0] = toXZ(s, 0);
    const [x1, z1] = toXZ(e, 0);
    const yb = Math.min(spec.lowerRoad(s), spec.lowerRoad(e)) - 2.2;
    const yt = Math.max(spec.upperRoad(s), spec.upperRoad(e)) + 1.6;
    set.obbAlong(x0, z0, x1, z1, spec.TRUSS_V + 0.6, yb, yt);
  }
  // cables
  for (const v of [-V, V]) {
    for (const [a, b] of spec.cableRuns) {
      const pts = [];
      const n = Math.max(4, Math.round((b - a) / 40));
      for (let i = 0; i <= n; i++) {
        const s = a + ((b - a) * i) / n;
        const [x, z] = toXZ(s, v);
        pts.push([x, spec.cable(s), z]);
      }
      set.capsuleChain(pts, 0.7);
    }
  }
  // suspender rows (one row per run & side)
  const sus = bayWestSuspenders(spec);
  const runs = [];
  let cur = [sus[0]];
  for (let i = 1; i < sus.length; i++) {
    if (Math.abs(sus[i] - sus[i - 1] - 9.144) < 0.5) cur.push(sus[i]);
    else {
      runs.push(cur);
      cur = [sus[i]];
    }
  }
  runs.push(cur);
  for (const row of runs) {
    if (row.length < 2) continue;
    const y0 = row.map((s) => spec.upperRoad(s));
    const y1 = row.map((s) => spec.cable(s));
    for (const v of [-V, V]) {
      const [ox, oz] = toXZ(row[0], v);
      set.row(ox, oz, ax, az, row[1] - row[0], y0, y1, 0.3);
    }
  }
  // approaches
  const app = bayApproachSpec(spec);
  for (const path of [app.upper, app.lower]) {
    deckObstacles(set, path, 0, path.length, { halfW: 10.6, dyBottom: -2.8, dyTop: 1.4 });
    const sts = [];
    for (let s = 12; s < path.length - 8; s += 34) sts.push(s);
    pierObstacles(set, path, sts, { halfW: path === app.upper ? 13 : 9.4, depth: 2.6, ground: kit.ground, r: 1.4 });
  }
  return set;
}

// ---------------------------------------------------------------------------------------------
// East span: YBI transition, self-anchored suspension span, Skyway

export function bayEastSpec(ref = BB_REF) {
  const E = ref.east;
  const T1 = E.T1;
  const h = (E.heading * Math.PI) / 180;
  const A = [Math.sin(h), -Math.cos(h)];
  const R = [-A[1], A[0]];
  const toXZ = (s, v) => [T1[0] + A[0] * s + R[0] * v, T1[1] + A[1] * s + R[1] * v];
  const toSV = (x, z) => [(x - T1[0]) * A[0] + (z - T1[1]) * A[1], (x - T1[0]) * R[0] + (z - T1[1]) * R[1]];
  const sW2 = -180, sE2 = 385;
  const eb = new DeckPath(ref.eastEB);
  const wb = new DeckPath(ref.eastWB.slice().reverse()); // run both decks YBI -> Oakland
  const ctrl = (path, yPortal) => [
    [ref.eastEB[0][0], ref.eastEB[0][1], yPortal], // projected onto each path
    [...toXZ(sW2 - 120, 0), 60.0],
    [...toXZ(sW2, 0), 60.8],
    [...toXZ(0, 0), 61.6],
    [...toXZ(sE2, 0), 58.6],
    [2900, -21930, 49],
    [3600, -22090, 36],
    [4200, -22210, 21],
    [4650, -22300, 10],
    [4950, -22330, 6.5],
    [5110, -22340, 5.5],
  ];
  eb.elev = profileAlong(eb, ctrl(eb, 57.2));
  wb.elev = profileAlong(wb, ctrl(wb, 66.3));
  const DECK_HALF = 12.6;
  const TOWER_TOP = 160;
  const SADDLE = 157;
  // cable plane: from the tower top (v = ±1.2) to the inner deck edges (v = ±(gap/2))
  const fT = eb.at(eb.project(T1[0], T1[1]), {});
  const gap = Math.abs(toSV(fT.x, fT.z)[1]) * 2 - 2 * DECK_HALF;
  const deckAt = (s) => {
    const f = {};
    eb.at(eb.project(...toXZ(s, 0)), f);
    return f.y;
  };
  const yW = deckAt(sW2) + 1.5, yE = deckAt(sE2) - 1.0;
  const cableY = (s) => {
    if (s <= 0) {
      const t = (s - sW2) / -sW2;
      return yW + (SADDLE - yW) * t - 4 * 9 * t * (1 - t);
    }
    const t = s / sE2;
    return SADDLE + (yE - SADDLE) * t - 4 * 38 * t * (1 - t);
  };
  const innerV = Math.max(6.5, gap / 2);
  const cableV = (s) => {
    const y = cableY(s);
    const yd = deckAt(s);
    const k = Math.min(1, Math.max(0, (SADDLE - y) / Math.max(1, SADDLE - yd)));
    return 1.2 + (innerV - 1.2) * k;
  };
  return { ref, T1, A, R, toXZ, toSV, sW2, sE2, eb, wb, DECK_HALF, TOWER_TOP, SADDLE, cableY, cableV, deckAt, innerV, gap };
}

/**
 * YBI transition: short decks from the tunnel's east portal to the starts of the east span's
 * one-way decks (eastbound = lower, westbound = upper, still stacked here). Pure.
 * @returns {{lower: DeckPath, upper: DeckPath, halfW: number}}
 */
export function ybiEastConnectors(east = bayEastSpec(), west = bayWestSpec()) {
  const s0 = west.portalE - 1;
  const mk = (path, y1) => {
    const f = path.at(0, {});
    const a = west.toXZ(s0, 0);
    const y0 = y1 === 'lower' ? west.lowerRoad(s0) : west.upperRoad(s0);
    const p = new DeckPath([a, [f.x, f.z]]);
    const L = p.length;
    p.elev = (st) => y0 + (f.y - y0) * Math.min(1, Math.max(0, st / L));
    return p;
  };
  return { lower: mk(east.eb, 'lower'), upper: mk(east.wb, 'upper'), halfW: 11.4 };
}

function buildSasTower(m, spec, spots) {
  // four tapered pentagonal legs joined by shear-link beams (white)
  m.paint(COL.white, 0.5, 0.1, 0.35).glow(0.42, 0.43, 0.46).thin(0);
  const top = spec.TOWER_TOP;
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const pent = (cs, cv, r, rot) => {
    const out = [];
    for (let k = 0; k < 5; k++) {
      const a = rot + (k / 5) * Math.PI * 2;
      out.push([cs + Math.cos(a) * r, cv + Math.sin(a) * r]);
    }
    return out;
  };
  const N = 8;
  for (const [ks, kv] of legs) {
    for (let i = 0; i < N; i++) {
      const y0 = -4 + ((top - 6 + 4) * i) / N, y1 = -4 + ((top - 6 + 4) * (i + 1)) / N;
      const off0 = 6.2 - 2.4 * (i / N), off1 = 6.2 - 2.4 * ((i + 1) / N);
      const r0 = 3.6 - 1.1 * (i / N);
      const P = pent(ks * off0, kv * off0, r0, Math.atan2(kv, ks));
      // taper by drawing a prism whose top ring is moved inwards
      const sc = (3.6 - 1.1 * ((i + 1) / N)) / r0;
      const cx = ks * off0, cz = kv * off0;
      const dx = ks * (off1 - off0), dz = kv * (off1 - off0);
      // prism from y0 to y1 centred at (cx, cz), top scaled + shifted
      const ring0 = P;
      const ring1 = P.map(([x, z]) => [cx + dx + (x - cx) * sc, cz + dz + (z - cz) * sc]);
      for (let k = 0; k < 5; k++) {
        const j = (k + 1) % 5;
        m.quad([ring0[k][0], y0, ring0[k][1]], [ring1[k][0], y1, ring1[k][1]], [ring1[j][0], y1, ring1[j][1]], [ring0[j][0], y0, ring0[j][1]]);
      }
    }
  }
  // shear links between adjacent legs every ~16 m above the deck
  for (let y = 70; y < top - 8; y += 15) {
    const t = (y + 4) / (top + 2);
    const off = 6.2 - 2.4 * t;
    m.box(-off, y, -off + 1.2, off, y + 1.6, off - 1.2, 0);
    m.box(-off + 1.2, y + 0.2, -off, off - 1.2, y + 1.4, off);
  }
  // cap + cable saddle
  m.box(-4.6, top - 6, -4.6, 4.6, top - 2, 4.6);
  m.paint(0xa8acb0, 0.45, 0.6, 0.3).glow(0.2, 0.2, 0.22);
  m.box(-3.4, top - 2, -2.8, 3.4, top, 2.8);
  spots.push([0, top + 0.8, 0, 'beacon']);
  spots.push([3.8, 110, 3.8, 'obst']);
  spots.push([-3.8, 110, -3.8, 'obst']);
  // pier cap under the tower
  m.paint(COL.concrete, 0.9, 0, 0.8).glow(0.02, 0.02, 0.02);
  m.box(-13, -12, -13, 13, 2, 13);
}

/** Builds the east span (YBI transition, SAS, Skyway) — generator. */
export function* buildBayEast(kit, spec = bayEastSpec()) {
  const origin = [spec.T1[0], 0, spec.T1[1]];
  const mk = () => new Mesher().setFrame([0, 0, 0], [spec.A[0], 0, spec.A[1]], [0, 1, 0], [spec.R[0], 0, spec.R[1]]);
  const base = mk(), mid = mk(), near = mk();
  const spots = [];
  buildSasTower(base, spec, spots);
  yield;
  // SAS cable: two planes (one cable looping around E2), suspenders to the inner deck edges
  base.paint(0xd2d4d4, 0.4, 0.5, 0.2).glow(0.25, 0.26, 0.28);
  for (const sd of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const s = spec.sW2 + 6 + ((spec.sE2 - 6 - spec.sW2 - 6) * i) / 60;
      pts.push([s, spec.cableY(s), sd * spec.cableV(s)]);
    }
    base.thin(0.4).tube(pts, 0.4, 8);
    yield;
  }
  // loop under the deck at E2
  {
    const pts = [];
    const yE = spec.cableY(spec.sE2 - 6);
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI / 2 - (k / 12) * Math.PI;
      pts.push([spec.sE2 - 6 + Math.cos(a) * 5, yE - 2 - (1 - Math.sin(a)) * 0.5, Math.sin(a) * spec.innerV]);
    }
    base.tube(pts, 0.4, 6);
  }
  base.thin(0);
  yield;
  for (let s = spec.sW2 + 15; s < spec.sE2 - 12; s += 10) {
    if (Math.abs(s) < 10) continue;
    const yc = spec.cableY(s);
    const yd = spec.deckAt(s) + 0.4;
    if (yc - yd < 1.5) continue;
    for (const sd of [-1, 1]) {
      mid.paint(0xd2d4d4, 0.45, 0.5, 0.2).glow(0.15, 0.16, 0.17).thin(0.05);
      mid.beam([s, yc, sd * spec.cableV(s)], [s, yd, sd * spec.innerV], 0.1, 0.1, true);
    }
  }
  mid.thin(0);
  yield;
  // decks (world-frame sweeps)
  const wf = (m) => m.setFrame([-origin[0], 0, -origin[2]]);
  for (const m of [base, mid, near]) wf(m);
  const sasStructure = COL.sasDeck;
  for (const path of [spec.eb, spec.wb]) {
    const sasA = path.project(...spec.toXZ(spec.sW2 - 5, 0));
    const sasB = path.project(...spec.toXZ(spec.sE2 + 5, 0));
    // YBI transition (concrete) — SAS (steel box, white) — Skyway (concrete box girders)
    buildDeck(base, path, 0, sasA, { halfW: spec.DECK_HALF, depth: 3.2, structure: COL.concrete, lines: BB_LANE.lines });
    yield;
    yield* buildDeckChunked(base, path, sasA, sasB, { halfW: spec.DECK_HALF, depth: 5.5, structure: sasStructure, lines: BB_LANE.lines, soffitInset: 4 }, 300);
    // skyway girder: deeper over piers
    yield* buildDeckChunked(base, path, sasB, path.length, { halfW: spec.DECK_HALF, depth: 5.5, structure: COL.concrete, lines: BB_LANE.lines, soffitInset: 4, step: 30 }, 900);
    // piers: YBI transition columns, skyway piers every ~160 m (shorter near the touchdown)
    const sts = [];
    for (let s = 40; s < sasA - 20; s += 55) sts.push(s);
    buildPiers(base, path, sts, { halfW: spec.DECK_HALF, depth: 3.2, ground: (x, z) => kit.ground(x, z), color: COL.concrete, style: 'hammer', colW: 3.2 });
    const sky = [];
    let s = sasB + 2;
    while (s < path.length - 30) {
      sky.push(s);
      const f = path.at(s, {});
      s += f.y > 30 ? 160 : f.y > 14 ? 90 : 48;
    }
    buildPiers(base, path, sky, { halfW: spec.DECK_HALF, depth: 5.5, ground: (x, z) => kit.ground(x, z), color: COL.concrete, style: 'wall', colW: 5 });
    yield;
    const lights = new LightSet();
    deckLamps(near, lights, path, 0, path.length, { halfW: spec.DECK_HALF, spacing: 52, origin, color: LIGHT_COLORS.white, height: 11 });
    for (let i = 0; i < lights.count; i++) spots.push(['world', lights.pos[i * 3], lights.pos[i * 3 + 1], lights.pos[i * 3 + 2]]);
    yield;
  }
  // YBI transition decks: tunnel east portal → east span decks (lower deck at grade, upper on
  // portal frames that straddle it)
  {
    const con = ybiEastConnectors(spec);
    for (const path of [con.lower, con.upper]) {
      buildDeck(base, path, 0, path.length, { halfW: con.halfW, depth: 2.4, structure: COL.concrete, lines: BB_LANE.lines, step: 12 });
    }
    base.paint(COL.concrete, 0.9, 0, 0.8).glow(0.01, 0.01, 0.01).thin(0);
    const f = {};
    for (let st = 12; st < con.upper.length - 4; st += 24) {
      con.upper.at(st, f);
      const top = f.y - 2.4;
      const ends = [];
      for (const sd of [-1, 1]) {
        const x = f.x + f.rx * sd * 16, z = f.z + f.rz * sd * 16;
        const g = kit.ground(x, z);
        if (top - g < 3) continue;
        base.beam([x, g - 2, z], [x, top - 1.2, z], 2.0, 2.0);
        ends.push([x, z]);
      }
      if (ends.length === 2) base.beam([ends[0][0], top - 0.7, ends[0][1]], [ends[1][0], top - 0.7, ends[1][1]], 2.0, 1.4);
    }
  }
  yield;
  // SAS cross beams between the decks every 30 m + E2 / W2 pier caps
  base.setFrame([0, 0, 0], [spec.A[0], 0, spec.A[1]], [0, 1, 0], [spec.R[0], 0, spec.R[1]]);
  base.paint(sasStructure, 0.6, 0.2, 0.4).glow(0.03, 0.03, 0.03);
  for (let s = spec.sW2 + 15; s < spec.sE2 - 5; s += 30) {
    if (Math.abs(s) < 12) continue;
    const y = spec.deckAt(s);
    base.box(s - 3, y - 4.2, -spec.innerV - 1, s + 3, y - 1.2, spec.innerV + 1);
  }
  base.paint(COL.concrete, 0.9, 0, 0.8).glow(0.02, 0.02, 0.02);
  for (const [s, w] of [[spec.sE2, 14], [spec.sW2, 12]]) {
    const y = spec.deckAt(s);
    const g = Math.min(kit.ground(...spec.toXZ(s, 0)), 0);
    for (const sd of [-1, 1]) base.box(s - w / 2, g - 4, sd * 21 - 7, s + w / 2, y - 5.5, sd * 21 + 7);
    base.box(s - w / 2, y - 9, -28, s + w / 2, y - 5.5, 28);
  }
  yield;
  const lights = new LightSet();
  for (const sp of spots) {
    if (sp[0] === 'world') {
      lights.add(sp[1], sp[2], sp[3], LIGHT_COLORS.white, 1.3, LIGHT.STEADY);
      continue;
    }
    const [s, y, v, kind] = sp;
    const [x, z] = spec.toXZ(s, v);
    if (kind === 'beacon') lights.add(x, y, z, LIGHT_COLORS.red, 3.0, LIGHT.BLINK, 1.5, 0.3);
    else if (kind === 'obst') lights.add(x, y, z, LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
  }
  // tower floodlight glow points along the legs (white)
  for (let y = 30; y < spec.TOWER_TOP; y += 26) {
    for (const [ks, kv] of [[-1, -1], [1, 1]]) {
      const [x, z] = spec.toXZ(ks * 9, kv * 9);
      lights.add(x, y, z, LIGHT_COLORS.cool, 1.1, LIGHT.STEADY);
    }
  }
  return { base, mid, near, lights, origin };
}

/** East span collision primitives. */
export function bayEastObstacles(set, spec = bayEastSpec(), kit = { ground: () => 0 }) {
  const ax = spec.A[0], az = spec.A[1];
  const [x, z] = spec.toXZ(0, 0);
  set.obb(x, (spec.TOWER_TOP - 14) / 2, z, 10, (spec.TOWER_TOP + 14) / 2, 10, ax, az);
  for (const path of [spec.eb, spec.wb]) {
    deckObstacles(set, path, 0, path.length, { halfW: spec.DECK_HALF + 0.3, dyBottom: -5.6, dyTop: 1.4 });
  }
  const con = ybiEastConnectors(spec);
  for (const path of [con.lower, con.upper]) deckObstacles(set, path, 0, path.length, { halfW: con.halfW + 0.3, dyBottom: -2.6, dyTop: 1.4, step: 12 });
  for (const sd of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const s = spec.sW2 + 6 + ((spec.sE2 - 12 - spec.sW2) * i) / 24;
      const [cx, cz] = spec.toXZ(s, sd * spec.cableV(s));
      pts.push([cx, spec.cableY(s), cz]);
    }
    set.capsuleChain(pts, 0.8);
  }
  // suspender planes: thin OBB curtains between cable and deck in each half
  for (const [a, b] of [[spec.sW2 + 15, -10], [10, spec.sE2 - 12]]) {
    for (let s = a; s < b; s += 20) {
      const e = Math.min(b, s + 20);
      const yc = Math.max(spec.cableY(s), spec.cableY(e));
      const yd = Math.min(spec.deckAt(s), spec.deckAt(e));
      for (const sd of [-1, 1]) {
        const v = sd * (spec.cableV((s + e) / 2) + spec.innerV) / 2;
        const [x0, z0] = spec.toXZ(s, v);
        const [x1, z1] = spec.toXZ(e, v);
        set.obbAlong(x0, z0, x1, z1, Math.abs(spec.innerV - spec.cableV((s + e) / 2)) / 2 + 0.4, yd, yc);
      }
    }
  }
  return set;
}

// ---------------------------------------------------------------------------------------------
// Lanes (bridgePaths)

/**
 * West span bridgePaths: one polyline per deck at the deck axis (the 5 lanes of BB_LANE.width are
 * centred on it, exactly between the painted lines), at the asphalt surface.
 * Upper deck = westbound, lower deck = eastbound.
 */
export function bayWestLanes(spec = bayWestSpec()) {
  const app = bayApproachSpec(spec);
  const { st } = spec;
  const dy = 0.02;
  // westbound upper deck: YBI tunnel (east portal) -> west portal -> W1 -> approach
  const wb = [];
  const pt = (s, y) => {
    const [x, z] = spec.toXZ(s, 0);
    return { x: r2(x), y: r2(y + dy), z: r2(z) };
  };
  for (let s = spec.portalE; s > spec.portalW + 1; s -= 25) wb.push(pt(s, spec.upperRoad(s)));
  for (let s = spec.sEnd; s >= st.W1 + 2; s -= 25) wb.push(pt(s, spec.upperRoad(s)));
  const up = app.upper.lane(0, { step: 25, reverse: true, dy: APPROACH_ROAD_DY + dy });
  wb.push(...up.slice(1));
  // eastbound lower deck: approach -> W1 -> west portal -> through the tunnel to the east portal
  const eb = app.lower.lane(0, { step: 25, dy: APPROACH_ROAD_DY + dy });
  for (let s = st.W1 + 2; s < spec.sEnd - 1; s += 25) eb.push(pt(s, spec.lowerRoad(s)));
  for (let s = spec.sEnd; s <= spec.portalE; s += 25) eb.push(pt(s, spec.lowerRoad(s)));
  eb.push(pt(spec.portalE, spec.lowerRoad(spec.portalE)));
  return {
    lanes: [wb, eb], speedKmh: 80, lanesPerDirection: BB_LANE.count, laneWidth: BB_LANE.width,
    decks: ['upper', 'lower'], directions: ['west', 'east'],
  };
}

/** East span bridgePaths: each one-way deck's axis (from the tunnel's east portal), 5 lanes centred on it. */
export function bayEastLanes(spec = bayEastSpec()) {
  const con = ybiEastConnectors(spec);
  const dy = APPROACH_ROAD_DY + 0.02;
  const eb = [...con.lower.lane(0, { step: 12, dy }).slice(0, -1), ...spec.eb.lane(0, { step: 25, dy })];
  const wb = [...spec.wb.lane(0, { step: 25, dy, reverse: true }), ...con.upper.lane(0, { step: 12, dy, reverse: true }).slice(1)];
  return { lanes: [eb, wb], speedKmh: 80, lanesPerDirection: BB_LANE.count, laneWidth: BB_LANE.width, directions: ['east', 'west'] };
}

/** Drivable decks of the west span (lane checks): truss decks + approach viaducts. */
export function bayWestDecks(spec = bayWestSpec()) {
  const app = bayApproachSpec(spec);
  const half = spec.TRUSS_V - 0.6; // asphalt edge inside the truss
  return [
    { path: spec.trussPath, halfW: half, dy: 0 },
    { path: spec.trussPath, halfW: half, dy: spec.DECK_GAP },
    { path: spec.tunnelPath, halfW: 11.2, dy: 0 },
    { path: spec.tunnelPath, halfW: 11.2, dy: spec.DECK_GAP },
    { path: app.upper, halfW: 10.2 - 0.45, dy: APPROACH_ROAD_DY },
    { path: app.lower, halfW: 10.2 - 0.45, dy: APPROACH_ROAD_DY },
  ];
}

/** Drivable decks of the east span. */
export function bayEastDecks(spec = bayEastSpec()) {
  const con = ybiEastConnectors(spec);
  return [
    ...[spec.eb, spec.wb].map((path) => ({ path, halfW: spec.DECK_HALF - 0.45, dy: APPROACH_ROAD_DY })),
    ...[con.lower, con.upper].map((path) => ({ path, halfW: con.halfW - 0.45, dy: APPROACH_ROAD_DY })),
  ];
}

const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------------------------------

const westSpec = bayWestSpec();

const eastSpec = bayEastSpec();

export const BAY_BRIDGE_DEFS = [
  {
    id: 'bay-bridge-west',
    name: { tr: 'Bay Bridge (Batı Açıklığı)', en: 'Bay Bridge (West Span)' },
    label: 'Bay Bridge',
    kind: 'bridge',
    x: Math.round(westSpec.ref.west.W4[0]),
    z: Math.round(westSpec.ref.west.W4[1]),
    y: 0,
    height: westSpec.TOWER_TOP,
    radius: 1600,
    lod: { near: 1800, mid: 8000, max: 80000 },
    build: (kit) => buildBayWest(kit, westSpec),
    obstacles: (set, kit) => bayWestObstacles(set, westSpec, kit),
    bridgePath: { key: 'bayBridgeWest', get: () => bayWestLanes(westSpec) },
    decks: () => bayWestDecks(westSpec),
    flyUnder: (() => {
      const s = westSpec.mid1;
      const [x, z] = westSpec.toXZ(s, 0);
      const axis = ((Math.atan2(westSpec.A[0], -westSpec.A[1]) * 180) / Math.PI + 360) % 360;
      const maxY = Math.round((westSpec.lowerRoad(s) - 2.2) * 10) / 10;
      return { x: Math.round(x), z: Math.round(z), heading: Math.round((axis + 90) % 360), passageHeading: Math.round((axis + 90) % 360), axisDeg: Math.round(axis * 10) / 10, maxY, clearance: maxY, halfWidth: 300 };
    })(),
  },
  {
    id: 'bay-bridge-east',
    name: { tr: 'Bay Bridge (Doğu Açıklığı)', en: 'Bay Bridge (East Span)' },
    label: 'Bay Bridge',
    kind: 'bridge',
    x: Math.round(eastSpec.T1[0]),
    z: Math.round(eastSpec.T1[1]),
    y: 0,
    height: eastSpec.TOWER_TOP,
    radius: 1900,
    lod: { near: 1600, mid: 8000, max: 80000 },
    build: (kit) => buildBayEast(kit, eastSpec),
    obstacles: (set, kit) => bayEastObstacles(set, eastSpec, kit),
    bridgePath: { key: 'bayBridgeEast', get: () => bayEastLanes(eastSpec) },
    decks: () => bayEastDecks(eastSpec),
  },
];
