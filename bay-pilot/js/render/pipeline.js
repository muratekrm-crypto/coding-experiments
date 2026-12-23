import * as THREE from '../../vendor/three.min.js';
import { U } from './uniforms.js';
import { fsMaterial, runPass, rt } from './pass.js';

// Frame pipeline: HDR scene (MSAA) -> corner shading -> clouds and fog -> see-through things ->
// automatic exposure -> bloom -> camera tone curve -> screen.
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
in vec2 vUv; in vec3 vSun; uniform vec4 uSun; uniform float uTan; out vec4 o; uniform sampler2D t,tBloom,tExp; uniform vec4 uP,uG; uniform vec2 uPx; uniform float uTime,uFade,uGrain; float ex;
float L(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
// the picture is resampled and sharpened in a compressed range, so that glints do not ring
vec3 S(vec2 u){ vec3 c=textureLod(t,u,0.).rgb*ex; return c/(1.+L(c)); }
vec3 wide(vec2 u){ // Catmull-Rom: keeps edges crisp when the 3D picture has fewer pixels than the screen
  vec2 s=u/uPx,b=floor(s-.5)+.5,f=s-b,g=f*f,h=g*f,w0=g-.5*(h+f),w1=1.5*h-2.5*g+1.,w3=.5*(h-g),w2=1.-w0-w1-w3,w=w1+w2,p0=(b-1.)*uPx,p1=(b+w2/w)*uPx,p3=(b+2.)*uPx;
  vec3 c=S(p1)*w.x*w.y+S(vec2(p1.x,p0.y))*w.x*w0.y+S(vec2(p0.x,p1.y))*w0.x*w.y+S(vec2(p3.x,p1.y))*w3.x*w.y+S(vec2(p1.x,p3.y))*w.x*w3.y; return max(c/(w.x*w.y+w.x*w0.y+w0.x*w.y+w3.x*w.y+w.x*w3.y),vec3(0.));
}
// tone curve of a camera (Uchimura): straight through the middle, soft toe and shoulder
vec3 tone(vec3 x){ const float m=.22,l=.22,s0=m+(1.-m)*l,c2=1./(1.-s0); vec3 t=clamp(x/m,0.,1.),w0=1.-t*t*(3.-2.*t),w2=step(vec3(s0),x); return m*pow(t,vec3(1.33))*w0+x*(1.-w0-w2)+(1.-(1.-s0)*exp(-c2*(x-s0)))*w2; }
vec3 gam(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c)); }
void main(){
  ex=texelFetch(tExp,ivec2(0),0).r; vec3 bl=textureLod(tBloom,vUv,0.).rgb*uG.z,c=uP.x>.5?wide(vUv):S(vUv);
  vec3 n=S(vUv+vec2(0.,uPx.y)),s=S(vUv-vec2(0.,uPx.y)),e=S(vUv+vec2(uPx.x,0.)),w=S(vUv-vec2(uPx.x,0.)); // contrast-aware sharpening: strong on soft texture, weak on hard edges
  float a=L(n),b=L(s),d=L(e),f=L(w),g=L(c),lo=min(min(a,b),min(d,min(f,g))),hi=max(max(a,b),max(d,max(f,g))),k=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-4),0.,1.))*uP.y; c=max((c-(n+s+e+w)*k)/(1.-4.*k),lo*.6*c/max(g,1e-4)); c/=max(1.-L(c),.02);
  c*=pow(clamp(L(c)/max(L(bl),1e-4),.3,3.),uG.w); // a little local contrast
  c=mix(c,bl,uP.z); vec2 q=vUv-.5;
  if(vSun.r>0.){ vec2 v=(vUv-uSun.xy)*2.*uTan; v.x/=uSun.w; float r=length(v); c+=vSun*ex*(1.3*exp(-r*95.)+.2*exp(-r*24.)+.034*exp(-r*5.)); } c*=(1.-dot(q,q)*uP.w)*uG.x;
  float l=L(c); c=gam(clamp(tone(max(l+(c-l)*uG.y,vec3(0.))),0.,1.)); float z=fract(52.9829189*fract(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(.06711056,.00583715))))-.5; c+=z*(1.+uGrain)/255.; o=vec4(c*uFade,1.);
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
    this.mF = fsMaterial(FINAL, { uSun: V4(0, 0, 0, 1), uSunL: { value: new THREE.Vector3() }, uTan: T(1), t: T(null), tBloom: T(null), tExp: T(null), uP: V4(0, 0.13, 0.05, 0.22), uG: V4(1.12, 1.16, 1, 0.08), uPx: { value: new THREE.Vector2() }, uTime: U.uTime, uFade: T(1), uGrain: T(1.2) }, { vertexShader: GLARE_V });
    this.expMul = 1; this.minE = 0.05; this.maxE = 7;
  }
  // w, h: the 3D picture; out: height of the canvas it is shown on
  resize(w, h, out = h) {
    this.mF.uniforms.uP.value.x = h < out * 0.97 ? 1 : 0; w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h && this.s === this.q.samples) return; this.w = w; this.h = h; this.s = this.q.samples;
    for (const t of [this.main, this.comp, ...(this.mip || [])]) { if (t) { t.depthTexture?.dispose(); t.dispose(); } }
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType); depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.main = rt(w, h, { samples: this.s, depthBuffer: true, depthTexture: depth, storeMultisampledDepthBuffer: false });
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
    const F = this.mF.uniforms; F.t.value = comp.texture; F.tBloom.value = this.mip[0].texture; F.uP.value.z = this.bloom ?? 0.05;
    F.uG.value.z = 1 / sum;
    runPass(r, this.mF, target);
  }
}
