// Procedural period architecture: facades with real depth (window reveals, cornices, balconies,
// shopfronts, portals, dormers, chimneys), whole streets and city skylines.
//
// building(o)          → THREE.Group, one building, facade on z = 0 facing +Z, extending to z = -d.
// addBuilding(B, o)    → emits a building into a Batch (urban-kit.js) under its current transform.
// streetBlock(o)       → a street of buildings, pavements, kerbs, road (see the options below).
// lampPost(o)          → a gas street lamp (styles: vienna, paris, london, ottoman, plain, wall).
// skyline(city, o)     → a distant city panorama (urban-skyline.js).
//
// building / addBuilding options:
//   style   vienna | sarajevo | belgrade | balkan | berlin | paris | london | downing | whitehall | petrograd |
//           ottoman | arab | hejaz | mudbrick | village          (default vienna)
//   w, d    footprint (m)            floors   number of storeys incl. ground (default from style)
//   seed    variation                night    lit windows at night       litChance  0..1
//   shop    true/false (ground-floor shops; default random by style)      closed    shops shuttered
//   sign    shop sign text (needs a sign atlas: o.signs from signAtlas()) awning     true/false
//   grand   palace / ministry treatment (central pediment, pilasters, balcony, portal)
//   corner  -1 | 1  corner building at the left/right end (corner turret for styles that have one)
//   ruin    0..1  shell damage: broken skyline, gutted windows, rubble        color  wall colour override
//   lod     0 full detail, 1 simplified (no glazing bars, railings as solid bands)
//   roof    override the roof type: pitched | mansard | flat | hip | ottoman | gable | none
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe } from "./figures.js";
import { M, mesh } from "./props.js";
import { rng, clamp, lerp, DEG } from "./util.js";
import { Batch, SKIP, col, shade, mix, archFillGeo, archRingGeo, archPaneGeo, latheGeo, onionProfile, domeProfile, sphereGeo, cylGeo } from "./urban-kit.js";
import { signAtlas, wallAdAtlas, posterAtlas, SHOP_NAMES, LANG } from "./urban-signs.js";
import { windowAtlas } from "./urban-tex.js";

const S = (o) => ({
  lang: "de", wallRole: "plaster", base: "rustic", baseTint: 0.94, trimTint: 1.12, trimRole: "trim",
  floors: [3, 4], groundH: 4.4, floorH: [3.8, 3.6, 3.4, 3.2], pitch: [2.5, 2.9], margin: 0.9,
  winW: 1.15, winH: [2.2, 2.1, 1.95, 1.8], groundWinH: 2.3, sill: 0.95, reveal: 0.3,
  glazing: "T", frame: [0xe6e0d2], frameRole: "trim", surround: true, heads: ["cornice", "cornice", "none", "none"], apron: 0.3, consoles: false,
  bands: "strong", sillBand: false, cornice: "heavy", modillions: false, parapet: null, attic: false,
  quoins: 0, pilasters: 0, balcony: null, balconette: 0, shutters: 0, shutterCol: [0x4a5a46, 0x5a4432, 0x55636a], curtains: 0.4,
  roof: "pitched", roofRole: "tile", roofCol: [0x6a4a3c], pitchDeg: 38, dormers: 0.4, chimneys: [1, 3], chimneyCol: 0x8a6a58, pots: true,
  shop: 0.5, awning: 0.5, awningCol: [[0x6a2e24, 0xd8d0bc], [0x2e4a3a, 0xd8d0bc], [0x5a4a30, 0xd0c4a4], [0x3a3a4a, 0xcfc6b0]],
  gate: 0.15, door: "portal", doorCol: [0x3a2a1e, 0x2a3226, 0x4a3020, 0x1e1e20], corner: null, cumba: 0, mashrabiya: 0, domes: 0,
  ...o,
});
export const STYLES = {
  vienna: S({
    wall: [0xcfb88f, 0xc4ae8a, 0xd8c8a6, 0xbfa98a, 0xcdb994, 0xb9ab93, 0xd3b47c], floors: [4, 5], groundH: 4.9, floorH: [4.2, 3.9, 3.6, 3.4],
    pitch: [2.5, 2.9], winW: 1.22, winH: [2.4, 2.25, 2.05, 1.85], heads: ["tri", "cornice", "seg", "cornice", "none"], apron: 0.6, consoles: true,
    modillions: true, pilasters: 0.25, balcony: { floors: [1], prob: 0.5, kind: "balustrade" }, curtains: 0.5,
    roofCol: [0x6a4a3c, 0x5c4638, 0x4e4a4c], pitchDeg: 42, dormers: 0.6, chimneys: [2, 4], shop: 0.6, gate: 0.25, corner: "dome",
  }),
  sarajevo: S({
    wall: [0xd4c09a, 0xc9b48c, 0xdcccaa, 0xc7a987, 0xd6c3a0, 0xbfae92, 0xcfb08a], floors: [2, 4], groundH: 4.4, floorH: [3.9, 3.6, 3.4],
    heads: ["cornice", "seg", "cornice", "none"], apron: 0.4, consoles: true, modillions: true, balcony: { floors: [1], prob: 0.35, kind: "iron" },
    shutters: 0.25, roofCol: [0x7a4632, 0x6e4232, 0x5a4a44], pitchDeg: 36, dormers: 0.3, shop: 0.6, corner: "dome",
  }),
  belgrade: S({
    lang: "sr", wall: [0xd8cdb2, 0xcdb896, 0xc9ae8a, 0xe0d4ba, 0xbba58a, 0xd2c09e], floors: [2, 3], groundH: 4.3, floorH: [3.8, 3.5],
    heads: ["cornice", "seg", "none"], apron: 0.35, consoles: true, modillions: true, balcony: { floors: [1], prob: 0.35, kind: "iron" },
    shutters: 0.35, roofCol: [0x7a4834, 0x6e4636, 0x55565a], pitchDeg: 34, dormers: 0.2, shop: 0.65, corner: "dome",
  }),
  balkan: S({
    lang: "sr", wall: [0xd8d0bc, 0xcfc4a8, 0xe0d8c4, 0xc4b494], floors: [1, 2], groundH: 3.6, floorH: [3.2], pitch: [2.3, 2.7], winW: 1.0, winH: [1.5], groundWinH: 1.5,
    surround: false, heads: ["none"], bands: "light", cornice: "eaves", shutters: 0.6, curtains: 0.3, base: "plaster",
    roof: "hip", roofCol: [0x8a4c36, 0x7a4432], pitchDeg: 28, dormers: 0, chimneys: [1, 2], shop: 0.4, awning: 0.4, gate: 0.1, door: "plain",
  }),
  berlin: S({
    wall: [0xb4ab98, 0xa9a08e, 0xbdb3a0, 0xa39a88, 0xc0b49a, 0x9e9888], floors: [5, 5], groundH: 4.6, floorH: [3.9, 3.7, 3.5, 3.3],
    heads: ["tri", "cornice", "seg", "cornice"], apron: 0.6, consoles: true, modillions: true, pilasters: 0.2,
    balcony: { floors: [1, 3], prob: 0.45, kind: "iron" }, oriel: 0.45, roofCol: [0x4a4a4e, 0x5e4236], roofRole: "slate", pitchDeg: 44, dormers: 0.4, chimneys: [3, 5],
    shop: 0.65, gate: 0.35, corner: "dome", wallAds: true,
  }),
  paris: S({
    lang: "fr", wall: [0xd9ceb4, 0xd2c6aa, 0xdcd2bb, 0xcfc2a4], wallRole: "ashlar", base: "rustic", trimTint: 1.05, floors: [5, 5],
    groundH: 5.8, floorH: [3.3, 3.1, 3.0, 2.9], pitch: [2.7, 3.0], winW: 1.25, winH: [2.55, 2.4, 2.35, 2.2], groundWinH: 3.6, sill: 0.25,
    glazing: "french", heads: ["cornice", "none", "cornice", "none", "none"], apron: 0.0, consoles: true, bands: "light",
    cornice: "paris", balcony: { floors: [1, 4], prob: 1, kind: "iron", full: true }, balconette: 0.9, curtains: 0.35,
    roof: "mansard", roofRole: "slate", roofCol: [0x5a6068, 0x4e545c], chimneys: [2, 3], chimneyCol: 0xbaa68e, shop: 0.85, awning: 0.7, gate: 0.4, door: "gate",
    frame: [0xdcd8cc, 0xbfc2bc],
  }),
  london: S({
    lang: "en", wall: [0x6e4a38, 0x5a4638, 0x7a5a42, 0x4e3c32, 0x65503e], wallRole: "brick", base: "plaster", baseTint: 1.0, baseCol: 0xd6d0c2,
    trimTint: 1, trim: 0xd8d2c4, floors: [4, 4], groundH: 3.9, floorH: [4.0, 3.3, 2.9], pitch: [1.95, 2.2], margin: 0.7, winW: 1.0, winH: [2.4, 1.9, 1.5],
    groundWinH: 2.1, sill: 0.35, glazing: "sash", frame: [0xe8e4da], surround: false, heads: ["cornice", "key", "key"], bands: "light", sillBand: true,
    cornice: "light", parapet: "solid", balconette: 0.6, roof: "flat", roofCol: [0x3e4046], roofRole: "slate", chimneys: [2, 3], chimneyCol: 0x5a4436,
    shop: 0.45, awning: 0.45, gate: 0, door: "fanlight", doorCol: [0x141414, 0x1c2a22, 0x3a1a16], area: true,
  }),
  downing: S({
    lang: "en", wall: [0x6a574a, 0x74604f, 0x5e4e44], wallRole: "brick", base: "brick", baseTint: 1, trim: 0xb4ac9c, floors: [4, 4], groundH: 3.7,
    floorH: [3.6, 3.2, 2.8], pitch: [2.0, 2.2], margin: 0.8, winW: 1.0, winH: [2.2, 1.9, 1.5], groundWinH: 2.0, sill: 0.45, glazing: "sash",
    frame: [0xe8e4da], surround: false, heads: ["key", "key", "key"], bands: "light", cornice: "light", parapet: "solid", roof: "flat",
    roofCol: [0x3e4046], roofRole: "slate", chimneys: [2, 3], chimneyCol: 0x3a302a, shop: 0, gate: 0, door: "fanlight", doorCol: [0x0e0e10], area: true, curtains: 0.5,
  }),
  whitehall: S({
    lang: "en", wall: [0xbdb7a8, 0xb2ab9b, 0xc6c0b0, 0xa8a292], wallRole: "ashlar", base: "rustic", baseTint: 0.95, trimTint: 1.04,
    floors: [4, 5], groundH: 5.4, floorH: [4.8, 4.2, 3.8, 3.4], pitch: [3.0, 3.4], margin: 1.4, winW: 1.4, winH: [2.9, 2.6, 2.2, 1.8], groundWinH: 2.8,
    glazing: "sash", heads: ["tri", "cornice", "none", "none"], apron: 0.8, consoles: true, modillions: true, pilasters: 0.6,
    parapet: "balustrade", balcony: { floors: [1], prob: 0.4, kind: "balustrade" }, roof: "flat", roofCol: [0x4a4e52], roofRole: "slate",
    chimneys: [2, 4], chimneyCol: 0x8a8478, shop: 0, gate: 0.5, door: "portal", arches: true, corner: "whitehall", grandChance: 0.5,
  }),
  petrograd: S({
    lang: "ru", wall: [0xc99d58, 0x9aa98c, 0xc79886, 0x9ea8b0, 0xc4ad7a, 0xb8876a, 0xd0b48a], trimTint: 1.0, trim: 0xebe4d2, floors: [3, 4],
    groundH: 4.8, floorH: [4.6, 4.2, 3.8], pitch: [2.6, 2.9], margin: 1.2, winW: 1.3, winH: [2.6, 2.4, 2.1], groundWinH: 2.4, glazing: "T",
    heads: ["tri", "cornice", "none"], apron: 0.7, consoles: true, modillions: true, pilasters: 0.45, balcony: { floors: [1], prob: 0.3, kind: "iron" },
    roof: "hip", roofRole: "zinc", roofCol: [0x4c5a4c, 0x6a4a3e, 0x5a5e62], pitchDeg: 20, dormers: 0.3, chimneys: [2, 4], chimneyCol: 0xb8a890,
    shop: 0.5, awning: 0.25, gate: 0.4, frame: [0xe8e2d4, 0x4a3a2c], grandChance: 0.25,
  }),
  ottoman: S({
    lang: "tr", wall: [0x6b5442, 0x7e6450, 0x5a4a3c, 0x8a6e52, 0x76584a, 0x8e8474, 0x9a8058, 0x7a6e60], wallRole: "boards", base: "rubble", baseCol: 0x9a8e7c, baseTint: 1,
    trim: 0x3a2c22, trimTint: 1, floors: [2, 3], groundH: 3.2, floorH: [3.0, 2.9], pitch: [1.35, 1.6], margin: 0.5, winW: 0.9, winH: [1.55, 1.5], groundWinH: 1.3,
    sill: 0.75, reveal: 0.08, glazing: "cross", frame: [0x3a2c22, 0xd8ccb4], surround: true, heads: ["none"], bands: "timber", cornice: "eaves", apron: 0,
    roof: "ottoman", roofCol: [0x7a5040, 0x6e4a3c, 0x66483c, 0x7a5a4a], pitchDeg: 24, dormers: 0, chimneys: [1, 2], chimneyCol: 0x9a8a7a, pots: false,
    shop: 0.5, awning: 0.6, awningCol: [[0x7a6a52, 0x7a6a52], [0x5a4a3a, 0x5a4a3a], [0x7a4a3a, 0x7a4a3a]], gate: 0, door: "plain", cumba: 0.75, kafes: 0.35, curtains: 0.2,
    shutters: 0.2, detached: true,
  }),
  arab: S({
    lang: "tr", wall: [0xcdb994, 0xc4ae88, 0xd6c4a0, 0xbca47e, 0xc8b08c], wallRole: "ashlar", base: "ashlar", baseTint: 0.96, trimTint: 0.94, floors: [2, 3],
    groundH: 3.8, floorH: [3.4, 3.2], pitch: [2.4, 3.4], margin: 0.8, winW: 0.8, winH: [1.3, 1.2], groundWinH: 1.0, sill: 1.0, reveal: 0.35, glazing: "grille",
    frame: [0x3a3632], surround: false, heads: ["arch", "none"], bands: "none", cornice: "none", parapet: "solid", roof: "flat", roofCol: [0xbca47e],
    roofRole: "stone", chimneys: [0, 0], shop: 0.45, awning: 0.3, awningCol: [[0x8a7a5a, 0x8a7a5a], [0x6a5a44, 0x6a5a44]], gate: 0, door: "arch",
    doorCol: [0x4a3a2a, 0x3a4a52, 0x2e3e36], mashrabiya: 0.35, domes: 0.45, curtains: 0, shutters: 0.25, shutterCol: [0x4a5a4a, 0x3e5060, 0x5a4432], winSparse: 0.45,
    heightJitter: true,
  }),
  hejaz: S({
    lang: "tr", wall: [0xd8d0c0, 0xc8bca8, 0xd2c6b0], wallRole: "plaster", base: "plaster", floors: [3, 5], groundH: 3.6, floorH: [3.3, 3.2, 3.1, 3.0],
    pitch: [2.2, 2.8], winW: 0.9, winH: [1.4], sill: 0.9, glazing: "grille", surround: false, heads: ["none"], bands: "timber", cornice: "none", parapet: "crenel",
    roof: "flat", roofCol: [0xc8bca8], roofRole: "stone", chimneys: [0, 0], shop: 0.4, awning: 0.3, door: "arch", mashrabiya: 0.8, rawasheen: true, curtains: 0,
    trim: 0x4a3a2a, trimTint: 1,
  }),
  mudbrick: S({
    lang: "tr", wall: [0xa88c68, 0x9c8260, 0xb49a74, 0xa4865e], wallRole: "mud", base: "mud", baseTint: 0.95, floors: [1, 2], groundH: 3.4, floorH: [3.0],
    pitch: [2.4, 3.6], winW: 0.6, winH: [0.8], groundWinH: 0.7, sill: 1.3, reveal: 0.35, glazing: "none", surround: false, heads: ["none"], bands: "none",
    cornice: "none", parapet: "mud", roof: "flat", roofCol: [0x9c8260], roofRole: "mud", chimneys: [0, 0], shop: 0.2, awning: 0.2, door: "plain",
    doorCol: [0x4a3a2a], vigas: true, curtains: 0, winSparse: 0.6, heightJitter: true,
  }),
  village: S({
    lang: "fr", wall: [0xc8bea8, 0xb8ae98, 0xd0c6b0, 0xa89c86, 0xbcae94], base: "plaster", floors: [1, 2], groundH: 3.1, floorH: [2.8], pitch: [2.2, 2.8],
    margin: 0.8, winW: 0.9, winH: [1.25], groundWinH: 1.3, sill: 0.9, reveal: 0.25, glazing: "cross", surround: false, heads: ["key"], bands: "none",
    cornice: "eaves", roof: "gable", roofCol: [0x7a4232, 0x6a3e30, 0x4e5054], pitchDeg: 42, dormers: 0.15, chimneys: [1, 2], chimneyCol: 0x8a7a68,
    shutters: 0.7, shutterCol: [0x5a6a54, 0x6a5440, 0x5a6670, 0x7a7a68], curtains: 0.35, shop: 0.2, awning: 0.3, gate: 0.2, door: "plain", detached: true,
  }),
};
STYLES.istanbul = STYLES.ottoman; STYLES.jerusalem = STYLES.arab; STYLES.damascus = STYLES.arab; STYLES.medina = STYLES.hejaz; STYLES.kut = STYLES.mudbrick;
STYLES.basra = STYLES.mudbrick; STYLES.munich = STYLES.vienna; STYLES.warsaw = STYLES.petrograd; STYLES.salonica = STYLES.belgrade;

