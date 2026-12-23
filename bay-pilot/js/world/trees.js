import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { CLIP_GLSL, REL_GLSL } from './clipmap.js';
import { resetGL } from '../render/pass.js';
import { BlockStore, BLOCK, FETCH } from './blocks.js';
import { treeAtlas, HALF, ELEV } from './treeatlas.js';
import { abs } from '../core/worker.js';

// Every tree of the 8 m canopy survey near the camera, as lit pictures of real tree models that
// turn towards the viewer (or the sun, when drawn into a shadow map).
const mid = (a, b) => ((ELEV[a] + ELEV[b]) / 2).toFixed(3);
const VERT = SURFACE + FETCH + CLIP_GLSL + REL_GLSL + /* glsl */`
in vec4 aC; uniform mat4 viewMatrix,projectionMatrix; uniform float uFar; out vec3 vRel,vX,vY,vZ; out vec2 vUv; out vec4 vTint;
const float HALF[8]=float[8](${HALF.map(v => v.toFixed(2)).join(',')});
void main(){
  gl_Position=vec4(2.,2.,2.,1.); int k=int(aC.z); if(k>=int(aInst.w)) return; uvec4 t=prim(k);
  vec3 b=vec3(aInst.x+float(t.x&65535u)/16.,float(t.y&65535u)/10.-20.,aInst.y+float(t.x>>16)/16.)-uCam; float h=float((t.y>>16)&255u)/5.,rnd=float(t.y>>27)/31.; int kind=int((t.y>>24)&7u);
  float d=length(b), fade=uFar*mix(1.,.3,(float(k)+.5)/64.), s=smoothstep(fade,fade*.8,d); if(s<=0.) return; s*=1.+.3*smoothstep(.25,.8,d/uFar); if(d<1700.) b.y+=relief(b.xz+uCam.xz);
  vec3 m=b+vec3(0.,h*(.5*s-.012),0.);
#ifdef SHADOW
  vec3 v=uSunDir;
#else
  vec3 v=normalize(-m);
#endif
  if(abs(v.y)>.995) v=normalize(v+vec3(.1,0.,.05)); vec3 r=normalize(vec3(v.z,0.,-v.x)),u=cross(v,r); float e=asin(clamp(v.y,-1.,1.))+(rnd-.5)*.18; int row=e<${mid(0, 1)}?0:e<${mid(1, 2)}?1:e<${mid(2, 3)}?2:3; float fl=fract(rnd*15.5)>.5?-1.:1.;
  vec2 c=aC.xy*2.-1.; vec3 p=m+(r*c.x*(kind==6?1.:.88+.26*fract(rnd*7.3))+u*c.y)*HALF[kind]*h*s; float sway=length(uWind)*.0011*h*aC.y*sin(uTime*(1.1+rnd)+b.x*.05+uCam.x*.05+rnd*40.); p+=r*sway;
  vRel=p; vX=r*fl; vY=u; vZ=v; vUv=vec2((float(kind*2+(fract(rnd*3.7)>.5?1:0))+(aC.x*fl+(fl<0.?1.:0.))*.992+.004)/16.,(float(3-row)+aC.y*.992+.004)/4.);
#ifndef SHADOW
  vec3 im=photo(clipTex(b.xz+uCam.xz,vec2(7.,0.),vec2(0.,7.)).rgb); im/=max(dot(im,vec3(.3,.59,.11)),.012); vec3 g=clamp(im,vec3(.55),vec3(1.6)); vTint=vec4(mix(vec3(1.),g,kind==6?.0:.42)*(.92+.62*fract(rnd*11.7))*mix(vec3(1.),vec3(1.10,1.,.92),fract(rnd*5.3)*.8),h);
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(p),1.);
#else
  vTint=vec4(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
#endif
}`;
export const TREE_FRAG = SURFACE + /* glsl */`
in vec3 vRel,vX,vY,vZ; in vec2 vUv; in vec4 vTint;
#ifdef BUSH
in float vG;
#endif
uniform sampler2D tTreeA,tTreeB; uniform vec2 uTexS; out vec4 o;
void main(){
  vec4 a=texture(tTreeA,vUv); vec2 gx=dFdx(vUv)*uTexS,gy=dFdy(vUv)*uTexS; float lod=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy)))),al=a.a*(1.+lod*.22); // smaller copies lose cover: give it back
#ifdef BUSH
  al*=clamp((vG-texture(tNoise,vUv*vec2(9.,5.)).g*.26+.03)*9.,0.,1.); // a ragged foot, not a straight cut along the slope
#endif
#ifdef SHADOW
  if(al<.4) discard; o=vec4(1.);
#else
#ifdef A2C
  al=clamp((al-.45)/max(fwidth(al),1e-4)+.5,0.,1.); if(al<.03) discard;
#else
  if(al<.45) discard; al=1.;
#endif
  vec4 b=texture(tTreeB,vUv); vec2 q=b.xy*2.-1.; vec3 n=normalize(vX*q.x+vY*q.y+vZ*sqrt(max(1.-dot(q,q),.04))),V=-normalize(vRel); float sk=b.z;
#ifdef BUSH
  float leaf=step(0.,vTint.w); vec3 alb=a.rgb*vTint.rgb; // the pictures are neutral, the photo of the place gives the colour
#else
  float leaf=smoothstep(-.01,.02,a.g-a.r*.96); vec3 alb=a.rgb*mix(vec3(1.),vTint.rgb,leaf); alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.70);
#endif
  float s=sunShadow(vRel+uSunDir*abs(vTint.w)*.42,n)*cloudShade(vRel),nl=dot(n,uSunDir);
#ifdef BUSH
  float dir=max(nl*.82+.18,0.)*mix(.30,1.15,sk),thru=leaf*(pow(max(dot(-V,uSunDir),0.),5.)*.5*sk+max(-nl*.5+.35,0.)*.22*sk);
#else
  float dir=max(nl*.80+.20,0.)*mix(.34,1.55,sk),thru=leaf*(pow(max(dot(-V,uSunDir),0.),5.)*.36+max(-nl*.5+.35,0.)*.25)*sk; // leaves let light through and scatter it among each other
#endif
  vec3 c=alb*(uSunCol/PI*(dir+thru*vec3(1.08,1.18,.52))*s+skyIrr(normalize(n+vec3(0.,.35,0.)))*mix(.28,1.05,sk)); c+=alb*vec3(1.,.72,.42)*uNight*.006; o=vec4(aerial(c,vRel),al);
#endif
}`;

