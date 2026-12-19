// Geometry toolkit for the aircraft generator: NACA airfoils, lofted lifting surfaces with real hinge lines, lofted
// super-elliptic fuselages, lathed nacelles / spinners / wheels, and small helpers (mirroring, outward orientation).
import * as THREE from 'three';

/** indexed mesh builder */
export class MB {
  constructor() { this.p = []; this.uv = []; this.i = []; }
  get n() { return this.p.length / 3; }
  v(x, y, z, u = 0, w = 0) { this.p.push(x, y, z); this.uv.push(u, w); return this.n - 1; }
  vv(P, u = 0, w = 0) { return this.v(P.x, P.y, P.z, u, w); }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
/** flip the triangle winding of an indexed geometry */
export function flipWinding(g) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); return g; }
/** make the normals of a closed(ish) shape point away from its centroid, on average */
export function orientOutward(g) {
  const p = g.attributes.position, n = g.attributes.normal; let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < p.count; i++) { cx += p.getX(i); cy += p.getY(i); cz += p.getZ(i); } cx /= p.count; cy /= p.count; cz /= p.count;
  let s = 0; for (let i = 0; i < p.count; i++) s += (p.getX(i) - cx) * n.getX(i) + (p.getY(i) - cy) * n.getY(i) + (p.getZ(i) - cz) * n.getZ(i);
  return s < 0 ? flipWinding(g) : g;
}
/** mirrored copy across the x = 0 plane (left wing from right wing) */
export function mirrorX(g) { const m = g.clone(); m.scale(-1, 1, 1); return flipWinding(m); }

/* ---------------- airfoils ---------------- */
/** NACA 4-digit style section: thickness ratio tc, camber m at p. Returns upper / lower surfaces from LE (x=0) to TE (x=1). */
export function airfoil(tc, m = 0, p = 0.4, K = 16) {
  const up = [], lo = [];
  for (let i = 0; i <= K; i++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * i / K));
    const yt = 5 * tc * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) + 0.0015 * x;
    let yc = 0, dy = 0;
    if (m > 0) { if (x < p) { yc = m / (p * p) * (2 * p * x - x * x); dy = 2 * m / (p * p) * (p - x); } else { yc = m / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x); dy = 2 * m / ((1 - p) ** 2) * (p - x); } }
    const th = Math.atan(dy);
    up.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]); lo.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]);
  }
  return { up, lo };
}
const at = (S, f) => { for (let i = 1; i < S.length; i++) if (S[i][0] >= f) { const a = S[i - 1], b = S[i], t = (f - a[0]) / (b[0] - a[0] || 1); return [f, a[1] + (b[1] - a[1]) * t]; } return S[S.length - 1]; };
/** profile segments (each a smooth polyline; consecutive segments meet at hard edges), counter-clockwise in (chord, thickness) */
function profileFull(A) { const { up, lo } = A; return [[...up.slice().reverse(), ...lo.slice(1)], [lo[lo.length - 1], up[up.length - 1]]]; }
function profileFore(A, f) { const up = [...A.up.filter(q => q[0] < f), at(A.up, f)], lo = [...A.lo.filter(q => q[0] < f), at(A.lo, f)]; return [[...up.slice().reverse(), ...lo.slice(1)], [lo[lo.length - 1], up[up.length - 1]]]; }
function profileAft(A, f, gap = 0.012) {
  const up = [at(A.up, f + gap), ...A.up.filter(q => q[0] > f + gap)], lo = [at(A.lo, f + gap), ...A.lo.filter(q => q[0] > f + gap)];
  const u0 = up[0], l0 = lo[0], cx = f + gap, cy = (u0[1] + l0[1]) / 2, r = (u0[1] - l0[1]) / 2, arc = [];
  for (let k = 1; k < 6; k++) { const a = Math.PI / 2 + Math.PI * k / 6; arc.push([cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r]); }
  return [[...up.slice().reverse(), ...arc, ...lo], [lo[lo.length - 1], up[up.length - 1]]];
}

/* ---------------- lofting ---------------- */
/**
 * Loft profile segments through stations. station: { P (LE point), S (span tangent), C (chord dir), c (chord), tw (twist rad) }.
 * uv: chordwise metres, spanwise metres (for tiling panel textures).
 */
