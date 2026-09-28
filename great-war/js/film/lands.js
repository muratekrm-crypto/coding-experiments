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
  distantRidge, col, mix3, surfLine, carveTrenches, sunFor, LAND_SKY, scrubRings, shrubGeometry, canopy, vcMat, hazeBand, polyDist, smoothNormals, mergeGeos,
} from "./lands-kit.js";
import { dunes, plain, lava, wadi, hills, desertPaint, taqKasra, tomb, mudTown, railway, station, wells, terraceWalls } from "./lands-desert.js";
import { caucasus, isonzo, carpathians, kocatepe, mountainPaint, barrier } from "./lands-mountains.js";
import { country, roadDist, countryPaint, wheatGeometry, haystack, church, sidings } from "./lands-country.js";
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
  if (s.fogColor != null) pal.fog = s.fogColor;
  setSky(group, rig, { ...pal, bottom: pal.fog, radius: o.skyRadius ?? 2600, gain: pal.gain ?? 1 });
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
  const leaf = foliageMat("gal-leaf", { patScale: 2.6, lineW: 0.25 });
  const tone = (p) => { const k = 0.8 + p.r * 0.45; const dry = fbm2(p.x * 0.02, p.z * 0.02) > 0.2 ? 1 : 0; return dry ? [0.085 * k, 0.082 * k, 0.055 * k] : [0.06 * k, 0.068 * k, 0.042 * k]; };
  const ridgeScrub = place === "ridge";
  // the maquis carpet near the focus
  const cov = (x, z) => {
    const e = 1.5; const y = H(x, z);
    const dx = H(x + e, z) - H(x - e, z), dz = H(x, z + e) - H(x, z - e);
    const ny = (2 * e) / Math.hypot(dx, 2 * e, dz);
    const d = dens(x, z, y, ny);
    return smoothstep(0.22, 0.52, d * (0.6 + 0.55 * noise2(x * 0.16 + 4.4, z * 0.16 - 2.1)) + 0.1 * noise2(x * 0.5, z * 0.5));
  };
  const scrubTone = (x, z, lump, ny) => { const dry = fbm2(x * 0.02, z * 0.02) > 0.2 ? 1 : 0; const k = 0.55 + 0.6 * lump; return dry ? [0.085 * k, 0.08 * k, 0.05 * k] : [0.055 * k, 0.066 * k, 0.036 * k]; };
  const cp = canopy({ heightAt: H, cover: cov, focus, height: ridgeScrub ? 0.65 : 0.95, near: ridgeScrub ? 60 : 75, far: ridgeScrub ? 260 : 320, step: 0.6, color: scrubTone,
    material: vcMat("gal-canopy", { pattern: "plaster", patScale: 2.4, hatch: 1.6, lineW: 0.5, paint: 0.3 }) });
  group.add(cp.mesh);
  group.add(scrubRings({
    heightAt: H, focus, box: [T.detail[0] - 150, T.detail[1] - 250, T.detail[2] + 150, T.detail[3]], density: dens, material: leaf, color: tone, seed: 21,
    rings: [
      { r: 60, spacing: 4.5, density: 0.35, geos: [shrubGeometry(1, 6), shrubGeometry(2, 5), shrubGeometry(3, 7)], scale: (p) => { const k = ridgeScrub ? 1.0 + p.r * 0.9 : 1.2 + p.r * 1.2; return [k * 1.3, k * 0.9, k * 1.3]; } },
      { r: 260, spacing: 6, density: 0.6, geos: [shrubGeometry(4, 3), shrubGeometry(5, 4)], scale: (p) => { const k = 1.8 + p.r * 2; return [k * 1.4, k * 0.7, k * 1.4]; }, shadows: true },
      { spacing: 12, geos: [shrubGeometry(6, 3), shrubGeometry(7, 2)], scale: (p) => { const k = 4 + p.r * 4; return [k * 1.2, k * 0.5, k * 1.2]; }, tilt: 0.3, sink: -0.3, density: 0.9 },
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
    size: s.seaSize ?? (place === "ridge" ? 12000 : 4200), amp: s.waves ?? (s.weather === "storm" ? 1.1 : place === "ridge" ? 0.12 : 0.28), chop: s.weather === "storm" ? 1.2 : 0.75,
    deep: pal.seaDeep ?? 0x1a2830, shallow: pal.seaShallow ?? 0x3e5058,
    sky: pal.seaSky ?? pal.mid, sunDir: sunV.toArray(), sunColor: new THREE.Color(pal.sunColor ?? 0xffe0b0).multiplyScalar(glint).getHex(),
    fogColor: rig.fog.color.getHex(), fogDensity: rig.fog.density,
  });
  w.mesh.position.set(focus[0], T.W, (T.shoreZ ? T.shoreZ(focus[0]) : 0) + (s.seaSize ?? (place === "ridge" ? 12000 : 4200)) / 2 - 150);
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
      const dd = Math.hypot(p.x - focus[0], p.z - focus[1]);
      const fog = 1 - Math.exp(-Math.pow(rig.fog.density * dd, 2));
      const c0 = new THREE.Color(night ? 0x0a0c10 : 0x3a3a3c).lerp(rig.fog.color, fog * 0.9), c1 = new THREE.Color(night ? 0x1a1e26 : 0x7a7672).lerp(rig.fog.color, fog * 0.9);
      fx.push({ type: "funnel", at: p.toArray(), n: 24, life: 26, rise: 3, spread: 12, size0: 9000, size1: 42000, wind: 1.6, opacity: (night ? 0.35 : 0.5) * (1 - fog * 0.6), color0: c0.getHex(), color1: c1.getHex(), seed: 11 + i });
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
    groundY: H, groundProps: true, waveAt: (x, z, t) => w.waveAt(x, z, t) + T.W, anchors,
    meterPoint: s.meter === "subject" ? undefined : [focus[0], H(focus[0], focus[1]) + 90, focus[1] + 40], fill: pal.fill, lightScale: pal.lightScale,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? 700, ...(pal.grade || {}) },
    fx: [...fx, ...(s.dust ? [{ type: "dust", n: 300 }] : [])],
    update(t, c) { setFar(c); w.update(t); surf && surf.update(t); },
  });
};

