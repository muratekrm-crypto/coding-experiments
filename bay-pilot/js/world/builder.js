import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { DEPTH_FRAG } from '../render/shadows.js';

// Collects simple solids into one vertex-coloured mesh, plus a second mesh of
// thin tubes (cables, masts, rails) that never get thinner than about a pixel.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const MAT = { paint: 0, metal: 1, concrete: 2, glass: 3, tile: 4, glow: 5 };

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.pt = 0; this.t = { p: [], o: [], c: [] }; this.m = 0; this.col = [0.6, 0.6, 0.6]; this.flood = 0; this.tint = false; }   // tint: parts that take the colour of their instance
  color(hex, mat = 0, flood = 0) { this.col = typeof hex === 'number' ? [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255] : hex; this.m = mat; this.flood = flood; return this; }
  tri(a, b, c, na, nb, nc) {
    if (!na) { na = V().subVectors(b, a).cross(V().subVectors(c, a)); const l = na.length(); if (l < 1e-9) return this; na.multiplyScalar(1 / l); nb = nc = na; }
    for (const [q, n] of [[a, na], [b, nb], [c, nc]]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col[0], this.col[1], this.col[2], (this.m + this.flood * 8 + (this.tint ? 128 : 0)) / 255); this.k.push(this.pt); } return this;
  }
  part(i) { this.pt = i; return this; } // moving part the next triangles belong to
  quad(a, b, c, d) { return this.tri(a, b, c).tri(a, c, d); }
  // box from eight corners: bottom ring then top ring, both counter-clockwise seen from above
  hexa(b, t, bottom = true) { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(b[i], b[j], t[j], t[i]); } this.quad(t[0], t[1], t[2], t[3]); if (bottom) this.quad(b[3], b[2], b[1], b[0]); return this; }
  // axis box; yaw turns +z towards (sin, cos)
  box(cx, y0, cz, w, h, d, yaw = 0, taper = 1, bottom = true) {
    const s = Math.sin(yaw), c = Math.cos(yaw), P = (x, y, z) => V(cx + c * x + s * z, y, cz - s * x + c * z), a = w / 2, b = d / 2, e = a * taper, f = b * taper;
    return this.hexa([P(-a, y0, b), P(a, y0, b), P(a, y0, -b), P(-a, y0, -b)], [P(-e, y0 + h, f), P(e, y0 + h, f), P(e, y0 + h, -f), P(-e, y0 + h, -f)], bottom);
  }
  // rectangular bar between two points
  beam(p, q, w, h, up = V(0, 1, 0)) {
    const d = V().subVectors(q, p).normalize(), r = V().crossVectors(d, up); if (r.lengthSq() < 1e-6) r.set(1, 0, 0); r.normalize(); const u = V().crossVectors(r, d); r.multiplyScalar(w / 2); u.multiplyScalar(h / 2); const K = (o, a, b) => V().copy(o).addScaledVector(r, a).addScaledVector(u, b);
    const A = [K(p, -1, -1), K(p, 1, -1), K(p, 1, 1), K(p, -1, 1)], B = [K(q, -1, -1), K(q, 1, -1), K(q, 1, 1), K(q, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[j], A[i], B[i], B[j]); } this.quad(A[0], A[1], A[2], A[3]); return this.quad(B[3], B[2], B[1], B[0]);
  }
  tube(p, q, r, sides = 5) {
    const d = V().subVectors(q, p).normalize(), a = Math.abs(d.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0), x = V().crossVectors(d, a).normalize(), y = V().crossVectors(x, d), T = this.t, dir = []; for (let i = 0; i < sides; i++) { const k = i / sides * 2 * Math.PI; dir.push(V().addScaledVector(x, Math.cos(k)).addScaledVector(y, Math.sin(k))); }
    const put = (o, i) => { T.p.push(o.x, o.y, o.z); T.o.push(dir[i].x, dir[i].y, dir[i].z, r); T.c.push(this.col[0], this.col[1], this.col[2], (this.m + this.flood * 8 + (this.tint ? 128 : 0)) / 255); };
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; put(p, i); put(q, i); put(q, j); put(p, i); put(q, j); put(p, j); } return this;
  }
  // surface of revolution about a vertical axis; profile = [[radius, y], ...] bottom to top
  lathe(cx, cz, prof, seg = 24, a0 = 0, a1 = Math.PI * 2, smooth = true) {
    const P = (r, y, a) => V(cx + r * Math.sin(a), y, cz + r * Math.cos(a));
    for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], sl = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / sl, nr = (y1 - y0) / sl;
      for (let k = 0; k < seg; k++) { const a = a0 + (a1 - a0) * k / seg, b = a0 + (a1 - a0) * (k + 1) / seg, A = P(r0, y0, a), B = P(r0, y0, b), C = P(r1, y1, b), D = P(r1, y1, a), N = q => V(nr * Math.sin(q), ny, nr * Math.cos(q)); if (smooth) { const na = N(a), nb = N(b); if (r0 > 1e-4) this.tri(A, B, C, na, nb, nb); if (r1 > 1e-4) this.tri(A, C, D, na, nb, na); } else { if (r0 > 1e-4) this.tri(A, B, C); if (r1 > 1e-4) this.tri(A, C, D); } } }
    return this;
  }
  // skin through closed rings of points (each ring: Vector3[]), smooth normals pointing away from the ring centres
  loft(R, caps = true, colorAt = null) {
    const m = R[0].length, C = R.map(r => r.reduce((a, q) => a.add(q), V()).multiplyScalar(1 / r.length)), N = R.map((r, i) => r.map((q, k) => { const du = V().subVectors(r[(k + 1) % m], r[(k + m - 1) % m]), dv = V().subVectors(R[Math.min(R.length - 1, i + 1)][k], R[Math.max(0, i - 1)][k]); if (du.lengthSq() < 1e-12) du.subVectors((R[i + 1] || R[i - 1])[(k + 1) % m], (R[i + 1] || R[i - 1])[(k + m - 1) % m]); const n = V().crossVectors(du, dv); if (n.lengthSq() < 1e-14) n.subVectors(q, C[i]); n.normalize(); return n; }));
    let s = 0; for (let i = 0; i < R.length; i++) for (let k = 0; k < m; k++) s += N[i][k].dot(V().subVectors(R[i][k], C[i])); const f = s < 0; if (f) for (const r of N) for (const n of r) n.multiplyScalar(-1);
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < m; k++) { const j = (k + 1) % m, a = R[i][k], b = R[i][j], c = R[i + 1][j], d = R[i + 1][k], na = N[i][k], nb = N[i][j], nc = N[i + 1][j], nd = N[i + 1][k]; if (colorAt) colorAt(this, i, k, a, c); if (f) this.tri(a, c, b, na, nc, nb).tri(a, d, c, na, nd, nc); else this.tri(a, b, c, na, nb, nc).tri(a, c, d, na, nc, nd); }
    if (caps) for (const [r, c, q] of [[R[0], C[0], R[1]], [R[R.length - 1], C[C.length - 1], R[R.length - 2]]]) { const o = V().subVectors(c, q[0].clone().add(q[m >> 1]).multiplyScalar(0.5)); for (let k = 0; k < m; k++) { const a = r[k], b = r[(k + 1) % m], n = V().subVectors(b, a).cross(V().subVectors(c, a)); if (n.lengthSq() < 1e-14) continue; if (n.dot(o) >= 0) this.tri(a, b, c); else this.tri(a, c, b); } } return this;
  }
  // wing between two chord sections: {le: Vector3, chord, t (thickness ratio), dir: chord direction, up}
  wing(A, B, n = 9, caps = true) {
    const prof = []; for (let i = 0; i <= n; i++) { const x = 0.5 - 0.5 * Math.cos(Math.PI * i / n); prof.push([x, 1]); } for (let i = n - 1; i > 0; i--) { const x = 0.5 - 0.5 * Math.cos(Math.PI * i / n); prof.push([x, -1]); }
    const ring = S => prof.map(([x, d]) => { const y = 5 * S.t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), cam = (S.cam ?? 0.02) * 4 * x * (1 - x); return S.le.clone().addScaledVector(S.dir, x * S.chord).addScaledVector(S.up, (y * d * (d < 0 ? 0.8 : 1) + cam) * S.chord); });
    return this.loft([ring(A), ring(B)], caps);
  }
  // upright prism over a ring [[x, z], ...] (any winding)
  prism(ring, y0, y1, cap = true, top = null) {
    let A = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; A += a[0] * b[1] - b[0] * a[1]; } const R = A > 0 ? ring.slice().reverse() : ring, T = top ? (A > 0 ? top.slice().reverse() : top) : R;
    for (let i = 0; i < R.length; i++) { const j = (i + 1) % R.length; this.quad(V(R[i][0], y0, R[i][1]), V(R[j][0], y0, R[j][1]), V(T[j][0], y1, T[j][1]), V(T[i][0], y1, T[i][1])); }
    if (cap) { const f = THREE.ShapeUtils.triangulateShape(T.map(q => new THREE.Vector2(q[0], -q[1])), []); for (const [a, b, c] of f) { const K = i => V(T[i][0], y1, T[i][1]); const e = (T[b][1] - T[a][1]) * (T[c][0] - T[a][0]) - (T[b][0] - T[a][0]) * (T[c][1] - T[a][1]); if (e >= 0) this.tri(K(a), K(b), K(c)); else this.tri(K(a), K(c), K(b)); } } return this;
  }
  build(mats, shadow) {
    const g = new THREE.Group(); const u8 = a => { const o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * 255))); return o; };
    if (this.p.length) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); const n = new Int8Array(this.n.length / 3 * 4); for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) { n[j] = this.n[i] * 127; n[j + 1] = this.n[i + 1] * 127; n[j + 2] = this.n[i + 2] * 127; n[j + 3] = this.k[i / 3]; } b.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); b.setAttribute('color', new THREE.BufferAttribute(u8(this.c), 4, true)); b.computeBoundingSphere(); const m = new THREE.Mesh(b, mats.solid); m.renderOrder = 1; g.add(m); if (shadow) { const s = new THREE.Mesh(b, mats.solidS); s.userData.shadow = true; shadow.push(s); } }
    if (this.t.p.length) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.t.p), 3)); b.setAttribute('aOff', new THREE.BufferAttribute(new Float32Array(this.t.o), 4)); b.setAttribute('color', new THREE.BufferAttribute(u8(this.t.c), 4, true)); b.computeBoundingSphere(); const m = new THREE.Mesh(b, mats.thin); m.renderOrder = 6; g.add(m); if (shadow) { const s = new THREE.Mesh(b, mats.thinS); shadow.push(s); } }
    this.p = this.n = this.c = this.k = null; this.t = null; return g;
  }
}

