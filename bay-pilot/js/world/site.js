import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { DEPTH_FRAG } from '../render/shadows.js';
import { Builder, STRUCT_FRAG } from './builder.js';
import { CLIP_GLSL } from './clipmap.js';
import { GROUND_GLSL } from './ground.js';
import { O, CELL, CN, STACK } from './sitedata.js';
import * as M from './sitemodels.js';
import { abs } from '../core/worker.js';

// What stands around besides houses, trees and streets, all of it in its real place: the container
// port with its cranes and ships, piers, quays and marinas, power lines, tanks, masts, lamps, signals.

// ---- containers: one instance is a stack of up to six ------------------------
const STACK_V = SURFACE + /* glsl */`
in vec4 aV,aPos,aTint; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vN,vT,vL; flat out vec3 vC; flat out vec4 vK; // vK: levels, length, a number of its own, side
void main(){
  float q=floor(aTint.a),lv=mod(q,8.),L=q>7.5?6.06:12.19; vec3 p=aV.xyz*vec3(2.44,lv*2.59,L); int f=int(aV.w); float s=sin(aPos.w),c=cos(aPos.w); mat3 R=mat3(modelMatrix)*mat3(c,0.,-s,0.,1.,0.,s,0.,c);
  vRel=R*p+(modelMatrix*vec4(aPos.xyz,1.)).xyz; vN=R*(f==0?vec3(1.,0.,0.):f==1?vec3(-1.,0.,0.):f==2?vec3(0.,0.,1.):f==3?vec3(0.,0.,-1.):vec3(0.,1.,0.)); vT=R*(f<2?vec3(0.,0.,1.):vec3(1.,0.,0.)); vL=p; vC=aTint.rgb; vK=vec4(lv,L,fract(aTint.a),aV.w);
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const STACK_F = SURFACE + /* glsl */`
in vec3 vRel,vN,vT,vL; flat in vec3 vC; flat in vec4 vK; out vec4 o; uniform float uThinK;
const vec3 P[12]=vec3[12](vec3(.20,.032,.028),vec3(.30,.035,.028),vec3(.030,.085,.22),vec3(.016,.034,.085),vec3(.030,.13,.07),vec3(.42,.13,.028),vec3(.24,.25,.26),vec3(.50,.50,.48),vec3(.17,.075,.040),vec3(.045,.18,.20),vec3(.16,.28,.40),vec3(.46,.46,.44));
void main(){
  vec3 N=normalize(vN); float d=length(vRel); vec3 V=-vRel/d,alb=vC; int f=int(vK.w+.5); float px=d*uThinK*2.2,ao=1.,near=smoothstep(.17,.05,px);
  if(f<4){
    float lv=min(floor(vL.y/2.59),vK.x-1.),y=vL.y-lv*2.59,h=fract(vK.z*97.31+lv*.618); if(lv<vK.x-1.5&&h>.28) alb=P[int(fract(h*53.7+vK.z*11.3)*12.)]*(.8+.35*fract(h*17.));
    float u=f<2?vL.z:vL.x,hw=f<2?vK.y*.5:1.22,e=max(smoothstep(hw-.17-px,hw-.13,abs(u)),max(smoothstep(.19+px,.15,y),smoothstep(2.42-px,2.47,y)));
    if(f==2){ // doors with their bars
      float g=smoothstep(.04+px,.0,abs(u)),b=max(smoothstep(.05+px,.02,abs(abs(u)-.32)),smoothstep(.05+px,.02,abs(abs(u)-.86))); alb*=mix(1.,.55,g*(1.-e)*near); alb=mix(alb,vec3(.30),b*.55*(1.-e)*near);
    } else { // pressed sheet: hollows and slopes 28 cm apart
      float x=fract(u/.278),t=x<.25?1.:x<.5?0.:x<.75?-1.:0.; N=normalize(N+normalize(vT)*t*.8*(1.-e)*near); alb*=mix(1.,x>.5&&x<.75?.80:x<.25?.92:1.,(1.-e)*near);
      if(f<2&&h<.62){ vec2 q=vec2((u*(f==0?-1.:1.)+3.1)/.62,(y-1.25)/.17); if(q.x>0.&&q.x<9.&&q.y>0.&&q.y<5.){ vec2 k=vec2(fract(q.x)*4.,floor(q.y)); float on=step(k.x,3.)*step(.42,hash12(floor(q.xx)*3.1+vec2(floor(k.x),k.y)+floor(h*40.))); alb=mix(alb,dot(alb,vec3(.33))>.22?vec3(.05,.08,.16):vec3(.62),on*smoothstep(.14,.05,px)*.85); } }
    }
    alb*=mix(1.,.80,e*near)*mix(.42,1.,smoothstep(0.,.07+px,y))*mix(.9,1.,smoothstep(2.59,2.50-px,y)); ao=mix(.62,1.,smoothstep(0.,2.6,vL.y));
    alb*=.86+.28*texture(tNoise,vec2(u*.11+vK.z*7.,vL.y*.05+vK.z*3.)).r;
  } else { float x=fract(vL.z/.56),e=max(smoothstep(vK.y*.5-.25,vK.y*.5-.15,abs(vL.z)),smoothstep(1.06,1.14,abs(vL.x))); alb*=mix(1.,.93+.10*step(.5,x),(1.-e)*near)*(.84+.32*texture(tNoise,vL.xz*.09+vK.z*5.).g); }
  float sh=sunShadow(vRel,N)*cloudShade(vRel),ndl=max(dot(N,uSunDir),0.); vec3 H=normalize(V+uSunDir),c=alb*(uSunCol/PI*ndl*sh+skyIrr(N)*ao)+uSunCol*sh*ndl*.045*pow(max(dot(N,H),0.),22.)*1.2;
  c+=alb*vec3(1.,.80,.54)*uNight*.045*(.5+.5*max(N.y,0.)); o=vec4(aerial(c,vRel),1.);
}`;
let stackMats = null;
function stackGeo(ib, n, off, sphere) { // twenty corners, shared by all; instances from one buffer
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = []; [[0, [.5, -.5], [.5, .5]], [1, [-.5, .5], [-.5, -.5]], [2, [.5, .5], [-.5, .5]], [3, [-.5, -.5], [.5, -.5]]].forEach(([f, a, b]) => { const k = v.length / 4; v.push(a[0], 0, a[1], f, b[0], 0, b[1], f, b[0], 1, b[1], f, a[0], 1, a[1], f); ix.push(k, k + 2, k + 1, k, k + 3, k + 2); }); const k = v.length / 4; v.push(-.5, 1, -.5, 4, -.5, 1, .5, 4, .5, 1, .5, 4, .5, 1, -.5, 4); ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(v), 4)); g.setIndex(ix); g.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 4, off * 8)); g.setAttribute('aTint', new THREE.InterleavedBufferAttribute(ib, 4, off * 8 + 4)); g.instanceCount = n; g.boundingSphere = sphere; return g;
}
function stackMaterials() {
  if (stackMats) return stackMats; const u = env({ uThinK: U.uThinK }), S = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: STACK_V, fragmentShader: sh ? DEPTH_FRAG : STACK_F, defines: sh ? { SHADOW: 1 } : {}, side: sh ? THREE.DoubleSide : THREE.FrontSide }); return stackMats = [S(false), S(true)];
}
// puts stacks on a ship: they move and roll with it
export function loadStacks(it, data, L) {
  if (!data.length) return; const [m, s] = stackMaterials(), g = stackGeo(new THREE.InstancedInterleavedBuffer(data, 8), data.length / 8, 0, new THREE.Sphere(new THREE.Vector3(0, 20, 0), L * .55 + 20)), a = new THREE.Mesh(g, m); a.renderOrder = 1; it.g.add(a); it.shadows.forEach(q => q && q.add(new THREE.Mesh(g, s)));
}

// ---- piers, floating docks, breakwaters, quays -------------------------------
const DECK_V = SURFACE + /* glsl */`
in vec3 position; in vec4 aN; in vec2 aS; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel,vN; out vec2 vS; flat out int vK;
void main(){ vRel=(modelMatrix*vec4(position,1.)).xyz; vN=aN.xyz; vS=aS; vK=int(aN.w*127.+.5);
#ifdef SHADOW
  gl_Position=projectionMatrix*viewMatrix*vec4(vRel,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.);
#endif
}`;
const DECK_F = SURFACE + CLIP_GLSL + GROUND_GLSL + /* glsl */`
in vec3 vRel,vN; in vec2 vS; flat in int vK; out vec4 o; uniform float uThinK;
void main(){
  vec3 N=normalize(vN); vec2 w=uCam.xz+vRel.xz,dx=dFdx(vRel.xz),dy=dFdy(vRel.xz); float d=length(vRel),y=uCam.y+vRel.y,px=d*uThinK*2.2,ao=1.; vec3 V=-vRel/d,c; const vec3 Y=vec3(.3,.59,.11);
  if(N.y>.95){
    vec4 im=clipTex(w,dx,dy); vec3 p=photo(im.rgb); float l=dot(p,Y),n=texture(tNoise,w*.021).r; vec3 base=vK==2?vec3(.33,.31,.27):vK==1?vec3(.24,.21,.17):vK==3?vec3(.20,.19,.17):vec3(.30,.295,.28);
    float ok=smoothstep(.80,.97,im.a)*(vK==2?.35:vK==1?.55:vK==3?.75:.92); c=mix(base*(.85+.3*n),mix(vec3(l),p,.75),ok); c=mix(c,max(c,base*.62),vK<3?.7:0.); // the shadow of a shed or a ship is no paint
    if(vK==2||vK==1){ float g=smoothstep(.05,.012,px); float a=fract((vK==1?w.x*.9+w.y*.43:w.x+w.y)/.24); c*=mix(1.,mix(.55,1.05,smoothstep(.0,.10,a)*smoothstep(1.,.90,a))*(.86+.28*hash11(floor((vK==1?w.x*.9+w.y*.43:w.x+w.y)/.24))),g); }
    else if(vK==3){ vec4 r=gnd(G_ROCKY,w/7.,dx/7.,dy/7.); c*=mix(1.,r.r*1.1,.9); N=normalize(vec3(r.b*.9,1.,r.a*.9)); }
    else { vec4 r=gnd(G_CONCRETE,w/7.,dx/7.,dy/7.); float k=smoothstep(1.6,.3,px); c*=mix(1.,r.r,.8*k); N=normalize(vec3(r.b*.3*k,1.,r.a*.3*k)); vec2 j=abs(fract(w/6.1)-.5)*6.1; c*=1.-.22*smoothstep(3.02-px,3.05,max(j.x,j.y))*smoothstep(.35,.08,px); }
  } else if(vK==3){ vec2 q=vec2(vS.x,vS.y*1.6); vec4 r=gnd(G_ROCKY,q/6.,dFdx(q)/6.,dFdy(q)/6.); c=vec3(.22,.205,.18)*r.r*1.15; c=mix(c,vec3(.045,.05,.035),smoothstep(1.1,.2,y)*.8); N=normalize(N+vec3(r.b,0.,r.a)*.8); ao=.85; }
  else if(vK==2){ c=mix(vec3(.10,.10,.095),vec3(.34,.30,.25),smoothstep(.16,.13,vS.y)); c=mix(c,vec3(.02,.024,.02),smoothstep(.12,.02,y)*.7); }
  else {
    float slab=vK==0?1.0:vK==1?.45:9.; vec3 wet=vec3(.035,.042,.028);
    if(vS.y<slab||vK==4){ // edge of the deck, or a sea wall down into the water
      vec4 r=gnd(G_CONCRETE,vec2(vS.x,vS.y)/5.,dFdx(vS)/5.,dFdy(vS)/5.); c=(vK==1?vec3(.17,.135,.10):vec3(.27,.262,.245))*mix(1.,r.r,.8)*(.8+.35*texture(tNoise,vec2(vS.x*.05,vS.y*.02)).r);
      if(vK==4){ float j=abs(fract(vS.x/3.05)-.5)*3.05; c*=1.-.35*smoothstep(1.50-px,1.515,j)*smoothstep(.3,.06,px); float f=abs(fract(vS.x/12.2)-.5)*12.2; c=mix(c,vec3(.018),smoothstep(.34+px,.30,f)*smoothstep(3.2,3.0,vS.y)*step(.35,vS.y)); }
      float t=smoothstep(1.35,.75,y+.25*texture(tNoise,vec2(vS.x*.09,.3)).g); c=mix(c,wet,t*.85); ao=mix(.7,1.,smoothstep(0.,2.,y));
    } else { // piles, row behind row, in the dark under the deck
      vec3 T=normalize(cross(vec3(0.,1.,0.),N)); float k=-dot(V,T)/max(dot(V,N),.12)*-1.; c=vec3(0.); float sp=vK==0?3.7:2.9,rd=vK==0?.26:.17,hit=0.; ao=0.;
      for(int i=0;i<3;i++){ float dp=float(i)*sp,s=vS.x+k*dp*sign(dot(T,vec3(N.z,0.,-N.x))),a=abs(fract(s/sp)-.5)*sp; float g=smoothstep(sp*.5-rd-px,sp*.5-rd,a)*(1.-hit); c+=(vK==0?vec3(.23,.22,.20):vec3(.15,.12,.09))*g; ao+=g*(i==0?.62:i==1?.22:.10); hit=max(hit,g); }
      c=mix(vec3(.012,.013,.012),c,hit); c=mix(c,wet*.8,smoothstep(1.4,.7,y)*.8*hit); ao=mix(.10,ao,hit);
      vec3 q=c*(uSunCol/PI*max(dot(N,uSunDir),0.)*sunShadow(vRel,N)*cloudShade(vRel)*ao+skyIrr(N)*ao); o=vec4(aerial(q,vRel),1.); return;
    }
  }
  float sh=sunShadow(vRel,N)*cloudShade(vRel); vec3 q=c*(uSunCol/PI*max(dot(N,uSunDir),0.)*sh+skyIrr(N)*ao); q+=c*vec3(1.,.74,.44)*uNight*.035*step(float(vK),1.5+float(vK==4)*9.);
  if(uWet>0.&&N.y>.9){ float f=(pow(1.-max(V.y,0.),5.)*.45+.03)*exp(-d/1500.); q=mix(q*mix(1.,.72,uWet),skyMir(reflect(-V,vec3(0.,1.,0.))),f*uWet); }
  o=vec4(aerial(q,vRel),1.);
}`;

// ---- wires: a ribbon that always faces the eye and hangs as it should --------
const WIRE_V = SURFACE + /* glsl */`
in vec2 position; in vec4 aA,aB; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform float uThinK; out vec3 vRel,vN,vL; out vec4 vC; flat out float vM; out float vA; // aA: one end and the sag, aB: the other end and the radius
void main(){ float t=position.x; vec3 D=aB.xyz-aA.xyz,p=aA.xyz+D*t; p.y-=aA.w*4.*t*(1.-t); D.y-=aA.w*4.*(1.-2.*t); vRel=(modelMatrix*vec4(p,1.)).xyz; float l=length(vRel); vec3 s=normalize(cross(D,vRel)); float px=l*uThinK,R=max(aB.w,px); vA=clamp(pow(aB.w/R,.8)*1.5,0.,1.)*smoothstep(3200.,2400.,l); vRel+=s*position.y*R; vN=normalize(vec3(0.,1.,0.)-vRel/l*.5); vL=p; vC=vec4(.42,.43,.44,1.); vM=0.;
  gl_Position=projectionMatrix*viewMatrix*vec4(bend(vRel),1.); }`;

// ---- repeated models around the eye, rebuilt from the list as you fly along --
class Props {
  constructor(engine, mats, lods, max, casts = []) {
    this.max = max; this.n = lods.map(() => 0); this.set = lods.map((f, l) => {
      const b = new Builder(); f(b); const src = b.build(mats), ib = new THREE.InstancedInterleavedBuffer(new Float32Array(max[l] * 8), 8).setUsage(THREE.DynamicDrawUsage), all = [];
      for (const c of src.children) { const g = new THREE.InstancedBufferGeometry(); for (const k in c.geometry.attributes) g.setAttribute(k, c.geometry.attributes[k]); g.setAttribute('aInst', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('aSize', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(); const thin = c.material === mats.thin;
        const add = (scene, mat, ro) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = ro; scene.add(m); all.push(m); }; add(engine.scene, thin ? mats.thinZ : mats.solidZ, thin ? 6 : 1); for (const i of casts[l] || []) add(engine.shadows.c[i].scene, thin ? mats.thinZS : mats.solidZS, 0); }
      return { ib, all }; });
  }
  begin() { this.n.fill(0); }
  put(l, x, y, z, a, sx, sy, sz, tone = 32767) { if (this.n[l] >= this.max[l]) return; const d = this.set[l].ib.array, o = this.n[l]++ * 8; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = a; d[o + 4] = sx; d[o + 5] = sy; d[o + 6] = sz; d[o + 7] = tone; }
  end() { this.set.forEach((s, l) => { const n = this.n[l]; if (n) { s.ib.clearUpdateRanges(); s.ib.addUpdateRange(0, n * 8); s.ib.needsUpdate = true; } for (const m of s.all) { m.visible = n > 0; m.geometry.instanceCount = n; } }); }
  move(x, y, z) { for (const s of this.set) for (const m of s.all) m.position.set(x, y, z); }
  hide() { for (const s of this.set) for (const m of s.all) m.visible = false; }
}
const rgb = (r, g, b) => Math.round(r * 31) * 1024 + Math.round(g * 31) * 32 + Math.round(b * 31), WHITE = rgb(.96, .95, .92);
const BOATS = [[WHITE, rgb(.93, .92, .86), WHITE, rgb(.86, .87, .88), rgb(.95, .93, .88)], [rgb(.13, .22, .42), rgb(.10, .16, .30), rgb(.20, .36, .52)], [rgb(.55, .20, .14), rgb(.18, .36, .28), rgb(.70, .58, .36)]];
const tankTone = t => { let r = (t >> 5) / 7, g = (t >> 2 & 7) / 7, b = (t & 3) / 3; const m = (r + g + b) / 3; [r, g, b] = [r, g, b].map(v => m + (v - m) * .45); const k = Math.min(1, .42 + m * .62) / Math.max(.2, m); return rgb(Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)); };

export class Site {
  constructor(engine, world) {
    this.e = engine; this.w = world; this.at = { x: 1e9, y: 0, z: 1e9 }; this.pend = 1; const S = world.structures, mats = S.mats, touch = engine.touch, k = touch ? .5 : 1, N = v => Math.round(v * k), c1 = [[1]], c12 = touch ? [[1], []] : [[1, 2], [2]];
    const P = (lods, max, casts) => new Props(engine, mats, lods, max, casts);
    this.props = { pylon: P([b => M.pylon(b, true), b => M.pylon(b, false)], [N(60), N(420)], [[1, 2], [2]]), pole: P([M.pole], [N(700)], c1), tank: P([b => M.tank(b, true), b => M.tank(b, false)], [N(40), N(640)], [[1, 2], [2]]), water: P([M.waterTower], [60], [[1, 2]]), mast: P([b => M.radioMast(b, true), b => M.radioMast(b, false)], [16, 200], [[1, 2], []]), flood: P([M.floodMast], [N(400)], [[1, 2]]), lamp: P([M.lamp], [N(500)], c1), sigS: P([b => M.signal(b, 4.6)], [N(150)], c1), sigL: P([b => M.signal(b, 8)], [N(150)], c1), motor: P([b => M.motorBoat(b, true), b => M.motorBoat(b, false)], [N(200), N(3000)], c12), sail: P([b => M.sailBoat(b, true), b => M.sailBoat(b, false)], [N(200), N(3000)], c12) };
    engine.worker.run('site', { url: abs('data/site.png') }).then(d => { this.d = d; this.build(d); }).catch(err => console.warn('site', err)).finally(() => { this.pend = 0; });
  }
  get pendingCount() { return this.pend; }
  build(d) {
    const e = this.e, S = this.w.structures, V3 = (x, y, z) => new THREE.Vector3(x, y, z), [m0, m1] = stackMaterials(); this.solid = []; const lights = [];
    // containers, 512 m a mesh; the ground of the port moves with the eye, so the squares keep their own origin
    this.chunks = []; const A = d.stacks.data, C = d.stacks.chunks; for (let i = 0; i < C.length; i += 4) { const [s, n, cx, cz] = C.slice(i, i + 4); for (let j = s; j < s + n; j++) { A[j * 8] -= cx; A[j * 8 + 2] -= cz; } } const ib = new THREE.InstancedInterleavedBuffer(A, 8);
    for (let i = 0; i < C.length; i += 4) { const g = stackGeo(ib, C[i + 1], C[i], new THREE.Sphere(V3(0, 8, 0), STACK * .72 + 12)), m = new THREE.Mesh(g, m0); m.renderOrder = 1; e.scene.add(m); const sh = e.shadows.c.filter(c => c.i > 0 && c.i < 3).map(c => { const q = new THREE.Mesh(g, m1); c.scene.add(q); return q; }); this.chunks.push({ x: C[i + 2], y: 0, z: C[i + 3], m, sh, far: 9000 }); }
    // piers and quays
    const du = env({ tClip: U.tClip, uClip: U.uClip, tGnd: U.tGnd, uGnd: U.uGnd, uThinK: U.uThinK }), dm = sh => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: du, vertexShader: DECK_V, fragmentShader: sh ? DEPTH_FRAG : DECK_F, defines: sh ? { SHADOW: 1 } : {}, side: THREE.DoubleSide }), a = dm(false), b = dm(true);
    for (const q of d.decks) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.p, 3)); g.setAttribute('aN', new THREE.BufferAttribute(q.n, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(q.s, 2)); g.setIndex(new THREE.BufferAttribute(q.i, 1)); g.boundingSphere = new THREE.Sphere(V3(0, 0, 0), q.r + 10); const m = new THREE.Mesh(g, a); m.renderOrder = 4; e.scene.add(m); const sh = e.shadows.c.filter(c => c.i > 0 && c.i < 3).map(c => { const s = new THREE.Mesh(g, b); c.scene.add(s); return s; }); this.chunks.push({ x: q.x, y: 0, z: q.z, m, sh, far: 26000 }); }
    // cranes: four kinds, boom down or up, green at the outer terminal and white elsewhere
    const G = [[], [], [], []]; for (let i = 0; i < d.cranes.length; i += 4) { const [x, z, h, down] = d.cranes.slice(i, i + 4), y = Math.max(2.6, this.w.ground(x, z)); G[(x < 7700 && z > -3500 ? 2 : 0) + (down ? 0 : 1)].push([x, y, z, h]); this.solid.push(['vinç', x, z, h, 10, 17, y + 74]); const top = down ? 75 : 109, f = down ? 0 : 26; lights.push([x + Math.sin(h) * f, y + top, z + Math.cos(h) * f, 1, .07, .04, 4, 1.5, .4]); for (const s of [-1, 1]) lights.push([x + Math.cos(h) * 5 * s, y + 43, z - Math.sin(h) * 5 * s, 1, .93, .78, 2.2, 0, .5]); }
    G.forEach((l, i) => { if (!l.length) return; const q = new Builder(); M.shoreCrane(q, !(i & 1), i > 1 ? 0x2d6b46 : 0xd9dbd8, i > 1 ? 0xe4e5e1 : 0xe9eae7); S.addMany(q, l, { far: 24000 }); });
    // ships at their berths
    for (let i = 0; i < d.ships.length; i += 6) { const [x, z, h, L, W, look] = d.ships.slice(i, i + 6), q = new Builder(), st = M.cargoShip(q, L, W, look, i), P = d.cranes; let best = 1e9, side = 1; for (let j = 0; j < P.length; j += 4) { const dx = P[j] - x, dz = P[j + 1] - z, l = Math.hypot(dx, dz); if (l < best) { best = l; side = dx * Math.cos(h) - dz * Math.sin(h) > 0 ? 1 : -1; } } M.moorings(q, L, W, side);
      const it = S.add(q, x, 0, z, { far: 30000 }); it.g.rotation.y = h; loadStacks(it, st, L); it.r += 20; this.solid.push(['gemi', x, z, h, W / 2 + 1, L / 2 + 1, 34]); lights.push([x, 48, z, 1, .95, .85, 2.4, 0, .4], [x + Math.sin(h) * L * .3, 22, z + Math.cos(h) * L * .3, 1, .82, .6, 1.4, 0, .4]); }
    // red lights on masts, the port's own lamps, signals
    const T = d.things.data; for (let o = 0; o < T.length; o += 8) { const k = T[o + 7], x = T[o], y = T[o + 1], z = T[o + 2]; if (k === 4) { lights.push([x, y + T[o + 4] * 1.1, z, 1, .06, .03, 3.2, 1.6, .4]); if (T[o + 4] > 40) lights.push([x, y + T[o + 4] * .5, z, 1, .06, .03, 1.2, 0, .3]); } else if (k === 5) lights.push([x, y + 28, z, 1, .94, .80, 2.8, 0, .9]); else if (k === 6) { const h = T[o + 3], q = T[o + 5] > 6.4 ? 8 : 4.6, g = (x * .13 + z * .07) % 1 > .45; lights.push([x + Math.cos(h) * q - Math.sin(h) * .4, y + 5.6, z - Math.sin(h) * q - Math.cos(h) * .4, g ? .12 : 1, g ? 1 : .10, g ? .45 : .05, .16, 0, .22, -Math.sin(h), 0, -Math.cos(h), .3]); } }
    this.w.lights.add(lights);
    // wires
    const seg = e.touch ? 6 : 10, wv = [], wi = []; for (let i = 0; i <= seg; i++) { wv.push(i / seg, -1, i / seg, 1); if (i) wi.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const max = this.wmax = e.touch ? 2200 : 7000, wb = this.wb = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 8), 8).setUsage(THREE.DynamicDrawUsage), wg = new THREE.InstancedBufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wv), 2)); wg.setIndex(wi); wg.setAttribute('aA', new THREE.InterleavedBufferAttribute(wb, 4, 0)); wg.setAttribute('aB', new THREE.InterleavedBufferAttribute(wb, 4, 4)); wg.instanceCount = 0; wg.boundingSphere = new THREE.Sphere();
    const tm = S.mats.thin; this.wire = new THREE.Mesh(wg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: tm.uniforms, vertexShader: WIRE_V, fragmentShader: STRUCT_FRAG, defines: { ...tm.defines }, side: THREE.DoubleSide, alphaToCoverage: tm.alphaToCoverage })); this.wire.frustumCulled = false; this.wire.renderOrder = 6; this.wire.visible = false; e.scene.add(this.wire);
  }
  // calls f(array, offset) for every record of a sorted list within R of the eye
  around(L, m, x, z, R, f) { const q = v => Math.max(0, Math.min(CN - 1, Math.floor((v - O) / CELL))), i0 = q(x - R), i1 = q(x + R), j0 = q(z - R), j1 = q(z + R), D = L.data, S = L.start; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let o = S[j * CN + i] * m, e = S[j * CN + i + 1] * m; o < e; o += m) f(D, o); }
  gather(cam) {
    const A = this.at, P = this.props, K = this.e.q.siteR, X = cam.x, Y = cam.y, Z = cam.z; A.x = X; A.y = Y; A.z = Z; for (const k in P) P[k].begin(); const over = Y - Math.max(0, this.w.ground(X, Z)), R = { 0: 7000 * K, 1: 1100 * K, 2: 13000 * K, 3: 9000 * K, 4: 8000 * K, 5: 3500 * K, 6: 600 * K };
    this.around(this.d.things, 8, X, Z, 13000 * K, (D, o) => {
      const k = D[o + 7], x = D[o] - X, y = D[o + 1] - Y, z = D[o + 2] - Z, d = Math.hypot(x, y, z); if (d > R[k]) return; const a = D[o + 3], h = D[o + 4], r = D[o + 5];
      if (k === 0) { const s = h / 34; P.pylon.put(d < 900 * K ? 0 : 1, x, y, z, a, s, s, s); } else if (k === 1) { const s = h / 11; P.pole.put(0, x, y, z, a, s > 1.5 ? 1.5 : 1, s, s > 1.5 ? 1.5 : 1); } else if (k === 2) P.tank.put(d < 900 * K ? 0 : 1, x, y, z, a, r, h, r, tankTone(D[o + 6])); else if (k === 3) P.water.put(0, x, y, z, a, r, h, r); else if (k === 4) { const s = h / 60; P.mast.put(d < 1100 * K ? 0 : 1, x, y, z, a, s < .6 ? .55 : s, s, s < .6 ? .55 : s); } else if (k === 5) P.flood.put(0, x, y, z, a, 1, h / 30, 1); else P[r > 6.4 ? 'sigL' : 'sigS'].put(0, x, y, z, a, 1, 1, 1); });
    const rb = 3600 * K; if (over < rb) this.around(this.d.boats, 6, X, Z, rb, (D, o) => { const x = D[o] - X, z = D[o + 1] - Z, d = Math.hypot(x, Y, z); if (d > rb) return; const q = Math.imul(Math.round(D[o] * 4) ^ Math.round(D[o + 1] * 4) * 31, 2654435761) >>> 8 & 1023, c = BOATS[D[o + 5]], w = D[o + 4] / 3.3, l = D[o + 3] / 10, s = (l + 1) / 2; P[q % 100 < 58 && w < 1.35 ? 'sail' : 'motor'].put(d < 420 * K ? 0 : 1, x, -Y, z, D[o + 2], w, s, l, c[q % c.length]); });
    const rl = 480 * K, L = [this.w.lampCells || [], this.w.deckLamps || []]; if (over < rl + 40) for (const l of L) for (const c of l) { const b = c.box; if (b[0] - rl > X || b[2] + rl < X || b[1] - rl > Z || b[3] + rl < Z) continue; const p = c.pos, q = c.dir; for (let i = 0, n = p.length / 3; i < n; i++) { const x = p[i * 3] - X, z = p[i * 3 + 2] - Z; if (Math.abs(x) < rl && Math.abs(z) < rl && x * x + z * z < rl * rl) P.lamp.put(0, x, p[i * 3 + 1] - 9 - Y, z, q[i], 1, 1, 1); } }
    for (const k in P) P[k].end();
    // wires of the lines close by: three phases twice and one for lightning on towers, three on poles
    const wb = this.wb.array, rw = 3000 * K; let n = 0; const put = (D, o, ka, kb, da, db, r, sag) => { if (n >= this.wmax) return; const i = n++ * 8; wb[i] = D[o] + D[o + 4] * ka - X; wb[i + 1] = D[o + 1] + da - Y; wb[i + 2] = D[o + 2] + D[o + 5] * ka - Z; wb[i + 3] = sag; wb[i + 4] = D[o + 6] + D[o + 10] * kb - X; wb[i + 5] = D[o + 7] + db - Y; wb[i + 6] = D[o + 8] + D[o + 11] * kb - Z; wb[i + 7] = r; };
    this.around(this.d.spans, 13, X, Z, rw + 800, (D, o) => { const hv = D[o + 12], x = (D[o] + D[o + 6]) / 2 - X, z = (D[o + 2] + D[o + 8]) / 2 - Z, l = Math.hypot(D[o + 6] - D[o], D[o + 8] - D[o + 2]), d = Math.hypot(x, z) - l / 2, ha = D[o + 3], hb = D[o + 9]; if (d > (hv ? rw : rw * .27)) return; const s = l * l * (hv ? 5.5e-5 : 9e-5) + .1;
      const f = h => h > 23 ? [[-1, .618, .843], [1, .618, .843], [-1, .73, 1], [1, .73, 1], [-1, .842, .843], [1, .842, .843], [0, 1, 0]] : h > 15 ? [[-1, .93, 1], [1, .83, 1], [-1, .73, 1]] : [[-1, .945, 1], [.5, .945, 1], [1, .945, 1]], a = f(ha), b = f(hb); for (let i = 0; i < Math.min(a.length, b.length); i++) put(D, o, a[i][0] * a[i][2], b[i][0] * b[i][2], ha * a[i][1], hb * b[i][1], i === 6 ? .02 : hv ? .035 : .018, i === 6 ? s * .8 : s); });
    if (n) { this.wb.clearUpdateRanges(); this.wb.addUpdateRange(0, n * 8); this.wb.needsUpdate = true; } this.wire.geometry.instanceCount = n; this.wire.visible = n > 0;
  }
  update(dt, cam, e) {
    if (!this.d || !this.wire) return; const A = this.at, K = e.q.siteR; if (Math.hypot(cam.x - A.x, (cam.y - A.y) * .7, cam.z - A.z) > 45 + 30 * K || this.k !== K || this.lamps !== !!this.w.lampCells + !!this.w.deckLamps) { this.k = K; this.lamps = !!this.w.lampCells + !!this.w.deckLamps; this.gather(cam); }
    const x = A.x - cam.x, y = A.y - cam.y, z = A.z - cam.z; for (const k in this.props) this.props[k].move(x, y, z); this.wire.position.set(x, y, z);
    for (const c of this.chunks) { const X = c.x - cam.x, Z = c.z - cam.z; c.m.position.set(X, c.y - cam.y, Z); c.m.visible = Math.hypot(X, Z, cam.y) < c.far * K + 400; for (const s of c.sh) s.position.copy(c.m.position); }
  }
  shadow(c, fr, cam) { if (!this.chunks) return; if (c.i > 0 && c.i < 3) for (const q of this.chunks) q.sh[c.i - 1].visible = q.m.position.length() < c.R * 2 + q.m.geometry.boundingSphere.radius; }
  // what a point runs into, or null
  hit(x, y, z) {
    if (!this.d || !this.solid) return null; if (y < 110) for (const [n, a, b, h, w, l, t] of this.solid) { if (y > t || Math.abs(x - a) > l + w || Math.abs(z - b) > l + w) continue; const s = Math.sin(h), c = Math.cos(h), dx = x - a, dz = z - b; if (Math.abs(dx * s + dz * c) < l && Math.abs(dx * c - dz * s) < w) return n; }
    let r = null; const g = this.w.ground(x, z); if (y - g > 75) return null; this.around(this.d.things, 8, x, z, 40, (D, o) => { const k = D[o + 7]; if (r || k === 6 || y - D[o + 1] > D[o + 4]) return; const d = Math.hypot(x - D[o], z - D[o + 2]); if (d < (k === 0 ? 2.2 : k === 2 || k === 3 ? D[o + 5] : k === 4 ? 1.4 : .5)) r = k === 2 || k === 3 ? 'tank' : 'direk'; }); if (r) return r;
    this.around(this.d.spans, 13, x, z, 600, (D, o) => { if (r || !D[o + 12]) return; const ax = D[o], az = D[o + 2], dx = D[o + 6] - ax, dz = D[o + 8] - az, l2 = dx * dx + dz * dz, t = ((x - ax) * dx + (z - az) * dz) / l2; if (t < 0 || t > 1 || Math.hypot(x - ax - dx * t, z - az - dz * t) > 5) return; const top = D[o + 1] + D[o + 3] + (D[o + 7] + D[o + 9] - D[o + 1] - D[o + 3]) * t - l2 * 5.5e-5 * 4 * t * (1 - t); if (y < top + .5 && y > top * .62 + (D[o + 1] + (D[o + 7] - D[o + 1]) * t) * .38 - 1) r = 'hat'; }); return r;
  }
}
