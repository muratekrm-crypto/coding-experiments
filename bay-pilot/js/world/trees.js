import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { CLIP_GLSL } from './clipmap.js';
import { BlockStore, BLOCK, FETCH } from './blocks.js';
import { treeAtlas, HALF, ELEV } from './treeatlas.js';
import { abs } from '../core/worker.js';

// Every tree of the 8 m canopy survey near the camera, as lit billboards that
// turn towards the viewer (or the sun, when drawn into a shadow map).
const VERT = SURFACE + FETCH + CLIP_GLSL + /* glsl */`
in vec4 aC; uniform mat4 viewMatrix,projectionMatrix; uniform float uFar; out vec3 vRel,vX,vY,vZ; out vec2 vUv; out vec4 vTint;
void main(){
  gl_Position=vec4(2.,2.,2.,1.); int k=int(aC.z); if(k>=int(aInst.w)) return; uvec4 t=prim(k);
  vec3 b=vec3(aInst.x+float(t.x&65535u)/16.,float(t.y&65535u)/10.-20.,aInst.y+float(t.x>>16)/16.)-uCam; float h=float((t.y>>16)&255u)/5.,rnd=float(t.y>>27)/31.; int kind=int((t.y>>24)&7u);
  float d=length(b), fade=uFar*mix(1.,.3,(float(k)+.5)/64.), s=smoothstep(fade,fade*.8,d); if(s<=0.) return; s*=1.+.3*smoothstep(.25,.8,d/uFar);
  vec3 m=b+vec3(0.,h*(.5*s-.012),0.);
#ifdef SHADOW
  vec3 v=uSunDir;
#else
  vec3 v=normalize(-m);
#endif
  if(abs(v.y)>.995) v=normalize(v+vec3(.1,0.,.05)); vec3 r=normalize(vec3(v.z,0.,-v.x)),u=cross(v,r); float e=asin(clamp(v.y,-1.,1.))+(rnd-.5)*.18; int row=e<${((ELEV[0] + ELEV[1]) / 2).toFixed(3)}?0:e<${((ELEV[1] + ELEV[2]) / 2).toFixed(3)}?1:2; float fl=rnd>.5?-1.:1.;
  vec2 c=aC.xy*2.-1.; vec3 p=m+(r*c.x*(.86+.28*fract(rnd*7.3))+u*c.y)*${HALF}*h*s; float sway=length(uWind)*.0011*h*aC.y*sin(uTime*(1.1+rnd)+b.x*.05+uCam.x*.05+rnd*40.); p+=r*sway;
  vRel=p; vX=r*fl; vY=u; vZ=v; vUv=vec2((float(kind*2+(fract(rnd*3.7)>.5?1:0))+(aC.x*fl+(fl<0.?1.:0.))*.98+.01)/8.,(float(row)+aC.y*.98+.01)/3.);
#ifndef SHADOW
  vec3 C=kind==0?vec3(.052,.080,.026):kind==1?vec3(.026,.045,.020):kind==2?vec3(.030,.048,.022):vec3(.058,.074,.040); C*=.75+.5*fract(rnd*11.7); vec3 im=clipTex(b.xz+uCam.xz,vec2(7.,0.),vec2(0.,7.)).rgb; vTint=vec4(mix(C,im*.8,.45),h);
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);
#else
  vTint=vec4(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#endif
}`;
const FRAG = SURFACE + /* glsl */`
in vec3 vRel,vX,vY,vZ; in vec2 vUv; in vec4 vTint; uniform sampler2D tAtlas; out vec4 o;
void main(){
  vec4 a=texture(tAtlas,vUv); float al=a.a;
#ifdef SHADOW
  if(al<.4) discard; o=vec4(1.);
#else
#ifdef A2C
  al=clamp((al-.42)/max(fwidth(al),1e-4)+.5,0.,1.); if(al<.03) discard;
#else
  if(al<.42) discard; al=1.;
#endif
  vec2 q=a.xy*2.-1.; vec3 n=normalize(vX*q.x+vY*q.y+vZ*sqrt(max(1.-dot(q,q),.04))); float bark=smoothstep(.16,.09,a.b), sh0=clamp((a.b-.18)/.82,0.,1.); vec3 V=-normalize(vRel);
  vec3 alb=mix(vTint.rgb*(.6+.75*sh0),vec3(.11,.085,.062),bark); float s=sunShadow(vRel+uSunDir*vTint.w*.42,n)*cloudShade(vRel); float nl=dot(n,uSunDir);
  float dir=max(nl*.8+.2,0.)*mix(.35,1.,sh0), thru=(1.-bark)*pow(max(dot(-V,uSunDir),0.),5.)*.55*sh0+max(-nl,0.)*.16*(1.-bark);
  vec3 c=alb*(uSunCol/PI*(dir+thru*vec3(1.1,1.25,.5))*s+skyIrr(normalize(n+vec3(0.,.35,0.)))*mix(.35,1.05,sh0)); c+=alb*vec3(1.,.72,.42)*uNight*.006; o=vec4(aerial(c,vRel),al);
#endif
}`;