function loft(mb, stations, segs, caps = true) {
  const frame = st => {
    const S = st.S.clone().normalize(), C0 = st.C.clone().normalize();
    const U0 = new THREE.Vector3().crossVectors(C0, S).normalize(), C = C0.clone().multiplyScalar(Math.cos(st.tw)).addScaledVector(U0, -Math.sin(st.tw)), U = U0.clone().multiplyScalar(Math.cos(st.tw)).addScaledVector(C0, Math.sin(st.tw));  // +tw = leading edge up
    const O = st.P.clone().addScaledVector(C0, 0.25 * st.c).addScaledVector(C, -0.25 * st.c);    // twist about the quarter chord
    return (x, y) => O.clone().addScaledVector(C, x * st.c).addScaledVector(U, y * st.c);
  };
  const F = stations.map(frame); let span = 0; const spanAt = [0];
  for (let k = 1; k < stations.length; k++) { span += stations[k].P.distanceTo(stations[k - 1].P); spanAt.push(span); }
  for (const seg of segs) {
    const rings = stations.map((st, k) => seg.map(([x, y]) => mb.vv(F[k](x, y), x * st.c / 4, spanAt[k] / 4)));
    for (let k = 0; k < stations.length - 1; k++) for (let j = 0; j < seg.length - 1; j++) mb.quad(rings[k][j], rings[k + 1][j], rings[k + 1][j + 1], rings[k][j + 1]);
  }
  if (!caps) return;
  const loop = []; for (const seg of segs) for (let j = 0; j < seg.length - 1; j++) loop.push(seg[j]);
  for (const [k, dir] of [[0, -1], [stations.length - 1, 1]]) {
    const st = stations[k], pts = loop.map(([x, y]) => F[k](x, y)), c = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const ci = mb.vv(c), ids = pts.map(q => mb.vv(q));
    for (let j = 0; j < ids.length; j++) { const a = ids[j], b = ids[(j + 1) % ids.length]; if (dir > 0) mb.tri(ci, b, a); else mb.tri(ci, a, b); }
    void st;
  }
}

/**
 * A lifting surface (wing, stabiliser, fin, canard, winglet, propeller blade) from defining sections, with control
 * surfaces cut out along real hinge lines.
 * sections: [{ P: Vector3 LE point, c: chord, tw: twist deg }] root → tip; chord direction C (default +z = aft).
 * surfaces: [{ from, to (fractions of span 0..1), frac (hinge at chord fraction), name }]
 * Returns { fixed: MB, moving: [{ name, geo, hinge0, hinge1 }] } in the given coordinates (right side / as defined).
 */
export function liftingSurface({ sections, tc = 0.12, camber = 0, C = new THREE.Vector3(0, 0, 1), surfaces = [], K = 14 }) {
  const A = airfoil(tc, camber, 0.4, K);
  // arc-length parameter of each defining section, and interpolation along the span
  const L = [0]; for (let k = 1; k < sections.length; k++) L.push(L[k - 1] + sections[k].P.distanceTo(sections[k - 1].P));
  const total = L[L.length - 1];
  const sample = s => { // s in [0,1]
    const d = s * total; let k = 1; while (k < sections.length - 1 && L[k] < d) k++;
    const a = sections[k - 1], b = sections[k], t = (d - L[k - 1]) / ((L[k] - L[k - 1]) || 1);
    return { P: a.P.clone().lerp(b.P, t), c: a.c + (b.c - a.c) * t, tw: ((a.tw || 0) + ((b.tw || 0) - (a.tw || 0)) * t) * Math.PI / 180, k, t };
  };
  const tangent = s => { const e = 0.002, p0 = sample(Math.max(0, s - e)).P, p1 = sample(Math.min(1, s + e)).P; return p1.sub(p0).normalize(); };
  // span breakpoints: defining sections + control surface edges
  const bp = new Set(L.map(l => l / total)); for (const cs of surfaces) { bp.add(cs.from); bp.add(cs.to); }
  const cuts = [...bp].sort((a, b) => a - b);
  const fixed = new MB(), moving = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const s0 = cuts[i], s1 = cuts[i + 1]; if (s1 - s0 < 1e-4) continue;
    const n = Math.max(1, Math.ceil((s1 - s0) * total / 3));      // a station every ~3 m (smooth twist / taper)
    const st = []; for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n, q = sample(s); st.push({ P: q.P, c: q.c, tw: q.tw, S: tangent(s), C }); }
    const cs = surfaces.find(c => c.from <= s0 + 1e-6 && c.to >= s1 - 1e-6);
    if (!cs) { loft(fixed, st, profileFull(A)); continue; }
    loft(fixed, st, profileFore(A, cs.frac));
    const mb = new MB(); loft(mb, st, profileAft(A, cs.frac));
    const h = s => { const q = sample(s); return q.P.clone().addScaledVector(C, q.c * (cs.frac + 0.012)); };
    moving.push({ name: cs.name, mb, hinge0: h(s0), hinge1: h(s1) });
  }
  return { fixed, moving, sample };
}

