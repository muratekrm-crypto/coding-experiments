// Landscapes: the Gallipoli coast and ridges, deserts, snow and mountains, forests and open
// country, and the sky for aerial scenes. Builders live in lands-*.js; this file wires the sets.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached, ellipsoid, merge, tube } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, MAT, mesh, place, textTexture } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import { lightRig, finish } from "./rig.js";
import { rng, clamp, lerp, ease, smoothstep, DEG, noise1, catmull, fbm2, noise2 } from "./util.js";
import { skyline, building } from "./architecture.js";
import {
  farPlane, setSky, setFog, wideSun, scatterPoints, instances, bushGeometry, rockGeometry, foliageMat, rockMat,
  distantRidge, col, mix3, surfLine, carveTrenches, sunFor, LAND_SKY, scrubRings,
} from "./lands-kit.js";
import { anzac, helles, ridge, suvla, gallipoliPaint, scrubDensity, sphinxMesh, seddulbahirFort, pier, stores, dugouts, shipSilhouette } from "./lands-gallipoli.js";

// ---------------------------------------------------------------- shared: atmosphere for land sets
// Sky dome tinted to the fog, fog density, sun aimed for a wide terrain; returns the sky palette used.
function landAtmos(group, rig, s, o = {}) {
  const time = s.time || "day";
  const wx = s.weather || "clear";
  let key = time === "night" ? "night" : time;
  if (["overcast", "rain", "snow", "fog"].includes(wx)) key = time === "night" ? "night" : wx === "fog" ? "fog" : "overcast";
  if (wx === "storm") key = time === "night" ? "night" : "storm";
  const pal = { ...LAND_SKY[key], ...(o.palette?.[key] || {}), ...(s.sky || {}) };
  setSky(group, rig, { ...pal, radius: o.skyRadius ?? 2600, gain: pal.gain ?? 1 });
  setFog(rig, s.fogColor ?? pal.fog, s.fogDensity ?? o.fogDensity ?? 0.001);
  if (pal.hemi && !s.keepFill) { rig.hemi.color.set(pal.hemi[0]); rig.hemi.groundColor.set(pal.hemi[1]); rig.hemi.intensity = pal.hemi[2] * (s.fillScale ?? 1); }
  if (pal.sunPower && !s.sun) rig.sun.intensity = pal.sunPower;
  return { pal, key };
}

