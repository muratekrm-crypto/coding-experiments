// Lifting surfaces (wings, stabilisers, fins, winglets) built from NACA-style airfoil sections
// placed along a leading-edge "spine". Sections are streamwise (contain the body Z axis) and
// linear (ruled) between stations like real wings. Surfaces are cut chordwise into pieces
// (main box, control surfaces, slats, Fowler flaps with coves, spoiler plates) so moving parts
// can hinge on their own bones.
//
// Section coordinates: x = chord fraction (0 LE .. 1 TE), y = thickness coordinate / chord.
// Local bone frame convention used by the models: X = hinge axis (toward +X body, or +Y for fins),
// Y = section "up" (U), Z = aft. Rotation +theta about X moves the trailing edge DOWN (-Y).

import * as THREE from 'three';
import { DEG, fixWinding } from './geom.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

// ------------------------------------------------------------------------------------ airfoil
/** NACA 4-digit half thickness for thickness ratio t (closed trailing edge). */
export function yt(x, t) {
  x = Math.min(1, Math.max(0, x));
  return 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
}
/** NACA 4-digit camber line (m max camber, p position). */
export function yc(x, m, p) {
  if (m <= 0) return 0;
  x = Math.min(1, Math.max(0, x));
  return x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
}
const upY = (fr, x) => yc(x, fr.m, fr.p) + yt(x, fr.t);
const loY = (fr, x) => yc(x, fr.m, fr.p) - yt(x, fr.t);
export { upY, loY };

function cosSpace(a, b, n) { const o = []; for (let i = 0; i < n; i++) o.push(a + (b - a) * (0.5 - 0.5 * Math.cos((Math.PI * i) / (n - 1)))); return o; }

// ------------------------------------------------------------------------------------ surface
export class Surface {
  /**
   * @param {Array<{le:number[], chord:number, twist?:number, t?:number, m?:number, p?:number}>} stations
   * @param {{side?:1|-1, m?:number, p?:number}} opts side -1 = left wing (mirrored), +1 right wing / vertical
   */
  constructor(stations, opts = {}) {
    this.side = opts.side || 1;
    this.st = stations.map((s) => ({
      le: new THREE.Vector3(...s.le), chord: s.chord, twist: s.twist || 0, t: s.t ?? 0.12,
      m: s.m ?? opts.m ?? 0, p: s.p ?? opts.p ?? 0.4,
    }));
    const n = this.st.length;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Vector3().subVectors(this.st[Math.min(n - 1, i + 1)].le, this.st[Math.max(0, i - 1)].le);
      d.z = 0;
      if (d.lengthSq() < 1e-10) d.set(this.side, 0, 0);
      this.st[i].E = d.normalize();
    }
  }
  get n() { return this.st.length; }
  /** Frame at station parameter u (0..n-1, linear between stations). */
  frame(u) {
    const n = this.st.length;
    const i = Math.min(n - 2, Math.max(0, Math.floor(u))), f = Math.min(1, Math.max(0, u - i));
    const A = this.st[i], B = this.st[i + 1];
    const L = (a, b) => a + (b - a) * f;
    const le = new THREE.Vector3().lerpVectors(A.le, B.le, f);
    const E = new THREE.Vector3().lerpVectors(A.E, B.E, f).normalize();
    return makeFrame(le, E, L(A.chord, B.chord), L(A.twist, B.twist), L(A.t, B.t), L(A.m, B.m), L(A.p, B.p), this.side);
  }
  /** Station parameter where the leading edge reaches coordinate v on axis ('x' or 'y'). */
  uAt(v, axis = 'x') {
    const st = this.st;
    const a = (i) => Math.abs(st[i].le[axis]);
    v = Math.abs(v);
    if (v <= a(0)) return 0;
    for (let i = 0; i < st.length - 1; i++) {
      if (v <= a(i + 1)) return i + (v - a(i)) / Math.max(1e-9, a(i + 1) - a(i));
    }
    return st.length - 1;
  }
  point(fr, x, y, out = new THREE.Vector3()) {
    return out.copy(fr.le).addScaledVector(fr.C, x * fr.chord).addScaledVector(fr.U, y * fr.chord);
  }
}

