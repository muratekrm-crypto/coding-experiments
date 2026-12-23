import { Builder, V } from '../world/builder.js';

// The player's aeroplane: a four-seat high-wing single, built from measured
// proportions. Body axes: x right, y up, z back; origin at the centre of gravity.
// Everything that moves carries a part number and is posed in the shader.
export const PART = { body: 0, flapL: 1, flapR: 2, ailL: 3, ailR: 4, elev: 5, rud: 6, wheelN: 7, wheelL: 8, wheelR: 9, prop: 10, yokeL: 11, yokeR: 12, thr: 13, mix: 14, pilot: 15, flapH: 16, trim: 17, fairN: 18, fairL: 19, fairR: 20, blade: 21 };
export const PARTS = 22;
// surface kinds understood by the aircraft shader
export const SKIN = { cabin: 0, paint: 1, rubber: 2, metal: 3, plain: 4, fabric: 5, lens: 6, gloss: 7 };
export const EYE = [-0.25, 0.468, 0.065];
export const PANEL_Z = -0.70;
export const REG = 'N415KP';
// instrument centres and radii on the panel
export const DIAL = { asi: [-0.348, 0.137, 0.0435], ai: [-0.25, 0.137, 0.0435], alt: [-0.152, 0.137, 0.0435], tc: [-0.348, 0.039, 0.0435], dg: [-0.25, 0.039, 0.0435], vsi: [-0.152, 0.039, 0.0435], cdi: [-0.054, 0.137, 0.0435], tach: [-0.054, 0.039, 0.0435], fuel: [-0.449, 0.140, 0.030], oil: [-0.449, 0.072, 0.030], amp: [-0.449, 0.004, 0.030] };

// z, half width, top, bottom, widest height, upper and lower corner sharpness
const ST = [[-2.31, 0.30, 0.02, -0.44, -0.2, 2.2, 2.3], [-2.27, 0.385, 0.082, -0.53, -0.2, 2.4, 2.6], [-2.12, 0.445, 0.128, -0.585, -0.2, 2.6, 3], [-1.7, 0.487, 0.178, -0.635, -0.2, 2.8, 3.2], [-1.05, 0.53, 0.236, -0.69, -0.18, 3, 3.8], [-0.985, 0.534, 0.25, -0.694, -0.17, 3.05, 3.9], [-0.43, 0.547, 0.792, -0.71, -0.13, 3.5, 4.4], [-0.34, 0.549, 0.828, -0.71, -0.13, 3.7, 4.5], [-0.2, 0.55, 0.843, -0.71, -0.13, 3.9, 4.6], [0.6, 0.552, 0.846, -0.70, -0.13, 4, 4.6], [1.12, 0.54, 0.842, -0.655, -0.12, 3.7, 4.2], [1.26, 0.532, 0.812, -0.638, -0.12, 3.4, 4], [1.95, 0.452, 0.482, -0.53, -0.08, 2.9, 3.3], [2.12, 0.43, 0.440, -0.505, -0.07, 2.8, 3.1], [2.5, 0.383, 0.412, -0.435, -0.04, 2.6, 2.8], [3.3, 0.285, 0.372, -0.265, 0.03, 2.3, 2.5], [4.2, 0.18, 0.33, -0.085, 0.10, 2.1, 2.2], [5.0, 0.092, 0.292, 0.065, 0.17, 2, 2], [5.42, 0.03, 0.25, 0.145, 0.2, 2, 2]];
const line = (() => { // monotone cubic through the stations
  const n = ST.length, m = []; for (let c = 1; c < 7; c++) { const d = [], t = []; for (let i = 0; i < n - 1; i++) d.push((ST[i + 1][c] - ST[i][c]) / (ST[i + 1][0] - ST[i][0])); for (let i = 0; i < n; i++) { if (i === 0) t.push(d[0]); else if (i === n - 1) t.push(d[n - 2]); else t.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); } m[c] = t; }
  return z => { let i = 0; while (i < n - 2 && ST[i + 1][0] < z) i++; const a = ST[i], b = ST[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h)), o = []; for (let c = 1; c < 7; c++) { const t2 = t * t, t3 = t2 * t; o.push((2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * m[c][i] + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * m[c][i + 1]); } return o; };
})();
const M = 48, sg = Math.sign, ab = Math.abs, pw = Math.pow, { sin, cos, PI } = Math;
export function section(z, inset = 0) {
  const [w, t, b, y, nu, nl] = line(z), W = w - inset, T = t - inset, B = b + inset, r = [];
  for (let k = 0; k < M; k++) { const a = k / M * 2 * PI, s = sin(a), c = cos(a), n = c > 0 ? nu : nl; r.push(V(W * sg(s) * pw(ab(s), 2 / n), y + (c > 0 ? (T - y) * pw(c, 2 / n) : -(y - B) * pw(-c, 2 / n)), z)); } return r;
}
// half width of the skin at a height, for things fixed to the cabin sides
export const sideX = (z, y, inset = 0) => { const [w, t, b, ym, nu, nl] = line(z), k = y > ym ? (y - ym) / (t - inset - ym) : (ym - y) / (ym - b - inset), n = y > ym ? nu : nl; return (w - inset) * pw(Math.max(0, 1 - pw(Math.min(1, k), n)), 1 / n); };
const steps = (...a) => { const o = []; for (let i = 0; i < a.length - 2; i += 2) { const [z0, n] = [a[i], a[i + 1]], z1 = a[i + 2]; for (let k = 0; k < n; k++) o.push(z0 + (z1 - z0) * k / n); } o.push(a[a.length - 1]); return o; };

