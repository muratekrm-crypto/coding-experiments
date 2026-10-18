// Simpler bridges: San Mateo–Hayward (trestle + high-rise), Richmond–San Rafael (double-deck
// truss with the two cantilever "humps"), Dumbarton (trestle + high-rise). Alignments are the
// Overture bridge road centrelines (refData), channel positions from the DEM bathymetry, published
// clearances: San Mateo high-rise 41 m (135 ft), Richmond–San Rafael 56 m (185 ft) with two 326 m
// cantilever spans, Dumbarton 26 m (85 ft).

import { Mesher } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { DeckPath, pchip } from './path.js';
import { SM_REF, RSR_REF, DB_REF } from './refData.js';
import { buildDeck, buildDeckChunked, buildPiers, buildPiersChunked, deckLamps, deckObstacles, pierObstacles, at, ROAD_DY } from './viaduct.js';
import { WORLD_BOUNDS } from '../../core/geo.js';

/** Elevation of path B taken from path A's profile (sampled table, fast). */
function borrowElev(pathB, pathA, dy = 0, step = 20) {
  const n = Math.ceil(pathB.length / step) + 1;
  const tab = new Float32Array(n);
  const f = {};
  for (let i = 0; i < n; i++) {
    pathB.at(Math.min(pathB.length, i * step), f);
    tab[i] = pathA.elev(pathA.project(f.x, f.z)) + dy;
  }
  return (s) => {
    const u = Math.min(Math.max(s / step, 0), n - 1);
    const i = Math.min(Math.floor(u), n - 2);
    const t = u - i;
    return tab[i] * (1 - t) + tab[i + 1] * t;
  };
}

/** Cuts a polyline at the world's east edge (+margin): the data beyond it is not rendered. */
function clipEast(pts, maxX) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i][0] <= maxX) out.push(pts[i]);
    else {
      if (i > 0 && pts[i - 1][0] <= maxX) {
        const a = pts[i - 1], b = pts[i];
        const t = (maxX - a[0]) / (b[0] - a[0]);
        out.push([maxX, a[1] + (b[1] - a[1]) * t]);
      }
      if (out.length) break;
    }
  }
  return out;
}

/** 3 lanes of 12 ft centred on each one-way deck (San Mateo, Dumbarton). */
const LANE3 = { width: 3.6, lines: [-1.8, 1.8] };
/** 2 lanes per deck (Richmond–San Rafael), centred on the deck axis. */
const LANE2 = { width: 3.6, lines: [0] };

// ---------------------------------------------------------------------------------------------
// San Mateo–Hayward Bridge

export function sanMateoSpec(ref = SM_REF) {
  const a = new DeckPath(ref.a);
  a.elev = pchip([[0, 7], [350, 8], [700, 15], [1400, 39], [1900, 46.5], [2400, 39], [3100, 15], [3450, 8.5], [11200, 7.5], [a.length, 7]]);
  const bPts = ref.b.slice().reverse(); // west -> east like a
  const b = new DeckPath(bPts);
  b.elev = borrowElev(b, a);
  const aEnd = Math.min(a.length, a.project(...bPts[bPts.length - 1]) + 50);
  return { a, b, aEnd, halfW: 6.4, hiRise: [700, 3100], channel: [1790, 2010] };
}

