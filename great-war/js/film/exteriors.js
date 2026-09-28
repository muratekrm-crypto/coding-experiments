// Towns and cities: streets, city panoramas, public squares, railway stations.
// (Other exteriors live in front.js, lands.js and naval.js.)
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, mesh } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { building, streetBlock, skyline, lampPost } from "./architecture.js";
import { townAtmosphere, townFill } from "./urban-night.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import "./vehicles.js";
import "./crowd.js";
import { lightRig, finish } from "./rig.js";
import "./front.js";
import "./lands.js";
import "./naval.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";

// ---------------------------------------------------------------- street
const STREET_STYLE = { sarajevo: "sarajevo", vienna: "vienna", london: "london", paris: "paris", petrograd: "petrograd", berlin: "berlin", istanbul: "ottoman", jerusalem: "arab", belgrade: "belgrade", village: "village" };
SETS.street = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const style = STREET_STYLE[s.style] || s.style || "vienna";
  const river = !!s.river;
  const wet = s.wet ?? (s.weather === "rain" || s.weather === "storm" ? 1 : 0);
  const focusX = s.focusX ?? 0;
  const blk = streetBlock({ ...s, style, night, length: s.length ?? 140, roadW: s.roadW, sides: river ? ["north"] : (s.sides || ["north", "south"]), shops: s.shops, signs: s.signs, seed: s.seed ?? 11, lampEvery: s.lampEvery, wet, focusX });
  group.add(blk);
  const U = blk.userData;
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
    const far = streetBlock({ style, night, length: s.length ?? 140, roadW: 10, sides: ["south"], shops: false, seed: (s.seed ?? 11) + 3, lamps: false, ends: false });
    far.position.set(0, 0, 32);
    group.add(far);
  }
  const lowSun = s.time === "dusk" || s.time === "dawn";
  const sunDir = s.sunDir || (s.time === "day" || !s.time ? (s.sunSide === "south" ? [0.7, 0.75, -0.45] : [0.7, 0.75, 0.45]) : lowSun ? [s.time === "dusk" ? 1 : -1, 0.16, s.sunSide === "south" ? -0.35 : 0.35] : undefined);
  townFill(s);
  const rig = lightRig(group, { ...s, sunDir, moon: s.moon ?? 0.6 }, { shadowSpan: s.shadowSpan ?? 60, center: [focusX, 0, 0] });
  if (night) rig.hemi.intensity = 0.3;
  const atm = townAtmosphere(group, s, rig, U, { rect: [-(s.length ?? 140) / 2 - 20, -U.halfW, (s.length ?? 140) / 2 + 20, river ? U.roadW / 2 + 3 : U.halfW], focusX, curb: U.curb, kerbZ: U.roadW / 2 });
  return finish(group, rig, {
    update(t, c) { const w = group.userData.water; if (w) w.update(t); atm.update(t, c); },
    anchors: { ...U.anchors },
    shadowCut: s.shadowCut ?? 0.18,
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
