// Effects for the war at sea: funnel smoke trails that stream behind moving ships, cordite smoke
// and muzzle flashes, shell and mine water columns, magazine explosions, sparks and searchlight
// beams. Particles are camera-facing quads recomputed on the CPU from t alone (every particle's
// birth time, origin and drift are closed-form), sorted back to front, inked in two or three tones.
import * as THREE from "../vendor/three.module.min.js";
import { rng, clamp, lerp, smoothstep } from "./util.js";

const VERT = /* glsl */ `
attribute vec3 aCenter; attribute vec2 aCorner; attribute vec4 aData; // age01, size, seed, alpha
attribute vec3 aTint;
uniform float uStretch;
varying vec2 vC; varying vec4 vD; varying vec3 vTint; varying float vDist;
void main() {
  vec4 mv = viewMatrix * vec4(aCenter, 1.0);
  float s = aData.y;
  float ang = aData.z * 6.2831;
  vec2 c = aCorner;
  vec2 rc = vec2(c.x * cos(ang) - c.y * sin(ang), c.x * sin(ang) + c.y * cos(ang));
  mv.xy += rc * s;
  vC = c; vD = aData; vTint = aTint; vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uMode, uTime, uFogDensity;
uniform vec3 uLightV, uLitCol, uShadeCol, uFogColor;
varying vec2 vC; varying vec4 vD; varying vec3 vTint; varying float vDist;
float hsh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vC);
  if (r > 1.0) discard;
  float seed = vD.z * 37.0;
  float nz = vn(vC * 2.1 + seed) * 0.55 + vn(vC * 4.7 - seed) * 0.3 + vn(vC * 9.3 + seed * 0.5) * 0.15;
  float edge = r + (nz - 0.5) * 0.7;
  float a = (1.0 - smoothstep(0.2, 0.95, edge)) * vD.w;
  if (a < 0.01) discard;
  vec3 col;
  if (uMode > 1.5) {
    // glow (flash, fire, sparks): hot core
    float core = 1.0 - smoothstep(0.0, 0.7, edge);
    col = vTint * (0.6 + 1.6 * core);
    float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
    gl_FragColor = vec4(col * a * (1.0 - fog * 0.7), a);
    return;
  }
  vec3 n = normalize(vec3(vC * 0.9, sqrt(max(0.0, 1.0 - r * r)) + 0.25));
  float d = dot(n, normalize(uLightV)) * 0.5 + 0.5 + (nz - 0.5) * 0.45;
  float band = d < 0.38 ? 0.0 : d < 0.58 ? 0.4 : d < 0.76 ? 0.72 : 1.0;
  band = mix(band, d, 0.25);
  col = mix(uShadeCol, uLitCol, band) * vTint;
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  col = mix(col, uFogColor, clamp(fog * 0.8, 0.0, 1.0));
  gl_FragColor = vec4(col, a * (1.0 - fog * 0.3));
}`;

