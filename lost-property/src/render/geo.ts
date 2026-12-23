/**
 * Builds the meshes of a shape, one per face. Works in the coordinates of types.ts (y down, z towards the player).
 *
 * A face is a surface P(u, v) with u to the right and v down on its plate, as seen from outside. Then Pu × Pv points outwards,
 * and everything the shader wants (normal, and how u and v grow along the surface) follows from P alone.
 */
import { ShapeUtils, Vector2 } from 'three';
import type { Face, Fold, Geo, Outline, V2, V3 } from './types.ts';

export interface FaceMesh {
  face: Face;
  /** Size of the plate that fits without stretching. */
  w: number; h: number;
  pos: Float32Array; uv: Float32Array; nor: Float32Array;
  /** Gradients of u and v along the surface: plate px per px. */
  tu: Float32Array; tv: Float32Array;
  idx: Uint32Array;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k], add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

class Builder {
  private pos: number[] = []; private uv: number[] = []; private nor: number[] = []; private tu: number[] = []; private tv: number[] = []; private idx: number[] = [];
  constructor(readonly face: Face, readonly w: number, readonly h: number) {}
  vert(p: V3, u: number, v: number, n: V3, tu: V3, tv: V3): number { this.pos.push(...p); this.uv.push(u, v); this.nor.push(...n); this.tu.push(...tu); this.tv.push(...tv); return this.pos.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  /** A vertex of a flat drawing pulled over a surface with normal n: u runs along `right`, v along `down`. */
  flat(p: V3, u: number, v: number, n: V3, right: V3, down: V3) { return this.vert(p, u, v, n, sub(right, mul(n, dot(right, n))), sub(down, mul(n, dot(down, n)))); }
  /** A patch over the given values of u and v. */
  surf(us: number[], vs: number[], P: (u: number, v: number) => V3) {
    const e = .25, o = this.pos.length / 3, um = us.at(-1)!, vm = vs.at(-1)!;
    const grad = (a: V3): V3 => { const l = dot(a, a); return l < .02 ? mul(a, 7 / Math.sqrt(l || 1)) : mul(a, 1 / l); };
    for (const v of vs) for (const u of us) {
      const du = mul(sub(P(u + e, v), P(u - e, v)), 1 / (2 * e)), dv = mul(sub(P(u, Math.min(vm, v + e)), P(u, Math.max(vs[0]!, v - e))), 1 / (Math.min(vm, v + e) - Math.max(vs[0]!, v - e)));
      let n = cross(du, dv); if (dot(n, n) < 1e-9) { const q = v + (v < (vs[0]! + vm) / 2 ? 1 : -1); n = cross(sub(P(u + e, q), P(u - e, q)), dv); }
      this.vert(P(u, v), u, v, unit(n), grad(du), grad(dv));
    }
    const nu = us.length; for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < nu; i++) { const a = o + j * nu + i; this.tri(a, a + 1, a + nu + 1); this.tri(a, a + nu + 1, a + nu); }
    return um;
  }
  done(): FaceMesh { const f = (a: number[]) => new Float32Array(a); return { face: this.face, w: this.w, h: this.h, pos: f(this.pos), uv: f(this.uv), nor: f(this.nor), tu: f(this.tu), tv: f(this.tv), idx: new Uint32Array(this.idx) }; }
}

// ───────────────────────────────────────────────────────────── outlines

/** The way round: along the bottom to the right, up, back along the top to the left, down. So a strip around a box reads from outside. */
interface Way { pts: V2[]; nor: V2[]; s: number[]; len: number; star: boolean }