// ---------------------------------------------------------------- desert
// Options:
//   terrain: "dunes" (Sinai; default) | "flat" / "plain" (Mesopotamia) | "lava" (Hejaz harrat) | "wadi" (rocky gorge,
//            Wadi Itm) | "hills" (Palestine: terraced limestone hills)
//   time: day (default) | dawn | dusk | night · weather: clear | dust (haze, dust in the air) | storm (sandstorm)
//   sunDir · sun (sun power) · fogDensity · fogColor · sky {...} · grade · far · seed · clearing (flat pad radius)
//   amp (relief) · wind (dune orientation, degrees) · wavelength (dune spacing, m) · sand (dune colour, hex)
//   river: true | {z, width} (the Tigris; riverZ legacy) · loop: {x, z, r} (the river bends round the town)
//   palms: number | true (date palms; along the river when there is one) · palmArea [x0, z0, x1, z1]
//   town: {n, x, z, spread, minaret} (mud-brick town, e.g. Kut) · arch: {at: [x, y, z], face} (Taq Kasra)
//   tomb: {at, face} (Salman Pak) · railway: true | {x} | {path: [[x, z]...]} (Hejaz line) · station: true | {at, face}
//   wells: [[x, z, face]...] | true (Beersheba) · olives: number (olive trees on terraces, hills)
//   camp: {x, z, n, kind: bell | bedouin} · trench: [[x, z]...] (a sandbagged trench line) · haze (false to disable)
//   dust (false: no dust in the air) · thorn (desert shrubs, 0..2)
// Anchors: arch, tomb, town, station, railway, river, crest (highest ground near the focus)
const DESERT_KIND = { dunes: "dunes", sinai: "dunes", sand: "dunes", flat: "plain", plain: "plain", mesopotamia: "plain", tigris: "plain", lava: "lava", harrat: "lava", hejaz: "lava", wadi: "wadi", gorge: "wadi", granite: "wadi", hills: "hills", palestine: "hills", judea: "hills" };
const DESERT_SKY = {
  day: { top: 0x3a5a86, mid: 0xd4c8ae, fog: 0xc8bc9e, sunColor: 0xfff0d4, sun: 0.8, clouds: 0.18, cloudColor: 0xe0d8c8, hemi: [0xb0b6c0, 0x8a7652, 0.6], sunPower: 5.2, fill: 0.2, grade: { highTint: [1.08, 1.0, 0.86] } },
  dawn: { top: 0x1e2a44, mid: 0xa89484, fog: 0x928478, sunColor: 0xffc890, sun: 1.1, clouds: 0.3, cloudColor: 0x5e5458, hemi: [0x8a94b0, 0x4a3e32, 0.9], sunPower: 2.4, fill: 0.14 },
  dusk: { top: 0x1a1e2c, mid: 0x86705e, fog: 0x625246, sunColor: 0xffb478, sun: 1.2, clouds: 0.35, cloudColor: 0x3a3634, hemi: [0x6e6a80, 0x3e3024, 0.8], sunPower: 2.6, fill: 0.12, grade: { sat: 0.42, highTint: [1.06, 0.97, 0.86], shadowTint: [0.62, 0.62, 0.74] } },
  night: { top: 0x02040a, mid: 0x131b2a, fog: 0x101824, moon: 1, stars: 1, clouds: 0.15, cloudColor: 0x141a26, hemi: [0x34405e, 0x0c0c10, 0.45], fill: 0.12, lightScale: 0.24 },
  overcast: { top: 0x6a6a68, mid: 0xb0a894, fog: 0xa89e88, clouds: 0.8, cloudColor: 0x9a9284, hemi: [0xb0aca4, 0x6a5e48, 1.0] },
  storm: { top: 0x6a5a44, mid: 0xa88a62, fog: 0x9c8058, clouds: 0.6, cloudColor: 0x8a7050, hemi: [0xb09a78, 0x6a5438, 1.1] },
  fog: { top: 0x9a9890, mid: 0xaaa69a, fog: 0xa6a296, clouds: 0.2, cloudColor: 0xaaa69a, hemi: [0xb0aea6, 0x6a6250, 1.1] },
};
SETS.desert = (s, ctx) => {
  const group = new THREE.Group();
  const r = rng(s.seed ?? 6);
  const kind = DESERT_KIND[String(s.terrain || "dunes").toLowerCase()] || "dunes";
  const time = s.time || "day", night = time === "night";
  const river = s.canal ? { z: s.canal.z ?? -40, width: s.canal.width ?? 90, straight: true } : s.river || (s.riverZ != null ? { z: s.riverZ } : null);
  const T = kind === "plain" || s.canal ? plain({ ...s, river, canal: !!s.canal }) : kind === "lava" ? lava(s) : kind === "wadi" ? wadi(s) : kind === "hills" ? hills(s) : dunes(s);
  let hf = T.hf;
  if (s.trench) hf = carveTrenches(hf, [{ pts: s.trench, w: 1.3, d: 1.9, parapet: 0.5 }]);
  const paintFn = desertPaint(T, s);
  const sandTint = s.sand != null ? col(s.sand) : null;
  const ter = terrain({ height: hf, extent: T.extent, detail: s.detail || T.detail, step: s.step ?? T.step, growth: 0.06,
    paint: sandTint && kind === "dunes" ? (x, y, z, nx, ny, nz) => mix3(sandTint, paintFn(x, y, z, nx, ny, nz), 0.35) : paintFn,
    castShadow: true, patScale: kind === "dunes" ? 0.25 : 0.45, hatch: 1.1, lineW: kind === "dunes" ? 0.35 : 0.6 });
  group.add(ter.mesh);
  const H = ter.heightAt;
  const [dx0, dz0, dx1, dz1] = T.detail;
  const anchors = { crest: [0, 2, -60] };

  // ground dressing: shrubs and stones in rings of decreasing detail around the focus
  const shrubMat = foliageMat("des-shrub", { patScale: 2.2, lineW: 0.35 });
  const thorn = s.thorn ?? 1;
  const box4 = [dx0, dz0, dx1, dz1];
  if (kind !== "lava" && thorn > 0) {
    const dens = (x, z, y, ny) => (ny < 0.8 ? 0 : (kind === "dunes" ? 0.25 * smoothstep(0.96, 0.995, ny) : kind === "hills" ? 0.5 : 0.3) * thorn * (T.riverDist && T.riverDist(x, z) < 8 ? 0 : 1) * (Math.hypot(x, z) < 6 ? 0 : 1));
    const tint = (p) => { const k = 0.8 + p.r * 0.4; return kind === "hills" ? [0.075 * k, 0.08 * k, 0.05 * k] : [0.14 * k, 0.13 * k, 0.085 * k]; };
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: box4, density: dens, material: shrubMat, color: tint, seed: 31, rings: [
      { r: 110, spacing: kind === "hills" ? 3.5 : 6, geos: [shrubGeometry(21, 5), shrubGeometry(22, 4)], scale: (p) => { const k = 0.5 + p.r * 0.9; return [k * 1.4, k * 0.6, k * 1.4]; } },
      { spacing: kind === "hills" ? 9 : 14, geos: [shrubGeometry(23, 3), shrubGeometry(24, 2)], scale: (p) => { const k = 0.8 + p.r * 1.2; return [k * 1.4, k * 0.6, k * 1.4]; }, shadows: false },
    ] }));
  }
  if (kind === "lava" || kind === "wadi" || kind === "hills") {
    const dark = kind === "lava";
    const dens = (x, z, y, ny) => (Math.hypot(x, z) < 8 ? 0 : kind === "lava" ? 0.45 + 0.4 * smoothstep(-0.2, 0.3, fbm2(x * 0.02, z * 0.02)) : kind === "wadi" ? (ny < 0.9 ? 0.5 : 0.15) : (ny < 0.85 ? 0.4 : 0.1));
    const tint = (p) => { const k = 0.75 + p.r * 0.45; return dark ? [0.035 * k, 0.032 * k, 0.03 * k] : kind === "wadi" ? [0.2 * k, 0.12 * k, 0.08 * k] : [0.27 * k, 0.26 * k, 0.22 * k]; };
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: box4, density: dens, material: rockMat("des-rock"), color: tint, seed: 32, rings: [
      { r: 100, spacing: kind === "lava" ? 2.2 : 3.5, geos: [rockGeometry(41, 0), rockGeometry(42, 0, 0.55), rockGeometry(43, 1, 0.8)], scale: (p) => (kind === "wadi" ? 0.5 + p.r * p.r * 3.5 : 0.3 + p.r * p.r * 1.6), tilt: 0.2, sink: -0.15 },
      { r: 420, spacing: kind === "lava" ? 6.5 : 9, geos: [rockGeometry(44, 0), rockGeometry(45, 0, 0.6)], scale: (p) => (kind === "wadi" ? 1.5 + p.r * p.r * 5 : 0.8 + p.r * p.r * 2.4), tilt: 0.2, sink: -0.25, shadows: false },
    ] }));
  }
  if (kind === "wadi") {
    group.add(forest({ n: 60, kinds: ["acacia"], area: [dx0, dz0, dx1, dz1], heightAt: H, seed: 33, density: (x, z) => (polyDist(T.path, x, z).d < 26 && Math.hypot(x, z) > 10 ? 1 : 0) }));
  } else if (kind === "dunes" || kind === "lava") {
    if (s.acacia) group.add(forest({ n: s.acacia, kinds: ["acacia"], area: [dx0, dz0, dx1, dz1], heightAt: H, seed: 34, minNy: 0.9, clear: [[0, 0, 12]] }));
  }
  if (kind === "hills" && s.olives !== 0) {
    const pts = [];
    const rr = rng(35);
    for (let i = 0; i < (s.olives ?? 420); i++) {
      const a = rr() * Math.PI * 2, d = 10 + Math.pow(rr(), 0.7) * 380;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9 - 40;
      if (smoothstep(-0.25, 0.2, fbm2(x * 0.006, z * 0.006)) > rr()) pts.push({ x, z, kind: rr() < 0.06 ? "cypress" : "olive" });
    }
    group.add(forest({ n: 0, points: pts, kinds: ["olive"], heightAt: H, seed: 36, minNy: 0.6, lod: { center: [0, 0], near: 160 } }));
    if (s.terraces !== false) group.add(terraceWalls(H, [-160, -220, 160, 60], { inside: (x, z) => Math.hypot(x, z + 60) < 170 && Math.hypot(x, z) > 6 }));
  }

  // water and palms
  let w = null;
  if ((kind === "plain" || s.canal) && river) {
    w = sea({ size: 7000, amp: 0.05, chop: 0.3, deep: night ? 0x06090e : 0x2a302a, shallow: night ? 0x121820 : 0x5a5a48, sky: night ? 0x1a2230 : 0x9aa0a0, fogDensity: 0.0006 });
    w.mesh.position.set(0, T.W + 0.8, 0);
    w.mesh.layers.set(1);
    group.add(w.mesh);
    anchors.river = [0, T.W + 2, T.meander(0)];
  }
  const palmN = s.palms === true ? 400 : s.palms ?? (kind === "plain" && river && !s.canal ? 400 : 0);
  if (palmN) {
    const pts = [];
    const rr = rng(37);
    if (kind === "plain" && river) {
      for (let i = 0; i < palmN * 3 && pts.length < palmN; i++) {
        const x = lerp(-1600, 1600, rr()), side = rr() < 0.5 ? -1 : 1;
        const z = T.meander(x) + side * (110 + rr() * 170);
        const grove = smoothstep(-0.15, 0.25, fbm2(x * 0.004 + side * 3, 1.7));
        if (rr() < grove && T.riverDist(x, z) > 14 && Math.hypot(x, z) > 25) pts.push({ x, z, kind: "palm" });
      }
    } else {
      const [a0, b0, a1, b1] = s.palmArea || [-120, -160, 120, -30];
      for (let i = 0; i < palmN; i++) pts.push({ x: lerp(a0, a1, rr()), z: lerp(b0, b1, rr()), kind: "palm" });
    }
    group.add(forest({ n: 0, points: pts, kinds: ["palm"], heightAt: H, seed: 38, lod: { center: [0, 0], near: 220 } }));
  }

  // structures
  if (s.arch) {
    const a = taqKasra(s.arch);
    const at = s.arch.at || [0, 0, -140];
    a.position.set(at[0], at.length > 2 ? at[1] : H(at[0], at[1]), at.length > 2 ? at[2] : at[1]);
    a.position.y = H(a.position.x, a.position.z) - 0.4;
    a.rotation.y = (s.arch.face ?? 0) * DEG;
    group.add(a);
    anchors.arch = [a.position.x, a.position.y + 18, a.position.z];
  }
  if (s.tomb) {
    const tb = tomb(s.tomb);
    const at = s.tomb.at || [-260, -420];
    tb.position.set(at[0], H(at[0], at[1]) - 0.3, at[1]); tb.rotation.y = (s.tomb.face ?? 0) * DEG;
    group.add(tb);
    anchors.tomb = [at[0], tb.position.y + 10, at[1]];
  }
  if (s.town) {
    const t = s.town;
    group.add(mudTown({ ...t, x: t.x ?? 0, z: t.z ?? -90, spread: t.spread ?? 80, n: t.n ?? 30, heightAt: H, night }));
    anchors.town = [t.x ?? 0, 8, t.z ?? -90];
  }
  if (s.railway) {
    const rw = railway({ ...(s.railway === true ? {} : s.railway), x: s.railway.x ?? 14, heightAt: H });
    group.add(rw);
    anchors.railway = [s.railway.x ?? 14, 2, 0];
    if (s.station) {
      const stn = station(s.station === true ? {} : s.station);
      const sx = (s.railway.x ?? 14) + (s.station.at ? 0 : -12), sz = s.station.at ? s.station.at[1] : -60;
      stn.position.set(s.station.at ? s.station.at[0] : sx, H(sx, sz) - 0.2, sz);
      stn.rotation.y = (s.station.face ?? 90) * DEG;
      group.add(stn);
      anchors.station = [stn.position.x, stn.position.y + 4, sz];
    }
  }
  if (s.wells) group.add(wells(s.wells === true ? [[-14, -22, 10], [9, -30, -20], [-3, -48, 40]] : s.wells, H));
  if (s.camp) {
    const c = s.camp, rr = rng(39);
    for (let i = 0; i < (c.n ?? 14); i++) {
      const x = (c.x ?? 40) + (i % 5) * (c.kind === "bedouin" ? 16 : 7) + (rr() - 0.5) * 2, z = (c.z ?? -40) - Math.floor(i / 5) * (c.kind === "bedouin" ? 14 : 8) + (rr() - 0.5) * 2;
      const tp = PROPS.tent({ kind: c.kind || "bell", at: [x, H(x, z), z], face: (rr() - 0.5) * 30 + (c.face ?? 0), color: c.color }, ctx);
      group.add(tp.object);
    }
  }
  if (s.trench) {
    const bags = [];
    for (let i = 0; i < s.trench.length - 1; i++) {
      const [ax, az] = s.trench[i], [bx, bz] = s.trench[i + 1];
      const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az), nx = Math.cos(ang), nz = -Math.sin(ang);
      for (let d = 0.3; d < len; d += 0.5) for (let k = 0; k < 3; k++) { const x = ax + ((bx - ax) * d) / len - nx * 1.25, z = az + ((bz - az) * d) / len - nz * 1.25; bags.push({ x, y: H(x, z) + 0.06 + k * 0.15, z, r: r(), ny: 1, rot: ang }); }
    }
    const bi = new THREE.InstancedMesh(box(0.52, 0.16, 0.3, 0.07), M("des-bags", { color: 0xa89468, roughness: 1, hatch: 1.3 }), bags.length);
    const o3 = new THREE.Object3D();
    bags.forEach((b, i) => { o3.position.set(b.x, b.y, b.z); o3.rotation.set((b.r - 0.5) * 0.1, b.rot + Math.PI / 2 + (b.r - 0.5) * 0.2, 0); o3.updateMatrix(); bi.setMatrixAt(i, o3.matrix); });
    bi.castShadow = bi.receiveShadow = true;
    group.add(bi);
  }

  // light, sky, haze
  const sunDir = s.sunDir || sunFor(time, { day: [0.45, 1.35, 0.3], dawn: [0.95, 0.13, -0.35], dusk: [-0.95, 0.1, -0.45], night: [-0.8, 0.42, -0.45] });
  const rig = lightRig(group, { ...s, time, sunDir }, {});
  wideSun(rig, [0, 0, -80], kind === "wadi" ? 260 : 220, 1200);
  const weather = s.weather === "dust" || s.weather === "storm" ? (s.weather === "storm" ? "storm" : "clear") : s.weather;
  const { pal } = landAtmos(group, rig, { ...s, time, weather }, { palette: DESERT_SKY, fogDensity: s.weather === "storm" ? 0.006 : s.weather === "dust" ? 0.0016 : kind === "wadi" ? 0.0011 : 0.0007 });
  if (s.sun) rig.sun.intensity = s.sun;
  const fx = [];
  const hz = s.haze !== false && !night && time === "day" ? hazeBand({ color: pal.fog, opacity: s.weather === "dust" ? 0.5 : 0.3, near: 150, far: 900, y: (kind === "wadi" ? 2 : 0.6), size: 4000 }) : null;
  if (hz) group.add(hz.object);
  if (s.dust !== false && !night) fx.push({ type: "dust", n: s.weather === "storm" ? 2500 : 700, box: [40, 12, 40], size: s.weather === "storm" ? 0.3 : 0.12, color: 0xe8d8b0, opacity: s.weather === "storm" ? 0.45 : 0.25, drift: [s.weather === "storm" ? 6 : 0.8, 0.05, 0.3], follow: true, additive: false });
  if (s.weather === "storm") fx.push({ type: "smoke", at: [0, 0, -120], n: 60, life: 14, rise: 2, spread: 120, size0: 3000, size1: 12000, wind: 4, color0: 0x9c7c54, color1: 0xb8a078, opacity: 0.55 });
  const setFar = farPlane(s.far ?? 4000);
  return finish(group, rig, {
    groundY: H, groundProps: true, anchors, grade: s.grade || (night ? "night" : time === "day" ? "desert" : time),
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? 600, ...(pal.grade || {}) },
    meterPoint: s.meter === "subject" ? undefined : [0, H(0, 0) + 90, 40], fill: pal.fill, lightScale: pal.lightScale,
    shadowCut: time === "day" ? 0.2 : undefined, fx,
    update(t, c) { setFar(c); w && w.update(t); hz && hz.update(t); },
  });
};

