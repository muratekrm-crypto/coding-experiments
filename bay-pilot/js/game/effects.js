import { THREE, U } from '../engine.js';
import { env } from '../render/uniforms.js';
import { SURFACE } from '../render/glsl.js';
import { Builder, V } from '../world/builder.js';
import { DEG, damp } from '../core/geo.js';

// Puffs of smoke, dust and spray, rain streaks, and the air-race pylons.
const DEPTH = /* glsl */`uniform sampler2D tDepth; uniform vec4 uRes,uProjZ;
float sceneDist(){ float z=texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r; if(uProjZ.z>.5){ if(z>uProjZ.w) return -1.; } else { if(z<uProjZ.w) return -1.; z=z*2.-1.; } return uProjZ.y/(z+uProjZ.x); }`;
const BLEND = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

export class Puffs {
  constructor(engine, max = 220) {
    this.e = engine; this.max = max; this.list = []; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.a); g.setAttribute('aC', this.b); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere();
    this.depth = { value: null };
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ tDepth: this.depth, uRes: U.uRes, uProjZ: U.uProjZ, uRX: U.uRX, uRY: U.uRY }), ...BLEND,
      vertexShader: SURFACE + `in vec3 position; in vec4 aP,aC; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uRX,uRY; out vec2 vQ; out vec3 vRel; flat out vec4 vC; flat out float vR;
void main(){ vQ=position.xy; vC=aC; vR=aP.w; vec3 r=aP.xyz+(normalize(uRX)*position.x+normalize(uRY)*position.y)*aP.w; vRel=r; gl_Position=projectionMatrix*viewMatrix*vec4(bend(r),1.); }`,
      fragmentShader: SURFACE + DEPTH + `in vec2 vQ; in vec3 vRel; flat in vec4 vC; flat in float vR; out vec4 o;
void main(){ // vC: brightness, opacity, heat, random
  float d2=dot(vQ,vQ); if(d2>1.) discard; vec2 q=vQ*.33+vC.w*vec2(7.1,3.7); float n=texture(tNoise,q).r*.6+texture(tNoise,q*2.7+uTime*.02).g*.4; float a=vC.y*smoothstep(1.,.25,d2)*smoothstep(.18+.5*d2,.75,n+.22); float dist=length(vRel),s=sceneDist(); if(s>0.) a*=clamp((s-dist)/max(vR*.5,.15)+.5,0.,1.); a*=smoothstep(.35*vR,1.5*vR+1.2,dist); if(a<.003) discard;
  vec3 nrm=normalize(vec3(vQ.x*.4,.7+vQ.y*.3,.2)); vec3 c=vec3(vC.x)*(uSunCol/PI*(.35+.4*max(uSunDir.y,0.))*cloudShade(vRel)+skyIrr(nrm)); c+=vec3(9.,2.6,.35)*vC.z*n*n; c=aerial(c,vRel); o=vec4(c*a,a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 25; this.mesh.visible = false; engine.over.add(this.mesh);
  }
  add(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ t: 0, life: 2, r0: 0.5, r1: 3, a: 0.5, b: 0.8, heat: 0, vx: 0, vy: 0, vz: 0, drag: 1, up: 0, s: Math.random(), ...o }); }
  clear() { this.list.length = 0; }
  tyre(x, y, z, k) { for (let i = 0; i < 7; i++) this.add({ x: x + (Math.random() - 0.5) * 0.5, y: y + 0.15, z: z + (Math.random() - 0.5) * 0.5, vx: (Math.random() - 0.5) * 2, vy: 0.5 + Math.random(), vz: (Math.random() - 0.5) * 2, r0: 0.25, r1: 1.8 + Math.random(), a: 0.4 * k, b: 0.75, life: 1.2 + Math.random(), drag: 2 }); }
  splash(x, z, v) { for (let i = 0; i < 84; i++) { const a = Math.random() * 6.283, s = (2 + Math.random() * 7) * Math.min(1.5, v / 30), u = Math.random(); this.add({ x: x + Math.sin(a) * 2, y: 0.4, z: z + Math.cos(a) * 2, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: (3 + 11 * u) * Math.min(1.4, v / 30), up: -9.8, r0: 0.35 + 0.6 * u, r1: 1.8 + 2.4 * u, a: 0.62, b: 0.95, life: 1.1 + u * 1.2, drag: 0.5, floor: 0 }); } }
  fire(x, y, z, v) { for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, s = Math.random() * 7, u = Math.random(); this.add({ x: x + Math.sin(a), y: y + 0.6, z: z + Math.cos(a), vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: 2 + 7 * u, r0: 1, r1: 5 + 4 * u, a: 0.9, b: 0.12, heat: 1.3, life: 1.6 + u * 2.2, drag: 1.4, up: 1.2 }); } this.burn = { x, y, z, t: 14, n: 0 }; }
  update(dt, cam) {
    const w = U.uWind.value; if (this.burn && dt > 0) { const b = this.burn; b.t -= dt; b.n -= dt; if (b.n <= 0) { b.n = 0.12; const u = Math.random(); this.add({ x: b.x + (u - 0.5) * 3, y: b.y + 0.5, z: b.z + (Math.random() - 0.5) * 3, vy: 3 + 2 * u, vx: w.x * 0.4, vz: w.y * 0.4, r0: 0.9, r1: 8 + 5 * u, a: 0.62, b: 0.07 + 0.05 * u, heat: 0.9, life: 5 + 3 * u, drag: 0.2, up: 0.5 }); } if (b.t < 0) this.burn = null; }
    const L = this.list, A = this.a.array, B = this.b.array; let n = 0; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.t += dt; if (p.t >= p.life) { L.splice(i, 1); continue; } const k = Math.exp(-p.drag * dt); p.vx = w.x * 0.8 * (1 - k) + p.vx * k; p.vz = w.y * 0.8 * (1 - k) + p.vz * k; p.vy = p.vy * k + p.up * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) p.y = p.floor; }
    if (L.length) { L.sort((a, b) => (b.x - cam.x) ** 2 + (b.y - cam.y) ** 2 + (b.z - cam.z) ** 2 - ((a.x - cam.x) ** 2 + (a.y - cam.y) ** 2 + (a.z - cam.z) ** 2)); for (const p of L) { const t = p.t / p.life, r = p.r0 + (p.r1 - p.r0) * Math.sqrt(t); A.set([p.x - cam.x, p.y - cam.y, p.z - cam.z, r], n * 4); B.set([p.b, p.a * Math.min(1, t * 12) * (1 - t) ** 1.3, p.heat * Math.max(0, 1 - t * 2.6), p.s], n * 4); n++; } this.a.needsUpdate = this.b.needsUpdate = true; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; this.depth.value = this.e.pipe.depth;
  }
}

// Streaks in a small box that travels with the camera
export class Rain {
  constructor(engine) {
    this.e = engine; this.k = 0; this.target = 0; const N = this.N = 1400, a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = Math.random(); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; g.boundingSphere = new THREE.Sphere();
    this.vel = new THREE.Vector3(0, -8, 0); this.off = new THREE.Vector3(); this.prev = null; this.u = { uV: { value: new THREE.Vector3() }, uO: { value: new THREE.Vector3() }, uK: { value: 0 }, uIn: { value: 0 } }; this.depth = { value: null };
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: env({ ...this.u, tDepth: this.depth, uRes: U.uRes, uProjZ: U.uProjZ, uThinK: U.uThinK }), ...BLEND,
      vertexShader: SURFACE + `in vec3 position; in vec4 aR; uniform mat4 viewMatrix,projectionMatrix; uniform vec3 uV,uO; uniform float uK,uThinK,uIn; out vec3 vRel; out float vA; out float vX;