function way(raw: V2[], nor: V2[], star: boolean): Way {
  const pts = [...raw, raw[0]!], s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return { pts, nor: [...nor, nor[0]!], s, len: s.at(-1)!, star };
}
function outlineOf(w: number, h: number, o: Outline = {}): Way {
  if ('round' in o) { const n = Math.max(48, Math.min(120, Math.round((w + h) / 8))), p: V2[] = [], q: V2[] = []; for (let i = 0; i < n; i++) { const a = Math.PI - i / n * Math.PI * 2, c = Math.cos(a), t = Math.sin(a), l = Math.hypot(c / w, t / h); p.push([c * w / 2, t * h / 2]); q.push([c / w / l, t / h / l]); } return way(p, q, true); }
  if ('pts' in o) return polygon(o.pts, !!o.smooth);
  const r = Math.max(.75, Math.min(o.r ?? 0, w / 2 - .5, h / 2 - .5)), n = Math.max(3, Math.min(12, Math.round(r / 3))), p: V2[] = [], q: V2[] = [];
  for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 90], [w / 2 - r, -h / 2 + r, 0], [-w / 2 + r, -h / 2 + r, -90], [-w / 2 + r, h / 2 - r, -180]] as const) {
    if (!p.length) { p.push([-w / 2 + r, h / 2]); q.push([0, 1]); }
    for (let i = 0; i <= n; i++) { const a = (a0 - 90 * i / n) * Math.PI / 180, c = Math.cos(a), t = Math.sin(a); p.push([cx + c * r, cy + t * r]); q.push([c, t]); }
  }
  p.pop(); q.pop(); return way(p, q, true);
}
function polygon(src: V2[], smooth: boolean): Way {
  let a = 0; src.forEach((p, i) => { const q = src[(i + 1) % src.length]!; a += p[0] * q[1] - q[0] * p[1]; }); const v = a > 0 ? [...src].reverse() : src, n = v.length, p: V2[] = [], q: V2[] = [];
  if (smooth) for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const t = k / 6, at = (j: number) => v[(i + j + n) % n]!, f = (d: 0 | 1, der: boolean) => { const [b, c, e, g] = [at(-1)[d], at(0)[d], at(1)[d], at(2)[d]]; return der ? .5 * ((e - b) + 2 * (2 * b - 5 * c + 4 * e - g) * t + 3 * (3 * c - b - 3 * e + g) * t * t) : .5 * (2 * c + (e - b) * t + (2 * b - 5 * c + 4 * e - g) * t * t + (3 * c - b - 3 * e + g) * t ** 3); }; p.push([f(0, false), f(1, false)]); const dx = f(0, true), dy = f(1, true), l = Math.hypot(dx, dy) || 1; q.push([-dy / l, dx / l]); }
  else for (let i = 0; i < n; i++) { // near a corner each side keeps its own direction
    const b = v[i]!, c = v[(i + 1) % n]!, l = Math.hypot(c[0] - b[0], c[1] - b[1]), d: V2 = [(c[0] - b[0]) / l, (c[1] - b[1]) / l], k = Math.min(1.2, l / 4), m: V2 = [-d[1], d[0]]; p.push([b[0] + d[0] * k, b[1] + d[1] * k], [c[0] - d[0] * k, c[1] - d[1] * k]); q.push(m, m);
  }
  return way(p, q, false);
}

// ───────────────────────────────────────────────────────────── shapes