export class Trees {
  constructor(engine) {
    this.e = engine; const q = engine.q, r = engine.renderer; this.st = new BlockStore(r, q.treeRows, 2, 9); this.pend = new Set(); this.failed = new Map();
    const A = { value: null }, B = { value: null }, half = engine.touch || q.clip < 1536; this.ready = treeAtlas(r, abs('data/fac/'), half, engine.touch ? 2 : 4).then(([a, b]) => { A.value = a; B.value = b; this.mesh.visible = true; this.on = true; resetGL(r); }, e => console.warn('trees', e));
    const uni = env({ tData: this.st.uniform, tTreeA: A, tTreeB: B, uTexS: { value: half ? new THREE.Vector2(2048, 512) : new THREE.Vector2(4096, 1024) }, tRel: U.tRel, uRel: U.uRel, tClip: U.tClip, uClip: U.uClip, uFar: this.uFar = { value: q.treeDist } }), a2c = q.samples > 0;
    const M = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: uni, vertexShader: VERT, fragmentShader: TREE_FRAG, defines: sh ? { SHADOW: 1 } : a2c ? { A2C: 1 } : {}, side: THREE.DoubleSide, alphaToCoverage: !sh && a2c });
    const a = new Uint8Array(BLOCK * 16), ix = new Uint16Array(BLOCK * 6); for (let k = 0; k < BLOCK; k++) { for (let i = 0; i < 4; i++) a.set([i & 1, i >> 1, k, 0], (k * 4 + i) * 4); ix.set([k * 4, k * 4 + 1, k * 4 + 3, k * 4, k * 4 + 3, k * 4 + 2], k * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const max = q.treeRows * 16;
    this.mesh = this.st.view(g, M(false), max); this.mesh.renderOrder = 4; this.mesh.name = 'trees'; engine.scene.add(this.mesh); this.sh = []; const sm = M(true);
    for (const c of engine.shadows.c) if (c.i === 1 || (c.i === 2 && q.samples > 0)) { const m = this.sh[c.i] = this.st.view(g, sm, max); c.scene.add(m); }
  }
  get far() { return this.e.q.treeDist; }
  get pendingCount() { return this.pend.size + (this.on ? 0 : 1); }
  stream(pos) {
    if (this.pend.size) return; const { x, z } = pos; let best = null, bd = this.far + 400; const D = (fx, fz) => Math.hypot(Math.max(fx * 8192 - x, 0, x - fx * 8192 - 8192), Math.max(fz * 8192 - z, 0, z - fz * 8192 - 8192));
    for (const [fx, fz] of this.e.index.tree) { const k = fx + ',' + fz; if (this.st.files.has(k) || (this.failed.get(k) || 0) > performance.now()) continue; const d = D(fx, fz); if (d < bd) { bd = d; best = [fx, fz, k]; } }
    if (!best) return; const [fx, fz, key] = best; this.pend.add(key);
    this.e.worker.run('trees', { url: abs(`data/tree/${fx}_${fz}.png`), fx, fz }).then(d => {
      while (!this.st.add(key, d)) { let w = null, wd = -1; for (const k of this.st.files.keys()) { const [a, b] = k.split(',').map(Number), q = D(a, b); if (q > wd) { wd = q; w = k; } } if (!w || wd <= bd) { this.failed.set(key, performance.now() + 30000); break; } this.st.remove(w); }
    }, () => this.failed.set(key, performance.now() + 9000)).finally(() => this.pend.delete(key));
  }
  update(dt, cam) { this.stream(cam); }
  view(fr, cam) { if (!this.on) { this.mesh.visible = false; return; } const F = this.far, agl = Math.max(0, cam.y - 200); this.uFar.value = F; const R = F * F; this.st.select(this.mesh, fr, cam, (d2, _, n) => { const q = d2 + agl * agl * 0; if (q > R) return 0; const k = Math.sqrt(q) / F; return Math.min(n, Math.ceil(64 * Math.min(1, (1.02 - k) / 0.7))); }); }
  shadow(c, fr, cam) { const m = this.sh[c.i]; if (!m) return; if (!this.on) { m.visible = false; return; } const L = c.i === 1 ? 200 : 1300, R = L * L; this.st.select(m, fr, cam, (d2, _, n) => d2 < R ? (c.i === 1 ? n : Math.ceil(n * 0.8)) : 0, 0); }
}
