// Particle and atmosphere effects. Every effect is a pure function of time.
import * as THREE from "../vendor/three.module.min.js";
import { rng, clamp, lerp, smoothstep, DEG } from "./util.js";

export const FX = {};

const pointsVert = /* glsl */ `
attribute vec4 seed;
uniform float uTime, uSize, uScale, uMax;
uniform vec3 uBox, uCenter, uDrift;
uniform float uFall, uSwirl, uStretch;
varying float vA;
void main() {
  vec3 p = seed.xyz * uBox;
  float ph = seed.w * 6.2831;
  p += uDrift * uTime;
  p.y -= uFall * uTime * (0.7 + 0.6 * fract(seed.w * 7.3));
  p.x += sin(uTime * 0.4 * uSwirl + ph) * 0.35 * uSwirl;
  p.z += cos(uTime * 0.33 * uSwirl + ph * 1.3) * 0.35 * uSwirl;
  p = mod(p + uBox * 0.5, uBox) - uBox * 0.5;
  p += uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uSize * uScale / max(-mv.z, 0.3) * (0.6 + 0.8 * fract(seed.w * 13.1)), uMax);
  vA = (0.4 + 0.6 * fract(seed.w * 3.7)) * smoothstep(0.2, 1.2, -mv.z);
}`;
const pointsFrag = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity, uStretch;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  c.x *= mix(1.0, 6.0, uStretch);
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d) * vA * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;

