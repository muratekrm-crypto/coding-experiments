import * as THREE from '../../vendor/three.min.js';
import { env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';

// Cars, vans, pickups, trucks and buses: a body lofted through cross sections, a cabin with pillars
// and glass, wheels and lamps. All of them lie in one texture that the vertex shader reads, so a
// thousand cars of every sort are three draw calls: those near the eye, simple ones further off, and
// far away no more than a body, a cabin and a dark strip where the wheels are.
// Part: 0 paint, 1 glass, 2 rubber and plastic, 3 head lamp, 4 tail lamp, 5 metal, 6 white box.
export const SORT = { sedan: 0, hatch: 1, suv: 2, van: 3, pickup: 4, truck: 5, bus: 6 };
const S = [
  { w: .91, b: [[2.36, .76, .36, .60], [2.25, .90, .25, .71], [1.9, .98, .22, .80], [.95, 1, .20, .93], [-1.35, 1, .20, 1], [-2, .98, .24, 1.02], [-2.28, .93, .28, .98], [-2.37, .83, .40, .86]], c: [1.02, .92, .16, -.95, -1.74, 1], r: 1.44, k: .74, ax: [1.42, -1.38] },
  { w: .89, b: [[2.1, .76, .36, .62], [2, .90, .25, .75], [1.7, .98, .22, .85], [.85, 1, .20, .97], [-1.6, 1, .20, 1], [-2, .97, .24, 1], [-2.1, .88, .38, .92]], c: [.98, .95, .22, -1.35, -2.02, 1], r: 1.5, k: .77, ax: [1.3, -1.28] },
  { w: .96, b: [[2.38, .79, .42, .74], [2.27, .92, .30, .91], [1.9, .99, .26, 1.01], [1, 1, .25, 1.1], [-1.9, 1, .25, 1.12], [-2.28, .97, .30, 1.1], [-2.39, .88, .42, 1.02]], c: [1.14, 1.08, .32, -1.72, -2.31, 1.11], r: 1.74, k: .81, ax: [1.44, -1.42], h: .37 },
  { w: 1, b: [[2.76, .82, .42, .85], [2.62, .94, .30, 1.06], [2.3, .99, .28, 1.2], [1.75, 1, .28, 1.3], [-2.6, 1, .28, 1.3], [-2.76, .98, .36, 1.3]], c: [2, 1.27, 1.14, -2.6, -2.74, 1.3], r: 2.3, k: .89, ax: [1.85, -1.75], h: .37, blind: .42 },
  { w: 1, b: [[2.86, .84, .50, .86], [2.72, .95, .36, 1.05], [2.3, 1, .32, 1.13], [1.35, 1, .30, 1.18], [-2.75, 1, .34, 1.2], [-2.86, .97, .44, 1.16]], c: [1.46, 1.16, .72, -.55, -.80, 1.18], r: 1.88, k: .83, ax: [1.82, -1.78], h: .40, bed: 1 },
  { w: 1.08, b: [[3.9, .86, .5, 1.0], [3.8, .96, .4, 1.3], [3.4, 1, .38, 1.45], [2.1, 1, .38, 1.5], [2.05, .8, .5, .95], [-3.9, .8, .55, .95]], c: [3.42, 1.42, 3.0, 2.15, 2.06, 1.48], r: 2.35, k: .9, ax: [2.95, -2.3], h: .47, box: [1.95, -4, 1, 3.4, 1.2] },
  { w: 1.28, b: [[6.1, .95, .45, 1.25], [6.05, 1, .35, 1.3], [-6, 1, .35, 1.3], [-6.1, .96, .45, 1.25]], c: [6.08, 1.28, 5.95, -5.95, -6.08, 1.28], r: 3.05, k: .95, ax: [3.6, -2.7], h: .5, bus: 1 },
];
function model(q, near) { // near: true all of it, false simple, null a few pixels wide
  const T = [], tri = (a, b, c, m, o) => { let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n); if (l < 1e-7) return; const g = [(a[0] + b[0] + c[0]) / 3 - o[0], (a[1] + b[1] + c[1]) / 3 - o[1], (a[2] + b[2] + c[2]) / 3 - o[2]]; if (n[0] * g[0] + n[1] * g[1] + n[2] * g[2] < 0) { [b, c] = [c, b]; n = n.map(v => -v); } T.push([a, b, c, m, n.map(v => v / l), l]); };
  const quad = (a, b, c, d, m, o) => { tri(a, b, c, m, o); tri(a, c, d, m, o); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // a face a b c d cut into panes: us along a-b, vs along a-d
  const pane = (a, b, c, d, us, vs, mat, o) => { const P = (u, v) => mix(mix(a, b, u), mix(d, c, u), v); for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) quad(P(us[i], vs[j]), P(us[i + 1], vs[j]), P(us[i + 1], vs[j + 1]), P(us[i], vs[j + 1]), mat(i, j), o); };
  if (near === null) {
    const w = q.w, z0 = q.b[0][0], z1 = q.b[q.b.length - 1][0], [zA, yA, zB, zC, zD, yD] = q.c, y = q.r, y0 = .40, h = (yA + yD) / 2, r = q.w * q.k, g = q.blind ? 0 : 1;
    const hull = (x0, x1, a0, b0, a1, b1, lo, hi, m) => { const o = [0, (lo + hi) / 2, (a0 + b0) / 2], p = (s, z, x, y) => [s * x, y, z]; quad(p(-1, a0, x0, lo), p(1, a0, x0, lo), p(1, a1, x1, hi), p(-1, a1, x1, hi), m[0], o); quad(p(-1, b0, x0, lo), p(1, b0, x0, lo), p(1, b1, x1, hi), p(-1, b1, x1, hi), m[1], o); for (const s of [-1, 1]) quad(p(s, a0, x0, lo), p(s, b0, x0, lo), p(s, b1, x1, hi), p(s, a1, x1, hi), m[2], o); if (m[3] !== undefined) quad(p(-1, a1, x1, hi), p(1, a1, x1, hi), p(1, b1, x1, hi), p(-1, b1, x1, hi), m[3], o); };
    hull(w * .93, w * .93, z0 - .5, z1 + .5, z0 - .5, z1 + .5, .06, y0, [2, 2, 2]); hull(w, w, z0, z1, z0 - .1, z1 + .06, y0, h, [0, 0, 0, 0]); if (q.bus) { hull(w, w, zA, zD, zA, zD, h, 2.4, [1, 1, 1]); hull(w, r, zA, zD, zB, zC, 2.4, y, [0, 0, 0, 6]); } else hull(w * .94, r, zA, zD, zB, zC, h, y, [1, g, g, 0]); if (q.box) hull(q.box[4], q.box[4], q.box[0], q.box[1], q.box[0], q.box[1], q.box[2], q.box[3], [6, 6, 6, 6]);
  } else {
  const W = q.w, ring = ([z, f, y0, y1]) => { const w = W * f, h = y1 - y0; return near ? [[-w * .94, y0, z], [-w, y0 + h * .28, z], [-w, y0 + h * .72, z], [-w * .94, y1 - h * .06, z], [-w * .66, y1, z], [w * .66, y1, z], [w * .94, y1 - h * .06, z], [w, y0 + h * .72, z], [w, y0 + h * .28, z], [w * .94, y0, z]] : [[-w, y0, z], [-w, y1 - h * .12, z], [-w * .8, y1, z], [w * .8, y1, z], [w, y1 - h * .12, z], [w, y0, z]]; };
  const B = near || q.bus || q.box ? q.b : [q.b[0], q.b[2], q.b[q.b.length - 3], q.b[q.b.length - 1]], R = B.map(ring), n = R[0].length;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n - 1; j++) { const o = [0, .55, (R[i][0][2] + R[i + 1][0][2]) / 2]; quad(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j], 0, o); }
  for (const [r, s] of [[R[0], 1], [R[R.length - 1], -1]]) for (let j = 1; j < n - 1; j++) tri(r[0], r[j], r[j + 1], near || q.bus ? 0 : 0, [0, .6, r[0][2] - s]);
  // cabin
  const [zA, yA, zB, zC, zD, yD] = q.c, wb = W * .95, wr = W * q.k, y = q.r, o = [0, 1, (zB + zC) / 2], P = (s, z, w, h) => [s * w, h, z];
  const yb = z => yA + (yD - yA) * (zA - z) / (zA - zD), e = near ? .07 : .02;
  for (const s of [-1, 1]) {
    const a = P(s, zA, wb, yA), b = P(s, zD, wb, yD), c = P(s, zC, wr, y), d = P(s, zB, wr, y), g0 = P(s, zB, wb, yb(zB)), g1 = P(s, zC, wb, yb(zC));
    if (q.bus) { pane(g0, g1, c, d, [0, 1], [0, .12, .62, 1], (i, j) => j === 1 ? 1 : 0, o); tri(a, g0, d, 0, o); tri(g1, b, c, 0, o); continue; }
    tri(a, g0, d, near ? 1 : 1, o); tri(g1, b, c, q.blind ? 0 : near ? 0 : 1, o);
    const cut = q.blind || (q.bed || q.box ? 0 : .47); pane(g0, g1, c, d, cut ? [0, near ? .04 : .001, cut, cut + .06, near ? .95 : .999, 1] : [0, .05, .93, 1], [0, 1 - e * 1.6, 1], (i, j) => j || i === 0 || i === 4 || (cut ? i === 2 || (q.blind && i === 3) : i === 2) ? 0 : 1, o);
  }
  const m = near ? .055 : .001;
  pane(P(-1, zA, wb, yA), P(1, zA, wb, yA), P(1, zB, wr, y), P(-1, zB, wr, y), [0, m, 1 - m, 1], [0, .94, 1], (i, j) => i === 1 && !j ? 1 : 0, o);
  pane(P(-1, zD, wb, yD), P(1, zD, wb, yD), P(1, zC, wr, y), P(-1, zC, wr, y), [0, .08, .92, 1], [0, .12, .9, 1], (i, j) => i === 1 && j === 1 && !q.blind ? 1 : 0, o);
  if (near) { const u = P(-1, zB, wr, y), v = P(1, zB, wr, y), g = P(1, zC, wr, y), h = P(-1, zC, wr, y), lift = p => [p[0] * .8, p[1] + .035, p[2] + (p[2] > (zB + zC) / 2 ? -.12 : .12)], [u2, v2, g2, h2] = [u, v, g, h].map(lift); quad(u2, v2, g2, h2, q.bus ? 6 : 0, o); quad(u, v, v2, u2, 0, o); quad(v, g, g2, v2, 0, o); quad(g, h, h2, g2, 0, o); quad(h, u, u2, h2, 0, o); } else quad(P(-1, zB, wr, y), P(1, zB, wr, y), P(1, zC, wr, y), P(-1, zC, wr, y), 0, o);
  if (q.bed) { const z0 = zD - .12, z1 = q.b[q.b.length - 2][0] + .05, f = W * .84, t = 1.205; quad([-f, t, z0], [f, t, z0], [f, t, z1], [-f, t, z1], 2, [0, 0, z0]); }
  if (q.box) { const [z0, z1, y0, y1, w] = q.box, c = [0, 2, (z0 + z1) / 2], p = [[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1], [-w, y1, z0], [w, y1, z0], [w, y1, z1], [-w, y1, z1]]; for (const [a, b, d, g] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) quad(p[a], p[b], p[d], p[g], 6, c); }
  // wheels
  const r = q.h || .33, N = near ? 12 : 6; for (const s of [-1, 1]) for (const z of q.ax) {
    const X = s * (W + .012), o2 = [s * (W - 1), r, z], C = (k, f, x) => { const a = (k + .5) / N * 6.28318; return [x, r + Math.sin(a) * r * f, z + Math.cos(a) * r * f]; };
    if (near) for (let k = 0; k < N; k++) { tri([X - s * .008, r, z], C(k, 1.16, X - s * .008), C(k + 1, 1.16, X - s * .008), 2, o2); tri([X + s * .02, r, z], C(k, .62, X + s * .02), C(k + 1, .62, X + s * .02), 5, o2); quad(C(k, 1, X), C(k + 1, 1, X), C(k + 1, 1, X - s * .24), C(k, 1, X - s * .24), 2, [X - s * .1, r, z]); quad(C(k, 1, X + s * .012), C(k + 1, 1, X + s * .012), C(k + 1, .62, X + s * .02), C(k, .62, X + s * .02), 2, o2); }
    else for (let k = 1; k < N - 1; k++) tri(C(0, 1.1, X), C(k, 1.1, X), C(k + 1, 1.1, X), 2, o2);
  }
  // lamps, grille, bumpers, plates
  const f0 = q.b[0], f1 = q.b[1], l0 = q.b[q.b.length - 1], l1 = q.b[q.b.length - 2], at = (a, b, sx, h) => { const y0 = a[2] + (a[3] - a[2]) * h, w = W * a[1]; return [sx * w, y0, a[0]]; };
  const face = (a, dir, x0, x1, h0, h1, m) => { const w = W * a[1], y0 = a[2] + (a[3] - a[2]) * h0, y1 = a[2] + (a[3] - a[2]) * h1, z = a[0] + dir * .012; quad([x0 * w, y0, z], [x1 * w, y0, z], [x1 * w, y1, z], [x0 * w, y1, z], m, [0, y0, z - dir]); };
  for (const s of [-1, 1]) { face(f0, 1, s * .62, s * 1.02, .52, .92, 3); face(l0, -1, s * .60, s * 1.02, .55, .95, 4); }
  if (near) {
    face(f0, 1, -.56, .56, .45, .9, 2); face(f0, 1, -.95, .95, .0, .3, 2); face(l0, -1, -.95, .95, 0, .28, 2); face(l0, -1, -.2, .2, .5, .8, 6);
    for (const s of [-1, 1]) { const a = [W * f0[1] * s, f0[2] + (f0[3] - f0[2]) * .55, f0[0]], b = [W * f1[1] * s, f1[2] + (f1[3] - f1[2]) * .62, f1[0]], c = [W * f1[1] * s, f1[2] + (f1[3] - f1[2]) * .9, f1[0]], d = [W * f0[1] * s, f0[2] + (f0[3] - f0[2]) * .92, f0[0]], k = p => [p[0] * 1.012, p[1], p[2] + .012]; quad(k(a), k(b), k(c), k(d), 3, [0, .6, f1[0]]); const a2 = [W * l0[1] * s, l0[2] + (l0[3] - l0[2]) * .55, l0[0]], b2 = [W * l1[1] * s, l1[2] + (l1[3] - l1[2]) * .62, l1[0]], c2 = [W * l1[1] * s, l1[2] + (l1[3] - l1[2]) * .92, l1[0]], d2 = [W * l0[1] * s, l0[2] + (l0[3] - l0[2]) * .95, l0[0]], k2 = p => [p[0] * 1.012, p[1], p[2] - .012]; quad(k2(a2), k2(b2), k2(c2), k2(d2), 4, [0, .6, l1[0]]);
      if (!q.bus) { const z = zA - .22, x = s * (W + .02), y0 = yA + .02; quad([x, y0, z], [x + s * .2, y0, z - .02], [x + s * .2, y0 + .16, z - .02], [x, y0 + .16, z], 2, [x, y0, z - 1]); quad([x, y0, z - .1], [x + s * .2, y0, z - .1], [x + s * .2, y0 + .16, z - .1], [x, y0 + .16, z - .1], 1, [x, y0, z + 1]); quad([x, y0 + .16, z], [x + s * .2, y0 + .16, z - .02], [x + s * .2, y0 + .16, z - .1], [x, y0 + .16, z - .1], 0, [x, y0, z]); } }
  }
  }
  // the shade under a car, for those too far off to throw a shadow of their own
  if (!near) { const w = q.w + .16, a = q.b[0][0] + .14, b = q.b[q.b.length - 1][0] - .14; quad([-w, .035, a], [w, .035, a], [w, .035, b], [-w, .035, b], 2, [0, -1, 0]); }
  // smooth normals over soft edges of the same part
  const at2 = new Map(), key = p => Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500); for (const t of T) for (let i = 0; i < 3; i++) { const k = key(t[i]); let l = at2.get(k); if (!l) at2.set(k, l = []); l.push(t); }
  const out = []; for (const t of T) for (let i = 0; i < 3; i++) { let x = 0, y2 = 0, z = 0; for (const u of at2.get(key(t[i]))) if ((u[3] === t[3] || (u[3] < 2 && t[3] < 2)) && u[4][0] * t[4][0] + u[4][1] * t[4][1] + u[4][2] * t[4][2] > .62) { x += u[4][0] * u[5]; y2 += u[4][1] * u[5]; z += u[4][2] * u[5]; } const l = Math.hypot(x, y2, z) || 1; out.push(t[i][0], t[i][1], t[i][2], t[3], x / l, y2 / l, z / l, 0); }
  return out;
}
let tex = null, count = [0, 0, 0], first = [0, 0, 0]; const TW = 1024;
function models() {
  if (tex) return; const M = [true, false, null].map(n => S.map(q => model(q, n))); count = M.map(l => Math.max(...l.map(a => a.length / 8))); let o = 0; first = M.map((l, i) => { const f = o; o += count[i] * 2 * l.length; return f; });
  const d = new Float32Array(Math.ceil(o / TW) * TW * 4); M.forEach((l, i) => l.forEach((a, k) => d.set(a, (first[i] + k * count[i] * 2) * 4))); tex = new THREE.DataTexture(d, TW, d.length / 4 / TW, THREE.RGBAFormat, THREE.FloatType); tex.internalFormat = 'RGBA32F'; tex.needsUpdate = true;
}

