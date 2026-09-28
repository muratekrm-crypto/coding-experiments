// Exterior sets: streets, cities, trenches, battlefields, sea, coast, desert,
// snow, forest, squares, stations, sky.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, mesh } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { building, streetBlock, skyline, lampPost } from "./architecture.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import "./vehicles.js";
import "./crowd.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";

// ---------------------------------------------------------------- shared lighting rig
function lightRig(group, s, o = {}) {
  const time = s.time || "day";
  const weather = s.weather || "clear";
  const night = time === "night";
  const low = time === "dusk" || time === "dawn";
  const overcast = ["overcast", "rain", "snow", "fog", "storm"].includes(weather);
  const sunDir = new THREE.Vector3(...(s.sunDir || (night ? [-0.4, 0.55, -0.6] : low ? [time === "dusk" ? 0.8 : -0.8, 0.14, -0.6] : [0.55, 0.7, 0.45]))).normalize();
  const sunColor = night ? 0x8fa8e0 : low ? (time === "dusk" ? 0xffa060 : 0xffc090) : overcast ? 0xd8dce0 : 0xfff0d8;
  const sunPower = night ? (s.moon ?? 1.4) : overcast ? 1.6 : low ? 3.2 : (s.sun ?? 4.6);
  const sun = new THREE.DirectionalLight(sunColor, sunPower);
  const span = o.shadowSpan ?? 60;
  sun.position.copy(sunDir).multiplyScalar(150).add(new THREE.Vector3(...(o.center || [0, 0, 0])));
  sun.target.position.set(...(o.center || [0, 0, 0]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 10, far: 400 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(night ? 0x2a3656 : overcast ? 0x9aa0a8 : low ? 0x8a7a8a : 0x9ab0c8, night ? 0x0a0a0c : 0x3a3024, night ? 0.35 : overcast ? 0.9 : 0.55);
  group.add(hemi);
  const skyMesh = skyFor(time, weather, { sunDir: sunDir.toArray() });
  group.add(skyMesh);
  const fogColor = new THREE.Color(night ? 0x0c1018 : low ? (time === "dusk" ? 0x4a3a3a : 0x6a6260) : overcast ? 0x8a8e92 : 0xa8aeb4);
  const density = s.fogDensity ?? (weather === "fog" ? 0.03 : overcast ? 0.012 : night ? 0.01 : 0.006);
  return {
    sun, hemi, sky: skyMesh,
    fog: new THREE.FogExp2(fogColor, density),
    grade: s.grade || (night ? "night" : low ? time : weather === "snow" ? "snow" : overcast ? "overcast" : "day"),
    rimDir: [-sunDir.x, 0.35, -sunDir.z],
    rimColor: night ? [0.5, 0.62, 0.95] : low ? [1.0, 0.72, 0.5] : [1.0, 0.95, 0.85],
    fogDensity: density, fogColor: fogColor.toArray(),
    fx: weather === "rain" || weather === "storm" ? [{ type: "rain" }] : weather === "snow" ? [{ type: "snow" }] : [],
  };
}
function finish(group, rig, extra = {}) {
  return {
    group, fog: rig.fog, grade: rig.grade, rimDir: rig.rimDir, rimColor: rig.rimColor, rimAmt: 0.7,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity },
    fx: [...rig.fx, ...(extra.fx || [])],
    ...extra,
  };
}

// ---------------------------------------------------------------- street
const STREET_STYLE = { sarajevo: "sarajevo", vienna: "vienna", london: "london", paris: "paris", petrograd: "petrograd", berlin: "berlin", istanbul: "ottoman", jerusalem: "arab", belgrade: "sarajevo", village: "village" };
SETS.street = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const style = STREET_STYLE[s.style] || s.style || "vienna";
  const river = !!s.river;
  const blk = streetBlock({ style, night, length: s.length ?? 140, roadW: s.roadW ?? 14, sides: river ? ["north"] : ["north", "south"], shops: s.shops ?? true, signs: s.signs, seed: s.seed ?? 11, lampEvery: s.lampEvery });
  group.add(blk);
  if (river) {
    // embankment, river and far bank (Sarajevo's Appel Quay on the Miljacka)
    const wallM = M("embank", { color: 0x8a8272, roughness: 0.9, pattern: "stone", patScale: 1.6 });
    group.add(mesh(new THREE.BoxGeometry(200, 3.2, 1.2), wallM, [0, -1.4, 8.6]));
    group.add(mesh(new THREE.BoxGeometry(200, 0.35, 1.5), M("embtop", { color: 0x9a9284 }), [0, 0.2, 8.6]));
    const w = sea({ size: 400, amp: 0.05, chop: 0.4, deep: 0x1c2422, shallow: 0x3a4a44, sky: night ? 0x1a2230 : 0x8a9aa0, fogDensity: 0.004 });
    w.mesh.position.set(0, -2.6, 0);
    w.mesh.layers.set(1);
    group.add(w.mesh);
    group.userData.water = w;
    const far = streetBlock({ style, night, length: s.length ?? 140, roadW: 10, sides: ["south"], shops: false, seed: (s.seed ?? 11) + 3, lamps: false });
    far.position.set(0, 0, 32);
    group.add(far);
    if (s.bridge) {
      // stone arch bridge crossing the river at x = s.bridge
      const bx = s.bridge;
      const bm = M("bridge", { color: 0x9a8e78, roughness: 0.9, pattern: "stone", patScale: 1.8 });
      group.add(mesh(new THREE.BoxGeometry(8, 1.0, 26), bm, [bx, 0.3, 21]));
      for (let i = 0; i < 4; i++) group.add(mesh(new THREE.CylinderGeometry(2.6, 2.6, 7.6, 16, 1, false, 0, Math.PI), bm, [bx, -0.4, 12 + i * 6.2], [90, 90, 0]));
      group.add(mesh(new THREE.BoxGeometry(0.4, 0.8, 26), bm, [bx - 3.8, 1.2, 21]));
      group.add(mesh(new THREE.BoxGeometry(0.4, 0.8, 26), bm, [bx + 3.8, 1.2, 21]));
    }
  }
  const rig = lightRig(group, { sunDir: s.time === "day" ? [0.85, 0.55, 0.3] : undefined, ...s }, { shadowSpan: 50 });
  if (night) rig.hemi.intensity = 0.4;
  return finish(group, rig, {
    update(t) { const w = group.userData.water; if (w) w.update(t); },
    anchors: { street: [0, 1.6, 0] },
  });
};