// ---------------------------------------------------------------- snow / mountains
// Options:
//   place: "allahuekber" (default: a snowbound mountainside with a track cut across it, Sarıkamış) | "pass" (the
//          track over a high saddle) | "isonzo" ("alps": valley floor, river and limestone walls) | "carpathians"
//          (forested pass with a road and a frontier barrier) | "kocatepe" ("summit": rocky summit above a plain)
//   time: day | dawn | dusk | night (default night for allahuekber / pass, day elsewhere)
//   weather: snow (default for allahuekber / pass) | storm (blizzard) | clear | overcast | fog | rain
//   snow (ground snow, default true except kocatepe) · snowline (m, alps / carpathians) · trees (number of trees)
//   treeline (m above the focus) · track (false: no track) · barrier (carpathians, true | {open}) · river (isonzo, default true)
//   wind (driving snow strength, default 1) · amp · fogDensity · fogColor · sky {...} · far · grade · moon (moon power)
// Anchors: track (a point ahead on the track), summit, pass, river, valley, peak
const MTN_PLACE = { allahuekber: "caucasus", caucasus: "caucasus", sarikamis: "caucasus", mountain: "caucasus", pass: "pass", isonzo: "isonzo", alps: "isonzo", caporetto: "isonzo", matajur: "isonzo", carpathians: "carpathians", carpathian: "carpathians", transylvania: "carpathians", kocatepe: "kocatepe", summit: "kocatepe", anatolia: "kocatepe" };
const MTN_SKY = {
  night: { top: 0x04060c, mid: 0x223046, fog: 0x1a2436, moon: 0.9, stars: 1, clouds: 0.4, cloudColor: 0x1a2130, hemi: [0x3a4a70, 0x101218, 0.5], fill: 0.14, lightScale: 0.42 },
  blizzard: { top: 0x0c1018, mid: 0x263042, fog: 0x222c3c, moon: 0.35, stars: 0, clouds: 1, cloudColor: 0x1e2533, hemi: [0x4a5a80, 0x141820, 0.6], fill: 0.24, lightScale: 0.2 },
  overcast: { top: 0x6a7078, mid: 0xa4a8ae, fog: 0x9aa0a8, clouds: 0.95, cloudColor: 0x8a9098, hemi: [0xb4bcc8, 0x6a6e74, 1.1], fill: 0.35 },
  snowday: { top: 0x56657a, mid: 0xaeb4bc, fog: 0xa4aab2, clouds: 0.85, cloudColor: 0x9ca2aa, hemi: [0xb8c2d0, 0x7a7e86, 1.0], fill: 0.35 },
};
SETS.snow = (s, ctx) => {
  const group = new THREE.Group();
  const place = MTN_PLACE[String(s.place || "allahuekber").toLowerCase().replace(/[^a-z]/g, "")] || "caucasus";
  const snowCountry = place === "caucasus" || place === "pass";
  const time = s.time || (snowCountry ? "night" : "day"), night = time === "night";
  const weather = s.weather || (snowCountry ? "snow" : place === "kocatepe" ? "clear" : "clear");
  const T = place === "isonzo" ? isonzo(s) : place === "carpathians" ? carpathians(s) : place === "kocatepe" ? kocatepe(s) : caucasus({ ...s, place });
  const snowGround = s.snow ?? (place !== "kocatepe");
  const ter = terrain({ height: T.hf, extent: T.extent, detail: s.detail || T.detail, step: s.step ?? T.step, growth: 0.06,
    paint: mountainPaint(T, { ...s, snow: snowGround }), castShadow: true, patScale: 0.35, hatch: 1.2, lineW: 0.55 });
  group.add(ter.mesh);
  const H = ter.heightAt;
  const [dx0, dz0, dx1, dz1] = T.detail;
  const anchors = {};
  const onTrack = (x, z) => (T.line ? Math.abs(z - T.line(x)) < 4.5 : false);

  // trees: snow-laden conifers in snow country; beech and spruce in the Alps and Carpathians
  if (place !== "kocatepe") {
    const kinds = s.kinds || (place === "isonzo" ? ["beech", "pine", "beech"] : place === "carpathians" ? ["fir", "pine", "fir", "beech"] : ["pine", "fir", "pine"]);
    const tl = s.treeline ?? (place === "isonzo" ? 260 : place === "carpathians" ? 320 : 160);
    const n = s.trees ?? (place === "isonzo" ? 3500 : 7000);
    group.add(forest({ n, kinds, area: [dx0 - 450, dz0 - 550, dx1 + 450, dz1 + 450], heightAt: H, seed: 31, snow: snowGround && place !== "isonzo",
      minNy: 0.68, lod: { center: [0, 0], near: 110, far: 300 }, clear: [[0, 0, 9]],
      density: (x, z, y) => (onTrack(x, z) ? 0 : (1 - smoothstep(tl - 40, tl + 20, y)) * smoothstep(-0.2, 0.3, fbm2(x * 0.005 + 2, z * 0.005)) * (place === "isonzo" ? smoothstep(20, 60, Math.abs(z - T.valley(x))) : 1)) }));
  }
  // rocks: outcrops on steep ground and crags on the summit
  const rockTint = (p) => { const k = 0.7 + p.r * 0.5; return place === "kocatepe" ? [0.23 * k, 0.21 * k, 0.18 * k] : place === "isonzo" ? [0.3 * k, 0.29 * k, 0.26 * k] : [0.06 * k, 0.062 * k, 0.07 * k]; };
  group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: rockMat("mtn-rock"), color: rockTint, seed: 33,
    density: (x, z, y, ny) => (Math.hypot(x, z) < 5 || onTrack(x, z) ? 0 : place === "kocatepe" ? (ny < 0.85 ? 0.7 : 0.18) : ny < 0.78 ? 0.45 : 0.04),
    rings: [
      { r: 90, spacing: place === "kocatepe" ? 2.4 : 4, geos: [rockGeometry(51, 1, 0.8), rockGeometry(52, 0, 0.6), rockGeometry(53, 0, 1)], scale: (p) => 0.5 + p.r * p.r * (place === "kocatepe" ? 3.5 : 2.5), tilt: 0.3, sink: -0.2 },
      { r: 400, spacing: 9, geos: [rockGeometry(54, 0, 0.7), rockGeometry(55, 0, 0.9)], scale: (p) => 1.5 + p.r * p.r * 5, tilt: 0.3, sink: -0.4, shadows: false },
    ] }));
  if (snowGround && place !== "isonzo") {
    // snow-covered boulders along the track and on the slope
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: rockMat("mtn-snowrock", { hatch: 1.1, lineW: 0.6 }), seed: 35,
      color: (p) => { const k = 0.85 + p.r * 0.15; return [0.5 * k, 0.53 * k, 0.58 * k]; },
      density: (x, z, y, ny) => (Math.hypot(x, z) < 4 || onTrack(x, z) ? 0 : T.line && Math.abs(z - T.line(x) + 3.5) < 1.5 ? 0.35 : ny > 0.75 ? 0.05 : 0),
      rings: [{ r: 120, spacing: 2.4, geos: [rockGeometry(71, 1, 0.55), rockGeometry(72, 1, 0.45)], scale: (p) => 0.5 + p.r * 1.4, sink: -0.2, tilt: 0.4 }] }));
  }
  if (place === "kocatepe") {
    // limestone crags around the summit
    const crags = [];
    const rr = rng(77);
    for (let i = 0; i < 34; i++) { const a = rr() * Math.PI * 2, d = 3.5 + rr() * 24; const x = Math.cos(a) * d, z = Math.sin(a) * d - (i < 12 ? 6 : 0); if (z > 2 && Math.abs(x) < 5) continue; if (Math.hypot(x, z) < 3) continue; crags.push({ x, y: H(x, z), z, r: rr(), ny: 1 }); }
    group.add(instances(crags, [rockGeometry(81, 1, 1.3), rockGeometry(82, 1, 1.0), rockGeometry(83, 1, 1.6)], rockMat("mtn-crag"), { scale: (p) => [1.6 + p.r * 2.4, 1.2 + p.r * 2.6, 1.6 + p.r * 2], color: (p) => { const k = 0.8 + p.r * 0.3; return [0.13 * k, 0.12 * k, 0.105 * k]; }, sink: -0.5 }));
    const shrub = foliageMat("mtn-shrub", { lineW: 0.3 });
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: shrub, seed: 34,
      color: (p) => { const k = 0.8 + p.r * 0.4; return [0.12 * k, 0.11 * k, 0.07 * k]; },
      density: (x, z, y, ny) => (Math.hypot(x, z) < 6 ? 0 : ny > 0.8 ? 0.3 : 0.1),
      rings: [{ r: 80, spacing: 3, geos: [shrubGeometry(61, 4), shrubGeometry(62, 3)], scale: (p) => { const k = 0.35 + p.r * 0.5; return [k * 1.4, k * 0.6, k * 1.4]; } }] }));
  }
  // water, road, barrier
  let w = null;
  if (place === "isonzo" && s.river !== false) {
    w = sea({ size: 7000, amp: 0.08, chop: 0.5, deep: night ? 0x06100e : 0x1e3a36, shallow: night ? 0x10201e : 0x4a7a6e, sky: night ? 0x1a2230 : 0x9aaaa8, fogDensity: 0.0006 });
    w.mesh.position.set(0, T.W, 0); w.mesh.layers.set(1); group.add(w.mesh);
    anchors.river = [0, T.W + 1, T.riverZ(0)];
  }
  if (place === "carpathians" && s.barrier !== false) {
    const b = barrier(s.barrier === true || !s.barrier ? {} : s.barrier);
    b.position.set(12, H(12, T.line(12)), T.line(12)); b.rotation.y = Math.PI / 2 + Math.atan2(T.line(13) - T.line(11), 2);
    group.add(b);
  }
  if (T.line) { anchors.track = [40, H(40, T.line(40)) + 1.6, T.line(40)]; anchors.pass = anchors.track; }
  anchors.summit = [0, 1.6, 0];
  anchors.valley = [0, 1.6, 0];

  // light and weather
  const storm = weather === "storm" || (weather === "snow" && s.blizzard !== false && snowCountry);
  const sunDir = s.sunDir || sunFor(time, { day: [0.5, 0.9, 0.35], dawn: [0.9, 0.12, -0.55], dusk: [-0.9, 0.12, -0.4], night: [-0.75, 0.55, -0.35] });
  const rig = lightRig(group, { ...s, time, weather, sunDir }, {});
  wideSun(rig, [0, 0, -40], 240, 1300);
  const palKey = night && (storm || weather === "snow") ? "blizzard" : night ? "night" : weather === "snow" || weather === "storm" ? "snowday" : null;
  const palette = { night: palKey === "blizzard" ? MTN_SKY.blizzard : MTN_SKY.night, overcast: palKey === "snowday" ? MTN_SKY.snowday : MTN_SKY.overcast };
  const { pal } = landAtmos(group, rig, { ...s, time, weather: palKey === "snowday" ? "overcast" : weather }, { palette,
    fogDensity: storm ? (night ? 0.016 : 0.012) : weather === "snow" ? 0.007 : weather === "fog" ? 0.012 : place === "kocatepe" ? 0.00045 : 0.0006 });
  if (night) rig.sun.intensity = s.moon ?? (storm ? 1.0 : 1.4);
  const fx = [];
  const wind = s.wind ?? 1;
  if (weather === "snow" || weather === "storm") {
    const k = storm ? 1 : 0.4;
    fx.push({ type: "snow", n: Math.round(9000 * (0.4 + k * 0.6)), box: [24, 12, 24], size: 0.11, opacity: 0.95, fall: 1.6 + k, drift: [7 * k * wind + 0.6, -0.5 * k, 1.8 * k * wind], swirl: 2.2, stretch: storm ? 0.55 : 0.05, color: night ? 0xd4dcec : 0xf4f6f8 });
    fx.push({ type: "snow", n: 4000, box: [70, 26, 70], size: 0.2, opacity: 0.45, fall: 1.4 + k, drift: [8 * k * wind + 0.4, 0, 2 * k * wind], swirl: 1, stretch: storm ? 0.35 : 0, color: night ? 0xaab6cc : 0xe8eef4, seed: 9 });
    if (storm) for (let i = 0; i < 3; i++) fx.push({ type: "smoke", at: [-40 + i * 30, 0.3, -12 + i * 14], n: 40, life: 4, period: 4, rise: 0.25, spread: 26, size0: 700, size1: 3200, wind: 11 * wind, dir: [0, 0.2, 0], color0: night ? 0x46526a : 0xc8d0dc, color1: night ? 0x6a7890 : 0xe8ecf0, opacity: night ? 0.4 : 0.35, seed: 4 + i });
  } else if (weather === "rain") fx.push({ type: "rain" });
  const setFar = farPlane(s.far ?? 5200);
  return finish(group, rig, {
    groundY: H, groundProps: true, anchors, grade: s.grade || (night ? "night" : snowGround && place !== "kocatepe" ? "snow" : time === "day" ? "day" : time),
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? (storm ? 300 : 700), ...(pal.grade || {}) },
    meterPoint: s.meter === "subject" ? undefined : [0, H(0, 0) + 70, 30], fill: pal.fill, lightScale: pal.lightScale, fx,
    update(t, c) { setFar(c); w && w.update(t); },
  });
};
SETS.mountain = (s, ctx) => SETS.snow({ ...s, place: s.place || "kocatepe", snow: s.snow ?? false }, ctx);