const GLASS = 0x12161c, VOID = 0x0a0908;
const LIT = [0xffc27a, 0xffb466, 0xffd49a, 0xf0a860, 0xffc890];

// ------------------------------------------------------------------ building
export function building(o = {}) {
  const B = new Batch();
  const atlas = o.signs || (o.sign ? signAtlas([o.sign]) : null);
  const info = addBuilding(B, { ...o, signs: atlas });
  const g = B.build({ mats: atlas ? { "uv:signs": atlas.mat } : {} });
  g.userData.height = info.H;
  g.userData.info = info;
  return g;
}

export function addBuilding(B, o = {}) {
  const st = STYLES[o.style] || STYLES.vienna;
  const r = rng((o.seed ?? 1) * 7919 + 13);
  const lod = o.lod ?? 0;
  const w = o.w ?? 12, d = o.d ?? 14;
  const night = !!o.night;
  const ruin = o.ruin ?? 0;
  const info = { w, d, lights: [], glows: [], lamps: [] };
  const prevFacade = B.facadeInv;
  B.setFacade(true);
  const FI = B.facadeInv;
  const noAO = (fn) => { B.facadeInv = null; const v = fn(); B.facadeInv = FI; return v; };
  // ---- colours
  const wallHex = o.color ?? st.wall[Math.floor(r() * st.wall.length)];
  const wallC = shade(wallHex, 0.94 + r() * 0.12);
  const baseC = st.baseCol != null ? col(st.baseCol) : shade(wallHex, st.baseTint);
  const trimC = st.trim != null && st.trimTint === 1 ? col(st.trim) : (st.trim != null ? mix(st.trim, wallHex, 0.35) : shade(wallHex, st.trimTint));
  const frameC = col(st.frame[Math.floor(r() * st.frame.length)]);
  const doorC = col(st.doorCol[Math.floor(r() * st.doorCol.length)]);
  const shutC = col(st.shutterCol[Math.floor(r() * st.shutterCol.length)]);
  const roofC = shade(st.roofCol[Math.floor(r() * st.roofCol.length)], 0.9 + r() * 0.2);
  const fireC = shade(wallHex, 0.8);
  const ironC = col(0x1c1e20);
  const wallRole = st.wallRole;
  const baseRole = st.base;
  // ---- storeys
  let nF = o.floors ?? r.int(st.floors[0], st.floors[1]);
  if (st.heightJitter && o.floors == null && r() < 0.3) nF = Math.max(1, nF - 1);
  const fl = [];
  let y = 0;
  const grand = o.grand ?? (st.grandChance ? r() < st.grandChance && w > 18 : false);
  const gscale = grand ? 1.08 : 1;
  for (let f = 0; f < nF; f++) {
    const h = (f === 0 ? st.groundH : st.floorH[Math.min(f - 1, st.floorH.length - 1)]) * gscale;
    fl.push({ y0: y, h, f });
    y += h;
  }
  const Hw = y;
  info.Hw = Hw;
  // ---- bays
  const pitch = lerp(st.pitch[0], st.pitch[1], r());
  const margin = Math.min(st.margin, w * 0.2);
  const cols = Math.max(1, Math.round((w - 2 * margin) / pitch));
  const bayW = (w - 2 * margin) / cols;
  const bx0 = (c) => -w / 2 + margin + c * bayW;
  const bcx = (c) => bx0(c) + bayW / 2;
  const rv = st.reveal, gdep = Math.max(rv, 0.45);
  // ruin: broken wall top per bay
  const cut = [];
  for (let c = -1; c <= cols; c++) cut.push(ruin > 0 ? Hw * (1 - ruin * (0.25 + 0.75 * r()) * (c === -1 || c === cols ? 0.7 : 1)) : 1e9);
  const cutAt = (c) => cut[c + 1];
  // ---- ground-floor programme
  const hasShop = o.shop ?? r() < st.shop;
  const doorBay = o.doorBay != null ? Math.min(cols - 1, o.doorBay) : cols >= 3 ? (grand || r() < 0.5 ? Math.floor(cols / 2) : (r() < 0.5 ? 0 : cols - 1)) : (cols === 1 ? 0 : Math.floor(r() * cols));
  const gateBay = !hasShop && st.gate && r() < st.gate && cols >= 3 ? doorBay : -1;
  const ground = [];
  for (let c = 0; c < cols; c++) {
    if (c === doorBay) ground.push(gateBay === c ? "gate" : st.door === "gate" && cols > 2 ? "gate" : "door");
    else if (hasShop && !(st.door === "gate" && Math.abs(c - doorBay) === 0)) ground.push("shop");
    else if (st.winSparse && r() < st.winSparse) ground.push("blank");
    else ground.push("win");
  }
  if (st.door === "gate" && hasShop) ground[doorBay] = "gate";
  // ---- openings per storey
  const op = []; // op[f][c] = {x0,x1,y0,y1,rise,kind} or null
  for (const F of fl) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const cx = bcx(c);
      if (F.f === 0) {
        const k = ground[c];
        if (k === "blank") { row.push(null); continue; }
        if (k === "shop") { const ow = bayW - 0.44; row.push({ x0: cx - ow / 2, x1: cx + ow / 2, y0: 0.06, y1: Math.min(F.h - 1.0, 3.7), rise: 0, kind: "shop" }); continue; }
        if (k === "door") {
          const ow = Math.min(bayW - 0.5, st.door === "plain" ? 1.1 : 1.7), arched = st.door === "arch" || st.door === "fanlight" || (st.arches && r() < 0.7);
          const y1 = Math.min(F.h - (arched ? ow / 2 : 0) - 0.5, st.door === "plain" ? 2.3 : 3.0);
          row.push({ x0: cx - ow / 2, x1: cx + ow / 2, y0: 0.0, y1, rise: arched ? ow / 2 : 0, kind: "door" });
          continue;
        }
        if (k === "gate") { const ow = Math.min(bayW - 0.4, 3.0); const y1 = Math.min(F.h - ow / 2 - 0.35, 3.3); row.push({ x0: cx - ow / 2, x1: cx + ow / 2, y0: 0, y1, rise: ow / 2, kind: "gate" }); continue; }
        const ow = st.winW * (st.arches ? 1.05 : 1), h = Math.min(st.groundWinH, F.h - 1.7);
        const y0 = Math.max(0.8, F.h - h - 1.0);
        row.push({ x0: cx - ow / 2, x1: cx + ow / 2, y0, y1: y0 + h, rise: st.arches || st.heads[0] === "arch" ? ow / 2 : 0, kind: "win" });
      } else {
        if (st.winSparse && r() < st.winSparse * 0.6) { row.push(null); continue; }
        const lvl = F.f - 1;
        const ow = st.winW * (grand && lvl === 0 ? 1.08 : 1);
        let h = st.winH[Math.min(lvl, st.winH.length - 1)] * (grand && lvl === 0 ? 1.1 : 1);
        const sill = st.sill;
        h = Math.min(h, F.h - sill - 0.55);
        const head = st.heads[Math.min(lvl, st.heads.length - 1)];
        row.push({ x0: cx - ow / 2, x1: cx + ow / 2, y0: F.y0 + sill, y1: F.y0 + sill + h - (head === "arch" ? ow / 2 : 0), rise: head === "arch" ? ow / 2 : 0, kind: "win", lvl, head });
      }
    }
    op.push(row);
  }
  // Ottoman cumba (projecting upper storey) — decide its extent up front
  const cumba = st.cumba && nF > 1 && r() < st.cumba ? { c0: Math.max(0, Math.floor(cols * 0.15)), c1: Math.min(cols - 1, Math.ceil(cols * 0.85) - 1), p: 0.95 } : null;

  // ------------------------------------------------ wall shell: per storey, per bay, pieces around openings
  B.grow = 0.004;
  for (const F of fl) {
    const role = F.f === 0 ? baseRole : wallRole;
    const wc = F.f === 0 ? baseC : wallC;
    const fy0 = F.y0, fy1 = F.y0 + F.h;
    // margins (solid)
    for (const side of [-1, 1]) {
      const c = side < 0 ? -1 : cols;
      const x0 = side < 0 ? -w / 2 : w / 2 - margin, x1 = side < 0 ? -w / 2 + margin : w / 2;
      const top = Math.min(fy1, cutAt(c));
      if (top > fy0 && margin > 0.01) B.boxMM(role, x0, fy0, F.f === 0 ? -gdep : -rv, x1, top, 0, wc, SKIP.nz);
    }
    const dep = F.f === 0 ? gdep : rv;
    for (let c = 0; c < cols; c++) {
      const xa = bx0(c), xb = xa + bayW;
      const o2 = op[F.f][c];
      const top = Math.min(fy1, cutAt(c));
      if (top <= fy0) continue;
      if (!o2) { B.boxMM(role, xa, fy0, -dep, xb, top, 0, wc, SKIP.nz); continue; }
      if (o2.y0 > fy0) B.boxMM(role, xa, fy0, -dep, xb, Math.min(o2.y0, top), 0, wc, SKIP.nz);
      const oTop = o2.y1 + o2.rise;
      if (o2.y0 < top) {
        B.boxMM(role, xa, o2.y0, -dep, o2.x0, Math.min(o2.y1, top), 0, wc, SKIP.nz);
        B.boxMM(role, o2.x1, o2.y0, -dep, xb, Math.min(o2.y1, top), 0, wc, SKIP.nz);
      }
      if (o2.rise > 0 && top > o2.y1) {
        if (top >= fy1 - 0.001 || top > oTop) {
          B.save(); B.translate(bcx(c), o2.y1, 0);
          B.geom(role, archFillGeo(+(bayW).toFixed(3), +(Math.min(fy1, top) - o2.y1).toFixed(3), +(o2.x1 - o2.x0).toFixed(3), 0, +o2.rise.toFixed(3), dep, 8), wc);
          B.restore();
        }
      } else if (top > o2.y1) B.boxMM(role, xa, o2.y1, -dep, xb, top, 0, wc, SKIP.nz);
    }
  }
  B.grow = 0;
  // mass behind the facade (and firewalls)
  const massTop = ruin > 0 ? Math.min(...cut) : Hw;
  const massRole = st.detached ? wallRole : (st.wallRole === "brick" ? "brick" : "plaster"), massC = st.detached ? wallC : fireC;
  noAO(() => {
    B.boxMM(massRole, -w / 2, 0, -d, w / 2, Math.min(massTop, fl[0].h), -gdep, massC, 0);
    if (massTop > fl[0].h) B.boxMM(massRole, -w / 2, fl[0].h, -d, w / 2, massTop, -rv, massC, 0);
  });
  if (ruin > 0) ruinTop(B, r, w, d, cols, bx0, bayW, margin, cut, Hw, wallC, rv);

  // ------------------------------------------------ horizontal articulation
  const bandTop = Math.min(...cut);
  if (st.bands !== "none" && lod < 2) {
    // plinth
    if (st.base !== "mud") for (let c = -1; c <= cols; c++) {
      const x0 = c < 0 ? -w / 2 : c === cols ? w / 2 - margin : bx0(c), x1 = c < 0 ? -w / 2 + margin : c === cols ? w / 2 : bx0(c) + bayW;
      const o2 = c >= 0 && c < cols ? op[0][c] : null;
      if (o2 && o2.y0 < 0.5) { if (o2.x0 > x0) B.boxMM("rustic", x0, 0, 0, o2.x0, 0.62, 0.07, shade(baseC, 0.72), SKIP.nz); if (x1 > o2.x1) B.boxMM("rustic", o2.x1, 0, 0, x1, 0.62, 0.07, shade(baseC, 0.72), SKIP.nz); }
      else B.boxMM("rustic", x0, 0, 0, x1, 0.62, 0.07, shade(baseC, 0.72), SKIP.nz);
    }
    for (const F of fl) {
      if (F.f === 0 || F.y0 > bandTop) continue;
      const strong = F.f === 1 && st.bands === "strong";
      if (st.bands === "timber") { B.boxMM(cumba && F.f === 1 ? "wood" : "wood", -w / 2, F.y0 - 0.12, 0, w / 2, F.y0 + 0.06, 0.08, shade(trimC, 0.9), SKIP.nz); continue; }
      B.boxMM(st.trimRole, -w / 2, F.y0 - (strong ? 0.22 : 0.12), 0, w / 2, F.y0 + (strong ? 0.16 : 0.08), strong ? 0.2 : 0.1, trimC, SKIP.nz);
      if (strong) B.boxMM(st.trimRole, -w / 2, F.y0 + 0.16, 0, w / 2, F.y0 + 0.24, 0.12, trimC, SKIP.nz);
      if (st.sillBand && F.f > 0) B.boxMM(st.trimRole, -w / 2, F.y0 + st.sill - 0.1, 0, w / 2, F.y0 + st.sill, 0.06, trimC, SKIP.nz);
    }
  }
  // quoins
  if (st.quoins && r() < st.quoins && lod < 2) for (const side of [-1, 1]) for (let k = 0, yy = 0.62; yy < Math.min(Hw, bandTop) - 0.4; k++, yy += 0.5) {
    const qw = k % 2 ? 0.55 : 0.85;
    B.boxMM("rustic", side < 0 ? -w / 2 : w / 2 - qw, yy, 0, side < 0 ? -w / 2 + qw : w / 2, yy + 0.46, 0.05, shade(wallHex, 1.08), SKIP.nz);
  }
  // giant-order pilasters between bays of the piano nobile and the floor above
  const pil = lod < 2 && nF >= 3 && (grand || (st.pilasters && r() < st.pilasters));
  if (pil && ruin < 0.4) {
    const y0 = fl[1].y0 + 0.1, y1 = fl[Math.min(2, nF - 1)].y0 + fl[Math.min(2, nF - 1)].h - 0.25;
    const cset = grand ? [...Array(cols + 1).keys()] : [0, cols];
    for (const c of cset) {
      const x = c === 0 ? bx0(0) - 0.05 : c === cols ? bx0(cols) + 0.05 : bx0(c);
      const pw = Math.min(0.62, (bayW - (st.winW + 0.4)) * 0.8);
      if (pw < 0.3) continue;
      B.box(st.trimRole, x, (y0 + y1) / 2, 0.06, pw, y1 - y0, 0.12, trimC, SKIP.nz);
      B.box(st.trimRole, x, y1 - 0.12, 0.1, pw + 0.16, 0.24, 0.2, trimC, SKIP.nz);
      B.box(st.trimRole, x, y0 + 0.1, 0.09, pw + 0.12, 0.2, 0.18, trimC, SKIP.nz);
    }
  }

  // ------------------------------------------------ openings: glazing, dressings, doors, shops
  const shopRuns = [];
  for (const F of fl) for (let c = 0; c < cols; c++) {
    const o2 = op[F.f][c];
    if (!o2 || o2.y0 > cutAt(c) - 0.3) continue;
    const gutted = ruin > 0 && (r() < ruin * 1.6 || o2.y1 > cutAt(c) - 0.5);
    if (o2.kind === "shop") { shopRuns.push({ c, o2 }); continue; }
    const dep = F.f === 0 ? gdep : rv;
    if (o2.kind === "door" || o2.kind === "gate") { portal(B, st, o2, { doorC, trimC, wallC, frameC, night, lod, grand, gutted, r, rv: dep }, info); continue; }
    const inCumba = cumba && F.f >= 1 && c >= cumba.c0 && c <= cumba.c1;
    if (inCumba) continue; // cumba windows are built with the cumba
    windowUnit(B, st, o2, { frameC, trimC, shutC, wallC, night, lod, gutted, r, rv: dep, grand, litChance: o.litChance, F }, info);
  }
  // shopfronts: contiguous runs of shop bays share one fascia and awning
  if (shopRuns.length) {
    const runs = [];
    for (const s of shopRuns) { const last = runs[runs.length - 1]; if (last && last[last.length - 1].c === s.c - 1) last.push(s); else runs.push([s]); }
    runs.forEach((run, ri) => shopfront(B, st, run, { r, night, lod, ruin, trimC, wallC, closed: o.closed, awning: o.awning, sign: ri === 0 ? o.sign : null, signs: o.signs, ri, gH: fl[0].h, litChance: o.litChance }, info));
  }
  // London basement areas: a sunken light-well behind spear-headed railings, steps bridging it to the door
  if (st.area && lod < 2 && ruin < 0.3) {
    const iron = col(0x121314), zr = 1.35;
    const dx0 = op[0][doorBay] ? op[0][doorBay].x0 - 0.35 : 0, dx1 = op[0][doorBay] ? op[0][doorBay].x1 + 0.35 : 0;
    for (const [a, b] of [[-w / 2, dx0], [dx1, w / 2]]) {
      if (b - a < 0.3) continue;
      B.face("trim", (a + b) / 2, 0.006, zr / 2, (b - a) / 2, 0, 0, 0, 0, zr / 2 - 0.03, shade(0x080808, 1));
      B.boxMM("iron", a, 0.95, zr - 0.03, b, 1.0, zr + 0.03, iron, 0);
      B.boxMM("iron", a, 0.12, zr - 0.02, b, 0.16, zr + 0.02, iron, 0);
      for (let xx = a + 0.08; xx < b; xx += 0.13) { B.box("iron", xx, 0.6, zr, 0.02, 0.9, 0.02, iron, SKIP.py | SKIP.ny); if (lod < 1) B.boxRotZ("iron", xx, 1.08, zr, 0.05, 0.05, 0.02, Math.PI / 4, iron, 0); }
    }
    if (op[0][doorBay]) for (const x of [dx0, dx1]) B.boxMM("iron", x - 0.03, 0, 0.3, x + 0.03, 1.0, zr + 0.03, iron, 0);
    if (op[0][doorBay]) B.boxMM("ashlar", dx0, 0, 0, dx1, 0.16, zr, shade(0x8a867c, 1), SKIP.ny);
  }
  // No. 10 Downing Street: black door with its numerals, and the lamp on a wrought-iron arch over the step
  if (o.no10 && op[0][doorBay]) {
    const d0 = op[0][doorBay], cx = (d0.x0 + d0.x1) / 2, iron = col(0x0e0f10);
    const zd = -gdep + 0.09;
    // numerals "10" in white paint on the upper door rail
    B.box("paper", cx - 0.1, 1.72, zd, 0.025, 0.16, 0.01, col(0xe8e4d8), 0);
    for (const [ox, oy, ww, hh] of [[0.08, 0.08, 0.1, 0.02], [0.08, -0.08, 0.1, 0.02], [0.035, 0, 0.02, 0.16], [0.125, 0, 0.02, 0.16]]) B.box("paper", cx + ox, 1.72 + oy, zd, ww, hh, 0.01, col(0xe8e4d8), 0);
    // the lamp arch from railing to railing, lantern hanging at its crown
    const ax0 = d0.x0 - 0.35, ax1 = d0.x1 + 0.35, za = 1.35;
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI, b = ((k + 1) / 10) * Math.PI; B.beam("iron", [cx - Math.cos(a) * (ax1 - ax0) / 2, 1.0 + Math.sin(a) * 1.9, za], [cx - Math.cos(b) * (ax1 - ax0) / 2, 1.0 + Math.sin(b) * 1.9, za], 0.035, iron); }
    for (let k = 1; k < 5; k++) B.beam("iron", [ax0 + k * (ax1 - ax0) / 5, 1.0, za], [ax0 + k * (ax1 - ax0) / 5, 1.0 + Math.sin((k / 5) * Math.PI) * 1.9 - 0.05, za], 0.02, iron);
    const inf = addLamp(B, cx, 2.35, za, { style: "hang", lit: night });
    info.lamps.push(inf.lamp);
    info.lights.push(inf.lamp);
  }
  // bills pasted on the ground-floor piers
  if (o.posterCells && lod < 2 && r() < (o.posterChance ?? 0.45)) {
    const piers = [];
    for (let c = 0; c <= cols; c++) {
      const L = c > 0 ? op[0][c - 1] : null, R = c < cols ? op[0][c] : null;
      const xl = L ? L.x1 : (c === 0 ? -w / 2 + 0.1 : bx0(c)), xr = R ? R.x0 : (c === cols ? w / 2 - 0.1 : bx0(c));
      if (xr - xl > 0.75) piers.push([xl, xr]);
    }
    if (piers.length) {
      const [xl, xr] = piers[Math.floor(r() * piers.length)];
      const n = Math.min(3, Math.floor((xr - xl - 0.15) / 0.62));
      B.bucket("uv:posters", true);
      for (let i = 0; i < n; i++) {
        const cell = o.posterCells[Math.floor(r() * o.posterCells.length)];
        const pw = 0.56, ph = 1.1, px = (xl + xr) / 2 + (i - (n - 1) / 2) * 0.62 + (r() - 0.5) * 0.06, py = 1.1 + r() * 0.35 + ph / 2;
        B.quad("uv:posters", [px - pw / 2, py - ph / 2, 0.012], [px + pw / 2, py - ph / 2, 0.012], [px + pw / 2, py + ph / 2, 0.012], [px - pw / 2, py + ph / 2, 0.012], shade(0xffffff, 0.8 + r() * 0.2), [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]]);
      }
    }
  }
  // balconies
  if (st.balcony && lod < 2 && ruin < 0.5) {
    const bs = st.balcony;
    for (const lvl of bs.floors) {
      const F = fl[lvl];
      if (!F || lvl >= nF - (st.roof === "mansard" ? 0 : 0)) continue;
      if (bs.full) balcony(B, -w / 2 + 0.25, w / 2 - 0.25, F.y0 + 0.02, bs.kind === "iron" ? 0.55 : 0.8, bs.kind, trimC, ironC, lod);
      else if (r() < bs.prob || (grand && lvl === 1)) {
        const mid = Math.floor(cols / 2), span = cols >= 5 && (grand || r() < 0.5) ? 1 : 0;
        const c0 = cols >= 3 ? mid - span : 0, c1 = cols >= 3 ? mid + span : cols - 1;
        balcony(B, bx0(c0) + 0.12, bx0(c1) + bayW - 0.12, F.y0 + 0.02, bs.kind === "iron" ? 0.75 : 1.0, bs.kind, trimC, ironC, lod);
      }
    }
  }
  // oriel (Erker) over floors 1..3 in one bay
  if (st.oriel && r() < st.oriel && nF >= 4 && cols >= 3 && lod < 2 && ruin < 0.3) oriel(B, st, bcx(r() < 0.5 ? 0 : cols - 1), bayW, fl, { wallC, trimC, frameC, night, r, rv }, info);
  // Ottoman cumba
  if (cumba) cumbaUnit(B, st, cumba, bx0, bayW, cols, fl, { wallC, trimC, frameC, night, r, lod, kafes: st.kafes }, info);
  // mashrabiya boxes
  if (st.mashrabiya && nF > 1 && lod < 2) for (let c = 0; c < cols; c++) if (op[1] && op[1][c] && r() < st.mashrabiya * (st.rawasheen ? 1 : 0.5)) mashrabiya(B, st, op[1][c], fl, { r, night, rv, tall: st.rawasheen && nF > 2 }, info);

  // ------------------------------------------------ top: cornice, parapet, roof
  let top = Hw;
  const broken = ruin > 0.25;
  if (!broken) {
    top = cornice(B, st, w, Hw, trimC, wallC, lod, r);
    if (st.parapet) top = noAO(() => parapet(B, st, w, top, wallC, trimC, lod, r));
    if (grand && ["heavy", "paris", "light"].includes(st.cornice) && cols >= 5) noAO(() => pediment(B, st, bx0(Math.floor(cols / 2) - 1) - 0.2, bx0(Math.floor(cols / 2) + 2) + 0.2, top - 0.02, trimC, wallC));
    const roofType = o.roof || st.roof;
    top = Math.max(top, noAO(() => roof(B, st, roofType, w, d, top, { roofC, wallC, fireC, trimC, frameC, night, r, lod, cols, bcx, bayW, massTop: Hw }, info)));
  } else {
    // exposed rafters and a scorched floor edge on ruined buildings
    for (let k = 0; k < Math.floor(w / 1.2); k++) if (r() < 0.45) {
      const x = -w / 2 + 0.6 + k * 1.2, yb = Math.min(...cut) - 0.4;
      B.beam("wood", [x, yb, -0.6], [x + (r() - 0.5) * 0.8, yb + 1.2 + r() * 2.5, -d * (0.3 + r() * 0.4)], 0.14, shade(0x2a2018, 1));
    }
  }
  // mud-brick houses: the ends of the palm-trunk roof beams stick out under the parapet
  if (st.vigas && !broken && lod < 2) for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.62) B.beam("bark", [x, Hw - 0.3, -0.05], [x, Hw - 0.3 + (r() - 0.5) * 0.04, 0.36], 0.13, shade(0x3a2c20, 0.9 + r() * 0.2));
  // corner turret
  if (o.corner && st.corner && !broken && lod < 2) noAO(() => turret(B, st, o.corner * (w / 2 - 1.9), fl, Hw, top, { wallC, trimC, roofC, frameC, night, r }, info));
  // firewall advert (painted on the exposed side wall)
  if (o.wallAd && st.wallAds !== false && o.adAtlas && !broken) {
    const a = o.adAtlas, cell = a.cells[Math.floor(r() * a.cells.length)];
    const side = o.wallAd, x = side * (w / 2 + 0.01), yb = o.wallAdY ?? Hw * 0.55, hh = Math.min(3.2, (Hw - yb) * 0.8), ww = Math.min(d * 0.8, hh * 4);
    B.bucket("uv:wallads");
    const zc = -d * 0.5;
    const pts = side > 0 ? [[x, yb, zc + ww / 2], [x, yb, zc - ww / 2], [x, yb + hh, zc - ww / 2], [x, yb + hh, zc + ww / 2]] : [[x, yb, zc - ww / 2], [x, yb, zc + ww / 2], [x, yb + hh, zc + ww / 2], [x, yb + hh, zc - ww / 2]];
    B.quad("uv:wallads", ...pts, 0xffffff, [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]]);
  }
  info.H = top;
  info.cols = cols; info.bayW = bayW; info.bx0 = bx0; info.fl = fl; info.doorX = bcx(doorBay);
  B.facadeInv = prevFacade;
  return info;
}

