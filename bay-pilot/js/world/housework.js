// Models of the houses near the eye, made in the data worker from the same plan that dresses their
// boxes (plan.js, WALLS_GLSL in city.js): walls with openings, garages and porches set back, bay windows,
// balconies, cornices, awnings, pitched roofs with eaves, parapets and what stands on roofs.
import { LAY, SETS, RIM, mix32, pitch, lift, fit } from './plan.js';

// P: x y z (1/200 m; k times that where a long wall reaches far out of the square) and number | N: normal and kind | Q: u v (1/2048 of a square) | M: square, paint, height above the street (1/2 m), shade
export const KIND = { wall: 0, turned: 1, roof: 2, slope: 3, brown: 4 };   // turned: its picture shows it at an angle already
const WHITE = 20, CREAM = 1, DARK = 24, WOOD = 18, GREY = 29, BRICK = 14, STONE = 26, T = 4, BOARDS = 3;
// openings of the eight ground floors, metres from the left and from the street, and how deep they are; from tools/bake/facade.py
const DOORS = [[[.6, 3.5, 0, 2.25, .2], [5, 6.5, .6, 2.85, 1]], [[3.9, 6.9, 0, 2.3, .25], [.8, 2.3, 0, 2.5, 1.5]], [[.4, 4.6, .45, 2.5, .12], [5.2, 6.3, 0, 2.4, .25]], [[.6, 3.3, 0, 2.25, .2], [5, 6.5, .6, 2.85, 1]],
  [[.5, 3, 0, 2.25, .2], [3.4, 5.9, 0, 2.25, .2], [6.3, 7.25, 0, 2.3, .3]], [[.6, 3.5, 0, 2.25, .2], [5, 6.5, .6, 2.85, 1]], [[3.9, 6.9, 0, 2.3, .25], [.8, 2.3, 0, 2.5, 1.5]], [[.6, 2.9, 0, 2.1, .16], [5.4, 6.7, .9, 2.95, .9]]];
// bay windows of the upper floors: from, to, slanted side, depth
const BAYS = { 5: [[.55, 4.45, .85, .85]], 6: [[.35, 3, .6, .7], [4.6, 7.25, .6, .7]], 7: [[.9, 4.7, 0, .55]], 10: [[.2, 2.9, .65, .75], [6.3, 9, .65, .75]] };
const AWNINGS = [[0, 1], [0, 1, 2], [1, 2], [0]];

// four plain arrays, one number type each, grown as needed
class Mesh {
  constructor(ox, oy, oz, k = 1) { this.f = 200 / k; this.ox = ox; this.oy = oy; this.oz = oz; this.cap = 0; this.n = 0; this.lo = 1e9; this.hi = -1e9; this.room(24000); }
  room(cap) { const g = (T, k, old) => { const a = new T(cap * k); if (old) a.set(old); return a; }; this.cap = cap; this.P = g(Int16Array, 4, this.P); this.N = g(Int8Array, 4, this.N); this.Q = g(Uint16Array, 2, this.Q); this.M = g(Uint8Array, 4, this.M); }
  // p: four corners x y z counter-clockwise from outside; t: their u v
  quad(p, nx, ny, nz, k, t, paint, vb, id, kind = 0, shade = 255, mid = null) {   // mid: middle of the roof
    if (this.n + 4 > this.cap) this.room(this.cap * 2); const { P, N, Q, M } = this;
    const m = 127 / (Math.hypot(nx, ny, nz) || 1), a = Math.round(nx * m), b = Math.round(ny * m), c = Math.round(nz * m); let lu = 1e9, lv = 1e9; for (let i = 0; i < 8; i += 2) { lu = Math.min(lu, t[i]); lv = Math.min(lv, t[i + 1]); } const su = lu < 0 ? -Math.floor(lu) : 0, sv = lv < 0 ? -Math.floor(lv) : 0;
    for (let i = 0; i < 4; i++) {
      const o = this.n++ * 4, y = p[i * 3 + 1]; if (y < this.lo) this.lo = y; if (y > this.hi) this.hi = y; P[o] = lim((p[i * 3] - this.ox) * this.f); P[o + 1] = lim((y - this.oy) * this.f); P[o + 2] = lim((p[i * 3 + 2] - this.oz) * this.f); P[o + 3] = id; N[o] = a; N[o + 1] = b; N[o + 2] = c; N[o + 3] = kind;
      Q[o >> 1] = Math.min(65535, Math.round((t[i * 2] + su) * 2048)); Q[(o >> 1) + 1] = Math.min(65535, Math.round((t[i * 2 + 1] + sv) * 2048)); M[o] = k; M[o + 1] = paint; M[o + 2] = mid ? Math.max(0, Math.min(255, Math.round((mid[0] - p[i * 3]) * 2) + 128)) : Math.max(0, Math.min(255, (vb + y - p[1]) * 2)); M[o + 3] = mid ? Math.max(0, Math.min(255, Math.round((mid[1] - p[i * 3 + 2]) * 2) + 128)) : shade;
    }
  }
}
const lim = v => Math.max(-32768, Math.min(32767, Math.round(v))), rnd = x => (mix32(x >>> 0) & 65535) / 65535;