void main(){ vA=0.; gl_Position=vec4(2.,2.,2.,1.); if(aR.w>uK) return; const float S=34.; vec3 p=(fract(aR.xyz+uO/S)-.5)*S; float L=.022*(.7+.6*aR.w); vec3 ax=uV*L; vec3 r=p+ax*position.y; vec3 side=normalize(cross(ax,p)+1e-5); float d=length(p); float w=max(.004,d*uThinK*1.1); r+=side*position.x*w; vRel=r; vX=position.x; vA=smoothstep(17.,9.,d)*smoothstep(uIn,uIn+1.6,d)*min(1.,.004/w*2.2); gl_Position=projectionMatrix*viewMatrix*vec4(r,1.); }`,
      fragmentShader: SURFACE + DEPTH + `in vec3 vRel; in float vA,vX; out vec4 o; void main(){ float s=sceneDist(); if(s<0.||s<length(vRel)) discard; float a=vA*.34*(1.-vX*vX); vec3 c=(skyIrr(vec3(0.,1.,0.))*.9+uSunCol*.02+vec3(1.,.8,.6)*uNight*.01); o=vec4(c*a,a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 34; this.mesh.visible = false; engine.over.add(this.mesh);
  }
  update(dt, cam, e, inside, vel) {
    this.k = damp(this.k, this.target, 0.8, dt); this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) { this.prev = null; return; } this.depth.value = e.pipe.depth; const w = U.uWind.value, V = this.u.uV.value.set(w.x - (vel?.[0] || 0), -8.5 - (vel?.[1] || 0), w.y - (vel?.[2] || 0)); this.off.addScaledVector(V, dt); for (const c of ['x', 'y', 'z']) this.off[c] = ((this.off[c] % 34) + 34) % 34; this.u.uO.value.copy(this.off); this.u.uK.value = this.k; this.u.uIn.value = inside ? 2.6 : 0.5;
  }
}