// ------------------------------------------------------------------ windows
function windowUnit(B, st, o2, k, info) {
  const { frameC, trimC, shutC, night, lod, gutted, r, rv } = k;
  const cx = (o2.x0 + o2.x1) / 2, ow = o2.x1 - o2.x0, y0 = o2.y0, y1 = o2.y1, rise = o2.rise, oh = y1 - y0;
  const zg = -rv + 0.02;
  // glass: a textured pane from the window atlas (glazing bars, curtains, blinds, lit interiors)
  const lit = !gutted && night && r() < (k.litChance ?? (k.F.f === 0 ? 0.45 : 0.32));
  const litC = LIT[Math.floor(r() * LIT.length)];
  if (gutted || st.glazing === "none") B.archPane("trim", cx, y0, zg, ow, oh, rise, gutted ? VOID : shade(0x0e0c0a, 1));
  else winQuad(B, cx, y0, zg, ow, oh, rise, { type: st.glazing, variant: winVariant(st, r, lit), lit, frameC, litC });
  if (lit) info.glows.push([cx, (y0 + y1) / 2, 0]);
  if (lod >= 2) return;
  // sill
  if (st.surround !== false || st.sillBand || st.heads[0] !== "arch") B.box(st.trimRole, cx, y0 - 0.05, 0.05, ow + 0.3, 0.1, 0.22, trimC, SKIP.nz);
  // consoles under the sill
  const dressy = o2.lvl === 0 || k.grand;
  if (st.consoles && dressy && lod < 1) for (const s of [-1, 1]) { B.box(st.trimRole, cx + s * (ow / 2 + 0.05), y0 - 0.22, 0.07, 0.12, 0.26, 0.14, trimC, SKIP.nz); }
  // apron panel below the sill
  if (st.apron && dressy && r() < st.apron * 1.5 && lod < 1) B.box(st.trimRole, cx, y0 - 0.45, 0.02, ow * 0.85, 0.42, 0.05, trimC, SKIP.nz);
  // architrave surround
  const sw = 0.13;
  if (st.surround) {
    B.boxMM(st.trimRole, o2.x0 - sw, y0, 0, o2.x0, y1, 0.05, trimC, SKIP.nz);
    B.boxMM(st.trimRole, o2.x1, y0, 0, o2.x1 + sw, y1, 0.05, trimC, SKIP.nz);
    if (rise > 0) { B.save(); B.translate(cx, y1, 0); B.geom(st.trimRole, archRingGeo(+ow.toFixed(3), +rise.toFixed(3), sw, 0.05, 10), trimC); B.restore(); }
    else B.boxMM(st.trimRole, o2.x0 - sw, y1, 0, o2.x1 + sw, y1 + sw, 0.05, trimC, SKIP.nz);
  }
  // head
  const head = o2.head || "none";
  const hy = y1 + rise + (st.surround ? sw : 0);
  if (head === "cornice" || head === "tri" || head === "seg") {
    B.box(st.trimRole, cx, hy + 0.14, 0.03, ow + 2 * sw, 0.28, 0.06, trimC, SKIP.nz); // frieze
    B.box(st.trimRole, cx, hy + 0.34, 0.12, ow + 2 * sw + 0.34, 0.13, 0.24, trimC, SKIP.nz); // cornice
    if (st.consoles && lod < 1) for (const s of [-1, 1]) B.box(st.trimRole, cx + s * (ow / 2 + sw + 0.02), hy + 0.1, 0.09, 0.14, 0.36, 0.18, trimC, SKIP.nz);
    const pw = ow + 2 * sw + 0.34, base = hy + 0.405;
    if (head === "tri") {
      const ap = pw * 0.2, L = Math.hypot(pw / 2, ap), a = Math.atan2(ap, pw / 2);
      B.boxRotZ(st.trimRole, cx - pw / 4, base + ap / 2, 0.12, L + 0.06, 0.11, 0.24, a, trimC, SKIP.nz);
      B.boxRotZ(st.trimRole, cx + pw / 4, base + ap / 2, 0.12, L + 0.06, 0.11, 0.24, -a, trimC, SKIP.nz);
      B.tri(st.trimRole, [cx - pw / 2 + 0.1, base, 0.02], [cx + pw / 2 - 0.1, base, 0.02], [cx, base + ap - 0.08, 0.02], trimC);
    } else if (head === "seg") {
      const n = 6, rise2 = pw * 0.16, R = (rise2 * rise2 + (pw / 2) ** 2) / (2 * rise2), ccy = base + rise2 - R;
      const a0 = Math.asin((pw / 2) / R);
      for (let i = 0; i < n; i++) {
        const a = -a0 + (2 * a0) * ((i + 0.5) / n);
        B.boxRotZ(st.trimRole, cx + Math.sin(a) * R, ccy + Math.cos(a) * R, 0.12, (2 * a0 * R) / n + 0.05, 0.11, 0.24, -a, trimC, SKIP.nz);
      }
    }
  } else if (head === "key") {
    // keystone or gauged lintel
    if (st.wallRole === "brick") B.boxMM("brick", o2.x0 - 0.12, y1, 0, o2.x1 + 0.12, y1 + 0.3, 0.02, shade(0x8a5a40, 0.85), SKIP.nz);
    B.box(st.trimRole, cx, y1 + 0.17, 0.04, 0.26, 0.36, 0.08, trimC, SKIP.nz);
  }
  // shutters (open against the wall, or closed in the reveal)
  if (st.shutters && r() < st.shutters && rise === 0 && lod < 2) {
    if (r() < 0.25 && !night) B.boxMM("boards", o2.x0 + 0.02, y0 + 0.02, -rv + 0.06, o2.x1 - 0.02, y1 - 0.02, -rv + 0.1, shutC, 0);
    else for (const s of [-1, 1]) B.box("boards", cx + s * (ow * 0.75 + (st.surround ? sw : 0) + 0.04), (y0 + y1) / 2, 0.03, ow / 2, oh, 0.04, shutC, SKIP.nz);
  }
  // French balconette
  if (st.balconette && o2.lvl != null && r() < st.balconette && lod < 2 && st.sill < 0.6) railing(B, o2.x0 - 0.1, o2.x1 + 0.1, y0 + 0.02, 0.12, 0.95, lod, col(0x1a1c1e));
}