// a wall: starts at (x, z), runs along (tx, tz), looks towards (nx, nz), y: its foot, street: height of the street above the foot, W: width, mir: drawn mirrored
class Wall {
  constructor(m, x, y, z, tx, tz, nx, nz, W, id, paint, up = 0) { Object.assign(this, { m, x, y, z, tx, tz, nx, nz, W, id, paint, up, mir: false }); }
  at(u, v, out) { if (this.mir) u = this.W - u; return [this.x + this.tx * u + this.nx * out, this.y + v, this.z + this.tz * u + this.nz * out]; }
  put(a, b, c, d, n, k, t, paint, vb, kind, shade) { // corners in order for an unmirrored wall
    if (this.mir) { [a, b, c, d] = [b, a, d, c]; t = [t[2], t[3], t[0], t[1], t[6], t[7], t[4], t[5]]; } this.m.quad([...a, ...b, ...c, ...d], n[0], n[1], n[2], k, t, paint, vb, this.id, kind, shade);
  }
  dir(along, up, out) { const s = this.mir ? -along : along; return [this.tx * s + this.nx * out, up, this.tz * s + this.nz * out]; }
  // piece of the wall itself; s: skin
  sheet(s, u0, u1, v0, v1, out = 0, shade = 255) { if (u1 - u0 < .02 || v1 - v0 < .02) return; const t = [s.u(u0), s.v(v0), s.u(u1), s.v(v0), s.u(u1), s.v(v1), s.u(u0), s.v(v1)]; this.put(this.at(u0, v0, out), this.at(u1, v0, out), this.at(u1, v1, out), this.at(u0, v1, out), [this.nx, 0, this.nz], s.k, t, s.paint ?? this.paint, v0 - this.up, s.kind || 0, shade); }
  // the same with openings: strips between their edges
  holed(s, u0, u1, v0, v1, H) {
    H = H.filter(h => h[0] < u1 && h[1] > u0 && h[2] < v1 && h[3] > v0); if (!H.length) return this.sheet(s, u0, u1, v0, v1); const vs = [...new Set([v0, v1, ...H.flatMap(h => [h[2], h[3]])])].filter(v => v >= v0 && v <= v1).sort((a, b) => a - b);
    for (let j = 0; j < vs.length - 1; j++) { const c = (vs[j] + vs[j + 1]) / 2, B = H.filter(h => h[2] < c && h[3] > c).sort((a, b) => a[0] - b[0]); let u = u0; for (const h of B) { if (h[0] > u) this.sheet(s, u, h[0], vs[j], vs[j + 1]); u = Math.max(u, h[1]); } if (u < u1) this.sheet(s, u, u1, vs[j], vs[j + 1]); }
  }
  side(u, out0, out1, v0, v1, right, k, paint, kind = 0, shade = 255) { const w = Math.abs(out1 - out0), q = LAYSIZE(k), t = [0, v0 / q, w / q, v0 / q, w / q, v1 / q, 0, v1 / q], n = this.dir(right ? 1 : -1, 0, 0), a = right ? Math.max(out0, out1) : Math.min(out0, out1), b = right ? Math.min(out0, out1) : Math.max(out0, out1); this.put2(this.at(u, v0, a), this.at(u, v0, b), this.at(u, v1, b), this.at(u, v1, a), n, k, t, paint, v0 - this.up, kind, shade); }
  put2(a, b, c, d, n, k, t, paint, vb, kind, shade) { if (this.mir) this.m.quad([...b, ...a, ...d, ...c], n[0], n[1], n[2], k, t, paint, vb, this.id, kind, shade); else this.m.quad([...a, ...b, ...c, ...d], n[0], n[1], n[2], k, t, paint, vb, this.id, kind, shade); }
  flat(u0, u1, o0, o1, v, up, k, paint, kind = 0, shade = 255) { const q = LAYSIZE(k), t = [u0 / q, o0 / q, u1 / q, o0 / q, u1 / q, o1 / q, u0 / q, o1 / q], P = up ? [this.at(u0, v, o1), this.at(u1, v, o1), this.at(u1, v, o0), this.at(u0, v, o0)] : [this.at(u0, v, o0), this.at(u1, v, o0), this.at(u1, v, o1), this.at(u0, v, o1)]; this.put(...P, [0, up ? 1 : -1, 0], k, t, paint, v - this.up, kind, shade); }
  // a box that stands out from the wall; ends: with its two sides, under: with its underside
  ledge(u0, u1, v0, v1, o0, o1, k, paint, { ends = true, under = true, top = true, kind = 0 } = {}) { const q = LAYSIZE(k), s = { k, u: u => u / q, v: v => v / q, paint, kind }; this.sheet(s, u0, u1, v0, v1, o1); if (ends) { this.side(u0, o0, o1, v0, v1, false, k, paint, kind); this.side(u1, o0, o1, v0, v1, true, k, paint, kind); } if (top) this.flat(u0, u1, o0, o1, v1, true, k, paint, kind); if (under) this.flat(u0, u1, o0, o1, v0, false, k, paint, kind, 150); }
  // set back opening h = [u0,u1,v0,v1,depth] showing skin s
  recess(s, h, paint, floor) { const [a, b, c, d, z] = h; this.sheet(s, a, b, c, d, -z); this.side(a, -z, 0, c, d, true, T, paint, 0, 190); this.side(b, -z, 0, c, d, false, T, paint, 0, 190); this.flat(a, b, -z, 0, d, false, T, paint, 0, 150); if (floor) this.flat(a, b, -z, 0, c, true, 36, GREY); }
  // bay window over v0..v1: slanted sides where cut > 0
  bay(s, a, b, cut, dep, v0, v1, bottom) {
    const A = [this.at(a, v0, 0), this.at(a + cut, v0, dep), this.at(b - cut, v0, dep), this.at(b, v0, 0)], up = p => [p[0], p[1] + v1 - v0, p[2]]; const t = (x, y) => [s.u(x), s.v(v0), s.u(y), s.v(v0), s.u(y), s.v(v1), s.u(x), s.v(v1)];
    this.sheet(s, a + cut, b - cut, v0, v1, dep); const vb = v0 - this.up;
    if (cut) { this.put(A[0], A[1], up(A[1]), up(A[0]), this.dir(-dep, 0, cut), s.k, t(a, a + cut), this.paint, vb, KIND.turned); this.put(A[2], A[3], up(A[3]), up(A[2]), this.dir(dep, 0, cut), s.k, t(b - cut, b), this.paint, vb, KIND.turned); }
    else { this.side(a, 0, dep, v0, v1, false, T, this.paint); this.side(b, 0, dep, v0, v1, true, T, this.paint); }
    if (bottom) this.put(A[0], A[3], A[2], A[1], [0, -1, 0], T, [0, 0, .3, 0, .3, .1, 0, .1], this.paint, vb, 0, 140); this.put(up(A[1]), up(A[2]), up(A[3]), up(A[0]), [0, 1, 0], T, [0, 0, .3, 0, .3, .1, 0, .1], WHITE, v1 - this.up);
  }
}
const LAYSIZE = k => k === BOARDS ? 4.06 : k === 16 ? 9 : k === 34 ? 3.2 : k === 33 ? 2.7 : k === 35 ? 2.6 : k === 31 ? 3 : k === 32 ? 5 : k >= 36 ? 4 : 6;
const lay = (k, x, v, W, H, ox = 0, oy = 0) => { const f = fit(k, W, H, ox, oy); return { k, n: f.n, m: f.m, bw: W / f.n, bh: H / f.m, u: u => f.ou + (u - x) * f.su, v: q => f.ov + (q - v) * f.sv }; };
const plain = k => { const q = LAYSIZE(k); return k === 34 ? { k, u: u => u / q, v: v => v / q, paint: 255, kind: KIND.brown } : { k, u: u => u / q, v: v => v / q }; };
// windows bay by bay, some of them left out; the same choice as holes() in the shader
function windows(w, k, b, u0, v0, W, H, h, share) {
  const ox = h & 7, oy = h >>> 3 & 7, s = lay(k, u0, v0, W, H, ox, oy), e = plain(b); for (let j = 0; j < s.m; j++) { let from = 0, was = null; const run = to => { if (was !== null && to > from) w.sheet(was ? e : s, u0 + from * s.bw, u0 + to * s.bw, v0 + j * s.bh, v0 + (j + 1) * s.bh); };
    for (let i = 0; i < s.n; i++) { const off = rnd(h + (i + ox + 64) * 37 + (j + oy + 64) * 911) < share; if (off !== was) { run(i); from = i; was = off; } } run(s.n); }
}
function shopSkin(row, u0, v0, W, gh, h) { const c = row & 1 ? 4 : 3, n = Math.max(1, Math.floor(W * c / 16 + .5)), a = (h & 3) / c, su = n / W / c, sv = .25 / gh; return { k: 13, n, c, w: W / n, first: h & 3, u: u => a + (u - u0) * su, v: v => row * .25 + (v - v0) * sv }; }
function shops(w, row, W, v0, gh, h, cut) {
  const s = shopSkin(row, 0, v0, W, gh, h), y = v => v0 + v * gh / 4; if (cut) w.sheet(s, 0, W, v0, v0 + gh); // the awnings of the picture stand out
  for (let i = 0; i < s.n; i++) if (AWNINGS[row].includes((i + s.first) % s.c)) { const a = i * s.w + .2, b = (i + 1) * s.w - .2, t = (p, q) => [s.u(a), s.v(p), s.u(b), s.v(p), s.u(b), s.v(q), s.u(a), s.v(q)], o = 1.15; w.put(w.at(a, y(2.45), o), w.at(b, y(2.45), o), w.at(b, y(3.1), .02), w.at(a, y(3.1), .02), w.dir(0, 1.1, .65), 13, t(y(2.45), y(3.1)), 0, 3, KIND.turned); w.sheet(s, a, b, y(2.22), y(2.45), o); w.put(w.at(a, y(2.4), o), w.at(a, y(3.1), .02), w.at(b, y(3.1), .02), w.at(b, y(2.4), o), w.dir(0, -1.1, -.65), T, [0, 0, .1, 0, .1, .1, 0, .1], GREY, 3, 0, 120); }
  w.ledge(0, W, v0 + gh - .16, v0 + gh, 0, .16, T, STONE, { ends: true });
}
// garage, door and porch: n times along the wall
function streetFloor(w, g, W, h, v0, gh, add) {
  const n = Math.max(1, Math.floor(W / 7.6 + .5)), cw = W / n, q = cw / 7.6;
  for (let i = 0; i < n; i++) {
    const x = i * cw, s = { k: 9, u: u => ((g & 1) + Math.min((u - x) / cw, .999)) * .5, v: v => ((g >> 1) + Math.min((v - v0) / 3, .996)) * .25 }, H = DOORS[g].map(d => [x + d[0] * q, x + d[1] * q, v0 + d[2], v0 + d[3], d[4]]); if (add) continue;
    w.holed(s, x, x + cw, v0, v0 + gh, H); for (const d of H) { w.recess(s, d, w.paint, d[4] > .5); if (d[2] > v0 + .1) { const k = Math.round((d[2] - v0) / .2); for (let j = 0; j < k; j++) w.ledge(d[0], d[1], v0 + j * .2, v0 + (j + 1) * .2, 0, (k - j) * .28, T, GREY, { under: false }); } }
    if (g === 2) { const a = x + .3 * q, b = x + 6.5 * q; w.put(w.at(a, v0 + 2.2, 1), w.at(b, v0 + 2.2, 1), w.at(b, v0 + 2.85, .02), w.at(a, v0 + 2.85, .02), w.dir(0, 1, .65), 9, [s.u(a), s.v(v0 + 2.2), s.u(b), s.v(v0 + 2.2), s.u(b), s.v(v0 + 2.85), s.u(a), s.v(v0 + 2.85)], 0, 2, KIND.turned); }
  }
}
// upper floors with what stands out of them
function upper(w, A, W, v0, v1, ox, oy, add, trim) {
  const s = lay(A, 0, v0, W, v1 - v0, ox, oy), B = [], q = s.bw / LAY[A][2], f = s.bh / LAY[A][3]; if (v1 - v0 < 2.2) return;
  for (const b of BAYS[A] || []) for (let i = 0; i < s.n; i++) B.push([i * s.bw + b[0] * q, i * s.bw + b[1] * q, b[2] * q, b[3]]);
  if (!add) w.holed(s, 0, W, v0, v1, B.map(b => [b[0], b[1], v0, v1])); for (const b of B) w.bay(s, b[0], b[1], b[2], b[3], v0, v1, true);
  if (A === 12) for (let i = 0; i < s.n; i++) for (let j = 0; j < s.m; j++) { const a = (i * 8.4 + .25) * q, b = (i * 8.4 + 3.95) * q, y = v0 + j * s.bh; w.ledge(a, b, y - .1, y + .08, 0, 1.25, T, CREAM); w.sheet(s, a + .05, b - .05, y + .08 * f, y + 1.05 * f, 1.23); w.side(a, 0, 1.23, y + .1, y + 1, false, 20, 4); w.side(b, 0, 1.23, y + .1, y + 1, true, 20, 4); }
  if (A === 11) for (let i = 0; i < s.n; i++) { const a = (i * 9 + 3.75) * q, b = (i * 9 + 5.15) * q; for (let j = 0; j < s.m; j++) { const y = v0 + (j * 3.2 + .68) * f; w.ledge(a, b, y - .07, y, 0, 1.05, T, DARK); w.ledge(a, b, y + .92, y + .97, 1, 1.05, T, DARK); w.ledge(a, b, y + .45, y + .48, 1, 1.03, T, DARK, { ends: false }); for (const u of [a, (a + b) / 2, b]) w.ledge(u - .02, u + .02, y, y + .95, 1, 1.05, T, DARK, { top: false, under: false }); } }
}
// the edge of a flat roof towards the street
function cornice(w, st, A, W, top, rim, trim, h) {
  const H = top + rim, p = trim;
  if (st === 1 && A === 5) { w.ledge(-.05, W + .05, H - .42, H, 0, .5, T, p); w.ledge(0, W, H - .78, H - .42, 0, .2, T, p, { top: false }); const n = Math.max(3, Math.round(W / 1.3)); for (let i = 0; i < n; i++) { const u = (i + .5) * W / n; w.ledge(u - .07, u + .07, H - .75, H - .42, .18, .44, T, p, { top: false }); } }
  else if (st === 1 && A === 6) { w.ledge(-.05, W + .05, H - .30, H, 0, .55, T, p); w.ledge(0, W, H - .55, H - .30, 0, .18, T, p, { top: false }); }
  else if (st === 1 && A === 7 && h & 4) { const a = .02, b = W - .02, o = .7, y0 = H - .55, y1 = H + .12, L = Math.hypot(o, y1 - y0), t = [a / 2.6, 0, b / 2.6, 0, b / 2.6, L / 2.6, a / 2.6, L / 2.6]; w.put(w.at(a, y0, o), w.at(b, y0, o), w.at(b, y1, .02), w.at(a, y1, .02), w.dir(0, o, y1 - y0), 35, t, 13, y0, KIND.brown + 1); w.put(w.at(a, y0, .02), w.at(b, y0, .02), w.at(b, y0, o), w.at(a, y0, o), [0, -1, 0], T, [0, 0, 1, 0, 1, .1, 0, .1], p, y0, 0, 140); for (const [u, r] of [[a, false], [b, true]]) w.put2(...(r ? [w.at(u, y0, o), w.at(u, y0, 0), w.at(u, y1, 0), w.at(u, y1, 0)] : [w.at(u, y0, 0), w.at(u, y0, o), w.at(u, y1, 0), w.at(u, y1, 0)]), w.dir(r ? 1 : -1, 0, 0), T, [0, 0, .1, 0, .1, .1, 0, .1], w.paint, y0); }
  else if (st < 4) w.ledge(0, W, H - .26, H, 0, st === 0 ? .12 : .28, T, p);
}

