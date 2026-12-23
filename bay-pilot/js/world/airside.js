import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { GND_GLSL } from './ground.js';
import { SPAN_GLSL } from './runway.js';
import { Builder, V } from './builder.js';

// Everything between the runways: yellow lines that bend instead of breaking, holding
// positions, signs, lamps on their stems, PAPI units and the frames of the approach lights.
const hyp = Math.hypot, CELL = 640;

// a surveyed line with its corners rounded off
function rounded(p) {
  const q = [p[0]]; for (const b of p) { const a = q[q.length - 1]; if (hyp(b[0] - a[0], b[1] - a[1]) > 0.6) q.push(b); }
  const o = [q[0]]; for (let i = 1; i < q.length - 1; i++) {
    const a = q[i - 1], b = q[i], c = q[i + 1], l0 = hyp(b[0] - a[0], b[1] - a[1]), l1 = hyp(c[0] - b[0], c[1] - b[1]), turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
    if (turn < 0.015) { o.push(b); continue; } const r = Math.min(l0, l1) * 0.5, n = Math.max(2, Math.min(9, Math.ceil(turn / 0.08))), A = [b[0] + (a[0] - b[0]) * r / l0, b[1] + (a[1] - b[1]) * r / l0], C = [b[0] + (c[0] - b[0]) * r / l1, b[1] + (c[1] - b[1]) * r / l1];
    for (let j = 0; j <= n; j++) { const u = j / n, v = 1 - u; o.push([v * v * A[0] + 2 * u * v * b[0] + u * u * C[0], v * v * A[1] + 2 * u * v * b[1] + u * u * C[1]]); }
  }
  if (q.length > 1) o.push(q[q.length - 1]); return o;
}
const rel = (r, p) => [(p[0] - r.x0) * r.ux + (p[1] - r.z0) * r.uz, -(p[0] - r.x0) * r.uz + (p[1] - r.z0) * r.ux]; // along a runway and to its side
// the parts of a stretch that lie on no runway
function offRunway(a, b, R) {
  let P = [[0, 1]]; for (const r of R) { const [s0, t0] = rel(r, a), [s1, t1] = rel(r, b); let lo = 0, hi = 1;
    for (const [p, q, m, M] of [[s0, s1, -1, r.len + 1], [t0, t1, -r.w / 2 - 0.6, r.w / 2 + 0.6]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < m || p > M) { lo = 1; hi = 0; } } else { const u = (m - p) / d, v = (M - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } }
    if (lo < hi) P = P.flatMap(([c, d]) => [[c, Math.min(d, lo)], [Math.max(c, hi), d]].filter(q => q[1] - q[0] > 1e-4)); } return P;
}

const LINE_VERT = SURFACE + /* glsl */`
in vec3 position; in vec4 aN; in float aU; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uThinK; out vec3 vRel; out vec2 vU; flat out float vK;
void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; float d=length(r),h=aN.w>.5?1.:max(.36,d*uThinK*2.); if(aN.w<.5) r.xz+=aN.xy*aN.z*h; r.y+=.03+d*7e-4; vRel=r; vU=vec2(aN.z*h,aU); vK=aN.w; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }`;
const LINE_FRAG = SURFACE + GND_GLSL + SPAN_GLSL + /* glsl */`
in vec3 vRel; in vec2 vU; flat in float vK; out vec4 o; uniform float uRim;
void main(){
  float dist=length(vRel); vec2 p=uCam.xz+vRel.xz,dx=dFdx(p),dy=dFdy(p),w=max(abs(dFdx(vU))+abs(dFdy(vU)),vec2(1e-3)); float fp=sqrt(length(dx)*length(dy)+1e-6),k=smoothstep(1.,.15,fp)*uGnd,y,b;
  if(vK<.5){ y=lineCov(vU.x,.10,w.x); b=lineCov(vU.x,.25,w.x)*uRim; }
  else { float x=vU.x; y=sp(x,-1.05,-.75,w.x)+sp(x,-.45,-.15,w.x)+(sp(x,.15,.45,w.x)+sp(x,.75,1.05,w.x))*pl(vU.y,1.8,.9,w.y); b=sp(x,-1.3,1.3,w.x)*uRim; }
  vec4 n=texture(tNoise,p*.37); vec4 g=vec4(1.,.5,0.,0.); if(k>0.) g=gnd(G_ASPHALT,p/6.5,dx/6.5,dy/6.5);
  y*=mix(.92,smoothstep(.22,.46,n.a*.45+n.g*.25+g.g*.32),k); float al=max(y,b*.78); if(al<.004) discard; vec3 a=mix(vec3(.030),vec3(.60,.385,.035)*(.80+.3*n.r)*mix(1.,g.r,.35*k),clamp(y/al,0.,1.))*mix(1.,.65,uWet),N=vec3(0.,1.,0.);
  vec3 c=a*(uSunCol/PI*max(uSunDir.y,0.)*sunShadow(vRel,N)*cloudShade(vRel)+skyIrr(N)); o=vec4(aerial(c,vRel),al);
}`;
const PAINT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide };

