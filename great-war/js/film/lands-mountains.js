// Snow and mountains: the Allahuekber range above Sarıkamış (a mountainside track, a high pass),
// the limestone walls of the upper Isonzo, a Carpathian pass in spruce forest, the rocky summit of
// Kocatepe above the Anatolian plain. The focus (0, 0) sits at y ~ 0 on the track / summit / valley road.
import * as THREE from "../vendor/three.module.min.js";
import { box, cached } from "./figures.js";
import { M, mesh } from "./props.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";
import { ridged, smin, smax, col, mix3, mul3, polyDist, mergeGeos } from "./lands-kit.js";

const bump = (u) => Math.exp(-u * u);
// A shelf cut across a slope: the ground within w/2 of the line z = line(x) is levelled to the
// height of the line (with a gentle along-track grade); uphill a cut bank, downhill a spill slope.
function shelf(raw, line, w = 3.6) {
  return (x, z) => {
    const y = raw(x, z);
    const tz = line(x);
    const d = Math.abs(z - tz);
    if (d > w / 2 + 6) return y;
    const yt = raw(x, tz) * 0.5 + raw(x - 6, line(x - 6)) * 0.25 + raw(x + 6, line(x + 6)) * 0.25;
    return lerp(y, yt, 1 - smoothstep(w / 2, w / 2 + (y > yt ? 1.2 : 5), d));
  };
}

