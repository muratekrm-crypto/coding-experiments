import * as THREE from '../../vendor/three.min.js';
import { U } from './uniforms.js';
import { fsMaterial, runPass, rt } from './pass.js';

// Frame pipeline: HDR scene (MSAA) -> clouds and fog -> see-through things ->
// automatic exposure -> bloom -> film-like tone curve -> screen.
const EXPO = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec4 uP;
void main(){ // 12x12 stratified log average, weighted to the middle of the view
  float s=0.,w=0.; for(int j=0;j<12;j++) for(int i=0;i<12;i++){ vec2 p=(vec2(i,j)+.5)/12.; vec3 c=textureLod(t,p,0.).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); vec2 q=p-vec2(.5,.52); float k=exp(-dot(q,q)*5.)+.12; s+=k*log(clamp(l,1e-5,60.)); w+=k; }
  o=vec4(s/w,0.,0.,1.);
}`;
const ADAPT = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tLum,tPrev; uniform vec4 uP,uQ; // rate, min, max, compensation ; exposure expected from the daylight, its weight
void main(){ float l=exp(texelFetch(tLum,ivec2(0),0).r); float key=.225*pow(max(l,1e-4),.38); float e=clamp(exp(mix(log(key/max(l,1e-5)),log(uQ.x),uQ.y))*uP.w,uP.y,uP.z); float p=texelFetch(tPrev,ivec2(0),0).r; if(!(p>0.)||uP.x>=1.) p=e; o=vec4(exp(mix(log(p),log(e),uP.x)),0.,0.,1.); }`;
const DOWN = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec4 uP; uniform sampler2D tExp;
vec3 S(vec2 d){ vec3 c=textureLod(t,vUv+d*uP.xy,0.).rgb; return uP.z>0.?min(c*texelFetch(tExp,ivec2(0),0).r,vec3(40.)):c; }
vec3 K(vec3 c){ return c/(1.+dot(c,vec3(.3,.5,.2))*uP.w); }
void main(){ vec3 a=S(vec2(-1.,-1.)),b=S(vec2(1.,-1.)),c=S(vec2(-1.,1.)),d=S(vec2(1.,1.)),e=S(vec2(0.)); vec3 s=K(a)+K(b)+K(c)+K(d)+K(e)*2.; s/=6.; o=vec4(uP.w>0.?s/(1.-min(dot(s,vec3(.3,.5,.2))*uP.w,.98)):s,1.); }`;
const UP = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec4 uP;
void main(){ vec3 s=vec3(0.); s+=textureLod(t,vUv+uP.xy*vec2(-1.,0.),0.).rgb*2.; s+=textureLod(t,vUv+uP.xy*vec2(1.,0.),0.).rgb*2.; s+=textureLod(t,vUv+uP.xy*vec2(0.,1.),0.).rgb*2.; s+=textureLod(t,vUv+uP.xy*vec2(0.,-1.),0.).rgb*2.;
  s+=textureLod(t,vUv+uP.xy*vec2(-1.,-1.),0.).rgb+textureLod(t,vUv+uP.xy*vec2(1.,-1.),0.).rgb+textureLod(t,vUv+uP.xy*vec2(-1.,1.),0.).rgb+textureLod(t,vUv+uP.xy*vec2(1.,1.),0.).rgb; s+=textureLod(t,vUv,0.).rgb*4.; o=vec4(s/16.*uP.z,1.); }`;
const GLARE_V = /* glsl */`precision highp float; precision highp sampler2D;
in vec3 position; out vec2 vUv; out vec3 vSun; uniform sampler2D t; uniform vec4 uSun; uniform vec3 uSunL;
void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); vSun=vec3(0.); // how much of the disc is in sight, from the picture itself
  if(uSun.z>0.){ float s=0.,n=max(dot(uSunL,vec3(.3,.5,.2))*85.,1e-3); for(int i=0;i<9;i++){ float a=float(i)*.785; vec2 d=i==8?vec2(0.):vec2(cos(a)*uSun.w,sin(a))*uSun.z*.62; vec2 p=uSun.xy+d; if(p.x>0.&&p.y>0.&&p.x<1.&&p.y<1.) s+=min(dot(textureLod(t,p,0.).rgb,vec3(.3,.5,.2))/n,1.); } vec2 e=max(abs(uSun.xy-.5)-.5,0.); vSun=uSunL*s/9.; } }`;