// ---------------------------------------------------------------- city panorama
SETS.city = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const city = s.city || "istanbul";
  const waterCities = { istanbul: true, london: true, petrograd: true, paris: false, washington: false };
  const sky2 = skyline(city, { night, hill: city === "istanbul" ? 30 : 0, dist: s.dist ?? 360, seed: s.seed ?? 4 });
  group.add(sky2);
  let w = null;
  if (waterCities[city] !== false) {
    w = sea({ size: 3000, amp: city === "istanbul" ? 0.35 : 0.12, chop: 0.8, deep: 0x0e1820, shallow: 0x2a3a44, sky: night ? 0x1a2230 : 0x8a9aa8, fogDensity: 0.0022, sunDir: s.sunDir });
    w.mesh.layers.set(1);
    group.add(w.mesh);
  } else {
    const t = terrain({ size: 1200, seg: 120, kind: "fields", color: 0x5a5444 });
    group.add(t.mesh);
  }
  const rig = lightRig(group, s, { shadowSpan: 300, center: [0, 0, -400] });
  rig.fog.density = s.fogDensity ?? (night ? 0.0022 : 0.0016);
  return finish(group, rig, { waveAt: w?.waveAt, update(t) { w && w.update(t); }, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 900 } });
};

// ---------------------------------------------------------------- trench
const ARMY_BAGS = { british: 0x8a7a58, french: 0x8a8268, german: 0x7a7258, ottoman: 0x9a8a62, russian: 0x7a7258, italian: 0x8a8268, anzac: 0x9a8a62, austrian: 0x7a7258, american: 0x8a7a58 };
function zigzag(len = 80, step = 7, amp = 2.2) {
  const pts = [];
  for (let x = -len / 2, i = 0; x <= len / 2; x += step, i++) pts.push([x, (i % 2 ? amp : -amp) * 0.5]);
  return pts;
}
SETS.trench = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 3);
  const path = s.path || zigzag(90, 7, 2.2);
  const craters = [];
  for (let i = 0; i < (s.craters ?? 60); i++) { const x = (r() - 0.5) * 140, z = -6 - r() * 80; craters.push({ x, z, r: 1.5 + r() * 4, d: 0.8 + r() * 1.6 }); }
  for (let i = 0; i < 10; i++) craters.push({ x: (r() - 0.5) * 140, z: 8 + r() * 30, r: 1.5 + r() * 3, d: 0.6 + r() });
  const hf = heightFn("moor", { amp: 0.6, craters, trenches: [{ pts: path, w: 1.3, d: 2.2, parapet: 0.55 }] });
  const mud = s.snow ? 0xd8dce0 : s.season === "summer" ? 0x6e6248 : 0x5e5040;
  const near = terrain({ size: 70, seg: 280, height: hf, color: mud, pattern: "plaster", patScale: 0.8, hatch: 1.1 });
  group.add(near.mesh);
  const far = terrain({ size: 700, seg: 140, height: (x, z) => (Math.abs(x) < 34 && Math.abs(z) < 34 ? hf(x, z) - 0.6 : hf(x, z)), color: mud });
  far.mesh.position.y = -0.02;
  group.add(far.mesh);
  // revetments: planks and wattle on both trench walls; duckboards on the floor
  const plankM = M("revet", { color: 0x5a4632, roughness: 0.9, pattern: "planks", patScale: 3 });
  const plankG = cached("plank", () => box(1.0, 0.18, 0.06, 0.01));
  const duckG = cached("duck", () => box(0.6, 0.06, 1.1, 0.01));
  const planks = [], ducks = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(ang), nz = -Math.sin(ang);
    for (let d = 0.5; d < len; d += 1.0) {
      const x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
      const floorY = hf(x, z);
      for (const side of [-1, 1]) for (let k = 0; k < 9; k++) planks.push([x + nx * side * 0.66, floorY + 0.15 + k * 0.2, z + nz * side * 0.66, ang + Math.PI / 2 + (r() - 0.5) * 0.06]);
      ducks.push([x, floorY + 0.05, z, ang]);
    }
  }
  const o3 = new THREE.Object3D();
  const pInst = new THREE.InstancedMesh(plankG, plankM, planks.length);
  planks.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set((r() - 0.5) * 0.08, a, (r() - 0.5) * 0.05); o3.scale.set(1, 1, 1); o3.updateMatrix(); pInst.setMatrixAt(i, o3.matrix); });
  pInst.castShadow = pInst.receiveShadow = true; group.add(pInst);
  const dInst = new THREE.InstancedMesh(duckG, M("duckboard", { color: 0x6a5238, pattern: "planks", patScale: 5 }), ducks.length);
  ducks.forEach(([x, y, z, a], i) => { o3.position.set(x, y, z); o3.rotation.set(0, a, 0); o3.updateMatrix(); dInst.setMatrixAt(i, o3.matrix); });
  dInst.receiveShadow = true; group.add(dInst);
  // sandbag parapets along the front lip
  const bagG = cached("sandbag", () => box(0.52, 0.16, 0.3, 0.07));
  const bagM = M("sandbag" + (ARMY_BAGS[s.army] ?? 0x8a7a58), { color: ARMY_BAGS[s.army] ?? 0x8a7a58, roughness: 1, hatch: 1.3 });
  const bags = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const nx = Math.cos(ang), nz = -Math.sin(ang);
    for (let d = 0.2; d < len; d += 0.48) for (const side of [-1]) for (let k = 0; k < 3; k++) {
      const x = ax + ((bx - ax) * d) / len + nx * side * 1.0, z = az + ((bz - az) * d) / len + nz * side * 1.0;
      bags.push([x, hf(x, z) + 0.05 + k * 0.15, z, ang + Math.PI / 2]);
    }
  }
  const bInst = new THREE.InstancedMesh(bagG, bagM, bags.length);
  bags.forEach(([x, y, z, a], i) => { o3.position.set(x + (r() - 0.5) * 0.05, y, z); o3.rotation.set((r() - 0.5) * 0.1, a + (r() - 0.5) * 0.2, (r() - 0.5) * 0.1); o3.updateMatrix(); bInst.setMatrixAt(i, o3.matrix); });
  bInst.castShadow = bInst.receiveShadow = true; group.add(bInst);
  // wire belts in no-man's-land, stumps and dead trees
  for (const zz of s.wire ?? [-9, -14, -40, -46]) group.add(barbedWire([[-60, zz], [-20, zz + 1.5], [20, zz - 1], [60, zz + 0.5]], { y: hf(0, zz) - 0.1 }));
  group.add(forest({ n: s.trees ?? 26, kinds: ["dead", "stump"], area: [-70, -90, 70, -8], heightAt: hf, seed: 7 }));
  const rig = lightRig(group, s, { shadowSpan: 40 });
  const fx = [{ type: "fog", size: 260, y: s.fogY ?? -1.2, opacity: s.fogAmount ?? (s.time === "night" ? 0.25 : 0.3), color: s.time === "night" ? 0x3a4250 : 0x9a9a96 }];
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 260, span: 500, glow: s.time === "night" ? 1.2 : 0.3 });
  return finish(group, rig, { groundY: hf, fx, anchors: { trench: [0, hf(0, 0) + 1.6, 0], nml: [0, 1.5, -25] } });
};