export class Trees {
  constructor(engine) {
    this.e = engine; const q = engine.q, r = engine.renderer; this.st = new BlockStore(r, q.treeRows, 2, 9); this.pend = new Set(); this.failed = new Map();
    const mips = treeAtlas(), t = this.tex = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    const uni = env({ tData: this.st.uniform, tAtlas: { value: t }, tClip: U.tClip, uClip: U.uClip, uFar: this.uFar = { value: q.treeDist } }), a2c = q.samples > 0;
    const M = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: VERT, fragmentShader: FRAG, defines: sh ? { SHADOW: 1 } : a2c ? { A2C: 1 } : {}, side: THREE.DoubleSide, alphaToCoverage: !sh && a2c });
    const a = new Uint8Array(BLOCK * 16), ix = new Uint16Array(BLOCK * 6); for (let k = 0; k < BLOCK; k++) { for (let i = 0; i < 4; i++) a.set([i & 1, i >> 1, k, 0], (k * 4 + i) * 4); ix.set([k * 4, k * 4 + 1, k * 4 + 3, k * 4, k * 4 + 3, k * 4 + 2], k * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const max = q.treeRows * 16;
    this.mesh = this.st.view(g, M(false), max); this.mesh.renderOrder = 4; this.mesh.name = 'trees'; engine.scene.add(this.mesh); this.sh = []; const sm = M(true);
    for (const c of engine.shadows.c) if (c.i === 1 || (c.i === 2 && q.samples > 0)) { const m = this.sh[c.i] = this.st.view(g, sm, max); c.scene.add(m); }
  }
  get far() { return this.e.q.treeDist; }
  get pendingCount() { return this.pend.size; }
  stream(pos) {
    if (this.pend.size) return; const { x, z } = pos; let best = null, bd = this.far + 400; const D = (fx, fz) => Math.hypot(Math.max(fx * 8192 - x, 0, x - fx * 8192 - 8192), Math.max(fz * 8192 - z, 0, z - fz * 8192 - 8192));
    for (const [fx, fz] of this.e.index.tree) { const k = fx + ',' + fz; if (this.st.files.has(k) || (this.failed.get(k) || 0) > performance.now()) continue; const d = D(fx, fz); if (d < bd) { bd = d; best = [fx, fz, k]; } }
    if (!best) return; const [fx, fz, key] = best; this.pend.add(key);
    this.e.worker.run('trees', { url: abs(`data/tree/${fx}_${fz}.png`), fx, fz }).then(d => {
      while (!this.st.add(key, d)) { let w = null, wd = -1; for (const k of this.st.files.keys()) { const [a, b] = k.split(',').map(Number), q = D(a, b); if (q > wd) { wd = q; w = k; } } if (!w || wd <= bd) { this.failed.set(key, performance.now() + 30000); break; } this.st.remove(w); }
    }, () => this.failed.set(key, performance.now() + 9000)).finally(() => this.pend.delete(key));
  }
  update(dt, cam) { this.stream(cam); }
  view(fr, cam) { const F = this.far, agl = Math.max(0, cam.y - 200); this.uFar.value = F; const R = F * F; this.st.select(this.mesh, fr, cam, (d2, _, n) => { const q = d2 + agl * agl * 0; if (q > R) return 0; const k = Math.sqrt(q) / F; return Math.min(n, Math.ceil(64 * Math.min(1, (1.02 - k) / 0.7))); }); }
  shadow(c, fr, cam) { const m = this.sh[c.i]; if (!m) return; const L = c.i === 1 ? 200 : 1300, R = L * L; this.st.select(m, fr, cam, (d2, _, n) => d2 < R ? (c.i === 1 ? n : Math.ceil(n * 0.8)) : 0, 0); }
}