// window outlines in the side view (z, y), also used by the shader
export const WINDOWS = [
  [[-1.4, 0.268], [-0.80, 0.268], [-0.405, 0.757], [-1.0, 0.757]], [[-0.735, 0.19], [0.40, 0.17], [0.40, 0.685], [-0.345, 0.70]],
  [[0.51, 0.17], [1.17, 0.18], [1.02, 0.66], [0.51, 0.685]], [[1.31, 0.775], [1.66, 0.505], [2.5, 0.505], [2.5, 0.775]]];
export const WINR = [0.035, 0.06, 0.065, 0.05];

const foil = (x, t, cam) => { const y = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), c = cam * 4 * x * (1 - x) * (1.35 - 0.7 * x); return [y + c, c - y]; };
// chordwise slice x0..x1 of an aerofoil as a closed ring
function slice(S, x0, x1, n = 9, nose = false) {
  const X = i => x0 + (x1 - x0) * (0.5 - 0.5 * cos(PI * i / n)), up = [], lo = [], at = (x, y) => S.le.clone().addScaledVector(S.dir, x * S.c).addScaledVector(S.up, y * S.c);
  for (let i = 0; i <= n; i++) { let x = X(i), [u, l] = foil(Math.max(x, 1e-5), S.t, S.cam ?? 0.02); if (nose) { const k = Math.sqrt(Math.min(1, (x - x0) / 0.03)), m = (u + l) / 2; u = m + (u - m) * k * 0.97; l = m + (l - m) * k * 0.97; } up.push(at(x, u)); lo.push(at(x, l)); }
  return up.concat(lo.slice(x0 > 0 ? 0 : 1, x1 < 1 ? undefined : -1).reverse());
}
const circle = (x, y, z, r, n = 14, ax = 'z', s = 1) => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * PI, c = cos(a) * r, d = sin(a) * r * s; return ax === 'z' ? V(x + d, y + c, z) : ax === 'x' ? V(x, y + c, z + d) : V(x + d, y, z + c); });
// round bar along a path
function pipe(b, P, r, n = 8, cap = true) {
  const R = []; let up = V(0, 1, 0); P.forEach((p, i) => { const d = V().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(), x = V().crossVectors(d, up); if (x.lengthSq() < 1e-4) x.crossVectors(d, V(1, 0, 0)); x.normalize(); const y = V().crossVectors(x, d); up = y; const q = typeof r === 'number' ? r : r[i]; R.push(Array.from({ length: n }, (_, k) => V().copy(p).addScaledVector(x, cos(k / n * 2 * PI) * q).addScaledVector(y, sin(k / n * 2 * PI) * q))); }); return b.loft(R, cap);
}
// soft box: superellipsoid with rounding exponent e
function pillow(b, c, s, e = 4, rot = 0, n = 14, tilt = 0) {
  const R = []; for (let i = 0; i <= n; i++) { const p = -PI / 2 + PI * i / n, cp = pw(Math.max(1e-6, cos(p)), 2 / e), sp = sg(sin(p)) * pw(ab(sin(p)), 2 / e); R.push(Array.from({ length: 24 }, (_, k) => { const a = k / 24 * 2 * PI; const q = V(s[0] / 2 * cp * sg(cos(a)) * pw(ab(cos(a)), 2 / e), s[1] / 2 * sp, s[2] / 2 * cp * sg(sin(a)) * pw(ab(sin(a)), 2 / e)); q.applyAxisAngle(V(1, 0, 0), rot); if (tilt) q.applyAxisAngle(V(0, 0, 1), tilt); return q.add(V(...c)); })); } return b.loft(R, false);
}
// open smooth sheet from rows of points
function sheet(b, G, flip = false) {
  const n = G.length, m = G[0].length, N = G.map((r, i) => r.map((_, k) => { const du = V().subVectors(r[Math.min(m - 1, k + 1)], r[Math.max(0, k - 1)]), dv = V().subVectors(G[Math.min(n - 1, i + 1)][k], G[Math.max(0, i - 1)][k]); const q = V().crossVectors(du, dv).normalize(); return flip ? q.multiplyScalar(-1) : q; }));
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = G[i][k], c = G[i][k + 1], d = G[i + 1][k + 1], e = G[i + 1][k], A = N[i][k], C = N[i][k + 1], D = N[i + 1][k + 1], E = N[i + 1][k]; if (flip) b.tri(a, d, c, A, D, C).tri(a, e, d, A, E, D); else b.tri(a, c, d, A, C, D).tri(a, d, e, A, D, E); } return b;
}