// a block with its own axes on a roof or beside a house: c centre, (tx,tz) its x axis
function block(m, id, cx, cz, tx, tz, w, d, y0, y1, k, paint, top = 31, tpaint = GREY, kind = 0) {
  const q = LAYSIZE(k), P = (a, b, y) => [cx + tx * a - tz * b, y, cz + tz * a + tx * b], a = w / 2, b = d / 2, S = (p, r, nx, nz, L) => { const p1 = [p[0], y1, p[2]], r1 = [r[0], y1, r[2]]; m.quad([...p, ...r, ...r1, ...p1], nx, 0, nz, k, [0, 0, L / q, 0, L / q, (y1 - y0) / q, 0, (y1 - y0) / q], paint, 3, id, kind); };
  S(P(-a, b, y0), P(a, b, y0), -tz, tx, w); S(P(a, b, y0), P(a, -b, y0), tx, tz, d); S(P(a, -b, y0), P(-a, -b, y0), tz, -tx, w); S(P(-a, -b, y0), P(-a, b, y0), -tx, -tz, d);
  const z = LAYSIZE(top); m.quad([...P(-a, b, y1), ...P(a, b, y1), ...P(a, -b, y1), ...P(-a, -b, y1)], 0, 1, 0, top, [0, 0, w / z, 0, w / z, d / z, 0, d / z], tpaint, 9, id);
}
// what stands on a flat roof of a (along) by b metres around (cx, cz)
function clutter(m, R, id, st, cx, cz, tx, tz, a, b, y) {
  const at = (u, v) => [cx + tx * u - tz * v, cz + tz * u + tx * v], area = a * b, small = st < 2, put = (w, d, h, k, p, top, tp) => { if (a < w + .8 || b < d + .8) return; const [x, z] = at((R() - .5) * (a - w - .8), (R() - .5) * (b - d - .8)); block(m, id, x, z, tx, tz, w, d, y, y + h, k, p, top, tp); };
  const n = Math.min(9, area / (small ? 34 : 70)); for (let i = 0; i < n; i++) { const r = R();
    if (small) { if (r < .34) put(.35, .35, .5 + R() * .5, 16, 4, 16, 4); else if (r < .62) put(1.1, 1.1, .28, T, WHITE, 20, 4); else if (r < .78) put(.7, .55, 1.3 + R() * .7, 4, R() < .5 ? BRICK : 2, 4, DARK); else if (r < .85) put(2.4, 1.9, 2.1, 4, 1); }
    else if (r < .45) put(1.6 + R() * 1.6, 1.3 + R(), 1 + R() * .7, 16, R() < .5 ? 28 : 4, 4, GREY); else if (r < .6) put(.5, .5, .9, 16, 4, 16, 4); else if (r < .75) put(2.2, 1.2, .35, T, WHITE, 20, 4); else if (r < .85) put(5 + R() * 5, .6, .55, 16, 28, 16, 28); }
  if (st === 2 && area > 110 || st === 3 && area > 700) put(3.2 + R() * 2.4, 2.8 + R() * 1.6, 2.5, 4, 2);
  if (st < 4 && R() < .11 && area > 55) { // solar panels in rows, tilted south
    const nr = Math.min(4, Math.floor((b - 2) / 1.7)), L = Math.min(a - 2, 9); for (let i = 0; i < nr; i++) { const v = (i - (nr - 1) / 2) * 1.7, p = at(-L / 2, v + .75), q = at(L / 2, v + .75), r = at(L / 2, v - .75), s = at(-L / 2, v - .75), f = tx > 0 ? 1 : -1, lo = y + .18, hi = y + .62, [y0, y1] = f > 0 ? [lo, hi] : [hi, lo]; m.quad([p[0], y0, p[1], q[0], y0, q[1], r[0], y1, r[1], s[0], y1, s[1]], -tz * (y1 - y0) / 1.5, 1, tx * (y1 - y0) / 1.5, 20, [0, 0, L / 16, 0, L / 16, .1, 0, .1], DARK, 9, id); } }
}
// roof with two or four slopes over a rectangle of half sides a < b, ridge along b
function slopes(m, B, tx, tz, a, b, ye, rise, hip, k, trim, R) {
  const { x, z, id } = B, P = (u, v, y) => [x + tx * u - tz * v, y, z + tz * u + tx * v], e = .45, g = hip ? 0 : .35, dn = e * rise / a, q = LAYSIZE(k), A = a + e, yl = ye - dn, yr = ye + rise, c = hip ? b - a : b + g, E = hip ? b + e : b + g, S = Math.hypot(A, rise + dn) / q, th = .17;
  for (const s of [1, -1]) { // the long slopes: u = s*A at the eave
    const w = [P(s * A, s * E, yl), P(s * A, -s * E, yl), P(0, -s * c, yr), P(0, s * c, yr)]; m.quad(w.flat(), tx * s * rise, a, tz * s * rise, k, [0, 0, 2 * E / q, 0, (E + c) / q, S, (E - c) / q, S], 255, 6, id, KIND.slope, 255, [x, z]);
    m.quad([...P(s * A, s * E, yl - th), ...P(s * A, -s * E, yl - th), ...P(s * A, -s * E, yl), ...P(s * A, s * E, yl)], tx * s, 0, tz * s, T, [0, 0, E / 3, 0, E / 3, th / 6, 0, th / 6], trim, 5, id);
    m.quad([...P(s * a, s * E, ye - th), ...P(s * a, -s * E, ye - th), ...P(s * A, -s * E, yl - th), ...P(s * A, s * E, yl - th)], 0, -1, 0, T, [0, 0, E / 3, 0, E / 3, .08, 0, .08], trim, 5, id, 0, 150);
    if (hip) { const h = [P(-s * A, s * E, yl), P(s * A, s * E, yl), P(0, s * c, yr), P(0, s * c, yr)]; m.quad(h.flat(), -tz * s * rise, a, tx * s * rise, k, [0, 0, 2 * A / q, 0, A / q, S, A / q, S], 255, 6, id, KIND.slope, 255, [x, z]); m.quad([...P(-s * A, s * E, yl - th), ...P(s * A, s * E, yl - th), ...P(s * A, s * E, yl), ...P(-s * A, s * E, yl)], -tz * s, 0, tx * s, T, [0, 0, A / 3, 0, A / 3, th / 6, 0, th / 6], trim, 5, id); }
    else for (const r of [1, -1]) { const p0 = P(r * s * A, s * E, yl), p1 = P(0, s * E, yr); const lo = v => [v[0], v[1] - th * 1.15, v[2]], w = r > 0 ? [lo(p0), lo(p1), p1, p0] : [lo(p0), lo(p1), p1, p0]; if (r > 0) m.quad(w.flat(), -tz * s, 0, tx * s, T, [0, 0, 1, 0, 1, th / 6, 0, th / 6], trim, 6, id); else m.quad([...w[1], ...w[0], ...w[3], ...w[2]], -tz * s, 0, tx * s, T, [0, 0, 1, 0, 1, th / 6, 0, th / 6], trim, 6, id); }
  }
  if (R() < .6) { const u = (R() < .5 ? -1 : 1) * a * (.35 + .4 * R()), v = (R() - .5) * b * 1.1, y = yr - Math.abs(u) / a * rise, c0 = P(u, v, 0); block(m, id, c0[0], c0[2], tx, tz, .62, .85, y - .5, yr + .55 + R() * .5, 4, R() < .6 ? BRICK : 2, 4, DARK); }
  for (let i = 0; i < 2; i++) { const u = (R() < .5 ? -1 : 1) * a * (.25 + .5 * R()), v = (R() - .5) * b * 1.3, y = yr - Math.abs(u) / a * rise, c0 = P(u, v, 0); block(m, id, c0[0], c0[2], tx, tz, .22, .22, y - .1, y + .5, 16, 4, 16, 4); }
}

