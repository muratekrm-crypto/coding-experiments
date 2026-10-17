// The ship catalogue: hull forms and superstructure layouts of the ships in the films, and the
// builder that turns a kind into merged, textured, three-level-of-detail geometry with separate
// training turrets and waving flags. Positions in the specs are metres from midships (+ forward),
// heights above the waterline.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { textTexture, flagTexture } from "./props.js";
import { Parts, TRS, hullForm, hullBox, hullGeometry, hullTexture, mergeGeos, loftN, ellipsePts } from "./naval-geo.js";
import { turret, shieldGun, funnel, tripod, pole, militaryMast, bridge, searchlight, cowl, casemate, nets, anchors, boat, davitBoat, rail, edgeRail, crane, flagstaff, rigging, cachedGeo, boatGeo, house, deckGear } from "./naval-parts.js";
import { clamp, lerp, DEG, rng } from "./util.js";

// ---------------------------------------------------------------- palettes
export const PAL = {
  rn: { paint: 0x646a70, paint2: 0x6e747a, hull: 0x5e6369, dark: 0x17181a, deck: 0x746a58, canvas: 0xaaa696, wood: 0x6a5a44, funnel: 0x7b8085, boot: 0x151515, bottom: 0x3e2824, turret: "british", ensign: "whiteensign", jack: "uk" },
  german: { paint: 0x757a7e, paint2: 0x7f8488, hull: 0x6f7478, dark: 0x18191b, deck: 0x7c705c, canvas: 0xb0aa98, wood: 0x6a5a44, funnel: 0x8d9295, boot: 0x1a1a1a, bottom: 0x4a2622, turret: "german", ensign: "kriegsflagge", jack: "germanjack" },
  ottoman: { paint: 0x72777a, paint2: 0x7c8184, hull: 0x6c7174, dark: 0x18191b, deck: 0x7c705c, canvas: 0xb0aa98, wood: 0x6a5a44, funnel: 0x898e90, boot: 0x1a1a1a, bottom: 0x4a2622, turret: "german", ensign: "ottoman", jack: "ottoman" },
  french: { paint: 0x5e625e, paint2: 0x686c68, hull: 0x4e524f, dark: 0x161818, deck: 0x6e6452, canvas: 0xa8a290, wood: 0x6a5a44, funnel: 0x5e625f, boot: 0x161616, bottom: 0x40282a, turret: "french", ensign: "france", jack: "france" },
  russian: { paint: 0x62676a, paint2: 0x6c7176, hull: 0x5a5f63, dark: 0x17181a, deck: 0x746a58, canvas: 0xaaa696, wood: 0x6a5a44, funnel: 0x2a2a2a, boot: 0x151515, bottom: 0x3e2824, turret: "british", ensign: "stAndrew", jack: "russia" },
  dark: { paint: 0x50555a, paint2: 0x5a5f64, hull: 0x464b50, dark: 0x141516, deck: 0x6a5e4a, canvas: 0x8a8678, wood: 0x5a4a38, funnel: 0x464b50, boot: 0x0e0e0e, bottom: 0x2e2220, turret: "small", ensign: "whiteensign" },
  merchant: { paint: 0xc8bea8, paint2: 0xd4ccb8, hull: 0x1f1e1d, dark: 0x151414, deck: 0x7a6a50, canvas: 0xa8a08a, wood: 0x5e4a34, funnel: 0x1c1c1c, boot: 0x5a2420, bottom: 0x4a2420, turret: "small", ensign: "redensign" },
  cunard: { paint: 0xd9d4c6, paint2: 0xe2ddd0, hull: 0x161616, dark: 0x121212, deck: 0x8a7a5e, canvas: 0xb8b2a0, wood: 0x6a5238, funnel: 0x9a4526, boot: 0x5c231d, bottom: 0x4a1f1a, turret: "small", ensign: "redensign" },
  launch: { paint: 0x2a2c2e, paint2: 0xc8c0aa, hull: 0x1c1d1e, dark: 0x111111, deck: 0x8a7a5e, canvas: 0xc2bca8, wood: 0x6a4a30, funnel: 0x2a2a2a, boot: 0x5a2420, bottom: 0x3a2420, turret: "small", ensign: "whiteensign" },
};

// ---------------------------------------------------------------- ship specs
// hull: see hullForm(); tex: paint texture extras; build(C): parts; pal: palette key
const R = (C) => C.form;
const dk = (C, x, z = 0) => C.form.deckY(x, z);
export const SHIPS = {};