// window pane from the atlas; type T|sash|french|cross|grille|lattice, variant 0..7
export function winQuad(B, cx, y0, z, ow, sh, rise, o) {
  const A = windowAtlas();
  const type = o.type === "none" ? "grille" : o.type || "T";
  B.archPane(o.lit ? "uv:winlit" : "uv:win", cx, y0, z, ow, sh, rise, o.lit ? (o.litC ?? 0xffc27a) : (o.frameC ?? 0xe6e0d2), A.uv(type, o.variant ?? 0));
}
export function winVariant(st, r, lit) {
  const k = r();
  if (lit) return k < 0.3 ? 0 : k < 0.45 ? 1 : k < 0.62 ? 2 : k < 0.72 ? 3 : k < 0.82 ? 4 : k < 0.88 ? 6 : k < 0.95 ? 7 : 5;
  const cu = st.curtains ?? 0.4;
  if (k < cu) return r() < 0.6 ? 2 : 3;
  if (k < cu + 0.14) return r() < 0.65 ? 4 : 5;
  if (k < cu + 0.2 && st.shutters) return 7;
  return r() < 0.55 ? 0 : 1;
}

// ------------------------------------------------------------------ portals and gates
function portal(B, st, o2, k, info) {
  const { doorC, trimC, frameC, night, lod, grand, gutted, r } = k;
  const cx = (o2.x0 + o2.x1) / 2, ow = o2.x1 - o2.x0, y1 = o2.y1, rise = o2.rise;
  const dz = -k.rv + 0.04;
  const gate = o2.kind === "gate";
  // door leaves (panelled), fanlight
  const leafTop = rise > 0 && !gate ? y1 : y1 + (gate ? rise * 0.2 : 0);
  if (gutted) { B.face("trim", cx, (y1 + rise) / 2, dz, ow / 2, 0, 0, 0, (y1 + rise) / 2, 0, VOID); return; }
  const doorTop = gate ? y1 + rise : (rise > 0 ? y1 : y1);
  for (const s of [-1, 1]) B.boxMM("panel", s < 0 ? o2.x0 : cx + 0.01, 0, dz - 0.05, s < 0 ? cx - 0.01 : o2.x1, gate ? y1 : leafTop, dz, doorC, SKIP.nz);
  if (gate && rise > 0) { B.save(); B.translate(cx, y1, dz); B.geom("panel", archPaneGeo(+ow.toFixed(3), 0.001, +rise.toFixed(3), 8), doorC); B.restore(); }
  B.box("iron", cx, (gate ? y1 : leafTop) / 2, dz + 0.005, 0.025, gate ? y1 : leafTop, 0.02, col(0x0a0a0a), SKIP.nz);
  // fanlight over a door
  if (!gate && rise > 0) {
    const lit = night && r() < 0.6;
    B.save(); B.translate(cx, y1, dz); B.geom(lit ? "glow:1.6" : "glass", archPaneGeo(+ow.toFixed(3), 0.001, +rise.toFixed(3), 8), lit ? 0xffc27a : GLASS); B.restore();
    B.box("trim", cx, y1 + 0.03, dz + 0.02, ow, 0.07, 0.05, frameC, SKIP.nz);
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) B.boxRotZ("trim", cx + Math.sin(a) * rise * 0.5, y1 + Math.cos(a) * rise * 0.5, dz + 0.02, 0.03, rise, 0.03, -a, frameC, SKIP.nz);
  } else if (!gate && st.door !== "plain" && y1 > 2.7) {
    const tb = 2.35;
    B.box("trim", cx, tb, dz + 0.01, ow, 0.1, 0.08, frameC, SKIP.nz);
    B.face(night && r() < 0.5 ? "glow:1.4" : "glass", cx, (tb + y1) / 2, dz + 0.003, ow / 2, 0, 0, 0, (y1 - tb) / 2 - 0.05, 0, night ? 0xffc27a : GLASS);
  }
  if (lod >= 2) return;
  // steps
  B.box("rustic", cx, 0.08, 0.22, ow + 0.6, 0.16, 0.44, shade(0x8a8478, 1), SKIP.nz);
  // surround: pilasters and entablature, or an arch ring with keystone
  if (st.door === "portal" || grand) {
    const pw = 0.42, top = y1 + rise + 0.12;
    for (const s of [-1, 1]) {
      B.box(st.trimRole, cx + s * (ow / 2 + pw / 2 + 0.05), top / 2, 0.1, pw, top, 0.2, trimC, SKIP.nz);
      B.box(st.trimRole, cx + s * (ow / 2 + pw / 2 + 0.05), top - 0.12, 0.14, pw + 0.12, 0.24, 0.28, trimC, SKIP.nz);
    }
    B.box(st.trimRole, cx, top + 0.25, 0.14, ow + 2 * pw + 0.5, 0.5, 0.3, trimC, SKIP.nz);
    B.box(st.trimRole, cx, top + 0.56, 0.2, ow + 2 * pw + 0.8, 0.14, 0.42, trimC, SKIP.nz);
    if (grand) { // atlantes-like consoles carrying a balcony are suggested by heavy blocks
      for (const s of [-1, 1]) B.box(st.trimRole, cx + s * (ow / 2 + pw / 2 + 0.05), top + 0.95, 0.35, 0.36, 0.7, 0.6, trimC, SKIP.nz);
    }
  } else if (rise > 0 && st.surround !== false) {
    B.save(); B.translate(cx, y1, 0); B.geom(st.trimRole, archRingGeo(+ow.toFixed(3), +rise.toFixed(3), 0.2, 0.08, 10), trimC); B.restore();
    B.box(st.trimRole, cx, y1 + rise + 0.12, 0.08, 0.3, 0.42, 0.14, trimC, SKIP.nz);
  } else if (st.door === "fanlight") {
    // Georgian doorcase: thin pilasters, cornice hood
    for (const s of [-1, 1]) B.box("trim", cx + s * (ow / 2 + 0.14), (y1 + rise) / 2, 0.06, 0.2, y1 + rise, 0.12, col(0xe0dcd0), SKIP.nz);
    B.box("trim", cx, y1 + rise + 0.12, 0.12, ow + 0.7, 0.18, 0.26, col(0xe0dcd0), SKIP.nz);
  }
  if (st.door === "fanlight" && lod < 1) {
    // brass knob, letter box
    B.box("gilt", cx + ow * 0.18, 1.0, dz + 0.02, 0.06, 0.06, 0.04, col(0xb09040), 0);
    B.box("gilt", cx, 0.95, dz + 0.02, 0.28, 0.05, 0.02, col(0xb09040), 0);
  }
}