function particleField(o, defaults) {
  const opt = { ...defaults, ...o };
  const n = opt.n;
  const r = rng(opt.seed ?? 5);
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { seeds[i * 4] = r() - 0.5; seeds[i * 4 + 1] = r() - 0.5; seeds[i * 4 + 2] = r() - 0.5; seeds[i * 4 + 3] = r(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: pointsVert, fragmentShader: pointsFrag, transparent: true, depthWrite: false,
    blending: opt.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uSize: { value: opt.size }, uScale: { value: 700 }, uMax: { value: opt.maxSize ?? 26 }, uBox: { value: new THREE.Vector3(...opt.box) },
      uCenter: { value: new THREE.Vector3(...(opt.center || [0, opt.box[1] / 2, 0])) }, uDrift: { value: new THREE.Vector3(...(opt.drift || [0, 0, 0])) },
      uFall: { value: opt.fall ?? 0 }, uSwirl: { value: opt.swirl ?? 1 }, uStretch: { value: opt.stretch ?? 0 },
      uColor: { value: new THREE.Color(opt.color) }, uOpacity: { value: opt.opacity },
    },
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  return {
    object: pts,
    update(t, ctx) {
      mat.uniforms.uTime.value = t + (opt.offset ?? 0);
      if (ctx && ctx.camera) { mat.uniforms.uScale.value = 700 * (ctx.viewH || 540) / 540; mat.uniforms.uMax.value = (opt.maxSize ?? 26) * (ctx.viewH || 540) / 540; }
      if (opt.follow && ctx && ctx.camera) mat.uniforms.uCenter.value.copy(ctx.camera.position).add(new THREE.Vector3(0, 0, 0));
    },
  };
}

FX.dust = (o) => particleField(o, { n: 400, box: [8, 4, 8], size: 2.2, color: 0xffe2b0, opacity: 0.22, drift: [0.02, 0.01, 0], swirl: 0.6 });
FX.snow = (o) => particleField(o, { n: 5000, box: [40, 20, 40], size: 5, color: 0xe8eef8, opacity: 0.8, fall: 1.1, drift: [1.2, 0, 0.4], swirl: 1.5, follow: true, additive: false });
FX.rain = (o) => particleField(o, { n: 7000, box: [30, 16, 30], size: 3.2, color: 0x9fb4d0, opacity: 0.45, fall: 11, drift: [1.0, 0, 0.3], swirl: 0.1, stretch: 1, follow: true });
FX.embers = (o) => particleField(o, { n: 600, box: [10, 8, 10], size: 3.5, color: 0xff9040, opacity: 0.9, fall: -1.2, drift: [0.6, 0, 0.2], swirl: 1.2 });
FX.ash = (o) => particleField(o, { n: 1500, box: [26, 12, 26], size: 3, color: 0x8a8580, opacity: 0.5, fall: 0.35, drift: [0.5, 0, 0.2], swirl: 1.4, follow: true, additive: false });
FX.flies = (o) => particleField(o, { n: 120, box: [4, 2, 4], size: 1.8, color: 0x111111, opacity: 0.9, swirl: 3, additive: false });

// ---------------------------------------------------------------- billboard particle systems
// Each particle i is born at birth_i = t0 + (i / n) * period (+ jitter), cycling if loop.
const puffVert = /* glsl */ `
attribute vec4 seed;
uniform float uTime, uLife, uPeriod, uT0, uRise, uSpread, uSize0, uSize1, uScale, uLoop, uWind;
uniform vec3 uOrigin, uDir;
varying float vAge; varying float vRand; varying float vVis;
void main() {
  float birth = uT0 + seed.w * uPeriod;
  float age = uTime - birth;
  if (uLoop > 0.5) age = mod(age, uPeriod) + 0.0;
  vAge = clamp(age / uLife, 0.0, 1.0);
  vVis = (age >= 0.0 && age <= uLife) ? 1.0 : 0.0;
  vRand = seed.x;
  vec3 p = uOrigin + (seed.xyz - 0.5) * uSpread * (0.3 + vAge);
  p += uDir * uRise * age + vec3(uWind * age * age * 0.5, 0.0, uWind * 0.3 * age);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = mix(uSize0, uSize1, sqrt(vAge)) * uScale / max(-mv.z, 0.5) * vVis;
}`;
const puffFrag = /* glsl */ `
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
  a *= uOpacity * (1.0 - smoothstep(0.55, 1.0, vAge)) * smoothstep(0.0, 0.08, vAge);
  // ink-like banding of the puff interior
  float band = step(0.45, nz + (1.0 - d) * 0.4);
  vec3 col = mix(uCol0, uCol1, vAge) * mix(0.7, 1.1, band);
  if (a < 0.01) discard;
  gl_FragColor = uAdditive > 0.5 ? vec4(col * a, a) : vec4(col, a);
}`;
function puffs(o) {
  const n = o.n ?? 60;
  const r = rng(o.seed ?? 7);
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { seeds[i * 4] = r(); seeds[i * 4 + 1] = r(); seeds[i * 4 + 2] = r(); seeds[i * 4 + 3] = (i + r() * 0.8) / n; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const additive = !!o.additive;
  const mat = new THREE.ShaderMaterial({
    vertexShader: puffVert, fragmentShader: puffFrag, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 }, uLife: { value: o.life ?? 6 }, uPeriod: { value: o.period ?? o.life ?? 6 }, uT0: { value: o.t0 ?? -(o.life ?? 6) }, uLoop: { value: o.loop === false ? 0 : 1 },
      uRise: { value: o.rise ?? 1.5 }, uSpread: { value: o.spread ?? 1.5 }, uSize0: { value: o.size0 ?? 60 }, uSize1: { value: o.size1 ?? 260 }, uScale: { value: 1 },
      uWind: { value: o.wind ?? 0.2 }, uOrigin: { value: new THREE.Vector3(...(o.at || [0, 0, 0])) }, uDir: { value: new THREE.Vector3(...(o.dir || [0, 1, 0])) },
      uCol0: { value: new THREE.Color(o.color0 ?? 0x3a3836) }, uCol1: { value: new THREE.Color(o.color1 ?? 0x8a8884) }, uOpacity: { value: o.opacity ?? 0.8 }, uAdditive: { value: additive ? 1 : 0 },
    },
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = o.renderOrder ?? 2;
  return {
    object: pts, mat,
    update(t, ctx) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uScale.value = (ctx?.viewH || 540) / 540;
      if (o.follow && ctx) { const obj = ctx.props.get(o.follow); if (obj) { const v = new THREE.Vector3(...(o.offset || [0, 0, 0])); obj.object.localToWorld(v); mat.uniforms.uOrigin.value.copy(v); } }
    },
  };
}
// Puff sizes are pixels at 1 m (about 0.6 m across at size 520). When a film widens the spread
// without giving sizes, the puffs grow with it so a wide bank reads as smoke, not specks.
const puffSizes = (o, spread0, size0, size1) => {
  const k = o.size0 == null && o.size1 == null && o.spread ? Math.max(1, o.spread / spread0) : 1;
  return { size0: size0 * k, size1: size1 * k };
};
FX.smoke = (o) => puffs({ n: 70, life: 9, rise: 1.8, spread: 2.5, wind: 0.35, color0: 0x2a2826, color1: 0x7a7672, opacity: 0.75, ...puffSizes(o, 2.5, 90, 520), ...o });
FX.steam = (o) => puffs({ n: 50, life: 4, rise: 2.5, spread: 0.6, wind: 0.6, color0: 0xd0ccc4, color1: 0x9a9894, opacity: 0.5, ...puffSizes(o, 0.6, 40, 260), ...o });
FX.funnel = (o) => puffs({ n: 60, life: 10, rise: 3.5, spread: 3, wind: 1.2, color0: 0x141414, color1: 0x5a5856, opacity: 0.8, ...puffSizes(o, 3, 160, 900), ...o });
// fire: size (1 = a campfire or brazier, 4 = a burning cart, 10+ = a burning building) scales the
// flames, their spread and rise, and the light; explicit size0/size1/spread/power still win
FX.fire = (o) => {
  const k = o.size ?? 1;
  const f = puffs({ n: Math.round(60 * Math.min(3, Math.sqrt(k))), life: 1.3 * Math.min(2, Math.sqrt(k)), rise: 2.2 * Math.sqrt(k), spread: 1.2 * k, size0: 140 * k, size1: 30 * k, wind: 0.2, color0: 0xffd070, color1: 0xa02810, opacity: 1.3, additive: true, ...o });
  o = { ...o, power: o.power ?? 30 * Math.min(k, 8), range: o.range ?? 30 * Math.sqrt(k) };
  const light = new THREE.PointLight(o.lightColor ?? 0xff8a3a, o.power ?? 30, o.range ?? 30, 1.6);
  light.position.set(...(o.at || [0, 0, 0])); light.position.y += 1.2;
  const g = new THREE.Group(); g.add(f.object, light);
  const base = o.power ?? 30;
  // the light starts with the flames (t0) and swells in over half a second
  const on = (t) => (o.t0 == null ? 1 : Math.min(1, Math.max(0, (t - o.t0) / 0.5)));
  return { object: g, update(t, ctx) { f.update(t, ctx); light.intensity = base * on(t) * (0.75 + 0.25 * Math.sin(t * 17.3) * Math.sin(t * 7.1 + 1.3)); } };
};
FX.gas = (o) => puffs({ n: 160, life: 16, rise: 0.12, spread: o.spread ?? 16, size0: 500, size1: 1600, wind: o.wind ?? 0.25, color0: 0xb8b86a, color1: 0x8a9a6a, opacity: 0.35, dir: o.dir || [0, 0.05, 1], ...o });

// Explosion at time t0: flash + fireball + debris + smoke column, with light, exposure pop and shake
FX.explosion = (o, ctx) => {
  const g = new THREE.Group();
  const at = o.at || [0, 0, 0];
  const t0 = o.t ?? 1;
  const s = o.size ?? 1;
  const ball = puffs({ n: 40, life: 0.9, rise: 6 * s, spread: 2.5 * s, size0: 300 * s, size1: 900 * s, color0: 0xffe0a0, color1: 0xc03a10, opacity: 1.6, additive: true, loop: false, period: 0.12, t0, at, wind: 0 });
  // smoke is born a moment after the flash and drawn beneath the fireball, so the first frames
  // read as fire, not as a black ball
  const smoke = puffs({ n: 50, life: 7, rise: 4 * s, spread: 4 * s, size0: 300 * s, size1: 1300 * s, color0: 0x2e2a26, color1: 0x5a5652, opacity: 0.9, loop: false, period: 1.2, t0: t0 + 0.25, at, wind: 0.4, renderOrder: 2 });
  ball.object.renderOrder = 4;
  const dirt = puffs({ n: 50, life: 2.2, rise: 9 * s, spread: 5 * s, size0: 40 * s, size1: 60 * s, color0: 0x2a2018, color1: 0x2a2018, opacity: 1.0, loop: false, period: 0.1, t0, at, wind: 0 });
  dirt.mat.uniforms.uDir.value.set(0, 1, 0);
  g.add(ball.object, smoke.object, dirt.object);
  // very large blasts (mines) should not light a whole town hundreds of metres away
  const light = new THREE.PointLight(0xffa050, 0, 80 * Math.min(s, 3), 1.4);
  light.position.set(at[0], at[1] + 3, at[2]);
  g.add(light);
  if (ctx) { ctx.flashes.push({ t: t0, d: 0.9, a: o.flash ?? 0.6 }); ctx.impulses.push({ t: t0, d: 1.2, a: o.shake ?? 1.2 }); }
  return {
    object: g,
    update(t, c) {
      ball.update(t, c); smoke.update(t, c); dirt.update(t, c);
      const u = t - t0;
      light.intensity = u >= 0 && u < 1.5 ? 400 * Math.min(s, 4) * Math.exp(-u * 4) : 0;
    },
  };
};
// Several explosions at scheduled times
FX.barrage = (o, ctx) => {
  const r = rng(o.seed ?? 3);
  const n = o.n ?? 8;
  const [x0, z0, x1, z1] = o.area || [-40, -80, 40, -30];
  const items = [];
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const t = (o.t0 ?? 0.5) + r() * (o.span ?? 8);
    const e = FX.explosion({ at: [x0 + (x1 - x0) * r(), o.y ?? 0, z0 + (z1 - z0) * r()], t, size: (o.size ?? 1) * (0.6 + r() * 0.8), flash: o.flash ?? 0.25, shake: o.shake ?? 0.4 }, ctx);
    g.add(e.object); items.push(e);
  }
  return { object: g, update(t, c) { for (const e of items) e.update(t, c); } };
};