const WHITE = 0xe9e9e6, UP = V(0, 1, 0);
export const HINGE = {}; // hinge origin and axis per part, filled while building

function wings(b) {
  for (const s of [-1, 1]) {
    const inc = x => (1.5 - 3 * Math.max(0, x - 0.6) / 4.9) * PI / 180, ch = x => x < 2.6 ? 1.63 : 1.63 - (x - 2.6) / 2.9 * 0.51, lz = x => x < 2.6 ? -0.48 : -0.48 + (x - 2.6) / 2.9 * 0.17, g = 1.73 * PI / 180, S = x => ({ le: V(s * x, 0.885 + Math.max(0, x - 0.3) * Math.tan(g), lz(x)), dir: V(0, -sin(inc(x)), cos(inc(x))), up: V(-s * sin(g), cos(g), sin(inc(x))), c: ch(x), t: x < 0.5 ? 0.125 : 0.12, cam: 0.02 });
    const cut = 0.71, A = [0.0, 0.62, 2.8, 5.18, 5.36]; b.color(WHITE, SKIN.paint);
    b.loft([S(0), S(0.3), S(0.62)].map(q => slice(q, 0, 1, 12)), false); b.loft([S(0.62), S(1.4), S(2.2), S(2.6), S(2.8)].map(q => slice(q, 0, cut, 12)), true); b.loft([S(2.8), S(3.6), S(4.4), S(5.18)].map(q => slice(q, 0, cut + 0.03, 12)), true);
    b.loft([S(5.18), S(5.30), { ...S(5.40), t: 0.11 }, { ...S(5.47), t: 0.085, c: 1.0, le: V(s * 5.47, 1.0, -0.24) }, { ...S(5.5), t: 0.04, c: 0.82, le: V(s * 5.5, 0.985, -0.14) }].map(q => slice(q, 0, 1, 12)), true);
    const fl = s < 0 ? PART.flapL : PART.flapR, al = s < 0 ? PART.ailL : PART.ailR; const hp = (q, x) => q.le.clone().addScaledVector(q.dir, x * q.c).addScaledVector(q.up, -0.012 * q.c);
    b.part(fl); b.loft([S(0.645), S(1.7), S(2.6), S(2.785)].map(q => slice(q, cut - 0.03, 1, 9, true)), true); HINGE[fl] = [hp(S(0.645), cut + 0.05), V().subVectors(hp(S(2.6), cut + 0.05), hp(S(0.645), cut + 0.05)).normalize().multiplyScalar(s)];
    b.part(al); b.loft([S(2.82), S(3.6), S(4.4), S(5.165)].map(q => slice(q, cut + 0.004, 1, 9, true)), true); HINGE[al] = [hp(S(2.82), cut + 0.05), V().subVectors(hp(S(5.165), cut + 0.05), hp(S(2.82), cut + 0.05)).normalize().multiplyScalar(s)]; b.part(0);
    // strut with its fairings
    const p = V(s * 0.535, -0.50, 0.10), q = V(s * 2.52, 0.905, 0.17), d = V().subVectors(q, p).normalize(), zz = V(0, 0, 1), u = V().crossVectors(zz, d).normalize(), ring = (o, c, t) => Array.from({ length: 16 }, (_, k) => { const a = k / 16 * 2 * PI, x = 0.5 - 0.5 * cos(a), y = foil(x, t, 0)[0] * (k <= 8 ? 1 : -1); return V().copy(o).addScaledVector(zz, (x - 0.4) * c).addScaledVector(u, y * c); }); b.color(WHITE, SKIN.plain); b.loft([ring(p, 0.17, 0.42), ring(p.clone().addScaledVector(d, 0.08), 0.135, 0.36), ring(q.clone().addScaledVector(d, -0.1), 0.135, 0.36), ring(q, 0.2, 0.4)], true);
    if (s < 0) { b.color(0xb9bcc0, SKIN.metal); const w = S(3.2), k = hp(w, 0.12); pipe(b, [V(k.x, k.y - 0.02, k.z), V(k.x, k.y - 0.11, k.z - 0.02), V(k.x, k.y - 0.125, k.z - 0.17)], 0.010, 7); const L = S(3.0), l = L.le.clone(); b.color(0xe8edf0, SKIN.lens); pillow(b, [l.x, l.y + 0.0, l.z + 0.055], [0.24, 0.105, 0.14], 2.6); }
    // wingtip lamps
    b.color(s < 0 ? 0xc81e1e : 0x18a850, SKIN.lens); pillow(b, [s * 5.475, 1.022, -0.06], [0.07, 0.05, 0.13], 2.2, 0, 8); b.color(0xf4f6f8, SKIN.lens); pillow(b, [s * 5.49, 1.02, 0.06], [0.05, 0.045, 0.09], 2.2, 0, 8);
    // aerials on the roof
    b.color(0xe9e9e6, SKIN.plain); const ax = s * 0.22; b.loft([[1.0, 0.19], [1.2, 0.13], [1.32, 0.06]].map(([y, c], i) => Array.from({ length: 10 }, (_, k) => { const a = k / 10 * 2 * PI; return V(ax + sin(a) * 0.009, y, 0.72 + i * 0.09 + cos(a) * c / 2); })), true);
  }
}

