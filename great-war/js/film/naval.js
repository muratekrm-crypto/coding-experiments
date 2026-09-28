// The war at sea: open sea and straits, anchorages, a ship's deck, warships, liners and boats.
// Ship geometry lives in naval-ships.js / naval-parts.js / naval-geo.js, effects in naval-fx.js,
// the water surface in water.js.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, cached } from "./figures.js";
import { SETS } from "./sets.js";
import { PROPS, M, mesh, place } from "./props.js";
import { terrain } from "./terrain.js";
import { sea, WAKE_AGES, WAKE_K } from "./water.js";
import { lightRig, finish } from "./rig.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, fbm2 } from "./util.js";
import { SHIPS as SHIP_SPECS, ALIASES, buildShip, kindOf, setFlagTime, flagMesh, shipMaterials, PAL } from "./naval-ships.js";
import { Parts, TRS, hullForm, mergeGeos } from "./naval-geo.js";
import { boatGeo } from "./naval-parts.js";
import { Billboards, emitSmoke, emitBurst, beamMesh, rainStrokes } from "./naval-fx.js";

export const SHIPS = SHIP_SPECS;
export { buildShip };
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion();

// ---------------------------------------------------------------- sea palettes by time / weather
function seaLook(s, rig) {
  const time = s.time || "day", weather = s.weather || "clear";
  const night = time === "night", dusk = time === "dusk", dawn = time === "dawn";
  const storm = weather === "storm", fog = weather === "fog", over = ["overcast", "rain", "snow", "fog", "storm"].includes(weather);
  const fc = new THREE.Color(...rig.fogColor);
  const L = {
    deep: night ? 0x0d1014 : storm ? 0x121a1c : over ? 0x17212a : dusk ? 0x121519 : dawn ? 0x141a22 : 0x13212d,
    shallow: night ? 0x222830 : storm ? 0x33423f : over ? 0x2e3c44 : 0x2a4452,
    sky: night ? 0x4e5562 : fc.clone().lerp(new THREE.Color(dusk ? 0x9a7a68 : dawn ? 0x98908c : over ? 0x8e9296 : 0x9aa2a8), 0.5).getHex(),
    skyTop: night ? 0x171a20 : storm ? 0x262c32 : over ? 0x444a52 : dusk ? 0x22222a : dawn ? 0x2e3440 : 0x3a5068,
    sun: night ? 0xc8d4ff : dusk ? 0xffb070 : dawn ? 0xffc8a0 : over ? 0x9a9ea4 : 0xfff0d0,
    glitter: s.glitter ?? (night ? (s.moon === false ? 0 : 0.9) : over ? 0.15 : 1),
    foam: storm ? 1.0 : 0.6,
  };
  return L;
}

// darker, more dramatic skies over the sea (the sky dome from rig.js, re-tinted)
const SEA_SKIES = {
  day: { top: 0x24395a, mid: 0xa4acb0, clouds: 0.7, cloudColor: 0xbfbdb6 },
  overcast: { top: 0x363d46, mid: 0x868b90, clouds: 0.95, cloudColor: 0x5c6168 },
  dusk: { top: 0x0c1018, mid: 0x5c5250, clouds: 0.78, cloudColor: 0x29272b },
  dawn: { top: 0x1a2230, mid: 0x7c7472, clouds: 0.7, cloudColor: 0x44424a },
  night: { top: 0x0b0d12, mid: 0x5a616e, clouds: 0.6, cloudColor: 0x2e333c },
  storm: { top: 0x080a0e, mid: 0x2a3038, clouds: 1, cloudColor: 0x171a20 },
  fog: { top: 0x6a6e72, mid: 0x8a8e90, clouds: 0.2, cloudColor: 0x8a8e90 },
};
function seaSky(rig, s) {
  const u = rig.sky.material && rig.sky.material.uniforms;
  if (!u) return;
  const time = s.time || "day", w = s.weather || "clear";
  const k = w === "storm" ? "storm" : w === "fog" ? "fog" : time === "night" ? "night" : ["overcast", "rain", "snow"].includes(w) ? "overcast" : time;
  const P = { ...(SEA_SKIES[k] || SEA_SKIES.day), ...(s.sky || {}) };
  u.uTop.value.set(P.top); u.uMid.value.set(P.mid); u.uBot.value.set(new THREE.Color(...rig.fogColor));
  u.uCloud.value = P.clouds; u.uCloudCol.value.set(P.cloudColor);
  if (k === "fog") { u.uMid.value.set(new THREE.Color(...rig.fogColor)); }
}