/* ---------------- fuselage ---------------- */
/**
 * Lofted fuselage, nose at z = 0 and tail at z = L. F: { L, W, H, nose, tail, noseType, noseDrop, tailDrop, upsweep, tailW, exp,
 * hump: { to, h }, ventral }. uv: u = z / L, v = angle / 2π (0 = top, 0.25 = right side, 0.5 = belly, 0.75 = left side).
 */
export function fuselageSection(F, t) {
  const { W, H } = F; let hw = W / 2, top = H / 2, bot = -H / 2;
  if (t < F.nose) {
    const u = t / F.nose;
    const k = F.noseType === 'radial' ? 0.82 + 0.18 * Math.sqrt(u) : F.noseType === 'pointed' ? Math.pow(1 - Math.pow(1 - u, 1.7), 0.85) : F.noseType === 'prop' ? Math.pow(1 - Math.pow(1 - u, 2.2), 0.42) * 0.82 + 0.18 * u : Math.pow(1 - Math.pow(1 - u, 2.1), 0.52);
    const yc = -(F.noseDrop || 0) * H * Math.pow(1 - u, 2);
    hw = W / 2 * k; top = yc + H / 2 * k; bot = yc - H / 2 * k * (F.noseType === 'pointed' ? 0.9 : 1);
  } else if (t > 1 - F.tail) {
    const v = (t - (1 - F.tail)) / F.tail;
    hw = W / 2 * (1 - (1 - (F.tailW ?? 0.1)) * Math.pow(v, 1.25));
    top = H / 2 - H * (F.tailDrop ?? 0.1) * Math.pow(v, 1.5);
    bot = -H / 2 + H * (F.upsweep ?? 0.75) * Math.pow(v, 1.05);
  }
  if (F.hump && t < F.hump.to) {
    const a = Math.min(1, t / (F.hump.from || 0.06)), b = Math.min(1, (F.hump.to - t) / 0.12);
    top += F.hump.h * Math.sqrt(Math.max(0, a)) * (b * b * (3 - 2 * b));
  }
  if (F.canopy && t > F.canopy.from && t < F.canopy.to) { const u = (t - F.canopy.from) / (F.canopy.to - F.canopy.from); top += F.canopy.h * Math.sin(Math.PI * Math.pow(u, 0.8)); }
  return { hw, top, bot };
}
export function fuselage(F, N = 36, M = 64) {
  const mb = new MB(), e = F.exp || 2.2;
  const ts = []; for (let i = 0; i <= M; i++) { const s = i / M; ts.push(s < 0.5 ? 0.5 * Math.pow(2 * s, 1.6) : 1 - 0.5 * Math.pow(2 * (1 - s), 1.35)); }
  const rings = ts.map(t => {
    const { hw, top, bot } = fuselageSection(F, t), mid = (top + bot) / 2, hh = (top - bot) / 2, ring = [];
    for (let j = 0; j <= N; j++) {
      const th = j / N * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      const x = hw * Math.sign(s) * Math.pow(Math.abs(s), 2 / e), y = mid + hh * Math.sign(c) * Math.pow(Math.abs(c), 2 / e);
      ring.push(mb.v(x, y, t * F.L, t, j / N));
    }
    return ring;
  });
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) mb.quad(rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]);
  // tail cap
  const last = fuselageSection(F, 1), c = mb.v(0, (last.top + last.bot) / 2, F.L + 0.02, 1, 0.5);
  for (let j = 0; j < N; j++) mb.tri(rings[M][j], c, rings[M][j + 1]);
  return orientOutward(mb.geometry());
}

/* ---------------- lathes ---------------- */
/** lathe around the z axis; profile: [[r, z], ...] */
export function lathe(profile, seg = 32) {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)), seg);
  g.rotateX(Math.PI / 2); return g;
}
/** tyre + hub, axle along x, centred at the origin */
export function wheelGeometry(r, w) {
  const hw = w / 2, rim = r * 0.62, prof = [[rim, -hw * 0.8], [r * 0.9, -hw], [r * 0.985, -hw * 0.8], [r, -hw * 0.3], [r, hw * 0.3], [r * 0.985, hw * 0.8], [r * 0.9, hw], [rim, hw * 0.8]];
  const tyre = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 20); tyre.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(rim, rim, w * 0.78, 16); hub.rotateZ(Math.PI / 2);
  return { tyre, hub };
}