function tail(b) {
  const hz = 4.965; for (const s of [-1, 1]) { const Q = (x, z0, z1, t) => ({ le: V(s * x, 0.155, z0), dir: V(0, 0, 1), up: UP, c: z1 - z0, t, cam: 0 }), A = Q(0.03, 4.28, 5.43, 0.085), B = Q(1.62, 4.50, 5.34, 0.085), C = { ...Q(1.71, 4.60, 5.31, 0.055) }, f = q => (hz - q.le.z) / q.c; b.color(WHITE, SKIN.paint); b.loft([A, B, C].map(q => slice(q, 0, f(q) - 0.008, 9)), true); b.part(PART.elev); b.loft([Q(0.09, 4.28, 5.43, 0.085), B, C].map(q => slice(q, f(q) - 0.03, 1, 8, true)), true); b.part(0); }
  HINGE[PART.elev] = [V(0, 0.155, hz + 0.02), V(1, 0, 0)];
  const F = (y, z0, z1, t) => ({ le: V(0, y, z0), dir: V(0, 0, 1), up: V(1, 0, 0), c: z1 - z0, t, cam: 0 }), hr = y => 5.03 + (y - 0.12) * 0.262; const R = [F(0.20, 4.16, 5.43, 0.065), F(0.34, 4.32, 5.44, 0.08), F(0.7, 4.545, 5.505, 0.085), F(1.24, 4.885, 5.61, 0.09), F(1.33, 5.02, 5.60, 0.055)], f = q => (hr(q.le.y) - q.le.z) / q.c;
  b.color(WHITE, SKIN.paint); b.loft(R.map(q => slice(q, 0, f(q) - 0.008, 9)), true); b.part(PART.rud); b.loft([F(0.06, 4.1, 5.45, 0.05), ...R].map(q => slice(q, f(q) - 0.03, 1, 8, true)), true); b.part(0); HINGE[PART.rud] = [V(0, 0.12, 5.04), V(0, 1, 0.262).normalize()];
  b.color(WHITE, SKIN.paint); b.loft([[3.0, 0.385, 0.012], [3.6, 0.41, 0.03], [4.1, 0.46, 0.036], [4.5, 0.60, 0.03]].map(([z, y, w]) => [V(-w, 0.3, z), V(-w * 0.8, y - 0.03, z), V(0, y, z), V(w * 0.8, y - 0.03, z), V(w, 0.3, z), V(0, 0.27, z)]), true); // dorsal fin
  b.color(0xc22a22, SKIN.lens); pillow(b, [0, 1.36, 5.32], [0.06, 0.075, 0.10], 2.2, 0, 8); b.color(0xf4f6f8, SKIN.lens); pillow(b, [0, 0.21, 5.46], [0.035, 0.05, 0.06], 2.2, 0, 8);
}

function gear(b) {
  // main legs, sprung steel tubes
  for (const s of [-1, 1]) { b.color(WHITE, SKIN.plain); const P = [V(s * 0.36, -0.64, 0.42), V(s * 0.62, -0.80, 0.43), V(s * 0.95, -1.02, 0.445), V(s * 1.17, -1.19, 0.46)]; const R = P.map((p, i) => { const a = [0.05, 0.042, 0.036, 0.032][i]; return Array.from({ length: 12 }, (_, k) => { const t = k / 12 * 2 * PI; return V(p.x + s * sin(t) * a * 0.55, p.y + sin(t) * a * 0.75, p.z + cos(t) * a * 1.7); }); }); b.loft(R, true); wheel(b, s * 1.27, -1.21, 0.46, 0.21, 0.155, s < 0 ? PART.wheelL : PART.wheelR, s); }
  b.color(0xc9ccd0, SKIN.metal); pipe(b, [V(0, -0.58, -1.52), V(0, -1.02, -1.36)], 0.032, 10); b.color(WHITE, SKIN.plain); pipe(b, [V(0, -0.55, -1.53), V(0, -0.84, -1.425)], 0.044, 10); wheel(b, 0, -1.295, -1.27, 0.19, 0.14, PART.wheelN, 0);
}
function wheel(b, x, y, z, r, w, part, side) {
  b.part(part); b.color(0x1c1c1e, SKIN.rubber); const pr = [[-0.5, 0.72], [-0.5, 0.9], [-0.36, 0.985], [0, 1], [0.36, 0.985], [0.5, 0.9], [0.5, 0.72]]; b.loft(pr.map(([u, k]) => circle(x + u * w, y, z, r * k, 22, 'x')), true); b.color(0xc4c7cb, SKIN.metal); for (const q of [-1, 1]) b.loft([circle(x + q * w * 0.51, y, z, r * 0.42, 14, 'x'), circle(x + q * w * 0.40, y, z, r * 0.70, 14, 'x')], false);
  // speed fairing: does not turn, only rides up and down with the wheel
  b.part(part + 11); b.color(WHITE, SKIN.paint); const F = [[-1.55, 0.02, 0.02, 0.05], [-1.42, 0.42, 0.42, 0.02], [-1.1, 0.72, 0.78, 0], [-0.55, 0.93, 0.92, 0], [0, 0.98, 0.95, 0], [0.7, 0.88, 0.86, 0.02], [1.5, 0.62, 0.62, 0.10], [2.2, 0.32, 0.34, 0.2], [2.75, 0.05, 0.05, 0.28]]; const W = w * 0.92, H = r * 1.0, cut = y - r * 0.42;
  b.loft(F.map(([u, a, h, up]) => Array.from({ length: 20 }, (_, k) => { const t = k / 20 * 2 * PI, X = sin(t), Y = cos(t); return V(x + sg(X) * pw(ab(X), 0.8) * W * a, Math.max(cut, y + r * (0.18 + up) + sg(Y) * pw(ab(Y), 0.85) * H * h), z + u * r); })), true); b.part(0);
}