// ---------------------------------------------------------------- battlefield / no-man's-land
SETS.battlefield = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 8);
  const craters = [];
  for (let i = 0; i < (s.craters ?? 160); i++) craters.push({ x: (r() - 0.5) * 220, z: (r() - 0.5) * 220, r: 1.5 + r() * 5, d: 0.8 + r() * 2 });
  const hf = heightFn(s.terrain || "moor", { amp: 1, craters, flatten: s.flatten || [] });
  const mud = s.snow ? 0xd8dce0 : s.desert ? 0xb8a07a : 0x5e5242;
  const t = terrain({ size: 260, seg: 260, height: hf, color: mud, hatch: 1.1 });
  group.add(t.mesh);
  const far = terrain({ size: 1400, seg: 120, height: (x, z) => hf(x, z) - (Math.hypot(x, z) < 120 ? 0.8 : 0), color: mud });
  far.mesh.position.y = -0.05;
  group.add(far.mesh);
  for (const zz of s.wire ?? [-12, 16]) group.add(barbedWire([[-80, zz], [-30, zz + 2], [20, zz - 1], [80, zz + 1]], { y: hf(0, zz) }));
  group.add(forest({ n: s.trees ?? 40, kinds: s.treeKinds || ["dead", "stump"], area: [-110, -110, 110, 110], heightAt: hf, seed: 12, clear: s.clear }));
  const rig = lightRig(group, s, { shadowSpan: 70 });
  const fx = [{ type: "fog", size: 300, y: 0.2, opacity: s.fogAmount ?? 0.28, color: s.time === "night" ? 0x3a4250 : 0x9a9894 }];
  if (s.gunline !== false) fx.push({ type: "gunline", dist: 300, span: 600, glow: s.time === "night" ? 1.2 : 0.3 });
  if (s.smoke !== false) for (let i = 0; i < 4; i++) fx.push({ type: "smoke", at: [(r() - 0.5) * 120, 0, -40 - r() * 60], n: 50, size1: 900, life: 12, opacity: 0.55 });
  return finish(group, rig, { groundY: hf, fx });
};