function* buildSanMateo(kit, spec = sanMateoSpec()) {
  const origin = [Math.round(spec.a.at(spec.a.length / 2).x), 0, Math.round(spec.a.at(spec.a.length / 2).z)];
  const wf = () => new Mesher().setFrame([-origin[0], 0, -origin[2]]);
  const base = wf(), mid = wf(), near = wf();
  const lights = new LightSet();
  const ground = (x, z) => kit.ground(x, z);
  for (const [path, s1] of [[spec.a, spec.aEnd], [spec.b, spec.b.length]]) {
    const [h0, h1] = [path.project(...xz(spec.a, spec.hiRise[0])), path.project(...xz(spec.a, spec.hiRise[1]))];
    // high-rise: steel box girder (blue-grey), trestle: concrete slab
    yield* buildDeckChunked(base, path, 0, h0, { halfW: spec.halfW, depth: 1.6, structure: 0xb2ada3, lines: LANE3.lines, step: 40, soffitInset: 0.6 }, 1400);
    yield* buildDeckChunked(base, path, h0, h1, { halfW: spec.halfW, depth: 4.2, structure: 0x7f8f98, lines: LANE3.lines, step: 25, soffitInset: 2 }, 900);
    yield* buildDeckChunked(base, path, h1, s1, { halfW: spec.halfW, depth: 1.6, structure: 0xb2ada3, lines: LANE3.lines, step: 50, soffitInset: 0.6 }, 1400);
    const hi = [];
    const [c0, c1] = [path.project(...xz(spec.a, spec.channel[0])), path.project(...xz(spec.a, spec.channel[1]))];
    for (let s = h0 + 40; s < h1 - 20; s += 92) if (s < c0 - 5 || s > c1 + 5) hi.push(s);
    hi.push(c0, c1);
    buildPiers(base, path, hi, { halfW: spec.halfW, depth: 4.2, ground, color: 0xb9b4aa, style: 'hammer', colW: 3 });
    yield;
    const tr = [];
    for (let s = 20; s < h0 - 10; s += 26) tr.push(s);
    for (let s = h1 + 20; s < s1 - 10; s += 26) tr.push(s);
    yield* buildPiersChunked(mid, path, tr, { halfW: spec.halfW, depth: 1.6, ground, color: 0xb9b4aa, style: 'wall', colW: 1.2, minH: 1 }, 80);
    deckLamps(near, lights, path, h0, h1, { halfW: spec.halfW, spacing: 60, color: LIGHT_COLORS.sodium });
  }
  // navigation span lights (red/green) + high-rise obstruction lights
  const pc = spec.a.at((spec.channel[0] + spec.channel[1]) / 2, {});
  lights.add(pc.x, pc.y - 5, pc.z, LIGHT_COLORS.green, 2, LIGHT.STEADY);
  for (const s of spec.channel) {
    const f = spec.a.at(s, {});
    lights.add(f.x, f.y + 3, f.z, LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
  }
  return { base, mid, near, lights, origin };
}

const xz = (path, s) => {
  const f = path.at(s, {});
  return [f.x, f.z];
};

function sanMateoObstacles(set, kit, spec = sanMateoSpec()) {
  for (const [path, s1] of [[spec.a, spec.aEnd], [spec.b, spec.b.length]]) {
    deckObstacles(set, path, 0, s1, { halfW: spec.halfW + 0.3, dyBottom: -4.4, dyTop: 1.4, step: 40 });
    const [h0, h1] = [path.project(...xz(spec.a, spec.hiRise[0])), path.project(...xz(spec.a, spec.hiRise[1]))];
    const [c0, c1] = [path.project(...xz(spec.a, spec.channel[0])), path.project(...xz(spec.a, spec.channel[1]))];
    const hi = [];
    for (let s = h0 + 40; s < h1 - 20; s += 92) if (s < c0 - 5 || s > c1 + 5) hi.push(s);
    hi.push(c0, c1);
    pierObstacles(set, path, hi, { halfW: spec.halfW, depth: 4.2, ground: kit.ground, r: 2.5, twin: false });
  }
  return set;
}

// ---------------------------------------------------------------------------------------------
// Richmond–San Rafael Bridge (double deck: lower eastbound, upper westbound)

export function richmondSpec(ref = RSR_REF) {
  const a = new DeckPath(ref.a); // lower deck, Marin -> Richmond
  const humps = [3140, 4490];
  a.elev = pchip([
    [0, 9], [600, 14], [1250, 22], [2400, 25], [humps[0] - 300, 40], [humps[0], 60], [humps[0] + 300, 40], [3815, 31],
    [humps[1] - 300, 40], [humps[1], 60], [humps[1] + 300, 40], [5300, 27], [6250, 22], [6900, 16], [a.length, 13],
  ]);
  const GAP = 7.6;
  const truss = [1250, 6250];
  // upper deck (westbound): Overture maps it 4–8 m beside the lower deck, but over the truss the two
  // decks are stacked — pull path b onto a's axis there, blending back to b on the approaches
  const u = new DeckPath(stackOnto(ref.b.slice().reverse(), a, truss, 260)); // Marin -> Richmond
  u.elev = borrowElev(u, a, GAP);
  const ut = [u.project(...xz(a, truss[0])), u.project(...xz(a, truss[1]))];
  return { a, b: u, u, ut, humps, GAP, truss, halfW: 6.2, V: 7.2 };
}

/**
 * Polyline `pts` (resampled every ~15 m) pulled laterally onto path `a` with weight 1 inside the
 * station range [t0, t1] of a, easing to 0 over `blend` metres outside it.
 */
function stackOnto(pts, a, [t0, t1], blend) {
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 15));
    for (let k = 0; k < n; k++) dense.push([x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]);
  }
  dense.push(pts[pts.length - 1]);
  const g = {};
  return dense.map(([x, z]) => {
    const sa = a.project(x, z);
    const d = sa < t0 ? t0 - sa : sa > t1 ? sa - t1 : 0;
    const t = Math.min(1, d / blend);
    const w = 1 - t * t * (3 - 2 * t);
    if (w <= 0) return [x, z];
    a.at(sa, g);
    const v = (x - g.x) * g.rx + (z - g.z) * g.rz;
    return [x - w * v * g.rx, z - w * v * g.rz];
  });
}