function nose(b) {
  // spinner, inlets, exhaust, cowl details
  const S = [[-2.655, 0.004], [-2.645, 0.035], [-2.61, 0.075], [-2.54, 0.115], [-2.45, 0.145], [-2.345, 0.16]]; b.part(PART.prop); b.color(0xf1f1ee, SKIN.plain); b.loft(S.map(([z, r]) => circle(0, -0.08, z, r, 24)), true); b.part(0);
  b.color(0x101113, SKIN.rubber); for (const s of [-1, 1]) { const E = (r0, z) => Array.from({ length: 18 }, (_, k) => { const a = k / 18 * 2 * PI; return V(s * 0.262 + sin(a) * 0.088 * r0, -0.075 + cos(a) * 0.062 * r0, z); }); const o = E(1, -2.318), c = V(s * 0.262, -0.075, -2.312); for (let k = 0; k < 18; k++) b.tri(c, o[k], o[(k + 1) % 18]); } { const o = Array.from({ length: 16 }, (_, k) => { const a = k / 16 * 2 * PI; return V(sin(a) * 0.10, -0.345 + cos(a) * 0.045, -2.318); }); for (let k = 0; k < 16; k++) b.tri(V(0, -0.345, -2.312), o[k], o[(k + 1) % 16]); }
  b.color(0x6b6058, SKIN.metal); pipe(b, [V(0.16, -0.55, -1.42), V(0.16, -0.70, -1.33), V(0.16, -0.755, -1.2)], 0.028, 10);
  b.color(0xd6d8da, SKIN.metal); for (const s of [-1, 1]) { b.box(s * 0.556, 0.045, 0.315, 0.012, 0.03, 0.12); b.beam(V(s * 0.40, -0.70, 0.62), V(s * 0.62, -0.80, 0.60), 0.012, 0.03); }
  // propeller blades, used while it turns slowly enough to be seen
  b.part(PART.blade); b.color(0x26272a, SKIN.gloss); for (const s of [-1, 1]) { const Q = [[0.10, 0.10, 0.052, 0.95], [0.25, 0.135, 0.028, 0.72], [0.5, 0.15, 0.017, 0.50], [0.75, 0.128, 0.011, 0.36], [0.9, 0.10, 0.008, 0.30], [0.955, 0.06, 0.005, 0.28]].map(([r, c, t, a]) => Array.from({ length: 14 }, (_, k) => { const p = k / 14 * 2 * PI, u = cos(p) * c / 2, v = sin(p) * t / 2; return V((u * cos(a) + v * sin(a)) * s, -0.08 + r * s, -2.40 + (u * sin(a) - v * cos(a))); })); b.loft(Q, true); } b.part(0);
}