/** Front or back of a board with a rounded edge. */
function cap(face: 'front' | 'back', w: number, h: number, o: Way, z: number, b: number): FaceMesh {
  const g = face === 'front' ? 1 : -1, B = new Builder(face, w, h), n = o.pts.length - 1, K = b > 0 ? 4 : 0, R: V3 = [g, 0, 0], D: V3 = [0, 1, 0], uv = (x: number, y: number): V2 => [w / 2 + g * x, h / 2 + y], ring: number[] = [];
  for (let k = 0; k <= K; k++) { const a = K ? k / K * Math.PI / 2 : Math.PI / 2, c = Math.cos(a), t = Math.sin(a); for (let i = 0; i < n; i++) { const [px, py] = o.pts[i]!, [nx, ny] = o.nor[i]!, x = px - nx * b * (1 - c), y = py - ny * b * (1 - c), q = B.flat([x, y, g * (z - b + b * t)], ...uv(x, y), [nx * c, ny * c, g * t], R, D); if (k === K) ring.push(q); } }
  const face3 = (a: number, b2: number, c: number) => (g > 0 ? B.tri(a, b2, c) : B.tri(a, c, b2));
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, c = k * n + j; face3(a, a + n, c); face3(c, a + n, c + n); }
  if (o.star) { const m = B.flat([0, 0, g * z], ...uv(0, 0), [0, 0, g], R, D); for (let i = 0; i < n; i++) face3(m, ring[(i + 1) % n]!, ring[i]!); }
  else { const inner = o.pts.slice(0, n).map(([x, y], i) => new Vector2(x - o.nor[i]![0] * b, y - o.nor[i]![1] * b)); for (const [a, c, d] of ShapeUtils.triangulateShape(inner, []) as [number, number, number][]) { const ccw = ShapeUtils.area([inner[a]!, inner[c]!, inner[d]!]) > 0; face3(ring[a]!, ring[ccw ? c : d]!, ring[ccw ? d : c]!); } }
  return B.done();
}
/** The strip around the outside, from z1 (top of the plate) down to z0. `inset` < 0 makes the inside of a wall. */
function strip(face: Face, o: Way, z1: number, z0: number, from: number, to: number, inset = 0): FaceMesh {
  const off = o.pts.map(([x, y], i): V2 => [x - o.nor[i]![0] * inset, y - o.nor[i]![1] * inset]); let nor = o.nor; let s = o.s, pts = off;
  if (inset) { s = [0]; for (let i = 1; i < off.length; i++) s.push(s[i - 1]! + Math.hypot(off[i]![0] - off[i - 1]![0], off[i]![1] - off[i - 1]![1])); const L = s.at(-1)!; pts = [...off].reverse(); nor = [...o.nor].reverse().map(([x, y]): V2 => [-x, -y]); s = s.map(v => L - v).reverse(); }
  const L = s.at(-1)!, B = new Builder(face, L, z1 - z0), n = pts.length;
  for (const v of [from, to]) for (let i = 0; i < n; i++) { const m = nor[i]!; B.vert([pts[i]![0], pts[i]![1], z1 - v], s[i]!, v, [m[0], m[1], 0], [m[1], -m[0], 0], [0, 0, -1]); }
  for (let i = 0; i + 1 < n; i++) { B.tri(i, i + 1, n + i + 1); B.tri(i, n + i + 1, n + i); }
  return B.done();
}
function slab(w: number, h: number, d: number, outline: Outline | undefined, bevel: number): FaceMesh[] {
  const o = outlineOf(w, h, outline), b = Math.min(bevel, d / 2 - .01); return [cap('front', w, h, o, d / 2, b), cap('back', w, h, o, d / 2, b), strip('side', o, d / 2, -d / 2, b, d - b)];
}
function shell(g: Extract<Geo, { kind: 'shell' }>): FaceMesh[] {
  const { w, h, d } = g, t = g.wall ?? 4, o = outlineOf(w, h, g.outline), b = Math.min(g.bevel ?? 5, d / 2), z1 = d / 2, c = t / 2, half = Math.PI * c, R = new Builder('rim', o.len, half), n = o.pts.length;
  // The rim is a half round from the outer to the inner wall.
  const K = 4; for (let k = 0; k <= K; k++) { const a = Math.PI * k / K, i0 = c * (1 - Math.cos(a)); for (let i = 0; i < n; i++) { const [x, y] = o.pts[i]!, [nx, ny] = o.nor[i]!, m: V3 = [nx * Math.cos(a), ny * Math.cos(a), Math.sin(a)]; R.vert([x - nx * i0, y - ny * i0, z1 - c + c * Math.sin(a)], o.s[i]!, half * k / K, m, [ny, -nx, 0], [-nx * Math.sin(a), -ny * Math.sin(a), Math.cos(a)]); } }
  for (let k = 0; k < K; k++) for (let i = 0; i + 1 < n; i++) { const a = k * n + i; R.tri(a, a + n + 1, a + 1); R.tri(a, a + n, a + n + 1); }
  const iw = w - 2 * t, ih = h - 2 * t, F = new Builder('floor', iw, ih), zf = -d / 2 + t, X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], N: V3 = [0, 0, 1], m = F.flat([0, 0, zf], iw / 2, ih / 2, N, X, Y);
  for (let i = 0; i < n; i++) { const x = o.pts[i]![0] - o.nor[i]![0] * t, y = o.pts[i]![1] - o.nor[i]![1] * t; F.flat([x, y, zf], x + iw / 2, y + ih / 2, N, X, Y); } for (let i = 0; i + 1 < n; i++) F.tri(m, m + i + 2, m + i + 1);
  return [cap('back', w, h, o, d / 2, b), strip('wall', o, z1, -d / 2, c, d - b), F.done(), strip('inner', o, z1, zf, c, d - t, t), R.done()];
}
const SIDES: [Face, V3, V3, 0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2][] = [['front', [1, 0, 0], [0, 1, 0], 0, 1, 2], ['back', [-1, 0, 0], [0, 1, 0], 0, 1, 2], ['right', [0, 0, -1], [0, 1, 0], 2, 1, 0], ['left', [0, 0, 1], [0, 1, 0], 2, 1, 0], ['top', [1, 0, 0], [0, 0, 1], 0, 2, 1], ['bottom', [1, 0, 0], [0, 0, -1], 0, 2, 1]];
function box(size: V3, b: number): FaceMesh[] {
  return SIDES.map(([face, R, D, iu, iv, iz]) => {
    const w = size[iu], h = size[iv], z = size[iz] / 2, N = cross(R, D), B = new Builder(face, w, h), q = b * (1 - Math.SQRT1_2), us = [q, b, w - b, w - q], vs = [q, b, h - b, h - q];
    for (const [j, v] of vs.entries()) for (const [i, u] of us.entries()) { const ex = i === 0 ? -1 : i === 3 ? 1 : 0, ey = j === 0 ? -1 : j === 3 ? 1 : 0, low = ex || ey ? q : 0; B.flat(add(add(mul(R, u - w / 2), mul(D, v - h / 2)), mul(N, z - low)), u, v, unit(add(N, add(mul(R, ex), mul(D, ey)))), R, D); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = j * 4 + i; B.tri(a, a + 1, a + 5); B.tri(a, a + 5, a + 4); }
    return B.done();
  });
}