// all signs of the bay on one picture: runway pairs white on red, thousands of feet left white on black
function signSheet(texts) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), at = {}; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111'; g.fillRect(0, 0, 1024, 512);
  const put = (t, x, y, w, h, bg, size) => { g.fillStyle = bg; g.fillRect(x, y, w, h); g.strokeStyle = '#e9e9e4'; g.font = `700 ${size}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`; g.save(); g.translate(x + w / 2, y + h / 2 + size * 0.05); const m = g.measureText(t).width; g.scale(Math.min(1.25, (w - 22) / m), 1); g.lineWidth = 7; g.strokeStyle = '#1a0505'; g.strokeText(t, 0, 0); g.fillStyle = '#f7f6f0'; g.fillText(t, 0, 0); g.restore(); at[t] = [(x + 1) / 1024, 1 - (y + h - 1) / 512, (x + w - 1) / 1024, 1 - (y + 1) / 512]; };
  texts.forEach((t, i) => put(t, (i & 3) * 256, (i >> 2) * 80, 256, 80, '#b3141a', 66)); for (let i = 1; i <= 11; i++) put(String(i), (i - 1) * 80, 432, 80, 80, '#0c0c0c', 74);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return { t, at };
}
const SIGN = { vertexShader: SURFACE + 'in vec3 position,normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vN; out vec2 vT; void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; vRel=r; vN=normal; vT=uv; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }',
  fragmentShader: SURFACE + 'in vec3 vRel,vN; in vec2 vT; out vec4 o; uniform sampler2D tSign; void main(){ vec3 N=normalize(vN),a=pow(texture(tSign,vT).rgb,vec3(2.2))*.85; vec3 c=a*(uSunCol/PI*max(dot(N,uSunDir),0.)*sunShadow(vRel,N)*cloudShade(vRel)+skyIrr(N))+a*uNight*.5; o=vec4(aerial(c,vRel),1.); }' };

// lamps on stems, one model for many places
const stem = (globe, tall) => { const b = new Builder(); b.color(0xc99a1c, 1); b.lathe(0, 0, [[0.055, -0.1], [0.055, tall - 0.14], [0.11, tall - 0.12]], 6); b.color(globe, 5); b.lathe(0, 0, [[0.1, tall - 0.12], [0.09, tall - 0.01], [0, tall + 0.03]], 6); return b; };
const papi = () => { const b = new Builder(); b.color(0xe06a1e, 1); b.box(0, 0.5, 0, 0.95, 0.42, 1.25); b.color(0x20262a, 3); b.box(0, 0.58, 0.63, 0.74, 0.24, 0.02); b.color(0x8c9296, 1); for (const x of [-0.35, 0.35]) for (const z of [-0.45, 0.45]) b.box(x, -0.2, z, 0.06, 0.72, 0.06); return b; };
// frame of a bar of approach lights w metres wide, its lamps at the height of the origin (the piers beside them come with the map)
const frame = (w, n) => { const b = new Builder(); b.color(0xb9bfc0, 1); b.box(0, -0.28, 0, w + 0.5, 0.16, 0.16); const k = Math.max(2, Math.round(w / 6)); for (let i = 0; i < k; i++) { const x = (i / (k - 1) - 0.5) * w * 0.86; b.box(x, -5.4, 0, 0.16, 5.2, 0.16); b.beam(V(x, -1.4, 0), V(x + (i ? -1 : 1) * 1.1, -0.3, 0), 0.08, 0.08); } for (let i = 0; i < n; i++) { const x = n < 2 ? 0 : (i / (n - 1) - 0.5) * w; b.color(0x3b4043, 1); b.box(x, -0.13, -0.05, 0.24, 0.24, 0.26); b.color(0xf1efe2, 5); b.box(x, -0.1, 0.085, 0.19, 0.18, 0.02); } return b; };