// ---------------------------------------------------------------- Allahuekber: a mountainside and its track
// Uphill toward -Z; the track follows a contour of the mountainside (a gentle grade) along X through the
// focus. place "pass": the track runs along X over a saddle between two summits (ridge along Z).
export function caucasus(o = {}) {
  const slope = o.slope ?? 0.45, pass = o.place === "pass";
  const base = (x, z) => {
    const r = Math.hypot(x, z);
    let y = pass ? -0.00032 * x * x + 0.0009 * z * z * (1 - smoothstep(200, 700, Math.abs(z)) * 0.6) : -z * slope * (1 - 0.35 * smoothstep(300, 900, -z));
    y += ridged(x * 0.0016 + 3, z * 0.0016, 4) * 260 * smoothstep(150, 1200, r);
    y += fbm2(x * 0.0045, z * 0.0045) * (14 + 41 * smoothstep(90, 450, r)) * (pass ? 0.4 : 1);
    return y;
  };
  const detail = (x, z) => fbm2(x * 0.02, z * 0.02) * 6 + ridged(x * 0.05, z * 0.05, 2) * 1.2;
  const raw = (x, z) => base(x, z) + detail(x, z);
  // the track: a contour of the smooth mountainside with a slight grade (or straight over the pass)
  let line = null;
  if (o.track !== false) {
    if (pass) line = (x) => 4 * Math.sin(x * 0.01);
    else {
      const x0 = -700, dx = 2, n = 701, tab = new Float32Array(n);
      const y0 = base(0, 0);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * dx, target = y0 + 0.03 * x + 1.5 * Math.sin(x * 0.02);
        let z = i ? tab[i - 1] : 0;
        for (let k = 0; k < 12; k++) z += (base(x, z) - target) / slope;
        tab[i] = clamp(z, -300, 300);
      }
      // smooth the contour so the track swings in easy curves
      const sm = Float32Array.from(tab, (v, i) => { let a = 0, c = 0; for (let k = -6; k <= 6; k++) { const j = clamp(i + k, 0, n - 1); a += tab[j]; c++; } return a / c; });
      line = (x) => { const f = clamp((x - x0) / dx, 0, n - 1.001), i = Math.floor(f); return lerp(sm[i], sm[i + 1], f - i); };
    }
  }
  const hf0 = line ? shelf(raw, line, o.trackWidth ?? 3.6) : raw;
  const c = hf0(0, line ? line(0) : 0);
  const hf = (x, z) => hf0(x, z) - c;
  return { hf, line, kind: "snow", extent: [-3200, -3200, 3200, 3200], detail: [-300, -300, 300, 260], step: 2.6 };
}
// ---------------------------------------------------------------- the upper Isonzo: valley floor, river, limestone walls
export function isonzo(o = {}) {
  const valley = (x) => 70 * Math.sin(x * 0.0017 + 0.4) + 30 * Math.sin(x * 0.005);
  const W = -2.2;
  const hf = (x, z) => {
    const vz = valley(x);
    const d = Math.abs(z - vz);
    const floor = 180;
    const t = Math.max(0, d - floor / 2);
    // walls: near-vertical limestone faces with ledges and bands, then high ridges; scree fans at the foot
    let y = 560 * Math.pow(smoothstep(25, 230, t), 0.9) + 380 * smoothstep(250, 1400, t);
    const q = y / 46, f = q - Math.floor(q);
    y += (smoothstep(0.5, 0.8, f) - f) * 46 * 0.55 * smoothstep(20, 90, t);
    y += ridged(x * 0.004, z * 0.004, 4) * 160 * smoothstep(80, 600, t) + fbm2(x * 0.02, z * 0.02) * 6 * smoothstep(5, 60, t);
    y += 18 * smoothstep(0, 60, t) * (1 - smoothstep(60, 160, t)) * (0.5 + 0.5 * noise2(x * 0.02, 1.1)); // scree fans
    // the river in a shallow gravel bed
    const rz = vz + 40 * Math.sin(x * 0.006 + 1);
    const rd = Math.abs(z - rz);
    y = lerp(y, W - 1.2, (1 - smoothstep(10, 22, rd)) * (1 - smoothstep(0, 1, t)));
    y += fbm2(x * 0.05, z * 0.05) * 0.4 * (1 - smoothstep(0, 40, t));
    return y;
  };
  const c = hf(0, 0);
  return { hf: (x, z) => hf(x, z) - c, W: W - c, valley, riverZ: (x) => valley(x) + 40 * Math.sin(x * 0.006 + 1), kind: "alps", extent: [-3200, -3200, 3200, 3200], detail: [-320, -380, 320, 320], step: 3 };
}
// ---------------------------------------------------------------- Carpathian pass: forested mountains, a road over the saddle
export function carpathians(o = {}) {
  const road = (x) => 25 * Math.sin(x * 0.006) + 8 * Math.sin(x * 0.02);
  const raw = (x, z) => {
    let y = 0.00018 * z * z - 0.00012 * x * x * 0.5;   // saddle: road along X climbs over it
    y += (ridged(x * 0.0022, z * 0.0022 + 4, 4) * 220 + fbm2(x * 0.004, z * 0.004) * 60) * smoothstep(60, 700, Math.abs(z - road(x)) + Math.abs(x) * 0.3);
    y += fbm2(x * 0.02, z * 0.02) * 3;
    return y;
  };
  const hf0 = shelf(raw, road, 6);
  const c = hf0(0, road(0));
  return { hf: (x, z) => hf0(x, z) - c, line: road, kind: "carpathian", extent: [-3000, -3000, 3000, 3000], detail: [-320, -300, 320, 260], step: 3 };
}
// ---------------------------------------------------------------- Kocatepe: a rocky summit above the plain
export function kocatepe(o = {}) {
  const raw = (x, z) => {
    const r = Math.hypot(x * 0.9, z);
    // the summit cone and its crags; the long fall to the plain toward -Z (the Greek lines)
    let y = 150 * Math.exp(-Math.pow(r / 190, 1.1)) - 150;
    y += ridged(x * 0.03, z * 0.03, 3) * 6 * Math.exp(-r / 160) + Math.max(0, ridged(x * 0.012, z * 0.012, 3) - 0.55) * 30 * Math.exp(-r / 260);
    y += (ridged(x * 0.09, z * 0.09, 2) * 1.6 + fbm2(x * 0.3, z * 0.3) * 0.35) * smoothstep(4, 14, r) * Math.exp(-r / 120);
    y += fbm2(x * 0.004, z * 0.004) * 25 * smoothstep(300, 1500, r);
    // far hills across the plain
    y += 120 * smoothstep(-2600, -4200, z) * (0.6 + 0.4 * ridged(x * 0.001, 3.3, 3));
    y += fbm2(x * 0.06, z * 0.06) * 0.6;
    return y;
  };
  const c = raw(0, 0);
  return { hf: (x, z) => { const y = raw(x, z) - c; const d = Math.hypot(x, z); return lerp(y, 0.2 * fbm2(x * 0.3, z * 0.3), 1 - smoothstep(2.5, 6, d)); }, kind: "summit", extent: [-4200, -4600, 4200, 3200], detail: [-300, -420, 300, 240], step: 2.6 };
}