// ---------------------------------------------------------------- forest and open country
// Options:
//   place: "clearing" (default: a clearing in mature woods, Compiègne / Crépy / Argonne) | "edge" (forest edge on
//          open fields, Villers-Cotterêts) | "lakes" (Masurian lakes and pine woods, Tannenberg) | "fields" (French
//          fields and hedgerows, a village church) | "road" (a straight poplar-lined road through the fields) | "birch"
//   season: summer | autumn | winter (bare broadleaves; default autumn for clearing / edge, summer elsewhere) · snow
//   time · weather · mist (ground mist, default true in woods) · trees (count) · kinds (tree kinds) · clearing (radius)
//   clearings [[x, z, r]] · rails [x, ...] (siding tracks along Z) · siding (true: two sidings at x = -6, 6)
//   road: {z, angle, x} | true · poplars (rows along the road, default true for road / fields) · wheat (true: standing wheat near the focus)
//   haystacks (number) · church (true | {at: [x, z]}) · village (houses round the church) · lakes [{x, z, rx, rz}]
//   amp · fogDensity · fogColor · sky · far
// Anchors: clearing, road, church, lake, edge
const COUNTRY_PLACE = { clearing: "clearing", compiegne: "clearing", crepy: "clearing", argonne: "clearing", forest: "clearing", edge: "edge", lakes: "lakes", tannenberg: "lakes", masuria: "lakes", fields: "fields", country: "fields", farmland: "fields", road: "road", poplars: "road", birch: "birch" };
SETS.forest = (s, ctx) => {
  const group = new THREE.Group();
  const place = COUNTRY_PLACE[String(s.place || "clearing").toLowerCase()] || "clearing";
  const time = s.time || "day", night = time === "night";
  const woods = place === "clearing" || place === "birch" || place === "edge";
  const season = s.season || (s.snow ? "winter" : place === "clearing" || place === "edge" ? "autumn" : "summer");
  const r = rng(s.seed ?? 17);
  const road = s.road === true ? { z: 0, angle: 0 } : s.road || (place === "road" ? { z: 0, angle: 0 } : place === "fields" ? { z: 60, angle: 8 } : null);
  const lakes = s.lakes || (place === "lakes" ? [{ x: -60, z: -260, rx: 420, rz: 140 }, { x: 520, z: 180, rx: 260, rz: 160 }, { x: -700, z: 300, rx: 200, rz: 260 }] : []);
  const clearR = s.clearing ?? (place === "clearing" ? 38 : 25);
  const T = country({ ...s, lakes, road, pad: clearR * 0.8 });
  const ter = terrain({ height: T.hf, extent: T.extent, detail: s.detail || T.detail, step: s.step ?? T.step, growth: 0.06,
    paint: countryPaint(T, { ...s, season, floor: place === "clearing" || place === "birch" ? "forest" : null }), castShadow: true, patScale: 0.5, hatch: 1.1, lineW: 0.45 });
  group.add(ter.mesh);
  const H = ter.heightAt;
  const [dx0, dz0, dx1, dz1] = T.detail;
  const anchors = { clearing: [0, 1.6, 0] };
  const rails = s.rails || (s.siding ? [-6, 6] : []);
  const onRails = (x, z) => rails.some((rx) => Math.abs(x - rx) < 4.5);
  const onRoad = (x, z) => road && roadDist(road, x, z) < 6;
  const inLake = (x, z) => lakes.some((l) => Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) < 1.15);
  const clears = [[0, 0, clearR], ...(s.clearings || [])];
  const inClear = (x, z, pad = 0) => clears.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + pad);

  // trees
  const bare = season === "winter";
  const broad = bare ? ["bare", "bare", "oak"] : season === "autumn" ? ["beech", "oak", "bare", "beech"] : ["oak", "beech", "oak"];
  const kinds = s.kinds || (place === "lakes" ? ["scots", "pine", "birch", "scots"] : place === "birch" ? ["birch", "birch", "pine"] : broad);
  const woodDensity = (x, z) => {
    if (onRails(x, z) || onRoad(x, z) || inLake(x, z) || inClear(x, z)) return 0;
    const edgeSoft = inClear(x, z, 12) ? 0.35 : 1;
    if (woods && place !== "edge") return edgeSoft;
    if (place === "edge") return z < -30 + fbm2(x * 0.01, 3) * 20 ? edgeSoft : 0;
    if (place === "lakes") return smoothstep(-0.25, 0.15, fbm2(x * 0.004, z * 0.004));
    // fields: copses and woods on the higher ground
    return smoothstep(0.15, 0.35, fbm2(x * 0.003 + 7, z * 0.003)) * 0.9;
  };
  const n = s.trees ?? (woods ? 5200 : place === "lakes" ? 5200 : 2600);
  group.add(forest({ n, kinds, area: [dx0 - 500, dz0 - 600, dx1 + 500, dz1 + 500], heightAt: H, seed: 17, snow: s.snow && !bare ? true : false,
    density: woodDensity, lod: { center: [0, 0], near: woods ? 90 : 120, far: 320 } }));
  // poplars along the road
  if (road && (s.poplars ?? (place === "road" || place === "fields"))) {
    const pts = [];
    const a = (road.angle ?? 0) * DEG, ux = Math.cos(a), uz = Math.sin(a), px = -Math.sin(a), pz = Math.cos(a);
    for (let d = -1400; d <= 1400; d += 9 + r() * 1.5) for (const side of [-1, 1]) {
      if (r() < 0.06) continue;
      const x = (road.x ?? 0) + ux * d + px * side * 6.2, z = (road.z ?? 0) + uz * d + pz * side * 6.2;
      pts.push({ x, z, kind: "poplar", s: 0.85 + r() * 0.3 });
    }
    group.add(forest({ n: 0, points: pts, kinds: ["poplar"], heightAt: H, seed: 18, lod: { center: [0, 0], near: 160, far: 450 } }));
    anchors.road = [(road.x ?? 0), 1.6, road.z ?? 0];
  }
  // undergrowth: brambles and bushes at wood edges and in hedgerows
  const shrub = foliageMat("cty-shrub", { lineW: 0.3 });
  group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: shrub, seed: 41,
    color: (p) => { const k = 0.8 + p.r * 0.4; return season === "winter" ? [0.09 * k, 0.08 * k, 0.065 * k] : season === "autumn" ? [0.13 * k, 0.09 * k, 0.05 * k] : [0.06 * k, 0.075 * k, 0.04 * k]; },
    density: (x, z, y, ny) => (onRails(x, z) || onRoad(x, z) || inLake(x, z) || Math.hypot(x, z) < 6 ? 0 : woods ? (inClear(x, z, -4) ? 0.04 : inClear(x, z, 10) ? 0.6 : 0.25) : 0.05),
    rings: [{ r: 110, spacing: 3, geos: [shrubGeometry(91, 5), shrubGeometry(92, 4)], scale: (p) => { const k = 0.6 + p.r * 1.0; return [k * 1.4, k * 0.8, k * 1.4]; } },
            { r: 300, spacing: 8, geos: [shrubGeometry(93, 3)], scale: (p) => { const k = 1.2 + p.r * 1.4; return [k * 1.4, k * 0.8, k * 1.4]; }, shadows: false }] }));
  // wheat near the focus (in the wheat-coloured fields), haystacks
  if (s.wheat) {
    const wheatMat = vcMat("cty-wheat", { pattern: "plaster", patScale: 3, hatch: 1.3, lineW: 0.3, side: THREE.DoubleSide });
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: wheatMat, seed: 43,
      color: (p) => { const k = 0.85 + p.r * 0.3; return [k, k, k]; },
      density: (x, z) => (onRoad(x, z) || Math.hypot(x, z) < (s.wheatClear ?? 3) ? 0 : 1),
      rings: [{ r: 30, spacing: 0.6, geos: [wheatGeometry(1, 9), wheatGeometry(2, 11)], scale: (p) => 0.85 + p.r * 0.3, tilt: 0.1, sink: 0, shadows: true },
              { r: 75, spacing: 1.1, geos: [wheatGeometry(3, 8, false)], scale: (p) => [1.4, 0.9 + p.r * 0.3, 1.4], tilt: 0.1, sink: 0, shadows: false }] }));
  }
  const hay = s.haystacks ?? (place === "fields" ? 14 : 0);
  for (let i = 0; i < hay; i++) {
    const a = r() * Math.PI * 2, d = 60 + r() * 380, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (onRoad(x, z) || woodDensity(x, z) > 0.3) continue;
    const h = haystack(); h.position.set(x, H(x, z) - 0.2, z); h.scale.setScalar(0.8 + r() * 0.4); group.add(h);
  }
  if (s.church || place === "fields" || place === "road") {
    const at = s.church?.at || (place === "road" ? [-520, -380] : [-320, -520]);
    const ch = church(s.church || {});
    ch.position.set(at[0], H(at[0], at[1]) - 0.3, at[1]); ch.rotation.y = 0.3;
    group.add(ch);
    anchors.church = [at[0], ch.position.y + 30, at[1]];
    if (s.village !== false) for (let i = 0; i < 9; i++) {
      const x = at[0] + (r() - 0.5) * 140, z = at[1] + (r() - 0.5) * 110;
      if (Math.hypot(x - at[0], z - at[1]) < 22) continue;
      const b = building({ style: "village", w: 7 + r() * 6, d: 7 + r() * 5, seed: 110 + i, floors: 1 + (r() < 0.4 ? 1 : 0), night });
      b.position.set(x, H(x, z) - 0.2, z); b.rotation.y = r() * Math.PI * 2; group.add(b);
    }
  }
  if (rails.length) { group.add(sidings(rails, { heightAt: H, length: s.railLength ?? 360 })); anchors.siding = [rails[0], 1.6, 0]; }
  // lakes: water and reeds
  let w = null;
  if (lakes.length) {
    w = sea({ size: 7000, amp: 0.04, chop: 0.3, deep: night ? 0x05080c : 0x1a2428, shallow: night ? 0x0e141a : 0x3a4a4a, sky: night ? 0x1a2030 : 0x8a9aa0, fogDensity: 0.0008 });
    w.mesh.position.set(0, T.W, 0); w.mesh.layers.set(1); group.add(w.mesh);
    const reedMat = vcMat("cty-reed", { hatch: 1.2, lineW: 0.3, side: THREE.DoubleSide });
    group.add(scrubRings({ heightAt: H, focus: [0, 0], box: [dx0, dz0, dx1, dz1], material: reedMat, seed: 45,
      color: () => [0.55, 0.62, 0.4],
      density: (x, z) => lakes.some((l) => { const d = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz); return d > 0.92 && d < 1.08; }) ? 0.9 : 0,
      rings: [{ r: 250, spacing: 1.2, geos: [wheatGeometry(5, 12, false)], scale: (p) => [1, 1.5 + p.r, 1], tilt: 0, sink: -0.2, shadows: false }] }));
    anchors.lake = [lakes[0].x, T.W + 1, lakes[0].z + lakes[0].rz];
  }

  // light and atmosphere
  const sunDir = s.sunDir || sunFor(time, { day: [0.55, 0.9, 0.4], dawn: [0.9, 0.12, -0.5], dusk: [-0.9, 0.12, -0.45], night: [-0.5, 0.6, -0.4] });
  const rig = lightRig(group, { ...s, time, sunDir }, {});
  wideSun(rig, [0, 0, -30], woods ? 160 : 260, 1200);
  const { pal } = landAtmos(group, rig, { ...s, time }, { fogDensity: s.weather === "fog" ? 0.012 : woods ? 0.0018 : 0.0009 });
  const fx = [];
  if (s.mist ?? (woods || s.weather === "fog")) fx.push({ type: "fog", size: 600, y: 0.4, layers: 4, gap: 1.2, opacity: s.weather === "fog" ? 0.45 : 0.28, color: night ? 0x2e3646 : pal.fog });
  const setFar = farPlane(s.far ?? 4200);
  return finish(group, rig, {
    groundY: H, groundProps: true, anchors,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? 500, ...(pal.grade || {}) },
    meterPoint: s.meter === "subject" ? undefined : [0, H(0, 0) + 60, 20], fill: pal.fill, lightScale: pal.lightScale, fx,
    update(t, c) { setFar(c); w && w.update(t); },
  });
};