/** Double-deck truss along path a between s0 and s1 (lower road = a.elev, upper = + GAP). */
function buildDoubleTruss(far, mid, near, spec, s0, s1, lights) {
  const { a, GAP, V } = spec;
  const P = 9.5;
  const steel = 0x9aa1a2;
  const p = (s, v, dy) => at(a, s, v, dy, [0, 0, 0]);
  const n = Math.round((s1 - s0) / P);
  const st = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const sa = s0 + i * st, sb = sa + st;
    // roads: lower deck slab (inside), upper deck slab (on top)
    far.paint(0x3f4043, 0.9, 0, 0.3).glow(0.005, 0.005, 0.004);
    far.quad(p(sa, -V + 0.5, ROAD_DY), p(sa, V - 0.5, ROAD_DY), p(sb, V - 0.5, ROAD_DY), p(sb, -V + 0.5, ROAD_DY));
    far.quad(p(sa, -V + 0.5, GAP + ROAD_DY), p(sa, V - 0.5, GAP + ROAD_DY), p(sb, V - 0.5, GAP + ROAD_DY), p(sb, -V + 0.5, GAP + ROAD_DY));
    // dashed lane lines on both decks
    if (near && st > 5) {
      near.paint(0xdedbd0, 0.6, 0, 0.2).glow(0.008, 0.008, 0.008);
      for (const dy of [ROAD_DY + 0.03, GAP + ROAD_DY + 0.03]) {
        for (const v of LANE2.lines) near.quad(p(sa + 1, v - 0.08, dy), p(sa + 1, v + 0.08, dy), p(sa + 4, v + 0.08, dy), p(sa + 4, v - 0.08, dy));
      }
    }
    far.paint(0x6f7576, 0.8, 0.3, 0.6).glow(0.004, 0.004, 0.004);
    far.quad(p(sa, V, -1.6), p(sa, -V, -1.6), p(sb, -V, -1.6), p(sb, V, -1.6));
    far.quad(p(sa, V, GAP - 0.8), p(sa, -V, GAP - 0.8), p(sb, -V, GAP - 0.8), p(sb, V, GAP - 0.8));
    // truss sides: chords + diagonals (mid) and a solid band (far: thin flat panels read as truss at range)
    mid.paint(steel, 0.6, 0.35, 0.6).glow(0.01, 0.01, 0.01);
    for (const sd of [-1, 1]) {
      const v = sd * V;
      mid.thin(0.35).beam(p(sa, v, -1.5), p(sb, v, -1.5), 0.7, 0.9, true);
      mid.beam(p(sa, v, GAP + 0.6), p(sb, v, GAP + 0.6), 0.7, 0.9, true);
      mid.beam(p(sa, v, -1.5), p(sa, v, GAP + 0.6), 0.6, 0.6);
      if (i % 2) mid.thin(0.25).beam(p(sa, v, -1.5), p(sb, v, GAP + 0.6), 0.45, 0.45);
      else mid.thin(0.25).beam(p(sa, v, GAP + 0.6), p(sb, v, -1.5), 0.45, 0.45);
      far.paint(steel, 0.65, 0.3, 0.6).glow(0.008, 0.008, 0.008);
      const q = [p(sa, v, -1.6), p(sb, v, -1.6), p(sb, v, GAP + 0.9), p(sa, v, GAP + 0.9)];
      if (sd > 0) far.quad(q[0], q[1], q[2], q[3]);
      else far.quad(q[1], q[0], q[3], q[2]);
    }
    mid.thin(0);
    // cantilever humps: through-truss above the upper deck, deepest over the main piers
    for (const c of spec.humps) {
      const d0 = Math.abs(sa - c), d1 = Math.abs(sb - c);
      if (Math.min(d0, d1) > 330) continue;
      const hgt = (d) => {
        const piers = Math.abs(d - 163);
        return Math.max(0, d < 163 ? 6 + 14 * (d / 163) ** 2 : 20 - 20 * Math.min(1, (d - 163) / 160));
      };
      const ha = hgt(d0), hb = hgt(d1);
      if (ha < 0.5 && hb < 0.5) continue;
      for (const sd of [-1, 1]) {
        const v = sd * V;
        far.paint(steel, 0.6, 0.35, 0.6).glow(0.01, 0.01, 0.01).thin(0.4);
        far.beam(p(sa, v, GAP + 0.6 + ha), p(sb, v, GAP + 0.6 + hb), 0.9, 1.1, true);
        far.beam(p(sa, v, GAP + 0.6), p(sa, v, GAP + 0.6 + ha), 0.6, 0.6);
        far.thin(0.25).beam(p(sa, v, GAP + 0.6), p(sb, v, GAP + 0.6 + hb), 0.45, 0.45);
        far.thin(0);
      }
      if (i % 3 === 0 && ha > 5.5) far.thin(0.3).beam(p(sa, -V, GAP + 0.6 + ha), p(sa, V, GAP + 0.6 + ha), 0.5, 0.7);
      far.thin(0);
    }
    if (i % 6 === 0) {
      const l = p(sa, 0, GAP + 8.5);
      lights.add(l[0], l[1], l[2], LIGHT_COLORS.sodium, 1.3, LIGHT.STEADY);
    }
  }
}