// Distant gunfire flickering on the horizon (lights up clouds)
FX.gunline = (o, ctx) => {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 5);
  const n = o.n ?? 14;
  const flashes = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(12), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set((r() - 0.5) * (o.span ?? 400), o.y ?? 2, -(o.dist ?? 300) - r() * 60);
    m.layers.set(1);
    g.add(m);
    flashes.push({ m, period: 0.6 + r() * 2.2, ph: r() * 5 });
  }
  // the guns are kilometres away: their light on the foreground is a faint flicker, and it must not
  // set the exposure (it used to outshine the moon and turn khaki skin-pink)
  const light = new THREE.DirectionalLight(0xffc49a, 0);
  light.userData.noMeter = true;
  light.position.set(0, 20, -(o.dist ?? 300));
  g.add(light);
  return {
    object: g,
    update(t) {
      let tot = 0;
      for (const f of flashes) { const u = ((t + f.ph) % f.period) / f.period; const k = u < 0.08 ? 1 - u / 0.08 : 0; f.m.visible = k > 0.05; f.m.scale.setScalar(1 + k * 2); tot += k; }
      light.intensity = Math.min(o.maxLight ?? 0.22, tot * (o.glow ?? 0.8) * 0.12);
    },
  };
};

// Star shell / flare: rises, hangs under a parachute, drifts down lighting the ground
FX.flare = (o) => {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(o.color ?? 0xf0f4ff).multiplyScalar(30) }));
  core.layers.set(1);
  const light = new THREE.PointLight(o.color ?? 0xdde6ff, 0, o.range ?? 120, 1.3);
  if (o.shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.002; light.shadow.camera.far = 200; }
  g.add(core, light);
  const at = o.at || [0, 0, -40];
  const t0 = o.t ?? 0.5, rise = o.rise ?? 1.2, hang = o.hang ?? 12, top = o.height ?? 60;
  return {
    object: g,
    update(t) {
      const u = t - t0;
      if (u < 0) { g.visible = false; return; }
      g.visible = true;
      const y = u < rise ? at[1] + top * Math.sin((u / rise) * Math.PI / 2) : at[1] + top - (u - rise) * (top * 0.8) / hang;
      g.position.set(at[0] + Math.sin(u * 0.3) * 2, Math.max(at[1] + 2, y), at[2]);
      const k = u < rise ? 0.3 : u < rise + hang ? 1 : Math.max(0, 1 - (u - rise - hang) * 2);
      light.intensity = (o.power ?? 450) * k * (0.9 + 0.1 * Math.sin(u * 23));
      core.scale.setScalar(0.6 + k);
    },
  };
};