// hills along one or both sides of a strait, a distant coast ring, and forts
function shoreHeight(side, width, o = {}) {
  const hw = width / 2, H = o.h ?? 120;
  const coast = (z) => hw + fbm2(z * 0.004 + side * 3, 1.7, 3) * 70 + Math.sin(z * 0.011 + side) * 16;
  const h = (x, z) => {
    const d = side * x - coast(z);
    if (d < -40) return -14;
    const beach = smoothstep(-30, 6, d) * 2.2;
    const ridge = 1 - Math.abs(fbm2(x * 0.0045 + side * 7, z * 0.0045, 4));
    const hills = Math.pow(ridge, 1.5) * H * smoothstep(15, 220, d);
    const bluff = smoothstep(2, o.cliff ?? 50, d) * H * 0.32;
    const gully = Math.pow(Math.abs(Math.sin(z * 0.013 + fbm2(x * 0.01, z * 0.01, 2) * 2)), 7) * 20 * smoothstep(25, 140, d);
    return beach + bluff + hills - gully + fbm2(x * 0.05, z * 0.05, 3) * 3 * smoothstep(0, 25, d) - (d < 0 ? 6 * smoothstep(0, -40, d) : 0);
  };
  h.coast = coast;
  return h;
}
// low scrub (maquis) scattered on land: dark olive blobs, instanced
function scrub(hf, area, n, seed, seaObj, color = 0x3e4430, size = 1) {
  const r = rng(seed);
  const pts = [];
  const [x0, z0, x1, z1] = area;
  for (let i = 0; i < n * 3 && pts.length < n; i++) {
    const x = lerp(x0, x1, r()), z = lerp(z0, z1, r());
    const y = hf(x, z);
    if (y < 2.5) continue;
    const sl = Math.hypot(hf(x + 3, z) - hf(x - 3, z), hf(x, z + 3) - hf(x, z - 3)) / 6;
    if (sl > 1.3 || r() > 0.85 - sl * 0.3) continue;
    pts.push([x, y, z]);
  }
  const g = cached("nv_scrub", () => { const gg = new THREE.IcosahedronGeometry(1, 1); gg.translate(0, 0.45, 0); return gg; });
  const m = inkMaterial({ color, roughness: 1, hatch: 1.2, paint: 0.4, lineW: 0.2 });
  if (seaObj) m.userData.normalMat = seaObj.clipNormalMaterial(0.2);
  const im = new THREE.InstancedMesh(g, m, Math.max(1, pts.length));
  const o3 = new THREE.Object3D();
  pts.forEach(([x, y, z], i) => { const k = (1.2 + r() * 1.8) * size; o3.position.set(x, y - 0.3, z); o3.rotation.set(0, r() * 6.28, 0); o3.scale.set(k * (0.8 + r() * 0.5), k * (0.45 + r() * 0.3), k * (0.8 + r() * 0.5)); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); });
  im.count = pts.length;
  im.castShadow = false; im.receiveShadow = true;
  return im;
}
function castle(P, x, y, z, s = 1, face = 0, seed = 1) {
  // old stone fort: curtain walls with a parapet, round corner towers, a square keep
  const r = rng(seed);
  const w = 60 * s, d = 36 * s, h = 9 * s;
  const rot = face * DEG, c = Math.cos(rot), sn = Math.sin(rot);
  const at = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  const wall = (lx0, lz0, lx1, lz1) => {
    const [ax, az] = at(lx0, lz0), [bx, bz] = at(lx1, lz1);
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
    P.add("stone", new THREE.BoxGeometry(len, h, 3 * s), TRS((ax + bx) / 2, y + h / 2 - 2, (az + bz) / 2, 0, -ang, 0));
    const n = Math.floor(len / (3 * s));
    for (let i = 0; i < n; i += 2) { const u = (i + 0.5) / n; P.add("stone", new THREE.BoxGeometry(1.6 * s, 1.3 * s, 3.2 * s), TRS(lerp(ax, bx, u), y + h - 2 + 0.6 * s, lerp(az, bz, u), 0, -ang, 0)); }
  };
  wall(-w / 2, -d / 2, w / 2, -d / 2); wall(w / 2, -d / 2, w / 2, d / 2); wall(w / 2, d / 2, -w / 2, d / 2); wall(-w / 2, d / 2, -w / 2, -d / 2);
  for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) {
    const [tx, tz] = at(lx, lz);
    const th = h * (1.3 + r() * 0.3);
    P.add("stone", new THREE.CylinderGeometry(6 * s, 7 * s, th, 16), TRS(tx, y + th / 2 - 2, tz));
    P.add("stoneDark", new THREE.CylinderGeometry(6.2 * s, 6.2 * s, 0.8 * s, 16), TRS(tx, y + th - 2.4, tz));
  }
  const [kx, kz] = at(-w * 0.1, 0);
  P.add("stone", new THREE.BoxGeometry(16 * s, h * 2.3, 16 * s), TRS(kx, y + h * 1.15 - 2, kz, 0, -rot, 0));
  P.add("stoneDark", new THREE.BoxGeometry(16.4 * s, 1.2 * s, 16.4 * s), TRS(kx, y + h * 2.3 - 2.4, kz, 0, -rot, 0));
  // earthwork battery with guns in front
  for (let i = 0; i < 4; i++) {
    const [gx, gz] = at(-w / 2 + (i + 0.5) * (w / 4), -d / 2 - 10 * s);
    P.add("earth", new THREE.BoxGeometry(9 * s, 2.2 * s, 5 * s), TRS(gx, y + 0.6, gz, 0, -rot, 0));
    P.add("stoneDark", new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 7 * s, 8), TRS(gx, y + 2.2 * s, gz - 3 * s * Math.cos(rot), Math.PI / 2 - 0.12, -rot, 0));
  }
}
function village(P, x, y, z, n, spread, seed = 3, hf = null) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const hx = x + (r() - 0.5) * spread, hz = z + (r() - 0.5) * spread * 0.6;
    const hy = hf ? hf(hx, hz) : y;
    if (hf && (hy < 2.5 || Math.abs(hf(hx + 4, hz) - hf(hx - 4, hz)) > 5)) continue;
    const w = 6 + r() * 6, d = 5 + r() * 5, h = 4 + r() * 4;
    const rot = r() * 0.4 - 0.2;
    P.add(r() < 0.8 ? "white" : "stone", new THREE.BoxGeometry(w, h, d), TRS(hx, hy + h / 2 - 1, hz, 0, rot, 0));
    const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.5, 4); roof.rotateY(Math.PI / 4); roof.scale(w / Math.max(w, d), 1, d / Math.max(w, d));
    P.add("roof", roof, TRS(hx, hy + h - 1 + 1.25, hz, 0, rot, 0));
  }
  if (n > 8) { const mx = x + 10, mz = z; const my = hf ? hf(mx, mz) : y; P.add("white", new THREE.CylinderGeometry(1.3, 1.6, 26, 10), TRS(mx, my + 12, mz)); P.add("roof", new THREE.ConeGeometry(1.7, 5, 10), TRS(mx, my + 27.5, mz)); }
}
function landMats() {
  return {
    stone: M("nv_fortstone", { color: 0x8e8470, roughness: 0.95, pattern: "stone", patScale: 0.9, paint: 0.3 }),
    stoneDark: M("nv_fortdark", { color: 0x4a4438, roughness: 0.95 }),
    earth: M("nv_earthwork", { color: 0x7a6a4c, roughness: 1, pattern: "plaster", patScale: 0.4 }),
    white: M("nv_whitehouse", { color: 0xb8b0a0, roughness: 0.9, pattern: "plaster", patScale: 1 }),
    roof: M("nv_roof", { color: 0x6a3a2a, roughness: 0.9, pattern: "tiles", patScale: 1.5 }),
  };
}
// hillside material whose outline pass is clipped at the waterline (no ghost lines under the sea)
function landMat(color, seaObj, patScale = 0.12) {
  const m = inkMaterial({ color, roughness: 0.95, pattern: "plaster", patScale, hatch: 1.0, paint: 0.3 });
  if (seaObj) m.userData.normalMat = seaObj.clipNormalMaterial(1);
  return m;
}
function partsToGroup(P, mats) {
  const g = new THREE.Group();
  const b = P.build();
  for (const [k, geo] of b.geos) { const m = new THREE.Mesh(geo, mats[k] || mats.stone); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}

// anchored fleets for harbour backdrops
const ANCHORAGES = {
  mudros: { ships: ["predreadnought", "dreadnought", "transport", "cargo", "cruiser", "transport", "predreadnought", "cargo", "destroyer", "transport", "cargo", "destroyer", "agamemnon"], hills: 0x7a7060, h: 150, heading: 30 },
  scapa: { ships: ["dreadnought", "dreadnought", "dreadnought", "battlecruiser", "dreadnought", "cruiser", "destroyer", "destroyer", "dreadnought", "queenelizabeth"], hills: 0x5a5a4a, h: 70, heading: -20, lines: true },
  kiel: { ships: ["goeben", "dreadnought", "goeben", "dreadnought", "battlecruiser", "breslau", "dreadnought", "goeben"], hills: 0x4e5a3e, h: 60, heading: 90, lines: true, dress: true, yachts: 5 },
  harbour: { ships: ["cargo", "cargo", "steamer", "transport", "cargo", "launch", "steamer"], hills: 0x6a6252, h: 90, heading: 0 },
};

// ---------------------------------------------------------------- SETS.sea
// Open sea, straits and anchorages.
// Options: time (day|dawn|dusk|night), weather (clear|overcast|rain|fog|storm), sunDir,
//   amp (wave height: 0.1 calm harbour … 0.6 moderate … 1.5 storm), chop, wind [x,z] (waves and smoke),
//   calm (true = harbour water), fogDensity, glitter (sun/moon path strength), moon (false = no moon glitter),
//   coast ("both"|"left"|"right": hills along a strait running along z), width (strait width, default 700),
//   forts (true: old forts and batteries on the shores), town ("left"|"right": a white town on a shore),
//   horizon ("hills"|"cliffs"|"low": a distant coastline at ~800 m), horizonDir (deg, default 0 = −z),
//   anchorage ("mudros"|"scapa"|"kiel"|"harbour": fills the background with anchored ships and shores),
//   fogBanks (true; fogOpacity, fogGap), searchlights (n shore searchlights sweeping at night, or
//   [{at,sweep,period,phase,target,color,power}]), flow [vx,vz] (water drift for ship-fixed frames), seed,
//   sky {top, mid, clouds, cloudColor} (sky tint override), fogColor, foam, hillHeight, coastColor, scrub (count),
//   scrubColor, horizonHeight, horizonArc (deg), horizonDist (m, default 780), horizonColor, shadowSpan, center.
// Returns the usual set fields plus sea (the water object: waveAt, addWake, addPool, addLamp, addRing) and wind.
// Exposure: the director meters at cam.on; for keyframed ship shots set cam.on to the ship id (its focus is
// a point in open air on the sunward side), otherwise a ship at the origin is metered from inside its hull.
SETS.sea = (s, ctx) => {
  const group = new THREE.Group();
  const time = s.time || "day", weather = s.weather || "clear";
  const night = time === "night";
  const storm = weather === "storm";
  const rig = lightRig(group, { ...s, sunDir: s.sunDir ?? (night ? [-0.32, 0.3, -0.9] : undefined) }, { shadowSpan: s.shadowSpan ?? 240, center: s.center });
  // rain as pen strokes (replaces the rig's point-sprite rain)
  let rain = null;
  if (weather === "rain" || weather === "storm") {
    rig.fx = rig.fx.filter((f) => f.type !== "rain");
    rain = rainStrokes({ n: storm ? 6000 : 3500, fall: storm ? 14 : 10, wind: storm ? [6, 0, 2] : [2, 0, 0.6], len: storm ? 1.1 : 0.8, opacity: night ? 0.14 : storm ? 0.22 : 0.18, color: night ? 0x6a7890 : 0xb4c0cc });
    group.add(rain.object);
  }
  rig.sky.onBeforeRender = (r, sc, cam) => { rig.sky.position.copy(cam.position); rig.sky.updateMatrixWorld(); };
  // heavier, darker fog colours at sea in bad weather (the horizon and the ink lines fade into it)
  const FOGC = { storm: 0x3a4046, rain: 0x565c62, overcast: 0x7a8086, snow: 0x8a8e92 };
  if (FOGC[weather] && !s.fogColor) { rig.fog.color.set(FOGC[weather]); rig.fogColor = rig.fog.color.toArray(); }
  if (night && !FOGC[weather] && !s.fogColor) { rig.fog.color.set(0x434953); rig.fogColor = rig.fog.color.toArray(); }
  if (!night && !FOGC[weather] && weather !== "fog" && !s.fogColor) { rig.fog.color.lerp(new THREE.Color(0x7c848c), 0.45); rig.fogColor = rig.fog.color.toArray(); }
  if (s.fogColor) { rig.fog.color.set(s.fogColor); rig.fogColor = rig.fog.color.toArray(); }
  seaSky(rig, s);
  const density = s.fogDensity ?? (weather === "fog" ? 0.009 : storm ? 0.0029 : weather === "rain" ? 0.003 : ["overcast", "snow"].includes(weather) ? 0.0017 : night ? 0.0019 : time === "day" ? 0.0011 : 0.0014);
  rig.fog.density = density;
  const look = seaLook(s, rig);
  const wind = s.wind || [1, 0.45];
  const amp = s.amp ?? (s.calm ? 0.1 : storm ? 1.5 : weather === "rain" ? 0.85 : 0.55);
  const w = sea({
    size: 20000, follow: true, amp, chop: s.chop ?? (storm ? 1.2 : 1), wind, flow: s.flow,
    deep: look.deep, shallow: look.shallow, sky: look.sky, skyTop: look.skyTop, sunColor: look.sun, glitter: look.glitter,
    sunDir: rig.sun.position.clone().normalize().toArray(), fogColor: new THREE.Color(...rig.fogColor), fogDensity: density,
    foam: s.foam ?? look.foam, night, seed: s.seed ?? 7, foamJ: storm ? 0.78 : weather === "rain" ? 0.6 : 0.5, storm: storm ? 1 : undefined,
  });
  w.mesh.layers.set(1);
  group.add(w.mesh);
  const lm = landMats();
  const hfs = [];
  // strait shores
  if (s.coast) {
    const sides = s.coast === "both" ? [-1, 1] : [s.coast === "left" ? -1 : 1];
    const width = s.width ?? 700;
    for (const sx of sides) {
      const hf = shoreHeight(sx, width, { h: s.hillHeight ?? 110, rough: 1 });
      hfs.push(hf);
      const t = terrain({ size: 1800, depth: 2400, seg: 200, height: hf, center: [sx * (width / 2 + 700), 0], material: landMat(s.coastColor ?? 0x5e5944, w, 0.18) });
      group.add(t.mesh);
      const P = new Parts();
      if (s.forts) {
        const fz = [-260, 120, 420];
        fz.forEach((z, i) => { const x = sx * (hf.coast(z) + 38 + i * 6); castle(P, x, hf(x, z) + 0.5, z, 0.8 + (i % 2) * 0.3, sx > 0 ? 90 : -90, 11 + i + (sx > 0 ? 5 : 0)); });
      }
      if (s.town === (sx < 0 ? "left" : "right") || s.town === true) village(P, sx * (hf.coast(-80) + 120), 0, -80, 44, 240, 5 + sx, hf);
      group.add(scrub(hf, sx > 0 ? [width / 2 - 60, -900, width / 2 + 600, 900] : [-width / 2 - 600, -900, -width / 2 + 60, 900], s.scrub ?? 5000, 31 + sx, w, s.scrubColor ?? 0x565a40));
      if (P.b.size) group.add(partsToGroup(P, lm));
    }
  }
  // a distant coastline ring (aerial perspective does the rest)
  if (s.horizon || s.anchorage) {
    const an = ANCHORAGES[s.anchorage] || {};
    const dir = (s.horizonDir ?? 0) * DEG;
    const H = s.horizonHeight ?? an.h ?? (s.horizon === "cliffs" ? 140 : s.horizon === "low" ? 35 : 110);
    const arc = s.anchorage ? Math.PI * 2 : (s.horizonArc ?? 140) * DEG;
    const R0 = s.horizonDist ?? 780;
    const hf = (x, z) => {
      const a = Math.atan2(x, -z) - dir;
      const aa = Math.atan2(Math.sin(a), Math.cos(a));
      const r = Math.hypot(x, z);
      const inArc = arc >= Math.PI * 2 - 0.01 ? 1 : 1 - smoothstep(arc / 2 - 0.3, arc / 2, Math.abs(aa));
      const rr = R0 + fbm2(aa * 3.1, 2.2, 3) * 90;
      const d = r - rr;
      const prof = s.horizon === "cliffs" ? smoothstep(0, 25, d) : smoothstep(-10, 160, d);
      return (prof * H * (0.55 + 0.45 * fbm2(aa * 4.0, 6.1, 4)) + fbm2(x * 0.01, z * 0.01, 3) * 8) * inArc - 14 * (1 - smoothstep(-40, 0, d));
    };
    const t = terrain({ size: 2200, seg: 220, height: hf, material: landMat(s.horizonColor ?? an.hills ?? 0x6e6650, w, 0.08) });
    group.add(t.mesh);
    if (s.town && !s.coast) { const P = new Parts(); const a = dir; village(P, Math.sin(a) * (R0 + 40), 0, -Math.cos(a) * (R0 + 40), 40, 260, 9, hf); group.add(partsToGroup(P, lm)); }
  }
  const out = finish(group, rig, {
    sea: w, waveAt: w.waveAt, wind: [wind[0] * 4, 0, wind[1] * 4], seaLook: look, night,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: density, lineFar: 1500, ...(night ? { shadowTint: [0.6, 0.66, 0.84], lift: [0.01, 0.012, 0.018] } : {}) },
    update(t, c) { w.update(t); if (rain) rain.update(t, c?.camera); for (const u of out._upd) u(t, c); },
  });
  out._upd = [];
  // anchored fleet
  if (s.anchorage && ANCHORAGES[s.anchorage]) {
    const an = ANCHORAGES[s.anchorage];
    const r = rng(s.seed ?? 21);
    const fake = { set: out, spec: { set: s }, flashes: [], impulses: [], props: new Map() };
    an.ships.forEach((kind, i) => {
      let x, z;
      if (an.lines) { const line = i % 2; x = (line ? 1 : -1) * (170 + line * 90) + (r() - 0.5) * 30; z = -120 - Math.floor(i / 2) * 170 + (r() - 0.5) * 40; }
      else { const a = (i / an.ships.length) * Math.PI * 1.6 - 0.8 * Math.PI + (r() - 0.5) * 0.3 + Math.PI; const d = 260 + r() * 420; x = Math.sin(a) * d; z = Math.cos(a) * d * 0.8 - 120; }
      const ship = PROPS.ship({ kind, at: [x, z], face: an.heading + (r() - 0.5) * 16, smoke: r() < 0.5 ? "light" : false, lod: 1, dress: an.dress, wake: false, seed: i }, fake);
      group.add(ship.object);
      out._upd.push((t, c) => ship.update(t, { ...fake, camera: c?.camera }));
    });
    if (an.yachts) for (let i = 0; i < an.yachts; i++) {
      const y = PROPS.ship({ kind: "yacht", at: [-60 + i * 55 + r() * 20, -200 - r() * 200], face: 60 + r() * 40, speed: 5 + r() * 2, heel: 14, wake: i < 2, seed: 40 + i }, fake);
      group.add(y.object);
      out._upd.push((t, c) => y.update(t, { ...fake, camera: c?.camera }));
    }
  }
  // fog banks drifting over the water
  if (s.fogBanks) {
    const fb = fogBanks(s, rig);
    group.add(fb.object);
    out._upd.push(fb.update);
  }
  // shore searchlights
  const sls = Array.isArray(s.searchlights) ? s.searchlights : s.searchlights ? Array.from({ length: s.searchlights }, (_, i) => { const sd = i % 2 ? 1 : -1; return { at: [sd * ((s.width ?? 700) / 2 + 40), 22, -380 + i * 190], phase: i * 3.1, sweep: sd > 0 ? [[-125, 2.5], [-55, 1.2]] : [[55, 1.2], [125, 2.5]], period: 16 + i * 3 }; }) : [];
  for (const sl of sls) {
    const L = searchlightRig({ ...sl, sea: w, fogDensity: density });
    group.add(L.object);
    out._upd.push(L.update);
  }
  return out;
};

