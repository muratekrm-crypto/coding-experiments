import * as THREE from '../../vendor/three.min.js';
import { U } from './uniforms.js';
import { MEDIUM } from './glsl.js';
import { fsMaterial, runPass, rt } from './pass.js';

// Physically based sky (Hillaire 2020): transmittance and multiple-scattering
// look-up tables feed a sky-view table that holds sun and moon light together.
const CORE = MEDIUM + /* glsl */`
void medium(float h,out vec3 sR,out float sM,out float sH,out vec3 ext){
  float dR=exp(-h/8.),dM=exp(-h/1.2)*uHaze.x,dH=exp(-h/uHaze.z)*uHaze.y,dO=max(0.,1.-abs(h-25.)/15.);
  sR=BR*dR; sM=BM_S*dM; sH=dH*.93; ext=sR+vec3(BM_E*dM+dH)+BO*dO;
}
float rayR(vec3 o,vec3 d,float R){ float b=dot(o,d),c=dot(o,o)-R*R,q=b*b-c; if(q<0.) return -1.; q=sqrt(q); float t0=-b-q,t1=-b+q; return t0>0.?t0:(t1>0.?t1:-1.); }
vec2 transUV(float r,float mu){ float H=sqrt(RT*RT-RG*RG),rho=sqrt(max(0.,r*r-RG*RG)),q=r*r*(mu*mu-1.)+RT*RT,d=max(0.,-r*mu+sqrt(max(q,0.))),a=RT-r,b=rho+H; return vec2((d-a)/(b-a),rho/H); }
`;
const TRANS = CORE + /* glsl */`
in vec2 vUv; out vec4 o;
void main(){
  float H=sqrt(RT*RT-RG*RG),rho=H*vUv.y,r=sqrt(rho*rho+RG*RG),a=RT-r,b=rho+H,d=a+vUv.x*(b-a),mu=d<=0.?1.:clamp((H*H-rho*rho-d*d)/(2.*r*d),-1.,1.);
  vec3 tau=vec3(0.),sR,ext; float sM,sH;
  for(int i=0;i<48;i++){ float t=d*(float(i)+.5)/48.,h=sqrt(r*r+t*t+2.*r*t*mu)-RG; medium(max(h,0.),sR,sM,sH,ext); tau+=ext*d/48.; }
  o=vec4(exp(-tau),1.);
}`;
const MULTI = CORE + /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tTrans;
void main(){
  float mu=vUv.x*2.-1.,r=RG+max(vUv.y*(RT-RG),.01); vec3 ro=vec3(0.,r,0.),L=vec3(sqrt(max(0.,1.-mu*mu)),mu,0.),l2=vec3(0.),fms=vec3(0.);
  for(int i=0;i<8;i++) for(int j=0;j<8;j++){
    float ct=1.-2.*(float(i)+.5)/8.,st=sqrt(1.-ct*ct),ph=2.*PI*(float(j)+.5)/8.; vec3 rd=vec3(st*cos(ph),ct,st*sin(ph));
    float tg=rayR(ro,rd,RG),tt=rayR(ro,rd,RT),tm=tg>0.?tg:tt,dt=tm/20.; vec3 T=vec3(1.),lum=vec3(0.),f=vec3(0.),sR,ext; float sM,sH;
    for(int k=0;k<20;k++){
      vec3 p=ro+rd*(float(k)+.5)*dt; float rr=length(p); medium(max(rr-RG,0.),sR,sM,sH,ext);
      vec3 s=sR+vec3(sM+sH),e=exp(-ext*dt); float m=dot(p/rr,L); float vis=rayR(p,L,RG)>0.?0.:1.;
      vec3 S=textureLod(tTrans,transUV(rr,m),0.).rgb*vis*s/(4.*PI); lum+=T*(S-S*e)/ext; f+=T*(s-s*e)/ext; T*=e;
    }
    if(tg>0.){ vec3 p=ro+rd*tg; float m=dot(normalize(p),L); if(m>0.) lum+=T*textureLod(tTrans,transUV(RG+.01,m),0.).rgb*m*.18/PI; }
    l2+=lum/64.; fms+=f/64.;
  }
  o=vec4(l2/(1.-fms),1.);
}`;
const VIEW = CORE + /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tTrans,tMulti; uniform vec3 uCam,uL0,uE0,uL1,uE1;
vec3 lit(vec3 p,float rr,vec3 rd,vec3 L,vec3 E,vec3 sR,float sM,float sH){
  float m=dot(p/rr,L),c=dot(rd,L),g=.8,g2=g*g; float vis=smoothstep(-.012,.004,m+sqrt(max(0.,1.-RG*RG/(rr*rr))));
  float pR=3./(16.*PI)*(1.+c*c),pM=3./(8.*PI)*(1.-g2)*(1.+c*c)/((2.+g2)*pow(1.+g2-2.*g*c,1.5));
  float gh=.62,pH=(1.-gh*gh)/(4.*PI*pow(1.+gh*gh-2.*gh*c,1.5));
  float tw=smoothstep(.16,-.02,m)*smoothstep(-.16,-.03,m); vec3 T=textureLod(tTrans,transUV(rr,m),0.).rgb*vis, ms=textureLod(tMulti,vec2((m+.07*tw)*.5+.5,clamp((rr-RG+9.*tw)/(RT-RG),0.,1.)),0.).rgb*(1.+.5*tw);
  return E*(T*(sR*pR+sM*pM+sH*pH)+ms*(sR+vec3(sM+sH)));
}
void main(){
  float r=RG+max(uCam.y,2.)*1e-3,beta=acos(sqrt(r*r-RG*RG)/r),zh=PI-beta,c,vz;
  if(vUv.y<.5){ c=1.-2.*vUv.y; c=1.-c*c; vz=zh*c; } else { c=vUv.y*2.-1.; vz=zh+beta*c*c; }
  float az=(vUv.x-.5)*2.*PI; vec3 rd=vec3(sin(vz)*cos(az),cos(vz),sin(vz)*sin(az)),ro=vec3(0.,r,0.);
  float tg=rayR(ro,rd,RG),tt=rayR(ro,rd,RT),tm=(vUv.y>=.5&&tg>0.)?tg:tt; vec3 T=vec3(1.),lum=vec3(0.),sR,ext; float sM,sH,t0=0.;
  for(int k=1;k<=40;k++){
    float f=float(k)/40.,t1=tm*f*f,dt=t1-t0; vec3 p=ro+rd*(t0+dt*.4); float rr=length(p); medium(max(rr-RG,0.),sR,sM,sH,ext);
    vec3 S=lit(p,rr,rd,uL0,uE0,sR,sM,sH)+lit(p,rr,rd,uL1,uE1,sR,sM,sH),e=exp(-ext*dt); lum+=T*(S-S*e)/ext; T*=e; t0=t1;
  }
  lum=max(mix(vec3(dot(lum,vec3(.2126,.7152,.0722))),lum,.92),vec3(0.));
  o=vec4(min(lum,vec3(6e4)),1.);
}`;

