// Bridge traffic: cars animated entirely on the GPU along deck centre-lines stored in a float
// texture (x, y, z per 2 m + right vector / slope). No per-frame CPU work besides one uniform.
// Car bodies are lit instanced boxes (day); head/tail lights are resolution-aware sprites (night).
import * as THREE from 'three';
import { sharedUniforms } from '../../../core/env.js';
import { wireUniforms } from './wires.js';

const STEP = 2.0;          // metres between path samples
const MAX_W = 4096;        // texture width (samples)

export class BridgeTraffic {
  constructor() { this.decks = []; this.cars = []; }

  /**
   * Register a deck: F (DeckFrame), yFn(u), range [u0, u1], lanes: [{ t, dir }] (t lateral offset, dir +1 = +u).
   * density: cars per km per lane.
   */
  addDeck(F, yFn, u0, u1, lanes, { density = 22, speed = 22, tFn = null } = {}) {
    const len = u1 - u0; if (len < 60) return;
    const n = Math.min(MAX_W, Math.ceil(len / STEP) + 2);
    const pos = [], rgt = [];
    for (let i = 0; i < n; i++) {
      const u = Math.min(u1, u0 + i * STEP), tc = tFn ? tFn(u) : 0;
      const p = F.W(u, tc, yFn(u)), r = F.right(u);
      const slope = (yFn(Math.min(u1, u + 1)) - yFn(Math.max(u0, u - 1))) / 2;
      pos.push(p.x, p.y, p.z, 0); rgt.push(r.x, r.z, slope, 0);
    }
    const row = this.decks.length;
    this.decks.push({ n, pos, rgt, len });
    let seed = 1234 + row * 77; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const ln of lanes) {
      const count = Math.floor((len / 1000) * density);
      for (let k = 0; k < count; k++) {
        const s0 = ((k + rnd() * 0.8) / count) * len;
        const truck = rnd() < 0.07, bus = !truck && rnd() < 0.02;
        const L = truck ? 13 + rnd() * 4 : bus ? 12 : 4.3 + rnd() * 0.9;
        const hue = rnd();
        this.cars.push([row, ln.t, ln.dir, speed * (0.85 + rnd() * 0.3), s0, L, hue, truck ? 2 : bus ? 1 : 0]);
      }
    }
  }

  /** @returns {{ bodies: THREE.InstancedMesh, lights: THREE.Mesh } | null} */
  build() {
    if (!this.cars.length) return null;
    // deterministic shuffle: any prefix (density setting) is a uniform subset of all lanes
    let sd = 99; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = this.cars.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [this.cars[i], this.cars[j]] = [this.cars[j], this.cars[i]]; }
    const W = Math.max(...this.decks.map((d) => d.n)), H = this.decks.length * 2;
    const tex = new Float32Array(W * H * 4);
    this.decks.forEach((d, i) => { tex.set(d.pos, (2 * i) * W * 4); tex.set(d.rgt, (2 * i + 1) * W * 4); });
    const pathTex = new THREE.DataTexture(tex, W, H, THREE.RGBAFormat, THREE.FloatType);
    pathTex.minFilter = pathTex.magFilter = THREE.NearestFilter; pathTex.needsUpdate = true;
    const lens = new Float32Array(16); this.decks.forEach((d, i) => { lens[i] = d.len; });
    const counts = new Float32Array(16); this.decks.forEach((d, i) => { counts[i] = d.n; });
    const uniforms = { uPath: { value: pathTex }, uLen: { value: lens }, uCnt: { value: counts }, uTime: sharedUniforms.uTime, uNight: sharedUniforms.uNight, uPixelAngle: wireUniforms.uPixelAngle };
    const A = new Float32Array(this.cars.length * 4), B = new Float32Array(this.cars.length * 4);
    this.cars.forEach((c, i) => { A.set([c[0], c[1], c[2], c[3]], i * 4); B.set([c[4], c[5], c[6], c[7]], i * 4); });
    const bounds = new THREE.Box3();
    for (const d of this.decks) for (let i = 0; i < d.pos.length; i += 4) bounds.expandByPoint(new THREE.Vector3(d.pos[i], d.pos[i + 1], d.pos[i + 2]));
    bounds.expandByScalar(30);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());

    // ---- bodies: unit box (x in -0.5..0.5 width, y 0..1, z -0.5..0.5 length) with a cabin
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); box.translate(0, 0.5, 0);
    const cab = new THREE.BoxGeometry(0.86, 0.55, 0.52).toNonIndexed(); cab.translate(0, 1.2, -0.04);
    const geo = new THREE.InstancedBufferGeometry();
    const merge = (name, n) => { const a = box.attributes[name].array, b = cab.attributes[name].array, o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); geo.setAttribute(name, new THREE.BufferAttribute(o, n)); };
    merge('position', 3); merge('normal', 3); merge('uv', 2);
    geo.setAttribute('aLane', new THREE.InstancedBufferAttribute(A, 4));
    geo.setAttribute('aCar', new THREE.InstancedBufferAttribute(B, 4));
    geo.instanceCount = this.cars.length;
    geo.boundingSphere = sphere; geo.boundingBox = bounds;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.45 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${PATH_GLSL}