// ---------------------------------------------------------------- sea (with optional straits)
SETS.sea = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const rig = lightRig(group, s, { shadowSpan: 200 });
  const w = sea({ size: 4000, amp: s.amp ?? (s.weather === "storm" ? 1.6 : 0.7), chop: s.chop ?? 1, deep: night ? 0x060c14 : 0x142230, shallow: night ? 0x1a2838 : 0x3a5064, sky: night ? 0x1a2436 : s.time === "dusk" ? 0x8a6a5a : 0x8a9aa8, sunDir: rig.sun.position.clone().normalize().toArray(), sunColor: night ? 0xaec4ff : 0xffe6c0, fogColor: rig.fogColor ? new THREE.Color(...rig.fogColor) : 0x2a3038, fogDensity: s.fogDensity ?? 0.0018 });
  w.mesh.layers.set(1);
  group.add(w.mesh);
  if (s.coast) {
    // hills on both sides (the Dardanelles narrows) or one side
    const sides = s.coast === "both" ? [-1, 1] : [s.coast === "left" ? -1 : 1];
    for (const sx of sides) {
      const hf = (x, z) => { const d = sx * x - (s.width ?? 700) / 2; return d < 0 ? -8 : Math.min(120, d * 0.35) * (0.6 + 0.4 * Math.sin(z * 0.004 + sx)) + (Math.sin(x * 0.02) + Math.cos(z * 0.013)) * 6; };
      const t = terrain({ size: 3000, seg: 160, height: hf, color: 0x6a624a, pattern: "plaster", patScale: 0.2 });
      group.add(t.mesh);
      if (s.forts) for (let i = 0; i < 3; i++) { const fx2 = sx * ((s.width ?? 700) / 2 + 40), fz = -300 + i * 250; group.add(mesh(new THREE.BoxGeometry(40, 10, 30), M("fort", { color: 0x8a8068, pattern: "stone", patScale: 0.5 }), [fx2, hf(fx2, fz) + 4, fz])); }
    }
  }
  rig.fog.density = s.fogDensity ?? (night ? 0.0022 : 0.0014);
  return finish(group, rig, { waveAt: w.waveAt, update(t) { w.update(t); }, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 1200 } });
};