function house(m, B) {
  const { st, plan, w: W, d: D, id } = B, A = plan & 31, G = plan >>> 5 & 15, P = plan >>> 9 & 31, S = plan >>> 14 & 3, cover = plan >>> 16 & 7, mir = plan >>> 22 & 1, tr = plan >>> 23 & 3, trim = S === 3 ? STONE : tr === 0 ? WHITE : tr === 1 ? CREAM : tr === 2 ? P : WHITE; let r = mix32(id * 31 + plan); const R = () => (r = mix32(r + 0x9e3779b9 | 0)) / 4294967296;
  const sw = W > D, a = Math.min(W, D) / 2, b = Math.max(W, D) / 2, rise = B.roof ? a * pitch(plan) : 0, H = B.h - rise * .6, rim = B.roof ? 0 : RIM[st], { s, co, x, z, base } = B, wk = SETS[S][0], bk = SETS[S][1], paint = P;
  const L = (u, v) => [x + co * u + s * v, z - s * u + co * v], up = st < 3 ? Math.min(lift(plan), Math.max(H - 3, 0)) : 0;
  for (let f = 0; f < 4; f++) {
    const [ox, oz] = f === 0 ? L(-W / 2, D / 2) : f === 1 ? L(W / 2, -D / 2) : f === 2 ? L(-W / 2, -D / 2) : L(W / 2, D / 2), [tx, tz] = f === 0 ? [co, -s] : f === 1 ? [-co, s] : f === 2 ? [s, co] : [-s, -co], [nx, nz] = f === 0 ? [s, co] : f === 1 ? [-s, -co] : f === 2 ? [-co, s] : [co, -s], FW = f < 2 ? W : D, face = Math.min(f, 2), h = mix32(id + face * 977);
    const w = new Wall(m, ox, base, oz, tx, tz, nx, nz, FW, id, paint, f ? 0 : up); if (!f && mir && st < 2) w.mir = true; const y0 = f ? 0 : up, top = H, X = h & 15, Y = h >>> 4 & 15, bl = plain(bk);
    if (y0 > .02) w.sheet(plain(T), 0, FW, 0, y0);
    if (st === 0) {
      const g = FW < 10.5 ? FW : 7.6; let v = y0; if (!f && G < 8 && FW > 5 && top - y0 >= 2.4) { const gh = Math.min(3, top - y0); streetFloor(w, G, g, h, y0, gh); if (FW > 10.5) windows(w, wk, bk, g, y0, FW - g, 3, h, .12); v = y0 + gh; const d = DOORS[G][1], q = g / 7.6; if (R() < .6 && top - y0 > 2.9) { const c0 = d[0] * q - .25, c1 = d[1] * q + .25, e = 1.5; w.ledge(c0, c1, y0 + 2.92, y0 + 3.08, 0, e, T, trim); for (const u of [c0 + .08, c1 - .08]) w.ledge(u - .07, u + .07, y0, y0 + 2.92, e - .2, e - .06, T, trim, { top: false, under: false }); } }
      if (top - v < 2.2) w.sheet(bl, 0, FW, v, top); else windows(w, wk, bk, 0, v, FW, top - v, h, f ? .42 : .08);
      if (f === 1 && R() < .4 && FW > 6) { const u = 1 + R() * (FW - 5.5), q = .5 + R() * .5; w.ledge(u, u + 3.6, q - .15, q, 0, 2.6, 3, WOOD); w.ledge(u, u + 3.6, q + .85, q + .95, 2.52, 2.6, T, WOOD); for (const c of [u, u + 1.75, u + 3.5]) w.ledge(c, c + .1, q, q + .9, 2.5, 2.6, T, WOOD, { top: false, under: false }); }
    } else if (st === 1) {
      if (!f) { const gh = Math.min(3, top - y0); streetFloor(w, G, FW, h, y0, gh); if (top - y0 - 3 < 2.2) w.sheet(bl, 0, FW, y0 + gh, top); else upper(w, A, FW, y0 + 3, top, 0, 0, false, trim); }
      else { windows(w, wk, bk, 0, 0, FW, top, h, f === 1 ? .22 : .86); if (f === 1 && R() < .45 && FW > 5 && top > 5) { const u = .4 + R() * (FW - 4.4); w.ledge(u, u + 3.4, 2.9, 3.05, 0, 2.3, 3, WOOD); w.ledge(u, u + 3.4, 3.95, 4.03, 2.22, 2.3, T, WOOD); for (const c of [u, u + 1.65, u + 3.3]) w.ledge(c, c + .1, 0, 3.95, 2.2, 2.3, T, WOOD, { top: false, under: false }); } }
    } else if (st === 2) {
      if (!f) { if (G < 8) { streetFloor(w, G, FW, h, y0, 3); w.sheet(bl, 0, FW, y0 + 3, y0 + 3.2); } else shops(w, G - 8, FW, y0, 3.2, h, true); if (top - y0 - 3.2 < 2.2) w.sheet(bl, 0, FW, y0 + 3.2, top); else upper(w, A, FW, y0 + 3.2, top, X, Y, false, trim); } else if (A >= 11) w.sheet(lay(A, 0, 0, FW, top, X, Y), 0, FW, 0, top); else windows(w, wk, bk, 0, 0, FW, top, h, .3);
    } else if (st === 3) { const g = G < 12 && (!f || !(h & 3)) ? Math.min(top, 4.2) : 0, g0 = G < 12 ? Math.min(top, 4.2) : 0; if (g) shops(w, G - 8, FW, 0, g, h, true); if (A === 4 || top - g0 < 2.4) w.sheet(plain(T), 0, FW, g, top); else w.sheet(lay(A, 0, g0, FW, top - g0, X, Y), 0, FW, g, top); }
    else if (st === 4) { if (!f && top > 4.4) { const n = Math.max(1, Math.floor(FW / 16 + .5)), sk = { k: 17, u: u => u * n / FW, v: v => v / 8 }, q = FW / n / 16; w.holed(sk, 0, FW, 0, Math.min(8, top), []); for (let i = 0; i < n; i++) w.ledge((i * 16 + .7) * q, (i * 16 + 8.9) * q, 4.25, 4.42, 0, 1.6, T, GREY); if (top > 8) w.sheet(plain(A), 0, FW, 8, top); } else w.sheet(plain(A), 0, FW, 0, top); }
    else if (st < 7) { const g = G < 12 ? Math.min(4.8, top) : 0; if (g) shops(w, G - 8, FW, 0, g, h, true); if (top - g > .1) w.sheet(lay(A, 0, g, FW, top - g, X, Y), 0, FW, g, top); }
    else w.sheet(plain(h & 1 ? 4 : 16), 0, FW, 0, top);
    if (rim) { const p = st < 4 && !f ? trim : st === 6 ? DARK : S === 3 ? STONE : paint; w.sheet({ ...plain(T), paint: p }, 0, FW, top, top + rim); const t = .22; w.flat(0, FW, -t, 0, top + rim, true, T, p); w.at2 = 0; const i0 = w.at(t, top, -t), i1 = w.at(FW - t, top, -t); const hi = q => [q[0], q[1] + rim, q[2]]; w.put(i1, i0, hi(i0), hi(i1), [-nx, 0, -nz], T, [0, 0, FW / 6, 0, FW / 6, rim / 6, 0, rim / 6], paint, 6, 0, 210); if (!f) cornice(w, st, A, FW, top, rim, trim, h); }
    else if (f < 2 !== sw) { const y = top, hipd = B.roof === 2; if (!hipd) { const p = w.at(0, y, 0), q = w.at(FW, y, 0), c = w.at(FW / 2, y + rise, 0), e = bl; m.quad([...p, ...q, ...c, ...c], nx, 0, nz, e.k, [0, 0, FW / 4, 0, FW / 8, rise / 4, FW / 8, rise / 4], e.paint ?? paint, y, id, e.kind || 0); if (rise > 1.7) { const j = id & 7; w.sheet({ k: 18, u: u => ((j & 3) + (u - FW / 2 + 1) / 2) / 4, v: v => ((j >> 2) + (v - y - .1) / 2.2) / 4 }, FW / 2 - .85, FW / 2 + .85, y + .25, y + Math.min(rise * .62, 2), .03); } } }
  }
  if (st < 2 && B.ground && R() < .8) {   // fences around the back yard
    const n = st ? 9 : 7, F = [[L(-W / 2, -D / 2), L(-W / 2, -D / 2 - n)], [L(-W / 2, -D / 2 - n), L(W / 2, -D / 2 - n)]]; if (R() < .4) F.push([L(W / 2, -D / 2), L(W / 2, -D / 2 - n)]); const c = R() < .3 ? 15 : WOOD, hf = 1.7;
    for (const [p, q] of F) { const y0 = B.ground(...p) - .1, y1 = B.ground(...q) - .1, d = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / d, nz = -(q[0] - p[0]) / d, t = [0, 0, 0, d / 4.06, hf / 4.06, d / 4.06, hf / 4.06, 0]; m.quad([p[0], y0, p[1], p[0], y0 + hf, p[1], q[0], y1 + hf, q[1], q[0], y1, q[1]], nx, 0, nz, 3, [t[0], t[1], t[6], t[7], t[4], t[5], t[2], t[3]], c, 1, id); m.quad([q[0], y1, q[1], q[0], y1 + hf, q[1], p[0], y0 + hf, p[1], p[0], y0, p[1]], -nx, 0, -nz, 3, [t[2], t[3], t[4], t[5], t[6], t[7], t[0], t[1]], c, 1, id); }
  }
  const T1 = sw ? [-s, -co] : [co, -s]; // the short side of the plan
  if (B.roof) slopes(m, B, T1[0], T1[1], a, b, base + H, rise, B.roof === 2, cover === 3 ? 34 : 33, trim === P ? WHITE : trim, R);
  else { const k = cover === 5 ? 36 : cover === 1 ? 32 : 31, q = LAYSIZE(k), c = [L(-W / 2 + .2, D / 2 - .2), L(W / 2 - .2, D / 2 - .2), L(W / 2 - .2, -D / 2 + .2), L(-W / 2 + .2, -D / 2 + .2)], y = base + H; m.quad(c.flatMap(p => [p[0], y, p[1]]), 0, 1, 0, k, [0, 0, W / q, 0, W / q, D / q, 0, D / q], 255, 9, id, KIND.roof, 255, [x, z]); clutter(m, R, id, st, x, z, co, -s, W, D, y); }
}

