// Night and weather dressing for towns: rain streaks that follow the camera, wet-street
// reflections of lamps and lit windows (view-dependent streaks in a shader), warm light pools
// under gas lamps and soft halos around them in fog. All pure functions of time.
import * as THREE from "../vendor/three.module.min.js";
import { rng, clamp } from "./util.js";

// ---------------------------------------------------------------- rain
// Thin falling streaks in a box that stays centred on the camera (uses the shader's cameraPosition).
export function rainStreaks(o = {}) {
  const n = o.n ?? 16000;
  const r = rng(o.seed ?? 17);
  const seeds = new Float32Array(n * 2 * 4), ends = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const s = [r(), r(), r(), r()];
    for (let k = 0; k < 2; k++) { seeds.set(s, (i * 2 + k) * 4); ends[i * 2 + k] = k; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  geo.setAttribute("endp", new THREE.BufferAttribute(ends, 1));
  const box = o.box || [36, 18, 36];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uSpeed: { value: o.speed ?? 9 }, uLen: { value: o.len ?? 0.55 }, uBox: { value: new THREE.Vector3(...box) }, uWind: { value: new THREE.Vector3(...(o.wind || [1.2, 0, 0.5])) }, uColor: { value: new THREE.Color(o.color ?? 0xa8b8cc) }, uOpacity: { value: o.opacity ?? 0.55 }, uGround: { value: o.ground ?? 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; attribute float endp;
      uniform float uTime, uSpeed, uLen, uGround; uniform vec3 uBox, uWind;
      varying float vA;
      void main() {
        vec3 vel = vec3(uWind.x, -uSpeed * (0.85 + 0.3 * seed.w), uWind.z);
        vec3 p = seed.xyz * uBox + vel * uTime;
        vec3 c = cameraPosition;
        p = mod(p - c + uBox * 0.5, uBox) - uBox * 0.5 + c;
        p -= normalize(vel) * uLen * endp;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        vA = smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(uBox.z * 0.25, uBox.z * 0.5, d)) * step(uGround, p.y) * (1.0 - endp * 0.8);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main() { gl_FragColor = vec4(uColor * vA * uOpacity, 1.0); }`,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.layers.set(1);
  lines.renderOrder = 6;
  return { object: lines, update(t) { mat.uniforms.uTime.value = t; } };
}

// ---------------------------------------------------------------- snow
// Small drifting flakes (sized in metres) in a box centred on the camera.
export function snowFlakes(o = {}) {
  const n = o.n ?? 14000;
  const r = rng(o.seed ?? 23);
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) seeds[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  const box = o.box || [40, 20, 40];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uBox: { value: new THREE.Vector3(...box) }, uFall: { value: o.fall ?? 0.9 }, uWind: { value: new THREE.Vector3(...(o.wind || [0.8, 0, 0.3])) }, uSize: { value: o.size ?? 0.07 }, uScale: { value: 500 }, uColor: { value: new THREE.Color(o.color ?? 0xe8eef6) }, uOpacity: { value: o.opacity ?? 0.85 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime, uFall, uSize, uScale; uniform vec3 uBox, uWind; varying float vA;
      void main() {
        vec3 p = seed.xyz * uBox + vec3(uWind.x, -uFall * (0.7 + 0.6 * seed.w), uWind.z) * uTime;
        p.x += sin(uTime * (0.6 + seed.w) + seed.y * 40.0) * 0.35; p.z += cos(uTime * (0.5 + seed.w) + seed.x * 40.0) * 0.35;
        vec3 c = cameraPosition;
        p = mod(p - c + uBox * 0.5, uBox) - uBox * 0.5 + c;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        gl_PointSize = clamp(uSize * (0.6 + 0.8 * seed.w) * uScale / max(d, 0.3), 1.0, 7.0);
        vA = smoothstep(0.4, 1.5, d) * (1.0 - smoothstep(uBox.z * 0.3, uBox.z * 0.5, d)) * step(0.0, p.y);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.4, r) * vA * uOpacity; if (a < 0.02) discard; gl_FragColor = vec4(uColor, a); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.layers.set(1); pts.renderOrder = 6;
  return { object: pts, update(t, ctx) { mat.uniforms.uTime.value = t; const cam = ctx?.camera; const vh = ctx?.viewH || 540; mat.uniforms.uScale.value = cam ? vh / (2 * Math.tan((cam.fov * Math.PI) / 360)) : vh; } };
}

// ---------------------------------------------------------------- wet ground
// A transparent overlay just above a ground rectangle that adds the reflections of up to 48 lights:
// long vertical streaks broken up by puddles, plus a faint sky sheen at grazing angles.
const MAXL = 48;
export function wetOverlay(o = {}) {
  const [x0, z0, x1, z1] = o.rect || [-70, -8, 70, 8];
  const lights = (o.lights || []).slice(0, MAXL);
  const pos = new Float32Array(MAXL * 3), colr = new Float32Array(MAXL * 3);
  lights.forEach((L, i) => { pos.set([L[0], L[1], L[2]], i * 3); const c = new THREE.Color(L[3] ?? 0xffb060); colr.set([c.r * (L[4] ?? 1), c.g * (L[4] ?? 1), c.b * (L[4] ?? 1)], i * 3); });
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, o.y ?? 0.012, (z0 + z1) / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: {
      uL: { value: pos }, uC: { value: colr }, uN: { value: lights.length }, uAmt: { value: o.amount ?? 1.0 }, uTime: { value: 0 },
      uSky: { value: new THREE.Color(o.sky ?? 0x404858) }, uSheen: { value: o.sheen ?? 0.25 }, uPuddle: { value: o.puddles ?? 0.55 },
      uGroundY: { value: o.y ?? 0.0 }, uFogC: { value: new THREE.Color(o.fogColor ?? 0x0c1018) }, uFogD: { value: o.fogDensity ?? 0.01 },
      uWater: { value: o.water ? 1 : 0 },
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      #define MAXL ${MAXL}
      uniform vec3 uL[MAXL]; uniform vec3 uC[MAXL]; uniform int uN; uniform float uAmt, uTime, uSheen, uPuddle, uGroundY, uFogD, uWater;
      uniform vec3 uSky, uFogC; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return n(p) * 0.55 + n(p * 2.3 + 7.1) * 0.3 + n(p * 5.1 + 3.3) * 0.15; }
      void main() {
        vec3 V = vW - cameraPosition;
        float dist = length(V);
        V /= dist;
        float azV = atan(V.x, V.z), elV = asin(clamp(V.y, -1.0, 1.0));
        // puddles: sharp mirror patches; elsewhere a rough wet film
        float pm = fbm(vW.xz * 0.28);
        float pud = smoothstep(0.62 - uPuddle * 0.25, 0.7 - uPuddle * 0.25, pm);
        float ripple = n(vW.xz * 9.0 + vec2(uTime * 3.0, 0.0)) * 0.5 + n(vW.xz * 17.0 - vec2(0.0, uTime * 4.0)) * 0.5;
        if (uWater > 0.5) { pud = 1.0; ripple = smoothstep(0.35, 0.65, n(vec2(vW.x * 0.12, vW.z * 1.6 - uTime * 0.8))) * 1.3; }
        vec3 acc = vec3(0.0);
        for (int i = 0; i < MAXL; i++) {
          if (i >= uN) break;
          vec3 L = uL[i];
          vec3 Lm = vec3(L.x, 2.0 * uGroundY - L.y, L.z);
          vec3 D = Lm - cameraPosition;
          float dl = length(D);
          D /= dl;
          float da = azV - atan(D.x, D.z);
          da = mod(da + 3.14159265, 6.2831853) - 3.14159265;
          float de = elV - asin(clamp(D.y, -1.0, 1.0));
          float sh = 0.45 / max(length(D.xz * dl), 1.0);
          float sv = (uWater > 0.5 ? 0.06 : mix(0.05, 0.012, pud)) + sh * 0.8;
          float s = exp(-da * da / (sh * sh * mix(1.8, 0.7, pud)) - de * de / (sv * sv));
          // streaks only run from the base of the light toward the camera
          s *= smoothstep(0.02, -0.004, de + 0.002 * (1.0 - pud));
          acc += uC[i] * s * mix(0.35, 1.0, pud) * (0.75 + 0.5 * ripple);
        }
        float graze = pow(1.0 - abs(V.y), 5.0);
        vec3 col = acc * uAmt + uSky * graze * uSheen * mix(0.4, 1.0, pud);
        float fog = 1.0 - exp(-uFogD * uFogD * dist * dist);
        col *= 1.0 - fog;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(1);
  m.renderOrder = 4;
  m.frustumCulled = false;
  return { object: m, update(t) { mat.uniforms.uTime.value = t; } };
}

// ---------------------------------------------------------------- light pools and halos
// Soft warm discs on the ground under lamps (additive), for lamps that carry no real light.
export function lightPools(lamps, o = {}) {
  const rad = o.radius ?? 5.5, y = o.y ?? 0.02;
  const pos = [], uv = [], idx = [];
  lamps.forEach((L, i) => {
    const gy = L[3] ?? y;
    const k = pos.length / 3;
    pos.push(L[0] - rad, gy, L[2] - rad, L[0] + rad, gy, L[2] - rad, L[0] + rad, gy, L[2] + rad, L[0] - rad, gy, L[2] + rad);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uC: { value: new THREE.Color(o.color ?? 0xffa850).multiplyScalar(o.amount ?? 0.35) } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vUv; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.2);
        // posterise into two soft bands like an inked pool of light
        float b = smoothstep(0.18, 0.22, a) * 0.55 + smoothstep(0.45, 0.5, a) * 0.45;
        gl_FragColor = vec4(uC * mix(a, b, 0.6) * (0.9 + 0.2 * h(floor(vW.xz * 8.0))), 1.0); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(1); m.renderOrder = 3; m.frustumCulled = false;
  return m;
}
// Camera-facing soft halos around lamp flames (sized in metres), for fog and rain.
export function lampHalos(lamps, o = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(lamps.flatMap((L) => [L[0], L[1], L[2]]), 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uC: { value: new THREE.Color(o.color ?? 0xffb468).multiplyScalar(o.amount ?? 0.6) }, uSize: { value: o.size ?? 2.2 }, uScale: { value: 600 } },
    vertexShader: `uniform float uSize, uScale; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; gl_PointSize = uSize * uScale / max(-mv.z, 0.5); }`,
    fragmentShader: `uniform vec3 uC; varying float vD; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.5); gl_FragColor = vec4(uC * a * smoothstep(1.0, 4.0, vD), 1.0); }`,
  });
  const p = new THREE.Points(geo, mat);
  p.layers.set(1); p.renderOrder = 7; p.frustumCulled = false;
  return { object: p, update(t, ctx) { mat.uniforms.uScale.value = (ctx?.viewH || 540) * 1.1; } };
}

// ---------------------------------------------------------------- shared town atmosphere
// Adds lamp lights, pools, halos, rain and wet reflections to an urban set.
// U: { lamps:[[x,y,z]], glows:[[x,y,z]], lights:[[x,y,z]] } from streetBlock / square builders.
// o: { rect:[x0,z0,x1,z1] wet area, focusX, focusZ, groundY, maxLights }
export function townAtmosphere(group, s, rig, U, o = {}) {
  const time = s.time || "day", weather = s.weather || "clear";
  const night = time === "night", dusk = time === "dusk" || time === "dawn";
  const lit = s.lampsLit ?? (night || (time === "dusk"));
  const rain = weather === "rain" || weather === "storm";
  const fog = weather === "fog";
  const updates = [];
  const fx = [];
  const fx0 = o.focusX ?? 0, fz0 = o.focusZ ?? 0;
  const lamps = (U.lamps || []).slice();
  if (lit && lamps.length) {
    const near = lamps.slice().sort((a, b) => Math.hypot(a[0] - fx0, a[2] - fz0) - Math.hypot(b[0] - fx0, b[2] - fz0));
    const nL = s.lampLights ?? o.maxLights ?? (night ? 10 : 6);
    near.slice(0, nL).forEach((L) => { const l = new THREE.PointLight(0xffb060, (s.lampPower ?? 7) * (night ? 1 : 0.6), s.lampRange ?? 22, 1.5); l.position.set(L[0], L[1] - 0.15, L[2]); group.add(l); });
    group.add(lightPools(near.slice(nL).map((L) => [L[0], L[1], L[2], (o.groundY ?? 0) + 0.03 + (Math.abs(L[2]) > (o.kerbZ ?? 7) ? (o.curb ?? 0.15) : 0)]), { radius: 5, amount: night ? 0.3 : 0.15 }));
    if (night || fog || rain) { const h = lampHalos(lamps, { size: fog ? 3.4 : 2.0, amount: fog ? 0.5 : 0.35 }); group.add(h.object); updates.push(h.update); }
  }
  if (weather === "snow") {
    rig.fx = rig.fx.filter((f) => f.type !== "snow");
    const sf = snowFlakes({ opacity: night ? 0.7 : 0.85 });
    group.add(sf.object); updates.push(sf.update);
  }
  if (rain) {
    rig.fx = rig.fx.filter((f) => f.type !== "rain");
    const rs = rainStreaks({ opacity: night ? 0.5 : 0.35, color: night ? 0x9aaac0 : 0xb8c4d0, ground: o.groundY ?? 0 });
    group.add(rs.object); updates.push(rs.update);
  }
  const wet = s.wet ?? (rain ? 1 : 0);
  if (wet > 0 && o.rect) {
    const Ls = [];
    if (lit) for (const L of lamps) Ls.push([L[0], L[1], L[2], 0xffb060, 1.4]);
    const glows = (U.glows || []).slice().sort((a, b) => Math.abs(a[0] - fx0) - Math.abs(b[0] - fx0)).slice(0, Math.max(0, 48 - Ls.length));
    if (night || dusk) for (const g of glows) Ls.push([g[0], g[1], g[2], 0xffa850, 0.35]);
    const wo = wetOverlay({ rect: o.rect, lights: Ls, y: (o.groundY ?? 0) + 0.012, amount: wet * (night ? 1.0 : 0.6), sky: night ? 0x2a3242 : dusk ? 0x6a5a58 : 0x8a9098, sheen: night ? 0.25 : 0.4, fogDensity: rig.fogDensity, puddles: 0.6 });
    group.add(wo.object); updates.push(wo.update);
  }
  return { fx, update(t, ctx) { for (const u of updates) u(t, ctx); } };
}
// Default fog density for open town sets (squares, panoramas) so landmarks 100-200 m away stay legible.
export function townFog(s, scale = 1) {
  if (s.fogDensity != null) return;
  const w = s.weather || "clear", t = s.time || "day";
  const base = w === "fog" ? 0.022 : w === "snow" ? 0.0065 : ["overcast", "rain", "storm"].includes(w) ? 0.0055 : t === "night" ? 0.006 : 0.0042;
  s.fogDensity = base * scale;
}
// Grade adjustments for towns: warm, not magenta, at dusk and dawn.
export function townGrade(s) {
  const t = s.time || "day";
  if (t === "dusk") return { shadowTint: [0.6, 0.62, 0.76], highTint: [1.08, 0.94, 0.8], sat: 0.5 };
  if (t === "dawn") return { shadowTint: [0.62, 0.66, 0.8], highTint: [1.04, 0.96, 0.88], sat: 0.46 };
  return {};
}
// Default fill (shadow level relative to the key) for towns: deep inked shadows by day.
export function townFill(s) {
  if (s.fill != null) return;
  const w = s.weather || "clear", t = s.time || "day";
  s.fill = t === "night" ? 0.1 : t === "dusk" || t === "dawn" ? 0.13 : ["overcast", "rain", "snow", "fog", "storm"].includes(w) ? 0.2 : 0.11;
}

// Restrained skies for towns: amber dusks instead of magenta, a faint city glow on the night horizon
// so roofs and towers read as silhouettes. Adjusts the sky dome created by lightRig.
export function townSky(rig, s, o = {}) {
  const u = rig.sky?.material?.uniforms;
  const t = s.time || "day", w = s.weather || "clear";
  // softer, less saturated low sun; London fog is yellow-grey
  if ((t === "dusk" || t === "dawn") && rig.sun) rig.sun.color.set(t === "dusk" ? 0xffb888 : 0xffcfb0);
  if (w === "fog" && (o.fogTint || ["london", "whitehall", "downing"].includes(s.style))) { const c = new THREE.Color(o.fogTint ?? 0x8e8870); rig.fog.color.copy(c); rig.fogColor = c.toArray(); }
  if (!u) return;
  const overcast = ["overcast", "rain", "snow", "fog", "storm"].includes(w);
  if (t === "dusk" && !overcast) { u.uTop.value.set(0x161c2a); u.uMid.value.set(o.glow ?? 0x8a6448); u.uBot.value.set(0x241c18); u.uCloudCol.value.set(0x30282a); u.uSunCol.value.set(0xffb070); }
  if (t === "dawn" && !overcast) { u.uTop.value.set(0x1c2636); u.uMid.value.set(0x8a7a70); u.uBot.value.set(0x2a2624); u.uCloudCol.value.set(0x4a464c); }
  if (t === "night") { u.uTop.value.set(0x03050a); u.uMid.value.set(o.nightGlow ?? 0x1c2434); u.uBot.value.set(0x07090c); u.uCloudCol.value.set(overcast ? 0x1a1e26 : 0x121824); if (overcast) u.uCloud.value = 0.9; }
  if (t === "dusk" && overcast) { u.uMid.value.set(0x5a5048); u.uTop.value.set(0x1a1e26); }
}
