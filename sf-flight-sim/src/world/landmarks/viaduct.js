// Generic road-viaduct helpers shared by the bridges: deck sweeps along a DeckPath, piers/bents,
// parapets, deck lamps, collision chains and traffic lanes. Everything works in WORLD metres;
// meshers use a translated frame (see worldFrame) so float32 vertices stay precise.

import { Mesher } from './mesher.js';
import { DeckPath, pchip } from './path.js';
import { LIGHT, LIGHT_COLORS } from './lights.js';

/** Height of the asphalt surface above a viaduct path's profile (buildDeck): lanes sit here. */
export const ROAD_DY = 0.27;

/** A Mesher whose frame maps world coordinates into a mesh placed at `origin` ([x, y, z]). */
export function worldMesher(origin) {
  return new Mesher().setFrame([-origin[0], -origin[1], -origin[2]]);
}

/**
 * Elevation profile along a path from control points given in world XZ: [[x, z, y], …] or by
 * station [[s, y], …] (stationed=true). Smooth monotone cubic between the points.
 */
export function profileAlong(path, pts, stationed = false) {
  const P = stationed ? pts.map(([s, y]) => [s, y]) : pts.map(([x, z, y]) => [path.project(x, z), y]);
  P.sort((a, b) => a[0] - b[0]);
  return pchip(P);
}

/** DeckPath from [[x, z], …] with an elevation profile set later (path.elev = fn). */
export function makePath(pts, elev = () => 0) {
  return new DeckPath(pts, elev);
}

const _f = {};
const _g = {};

/** Cross-section point at station s, lateral v (right +), height road + dy. */
export function at(path, s, v, dy, out = [0, 0, 0]) {
  path.at(s, _f);
  out[0] = _f.x + _f.rx * v;
  out[1] = _f.y + dy;
  out[2] = _f.z + _f.rz * v;
  return out;
}

/** Stations from s0 to s1 with ≤ step spacing, finer where the path bends. */
export function stations(path, s0, s1, step = 20) {
  const out = [s0];
  let s = s0;
  while (s < s1 - 1e-6) {
    path.at(s, _f);
    path.at(Math.min(s1, s + step), _g);
    const turn = Math.abs(_f.tx * _g.tz - _f.tz * _g.tx); // sin of the heading change
    const st = turn > 0.02 ? Math.max(4, step * 0.3) : step;
    s = Math.min(s1, s + st);
    out.push(s);
  }
  return out;
}

/**
 * Sweeps a closed polygonal cross-section along the path. section: [[v, dy], …] CCW when looking
 * along +s (i.e. v right, dy up: go right-bottom → right-top → left-top → left-bottom).
 * faces: per-edge paint callbacks (m, edgeIndex) — or one paint for all.
 */
export function sweep(m, path, s0, s1, section, { step = 20, paint = null, caps = true, capStart = caps, capEnd = caps } = {}) {
  const ss = stations(path, s0, s1, step);
  const n = section.length;
  let prev = null;
  for (const s of ss) {
    const ring = section.map(([v, dy]) => at(path, s, v, dy, [0, 0, 0]));
    if (prev) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        paint?.(m, i);
        m.quad(prev[i], ring[i], ring[j], prev[j]);
      }
    } else if (capStart) {
      paint?.(m, -1);
      capPoly(m, ring, false);
    }
    prev = ring;
  }
  if (capEnd && prev) {
    paint?.(m, -1);
    capPoly(m, prev, true);
  }
}

function capPoly(m, ring, front) {
  for (let i = 1; i < ring.length - 1; i++) {
    if (front) m.tri(ring[0], ring[i + 1], ring[i]);
    else m.tri(ring[0], ring[i], ring[i + 1]);
  }
}

/** Standard concrete box-girder deck section (road surface at dy = 0). */
export function boxSection(halfW, depth, { soffitInset = 2.5, curb = 0.25 } = {}) {
  return [
    [halfW, curb],
    [-halfW, curb],
    [-halfW, -0.6],
    [-halfW + soffitInset, -depth],
    [halfW - soffitInset, -depth],
    [halfW, -0.6],
  ];
}

/**
 * Deck: road slab (asphalt top), girder sides/soffit (structure colour), parapets, lane lines.
 * opts: { halfW, depth, step, structure (hex), rough, parapetH, lines: [v…], asphalt (hex) }
 */