/**
 * Piers of the upper (westbound) approach deck: ordinary twin columns where it runs beside the
 * lower deck; where the decks overlap (stacked), the columns stand outside the lower deck and
 * carry a cap beam under the upper deck (a two-level bent).
 */
function upperApproachBents(m, spec, sts, ground) {
  const { a, u, halfW, GAP } = spec;
  const f = {}, g = {};
  const plain = [];
  m.paint(0xb0aca2, 0.88, 0, 0.8).glow(0.01, 0.009, 0.008).thin(0);
  for (const s of sts) {
    u.at(s, f);
    a.at(a.project(f.x, f.z), g);
    const off = (f.x - g.x) * g.rx + (f.z - g.z) * g.rz; // upper deck axis relative to the lower deck
    if (Math.abs(off) > 2 * halfW + 1.5) {
      plain.push(s);
      continue;
    }
    const top = f.y - 2.2;
    const vl = Math.min(off - halfW * 0.55, -(halfW + 1.0)), vr = Math.max(off + halfW * 0.55, halfW + 1.0);
    for (const v of [vl, vr]) {
      const x = g.x + g.rx * v, z = g.z + g.rz * v;
      const y0 = Math.max(Math.min(ground(x, z), top - 3), -40) - 2;
      m.beam([x, y0, z], [x, top - 1.2, z], 1.8, 1.8);
    }
    const yc = top - 0.7;
    m.beam([g.x + g.rx * (vl - 0.9), yc, g.z + g.rz * (vl - 0.9)], [g.x + g.rx * (vr + 0.9), yc, g.z + g.rz * (vr + 0.9)], 1.8, 1.4);
    void GAP;
  }
  if (plain.length) buildPiers(m, u, plain, { halfW, depth: 2.2, ground, color: 0xb0aca2, style: 'twin', colW: 1.8 });
}

