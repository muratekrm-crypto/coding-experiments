// Towns and cities: streets, city panoramas, public squares, railway stations.
// (Other exteriors live in front.js, lands.js and naval.js.)
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, cached } from "./figures.js";
import { SETS, sky, skyFor } from "./sets.js";
import { PROPS, M, mesh } from "./props.js";
import { terrain, heightFn, sea } from "./terrain.js";
import { building, streetBlock, skyline, lampPost } from "./architecture.js";
import { townAtmosphere, townFill, wetOverlay, townSky, townFog, townGrade } from "./urban-night.js";
import { cityPanorama } from "./urban-skyline.js";
import { riverQuay } from "./urban-river.js";
import "./urban-dress.js";
import "./urban-square.js";
import "./urban-station.js";
import { forest, barbedWire, treeGeometry, vcInk } from "./nature.js";
import "./vehicles.js";
import "./crowd.js";
import { lightRig, finish } from "./rig.js";
import "./front.js";
import "./lands.js";
import "./naval.js";
import { rng, clamp, lerp, DEG, noise1 } from "./util.js";

// ---------------------------------------------------------------- street
// SETS.street — a period street running along X (road centred on z = 0). Options:
//   style      vienna | sarajevo | belgrade | balkan | berlin | paris | london | downing | whitehall | petrograd
//              | istanbul (ottoman) | jerusalem / damascus (arab) | medina (hejaz) | kut / basra (mudbrick)
//              | village | munich | warsaw | salonica                                    (default vienna)
//   time       day | dusk | dawn | night       weather  clear | overcast | rain | storm | snow | fog
//   seed, length (140), roadW (14; 7 for narrow oriental streets), pavW, sides (["north","south"]), floors
//   shops, closed (shuttered), signs [names], signAt [{x, name, side}], litChance, grand, ruin (0..1)
//   crossings  [x..] | number | false        ends (buildings across both ends)   vista / vistaSide (landmark
//              closing the view: stephansdom, admiralty, bigben, stpauls, invalides, cathedral, dome, mosque,
//              minaret, minarets, church, porte, kalemegdan; default by style; false for none)
//   tram, wires (telegraph), trees, clutter (0..1), lamps, lampStyle, lampEvery, lampsLit (lit at dusk anyway),
//   lampLights (real lights near focusX), lampPower, lampRange, focusX (where the action is), no10 (Downing St)
//   wet (0..1, default 1 in rain), winter (bare trees)
//   river      true: one-sided quay on a river between embankments (Sarajevo's Appel Quay): riverW (30),
//              bridge (x | [x..] | true = 30), bridgeKind (latin | stone | ironarch), hills (Sarajevo slopes)
//   light      sunDir, sunSide (north | south facades lit), moon, fill, shadowCut, fogDensity
// anchors: street, north, south, northFacade, southFacade; river: quay, river, farQuay, bridge
const STREET_STYLE = { sarajevo: "sarajevo", vienna: "vienna", london: "london", paris: "paris", petrograd: "petrograd", berlin: "berlin", istanbul: "ottoman", jerusalem: "arab", belgrade: "belgrade", village: "village" };
SETS.street = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night";
  const style = STREET_STYLE[s.style] || s.style || "vienna";
  const river = !!s.river;
  const wet = s.wet ?? (s.weather === "rain" || s.weather === "storm" ? 1 : 0);
  const focusX = s.focusX ?? 0;
  const bridgeX = s.bridge === true ? 30 : s.bridge;
  const crossings = s.crossings ?? (river && bridgeX != null && bridgeX !== false ? [bridgeX] : undefined);
  const signAt = s.signAt ?? (river && bridgeX != null && s.signs ? [{ x: bridgeX - 8, name: s.signs[0], side: "north" }] : undefined);
  const blk = streetBlock({ ...s, style, night, length: s.length ?? 140, roadW: s.roadW, sides: river ? ["north"] : (s.sides || ["north", "south"]), shops: s.shops, signs: s.signs, seed: s.seed ?? 11, lampEvery: s.lampEvery, wet, focusX, crossings, signAt });
  group.add(blk);
  const U = { ...blk.userData, lamps: [...(blk.userData.lamps || [])], glows: [...(blk.userData.glows || [])] };
  let rq = null;
  if (river) {
    // the river between stone embankments (Sarajevo's Appel Quay on the Miljacka), bridges, far quay
    rq = riverQuay({ style, night, seed: s.seed, length: s.length ?? 140, roadW: U.roadW, riverW: s.riverW, bridge: bridgeX ?? false, bridgeKind: s.bridgeKind, lit: night || s.time === "dusk" || s.lampsLit, wet, hills: s.hills, winter: s.winter, trees: s.trees });
    group.add(rq.group);
    U.lamps.push(...rq.lamps); U.glows.push(...rq.glows);
    Object.assign(U.anchors, rq.anchors);
  }
  const lowSun = s.time === "dusk" || s.time === "dawn";
  const sunDir = s.sunDir || (s.time === "day" || !s.time ? (s.sunSide === "south" ? [0.7, 0.75, -0.45] : [0.7, 0.75, 0.45]) : lowSun ? [s.time === "dusk" ? 1 : -1, 0.16, s.sunSide === "south" ? -0.35 : 0.35] : undefined);
  townFill(s);
  townFog(s, 1.35);
  const rig = lightRig(group, { ...s, sunDir, moon: s.moon ?? 0.6 }, { shadowSpan: s.shadowSpan ?? 60, center: [focusX, 0, 0] });
  if (night) rig.hemi.intensity = 0.3;
  townSky(rig, { ...s, style });
  const atm = townAtmosphere(group, s, rig, U, { rect: [-(s.length ?? 140) / 2 - 20, -U.halfW, (s.length ?? 140) / 2 + 20, river ? U.roadW / 2 + 3 : U.halfW], focusX, curb: U.curb, kerbZ: U.roadW / 2 });
  return finish(group, rig, {
    update(t, c) { if (rq) rq.update(t); atm.update(t, c); },
    anchors: { ...U.anchors },
    shadowCut: s.shadowCut ?? 0.18,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity, ...townGrade(s) },
  });
};