export const SUN_E = 20;          // top-of-atmosphere illuminance in scene units
const MOON_E = 0.035;             // brighter than nature so nights stay flyable

const h2f = h => { const s = h & 0x8000 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return e === 0 ? s * f * 5.960464477539063e-8 : e === 31 ? 0 : s * (1 + f / 1024) * 2 ** (e - 15); };

export class Atmosphere {
  constructor(renderer) {
    this.r = renderer;
    this.trans = rt(256, 64); this.multi = rt(32, 32); this.view = rt(256, 128, { wrapS: THREE.RepeatWrapping });
    this.mT = fsMaterial(TRANS, { uHaze: U.uHaze });
    this.mM = fsMaterial(MULTI, { uHaze: U.uHaze, tTrans: { value: this.trans.texture } });
    this.mV = fsMaterial(VIEW, {
      uHaze: U.uHaze, uCam: U.uCam, tTrans: { value: this.trans.texture }, tMulti: { value: this.multi.texture },
      uL0: U.uSunTrue, uE0: { value: new THREE.Vector3(SUN_E, SUN_E, SUN_E) }, uL1: U.uMoonDir, uE1: { value: new THREE.Vector3() },
    });
    U.tSky.value = this.view.texture; U.tTrans.value = this.trans.texture;
    this.buf = new Uint16Array(256 * 128 * 4); this.lastSun = new THREE.Vector3(); this.lastH = -1; this.dirty = true;
    this.sunE = new THREE.Vector3(); this.moonE = new THREE.Vector3(); this.pending = false; this.shAge = 1e9;
    this.overcast = 0;
  }
  setHaze(mie, marinePerKm = 0, scaleKm = 0.3, air = 0.6) { U.uHaze.value.set(mie, marinePerKm, scaleKm, air); this.dirty = true; }