const VERT = SURFACE + /* glsl */`
in vec4 aPos,aTint; uniform mat4 viewMatrix,projectionMatrix; uniform highp sampler2D tCar; uniform ivec2 uCar; uniform vec3 uOff; uniform float uGrow; out vec3 vRel,vN,vC; flat out int vM;
void main(){ // aPos: place and heading; aTint: colour, then sort of car + pitch
  int k=int(aTint.a),i=uCar.x+(k*uCar.y+gl_VertexID)*2; vec4 p=texelFetch(tCar,ivec2(i%${TW},i/${TW}),0); vec3 n=texelFetch(tCar,ivec2((i+1)%${TW},(i+1)/${TW}),0).xyz; float a=fract(aTint.a)-.5,s=sin(a),c=cos(a),S=sin(aPos.w),C=cos(aPos.w);
  vec3 o=aPos.xyz+uOff,q=vec3(p.x,p.y*c+p.z*s,p.z*c-p.y*s)*(1.+length(o)*uGrow); n=vec3(n.x,n.y*c+n.z*s,n.z*c-n.y*s); vRel=vec3(C*q.x+S*q.z,q.y,-S*q.x+C*q.z)+o; vN=vec3(C*n.x+S*n.z,n.y,-S*n.x+C*n.z); vC=aTint.rgb; vM=int(p.w+.5);
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const FRAG = SURFACE + /* glsl */`in vec3 vRel,vN,vC; flat in int vM; out vec4 o; void main(){
#ifdef SHADOW
o=vec4(1.);
#else
  vec3 n=normalize(vN),V=-normalize(vRel),b=vC; float f0=.045,g=1.,sp=1.; if(vM==1){ b=vec3(.012,.015,.018); f0=.09; } else if(vM==2){ b=vec3(.016); f0=.03; g=.25; sp=.05; } else if(vM==3){ b=vec3(.62,.63,.62); f0=.10; } else if(vM==4){ b=vec3(.30,.012,.010); f0=.07; } else if(vM==5){ b=vec3(.30,.31,.32); f0=.35; g=.7; } else if(vM==6){ b=vec3(.66,.66,.64); g=.35; sp=.2; }
  float sh=sunShadow(vRel,n)*cloudShade(vRel),nv=max(dot(n,V),0.),F=f0+(1.-f0)*pow(1.-nv,5.); vec3 r=reflect(-V,n),lo=skyIrr(vec3(0.,1.,0.))*.16+uSunCol/PI*max(uSunDir.y,0.)*.10*sh,h=normalize(V+uSunDir); float ao=mix(.45,1.,smoothstep(-.6,.5,n.y));
  vec3 c=b*(uSunCol/PI*max(dot(n,uSunDir),0.)*sh+skyIrr(n)*ao); c+=mix(lo,skyMir(vec3(r.x,abs(r.y),r.z)),smoothstep(-.12,.14,r.y))*F*g; c+=uSunCol*sh*(pow(max(dot(n,h),0.),220.)*2.2+pow(max(dot(n,h),0.),24.)*.05)*sp; c+=b*vec3(1.,.75,.45)*uNight*.012; o=vec4(aerial(c,vRel),1.);
#endif
}`;

// a set of cars in three lists by distance. max: most cars in each, casts: the shadow maps each throws into
export class CarSet {
  constructor(engine, max, { grow = 0, casts = [], order = 3 } = {}) {
    models(); this.e = engine; this.off = { value: new THREE.Vector3() }; this.max = max; this.n = [0, 0, 0]; this.meshes = []; this.sh = [];
    const mat = (l, s) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ tCar: { value: tex }, uCar: { value: new Int32Array([first[l], count[l]]) }, uOff: this.off, uGrow: { value: grow } }), vertexShader: VERT, fragmentShader: FRAG, defines: s ? { SHADOW: 1 } : {}, side: s ? THREE.DoubleSide : THREE.FrontSide });
    this.b = max.map((m, l) => {
      const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(m * 8), 8).setUsage(THREE.DynamicDrawUsage), geo = v => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('aTint', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setDrawRange(0, count[v]); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(); return g; };
      const add = (scene, v, s) => { const o = new THREE.Mesh(geo(v), mat(v, s)); o.frustumCulled = false; o.renderOrder = order; o.visible = false; scene.add(o); return o; }; this.meshes.push(add(engine.scene, l, false)); this.sh.push((casts[l] || []).map(i => add(engine.shadows.c[i].scene, l ? 2 : 1, true))); return ib;
    });
  }
  begin() { this.n.fill(0); }
  // which list for a car d2 = distance² away, n: how far the full models reach
  static far(d2, n) { return d2 < n * n ? 0 : d2 < n * n * 9 ? 1 : 2; }
  put(l, x, y, z, h, r, g, b, a) { while (this.n[l] >= this.max[l]) if (++l > 2) return; const d = this.b[l].array, o = this.n[l]++ * 8; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = h; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a; }
  end() { for (let l = 0; l < 3; l++) { const n = this.n[l], v = n > 0; for (const m of [this.meshes[l], ...this.sh[l]]) { m.visible = v; m.geometry.instanceCount = n; } if (v) { this.b[l].clearUpdateRanges(); this.b[l].addUpdateRange(0, n * 8); this.b[l].needsUpdate = true; } } }
  hide() { for (let l = 0; l < 3; l++) for (const m of [this.meshes[l], ...this.sh[l]]) m.visible = false; }
}
// what is parked and driving in the Bay: white, black, greys, some blue and red
export const CARC = [[.72, .72, .71], [.70, .71, .72], [.62, .62, .60], [.025, .026, .028], [.032, .033, .036], [.05, .05, .054], [.13, .135, .14], [.17, .175, .18], [.36, .37, .38], [.42, .43, .44], [.03, .07, .17], [.06, .13, .27], [.30, .02, .018], [.24, .03, .03], [.05, .10, .075], [.38, .33, .26]];
export const CARC_GLSL = `const vec3 CARC[16]=vec3[16](${CARC.map(c => `vec3(${c.map(v => v.toFixed(3)).join(',')})`).join(',')});\n`;
// sedan, hatch, suv, van, pickup by a number 0-1
export const sortOf = t => t < .36 ? 0 : t < .53 ? 1 : t < .87 ? 2 : t < .93 ? 3 : 4;