function* buildRichmond(kit, spec = richmondSpec()) {
  const mpt = spec.a.at(spec.a.length / 2, {});
  const origin = [Math.round(mpt.x), 0, Math.round(mpt.z)];
  const wf = () => new Mesher().setFrame([-origin[0], 0, -origin[2]]);
  const base = wf(), mid = wf(), near = wf();
  const lights = new LightSet();
  const ground = (x, z) => kit.ground(x, z);
  const [t0, t1] = spec.truss;
  for (let s = t0; s < t1; s += 60) {
    buildDoubleTruss(base, mid, near, spec, s, Math.min(t1, s + 60), lights);
    yield;
  }
  // approaches: separate decks for each direction (the upper one stacked over the lower near the truss)
  const [ut0, ut1] = spec.ut;
  for (const [path, r0, r1, upper] of [[spec.a, 0, t0, false], [spec.a, t1, spec.a.length, false], [spec.u, 0, ut0, true], [spec.u, ut1, spec.u.length, true]]) {
    yield* buildDeckChunked(base, path, r0, r1, { halfW: spec.halfW, depth: 2.2, structure: 0xb0aca2, lines: LANE2.lines, step: 30, soffitInset: 1 }, 600);
    const sts = [];
    for (let s = r0 + 25; s < r1 - 10; s += 45) sts.push(s);
    if (!upper) buildPiers(base, path, sts, { halfW: spec.halfW, depth: 2.2, ground, color: 0xb0aca2, style: 'twin', colW: 1.8 });
    else upperApproachBents(base, spec, sts, ground);
    yield;
  }
  // truss piers: tall concrete twin columns every ~88 m, main piers at the cantilevers
  const pierS = [];
  for (let s = t0 + 44; s < t1 - 10; s += 88) {
    if (spec.humps.some((c) => Math.abs(s - c) < 150 && Math.abs(Math.abs(s - c) - 163) > 40)) continue;
    pierS.push(s);
  }
  for (const c of spec.humps) pierS.push(c - 163, c + 163);
  buildPiers(base, spec.a, pierS, { halfW: spec.V * 1.6, depth: 1.8, ground, color: 0xb6b1a6, style: 'twin', colW: 3.2 });
  for (const c of spec.humps) {
    for (const s of [c - 163, c + 163]) {
      const f = spec.a.at(s, {});
      lights.add(f.x, f.y + spec.GAP + 0.6 + 20.5, f.z, LIGHT_COLORS.red, 2.2, LIGHT.BLINK, 2.0, s * 0.001);
    }
    const f = spec.a.at(c, {});
    lights.add(f.x, f.y - 3, f.z, LIGHT_COLORS.green, 2, LIGHT.STEADY);
  }
  return { base, mid, near, lights, origin };
}

