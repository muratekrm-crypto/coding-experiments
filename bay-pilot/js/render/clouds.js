import * as THREE from '../../vendor/three.min.js';
import { U, env } from './uniforms.js';
import { SURFACE } from './glsl.js';
import { fsMaterial, runPass, rt } from './pass.js';
import { AO_GLSL } from './ao.js';
import { clamp, smooth, lerp } from '../core/geo.js';

// Volumetric weather: a slab of cumulus or stratus, and the marine fog that
// pours through the Golden Gate. Both are ray-marched at reduced resolution,
// accumulated over time and shade the ground through one shadow map.
const NOISE3 = /* glsl */`
in vec2 vUv; out vec4 o; uniform float uZ; uniform vec4 uP;
vec3 h3(vec3 p,float n){ p=mod(p,n); p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float worley(vec3 p,float n){ p*=n; vec3 i=floor(p),f=p-i; float m=1.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z),d=g+h3(i+g,n)-f; m=min(m,dot(d,d)); } return 1.-sqrt(m); }
float grad(vec3 i,vec3 f,float n){ return dot(h3(i+17.,n)*2.-1.,f); }
float perlin(vec3 p,float n){ p*=n; vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); vec2 e=vec2(0.,1.);
  return mix(mix(mix(grad(i,f,n),grad(i+e.yxx,f-e.yxx,n),u.x),mix(grad(i+e.xyx,f-e.xyx,n),grad(i+e.yyx,f-e.yyx,n),u.x),u.y),mix(mix(grad(i+e.xxy,f-e.xxy,n),grad(i+e.yxy,f-e.yxy,n),u.x),mix(grad(i+e.xyy,f-e.xyy,n),grad(i+1.,f-1.,n),u.x),u.y),u.z); }
void main(){ vec3 p=vec3(vUv,uZ); float pf=0.,a=.5; for(float n=4.;n<=32.;n*=2.){ pf+=a*perlin(p,n); a*=.55; } pf=clamp(pf*.95+.5,0.,1.);
  float w1=worley(p,4.)*.625+worley(p,8.)*.25+worley(p,16.)*.125, w2=worley(p+.37,8.)*.625+worley(p+.37,16.)*.25+worley(p+.37,32.)*.125;
  o=vec4(clamp((pf-(1.-w1)*.62)/(1.-(1.-w1)*.62),0.,1.),w1,w2,pf); }`;

