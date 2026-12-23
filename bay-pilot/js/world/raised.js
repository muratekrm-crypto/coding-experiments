import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { DEPTH_FRAG } from '../render/shadows.js';
import { CLIP_GLSL } from './clipmap.js';
import { GROUND_GLSL } from './ground.js';
import { PAINT_GLSL } from './streets.js';
import { GRID } from './raiseddata.js';
import { abs } from '../core/worker.js';

// Freeway viaducts, overpasses and ramps: real decks at their real height, painted like any
// other street, on girders and columns, with the city below them.
const VERT = SURFACE + /* glsl */`
in vec3 position; in vec4 aN,aQ,aF; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vN; out vec4 vQ; flat out vec4 vF; flat out int vP; // vP: 0 road, 1 inside of the parapet, 2 outside, 3 underside, 4 girder, 5 column, 6 road laid over a big bridge
void main(){ vRel=(modelMatrix*vec4(position,1.)).xyz; vN=aN.xyz; vP=int(aN.w+.5); vQ=aQ/vec4(128.,16.,32.,32.); vF=aF; if(vP==6){ vP=0; vRel.y+=.04+length(vRel)*2.5e-4; }
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const FRAG = SURFACE + CLIP_GLSL + GROUND_GLSL + PAINT_GLSL + /* glsl */`
in vec3 vRel,vN; in vec4 vQ; flat in vec4 vF; flat in int vP; out vec4 o; uniform float uThinK; uniform vec4 uLL[2];
void main(){
  vec3 N=normalize(vN); vec2 w=uCam.xz+vRel.xz,dx=dFdx(vRel.xz),dy=dFdy(vRel.xz); float d=length(vRel),y=uCam.y+vRel.y,px=d*uThinK*2.2,ao=1.,lamp=0.,wet=0.; vec3 V=-vRel/d,c;
  if(vP==0){
    vec4 im=clipTex(w,max(abs(dx),vec2(3.,0.)),max(abs(dy),vec2(0.,3.))); vec3 far=mix(vec3(.17,.165,.155),photo(im.rgb),smoothstep(.75,.95,im.a)*.7); int f=int(vF.z+.5); Road r; r.hw=vF.x/8.; r.sw=vF.y<127.5?vF.y/8.:0.; laneN=vF.y<127.5?0.:vF.y-128.; r.d=vQ.x; r.e=abs(vQ.x)-r.hw; r.s=vQ.y; r.j=min(vQ.z,vQ.w); r.k=f&15; r.one=(f&16)!=0; r.id=vF.w/31.;
    vec4 co=gnd(G_CONCRETE,w/6.,dx/6.,dy/6.); vec3 base=vec3(.25,.243,.228)*mix(1.,co.r,.8); onDeck=true; c=paint(r,base,far,w,dx,dy,N,vec3(0.,1.,0.),wet,0.,vec4(0.));
    float jt=abs(fract(r.s/31.)-.5)*31.; c*=1.-.45*smoothstep(15.38-px,15.42,jt)*smoothstep(1.2,.2,px); // joints between the spans
    c*=1.-.25*smoothstep(1.3,.0,r.hw+(r.sw>.3?r.sw:.55)-abs(r.d)); lamp=.10;
  } else {
    float u=vP==5?vQ.x:vQ.y,v=vP==5?vQ.y:vQ.z; vec2 q=vec2(u,vP==2||vP==1?v:v*1.2)/5.; vec4 r=gnd(G_CONCRETE,q,dFdx(q),dFdy(q)); float n=texture(tNoise,vec2(u*.037,vF.w*.13+v*.01)).r;
    c=vec3(.315,.306,.286)*mix(1.,r.r,.75)*(.80+.40*n);
    if(vP==2){ float st=texture(tNoise,vec2(u*.31,vF.w*.31)).g; c*=1.-.42*smoothstep(.45,.75,st)*smoothstep(.15,.9,v); c*=1.-.35*smoothstep(.05+px,.02,abs(v-.86))*smoothstep(.4,.1,px); float j=abs(fract(u/9.1)-.5)*9.1; c*=1.-.30*smoothstep(4.52-px,4.54,j)*smoothstep(.3,.06,px); }
    if(vP==1){ c*=.92-.25*smoothstep(.5,.0,v)*step(abs(N.y),.5); lamp=.05; }
    if(vP==3){ ao=.42; c*=.9; } if(vP==4) ao=.55;
    if(vP==5){ ao=mix(.62,.95,smoothstep(0.,7.,v)); float g=max(y,0.); c*=1.-.25*smoothstep(.55,.8,texture(tNoise,vec2(u*.4+vF.w,.2)).g)*smoothstep(9.,0.,v); }
  }
  float sh=sunShadow(vRel,N)*cloudShade(vRel),ndl=max(dot(N,uSunDir),0.); vec3 q=c*(uSunCol/PI*(ndl*sh+max(uSunDir.y,0.)*(vP>2?.045:.02)*vec3(1.,.95,.88))+skyIrr(N)*ao);
  if(uNight>0.){ float p=.5+.5*cos(vQ.y/30.*PI); q+=c*vec3(1.,.74,.45)*uNight*(lamp*(.35+.65*p*p)+.018*step(2.5,float(vP))); }
  if(uWet>0.&&vP==0){ float f=(pow(1.-max(V.y,0.),5.)*.45+.03)*exp(-d/1500.); q=mix(q*mix(1.,.72,uWet),skyMir(reflect(-V,vec3(0.,1.,0.))),f*uWet); }
  if(uLL[0].w>0.){ vec3 L=uLL[0].xyz-(uCam+vRel); float e=length(L); L/=e; q+=c*vec3(1.,.93,.8)*uLL[0].w*smoothstep(.93,.985,dot(-L,uLL[1].xyz))*max(dot(N,L),0.)/(e*e); }
  o=vec4(aerial(q,vRel),1.);
}`;

// the road of a big bridge as pieces of at most 1.9 km; distances start again at multiples of 372 m, where dashes and joints repeat
function bridgeRoad({ pts: P, hw, lanes }, id) {
  const n = P.length, L = [0], out = []; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  for (let a = 0; a < n - 1;) {
    let b = a + 1; while (b < n - 1 && L[b + 1] - L[a] < 1500) b++; const x = (P[a][0] + P[b][0]) / 2, z = (P[a][2] + P[b][2]) / 2, s0 = Math.floor(L[a] / 372) * 372, m = b - a + 1, p = new Float32Array(m * 6), N = new Int8Array(m * 8), q = new Int16Array(m * 8), f = new Uint8Array(m * 8), i = new Uint16Array((m - 1) * 6);
    for (let k = 0; k < m; k++) { const j = a + k, u = P[Math.max(0, j - 1)], v = P[Math.min(n - 1, j + 1)], l = Math.hypot(v[0] - u[0], v[2] - u[2]) || 1, sx = -(v[2] - u[2]) / l, sz = (v[0] - u[0]) / l; for (const e of [0, 1]) { const o = k * 2 + e, d = e ? hw : -hw; p.set([P[j][0] - x + sx * d, P[j][1], P[j][2] - z + sz * d], o * 3); N.set([0, 127, 0, 6], o * 4); q.set([d * 128, (L[j] - s0) * 16, 28800, 28800], o * 4); f.set([hw * 8, 128 + lanes, 16, id * 7 & 31], o * 4); } if (k) i.set([k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1], (k - 1) * 6); }
    out.push({ x, z, r: (L[b] - L[a]) / 2 + 20, near: i.length, p, n: N, q, f, i, plain: true }); a = b;
  }
  return out;
}

export class Raised {
  constructor(engine, world) {
    this.e = engine; this.w = world; this.pend = 1; this.chunks = [];
    engine.worker.run('raised', { url: abs('data/raised.png') }).then(r => this.build(r)).catch(err => console.warn('raised', err)).finally(() => { this.pend = 0; });
  }
  get pendingCount() { return this.pend; }
  build(r) {
    const e = this.e, u = env({ tClip: U.tClip, uClip: U.uClip, tGnd: U.tGnd, uGnd: U.uGnd, uThinK: U.uThinK, uParked: U.uParked, uLL: e.terrain.u.uLL }), M = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VERT, fragmentShader: sh ? DEPTH_FRAG : FRAG, defines: sh ? { SHADOW: 1 } : {}, side: THREE.DoubleSide }), a = M(false), b = M(true);
    for (const q of [...r.chunks, ...this.w.bridges.roads.flatMap(bridgeRoad)]) {
      const at = { position: new THREE.BufferAttribute(q.p, 3), aN: new THREE.BufferAttribute(q.n, 4), aQ: new THREE.BufferAttribute(q.q, 4), aF: new THREE.BufferAttribute(q.f, 4) }, ix = new THREE.BufferAttribute(q.i, 1), sp = new THREE.Sphere(new THREE.Vector3(0, 20, 0), q.r + 40);
      const geo = q.plain ? () => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(ix); g.boundingSphere = sp; return g; } : (s, n) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(ix); g.setDrawRange(s, n); g.boundingSphere = sp; return g; }, near = geo(0, q.near), far = geo(q.near, q.i.length - q.near), m = new THREE.Mesh(near, a); m.renderOrder = 4; m.visible = false; e.scene.add(m);
      const sh = q.plain ? [] : e.shadows.c.filter(c => c.i > 0).map(c => { const s = new THREE.Mesh(c.i < 3 ? near : far, b); s.visible = false; c.scene.add(s); return s; }); this.chunks.push({ x: q.x, z: q.z, r: q.r + 40, near, far, m, sh });
    }
    this.seg = r.seg; this.grid = r.grid; this.w.lights.more(r.cells); this.w.deckLamps = r.cells; if (e.streets) e.streets.raise();
  }
  update(dt, cam, e) {
    const K = e.q.siteR; for (const c of this.chunks) { const x = c.x - cam.x, z = c.z - cam.z, d = Math.hypot(x, z, cam.y) - c.r; c.m.position.set(x, -cam.y, z); for (const s of c.sh) s.position.copy(c.m.position); c.m.visible = d < 14000 * K; c.m.geometry = d < 2600 * K ? c.near : c.far; }
  }
  shadow(c) { if (c.i > 0) for (const q of this.chunks) if (q.sh.length) q.sh[c.i - 1].visible = q.m.visible && Math.hypot(q.m.position.x, q.m.position.z) < c.R * 1.6 + q.r; }
  // the deck at a point: height and slope of the one that runs along (ux, uz) and is that kind of road, or of the highest below y
  at(x, z, ux = 0, uz = 0, y = 1e9, kind = -1) {
    const l = this.grid && this.grid.get((Math.floor(z / GRID) + 2048) * 4096 + Math.floor(x / GRID) + 2048); if (!l) return null; const D = this.seg, dir = ux || uz; let best = null, bs = -1e9;
    for (const i of l) { const ax = D[i], az = D[i + 2], dx = D[i + 3] - ax, dz = D[i + 5] - az, L = Math.hypot(dx, dz) || 1e-6, t = ((x - ax) * dx + (z - az) * dz) / (L * L), s = Math.abs((x - ax) * dz - (z - az) * dx) / L; if (t < -.6 / L || t > 1 + .6 / L || s > D[i + 6] + .2) continue; const h = D[i + 1] + (D[i + 4] - D[i + 1]) * Math.max(0, Math.min(1, t)); let q; if (dir) { const k = (ux * dx + uz * dz) / L; if (Math.abs(k) < .86 || (kind >= 0 && (kind < 2) !== (D[i + 7] < 2))) continue; q = Math.abs(k) * 4 - s * .3 - D[i + 7] * .1; this.slope = (D[i + 4] - D[i + 1]) / L * Math.sign(k); } else { if (h > y) continue; q = h; } if (q > bs) { bs = q; best = h; this.grade = dir ? this.slope : 0; } }
    return best;
  }
  hit(x, y, z) { const l = this.grid && this.grid.get((Math.floor(z / GRID) + 2048) * 4096 + Math.floor(x / GRID) + 2048); if (!l || y > 120) return false; const h = this.at(x, z, 0, 0, y + 2); return h !== null && y < h + 1 && y > h - 2.4; }
}