const VERT = thin => SURFACE + /* glsl */`
in vec3 position; in vec4 color; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec4 uRes; uniform float uThinK; ${thin ? 'in vec4 aOff;' : 'in vec4 normal;'}

#ifdef INST
in vec4 aInst;
#endif
#ifdef SIZE
in vec4 aSize; // width, height, length, colour 5-5-5
#endif
out vec3 vRel,vN,vL; out vec4 vC; flat out float vM; out float vA;
void main(){
  vA=1.;
#ifdef INST
  float is=sin(aInst.w),ic=cos(aInst.w); mat3 im=mat3(ic,0.,-is,0.,1.,0.,is,0.,ic); vec3 q=position;
#ifdef SIZE
  q*=aSize.xyz;
#endif
  vec4 r=modelMatrix*vec4(im*q+aInst.xyz,1.); mat3 nm=mat3(modelMatrix)*im;
#else
  vec4 r=modelMatrix*vec4(position,1.); mat3 nm=mat3(modelMatrix);
#endif
  ${thin ? `vec3 o=nm*aOff.xyz; float px=length(r.xyz)*uThinK, R=max(aOff.w,px); vA=clamp(aOff.w/R*1.35,0.,1.); r.xyz+=o*R; vN=o;` : `
#ifdef SIZE
  vN=nm*(normal.xyz/aSize.xyz);