export function makeFrame(le, E, chord, twist, t, m, p, side) {
  const U0 = new THREE.Vector3(-E.y * side, E.x * side, 0).normalize();
  const C0 = new THREE.Vector3(0, 0, 1);
  const tw = twist * DEG, c = Math.cos(tw), s = Math.sin(tw);
  const C = C0.clone().multiplyScalar(c).addScaledVector(U0, -s);
  const U = C0.clone().multiplyScalar(s).addScaledVector(U0, c);
  return { le, E, C, U, chord, t, m, p, twist, side };
}

// ------------------------------------------------------------------------------------ loops
// A loop = array of groups; a group = array of [x, y, tag] (tag 1 upper, -1 lower, 0 other).
// Normals are smooth inside a group; group boundaries are sharp edges.

/**
 * General section loop from chord fraction a (0 = true LE, >0 = rounded nose) to b (1 = TE).
 * close: 'te' (b = 1), 'flat' (vertical face at b), 'cove' (Fowler shroud: lower ends at bL,
 * concave cove up to the thin shroud trailing edge at b).
 */
export function sectionLoop(fr, n, o = {}) {
  const a = o.a || 0, b = o.b ?? 1, close = o.close || (b >= 0.999 ? 'te' : 'flat');
  const bL = close === 'cove' ? o.bL : b;
  const g0 = [];
  let xf = 0, r = 0;
  if (a > 0) { r = yt(a, fr.t); xf = a + r; r = yt(xf, fr.t); }
  const xu = cosSpace(xf, b, n).reverse();
  for (const x of xu) g0.push([x, upY(fr, x), 1]);
  if (a > 0) {
    const k = o.nk || 7, ycf = yc(xf, fr.m, fr.p);
    for (let i = 1; i < k; i++) { const th = (i / k) * Math.PI; g0.push([xf - r * Math.sin(th), ycf + r * Math.cos(th), 0]); }
  }
  const xl = cosSpace(xf, bL, n);
  for (let i = a > 0 ? 0 : 1; i < n; i++) g0.push([xl[i], loY(fr, xl[i]), -1]);
  const groups = [g0];
  if (close === 'flat') groups.push([[b, loY(fr, b), 0], [b, upY(fr, b), 0]]);
  else if (close === 'cove') {
    const tte = o.tte ?? 0.004, k = o.ck || 6;
    const y0 = loY(fr, bL), y1 = upY(fr, b) - tte, ax = b - bL, by = y1 - y0;
    const cv = [];
    for (let i = 0; i <= k; i++) { const th = (i / k) * Math.PI * 0.5; cv.push([b - ax * Math.cos(th), y0 + by * Math.sin(th), 0]); }
    groups.push(cv);
    groups.push([[b, y1, 0], [b, upY(fr, b), 0]]);
  }
  return groups;
}

/** Fowler flap section that nests in the cove made by sectionLoop(close:'cove', bL, b=bU). */
export function flapLoop(fr, n, bL, bU, gap = 0.01, tte = 0.004) {
  const g = [];
  const y0 = loY(fr, bL), y1 = upY(fr, bU) - tte - gap, ax = bU - bL - gap, by = y1 - y0;
  const xu = cosSpace(bU, 1, n).reverse();
  for (const x of xu) { const f = (x - bU) / (1 - bU); g.push([x, upY(fr, x) - (tte + gap) * (1 - f) * (1 - f), 1]); }
  const k = 7;
  for (let i = k - 1; i >= 1; i--) { const th = (i / k) * Math.PI * 0.5; g.push([bU - ax * Math.cos(th), y0 + by * Math.sin(th), 0]); }
  const xl = cosSpace(bL + gap, 1, n);
  for (const x of xl) g.push([x, loY(fr, x) - 0.0015, -1]);
  return [g];
}

/** Thin plate lying on the upper surface (spoilers). */
export function plateLoop(fr, n, xa, xb, off = 0.002, th = 0.006) {
  const top = [], bot = [];
  const xs = cosSpace(xa, xb, n);
  const thk = (x) => th * (1 - 0.75 * (x - xa) / (xb - xa));
  for (let i = n - 1; i >= 0; i--) top.push([xs[i], upY(fr, xs[i]) + off + thk(xs[i]), 1]);
  for (let i = 0; i < n; i++) bot.push([xs[i], upY(fr, xs[i]) + off, -1]);
  return [top, [[xa, upY(fr, xa) + off + thk(xa), 0], [xa, upY(fr, xa) + off, 0]], bot,
    [[xb, upY(fr, xb) + off, 0], [xb, upY(fr, xb) + off + thk(xb), 0]]];
}