function richmondObstacles(set, kit, spec = richmondSpec()) {
  const [t0, t1] = spec.truss;
  deckObstacles(set, spec.a, t0, t1, { halfW: spec.V + 0.5, dyBottom: -1.8, dyTop: spec.GAP + 1.6, step: 30 });
  for (const c of spec.humps) {
    // through-truss above the upper deck around the main piers
    deckObstacles(set, spec.a, c - 330, c + 330, { halfW: spec.V + 0.5, dyBottom: spec.GAP, dyTop: spec.GAP + 21, step: 30 });
  }
  const [ut0, ut1] = spec.ut;
  deckObstacles(set, spec.a, 0, t0, { halfW: spec.halfW + 0.3, dyBottom: -2.4, dyTop: 1.4 });
  deckObstacles(set, spec.a, t1, spec.a.length, { halfW: spec.halfW + 0.3, dyBottom: -2.4, dyTop: 1.4 });
  deckObstacles(set, spec.u, 0, ut0, { halfW: spec.halfW + 0.3, dyBottom: -2.4, dyTop: 1.4 });
  deckObstacles(set, spec.u, ut1, spec.u.length, { halfW: spec.halfW + 0.3, dyBottom: -2.4, dyTop: 1.4 });
  const pierS = [];
  for (let s = t0 + 44; s < t1 - 10; s += 88) pierS.push(s);
  pierObstacles(set, spec.a, pierS, { halfW: spec.V * 1.6, depth: 1.8, ground: kit.ground, r: 2.2 });
  return set;
}

// ---------------------------------------------------------------------------------------------
// Dumbarton Bridge

export function dumbartonSpec(ref = DB_REF) {
  const maxX = WORLD_BOUNDS.maxX + 900;
  const a = new DeckPath(clipEast(ref.a, maxX)); // eastbound, Menlo Park -> Newark
  a.elev = pchip([[0, 6], [500, 8], [950, 15], [1650, 31], [2350, 15], [2800, 8], [Math.max(2900, a.length), 7]]);
  const b = new DeckPath(clipEast(ref.b.slice().reverse(), maxX));
  b.elev = borrowElev(b, a);
  return { a, b, halfW: 6.2, hiRise: [950, 2350], channel: [1560, 1740] };
}

function* buildDumbarton(kit, spec = dumbartonSpec()) {
  const mpt = spec.a.at(spec.a.length / 2, {});
  const origin = [Math.round(mpt.x), 0, Math.round(mpt.z)];
  const wf = () => new Mesher().setFrame([-origin[0], 0, -origin[2]]);
  const base = wf(), mid = wf(), near = wf();
  const lights = new LightSet();
  const ground = (x, z) => kit.ground(x, z);
  for (const path of [spec.a, spec.b]) {
    const h0 = path.project(...xz(spec.a, spec.hiRise[0])), h1 = path.project(...xz(spec.a, spec.hiRise[1]));
    yield* buildDeckChunked(base, path, 0, path.length, { halfW: spec.halfW, depth: 2.4, structure: 0xb5b0a6, lines: LANE3.lines, step: 30, soffitInset: 1.2 }, 1000);
    const hi = [];
    for (let s = h0; s < h1; s += 104) hi.push(s);
    buildPiers(base, path, hi, { halfW: spec.halfW, depth: 2.4, ground, color: 0xb5b0a6, style: 'hammer', colW: 2.6 });
    const tr = [];
    for (let s = 20; s < h0 - 10; s += 38) tr.push(s);
    for (let s = h1 + 30; s < path.length - 10; s += 38) tr.push(s);
    yield* buildPiersChunked(mid, path, tr, { halfW: spec.halfW, depth: 2.4, ground, color: 0xb5b0a6, style: 'wall', colW: 1.4, minH: 1 }, 60);
    deckLamps(near, lights, path, 0, path.length, { halfW: spec.halfW, spacing: 70, color: LIGHT_COLORS.sodium });
    yield;
  }
  return { base, mid, near, lights, origin };
}

function dumbartonObstacles(set, kit, spec = dumbartonSpec()) {
  for (const path of [spec.a, spec.b]) {
    deckObstacles(set, path, 0, path.length, { halfW: spec.halfW + 0.3, dyBottom: -2.6, dyTop: 1.4, step: 40 });
    const h0 = path.project(...xz(spec.a, spec.hiRise[0])), h1 = path.project(...xz(spec.a, spec.hiRise[1]));
    const hi = [];
    for (let s = h0; s < h1; s += 104) hi.push(s);
    pierObstacles(set, path, hi, { halfW: spec.halfW, depth: 2.4, ground: kit.ground, r: 2, twin: false });
  }
  return set;
}