// Iron Duke / King George V class super-dreadnought (1912-14)
SHIPS.dreadnought = {
  pal: "rn", smoke: "coal",
  hull: { L: 190, B: 27.4, T: 9, F: 5.9, sheerF: 2.4, sheerA: 0.5, decks: [{ x0: -44, x1: 200, h: 2.7 }], bow: { type: "straight", rake: 0.8 }, stern: { type: "cruiser", over: 2.2 }, entry: 0.36, run: 0.3, flare: 0.22, bilge: 6 },
  tex: { belt: [-66, 64, -1.6, 3.4], ports: [{ dy: 1.3, x0: -88, x1: 86, every: 4.2, gaps: [[-66, -40], [18, 50]] }, { dy: 3.6, x0: 52, x1: 84, every: 4 }, { dy: 3.4, x0: -88, x1: -72, every: 4 }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 64, cal: 13.5 });
    turret(C, { x: 49, cal: 13.5, level: 3.2 });
    bridge(C, { x: 36, ct: { r: 3.1, rz: 2.6, h: 2.8, dx: 3.2 }, levels: [{ y: 5.6, w: 9, d: 6.5, dx: -1, house: { w: 8, d: 5, h: 5.6 }, wings: 21, sl: [] }, { y: 8.3, w: 8.5, d: 6.0, dx: -1.0, wings: 12, cab: [2.4, 3.8, 2.2], sl: [[-0.5, 5.4], [-0.5, -5.4]] }] });
    const tp = tripod(C, { x: 29, h: 36, splay: 5.5, spread: 2.8, top: { w: 4.8, d: 4.4, h: 2.8 }, topmast: 13 });
    // boat deck / superstructure between the funnels
    house(C, 11, dk(C, 11) - 0.2, 0, 26, 3.0, 13, { door: true });
    funnel(C, { x: 20, rx: 3.5, rz: 2.4, top: 27, from: dk(C, 20) + 2.8, pipes: 2 });
    funnel(C, { x: 2, rx: 3.3, rz: 2.4, top: 27, from: dk(C, 2) + 2.8, pipes: 2 });
    for (const s of [-1, 1]) {
      boat(C, { x: 12, y: dk(C, 12) + 2.9, z: s * 4.4, L: 11, kind: "pinnace", crutch: true });
      boat(C, { x: 12, y: dk(C, 12) + 4.2, z: s * 4.6, L: 9, kind: "cutter" });
      searchlight(C, -1.5, dk(C, 0) + 7.5, s * 3.8, s * 90);
      searchlight(C, 22, dk(C, 22) + 9.5, s * 3.4, s * 60);
      for (const [dx, dz, h] of [[26, 5.8, 3.5], [16, 6.4, 3], [6, 6.2, 3.2], [-4, 5.2, 3.8], [-8, 5.8, 3]]) cowl(C, dx, dk(C, dx) + (Math.abs(dx - 11) < 13 ? 2.8 : 0), s * dz, h, 0.55, s > 0 ? 180 : 0);
      C.P.box("paint", -1.5, dk(C, 0) + 2.8, s * 3.8, 3, 4.2, 2.2);
      C.P.box("paint", 22, dk(C, 22) + 2.8, s * 3.4, 2.6, 6.3, 2);
    }
    C.P.box("paint", 12, dk(C, 12) + 3.0, 0, 3, 0.8, 1.2);
    turret(C, { x: -18, cal: 13.5 });
    // after superstructure with the mainmast and boat derrick
    house(C, -31, dk(C, -31) - 0.2, 0, 11, 3.0, 11, { door: true });
    house(C, -31, dk(C, -31) + 2.8, 0, 6, 2.4, 6);
    const mm = pole(C, { x: -30, h: 31, from: dk(C, -30) + 2.8, r: 0.55, topmast: 12, yards: [26] });
    deckGear(C, -94, 90, [[-38, -24], [-3, 26], [30, 42]], 5);
    C.P.rod("paint", [-29.2, dk(C, -30) + 3.5, 0], [-12, dk(C, -12) + 15, 0], 0.32, 0.22, 6);
    turret(C, { x: -54, cal: 13.5, level: 3.2, bearing: 180 });
    turret(C, { x: -69, cal: 13.5, bearing: 180 });
    for (const s of [-1, 1]) {
      for (const x of [44, 38, 32, 26, 20]) casemate(C, x, f.deckEdgeY(x) - 2.2, s);
      for (const x of [-24, -36]) casemate(C, x, f.deckEdgeY(x) - 1.8, s, 4.5);
    }
    nets(C, -62, 56, 11);
    anchors(C, 83, [2, 1]);
    edgeRail(C, -44.5, 92); edgeRail(C, -97, -44.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-94)) + 0.6, f.deckEdgeY(-94), 6.5, 18, "ensign");
    flagstaff(C, f.stemX(f.deckEdgeY(94)) - 1.2, f.deckEdgeY(94), 4, 10, "jack");
    rigging(C, tp.top, mm.top);
  },
};
// Lion class battlecruiser (1912-14)
SHIPS.battlecruiser = {
  pal: "rn", smoke: "coal",
  hull: { L: 213, B: 27, T: 8.7, F: 5.6, sheerF: 2.8, sheerA: 0.4, decks: [{ x0: -52, x1: 220, h: 2.6 }], bow: { type: "straight", rake: 1.4 }, stern: { type: "cruiser", over: 2.4 }, entry: 0.4, run: 0.3, flare: 0.3, bilge: 5.5 },
  tex: { belt: [-74, 72, -1.4, 3.2], ports: [{ dy: 1.3, x0: -100, x1: 98, every: 4.5, gaps: [[-74, -50], [20, 62]] }, { dy: 3.5, x0: 62, x1: 96, every: 4 }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 72, cal: 13.5 });
    turret(C, { x: 57, cal: 13.5, level: 3.2 });
    bridge(C, { x: 44, ct: { r: 3, rz: 2.5, h: 2.6, dx: 3.4 }, levels: [{ y: 5.4, w: 9, d: 6.5, dx: -1, house: { w: 8, d: 5, h: 5.4 }, wings: 20 }, { y: 8.1, w: 8.5, d: 6.0, dx: -1.0, wings: 12, cab: [2.4, 3.8, 2.2], sl: [[-0.5, 5.4], [-0.5, -5.4]] }] });
    const tp = tripod(C, { x: 37, h: 37, splay: 5.5, spread: 2.8, top: { w: 5, d: 4.6, h: 2.8 }, topmast: 12 });
    house(C, 16, dk(C, 16) - 0.2, 0, 34, 3.0, 12, { door: true });
    house(C, -28, dk(C, -28) - 0.2, 0, 12, 3.0, 11);
    deckGear(C, -104, 100, [[-48, -22], [-2, 34], [38, 50]], 6);
    funnel(C, { x: 28, rx: 4.2, rz: 2.6, top: 29, from: dk(C, 28) + 2.8, pipes: 2 });
    funnel(C, { x: 5, rx: 3.6, rz: 2.5, top: 29, from: dk(C, 5) + 2.8, pipes: 2 });
    turret(C, { x: -12, cal: 13.5 });
    funnel(C, { x: -28, rx: 3.6, rz: 2.5, top: 29, from: dk(C, -28) + 2.8, pipes: 2 });
    for (const s of [-1, 1]) {
      boat(C, { x: 16, y: dk(C, 16) + 2.9, z: s * 4.2, L: 11, kind: "pinnace", crutch: true });
      boat(C, { x: 16, y: dk(C, 16) + 4.2, z: s * 4.4, L: 9, kind: "cutter" });
      searchlight(C, 16, dk(C, 16) + 7.2, s * 3.5, s * 90);
      searchlight(C, -40, dk(C, -40) + 6, s * 3, s * 120);
      for (const [dx, dz, h] of [[35, 5.6, 3.4], [20, 6.2, 3], [0, 5.8, 3.2], [-20, 5.8, 3.4]]) cowl(C, dx, dk(C, dx) + (dx > 0 && dx < 33 ? 2.8 : 0), s * dz, h, 0.55, s > 0 ? 180 : 0);
      C.P.box("paint", 16, dk(C, 16) + 2.8, s * 3.5, 3, 4.4, 2.2);
      for (const x of [50, 44, 38, 32]) casemate(C, x, f.deckEdgeY(x) - 1.6, s, 3.6, 0.13);
      for (const x of [-36, -44]) casemate(C, x, f.deckEdgeY(x) - 1.6, s, 3.6, 0.13);
    }
    C.P.box("paint", -42, dk(C, -42) - 0.2, 0, 8, 5, 9);
    const mm = pole(C, { x: -42, h: 30, from: dk(C, -42) + 4.8, r: 0.45, topmast: 10, yards: [26] });
    turret(C, { x: -70, cal: 13.5, bearing: 180 });
    nets(C, -72, 64, 12);
    anchors(C, 94, [2, 1]);
    edgeRail(C, -52.5, 104); edgeRail(C, -108, -52.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-106)) + 0.6, f.deckEdgeY(-106), 6.5, 18, "ensign");
    flagstaff(C, f.stemX(f.deckEdgeY(106)) - 1.4, f.deckEdgeY(106), 4, 10, "jack");
    rigging(C, tp.top, mm.top);
  },
};
// Invincible class battlecruiser (Inflexible at the Dardanelles, Invincible at Jutland)
SHIPS.invincible = {
  pal: "rn", smoke: "coal",
  hull: { L: 172.8, B: 23.9, T: 8, F: 5.6, sheerF: 2.6, sheerA: 0.4, decks: [{ x0: -40, x1: 200, h: 2.6 }], bow: { type: "straight", rake: 1.2 }, stern: { type: "cruiser", over: 2 }, entry: 0.4, run: 0.3, flare: 0.28, bilge: 5.5 },
  tex: { belt: [-60, 60, -1.4, 3.0], ports: [{ dy: 1.3, x0: -82, x1: 80, every: 4.4, gaps: [[-60, -40], [10, 50]] }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 58, cal: 12 });
    bridge(C, { x: 46, ct: { r: 2.8, rz: 2.4, h: 2.6, dx: 2.6 }, levels: [{ y: 5.2, w: 8, d: 6, house: { w: 7, d: 4.6, h: 5.2 }, wings: 18 }, { y: 7.9, w: 6.4, d: 4.2, cab: [2.4, 3.2, 2.1], sl: [[-1, 3], [-1, -3]] }] });
    const tp = tripod(C, { x: 40, h: 33, splay: 5, spread: 2.6, top: { w: 4.4, d: 4, h: 2.6 }, topmast: 11 });
    funnel(C, { x: 32, rx: 3.2, rz: 2.3, top: 25, pipes: 2 });
    funnel(C, { x: 12, rx: 3.2, rz: 2.3, top: 25, pipes: 2 });
    turret(C, { x: 20, z: -7.2, cal: 12, bearing: -90 });
    turret(C, { x: -2, z: 7.2, cal: 12, bearing: 90 });
    funnel(C, { x: -12, rx: 3.2, rz: 2.3, top: 25, pipes: 2 });
    C.P.box("paint", 0, dk(C, 0) - 0.2, 0, 10, 2.8, 8);
    const mm = tripod(C, { x: -24, h: 29, splay: 4.5, spread: 2.4, top: { w: 3.6, d: 3.4, h: 2.2 }, topmast: 10, fwd: true });
    for (const s of [-1, 1]) { boat(C, { x: 2, y: dk(C, 2) + 2.7, z: s * 2.4, L: 10, kind: "pinnace" }); searchlight(C, 32, dk(C, 32) + 4, s * 3.8, s * 90); }
    turret(C, { x: -58, cal: 12, bearing: 180 });
    nets(C, -60, 50, 10);
    anchors(C, 77, [2, 1]);
    edgeRail(C, -40.5, 84); edgeRail(C, -88, -40.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-86)) + 0.6, f.deckEdgeY(-86), 6, 18, "ensign");
    rigging(C, tp.top, mm.top);
  },
};
// Queen Elizabeth class fast battleship (1915)
SHIPS.queenelizabeth = {
  pal: "rn", smoke: "oil",
  hull: { L: 196, B: 27.6, T: 9.2, F: 5.8, sheerF: 2.6, sheerA: 0.5, decks: [{ x0: -48, x1: 210, h: 2.7 }], bow: { type: "straight", rake: 0.9 }, stern: { type: "cruiser", over: 2.2 }, entry: 0.38, run: 0.3, flare: 0.24, bilge: 6 },
  tex: { belt: [-68, 66, -1.6, 3.4], ports: [{ dy: 1.3, x0: -92, x1: 90, every: 4.3, gaps: [[-68, -44], [20, 52]] }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 66, cal: 15 });
    turret(C, { x: 50, cal: 15, level: 3.4 });
    bridge(C, { x: 36, ct: { r: 3.2, rz: 2.7, h: 2.9, dx: 3.4 }, levels: [{ y: 5.8, w: 9, d: 7, dx: -1, house: { w: 8, d: 5.4, h: 5.8 }, wings: 22 }, { y: 8.6, w: 8.6, d: 6.2, dx: -1.0, wings: 12.5, cab: [2.6, 4.0, 2.2], sl: [[-0.5, 5.6], [-0.5, -5.6]] }] });
    const tp = tripod(C, { x: 29, h: 37, splay: 5.8, spread: 2.9, top: { w: 5, d: 4.6, h: 3 }, topmast: 12 });
    house(C, 8, dk(C, 8) - 0.2, 0, 30, 3.0, 13, { door: true });
    funnel(C, { x: 18, rx: 4.4, rz: 2.8, top: 28, from: dk(C, 18) + 2.8, pipes: 2 });
    funnel(C, { x: -1, rx: 3.6, rz: 2.6, top: 27.5, from: dk(C, -1) + 2.8, pipes: 2 });
    for (const s of [-1, 1]) {
      boat(C, { x: 8, y: dk(C, 8) + 2.9, z: s * 4.4, L: 11, kind: "pinnace", crutch: true });
      boat(C, { x: 8, y: dk(C, 8) + 4.2, z: s * 4.6, L: 9, kind: "cutter" });
      searchlight(C, 8, dk(C, 8) + 7.4, s * 3.8, s * 90);
      for (const x of [42, 36, 30, 24, 16, 10]) casemate(C, x, f.deckEdgeY(x) - 2.4, s, 4.2, 0.17);
      for (const [dx, dz, h] of [[24, 6.0, 3.4], [-8, 5.8, 3.6]]) cowl(C, dx, dk(C, dx) + 2.8, s * dz, h, 0.55, s > 0 ? 180 : 0);
    }
    house(C, -24, dk(C, -24) - 0.2, 0, 12, 3.0, 11, { door: true });
    const mm = pole(C, { x: -24, h: 30, from: dk(C, -24) + 2.8, r: 0.5, topmast: 11, yards: [26] });
    deckGear(C, -96, 92, [[-30, 24], [26, 40]], 8);
    turret(C, { x: -56, cal: 15, level: 3.4, bearing: 180 });
    turret(C, { x: -72, cal: 15, bearing: 180 });
    anchors(C, 86, [2, 1]);
    edgeRail(C, -48.5, 96); edgeRail(C, -99, -48.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-97)) + 0.6, f.deckEdgeY(-97), 6.5, 18, "ensign");
    flagstaff(C, f.stemX(f.deckEdgeY(97)) - 1.2, f.deckEdgeY(97), 4, 10, "jack");
    rigging(C, tp.top, mm.top);
  },
};
// Formidable / Canopus class pre-dreadnought (HMS Irresistible, HMS Ocean, 1898-1902)
SHIPS.predreadnought = {
  pal: "rn", smoke: "coal",
  hull: { L: 131.6, B: 22.9, T: 8.2, F: 5.0, sheerF: 2.2, sheerA: 0.5, decks: [{ x0: -34, x1: 150, h: 2.5 }], bow: { type: "ram", ram: 3.4, tumble: 0.5 }, stern: { type: "cruiser", over: 1.6 }, entry: 0.34, run: 0.3, flare: 0.1, tumble: 0.05, bilge: 5 },
  tex: { belt: [-46, 44, -1.6, 2.6], ports: [{ dy: 1.2, x0: -62, x1: 60, every: 3.8, gaps: [[-24, 30]] }, { dy: 3.4, x0: 34, x1: 58, every: 3.6 }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 42, cal: 12, style: "hood" });
    bridge(C, { x: 29, ct: { r: 2.4, rz: 2.2, h: 2.6, dx: 3.2 }, levels: [{ y: 4.4, w: 7, d: 5, house: { w: 6, d: 4, h: 4.4 }, wings: 16 }, { y: 7.2, w: 7.4, d: 5.0, wings: 10, cab: [2.0, 3.2, 2.1], sl: [[-0.4, 4.4], [-0.4, -4.4]] }] });
    const fm = pole(C, { x: 24, h: 27, r: 0.6, tops: [{ y: 19.5, r: 2.2, h: 1.4, guns: 2 }], topmast: 12, yards: [23] });
    house(C, -4, dk(C, -4) - 0.2, 0, 34, 2.8, 12, { door: true });
    funnel(C, { x: 9, rx: 2.5, rz: 2.2, top: 25, from: dk(C, 9) + 2.6, pipes: 1, cap: 1.4 });
    deckGear(C, -64, 62, [[-22, 14], [24, 34]], 9);
    funnel(C, { x: -5, rx: 2.5, rz: 2.2, top: 25, from: dk(C, -5) + 2.6, pipes: 1, cap: 1.4 });
    for (const s of [-1, 1]) {
      boat(C, { x: -14, y: dk(C, -14) + 2.7, z: s * 3.6, L: 10, kind: "pinnace", crutch: true });
      boat(C, { x: -14, y: dk(C, -14) + 4.0, z: s * 3.8, L: 8.5, kind: "cutter" });
      for (const [dx, dz, h] of [[16, 5.2, 3.2], [2, 5.6, 3.6], [-10, 5.4, 3]]) cowl(C, dx, dk(C, dx) + 2.6, s * dz, h, 0.6, s > 0 ? 180 : 0);
      searchlight(C, 2, dk(C, 2) + 5.8, s * 4.2, s * 90);
      for (const x of [22, 10, -10, -20]) casemate(C, x, f.deckEdgeY(x) - 1.6, s, 5, 0.17);
      for (const x of [16, -2, -16]) casemate(C, x, f.deckEdgeY(x) - 4.2, s, 5, 0.17);
      C.P.rod("paint", [-19, dk(C, -19) + 3, s * 1.2], [-6, dk(C, -6) + 15, s * 4], 0.28, 0.2, 6);
    }
    const mm = pole(C, { x: -22, h: 26, from: dk(C, -22) + 2.6, r: 0.55, tops: [{ y: 18.5, r: 2.0, h: 1.3, guns: 2 }], topmast: 11, yards: [22] });
    turret(C, { x: -46, cal: 12, style: "hood", bearing: 180 });
    nets(C, -48, 40, 8);
    anchors(C, 57, [2, 1]);
    edgeRail(C, -34.5, 64); edgeRail(C, -67, -34.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-65)) + 0.5, f.deckEdgeY(-65), 5.5, 18, "ensign");
    flagstaff(C, f.stemX(f.deckEdgeY(64)) - 1, f.deckEdgeY(64), 4, 12, "jack");
    rigging(C, fm.top, mm.top);
  },
};
// Lord Nelson class (HMS Agamemnon, 1908)
SHIPS.agamemnon = {
  pal: "rn", smoke: "coal",
  hull: { L: 135.2, B: 24.2, T: 8.2, F: 5.2, sheerF: 2.2, sheerA: 0.5, decks: [{ x0: -36, x1: 150, h: 2.5 }], bow: { type: "ram", ram: 2.8, tumble: 0.4 }, stern: { type: "cruiser", over: 1.6 }, entry: 0.36, run: 0.3, flare: 0.1, tumble: 0.03, bilge: 5.5 },
  tex: { belt: [-48, 46, -1.6, 2.8], ports: [{ dy: 1.2, x0: -64, x1: 62, every: 3.8, gaps: [[-40, 36]] }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 46, cal: 12 });
    bridge(C, { x: 32, ct: { r: 2.6, rz: 2.3, h: 2.6, dx: 3.2 }, levels: [{ y: 4.6, w: 8, d: 5.5, house: { w: 7, d: 4.4, h: 4.6 }, wings: 17 }, { y: 7.4, w: 7.8, d: 5.4, wings: 11, cab: [2.2, 3.4, 2.1], sl: [[-0.4, 4.8], [-0.4, -4.8]] }] });
    const tp = tripod(C, { x: 26, h: 31, splay: 4.8, spread: 2.5, top: { w: 4.2, d: 3.8, h: 2.4 }, topmast: 11 });
    house(C, 1, dk(C, 1) - 0.2, 0, 22, 2.8, 11, { door: true });
    deckGear(C, -66, 64, [[-12, 14], [26, 36]], 10);
    funnel(C, { x: 9, rx: 3.0, rz: 2.4, top: 25, from: dk(C, 9) + 2.6, pipes: 2 });
    funnel(C, { x: -6, rx: 2.8, rz: 2.3, top: 24.5, from: dk(C, -6) + 2.6, pipes: 2 });
    for (const s of [-1, 1]) {
      turret(C, { x: 28, z: s * 7.8, cal: 9.2, guns: 1, bearing: s * 90 });
      turret(C, { x: 14, z: s * 8.2, cal: 9.2, bearing: s * 90 });
      turret(C, { x: -16, z: s * 8.2, cal: 9.2, bearing: s * 90 });
      turret(C, { x: -30, z: s * 7.8, cal: 9.2, guns: 1, bearing: s * 90 });
      boat(C, { x: 1, y: dk(C, 1) + 2.7, z: s * 3.2, L: 10, kind: "pinnace", crutch: true });
      searchlight(C, 1, dk(C, 1) + 5.6, s * 4.2, s * 90);
      cowl(C, -12, dk(C, -12), s * 3.4, 3.4, 0.55, s > 0 ? 180 : 0);
    }
    const mm = pole(C, { x: -24, h: 25, r: 0.5, topmast: 10, yards: [21] });
    turret(C, { x: -48, cal: 12, bearing: 180 });
    nets(C, -50, 42, 8);
    anchors(C, 59, [2, 1]);
    edgeRail(C, -36.5, 66); edgeRail(C, -69, -36.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-67)) + 0.5, f.deckEdgeY(-67), 5.5, 18, "ensign");
    rigging(C, tp.top, mm.top);
  },
};
// French pre-dreadnought Bouvet (1898): tumblehome, ram, military masts, single turrets
SHIPS.bouvet = {
  pal: "french", smoke: "coal",
  hull: { L: 122.4, B: 21.4, T: 8.4, F: 6.6, sheerF: 1.8, sheerA: 0.4, decks: [{ x0: -40, x1: 140, h: 2.3 }], bow: { type: "ram", ram: 3.6, tumble: 1.2, ramY: 0.66 }, stern: { type: "cruiser", over: 1.2 }, entry: 0.3, run: 0.28, flare: 0.0, tumble: 0.28, bilge: 5 },
  tex: { belt: [-58, 58, -1.8, 1.8], ports: [{ dy: 1.4, x0: -58, x1: 56, every: 3.4, gaps: [[-12, 12]] }, { dy: 4.0, x0: -50, x1: 50, every: 4, gaps: [[-30, 30]] }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 43, cal: 12, style: "french" });
    turret(C, { x: -45, cal: 12, style: "french", bearing: 180 });
    for (const s of [-1, 1]) {
      const hw = f.halfW(0, f.deckEdgeY(0));
      C.P.cyl("paint", 0, f.deckEdgeY(0) - 3.5, s * (hw - 0.8), 3.6, 3.6, 18);
      turret(C, { x: 0, z: s * (hw - 0.8), cal: 10.8, style: "french", deck: f.deckEdgeY(0), bearing: s * 90 });
      for (const x of [26, 15, -15, -26]) turret(C, { x, z: s * (f.halfW(x, f.deckEdgeY(x)) - 1.6), cal: 5.4, style: "french", deck: f.deckEdgeY(x), bearing: s * (x > 0 ? 60 : 120) });
    }
    // towering central superstructure and bridge around the foremast
    house(C, 20, dk(C, 20) - 0.2, 0, 18, 3.6, 11, { door: true });
    house(C, -18, dk(C, -18) - 0.2, 0, 14, 3.2, 10, { door: true });
    deckGear(C, -58, 56, [[-26, 30]], 11);
    bridge(C, { x: 30, ct: { r: 2.6, rz: 2.3, h: 2.8, dx: 3.2 }, levels: [{ y: 6.2, w: 10, d: 6, house: { w: 8, d: 5, h: 2.6 }, wings: 17 }, { y: 9.0, w: 8, d: 4.6, cab: [2.4, 3.4, 2.2], sl: [[-0.6, 3.2], [-0.6, -3.2]] }, { y: 11.6, w: 5, d: 3.4 }] });
    const fm = militaryMast(C, { x: 26, h: 36, from: dk(C, 26) + 3.4, tops: [22, 30], topmast: 9 });
    funnel(C, { x: 12, rx: 2.5, rz: 2.3, top: 27, from: dk(C, 12) + 3.4, pipes: 1, cap: 1.2 });
    funnel(C, { x: -10, rx: 2.5, rz: 2.3, top: 27, from: dk(C, -10) + 3.0, pipes: 1, cap: 1.2 });
    const mm = militaryMast(C, { x: -26, h: 32, from: dk(C, -26) + 3.0, tops: [20, 27], topmast: 8 });
    for (const s of [-1, 1]) { boat(C, { x: 1, y: dk(C, 1) + 1.0, z: s * 3.2, L: 9, kind: "pinnace" }); cowl(C, 4, dk(C, 4), s * 3.6, 4, 0.6, s > 0 ? 180 : 0); searchlight(C, 20, dk(C, 20) + 3.4, s * 4.2, s * 90); }
    anchors(C, 52, [1, 1]);
    edgeRail(C, -40.5, 60); edgeRail(C, -63, -40.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-61)) + 0.5, f.deckEdgeY(-61), 5, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// Moltke class battlecruiser SMS Goeben / Yavuz Sultan Selim (1912)