// ---------------------------------------------------------------- paints
const S = {
  snow: col(0xdde3ea), snowB: col(0xb8c2d0), rock: col(0x4c4e54), rock2: col(0x6a6a6e), track: col(0xa8aeb8),
  lime: col(0xb0aea4), lime2: col(0x8e8c84), scree: col(0x9a968c), meadow: col(0x5e6444), forest: col(0x3e4634),
  grass: col(0x857852), grass2: col(0x6a5f44), soil: col(0x5a4e3c), crag: col(0x6e6a62), road: col(0x7a7064),
};
export function mountainPaint(T, o = {}) {
  const snowy = o.snow !== false && T.kind !== "summit";
  const snowline = o.snowline ?? (T.kind === "alps" ? 520 : T.kind === "carpathian" ? 260 : -1e9);
  return (x, y, z, nx, ny, nz) => {
    const steep = 1 - ny;
    const n1 = fbm2(x * 0.03, z * 0.03), n2 = fbm2(x * 0.1 + 5, z * 0.1);
    if (T.kind === "summit" || !snowy && T.kind !== "alps") {
      let c = mix3(S.grass, S.grass2, clamp(0.5 + n1));
      c = mix3(c, S.soil, smoothstep(0.1, 0.4, n2) * 0.4);
      return mix3(c, mix3(S.crag, S.rock2, clamp(0.5 + n2)), smoothstep(0.3, 0.5, steep + n1 * 0.15));
    }
    if (T.kind === "alps") {
      const rockC = mix3(S.lime, S.lime2, clamp(0.5 + n2 + fbm2(x * 0.01, y * 0.08) * 0.8));
      let c = mix3(S.meadow, S.forest, clamp(0.5 + n1));
      c = mix3(c, S.scree, smoothstep(0.25, 0.4, steep) * 0.8);
      c = mix3(c, rockC, smoothstep(0.42, 0.6, steep + n1 * 0.1));
      if (snowy && y > snowline) c = mix3(c, S.snow, smoothstep(snowline, snowline + 80, y + n1 * 60) * (1 - smoothstep(0.55, 0.75, steep)));
      return c;
    }
    // snow country: wind-scoured rock on steep ribs and crests, blue-shadowed drifts
    let c = mix3(S.snowB, S.snow, clamp(0.55 + n2 * 0.8));
    const rock = smoothstep(0.5, 0.72, steep + n1 * 0.16) + smoothstep(0.35, 0.6, ridged(x * 0.02, z * 0.02, 2) - 0.25) * 0.4 * smoothstep(0.2, 0.4, steep);
    c = mix3(c, mix3(S.rock, S.rock2, clamp(0.5 + n2)), clamp(rock));
    if (T.line && Math.abs(z - T.line(x)) < 1.6) c = mix3(c, S.track, 0.6);
    if (T.kind === "carpathian" && y < snowline) c = mix3(mix3(S.forest, S.meadow, clamp(0.5 + n2)), c, o.snow === true ? 1 : 0.15);
    if (T.kind === "carpathian" && T.line && Math.abs(z - T.line(x)) < 3.2) c = mix3(c, S.road, 0.85);
    return c;
  };
}

// ---------------------------------------------------------------- dressing
// Frontier barrier (striped boom on posts) for mountain passes
export function barrier(o = {}) {
  const g = new THREE.Group();
  const wood = M("mtn-post", { color: 0x4a3a2c, roughness: 0.9 });
  const white = M("mtn-white", { color: 0xb8b2a4, roughness: 0.8 }), dark = M("mtn-stripe", { color: o.stripe ?? 0x2a2a2a, roughness: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(0.3, 1.4, 0.3), wood, [-4, 0.7, 0]));
  g.add(mesh(new THREE.BoxGeometry(0.3, 1.1, 0.3), wood, [4, 0.55, 0]));
  const boom = new THREE.Group();
  for (let i = 0; i < 8; i++) boom.add(mesh(new THREE.BoxGeometry(1.0, 0.14, 0.14), i % 2 ? dark : white, [i * 1.0 + 0.5, 0, 0]));
  boom.position.set(-4, 1.3, 0);
  boom.rotation.z = (o.open ? 70 : 0) * DEG;
  g.add(boom);
  // a sentry box
  g.add(mesh(new THREE.BoxGeometry(1.4, 2.4, 1.4), M("mtn-hut", { color: 0x5a4a3a, roughness: 0.9, pattern: "planks", patScale: 4 }), [-6, 1.2, -1.5]));
  g.add(mesh(new THREE.ConeGeometry(1.2, 0.8, 4), dark, [-6, 2.8, -1.5], [0, 45, 0]));
  return g;
}