// ------------------------------------------------------------------ shopfronts
function shopfront(B, st, run, k, info) {
  const { r, night, lod, trimC } = k;
  const first = run[0].o2, last = run[run.length - 1].o2;
  const x0 = first.x0 - 0.16, x1 = last.x1 + 0.16, y1 = first.y1;
  const pal = [0x1c2a22, 0x2a1a16, 0x1a1e28, 0x2c261c, 0x3a2418, 0x141414];
  const woodC = col(pal[Math.floor(r() * pal.length)]);
  const closed = k.closed ?? r() < (night ? 0.5 : 0.12);
  const ruined = k.ruin > 0.3;
  const litShop = night && !closed && !ruined && r() < (k.litChance ?? 0.7);
  for (const { o2 } of run) {
    const cx = (o2.x0 + o2.x1) / 2, ow = o2.x1 - o2.x0;
    const zs = -0.16;
    if (ruined) { B.face("trim", cx, (o2.y0 + y1) / 2, zs, ow / 2, 0, 0, 0, (y1 - o2.y0) / 2, 0, VOID); continue; }
    // stall riser, display glass, mullions, transom lights
    B.boxMM("panel", o2.x0, 0, zs - 0.1, o2.x1, 0.6, zs + 0.08, woodC, SKIP.nz);
    B.box("wood", cx, 0.64, zs + 0.12, ow, 0.08, 0.16, woodC, SKIP.nz);
    const gTop = y1 - 0.02;
    if (closed) {
      // folding wooden shutters / iron roller shutter
      const shutterIron = r() < 0.4;
      B.boxMM(shutterIron ? "iron" : "boards", o2.x0 + 0.02, 0.62, zs, o2.x1 - 0.02, gTop, zs + 0.06, shutterIron ? col(0x3a3c3a) : shade(woodC, 1.6), 0);
      if (!shutterIron) for (let i = 1; i < 4; i++) B.box("wood", o2.x0 + (ow * i) / 4, (0.62 + gTop) / 2, zs + 0.07, 0.04, gTop - 0.62, 0.02, shade(woodC, 0.8), 0);
    } else {
      const key = litShop ? "glow:2.0" : "glass";
      B.face(key, cx, (0.68 + gTop) / 2, zs - 0.05, ow / 2, 0, 0, 0, (gTop - 0.68) / 2, 0, litShop ? LIT[Math.floor(r() * 3)] : GLASS);
      if (litShop) { info.glows.push([cx, 1.6, 0.2]); info.lights.push([cx, 2.0, 1.2]); }
      if (lod < 1) {
        B.box("wood", cx, gTop - 0.55, zs - 0.02, ow, 0.07, 0.08, woodC, SKIP.nz);
        for (const u of [1 / 3, 2 / 3]) B.box("wood", o2.x0 + ow * u, (0.68 + gTop) / 2, zs - 0.02, 0.05, gTop - 0.68, 0.07, woodC, SKIP.nz);
        // goods on display: dark silhouettes on shelves
        for (let i = 0; i < 5; i++) if (r() < 0.7) { const gx = o2.x0 + 0.25 + r() * (ow - 0.5), gh = 0.15 + r() * 0.35; B.box("wood", gx, 0.7 + gh / 2, zs - 0.12, 0.12 + r() * 0.2, gh, 0.12, col(litShop ? 0x2a1e14 : 0x3a3228), 0); }
      }
    }
  }
  if (ruined) return;
  // pilasters at the ends and between bays, fascia with the sign, cornice
  const fy0 = y1 + 0.02, fh = Math.min(0.72, k.gH - y1 - 0.25);
  for (const x of [x0 + 0.1, x1 - 0.1]) B.box("wood", x, (fy0) / 2, 0.06, 0.24, fy0, 0.2, woodC, SKIP.nz);
  B.boxMM("wood", x0, fy0, -0.02, x1, fy0 + fh, 0.18, woodC, SKIP.nz);
  B.boxMM("wood", x0 - 0.1, fy0 + fh, -0.02, x1 + 0.1, fy0 + fh + 0.12, 0.3, shade(woodC, 1.2), SKIP.nz);
  // the sign (from the atlas)
  if (k.signs && lod < 2) {
    const names = k.signs.names;
    const name = k.sign || names[Math.floor(r() * names.length)];
    const rect = k.signs.rect(name);
    if (rect) {
      const maxW = x1 - x0 - 0.3, sh = fh - 0.12;
      let sw = Math.min(maxW, sh * rect.aspect);
      const shh = sw / rect.aspect;
      const [u0, v0, u1, v1] = rect.uv;
      B.bucket("uv:signs", true);
      const cx = (x0 + x1) / 2, cy = fy0 + fh / 2;
      B.quad("uv:signs", [cx - sw / 2, cy - shh / 2, 0.186], [cx + sw / 2, cy - shh / 2, 0.186], [cx + sw / 2, cy + shh / 2, 0.186], [cx - sw / 2, cy + shh / 2, 0.186], 0xffffff, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
  }
  // awning (striped canvas on iron arms) — rolled out by day, often furled at night
  const wantAwning = k.awning ?? r() < st.awning;
  if (wantAwning && lod < 2 && !(night && r() < 0.6)) {
    const [ca, cb] = st.awningCol[Math.floor(r() * st.awningCol.length)];
    const ay = fy0 - 0.05, depth = 1.5 + r() * 0.6, drop = depth * 0.5;
    const n = Math.max(2, Math.round((x1 - x0) / 0.45));
    const sw = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const xa = x0 + i * sw, xb = xa + sw, c = i % 2 ? cb : ca;
      B.quad("canvas", [xa, ay - drop, depth], [xb, ay - drop, depth], [xb, ay, 0.12], [xa, ay, 0.12], shade(c, 0.95));
      // valance with a scalloped hem
      B.quad("canvas", [xa, ay - drop - 0.28, depth + 0.01], [xb, ay - drop - 0.28, depth + 0.01], [xb, ay - drop, depth + 0.01], [xa, ay - drop, depth + 0.01], shade(c, 0.9));
      B.tri("canvas", [xa, ay - drop - 0.28, depth + 0.012], [xb, ay - drop - 0.28, depth + 0.012], [(xa + xb) / 2, ay - drop - 0.4, depth + 0.012], shade(c, 0.9));
    }
    for (const x of [x0 + 0.05, x1 - 0.05]) B.beam("iron", [x, ay - 0.9, 0.05], [x, ay - drop, depth - 0.05], 0.03, col(0x1a1a1a));
    info.awnings = (info.awnings || 0) + 1;
  } else if (lod < 2 && r() < 0.5) {
    // furled awning box
    B.boxMM("canvas", x0 + 0.1, fy0 - 0.2, 0.0, x1 - 0.1, fy0 - 0.02, 0.22, shade(st.awningCol[0][0], 0.8), 0);
  }
  // a hanging bracket sign or an enamel plate beside the door
  if (lod < 1 && r() < 0.35 && k.signs) {
    const sx = x1 + 0.35;
    B.beam("iron", [sx, fy0 + fh + 0.6, 0.0], [sx, fy0 + fh + 0.6, 0.9], 0.03, col(0x1a1a1a));
    B.box("wood", sx, fy0 + fh + 0.25, 0.65, 0.05, 0.5, 0.55, shade(0x6a2a1a, 1), 0);
  }
}

// ------------------------------------------------------------------ balconies and railings
function balcony(B, x0, x1, y, depth, kind, trimC, ironC, lod) {
  B.boxMM("trim", x0, y - 0.2, 0, x1, y, depth, trimC, 0);
  if (lod < 1) {
    const n = Math.max(2, Math.round((x1 - x0) / 1.4) + 1);
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.2 + ((x1 - x0 - 0.4) * i) / (n - 1);
      B.box("trim", x, y - 0.38, depth * 0.42, 0.16, 0.36, depth * 0.8, trimC, SKIP.nz);
      B.box("trim", x, y - 0.66, depth * 0.2, 0.14, 0.3, depth * 0.36, trimC, SKIP.nz);
    }
  }
  if (kind === "balustrade") {
    B.boxMM("trim", x0, y, depth - 0.3, x1, y + 0.14, depth - 0.02, trimC, 0);
    B.boxMM("trim", x0, y + 0.86, depth - 0.3, x1, y + 1.0, depth - 0.02, trimC, 0);
    for (const x of [x0, x1]) B.boxMM("trim", x - 0.0 + (x === x0 ? 0 : -0.26), y, 0, x + (x === x0 ? 0.26 : 0), y + 1.0, depth - 0.02, trimC, 0);
    if (lod < 1) for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.22) { B.box("trim", x, y + 0.34, depth - 0.16, 0.1, 0.4, 0.1, trimC, 0); B.box("trim", x, y + 0.66, depth - 0.16, 0.07, 0.36, 0.07, trimC, 0); }
    else B.boxMM("trim", x0, y + 0.14, depth - 0.2, x1, y + 0.86, depth - 0.14, shade(trimC, 0.85), 0);
  } else {
    railing(B, x0, x1, y, depth, 0.98, lod, ironC);
    for (const x of [x0, x1]) railingZ(B, x, 0.05, depth, y, 0.98, lod, ironC);
  }
}
function railing(B, x0, x1, y, z, h, lod, c) {
  B.boxMM("iron", x0, y + h - 0.05, z - 0.03, x1, y + h, z + 0.03, c, 0);
  B.boxMM("iron", x0, y + 0.04, z - 0.015, x1, y + 0.09, z + 0.015, c, 0);
  const L = x1 - x0;
  B.bucket("uv:rail", true);
  B.quad("uv:rail", [x0, y + 0.07, z], [x1, y + 0.07, z], [x1, y + h - 0.03, z], [x0, y + h - 0.03, z], c, [[0, 0], [L / 0.62, 0], [L / 0.62, 1], [0, 1]]);
}
function railingZ(B, x, z0, z1, y, h, lod, c) {
  B.boxMM("iron", x - 0.03, y + h - 0.05, z0, x + 0.03, y + h, z1, c, 0);
  const L = Math.abs(z1 - z0);
  B.bucket("uv:rail", true);
  B.quad("uv:rail", [x, y + 0.07, z0], [x, y + 0.07, z1], [x, y + h - 0.03, z1], [x, y + h - 0.03, z0], c, [[0, 0], [L / 0.62, 0], [L / 0.62, 1], [0, 1]]);
}