// ---------------------------------------------------------------- coast (Gallipoli beaches and cliffs)
SETS.coast = (s, ctx) => {
  const group = new THREE.Group();
  const hf = heightFn("cliffs", { shoreZ: s.shoreZ ?? 0, amp: s.amp ?? 1, gullyX: s.gullyX ?? 10 });
  const t = terrain({ size: 420, seg: 300, height: hf, color: 0x8a7a5a, pattern: "plaster", patScale: 0.5, hatch: 1.1 });
  t.mesh.position.z = -140;
  // shift the height function accordingly
  const hf2 = (x, z) => hf(x, z + 140);
  t.mesh.position.z = 0;
  group.add(t.mesh);
  // scrub on the slopes
  group.add(forest({ n: s.scrub ?? 400, kinds: ["olive"], area: [-200, -200, 200, -12], heightAt: hf, seed: 21, scale: 0.35, shadows: false }));
  const rig = lightRig(group, s, { shadowSpan: 80 });
  const w = sea({ size: 3000, amp: 0.35, chop: 0.7, deep: s.time === "night" ? 0x060c14 : 0x1a2c3a, shallow: 0x3a5864, sky: s.time === "dawn" ? 0x9a8a8a : 0x8a9aa8, sunDir: rig.sun.position.clone().normalize().toArray(), fogDensity: 0.002 });
  w.mesh.position.y = -0.4;
  w.mesh.layers.set(1);
  group.add(w.mesh);
  return finish(group, rig, { groundY: hf, waveAt: (x, z, tt) => w.waveAt(x, z, tt) - 0.4, update(tt) { w.update(tt); } });
};

