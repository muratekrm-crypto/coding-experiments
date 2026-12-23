import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { HEAD } from '../render/glsl.js';
import { SEG, CELL, CN } from './streetdata.js';
import { abs } from '../core/worker.js';
import { PARK_GLSL, STALL, AISLE } from './parked.js';

// Streets are not painted into the photo: a small map around the camera holds, for every
// metre of ground, how far the nearest kerb is, how far along the street one is and how far
// from the next corner. The terrain shader draws asphalt, kerbs, pavements, lane lines and
// crossings from that, sharp at any distance. Two rings: 1 m and 4 m per texel.
const T = 128, NT = 8, N = T * NT, LV = 2, MAX = 9000;
const res = l => l ? 4 : 1;

export class Streets {
  constructor(engine) {
    this.e = engine; this.files = new Map(); this.busy = new Map(); this.bad = new Map(); this.have = new Set(engine.index.road.map(([a, b]) => a + ',' + b));
    this.slots = Array.from({ length: LV }, () => new Array(NT * NT).fill(null)); this.queue = []; this.waiting = 0;
    this.rt = new THREE.WebGLRenderTarget(N, N * LV, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedShortType, internalFormat: 'RGBA16UI', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); this.rt.scissorTest = true;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), 2)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.boundingSphere = new THREE.Sphere(); this.ib = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * SEG), SEG).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(this.ib, 4, 0)); g.setAttribute('aQ', new THREE.InterleavedBufferAttribute(this.ib, 4, 4)); g.setAttribute('aJ', new THREE.InterleavedBufferAttribute(this.ib, 2, 8));
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uT: { value: new THREE.Vector3() }, uRev: { value: engine.renderer.reversed ? 1 : 0 } },
      vertexShader: /* glsl */`precision highp float; in vec2 position; in vec4 aP,aQ; in vec2 aJ; uniform vec3 uT; out vec2 vW; flat out vec4 fP,fQ; flat out vec2 fJ;
        void main(){ vec2 d=aP.zw-aP.xy; float l=max(length(d),1e-3); d/=l; vec2 n=vec2(-d.y,d.x); float w=aQ.y+max(aQ.z,1.)+4.; vW=mix(aP.xy-d*w,aP.zw+d*w,position.y)+n*w*position.x; fP=aP; fQ=aQ; fJ=aJ; gl_Position=vec4((vW-uT.xy)/uT.z*2.-1.,.5,1.); }`,
      fragmentShader: HEAD + /* glsl */`in vec2 vW; flat in vec4 fP,fQ; flat in vec2 fJ; uniform float uRev; out highp uvec4 o;
        void main(){ vec2 d=fP.zw-fP.xy,q=vW-fP.xy; float l=max(length(d),1e-3); d/=l; float t=clamp(dot(q,d),0.,l),side=d.x*q.y-d.y*q.x,e=length(q-d*t)-fQ.y; uint f=uint(fQ.w); float k=float(f&15u),lv=float((f>>7)&3u); if(e>max(fQ.z,1.)+4.) discard;
          // who owns a metre of ground: asphalt and pavement of a street, then a path, then the ground under a viaduct, last what lies beside the pavement
          float jd=min(fJ.x+t,fJ.y+l-t),m=clamp((e+(k>9.5?35.:k>8.5?1.:k>6.5?7.:k>5.5?.4:e>fQ.z?45.:0.)-lv*30.+110.)/180.,0.,1.); gl_FragDepth=uRev>.5?1.-m:m;
          o=uvec4(uint(clamp((33.-e)*1000.,1.,65535.)),uint(mod(fQ.x+t,1024.)*64.),uint(clamp((jd+8.)*4.,0.,255.))|(uint(clamp(fQ.y*8.,0.,255.))<<8),(f&15u)|((f&16u))|(side>0.?32u:0u)|(uint(clamp(fQ.z*4.,0.,31.))<<6)|(((f>>9)&31u)<<11)); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.Camera(); this.cam.updateProjectionMatrix = () => { };
    this.stamp = new Map(); this.tick = 0; U.tRoad.value = this.rt.texture; U.uRoad.value.set((NT / 2 - 0.5) * T * 0.98, (NT / 2 - 0.5) * T * 4 * 0.98, 0, 0);
  }
  get pendingCount() { return this.queue.length + this.busy.size; }
  // the viaducts now stand on their own: the ground below them is drawn as ground
  raise() { this.lift = true; for (const l of this.slots) for (let i = 0; i < l.length; i++) { if (l[i]) l[i].dead = true; l[i] = null; } }
  // files that touch a square; null while one is still on its way
  need(x0, z0, x1, z1) {
    const L = []; let ok = true; for (let b = Math.floor((z0 - 420) / 8192); b <= Math.floor((z1 + 420) / 8192); b++) for (let a = Math.floor((x0 - 420) / 8192); a <= Math.floor((x1 + 420) / 8192); a++) { const k = a + ',' + b; if (!this.have.has(k)) continue; const f = this.files.get(k); if (f) L.push([a, b, f]); else { ok = false; this.fetch(k, a, b); } } return ok ? L : null;
  }
  fetch(k, a, b) {
    if (this.busy.has(k) || this.busy.size > 2 || (this.bad.get(k) || 0) > performance.now()) return;
    this.busy.set(k, this.e.worker.run('streets', { url: abs(`data/road/${a}_${b}.png`), fx: a, fz: b }).then(r => { r.stamp = new Uint32Array(r.seg.length / SEG); this.files.set(k, r); }, () => this.bad.set(k, performance.now() + 8000)).finally(() => this.busy.delete(k)));
  }
  update(dt, cam, e) {
    for (let l = 0; l < LV; l++) { const w = T * res(l), x0 = Math.round(cam.x / w) - NT / 2, z0 = Math.round(cam.z / w) - NT / 2; for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) { const tx = x0 + i, tz = z0 + j, si = ((tx % NT) + NT) % NT, sj = ((tz % NT) + NT) % NT, k = sj * NT + si, s = this.slots[l][k]; if (s && s.tx === tx && s.tz === tz) continue; if (s) s.dead = true; const n = this.slots[l][k] = { l, tx, tz, si, sj }; this.queue.push(n); } }
    if (this.files.size > 8) for (const k of this.files.keys()) { const [a, b] = k.split(',').map(Number); if (Math.max(Math.abs(a * 8192 + 4096 - cam.x), Math.abs(b * 8192 + 4096 - cam.z)) > 14000) this.files.delete(k); }
    let left = e.warm ? 64 : 3; const keep = []; this.queue = this.queue.filter(s => !s.dead); this.queue.sort((a, b) => a.l - b.l); const saved = e.renderer.getRenderTarget(), ac = e.renderer.autoClear;
    for (const s of this.queue) { if (left <= 0) { keep.push(s); continue; } const w = T * res(s.l), x = s.tx * w, z = s.tz * w, L = this.need(x, z, x + w, z + w); if (!L && !s.blank) { s.blank = true; this.draw(s, []); left--; } if (L) { this.draw(s, L); left--; } else keep.push(s); }
    this.queue = keep; if (left < (e.warm ? 64 : 3)) { e.renderer.autoClear = ac; e.renderer.setRenderTarget(saved); }
  }
  draw(s, L) {
    const w = T * res(s.l), x = s.tx * w, z = s.tz * w, out = this.ib.array; let n = 0; this.tick++;
    for (const [a, b, f] of L) {
      const c = v => Math.max(0, Math.min(CN - 1, v)), u0 = c(Math.floor((x - a * 8192) / CELL) + 3), u1 = c(Math.ceil((x + w - a * 8192) / CELL) + 2), v0 = c(Math.floor((z - b * 8192) / CELL) + 3), v1 = c(Math.ceil((z + w - b * 8192) / CELL) + 2);
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) for (let i = f.start[v * CN + u], m = f.start[v * CN + u + 1]; i < m; i++) { const k = f.list[i]; if (f.stamp[k] === this.tick || n >= MAX) continue; f.stamp[k] = this.tick; const o = k * SEG, r = f.seg[o + 5] + 9, p = f.seg; if (Math.max(p[o], p[o + 2]) + r < x || Math.min(p[o], p[o + 2]) - r > x + w || Math.max(p[o + 1], p[o + 3]) + r < z || Math.min(p[o + 1], p[o + 3]) - r > z + w) continue; for (let q = 0; q < SEG; q++) out[n * SEG + q] = p[o + q]; if (this.lift && p[o + 7] & 64 && (p[o + 7] & 15) < 7) out[n * SEG + 7] = p[o + 7] & ~463 | 10; n++; }
    }
    this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * SEG); this.ib.needsUpdate = true; this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; this.mat.uniforms.uT.value.set(x, z, w);
    this.rt.viewport.set(s.si * T, s.l * N + s.sj * T, T, T); this.rt.scissor.copy(this.rt.viewport); const r = this.e.renderer; r.setClearColor(0, 0); r.autoClear = true; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
  }
}

// how a stretch of road looks, for the ground and for the decks of bridges alike
export const PAINT_GLSL = PARK_GLSL + /* glsl */`
uniform float uParked; bool onDeck=false; float laneN=0.; // laneN: number of lanes where it is known
struct Road{ float e,d,s,j,hw,sw,id; int k; bool one; };
float band(float x,float c,float h,float aa){ return clamp((h-abs(x-c))/aa+.5,0.,1.)*min(1.,3.*h/aa); }
float dash(float s,float len,float per,float aa){ float x=abs(fract(s/per)-.5)*per; return clamp((len*.5-x)/aa+.5,0.,1.); }
// asphalt, kerb, pavement and paint over the ground colour c; far is the photo averaged over some metres
vec3 wide10(vec3 c){ float l=dot(c,vec3(.3,.59,.11)); return c*min(1.,.2/max(l,.01)); }
vec3 paint(Road r,vec3 c,vec3 far,vec2 w,vec2 dx,vec2 dy,inout vec3 n,vec3 n0,inout float wet,float town,vec4 m){
  float fp=max(sqrt(length(dx)*length(dy)),.015),aa=max(fp,.03),L=dot(far,vec3(.3,.59,.11)),in_=clamp(.5-r.e/aa,0.,1.); vec3 o=c;
  float nz=texture(tNoise,w*.011).r-.5,nf=texture(tNoise,w*.093).g-.5; vec4 as=vec4(1.,.5,0.,0.),co=as; if(fp<2.2){ if(r.k<=6&&(in_>0.||r.k==6)) as=gnd(G_ASPHALT,w/9.,dx/9.,dy/9.); if(in_<1.||r.k==7||r.k==10) co=gnd(G_CONCRETE,w/6.,dx/6.,dy/6.); }
  if(r.k==7&&(1.-town)*(1.-m.r)*(1.-smoothstep(.3,.6,m.g))>.5) r.k=8; // a path in the hills is a trodden one
  if(r.k==10){ // the ground below a viaduct: dust, gravel and old concrete instead of the photo of the deck above
    in_=clamp(.5-(r.e-1.2+nf*1.6)/max(aa,1.2),0.,1.); vec4 so=gnd(G_SOIL,w/6.,dx/6.,dy/6.); float cc=smoothstep(-.1,.1,nz); vec3 B=mix(vec3(.175,.155,.125)*so.r,vec3(.175,.17,.16)*co.r,cc)*(1.+nf*.4+nz*.3); o=mix(o,mix(B,wide10(far),.18),in_*.94); }
  else if(r.k<=5){
    // the photo knows new black asphalt from old grey concrete
    float g=clamp(L*.9,r.k==0?.085:.060,r.k==0?.24:.155)*(.90+r.id*.2); vec3 A=vec3(1.,.985,.97)*g*mix(1.,as.r,.75)*(1.+nz*.22+nf*.14); float ad=abs(r.d),y=0.,wh=0.; bool open=r.j>.5;
    if(open){
      if(r.k==0){
        float ln=laneN>0.?laneN:max(2.,floor((r.hw*2.-3.4)/3.66)),lw=laneN>0.?min(3.66,(r.hw*2.-.7)/ln):3.66,x=(r.d+ln*lw*.5)/lw,i=floor(x+.5); wh=(i>.5&&i<ln-.5?band(x*lw,i*lw,.075,aa)*dash(r.s,3.,12.,aa):0.); wh=max(wh,band(r.d,ln*lw*.5,.08,aa)); y=band(r.d,-ln*lw*.5,.08,aa);
        // the middle of every lane is dark with oil and rubber, the more so on pale concrete
        float u=abs(fract(x)-.5),q=x>0.&&x<ln?mix(smoothstep(.50,.16,u),.5,smoothstep(1.,3.2,aa)):.12; A*=1.+mix(.05,.17,smoothstep(.10,.20,g))*(.42-q)*(1.+nf*1.5)*2.; }
      else {
        float side=r.one?-r.hw:0.; if(!r.one&&r.k<=4&&r.j>1.) y=max(band(ad,.17,.055,aa),0.); float pk=2.2,ln=r.one?floor((r.hw*2.-pk*2.)/3.2):floor((r.hw-pk)/3.1),lw=r.one?(r.hw*2.-pk*2.)/max(ln,1.):(r.hw-pk)/max(ln,1.); float x=r.one?r.d+r.hw-pk:ad; float i=floor(x/lw+.5);
        if(r.k<=4&&i>.5&&i<ln-.5&&r.j>5.) wh=band(x,i*lw,.055,aa)*dash(r.s,2.,7.5,aa);
        if(r.k<=3&&r.j>7.) wh=max(wh,band(ad,r.hw-pk,.05,aa)*.8);
        // crossing and stop line before a corner
        bool zeb=r.k<=4||r.id>.45; if(zeb&&r.sw>.4){ float cz=clamp((1.5-abs(r.j-2.3))/aa+.5,0.,1.); wh=max(wh,cz*dash(r.d+.3,.55,1.22,aa)*step(ad,r.hw-.4)); } if(r.sw>.4) wh=max(wh,band(r.j,5.1,.16,aa)*(r.one||r.d>0.?1.:0.)*step(ad,r.hw-1.8)*(r.k<=4||r.id>.3?1.:0.));
      }
    }
    float worn=clamp(.80+nf*1.1+nz*.6,.25,1.); A=mix(A,vec3(.56,.55,.52),wh*worn); A=mix(A,vec3(.50,.36,.07),y*worn);
    A*=1.-.16*smoothstep(1.1,.0,-r.e)*step(1.,float(r.k)); // the gutter is darker
    if(r.sw>.3&&r.k>2&&town>0.&&fp<.8){ // between pavement and houses: driveways, steps and small gardens, where the photo has nothing but shade
      float yd=clamp((r.sw+8.-r.e)/max(aa,.5),0.,1.)*town*clamp(1.2-m.g*3.2,0.,1.)*smoothstep(.8,.4,fp); if(yd>0.){
        float lc=dot(c,vec3(.3,.59,.11)),gw=smoothstep(.0,.10,(far.g-max(far.r,far.b))/max(max(far.r,far.g),1e-3)),x=r.s/7.62+r.id*7.,lot=fract(x),hs=fract(sin(floor(x)*12.99+r.id*41.+step(0.,r.d)*7.)*4375.5),dr=clamp((.21-abs(lot-.25))*7.62/aa+.5,0.,1.);
        vec3 cn=vec3(.27,.26,.245)*(.80+.35*hs)*mix(1.,co.r,.8)*(1.+nf*.2),ga=mix(vec3(.060,.080,.034),vec3(.095,.125,.045),hs)*(1.+nf*.9),Y=mix(mix(cn*.93,ga,max(gw,step(.55,hs))),cn,dr); o=mix(o,Y,yd*mix(.35,1.,smoothstep(.17,.08,lc))); } }
    if(r.sw>.2){ // kerb and pavement
      float wk=clamp((r.sw-r.e)/aa+.5,0.,1.),kb=band(r.e,.09,.09,aa); vec3 P=vec3(.285,.275,.26)*(.86+r.id*.22)*mix(1.,co.r,.8)*(1.+nz*.25+nf*.10); float jt=smoothstep(.35,.08,fp); if(jt>0.){ vec2 z=abs(fract(vec2(r.s,r.e)/1.52)-.5)*1.52; P*=1.-.34*jt*smoothstep(.028+aa*.5,.0,.76-max(z.x,z.y)); }
      o=mix(o,P,wk); o=mix(o,vec3(.36,.35,.33),kb*.8); n=normalize(mix(n,n0,wk)); }
    else if(r.k==0&&!onDeck){ float sh=clamp((2.2-r.e)/max(aa,.8),0.,1.); o=mix(o,vec3(.17,.155,.13)*(1.+nf*.4),sh*.7); }
    if(r.k>1&&!onDeck&&length(w-uCam.xz)>uParked){ vec3 pc; float pa=parkedAt(r.k,r.d,r.s,r.j,r.hw,r.sw,r.id,r.one,max(aa,.1),pc); A=mix(A,pc*1.1,pa); }
    o=mix(o,A,in_); vec3 na=normalize(n0+vec3(as.b,0.,as.a)*.25*smoothstep(.5,.05,fp)); n=normalize(mix(n,na,in_)); wet=in_;
  } else if(r.k==6){ bool lot=abs(r.hw-${AISLE})<.05; vec3 A=vec3(1.,.985,.965)*clamp(lot?L*.8:L,.075,lot?.17:.26)*mix(1.,as.r,.8)*(1.+nz*.2+nf*.12); in_=clamp(.5-(r.e-(lot?4.95:0.))/max(aa,.2),0.,1.);
    if(lot){ float ln=abs(fract(r.s/${STALL.toFixed(6)})-.5)*${STALL.toFixed(6)}; A=mix(A,vec3(.52,.51,.48),band(ln,${(STALL / 2).toFixed(6)},.05,aa)*step(.1,r.e)*.8); if(length(w-uCam.xz)>uParked){ vec3 pc; float pa=parkedAt(6,r.d,r.s,r.j,r.hw,0.,r.id,r.one,max(aa,.1),pc); A=mix(A,pc*1.1,pa); } }
    o=mix(o,A,in_*.88); n=normalize(mix(n,n0,in_*.8)); wet=in_; }
  else if(r.k==7){ in_=clamp(.5-r.e/max(aa,.12),0.,1.); o=mix(o,mix(vec3(.27,.255,.235),far,.35)*co.r*(1.+nf*.2),in_*.85); n=normalize(mix(n,n0,in_*.7)); }
  else if(r.k==8){ in_=clamp(.5-(r.e+nf*.9)/max(aa,.5),0.,1.); vec4 so=gnd(G_SOIL,w/6.,dx/6.,dy/6.); o=mix(o,mix(vec3(.33,.265,.185),far*1.25,.45)*so.r,in_*.8); }
  else { float bl=clamp((.4-r.e+nf*.5)/max(aa,.3)+.5,0.,1.); vec4 so=gnd(G_ROCKY,w/3.,dx/3.,dy/3.); vec3 B=vec3(.17,.155,.14)*so.r; float ad=abs(r.d); B=mix(B,vec3(.12,.10,.085),step(ad,1.3)*dash(r.s,.24,.6,aa)*smoothstep(.5,.1,fp)); B=mix(B,vec3(.30,.27,.25),band(ad,.75,.04,aa)); o=mix(o,B,bl*.9); n=normalize(mix(n,n0,bl*.6)); }
  return o;
}
`;
export const STREET_GLSL = PAINT_GLSL + /* glsl */`
uniform highp usampler2D tRoad; uniform vec4 uRoad;
uvec4 rtx(ivec2 p,int l){ return texelFetch(tRoad,(p&${N - 1})+ivec2(0,l*${N}),0); }
// e: metres outside the kerb, d: metres right of the middle, s: along, j: before the corner
bool roadAt(vec2 w,out Road r){
  vec2 q=abs(w-uCam.xz); float m=max(q.x,q.y); r.e=33.; r.k=-1; if(m>uRoad.y) return false; int l=m<uRoad.x?0:1; vec2 p=w*(l==0?1.:.25)-.5; ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i);
  uvec4 a=rtx(i,l),b=rtx(i+ivec2(1,0),l),c=rtx(i+ivec2(0,1),l),d=rtx(i+ivec2(1,1),l); if((a.x|b.x|c.x|d.x)==0u) return false;
  vec4 E=33.-vec4(a.x,b.x,c.x,d.x)*.001,W=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y); 
  vec4 B=W+step(E,vec4(32.))*4.; uvec4 h=a; float t=B.x; if(B.y>t){ h=b; t=B.y; } if(B.z>t){ h=c; t=B.z; } if(B.w>t) h=d;
  uint id=h.w&~32u; vec4 S=vec4((a.w&~32u)==id,(b.w&~32u)==id,(c.w&~32u)==id,(d.w&~32u)==id)*vec4(greaterThan(uvec4(a.x,b.x,c.x,d.x),uvec4(0)))*W; S/=max(S.x+S.y+S.z+S.w,1e-4);
  // a path and a street do not blend into each other: that would draw a kerb between them
  uvec4 K=uvec4(a.w,b.w,c.w,d.w)&15u; vec4 M=vec4(equal(K,uvec4(7)))+vec4(equal(K,uvec4(8))); uint hk=h.w&15u; M=(hk==7u||hk==8u?M:1.-M)*W; r.e=dot(E,M)/max(M.x+M.y+M.z+M.w,1e-4);
  r.hw=float(h.z>>8)/8.; vec4 g=vec4((a.w&32u)!=0u,(b.w&32u)!=0u,(c.w&32u)!=0u,(d.w&32u)!=0u)*2.-1.; r.d=dot((E+r.hw)*g,S); r.s=dot(vec4(a.y,b.y,c.y,d.y),S)/64.; r.j=dot(vec4(a.z&255u,b.z&255u,c.z&255u,d.z&255u),S)/4.-8.;
  r.k=int(h.w&15u); r.one=(h.w&16u)!=0u; r.sw=float((h.w>>6)&31u)/4.; r.id=float((h.w>>11)&31u)/31.; return true;
}
// is there anything of a street at w? how much of it shows (fade) and whether it hides the ground altogether (full)
bool streetAt(vec2 w,float fp,out Road r,out float fade,out bool full){
  fade=0.; full=false; if(uRoad.x<=0.||!roadAt(w,r)) return false; vec2 q=abs(w-uCam.xz); fade=smoothstep(uRoad.y,uRoad.y*.8,max(q.x,q.y));
  if(fade<=0.||r.e>max(r.sw,(r.k==0||r.k==6?5.6:r.k==9||r.k==10?3.:1.5))+(r.sw>.3&&r.k>2&&r.k<6?8.:0.)+fp*2.) return false; // beside the road
  full=fade>=1.&&r.k<=5&&r.e<(r.sw>.2?r.sw:0.)-max(fp,.03)*.7; return true;
}
vec3 street(Road r,float fade,vec3 c,vec2 w,vec2 dx,vec2 dy,inout vec3 n,vec3 n0,out float wet,float town,vec4 m){
  wet=0.; float g=max(4.,sqrt(length(dx)*length(dy))); vec3 far=photo(clipTex(w,vec2(g,0.),vec2(0.,g)).rgb); // round, not stretched: that is one sample instead of many
  return mix(c,paint(r,c,far,w,dx,dy,n,n0,wet,town,m),fade);
}
`;