// low fog banks: large noise sheets stacked near the water
function fogBanks(s, rig) {
  const g = new THREE.Group();
  const col = new THREE.Color(...rig.fogColor).lerp(new THREE.Color(0xffffff), s.time === "night" ? 0.05 : 0.25);
  const mats = [];
  for (let i = 0; i < 5; i++) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: col }, uOpacity: { value: (s.fogOpacity ?? 0.55) / (1 + i * 0.35) }, uSeed: { value: i * 13.1 } },
      vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0); }`,
      fragmentShader: `uniform float uTime, uOpacity, uSeed; uniform vec3 uColor; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=0.5; } return v; }
        void main(){ vec2 p = vW.xz * 0.006 + vec2(uTime * 0.004, uSeed);
          float f = fbm(p) * 1.4 - 0.25 + fbm(p * 3.1 + 7.0) * 0.3;
          float r = length(vW.xz) / 1400.0;
          float a = smoothstep(0.3, 0.75, f) * uOpacity * (1.0 - smoothstep(0.7, 1.0, r));
          gl_FragColor = vec4(uColor, a); }`,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800, 1, 1), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 1.5 + i * (s.fogGap ?? 5);
    plane.layers.set(1);
    plane.renderOrder = 3;
    g.add(plane);
    mats.push(mat);
  }
  return { object: g, update(t) { for (const m of mats) m.uniforms.uTime.value = t; } };
}

// searchlight on a shore or a ship: beam, spot light and pool on the water.
// o: { at [x,y,z], sweep [[yaw,pitch],[yaw,pitch]] (deg; yaw 0 = −z, pitch below horizontal),
//      period, phase, color, power, length, target (fn t → [x,y,z]), sea, light (true: real spot light) }
function searchlightRig(o) {
  const g = new THREE.Group();
  const at = new THREE.Vector3(...(o.at || [0, 20, 0]));
  const beam = beamMesh(o.length ?? 900, 0.6, o.spread ?? 42, o.color ?? 0xd0dcff, o.strength ?? 0.85);
  beam.position.copy(at);
  g.add(beam);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glowMaterial(0xf0f4ff, 30));
  lamp.position.copy(at); lamp.layers.set(1); g.add(lamp);
  let spot = null;
  if (o.light !== false) {
    spot = new THREE.SpotLight(o.color ?? 0xd8e2ff, o.power ?? 16000, 1400, (o.cone ?? 2.4) * DEG, 0.35, 1.1);
    spot.position.copy(at);
    g.add(spot, spot.target);
  }
  const pool = o.sea ? o.sea.addPool() : null;
  const sweep = o.sweep || [[-40, 4], [40, 2]];
  const period = o.period ?? 14;
  const dir = new THREE.Vector3();
  return {
    object: g,
    update(t) {
      if (o.target) { const p = o.target(t); dir.set(p[0] - at.x, p[1] - at.y, p[2] - at.z).normalize(); }
      else {
        const u = 0.5 - 0.5 * Math.cos(((t + (o.phase ?? 0)) / period) * Math.PI * 2);
        const yaw = lerp(sweep[0][0], sweep[1][0], u) * DEG, pitch = lerp(sweep[0][1], sweep[1][1], u) * DEG;
        dir.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      }
      beam.quaternion.setFromUnitVectors(V1.set(0, 0, 1), dir);
      beam.material.uniforms.uTime.value = t;
      if (spot) { spot.target.position.copy(at).addScaledVector(dir, 100); spot.target.updateMatrixWorld(); }
      if (pool) pool.set(at, dir, Math.cos((o.cone ?? 2.4) * DEG * 1.25), Math.cos((o.cone ?? 2.4) * DEG * 0.55), o.color ?? 0xd8e2ff, o.poolPower ?? 4.5, o.range ?? 600);
    },
  };
}
export { searchlightRig };

// ---------------------------------------------------------------- ship motion
// Smooth path (Catmull-Rom through the points), constant speed, extrapolated backwards before the start
// so wakes and smoke trails already exist when the shot opens.
function shipMotion(p) {
  const at = p.at || [0, 0];
  const x0 = at[0], z0 = at.length > 2 ? at[2] : at[1];
  const speed = p.speed ?? 0, t0 = p.start ?? 0;
  const hOff = (p.headingOffset ?? 0);
  if (p.path && p.path.length >= 2) {
    const pts = p.path.map((q) => (q.length === 2 ? [q[0], q[1]] : [q[0], q[2]]));
    const dense = [];
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, n - 1)];
      const segs = Math.max(4, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 4));
      for (let k = 0; k < segs; k++) {
        const u = k / segs, u2 = u * u, u3 = u2 * u;
        const f = (A, B, Cc, D) => 0.5 * (2 * B + (-A + Cc) * u + (2 * A - 5 * B + 4 * Cc - D) * u2 + (-A + 3 * B - 3 * Cc + D) * u3);
        dense.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
      }
    }
    dense.push(pts[n - 1]);
    const cum = [0];
    for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    const len = cum[cum.length - 1];
    const sp = speed || 5;
    const at_d = (d) => {
      if (p.loop) d = ((d % len) + len) % len;
      if (d <= 0) {
        const h = Math.atan2(dense[1][0] - dense[0][0], dense[1][1] - dense[0][1]);
        return { x: dense[0][0] + Math.sin(h) * d, z: dense[0][1] + Math.cos(h) * d, h };
      }
      if (d >= len) { const m = dense.length; const h = Math.atan2(dense[m - 1][0] - dense[m - 2][0], dense[m - 1][1] - dense[m - 2][1]); return { x: dense[m - 1][0], z: dense[m - 1][1], h, stop: true }; }
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < d) lo = mid; else hi = mid; }
      const k = (d - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
      const a = dense[lo], b = dense[hi];
      return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    };
    return {
      moving: true,
      poseAt(t) {
        let d = (t - t0) * sp;
        if (p.underway === false) d = Math.max(0, d);
        const q = at_d(d);
        const q2 = at_d(d + sp * 0.5);
        let dh = q2.h - q.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
        return { x: q.x, z: q.z, h: q.h + hOff, v: q.stop ? 0 : sp, turn: q.stop ? 0 : dh / 0.5 };
      },
    };
  }
  const h0 = (p.face ?? 0) * DEG;
  return {
    moving: speed > 0,
    poseAt(t) {
      const d = speed * (t - t0);
      return { x: x0 + Math.sin(h0) * d, z: z0 + Math.cos(h0) * d, h: h0 + hOff, v: speed, turn: 0 };
    },
  };
}
// ship-local (x fwd, y up, z starboard) → world, for a pose {x, z, h}
function shipToWorld(lx, ly, lz, pose, y0 = 0, sc = 1) {
  const c = Math.cos(pose.h), s = Math.sin(pose.h);
  // prop frame: +z bow, −x starboard; local (lx,ly,lz) → prop (−lz, ly, lx)
  const px = -lz * sc, pz = lx * sc;
  return [pose.x + px * c + pz * s, y0 + ly * sc, pose.z - px * s + pz * c];
}
function findSea(set) {
  if (!set) return null;
  if (set.sea && set.sea.addWake) return set.sea;
  let found = null;
  set.group && set.group.traverse((o) => { if (!found && o.userData && o.userData.sea) found = o.userData.sea; });
  return found;
}

// ---------------------------------------------------------------- PROPS.ship
// Options:
//   kind      dreadnought | battlecruiser | invincible | queenelizabeth | predreadnought | agamemnon | bouvet |
//             goeben (yavuz) | breslau (midilli) | cruiser | aurora | destroyer | torpedoboat | uboat |
//             minelayer (nusret) | liner (lusitania) | steamer (bandirma) | cargo (collier) | transport |
//             launch (pinnace) | boat | yacht   (aliases: see naval-ships.js ALIASES)
//   at [x,z] | [x,y,z], face (deg, 0 = bow toward +z), y, scale
//   speed (m/s; without a path the ship steams straight ahead along face), path [[x,z],...], start, loop,
//     underway (default true: already steaming before the path starts, so the wake and smoke exist)
//   smoke: true | "heavy" | "light" | false (default: heavy when under way, light at anchor)
//   wake: false to disable;   bob: wave-motion multiplier (default 1);   heel: fixed heel (deg, + to port)
//   fire: [t,...] or [{t, turrets:[i..]}] — salvos with flashes, cordite smoke, blast on the water
//   aim: {bearing, elev} (deg; bearing 0 = ahead, 90 = starboard) or train: [{t, bearing, elev}] keyframes,
//     aimAt: [x,y,z] (world point)
//   hits: [{t, at:[x (m from midships), y, side ±1], kind: "shell"|"mine"|"torpedo"}]
//   explode: {t, size} — magazine explosion; the ship sinks within seconds
//   fires: [{at:[x,y,z], size}] burning (ship-local metres)
//   sink: {t, d, list, trim, depth, roll} (radians; roll = capsize angle)
//   lit (portholes and windows lit), lights (riding lights at night), searchlights (true | [{i, sweep, period}])
//   name, markings ("usa"), colors {hull, paint, ...}, ensign, jack, dress (flags overall)
//   depth (uboat): "surfaced" | "awash" | "periscope" | "submerged"; dive: {t, d} (surfaced → periscope)
//   mines: {t, every} (minelayer: roll mines off the stern from t), lod (force 0|1|2), lodScale
PROPS.ship = (p, ctx) => {
  if (["boat", "cutter", "whaler", "lifeboat"].includes(p.kind)) return PROPS.boat({ ...p, kind: p.kind === "whaler" || p.kind === "lifeboat" ? "whaler" : "cutter" }, ctx);
  const kind = kindOf(p.kind || "dreadnought");
  const spec = SHIP_SPECS[kind];
  const setSpec = ctx?.spec?.set || {};
  const night = p.night ?? setSpec.time === "night";
  const seaObj = findSea(ctx?.set);
  const lit = p.lit ?? (night && !!spec.lights);
  const S = buildShip({ kind, sea: seaObj, lit, lod: p.lod, lodScale: p.lodScale, colors: p.colors, name: p.name, markings: p.markings, ensign: p.ensign, jack: p.jack, ppmK: p.lod >= 1 ? 0.5 : 1 });
  const form = S.form;
  const sc = p.scale ?? 1;
  const root = new THREE.Group();
  const motionG = new THREE.Group();
  const sinkG = new THREE.Group();
  root.add(motionG); motionG.add(sinkG); sinkG.add(S.root);
  root.scale.setScalar(sc);
  const at = p.at || [0, 0];
  const baseY = p.y ?? (at.length > 2 ? at[1] : 0);
  const motion = shipMotion(p);
  const r = rng((p.seed ?? 0) * 7 + kind.length);
  // sails (yachts)
  if (S.meta.sails) addSails(S, p);
  // mines on deck
  let mineMeshes = null;
  if (S.meta.mines) {
    const g = new THREE.SphereGeometry(0.45, 12, 9);
    const mm = new THREE.InstancedMesh(g, M("nv_mine", { color: 0x1c1d1e, roughness: 0.5, metalness: 0.4 }), S.meta.mines.length);
    S.meta.mines.forEach((m, i) => { M4.makeTranslation(m[0], m[1] + 0.75, m[2]); mm.setMatrixAt(i, M4); });
    mm.castShadow = true;
    S.levels[0].group.add(mm);
    mineMeshes = mm;
  }
  // dress overall: strings of signal flags from bow to mastheads to stern
  if (p.dress && S.meta.mastTops.length) addDress(S);
  // periscope-depth U-boat: hide the hull, keep the periscope
  let uState = null;
  if (kind === "uboat") uState = { depth: p.depth || "surfaced" };
  // riding lights
  const lamps = [];
  if (night && (p.lights ?? lit)) {
    for (const mt of S.meta.mastTops.slice(0, 2)) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), glowMaterial(0xfff0d0, 14));
      l.position.set(mt[0], mt[1] - 1.2, 0); l.layers.set(1); S.levels[0].group.add(l); lamps.push(l);
    }
  }
  // sea hooks
  const wakeH = p.wake === false || !seaObj ? null : seaObj.addWake();
  const lampRefl = seaObj && lamps.length ? lamps.map(() => seaObj.addLamp(null, 0xffe8c0, 0.45, 0.3)) : [];
  // smoke
  const moving = motion.moving;
  const smokeMode = p.smoke === false || spec.smoke === "none" ? null : p.smoke === "light" ? "light" : p.smoke === "heavy" ? "heavy" : moving ? (spec.smoke === "oil" ? "light" : "heavy") : "light";
  const wind = ctx?.set?.wind || [-3, 0, -1.2];
  const funnels = S.meta.funnels;
  const nPer = smokeMode === "heavy" ? (funnels.length > 2 ? 26 : 34) : 14;
  const smokeK = funnels.length > 2 ? 0.75 : 1;
  const smokeBB = funnels.length && smokeMode ? new Billboards(funnels.length * nPer + 80 + (p.explode ? 240 : 0), "smoke", { lit: smokeMode === "heavy" ? 0x8c877e : 0xb0aca4, shade: smokeMode === "heavy" ? 0x25231f : 0x55524e }) : null;
  const glowBB = new Billboards(160, "glow");
  const sprayBB = new Billboards(260, "spray", { lit: 0xe8ecec, shade: 0x8a9294 });
  const worldFx = new THREE.Group();
  if (smokeBB) worldFx.add(smokeBB.mesh);
  worldFx.add(glowBB.mesh, sprayBB.mesh);
  const look = ctx?.set?.seaLook;
  const fogC = ctx?.set?.fog ? ctx.set.fog.color : new THREE.Color(0x8a9096);
  const fogD = ctx?.set?.fog ? ctx.set.fog.density : 0.0015;
  for (const bb of [smokeBB, glowBB, sprayBB]) if (bb) { bb.uniforms.uFogColor.value.copy(fogC); bb.uniforms.uFogDensity.value = fogD; }
  const sunDir = ctx?.set?.group ? (() => { let d = null; ctx.set.group.traverse((o) => { if (!d && o.isDirectionalLight) d = o.position.clone().normalize(); }); return d; })() : null;
  if (sunDir) for (const bb of [smokeBB, sprayBB]) if (bb) bb.lightDir.copy(sunDir);
  if (night) { if (smokeBB) { smokeBB.uniforms.uLitCol.value.set(0x3a3e48); smokeBB.uniforms.uShadeCol.value.set(0x0a0b0e); } sprayBB.uniforms.uLitCol.value.set(0x8a96aa); sprayBB.uniforms.uShadeCol.value.set(0x2a3038); }
  // fire events
  const fires = (p.fire || []).map((f) => (typeof f === "number" ? { t: f } : f));
  const hits = p.hits || [];
  const burning = p.fires || [];
  let flashLight = null;
  if (fires.length || hits.length || p.explode) {
    flashLight = new THREE.PointLight(0xffb070, 0, form.L * 3, 1.2);
    root.add(flashLight);
    for (const f of fires) ctx?.flashes?.push({ t: f.t, d: 0.5, a: p.flash ?? 0.15 });
    for (const h of hits) ctx?.flashes?.push({ t: h.t, d: 0.6, a: 0.12 });
    if (p.explode) ctx?.flashes?.push({ t: p.explode.t, d: 1.2, a: 0.5 });
  }
  const aimAt = (t) => {
    if (p.train && p.train.length) {
      const ks = p.train;
      let i = 0; while (i < ks.length - 1 && ks[i + 1].t <= t) i++;
      const a = ks[i], b = ks[Math.min(i + 1, ks.length - 1)];
      const k = b === a ? 0 : ease.inOut(clamp((t - a.t) / Math.max(1e-3, b.t - a.t)));
      return { bearing: lerp(a.bearing ?? 0, b.bearing ?? a.bearing ?? 0, k), elev: lerp(a.elev ?? 0, b.elev ?? a.elev ?? 0, k) };
    }
    if (p.aimAt) {
      const pose = motion.poseAt(t);
      const dx = p.aimAt[0] - pose.x, dz = p.aimAt[2] - pose.z;
      let b = Math.atan2(dx, dz) - pose.h;
      b = -Math.atan2(Math.sin(b), Math.cos(b)) / DEG;
      const dist = Math.hypot(dx, dz);
      return { bearing: b, elev: p.aimAt.elev ?? clamp(dist / 900, 0, 15) };
    }
    if (p.aim != null) return typeof p.aim === "number" ? { bearing: p.aim, elev: 5 } : { bearing: p.aim.bearing ?? 0, elev: p.aim.elev ?? 0 };
    return null;
  };
  const turretBearing = (T, aim) => {
    const base = -T.spec.rot / DEG;
    if (!aim) return base;
    let d = aim.bearing - base; while (d > 180) d -= 360; while (d < -180) d += 360;
    return base + clamp(d, -150, 150);
  };
  // muzzle positions in world space at time tt (analytic: pose + turret training)
  const muzzleWorld = (T, gi, tt) => {
    const aim = aimAt(tt);
    const b = turretBearing(T, aim) * DEG, el = (aim ? aim.elev : 0) * DEG;
    const m = T.muzzles[gi];
    const cx = m[0] * Math.cos(el), cy = m[0] * Math.sin(el);
    const lx = T.spec.x + (T.spec.trun[0] + cx) * Math.cos(-b) + m[2] * Math.sin(-b);
    const lz = T.spec.z - (T.spec.trun[0] + cx) * Math.sin(-b) + m[2] * Math.cos(-b);
    const ly = T.spec.y + T.spec.trun[1] + cy;
    return shipToWorld(lx, ly, lz, motion.poseAt(tt), baseY, sc);
  };
  // blasts on the water at fire time
  if (seaObj) for (const f of fires) { const pose = motion.poseAt(f.t); seaObj.addRing(pose.x, pose.z, f.t, form.L * 0.6 * sc, "blast", 0.9, 180); }
  if (seaObj) for (const h of hits) if (h.kind === "mine" || h.kind === "torpedo") { const pose = motion.poseAt(h.t); const w0 = shipToWorld(h.at?.[0] ?? 0, 0, (h.at?.[2] ?? 1) * form.B * 0.5, pose, baseY, sc); seaObj.addRing(w0[0], w0[2], h.t, 30, "splash", 1, 12); }
  // mines rolled off the stern
  const mineDrops = [];
  if (p.mines && S.meta.mines && seaObj) {
    const t0 = p.mines.t ?? 0.5, every = p.mines.every ?? 1.2;
    for (let i = 0; i < Math.min(8, S.meta.mines.length); i++) {
      const tt = t0 + i * every;
      const pose = motion.poseAt(tt);
      const w0 = shipToWorld(form.sternX(1) - 1.2, 0, (i % 2 ? 1 : -1) * 2.3, pose, baseY, sc);
      seaObj.addRing(w0[0], w0[2], tt, 5, "splash", 0.9, 5);
      mineDrops.push({ t: tt, at: w0 });
    }
  }
  // focus: a point in open air on the sunward side at deck height, so the director's exposure meter
  // (which samples the key light at cam.on) reads the lit side of the ship rather than its inside
  let sdx = 0.6, sdz = 0.8;
  if (sunDir) { const l = Math.hypot(sunDir.x, sunDir.z) || 1; sdx = sunDir.x / l; sdz = sunDir.z / l; }
  const fr = (form.B / 2 + 6) * sc;
  const pl = { object: root, focus: p.focus || [sdx * fr, (form.F + 3) * sc, sdz * fr], ship: S, seatParent: motionG, faceOffset: 0 };
  let added = false;
  pl.update = (t, c) => {
    if (!added && root.parent) { root.parent.add(worldFx); added = true; }
    const pose = motion.poseAt(t);
    root.position.set(pose.x, baseY, pose.z);
    root.rotation.y = pose.h;
    // waves: heave, pitch and roll from the water under the hull
    const wav = c?.set?.waveAt;
    const Ls = form.L * sc, Bs = form.B * sc, bobK = p.bob ?? 1;
    let heave = 0, pitch = 0, roll = 0;
    if (wav) {
      const fx = Math.sin(pose.h), fz = Math.cos(pose.h), sx = -Math.cos(pose.h), sz = Math.sin(pose.h);
      const hb = wav(pose.x + fx * Ls * 0.35, pose.z + fz * Ls * 0.35, t), ha = wav(pose.x - fx * Ls * 0.35, pose.z - fz * Ls * 0.35, t);
      const hs = wav(pose.x + sx * Bs * 0.42, pose.z + sz * Bs * 0.42, t), hp = wav(pose.x - sx * Bs * 0.42, pose.z - sz * Bs * 0.42, t);
      const hc = wav(pose.x, pose.z, t);
      heave = (hb + ha + hs + hp + hc) / 5;
      pitch = Math.atan2(hb - ha, Ls * 0.7);
      roll = Math.atan2(hs - hp, Bs * 0.84) * 0.8;
    } else { heave = Math.sin(t * 0.6) * 0.2; }
    const heelTurn = clamp(pose.turn * pose.v * 0.12, -0.12, 0.12);
    motionG.position.y = heave * bobK;
    motionG.rotation.set(-pitch * bobK, 0, -roll * bobK + heelTurn + (p.heel ?? 0) * DEG, "YXZ");
    // U-boat depth
    if (uState) {
      let depth = uState.depth === "periscope" ? 1 : uState.depth === "awash" ? 0.45 : uState.depth === "submerged" ? 1.4 : 0;
      if (p.dive) depth = Math.max(depth, smoothstep(p.dive.t, p.dive.t + (p.dive.d ?? 8), t) * (p.dive.to === "submerged" ? 1.4 : 1));
      sinkG.position.y = -depth * (form.F + 2.3 + 3.2);
      for (const lv of S.levels) { for (const fl of lv.flags) fl.visible = depth < 0.3; lv.group.traverse((o) => { if (o.isLineSegments) o.visible = depth < 0.3; }); }
      sinkG.rotation.x = p.dive ? Math.sin(clamp((t - p.dive.t) / (p.dive.d ?? 8)) * Math.PI) * 0.05 : 0;
    }
    // sinking / capsizing
    const sink = p.sink || (p.explode ? { t: p.explode.t + 1.5, d: p.explode.sink ?? 14, list: 0.3, trim: -0.35, depth: 30 } : null);
    if (sink) {
      const u = clamp((t - sink.t) / (sink.d ?? 20));
      const e = ease.in(u);
      sinkG.rotation.z = (sink.list ?? 0.5) * e + (sink.roll ?? 0) * ease.inOut(u);
      sinkG.rotation.x = (sink.trim ?? -0.15) * e;
      sinkG.position.y = -(sink.depth ?? 25) * e;
    }
    // turrets
    const aim = aimAt(t);
    for (const lv of S.levels) for (const T of lv.turrets) {
      T.group.rotation.y = -turretBearing(T, aim) * DEG;
      T.cradle.rotation.z = (aim ? aim.elev : 0) * DEG;
    }
    setFlagTime(t, p.wind ?? (1 + pose.v * 0.04));
    // wake
    if (wakeH) {
      const trk = [];
      let arc = 0, prev = null;
      const bowL = form.stemX(0) * sc;
      for (let j = 0; j < WAKE_K; j++) {
        const q = motion.poseAt(t - WAKE_AGES[j]);
        const bx = q.x + Math.sin(q.h) * bowL, bz = q.z + Math.cos(q.h) * bowL;
        if (prev) arc += Math.hypot(bx - prev[0], bz - prev[1]);
        trk.push([bx, bz, arc, WAKE_AGES[j]]);
        prev = [bx, bz];
      }
      const sinking = sink ? 1 - clamp((t - sink.t) / (sink.d ?? 20)) : 1;
      const uDepth = uState ? (sinkG.position.y < -3 ? 2 : 0) : 0;
      wakeH.set(trk, trk[0][0], trk[0][1], pose.h, pose.v * sinking, (form.stemX(0) - form.sternX(0)) * sc * (uDepth ? 0.05 : 1), form.B * sc * (uDepth ? 0.08 : 1), uDepth ? 0.7 : 1, uDepth || (spec.small ? 1 : 0), spec.hull.entry ?? 0.35, spec.hull.run ?? 0.3, uDepth ? 7 : 30);
    }
    const cam = c?.camera;
    // funnel smoke
    if (smokeBB) {
      smokeBB.begin();
      const heavy = smokeMode === "heavy";
      funnels.forEach((f, i) => {
        emitSmoke(smokeBB, {
          origin: (tb) => { const q = motion.poseAt(tb); return shipToWorld(f.x, f.y + 0.5, f.z, q, baseY + (sinkG.position.y), sc); },
          n: nPer, life: heavy ? 18 : 11, size0: f.r * (heavy ? 1.4 : 0.8) * sc, size1: f.r * (heavy ? 8.5 : 4.5) * sc * smokeK, rise: heavy ? 6 : 2.5, riseTau: 2, buoy: heavy ? 0.5 : 0.8,
          wind, spread: f.r * 0.7 * sc, alpha: (heavy ? 0.62 : 0.34) * smokeK, seed: i + 1 + (p.seed ?? 0) * 13, tint: (u) => [0.8 + u * 0.7, 0.8 + u * 0.7, 0.82 + u * 0.7],
        }, t);
      });
      // smoke from fires and hits
      for (const bf of burning) emitSmoke(smokeBB, { origin: (tb) => shipToWorld(bf.at[0], bf.at[1], bf.at[2], motion.poseAt(tb), baseY, sc), n: 16, life: 12, size0: 3 * (bf.size ?? 1), size1: 26 * (bf.size ?? 1), rise: 4, wind, alpha: 0.9, seed: 91, tint: [0.6, 0.58, 0.55] }, t);
      for (const h of hits) if (t > h.t) emitSmoke(smokeBB, { origin: (tb) => shipToWorld(h.at?.[0] ?? 0, h.at?.[1] ?? form.F + 3, (h.at?.[2] ?? 1) * form.B * 0.3, motion.poseAt(tb), baseY, sc), start: h.t, n: 12, life: 12, size0: 4, size1: 30, rise: 3, wind, alpha: 0.85, seed: 77 + h.t, tint: [0.5, 0.48, 0.46] }, t);
      // gun smoke
      for (const [fi, f] of fires.entries()) {
        const age = t - f.t;
        if (age < 0 || age > 14) continue;
        for (const [ti, T] of S.levels[0].turrets.entries()) {
          if (f.turrets && !f.turrets.includes(ti)) continue;
          const m = muzzleWorld(T, 0, f.t);
          const aim = aimAt(f.t); const b = (turretBearing(T, aim) * DEG);
          const q = motion.poseAt(f.t);
          const dir = [Math.sin(q.h - (-b) * 1) * 0, 0, 0];
          const hb = q.h + (-b) * -1 * 0 + (-b);
          const d3 = [Math.sin(q.h - b), 0.1, Math.cos(q.h - b)];
          emitBurst(smokeBB, { at: m, t0: f.t, n: 10, life: 10, v: 26, dir: d3, cone: 0.35, drag: 1.4, size0: 3 * T.spec.s, size1: 22 * T.spec.s, alpha: 0.8, rise: 1.2, wind, seed: fi * 31 + ti, tint: (u) => [1.25, 1.12, 0.95], fadeOut: 0.35 }, t);
        }
      }
      if (p.explode) {
        const ex = p.explode, age = t - ex.t;
        if (age > 0) {
          const q = motion.poseAt(ex.t);
          const at0 = shipToWorld(ex.at ?? form.L * 0.18, form.F, 0, q, baseY, sc);
          const k = ex.size ?? 1;
          emitBurst(smokeBB, { at: at0, t0: ex.t, n: 150, life: 34, v: 115 * k, dir: [0, 1, 0], cone: 0.14, drag: 0.28, size0: 34 * k, size1: 120 * k, alpha: 1.0, rise: 5, wind, seed: 5, tint: (u) => [0.07 + u * 0.18, 0.068 + u * 0.17, 0.066 + u * 0.16], jitter: 2.5, fadeOut: 0.9, grow: 0.35 }, t);
          emitBurst(smokeBB, { at: at0, t0: ex.t + 0.2, n: 70, life: 30, v: 40 * k, dir: [0, 0.3, 0], cone: 1.1, drag: 0.5, size0: 30 * k, size1: 100 * k, alpha: 1.0, rise: 2.5, wind, seed: 6, tint: [0.09, 0.088, 0.085], jitter: 2, fadeOut: 0.88 }, t);
        }
      }
      smokeBB.end(cam);
    }
    // flashes, fires and sparks
    glowBB.begin();
    let flashI = 0;
    for (const f of fires) {
      const age = t - f.t;
      if (age < 0 || age > 0.45) continue;
      const k = Math.exp(-age * 9);
      flashI = Math.max(flashI, k);
      for (const [ti, T] of S.levels[0].turrets.entries()) {
        if (f.turrets && !f.turrets.includes(ti)) continue;
        for (let gi = 0; gi < T.muzzles.length; gi++) {
          const m = muzzleWorld(T, gi, t);
          const s0 = 9 * T.spec.s * (0.5 + k);
          glowBB.push(m[0], m[1], m[2], s0, k, 0.1, ti * 0.3 + gi * 0.11, 1.4, 0.9, 0.45);
          glowBB.push(m[0], m[1], m[2], s0 * 0.45, k, 0.1, 0.5, 2.2, 1.9, 1.4);
        }
      }
    }
    for (const bf of burning) {
      const wpos = shipToWorld(bf.at[0], bf.at[1], bf.at[2], pose, baseY + motionG.position.y, sc);
      for (let i = 0; i < 6; i++) { const a = t * 3 + i * 1.7; glowBB.push(wpos[0] + Math.sin(a) * 1.2, wpos[1] + ((t * 2.2 + i * 0.37) % 1) * 4 * (bf.size ?? 1), wpos[2] + Math.cos(a * 1.3) * 1.2, (2.5 + Math.sin(a * 2) * 0.8) * (bf.size ?? 1), 0.8, 0.3, i * 0.13, 1.3, 0.6, 0.2); }
      flashI = Math.max(flashI, 0.25 + 0.1 * Math.sin(t * 13));
    }
    for (const h of hits) {
      const age = t - h.t;
      if (age < 0 || age > 0.6) continue;
      const wpos = shipToWorld(h.at?.[0] ?? 0, h.at?.[1] ?? form.F + 2, (h.at?.[2] ?? 1) * form.B * 0.5, motion.poseAt(h.t), baseY, sc);
      const k = Math.exp(-age * 6);
      glowBB.push(wpos[0], wpos[1], wpos[2], 16 * k + 4, k, 0.1, 0.3, 1.5, 0.8, 0.35);
      flashI = Math.max(flashI, k * 1.5);
    }
    if (p.explode) {
      const age = t - p.explode.t;
      if (age > 0 && age < 6) {
        const q = motion.poseAt(p.explode.t);
        const at0 = shipToWorld(p.explode.at ?? form.L * 0.18, form.F, 0, q, baseY, sc);
        const k = Math.exp(-age * 1.1);
        for (let i = 0; i < 14; i++) { const up = Math.min(age * 60, 160) * ((i % 5) / 5 + 0.1); glowBB.push(at0[0] + Math.sin(i * 2.3) * 8, at0[1] + up, at0[2] + Math.cos(i * 1.7) * 8, (46 + (i % 4) * 14) * k * (p.explode.size ?? 1), k * (1 - (i % 5) * 0.12), 0.2, i * 0.1, 1.5, 0.75, 0.32); }
        flashI = Math.max(flashI, k * 3);
      }
    }
    glowBB.end(cam);
    if (flashLight) { flashLight.intensity = flashI * form.L * 60; flashLight.position.set(0, form.F + 8, 0); }
    // spray: bow spray under way in a seaway, hit columns, mine drops, explosion columns
    sprayBB.begin();
    const seaAmp = seaObj ? seaObj.params.amp : 0.3;
    if (pose.v > 3 && !uState) {
      const bow = shipToWorld(form.stemX(0) - 1, 1, 0, pose, baseY, sc);
      const slam = Math.max(0, Math.sin(t * 0.9 + (p.seed ?? 0)) * 1.4 - 0.4) * clamp(seaAmp, 0.2, 1.6) * clamp(pose.v / 10, 0, 1.5);
      if (slam > 0.02) for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t;
        const up = ((t * 1.7 + i * 0.13) % 1);
        sprayBB.push(bow[0] + Math.sin(a) * form.B * 0.4 * sc * up, bow[1] + up * 6 * slam * sc, bow[2] + Math.cos(a) * form.B * 0.4 * sc * up, (1.5 + up * 4) * sc * Math.sqrt(slam), 0.6 * slam * (1 - up), up, i * 0.07);
      }
    }
    if (uState && sinkG.position.y < -3 && pose.v > 0.5 && S.meta.periscope) {
      const pp = shipToWorld(S.meta.periscope[0], 0, 0, pose, baseY, sc);
      for (let i = 0; i < 10; i++) { const u = ((t * 1.3 + i * 0.1) % 1); sprayBB.push(pp[0] - Math.sin(pose.h) * u * 2.5 + Math.cos(pose.h) * (i % 2 ? 0.3 : -0.3) * u, 0.15 + u * 0.7 * (1 - u) * 2, pp[2] - Math.cos(pose.h) * u * 2.5, 0.35 + u * 0.6, 0.65 * (1 - u), u, i * 0.1); }
    }
    for (const h of hits) {
      if (h.kind !== "mine" && h.kind !== "torpedo") continue;
      const q = motion.poseAt(h.t);
      const at0 = shipToWorld(h.at?.[0] ?? 0, 0, (h.at?.[2] ?? 1) * form.B * 0.55, q, baseY, sc);
      emitBurst(sprayBB, { at: at0, t0: h.t, n: 70, life: 5, v: 42, dir: [0, 1, 0], cone: 0.16, drag: 0.4, gravity: 9.8, size0: 3, size1: 11, alpha: 0.9, seed: 13, floor: -1, fadeOut: 0.6 }, t);
      emitBurst(smokeBB || sprayBB, { at: [at0[0], at0[1] + 8, at0[2]], t0: h.t + 0.2, n: 16, life: 12, v: 10, dir: [0, 1, 0], cone: 0.6, drag: 0.5, size0: 6, size1: 34, alpha: 0.85, rise: 3, wind, seed: 17, tint: [0.3, 0.29, 0.28] }, t);
    }
    for (const md of mineDrops) emitBurst(sprayBB, { at: md.at, t0: md.t, n: 16, life: 1.6, v: 6, dir: [0, 1, 0], cone: 0.8, drag: 0.8, gravity: 9.8, size0: 0.6, size1: 1.6, alpha: 0.8, seed: 3 + md.t, floor: -0.5 }, t);
    sprayBB.end(cam);
    // mines rolling off
    if (mineMeshes && p.mines) {
      mineDrops.forEach((md, i) => { if (t > md.t) { M4.makeTranslation(0, -1000, 0); mineMeshes.setMatrixAt(i, M4); } });
      mineMeshes.instanceMatrix.needsUpdate = true;
    }
    // riding light reflections
    lamps.forEach((l, i) => { if (lampRefl[i]) { l.getWorldPosition(V1); lampRefl[i].set([V1.x, V1.y, V1.z], 0.45); } });
  };
  return pl;
};

// yacht sails from meta.sails (gaff mainsail and jibs), slightly bellied
function addSails(S, p) {
  const g = new THREE.Group();
  const mat = S.mats.sail;
  for (const sd of S.meta.sails) {
    let geo;
    if (sd.kind === "gaff") {
      const [mx, my] = sd.mast;
      const pts = [[mx - 0.3, sd.foot], [mx - 0.3, sd.head], [mx - sd.gaffLen * 0.9, sd.head + sd.gaffLen * 0.45], [mx - sd.boom, sd.foot + 0.6]];
      geo = quadSail(pts, 1.6);
    } else {
      geo = triSail(sd.tack, sd.head, sd.clew, 1.2);
    }
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    g.add(m);
  }
  S.levels.forEach((lv) => { if (lv.lod < 2) lv.group.add(g.clone()); else lv.group.add(g.clone()); });
}
function quadSail(pts, belly) {
  const nu = 8, nv = 10;
  const pos = [], idx = [];
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
    const u = j / nu, v = i / nv;
    const a = [lerp(pts[0][0], pts[1][0], v), lerp(pts[0][1], pts[1][1], v)];
    const b = [lerp(pts[3][0], pts[2][0], v), lerp(pts[3][1], pts[2][1], v)];
    const x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u);
    const z = Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.9 + 0.1) * belly;
    pos.push(x, y, z);
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function triSail(a, b, c, belly) {
  const n = 8, pos = [], idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
    const u = i / n, v = j / n, w = 1 - u - v;
    const x = a[0] * w + b[0] * u + c[0] * v, y = a[1] * w + b[1] * u + c[1] * v;
    pos.push(x, y, Math.sin(Math.PI * Math.min(1, v * 1.6)) * Math.sin(Math.PI * Math.min(1, u * 1.1)) * belly);
  }
  let k = 0; const row = [];
  for (let i = 0; i <= n; i++) { row.push(k); k += n - i + 1; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const a0 = row[i] + j, b0 = row[i + 1] + j, c0 = a0 + 1; idx.push(a0, b0, c0); if (j < n - i - 1) idx.push(b0, b0 + 1, c0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// strings of signal flags (dressed overall)
function addDress(S) {
  const f = S.form;
  const tops = S.meta.mastTops;
  const bow = [f.stemX(f.deckEdgeY(f.hl)), f.deckEdgeY(f.hl) + 1, 0], stern = [f.sternX(f.deckEdgeY(-f.hl)), f.deckEdgeY(-f.hl) + 1, 0];
  const chain = [bow, ...tops.slice().sort((a, b) => b[0] - a[0]), stern];
  const cols = [0xb3141e, 0xe4dcc8, 0x1b3a8a, 0xd8b030, 0x141414];
  const r = rng(5);
  const mats = cols.map((c) => M("nv_sig" + c, { color: c, roughness: 0.9, side: THREE.DoubleSide }));
  const geo = new THREE.PlaneGeometry(1.2, 0.9);
  const counts = cols.map(() => []);
  for (let s = 0; s < chain.length - 1; s++) {
    const a = chain[s], b = chain[s + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor(len / 2.2);
    for (let i = 1; i < n; i++) {
      const u = i / n, sag = 4 * u * (1 - u) * len * 0.03;
      counts[Math.floor(r() * cols.length)].push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag - 0.5, 0]);
    }
  }
  const g = new THREE.Group();
  counts.forEach((list, ci) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mats[ci], list.length);
    list.forEach((q, i) => { M4.makeTranslation(q[0], q[1], q[2]); im.setMatrixAt(i, M4); });
    g.add(im);
  });
  S.levels.forEach((lv) => lv.group.add(g.clone()));
}

// ---------------------------------------------------------------- PROPS.boat
// Ship's cutter / whaler / landing boat, rowed or packed with men. Actors can ride in it (seatParent).
// Options: kind ("cutter" transom stern | "whaler" double-ended), length, color, at, face, path, speed, start,
//   oars (default true), rowers (true: simple rowing figures), men (n seated soldiers), hat ("slouch"|"brodie"|
//   "cap"|"kabalak"|"fez"), rifles (true), rowing (true: animate the stroke), wake (default true when moving)
PROPS.boat = (p, ctx) => {
  const g = new THREE.Group();
  const L = p.length ?? (p.kind === "whaler" ? 8.2 : 9.2), B = L * 0.27;
  const hullG = openBoatGeo(L, B, p.kind || "cutter");
  const wood = M("nv_boatwood" + (p.color ?? 0x5a4a38), { color: p.color ?? 0x5a4a38, roughness: 0.7, pattern: "planks", patScale: 6, side: THREE.DoubleSide, lineW: 0.7 });
  const seaObj = findSea(ctx?.set);
  const hm = new THREE.Mesh(hullG, wood);
  if (seaObj) wood.userData.normalMat = wood.userData.normalMat || seaObj.clipNormalMaterial(0.7);
  hm.castShadow = true; hm.receiveShadow = true;
  g.add(hm);
  const P = new Parts();
  const D = B * 0.42;
  for (let i = 0; i < 5; i++) P.box("wood", -L * 0.32 + i * L * 0.16, D * 0.35, 0, 0.22, 0.05, B * 0.9);
  P.box("wood", L * 0.36, D * 0.35, 0, 0.8, 0.05, B * 0.5);
  const pb = P.build();
  for (const [k, geo] of pb.geos) { const m = new THREE.Mesh(geo, M("nv_thwart", { color: 0x6a563e, roughness: 0.75, pattern: "planks", patScale: 6 })); m.castShadow = true; g.add(m); }
  const oars = [];
  if (p.oars !== false) for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    const o = new THREE.Group();
    const loom = mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.2, 6), M("nv_oar", { color: 0x9a8a6a, roughness: 0.7 }), [0, 0, 0]);
    loom.rotation.z = Math.PI / 2; loom.position.x = sx * 1.4;
    const blade = mesh(new THREE.BoxGeometry(0.9, 0.02, 0.16), M("nv_oar", { color: 0x9a8a6a }), [sx * 3.2, 0, 0]);
    o.add(loom, blade);
    o.position.set(sx * B * 0.45, D * 0.95, L * 0.22 - i * L * 0.16);
    o.userData.side = sx;
    g.add(o); oars.push(o);
  }
  // men: seated soldiers (simple inked silhouettes) and rowers
  const men = p.men ?? 0;
  if (men > 0 || p.rowers) g.add(boatMen(L, B, men, p.rowers ? 8 : 0, p.hat || "slouch", p.rifles !== false, p.seed ?? 1, seaObj));
  const inner = new THREE.Group();
  inner.add(g);
  g.rotation.y = -Math.PI / 2;
  const root = new THREE.Group(); const motionG = new THREE.Group();
  root.add(motionG); motionG.add(inner);
  place(root, p);
  const motion = shipMotion(p);
  const wakeH = seaObj && p.wake !== false && motion.moving ? seaObj.addWake() : null;
  const hullL = L;
  return {
    object: root, seatParent: motionG, focus: [0, 0.8, 0],
    update(t, c) {
      const pose = motion.poseAt(t);
      root.position.set(pose.x, p.y ?? 0, pose.z); root.rotation.y = pose.h;
      const w = c?.set?.waveAt;
      if (w) {
        const fx = Math.sin(pose.h), fz = Math.cos(pose.h), sx = -Math.cos(pose.h), sz = Math.sin(pose.h);
        const hb = w(pose.x + fx * L * 0.4, pose.z + fz * L * 0.4, t), ha = w(pose.x - fx * L * 0.4, pose.z - fz * L * 0.4, t);
        const hs = w(pose.x + sx * B * 0.5, pose.z + sz * B * 0.5, t), hp = w(pose.x - sx * B * 0.5, pose.z - sz * B * 0.5, t);
        motionG.position.y = (hb + ha + hs + hp) / 4 + 0.05;
        motionG.rotation.set(-Math.atan2(hb - ha, L * 0.8), 0, -Math.atan2(hs - hp, B) * 0.8, "YXZ");
      }
      const row = p.rowing ?? motion.moving;
      oars.forEach((o) => {
        const ph = t * 2.4;
        o.rotation.y = row ? Math.sin(ph) * 0.45 * o.userData.side : 0.1 * o.userData.side;
        o.rotation.x = row ? Math.max(0, Math.cos(ph)) * 0.12 : 0;
        o.rotation.z = (row ? -0.18 + Math.max(0, -Math.cos(ph)) * 0.16 : -0.05) * o.userData.side;
      });
      if (wakeH) {
        const trk = [];
        let arc = 0, prev = null;
        for (let j = 0; j < WAKE_K; j++) { const q = motion.poseAt(t - WAKE_AGES[j]); const bx = q.x + Math.sin(q.h) * hullL * 0.5, bz = q.z + Math.cos(q.h) * hullL * 0.5; if (prev) arc += Math.hypot(bx - prev[0], bz - prev[1]); trk.push([bx, bz, arc, WAKE_AGES[j]]); prev = [bx, bz]; }
        wakeH.set(trk, trk[0][0], trk[0][1], pose.h, pose.v, hullL, B, 0.8, 1);
      }
    },
  };
};
function openBoatGeo(L, B, kind) {
  return cached(`nvopenboat${L}|${B}|${kind}`, () => {
    const D = B * 0.42;
    const form = hullForm({ L, B, T: D * 0.4, F: D * 0.6, sheerF: D * 0.4, sheerA: D * 0.28, bow: { type: "straight", rake: 0.35, forefoot: 0.5 }, stern: kind === "whaler" ? { type: "canoe", over: 0.3 } : { type: "transom", over: 0.2, transom: 0.6 }, entry: 0.42, run: kind === "whaler" ? 0.42 : 0.24, flare: 0.3, bilge: 2.2 });
    // open hull: side surfaces only (double-sided material shows the inside), a bottom boards floor
    const nu = 40, rows = [1, 0.8, 0.5, 0.2, 0, 0.3, 0.7, 1];
    const pos = [], idx = [];
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        for (let j = 0; j < rows.length; j++) {
          const y = j < 4 ? -rows[j] * form.T : rows[j] * form.deckEdgeY(form.xAt(u, form.F));
          const x = form.xAt(u, y), z = (B / 2) * form.planK(u) * form.secK(u, y);
          pos.push(x, y, s * z);
        }
      }
      const nr = rows.length;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nr - 1; j++) { const a = base + i * nr + j, b = a + nr, c = a + 1, d = b + 1; if (s > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const floor = new THREE.BoxGeometry(L * 0.72, 0.06, B * 0.55); floor.translate(0, -form.T * 0.45, 0);
    const gun = new THREE.BoxGeometry(L * 0.9, 0.08, 0.1);
    const parts = [[g, null], [floor, null]];
    for (const s of [-1, 1]) { const gg = gun.clone(); gg.translate(0, form.deckEdgeY(0) + 0.02, s * B * 0.46); parts.push([gg, null]); }
    if (kind !== "whaler") { const tr = new THREE.BoxGeometry(0.08, form.deckEdgeY(-L / 2) + form.T * 0.5, B * 0.56); tr.translate(form.sternX(0.2) + 0.1, (form.deckEdgeY(-L / 2) - form.T * 0.5) / 2, 0); parts.push([tr, null]); }
    return mergeGeos(parts);
  });
}
// seated men in a boat: torso, head, hat, rifle, instanced silhouettes
function boatMen(L, B, n, rowers, hat, rifles, seed, seaObj) {
  const g = new THREE.Group();
  const r = rng(seed);
  const cloth = M("nv_mencloth", { color: 0x4a4434, roughness: 0.95, rim: 1, lineW: 0.5 });
  const skin = M("nv_menskin", { color: 0x8a6a54, roughness: 0.85, lineW: 0.4 });
  const hatM = M("nv_menhat" + hat, { color: hat === "fez" ? 0x7a1e1e : hat === "cap" ? 0x2a2c34 : 0x5a5038, roughness: 0.9, lineW: 0.5 });
  const dark = M("nv_menrifle", { color: 0x2a2420, roughness: 0.6 });
  const torso = cached("nv_mantorso", () => { const t = new THREE.CylinderGeometry(0.2, 0.24, 0.62, 8); t.translate(0, 0.31, 0); const pk = new THREE.BoxGeometry(0.36, 0.4, 0.2); pk.translate(0, 0.35, -0.2); return mergeGeos([[t, null], [pk, null]]); });
  const head = cached("nv_manhead", () => { const h = new THREE.SphereGeometry(0.11, 10, 8); h.translate(0, 0.78, 0.02); return h; });
  const hatG = cached("nv_manhat" + hat, () => {
    if (hat === "brodie") { const h = new THREE.SphereGeometry(0.19, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); h.scale(1, 0.5, 1.05); h.translate(0, 0.84, 0.02); const b = new THREE.CylinderGeometry(0.21, 0.21, 0.015, 14); b.translate(0, 0.84, 0.02); return mergeGeos([[h, null], [b, null]]); }
    if (hat === "fez" || hat === "cap") { const h = new THREE.CylinderGeometry(0.09, 0.11, hat === "fez" ? 0.14 : 0.07, 10); h.translate(0, 0.9, 0.02); return h; }
    if (hat === "kabalak") { const h = new THREE.SphereGeometry(0.14, 10, 6); h.scale(1, 0.65, 1.1); h.translate(0, 0.88, 0.01); return h; }
    const c = new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10); c.translate(0, 0.92, 0.02); const b = new THREE.CylinderGeometry(0.26, 0.26, 0.015, 14); b.translate(0, 0.86, 0.02); return mergeGeos([[c, null], [b, null]]);
  });
  const rifle = cached("nv_manrifle", () => { const r2 = new THREE.CylinderGeometry(0.018, 0.022, 1.25, 5); r2.translate(0.16, 0.9, 0.15); r2.rotateX(-0.12); return r2; });
  const spots = [];
  const D = B * 0.42;
  const nMen = n + rowers;
  for (let i = 0; i < nMen; i++) {
    const row = Math.floor(i / 3), col = i % 3;
    const x = L * 0.34 - row * 0.85 - r() * 0.1, z = (col - 1) * B * 0.28 + (r() - 0.5) * 0.08;
    if (x < -L * 0.4) break;
    spots.push([x, z]);
  }
  const mk = (geo, mat) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    const o3 = new THREE.Object3D();
    spots.forEach(([x, z], i) => { o3.position.set(x, D * 0.35 - 0.05, z); o3.rotation.set(r() * 0.1 - 0.05, -Math.PI / 2 + (r() - 0.5) * 0.4, r() * 0.08 - 0.04); o3.scale.setScalar(0.96 + r() * 0.08); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); });
    im.castShadow = true; im.receiveShadow = true;
    return im;
  };
  g.add(mk(torso, cloth), mk(head, skin), mk(hatG, hatM));
  if (rifles) g.add(mk(rifle, dark));
  return g;
}

// ---------------------------------------------------------------- PROPS.tow
// A steam pinnace towing a string of boats packed with men (the Gallipoli landings).
// Options: at, face, path, speed, start, boats (default 4), men (per boat, default 26), hat, spacing (m), seed
PROPS.tow = (p, ctx) => {
  const n = p.boats ?? 4, sp = p.spacing ?? 16;
  const pin = PROPS.ship({ ...p, kind: "launch", smoke: p.smoke ?? "light", lod: 0 }, ctx);
  const motion = shipMotion(p);
  const boats = [];
  const group = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const b = PROPS.boat({ kind: "cutter", men: p.men ?? 24, hat: p.hat, oars: false, rowing: false, wake: i === n - 1, seed: (p.seed ?? 1) + i }, ctx);
    boats.push(b);
    group.add(b.object);
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  const ropes = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x1a1816 }));
  ropes.layers.set(1); ropes.frustumCulled = false;
  const holder = new THREE.Group();
  pin.object.add(new THREE.Group());
  let added = false;
  return {
    object: pin.object, seatParent: pin.seatParent, focus: pin.focus, boats,
    update(t, c) {
      pin.update(t, c);
      if (!added && pin.object.parent) { pin.object.parent.add(group, ropes); added = true; }
      const pa = lines.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const lag = (sp * (i + 1) + 6) / Math.max(0.5, p.speed ?? 3);
        const q = motion.poseAt(t - lag);
        boats[i].object.position.set(q.x, 0, q.z);
        boats[i].object.rotation.y = q.h;
        const bspec = { ...p, path: p.path, speed: p.speed, start: (p.start ?? 0) + lag };
        boats[i].update(t, c);
        boats[i].object.position.set(q.x, 0, q.z); boats[i].object.rotation.y = q.h;
        const prev = i === 0 ? motion.poseAt(t) : motion.poseAt(t - (sp * i + 6) / Math.max(0.5, p.speed ?? 3));
        const back = i === 0 ? 8 : 4.6;
        pa.set([prev.x - Math.sin(prev.h) * back, 0.8, prev.z - Math.cos(prev.h) * back, q.x + Math.sin(q.h) * 4.4, 0.7, q.z + Math.cos(q.h) * 4.4], i * 6);
      }
      lines.attributes.position.needsUpdate = true;
    },
  };
};

// ---------------------------------------------------------------- PROPS.searchlight
// A shore or ship searchlight with a volumetric beam, a spot light and a pool on the water.
// Options: at [x,y,z], sweep [[yaw,pitch],[yaw,pitch]] (deg), period, phase, color, power, target (prop id), light
PROPS.searchlight = (p, ctx) => {
  const seaObj = findSea(ctx?.set);
  let tgt = null;
  const rig = searchlightRig({ ...p, sea: seaObj, target: p.target ? (t) => { const o = ctx.props.get(p.target); if (!o) return [0, 0, 0]; o.object.getWorldPosition(V2); return [V2.x, V2.y + 6, V2.z]; } : null });
  const g = new THREE.Group();
  g.add(rig.object);
  const P = new Parts();
  const at = p.at || [0, 20, 0];
  P.cyl("paint", at[0], at[1] - 2.6, at[2], 0.9, 2.2, 10);
  const pb = P.build();
  for (const [k, geo] of pb.geos) g.add(new THREE.Mesh(geo, M("nv_slbase", { color: 0x3a3c3e, roughness: 0.6 })));
  return { object: g, focus: at, update(t) { rig.update(t); } };
};

// ---------------------------------------------------------------- PROPS.mine
// A moored or drifting contact mine (horned sphere). Options: at, depth (0 = awash), t (appears at t)
PROPS.mine = (p, ctx) => {
  const g = new THREE.Group();
  const m = M("nv_mine", { color: 0x1c1d1e, roughness: 0.5, metalness: 0.4 });
  g.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), m));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const h = mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.28, 6), m, [Math.cos(a) * 0.4, 0.28, Math.sin(a) * 0.4]); h.lookAt(Math.cos(a) * 2, 1.4, Math.sin(a) * 2); h.rotateX(Math.PI / 2); g.add(h); }
  const root = new THREE.Group(); root.add(g);
  place(root, p);
  return { object: root, focus: [0, 0, 0], update(t, c) { const w = c?.set?.waveAt; root.visible = t >= (p.t ?? -1); if (w) root.position.y = w(root.position.x, root.position.z, t) - (p.depth ?? 0.25); } };
};

// ---------------------------------------------------------------- SETS.deck
// On board: a deck position of a ship with the sea around it. The spot's floor is at y = 0 and the
// ship's bow points to +z (starboard −x), so actors at [x, z] near the origin stand on that deck.
// Options: ship (kind, default "dreadnought"), spot ("bridge"|"wing"|"quarterdeck"|"forecastle"|"waist"|
//   "boatdeck"|"cockpit"), time, weather, amp, wind, speed (m/s: the sea streams past, wake and smoke trail),
//   roll (deg, amplitude of the slow roll), others: [{kind, at:[x,z], face, speed, ...PROPS.ship options}],
//   plus the SETS.sea scenery options (coast, width, forts, horizon, anchorage, fogBanks, searchlights).
// Anchors: "bridge", "wing", "rail", "deck", "horizon".
SETS.deck = (s, ctx) => {
  const kind = kindOf(s.ship || "dreadnought");
  const speed = s.speed ?? 0;
  const seaSpec = { ...s, flow: [0, -speed] };
  const base = SETS.sea(seaSpec, ctx);
  const seaObj = base.sea;
  const S = buildShip({ kind, sea: seaObj, lod: 0, lit: s.time === "night" && !!SHIP_SPECS[kind].lights });
  const f = S.form, meta = S.meta;
  // pick the spot (ship-local)
  const br = meta.bridges.length ? meta.bridges[meta.bridges.length - 1] : { x: f.L * 0.2, y: f.deckEdgeY(f.L * 0.2), w: 6, wings: 6, d: 4, cab: null };
  const cabD = br.cab ? br.cab[0] + 0.3 : 0;
  const bx = br.x + cabD / 2 + 0.1;                    // centre of the open part of the compass platform
  // quarterdeck: open deck between the after turret (or superstructure) and the stern
  const aftT = Math.min(0, ...S.levels[0].turrets.map((T) => T.spec.x - T.spec.s * 5.5 - 1));
  const sternDeck = f.sternX(f.deckEdgeY(-f.hl)) + 2.5;
  const qx = aftT < 0 && aftT - sternDeck > 6 ? (aftT + sternDeck) / 2 : sternDeck + Math.min(12, f.L * 0.08);
  const spots = {
    bridge: [bx, br.y, 0], wing: [br.x + br.d * 0.12, br.y, (br.wings ?? br.w) / 2 - 1.2],
    quarterdeck: [qx, f.deckY(qx, 0), 0], forecastle: [f.hl * 0.8, f.deckY(f.hl * 0.8, 0), 0],
    waist: [0, f.deckY(0, f.B * 0.3), f.B * 0.3], boatdeck: meta.spots.boatdeck || [0, f.deckY(0), 0],
    cockpit: meta.spots.cockpit || [br.x, br.y, 0],
  };
  const spot = spots[s.spot || "bridge"] || spots.bridge;
  const [sx, sy, sz] = spot;
  // ship placed so the spot is at the origin: world = (−lz, ly, lx) + offset
  const holder = new THREE.Group();
  const motionG = new THREE.Group();
  holder.add(motionG);
  S.root.position.set(sz, -sy, -sx);
  motionG.add(S.root);
  base.group.add(holder);
  // the sea level is now at y = −sy
  seaObj.mesh.position.y = -sy;
  const waveAt0 = seaObj.waveAt;
  const detail = deckDetail(S, s.spot || "bridge", spot, seaObj);
  detail.position.copy(S.root.position);
  detail.rotation.copy(S.root.rotation);
  motionG.add(detail);
  const roll = (s.roll ?? (s.weather === "storm" ? 5 : 1.2)) * DEG;
  const wake = seaObj.addWake();
  // funnel smoke streaming aft
  const smokeBB = speed > 0.5 || s.smoke ? new Billboards(meta.funnels.length * 26, "smoke", { lit: 0x75716a, shade: 0x1a1918 }) : null;
  if (smokeBB) { smokeBB.uniforms.uFogColor.value.copy(base.fog.color); smokeBB.uniforms.uFogDensity.value = base.fog.density; base.group.add(smokeBB.mesh); }
  const toWorld = (lx, ly, lz) => [-lz + sz, ly - sy, lx - sx];
  const out = {
    ...base,
    waveAt: (x, z, t) => waveAt0(x, z, t) - sy,
    groundY: (x, z) => {
      const lx = z + sx, lz = sz - x;
      const onBridge = (s.spot || "bridge") === "bridge" || s.spot === "wing";
      if (onBridge && Math.abs(lx - br.x) < br.d * 0.5 + 0.3 && Math.abs(lz) < (br.wings ?? br.w) * 0.5 + 0.2) return 0;
      return f.deckY(lx, lz) - sy;
    },
    anchors: { bridge: toWorld(br.x, br.y + 1.6, 0), wing: toWorld(br.x, br.y + 1.6, br.w / 2 - 1), rail: toWorld(sx + 1, sy + 1.6, f.halfW(sx, f.deckEdgeY(sx)) - 0.8), deck: [0, 1.6, 0], horizon: [0, 2, -600] },
    update(t, c) {
      base.update(t, c);
      motionG.rotation.set(Math.sin(t * 0.37) * roll * 0.35, 0, Math.sin(t * 0.52 + 0.7) * roll, "YXZ");
      motionG.position.y = Math.sin(t * 0.41) * 0.15 * (s.amp ?? 0.6);
      setFlagTime(t, 1 + speed * 0.05);
      const bowZ = f.stemX(0) - sx, bowX = sz;
      const trk = WAKE_AGES.map((a, j) => [bowX, bowZ - speed * a, speed * a, a]);
      wake.set(trk, bowX, bowZ, 0, speed, f.stemX(0) - f.sternX(0), f.B, 1, 0, S.spec.hull.entry ?? 0.35, S.spec.hull.run ?? 0.3);
      if (smokeBB) {
        smokeBB.begin();
        meta.funnels.forEach((fn, i) => emitSmoke(smokeBB, { origin: (tb) => { const w = toWorld(fn.x, fn.y + 0.5, fn.z); return [w[0], w[1], w[2] - speed * (t - tb)]; }, n: 24, life: 14, size0: fn.r * 1.3, size1: fn.r * 8, rise: 5, riseTau: 2, wind: base.wind, spread: fn.r, alpha: 0.85, seed: i + 3, tint: (u) => [0.8 + u * 0.5, 0.8 + u * 0.5, 0.82 + u * 0.5] }, t));
        smokeBB.end(c?.camera);
      }
    },
  };
  // other ships in view
  for (const o of s.others || []) {
    const pr = PROPS.ship({ ...o, lod: o.lod }, { ...ctx, set: out, spec: ctx?.spec });
    base.group.add(pr.object);
    base._upd.push((t, c) => pr.update(t, { ...ctx, ...c, set: out }));
  }
  return out;
};

// fittings around the chosen deck position (bridge instruments, deck gear), built in ship-local metres
function deckDetail(S, spot, at, seaObj) {
  const f = S.form;
  const P = new Parts();
  const C = { P, lod: 0, form: f, meta: { funnels: [], muzzles: [], searchlights: [], casemates: [], hawse: [], flags: [], spots: {}, bridges: [], mastTops: [], yards: [] }, turrets: [] };
  const [x, y, z] = at;
  if (spot === "bridge" || spot === "wing") {
    const br = S.meta.bridges[S.meta.bridges.length - 1];
    // grating floor, binnacle, telegraphs, voice pipes, chart table, signal lamps, rail on the dodger
    P.box("wood", br.x, br.y - 0.02, 0, br.d - 0.2, 0.06, br.w - 0.2);
    P.cyl("brass", x + 0.8, y, 0, 0.22, 1.0, 12, 0.18);
    P.add("brass", new THREE.SphereGeometry(0.3, 14, 10), TRS(x + 0.8, y + 1.15, 0));
    P.cyl("dark", x + 0.8, y + 1.3, 0, 0.2, 0.16, 12, 0.08);
    for (const zz of [-1.4, 1.4]) { P.cyl("brass", x + 0.2, y, zz, 0.14, 0.95, 10); P.cyl("brass", x + 0.2, y + 0.95, zz, 0.24, 0.3, 14); P.cyl("dark", x + 0.2, y + 1.1, zz + Math.sign(zz) * 0.02, 0.2, 0.02, 14); }
    for (let i = 0; i < 6; i++) { const zz = -2.2 + i * 0.9; P.cyl("brass", x + br.d / 2 - 0.45, y, zz, 0.05, 1.05, 8); P.add("brass", new THREE.CylinderGeometry(0.1, 0.06, 0.16, 10), TRS(x + br.d / 2 - 0.45, y + 1.12, zz)); }
    P.box("wood", x - br.d * 0.3, y, -2.2, 1.1, 0.95, 0.8);
    P.box("wood", x - br.d * 0.3, y + 0.95, -2.2, 1.2, 0.05, 0.9, 0.12, 0, 0);
    // signal lamps on the wings, a flag locker and a pelorus
    for (const zz of [-1, 1]) { const zw = zz * ((br.wings ?? br.w) / 2 - 0.6); P.cyl("brass", br.x + br.d * 0.3, y + 1.2, zw, 0.05, 0.3, 6); P.cyl("dark", br.x + br.d * 0.3, y + 1.5, zw, 0.16, 0.34, 10); P.cyl("brass", br.x + br.d * 0.1, y, zw * 0.8, 0.12, 1.05, 10); P.cyl("brass", br.x + br.d * 0.1, y + 1.05, zw * 0.8, 0.22, 0.08, 14); }
    P.box("wood", br.x - br.d / 2 + 0.4, y, 2.1, 0.7, 1.1, 1.6);
    for (let i = 0; i < 4; i++) P.box("dark", br.x - br.d / 2 + 0.76, y + 0.2 + i * 0.22, 2.1, 0.02, 0.08, 1.4);
    P.box("wood", br.x + br.d / 2 - 0.05, y + 1.34, 0, 0.18, 0.06, br.w - 0.2);
    for (const zz of [-1, 1]) P.box("wood", br.x, y + 1.34, zz * (br.w / 2 - 0.05), br.d, 0.06, 0.16);
    P.box("dark", x - br.d * 0.3 - 0.4, y + 0.98, -2.2, 0.4, 0.02, 0.5);
  } else {
    // deck gear near the spot: bollards, a hatch, ready-use lockers, lifebuoy and the rail
    for (const dx of [-6, 6]) for (const s2 of [-1, 1]) { const hw = f.halfW(x + dx, f.deckEdgeY(x + dx)) - 0.8; const yy = f.deckY(x + dx, s2 * hw); P.cyl("dark", x + dx - 0.3, yy, s2 * hw, 0.18, 0.55, 10); P.cyl("dark", x + dx + 0.3, yy, s2 * hw, 0.18, 0.55, 10); }
    P.box("dark", x - 3, f.deckY(x - 3, 0), 0, 2.2, 0.5, 1.8);
    P.box("paint", x + 3, f.deckY(x + 3, 0), -2, 1.2, 0.8, 0.7);
    P.cyl("paint", x - 8, f.deckY(x - 8, 0), 0, 0.9, 0.9, 14, 0.75);
  }
  // a stanchion rail in geometry along the deck edge near the spot
  const x0 = x - 16, x1 = x + 16;
  for (const s2 of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const xx = lerp(x0, x1, i / 8), yy = f.deckEdgeY(xx); pts.push([xx, yy, s2 * (f.halfW(xx, yy) - 0.12)]); }
    if (spot !== "bridge" && spot !== "wing") { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; const n = 3; for (let k = 0; k < n; k++) { const u = k / n; P.box("paint", lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), 0.05, 1.05, 0.05); } for (const hh of [1.05, 0.55]) P.rod("paint", [a[0], a[1] + hh, a[2]], [b[0], b[1] + hh, b[2]], 0.025, 0.025, 5); } }
  }
  const b = P.build();
  const mats = S.mats;
  const g = new THREE.Group();
  for (const [k, geo] of b.geos) { const m = new THREE.Mesh(geo, mats[k] || mats.paint); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;
  inner.add(g);
  return inner;
}