export function buildDeck(m, path, s0, s1, opts) {
  const { halfW, depth, step = 20, structure = 0xa8a8a2, parapetH = 1.05, asphalt = 0x45464a, lines = [], soffitInset = 2.5, capStart = true, capEnd = true } = opts;
  const sec = boxSection(halfW, depth, { soffitInset });
  sweep(m, path, s0, s1, sec, {
    step,
    capStart,
    capEnd,
    paint: (mm, i) => mm.paint(structure, 0.85, 0, 0.75).glow(0.012, 0.011, 0.01),
  });
  // asphalt top (slightly above the box top so it wins the depth test)
  m.paint(asphalt, 0.9, 0, 0.3).glow(0.006, 0.005, 0.004);
  const ss = stations(path, s0, s1, step);
  for (let i = 0; i < ss.length - 1; i++) {
    const a = ss[i], b = ss[i + 1];
    m.quad(at(path, a, -halfW + 0.5, ROAD_DY), at(path, a, halfW - 0.5, ROAD_DY), at(path, b, halfW - 0.5, ROAD_DY), at(path, b, -halfW + 0.5, ROAD_DY));
  }
  // parapets (concrete barriers)
  m.paint(structure, 0.8, 0, 0.5).glow(0.01, 0.01, 0.009);
  for (const sd of [-1, 1]) {
    const vo = sd * halfW, vi = sd * (halfW - 0.45);
    for (let i = 0; i < ss.length - 1; i++) {
      const a = ss[i], b = ss[i + 1];
      const A0 = at(path, a, vo, 0.25), A1 = at(path, a, vo, parapetH + 0.25), B0 = at(path, b, vo, 0.25), B1 = at(path, b, vo, parapetH + 0.25);
      const C0 = at(path, a, vi, 0.25), C1 = at(path, a, vi, parapetH + 0.25), D0 = at(path, b, vi, 0.25), D1 = at(path, b, vi, parapetH + 0.25);
      if (sd > 0) {
        m.quad(A0, B0, B1, A1); // outer face
        m.quad(D0, C0, C1, D1); // inner face
        m.quad(A1, B1, D1, C1); // top
      } else {
        m.quad(B0, A0, A1, B1);
        m.quad(C0, D0, D1, C1);
        m.quad(B1, A1, C1, D1);
      }
    }
  }
  // dashed lane lines
  if (lines.length) {
    m.paint(0xdedbd0, 0.6, 0, 0.2).glow(0.01, 0.01, 0.01);
    for (let s = s0 + 2; s < s1 - 6; s += 12) {
      for (const v of lines) {
        m.quad(at(path, s, v - 0.08, 0.3), at(path, s, v + 0.08, 0.3), at(path, s + 3, v + 0.08, 0.3), at(path, s + 3, v - 0.08, 0.3));
      }
    }
  }
}

/**
 * buildDeck() over [s0, s1] in pieces of at most `chunk` metres, yielding after each piece so the
 * progressive builder can spread a long viaduct over frames (interior piece ends are not capped).
 */
export function* buildDeckChunked(m, path, s0, s1, opts, chunk = 900) {
  const n = Math.max(1, Math.ceil((s1 - s0) / chunk));
  for (let k = 0; k < n; k++) {
    const a = s0 + ((s1 - s0) * k) / n, b = s0 + ((s1 - s0) * (k + 1)) / n;
    buildDeck(m, path, a, b, { ...opts, capStart: k === 0, capEnd: k === n - 1 });
    yield;
  }
}

/** buildPiers() in groups of `per` stations, yielding after each group. */
export function* buildPiersChunked(m, path, sts, opts, per = 40) {
  for (let k = 0; k < sts.length; k += per) {
    buildPiers(m, path, sts.slice(k, k + per), opts);
    yield;
  }
}

/**
 * Piers at the given stations. style: 'twin' (two round-ish columns + cap), 'wall' (single
 * wall pier), 'hammer' (single column + hammerhead cap), 'bent' (steel frame with X bracing).
 * opts: { halfW, depth, ground(x,z), color, colW, style }
 */
export function buildPiers(m, path, sts, opts) {
  const { halfW, depth, ground, color = 0xb4b0a6, style = 'twin', colW = 2.2, minH = 2 } = opts;
  const p = [0, 0, 0];
  for (const s of sts) {
    at(path, s, 0, 0, p);
    const top = p[1] - depth;
    const g = Math.min(ground(p[0], p[2]), top - minH);
    if (top - g < minH) continue;
    const y0 = Math.max(g, -40) - 2;
    m.paint(color, 0.88, 0, 0.8).glow(0.01, 0.009, 0.008).thin(0);
    if (style === 'wall') {
      const a = at(path, s, -halfW * 0.55, 0, [0, 0, 0]), b = at(path, s, halfW * 0.55, 0, [0, 0, 0]);
      a[1] = b[1] = top - 0.5;
      const a0 = [a[0], y0, a[2]], b0 = [b[0], y0, b[2]];
      wall(m, a0, b0, top - 0.5, colW * 0.9);
    } else if (style === 'hammer') {
      const c = at(path, s, 0, 0, [0, 0, 0]);
      m.beam([c[0], y0, c[2]], [c[0], top - 2.5, c[2]], colW * 1.6, colW * 2.2);
      const a = at(path, s, -halfW * 0.8, -depth - 1.25, [0, 0, 0]), b = at(path, s, halfW * 0.8, -depth - 1.25, [0, 0, 0]);
      m.beam(a, b, 2.4, 2.6);
    } else {
      for (const sd of [-1, 1]) {
        const c = at(path, s, sd * halfW * 0.55, 0, [0, 0, 0]);
        m.beam([c[0], y0, c[2]], [c[0], top - 1.4, c[2]], colW, colW);
      }
      const a = at(path, s, -halfW * 0.85, -depth - 0.7, [0, 0, 0]), b = at(path, s, halfW * 0.85, -depth - 0.7, [0, 0, 0]);
      m.beam(a, b, 1.8, 1.4);
    }
  }
}