// what an irregular building gets on top of its plain walls: bays, balconies, awnings, edges of the roof
function edge(m, E) {
  const { ax, az, bx, bz, base, h: top, plan } = E, L = Math.hypot(bx - ax, bz - az); if (L < .6) return; const st = plan >>> 24 & 7, rn = plan >>> 27, g = plan >>> 18 & 31, inner = plan >>> 23 & 1, id0 = (mix32((E.d2 + rn * 977) >>> 0)), id = (id0 + (st > 4 ? 0 : g)) & 65535, face = inner ? 1 : L < 4.5 ? 2 : st > 2 ? 0 : rnd(id0 + g * 71) < .42 ? 0 : 1, A = plan & 31, G = plan >>> 5 & 15, P = plan >>> 9 & 31, S = plan >>> 14 & 3, tr = plan >>> 16 & 3, trim = S === 3 ? STONE : tr === 0 ? WHITE : tr === 1 ? CREAM : tr === 2 ? P : WHITE, rim = RIM[st], h = mix32(id + face * 977);
  const tx = (ax - bx) / L, tz = (az - bz) / L, nx = (bz - az) / L, nz = (ax - bx) / L, w = new Wall(m, bx, base, bz, tx, tz, nx, nz, L, id, P), t = .24, p = st < 4 && !face ? trim : st === 6 ? DARK : S === 3 ? STONE : P;
  w.flat(0, L, -t, 0, top + rim, true, T, p); const i0 = w.at(0, top, -t), i1 = w.at(L, top, -t), hi = q => [q[0], q[1] + rim, q[2]]; w.put(i1, i0, hi(i0), hi(i1), [-nx, 0, -nz], T, [0, 0, L / 6, 0, L / 6, rim / 6, 0, rim / 6], P, 6, 0, 210);
  if (top > 60) return; if (st < 4 && !inner) w.ledge(0, L, top + rim - .28, top + rim, 0, .26, T, p, { ends: false }); if (face) return;
  if (st === 1 && top - 3 >= 2.2) upper(w, A, L, 3, top, 0, 0, true, trim); else if (st === 2) { if (G >= 8) shops(w, G - 8, L, 0, 3.2, h, false); if (top - 3.2 >= 2.2) upper(w, A, L, 3.2, top, h & 15, h >>> 4 & 15, true, trim); } else if (st === 3 && G < 12) shops(w, G - 8, L, 0, Math.min(top, 4.2), h, false); else if ((st === 5 || st === 6) && G < 12) shops(w, G - 8, L, 0, Math.min(top, 4.8), h, false);
}

