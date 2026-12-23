import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';

// Lamps as HDR point sprites. Brightness follows the inverse-square law and the
// haze, so a city at night builds itself out of honest little lights and the
// bloom pass supplies the glare. Occlusion is tested once, at the lamp itself.
const VERT = SURFACE + /* glsl */`
in vec3 position; in vec4 color; in vec4 aPar; in vec4 aDir; // aPar: intensity, blink period, phase, size m ; aDir: facing + cos half angle (or PAPI elevation when w>1)
uniform mat4 viewMatrix,projectionMatrix; uniform sampler2D tDepth,tCloud; uniform vec4 uRes,uProjZ,uGain; uniform float uThinK; out vec3 vC; out float vS;
void main(){
  vec3 rel=position-uCam; float d=length(rel); vC=vec3(0.); vS=1.; gl_PointSize=1.; gl_Position=vec4(2.,2.,2.,1.); float day=aPar.w>9.?1.:uGain.x; if(day<=0.||d>uGain.y) return;
  float I=aPar.x*day; if(aPar.y>0.){ float k=fract(uTime/aPar.y+aPar.z); I*=aPar.y<.9?step(k,.09)*6.:smoothstep(0.,.18,k)*smoothstep(.62,.42,k)*1.8; if(aPar.y>50.) I=aPar.x*day*step(fract(uTime*2.),.18); }
  vec3 col=pow(color.rgb,vec3(1.6)); vec3 v=rel/d;
  if(aDir.w>1.){ // PAPI: white above the set angle, red below
    float a=degrees(asin(clamp(-rel.y/d,-1.,1.))), t=aDir.w-2.; col=mix(vec3(1.,.03,.02),vec3(1.,.95,.86),smoothstep(t-.05,t+.05,a)); I*=smoothstep(.2,.45,dot(-v,aDir.xyz)); }
  else if(aDir.w>-1.){ float c=dot(-v,aDir.xyz); I*=smoothstep(aDir.w-.12,aDir.w+.10,c)+(aDir.w>.85?0.:.015); }
  if(I<=0.) return; vec4 clip=projectionMatrix*viewMatrix*vec4(bend(rel),1.); if(clip.w<=.1) return; vec2 ndc=clip.xy/clip.w; if(any(greaterThan(abs(ndc),vec2(1.04)))) return;
  float zb=texelFetch(tDepth,clamp(ivec2((ndc*.5+.5)*uRes.xy),ivec2(0),ivec2(uRes.xy)-1),0).r; if(uProjZ.z>.5){ if(zb>uProjZ.w) return; } else { if(zb<uProjZ.w) return; zb=zb*2.-1.; }
  float sd=uProjZ.y/(zb+uProjZ.x); if(sd<clip.w*.985-2.5&&sd>0.) return;
  vec3 T=exp(-tauTo(max(uCam.y,1.)*1e-3,max(position.y,0.)*1e-3,d*1e-3)); float ct=texture(tCloud,ndc*.5+.5).a;
  float px=uThinK/.62*2., s=max(.62,min(aPar.w>9.?aPar.w-10.:aPar.w,2.)/(d*px)*.5), L=I*uGain.z/(d*d+400.)/(px*px)/(6.283*s*s); vC=col*min(T*L*ct,vec3(uGain.w)); vS=s; gl_PointSize=min(s*6.+2.,60.); gl_Position=vec4(ndc,uProjZ.z>.5?.5:0.,1.);
}`;
const FRAG = /* glsl */`precision highp float; in vec3 vC; in float vS; out vec4 o; void main(){ vec2 q=(gl_PointCoord-.5)*(min(vS*6.+2.,60.)); float g=exp(-dot(q,q)/(2.*vS*vS)); o=vec4(vC*g,0.); }`;

export class Lights {
  constructor(engine) {
    this.e = engine; this.gain = { value: new THREE.Vector4(1, 45000, 14, 60) }; this.depth = { value: null }; this.cloud = { value: engine.white };
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ tDepth: this.depth, tCloud: this.cloud, uRes: U.uRes, uProjZ: U.uProjZ, uGain: this.gain, uThinK: U.uThinK }), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.sets = [];
  }
  // list: [x, y, z, r, g, b, intensity, blink, size, dx, dy, dz, cosHalf, always]
  add(list, { always = false } = {}) {
    const n = list.length, p = new Float32Array(n * 3), c = new Uint8Array(n * 4), a = new Float32Array(n * 4), d = new Float32Array(n * 4);
    list.forEach((q, i) => { p.set([q[0], q[1], q[2]], i * 3); c.set([q[3] * 255, q[4] * 255, q[5] * 255, 255], i * 4); a.set([q[6], q[7] || 0, q[14] ?? (Math.abs(q[0] * 0.37 + q[2] * 0.11) % 1), (q[8] || 0.25) + (q[13] || always ? 10 : 0)], i * 4); d.set([q[9] || 0, q[10] || 0, q[11] || 0, q[12] ?? -2], i * 4); });
    return this.raw(p, c, a, d);
  }
  raw(p, c, a, d, day = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aPar', new THREE.BufferAttribute(a, 4)); g.setAttribute('aDir', new THREE.BufferAttribute(d, 4)); g.boundingSphere = new THREE.Sphere();
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 10; this.e.over.add(m); const s = { m, n: p.length / 3, g }; this.sets.push(s); return s;
  }
  // street lamps from the worker, one set per cell so distant cells can thin out
  more(cells) { const s = this.cells || []; this.streets(cells); this.cells = [...s, ...this.cells]; }
  streets(cells) {
    this.cells = cells.map(q => { const n = q.pos.length / 3, c = new Uint8Array(n * 4), a = new Float32Array(n * 4), d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const r = Math.abs(Math.sin(q.pos[i * 3] * 12.9898 + q.pos[i * 3 + 2] * 78.233) * 43758.5453) % 1; c.set(r < 0.42 ? [255, 176, 92, 255] : r < 0.9 ? [255, 214, 165, 255] : [225, 236, 255, 255], i * 4); a.set([0.36 + 0.5 * ((r * 7) % 1), 0, 0, 0.3], i * 4); d[i * 4 + 3] = -2; } const s = this.raw(q.pos, c, a, d); s.box = q.box; s.street = true; return s; });
  }
  view(fr, cam) {
    const night = U.uNight.value, q = this.e.q.lights; this.gain.value.x = Math.max(night, 0.0); this.depth.value = this.e.pipe.depth; if (this.cells) for (const s of this.cells) {
      const b = s.box, dx = Math.max(b[0] - cam.x, 0, cam.x - b[2]), dz = Math.max(b[1] - cam.z, 0, cam.z - b[3]), d = Math.hypot(dx, dz); this.box ||= new THREE.Box3(); this.box.min.set(b[0] - cam.x, -60 - cam.y - d * d / 12742000, b[1] - cam.z); this.box.max.set(b[2] - cam.x, 700 - cam.y, b[3] - cam.z);
      s.m.visible = night > 0.03 && d < 42000 && fr.intersectsBox(this.box); s.g.setDrawRange(0, Math.ceil(s.n * q * (d < 9000 ? 1 : d < 20000 ? 0.7 : 0.45)));
    }
  }
}