const DENS = /* glsl */`
uniform sampler3D tN3; uniform sampler2D tFog; uniform vec4 uCl,uCl2,uFogP,uFogB; uniform vec3 uCw,uFw;
// uCl: base m, top m, coverage, density /m ; uCl2: cell size m, stratus 0..1, detail, anvil
float cover(vec2 w){ vec2 q=(w+uCw.xz); float a=textureLod(tNoise,q/41000.,0.).r,b=textureLod(tNoise,q/13000.+.31,0.).g; if(uCl2.y>.5) return clamp((a*.68+b*.42-(1.-uCl.z)*.98)*3.2+uCl.z*.35,0.,1.);
  float c=textureLod(tNoise,q/uCl2.x*.83+.17,1.).r; return clamp((a*.42+b*.30+c*.46-mix(.695,.32,uCl.z))*5.5,0.,1.); } // fair weather: separate heaps, tallest in their middle
float cloudD(vec3 w,float cv,float lod,bool fine){
  float h=(w.y-uCl.x)/(uCl.y-uCl.x); if(h<=0.||h>=1.) return 0.; h/=mix(.26+.74*smoothstep(.05,.95,cv),1.,uCl2.y); if(h>=1.) return 0.; vec3 q=(w+uCw)/uCl2.x; float n=textureLod(tN3,vec3(q.x,q.y*1.15,q.z),lod).r;
  float prof=mix(smoothstep(0.,.06,h)*smoothstep(1.,.30,h),smoothstep(0.,.12,h)*smoothstep(1.,.75,h),uCl2.y), d=n-(1.-cv*prof)*mix(.80,.62,uCl2.y)+uCl2.y*prof*.17; if(d<=0.) return 0.;
  if(fine){ vec3 e=textureLod(tN3,(w+uCw*1.4)/(uCl2.x*.19),lod).rgb; d-=mix(e.b,1.-e.b,clamp(h*3.,0.,1.))*uCl2.z*(1.-clamp(d*1.6,0.,1.)); }
  return clamp(d*3.6,0.,1.)*uCl.w*mix(.55,1.25,h);
}
// uFogP: top m, density /m, billow m, on ; uFogB: centre x z, 1/size
float fogTop(vec2 w){ vec2 q=(w-uFogB.xy)*uFogB.z+.5; float f=textureLod(tFog,clamp(q,0.,1.),0.).r; return f; }
float fogD(vec3 w,float f,float lod,bool fine){
  if(f<=.004) return 0.; vec3 q=w+uFw; float n=textureLod(tN3,vec3(q.x,q.y*1.8,q.z)/2300.,lod).r*.62+textureLod(tN3,vec3(q.x,q.y*2.,q.z)/6100.+.4,lod).a*.55; float top=uFogP.x*f+uFogP.z*(n-.62)*(.4+f); if(fine) top-=textureLod(tN3,(w+uFw*1.7)/470.,lod).b*34.;
  float d=smoothstep(0.,60.,top-w.y)*smoothstep(-40.,15.,w.y); return d*uFogP.y*smoothstep(.0,.25,f)*(.55+.6*n);
}
`;
const MARCH = SURFACE + DENS + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform sampler2D tDepth,tHist,tHistD; uniform vec3 uRX,uRY,uRZ,uPc; uniform vec4 uProjZ,uMR; uniform mat4 uPrev; uniform int uSteps; uniform float uFrame,uReset;
float hg(float c,float g){ float k=1.+g*g-2.*g*c; return (1.-g*g)/(4.*PI*k*sqrt(k)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// optical depth towards the light
float tauSun(vec3 p,float cv,float s0){ float t=0.,ds=s0,x=ds*.5; for(int i=0;i<5;i++){ vec3 q=p+uSunDir*x; t+=cloudD(q,cv,float(i)*.6,i<2)*ds; ds*=1.75; x+=ds*.9; } return t; }
float tauFogSun(vec3 p,float f,float top){ float t=0.,ds=26.,x=13.; for(int i=0;i<3;i++){ vec3 q=p+uSunDir*x; t+=fogD(q,f,float(i),false)*ds; ds*=2.1; x+=ds*.85; } return t; }
vec3 shade(float tau,float c,float h,vec3 amb0,vec3 amb1,float dens){
  float a=1.,b=1.,g=1.; float L=0.; for(int i=0;i<3;i++){ L+=b*(hg(c,.78*g)*.72+hg(c,-.22*g)*.28)*exp(-tau*a); a*=.28; b*=.62; g*=.45; }
  float pw=1.-.55*exp(-dens*180.); return uSunCol*L*pw*1.35+mix(amb0,amb1,h);
}
void main(){
  vec2 n=vUv*2.-1.; vec3 rd=uRX*n.x+uRY*n.y+uRZ; float rl=length(rd); rd/=rl; float zb=textureLod(tDepth,vUv,0.).r; bool pit=uProjZ.z>.5?zb>uProjZ.w:zb<uProjZ.w; float ndc=uProjZ.z>.5?zb:zb*2.-1.; float far=uProjZ.y/(ndc+uProjZ.x)*rl; bool sky=uProjZ.z>.5?zb<=1e-7:zb>=.9999999; if(sky||far<0.) far=1e6;
  if(pit){ o=vec4(0.,0.,0.,1.); o1=vec4(0.); return; }
  float jit=fract(ign(gl_FragCoord.xy)+uFrame*.61803399), c=dot(rd,uSunDir); vec3 L=vec3(0.); float T=1.,wd=0.,ws=0.; vec3 up=skyIrr(vec3(0.,1.,0.)), dn=skyIrr(vec3(0.,-1.,0.)); vec3 amb0=dn*.55+up*.16,amb1=up*.82;
  // flatten the earth: heights along the ray gain d²/2R
  float y0=uCam.y;
  // --- marine fog
  if(uFogP.w>.5){
    float hi=uFogP.x*1.12+uFogP.z*.5+20.,t0=0.,t1=min(far,42000.); if(y0>hi){ if(rd.y<-1e-4){ float k=-rd.y,A=1.5696e-7*.5,disc=k*k-4.*A*(y0-hi); t0=disc>0.?(k-sqrt(disc))/(2.*A):1e9; } else t0=1e9; } else if(rd.y>1e-3) t1=min(t1,(hi-y0)/rd.y);
    if(t1>t0){ int N=uSteps*3/4; float len=t1-t0,pw=y0>hi?1.6:2.4; float pt=t0; for(int i=0;i<N;i++){
      float a=(float(i)+jit)/float(N),t=t0+len*pow(a,pw),ds=len*pow((float(i)+1.)/float(N),pw)-len*pow(float(i)/float(N),pw); vec3 p=vec3(uCam.x,y0,uCam.z)+rd*t; p.y+=t*t*7.848e-8; if(p.y>hi) continue; float f=fogTop(p.xz); float d=fogD(p,f,clamp(log2(ds/60.),0.,4.),ds<220.); if(d<=0.) continue;
      float top=uFogP.x*f,h=clamp(p.y/max(top,1.),0.,1.); float ts=tauFogSun(p,f,top); vec3 S=shade(ts,c,h,amb0*.8,amb1,d*3.); float e=exp(-d*ds); vec3 at=exp(-tauTo(max(y0,1.)*1e-3,max(p.y,0.)*1e-3,t*1e-3)); vec3 sk=skyLum(rd); S=S*at+sk*(1.-at)*.9; L+=T*S*(1.-e); wd+=T*(1.-e)*t; ws+=T*(1.-e); T*=e; if(T<.01) break; } }
  }
  // --- cloud slab
  if(uCl.z>0.&&T>.01){
    float b0=uCl.x,b1=uCl.y,t0,t1; if(y0<b0){ if(rd.y>.004){ t0=(b0-y0)/rd.y; t1=(b1-y0)/rd.y; } else { float A=7.848e-8,k=rd.y; t0=(-k+sqrt(k*k+4.*A*(b0-y0)))/(2.*A); t1=(-k+sqrt(k*k+4.*A*(b1-y0)))/(2.*A); } } else if(y0>b1){ float A=7.848e-8,k=-rd.y,q=k*k-4.*A*(y0-b1); if(rd.y<0.&&q>0.){ t0=(k-sqrt(q))/(2.*A); float q2=k*k-4.*A*(y0-b0); t1=q2>0.?(k-sqrt(q2))/(2.*A):k/A; } else { t0=1e9; t1=0.; } } else { t0=0.; float A=7.848e-8; if(rd.y>0.) t1=(b1-y0)/max(rd.y,.01); else { float k=-rd.y,q=k*k-4.*A*(y0-b0); t1=q>0.?(k-sqrt(q))/(2.*A):30000.; } }
    t1=min(min(t1,far),t0+22000.); float lim=80000.; if(t1>t0&&t0<lim){
      // long strides through clear air, short ones inside the clouds
      float len=t1-t0,tf=smoothstep(lim,lim*.3,t0),fine=clamp(len/float(uSteps),28.,190.),t=t0+fine*jit*1.5,grow=1.; int N=uSteps*2;
      for(int i=0;i<N&&t<t1;i++){ grow*=1.012; vec3 p=vec3(uCam.x,y0,uCam.z)+rd*t; p.y+=t*t*7.848e-8; float cv=cover(p.xz); if(cv<=.01){ t+=fine*grow*2.6; continue; } float ds=fine*grow*(t0<50.?clamp(t/900.,.35,1.):1.),lod=clamp(log2(ds/110.),0.,3.); float d=cloudD(p,cv,lod,t<34000.); if(d<=0.){ t+=ds*1.5; continue; }
        float tp=t; t+=ds; float h=(p.y-b0)/(b1-b0); vec3 S=shade(tauSun(p,cv,(b1-b0)*.055),c,h,amb0,amb1,d); float e=exp(-d*ds); vec3 at=exp(-tauTo(max(y0,1.)*1e-3,p.y*1e-3,tp*1e-3)); S=S*at+skyLum(rd)*(1.-at); float w=T*(1.-e)*tf; L+=S*w; wd+=w*tp; ws+=w; T*=1.-(1.-e)*tf; if(T<.01) break; }
    }
  }
  float D=ws>1e-3?wd/ws:min(far,40000.); vec4 cur=vec4(L,T);
  // reproject last frame at the clouds' own distance
  vec3 rp=rd*D+uPc; vec4 cp=uPrev*vec4(rp,1.); vec2 pv=cp.xy/cp.w*.5+.5; float w=.90; if(uReset>.5||cp.w<=0.||any(lessThan(pv,vec2(0.)))||any(greaterThan(pv,vec2(1.)))) w=0.;
  if(w>0.){ vec4 h=textureLod(tHist,pv,0.); float hd=textureLod(tHistD,pv,0.).r,fd=min(far,6e4)/6e4; w*=smoothstep(.35,.05,abs(hd-fd)/max(fd,.004)); cur=mix(cur,h,w); }
  o=cur; o1=vec4(min(far,6e4)/6e4,min(D,6e4)/6e4,0.,1.);
}`;
// evens out the grain of the marching over the nearest neighbours
const SOFT = /* glsl */`in vec2 vUv; out vec4 o; uniform sampler2D tCl,tClD; void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tCl,0)-1; float d=texelFetch(tClD,p,0).r,ws=0.; vec4 s=vec4(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 q=clamp(p+ivec2(i,j),ivec2(0),m); float w=float((2-abs(i))*(2-abs(j)))/(1.+30.*abs(texelFetch(tClD,q,0).r-d)/max(d,.002)); s+=texelFetch(tCl,q,0)*w; ws+=w; }
  o=s/ws; }`;
const COMP = AO_GLSL + /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tMain,tCl,tClD,tDepth; uniform vec4 uProjZ; uniform vec2 uLo,uPx;
// distance along the view: -1 for the cockpit, 6e4 for the sky
float away(vec2 u){ float zb=textureLod(tDepth,u,0.).r; bool rev=uProjZ.z>.5; if(rev?zb>uProjZ.w:zb<uProjZ.w) return -1.; if(rev?zb<=1e-7:zb>=.9999999) return 6e4; float z=uProjZ.y/((rev?zb:zb*2.-1.)+uProjZ.x); return z<0.?6e4:min(z,6e4); }
vec3 seen(vec2 u){ return min(max(textureLod(tMain,u,0.).rgb,vec3(0.)),vec3(6e4)); }
// cloud and fog between the eye and a surface at z, from the four nearest points of the small picture
vec4 air(vec2 u,float z){
  float fd=z/6e4,ws=0.; vec2 g=u*uLo-.5,i=floor(g),f=g-i; vec4 s=vec4(0.);
  for(int k=0;k<4;k++){ vec2 e=vec2(k&1,k>>1); ivec2 q=clamp(ivec2(i+e),ivec2(0),ivec2(uLo)-1); vec2 d=texelFetch(tClD,q,0).rg; float w=((k&1)==1?f.x:1.-f.x)*(k>1?f.y:1.-f.y)+1e-3; w/=1e-3+abs(d.r-fd)/max(fd,.002); vec4 a=texelFetch(tCl,q,0);
    if(d.r>fd*1.15) a=mix(vec4(0.,0.,0.,1.),a,smoothstep(.4,1.,fd/max(d.g,1e-6))); // that ray went on behind this surface: only what lies in front counts
    s+=a*w; ws+=w; }
  return s/ws;
}
void main(){
  vec3 c=seen(vUv); float z=away(vUv); if(z<0.){ o=vec4(c,1.); return; } if(uAO.z>0.&&z<6e4) c=corner(c,vUv,z);
  vec4 a=air(vUv,z); c=c*a.a+a.rgb;
  // outlines were smoothed before the fog came in, so those that stand against it need it once more
  float n[4],lo=z,hi=z; vec2 e[4]=vec2[4](vec2(uPx.x,0.),vec2(-uPx.x,0.),vec2(0.,uPx.y),vec2(0.,-uPx.y)); for(int k=0;k<4;k++){ n[k]=away(vUv+e[k]); if(n[k]<0.) n[k]=z; lo=min(lo,n[k]); hi=max(hi,n[k]); }
  if(hi>lo*1.12){ vec3 s=vec3(0.); float m=0.; for(int k=0;k<4;k++){ vec4 b=air(vUv+e[k],n[k]); s+=seen(vUv+e[k])*b.a+b.rgb; m=max(m,abs(b.a-a.a)); } c=mix(c,s*.25,.56*smoothstep(.06,.3,m)); }
  o=vec4(c,1.);
}`;
// r: light through the clouds, g: light through the fog (only for things inside it)
const SHADE = SURFACE + DENS + /* glsl */`in vec2 vUv; out vec4 o; uniform vec4 uC; void main(){
  vec2 w=uC.xy+(vUv-.5)*uC.z; vec3 s=uSunDir/max(uSunDir.y,.08); float t=0.; if(uCl.z>0.){ float H=uCl.y-uCl.x; for(int i=0;i<8;i++){ float y=uCl.x+H*(float(i)+.5)/8.; vec3 p=vec3(w.x+s.x*(y-1200.),y,w.y+s.z*(y-1200.)); t+=cloudD(p,cover(p.xz),1.,false)*H/8.*min(1./max(uSunDir.y,.25),2.5); } }
  float g=0.; if(uFogP.w>.5) for(int i=0;i<5;i++){ float y=uFogP.x*1.1*(float(i)+.5)/5.; vec3 p=vec3(w.x+s.x*(y-1200.),y,w.y+s.z*(y-1200.)); g+=fogD(p,fogTop(p.xz),1.5,false)*uFogP.x*.22*1.4; }
  o=vec4(exp(-t*.55)*.94+.06*step(t,0.),exp(-g*.42),0.,1.); }`;