// ---------------------------------------------------------------- coast (Gallipoli beaches, cliffs and ridges)
// Options:
//   place: "anzac" (Arıburnu / Anzac Cove, North Beach and the Sphinx; default) | "helles" ("seddulbahir", "vbeach":
//          V Beach below the old fort) | "ridge" ("chunuk", "conkbayiri", "sari bair": the crest, sea far below) |
//          "suvla" (flat shore and the salt lake)
//   time: dawn (default) | day | dusk | night · weather: clear | overcast | rain | storm | fog
//   sunDir [x, y, z] (toward the sun) · fogDensity · fogColor · sky {top, mid, bottom, ...} · far (camera far plane)
//   amp (relief scale, 1) · scrub (maquis amount 0..2, default 1) · clay (bare scarps 0..1.5)
//   ships: number of warships / transports offshore, or [{kind: battleship|dreadnought|destroyer|transport, at: [x, z], face}]
//   smoke (funnel smoke on the ships, default true) · waves (sea amplitude, 0.28)
//   piers: true | [[x, z, length, face]] · stores: true | [[x, z, n]] · dugouts: true | [[x, z, face]]
//   fort (Seddülbahir fort, default true at helles) · intact (fort undamaged) · village (houses behind the fort)
//   trench: [[x, z], ...] a shallow trench carved along the ground (ridge scenes) · focus [x, z]
// Anchors: beach, sea, cove, sphinx, fort, ridge, summit, farm, strait
const PLACE = { anzac: "anzac", ariburnu: "anzac", cove: "anzac", northbeach: "anzac", helles: "helles", seddulbahir: "helles", vbeach: "helles", wbeach: "helles", ridge: "ridge", chunuk: "ridge", conkbayiri: "ridge", sari: "ridge", saribair: "ridge", baby700: "ridge", suvla: "suvla", anafarta: "suvla" };
SETS.coast = (s, ctx) => {
  const place = PLACE[String(s.place || "anzac").toLowerCase().replace(/[^a-z0-9]/g, "")] || "anzac";
  const T = { anzac, helles, ridge, suvla }[place](s);
  const time = s.time || "dawn";
  const night = time === "night";
  const group = new THREE.Group();
  let hf = T.hf;
  if (s.trench) hf = carveTrenches(hf, [{ pts: s.trench, w: 1.1, d: s.trenchDepth ?? 1.3, parapet: 0.45 }]);
  const ter = terrain({ height: hf, extent: T.extent, detail: s.detail || T.detail, step: s.step ?? T.step ?? 4, growth: 0.06, paint: gallipoliPaint({ ...T, hf }, { ...s, focus: s.focus || T.focus, nearR: place === "ridge" ? 160 : 240 }), castShadow: true, patScale: 0.4, hatch: 1.15, lineW: 0.5 });
  group.add(ter.mesh);
  const H = ter.heightAt;
  const focus = s.focus || T.focus;
  const r = rng(s.seed ?? 5);

  // maquis: bushes near the focus, clumps further out (rings of decreasing detail)
  const dens = scrubDensity({ ...T }, { amount: s.scrub ?? 1 });
  const leaf = foliageMat("gal-leaf", { patScale: 2.6 });
  const tone = (p) => { const k = 0.75 + p.r * 0.5; const dry = fbm2(p.x * 0.02, p.z * 0.02) > 0.2 ? 1 : 0; return dry ? [0.085 * k, 0.08 * k, 0.045 * k] : [0.05 * k, 0.06 * k, 0.03 * k]; };
  const ridgeScrub = place === "ridge";
  group.add(scrubRings({
    heightAt: H, focus, box: [T.detail[0] - 150, T.detail[1] - 250, T.detail[2] + 150, T.detail[3]], density: dens, material: leaf, color: tone, seed: 21,
    rings: [
      { r: 42, spacing: ridgeScrub ? 1.7 : 2.4, geos: [bushGeometry(1, 2, 1, 0.7, 0.35), bushGeometry(2, 3, 1, 0.8, 0.35)], scale: (p) => { const k = ridgeScrub ? 0.5 + p.r * 0.8 : 0.7 + p.r * 1.1; return [k * 1.3, k * 0.8, k * 1.3]; } },
      { r: 240, spacing: 5, geos: [bushGeometry(3, 2, 0, 0.7, 0.3), bushGeometry(4, 3, 0, 0.9, 0.3)], scale: (p) => { const k = 1.1 + p.r * 1.5; return [k * 1.3, k * 0.75, k * 1.3]; }, shadows: true },
      { spacing: 13, geos: [bushGeometry(5, 1, 0, 0.6, 0.3), bushGeometry(6, 1, 0, 0.6, 0.3)], scale: (p) => { const k = 3 + p.r * 3; return [k * 1.2, k * 0.6, k * 1.2]; }, tilt: 0.3, sink: -0.3, density: 0.9 },
    ],
  }));
  const [dx0, dz0, dx1, dz1] = T.detail;
  // stones and boulders on the bare scarps and under the headlands
  const rocks = scatterPoints({ area: [dx0, dz0, dx1, dz1], spacing: 7, heightAt: H, seed: 23,
    density: (x, z, y, ny) => (s.rocks ?? 1) * (y > T.W + 0.3 && ny < 0.75 && ny > 0.45 ? 0.12 : y > T.W - 1 && y < T.W + 0.8 ? 0.05 : 0) });
  group.add(instances(rocks, [rockGeometry(1, 0), rockGeometry(2, 0, 0.6), rockGeometry(3, 1)], rockMat("gal-rock"), { scale: (p) => 0.6 + p.r * p.r * 2.8, color: (p) => { const k = 0.7 + p.r * 0.4; return [0.14 * k, 0.125 * k, 0.1 * k]; }, sink: -0.25, seed: 6 }));

  const anchors = { beach: [focus[0], H(focus[0], focus[1]) + 1.6, focus[1]] };
  // landmarks
  if (place === "anzac") {
    const sph = sphinxMesh();
    sph.position.set(T.sphinx.x, T.hf(T.sphinx.x, T.sphinx.z) - 34, T.sphinx.z);
    sph.rotation.y = -0.35;
    group.add(sph);
    anchors.sphinx = [T.sphinx.x, sph.position.y + 60, T.sphinx.z];
    anchors.cove = [0, 1.5, T.shoreZ(0)];
    anchors.ridge = [100, H(100, -420) + 2, -420];
  }
  if (place === "helles" && s.fort !== false) {
    const fort = seddulbahirFort({ intact: s.intact });
    fort.position.set(T.fort.x, H(T.fort.x, T.fort.z) - 0.3, T.fort.z);
    fort.rotation.y = -0.15;
    group.add(fort);
    anchors.fort = [T.fort.x, fort.position.y + 10, T.fort.z];
    if (s.village !== false) for (let i = 0; i < 7; i++) {
      const x = T.fort.x - 40 + (r() - 0.5) * 160, z = T.fort.z - 120 - r() * 110;
      const b = building({ style: "village", w: 6 + r() * 5, d: 6 + r() * 4, seed: 70 + i, floors: 1 + (r() < 0.3 ? 1 : 0), night });
      b.position.set(x, H(x, z) - 0.2, z); b.rotation.y = (r() - 0.5) * 0.6 + Math.PI; group.add(b);
    }
  }
  if (place === "ridge") {
    anchors.ridge = [0, 1.6, 0]; anchors.summit = [0, 1.6, 0];
    anchors.farm = [-260, H(-260, 520) + 2, 520];
    anchors.strait = [600, -120, -5200];
  }
  // beach works
  const pierList = s.piers === true ? (place === "helles" ? [[-60, T.shoreZ(-60) - 6, 70, 0], [120, T.shoreZ(120) - 6, 55, 8]] : [[-40, T.shoreZ(-40) - 8, 60, -4], [110, T.shoreZ(110) - 8, 48, 6], [-250, T.shoreZ(-250) - 8, 52, -10]]) : s.piers || [];
  for (const [x, z, len, face] of pierList) group.add(pier([x, z], len, { face, y: T.W + 1.3 }));
  if (s.stores) group.add(stores(s.stores === true ? [[-30, T.shoreZ(-30) - 14, 40], [60, T.shoreZ(60) - 12, 30], [150, T.shoreZ(150) - 13, 30]] : s.stores, H));
  if (s.dugouts) {
    const list = s.dugouts === true ? [] : s.dugouts;
    if (s.dugouts === true) for (let i = 0; i < 46; i++) {
      const x = -260 + r() * 460;
      const zz = T.shoreZ(x) - (T.beachW ? T.beachW(x) : 12) - 4 - r() * 50;
      const ny = (() => { const e = 1.5; const dx = H(x + e, zz) - H(x - e, zz), dz = H(x, zz + e) - H(x, zz - e); return (2 * e) / Math.hypot(dx, 2 * e, dz); })();
      if (ny < 0.45) continue;
      list.push([x, zz, 0]);
    }
    group.add(dugouts(list, H));
  }

  // lights, sky, fog
  const sunDir = s.sunDir || sunFor(time, place === "ridge" ? { dawn: [0.3, 0.09, -1], day: [0.5, 1.1, -0.4], dusk: [-0.25, 0.07, 1], night: [0.3, 0.6, 0.6] } : { dawn: [0.28, 0.1, -1], day: [0.55, 1.1, -0.25], dusk: [-0.2, 0.08, 1], night: [-0.3, 0.6, 0.55] });
  const rig = lightRig(group, { ...s, time, sunDir }, {});
  const center = place === "ridge" ? [0, 0, 60] : [focus[0], 30, focus[1] - 120];
  wideSun(rig, center, place === "ridge" ? 260 : 330, 1200);
  const { pal } = landAtmos(group, rig, { ...s, time }, { fogDensity: place === "ridge" ? 0.00042 : place === "suvla" ? 0.0008 : 0.00095 });

  // the sea (water.js) and the surf line
  const sunV = rig.sun.position.clone().sub(rig.sun.target.position).normalize();
  // the sun's glitter only when the sun (or moon) stands over the sea
  const glint = smoothstep(-0.1, 0.35, sunV.z);
  const w = sea({
    size: s.seaSize ?? 4200, amp: s.waves ?? (s.weather === "storm" ? 1.1 : 0.28), chop: s.weather === "storm" ? 1.2 : 0.75,
    deep: pal.seaDeep ?? 0x1a2830, shallow: pal.seaShallow ?? 0x3e5058,
    sky: pal.seaSky ?? pal.mid, sunDir: sunV.toArray(), sunColor: new THREE.Color(pal.sunColor ?? 0xffe0b0).multiplyScalar(glint).getHex(),
    fogColor: rig.fog.color.getHex(), fogDensity: rig.fog.density,
  });
  w.mesh.position.set(focus[0], T.W, (T.shoreZ ? T.shoreZ(focus[0]) : 0) + (s.seaSize ?? 4200) / 2 - 150);
  w.mesh.layers.set(1);
  group.add(w.mesh);
  const shore = [];
  if (T.shoreZ && place !== "ridge") for (let x = dx0 - 400; x <= dx1 + 400; x += 3) shore.push([x, T.shoreZ(x)]);
  const surf = shore.length ? surfLine(shore, T.W, { width: 4, opacity: 0.55, color: night ? 0x6a7890 : 0xd8d6cc, heightAt: (x, z) => Math.max(T.W + 0.09, H(x, z) + 0.04), fogColor: rig.fog.color.getHex(), fogDensity: rig.fog.density }) : null;
  if (surf) group.add(surf.object);
  anchors.sea = [focus[0], T.W + 2, (T.shoreZ ? T.shoreZ(focus[0]) : 0) + 400];

  // ships offshore
  const fx = [];
  const shipsSpec = Array.isArray(s.ships) ? s.ships : Array.from({ length: s.ships ?? (place === "anzac" || place === "helles" ? 4 : place === "ridge" ? 6 : 3) }, (_, i) => ({ kind: ["battleship", "transport", "battleship", "destroyer", "transport", "dreadnought"][i % 6] }));
  const baseZ = T.shoreZ ? T.shoreZ(focus[0]) : 2200;
  shipsSpec.forEach((sp, i) => {
    const { mesh: sm, funnels } = shipSilhouette(sp.kind || "battleship", 3 + i);
    const x = sp.at ? sp.at[0] : focus[0] + (i % 2 ? 1 : -1) * (180 + i * 230) + (r() - 0.5) * 200;
    const z = sp.at ? sp.at[1] : baseZ + (place === "ridge" ? 900 : 700) + i * 260 + r() * 300;
    sm.position.set(x, T.W - 0.2, z);
    sm.rotation.y = ((sp.face ?? (r() < 0.5 ? 90 : -90) + (r() - 0.5) * 50)) * DEG;
    group.add(sm);
    if (s.smoke !== false && (sp.smoke ?? true)) for (const f of funnels.slice(0, 1)) {
      const p = new THREE.Vector3(...f).applyEuler(sm.rotation).add(sm.position);
      fx.push({ type: "funnel", at: p.toArray(), n: 24, life: 26, rise: 3, spread: 12, size0: 9000, size1: 42000, wind: 1.6, opacity: night ? 0.35 : 0.5, color0: night ? 0x0a0c10 : 0x3a3a3c, color1: night ? 0x1a1e26 : pal.fogShip ?? 0x7a7672, seed: 11 + i });
    }
  });

  // distant land: Imbros on the horizon from the ridge, the Asian shore from Helles
  if (place === "ridge") {
    group.add(distantRidge({ dist: 5200, h: 260, base: T.W - 40, a0: Math.PI - 0.55, a1: Math.PI - 0.1, color: pal.fogFar ?? pal.fog, seed: 3, freq: 3 }));
    group.add(distantRidge({ dist: 5300, h: 220, base: -140, a0: -0.9, a1: 0.9, color: pal.fogFar ?? pal.fog, seed: 8, freq: 6 }));
    // the Dardanelles: a thin strip of light water between the hills to the east
    const strait = new THREE.Mesh(new THREE.PlaneGeometry(9000, 700), new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.strait ?? pal.mid).multiplyScalar(1.05), fog: true }));
    strait.rotation.x = -Math.PI / 2; strait.position.set(0, -150, -5000); strait.layers.set(1); group.add(strait);
  } else if (place === "helles") {
    group.add(distantRidge({ dist: 3800, h: 70, base: T.W - 30, a0: 0.9, a1: 1.9, color: pal.fogFar ?? pal.fog, seed: 4, freq: 4 }));
  } else {
    group.add(distantRidge({ dist: 3600, h: 90, base: T.W - 30, a0: 1.25, a1: 2.1, color: pal.fogFar ?? pal.fog, seed: 6, freq: 4 }));
  }

  const setFar = farPlane(s.far ?? (place === "ridge" ? 6500 : 4200));
  return finish(group, rig, {
    groundY: H, waveAt: (x, z, t) => w.waveAt(x, z, t) + T.W, anchors,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? 700, ...(pal.grade || {}) },
    fx: [...fx, ...(s.dust ? [{ type: "dust", n: 300 }] : [])],
    update(t, c) { setFar(c); w.update(t); surf && surf.update(t); },
  });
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
  const rig = lightRig(group, s, { shadowSpan: 50 });
  return finish(group, rig, { groundY: hf, fx: s.mist === false ? [] : [{ type: "fog", size: 260, y: 0.3, opacity: 0.3, color: s.time === "night" ? 0x3a4250 : 0xa8aca8 }] });
};

// ---------------------------------------------------------------- sky (aerial combat, zeppelins)
SETS.sky = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const ground = terrain({ size: 6000, seg: 120, kind: "fields", color: night ? 0x1a1c20 : 0x5a5e46, amp: 3 });
  ground.mesh.position.y = -(s.altitude ?? 900);
  group.add(ground.mesh);
  const rig = lightRig(group, s, { shadowSpan: 200 });
  rig.fog.density = s.fogDensity ?? 0.0009;
  return finish(group, rig, { gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 2000 } });
};