function person(b, x, z) {
  b.part(PART.pilot); b.color(0x2f3f55, SKIN.fabric); pillow(b, [x, 0.03, z + 0.16], [0.44, 0.56, 0.26], 2.7, 0.16); for (const s of [-1, 1]) { pipe(b, [V(x + s * 0.21, 0.20, z + 0.14), V(x + s * 0.25, -0.02, z - 0.02), V(x + s * 0.13, -0.05, z - 0.30)], [0.062, 0.052, 0.04], 10); b.color(0xb98a6c, SKIN.fabric); pillow(b, [x + s * 0.12, -0.05, z - 0.36], [0.075, 0.09, 0.10], 2.4, 0, 8); b.color(0x3a3a3e, SKIN.fabric); pipe(b, [V(x + s * 0.10, -0.24, z + 0.12), V(x + s * 0.12, -0.17, z - 0.28), V(x + s * 0.12, -0.46, z - 0.52)], [0.085, 0.075, 0.055], 10); b.color(0x2f3f55, SKIN.fabric); }
  b.color(0xb98a6c, SKIN.fabric); pipe(b, [V(x, 0.26, z + 0.14), V(x, 0.38, z + 0.10)], 0.055, 10); pillow(b, [x, 0.455, z + 0.08], [0.165, 0.235, 0.20], 2.3); b.color(0x2a211c, SKIN.fabric); pillow(b, [x, 0.50, z + 0.105], [0.18, 0.18, 0.19], 2.2); b.color(0x202124, SKIN.plain); for (const s of [-1, 1]) pillow(b, [x + s * 0.092, 0.455, z + 0.09], [0.045, 0.095, 0.075], 2.4, 0, 8); pipe(b, [V(x - 0.095, 0.50, z + 0.09), V(x - 0.07, 0.59, z + 0.09), V(x, 0.625, z + 0.09), V(x + 0.07, 0.59, z + 0.09), V(x + 0.095, 0.50, z + 0.09)], 0.009, 6); b.part(0);
}