/** Points along a profile, smooth between sharp corners. */
function profileOf(src: (readonly number[])[]): { r: number; y: number; s: number }[][] {
  const out: { r: number; y: number; s: number }[][] = []; let run: V2[] = [], s = 0;
  const close = () => { if (run.length < 2) return; const n = run.length, seg: { r: number; y: number; s: number }[] = [], at = (i: number) => run[Math.max(0, Math.min(n - 1, i))]!; let last: V2 | null = null;
    for (let i = 0; i < n - 1; i++) for (let k = i ? 1 : 0; k <= 8; k++) { if (n === 2 && k % 8) continue; const t = k / 8, f = (d: 0 | 1) => { const a = at(i - 1)[d], b = at(i)[d], c = at(i + 1)[d], e = at(i + 2)[d]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3); }, p: V2 = [Math.max(0, f(0)), f(1)]; if (last) s += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; seg.push({ r: p[0], y: p[1], s }); }
    out.push(seg); };
  src.forEach((p, i) => { run.push([p[0]!, p[1]!]); if ((p[2] && i) || i === src.length - 1) { close(); run = [[p[0]!, p[1]!]]; } }); return out;
}
/** Surface of revolution around the upright axis. g = 1 seen from outside, -1 from inside; the middle of the plate faces the player. */
function turned(face: Face, src: (readonly number[])[], W: number, g: 1 | -1): FaceMesh {
  const segs = profileOf(src), H = segs.at(-1)!.at(-1)!.s, B = new Builder(face, W, H), us = steps(0, W, Math.max(40, Math.min(96, Math.round(W / 14))));
  for (const seg of segs) { const at = (v: number) => { let i = 0; while (i < seg.length - 2 && v > seg[i + 1]!.s) i++; const a = seg[i]!, b = seg[i + 1]!, t = (v - a.s) / (b.s - a.s || 1); return [a.r + (b.r - a.r) * t, a.y + (b.y - a.y) * t] as const; }; B.surf(us, seg.map(p => p.s), (u, v) => { const [r, y] = at(v), a = (u / W - .5) * Math.PI * 2; return [r * Math.sin(a), y, g * r * Math.cos(a)]; }); }
  return B.done();
}
function lathe(g: Extract<Geo, { kind: 'lathe' }>): FaceMesh[] {
  const W = 2 * Math.PI * Math.max(...g.profile.map(p => p[0])), out = [turned('outer', g.profile, W, 1)]; if (!g.wall) return out;
  // The inside is the same profile moved inwards; it ends in a rounded lip.
  const p = g.profile, t = g.wall, off = p.map((q, i) => { const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [Math.max(0, q[0] - t * (b[1] - a[1]) / l), q[1] + t * (b[0] - a[0]) / l, q[2] ?? 0]; }), e = p.at(-1)!, f = off.at(-1)!, m = [(e[0] + f[0]!) / 2, (e[1] + f[1]!) / 2 + t * .45];
  out.push(turned('inner', off, W, -1), turned('rim', [[e[0], e[1]], m, [f[0]!, f[1]!]], W, 1)); return out;
}
function ring(r: number, w: number, t: number): FaceMesh[] {
  const R = r + t, e = Math.min(t * .5, w * .2), h = w / 2; return [turned('outer', [[R - e * .7, -h + e * .3], [R - e * .12, -h + e], [R, 0], [R - e * .12, h - e], [R - e * .7, h - e * .3]], 2 * Math.PI * R, 1), turned('inner', [[r, -h + e * .4], [r, h - e * .4]], 2 * Math.PI * r, -1), joinFaces(turned('rim', [[r, -h + e * .4], [r + e * .4, -h], [R - e * .7, -h + e * .3]], 2 * Math.PI * R, 1), turned('rim', [[R - e * .7, h - e * .3], [r + e * .4, h], [r, h - e * .4]], 2 * Math.PI * R, 1))];
}
function joinFaces(a: FaceMesh, b: FaceMesh): FaceMesh { const j = (x: Float32Array, y: Float32Array) => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o; }, n = a.pos.length / 3, idx = new Uint32Array(a.idx.length + b.idx.length); idx.set(a.idx); b.idx.forEach((v, i) => { idx[a.idx.length + i] = v + n; }); return { ...a, pos: j(a.pos, b.pos), uv: j(a.uv, b.uv), nor: j(a.nor, b.nor), tu: j(a.tu, b.tu), tv: j(a.tv, b.tv), idx }; }