export class Clouds {
  constructor(engine) {
    this.e = engine; const r = engine.renderer, q = engine.q, n = this.n3 = q.noise3; this.p = { base: 1050, top: 1750, cover: 0, dens: 0.045, cell: 5200, stratus: 0, detail: 0.34, fogTop: 0, fogDens: 0.016, billow: 170, reach: 0 };
    const t = this.vol = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false }); const x = t.texture; x.wrapS = x.wrapT = x.wrapR = THREE.RepeatWrapping; x.minFilter = THREE.LinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = false;
    this.fogTex = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.fogTex.needsUpdate = true; const V = () => ({ value: new THREE.Vector4() }), V3 = () => ({ value: new THREE.Vector3() });
    const d = this.d = { tN3: { value: x }, tFog: { value: this.fogTex }, uCl: V(), uCl2: V(), uFogP: V(), uFogB: V(), uCw: V3(), uFw: V3() };
    this.mM = fsMaterial('', {}); this.mM = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: this.mM.vertexShader, fragmentShader: MARCH, depthTest: false, depthWrite: false, uniforms: env({ ...d, uFarZ: { value: 0 }, tDepth: { value: null }, tHist: { value: null }, tHistD: { value: null }, uRX: U.uRX, uRY: U.uRY, uRZ: U.uRZ, uPc: V3(), uProjZ: U.uProjZ, uMR: V(), uPrev: { value: new THREE.Matrix4() }, uSteps: { value: q.cloudSteps }, uFrame: { value: 0 }, uReset: { value: 1 } }) });
    this.mC = fsMaterial(COMP, { tMain: { value: null }, tCl: { value: null }, tClD: { value: null }, tDepth: { value: null }, uProjZ: U.uProjZ, uLo: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, ...engine.corners.out });
    this.mF = fsMaterial(SOFT, { tCl: { value: null }, tClD: { value: null } });
    this.mS = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: this.mC.vertexShader, fragmentShader: SHADE, depthTest: false, depthWrite: false, uniforms: env({ ...d, uFarZ: { value: 0 }, uC: V() }) });
    this.sh = rt(256, 256, { type: THREE.UnsignedByteType }); this.blank = engine.white; this.f = 0; this.prev = new THREE.Matrix4(); this.pp = new THREE.Vector3(); this.reset = 3; this.shN = 0; this.on = false;
  }
  noise() { if (this.made) return; this.made = true; const m = fsMaterial(NOISE3, { uZ: { value: 0 }, uP: { value: new THREE.Vector4() } }), n = this.n3; for (let i = 0; i < n; i++) { m.uniforms.uZ.value = (i + 0.5) / n; m.uniformsNeedUpdate = true; this.layer(m, i); } this.e.renderer.setRenderTarget(null); m.dispose(); }
  layer(m, i) { const r = this.e.renderer; LAYER.mat(m); r.setRenderTarget(this.vol, i); r.render(LAYER.scene, LAYER.cam); }
  // fog height map: sea fog advances inland, slowed by hills, thinned by warm ground and bay water
  fog(top, reach) {
    this.p.fogTop = top; this.p.reach = reach; if (top <= 0) return; const key = Math.round(top / 10) + ':' + Math.round(reach / 200); if (this.fogKey === key) return; this.fogKey = key;
    const N = 288, size = 72000, cx = 2000, cz = 0, s = size / N, T = this.e.terrain, c = new Float32Array(N * N).fill(1e9), cost = new Float32Array(N * N); this.fogB = [cx, cz, size];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = cx - size / 2 + (i + 0.5) * s, z = cz - size / 2 + (j + 0.5) * s, h = T.height(x, z); const land = h > 0.8, k = clamp(h / top, 0, 1.6); cost[j * N + i] = land ? 1 + 9 * smooth(0.25, 1.05, k) : 0.55; const coast = -5600 - Math.max(0, -z - 1000) * 0.55 - Math.max(0, z - 6000) * 0.1; if (!land && x < coast - 300) c[j * N + i] = 0; }
    const heap = []; const buckets = new Map(); const BW = s * 0.5; const push = (d, i) => { const b = Math.floor(d / BW); let a = buckets.get(b); if (!a) buckets.set(b, a = []); a.push(i); }; for (let i = 0; i < c.length; i++) if (c[i] === 0) push(0, i);
    for (let b = 0; b < 4000 && buckets.size; b++) { const a = buckets.get(b); if (!a) continue; buckets.delete(b); for (let q = 0; q < a.length; q++) { const i = a[q], x = i % N, z = i / N | 0, d0 = c[i]; if (Math.floor(d0 / BW) < b) continue; for (const [dx, dz, l] of NB) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X, d = d0 + s * l * (cost[i] + cost[j]) / 2 * (dx > 0 ? 1 : dx < 0 ? 1.5 : 1.15); if (d < c[j] && d < reach * 1.1) { c[j] = d; const nb = Math.floor(d / BW); if (nb === b) a.push(j); else push(d, j); } } } }
    let f = new Float32Array(N * N); for (let i = 0; i < f.length; i++) f[i] = c[i] >= 1e8 ? 0 : Math.pow(clamp(1 - c[i] / reach, 0, 1), 0.55); for (let k = 0; k < 2; k++) { const g = f.slice(); for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { const i = z * N + x; g[i] = (f[i] * 4 + (f[i - 1] + f[i + 1] + f[i - N] + f[i + N]) * 2 + f[i - N - 1] + f[i - N + 1] + f[i + N - 1] + f[i + N + 1]) / 16; } f = g; }
    const u8 = new Uint8Array(N * N); for (let i = 0; i < u8.length; i++) u8[i] = f[i] * 255; this.fogF = f; this.fogN = N; const t = new THREE.DataTexture(u8, N, N, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.fogTex.dispose(); this.fogTex = this.d.tFog.value = t;
  }
  // how thick the fog is at a point (0..1), for the game's visibility rules
  fogAt(x, y, z) { if (!(this.p.fogTop > 0) || !this.fogF) return 0; const [cx, cz, s] = this.fogB, N = this.fogN, i = Math.floor(((x - cx) / s + 0.5) * N), j = Math.floor(((z - cz) / s + 0.5) * N); if (i < 0 || j < 0 || i >= N || j >= N) return x < -20000 ? smooth(this.p.fogTop + 40, this.p.fogTop - 60, y) : 0; const f = this.fogF[j * N + i]; return f < 0.02 ? 0 : smooth(this.p.fogTop * f + 40, this.p.fogTop * f - 60, y); }
  set(p) { Object.assign(this.p, p); this.reset = 3; this.shN = 0; if (p.fogTop !== undefined || p.reach !== undefined) this.fog(this.p.fogTop, this.p.reach || 15000); }
  get active() { return this.p.cover > 0.01 || this.p.fogTop > 0; }
  render(e, dt) {
    const r = e.renderer, p = this.p, pipe = e.pipe, d = this.d, w = U.uWind.value; if (!this.active) { e.mComp.uniforms.t.value = pipe.main.texture; runPass(r, e.mComp, pipe.comp); U.uCloudShadow.value.w = 0; if (e.world?.lights) e.world.lights.cloud.value = e.white; this.reset = 3; return; }
    this.noise(); d.uCw.value.x -= w.x * dt * 1.6; d.uCw.value.z -= w.y * dt * 1.6; d.uCw.value.y -= dt * 0.7; d.uFw.value.x -= dt * 5.5; d.uFw.value.z -= dt * 0.8; d.uFw.value.y -= dt * 0.9; d.uCl.value.set(p.base, p.top, p.cover, p.dens); d.uCl2.value.set(p.cell, p.stratus, p.detail, 0); d.uFogP.value.set(p.fogTop, p.fogDens, p.billow, p.fogTop > 0 ? 1 : 0); if (this.fogB) d.uFogB.value.set(this.fogB[0], this.fogB[1], 1 / this.fogB[2], 0);
    const lw = Math.max(8, Math.round(pipe.w / e.q.cloudDiv)), lh = Math.max(8, Math.round(pipe.h / e.q.cloudDiv)); if (!this.hist || this.hist[0].width !== lw || this.hist[0].height !== lh) { this.hist?.forEach(t => t.dispose()); this.hist = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(lw, lh, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); return t; }); this.soft?.dispose(); this.soft = rt(lw, lh); this.reset = 3; }
    const a = this.hist[this.f & 1], b = this.hist[(this.f + 1) & 1], u = this.mM.uniforms; this.f++; const cam = e.pos;
    u.tDepth.value = pipe.depth; u.tHist.value = a.textures[0]; u.tHistD.value = a.textures[1]; u.uPc.value.subVectors(cam, this.pp); if (u.uPc.value.length() > 400) this.reset = 2; u.uPrev.value.copy(this.prev); u.uFrame.value = this.f % 64; u.uReset.value = this.reset > 0 ? 1 : 0; u.uSteps.value = e.q.cloudSteps; if (this.reset > 0) this.reset--;
    runPass(r, this.mM, b); this.mF.uniforms.tCl.value = b.textures[0]; this.mF.uniforms.tClD.value = b.textures[1]; runPass(r, this.mF, this.soft); this.prev.multiplyMatrices(e.cam.projectionMatrix, e.cam.matrixWorldInverse); this.pp.copy(cam);
    const c = this.mC.uniforms; c.tMain.value = pipe.main.texture; c.tCl.value = this.soft.texture; c.tClD.value = b.textures[1]; c.tDepth.value = pipe.depth; c.uLo.value.set(lw, lh); c.uPx.value.set(1 / pipe.w, 1 / pipe.h); runPass(r, this.mC, pipe.comp); if (e.world?.lights) e.world.lights.cloud.value = this.soft.texture;
    if (this.shN-- <= 0) { this.shN = 5; const S = 46000, q = 2 * S / 256, sx = Math.round(cam.x / q) * q, sz = Math.round(cam.z / q) * q; this.mS.uniforms.uC.value.set(sx, sz, 2 * S * 0.5, 0); runPass(r, this.mS, this.sh); U.tCloudShadow.value = this.sh.texture; U.uCloudShadow.value.set(sx, sz, 1 / S, U.uSunDir.value.y > 0.03 ? 1 : 0); U.uFogTop.value = p.fogTop > 0 ? p.fogTop : -1; }
    r.setRenderTarget(null);
  }
}
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const LAYER = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g), s = new THREE.Scene(); m.frustumCulled = false; s.add(m); const c = new THREE.Camera(); c.updateProjectionMatrix = () => { }; return { scene: s, cam: c, mat: x => { m.material = x; } }; })();