function cabin(b) {
  const T = 0.032, F = 1; // inner skin follows the outer one
  const Z = steps(-0.985, 14, -0.42, 4, -0.2, 14, 1.12, 10, 1.95, 3, 2.2), GREY = 0xb9b5ab, DARK = 0x3a3a3b;
  b.color(GREY, SKIN.cabin, F); const R = Z.map(z => section(z, T)), n = R.length; for (let i = 0; i < n - 1; i++) for (let k = 0; k < M; k++) { const j = (k + 1) % M, y = (R[i][k].y + R[i + 1][j].y) / 2; b.color(y > 0.70 ? 0xcfccc3 : y > 0.13 ? 0xbdb9af : y > -0.30 ? 0x8f8b83 : 0x47464a, SKIN.cabin, F); const N = (a, q) => { const p = R[a][q], l = R[a][(q + M - 1) % M], r = R[a][(q + 1) % M], u = R[Math.max(0, a - 1)][q], v = R[Math.min(n - 1, a + 1)][q]; const o = V().crossVectors(V().subVectors(r, l), V().subVectors(v, u)).normalize(); return o.dot(V(p.x, p.y - 0.05, 0)) > 0 ? o.multiplyScalar(-1) : o; }; const A = R[i][k], B = R[i][j], C = R[i + 1][j], D = R[i + 1][k]; b.tri(A, B, C, N(i, k), N(i, j), N(i + 1, j)); b.tri(A, C, D, N(i, k), N(i + 1, j), N(i + 1, k)); }
  const back = R[n - 1]; b.color(0x9d998f, SKIN.cabin); for (let k = 0; k < M; k++) b.tri(V(0, 0, 2.2), back[(k + 1) % M], back[k], V(0, 0, -1), V(0, 0, -1), V(0, 0, -1));
  b.color(0x34343a, SKIN.cabin); b.box(0, -0.60, 0.05, 0.98, 0.03, 2.0); b.color(0x2c2c2e, SKIN.cabin); b.box(0, -0.62, -0.965, 1.0, 0.84, 0.02);
  // window reveals between the two skins
  for (const w of [0, 1, 2]) { const o = outline(WINDOWS[w], WINR[w]), P = o.filter(([z, y]) => w || (z > -0.86)); b.color(w ? 0x8d897f : 0x9a968c, SKIN.cabin); for (const s of [-1, 1]) for (let i = 0; i < P.length - (w ? 0 : 1); i++) { const [z0, y0] = P[i], [z1, y1] = P[(i + 1) % P.length]; if (!w && Math.hypot(z1 - z0, y1 - y0) > 0.6) continue; const a = V(s * sideX(z0, y0), y0, z0), c = V(s * sideX(z1, y1), y1, z1), d = V(s * sideX(z1, y1, T), y1, z1), e = V(s * sideX(z0, y0, T), y0, z0); b.quad(a, c, d, e); b.quad(e, d, c, a); } }
  // glareshield
  b.color(0x4a4a4c, SKIN.cabin); const prof = [[-1.0, 0.214], [-0.95, 0.238], [-0.88, 0.250], [-0.76, 0.257], [-0.67, 0.256], [-0.625, 0.251], [-0.608, 0.243], [-0.606, 0.234], [-0.614, 0.226], [-0.64, 0.222], [-0.70, 0.221]], xs = Array.from({ length: 33 }, (_, i) => -0.53 + 1.06 * i / 32), bend = x => pw(ab(x) / 0.53, 3.2); sheet(b, prof.map(([z, y], i) => { const W = Math.min(1, (sideX(z, y - 0.042, T) + 0.004) / 0.53); return xs.map(x => V(x * W, y - 0.042 * bend(x), z - (i > 3 && i < 10 ? 0.055 * bend(x) : 0))); }), true);
  // instrument board and the lower switch strip
  b.color(0x74767a, SKIN.cabin); { const e = Array.from({ length: 25 }, (_, i) => { const x = -0.52 + 1.04 * i / 24; return [V(x, -0.235, PANEL_Z), V(x, 0.236 - 0.042 * bend(x), PANEL_Z)]; }); for (let i = 0; i < 24; i++) b.quad(e[i][0], e[i + 1][0], e[i + 1][1], e[i][1]); } b.color(0x66686c, SKIN.cabin); b.quad(V(-0.52, -0.235, PANEL_Z), V(-0.52, -0.262, PANEL_Z - 0.02), V(0.52, -0.262, PANEL_Z - 0.02), V(0.52, -0.235, PANEL_Z)); b.quad(V(-0.52, -0.262, PANEL_Z - 0.02), V(-0.52, -0.262, -0.96), V(0.52, -0.262, -0.96), V(0.52, -0.262, PANEL_Z - 0.02));
  b.color(0x6a6c70, SKIN.cabin); b.hexa([V(-0.085, -0.58, -0.50), V(0.135, -0.58, -0.50), V(0.135, -0.58, -0.78), V(-0.085, -0.58, -0.78)], [V(-0.085, -0.236, -0.672), V(0.135, -0.236, -0.672), V(0.135, -0.236, -0.78), V(-0.085, -0.236, -0.78)]);
  // instrument bezels and the frame of the moving map
  b.color(0x111214, SKIN.gloss); for (const [x, y, r] of Object.values(DIAL)) b.loft([[1.115, 0], [1.10, 0.0045], [1.03, 0.0065], [0.985, 0.0045], [0.98, 0.001]].map(([k, h]) => circle(x, y, PANEL_Z + h, r * k, 36)), false);
  { const q = (x0, y0, x1, y1, h) => [V(x0, y0, h), V(x1, y0, h), V(x1, y1, h), V(x0, y1, h)], A = [q(0.012, 0.044, 0.192, 0.176, PANEL_Z), q(0.013, 0.045, 0.191, 0.175, PANEL_Z + 0.007), q(0.020, 0.054, 0.184, 0.166, PANEL_Z + 0.007), q(0.020, 0.054, 0.184, 0.166, PANEL_Z)]; for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(A[k][i], A[k][j], A[k + 1][j], A[k + 1][i]); } }
  b.color(0x0d0e0f, SKIN.gloss); for (const x of [0.027, 0.177]) b.loft([[0.0105, 0], [0.0095, 0.014], [0.006, 0.015]].map(([r, h]) => circle(x, 0.040, PANEL_Z + h, r, 16)), true); for (let i = 0; i < 4; i++) for (const x of [0.0272, 0.1768]) b.loft([[0.0085, 0], [0.0078, 0.011], [0.005, 0.012]].map(([r, h]) => circle(x, 0.0125 - i * 0.0451, PANEL_Z + h, r, 14)), true);
  // seats
  for (const x of [-0.25, 0.25]) { b.color(0x55524e, SKIN.fabric); pillow(b, [x, -0.30, 0.10], [0.44, 0.13, 0.48], 4.5, 0.05); pillow(b, [x, 0.02, 0.385], [0.42, 0.60, 0.12], 4.2, 0.17); pillow(b, [x, 0.405, 0.47], [0.25, 0.15, 0.09], 3.4, 0.14); b.color(0x2a2a2c, SKIN.plain); b.box(x, -0.57, 0.12, 0.34, 0.2, 0.36); }
  b.color(0x55524e, SKIN.fabric); pillow(b, [0, -0.29, 0.98], [0.94, 0.14, 0.46], 5, 0.05); pillow(b, [0, 0.03, 1.27], [0.92, 0.58, 0.12], 5, 0.2);
  // doors: armrest, latch, pocket
  for (const s of [-1, 1]) { const X = s * 0.497; b.color(0x6f6b64, SKIN.fabric); pillow(b, [X - s * 0.018, -0.015, 0.10], [0.055, 0.075, 0.5], 4, 0, 10); b.color(0x4b4945, SKIN.cabin); pillow(b, [X - s * 0.002, -0.23, 0.05], [0.04, 0.2, 0.62], 6, 0, 10); b.color(0xb8babd, SKIN.metal); pipe(b, [V(X - s * 0.035, 0.075, 0.27), V(X - s * 0.04, 0.078, 0.17)], 0.010, 8); }
  // sun visors, compass housing, rear-view of the roof console
  b.color(0x5d5a55, SKIN.fabric); for (const s of [-1, 1]) pillow(b, [s * 0.255, 0.775, -0.305], [0.36, 0.014, 0.15], 5, 0.16, 8); b.color(0x17181a, SKIN.plain); pillow(b, [0, 0.655, -0.515], [0.082, 0.068, 0.062], 5, 0, 10); b.box(0, 0.685, -0.50, 0.014, 0.085, 0.014);
  // rudder pedals
  for (const x of [-0.25, 0.25]) for (const s of [-1, 1]) { b.color(0x55585c, SKIN.metal); pillow(b, [x + s * 0.085, -0.43, -0.86], [0.09, 0.15, 0.022], 5, 0.45, 8); }
  // yokes
  for (const [x, p] of [[-0.25, PART.yokeL], [0.25, PART.yokeR]]) { b.part(p); b.color(0x3b3e42, SKIN.plain); pipe(b, [V(x, -0.125, -0.80), V(x, -0.125, -0.475)], 0.013, 10); b.color(0x1a1b1d, SKIN.plain); pillow(b, [x, -0.125, -0.462], [0.105, 0.072, 0.036], 4.5, 0, 10); const H = s => [V(x + s * 0.03, -0.128, -0.458), V(x + s * 0.085, -0.135, -0.455), V(x + s * 0.122, -0.120, -0.452), V(x + s * 0.137, -0.082, -0.449), V(x + s * 0.137, -0.035, -0.446), V(x + s * 0.128, 0.002, -0.445)]; for (const s of [-1, 1]) pipe(b, H(s), [0.015, 0.0155, 0.017, 0.0185, 0.0185, 0.014], 10); b.color(0x9c1f1b, SKIN.plain); pillow(b, [x - 0.128, 0.004, -0.432], [0.014, 0.014, 0.012], 3, 0, 6); }
  // throttle, mixture, flap lever, trim wheel
  b.part(PART.thr); b.color(0x7d8084, SKIN.metal); pipe(b, [V(-0.01, -0.19, -0.78), V(-0.01, -0.19, -0.592)], 0.0055, 8); b.color(0x131415, SKIN.plain); b.loft([[-0.592, 0.012], [-0.586, 0.021], [-0.572, 0.0235], [-0.560, 0.021], [-0.556, 0.012]].map(([z, r]) => circle(-0.01, -0.19, z, r, 18)), true);
  b.part(PART.mix); b.color(0x7d8084, SKIN.metal); pipe(b, [V(0.062, -0.19, -0.78), V(0.062, -0.19, -0.605)], 0.0055, 8); b.color(0xb01d1a, SKIN.plain); b.loft([[-0.605, 0.012], [-0.600, 0.021], [-0.586, 0.0225], [-0.578, 0.02]].map(([z, r]) => circle(0.062, -0.19, z, r, 12).map((q, k) => { const c = V(0.062, -0.19, z); return q.sub(c).multiplyScalar(k & 1 ? 1 : 0.86).add(c); })), true);
  b.part(PART.flapH); b.color(0xc9c9c4, SKIN.plain); pillow(b, [0.155, -0.165, -0.655], [0.030, 0.012, 0.075], 4, 0, 8); b.part(PART.trim); b.color(0x1b1c1e, SKIN.plain); b.loft([[-0.012, 0.86], [-0.012, 1], [0.012, 1], [0.012, 0.86]].map(([u, k]) => circle(0.025 + u, -0.34, -0.60, 0.062 * k, 24, 'x').map((q, i) => i & 1 ? q : q.sub(V(0.025 + u, -0.34, -0.60)).multiplyScalar(0.97).add(V(0.025 + u, -0.34, -0.60)))), true); b.part(0); HINGE[PART.trim] = [V(0.025, -0.34, -0.60), V(1, 0, 0)];
}
// rounded polygon as a point list
export function outline(P, r, n = 5) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[(i + P.length - 1) % P.length], p = P[i], c = P[(i + 1) % P.length], u = [a[0] - p[0], a[1] - p[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), A = Math.acos((u[0] * v[0] + u[1] * v[1]) / lu / lv), t = Math.min(r / Math.tan(A / 2), lu * 0.45, lv * 0.45); for (let k = 0; k <= n; k++) { const q = k / n, x = (1 - q) ** 2, y = 2 * q * (1 - q), z = q * q; o.push([(p[0] + u[0] / lu * t) * x + p[0] * y + (p[0] + v[0] / lv * t) * z, (p[1] + u[1] / lu * t) * x + p[1] * y + (p[1] + v[1] / lv * t) * z]); } } return o; }

export function buildPlane() {
  const out = new Builder(), inn = new Builder(), glass = new Builder(), Z = steps(-2.31, 1, -2.27, 5, -2.12, 6, -1.05, 2, -0.985, 14, -0.43, 5, -0.2, 14, 1.12, 5, 1.26, 9, 1.95, 4, 2.5, 12, 5.42);
  const R = Z.map(z => section(z)); out.color(WHITE, SKIN.paint, 1); out.loft(R, true); wings(out); tail(out); gear(out); nose(out); cabin(inn); person(inn, -0.25, -0.02);
  glass.color(0xffffff, 0); glass.loft(R.filter((_, i) => Z[i] > -1.06 && Z[i] < 2.3).map(r => r.map(p => V(p.x * 0.994, p.y - 0.004, p.z))), false); return { out, inn, glass };
}
export { circle, pipe, pillow, sheet };
