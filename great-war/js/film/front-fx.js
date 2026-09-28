// Effects for the front: a creeping barrage (a line of shell bursts walking forward) drawn
// with one particle system per layer and two shared lights, plus drifting ground smoke.
// Everything is a pure function of time. Registered as FX.creeping and FX.groundsmoke.
import * as THREE from "../vendor/three.module.min.js";
import { FX } from "./fx.js";
import { rng, clamp, lerp, smoothstep } from "./util.js";

const VERT = /* glsl */ `
attribute vec3 origin; attribute float birth; attribute vec4 seed;
uniform float uTime, uLife, uRise, uSpread, uSize0, uSize1, uScale, uWind, uGrav, uUp, uFast;
varying float vAge; varying float vRand; varying float vVis;
void main() {
  float life = uLife * (0.7 + 0.6 * seed.w);
  float age = uTime - birth;
  vAge = clamp(age / life, 0.0, 1.0);
  vVis = (age >= 0.0 && age <= life) ? 1.0 : 0.0;
  vRand = seed.x;
  vec3 dir = normalize(vec3(seed.x - 0.5, (seed.y - 0.5) * 0.4 + uUp, seed.z - 0.5));
  float spread = uSpread * (0.35 + 0.65 * seed.w);
  float vy = uRise * (0.25 + 0.95 * seed.y);
  vec3 p = origin + dir * spread * (1.0 - exp(-age * uFast)) + vec3(uWind * age, vy * age - 0.5 * uGrav * age * age, uWind * 0.3 * age);
  p.y = max(p.y, origin.y - 0.2);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = mix(uSize0, uSize1, sqrt(vAge)) * (1.3 - 0.7 * seed.y) * uScale / max(-mv.z, 0.5) * vVis;
}`;
const FRAG = /* glsl */ `
uniform vec3 uCol0, uCol1; uniform float uOpacity, uAdditive, uTime;
varying float vAge; varying float vRand; varying float vVis;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main() {
  if (vVis < 0.5) discard;
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float nz = n(c * 4.0 + vRand * 10.0 + uTime * 0.2) * 0.6 + n(c * 9.0 - vRand * 7.0) * 0.4;
  float a = smoothstep(1.0, 0.35, d + (nz - 0.5) * 0.7);
  a *= uOpacity * (1.0 - smoothstep(0.5, 1.0, vAge)) * smoothstep(0.0, 0.06, vAge);
  float band = step(0.45, nz + (1.0 - d) * 0.4);
  vec3 col = mix(uCol0, uCol1, vAge) * mix(0.7, 1.1, band);
  if (a < 0.01) discard;
  gl_FragColor = uAdditive > 0.5 ? vec4(col * a, a) : vec4(col, a);
}`;

// One particle layer over many bursts: bursts [{x,y,z,t,s}], per burst `per` particles.
function layer(bursts, per, o) {
  const n = bursts.length * per;
  const origin = new Float32Array(n * 3), birth = new Float32Array(n), seed = new Float32Array(n * 4);
  const r = rng(o.seed ?? 7);
  let k = 0;
  for (const b of bursts) for (let i = 0; i < per; i++, k++) {
    origin[k * 3] = b.x + (r() - 0.5) * (o.jitter ?? 0.6) * b.s; origin[k * 3 + 1] = b.y; origin[k * 3 + 2] = b.z + (r() - 0.5) * (o.jitter ?? 0.6) * b.s;
    birth[k] = b.t + (o.stagger ?? 0) * (i / per) + r() * (o.delay ?? 0.05);
    seed[k * 4] = r(); seed[k * 4 + 1] = r(); seed[k * 4 + 2] = r(); seed[k * 4 + 3] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("origin", new THREE.BufferAttribute(origin, 3));
  geo.setAttribute("birth", new THREE.BufferAttribute(birth, 1));
  geo.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
  const additive = !!o.additive;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 }, uLife: { value: o.life }, uRise: { value: o.rise ?? 0 }, uSpread: { value: o.spread ?? 2 }, uSize0: { value: o.size0 }, uSize1: { value: o.size1 },
      uScale: { value: 1 }, uWind: { value: o.wind ?? 0.3 }, uGrav: { value: o.grav ?? 0 }, uUp: { value: o.up ?? 0.6 }, uFast: { value: o.fast ?? 3 },
      uCol0: { value: new THREE.Color(o.color0) }, uCol1: { value: new THREE.Color(o.color1) }, uOpacity: { value: o.opacity ?? 0.8 }, uAdditive: { value: additive ? 1 : 0 },
    },
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = o.renderOrder ?? 2;
  return { pts, mat };
}