// A set of camera-facing particles. mode: "smoke" | "spray" | "glow"
export class Billboards {
  constructor(max, mode = "smoke", o = {}) {
    this.max = max; this.n = 0; this.mode = mode;
    const g = new THREE.BufferGeometry();
    const corner = new Float32Array(max * 8), center = new Float32Array(max * 12), data = new Float32Array(max * 16), tint = new Float32Array(max * 12);
    for (let i = 0; i < max; i++) corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8);
    g.setAttribute("aCorner", new THREE.BufferAttribute(corner, 2));
    g.setAttribute("aCenter", new THREE.BufferAttribute(center, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aData", new THREE.BufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 12), 3));
    this.index = new Uint16Array(max * 6);
    g.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geo = g;
    this.uniforms = {
      uMode: { value: mode === "glow" ? 2 : mode === "spray" ? 1 : 0 }, uTime: { value: 0 }, uStretch: { value: 0 },
      uLightV: { value: new THREE.Vector3(0.4, 0.6, 0.5) }, uLitCol: { value: new THREE.Color(o.lit ?? 0x9a968e) }, uShadeCol: { value: new THREE.Color(o.shade ?? 0x2c2a28) },
      uFogColor: { value: new THREE.Color(o.fogColor ?? 0x808890) }, uFogDensity: { value: o.fogDensity ?? 0.0015 },
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: mode === "glow" ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = mode === "glow" ? 4 : 3;
    this.items = [];
    this.lightDir = new THREE.Vector3(0.4, 0.6, 0.5);
  }
  begin() { this.items.length = 0; }
  push(x, y, z, size, alpha, age01, seed, r = 1, g = 1, b = 1) { if (this.items.length < this.max && alpha > 0.004 && size > 0) this.items.push([x, y, z, size, alpha, age01, seed, r, g, b, 0]); }
  end(camera) {
    const it = this.items;
    if (camera) {
      const cp = camera.position;
      for (const p of it) p[10] = (p[0] - cp.x) ** 2 + (p[1] - cp.y) ** 2 + (p[2] - cp.z) ** 2;
      it.sort((a, b) => b[10] - a[10]);
      this.uniforms.uLightV.value.copy(this.lightDir).transformDirection(camera.matrixWorldInverse);
    }
    const C = this.geo.attributes.aCenter.array, D = this.geo.attributes.aData.array, T = this.geo.attributes.aTint.array;
    const n = it.length;
    for (let i = 0; i < n; i++) {
      const p = it[i];
      for (let k = 0; k < 4; k++) {
        C[(i * 4 + k) * 3] = p[0]; C[(i * 4 + k) * 3 + 1] = p[1]; C[(i * 4 + k) * 3 + 2] = p[2];
        D[(i * 4 + k) * 4] = p[5]; D[(i * 4 + k) * 4 + 1] = p[3]; D[(i * 4 + k) * 4 + 2] = p[6]; D[(i * 4 + k) * 4 + 3] = p[4];
        T[(i * 4 + k) * 3] = p[7]; T[(i * 4 + k) * 3 + 1] = p[8]; T[(i * 4 + k) * 3 + 2] = p[9];
      }
      const b = i * 4;
      this.index.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
    }
    this.geo.attributes.aCenter.needsUpdate = true; this.geo.attributes.aData.needsUpdate = true; this.geo.attributes.aTint.needsUpdate = true;
    this.geo.index.needsUpdate = true;
    this.geo.setDrawRange(0, n * 6);
    this.n = n;
  }
}

// deterministic per-particle noise
const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const sn = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(h1(i), h1(i + 1), u) * 2 - 1; };

// Continuous emitter (funnel smoke). e: { origin(t) → [x,y,z], n, life, size0, size1, rise, riseTau, wind [x,y,z],
//   spread, alpha, tint [r,g,b] or fn(age01), start, seed, heat (dark → grey over life) }
export function emitSmoke(bb, e, t) {
  const n = e.n, life = e.life, dt = life / n;
  for (let k = 0; k < n; k++) {
    const seed = (e.seed ?? 1) * 17.13 + k * 1.618;
    const jit = h1(seed) * dt;
    let age = (t - (e.start ?? -1e4) - k * dt - jit) % life;
    if (age < 0) age += life;
    const birth = t - age;
    if (birth < (e.start ?? -1e4)) continue;
    if (e.stop != null && birth > e.stop) continue;
    const o = e.origin(birth);
    if (!o) continue;
    const u = age / life;
    const tau = e.riseTau ?? 2.5;
    const up = (e.rise ?? 5) * tau * (1 - Math.exp(-age / tau)) + (e.buoy ?? 0.4) * age;
    const w = e.wind || [-3, 0, -1];
    const sp = (e.spread ?? 1.5) * (0.4 + age * 0.35);
    const x = o[0] + w[0] * age + sn(seed + age * 0.35) * sp;
    const y = o[1] + up + w[1] * age + sn(seed * 1.3 + age * 0.3 + 7) * sp * 0.5;
    const z = o[2] + w[2] * age + sn(seed * 0.7 + age * 0.33 + 3) * sp;
    const size = lerp(e.size0 ?? 2, e.size1 ?? 12, Math.sqrt(u)) * (0.75 + 0.5 * h1(seed + 2));
    const a = (e.alpha ?? 0.8) * smoothstep(0, 0.05, u) * Math.pow(1 - u, 1.3) * (1 - smoothstep(0.6, 1, u)) * (e.gain ? e.gain(birth) : 1);
    const tint = typeof e.tint === "function" ? e.tint(u) : (e.tint || [1, 1, 1]);
    bb.push(x, y, z, size, a, u, h1(seed + 5), tint[0], tint[1], tint[2]);
  }
}
// One-off burst at time t0 (gun smoke, splash columns, explosions).
// b: { at [x,y,z], t0, n, life, v (initial speed), dir [x,y,z], cone (rad spread), gravity, drag, size0, size1,
//      alpha, tint, wind, rise (buoyancy), seed, jitter (birth spread s) }
export function emitBurst(bb, b, t) {
  const age0 = t - b.t0;
  if (age0 < 0 || age0 > b.life + (b.jitter ?? 0)) return;
  const dir = b.dir || [0, 1, 0];
  const r0 = rng(b.seed ?? 3);
  for (let k = 0; k < b.n; k++) {
    const j = r0() * (b.jitter ?? 0);
    const age = age0 - j;
    const l = b.life * (0.6 + 0.6 * r0());
    const rx = r0() * 2 - 1, ry = r0() * 2 - 1, rz = r0() * 2 - 1, rv = r0(), rs = r0(), rt = r0();
    if (age < 0 || age > l) continue;
    const u = age / l;
    const cone = b.cone ?? 0.4;
    const vx = (dir[0] + rx * cone) * b.v * (0.5 + rv), vy = (dir[1] + ry * cone) * b.v * (0.5 + rv), vz = (dir[2] + rz * cone) * b.v * (0.5 + rv);
    const drag = b.drag ?? 1.5;
    const dd = (1 - Math.exp(-drag * age)) / drag;
    const g = b.gravity ?? 0;
    const w = b.wind || [0, 0, 0];
    const x = b.at[0] + vx * dd + w[0] * age, y = b.at[1] + vy * dd - 0.5 * g * age * age + (b.rise ?? 0) * age + w[1] * age, z = b.at[2] + vz * dd + w[2] * age;
    if (b.floor != null && y < b.floor) continue;
    const size = lerp(b.size0 ?? 2, b.size1 ?? 10, Math.pow(u, b.grow ?? 0.5)) * (0.7 + 0.6 * rs);
    const a = (b.alpha ?? 0.9) * smoothstep(0, b.fadeIn ?? 0.05, u) * (1 - smoothstep(b.fadeOut ?? 0.5, 1, u));
    const tint = typeof b.tint === "function" ? b.tint(u, rt) : (b.tint || [1, 1, 1]);
    bb.push(x, y, z, size, a, u, rt, tint[0], tint[1], tint[2]);
  }
}

// ---------------------------------------------------------------- searchlight beam
// A volumetric cone (layer 1). setDir(position, direction) each frame.
export function beamMesh(len = 600, r0 = 0.5, r1 = 26, color = 0xc8d8ff, strength = 0.5) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 24, 8, true);
  geo.translate(0, -len / 2, 0);
  geo.rotateX(-Math.PI / 2);   // along +z
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uLen: { value: len }, uTime: { value: 0 }, uFogDensity: { value: 0.002 } },
    vertexShader: `varying float vZ; varying vec3 vN; varying vec3 vV; varying float vDist; void main(){ vZ = position.z; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uLen, uTime, uFogDensity; varying float vZ; varying vec3 vN; varying vec3 vV; varying float vDist;
      float hsh(float n){ return fract(sin(n)*43758.5453); }
      void main(){ float along = clamp(vZ / uLen, 0.0, 1.0); float edge = 0.3 + 0.7 * pow(abs(dot(vN, vV)), 1.2);
        float haze = 0.8 + 0.2 * sin(vZ * 0.05 - uTime * 1.3) * sin(vZ * 0.021 + uTime * 0.7);
        float a = uStrength * pow(1.0 - along, 1.8) * edge * haze * smoothstep(0.0, 0.01, along);
        gl_FragColor = vec4(uColor * a, a); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(1);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// ---------------------------------------------------------------- rain as thin pen strokes around the camera
// (the core point-sprite rain grows huge right in front of the lens; strokes stay 1 px and read as ink)
export function rainStrokes(o = {}) {
  const n = o.n ?? 4000;
  const r = rng(o.seed ?? 9);
  const pos = new Float32Array(n * 6), seed = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const a = [r(), r(), r(), r()];
    for (let k = 0; k < 2; k++) seed.set([...a.slice(0, 3), k], (i * 2 + k) * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  const box = o.box || [60, 30, 60];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uBox: { value: new THREE.Vector3(...box) }, uCam: { value: new THREE.Vector3() }, uFall: { value: o.fall ?? 11 }, uWind: { value: new THREE.Vector3(...(o.wind || [3, 0, 1])) }, uLen: { value: o.len ?? 0.9 }, uColor: { value: new THREE.Color(o.color ?? 0xb8c4d0) }, uOpacity: { value: o.opacity ?? 0.35 } },
    vertexShader: `attribute vec4 aSeed; uniform float uTime, uFall, uLen; uniform vec3 uBox, uCam, uWind; varying float vA;
      void main(){ vec3 v = uWind + vec3(0.0, -uFall, 0.0);
        vec3 p = aSeed.xyz * uBox + v * uTime * (0.8 + 0.4 * aSeed.x);
        p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
        p += normalize(v) * uLen * aSeed.w;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vA = smoothstep(1.0, 4.0, -mv.z) * (1.0 - smoothstep(uBox.x * 0.3, uBox.x * 0.5, length(p - uCam)));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(uColor, uOpacity * vA); }`,
  });
  const ls = new THREE.LineSegments(g, mat);
  ls.frustumCulled = false;
  ls.layers.set(1);
  ls.renderOrder = 6;
  return { object: ls, update(t, camera) { mat.uniforms.uTime.value = t; if (camera) mat.uniforms.uCam.value.copy(camera.position); } };
}