function tube(g: Extract<Geo, { kind: 'tube' }>): FaceMesh[] {
  const src = g.path, n = src.length, cl = !!g.closed, at = (i: number) => (cl ? src[(i + n) % n]! : src[Math.max(0, Math.min(n - 1, i))]!), C: V3[] = [], rad: number[] = [], rr = typeof g.r === 'number' ? [g.r, g.r] : g.r;
  const K = 10, N = (cl ? n : n - 1) * K; for (let q = 0; q <= N; q++) { const i = Math.min(Math.floor(q / K), (cl ? n : n - 1) - 1), t = q / K - i, f = (d: 0 | 1 | 2) => { const a = at(i - 1)[d], b = at(i)[d], c = at(i + 1)[d], e = at(i + 2)[d]; return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3); }; C.push([f(0), f(1), f(2)]); const k = q / N * (rr.length - 1), j = Math.min(rr.length - 2, Math.floor(k)); rad.push(rr[j]! + (rr[j + 1]! - rr[j]!) * (k - j)); }
  const dir = (i: number) => unit(sub(C[Math.min(N, i + 1)]!, C[Math.max(0, i - 1)]!)); let side = unit(cross(dir(0), Math.abs(dir(0)[2]) > .9 ? [0, 1, 0] : [0, 0, 1])); const frames = C.map((_, i) => { const d = dir(i); side = unit(sub(side, mul(d, dot(side, d)))); return { d, a: side, b: cross(d, side) }; });
  const s = [0]; for (let i = 1; i <= N; i++) s.push(s[i - 1]! + Math.hypot(...sub(C[i]!, C[i - 1]!))); const L = s[N]!, rm = Math.max(...rad), H = 2 * Math.PI * rm, B = new Builder('outer', L, H), M = Math.max(8, Math.min(24, Math.round(rm * 1.6) + 6));
  // Round ends: a few extra rings that shrink over the last radius.
  const rows: { i: number; k: number; o: number }[] = []; if (!cl) for (const a of [0, 22, 45, 68]) rows.push({ i: 0, k: Math.sin(a * Math.PI / 180), o: -Math.cos(a * Math.PI / 180) }); for (let i = 0; i <= N; i++) rows.push({ i, k: 1, o: 0 }); if (!cl) for (const a of [22, 45, 68, 90]) rows.push({ i: N, k: Math.cos(a * Math.PI / 180), o: Math.sin(a * Math.PI / 180) });
  for (const { i, k, o } of rows) for (let j = 0; j <= M; j++) { const a = -j / M * Math.PI * 2, f = frames[i]!, r = rad[i]!, out = add(mul(f.a, Math.cos(a)), mul(f.b, Math.sin(a))), nn = unit(add(mul(out, k), mul(f.d, o))); B.vert(add(C[i]!, add(mul(out, r * k), mul(f.d, r * o))), s[i]! + r * o, j / M * H, nn, f.d, mul(cross(nn, f.d), rm / r)); }
  for (let q = 0; q + 1 < rows.length; q++) for (let j = 0; j < M; j++) { const a = q * (M + 1) + j; B.tri(a, a + M + 1, a + M + 2); B.tri(a, a + M + 2, a + 1); }
  return [B.done()];
}