// ------------------------------------------------------------------ cornices, parapets, pediments
function cornice(B, st, w, y, trimC, wallC, lod, r) {
  const kind = st.cornice;
  if (kind === "none" || kind === "eaves") return y;
  const x0 = -w / 2 - 0.02, x1 = w / 2 + 0.02;
  if (kind === "heavy" || kind === "paris") {
    const p = kind === "paris" ? 0.55 : 0.78;
    // frieze band, bed moulding, (modillions), corona, cyma
    B.boxMM(st.trimRole, x0, y - 0.5, 0, x1, y, 0.04, shade(trimC, 0.97), SKIP.nz);
    B.prismX(st.trimRole, [[y, 0], [y, 0.12], [y + 0.12, 0.12], [y + 0.12, 0.22], [y + 0.3, 0.22], [y + 0.32, p * 0.85], [y + 0.5, p * 0.85], [y + 0.56, p], [y + 0.66, p], [y + 0.66, 0]], x0, x1, trimC, 3, true);
    if (st.modillions && lod < 1) for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.62) B.box(st.trimRole, x, y + 0.24, 0.22 + (p * 0.85 - 0.22) / 2, 0.14, 0.14, p * 0.85 - 0.22, trimC, SKIP.nz);
    else if (lod < 1) for (let x = x0 + 0.12; x < x1 - 0.06; x += 0.2) B.box(st.trimRole, x, y + 0.2, 0.26, 0.1, 0.12, 0.08, trimC, SKIP.nz);
    return y + 0.66;
  }
  // light cornice
  B.prismX(st.trimRole, [[y, 0], [y, 0.08], [y + 0.14, 0.12], [y + 0.18, 0.34], [y + 0.3, 0.36], [y + 0.3, 0]], x0, x1, trimC, 3, true);
  return y + 0.3;
}
function parapet(B, st, w, y, wallC, trimC, lod, r) {
  const x0 = -w / 2, x1 = w / 2;
  if (st.parapet === "balustrade") {
    B.boxMM(st.trimRole, x0, y, -0.4, x1, y + 0.2, 0.02, trimC, 0);
    B.boxMM(st.trimRole, x0, y + 0.95, -0.42, x1, y + 1.1, 0.04, trimC, 0);
    if (lod < 1) for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.24) { B.box(st.trimRole, x, y + 0.44, -0.2, 0.12, 0.44, 0.12, trimC, 0); B.box(st.trimRole, x, y + 0.8, -0.2, 0.08, 0.3, 0.08, trimC, 0); }
    else B.boxMM(st.trimRole, x0, y + 0.2, -0.3, x1, y + 0.95, -0.1, shade(trimC, 0.8), 0);
    for (let x = x0 + 0.3; x < x1; x += Math.max(3, (x1 - x0) / 5)) B.box(st.trimRole, x, y + 0.55, -0.2, 0.42, 1.1, 0.42, trimC, 0);
    return y + 1.1;
  }
  if (st.parapet === "crenel") {
    B.boxMM(st.wallRole, x0, y, -0.35, x1, y + 0.7, 0, wallC, 0);
    for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.8) B.box(st.wallRole, x, y + 0.95, -0.17, 0.4, 0.5, 0.34, wallC, 0);
    return y + 1.2;
  }
  if (st.parapet === "mud") {
    B.boxMM(st.wallRole, x0, y, -0.3, x1, y + 0.8 + r() * 0.3, 0, wallC, 0);
    return y + 0.9;
  }
  const role = st.wallRole === "brick" ? "brick" : st.wallRole;
  B.boxMM(role, x0, y, -0.35, x1, y + 0.9, 0, wallC, 0);
  B.boxMM(st.trimRole, x0 - 0.02, y + 0.9, -0.4, x1 + 0.02, y + 1.02, 0.05, trimC, 0);
  return y + 1.02;
}
function pediment(B, st, x0, x1, y, trimC, wallC) {
  const pw = x1 - x0, cx = (x0 + x1) / 2, ap = pw * 0.2;
  const L = Math.hypot(pw / 2, ap), a = Math.atan2(ap, pw / 2);
  B.tri(st.wallRole === "brick" ? "trim" : st.wallRole, [x0 + 0.3, y, 0.02], [x1 - 0.3, y, 0.02], [cx, y + ap - 0.2, 0.02], shade(wallC, 1.02));
  B.boxRotZ(st.trimRole, cx - pw / 4, y + ap / 2 + 0.05, 0.25, L + 0.4, 0.3, 0.6, a, trimC, SKIP.nz);
  B.boxRotZ(st.trimRole, cx + pw / 4, y + ap / 2 + 0.05, 0.25, L + 0.4, 0.3, 0.6, -a, trimC, SKIP.nz);
  // back of the pediment (so it reads from the side)
  B.quadFacing(st.trimRole, [x0 + 0.3, y, -0.3], [x1 - 0.3, y, -0.3], [cx, y + ap - 0.2, -0.3], [cx, y + ap - 0.2, -0.3], [0, 0, -1], trimC);
  // acroteria
  for (const [x, yy] of [[cx, y + ap + 0.1], [x0 + 0.2, y + 0.1], [x1 - 0.2, y + 0.1]]) B.box(st.trimRole, x, yy + 0.35, 0.1, 0.5, 0.7, 0.5, trimC, 0);
}