const FINAL = /* glsl */`
in vec2 vUv; in vec3 vSun; uniform vec4 uSun; uniform float uTan; out vec4 o; uniform sampler2D t,tBloom,tExp; uniform vec4 uP,uG; uniform vec2 uPx; uniform float uTime,uFade,uGrain;
// AgX tone curve (Troy Sobotka), polynomial fit
vec3 agx(vec3 c){
  c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c,vec3(1e-6));
  c=clamp((log2(max(c,vec3(1e-8)))+11.5)/(3.4+11.5),0.,1.); vec3 x=c,x2=x*x,x4=x2*x2;
  return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
}
vec3 agxOut(vec3 c){ c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c; return pow(max(c,vec3(0.)),vec3(2.2)); }
vec3 look(vec3 c){ float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,vec3(0.)),vec3(uG.x)); return l+(c-l)*uG.y; }
vec3 tone(vec3 c){ return agxOut(look(agx(c))); }
vec3 gam(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); }
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){
  float ex=texelFetch(tExp,ivec2(0),0).r; vec3 bl=textureLod(tBloom,vUv,0.).rgb;
  vec3 c=textureLod(t,vUv,0.).rgb*ex;
  if(uP.x>.5){ // FXAA on tone-compressed neighbours when there is no MSAA
    #define Q(d) (textureLod(t,vUv+(d)*uPx,0.).rgb*ex)
    #define C(v) ((v)/(1.+L(v)))
    vec3 nw=C(Q(vec2(-1.,-1.))),ne=C(Q(vec2(1.,-1.))),sw=C(Q(vec2(-1.,1.))),se=C(Q(vec2(1.,1.))),m=C(c); float a=L(nw),b=L(ne),d=L(sw),e=L(se),f=L(m),lo=min(f,min(min(a,b),min(d,e))),hi=max(f,max(max(a,b),max(d,e)));
    if(hi-lo>max(.03,hi*.1)&&f<max(max(a,b),max(d,e))*1.25+.02){ vec2 dir=vec2(-((a+b)-(d+e)),((a+d)-(b+e))); float r=max((a+b+d+e)*.03125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+r),-8.,8.); vec3 A=.5*(C(Q(dir*(1./3.-.5)))+C(Q(dir*(2./3.-.5)))),B=A*.5+.25*(C(Q(dir*-.5))+C(Q(dir*.5))); float lb=L(B); vec3 r2=(lb<lo||lb>hi)?A:B; c=r2/max(1.-L(r2),.02); }
  } else if(uP.y>0.){ // light sharpening, also recovers detail lost when upscaling
    vec3 s=(textureLod(t,vUv+vec2(uPx.x,0.),0.).rgb+textureLod(t,vUv-vec2(uPx.x,0.),0.).rgb+textureLod(t,vUv+vec2(0.,uPx.y),0.).rgb+textureLod(t,vUv-vec2(0.,uPx.y),0.).rgb)*.25*ex; float k=uP.y/(1.+L(abs(c-s))*2.); c=max(c+(c-s)*k,min(c,s)*.5);
  }
  c=mix(c,bl*uG.z,uP.z); vec2 q=vUv-.5;
  if(vSun.r>0.){ vec2 d=(vUv-uSun.xy)*2.*uTan; d.x/=uSun.w; float r=length(d); c+=vSun*ex*(1.3*exp(-r*95.)+.2*exp(-r*24.)+.034*exp(-r*5.)); } c*=1.-dot(q,q)*uP.w;
  c=gam(tone(c)); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))))-.5; c+=n*(1.+uGrain)/255.; o=vec4(c*uFade,1.);
}`;