// ------------------------------------------------------------------------------------ patches
/** Frames along [uA, uB] (every station in between, `sub` extra subdivisions per interval). */
export function framesBetween(surf, uA, uB, sub = 0) {
  const us = [uA];
  for (let k = Math.floor(uA) + 1; k < uB - 1e-6; k++) us.push(k);
  us.push(uB);
  const out = [];
  for (let i = 0; i < us.length; i++) {
    if (i && sub) for (let s = 1; s <= sub; s++) out.push(surf.frame(us[i - 1] + ((us[i] - us[i - 1]) * s) / (sub + 1)));
    out.push(surf.frame(us[i]));
  }
  return out;
}

/** Rounded tip frames extending beyond the frame `fr` (quarter circle in thickness). */
export function tipFrames(fr, o = {}) {
  const k = o.k || 6, r = o.r ?? fr.chord * 0.12, droop = o.droop || 0, tLE = o.trimLE ?? 0.12, tTE = o.trimTE ?? 0.04;
  const out = [];
  for (let i = 1; i <= k; i++) {
    const th = (i / k) * Math.PI * 0.5, cth = Math.cos(th), om = 1 - cth;
    const le = fr.le.clone().addScaledVector(fr.E, r * Math.sin(th)).addScaledVector(fr.U, -droop * om).addScaledVector(fr.C, fr.chord * tLE * Math.pow(om, 1.5));
    const chord = fr.chord * (1 - (tLE + tTE) * Math.pow(om, 1.5));
    const f = { ...fr, le, chord, t: fr.t * Math.max(0.0, Math.sqrt(Math.max(0, cth))) * (i === k ? 0 : 1) };
    out.push(f);
  }
  return out;
}

/**
 * Surface geometry through consecutive frames. loopFn(frame) -> groups (same topology for all).
 * opts: { capA, capB (flat end caps), uv: (P, tag, frame, x, si) => [u,v], surf (for point()) }
 */