// Burst schedule for a line of shells walking forward.
// o: t0, dur (s), from / to (z of the line), x0 / x1 (extent), rate (bursts per second),
//    depth (m of scatter around the line), heightAt(x, z), size, seed
export function barrageBursts(o) {
  const r = rng(o.seed ?? 17);
  const t0 = o.t0 ?? 0, dur = o.dur ?? 10, rate = o.rate ?? 6;
  const x0 = o.x0 ?? -60, x1 = o.x1 ?? 60, z0 = o.from ?? -20, z1 = o.to ?? -60;
  const hf = o.heightAt || (() => 0);
  const out = [];
  // pre-roll: bursts already under way when the shot opens
  const pre = o.preroll ?? 3;
  for (let t = t0 - pre; t < t0 + dur; t += 1 / rate) {
    const u = clamp((t - t0) / dur);
    const zl = lerp(z0, z1, u);
    const x = lerp(x0, x1, r()), z = zl + (r() - 0.5) * (o.depth ?? 8);
    out.push({ x, z, y: hf(x, z), t: t + (r() - 0.5) * 0.3 / rate, s: (o.size ?? 1) * (0.7 + r() * 0.6) });
  }
  return out;
}

// The effect: fireballs, earth fountains, dark smoke, a drifting smoke wall; 2 lights.
export function creepingBarrage(o, ctx) {
  const bursts = o.bursts || barrageBursts(o);
  const g = new THREE.Group();
  const S = o.size ?? 1;
  const layers = [
    // flash at the base
    layer(bursts, 8, { life: 0.45, spread: 2.2 * S, up: 0.3, fast: 8, rise: 3, size0: 1100 * S, size1: 2400 * S, color0: 0xfff2c0, color1: 0xd05018, opacity: 1.6, additive: true, seed: 3, jitter: 0.2 }),
    // the fountain of earth: a narrow column thrown up, falling back
    layer(bursts, 40, { life: 2.4, spread: 1.4 * S, up: 6.5, fast: 1.8, rise: 15 * S, grav: 11, size0: 1000 * S, size1: 2000 * S, color0: 0x1a1510, color1: 0x4a4034, opacity: 0.95, seed: 5, jitter: 0.25 }),
    // clods flung wide
    layer(bursts, 16, { life: 1.6, spread: 7 * S, up: 1.2, fast: 3, rise: 7 * S, grav: 12, size0: 140 * S, size1: 180 * S, color0: 0x18130e, color1: 0x18130e, opacity: 1.0, seed: 7, jitter: 0.4 }),
    // smoke: grey-brown, rising slowly, spreading and drifting
    layer(bursts, 12, { life: 11, spread: 3.2 * S, up: 0.4, fast: 0.8, rise: 1.1, size0: 1300 * S, size1: 4600 * S, color0: 0x3a342c, color1: 0x8e887e, opacity: 0.72, wind: o.wind ?? 0.7, seed: 9, delay: 0.5, stagger: 0.8 }),
  ];
  for (const l of layers) g.add(l.pts);
  // two lights that follow the freshest bursts
  const lights = [0, 1].map(() => { const L = new THREE.PointLight(0xffa050, 0, 70 * S, 1.5); g.add(L); return L; });
  if (ctx && o.flash !== false) for (const b of bursts) if (b.t > 0) { ctx.flashes.push({ t: b.t, d: 0.5, a: (o.flash ?? 0.1) }); if (o.shake) ctx.impulses.push({ t: b.t, d: 0.6, a: o.shake }); }
  const sorted = bursts.slice().sort((a, b) => a.t - b.t);
  return {
    object: g,
    update(t, c) {
      const sc = (c?.viewH || 540) / 540;
      for (const l of layers) { l.mat.uniforms.uTime.value = t; l.mat.uniforms.uScale.value = sc; }
      // the two most recent bursts light the ground
      let found = 0;
      for (let i = sorted.length - 1; i >= 0 && found < 2; i--) {
        const b = sorted[i];
        const u = t - b.t;
        if (u < 0) continue;
        const L = lights[found++];
        L.position.set(b.x, b.y + 2.5, b.z);
        L.intensity = u < 1.2 ? (o.power ?? 700) * b.s * Math.exp(-u * 5) : 0;
      }
      for (; found < 2; found++) lights[found].intensity = 0;
    },
  };
}
FX.creeping = (o, ctx) => creepingBarrage(o, ctx);

// Low smoke drifting across the ground in banks (battle smoke, gas-free): many large puffs.
export function groundSmoke(o) {
  const r = rng(o.seed ?? 21);
  const bursts = [];
  const [x0, z0, x1, z1] = o.area || [-80, -80, 80, 0];
  for (let i = 0; i < (o.banks ?? 8); i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    for (let k = 0; k < 4; k++) bursts.push({ x: x + (r() - 0.5) * 20, y: (o.heightAt ? o.heightAt(x, z) : 0) + 0.5, z: z + (r() - 0.5) * 6, t: -r() * 20, s: 1 });
  }
  const L = layer(bursts, o.per ?? 6, { life: o.life ?? 26, spread: 6, up: 0.1, fast: 0.3, rise: 0.12, size0: 1400, size1: 3600, color0: o.color0 ?? 0x6a6660, color1: o.color1 ?? 0x9a968e, opacity: o.opacity ?? 0.42, wind: o.wind ?? 0.8, seed: 13, delay: 18, jitter: 3 });
  // loop: births spread over the past so the bank is always present
  return {
    object: L.pts,
    update(t, c) { L.mat.uniforms.uTime.value = t + 18; L.mat.uniforms.uScale.value = (c?.viewH || 540) / 540; },
  };
}
FX.groundsmoke = (o) => groundSmoke(o);