// Searchlight: volumetric cone sweeping the sky (or sea)
FX.searchlight = (o) => {
  const len = o.length ?? 400;
  const geo = new THREE.CylinderGeometry(o.r1 ?? 22, o.r0 ?? 0.8, len, 24, 1, true);
  geo.translate(0, len / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(o.color ?? 0xc8d8ff) }, uStrength: { value: o.strength ?? 0.5 }, uLen: { value: len }, uTime: { value: 0 } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uLen, uTime; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float along = 1.0 - vY / uLen; float edge = pow(abs(dot(vN, vV)), 1.8); float a = uStrength * along * along * edge * (0.85 + 0.15 * sin(vY * 0.08 - uTime * 2.0)); gl_FragColor = vec4(uColor * a, a); }`,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.layers.set(1);
  const pivot = new THREE.Group();
  pivot.position.set(...(o.at || [0, 0, 0]));
  pivot.add(beam);
  const src = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(20) }));
  src.layers.set(1);
  pivot.add(src);
  const sweep = o.sweep || [[-30, 50], [30, 60]]; // [yaw, pitch] from → to (degrees from vertical)
  const period = o.period ?? 10;
  return {
    object: pivot,
    update(t) {
      mat.uniforms.uTime.value = t;
      const u = 0.5 - 0.5 * Math.cos(((t + (o.phase ?? 0)) / period) * Math.PI * 2);
      const yaw = lerp(sweep[0][0], sweep[1][0], u) * DEG, tilt = lerp(sweep[0][1], sweep[1][1], u) * DEG;
      pivot.rotation.set(0, yaw, 0);
      beam.rotation.set(tilt, 0, 0, "YXZ");
    },
  };
};

// Low fog banks: stacked translucent noise planes
FX.fog = (o) => {
  const g = new THREE.Group();
  const layers = o.layers ?? 5;
  const mats = [];
  for (let i = 0; i < layers; i++) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(o.color ?? 0x9aa0a6) }, uOpacity: { value: (o.opacity ?? 0.35) / (1 + i * 0.3) }, uSeed: { value: i * 13.1 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0); }`,
      fragmentShader: `uniform float uTime, uOpacity, uSeed; uniform vec3 uColor; varying vec2 vUv; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
        void main(){ vec2 p = vW.xz * 0.035 + vec2(uTime * 0.02, uSeed); float f = fbm(p) * fbm(p * 1.7 + 3.0) * 2.2;
          float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
          float a = smoothstep(0.25, 0.9, f) * uOpacity * edge; gl_FragColor = vec4(uColor, a); }`,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(o.size ?? 300, o.size ?? 300), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(0, (o.y ?? 0.5) + i * (o.gap ?? 0.8), 0);
    plane.layers.set(1);
    plane.renderOrder = 3;
    g.add(plane);
    mats.push(mat);
  }
  return { object: g, update(t) { for (const m of mats) m.uniforms.uTime.value = t; } };
};

// Water column from a shell or mine at sea
FX.splash = (o, ctx) => puffs({ n: 60, life: 3.5, rise: 14 * (o.size ?? 1), spread: 3 * (o.size ?? 1), size0: 300, size1: 700, color0: 0xe8eef0, color1: 0x9aa4aa, opacity: 0.9, loop: false, period: 0.25, t0: o.t ?? 1, at: o.at || [0, 0, 0], wind: 0.1, ...o });

// Lightning / sky flash
FX.lightning = (o, ctx) => {
  if (ctx) for (const t of o.times || [2]) ctx.flashes.push({ t, d: 0.35, a: o.strength ?? 1.2 });
  return { object: null };
};