// Inflatable pylons on the water, two per gate
const PYL = 40;
export class Gates {
  constructor(engine, world) {
    this.S = world.structures; this.L = world.lights; this.e = engine; this.items = []; this.lamp = null; this.on = false;
  }
  build(gates, half) {
    this.clear(); const lamps = []; gates.forEach((g, i) => { for (const s of [-1, 1]) { const b = new Builder(), n = 8; for (let k = 0; k < n; k++) { const y0 = PYL * k / n, y1 = PYL * (k + 1) / n, r = y => 3.3 - 2.3 * (y / PYL) ** 0.85; b.color(k === 7 ? 0xe04a1c : k & 1 ? 0xf2f0ea : i === gates.length - 1 ? 0x222428 : 0xe04a1c, 0); b.lathe(0, 0, [[r(y0), y0], [r(y1), y1]], 20); } b.color(0x2a2c30, 0); b.lathe(0, 0, [[4.6, -0.6], [4.6, 0.7], [3.3, 0.9]], 20); const x = g.x + Math.cos(g.h) * half * s, z = g.z + Math.sin(g.h) * half * s; const it = this.S.add(b, x, 0, z, { far: 9000, shadow: true, minCascade: 1 }); it.gate = i; it.seed = i + s * 0.3; this.items.push(it); lamps.push([x, PYL + 0.8, z, 1, 0.55, 0.2, 40, 0, 0.7, 0, 0, 0, -2, 1]); } });
    this.lamp = this.L.add(lamps); this.on = true;
  }
  clear() { for (const it of this.items) { this.e.scene.remove(it.g); for (const c of this.e.shadows.c) if (it.shadows[c.i]) c.scene.remove(it.shadows[c.i]); for (const m of it.g.children) m.geometry.dispose(); const i = this.S.items.indexOf(it); if (i >= 0) this.S.items.splice(i, 1); } this.items = []; if (this.lamp) { this.e.over.remove(this.lamp.m); this.lamp.g.dispose(); this.L.sets.splice(this.L.sets.indexOf(this.lamp), 1); this.lamp = null; } this.on = false; }
  update(next) { if (!this.on) return; const t = U.uTime.value; for (const it of this.items) { it.g.rotation.set(Math.sin(t * 0.7 + it.seed * 3) * 0.018, 0, Math.sin(t * 0.55 + it.seed * 5) * 0.022); } const a = this.lamp.g.attributes.aPar; this.items.forEach((it, k) => { a.array[k * 4] = it.gate === next ? (t * 1.6 % 1 < 0.55 ? 130 : 12) : it.gate === next + 1 ? 10 : 0; }); a.needsUpdate = true; }
}