// ---------------------------------------------------------------------------------------------

/** Two one-way decks: each polyline is its deck axis (lanes centred on it) at the asphalt surface. */
const lanes2 = (a, b, aEnd, lane, speed) => ({
  lanes: [a.lane(0, { step: 40, s1: aEnd ?? a.length, dy: ROAD_DY + 0.02 }), b.lane(0, { step: 40, reverse: true, dy: ROAD_DY + 0.02 })],
  speedKmh: speed,
  lanesPerDirection: lane.lines.length + 1,
  laneWidth: lane.width,
});
const decks2 = (a, b, halfW, aEnd = a.length) => [
  { path: a, halfW: halfW - 0.45, dy: ROAD_DY, s1: aEnd },
  { path: b, halfW: halfW - 0.45, dy: ROAD_DY },
];

const smSpec = sanMateoSpec();
const rsrSpec = richmondSpec();
const dbSpec = dumbartonSpec();
const mid = (p) => p.at(p.length / 2, {});

export const BRIDGE_DEFS = [
  {
    id: 'san-mateo-bridge',
    name: { tr: 'San Mateo–Hayward Köprüsü', en: 'San Mateo–Hayward Bridge' },
    label: 'San Mateo–Hayward Bridge',
    kind: 'bridge',
    x: Math.round(smSpec.a.at(1900, {}).x),
    z: Math.round(smSpec.a.at(1900, {}).z),
    y: 0,
    height: 47,
    radius: 7000,
    lod: { near: 1500, mid: 6000, max: 60000 },
    build: (kit) => buildSanMateo(kit, smSpec),
    obstacles: (set, kit) => sanMateoObstacles(set, kit, smSpec),
    bridgePath: { key: 'sanMateo', get: () => lanes2(smSpec.a, smSpec.b, smSpec.aEnd, LANE3, 90) },
    decks: () => decks2(smSpec.a, smSpec.b, smSpec.halfW, smSpec.aEnd),
  },
  {
    id: 'richmond-san-rafael-bridge',
    name: { tr: 'Richmond–San Rafael Köprüsü', en: 'Richmond–San Rafael Bridge' },
    label: 'Richmond–San Rafael Bridge',
    kind: 'bridge',
    x: Math.round(mid(rsrSpec.a).x),
    z: Math.round(mid(rsrSpec.a).z),
    y: 0,
    height: 88,
    radius: 3800,
    lod: { near: 1500, mid: 6000, max: 60000 },
    build: (kit) => buildRichmond(kit, rsrSpec),
    obstacles: (set, kit) => richmondObstacles(set, kit, rsrSpec),
    bridgePath: { key: 'richmond', get: () => ({ ...lanes2(rsrSpec.a, rsrSpec.u, null, LANE2, 80), decks: ['lower', 'upper'], directions: ['east', 'west'] }) },
    decks: () => decks2(rsrSpec.a, rsrSpec.u, rsrSpec.halfW),
  },
  {
    id: 'dumbarton-bridge',
    name: { tr: 'Dumbarton Köprüsü', en: 'Dumbarton Bridge' },
    label: 'Dumbarton Bridge',
    kind: 'bridge',
    x: Math.round(dbSpec.a.at(1650, {}).x),
    z: Math.round(dbSpec.a.at(1650, {}).z),
    y: 0,
    height: 31,
    radius: 2500,
    lod: { near: 1500, mid: 6000, max: 50000 },
    build: (kit) => buildDumbarton(kit, dbSpec),
    obstacles: (set, kit) => dumbartonObstacles(set, kit, dbSpec),
    bridgePath: { key: 'dumbarton', get: () => lanes2(dbSpec.a, dbSpec.b, null, LANE3, 90) },
    decks: () => decks2(dbSpec.a, dbSpec.b, dbSpec.halfW),
  },
];