// ---------------------------------------------------------------- sky (aerial scenes: reconnaissance, dogfights, zeppelins)
// The camera flies near y = 0; the ground lies `altitude` metres below.
// Options:
//   altitude (m, default 1200) · ground: "fields" (default: patchwork farmland, roads, woods, villages) | "front"
//   (a shell-torn band with trench lines across the fields) | "sea" | "desert" | "snow"
//   time · weather (clear | overcast | storm) · clouds (number of cumulus, default 50; 0: none) · cloudY (cloud base
//   relative to the camera, default -0.4 × altitude) · cloudSpread (m, default 3000) · frontZ (z of the front line, -900)
//   city (night: the lights of a town below) · fogDensity · fogColor · sky {...} · far · seed
// Anchors: ground (below, ahead), clouds, front
function cloudGeometry(seed) {
  return cached(`sky-cloud:${seed}`, () => {
    const r = rng(seed * 11 + 3);
    const parts = [];
    const n = 11 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.75;
      const rad = 0.22 + r() * 0.26 * (1 - d * 0.5);
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d * 0.7, cy = rad * 0.55 + (1 - d) * 0.35 * r();
      const g = new THREE.IcosahedronGeometry(rad, 1);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const y = Math.max(p.getY(k) + cy, 0.02 * noise2(p.getX(k) * 9, p.getZ(k) * 9));
        p.setXYZ(k, p.getX(k) + cx, y, p.getZ(k) + cz);
      }
      g.computeVertexNormals();
      parts.push(g);
    }
    const out = smoothNormals(mergeGeos(parts));
    // darker, cooler undersides fading to bright tops
    const P = out.attributes.position, col = new Float32Array(P.count * 3);
    let y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < P.count; k++) { y0 = Math.min(y0, P.getY(k)); y1 = Math.max(y1, P.getY(k)); }
    for (let k = 0; k < P.count; k++) {
      const u = Math.pow((P.getY(k) - y0) / Math.max(1e-6, y1 - y0), 0.7);
      col[k * 3] = 0.52 + 0.48 * u; col[k * 3 + 1] = 0.55 + 0.45 * u; col[k * 3 + 2] = 0.62 + 0.38 * u;
    }
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    out.userData.cached = true;
    return out;
  });
}
SETS.sky = (s, ctx) => {
  const group = new THREE.Group();
  const time = s.time || "day", night = time === "night";
  const alt = s.altitude ?? 1200, G = -alt;
  const kind = s.ground || "fields";
  const r = rng(s.seed ?? 5);
  const T = country({ amp: 3, lakes: [], road: { z: -900, angle: 12 }, pad: 1 });
  const zf = s.frontZ ?? -900;
  const frontBand = (x, z) => 1 - smoothstep(220, 380, Math.abs(z - zf - 80 * Math.sin(x * 0.0017)));
  let w = null;
  if (kind === "sea") {
    w = sea({ size: 20000, amp: 0.6, chop: 1, deep: night ? 0x04080e : 0x16242e, shallow: night ? 0x0e1620 : 0x34505a, sky: night ? 0x141c2a : 0x8a9aa6, fogDensity: 0.00018 });
    w.mesh.position.set(0, G, -3000); w.mesh.layers.set(1); group.add(w.mesh);
  } else {
    const fieldsPaint = countryPaint(T, { season: s.season });
    const mud = col(0x4e4234), mud2 = col(0x6a5a44), sand = col(0xbca47e), sand2 = col(0xa08a66), snowC = col(0xd4dae2);
    const hf = (x, z) => {
      let y = G + T.hf(x, z) * (kind === "desert" ? 0.4 : 1);
      if (kind === "front") y -= frontBand(x, z) * Math.max(0, noise2(x * 0.09, z * 0.09) - 0.2) * 3;
      return y;
    };
    const paint = (x, y, z, nx, ny, nz) => {
      if (kind === "desert") return mix3(sand, sand2, clamp(0.5 + fbm2(x * 0.004, z * 0.004) + fbm2(x * 0.03, z * 0.03) * 0.3));
      let c = mix3(fieldsPaint(x, y - G, z, nx, ny, nz), col(0x857a5c), 0.35);
      // woods: dark patches
      const wood = smoothstep(0.22, 0.3, fbm2(x * 0.0022 + 7, z * 0.0022));
      c = mix3(c, col(0x26301e), wood * 0.9);
      if (kind === "snow") c = mix3(c, snowC, 0.8 - wood * 0.5);
      if (kind === "front") {
        const b = frontBand(x, z);
        const cr = smoothstep(0.1, 0.5, noise2(x * 0.09, z * 0.09)) * 0.7 + smoothstep(0.2, 0.6, noise2(x * 0.23 + 4, z * 0.23)) * 0.3;
        c = mix3(c, mix3(mud2, mud, cr), b);
        for (const off of [-70, 60]) {
          const zz = z - zf - off - 80 * Math.sin(x * 0.0017) - 9 * Math.abs(((x / 18) % 2 + 2) % 2 - 1);
          c = mix3(c, col(0x1c1814), (1 - smoothstep(1.5, 3, Math.abs(zz))) * b);
        }
      }
      return c;
    };
    const ter = terrain({ height: hf, extent: [-9000, -13000, 9000, 6000], detail: [-2600, -4600, 2600, 900], step: alt < 600 ? 12 : 22, growth: 0.07, paint, castShadow: false, patScale: 0.05, hatch: 0.6, lineW: 0.3 });
    group.add(ter.mesh);
    // villages: clusters of small houses with red / slate roofs
    const houses = [];
    for (let v = 0; v < 14; v++) {
      const vx = (r() - 0.5) * 5000, vz = -300 - r() * 4200;
      for (let i = 0; i < 22; i++) { const x = vx + (r() - 0.5) * 160, z = vz + (r() - 0.5) * 120; houses.push({ x, y: hf(x, z), z, r: r(), ny: 1 }); }
    }
    const house = cached("sky-house", () => { const b = new THREE.BoxGeometry(9, 6, 12); b.translate(0, 3, 0); const rf = new THREE.CylinderGeometry(0.01, 7, 4, 4, 1); rf.rotateY(Math.PI / 4); rf.scale(1, 1, 1.35); rf.translate(0, 8, 0); return mergeGeos([b, rf]); });
    group.add(instances(houses, [house], M("sky-houses", { color: 0xffffff, roughness: 0.9, lineW: 0.4 }), { scale: (p) => 0.8 + p.r * 0.5, color: (p) => (p.r < 0.5 ? [0.38, 0.2, 0.14] : [0.3, 0.3, 0.3]), shadows: false }));
    if (alt < 700) group.add(forest({ n: 9000, kinds: ["oak", "poplar", "pine"], area: [-1800, -3200, 1800, 400], heightAt: hf, seed: 7, density: (x, z) => smoothstep(0.22, 0.3, fbm2(x * 0.0022 + 7, z * 0.0022)), lod: { center: [0, 0], near: 1, far: 2 }, shadows: false }));
    if (night && s.city) {
      const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(2.2, 6, 4), glowMaterial(0xffb060, 6), 1800);
      const o3 = new THREE.Object3D();
      for (let i = 0; i < 1800; i++) { const a = r() * Math.PI * 2, d = Math.pow(r(), 0.7) * 1100; const x = Math.cos(a) * d, z = -1500 + Math.sin(a) * d * 0.8; o3.position.set(x, hf(x, z) + 4, z); o3.updateMatrix(); lights.setMatrixAt(i, o3.matrix); }
      lights.layers.set(1);
      group.add(lights);
    }
  }
  // clouds: inked cumulus with flat bases
  const nC = s.clouds ?? (s.weather === "overcast" ? 70 : 28);
  const cy = s.cloudY ?? -alt * 0.4, spread = s.cloudSpread ?? 3000;
  if (nC > 0) {
    const pts = [];
    for (let i = 0; i < nC; i++) { const a = r() * Math.PI * 2, d = 500 + Math.sqrt(r()) * spread; pts.push({ x: Math.cos(a) * d, y: cy + (r() - 0.5) * 60, z: Math.sin(a) * d - spread * 0.35, r: r(), ny: 1 }); }
    // soft, unoutlined, low-posterised volumes with flat bases: outlined blobs read as cotton balls
    const cm = M("sky-cloudmat3", { color: 0xffffff, vertexColors: true, roughness: 1, hatch: 0.25, hatchAmt: 0.35, ink: 0.15, lineW: 0, poster: 0.35, pattern: "plaster", patScale: 0.02, paint: 0.16 });
    const shade = night ? [0.2, 0.21, 0.24] : s.weather === "storm" ? [0.45, 0.47, 0.5] : [0.86, 0.87, 0.9];
    const cl = instances(pts, [cloudGeometry(1), cloudGeometry(2), cloudGeometry(3)], cm, { scale: (p) => { const k = 90 + p.r * 200; return [k * 1.35, k * (0.32 + p.r * 0.22), k]; }, color: () => shade, shadows: true });
    cl.traverse((o) => o.layers.set(1));
    group.add(cl);
  }
  // light and air
  const sunDir = s.sunDir || sunFor(time, { day: [0.5, 0.75, -0.45], dawn: [0.9, 0.12, -0.6], dusk: [-0.9, 0.12, -0.6], night: [-0.4, 0.55, -0.6] });
  const rig = lightRig(group, { ...s, time, sunDir }, {});
  wideSun(rig, [0, G * 0.5, -1400], 2600, 9000);
  const { pal } = landAtmos(group, rig, { ...s, time }, { fogDensity: night ? 0.00022 : s.weather === "overcast" ? 0.00026 : 0.00017, skyRadius: 5000 });
  const setFar = farPlane(s.far ?? 16000);
  return finish(group, rig, {
    anchors: { ground: [0, G, -1200], clouds: [0, cy, -900], front: [0, G, zf] },
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: s.lineFar ?? 5000, ...(pal.grade || {}) },
    meterPoint: [0, 0, 0], fill: pal.fill ?? 0.25, lightScale: pal.lightScale,
    update(t, c) { setFar(c); w && w.update(t); },
  });
};
