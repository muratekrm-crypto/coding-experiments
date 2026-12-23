import * as THREE from '../../vendor/three.min.js';
import { U, env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { Builder, V } from './builder.js';
import { airliner } from '../aircraft/airliner.js';
import { MAG_VAR } from '../core/geo.js';

// Runway surfaces with crisp painted markings laid exactly over the aerial
// photo, runway and approach lighting, PAPIs, windsocks and parked jets.
function glyphs() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 124px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  [...'0123456789LRC'].forEach((t, i) => { g.save(); g.translate(i * 78 + 39, 68); const w = g.measureText(t).width; g.scale(Math.min(1.3, 64 / w), 1.12); g.fillText(t, 0, 0); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = true; return t;
}
const code = id => { const n = id.match(/\d+/)[0], l = id.match(/[LRC]/); return [n.length > 1 ? +n[0] : 0, +n[n.length - 1], l ? { L: 10, R: 11, C: 12 }[l[0]] : -1]; };

const RVERT = SURFACE + /* glsl */`
in vec3 position; in vec2 aST; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel; out vec2 vST;
void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; r.y+=.02+length(r)*7e-4; vRel=r; vST=aST; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }`;
const RFRAG = SURFACE + /* glsl */`
in vec3 vRel; in vec2 vST; out vec4 o; uniform vec4 uR,uKind; uniform vec3 uA,uB,uTone; uniform sampler2D tGlyph;
float sp(float x,float a,float b,float w){ w=max(w,1e-3); return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.); }
float pl(float x,float p,float d,float w){ x/=p; w=max(w/p,1e-4); d/=p; float a=x-w*.5,b=x+w*.5; return clamp((floor(b)*d+min(fract(b),d)-floor(a)*d-min(fract(a),d))/w,0.,1.); }
float gl(float d,vec2 q){ if(d<0.||q.x<0.||q.x>1.||q.y<0.||q.y>1.) return 0.; return textureGrad(tGlyph,vec2((d*78.+q.x*78.)/1024.,q.y),dFdx(q)*vec2(.076,1.),dFdy(q)*vec2(.076,1.)).r; }
float ends(float s,float t,vec3 id,vec2 w){ // s metres in from this threshold, t to the right when landing
  float W=uR.y,a=abs(t),m=0.; float hw=W*.5-1.2;
  m=max(m,sp(s,0.,3.,w.y)*step(a,hw)); float n=W>50.?8.:W>40.?6.:4., pitch=(hw-1.)/n; float k=(a-1.)/pitch; m=max(m,sp(s,6.,51.,w.y)*step(1.,a)*step(a,hw)*sp(fract(k)*pitch,0.,pitch*.56,w.x));
  float gh=W>30.?18.:12., gw=W>30.?6.:4.; float gy=(s-(id.z<0.?61.:61.+gh+6.))/gh; m=max(m,gl(id.x,vec2((t+gw+1.)/gw,gy))); m=max(m,gl(id.y,vec2((t-1.)/gw,gy))); if(id.z>=0.) m=max(m,gl(id.z,vec2((t+gw*.5)/gw,(s-61.)/gh)));
  if(uKind.x>.5){ m=max(m,sp(s,305.,350.,w.y)*sp(a,W*.16,W*.16+(W>50.?9.1:6.),w.x)); for(int i=0;i<5;i++){ float c=i==0?150.:i==1?457.:i==2?610.:i==3?762.:914.; float nb=i==0?3.:i<3?2.:1.; float b=(a-W*.16)/3.; m=max(m,sp(s,c,c+22.5,w.y)*step(0.,b)*step(b,nb)*sp(fract(b)*3.,0.,1.8,w.x)); } }
  return m;
}
void main(){
  float s=vST.x,t=vST.y,L=uR.x,W=uR.y,dist=length(vRel); vec2 w=vec2(max(abs(dFdx(t)),abs(dFdy(t))),max(abs(dFdx(s)),abs(dFdy(s))))*1.1; vec2 p=vec2(s,t);
  float n=texture(tNoise,p*vec2(.006,.021)).r,n2=texture(tNoise,p*.09).g,n3=texture(tNoise,p*.9).a; vec3 a=uTone*(.78+.34*n+.16*(n2-.5))*(1.+.2*(n3-.5)*smoothstep(120.,10.,dist)); a*=1.-.10*step(.93,fract(t/7.6))*smoothstep(500.,60.,dist);
  float g=0.; if(uKind.x>.5){ float d=min(s,L-s); g=smoothstep(110.,330.,d)*smoothstep(1050.,520.,d)*exp(-pow(abs(abs(t)-4.2)/4.2,2.))*(.6+.6*texture(tNoise,vec2(s*.004,t*.6)).r); } a=mix(a,vec3(.028),clamp(g,0.,.8));
  float m=ends(s,t,uA,w)+ends(L-s,-t,uB,w); m=max(m,sp(abs(abs(t)-W*.5+.6),-.1,W>40.?.45:.25,w.x)); float in0=uA.z>=0.?115.:92.; m=max(m,sp(abs(t),-.1,W>40.?.45:.3,w.x)*step(in0,s)*step(in0,L-s)*pl(s-in0,61.,36.6,w.y));
  a=mix(a,vec3(.72,.72,.69)*(.75+.35*n2),clamp(m,0.,1.)*(1.-.55*g)); vec3 N=vec3(0.,1.,0.),V=-vRel/dist; float sh=sunShadow(vRel,N)*cloudShade(vRel); vec3 c=a*(uSunCol/PI*max(uSunDir.y,0.)*sh+skyIrr(N)); float F=pow(1.-max(V.y,0.),5.); c+=skyMir(reflect(-V,N))*F*(.10+uWet*.6);
  if(uKind.y>0.){ vec3 l=uSunCol*0.; } vec3 ll=vec3(0.); if(uLL[0].w>0.){ vec3 q=uLL[0].xyz-(uCam+vRel); float d=length(q); q/=d; ll=vec3(1.,.93,.8)*uLL[0].w*smoothstep(.93,.985,dot(-q,uLL[1].xyz))*max(q.y,0.)/(d*d); } c+=a*(ll+vec3(1.,.8,.55)*uNight*.012);
  o=vec4(aerial(c,vRel),1.);
}`;

export class Airports {
  constructor(engine, data, ground, S, lights) {
    this.items = []; this.runways = []; this.socks = []; const tex = glyphs(), mats = S.mats, L = []; this.S = S; this.e = engine;
    const geo = [0, 1, 2, 3].map(i => { const b = airliner(i), g = b.build(mats, null); return g.children[0].geometry; }); this.jets = geo;
    for (const icao in data) {
      const ap = data[icao], elev = ground(ap.rwy[0][2], ap.rwy[0][3]);
      for (const [a, b, x0, z0, x1, z1, w] of ap.rwy) {
        const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ox = (x0 + x1) / 2, oz = (z0 + z1) / 2, oy = ground(ox, oz), n = Math.ceil(len / 16), pos = [], st = [], ix = [];
        for (let i = 0; i <= n; i++) for (const t of [-w / 2, 0, w / 2]) { const s = len * i / n, x = x0 + ux * s - uz * t, z = z0 + uz * s + ux * t; pos.push(x - ox, ground(x, z) - oy, z - oz); st.push(s, t); } for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 1, q + 4, q, q + 4, q + 3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aST', new THREE.BufferAttribute(new Float32Array(st), 2)); g.setIndex(ix); g.computeBoundingSphere(); const big = w > 40;
        const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: RVERT, fragmentShader: RFRAG.replace('uniform vec4 uR,uKind;', 'uniform vec4 uR,uKind,uLL[2];'), uniforms: env({ uR: { value: new THREE.Vector4(len, w, 0, 0) }, uKind: { value: new THREE.Vector4(big ? 1 : 0, 0, 0, 0) }, uA: { value: new THREE.Vector3(...code(a)) }, uB: { value: new THREE.Vector3(...code(b)) }, uTone: { value: new THREE.Vector3(...(icao === 'KSFO' ? [0.105, 0.106, 0.108] : [0.09, 0.09, 0.092])) }, tGlyph: { value: tex }, uLL: engine.terrain.u.uLL }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
        m.renderOrder = 6; m.frustumCulled = true; engine.scene.add(m); this.items.push({ m, x: ox, y: oy, z: oz, r: len / 2 });
        for (const [id, sx, sz, dx, dz] of [[a, x0, z0, ux, uz], [b, x1, z1, -ux, -uz]]) this.runways.push({ icao, name: ap.name, id, x: sx, z: sz, dx, dz, len, w, elev: ground(sx, sz), hdg: Math.atan2(dx, -dz), other: id === a ? b : a, ils: big });
        this.lighting(L, ground, { x0, z0, x1, z1, ux, uz, len, w, big, a, b, icao });
      }
      this.taxi(engine, ap.taxi, ground, L); this.parked(engine, ap.gates, ground, geo, mats);
    }
    lights.add(L); this.vecs = [new THREE.Vector3(), new THREE.Vector3()];
  }
  lighting(L, ground, r) {
    const { x0, z0, ux, uz, len, w, big } = r, at = (s, t) => { const x = x0 + ux * s - uz * t, z = z0 + uz * s + ux * t; return [x, z, ground(x, z)]; }, h = w / 2 + 1.5;
    for (let s = 0; s <= len; s += len / Math.round(len / 60)) for (const t of [-h, h]) { const [x, z, y] = at(s, t), am = big && Math.min(s, len - s) < 600; L.push([x, y + 0.4, z, 1, am ? 0.72 : 0.95, am ? 0.3 : 0.82, big ? 1.1 : 0.6, 0, 0.2]); }
    if (big) for (let s = 30; s < len; s += 30) { const [x, z, y] = at(s, 0); L.push([x, y + 0.1, z, 1, 0.95, 0.85, 0.35, 0, 0.12]); }
    for (const e of [0, 1]) {
      const D = e ? [-ux, -uz] : [ux, uz], P = (s, t) => at(e ? len - s : s, e ? -t : t), id = e ? r.b : r.a; for (let t = -w / 2 + 1; t <= w / 2; t += big ? 3 : 4) { const [x, z, y] = P(-2, t); L.push([x, y + 0.3, z, 0.1, 1, 0.42, 1.4, 0, 0.2, -D[0], 0.05, -D[1], 0.2]); L.push([x, y + 0.3, z, 1, 0.05, 0.03, 0.9, 0, 0.2, D[0], 0.05, D[1], 0.2]); }
      const ps = big ? 330 : 200, set = [2.5, 2.83, 3.17, 3.5]; for (let i = 0; i < 4; i++) { const [x, z, y] = P(ps, -(w / 2 + 15 + (3 - i) * 9)); L.push([x, y + 0.9, z, 1, 1, 1, 26, 0, 0.5, -D[0], 0, -D[1], 2 + set[i], 1]); }
      const als = { KSFO: ['28L', '28R', '19L', '19R'], KOAK: ['30', '28R', '12'], KHWD: ['28L'] }[r.icao] || []; if (als.includes(id)) {
        const sea = (s, t) => { const q = P(s, t); return [q[0], q[1], Math.max(q[2], 1.2) + 2.2]; };
        for (let k = 1; k <= 24; k++) { const s = -30.5 * k; for (let t = -2; t <= 2; t += 1) { const [x, z, y] = sea(s, t * 1.05); L.push([x, y, z, 1, 0.93, 0.78, 3.2, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); } if (k === 10) for (let t = -15; t <= 15; t += 1.6) { const [x, z, y] = sea(s, t); L.push([x, y, z, 1, 0.93, 0.78, 2.4, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); } if (k > 9) { const [x, z, y] = sea(s, 0); L.push([x, y + 0.4, z, 0.85, 0.92, 1, 30, 0.5, 0.4, -D[0], 0.05, -D[1], 0.75, 1, (k - 9) / 15]); } }
        for (let k = 1; k <= 9; k++) for (const t of [-1, 1]) for (let j = 0; j < 3; j++) { const [x, z, y] = sea(-30.5 * k, t * (9 + j * 1.5)); L.push([x, y, z, 1, 0.06, 0.04, 1.6, 0, 0.25, -D[0], 0.05, -D[1], 0.55]); }
      }
      // windsock beside the touchdown zone
      const [x, z, y] = P(big ? 420 : 220, w / 2 + 32); this.sock(x, y, z);
    }
  }
  sock(x, y, z) { const b = new Builder(); b.color(0xd8d8d4, 1); b.tube(V(0, 0, 0), V(0, 7, 0), 0.07, 5); const it = this.S.add(b, x, y, z, { far: 3000, shadow: false }); const c = new Builder(); const n = 6; for (let i = 0; i < n; i++) { c.color(i & 1 ? 0xf3efe6 : 0xe2571f, 0); const r0 = 0.46 - 0.24 * i / n, r1 = 0.46 - 0.24 * (i + 1) / n, q = 12; for (let k = 0; k < q; k++) { const a = k / q * 6.283, e = (k + 1) / q * 6.283, z0 = i * 0.62, z1 = (i + 1) * 0.62; c.quad(V(Math.sin(a) * r0, Math.cos(a) * r0, z0), V(Math.sin(e) * r0, Math.cos(e) * r0, z0), V(Math.sin(e) * r1, Math.cos(e) * r1, z1), V(Math.sin(a) * r1, Math.cos(a) * r1, z1)); } } const s = this.S.add(c, x, y + 6.9, z, { far: 3000, shadow: false }); this.socks.push(s); }
  taxi(engine, list, ground, L) {
    // yellow centre lines as one ribbon mesh, blue edge lamps alongside
    const pos = [], ix = []; let ox = 0, oz = 0, first = true; const w = 0.16;
    for (const q of list) { const n = (q.length - 1) / 2; let run = 0; for (let i = 0; i < n - 1; i++) { const x0 = q[1 + i * 2], z0 = q[2 + i * 2], x1 = q[3 + i * 2], z1 = q[4 + i * 2], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.5) continue; if (first) { ox = x0; oz = z0; first = false; } const ux = (x1 - x0) / l, uz = (z1 - z0) / l, k = Math.max(1, Math.ceil(l / 20));
      for (let j = 0; j < k; j++) { const a = l * j / k, b = l * (j + 1) / k, s = pos.length / 3; for (const [d, t] of [[a, -w], [a, w], [b, w], [b, -w]]) { const x = x0 + ux * d - uz * t, z = z0 + uz * d + ux * t; pos.push(x - ox, ground(x, z), z - oz); } ix.push(s, s + 1, s + 2, s, s + 2, s + 3); }
      if (q[0]) { let d = -run; for (; d < l; d += 45) { if (d < 0) continue; for (const t of [-13, 13]) { const x = x0 + ux * d - uz * t, z = z0 + uz * d + ux * t; L.push([x, ground(x, z) + 0.35, z, 0.12, 0.25, 1, 0.14, 0, 0.15]); } } run = l - d; } } }
    if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeBoundingSphere(); g.boundingSphere.radius += 50;
    const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({}), vertexShader: SURFACE + 'in vec3 position; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; out vec3 vRel; void main(){ vec3 r=(modelMatrix*vec4(position,1.)).xyz; r.y+=.025+length(r)*7e-4; vRel=r; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }', fragmentShader: SURFACE + 'in vec3 vRel; out vec4 o; void main(){ float d=length(vRel); vec3 N=vec3(0.,1.,0.); vec3 c=vec3(.62,.40,.04)*(uSunCol/PI*max(uSunDir.y,0.)*sunShadow(vRel,N)*cloudShade(vRel)+skyIrr(N)); o=vec4(aerial(c,vRel),1.); }', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }));
    m.renderOrder = 7; engine.scene.add(m); this.items.push({ m, x: ox, y: 0, z: oz, r: 0, far: 2600, taxi: true });
  }
  parked(engine, gates, ground, geo, mats) {
    if (!gates.length) return; const ox = gates[0][0], oz = gates[0][1], by = [[], [], [], []]; gates.forEach((g, i) => { if (i % 7 === 5) return; by[i * 5 % 4].push(g[0] - ox, ground(g[0], g[1]), g[1] - oz, g[2]); });
    by.forEach((a, i) => { if (!a.length) return; const g = new THREE.InstancedBufferGeometry(); for (const k in geo[i].attributes) g.setAttribute(k, geo[i].attributes[k]); g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3000); const m = new THREE.Mesh(g, mats.inst); m.frustumCulled = false; m.renderOrder = 1; engine.scene.add(m); const it = { m, x: ox, y: 0, z: oz, r: 1500, far: 14000, sh: [] }; for (const c of engine.shadows.c) if (c.i > 0) { const s = new THREE.Mesh(g, mats.instS); s.frustumCulled = false; c.scene.add(s); it.sh[c.i] = s; } this.items.push(it); });
  }
  update(dt, cam) {
    for (const i of this.items) { i.m.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); const d = i.m.position.length(); i.m.visible = d < (i.far || 30000) + i.r; } const w = U.uWind.value, a = Math.atan2(w.x, w.y), v = Math.min(1, w.length() / 7.5), t = U.uTime.value; const dr = (1 - v) * 1.25;
    this.socks.forEach((s, i) => { s.g.rotation.set(dr + Math.sin(t * 3.1 + i) * 0.05, a + Math.sin(t * 1.3 + i * 2) * 0.09, 0, 'YXZ'); });
  }
  shadow(c, fr, cam) { for (const i of this.items) { const s = i.sh?.[c.i]; if (s) { s.position.set(i.x - cam.x, i.y - cam.y, i.z - cam.z); s.visible = s.position.length() < c.R + 2500; } } }
  // nearest runway end whose landing direction roughly matches a heading
  find(icao, id) { return this.runways.find(r => r.icao === icao && r.id === id); }
}
export const magHdg = h => ((h - MAG_VAR) * 180 / Math.PI + 720) % 360;