attribute vec4 aLane; attribute vec4 aCar; varying vec3 vCarCol; varying vec3 vLocal; varying float vCarLen;`)
        .replace('#include <beginnormal_vertex>', `vec3 cP, cF, cR; float cVis; carFrame(aLane, aCar, cP, cF, cR, cVis);
cR = -cR * aLane.z;   // keep (x, up, forward) right-handed for both driving directions
vec3 objectNormal = normalize(cR * normal.x + vec3(0.0, 1.0, 0.0) * normal.y + cF * normal.z);`)
        .replace('#include <begin_vertex>', `float cw = aCar.w > 0.5 ? 2.5 : 1.85, ch = aCar.w > 1.5 ? 3.6 : (aCar.w > 0.5 ? 3.1 : 1.05);
vec3 lp = position; if (aCar.w > 0.5 && lp.y > 1.01) lp.y = 1.0;       // trucks/buses: no cabin
vLocal = vec3(lp.x, lp.y, lp.z); vCarLen = aCar.y;
vec3 transformed = cP + cR * (lp.x * cw) + vec3(0.0, 1.0, 0.0) * (lp.y * ch + 0.18) + cF * (lp.z * aCar.y);
transformed = mix(cP - vec3(0.0, 50.0, 0.0), transformed, cVis);
float hh = aCar.z;
vCarCol = hh < 0.3 ? vec3(0.02 + hh * 0.3) : hh < 0.55 ? vec3(0.75) : hh < 0.7 ? vec3(0.45, 0.47, 0.5) : hh < 0.8 ? vec3(0.35, 0.03, 0.03) : hh < 0.9 ? vec3(0.04, 0.09, 0.22) : vec3(0.9, 0.88, 0.84);
if (aCar.w > 0.5) vCarCol = vec3(0.8, 0.8, 0.78);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uNight; varying vec3 vCarCol; varying vec3 vLocal; varying float vCarLen;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = vCarCol * (vLocal.y > 1.0 && abs(vLocal.x) < 0.42 ? 0.35 : 1.0);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float front = step(0.49, vLocal.z), back = step(vLocal.z, -0.49), band = step(0.35, vLocal.y) * step(vLocal.y, 0.7) * step(0.22, abs(vLocal.x));
  totalEmissiveRadiance += (vec3(1.0, 0.92, 0.75) * 4.0 * front + vec3(1.0, 0.03, 0.02) * 2.0 * back) * band * uNight; }`);
    };
    mat.customProgramCacheKey = () => 'lm-traffic';
    const bodies = new THREE.Mesh(geo, mat);
    bodies.name = 'bridge-traffic'; bodies.castShadow = false; bodies.receiveShadow = true;

    // ---- lights: two sprites per car (head pair / tail pair)
    const lg = new THREE.InstancedBufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    lg.setIndex([0, 1, 2, 0, 2, 3]);
    const LA = new Float32Array(this.cars.length * 8), LB = new Float32Array(this.cars.length * 8), LK = new Float32Array(this.cars.length * 2);
    this.cars.forEach((c, i) => { for (let k = 0; k < 2; k++) { LA.set([c[0], c[1], c[2], c[3]], (2 * i + k) * 4); LB.set([c[4], c[5], c[6], c[7]], (2 * i + k) * 4); LK[2 * i + k] = k; } });
    lg.setAttribute('aLane', new THREE.InstancedBufferAttribute(LA, 4));
    lg.setAttribute('aCar', new THREE.InstancedBufferAttribute(LB, 4));
    lg.setAttribute('aKind', new THREE.InstancedBufferAttribute(LK, 1));
    lg.instanceCount = this.cars.length * 2;
    lg.boundingSphere = sphere; lg.boundingBox = bounds;
    const lm = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
${PATH_GLSL}
attribute vec4 aLane; attribute vec4 aCar; attribute float aKind; uniform float uNight; uniform float uPixelAngle;
varying vec2 vUv; varying vec3 vCol;
void main() {
  vec3 cP, cF, cR; float cVis; carFrame(aLane, aCar, cP, cF, cR, cVis);
  vec3 wp = cP + cF * (aKind < 0.5 ? 0.5 : -0.5) * aCar.y + vec3(0.0, 0.8, 0.0);
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = max(-mv.z, 0.1), size = max(0.55, 1.5 * dist * uPixelAngle), k = 0.55 / size;
  // visible only from the side the lamps face
  vec3 toCam = normalize(cameraPosition - wp); float facing = dot(toCam, cF * (aKind < 0.5 ? 1.0 : -1.0));
  float vis = cVis * uNight * smoothstep(-0.3, 0.2, facing);
  vCol = (aKind < 0.5 ? vec3(1.0, 0.9, 0.72) * 9.0 : vec3(1.0, 0.04, 0.02) * 5.0) * max(k, 0.03) * vis;
  vUv = position.xy; mv.xy += position.xy * size;
  gl_Position = projectionMatrix * mv;
  if (vis < 0.001) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`,
      fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv; varying vec3 vCol;