export class Airside {
  constructor(engine, S, texts) { this.e = engine; this.S = S; this.sheet = signSheet(texts); this.items = []; this.lines = { rim: null, plain: null }; }
  lineMat(rim) { return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ uThinK: U.uThinK, tGnd: U.tGnd, uGnd: U.uGnd, uRim: { value: rim } }), vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, ...PAINT }); }
  many(model, list, o) { const C = new Map(); for (const q of list) { const k = Math.floor(q[0] / CELL) * 1e5 + Math.floor(q[2] / CELL); (C.get(k) || C.set(k, []).get(k)).push(q); } for (const l of C.values()) this.S.addMany(model(), l, o); }
  // R: runways {x0, z0, ux, uz, len, w, a, b}; list: taxi routes [is it a taxiway, x, z, x, z, ...]; L takes the lamps
  add(icao, R, list, ground, L) {
    const big = icao === 'KSFO' || icao === 'KOAK', half = big ? 11.5 : 6.5, cells = new Map(), holds = [], blue = [];
    const mesh = (x, z) => { const k = Math.floor(x / 1400) * 1e5 + Math.floor(z / 1400); let m = cells.get(k); if (!m) cells.set(k, m = { ox: x, oz: z, p: [], n: [], u: [], i: [] }); return m; };
    const strip = c => { // one unbroken line through the points c
      if (c.length < 2) return; let m = null, u = 0; for (let i = 0; i < c.length; i++) { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) u += hyp(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
        const put = m => { const y = ground(c[i][0], c[i][1]); for (const s of [-1, 1]) { m.p.push(c[i][0] - m.ox, y, c[i][1] - m.oz); m.n.push(nx, nz, s, 0); m.u.push(u); } return m.u.length; }, now = mesh(c[i][0], c[i][1]);
        if (!m) { m = now; put(m); } else { const v = put(m); m.i.push(v - 4, v - 3, v - 1, v - 4, v - 1, v - 2); if (now !== m) { m = now; put(m); } } } };
    for (const q of list) {
      const pts = []; for (let i = 1; i < q.length - 1; i += 2) pts.push([q[i], q[i + 1]]); if (pts.length < 2) continue; const c = rounded(pts); let chain = [], run = 12;
      for (let i = 0; i < c.length - 1; i++) { const a = c[i], b = c[i + 1], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue; const at = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        for (const [f, g] of offRunway(a, b, R)) { if (f > 0 || !chain.length) { strip(chain); chain = [at(f)]; } const n = Math.max(1, Math.ceil(l * (g - f) / 18)); for (let j = 1; j <= n; j++) chain.push(at(f + (g - f) * j / n)); if (g < 1) { strip(chain); chain = []; } }
        if (q[0]) { const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; run < l; run += 45) for (const t of [-half - 1.6, half + 1.6]) { const x = a[0] + ux * run - uz * t, z = a[1] + uz * run + ux * t; if (R.some(r => { const [s, d] = rel(r, [x, z]); return s > -8 && s < r.len + 8 && Math.abs(d) < r.w / 2 + 7; })) continue; const y = ground(x, z); L.push([x, y + 0.36, z, 0.12, 0.25, 1, 0.14, 0, 0.15]); blue.push([x, y, z, 0]); } run -= l; }
        // where the line comes within the holding distance of a runway
        for (const r of R) { const D = r.w > 50 ? 85 : r.w > 40 ? 62 : 38, [s0, t0] = rel(r, a), [s1, t1] = rel(r, b), u0 = Math.abs(t0) - D, u1 = Math.abs(t1) - D; if (u0 * u1 > 0 || t0 * t1 <= 0 || u0 === u1) continue; const f = u0 / (u0 - u1), s = s0 + (s1 - s0) * f; if (s < -45 || s > r.len + 45 || Math.abs(t1 - t0) / l < 0.42) continue; const [x, z] = at(f), k = u1 < 0 ? 1 : -1, d = [k * (b[0] - a[0]) / l, k * (b[1] - a[1]) / l];
          if (holds.some(h => hyp(h.x - x, h.z - z) < 30) || R.some(o => o !== r && Math.abs(rel(o, [x, z])[1]) < o.w / 2 + 14 && rel(o, [x, z])[0] > -20 && rel(o, [x, z])[0] < o.len + 20)) continue; holds.push({ x, z, d, r }); } }
      strip(chain);
    }
    for (const h of holds) { const m = mesh(h.x, h.z), [dx, dz] = h.d, v = m.u.length; for (const [a, b] of [[-1.3, -half], [-1.3, half], [1.3, half], [1.3, -half]]) { const x = h.x + dx * a - dz * b, z = h.z + dz * a + dx * b; m.p.push(x - m.ox, ground(x, z), z - m.oz); m.n.push(0, 0, a, 1); m.u.push(b); } m.i.push(v, v + 1, v + 2, v, v + 2, v + 3); }
    const mat = this.lines[big ? 'rim' : 'plain'] ||= this.lineMat(big ? 1 : 0);
    for (const m of cells.values()) { if (!m.i.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Float32Array(m.n), 4)); g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(m.u), 1)); g.setIndex(m.i); g.computeBoundingSphere(); g.boundingSphere.radius += 4; const o = new THREE.Mesh(g, mat); o.renderOrder = 7; this.e.scene.add(o); this.items.push({ m: o, x: m.ox, y: 0, z: m.oz, r: g.boundingSphere.radius + g.boundingSphere.center.length(), far: 5200 }); }
    this.many(() => stem(0x2f55d8, 0.36), blue, { far: 420, shadow: false }); this.signs(R, holds, ground, half);
  }
  signs(R, holds, ground, half) {
    const P = [], N = [], T = [], I = [], B = []; let ox = R[0].x0, oz = R[0].z0; const boxes = new Map();
    const board = (x, z, d, w, h, front, back) => { // d: the way somebody looks who reads it
      const y = ground(x, z), k = Math.floor(x / CELL) * 1e5 + Math.floor(z / CELL), yaw = Math.atan2(-d[0], -d[1]); let q = boxes.get(k); if (!q) boxes.set(k, q = { b: new Builder(), x, y, z }); const b = q.b; b.color(0x2b2e30, 1); b.box(x - q.x, y - q.y + 0.34, z - q.z, w + 0.1, h + 0.1, 0.2, yaw); b.color(0x9aa0a2, 1); const c = Math.cos(yaw), s = Math.sin(yaw); for (const e of [-0.36, 0.36]) b.box(x - q.x + c * w * e, y - q.y - 0.2, z - q.z - s * w * e, 0.08, 0.56, 0.08, yaw); b.color(0x8f8d86, 2); b.box(x - q.x, y - q.y - 0.25, z - q.z, w + 0.7, 0.3, 0.9, yaw);
      for (const [t, f] of [[front, 1], [back, -1]]) { if (!t) continue; const uv = this.sheet.at[t], nx = s * f, nz = c * f, rx = c * f, rz = -s * f, v = P.length / 3; for (const [a, e] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x + rx * a * w / 2 + nx * 0.108 - ox, y + 0.39 + e * h, z + rz * a * w / 2 + nz * 0.108 - oz); N.push(nx, 0, nz); T.push(a < 0 ? uv[0] : uv[2], e ? uv[3] : uv[1]); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); } };
    for (const h of holds) { const { r, d } = h, side = p => (p[0] - h.x) * d[1] - (p[1] - h.z) * d[0], A = side([r.x0, r.z0]), Z = side([r.x0 + r.ux * r.len, r.z0 + r.uz * r.len]), t = A > Z ? `${r.a}-${r.b}` : `${r.b}-${r.a}`; for (const e of [-1, 1]) { const o = (half + (r.w > 40 ? 6 : 4)) * e; board(h.x - d[1] * o, h.z + d[0] * o, d, 3.3, 0.95, t, null); } }
    for (const r of R) if (r.w > 40) for (let k = 1; k * 304.8 < r.len - 150; k++) { const s = k * 304.8, t = r.w / 2 + 19, n = Math.round((r.len - s) / 304.8); board(r.x0 + r.ux * s - r.uz * t, r.z0 + r.uz * s + r.ux * t, [r.ux, r.uz], 1.25, 1.25, n > 0 && n < 12 ? String(n) : null, k < 12 ? String(k) : null); }
    for (const q of boxes.values()) this.S.add(q.b, q.x, q.y, q.z, { far: 1500 }); if (!I.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2)); g.setIndex(I); g.computeBoundingSphere(); this.signMat ||= new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ tSign: { value: this.sheet.t } }), ...SIGN });
    const m = new THREE.Mesh(g, this.signMat); m.renderOrder = 1; this.e.scene.add(m); this.items.push({ m, x: ox, y: 0, z: oz, r: g.boundingSphere.radius + g.boundingSphere.center.length(), far: 1500 });
  }
  // lamps: runway edge lights; units: PAPI boxes; bars: [lamp list by width]
  fixtures(edge, units, bars) {
    this.many(() => stem(0xf4f1e4, 0.4), edge, { far: 620, shadow: false }); if (units.length) this.many(papi, units, { far: 1600 });
    for (const [w, n] of [[4.2, 5], [30.4, 20], [3, 3]]) { const l = bars.filter(q => q[4] === w); if (l.length) this.many(() => frame(w, n), l, { far: 5000 }); }
  }
  // passenger bridges from the terminal to the left front door, and what stands around a parked airliner
  bridges(gates, ground) {
    if (!gates.length) return; const b = new Builder(), ox = gates[0][0], oz = gates[0][1]; let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    gates.forEach(([x, z, h, off, wall], i) => { const s = Math.sin(h), c = Math.cos(h), y = ground(x, z), P = (a, e, f) => V(x - ox + c * a + s * f, y + e, z - oz - s * a + c * f), box = (a, e, f, w, t, l, yaw = 0) => { const p = P(a, 0, f); b.box(p.x, y + e, p.z, w, t, l, h + yaw); };
      if (off) { const zr = Math.min(wall - 2.6, 31), d0 = P(4.4, 4.45, 13.3), d1 = P(off, 4.95, zr), at = (t, up = 0) => V().lerpVectors(d0, d1, t).add(V(0, up, 0)), g = [0xc9cdcf, 0xbcc3c7, 0xd3d3cd][i % 3], strip = (p, q, w) => { b.color(0x26313a, 3); b.beam(p.clone().add(V(0, 0.28, 0)), q.clone().add(V(0, 0.28, 0)), w + 0.05, 0.62); };
        b.color(g, 1); b.beam(at(0.02), at(0.62), 2.6, 2.55); strip(at(0.12), at(0.5), 2.6); b.color(0xdadddd, 1); b.beam(at(0.5), at(0.97), 3, 2.95); strip(at(0.54), at(0.92), 3); b.color(0x8f979b, 1); b.beam(at(0.49), at(0.51), 3.1, 3.05);
        b.color(g, 1); box(4.1, 2.95, 13.3, 3, 3.05, 3.7); b.color(0x24282b, 2); box(2.35, 3, 13.3, 0.9, 2.85, 3.1); b.color(0x26313a, 3); box(4.1, 4.4, 15.17, 2.2, 0.9, 0.06); b.color(0xc9ced0, 1); box(4.1, 5.98, 13.3, 3.2, 0.14, 3.9);
        const q = at(0.24), n = V().subVectors(d1, d0).setY(0).normalize(); b.color(0x6d7478, 1); for (const e of [-1.45, 1.45]) { b.beam(V(q.x - n.z * e, y + 0.45, q.z + n.x * e), V(q.x - n.z * e, y + 3.35, q.z + n.x * e), 0.32, 0.32, V(n.x, 0, n.z)); b.color(0x17191b, 2); b.box(q.x - n.z * e, y, q.z + n.x * e, 0.42, 0.95, 0.95, Math.atan2(n.x, n.z)); b.color(0x6d7478, 1); } b.beam(V(q.x + n.z * 1.6, y + 0.75, q.z - n.x * 1.6), V(q.x - n.z * 1.6, y + 0.75, q.z + n.x * 1.6), 0.4, 0.4);
        b.color(0xb4babd, 1); b.lathe(d1.x, d1.z, [[2.15, y + 3.3], [2.15, y + 6.5], [0, y + 6.95]], 16); b.color(0x8b9194, 2); b.lathe(d1.x, d1.z, [[0.62, y - 0.3], [0.62, y + 3.3]], 12); const e = P(off, 4.95, wall + 0.8); b.color(g, 1); b.beam(d1, e, 2.9, 2.85); strip(d1, e, 2.9); }
      // a baggage train on the other side, a lorry at the galley door, cones round the wing tips
      if (R() < 0.8) { const a = -5.4 - R() * 2, f = 4.5 + R() * 3; b.color([0xd9b21f, 0xe8e6de, 0x3b6ea8][i % 3], 1); box(a, 0.35, f, 1.5, 0.75, 2.6); box(a, 1.1, f - 0.4, 1.4, 0.7, 0.9); b.color(0x191b1d, 2); for (const w of [-0.9, 0.9]) box(a, 0, f + w, 1.55, 0.55, 0.55); for (let k = 0; k < 2 + (i % 3); k++) { const g = f - 3.4 - k * 3.1; b.color(0x8d9498, 1); box(a, 0.4, g, 1.6, 0.12, 2.5); b.color([0x46515a, 0x7a5a3a, 0x31527c][(i + k) % 3], 0); box(a, 0.52, g, 1.45, 0.9 + R() * 0.5, 2.2); b.color(0x191b1d, 2); for (const w of [-0.8, 0.8]) box(a, 0, g + w, 1.5, 0.42, 0.42); } }
      if (R() < 0.7) { const f = R() < 0.5 ? 10.6 : -8.2; b.color(0xe9ebeb, 1); box(-6.6, 1.15, f, 6, 2.6, 2.5); b.color([0x2f5fa8, 0xc23a2e, 0x2b2e31][i % 3], 1); box(-10.6, 0.5, f, 1.9, 2.1, 2.4); b.color(0x26313a, 3); box(-11.58, 1.5, f, 0.06, 0.85, 2.1); b.color(0x191b1d, 2); for (const w of [-10.6, -5.4]) box(w, 0, f, 1, 0.95, 2.44); }
      b.color(0xe4571c, 0); for (const [a, f] of [[17.6, -8.6], [-17.6, -8.6], [0, 20.6], [7.2, 7.6], [-7.2, 7.6]]) { const p = P(a, 0, f); b.lathe(p.x, p.z, [[0.2, y], [0.05, y + 0.7]], 6); } });
    this.S.add(b, ox, 0, oz, { far: 4200 });
  }
  update(cam) { for (const i of this.items) { i.m.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); i.m.visible = i.m.position.length() < i.far + i.r; } }
}