  // optical depth towards a light, evaluated on the CPU for the key light colour
  transmittance(hKm, mu, out) {
    const Rg = 6360, Rt = 6460, r = Rg + Math.max(hKm, 0.001), H = U.uHaze.value;
    const gd = r * r * (mu * mu - 1) + Rg * Rg; if (mu < 0 && gd > 0) return out.set(0, 0, 0);
    const d = -r * mu + Math.sqrt(r * r * (mu * mu - 1) + Rt * Rt); let R = 0, M = 0, O = 0, Hz = 0, t0 = 0; const N = 48;
    for (let i = 1; i <= N; i++) { const t1 = d * (i / N) ** 2, dt = t1 - t0, t = t0 + dt * 0.45, h = Math.max(Math.sqrt(r * r + t * t + 2 * r * t * mu) - Rg, 0); t0 = t1;
      R += Math.exp(-h / 8) * dt; M += Math.exp(-h / 1.2) * dt * H.x; Hz += Math.exp(-h / H.z) * dt * H.y; O += Math.max(0, 1 - Math.abs(h - 25) / 15) * dt; }
    const m = M * 4.44e-3 + Hz;
    return out.set(Math.exp(-(R * 5.802e-3 + m + O * 0.65e-3)), Math.exp(-(R * 13.558e-3 + m + O * 1.881e-3)), Math.exp(-(R * 33.1e-3 + m + O * 0.085e-3)));
  }