function wall(m, a0, b0, top, thick) {
  const dx = b0[0] - a0[0], dz = b0[2] - a0[2];
  const L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * thick * 0.5, nz = (dx / L) * thick * 0.5;
  const P = [
    [a0[0] - nx, a0[1], a0[2] - nz], [b0[0] - nx, b0[1], b0[2] - nz], [b0[0] + nx, b0[1], b0[2] + nz], [a0[0] + nx, a0[1], a0[2] + nz],
  ];
  const T = P.map((q) => [q[0], top, q[2]]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad(P[i], T[i], T[j], P[j]);
  }
  m.quad(T[3], T[2], T[1], T[0]);
}

/** Deck lamps every `spacing` m on alternating sides (or both). Adds sprites to `lights`. */
export function deckLamps(m, lights, path, s0, s1, { halfW, spacing = 50, both = false, height = 10, color = LIGHT_COLORS.sodium }) {
  const p = [0, 0, 0];
  let k = 0;
  for (let s = s0 + spacing / 2; s < s1; s += spacing, k++) {
    for (const sd of both ? [-1, 1] : [k % 2 ? -1 : 1]) {
      const v = sd * (halfW - 0.3);
      const b = at(path, s, v, 0.25, [0, 0, 0]);
      const t = at(path, s, v, height, [0, 0, 0]);
      const h = at(path, s, v - sd * 1.8, height + 0.2, [0, 0, 0]);
      m.paint(0x8c9094, 0.5, 0.6, 0.3).glow(0, 0, 0).thin(0.09);
      m.beam(b, t, 0.22, 0.22);
      m.beam(t, h, 0.16, 0.16);
      m.thin(0).paint(0xdcdcd2, 0.4, 0.1, 0).glow(1.2, 0.85, 0.45);
      m.boxC(h[0], h[1] - 0.1, h[2], 0.8, 0.22, 0.4);
      at(path, s, v - sd * 1.8, height - 0.2, p);
      lights.add(p[0], p[1], p[2], color, 1.3, LIGHT.STEADY);
    }
  }
}

/** Collision: OBB chain along the deck between s0 and s1 (from dyBottom to dyTop around the road). */
export function deckObstacles(set, path, s0, s1, { halfW, dyBottom, dyTop, step = 25 }) {
  const f0 = {}, f1 = {};
  for (let s = s0; s < s1 - 0.5; s += step) {
    const e = Math.min(s1, s + step);
    path.at(s, f0);
    path.at(e, f1);
    const yTop = Math.max(f0.y, f1.y) + dyTop;
    const yBot = Math.min(f0.y, f1.y) + dyBottom;
    set.obbAlong(f0.x, f0.z, f1.x, f1.z, halfW, yBot, yTop);
  }
}

/** Collision: pier columns as vertical cylinders. */
export function pierObstacles(set, path, sts, { halfW, depth, ground, r = 2.5, twin = true }) {
  const p = [0, 0, 0];
  for (const s of sts) {
    at(path, s, 0, 0, p);
    const top = p[1] - depth;
    const g = ground(p[0], p[2]);
    if (top - g < 2) continue;
    if (twin) {
      for (const sd of [-1, 1]) {
        const c = at(path, s, sd * halfW * 0.55, 0, [0, 0, 0]);
        set.cyl(c[0], c[2], r, Math.min(g, 0) - 5, top);
      }
    } else set.cyl(p[0], p[2], r * 1.6, Math.min(g, 0) - 5, top);
  }
}

/** Lane polyline (array of {x,y,z}) at lateral offset v, optionally reversed. */
export function lane(path, v, { step = 25, s0 = 0, s1 = path.length, reverse = false, dy = 0.3 } = {}) {
  return path.lane(v, { step, s0, s1, reverse, dy });
}