// ---------------------------------------------------------------- desert
SETS.desert = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 6);
  const flat = s.terrain === "flat";
  const flattenList = [{ x: 0, z: 0, r: s.clearing ?? 40, y: 0 }];
  const hf = heightFn(flat ? "fields" : "dunes", { amp: flat ? 0.4 : 1, flatten: flattenList });
  const t = terrain({ size: 900, seg: 220, height: hf, color: s.sand ?? 0xc0a47a, pattern: "plaster", patScale: 0.4, hatch: 0.9 });
  group.add(t.mesh);
  if (s.palms) group.add(forest({ n: s.palms, kinds: ["palm"], area: s.palmArea || [-120, -160, 120, -30], heightAt: hf, seed: 9 }));
  if (s.river) {
    const w = sea({ size: 900, amp: 0.05, chop: 0.3, deep: 0x2a3a34, shallow: 0x5a6a5a, sky: 0x9aa4a8, fogDensity: 0.002 });
    w.mesh.scale.set(1, 1, 0.08);
    w.mesh.position.set(0, -0.6, s.riverZ ?? -40);
    w.mesh.layers.set(1);
    group.add(w.mesh);
  }
  if (s.town) for (let i = 0; i < (s.town.n ?? 14); i++) {
    const b = building({ style: "arab", w: 6 + r() * 8, d: 6 + r() * 8, seed: 40 + i, night: s.time === "night", floors: 1 + Math.floor(r() * 2) });
    b.position.set((s.town.x ?? 0) + (r() - 0.5) * (s.town.spread ?? 80), 0, (s.town.z ?? -90) + (r() - 0.5) * 40);
    b.rotation.y = (r() - 0.5) * 0.4;
    group.add(b);
  }
  if (s.arch) {
    // the great arch of Ctesiphon (Taq Kasra): a brick facade pierced by a parabolic vault
    const am = M("taq", { color: 0xb49a70, roughness: 0.95, pattern: "bricks", patScale: 0.6 });
    const arch = new THREE.Group();
    const face = new THREE.Shape();
    face.moveTo(-40, 0); face.lineTo(28, 0); face.lineTo(28, 34); face.lineTo(-40, 34); face.lineTo(-40, 0);
    const hole = new THREE.Path();
    hole.moveTo(-12.5, 0);
    for (let i = 0; i <= 24; i++) { const u = i / 24; const x = -12.5 + 25 * u; const y = 29 * (1 - Math.pow(2 * u - 1, 2)); hole.lineTo(x, Math.max(0.01, y)); }
    hole.lineTo(12.5, 0);
    face.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(face, { depth: 6, bevelEnabled: false, curveSegments: 4 });
    arch.add(mesh(fg, am, [0, 0, 0]));
    // blind arcades on the facade
    for (let r2 = 0; r2 < 4; r2++) for (let c = 0; c < 6; c++) { const x = -38 + c * 4.2; if (x > -14) continue; arch.add(mesh(new THREE.BoxGeometry(2.2, 4.2, 0.6), M("taqniche", { color: 0x6a5a42 }), [x + 1.4, 4 + r2 * 7.5, 6.1])); }
    // the vault running back
    const vault = new THREE.Group();
    for (let k = 0; k < 10; k++) {
      const ring = new THREE.Shape();
      ring.moveTo(-14.5, 0);
      for (let i = 0; i <= 20; i++) { const u = i / 20; ring.lineTo(-14.5 + 29 * u, 32 * (1 - Math.pow(2 * u - 1, 2))); }
      for (let i = 20; i >= 0; i--) { const u = i / 20; ring.lineTo(-12.5 + 25 * u, 29 * (1 - Math.pow(2 * u - 1, 2)) + 0.01); }
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 3.6, bevelEnabled: false, curveSegments: 2 });
      vault.add(mesh(rg, M("taqin", { color: 0xa88e66, pattern: "bricks", patScale: 0.6 }), [0, 0, -k * 3.6]));
    }
    arch.add(vault);
    arch.position.set(...(s.arch.at || [0, 0, -120]));
    arch.rotation.y = (s.arch.face ?? 0) * DEG;
    group.add(arch);
  }
  if (s.railway) {
    const railM = M("rail", { color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 });
    for (const sx of [-0.72, 0.72]) group.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 900), railM, [s.railway.x ?? 0 + sx, 0.25, 0]));
    const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 0.25), M("sleeper", { color: 0x4a3a2a }), 900);
    const o3 = new THREE.Object3D();
    for (let i = 0; i < 900; i++) { o3.position.set(s.railway.x ?? 0, 0.12, -450 + i); o3.updateMatrix(); sleepers.setMatrixAt(i, o3.matrix); }
    group.add(sleepers);
  }
  const rig = lightRig(group, { ...s, sun: s.sun ?? 5.5 }, { shadowSpan: 80 });
  rig.fog.color.set(s.time === "night" ? 0x0c1018 : 0xc8b898);
  rig.fog.density = s.fogDensity ?? 0.004;
  return finish(group, rig, { groundY: hf, grade: s.grade || (s.time === "night" ? "night" : s.time === "dusk" || s.time === "dawn" ? s.time : "desert"), gradeOverride: { fogColor: rig.fog.color.toArray(), fogDensity: rig.fog.density }, fx: s.dust === false ? [] : [{ type: "ash", color: 0xd8c8a0, opacity: 0.25, n: 800 }] });
};