SHIPS.goeben = {
  pal: "german", smoke: "coal",
  hull: { L: 186.6, B: 29.4, T: 9.2, F: 5.4, sheerF: 2.8, sheerA: 0.4, decks: [{ x0: -38, x1: 200, h: 2.4 }], bow: { type: "straight", rake: 0.5 }, stern: { type: "cruiser", over: 1.8 }, entry: 0.34, run: 0.3, flare: 0.16, bilge: 6 },
  tex: { belt: [-64, 60, -1.6, 3.0], ports: [{ dy: 1.2, x0: -88, x1: 86, every: 3.9, gaps: [[-40, 42]] }, { dy: 3.4, x0: 46, x1: 84, every: 3.8 }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 64, cal: 11 });
    bridge(C, { x: 51, ct: { r: 3.0, rz: 2.6, h: 2.8, dx: 2.8 }, levels: [{ y: 4.8, w: 9, d: 6.2, house: { w: 7.5, d: 5, h: 4.8 }, wings: 22, sl: [[0, 10], [0, -10]] }, { y: 7.6, w: 8.5, d: 5.8, wings: 12, cab: [2.2, 4.0, 2.2] }] });
    const fm = pole(C, { x: 45, h: 36, r: 0.6, tops: [{ y: 22, r: 2.4, h: 1.0 }, { y: 30, r: 1.4, h: 1.2 }], topmast: 10, yards: [33, 27] });
    funnel(C, { x: 30, rx: 3.4, rz: 2.6, top: 25.5, pipes: 2, cap: 1.2 });
    for (const s of [-1, 1]) {
      const zz = s * 9.2;
      turret(C, { x: s > 0 ? 3 : 14, z: zz, cal: 11, bearing: s * 90 });
      for (const x of [38, 30, 22, -4, -12, -20]) casemate(C, x, f.deckEdgeY(x) - 1.9, s, 4.5, 0.15);
      crane(C, -16, s * 6.2, 11, 13, s > 0 ? 40 : -40);
      boat(C, { x: -16, y: dk(C, -16) + 0.6, z: s * 2.2, L: 11, kind: "pinnace", crutch: true });
      searchlight(C, 30, dk(C, 30) + 5, s * 3.6, s * 90);
      cowl(C, 21, dk(C, 21), s * 3.8, 3.6, 0.6, s > 0 ? 180 : 0);
      cowl(C, -6, dk(C, -6), s * 3.6, 3.6, 0.6, s > 0 ? 180 : 0);
    }
    house(C, 30, dk(C, 30) - 0.2, 0, 10, 2.6, 8, { door: true });
    funnel(C, { x: -8, rx: 3.4, rz: 2.6, top: 25.5, pipes: 2, cap: 1.2 });
    house(C, -8, dk(C, -8) - 0.2, 0, 10, 2.6, 8);
    house(C, -30, dk(C, -30) - 0.2, 0, 10, 3, 9, { door: true });
    deckGear(C, -92, 90, [[-36, -2], [24, 36], [44, 56]], 7);
    const mm = pole(C, { x: -30, h: 32, from: dk(C, -30) + 2.8, r: 0.5, tops: [{ y: 20, r: 2.0, h: 1.0 }], topmast: 9, yards: [28] });
    turret(C, { x: -47, cal: 11, level: 2.9, bearing: 180 });
    turret(C, { x: -64, cal: 11, bearing: 180 });
    nets(C, -60, 54, 11);
    anchors(C, 82, [2, 1]);
    edgeRail(C, -38.5, 91); edgeRail(C, -95, -38.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-93)) + 0.6, f.deckEdgeY(-93), 6, 18, "ensign");
    flagstaff(C, f.stemX(f.deckEdgeY(93)) - 1, f.deckEdgeY(93), 4, 10, "jack");
    rigging(C, fm.top, mm.top);
  },
};
// Magdeburg class light cruiser SMS Breslau / Midilli (1912)
SHIPS.breslau = {
  pal: "german", smoke: "coal",
  hull: { L: 138.7, B: 13.5, T: 4.4, F: 3.4, sheerF: 1.8, sheerA: 0.3, decks: [{ x0: 22, x1: 150, h: 2.3 }], bow: { type: "plough", ram: 1.4 }, stern: { type: "cruiser", over: 1.2 }, entry: 0.36, run: 0.34, flare: 0.2, bilge: 4 },
  tex: { ports: [{ dy: 1.1, x0: -66, x1: 64, every: 3.2 }], strake: 1.2 },
  build(C) {
    const f = R(C);
    for (const s of [-1, 1]) {
      shieldGun(C, { x: 52, z: s * 2.4, s: 0.42 });
      shieldGun(C, { x: -54, z: s * 2.2, s: 0.42, bearing: 180 });
      for (const x of [24, 10, -8, -24]) shieldGun(C, { x, z: s * (f.halfW(x, f.deckEdgeY(x)) - 1.2), s: 0.42, bearing: s * 90 });
      searchlight(C, 34, dk(C, 34) + 4.6, s * 2.2, s * 90);
    }
    bridge(C, { x: 36, ct: { r: 1.6, rz: 1.4, h: 2.2, dx: 1.8 }, levels: [{ y: 3.6, w: 6, d: 4, house: { w: 5, d: 3.4, h: 3.6 }, wings: 11 }] });
    const fm = pole(C, { x: 31, h: 29, r: 0.4, tops: [{ y: 18, r: 1.2, h: 0.9 }], topmast: 8, yards: [24] });
    for (const x of [18, 7, -4, -15]) funnel(C, { x, rx: 1.7, rz: 1.35, top: 18.5, pipes: 1, cap: 0.9 });
    C.P.box("paint", 2, dk(C, 2) - 0.2, 0, 42, 1.8, 6);
    for (const s of [-1, 1]) boat(C, { x: -26, y: dk(C, -26) + 0.5, z: s * 2.8, L: 8, kind: "cutter" });
    const mm = pole(C, { x: -40, h: 25, r: 0.35, topmast: 7, yards: [21] });
    anchors(C, 63, [1, 1]);
    edgeRail(C, -70, 22); edgeRail(C, 22.5, 68);
    flagstaff(C, f.sternX(f.deckEdgeY(-69)) + 0.4, f.deckEdgeY(-69), 5, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// Minotaur class armoured cruiser (HMS Defence)
SHIPS.cruiser = {
  pal: "rn", smoke: "coal",
  hull: { L: 158.2, B: 22.7, T: 8, F: 5.2, sheerF: 2.4, sheerA: 0.4, decks: [{ x0: -34, x1: 180, h: 2.5 }], bow: { type: "straight", rake: 1.0 }, stern: { type: "cruiser", over: 1.8 }, entry: 0.36, run: 0.3, flare: 0.2, bilge: 5 },
  tex: { belt: [-56, 56, -1.4, 2.6], ports: [{ dy: 1.2, x0: -76, x1: 74, every: 3.8, gaps: [[-44, 44]] }] },
  build(C) {
    const f = R(C);
    turret(C, { x: 58, cal: 9.2 });
    turret(C, { x: -60, cal: 9.2, bearing: 180 });
    bridge(C, { x: 48, ct: { r: 2.4, rz: 2.1, h: 2.4, dx: 2.8 }, levels: [{ y: 4.6, w: 8, d: 5, house: { w: 6.4, d: 4, h: 4.6 }, wings: 16 }, { y: 7.2, w: 6, d: 3.6, cab: [2.2, 3, 2], sl: [[-0.6, 2.8], [-0.6, -2.8]] }] });
    const fm = tripod(C, { x: 42, h: 32, splay: 4.6, spread: 2.4, top: { w: 4, d: 3.6, h: 2.4 }, topmast: 11 });
    house(C, 6, dk(C, 6) - 0.2, 0, 56, 2.6, 10, { door: true });
    deckGear(C, -76, 74, [[-24, 36], [42, 52]], 12);
    for (const x of [30, 15, 0, -15]) funnel(C, { x, rx: 2.3, rz: 2.0, top: 24, from: dk(C, x) + 2.4, pipes: 1, cap: 1.2 });
    for (const s of [-1, 1]) {
      for (const x of [36, 20, -2, -24, -40]) turret(C, { x, z: s * (f.halfW(x, f.deckEdgeY(x)) - 2.6), cal: 7.5, guns: 1, bearing: s * 90 });
      boat(C, { x: -24, y: dk(C, -24) + 2.5, z: s * 2.6, L: 9, kind: "cutter" });
    }
    const mm = pole(C, { x: -30, h: 30, from: dk(C, -30) + 2.4, r: 0.5, topmast: 10, yards: [26] });
    nets(C, -56, 48, 9);
    anchors(C, 70, [2, 1]);
    edgeRail(C, -34.5, 78); edgeRail(C, -81, -34.5);
    flagstaff(C, f.sternX(f.deckEdgeY(-79)) + 0.5, f.deckEdgeY(-79), 6, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// Russian protected cruiser Aurora (1903): three tall funnels
SHIPS.aurora = {
  pal: "russian", smoke: "coal",
  hull: { L: 126.8, B: 16.8, T: 6.4, F: 4.4, sheerF: 2.0, sheerA: 0.5, decks: [{ x0: 38, x1: 150, h: 2.4 }, { x0: -150, x1: -44, h: 2.2 }], bow: { type: "ram", ram: 2.2, tumble: 0.3 }, stern: { type: "cruiser", over: 1.6 }, entry: 0.34, run: 0.3, flare: 0.08, tumble: 0.05, bilge: 4.5 },
  tex: { ports: [{ dy: 1.2, x0: -60, x1: 58, every: 3.2 }] },
  build(C) {
    const f = R(C);
    shieldGun(C, { x: 56, s: 0.5 });
    shieldGun(C, { x: -58, s: 0.5, bearing: 180 });
    for (const s of [-1, 1]) for (const x of [30, 18, 4, -10, -24, -36]) shieldGun(C, { x, z: s * (f.halfW(x, f.deckEdgeY(x)) - 1.3), s: 0.42, bearing: s * 90 });
    bridge(C, { x: 44, ct: { r: 1.8, h: 2.4, dx: 2 }, levels: [{ y: 4.2, w: 7, d: 4, house: { w: 5.6, d: 3.4, h: 4.2 }, wings: 14, sl: [[0, 6.5], [0, -6.5]] }] });
    const fm = pole(C, { x: 38, h: 30, r: 0.45, tops: [{ y: 18, r: 1.5, h: 1.0 }], topmast: 9, yards: [25] });
    for (const x of [16, 2, -12]) funnel(C, { x, rx: 1.9, rz: 1.7, top: 25, pipes: 1, cap: 1.6, color: "dark" });
    C.P.box("paint", 2, dk(C, 2) - 0.2, 0, 40, 2.2, 8);
    for (const s of [-1, 1]) { boat(C, { x: -20, y: dk(C, -20) + 0.5, z: s * 3.4, L: 8, kind: "cutter" }); cowl(C, 9, dk(C, 9) + 2, s * 3, 3.4, 0.55, s > 0 ? 180 : 0); cowl(C, -5, dk(C, -5) + 2, s * 3, 3.4, 0.55, s > 0 ? 180 : 0); }
    const mm = pole(C, { x: -38, h: 28, r: 0.4, topmast: 8, yards: [24] });
    anchors(C, 58, [1, 1]);
    edgeRail(C, -64, 64);
    flagstaff(C, f.sternX(f.deckEdgeY(-63)) + 0.5, f.deckEdgeY(-63), 5, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// British destroyer (Laforey / L class, 1913)
SHIPS.destroyer = {
  pal: "dark", smoke: "oil",
  hull: { L: 82, B: 8.3, T: 3.0, F: 2.1, sheerF: 1.0, sheerA: 0.3, decks: [{ x0: 17, x1: 90, h: 1.6 }], bow: { type: "straight", rake: 1.4 }, stern: { type: "cruiser", over: 0.9 }, entry: 0.4, run: 0.32, flare: 0.3, bilge: 3.5 },
  tex: { ports: [{ dy: 0.8, x0: 18, x1: 36, every: 2.2 }, { dy: 0.8, x0: -36, x1: -24, every: 2.2 }], strake: 1.0, rust: 0.4 },
  build(C) {
    const f = R(C);
    shieldGun(C, { x: 30, s: 0.3 });
    bridge(C, { x: 19.5, levels: [{ y: 2.6, w: 4.6, d: 3, house: { w: 3.6, d: 2.6, h: 2.6 }, wings: 7.4, sl: [[-0.3, 2.8]] }] });
    const fm = pole(C, { x: 16, h: 17, r: 0.22, topmast: 5, yards: [14] });
    for (const x of [8, -1.5, -11]) funnel(C, { x, rx: 1.3, rz: 1.0, top: 9.6, pipes: 0, cap: 0.6, rake: 4, casing: false });
    shieldGun(C, { x: -6, s: 0.3, bearing: 90 });
    for (const x of [-18, -28]) { C.P.cyl("paint", x, dk(C, x), 0, 0.9, 0.5, 10); for (const s of [-1, 1]) C.P.rod("dark", [x - 2.5, dk(C, x) + 0.9, s * 0.4], [x + 2.8, dk(C, x) + 0.9, s * 0.4], 0.28, 0.28, 8); }
    shieldGun(C, { x: -36, s: 0.3, bearing: 180 });
    for (const s of [-1, 1]) boat(C, { x: 3, y: dk(C, 3) + 0.4, z: s * 2.6, L: 6, kind: "whaler" });
    const mm = pole(C, { x: -24, h: 10, r: 0.15, topmast: 2, yards: [9] });
    anchors(C, 37, [1, 1]);
    edgeRail(C, -41, 17); edgeRail(C, 17.5, 40);
    flagstaff(C, f.sternX(f.deckEdgeY(-40)) + 0.3, f.deckEdgeY(-40), 3.5, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// German / Ottoman torpedo boat (Schichau, Muavenet-i Milliye class)
SHIPS.torpedoboat = {
  pal: "ottoman", smoke: "coal",
  hull: { L: 74, B: 7.9, T: 3.0, F: 1.8, sheerF: 1.0, sheerA: 0.2, decks: [{ x0: 22, x1: 80, h: 1.2 }], bow: { type: "straight", rake: 0.9 }, stern: { type: "cruiser", over: 0.8 }, entry: 0.4, run: 0.32, flare: 0.2, bilge: 3.5, camber: 0.5 },
  tex: { strake: 1.0, rust: 0.5 },
  build(C) {
    const f = R(C);
    shieldGun(C, { x: 27, s: 0.28 });
    bridge(C, { x: 20, levels: [{ y: 2.4, w: 4, d: 2.6, house: { w: 3.2, d: 2.2, h: 2.4 }, wings: 6.4 }] });
    const fm = pole(C, { x: 17, h: 14, r: 0.2, topmast: 4, yards: [12] });
    funnel(C, { x: 6, rx: 1.3, rz: 1.0, top: 9, cap: 0.5, rake: 5, casing: false, pipes: 0 });
    funnel(C, { x: -6, rx: 1.3, rz: 1.0, top: 9, cap: 0.5, rake: 5, casing: false, pipes: 0 });
    for (const x of [-14, -24]) { C.P.cyl("paint", x, dk(C, x), 0, 0.8, 0.4, 10); C.P.rod("dark", [x - 2.2, dk(C, x) + 0.8, 0], [x + 2.6, dk(C, x) + 0.8, 0], 0.26, 0.26, 8); }
    shieldGun(C, { x: -32, s: 0.28, bearing: 180 });
    const mm = pole(C, { x: -19, h: 9, r: 0.14, topmast: 2, yards: [8] });
    edgeRail(C, -36, 36);
    flagstaff(C, f.sternX(f.deckEdgeY(-36)) + 0.3, f.deckEdgeY(-36), 3, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// U-boat (U-19 / U-20 class, 1913): surfaced; see PROPS.ship depth options
SHIPS.uboat = {
  pal: "dark", smoke: "none", colors: { hull: 0x3c4043, paint: 0x3c4043, boot: 0x2a2c2e, bottom: 0x2a2c2e },
  hull: { L: 64.2, B: 6.1, T: 3.6, F: 1.5, sheerF: 0.9, sheerA: 0.3, bow: { type: "uboat", rake: 2.2, cut: 3 }, stern: { type: "canoe", over: 1.2, cut: 3 }, entry: 0.3, run: 0.32, flare: 0, tumble: 0.62, bilge: 2.2, camber: 0.1, flareA: 0 },
  tex: { strake: 1.1, rust: 0.6, bootLo: -0.2, bootHi: 0.3 },
  build(C) {
    const f = R(C);
    const y0 = dk(C, 2);
    const n = C.lod === 0 ? 18 : 10;
    C.P.add("paint", loftN([{ y: y0 - 0.4, pts: ellipsePts(3.2, 1.3, n) }, { y: y0 + 1.6, pts: ellipsePts(2.9, 1.2, n) }, { y: y0 + 2.4, pts: ellipsePts(2.4, 1.05, n, -0.3) }]), TRS(2, 0, 0));
    C.P.box("paint", 1.6, y0 + 2.4, 0, 4.8, 0.2, 2.0);
    C.meta.spots.bridge = [1.8, y0 + 2.6, 0];
    for (const [px, ph] of [[3.4, 5.5], [2.6, 4.6]]) C.P.rod("dark", [px, y0 + 2, 0], [px, y0 + 2 + ph, 0], 0.12, 0.08, 6);
    C.meta.periscope = [3.4, y0 + 7.5, 0];
    shieldGun(C, { x: 11, s: 0.28, y: y0 });
    // net cutter at the bow and jumping wires
    const bx = f.stemX(f.deckEdgeY(31)) - 0.4, by = f.deckEdgeY(31);
    C.P.rod("dark", [bx - 1.5, by, 0], [bx + 0.4, by + 1.6, 0], 0.08, 0.08, 4);
    for (let i = 0; i < 4; i++) C.P.box("dark", bx - 1.2 + i * 0.4, by + 0.3 + i * 0.35, 0, 0.3, 0.12, 0.08, 0, 0, 0.8);
    C.P.seg([bx + 0.4, by + 1.6, 0], [3.4, y0 + 6.8, 0]);
    C.P.seg([3.4, y0 + 6.8, 0], [f.sternX(f.deckEdgeY(-31)) + 1.5, f.deckEdgeY(-31) + 0.4, 0]);
    edgeRail(C, -2, 6, 0.9);
    flagstaff(C, 0, y0 + 2.4, 2.5, 5, "ensign");
  },
};
// Ottoman minelayer Nusret (1911)
SHIPS.minelayer = {
  pal: "ottoman", smoke: "coal", colors: { hull: 0x3e4245, boot: 0x2a1c18 },
  hull: { L: 40, B: 7.5, T: 2.3, F: 1.6, sheerF: 1.0, sheerA: 0.4, decks: [{ x0: 12, x1: 50, h: 0.9 }], bow: { type: "straight", rake: 0.4 }, stern: { type: "counter", over: 1.4 }, entry: 0.34, run: 0.3, flare: 0.15, bilge: 3.2 },
  tex: { ports: [{ dy: 0.7, x0: -14, x1: 14, every: 2.2 }], strake: 1.0, rust: 0.6 },
  build(C) {
    const f = R(C);
    C.P.box("paint", 4.5, dk(C, 4.5) - 0.1, 0, 4, 2.2, 4.4);
    bridge(C, { x: 5, levels: [{ y: 2.2, w: 4.6, d: 3, wings: 6.8, sl: [[0.4, 2.9]] }] });
    funnel(C, { x: 0, rx: 0.8, rz: 0.72, top: 10.2, rake: 6, cap: 0.7, pipes: 1, casing: false });
    C.P.box("paint", -4, dk(C, -4) - 0.1, 0, 5, 1.8, 3.6);
    const fm = pole(C, { x: 10, h: 12.5, r: 0.18, topmast: 3, yards: [10], derrick: { len: 7, ang: 30, dir: 1 } });
    const mm = pole(C, { x: -9, h: 11.5, r: 0.16, topmast: 3, yards: [9], derrick: { len: 6, ang: 30, dir: -1 } });
    // mine rails and mines on the after deck
    const mines = [];
    for (const s of [-1, 1]) {
      for (let x = -7.5; x > f.sternX(1.5) + 1; x -= 1.1) mines.push([x, dk(C, x, s * 2.3), s * 2.3]);
      C.P.box("dark", -13, dk(C, -13, s * 2.3), s * 2.3, 13, 0.14, 0.6);
    }
    C.meta.mines = mines;
    for (const s of [-1, 1]) boat(C, { x: -3, y: dk(C, -3) + 1.9, z: s * 1.6, L: 5, kind: "whaler" });
    edgeRail(C, -19, 19);
    flagstaff(C, f.sternX(f.deckEdgeY(-19)) + 0.3, f.deckEdgeY(-19), 3, 20, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// Cunard liner Lusitania (1907)
SHIPS.liner = {
  pal: "cunard", smoke: "coal", lights: true,
  hull: { L: 239.9, B: 26.7, T: 10.2, F: 11.0, sheerF: 2.4, sheerA: 1.0, decks: [{ x0: 70, x1: 260, h: 2.6 }], bow: { type: "straight", rake: 0.6 }, stern: { type: "counter", over: 5.5 }, entry: 0.3, run: 0.26, flare: 0.08, bilge: 7 },
  tex: { ports: [{ dy: 1.5, x0: -110, x1: 110, every: 2.2, litFrac: 0.6 }, { dy: 3.9, x0: -106, x1: 104, every: 2.2 }, { dy: 6.3, x0: -100, x1: 100, every: 2.2 }, { dy: 8.6, x0: -86, x1: 86, every: 2.6 }], strake: 1.6, rust: 0.15, bootLo: -0.8, bootHi: 0.5 },
  build(C) {
    const f = R(C);
    const y0 = f.deckEdgeY(0);
    // stacked white superstructure decks with windows
    const decks = [[-86, 72, 2.7], [-80, 66, 2.6], [-66, 60, 2.6], [-40, 40, 2.4]];
    let y = y0 - 0.1;
    for (const [x0, x1, h] of decks) {
      const w = f.B - 1.2;
      C.P.box("paint", (x0 + x1) / 2, y, 0, x1 - x0, h, w);
      const glow = C.opts.lit ? "glow" : "dark";
      for (const s of [-1, 1]) for (let x = x0 + 1.5; x < x1 - 1; x += 2.2) C.P.box(glow, x, y + h * 0.35, s * (w / 2 + 0.02), 1.1, h * 0.36, 0.06);
      y += h;
    }
    C.meta.spots.boatdeck = [0, y, 0];
    // funnels: Cunard red with black tops and bands
    for (const x of [50, 17, -16, -49]) funnel(C, { x, rx: 4.3, rz: 3.3, top: 48, from: y, rake: 7, cap: 5.4, pipes: 2, bands: [[y + 13, 0.5, "dark"], [y + 17, 0.5, "dark"]] });
    for (const s of [-1, 1]) {
      for (let x = -62; x <= 62; x += 9) if (![50, 17, -16, -49].some((fx) => Math.abs(fx - x) < 4.5)) davitBoat(C, x, y, s, 8.4, 2.6, "paint2");
      for (const [dx, h] of [[34, 5], [2, 5], [-33, 5], [-58, 4]]) cowl(C, dx, y, s * 6.5, h, 0.9, s > 0 ? 180 : 0);
    }
    bridge(C, { x: 74, levels: [{ y: y - y0 + 0.2, w: 14, d: 4, wings: 27, cab: [3, 8, 2.4] }] });
    const fm = pole(C, { x: 96, h: 58, r: 0.55, topmast: 10, yards: [42], color: "wood" });
    const mm = pole(C, { x: -96, h: 55, r: 0.5, topmast: 9, yards: [40], color: "wood" });
    edgeRail(C, -118, 118);
    flagstaff(C, f.sternX(f.deckEdgeY(-118)) + 0.6, f.deckEdgeY(-118), 6, 18, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// small old steamer (Bandirma, 1878): one tall funnel, two masts, black rusty hull
SHIPS.steamer = {
  pal: "merchant", smoke: "coal", lights: true,
  hull: { L: 47, B: 8, T: 3.4, F: 2.4, sheerF: 1.1, sheerA: 0.6, decks: [{ x0: 16, x1: 60, h: 1.6 }, { x0: -60, x1: -14, h: 1.3 }], bow: { type: "straight", rake: 0.4 }, stern: { type: "counter", over: 2.2 }, entry: 0.32, run: 0.3, flare: 0.12, bilge: 3.5 },
  tex: { ports: [{ dy: 0.9, x0: -20, x1: 20, every: 1.9 }], strake: 1.1, rust: 1.0 },
  build(C) {
    const f = R(C);
    C.P.box("paint", 5, dk(C, 5) - 0.1, 0, 7, 2.3, 5.4);
    bridge(C, { x: 6, levels: [{ y: 2.2, w: 5.6, d: 3.4, wings: 8.4, cab: [2.2, 2.6, 2.1], sl: [] }] });
    C.P.box("paint", -6, dk(C, -6) - 0.1, 0, 6, 2.1, 4.2);
    funnel(C, { x: 0.5, rx: 1.0, rz: 0.95, top: 14.2, rake: 9, cap: 1.2, pipes: 1, casing: false, bands: [[10.4, 0.6, "paint2"]] });
    const fm = pole(C, { x: 14, h: 17, r: 0.2, topmast: 4, yards: [15], rake: 5, derrick: { len: 8, ang: 28, dir: 1 }, color: "wood" });
    const mm = pole(C, { x: -13, h: 16, r: 0.18, topmast: 4, rake: 5, derrick: { len: 7, ang: 28, dir: -1 }, color: "wood" });
    for (const s of [-1, 1]) { davitBoat(C, -6, dk(C, -6) + 2.1, s, 5.2, 1.7, "paint2"); cowl(C, 3, dk(C, 3) + 2.2, s * 1.8, 2.6, 0.35, s > 0 ? 180 : 0); }
    C.P.box("canvas", 10, dk(C, 10), 0, 3.5, 0.7, 3.2);
    C.P.box("canvas", -10, dk(C, -10), 0, 3, 0.7, 3);
    edgeRail(C, -23, 23);
    flagstaff(C, f.sternX(f.deckEdgeY(-23)) + 0.3, f.deckEdgeY(-23), 3.2, 20, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// three-island cargo steamer / collier / neutral American freighter (~1910)
SHIPS.cargo = {
  pal: "merchant", smoke: "coal", lights: true,
  hull: { L: 110, B: 15.2, T: 6.8, F: 3.2, sheerF: 1.6, sheerA: 0.8, decks: [{ x0: 40, x1: 100, h: 2.4 }, { x0: -12, x1: 16, h: 2.4 }, { x0: -100, x1: -42, h: 2.4 }], bow: { type: "straight", rake: 0.5 }, stern: { type: "counter", over: 3.2 }, entry: 0.3, run: 0.28, flare: 0.1, bilge: 6 },
  tex: { ports: [{ dy: 1.0, x0: -10, x1: 14, every: 2.2 }, { dy: 1.0, x0: -52, x1: -44, every: 2.2 }], strake: 1.4, rust: 0.7 },
  build(C) {
    const f = R(C);
    C.P.box("paint", 4, dk(C, 4) - 0.1, 0, 14, 2.6, 11);
    bridge(C, { x: 10, levels: [{ y: 2.5, w: 10, d: 4, wings: 15, cab: [3, 4.4, 2.3] }] });
    funnel(C, { x: -2, rx: 1.9, rz: 1.7, top: 21, from: dk(C, -2) + 2.5, cap: 1.8, pipes: 1, rake: 6, bands: [[16.5, 1.0, "paint2"]] });
    const fm = pole(C, { x: 30, h: 24, r: 0.35, topmast: 6, yards: [21], derrick: { len: 12, ang: 26, dir: 1 }, color: "wood" });
    const mm = pole(C, { x: -30, h: 23, r: 0.33, topmast: 6, derrick: { len: 11, ang: 26, dir: -1 }, color: "wood" });
    for (const x of [34, 22, -22, -34]) { C.P.box("dark", x, dk(C, x), 0, 7, 0.9, 6.4); C.P.box("canvas", x, dk(C, x) + 0.9, 0, 7.2, 0.18, 6.6); }
    for (const s of [-1, 1]) { davitBoat(C, -8, dk(C, -8) + 2.6, s, 6.6, 2.0, "paint2"); cowl(C, 4, dk(C, 4) + 2.6, s * 3.4, 3, 0.5, s > 0 ? 180 : 0); }
    edgeRail(C, -56, 56);
    flagstaff(C, f.sternX(f.deckEdgeY(-56)) + 0.4, f.deckEdgeY(-56), 4, 20, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// troop transport (two funnels, grey or black, crowded boat deck)
SHIPS.transport = {
  pal: "merchant", smoke: "coal", lights: true, colors: { hull: 0x2a2c2e },
  hull: { L: 150, B: 18.3, T: 8, F: 6.4, sheerF: 1.8, sheerA: 0.8, decks: [{ x0: 50, x1: 110, h: 2.4 }], bow: { type: "straight", rake: 0.6 }, stern: { type: "counter", over: 3.8 }, entry: 0.3, run: 0.28, flare: 0.08, bilge: 6 },
  tex: { ports: [{ dy: 1.4, x0: -70, x1: 70, every: 2.4 }, { dy: 3.8, x0: -60, x1: 60, every: 2.6 }], strake: 1.5, rust: 0.5 },
  build(C) {
    const f = R(C);
    const y0 = f.deckEdgeY(0);
    C.P.box("paint", -2, y0 - 0.1, 0, 72, 2.6, f.B - 2);
    C.P.box("paint", 2, y0 + 2.5, 0, 44, 2.4, f.B - 5);
    const y = y0 + 4.9;
    for (const x of [14, -12]) funnel(C, { x, rx: 2.8, rz: 2.4, top: y + 17, from: y, rake: 6, cap: 2.4, pipes: 1 });
    for (const s of [-1, 1]) for (let x = -24; x <= 24; x += 8) if (Math.abs(x - 14) > 4 && Math.abs(x + 12) > 4) davitBoat(C, x, y, s, 7.2, 2.2, "paint2");
    bridge(C, { x: 30, levels: [{ y: 5, w: 10, d: 4, wings: 18, cab: [3, 5, 2.3] }] });
    const fm = pole(C, { x: 52, h: 34, r: 0.4, topmast: 6, derrick: { len: 12, ang: 26, dir: 1 }, color: "wood" });
    const mm = pole(C, { x: -52, h: 32, r: 0.4, topmast: 6, derrick: { len: 12, ang: 26, dir: -1 }, color: "wood" });
    edgeRail(C, -74, 74);
    flagstaff(C, f.sternX(f.deckEdgeY(-74)) + 0.5, f.deckEdgeY(-74), 5, 20, "ensign");
    rigging(C, fm.top, mm.top);
  },
};
// steam pinnace / admiral's launch (56 ft)
SHIPS.launch = {
  pal: "launch", smoke: "coal", small: true,
  hull: { L: 17, B: 3.4, T: 1.0, F: 0.95, sheerF: 0.45, sheerA: 0.2, bow: { type: "straight", rake: 0.5, forefoot: 0.3 }, stern: { type: "counter", over: 0.8 }, entry: 0.4, run: 0.34, flare: 0.25, bilge: 2.4, camber: 0.1 },
  tex: { strake: 0.35, rust: 0.05, ppm: 40, bootLo: -0.3, bootHi: 0.2 },
  build(C) {
    const f = R(C);
    const y = dk(C, 0);
    C.P.box("paint", 1.2, y - 0.2, 0, 3.4, 1.0, 2.2);
    funnel(C, { x: 1.6, rx: 0.3, rz: 0.3, top: y + 3.1, from: y + 0.8, cap: 0.35, pipes: 0, casing: false, bands: [[y + 2.0, 0.12, "brass"], [y + 2.5, 0.12, "brass"]] });
    C.P.box("wood", -3.8, y - 0.1, 0, 4.2, 1.2, 2.5);
    C.P.box("dark", -3.8, y + 0.55, 0, 4.25, 0.35, 2.55);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) C.P.rod("paint", [-3.8 + sx * 2, y + 1.1, sz * 1.2], [-3.8 + sx * 2, y + 2.1, sz * 1.2], 0.03, 0.03, 4);
    C.P.box("canvas", -3.8, y + 2.1, 0, 4.6, 0.06, 2.7);
    C.P.box("wood", 4.8, y - 0.1, 0, 3, 0.35, 2.3);
    C.P.cyl("brass", -0.8, y, 0, 0.12, 1.0, 6);
    C.meta.spots.cockpit = [4.8, y + 0.25, 0];
    C.meta.spots.stern = [-3.8, y + 1.1, 0];
    edgeRail(C, -6.5, 6.5, 0.45);
    flagstaff(C, f.sternX(f.deckEdgeY(-8)) + 0.2, f.deckEdgeY(-8), 1.6, 20, "ensign");
  },
};
// ship's boat (cutter / whaler) as a distant vessel; see PROPS.boat for the rowed boat
SHIPS.boat = {
  pal: "launch", smoke: "none", small: true, colors: { hull: 0x5a4a38 },
  hull: { L: 9.1, B: 2.4, T: 0.55, F: 0.55, sheerF: 0.25, sheerA: 0.18, bow: { type: "straight", rake: 0.3, forefoot: 0.4 }, stern: { type: "transom", over: 0.2, transom: 0.55 }, entry: 0.42, run: 0.26, flare: 0.3, bilge: 2.2, camber: 0.02 },
  tex: { strake: 0.2, ppm: 40, bootLo: -0.1, bootHi: 0.08, rust: 0 },
  build(C) {},
};
// racing yacht / the Kaiser's schooner Meteor
SHIPS.yacht = {
  pal: "merchant", smoke: "none", small: true, colors: { hull: 0xd8d2c4, boot: 0x2a2a2a, bottom: 0x5a3a2a, wood: 0x8a6a44 },
  hull: { L: 36, B: 7.2, T: 3.8, F: 1.3, sheerF: 0.7, sheerA: 0.4, bow: { type: "spoon", rake: 6, cut: 8 }, stern: { type: "counter", over: 5, cut: 4 }, entry: 0.38, run: 0.4, flare: 0.1, bilge: 1.6 },
  tex: { strake: 0.4, rust: 0, ppm: 30, bootLo: -0.2, bootHi: 0.15 },
  build(C) {
    const f = R(C);
    const y = dk(C, 0);
    C.P.box("wood", -2, y - 0.1, 0, 5, 0.6, 2.4);
    C.P.box("wood", 6, y - 0.1, 0, 2.5, 0.5, 1.6);
    const main = [3, y + 38, 0];
    C.P.rod("wood", [3, y - 0.3, 0], main, 0.28, 0.14, 8);
    C.meta.sails = [
      { kind: "gaff", mast: [3, y, 0], head: main[1] - 8, foot: y + 1.4, boom: 18, gaffLen: 13 },
      { kind: "jib", tack: [f.stemX(y) + 5.5, y + 0.6, 0], head: [3.2, y + 30, 0], clew: [-2, y + 1.6, 0] },
      { kind: "jib", tack: [f.stemX(y) + 1.5, y + 0.8, 0], head: [3.2, y + 24, 0], clew: [-1, y + 1.4, 0] },
    ];
    C.P.rod("wood", [f.stemX(y) - 1, y + 0.3, 0], [f.stemX(y) + 6.5, y + 0.8, 0], 0.12, 0.08, 5);
    C.P.seg(main, [f.stemX(y) + 6, y + 0.8, 0]);
    C.P.seg(main, [f.sternX(y) + 0.5, y + 0.4, 0]);
    C.meta.spots.cockpit = [-6, y + 0.1, 0];
    flagstaff(C, f.sternX(y) + 0.3, y, 2.5, 15, "ensign");
  },
};

export const ALIASES = {
  battleship: "dreadnought", ironduke: "dreadnought", kinggeorge: "dreadnought", kgv: "dreadnought", superdreadnought: "dreadnought",
  lion: "battlecruiser", queenmary: "battlecruiser", tiger: "battlecruiser", inflexible: "invincible",
  queen: "queenelizabeth", qe: "queenelizabeth", warspite: "queenelizabeth",
  irresistible: "predreadnought", ocean: "predreadnought", formidable: "predreadnought", canopus: "predreadnought", majestic: "predreadnought",
  lordnelson: "agamemnon", yavuz: "goeben", moltke: "goeben", midilli: "breslau", lightcruiser: "breslau", magdeburg: "breslau",
  defence: "cruiser", armouredcruiser: "cruiser", protectedcruiser: "aurora",
  torpedo: "torpedoboat", muavenet: "torpedoboat", submarine: "uboat", "u-boat": "uboat", nusret: "minelayer", prut: "minelayer",
  lusitania: "liner", bandirma: "steamer", freighter: "cargo", collier: "cargo", merchant: "cargo", troopship: "transport",
  pinnace: "launch", picketboat: "launch", cutter: "boat", whaler: "boat", lifeboat: "boat", schooner: "yacht", meteor: "yacht",
};
export function shipSpec(kind) { return SHIPS[kind] || SHIPS[ALIASES[kind]] || SHIPS.dreadnought; }
export function kindOf(kind) { return SHIPS[kind] ? kind : ALIASES[kind] && SHIPS[ALIASES[kind]] ? ALIASES[kind] : "dreadnought"; }

// ---------------------------------------------------------------- materials (per sea, so the outline pass can clip under water)
const matSets = new WeakMap();
const NOSEA = {};
export function shipMaterials(sea, pal, key, tex, opts = {}) {
  const owner = sea || NOSEA;
  if (!matSets.has(owner)) matSets.set(owner, new Map());
  const cache = matSets.get(owner);
  const mk = (name, o) => {
    const k = key + "|" + name + (opts.lit ? "|lit" : "");
    if (cache.has(k)) return cache.get(k);
    const m = inkMaterial({ name: "nv_" + name, rim: 0.6, ...o });
    if (sea) m.userData.normalMat = sea.clipNormalMaterial(o.lineW ?? 1);
    cache.set(k, m);
    return m;
  };
  const M = {
    hull: mk("hull", { color: 0xffffff, map: tex.map, roughness: 0.55, metalness: 0.1, paint: 0.1, hatch: 1 }),
    deck: mk("deck", { color: pal.deck, roughness: 0.85, pattern: "planks", patScale: 1.3, lineW: 0.6, paint: 0.25 }),
    paint: mk("paint", { color: pal.paint, roughness: 0.55, metalness: 0.1, paint: 0.28, pattern: "panels", patScale: 0.42 }),
    paint2: mk("paint2", { color: pal.paint2, roughness: 0.6, paint: 0.22, pattern: "panels", patScale: 0.42 }),
    dark: mk("dark", { color: pal.dark, roughness: 0.4, metalness: 0.35, lineW: 0.8 }),
    canvas: mk("canvas", { color: pal.canvas, roughness: 0.95, paint: 0.3, lineW: 0.7 }),
    wood: mk("wood", { color: pal.wood, roughness: 0.7, pattern: "planks", patScale: 5, lineW: 0.6 }),
    funnel: mk("funnel", { color: pal.funnel, roughness: 0.6, paint: 0.2 }),
    brass: mk("brass", { color: 0x9a7a38, roughness: 0.3, metalness: 0.8, lineW: 0.6 }),
    sail: mk("sail", { color: 0xe4ded0, roughness: 0.95, side: THREE.DoubleSide, lineW: 0.5, paint: 0.2 }),
  };
  if (tex.emissive && opts.lit) {
    const k = key + "|hullLit";
    if (!cache.has(k)) {
      const m = inkMaterial({ name: "nv_hullLit", color: 0xffffff, map: tex.map, roughness: 0.55, metalness: 0.1, emissive: 0xffc890, emissiveIntensity: 2.2 });
      m.emissiveMap = tex.emissive;
      if (sea) m.userData.normalMat = sea.clipNormalMaterial(1);
      cache.set(k, m);
    }
    M.hull = cache.get(k);
  }
  M.glow = glowMaterial(0xffc27a, 2.4);
  return M;
}
export const LINE_MAT = new THREE.LineBasicMaterial({ color: 0x1a1c1e, transparent: true, opacity: 0.55 });

// ---------------------------------------------------------------- flags
const FLAG_T = { value: 0 }, FLAG_W = { value: 1 };
export function setFlagTime(t, wind = 1) { FLAG_T.value = t; FLAG_W.value = wind; }
const FLAG_VX = {
  key: "navflag",
  pars: "uniform float uFlagT; uniform float uFlagW;",
  begin: `{
    float u = uv.x;
    float ph = uFlagT * 6.0 * uFlagW;
    float a = 0.09 * uFlagW;
    float w1 = sin(u * 7.5 - ph + uv.y * 1.5), w2 = sin(u * 15.0 - ph * 1.7 + uv.y * 4.0);
    transformed.z += (w1 * a + w2 * a * 0.35) * u * 6.0 * position.x / max(u, 0.05) / 6.0;
    transformed.y -= u * u * 0.08 * (1.4 - uFlagW) * position.x / max(u, 0.05);
    float dz = (cos(u * 7.5 - ph + uv.y * 1.5) * 7.5 * a + cos(u * 15.0 - ph * 1.7 + uv.y * 4.0) * 15.0 * a * 0.35) * u + (w1 * a + w2 * a * 0.35);
    vNormal = normalize(normalMatrix * normalize(vec3(-dz, 0.0, 1.0)));
  }`,
};
const flagMats = new Map();
export function ensignTexture(kind) {
  const own = {
    whiteensign: (g, w, h) => { g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h); g.fillStyle = "#b3141e"; g.fillRect(0, h * 0.42, w, h * 0.16); g.fillRect(w * 0.46, 0, w * 0.08, h); unionCanton(g, w * 0.5, h * 0.5); },
    redensign: (g, w, h) => { g.fillStyle = "#a01a1c"; g.fillRect(0, 0, w, h); unionCanton(g, w * 0.5, h * 0.5); },
    blueensign: (g, w, h) => { g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, w, h); unionCanton(g, w * 0.5, h * 0.5); },
    kriegsflagge: (g, w, h) => {
      g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#141414"; g.fillRect(0, h * 0.44, w, h * 0.12); g.fillRect(w * 0.3, 0, w * 0.07, h);
      g.fillStyle = "#141414"; g.fillRect(0, 0, w * 0.3, h * 0.44);
      g.fillStyle = "#ece8de"; g.fillRect(w * 0.02, h * 0.15, w * 0.26, h * 0.14);
      g.fillStyle = "#b3141e"; g.fillRect(w * 0.02, h * 0.3, w * 0.26, h * 0.12);
      g.fillStyle = "#141414"; g.beginPath(); g.arc(w * 0.335, h * 0.5, h * 0.11, 0, Math.PI * 2); g.fill();
    },
    germanjack: (g, w, h) => { g.fillStyle = "#141414"; g.fillRect(0, 0, w, h); g.fillStyle = "#ece8de"; g.fillRect(0, h * 0.33, w, h * 0.34); g.fillStyle = "#b3141e"; g.fillRect(0, h * 0.42, w, h * 0.16); },
    stAndrew: (g, w, h) => { g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h); g.strokeStyle = "#1b3a8a"; g.lineWidth = h * 0.16; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); },
  };
  if (!own[kind]) return flagTexture(kind);
  return textTexture("ensign:" + kind, (g, w, h) => { own[kind](g, w, h); for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + (i % 3) * 0.02})`; g.fillRect((i / 18) * w, 0, w / 36, h); } }, 512, 340);
}
function unionCanton(g, cw, ch) {
  g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, cw, ch);
  g.save(); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
  g.strokeStyle = "#ece8de"; g.lineWidth = ch * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(cw, ch); g.moveTo(cw, 0); g.lineTo(0, ch); g.stroke();
  g.strokeStyle = "#b3141e"; g.lineWidth = ch * 0.07; g.stroke();
  g.fillStyle = "#ece8de"; g.fillRect(0, ch * 0.36, cw, ch * 0.28); g.fillRect(cw * 0.42, 0, cw * 0.16, ch);
  g.fillStyle = "#b3141e"; g.fillRect(0, ch * 0.42, cw, ch * 0.16); g.fillRect(cw * 0.46, 0, cw * 0.08, ch);
  g.restore();
}
export function flagMesh(kind, w, sea) {
  const key = kind;
  if (!flagMats.has(key)) {
    const m = inkMaterial({ name: "nv_flag_" + kind, color: 0xffffff, map: ensignTexture(kind), side: THREE.DoubleSide, roughness: 0.9, hatch: 0.8, vertex: FLAG_VX, uniforms: { uFlagT: FLAG_T, uFlagW: FLAG_W }, lineW: 0.5 });
    flagMats.set(key, m);
  }
  const h = w * 0.62;
  const g = cachedGeo(`flag${w.toFixed(2)}`, () => { const pg = new THREE.PlaneGeometry(w, h, 12, 4); pg.translate(w / 2, -h / 2, 0); return pg; });
  const mesh = new THREE.Mesh(g, flagMats.get(key));
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- the builder
const levelCache = new Map();
const LOD_DIST = [0, 170, 650];
function buildLevel(kind, lod, opts) {
  const vkey = `${kind}|${lod}|${opts.lit ? 1 : 0}|${opts.nets === false ? 0 : 1}`;
  if (levelCache.has(vkey)) return levelCache.get(vkey);
  const spec = SHIPS[kind];
  const form = hullForm(spec.hull);
  const box = hullBox(form);
  const P = new Parts();
  const C = { P, lod, form, pal: { ...PAL[spec.pal], ...(spec.colors || {}) }, opts, turrets: [], meta: { funnels: [], muzzles: [], searchlights: [], casemates: [], hawse: [], flags: [], spots: {}, bridges: [], mastTops: [], yards: [] } };
  const hg = hullGeometry(form, lod, box);
  P.add("hull", hg.side);
  if (hg.transom) P.add("hull", hg.transom);
  P.add("deck", hg.deck);
  spec.build(C);
  if (lod === 2) {
    // bake the turrets into the static geometry
    for (const t of C.turrets) {
      const m = TRS(t.x, t.y, t.z, 0, t.rot, 0);
      for (const [b, g] of t.house) P.add(b, g, m);
      const mg = m.clone().multiply(TRS(...t.trun));
      for (const [b, g] of t.guns) P.add(b, g, mg);
    }
  }
  const built = P.build();
  for (const g of built.geos.values()) g.userData.cached = true;
  if (built.lines) built.lines.userData.cached = true;
  const out = { geos: built.geos, lines: built.lines, turrets: lod === 2 ? [] : C.turrets, meta: C.meta, form, box, spec, pal: C.pal };
  levelCache.set(vkey, out);
  return out;
}
// Build a ship Object3D. opts: { kind, sea, lit (lights on), lod (force 0/1/2), lodScale, colors, name,
//   markings ("usa"), ensign, jack, ppmK (hull texture resolution factor) }
export function buildShip(o = {}) {
  const kind = kindOf(o.kind || "dreadnought");
  const spec = SHIPS[kind];
  const pal = { ...PAL[spec.pal], ...(spec.colors || {}), ...(o.colors || {}) };
  const L0 = buildLevel(kind, 0, o);
  const form = L0.form, box = L0.box;
  const ppm = (spec.tex?.ppm ?? (form.L > 150 ? 12 : form.L > 60 ? 18 : 26)) * (o.ppmK ?? 1);
  const texKey = `${kind}|${o.name || ""}|${o.markings || ""}|${JSON.stringify(o.colors || {})}|${ppm}`;
  const tex = hullTexture({
    key: "hull:" + texKey, form, ...box,
    hull: pal.hull, boot: pal.boot, bottom: pal.bottom, seed: 11, lights: !!spec.lights,
    casemates: L0.meta.casemates, hawse: L0.meta.hawse, name: o.name, markings: o.markings,
    ...(spec.tex || {}), ...(o.tex || {}), ppm,
  });
  const mats = shipMaterials(o.sea, pal, texKey, tex, { lit: !!o.lit && !!spec.lights });
  const lodObj = new THREE.LOD();
  const levels = [];
  const lods = o.lod != null ? [o.lod] : [0, 1, 2];
  for (const lod of lods) {
    const L = lod === 0 ? L0 : buildLevel(kind, lod, o);
    const g = new THREE.Group();
    for (const [b, geo] of L.geos) {
      const m = new THREE.Mesh(geo, mats[b] || mats.paint);
      m.castShadow = lod < 2; m.receiveShadow = true;
      if (b === "glow") m.layers.set(1);
      g.add(m);
    }
    if (L.lines) { const ls = new THREE.LineSegments(L.lines, LINE_MAT); ls.layers.set(1); g.add(ls); }
    const turrets = L.turrets.map((t) => {
      const tg = new THREE.Group();
      tg.position.set(t.x, t.y, t.z); tg.rotation.y = t.rot;
      for (const [b, geo] of t.house) { const m = new THREE.Mesh(geo, mats[b] || mats.paint); m.castShadow = true; m.receiveShadow = true; tg.add(m); }
      const cradle = new THREE.Group(); cradle.position.set(...t.trun);
      for (const [b, geo] of t.guns) { const m = new THREE.Mesh(geo, mats[b] || mats.dark); m.castShadow = lod === 0; cradle.add(m); }
      tg.add(cradle);
      g.add(tg);
      return { group: tg, cradle, base: t.rot, muzzles: t.muzzles, spec: t };
    });
    // flags
    const flags = [];
    if (lod < 2) for (const fl of L.meta.flags) {
      // ensign: false / jack: false (or "none") fly no flag: a ship not yet commissioned
      const own = fl.kind === "ensign" ? o.ensign : o.jack;
      if (own === false || own === "none") continue;
      const kindF = fl.kind === "ensign" ? (o.ensign || pal.ensign) : (o.jack || pal.jack || pal.ensign);
      if (!kindF) continue;
      const w = (fl.kind === "ensign" ? 0.028 : 0.018) * Math.max(form.L, 30) + 0.4;
      const fm = flagMesh(kindF, w, o.sea);
      fm.position.set(...fl.at);
      fm.rotation.y = Math.PI;
      g.add(fm);
      flags.push(fm);
    }
    levels.push({ group: g, turrets, lod, meta: L.meta, flags });
    lodObj.addLevel(g, o.lod != null ? 0 : LOD_DIST[lod] * (o.lodScale ?? 1));
  }
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;   // ship-local +x (bow) → +z
  inner.add(lodObj);
  root.add(inner);
  return { root, inner, lodObj, levels, meta: L0.meta, form, spec, kind, mats, pal };
}