// ───────────────────────────────────────────────────────────── folded sheets

const rad = Math.PI / 180;
/**
 * A sheet whose folds can be moved. Folding is worked out in the order in which it was done; `angles` are the present ones.
 * A crease is a small bend and nothing is stretched, so the layers come to lie on each other with room for their thickness.
 */
export class Sheet {
  readonly faces: [FaceMesh, FaceMesh]; readonly angles: number[];
  private readonly bend: number[] = []; private readonly us: number[]; private readonly vs: number[];
  constructor(readonly w: number, readonly h: number, readonly thick: number, readonly folds: Fold[]) {
    let t = thick; for (const _ of folds) { this.bend.push(t); t *= 2; }
    this.angles = folds.map(f => f.open ?? 7); this.us = this.lines('x', w); this.vs = this.lines('y', h);
    const make = (face: 'front' | 'back'): FaceMesh => { const nu = this.us.length, nv = this.vs.length, n = nu * nv, idx: number[] = []; for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) { const a = j * nu + i; if (face === 'front') idx.push(a, a + 1, a + nu + 1, a, a + nu + 1, a + nu); else idx.push(a, a + nu + 1, a + 1, a, a + nu, a + nu + 1); } return { face, w, h, pos: new Float32Array(n * 3), uv: new Float32Array(n * 2), nor: new Float32Array(n * 3), tu: new Float32Array(n * 3), tv: new Float32Array(n * 3), idx: new Uint32Array(idx) }; };
    this.faces = [make('front'), make('back')]; this.update();
  }
  /** Where the mesh needs lines: around every crease, also where a later fold goes through earlier layers. */
  private lines(axis: 'x' | 'y', size: number): number[] {
    const set = new Set<number>(steps(-size / 2, size / 2, Math.max(2, Math.round(size / 60)))), mine = this.folds.map((f, i) => ({ c: f[axis], i })).filter((f): f is { c: number; i: number } => f.c != null);
    for (const { c, i } of mine) { let at = [c]; for (const e of mine.filter(o => o.i < i).reverse()) at = at.flatMap(v => [v, 2 * e.c - v]); const L = Math.PI * this.bend[i]!; for (const v of at) for (const k of [0, .17, .33, .5, .67, .83, 1]) set.add(v + k * L).add(v - k * L); }
    return [...set].filter(v => v >= -size / 2 && v <= size / 2).sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1]! > .05);
  }
  /** Where a spot of the flat sheet is now, d above it. */
  at(x: number, y: number, d = 0): V3 {
    let p: V3 = [x, y, d];
    this.folds.forEach((f, i) => {
      const a = this.angles[i]! * rad; if (!a) return; const k = f.x != null ? 0 : 1, c = (f.x ?? f.y)!, g = f.turn === 'left' || f.turn === 'top' ? -1 : 1, s = (p[k] - c) * g; if (s <= 0) return;
      const r = this.bend[i]!, sg = Math.sign(a), ph = Math.min(s / r, Math.abs(a)), m = s - r * ph, S = Math.sin(ph) * sg, C = Math.cos(ph), z = p[2], full = Math.min(1, Math.abs(a) / (30 * rad)), along = r * Math.sin(ph) + m * C - full * z * S, up = sg * r * (1 - C) + m * S + z * (full * C + 1 - full);
      p = k ? [p[0], c + g * along, up] : [c + g * along, p[1], up];
    });
    return p;
  }
  update() {
    const e = .2, { w, h, us, vs } = this, [F, K] = this.faces, t = this.thick / 2; let i = 0;
    for (const y of vs) for (const x of us) {
      const p = this.at(x, y), pu = mul(sub(this.at(x + e, y), this.at(x - e, y)), 1 / (2 * e)), pv = mul(sub(this.at(x, y + e), this.at(x, y - e)), 1 / (2 * e)), n = unit(cross(pu, pv)), j = i * 3;
      F.pos.set(add(p, mul(n, t)), j); K.pos.set(sub(p, mul(n, t)), j); F.nor.set(n, j); K.nor.set(mul(n, -1), j); F.tu.set(pu, j); K.tu.set(mul(pu, -1), j); F.tv.set(pv, j); K.tv.set(pv, j);
      F.uv[i * 2] = x + w / 2; F.uv[i * 2 + 1] = y + h / 2; K.uv[i * 2] = w / 2 - x; K.uv[i * 2 + 1] = y + h / 2; i++;
    }
  }
}

/** All faces of a shape except sheets and reliefs, which are made elsewhere. */
export function facesOf(g: Geo): FaceMesh[] {
  switch (g.kind) {
    case 'slab': return slab(g.w, g.h, g.d, g.outline, g.bevel ?? Math.min(3, g.d / 2));
    case 'disc': return slab(2 * g.r, 2 * g.r, g.d, { round: true }, g.bevel ?? Math.min(6, g.d / 2));
    case 'box': return box([g.w, g.h, g.d], g.bevel ?? 4);
    case 'shell': return shell(g);
    case 'ring': return ring(g.r, g.w, g.thick);
    case 'lathe': return lathe(g);
    case 'tube': return tube(g);
    default: return [];
  }
}