// boxes, walls, roofs: numbers of the primitives of one 128 m square as citydata.js stores them, each with the origin of its chunk in front (x, z)
export function buildHouses({ cx, cz, y0, box, wall, roof }, ground) {
  const X = v => (v & 65535) / 16 - 512, Z = v => (v >>> 16) / 16 - 512, F = 2 * Math.PI / 1024; let far = 84, up = 0;
  for (let i = 0; i < wall.length; i += 6) { const ox = wall[i] | 0, oz = wall[i + 1] | 0, c = wall[i + 4], b = (c & 65535) / 10 - 20; for (const q of [wall[i + 2], wall[i + 3]]) far = Math.max(far, Math.abs(ox + X(q) - cx), Math.abs(oz + Z(q) - cz)); up = Math.max(up, Math.abs(b - y0), Math.abs(b + (c >>> 16) / 10 - y0)); }
  const k = Math.max(1, Math.ceil((Math.max(far, up) + 6) / 163)), m = new Mesh(cx, y0, cz, k);
  for (let i = 0; i < box.length; i += 6) { const ox = box[i] | 0, oz = box[i + 1] | 0, a = box[i + 2], b = box[i + 3], c = box[i + 4], plan = box[i + 5], yaw = (c >>> 16 & 1023) * F; house(m, { x: ox + (a & 65535) / 32, z: oz + (a >>> 16) / 32, w: (b & 255) / 4, d: (b >>> 8 & 255) / 4, h: (b >>> 16 & 255) / 4, base: (c & 65535) / 10 - 20, s: Math.sin(yaw), co: Math.cos(yaw), roof: c >>> 26 & 3, st: c >>> 28 & 7, plan, ground, id: mix32((a ^ plan) >>> 0) & 65535 }); }
  for (let i = 0; i < wall.length; i += 6) { const ox = wall[i] | 0, oz = wall[i + 1] | 0, a = wall[i + 2], b = wall[i + 3], c = wall[i + 4]; edge(m, { ax: ox + X(a), az: oz + Z(a), bx: ox + X(b), bz: oz + Z(b), base: (c & 65535) / 10 - 20, h: (c >>> 16) / 10, d2: c, plan: wall[i + 5] }); }
  for (let i = 0; i < roof.length; i += 6) { const ox = roof[i] | 0, oz = roof[i + 1] | 0, p = [2, 3, 4].map(j => [ox + X(roof[i + j]), oz + Z(roof[i + j])]), d = roof[i + 5], y = (d & 65535) / 10 - 20, st = d >>> 16 & 7, S = [0, 1, 2].map(j => Math.hypot(p[(j + 1) % 3][0] - p[j][0], p[(j + 1) % 3][1] - p[j][1])), q = S[0] + S[1] + S[2], area = Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) / 2, rad = 2 * area / q; if (rad < 1.6) continue;
    const gx = (p[0][0] * S[1] + p[1][0] * S[2] + p[2][0] * S[0]) / q, gz = (p[0][1] * S[1] + p[1][1] * S[2] + p[2][1] * S[0]) / q, j = S.indexOf(Math.max(...S)), tx = (p[(j + 1) % 3][0] - p[j][0]) / S[j], tz = (p[(j + 1) % 3][1] - p[j][1]) / S[j]; let r = mix32(roof[i + 2] ^ d); const R = () => (r = mix32(r + 0x9e3779b9 | 0)) / 4294967296, e = Math.min(rad * 1.3, 22); clutter(m, R, r & 65535, Math.min(st, 4), gx, gz, tx, tz, e, e, y); }
  const n = m.n; return { P: m.P.slice(0, n * 4), N: m.N.slice(0, n * 4), Q: m.Q.slice(0, n * 2), M: m.M.slice(0, n * 4), n, k, far: far + 6, lo: m.lo, hi: m.hi };
}
