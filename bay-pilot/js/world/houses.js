import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { CLIP_GLSL } from './clipmap.js';
import { FACADE_GLSL } from './facades.js';
import { WALLS_GLSL } from './city.js';
import { DEPTH_FRAG } from '../render/shadows.js';
import { planes } from './blocks.js';

// The houses near the eye as full models, one mesh for each 128 m square of ground. The data worker
// builds them (housework.js); while a square is standing, city.js leaves its boxes out.
const CELL = 128, FILE = 8192, ACROSS = FILE / CELL;
const VERT = SURFACE + /* glsl */`
in vec4 aP,aN,aM; in vec2 aQ; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vNor; out vec2 vUv,vB; flat out uvec4 vM; flat out vec2 vC;
void main(){ vRel=(modelMatrix*vec4(aP.xyz/200.,1.)).xyz; vNor=aN.xyz; vUv=aQ/2048.; vB=vec2(aM.z*.5,aM.w/255.); vC=vRel.xz+uCam.xz+(aM.zw-128.)*.5; vM=uvec4(uint(aM.x+.5),uint(aM.y+.5),uint(int(floor(aP.w+.5))&65535),uint(aN.w+.5));
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const FRAG = SURFACE + CLIP_GLSL + FACADE_GLSL + WALLS_GLSL + /* glsl */`
in vec3 vRel,vNor; in vec2 vUv,vB; flat in uvec4 vM; flat in vec2 vC; out vec4 o; // vM: square, paint, number of the house, kind; vC: middle of the roof
void main(){
  vec3 N=normalize(vNor),V=-normalize(vRel),w=uCam+vRel,col; vec2 gx=dFdx(vUv),gy=dFdy(vUv),dx=dFdx(vRel.xz),dy=dFdy(vRel.xz); vec3 ex=dFdx(vRel),ey=dFdy(vRel); int k=int(vM.x),kind=int(vM.w); float sh=dot(N,uSunDir)>-.05?sunShadow(vRel,N)*cloudShade(vRel):0.;
  if(k>=31&&kind!=4){
    float red=0.; vec3 c=kind==3||kind==2?roofTone(w,dx,dy,vC,4.,kind==3,red):kind==5?vec3(.42,.17,.10):PAINT[vM.y&31u]; if(kind==3&&red>.45) k=35; float m=k==33?2.7:k==34?3.2:k==35?2.6:k==32?5.:k==31?3.:4.;
    vec3 T=ex*gy.y-ey*gx.y; T-=N*dot(T,N); float l=length(T); T=l>1e-9?T/l*sign(gx.x*gy.y-gy.x*gx.y+1e-20):vec3(1.,0.,0.); col=roofLit(N,T,c,k,vUv*m,gx*m,gy*m,sh,1.);
  } else {
    Skin s; s.k=float(k); s.uv=vUv; s.sc=vec2(1.); s.paint=vM.y>31u?vec3(1.):PAINT[vM.y]; s.tint=kind==4?vec3(.46,.33,.22):vec3(1.); s.flip=kind==1?0.:sign(gx.x*gy.y-gy.x*gx.y)*sign(dot(cross(ex,ey),N)); s.per=vec2(1.); s.win=vec2(0.);
    if(k==20&&vM.y<32u) s.tint=vec3(.32,.34,.42); else if(k>=20&&k<31) s.tint=towerTone(vM.z); if(k==16) s.paint*=1.35; if(k<31){ vec4 P=LAP[k]; s.per=P.zw; s.win=floor(vUv*P.zw+P.xy); } col=wallLit(vRel,N,V,s,gx,gy,vB.x,sh,vM.z,k==20?1.2:1.); if(vB.y<.99) col*=vB.y;
  }
  o=vec4(aerial(col,vRel),1.);
}`;

export class Houses {
  constructor(e) {
    this.e = e; this.cells = new Map(); this.jobs = 0; this.left = 0; this.idx = new Map(); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; e.scene.add(this.group);
    const u = env({ tClip: U.tClip, uClip: U.uClip, tFacA: U.tFacA, tFacB: U.tFacB }), M = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VERT, fragmentShader: sh ? DEPTH_FRAG : FRAG, defines: sh ? { SHADOW: 1 } : {}, side: sh ? THREE.DoubleSide : THREE.FrontSide }); this.mat = M(false); this.smat = M(true);
    this.sh = e.shadows.c.slice(0, 3).map(c => { const g = new THREE.Group(); g.matrixAutoUpdate = false; c.scene.add(g); return g; }); this.index = [0, 0];
  }
  get pendingCount() { return this.jobs + this.left; }
  quads(n) { const big = n > 65536 ? 1 : 0; if (!this.index[big] || this.index[big].count < n * 1.5) { const q = big ? Math.ceil(n / 4 * 1.3) : 16384, a = new (big ? Uint32Array : Uint16Array)(q * 6); for (let i = 0; i < q; i++) { const o = i * 6, v = i * 4; a[o] = v; a[o + 1] = v + 1; a[o + 2] = v + 2; a[o + 3] = v; a[o + 4] = v + 2; a[o + 5] = v + 3; } this.index[big] = new THREE.BufferAttribute(a, 1); } return this.index[big]; }
  // which buildings of a file stand in which square; made once, when the eye comes near
  lists(key) {
    const old = this.idx.get(key), K = this.e.city.kinds; if (old && old.src === K.box.st.files.get(key)) return old; const r = { src: K.box.st.files.get(key) }, [fx, fz] = key.split(',').map(Number);
    for (const k of ['box', 'wall', 'roof']) {
      const f = K[k].st.files.get(key), n = f.count * 64, cell = new Uint16Array(n).fill(65535), start = new Uint32Array(ACROSS * ACROSS + 1), q = k === 'box' ? 1 / 32 : 1 / 16, b = k === 'box' ? 0 : 512;
      for (let i = 0; i < f.count; i++) { const cx = f.blocks[i * 10] - fx * FILE - b, cz = f.blocks[i * 10 + 1] - fz * FILE - b, m = f.blocks[i * 10 + 2]; for (let j = 0; j < m; j++) { const p = f.data[(i * 64 + j) * 4], u = Math.floor((cx + (p & 65535) * q) / CELL), v = Math.floor((cz + (p >>> 16) * q) / CELL); if (u >= 0 && v >= 0 && u < ACROSS && v < ACROSS) { cell[i * 64 + j] = v * ACROSS + u; start[v * ACROSS + u + 1]++; } } }
      for (let i = 0; i < ACROSS * ACROSS; i++) start[i + 1] += start[i]; const at = start.slice(), list = new Uint32Array(start[ACROSS * ACROSS]); for (let i = 0; i < n; i++) if (cell[i] !== 65535) list[at[cell[i]]++] = i; r[k] = { f, start, list };
    }
    this.idx.set(key, r); return r;
  }
  want(cx, cz, key) {
    const L = this.lists(key), fx = Math.floor(cx / ACROSS), fz = Math.floor(cz / ACROSS), c = (cz - fz * ACROSS) * ACROSS + cx - fx * ACROSS, a = { cx: (cx + .5) * CELL, cz: (cz + .5) * CELL }; let n = 0, lo = 1e9, hi = -1e9;
    for (const k of ['box', 'wall', 'roof']) { const { f, start, list } = L[k], out = new Uint32Array((start[c + 1] - start[c]) * 6); for (let i = start[c], o = 0; i < start[c + 1]; i++, o += 6) { const p = list[i], b = p >> 6; out[o] = f.blocks[b * 10]; out[o + 1] = f.blocks[b * 10 + 1]; for (let j = 0; j < 4; j++) out[o + 2 + j] = f.data[p * 4 + j]; if (k === 'box') { const y = (out[o + 4] & 65535) / 10 - 20; lo = Math.min(lo, y); hi = Math.max(hi, y); } else if (k === 'wall') { const y = (out[o + 4] & 65535) / 10 - 20; lo = Math.min(lo, y); hi = Math.max(hi, y + (out[o + 4] >>> 16) / 10); } } n += out.length; a[k] = out; }
    const s = { cx, cz, key, mesh: null, sh: [], ready: false }, id = cx + ',' + cz; this.cells.set(id, s); if (!n) { s.ready = s.empty = true; return; } a.y0 = Math.min(lo + 120, (lo + hi) / 2); this.jobs++;
    this.e.worker.run('houses', a).then(r => { if (this.cells.get(id) !== s) return; this.stand(s, a, r); }, () => { s.ready = s.empty = true; }).finally(() => this.jobs--);
  }
  stand(s, a, r) {
    s.ready = true; if (!r.n) { s.empty = true; this.mark(s, 255); return; } const g = new THREE.BufferGeometry(), put = (n, v, k) => { const t = new THREE.BufferAttribute(v, k); t.onUpload(function () { this.array = null; }); g.setAttribute(n, t); };
    put('aP', r.P, 4); put('aN', r.N, 4); put('aQ', r.Q, 2); put('aM', r.M, 4); g.setIndex(this.quads(r.n)); g.setDrawRange(0, r.n * 1.5); g.boundingSphere = new THREE.Sphere(); s.x = a.cx; s.y = a.y0; s.z = a.cz; s.lo = r.lo; s.hi = r.hi; s.n = r.n; s.r = r.far; s.geo = g;
    const make = (mat, to) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.scale.setScalar(r.k); to.add(m); return m; }; s.mesh = make(this.mat, this.group); s.mesh.renderOrder = 1; s.sh = this.sh.map(q => make(this.smat, q)); this.mark(s, 255);
  }
  mark(s, v) { const c = this.e.city; c.near[(s.cz & 63) * 64 + (s.cx & 63)] = v; c.nearTex.needsUpdate = true; }
  drop(id, s) { if (s.mesh) { this.mark(s, 0); this.group.remove(s.mesh); s.sh.forEach((m, i) => this.sh[i].remove(m)); s.geo.setIndex(null); s.geo.dispose(); } else if (s.empty) this.mark(s, 0); this.cells.delete(id); }
  update(dt, cam, e) {
    const R = e.q.houseR, far = R + 170, up = Math.max(0, cam.y - Math.max(0, e.terrain.height(cam.x, cam.z)) - 60) * .8, files = e.city.files; e.city.lim.value.w = (far + 200) ** 2;
    const dist = (cx, cz) => { const dx = Math.max(cx * CELL - cam.x, 0, cam.x - (cx + 1) * CELL), dz = Math.max(cz * CELL - cam.z, 0, cam.z - (cz + 1) * CELL); return Math.sqrt(dx * dx + dz * dz + up * up); };
    for (const [id, s] of this.cells) if (dist(s.cx, s.cz) > far || !files.has(s.key)) this.drop(id, s); for (const k of this.idx.keys()) if (!files.has(k)) this.idx.delete(k);
    const n = Math.ceil(R / CELL), u = Math.floor(cam.x / CELL), v = Math.floor(cam.z / CELL), L = []; this.left = 0; if (up < R) for (let z = v - n; z <= v + n; z++) for (let x = u - n; x <= u + n; x++) { const d = dist(x, z); if (d > R || this.cells.has(x + ',' + z)) continue; const key = Math.floor(x / ACROSS) + ',' + Math.floor(z / ACROSS); if (files.has(key)) L.push([d, x, z, key]); }
    this.left = L.length; L.sort((a, b) => a[0] - b[0]); for (const q of L) { if (this.jobs >= (e.warm ? 6 : 2)) break; this.want(q[1], q[2], q[3]); }
  }
  each(fr, cam, f) { const P = planes(fr); for (const s of this.cells.values()) { if (!s.mesh) continue; const x0 = s.x - s.r - cam.x, x1 = x0 + 2 * s.r, y0 = s.lo - 1 - cam.y, y1 = s.hi + 1 - cam.y, z0 = s.z - s.r - cam.z, z1 = z0 + 2 * s.r; let ok = true; for (let k = 0; k < 24 && ok; k += 4) ok = P[k] * (P[k] > 0 ? x1 : x0) + P[k + 1] * (P[k + 1] > 0 ? y1 : y0) + P[k + 2] * (P[k + 2] > 0 ? z1 : z0) + P[k + 3] >= 0; f(s, ok, s.x - cam.x, s.y - cam.y, s.z - cam.z); } }
  view(fr, cam) { this.each(fr, cam, (s, ok, x, y, z) => { s.mesh.visible = ok; s.mesh.position.set(x, y, z); }); }
  shadow(c, fr, cam) { if (c.i < 3) this.each(fr, cam, (s, ok, x, y, z) => { const m = s.sh[c.i]; m.visible = ok; m.position.set(x, y, z); }); }
}