// ---------------------------------------------------------------- snow / mountains (Caucasus, Alps)
SETS.snow = (s, ctx) => {
  const group = new THREE.Group();
  const hf0 = heightFn("mountains", { amp: s.amp ?? 1 });
  const base = hf0(0, 0);
  const hf = (x, z) => { const d = Math.hypot(x, z); const k = Math.min(1, d / 60); return lerp(base + noise1(x * 0.1) * 0.3, hf0(x, z), k * k) - base; };
  const t = terrain({ size: 1600, seg: 260, height: hf, color: 0xdfe4ea, pattern: "plaster", patScale: 0.3, hatch: 1.2 });
  group.add(t.mesh);
  group.add(forest({ n: s.trees ?? 300, kinds: ["pine"], area: [-300, -500, 300, 120], heightAt: hf, seed: 31, clear: [[0, 0, 25]] }));
  const rig = lightRig(group, { ...s, weather: s.weather ?? "snow" }, { shadowSpan: 70 });
  rig.fog.color.set(s.time === "night" ? 0x1a2230 : 0xb8c0cc);
  rig.fog.density = s.fogDensity ?? (s.weather === "clear" ? 0.004 : 0.018);
  return finish(group, rig, { groundY: hf, grade: s.grade || (s.time === "night" ? "night" : "snow"), gradeOverride: { fogColor: rig.fog.color.toArray(), fogDensity: rig.fog.density } });
};

// ---------------------------------------------------------------- forest clearing (Compiègne, Argonne, Tannenberg)
SETS.forest = (s, ctx) => {
  const group = new THREE.Group();
  const hf = heightFn("fields", { amp: 0.4, flatten: [{ x: 0, z: 0, r: 30, y: 0 }] });
  const t = terrain({ size: 600, seg: 160, height: hf, color: s.snow ? 0xd8dce0 : 0x4a4a36, pattern: "plaster", patScale: 0.5 });
  group.add(t.mesh);
  group.add(forest({ n: s.trees ?? 500, kinds: s.kinds || ["oak", "poplar", "pine"], area: [-160, -160, 160, 160], heightAt: hf, seed: 17, clear: [[0, 0, s.clearing ?? 22], ...(s.clearings || [])] }));
  if (s.rails) {
    const railM = M("rail", { color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 });
    for (const rz of s.rails) {
      for (const sx of [-0.72, 0.72]) group.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 300), railM, [rz + sx, 0.25, 0]));
      const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 0.25), M("sleeper", { color: 0x4a3a2a }), 300);
      const o3 = new THREE.Object3D();
      for (let i = 0; i < 300; i++) { o3.position.set(rz, 0.12, -150 + i); o3.updateMatrix(); sleepers.setMatrixAt(i, o3.matrix); }
      group.add(sleepers);
    }
  }
  const rig = lightRig(group, s, { shadowSpan: 50 });
  return finish(group, rig, { groundY: hf, fx: s.mist === false ? [] : [{ type: "fog", size: 260, y: 0.3, opacity: 0.3, color: s.time === "night" ? 0x3a4250 : 0xa8aca8 }] });
};

// ---------------------------------------------------------------- public square (rallies, revolutions)
SETS.square = (s, ctx) => {
  const group = new THREE.Group();
  const style = STREET_STYLE[s.style] || s.style || "berlin";
  const night = s.time === "night";
  const size = s.size ?? 90;
  group.add(mesh(new THREE.PlaneGeometry(size * 3, size * 3), M("squarepave", { color: 0x7a746a, pattern: "stone", patScale: 1.6 }), [0, 0, 0], [-90, 0, 0]));
  for (let side = 0; side < 3; side++) {
    let x = -size / 2;
    let i = 0;
    while (x < size / 2) {
      const w = 12 + (i % 3) * 4;
      const b = building({ style, w, d: 16, seed: 70 + side * 20 + i, night, floors: style === "petrograd" ? 3 : undefined });
      const ang = [0, Math.PI / 2, -Math.PI / 2][side];
      const px = side === 0 ? x + w / 2 : side === 1 ? -size / 2 - 2 : size / 2 + 2;
      const pz = side === 0 ? -size / 2 - 2 : x + w / 2;
      b.position.set(px, 0, pz); b.rotation.y = ang;
      group.add(b);
      x += w; i++;
    }
  }
  if (s.monument !== false) {
    const mm = M("monument", { color: 0x8a8478, pattern: "stone" });
    group.add(mesh(new THREE.CylinderGeometry(1.4, 1.8, 26, 16), mm, [0, 13, -size * 0.15]));
    group.add(mesh(new THREE.BoxGeometry(6, 3, 6), mm, [0, 1.5, -size * 0.15]));
  }
  for (let i = 0; i < 8; i++) { const lp = lampPost({ lit: night }); lp.position.set(-size / 2 + 6 + i * (size - 12) / 7, 0, size * 0.25); group.add(lp); }
  const rig = lightRig(group, s, { shadowSpan: 60 });
  return finish(group, rig, {});
};

