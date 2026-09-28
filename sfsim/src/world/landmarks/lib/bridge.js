// Reusable bridge structure generators (used by the Bay Bridge, San Mateo, Richmond, Dumbarton builders).
// All take a frame function F(s) -> { p, t, u, r, th, rh } in the builder's local frame.
import * as THREE from 'three';
import { V } from './geom.js';
import { offsetPoint } from './path.js';
import { cylMatrix } from './materials.js';

const UPV = new THREE.Vector3(0, 1, 0);

/**
 * Warren truss with verticals on both sides (planes at +-t), chords at yTop/yBot (relative to frame p),
 * floor beams at the given levels, bottom lateral X bracing. skip(s) -> true to omit a panel.
 */
export function truss(b, F, s0, s1, { t, yTop, yBot, panel = 9.14, chord = [0.9, 1.0], web = 0.5, floors = [], skip = null, lateral = true }) {
  let prev = null;
  for (let k = Math.ceil(s0 / panel); k * panel <= s1; k++) {
    const s = k * panel, f = F(s);
    const nodes = {};
    for (const side of [-1, 1]) nodes[side] = { top: offsetPoint(f, side * t, yTop), bot: offsetPoint(f, side * t, yBot) };
    const sk = skip && skip(s);
    if (!sk) {
      for (const side of [-1, 1]) {
        const n = nodes[side];
        b.beam(n.top, n.bot, web, web * 1.2, f.th);
        if (prev && !prev.sk) {
          const p = prev.nodes[side];
          b.beam(p.top, n.top, chord[0], chord[1], UPV);
          b.beam(p.bot, n.bot, chord[0], chord[1], UPV);
          if (k % 2) b.beam(p.top, n.bot, web, web, UPV); else b.beam(p.bot, n.top, web, web, UPV);
        }
      }
      for (const y of floors) b.beam(offsetPoint(f, -t, y), offsetPoint(f, t, y), 0.5, 1.3, UPV);
      if (lateral && prev && !prev.sk && k % 2 === 0) {
        b.beam(prev.nodes[-1].bot, nodes[1].bot, 0.3, 0.3, UPV);
        b.beam(prev.nodes[1].bot, nodes[-1].bot, 0.3, 0.3, UPV);
      }
    }
    prev = { nodes, sk };
  }
}

/** Far-LOD truss: vertical lattice strips (alpha texture, uv x = metres along, y = 0..1 height). */
export function latticeStrips(b, frames, t, yTop, yBot) {
  for (const side of [-1, 1]) {
    const v0 = b.vertexCount;
    b.sweep([[side * t, yBot], [side * t, yTop]], frames, { uScale: 1 / (yTop - yBot) });
    for (let k = v0 * 2; k < b.t.length; k += 2) { const a = b.t[k]; b.t[k] = b.t[k + 1]; b.t[k + 1] = a; }
  }
}

/** Box girder (sides + bottom, open top) of width w and depth d below the frame point, with parapets. */
export function boxGirder(b, frames, w, d, { bevel = 3, parapet = 1.0 } = {}) {
  const h = w / 2;
  b.sweep([[-h, 0.02], [-h, -0.7], [-h + bevel, -d], [h - bevel, -d], [h, -0.7], [h, 0.02]], frames);
  if (parapet > 0) {
    b.sweep([[h, 0], [h, parapet], [h - 0.4, parapet], [h - 0.5, 0]], frames);
    b.sweep([[-h + 0.5, 0], [-h + 0.4, parapet], [-h, parapet], [-h, 0]], frames);
  }
}

/** Road top surface sweep: uv x = 0..1 across, y = metres along. */
export function roadTop(b, frames, w, y = 0) {
  b.sweep([[w / 2, y], [-w / 2, y]], frames, { uScale: 1 / w });
}

/** Chain of thin cylinders following fn(s) -> Vector3 from s0 to s1 with n segments. */
export function thinChain(list, fn, s0, s1, n, r) {
  let a = fn(s0);
  for (let k = 1; k <= n; k++) {
    const bb = fn(s0 + ((s1 - s0) * k) / n);
    list.push(cylMatrix(a, bb, r, new THREE.Matrix4()));
    a = bb;
  }
}

/** Rectangular concrete pier column from ground (y0) to top (y1) under frame f, with a cap. */
export function pierColumn(b, f, y0, y1, wAcross, wAlong, { t = 0, cap = true, taper = 0.0 } = {}) {
  const c = offsetPoint(f, t, 0);
  const ex = f.rh, ez = f.th;
  const hA = wAcross / 2, hL = wAlong / 2;
  const mid = (y0 + y1) / 2;
  b.obox(V(c.x, mid, c.z), ex, UPV, ez, hA * (1 - taper / 2), (y1 - y0) / 2, hL, 63 ^ 8);
  if (cap) b.obox(V(c.x, y1 - 0.9, c.z), ex, UPV, ez, hA + 1.2, 0.9, hL + 0.4, 63);
}

/** Two-leg steel bent with X bracing from ground to yTop at +-t. */
export function bent(b, f, yTop, g0, g1, t, legW = 1.2) {
  const legs = [];
  for (const [side, g] of [[-1, g0], [1, g1]]) {
    const top = offsetPoint(f, side * t, 0).setY(yTop);
    const bot = offsetPoint(f, side * (t + 0.03 * Math.max(0, yTop - g)), 0).setY(g - 1);
    b.beam(bot, top, legW, legW * 1.3, f.th);
    legs.push({ top, bot });
  }
  b.beam(legs[0].top, legs[1].top, legW, legW * 1.2, UPV);
  const h = yTop - Math.max(legs[0].bot.y, legs[1].bot.y);
  const n = Math.max(1, Math.min(8, Math.round(h / 12)));
  for (let k = 0; k < n; k++) {
    const a = k / n, c = (k + 1) / n;
    const pA0 = legs[0].top.clone().lerp(legs[0].bot, a), pA1 = legs[0].top.clone().lerp(legs[0].bot, c);
    const pB0 = legs[1].top.clone().lerp(legs[1].bot, a), pB1 = legs[1].top.clone().lerp(legs[1].bot, c);
    b.beam(pA0, pB1, legW * 0.4, legW * 0.4, f.th); b.beam(pB0, pA1, legW * 0.4, legW * 0.4, f.th);
    b.beam(pA1, pB1, legW * 0.5, legW * 0.6, UPV);
  }
}

/** Lane polylines (world) along a local path: offsets across (right +), ordered as given; dir -1 reverses. */
export function lanePolylines(group, F, s0, s1, offsets, dy = 0.05, step = 20, dir = 1) {
  const out = [];
  for (const off of offsets) {
    const pl = [];
    for (let s = s0; s <= s1 + 1e-6; s += step) {
      const p = group.localToWorld(offsetPoint(F(Math.min(s, s1)), off, dy));
      pl.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]);
      if (s < s1 && s + step > s1) s = s1 - step;
    }
    out.push(dir > 0 ? pl : pl.reverse());
  }
  return out;
}