#else
  vN=nm*normal.xyz;
#endif
`}
  vRel=r.xyz; vL=position; vC=color; float m=floor(color.a*255.+.5); if(m>127.){ m-=128.;
#ifdef SIZE
  vC.rgb*=vec3(floor(aSize.w/1024.),mod(floor(aSize.w/32.),32.),mod(aSize.w,32.))/31.;
#endif
  } vM=m;
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const FRAG = /* glsl */`
in vec3 vRel,vN,vL; in vec4 vC; flat in float vM; in float vA; out vec4 o; uniform float uFlood;
void main(){
  float flood=floor(vM/8.); int m=int(vM-flood*8.+.5); vec3 N=normalize(vN); float dist=length(vRel); vec3 V=-vRel/dist, alb=pow(max(vC.rgb,vec3(0.)),vec3(2.2)); if(!gl_FrontFacing) N=-N;
  float n=texture(tNoise,vL.xz*.02+vL.y*.013).r, n2=texture(tNoise,vec2(vL.x+vL.z,vL.y)*.11).g; float sp=0.,gl=30.; vec3 em=vec3(0.);
  if(m==0){ alb*=.9+.2*n; sp=.05; } else if(m==1){ alb*=.92+.16*n2; sp=.07; gl=36.; } else if(m==2) alb*=.72+.36*n+.14*n2; else if(m==4) alb*=.8+.3*n2;
  float sh=sunShadow(vRel,N)*cloudShade(vRel), ndl=max(dot(N,uSunDir),0.); vec3 amb=skyIrr(N); vec3 c=alb*(uSunCol/PI*ndl*sh+amb);
  if(m==3){ vec2 q=vec2(vL.x+vL.z,vL.y); vec3 R=reflect(-V,N); float F=.06+.94*pow(1.-max(dot(N,V),0.),5.); vec3 e=mix(skyMir(vec3(R.x,abs(R.y)+.01,R.z)),amb*.3,smoothstep(.1,-.1,R.y)); c=alb*amb*.7*(1.-F)+e*F+uSunCol*pow(max(dot(R,uSunDir),0.),600.)*30.*F*sh; float w=step(hash12(floor(q/vec2(2.6,3.6))+vC.r*77.),.30); c+=vec3(1.,.78,.5)*w*uNight*.13; }
  else if(m==5) c=alb*(.6*amb+uSunCol/PI*ndl*sh)+alb*uNight*1.4;
  else if(sp>0.){ vec3 H=normalize(V+uSunDir); c+=uSunCol*sh*ndl*sp*pow(max(dot(N,H),0.),gl)*(gl+8.)/25.; vec3 R=reflect(-V,N); c+=skyMir(vec3(R.x,abs(R.y),R.z))*sp*(.12+.88*pow(1.-max(dot(N,V),0.),5.)); }
  if(flood>0.) c+=alb*vec3(1.,.80,.56)*uNight*flood*.05*(.35+.65*max(-N.y*.6+.4,0.));
  o=vec4(aerial(c,vRel),vA);
#ifdef DITHER
  if(vA<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;
#endif
}`;
export const STRUCT_FRAG = SURFACE + FRAG;
export function structMaterials(q) {
  const u = env({ uRes: U.uRes, uThinK: U.uThinK, uFlood: { value: 1 } }), S = { SHADOW: 1 };
  const M = (thin, sh, inst, size) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VERT(thin), fragmentShader: sh ? DEPTH_FRAG : SURFACE + FRAG, defines: { ...(sh ? S : thin && !q.samples ? { DITHER: 1 } : {}), ...(inst ? { INST: 1 } : {}), ...(size ? { SIZE: 1 } : {}) }, side: THREE.DoubleSide, alphaToCoverage: thin && !sh && q.samples > 0 });
  const o = { solid: M(false, false), solidS: M(false, true), thin: M(true, false), thinS: M(true, true) }; o.solid.side = THREE.FrontSide; o.inst = M(false, false, true); o.instS = M(false, true, true); o.thinI = M(true, false, true); o.thinIS = M(true, true, true);
  o.solidZ = M(false, false, true, true); o.solidZS = M(false, true, true, true); o.thinZ = M(true, false, true, true); o.thinZS = M(true, true, true, true); return o;
}

// Static structures keep a double-precision origin and are placed relative to the camera every frame.
export class Structures {
  constructor(engine) { this.mats = structMaterials(engine.q); this.items = []; this.e = engine; }
  add(b, x, y, z, { far = 40000, shadow = true, minCascade = 1 } = {}) {
    const list = shadow ? [] : null, g = b.build(this.mats, list), it = { g, x, y, z, far, shadows: [], r: 0 }; for (const c of g.children) it.r = Math.max(it.r, c.geometry.boundingSphere.center.length() + c.geometry.boundingSphere.radius);
    this.e.scene.add(g); if (list) for (const c of this.e.shadows.c) { if (c.i < minCascade) continue; const s = new THREE.Group(); for (const m of list) s.add(new THREE.Mesh(m.geometry, m.material)); c.scene.add(s); it.shadows[c.i] = s; } this.items.push(it); return it;
  }
  // the same thing in many places: [x, y, z, heading], all within a few kilometres
  addMany(b, list, { far = 40000, shadow = true, minCascade = 1 } = {}) {
    const n = list.length, cx = list.reduce((a, q) => a + q[0], 0) / n, cz = list.reduce((a, q) => a + q[2], 0) / n, at = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => [q[0] - cx, q[1], q[2] - cz, q[3]])), 4), src = b.build(this.mats), g = new THREE.Group(), it = { g, x: cx, y: 0, z: cz, far, shadows: [], r: 0 }, reach = Math.max(...list.map(q => Math.hypot(q[0] - cx, q[2] - cz)));
    const cast = []; for (const c of src.children) { const o = new THREE.InstancedBufferGeometry(); for (const k in c.geometry.attributes) o.setAttribute(k, c.geometry.attributes[k]); o.setAttribute('aInst', at); const s = c.geometry.boundingSphere; it.r = reach + s.center.length() + s.radius; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, s.center.y, 0), it.r); const thin = c.material === this.mats.thin, m = new THREE.Mesh(o, thin ? this.mats.thinI : this.mats.inst); m.renderOrder = thin ? 6 : 1; g.add(m); cast.push(new THREE.Mesh(o, thin ? this.mats.thinIS : this.mats.instS)); }
    this.e.scene.add(g); if (shadow) for (const c of this.e.shadows.c) { if (c.i < minCascade) continue; const s = new THREE.Group(); for (const m of cast) s.add(new THREE.Mesh(m.geometry, m.material)); c.scene.add(s); it.shadows[c.i] = s; } this.items.push(it); return it;
  }
  update(dt, cam) { for (const i of this.items) { i.g.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); i.g.visible = i.g.position.lengthSq() < (i.far + i.r) ** 2; } }
  shadow(c, fr, cam) { for (const i of this.items) { const s = i.shadows[c.i]; if (s) { s.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); s.quaternion.copy(i.g.quaternion); s.visible = s.position.length() < c.R * 2 + i.r; } } }
}
export { V };
