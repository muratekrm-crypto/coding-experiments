import * as THREE from '../../vendor/three.min.js';
import { U } from './uniforms.js';
import { fsMaterial, runPass, rt } from './pass.js';

// Corner shading: how much of the sky each point can see, judged from the
// depth picture around it. It is what sets houses, trees and wheels on the
// ground instead of floating over it. Drawn at half size, then smoothed.
export const DEPTH = /* glsl */`
uniform sampler2D tDepth; uniform vec4 uProjZ;
// distance along the view, or -1 for the cockpit and the open sky
float dist(vec2 u){ float zb=textureLod(tDepth,u,0.).r; bool rev=uProjZ.z>.5; if(rev?zb>uProjZ.w:zb<uProjZ.w) return -1.; if(rev?zb<=1e-7:zb>=.9999999) return -1.; return uProjZ.y/((rev?zb:zb*2.-1.)+uProjZ.x); }
`;
const AO = DEPTH + /* glsl */`
in vec2 vUv; out vec4 o; uniform vec4 uT; uniform vec2 uPx; uniform float uFar; // uT: half view width and height at 1 m, height/width, radius m
#ifndef N
#define N 10
#endif
vec3 at(vec2 u,float z){ return vec3((u*2.-1.)*uT.xy*z,z); }
void main(){
  float z=dist(vUv); if(z<0.||z>uFar){ o=vec4(1.,z<0.?6e4:min(z,6e4),0.,1.); return; } vec3 P=at(vUv,z); // half floats end at 65504
  float a=dist(vUv-vec2(uPx.x,0.)),b=dist(vUv+vec2(uPx.x,0.)),c=dist(vUv-vec2(0.,uPx.y)),d=dist(vUv+vec2(0.,uPx.y)); if(a<0.) a=1e6; if(b<0.) b=1e6; if(c<0.) c=1e6; if(d<0.) d=1e6;
  vec3 X=abs(b-z)<abs(z-a)?at(vUv+vec2(uPx.x,0.),b)-P:P-at(vUv-vec2(uPx.x,0.),a),Y=abs(d-z)<abs(z-c)?at(vUv+vec2(0.,uPx.y),d)-P:P-at(vUv-vec2(0.,uPx.y),c); vec3 n=cross(Y,X); n/=max(length(n),1e-6); if(dot(n,P)>0.) n=-n;
  float R=min(max(uT.w,z*.006),z*.22),R2=R*R,r=clamp(R/(z*2.*uT.y),uPx.y*2.5,.085); // radius in metres, then on screen
  ivec2 q=ivec2(gl_FragCoord.xy)&3; int e=q.x^q.y; float t=float(((e&1)<<3)|((q.y&1)<<2)|((e>>1)<<1)|(q.y>>1))/16.*6.2832,s=0.; // sixteen turns, evened out by the 4x4 blur
  for(int i=0;i<N;i++){ float k=(float(i)+.5+.5*fract(t*2.7))/float(N)*.96,g=t+float(i)*2.39996; vec2 u=vUv+vec2(cos(g)*uT.z,sin(g))*r*k; float zs=dist(u); if(zs<0.) continue; vec3 v=at(u,zs)-P; float vv=dot(v,v),f=max(R2-vv,0.)/R2; s+=f*f*max(dot(v,n)-.012*z*.12-R*.03,0.)/(sqrt(vv)*R*.35+vv+.02*R2); }
  o=vec4(clamp(1.-s*R/float(N)*1.5,0.,1.),z,0.,1.);
}`;
const BLUR = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 uPx;
void main(){ vec2 c=textureLod(t,vUv,0.).rg; float s=0.,w=0.; for(int j=-2;j<2;j++) for(int i=-2;i<2;i++){ vec2 a=textureLod(t,vUv+(vec2(i,j)+.5)*uPx,0.).rg; float k=max(1.-abs(a.g-c.g)/(c.g*.02+.6),0.)+1e-4; s+=a.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`;

// reads the smoothed picture back at full size without bleeding over edges
export const AO_GLSL = /* glsl */`
uniform sampler2D tAO,tExp; uniform vec4 uAO; // width, height, strength
vec3 corner(vec3 c,vec2 uv,float z){
  if(uAO.z<=0.||z<0.||z>5200.) return c; vec2 g=uv*uAO.xy-.5,i=floor(g),f=g-i; float s=0.,w=0.;
  for(int k=0;k<4;k++){ vec2 e=vec2(k&1,k>>1); vec2 a=texelFetch(tAO,ivec2(clamp(i+e,vec2(0.),uAO.xy-1.)),0).rg; float q=((k&1)==1?f.x:1.-f.x)*(k>1?f.y:1.-f.y)+1e-3; q/=1e-3+abs(a.g-z)/z; s+=a.r*q; w+=q; }
  float o=mix(s/w,1.,smoothstep(3200.,5200.,z)),l=dot(c,vec3(.3,.59,.11))*texelFetch(tExp,ivec2(0),0).r; // sunlit surfaces get most of their light straight from the sun
  return c*mix(1.,o,uAO.z*mix(1.,.5,smoothstep(.10,.55,l)));
}`;

export class Corners {
  constructor(renderer) {
    this.r = renderer; const V2 = () => ({ value: new THREE.Vector2() });
    this.u = { tDepth: { value: null }, uProjZ: U.uProjZ, uT: { value: new THREE.Vector4() }, uPx: V2(), uFar: { value: 5200 } }; this.mats = new Map();
    this.mB = fsMaterial(BLUR, { t: { value: null }, uPx: V2() }); this.out = { tAO: { value: null }, tExp: U.tExp, uAO: { value: new THREE.Vector4() } };
  }
  mat(n) { let m = this.mats.get(n); if (!m) this.mats.set(n, m = fsMaterial(AO, this.u, { defines: { N: n } })); return m; }
  render(pipe, cam, taps, strength = 1) {
    const o = this.out.uAO.value; if (!taps) { o.z = 0; this.out.tAO.value ||= pipe.exp[0].texture; return; }
    const w = Math.max(8, pipe.w >> 1), h = Math.max(8, pipe.h >> 1); if (!this.a || this.a.width !== w || this.a.height !== h) { this.a?.dispose(); this.b?.dispose(); [this.a, this.b] = [0, 1].map(() => rt(w, h, { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); }
    const ty = Math.tan(cam.fov * Math.PI / 360), u = this.u; u.tDepth.value = pipe.depth; u.uT.value.set(ty * cam.aspect, ty, h / w, 15); u.uPx.value.set(1 / w, 1 / h); runPass(this.r, this.mat(taps), this.a);
    this.mB.uniforms.t.value = this.a.texture; this.mB.uniforms.uPx.value.set(1 / w, 1 / h); runPass(this.r, this.mB, this.b); this.out.tAO.value = this.b.texture; o.set(w, h, strength, 0);
  }
}