export function patchFrames(frames, loopFn, opts = {}) {
  const S = frames.length;
  const loops = frames.map((f) => loopFn(f));
  const pos = [], nor = [], uvs = [], idx = [];
  const P = (fr, x, y, out) => out.copy(fr.le).addScaledVector(fr.C, x * fr.chord).addScaledVector(fr.U, y * fr.chord);
  const G = loops[0].length;
  // reference orientation: first upper point of the middle section should face +U
  let sign = 1;
  {
    const sm = Math.min(S - 1, Math.max(0, S >> 1)), g = loops[sm][0];
    const i = Math.min(1, g.length - 1);
    const pA = P(frames[sm], g[Math.min(g.length - 1, i + 1)][0], g[Math.min(g.length - 1, i + 1)][1], new THREE.Vector3());
    const pB = P(frames[sm], g[Math.max(0, i - 1)][0], g[Math.max(0, i - 1)][1], new THREE.Vector3());
    const tl = pA.sub(pB);
    const s1 = Math.min(S - 1, sm + 1), s0 = Math.max(0, sm - 1);
    const q1 = P(frames[s1], g[i][0], g[i][1], new THREE.Vector3()), q0 = P(frames[s0], loops[s0][0][i][0], loops[s0][0][i][1], new THREE.Vector3());
    const ts = q1.sub(q0);
    const nn = new THREE.Vector3().crossVectors(tl, ts);
    const ref = g[i][2] === -1 ? frames[sm].U.clone().negate() : frames[sm].U;
    sign = nn.dot(ref) >= 0 ? 1 : -1;
  }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  for (let gi = 0; gi < G; gi++) {
    const np = loops[0][gi].length;
    const base = pos.length / 3;
    const pts = [];
    for (let s = 0; s < S; s++) {
      const row = [];
      for (let i = 0; i < np; i++) { const q = loops[s][gi][i]; row.push(P(frames[s], q[0], q[1], new THREE.Vector3())); }
      pts.push(row);
    }
    for (let s = 0; s < S; s++) {
      for (let i = 0; i < np; i++) {
        const q = loops[s][gi][i];
        tmpA.subVectors(pts[s][Math.min(np - 1, i + 1)], pts[s][Math.max(0, i - 1)]);
        tmpB.subVectors(pts[Math.min(S - 1, s + 1)][i], pts[Math.max(0, s - 1)][i]);
        if (tmpB.lengthSq() < 1e-14) tmpB.copy(frames[s].E);
        _c.crossVectors(tmpA, tmpB);
        if (_c.lengthSq() < 1e-18) _c.copy(frames[s].E);
        _c.normalize().multiplyScalar(sign);
        const p = pts[s][i];
        pos.push(p.x, p.y, p.z); nor.push(_c.x, _c.y, _c.z);
        const t = opts.uv ? opts.uv(p, q[2], frames[s], q[0], s) : [q[0], s / Math.max(1, S - 1)];
        uvs.push(t[0], t[1]);
      }
    }
    for (let s = 0; s < S - 1; s++) for (let i = 0; i < np - 1; i++) {
      const A = base + s * np + i, B = base + (s + 1) * np + i;
      idx.push(A, B, A + 1, A + 1, B, B + 1);
    }
  }
  const cap = (s, dirSign) => {
    const loop = [];
    for (const g of loops[s]) for (const q of g) {
      const L = loop[loop.length - 1];
      if (!L || Math.abs(L[0] - q[0]) + Math.abs(L[1] - q[1]) > 1e-7) loop.push(q);
    }
    if (loop.length > 2 && Math.abs(loop[0][0] - loop[loop.length - 1][0]) + Math.abs(loop[0][1] - loop[loop.length - 1][1]) < 1e-7) loop.pop();
    const c2 = loop.map((q) => new THREE.Vector2(q[0], q[1]));
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(c2, []); } catch { return; }
    const fr = frames[s];
    const nrm = new THREE.Vector3().crossVectors(fr.C, fr.U).normalize();
    const other = frames[s === 0 ? Math.min(1, S - 1) : Math.max(0, S - 2)];
    if (nrm.dot(_a.subVectors(fr.le, other.le)) < 0) nrm.negate();
    void dirSign;
    const base = pos.length / 3;
    for (const q of loop) {
      const p = P(fr, q[0], q[1], _b);
      pos.push(p.x, p.y, p.z); nor.push(nrm.x, nrm.y, nrm.z);
      const t = opts.uv ? opts.uv(p, 0, fr, q[0], s) : [q[0], 0];
      uvs.push(t[0], t[1]);
    }
    for (const t of tris) idx.push(base + t[0], base + t[1], base + t[2]);
  };
  if (opts.capA) cap(0, -1);
  if (opts.capB) cap(S - 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return fixWinding(g);
}

/** Convenience: patch of `surf` between station params uA..uB. */
export function patch(surf, uA, uB, loopFn, opts = {}) {
  return patchFrames(framesBetween(surf, uA, uB, opts.sub || 0), loopFn, opts);
}

/**
 * Hinge line (pivot at uA, unit axis toward uB, oriented to +X body, or +Y for vertical surfaces)
 * through chord fraction xh(frame) at camber height (+ yOff*thickness).
 */
export function hinge(surf, uA, uB, xh, yOff = 0) {
  const fa = surf.frame(uA), fb = surf.frame(uB);
  const pa = surf.point(fa, xh(fa), yc(xh(fa), fa.m, fa.p) + yOff * yt(xh(fa), fa.t));
  const pb = surf.point(fb, xh(fb), yc(xh(fb), fb.m, fb.p) + yOff * yt(xh(fb), fb.t));
  const axis = pb.clone().sub(pa).normalize();
  const vertical = Math.abs(axis.y) > Math.abs(axis.x);
  if ((!vertical && axis.x < 0) || (vertical && axis.y < 0)) axis.negate();
  const fm = surf.frame((uA + uB) / 2);
  const up = fm.U.clone();
  return { pivot: pa.clone().lerp(pb, 0.5), axis, up, frame: fm };
}