export class Pipeline {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.rev = renderer.reversed; this.w = this.h = 0;
    const T = v => ({ value: v }), V4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) });
    const one = { type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; // some phones only draw to half floats
    this.lum = rt(1, 1, one); this.exp = [0, 1].map(() => rt(1, 1, one)); this.ei = 0; this.snap = 3;
    this.mE = fsMaterial(EXPO, { t: T(null), uP: V4(0, 0, 0, 0) });
    this.mA = fsMaterial(ADAPT, { tLum: T(this.lum.texture), tPrev: T(null), uP: V4(0.05, 0.05, 60, 1), uQ: V4(0.28, 0.65, 0, 0) });
    this.mD = fsMaterial(DOWN, { t: T(null), uP: V4(0, 0, 0, 0), tExp: T(null) });
    this.mU = fsMaterial(UP, { t: T(null), uP: V4(0, 0, 1, 0) }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mF = fsMaterial(FINAL, { uSun: V4(0, 0, 0, 1), uSunL: { value: new THREE.Vector3() }, uTan: T(1), t: T(null), tBloom: T(null), tExp: T(null), uP: V4(0, 0.25, 0.045, 0.32), uG: V4(1.1, 1.2, 0, 0), uPx: { value: new THREE.Vector2() }, uTime: U.uTime, uFade: T(1), uGrain: T(1.2) }, { vertexShader: GLARE_V });
    this.expMul = 1; this.minE = 0.05; this.maxE = 7;
  }
  resize(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    for (const t of [this.main, this.comp, ...(this.mip || [])]) { if (t) { t.depthTexture?.dispose(); t.dispose(); } }
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = rt(w, h, { samples: this.q.samples, depthBuffer: true, depthTexture: depth, storeMultisampledDepthBuffer: false });
    this.depth = depth; this.comp = rt(w, h); this.mip = [];
    for (let i = 1, a = w >> 1, b = h >> 1; i < 8 && a > 3 && b > 3; i++, a >>= 1, b >>= 1) this.mip.push(rt(a, b));
    this.mF.uniforms.uPx.value.set(1 / w, 1 / h);
  }
  // exposure and bloom from the composed HDR frame, then the screen
  finish(dt, target = null) {
    const r = this.r, comp = this.comp;
    this.mE.uniforms.t.value = comp.texture; runPass(r, this.mE, this.lum);
    const p = this.exp[this.ei], n = this.exp[this.ei ^= 1]; this.mA.uniforms.tPrev.value = p.texture; this.mA.uniforms.uP.value.set(this.snap > 0 ? 1 : 1 - Math.exp(-dt * 1.6), this.minE, this.maxE, this.expMul); if (this.snap > 0) this.snap--;
    runPass(r, this.mA, n); this.mD.uniforms.tExp.value = this.mF.uniforms.tExp.value = n.texture; U.tExp && (U.tExp.value = n.texture);
    let src = comp; const D = this.mD.uniforms;
    for (let i = 0; i < this.mip.length; i++) { D.t.value = src.texture; D.uP.value.set(1 / src.width, 1 / src.height, i ? 0 : 1, i ? 0 : 0.25); runPass(r, this.mD, this.mip[i]); src = this.mip[i]; }
    const Up = this.mU.uniforms; const ac = r.autoClear; r.autoClear = false;
    for (let i = this.mip.length - 1; i > 0; i--) { Up.t.value = this.mip[i].texture; Up.uP.value.set(1 / this.mip[i].width, 1 / this.mip[i].height, 0.92, 0); runPass(r, this.mU, this.mip[i - 1]); }
    r.autoClear = ac; let sum = 0; for (let i = 0; i < this.mip.length; i++) sum += 0.92 ** i;
    const F = this.mF.uniforms; F.t.value = comp.texture; F.tBloom.value = this.mip[0].texture; F.uP.value.x = this.q.samples > 0 ? 0 : 1; F.uP.value.z = this.bloom ?? 0.06;
    F.uG.value.z = 1 / sum;
    runPass(r, this.mF, target);
  }
}