// ------------------------------------------------------------------ roofs
function roof(B, st, type, w, d, y, k, info) {
  const { roofC, wallC, fireC, trimC, frameC, night, r, lod } = k;
  const role = st.roofRole;
  const pitch = (st.pitchDeg ?? 38) * DEG;
  if (type === "none") return y;
  if (type === "flat") {
    B.boxMM(role, -w / 2, y - 0.3, -d, w / 2, y - 0.05, -0.3, roofC, SKIP.ny);
    chimneys(B, st, w, d, y - 0.05, () => y - 0.05, k);
    if (st.domes && r() < st.domes) roofDomes(B, st, w, d, y, k);
    return y + 1.2;
  }
  if (type === "pitched" || type === "gable") {
    const ov = type === "gable" ? 0.45 : 0.12;
    const yE = y - (type === "gable" ? 0.1 : 0);
    const run = d / 2 + ov, yR = yE + run * Math.tan(pitch);
    const zR = -d / 2;
    const xa = -w / 2 - (type === "gable" ? 0.35 : 0), xb = w / 2 + (type === "gable" ? 0.35 : 0);
    B.quad(role, [xa, yE, ov], [xb, yE, ov], [xb, yR, zR], [xa, yR, zR], roofC);
    B.quad(role, [xb, yE, -d - ov], [xa, yE, -d - ov], [xa, yR, zR], [xb, yR, zR], shade(roofC, 0.9));
    // eaves fascia and ridge
    B.boxMM("wood", xa, yE - 0.18, ov - 0.06, xb, yE + 0.02, ov + 0.02, shade(roofC, 0.6), 0);
    B.beam(role, [xa, yR + 0.05, zR], [xb, yR + 0.05, zR], 0.18, shade(roofC, 0.8));
    // gable ends
    const gc = type === "gable" ? wallC : fireC;
    B.triFacing(type === "gable" ? st.wallRole : "plaster", [-w / 2, yE, 0], [-w / 2, yE, -d], [-w / 2, yR - 0.05, zR], [-1, 0, 0], gc);
    B.triFacing(type === "gable" ? st.wallRole : "plaster", [w / 2, yE, 0], [w / 2, yE, -d], [w / 2, yR - 0.05, zR], [1, 0, 0], gc);
    if (type === "gable") for (const s of [-1, 1]) B.beam("wood", [s * (w / 2 + 0.33), yE - 0.1, ov], [s * (w / 2 + 0.33), yR + 0.05, zR], 0.08, shade(roofC, 0.55));
    const yAt = (z) => yE + (ov - z) * Math.tan(pitch);
    if (st.dormers && lod < 2) dormers(B, st, k, (z) => yAt(z), pitch, yE, "pitched");
    chimneys(B, st, w, d, yE, (z) => (z > zR ? yAt(z) : yE + (z + d + ov) * Math.tan(pitch)), k, yR);
    return yR + 0.3;
  }
  if (type === "mansard") {
    const hm = 3.3, br = 1.05, yB = y + hm, yR = yB + 1.3, z0 = -0.05;
    // lower steep slopes (slate) front/back, upper shallow (zinc)
    B.quad(role, [-w / 2, y, z0], [w / 2, y, z0], [w / 2, yB, -br], [-w / 2, yB, -br], roofC);
    B.quad(role, [w / 2, y, -d + 0.3], [-w / 2, y, -d + 0.3], [-w / 2, yB, -d + 0.3 + br], [w / 2, yB, -d + 0.3 + br], roofC);
    B.quad("zinc", [-w / 2, yB, -br], [w / 2, yB, -br], [w / 2, yR, -d / 2], [-w / 2, yR, -d / 2], shade(0x7a8288, 1));
    B.quad("zinc", [w / 2, yB, -d + 0.3 + br], [-w / 2, yB, -d + 0.3 + br], [-w / 2, yR, -d / 2], [w / 2, yR, -d / 2], shade(0x7a8288, 0.9));
    B.boxMM("zinc", -w / 2, yB - 0.08, -br - 0.06, w / 2, yB + 0.06, -br + 0.1, shade(0x8a9298, 1), 0);
    for (const s of [-1, 1]) {
      const x = s * w / 2;
      B.quadFacing("plaster", [x, y, z0], [x, y, -d + 0.3], [x, yB, -d + 0.3 + br], [x, yB, -br], [s, 0, 0], fireC);
      B.triFacing("plaster", [x, yB, -br], [x, yB, -d + 0.3 + br], [x, yR, -d / 2], [s, 0, 0], fireC);
    }
    if (lod < 2) dormers(B, st, k, null, 0, y, "mansard");
    // party-wall chimney stacks crowded with pots
    if (lod < 2) for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.35), z0s = -d * (0.22 + r() * 0.1), z1s = z0s - 1.6 - r() * 1.4, ytop = yR + 1.0 + r() * 1.2;
      B.boxMM("plaster", x - 0.35, y, z1s, x + 0.35, ytop, z0s, shade(st.chimneyCol, 0.95 + r() * 0.1), SKIP.ny);
      B.boxMM("trim", x - 0.42, ytop, z1s - 0.07, x + 0.42, ytop + 0.12, z0s + 0.07, shade(st.chimneyCol, 1.05), 0);
      if (lod < 1) for (let z = z0s - 0.2; z > z1s + 0.1; z -= 0.3) B.cyl("tile", x + (r() - 0.5) * 0.2, ytop + 0.4, z, 0.1, 0.085, 0.56, 6, shade(0x9a5a3a, 0.8 + r() * 0.3));
    }
    return yR + 1.5;
  }
  if (type === "hip" || type === "ottoman") {
    const ov = type === "ottoman" ? 1.05 : 0.2;
    const yE = y - (type === "ottoman" ? 0.15 : 0);
    const X0 = -w / 2 - ov, X1 = w / 2 + ov, Z0 = -d - ov, Z1 = ov;
    const W = X1 - X0, D = Z1 - Z0;
    const run = Math.min(W, D) / 2, h = run * Math.tan(pitch), yR = yE + h;
    const cz = (Z0 + Z1) / 2;
    if (W >= D) {
      const ra = X0 + run, rb = X1 - run;
      B.quad(role, [X0, yE, Z1], [X1, yE, Z1], [rb, yR, cz], [ra, yR, cz], roofC);
      B.quad(role, [X1, yE, Z0], [X0, yE, Z0], [ra, yR, cz], [rb, yR, cz], shade(roofC, 0.88));
      B.tri(role, [X0, yE, Z0], [X0, yE, Z1], [ra, yR, cz], shade(roofC, 0.94));
      B.tri(role, [X1, yE, Z1], [X1, yE, Z0], [rb, yR, cz], shade(roofC, 0.94));
      B.beam(role, [ra, yR + 0.04, cz], [rb, yR + 0.04, cz], 0.14, shade(roofC, 0.75));
    } else {
      const ra = Z0 + run, rb = Z1 - run, cx = 0;
      B.quad(role, [X0, yE, Z1], [X1, yE, Z1], [cx, yR, rb], [cx, yR, rb], roofC);
      B.quad(role, [X1, yE, Z0], [X0, yE, Z0], [cx, yR, ra], [cx, yR, ra], shade(roofC, 0.88));
      B.quad(role, [X0, yE, Z0], [X0, yE, Z1], [cx, yR, rb], [cx, yR, ra], shade(roofC, 0.94));
      B.quad(role, [X1, yE, Z1], [X1, yE, Z0], [cx, yR, ra], [cx, yR, rb], shade(roofC, 0.94));
    }
    // soffit and rafter ends under deep eaves
    B.face("wood", 0, yE - 0.02, ov / 2, W / 2, 0, 0, 0, 0, ov / 2, shade(0x3a2a1e, 1));
    B.boxMM("wood", X0, yE - 0.2, Z1 - 0.06, X1, yE + 0.02, Z1, shade(roofC, 0.55), 0);
    if (type === "ottoman" && lod < 1) for (let x = X0 + 0.25; x < X1 - 0.1; x += 0.5) B.box("wood", x, yE - 0.1, ov / 2, 0.07, 0.11, ov, shade(0x2e2218, 1), SKIP.nz);
    if (type === "ottoman") for (const s of [-1, 1]) B.face("wood", s * (w / 2 + ov / 2), yE - 0.02, -d / 2, ov / 2, 0, 0, 0, 0, d / 2 + ov, shade(0x3a2a1e, 1));
    if (st.dormers && lod < 2 && type === "hip") dormers(B, st, k, (z) => yE + (ov - z) * Math.tan(pitch), pitch, yE, "pitched");
    chimneys(B, st, w, d, yE, (z) => yE + Math.min(Z1 - z, z - Z0) * Math.tan(pitch), k, yR);
    return yR + 0.3;
  }
  return y;
}
function dormers(B, st, k, yAt, pitch, yE, kind) {
  const { r, cols, bcx, frameC, trimC, roofC, night, lod } = k;
  const every = kind === "mansard" ? 1 : (r() < 0.5 ? 1 : 2);
  const prob = kind === "mansard" ? 1 : st.dormers;
  if (r() > prob) return;
  for (let c = 0; c < cols; c += every) {
    const cx = bcx(c);
    if (kind === "mansard") {
      const zf = -0.28, y0 = yE + 0.25, y1 = yE + 2.35, dw = 1.25;
      B.boxMM("ashlar", cx - dw / 2, y0, -1.3, cx + dw / 2, y1, zf, trimC, SKIP.ny);
      const lit = night && r() < 0.3;
      winQuad(B, cx, y0 + 0.3, zf + 0.012, 0.74, 1.3, 0, { type: "french", variant: winVariant(st, r, lit), lit, frameC });
      // pediment or segmental head
      if (c % 2 === 0) { B.boxRotZ("trim", cx - 0.36, y1 + 0.2, zf + 0.05, 0.85, 0.12, 0.2, 0.46, trimC, 0); B.boxRotZ("trim", cx + 0.36, y1 + 0.2, zf + 0.05, 0.85, 0.12, 0.2, -0.46, trimC, 0); B.tri("ashlar", [cx - 0.62, y1, zf], [cx + 0.62, y1, zf], [cx, y1 + 0.52, zf], trimC); }
      else { B.box("trim", cx, y1 + 0.08, zf + 0.05, dw + 0.15, 0.16, 0.2, trimC, 0); }
      B.boxMM("zinc", cx - dw / 2 - 0.05, y1 - 0.05, -1.5, cx + dw / 2 + 0.05, y1 + 0.1, zf, shade(0x7a8288, 1), 0);
      continue;
    }
    // pitched-roof dormer: a small gabled box on the slope
    const zf = -0.9, yb = yAt(zf), dw = 1.2, dh = 1.5;
    B.boxMM("plaster", cx - dw / 2, yb - 0.2, zf - 2.2, cx + dw / 2, yb + dh, zf, trimC, SKIP.ny);
    const lit = night && r() < 0.25;
    winQuad(B, cx, yb + 0.3, zf + 0.012, 0.66, 1.0, 0, { type: "cross", variant: winVariant(st, r, lit), lit, frameC });
    const ap = 0.55;
    B.quad(st.roofRole, [cx - dw / 2 - 0.15, yb + dh, zf + 0.15], [cx, yb + dh + ap, zf + 0.15], [cx, yb + dh + ap, zf - 2.2], [cx - dw / 2 - 0.15, yb + dh, zf - 2.2], roofC);
    B.quad(st.roofRole, [cx, yb + dh + ap, zf + 0.15], [cx + dw / 2 + 0.15, yb + dh, zf + 0.15], [cx + dw / 2 + 0.15, yb + dh, zf - 2.2], [cx, yb + dh + ap, zf - 2.2], shade(roofC, 0.9));
    B.tri("plaster", [cx - dw / 2, yb + dh, zf], [cx + dw / 2, yb + dh, zf], [cx, yb + dh + ap - 0.05, zf], trimC);
  }
}
function chimneys(B, st, w, d, yBase, yAt, k, yR) {
  const { r, lod } = k;
  const n = r.int(st.chimneys[0], st.chimneys[1]);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.8 + r() * (w - 1.6), z = -d * (0.3 + r() * 0.4);
    const yb = yAt(z) - 0.3, ytop = Math.max(yR ?? yb, yb) + 1.0 + r() * 0.8;
    const brick = st.wallRole === "brick" || r() < 0.4;
    const cw = 0.55 + r() * 0.5, cd = 0.5 + r() * 0.3;
    B.boxMM(brick ? "brick" : "plaster", x - cw / 2, yb, z - cd / 2, x + cw / 2, ytop, z + cd / 2, shade(brick ? 0x6a4a3a : st.chimneyCol, 0.85 + r() * 0.25), SKIP.ny);
    B.boxMM("trim", x - cw / 2 - 0.06, ytop, z - cd / 2 - 0.06, x + cw / 2 + 0.06, ytop + 0.12, z + cd / 2 + 0.06, shade(0x7a7068, 1), 0);
    if (st.pots && lod < 1) { const np = Math.max(1, Math.round(cw / 0.28)); for (let p = 0; p < np; p++) B.cyl("tile", x - cw / 2 + (p + 0.5) * (cw / np), ytop + 0.38, z, 0.1, 0.085, 0.52, 6, shade(0x9a5a3a, 0.8 + r() * 0.3)); }
  }
}
function roofDomes(B, st, w, d, y, k) {
  const { r } = k;
  const n = r() < 0.5 ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * (w - 4), z = -d * (0.3 + r() * 0.4), rad = 1.4 + r() * 1.2;
    B.cyl(st.wallRole, x, y + 0.25, z, rad, rad, 0.5, 14, shade(0xcdb994, 1));
    B.lathe(st.wallRole, domeProfile(rad, rad * 0.75, 6), 14, x, y + 0.5, z, shade(0xd0bc98, 1));
  }
}