// ---------------------------------------------------------------- railway station
SETS.station = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  group.add(mesh(new THREE.PlaneGeometry(400, 400), M("stationground", { color: 0x4a4640, pattern: "plaster" }), [0, 0, 0], [-90, 0, 0]));
  group.add(mesh(new THREE.BoxGeometry(8, 1.0, 160), M("platform", { color: 0x8a847a, pattern: "tiles", patScale: 1.2 }), [-6, 0.5, 0]));
  const railM = M("rail", { color: 0x3a3a3a, metalness: 0.6, roughness: 0.4 });
  for (const rx of [0, 6]) for (const sx of [-0.72, 0.72]) group.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 300), railM, [rx + sx, 0.25, 0]));
  const iron = M("stationiron", { color: 0x2a2e30, metalness: 0.4, roughness: 0.5 });
  for (let i = 0; i < 12; i++) { group.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 9, 8), iron, [-9.5, 4.5, -66 + i * 12])); group.add(mesh(new THREE.CylinderGeometry(0.15, 0.2, 9, 8), iron, [9, 4.5, -66 + i * 12])); }
  const roof = new THREE.CylinderGeometry(12, 12, 150, 24, 1, true, -Math.PI / 2 + 0.35, Math.PI - 0.7);
  roof.rotateX(Math.PI / 2);
  group.add(mesh(roof, M("stationroof", { color: 0x4a5050, side: THREE.DoubleSide, pattern: "panels", patScale: 0.5 }), [0, 5, 0]));
  for (let i = 0; i < 8; i++) { const lp = lampPost({ lit: night, power: 4 }); lp.position.set(-3.5, 1.0, -56 + i * 16); group.add(lp); }
  const rig = lightRig(group, { ...s, weather: s.weather ?? "overcast" }, { shadowSpan: 40 });
  return finish(group, rig, { fx: [{ type: "steam", at: [0, 2, 20], n: 40, life: 6, size1: 500, opacity: 0.35 }] });
};

// ---------------------------------------------------------------- sky (aerial combat, zeppelins)
SETS.sky = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const ground = terrain({ size: 6000, seg: 120, kind: "fields", color: night ? 0x1a1c20 : 0x5a5e46, amp: 3 });
  ground.mesh.position.y = -(s.altitude ?? 900);
  group.add(ground.mesh);
  if (night && s.city) {
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(2, 6, 4), glowMaterial(0xffb060, 6), 1500);
    const o3 = new THREE.Object3D(); const r = rng(5);
    for (let i = 0; i < 1500; i++) { o3.position.set((r() - 0.5) * 1800, -(s.altitude ?? 900) + 2, (r() - 0.5) * 1800 - 400); o3.updateMatrix(); lights.setMatrixAt(i, o3.matrix); }
    lights.layers.set(1);
    group.add(lights);
  }
  // cloud banks as large soft billboards
  const rig = lightRig(group, s, { shadowSpan: 200 });
  rig.fog.density = s.fogDensity ?? 0.0009;
  const fx = [{ type: "smoke", at: [0, -60, -500], n: 90, life: 40, loop: true, spread: 900, rise: 0.4, size0: 3000, size1: 5000, opacity: night ? 0.35 : 0.55, color0: night ? 0x2a3040 : 0xd8dce0, color1: night ? 0x1a2030 : 0xeef0f4, wind: 0.8 }];
  return finish(group, rig, { fx, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 2000 } });
};