void main() {
  #include <logdepthbuf_fragment>
  float r2 = dot(vUv, vUv); if (r2 > 1.0) discard;
  gl_FragColor = vec4(vCol * (exp(-r2 * 9.0) + 0.08 * exp(-r2 * 2.0)), 1.0);
}`,
    });
    const lights = new THREE.Mesh(lg, lm); lights.name = 'bridge-traffic-lights'; lights.renderOrder = 11;
    return { bodies, lights };
  }
}

// Shared GLSL: sample the deck path texture -> car frame at its current arc length.
const PATH_GLSL = /* glsl */ `
uniform sampler2D uPath; uniform float uLen[16]; uniform float uCnt[16]; uniform float uTime;
void carFrame(vec4 lane, vec4 car, out vec3 P, out vec3 F, out vec3 R, out float vis) {
  int row = int(lane.x + 0.5);
  float L = uLen[row], n = uCnt[row];
  float s = mod(car.x + lane.z * lane.w * uTime, L);
  float fi = s / ${STEP.toFixed(1)}; int i = int(floor(fi)); float fr = fract(fi);
  int i1 = min(i + 1, int(n) - 1);
  vec4 p0 = texelFetch(uPath, ivec2(i, row * 2), 0), p1 = texelFetch(uPath, ivec2(i1, row * 2), 0);
  vec4 r0 = texelFetch(uPath, ivec2(i, row * 2 + 1), 0), r1 = texelFetch(uPath, ivec2(i1, row * 2 + 1), 0);
  vec2 rr = normalize(mix(r0.xy, r1.xy, fr));
  R = vec3(rr.x, 0.0, rr.y);
  float slope = mix(r0.z, r1.z, fr);
  F = normalize(vec3(rr.y, slope, -rr.x)) * lane.z;
  P = mix(p0.xyz, p1.xyz, fr) + R * lane.y;
  vis = smoothstep(0.0, 40.0, s) * smoothstep(0.0, 40.0, L - s);
  vis = step(0.5, vis);
}
`;