// ---------------------------------------------------------------- city panorama
// SETS.city — a town seen across water or from a height (urban-skyline.js).
// options: city (istanbul | constantinople | belgrade | london | petrograd | paris | vienna | berlin | jerusalem
//          | medina | sarajevo | salonica | washington), time, weather, seed, fogDensity, sunDir,
//          bridge (true/false: Galata floating bridge, Sava railway bridge, Westminster, Nikolaevsky...),
//          boats (true/false), fabric (house count scale, 1), reflections (true at night), dist (push the town
//          back: default 360), smoke (chimney smoke plumes; default at dusk, night, snow, overcast), smokeCount
// anchors: per city (e.g. hagiasophia, suleymaniye, kalemegdan, cathedral, bigben, winterpalace, dome, greendome)
SETS.city = (s, ctx) => {
  const group = new THREE.Group();
  const night = s.time === "night", dusk = s.time === "dusk" || s.time === "dawn";
  const city = s.city || "istanbul";
  const pano = cityPanorama(city, { night, dusk, seed: s.seed, bridge: s.bridge, boats: s.boats, fabric: s.fabric });
  // dist (old option): push the town further away (default layout ≈ 360)
  const dz = s.dist != null ? -(s.dist - 360) : 0;
  pano.group.position.z = dz;
  group.add(pano.group);
  // chimney smoke rising over the roofs on cold or late days
  const smokes = [];
  if (s.smoke ?? (night || dusk || ["snow", "overcast"].includes(s.weather))) {
    const r = rng((s.seed ?? 4) * 3 + 1);
    for (let i = 0; i < (s.smokeCount ?? 7); i++) {
      const x = (r() - 0.5) * 900, z = pano.shoreZ < 1e8 ? pano.shoreZ - 60 - r() * 300 : -250 - r() * 300;
      smokes.push({ type: "smoke", at: [x, pano.heightAt(x, z) + 14, z + dz], n: 40, life: 16, rise: 3.2, spread: 5, size0: 900, size1: 4200, wind: 1.6, opacity: 0.4, color0: 0x3a3634, color1: 0x8a8480, seed: 20 + i });
    }
  }
  townFill(s);
  const sunDir = s.sunDir || (!s.time || s.time === "day" ? [0.85, 0.34, -0.3] : s.time === "dusk" ? [0.35, 0.09, -1] : s.time === "dawn" ? [-0.45, 0.1, -1] : [0.55, 0.42, -1]);
  const rig = lightRig(group, { ...s, sunDir, moon: s.moon ?? 1.3 }, { shadowSpan: 520, center: [0, 0, -420] });
  townSky(rig, s, { nightGlow: 0x2e3a4e });
  // the sun's shadow frustum has to reach across the whole town
  rig.sun.position.copy(rig.sun.target.position).add(rig.sun.position.clone().sub(rig.sun.target.position).normalize().multiplyScalar(900));
  Object.assign(rig.sun.shadow.camera, { near: 100, far: 2200 });
  rig.sun.shadow.camera.updateProjectionMatrix();
  rig.fog.density = s.fogDensity ?? (s.weather === "fog" ? 0.004 : night ? 0.0016 : ["overcast", "rain", "snow"].includes(s.weather) ? 0.0019 : 0.0011);
  let w = null;
  const updates = [];
  const atm = townAtmosphere(group, s, rig, { lamps: [] }, {});
  updates.push((t, c) => atm.update(t, c));
  if (pano.water) {
    const sunDir = rig.sun.position.clone().sub(rig.sun.target.position).normalize();
    w = sea({ size: 3000, amp: city === "istanbul" || city === "salonica" ? 0.35 : 0.14, chop: 0.8, deep: 0x0e1820, shallow: 0x2a3a44, sky: night ? 0x1e2838 : dusk ? 0x5e5048 : 0x7a8a98, deep: dusk ? 0x0e1418 : 0x0e1820, fogDensity: rig.fog.density, fogColor: rig.fogColor, sunDir: sunDir.toArray(), sunColor: dusk ? 0x9a6a48 : night ? 0x6a7a9a : 0xc8c0b0 });
    w.mesh.layers.set(1);
    group.add(w.mesh);
    updates.push((t) => w.update(t));
    if ((night || dusk) && s.reflections !== false && pano.glows.length) {
      const near = pano.glows.filter((g) => g[2] > pano.shoreZ - 160).sort((a, b) => b[2] - a[2]);
      const pick = [];
      for (let i = 0; i < near.length && pick.length < 48; i += Math.max(1, Math.floor(near.length / 48))) pick.push([near[i][0], near[i][1], near[i][2], 0xffb060, 1.2]);
      const wo = wetOverlay({ rect: [-1200, pano.shoreZ + 1, 1200, 400], lights: pick, y: 0.05, amount: night ? 1.4 : 0.6, sky: 0x000000, sheen: 0, fogDensity: rig.fog.density, water: true });
      group.add(wo.object); updates.push(wo.update);
    }
  }
  return finish(group, rig, {
    waveAt: w?.waveAt,
    update(t, c) { for (const u of updates) u(t, c); },
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fog.density, lineFar: 900, ...townGrade(s) },
    anchors: Object.fromEntries(Object.entries(pano.anchors).map(([k, v]) => [k, [v[0], v[1], v[2] + dz]])),
    groundY: pano.water ? null : (x, z) => pano.heightAt(x, z - dz), clampCamera: true,
    fx: [...rig.fx, ...smokes],
    shadowCut: s.shadowCut ?? 0.16,
  });
};

// ---------------------------------------------------------------- squares and railway stations
// SETS.square: urban-square.js    SETS.station: urban-station.js