// ------------------------------------------------------------------ oriels, cumbas, mashrabiyas, turrets
function oriel(B, st, cx, bayW, fl, k, info) {
  const { wallC, trimC, frameC, night, r } = k;
  const y0 = fl[1].y0 + 0.2, y1 = fl[3].y0 + fl[3].h - 0.2, ow = Math.min(bayW + 0.8, 3.2), p = 0.95;
  B.boxMM(st.wallRole, cx - ow / 2, y0, 0, cx + ow / 2, y1, p, wallC, SKIP.nz);
  // corbel under it
  B.boxMM(st.trimRole, cx - ow / 2 + 0.2, y0 - 0.5, 0, cx + ow / 2 - 0.2, y0, p - 0.25, trimC, SKIP.nz);
  B.boxMM(st.trimRole, cx - ow / 2 + 0.6, y0 - 1.0, 0, cx + ow / 2 - 0.6, y0 - 0.5, p - 0.55, trimC, SKIP.nz);
  for (let f = 1; f <= 3; f++) {
    const F = fl[f], wy0 = F.y0 + 0.95, wy1 = Math.min(F.y0 + F.h - 0.55, wy0 + 2.0);
    const lit = night && r() < 0.35;
    for (const u of [-0.5, 0.5]) winQuad(B, cx + u * (ow - 0.7) / 2 * 1.0, wy0, p + 0.012, (ow - 0.7) / 2 - 0.04, wy1 - wy0, 0, { type: st.glazing, variant: winVariant(st, r, lit), lit, frameC });
    for (const u of [-0.5, 0, 0.5]) B.box("trim", cx + u * (ow - 0.7), (wy0 + wy1) / 2, p + 0.03, 0.1, wy1 - wy0, 0.06, frameC, SKIP.nz);
    B.box("trim", cx, wy0 - 0.06, p + 0.06, ow, 0.12, 0.14, trimC, SKIP.nz);
    B.box("trim", cx, F.y0 + F.h - 0.1, p + 0.04, ow + 0.1, 0.2, 0.1, trimC, SKIP.nz);
  }
  // little balcony / cap on top
  railing(B, cx - ow / 2, cx + ow / 2, y1, p - 0.05, 0.9, 0, col(0x1a1c1e));
}
function cumbaUnit(B, st, cb, bx0, bayW, cols, fl, k, info) {
  const { wallC, trimC, frameC, night, r, lod } = k;
  const x0 = bx0(cb.c0) - 0.25, x1 = bx0(cb.c1) + bayW + 0.25, p = cb.p;
  const y0 = fl[1].y0 - 0.1, y1 = fl[fl.length - 1].y0 + fl[fl.length - 1].h;
  B.boxMM(st.wallRole, x0, y0, 0, x1, y1, p, wallC, SKIP.nz);
  B.boxMM("wood", x0 - 0.05, y0 - 0.14, 0, x1 + 0.05, y0 + 0.04, p + 0.06, shade(trimC, 1), SKIP.nz);
  // diagonal brackets
  const nb = Math.max(2, Math.round((x1 - x0) / 1.3) + 1);
  for (let i = 0; i < nb; i++) { const x = x0 + 0.15 + ((x1 - x0 - 0.3) * i) / (nb - 1); B.beam("wood", [x, y0 - 1.1, 0.02], [x, y0 - 0.1, p - 0.08], 0.12, shade(trimC, 1.1)); }
  // a dense row of windows on each upper storey of the cumba
  for (let f = 1; f < fl.length; f++) {
    const F = fl[f], wy0 = F.y0 + 0.75, wy1 = Math.min(F.y0 + F.h - 0.4, wy0 + 1.6);
    const n = Math.max(2, Math.round((x1 - x0) / 1.05));
    const ww = (x1 - x0 - 0.3) / n;
    for (let i = 0; i < n; i++) {
      const cx = x0 + 0.15 + ww * (i + 0.5);
      const lit = night && r() < 0.3;
      const kafes = k.kafes && r() < k.kafes;
      winQuad(B, cx, wy0, p + 0.01, ww - 0.14, wy1 - wy0, 0, { type: kafes ? "lattice" : "cross", variant: kafes ? 0 : winVariant(st, r, lit), lit: lit && !kafes, frameC: kafes ? shade(0x5a4632, 1) : frameC, litC: 0xffb466 });
      if (lit) info.glows.push([cx, (wy0 + wy1) / 2, p]);
      B.box("wood", cx - ww / 2 + 0.04, (wy0 + wy1) / 2, p + 0.03, 0.1, wy1 - wy0 + 0.1, 0.07, frameC, SKIP.nz);
    }
    B.box("wood", x1 - 0.04, (wy0 + wy1) / 2, p + 0.03, 0.08, wy1 - wy0 + 0.1, 0.06, frameC, SKIP.nz);
    B.boxMM("wood", x0, wy0 - 0.1, p, x1, wy0, p + 0.08, shade(trimC, 1), SKIP.nz);
  }
  // cumba sides get a window too
  for (const s of [-1, 1]) { const x = s < 0 ? x0 : x1; const F = fl[1]; const wy0 = F.y0 + 0.75; B.face("glass", x + s * 0.01, wy0 + 0.75, p / 2, 0, 0, -s * p * 0.3, 0, 0.7, 0, shade(GLASS, 1)); }
}
function mashrabiya(B, st, o2, fl, k, info) {
  const { r, night, tall } = k;
  const cx = (o2.x0 + o2.x1) / 2, w = Math.max(1.5, (o2.x1 - o2.x0) + 0.9), p = 0.65;
  const y0 = o2.y0 - 0.5, y1 = tall ? o2.y1 + 3.6 : o2.y1 + 0.4;
  const wc = shade(r() < 0.5 ? 0x5a4432 : 0x4a4032, 0.9 + r() * 0.2);
  B.boxMM("wood", cx - w / 2, y0, 0, cx + w / 2, y0 + 0.5, p, wc, SKIP.nz);
  B.boxMM("wood", cx - w / 2 - 0.1, y1, -0.1, cx + w / 2 + 0.1, y1 + 0.25, p + 0.15, wc, 0);
  const lit = night && r() < 0.4;
  winQuad(B, cx, y0 + 0.5, p - 0.02, w - 0.16, y1 - y0 - 0.5, 0, { type: "lattice", variant: 0, lit, frameC: shade(wc, 1.6), litC: 0xd08a40 });
  for (const s of [-1, 1]) B.boxMM("wood", s < 0 ? cx - w / 2 : cx + w / 2 - 0.08, y0, 0, s < 0 ? cx - w / 2 + 0.08 : cx + w / 2, y1, p, wc, 0);
  // side lattices
  for (const s of [-1, 1]) B.face("glass", cx + s * (w / 2 + 0.005), (y0 + 0.5 + y1) / 2, p / 2, 0, 0, -s * (p / 2 - 0.06), 0, (y1 - y0 - 0.6) / 2, 0, shade(0x2a2018, 1));
  // brackets
  for (const s of [-1, 1]) B.beam("wood", [cx + s * (w / 2 - 0.2), y0 - 0.7, 0.02], [cx + s * (w / 2 - 0.2), y0, p - 0.1], 0.1, wc);
}
function turret(B, st, x, fl, Hw, top, k, info) {
  const { wallC, trimC, roofC, frameC, night, r } = k;
  const whitehall = st.corner === "whitehall";
  if (!whitehall && fl.length < 2) return;   // a one-storey building gets no corner turret
  const rad = whitehall ? 2.6 : 2.1, zc = whitehall ? -0.3 : 0.4, y0 = whitehall ? Hw : fl[1].y0;
  const segs = 8;
  B.cyl(st.wallRole, x, (y0 + Hw + 1.2) / 2, zc, rad, rad, Hw + 1.2 - y0, segs, wallC);
  // windows on the turret faces
  for (let f = 1; f < fl.length; f++) {
    if (fl[f].y0 < y0) continue;
    for (let i = 0; i < segs; i++) {
      const a = (i + 0.5) * (Math.PI * 2 / segs);
      if (Math.cos(a) < -0.2) continue;
      const ny = fl[f].y0 + 1.0, hh = Math.min(1.9, fl[f].h - 1.4);
      const px = x + Math.sin(a) * rad * 0.93, pz = zc + Math.cos(a) * rad * 0.93;
      const lit = night && r() < 0.3;
      B.save(); B.translate(px, ny + hh / 2, pz); B.rotateY(a);
      winQuad(B, 0, -hh / 2, 0.02, 0.72, hh, 0, { type: st.glazing, variant: winVariant(st, r, lit), lit, frameC });
      B.box("trim", 0, -hh / 2 - 0.05, 0.08, 0.95, 0.1, 0.16, trimC, SKIP.nz);
      B.restore();
    }
  }
  // cornice ring and dome
  const yt = Math.max(Hw + 1.2, y0 + 3);
  B.cyl(st.trimRole, x, yt + 0.15, zc, rad + 0.3, rad + 0.3, 0.3, segs, trimC);
  if (whitehall) {
    B.cyl(st.wallRole, x, yt + 1.6, zc, rad * 0.75, rad * 0.75, 2.6, 16, wallC);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; B.box(st.trimRole, x + Math.sin(a) * rad * 0.8, yt + 1.6, zc + Math.cos(a) * rad * 0.8, 0.3, 2.6, 0.3, trimC, 0); }
    B.lathe("lead", domeProfile(rad * 0.82, rad * 1.0, 8), 16, x, yt + 2.9, zc, shade(0x5a6468, 1));
    B.lathe("lead", [[0.3, 0], [0.35, 0.5], [0.15, 1.1], [0.02, 1.9]], 8, x, yt + 2.9 + rad, zc, shade(0x5a6468, 1));
    return;
  }
  const crown = r() < 0.5 ? "onion" : "helm";
  if (crown === "onion") {
    B.lathe("zinc", onionProfile(rad * 1.02, rad * 2.1), 16, x, yt + 0.3, zc, shade(0x5e7a6a, 1));
    B.lathe("gilt", [[0.08, 0], [0.12, 0.25], [0.05, 0.6], [0.01, 1.2]], 8, x, yt + 0.3 + rad * 2.1, zc, col(0xa08040));
  } else {
    B.lathe("zinc", [[rad + 0.05, 0], [rad * 0.95, 0.5], [rad * 0.6, 1.6], [rad * 0.2, 3.2], [0.01, 4.6]], segs, x, yt + 0.3, zc, shade(0x4e5a5c, 1));
    B.lathe("gilt", [[0.06, 0], [0.1, 0.2], [0.02, 0.8]], 8, x, yt + 4.8, zc, col(0xa08040));
  }
}

// ------------------------------------------------------------------ ruins
function ruinTop(B, r, w, d, cols, bx0, bayW, margin, cut, Hw, wallC, rv) {
  // rubble heaps along the foot of the facade, scorched floor slabs, hanging beams
  const rub = shade(wallC, 0.7);
  for (let i = 0; i < Math.floor(w * 1.6); i++) {
    const x = -w / 2 + r() * w, s = 0.25 + r() * 0.6;
    B.boxRotY("rubble", x, s * 0.35, 0.3 + r() * 1.6, s * (1 + r()), s * 0.7, s * (0.8 + r()), r() * 3, shade(wallC, 0.55 + r() * 0.4), 0);
  }
  for (let c = 0; c < cols; c++) {
    const yc = cut[c + 1];
    if (yc < Hw - 0.5 && r() < 0.6) B.beam("wood", [bx0(c) + r() * bayW, yc - 0.3, -rv - 0.2], [bx0(c) + r() * bayW, yc - 1.5 - r() * 2, 0.4 + r() * 0.6], 0.12, col(0x1e1812));
  }
  void rub; void margin;
}

// ------------------------------------------------------------------ gas street lamps
// lampPost({ lit, power, range, style: vienna|paris|london|ottoman|plain|wall|double, light:false }) → Group
export function lampPost(o = {}) {
  const g = new THREE.Group();
  const B = new Batch();
  const info = addLamp(B, 0, 0, 0, o);
  g.add(B.build());
  if (o.lit && o.light !== false) {
    const l = new THREE.PointLight(0xffb060, o.power ?? 5, o.range ?? 16, 1.7);
    l.position.set(...info.lamp);
    g.add(l);
  }
  g.userData.lamp = info.lamp;
  return g;
}
// Emits a lamp post into a batch at (x, y, z); returns { lamp: [x,y,z] of the flame }
export function addLamp(B, x, y, z, o = {}) {
  const style = o.style || "vienna";
  const iron = col(o.color ?? 0x1c1f22);
  const lit = !!o.lit;
  const glassKey = lit ? "glow:5" : "glass";
  const glassC = lit ? 0xffd08a : 0x2a3036;
  B.save(); B.translate(x, y, z); if (o.rot) B.rotateY(o.rot);
  let lampY = 3.7;
  if (style === "hang") {
    // lantern hanging from a rod (station sheds, canopies, arcades)
    B.cyl("iron", 0, 0.95, 0, 0.02, 0.02, 0.5, 4, iron);
    lantern(B, 0, 0, 0, iron, glassKey, glassC, 0.9);
    B.restore();
    return { lamp: [x, y + 0.35, z] };
  }
  if (style === "wall") {
    // wall bracket lamp: arm out from the wall (+z), lantern hanging
    B.beam("iron", [0, 3.4, -0.05], [0, 3.4, 0.75], 0.05, iron);
    B.beam("iron", [0, 2.9, -0.05], [0, 3.38, 0.6], 0.035, iron);
    lantern(B, 0, 3.0, 0.75, iron, glassKey, glassC, 0.8);
    lampY = 3.1; B.restore();
    return { lamp: [x, y + lampY, z + 0.75] };
  }
  if (style === "paris") {
    // cast-iron candelabrum with a fluted shaft and one or two lanterns
    B.lathe("iron", [[0.2, 0], [0.19, 0.25], [0.13, 0.35], [0.14, 0.7], [0.09, 0.8], [0.075, 2.6], [0.1, 2.75], [0.06, 2.85], [0.05, 3.4]], 10, 0, 0, 0, iron);
    for (const s of o.double ? [-1, 1] : [1]) {
      B.beam("iron", [0, 3.3, 0], [s * 0.55, 3.55, 0], 0.04, iron);
      lantern(B, s * 0.55, 3.45, 0, iron, glassKey, glassC, 1.0);
    }
    if (!o.double) lantern(B, 0, 3.45, 0, iron, glassKey, glassC, 1.0);
    lampY = 3.75;
  } else if (style === "london") {
    B.lathe("iron", [[0.16, 0], [0.15, 0.4], [0.1, 0.5], [0.08, 0.6], [0.06, 2.9], [0.08, 3.0], [0.05, 3.1]], 8, 0, 0, 0, iron);
    B.beam("iron", [-0.36, 2.85, 0], [0.36, 2.85, 0], 0.035, iron); // ladder bar
    lantern(B, 0, 3.1, 0, iron, glassKey, glassC, 1.0, true);
    lampY = 3.45;
  } else if (style === "ottoman" || style === "plain") {
    B.cyl("iron", 0, 1.6, 0, 0.07, 0.05, 3.2, 6, iron);
    lantern(B, 0, 3.2, 0, iron, glassKey, glassC, 0.85);
    lampY = 3.5;
  } else {
    // Vienna / Berlin / Petrograd: tall ornate post, lantern on top, cross-bar
    B.lathe("iron", [[0.22, 0], [0.2, 0.3], [0.12, 0.42], [0.13, 0.9], [0.08, 1.0], [0.065, 3.1], [0.09, 3.2], [0.05, 3.35]], 10, 0, 0, 0, iron);
    B.beam("iron", [-0.3, 2.95, 0], [0.3, 2.95, 0], 0.03, iron);
    lantern(B, 0, 3.35, 0, iron, glassKey, glassC, 1.1);
    lampY = 3.72;
  }
  B.restore();
  return { lamp: [x, y + lampY, z] };
}
function lantern(B, x, y, z, iron, glassKey, glassC, s = 1, square = false) {
  // four-sided tapered lantern: glass panes, iron frame, hood and finial
  const h = 0.62 * s, rb = 0.14 * s, rt = 0.24 * s;
  B.cyl("iron", x, y + 0.02, z, rb * 0.8, rb, 0.08, 4, iron);
  B.save(); B.translate(x, y + 0.06 + h / 2, z); B.rotateY(Math.PI / 4);
  B.geom(glassKey, cylGeo(rb, rt, h, 4, true), glassC);
  B.restore();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    B.beam("iron", [x + Math.cos(a) * rb * 1.41, y + 0.06, z + Math.sin(a) * rb * 1.41], [x + Math.cos(a) * rt * 1.41, y + 0.06 + h, z + Math.sin(a) * rt * 1.41], 0.018 * s, iron);
  }
  B.cyl("iron", x, y + 0.06 + h + 0.05, z, rt * 1.25, rt * 1.2, 0.08, 4, iron);
  B.cyl("iron", x, y + 0.06 + h + 0.2, z, rt * 1.1, 0.04, 0.24 * s, 8, iron);
  B.cyl("iron", x, y + 0.06 + h + 0.4, z, 0.03, 0.01, 0.16 * s, 6, iron);
  void square;
}

// ------------------------------------------------------------------ skylines
export { skyline } from "./urban-skyline.js";
export { streetBlock } from "./urban-street.js";
export { signAtlas, wallAdAtlas, posterAtlas, SHOP_NAMES, LANG };