  update(dt) {
    const sun = U.uSunTrue.value, moon = U.uMoonDir.value, h = U.uCam.value.y / 1000;
    this.transmittance(h, sun.y, this.sunE).multiplyScalar(SUN_E);
    const disc = Math.min(1, Math.max(0, (sun.y + 0.012) / 0.016)); this.sunE.multiplyScalar(disc);
    const dark = Math.min(1, Math.max(0, (-sun.y - 0.02) / 0.12));
    this.transmittance(h, moon.y, this.moonE).multiplyScalar(MOON_E * dark * (moon.y > 0 ? 1 : 0));
    this.moonE.x *= 0.72; this.moonE.y *= 0.86;
    const useMoon = this.sunE.x + this.sunE.y < 0.02;
    U.uSunDir.value.copy(useMoon ? moon : sun); if (useMoon && moon.y < 0.05) U.uSunDir.value.set(0.3, 0.9, 0.2).normalize();
    U.uSunCol.value.copy(useMoon ? this.moonE : this.sunE).multiplyScalar(1 - 0.0 * this.overcast);
    this.mV.uniforms.uE1.value.set(0.72, 0.86, 1).multiplyScalar(MOON_E * dark);
    if (this.dirty) { runPass(this.r, this.mT, this.trans); runPass(this.r, this.mM, this.multi); }
    this.shAge += dt; const E = this.sunE, k = this.skyUp || [2, 2, 2]; this.illum = (E.x * 0.21 + E.y * 0.72 + E.z * 0.07) * Math.max(sun.y, 0) + k[0] * 0.21 + k[1] * 0.72 + k[2] * 0.07;
    if (this.dirty || Math.abs(this.lastH - h) > 0.02 || this.lastSun.distanceToSquared(sun) > 1e-7) {
      runPass(this.r, this.mV, this.view); this.lastH = h;
      if (this.dirty || this.lastSun.distanceToSquared(sun) > 4e-6 || this.shAge > 4) { this.dirty || this.lastSun.distanceToSquared(sun) > 4e-4 ? this.shSync() : this.shAsync(); }
      this.lastSun.copy(sun); this.dirty = false;
    }
  }
  shSync() { this.r.readRenderTargetPixels(this.view, 0, 0, 256, 128, this.buf); this.project(); }
  shAsync() {
    if (this.pending) return; this.pending = true;
    this.r.readRenderTargetPixelsAsync(this.view, 0, 0, 256, 128, this.buf).then(() => { this.project(); }).catch(() => { }).finally(() => { this.pending = false; });
  }
  // sky radiance (plus sunlit ground below the horizon) -> irradiance/pi as SH
  project() {
    this.shAge = 0;
    const c = Array.from({ length: 9 }, () => [0, 0, 0]), hh = Math.max(U.uCam.value.y, 2) / 1000, r = 6360 + hh, beta = Math.acos(Math.sqrt(r * r - 6360 * 6360) / r), zh = Math.PI - beta;
    const S = this.sunE, sy = Math.max(U.uSunTrue.value.y, 0), k = [S.x, S.y, S.z]; let up = [0, 0, 0]; const rows = [];
    const get = (x, y, ch) => h2f(this.buf[(y * 256 + x) * 4 + ch]);
    for (let y = 0; y < 128; y += 2) {
      const v = (y + 0.5) / 128; let vz, q; if (v < 0.5) { q = 1 - 2 * v; vz = zh * (1 - q * q); } else { q = 2 * v - 1; vz = zh + beta * q * q; }
      rows.push([y, vz]);
    }
    const L = [];
    for (let i = 0; i < rows.length; i++) {
      const [y, vz] = rows[i], a = i ? (rows[i - 1][1] + vz) / 2 : 0, b = i < rows.length - 1 ? (rows[i + 1][1] + vz) / 2 : Math.PI, w = (Math.cos(a) - Math.cos(b)) * 2 * Math.PI / 32;
      for (let x = 0; x < 32; x++) { const az = (x * 8 + 4.5) / 256 * 2 * Math.PI - Math.PI, s = Math.sin(vz); const d = [s * Math.cos(az), Math.cos(vz), s * Math.sin(az)], col = [get(x * 8 + 4, y, 0), get(x * 8 + 4, y, 1), get(x * 8 + 4, y, 2)]; L.push([d, col, w]); if (d[1] > 0) for (let j = 0; j < 3; j++) up[j] += col[j] * w * d[1]; }
    }
    const alb = [0.13, 0.13, 0.11];
    for (const [d, col, w] of L) {
      if (d[1] < 0) for (let j = 0; j < 3; j++) col[j] += alb[j] / Math.PI * (k[j] * sy + up[j]);
      const Y = [0.282095, 0.488603 * d[1], 0.488603 * d[2], 0.488603 * d[0], 1.092548 * d[0] * d[1], 1.092548 * d[1] * d[2], 0.315392 * (3 * d[2] * d[2] - 1), 1.092548 * d[0] * d[2], 0.546274 * (d[0] * d[0] - d[1] * d[1])];
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) c[i][j] += col[j] * Y[i] * w;
    }
    const K = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274], A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25];
    // Three wavelengths stand in for the whole spectrum, which overstates the blue in the shade: the mix brings it to what the
    // eye's primaries make of it. The gain is light passed on between buildings, streets and hills.
    this.sh = c.map((q, i) => { const l = q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722; return q.map(v => (l + (v - l) * 0.74) * K[i] * A[i] * 1.4); });
    this.skyUp = up; this.applySH();
  }
  // clouds overhead replace blue skylight with their own grey-white light
  applySH() {
    if (!this.sh) return; const o = this.overcast, S = this.sunE, sy = Math.max(U.uSunTrue.value.y, 0), e = (S.x * 0.3 + S.y * 0.5 + S.z * 0.2) * sy * 0.085, night = U.uNight.value * 0.004;
    for (let i = 0; i < 9; i++) { const v = U.uSH.value[i], q = this.sh[i]; v.set(q[0] * (1 - o * 0.55), q[1] * (1 - o * 0.6), q[2] * (1 - o * 0.7)); }
    const c = U.uSH.value; c[0].x += e * o * 0.98 + night * 1.1; c[0].y += e * o + night * 0.95; c[0].z += e * o * 1.02 + night * 0.9; c[1].x += e * o * 0.7; c[1].y += e * o * 0.7; c[1].z += e * o * 0.72;
  }
}

// Sun and moon directions from date and local solar geometry.
export function sunDirection(hour, day, out) {
  const lat = 37.78 * Math.PI / 180, dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (day + 10) / 365.24);
  const B = 2 * Math.PI * (day - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const dst = day > 67 && day < 305 ? 1 : 0, solar = hour - dst + (4 * (-122.42 + 120) + eot) / 60, H = (solar - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H)); // from north, clockwise
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}
