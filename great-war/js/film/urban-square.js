// Public squares for crowd scenes. The focal building stands on the north side (z = -D/2) facing +z,
// so a camera placed south of the centre and looking north frames it over the crowd.
//
// SETS.square options (all optional):
//   preset    odeonsplatz | palace (Petrograd Palace Square) | salonica (waterfront) | fatih (mosque court)
//             | porte (Istanbul, before the Sublime Porte gate)
//             | jaffa (Jerusalem, outside the Jaffa Gate) | townhall (French provincial) | ballhausplatz
//             | church (village square) | mosque | generic
//   focal     alias for preset via the focal building: feldherrnhalle | winterpalace | whitetower | mosque
//             | gate | townhall | church | palace | column
//   style     facade style for the side rows (see architecture.js)     size  [W, D] or W (square)
//   time, weather, seed, night lamps (lampsLit), monument (true/false/"column"|"equestrian"|"obelisk"|"fountain")
//   trees     true/false   ground  setts | cobble | earth | flags     ruin 0..1 (shelled square)
//   sides     which sides get building rows, e.g. "NEW" (default by preset)   clutter 0 (no carts)
//   closed    shops shuttered   litChance  lit windows at night   lampStyle  vienna | paris | london | plain
//   clock     false: no Ottoman clock tower on the Jaffa Gate (it stood 1907-1922)   wet (0..1), fill, shadowCut
// Crowds are props: keep them to ~100 figures per shot (each crowd figure is ~13k triangles).
// anchors: centre, focal (in front of the focal building), steps, monument, balcony (salonica hotel)
import * as THREE from "../vendor/three.module.min.js";
import { SETS } from "./sets.js";
import { rng, lerp, DEG } from "./util.js";
import { lightRig, finish } from "./rig.js";
import { sea } from "./terrain.js";
import { Batch, SKIP, col, shade } from "./urban-kit.js";
import { STYLES, addBuilding, addLamp } from "./architecture.js";
import { addRow, STREET_DEFAULTS } from "./urban-street.js";
import { signAtlas, posterAtlas, wallAdAtlas, SHOP_NAMES, LANG } from "./urban-signs.js";
import { addTree, addTreeGuard, addFountain, addBench, addCart, addBarrel, addAdColumn, addKiosk, addRubble } from "./urban-dress.js";
import * as LM from "./urban-landmarks.js";
import { townAtmosphere, townFill, townFog, townSky, townGrade } from "./urban-night.js";

const PRESETS = {
  odeonsplatz: { style: "vienna", size: [66, 74], sides: "EW", ground: "setts", monument: "equestrian", lamps: "vienna" },
  palace: { style: "petrograd", size: [230, 150], sides: "EW", ground: "setts", monument: "column", lamps: "vienna" },
  salonica: { style: "salonica", size: [90, 44], sides: "NEW", ground: "flags", monument: false, lamps: "vienna", water: true, trees: false },
  fatih: { style: "ottoman", size: [110, 90], sides: "EW", ground: "earth", monument: "sadirvan", lamps: "plain", trees: true },
  jaffa: { style: "arab", size: [80, 60], sides: "S", ground: "flags", monument: false, lamps: "plain" },
  townhall: { style: "village", size: [60, 46], sides: "EWS", ground: "cobble", monument: "fountain", lamps: "wall", trees: true },
  ballhausplatz: { style: "vienna", size: [60, 50], sides: "EWS", ground: "setts", monument: false, lamps: "vienna" },
  church: { style: "village", size: [46, 40], sides: "EWS", ground: "cobble", monument: "fountain", lamps: "wall", trees: true },
  mosque: { style: "ottoman", size: [50, 44], sides: "EWS", ground: "earth", monument: false, lamps: "plain", trees: true },
  porte: { style: "ottoman", size: [54, 40], sides: "EWS", ground: "cobble", monument: false, lamps: "plain" },
  generic: { size: [90, 70], sides: "NEW", ground: "setts", monument: "column", lamps: "vienna" },
};
const FOCAL = { sublimeporte: "porte", porte: "porte", feldherrnhalle: "odeonsplatz", winterpalace: "palace", whitetower: "salonica", mosque: "fatih", gate: "jaffa", townhall: "townhall", church: "church", palace: "ballhausplatz", column: "generic" };
const BY_STYLE = { petrograd: "palace", istanbul: "fatih", ottoman: "fatih", jerusalem: "jaffa", arab: "jaffa", village: "townhall", munich: "odeonsplatz" };

SETS.square = (s, ctx) => {
  const group = new THREE.Group();
  const presetName = s.preset || FOCAL[s.focal] || (s.style && !s.focal && BY_STYLE[s.style]) || "generic";
  const P = { ...(PRESETS[presetName] || PRESETS.generic) };
  const style = s.style && PRESETS[presetName] !== PRESETS.generic ? (s.style === "istanbul" ? "ottoman" : s.style === "jerusalem" ? "arab" : s.style) : (P.style || s.style || "berlin");
  const night = s.time === "night";
  const size = Array.isArray(s.size) ? s.size : s.size ? [s.size, s.size] : P.size;
  const [W, D] = size;
  const r = rng((s.seed ?? 3) * 31 + 7);
  const B = new Batch();
  const lang = LANG[style] || "de";
  const atlas = signAtlas([...(SHOP_NAMES[style] || SHOP_NAMES.vienna)]);
  const pa = posterAtlas(lang), wa = wallAdAtlas(lang);
  const U = { lamps: [], glows: [], lights: [] };
  const curb = 0.15;
  const ruin = s.ruin ?? 0;
  const groundRole = s.ground || P.ground || "setts";
  const groundC = { setts: 0x6e6a62, cobble: 0x76705f, earth: 0x9a8a6e, flags: 0x8e8878 }[groundRole] ?? 0x6e6a62;
  // ground: the square itself and everything around it
  B.boxMM(groundRole, -W / 2 - 80, -0.3, -D / 2 - 80, W / 2 + 80, 0, D / 2 + 80, shade(groundC, 1), SKIP.ny);
  const sides = s.sides ?? P.sides;
  const anchors = { centre: [0, 1.6, 0], focal: [0, 1.6, -D / 2 + 8] };
  const rowOpts = { style, night, signs: atlas, posterCells: pa.cells, adAtlas: wa, litChance: s.litChance, ruin, closed: s.closed };
  const row = (side, len, extra = {}) => {
    B.save();
    if (side === "N") B.translate(0, curb, -D / 2);
    if (side === "S") { B.translate(0, curb, D / 2); B.rotateY(Math.PI); }
    if (side === "W") { B.translate(-W / 2, curb, 0); B.rotateY(Math.PI / 2); }
    if (side === "E") { B.translate(W / 2, curb, 0); B.rotateY(-Math.PI / 2); }
    // pavement along the row
    B.boxMM("flags", -len / 2 - 20, -0.3 - curb, 0, len / 2 + 20, 0, 3.2, shade(0x8e887c, 1), SKIP.ny);
    B.boxMM("rustic", -len / 2 - 20, -0.3 - curb, 3.0, len / 2 + 20, 0.005, 3.3, shade(0x8a867e, 1), SKIP.ny);
    const out = addRow(B, { ...rowOpts, len, seed: (s.seed ?? 3) + side.charCodeAt(0), ...extra });
    B.restore();
    U.glows.push(...out.glows); U.lights.push(...out.lights);
    return out;
  };
  const lampAt = (x, z, st2) => { const inf = addLamp(B, x, curb * 0, z, { style: st2 || s.lampStyle || P.lamps || "vienna", lit: night || s.time === "dusk" }); U.lamps.push(inf.lamp); };
  const crossW = 16;

  // ------------------------------------------------ presets
  if (presetName === "odeonsplatz") {
    LM.feldherrnhalle(B, 0, 0, -D / 2 + 2);
    anchors.steps = [0, 3, -D / 2 + 5];
    // Theatinerkirche on the west (+x) side, its facade facing the square (-x)
    B.save(); B.translate(W / 2 + 2, 0, -D / 2 + 20); B.rotateY(-Math.PI / 2); LM.theatinerkirche(B, 0, 0, 0); B.restore();
    // the Residenz: a long, plain palace front on the east (-x)
    B.save(); B.translate(-W / 2, curb, 4); B.rotateY(Math.PI / 2);
    addBuilding(B, { style: "vienna", w: D + 30, d: 20, floors: 3, seed: 91, night, grand: true, shop: false, color: 0xc8bca0, roof: "hip" });
    B.restore();
    // Ludwigstrasse opening to the north (behind the camera): buildings flanking it
    for (const sgn of [-1, 1]) { B.save(); B.translate(sgn * (W / 2 + 12), curb, D / 2 + 30); B.rotateY(sgn > 0 ? -Math.PI / 2 : Math.PI / 2); addRow(B, { ...rowOpts, len: 50, seed: 40 + sgn, grandAt: [0] }); B.restore(); }
    for (let i = 0; i < 4; i++) { lampAt(-W / 2 + 6 + i * (W - 12) / 3, D / 2 - 6); }
    for (const x of [-12, 12]) lampAt(x, -D / 2 + 14);
    LM.equestrian(B, -W / 2 + 9, 0, D / 2 - 14, { rot: Math.PI * 0.75 });
    anchors.monument = [-W / 2 + 9, 4, D / 2 - 14];
  } else if (presetName === "palace") {
    LM.winterPalace(B, 0, 0, -D / 2, { night, len: 210 });
    LM.alexanderColumn(B, 0, 0, 0);
    anchors.monument = [0, 8, 0]; anchors.column = [0, 25, 0];
    B.save(); B.translate(0, 0, D / 2 + 10); B.rotateY(Math.PI); LM.generalStaffArch(B, 0, 0, 0); B.restore();
    anchors.arch = [0, 6, D / 2 + 8];
    // Guards Corps staff (east) and the Admiralty end (west)
    row("W", D * 0.8, { floors: 3, grandAt: [0] });
    B.save(); B.translate(W / 2 + 60, 0, -10); B.rotateY(-Math.PI / 2); LM.admiralty(B, 0, 0, 0); B.restore();
    for (let i = 0; i < 6; i++) for (const zz of [-D / 2 + 12, D / 2 - 14]) lampAt(-W / 2 + 20 + i * (W - 40) / 5, zz);
  } else if (presetName === "salonica") {
    // hotels and cafés facing the sea, the quay, the White Tower along the front
    const out = row("N", W + 60, { floors: 4, shop: true, grandAt: [0] });
    anchors.balcony = [0, curb + 4.6 + 0.2, -D / 2 + 0.9];
    row("W", D - 6);
    row("E", D - 6);
    // quay edge and the sea
    B.boxMM("ashlar", -W / 2 - 300, -2.5, D / 2 - 1.2, W / 2 + 300, 0.25, D / 2, shade(0x9a9282, 1), 0);
    for (let x = -W / 2 - 150; x < W / 2 + 150; x += 9) B.cyl("iron", x, 0.5, D / 2 - 0.5, 0.2, 0.26, 0.6, 8, col(0x2a2a2a));
    const w = sea({ size: 1800, amp: 0.25, chop: 0.7, deep: 0x1c2a30, shallow: 0x4a5a5a, sky: night ? 0x1a2230 : 0x9aa6aa, fogDensity: 0.0025, sunDir: s.sunDir });
    w.mesh.position.set(0, -0.8, D / 2 + 900 - 1);
    w.mesh.layers.set(1);
    group.add(w.mesh);
    group.userData.water = w;
    B.save(); B.translate(W / 2 + 110, 0, D / 2 - 14); LM.whiteTower(B, 0, 0, 0); B.restore();
    anchors.tower = [W / 2 + 110, 14, D / 2 - 14];
    for (let x = -W / 2 - 60; x < W / 2 + 100; x += 16) lampAt(x, D / 2 - 2.5);
    // minarets rising behind the town
    for (let i = 0; i < 4; i++) LM.minaret(B, -60 + i * 45 + r() * 10, 12, -D / 2 - 60 - r() * 60, 34 + r() * 8, { color: 0xd8d0c0 });
  } else if (presetName === "fatih") {
    // the great mosque beyond the courtyard wall, a gate in the wall, plane trees in the outer court
    // the mosque's courtyard front on the north side of the outer court; a gate portal in its wall
    LM.fatihMosque(B, 0, 0, -D / 2 - 96, { court: true });
    for (const sx of [-1, 1]) B.boxMM("rubble", sx * 32, 0, -D / 2 - 1, sx * (W / 2), 4.5, -D / 2 + 0.5, shade(0x9a9080, 1), SKIP.ny);
    B.boxMM("ashlar", -5, 0, -D / 2 - 1.5, 5, 11, -D / 2 + 1.2, shade(0xb8b2a4, 1), SKIP.ny);
    B.archPane("panel", 0, 0, -D / 2 + 1.22, 3.6, 4.2, 1.8, shade(0x2a2016, 1));
    B.boxMM("trim", -5.4, 11, -D / 2 - 1.8, 5.4, 11.5, 1.6 - D / 2, shade(0xc8c0ac, 1), 0);
    anchors.steps = [0, 2, -D / 2 + 6];
    row("W", D - 10, { floors: 2 }); row("E", D - 10, { floors: 2 });
    for (let i = 0; i < 10; i++) addTree(B, (r() - 0.5) * (W - 20), 0, (r() - 0.5) * (D - 30), { kind: "plane", scale: 1.3 });
  } else if (presetName === "jaffa") {
    B.save(); B.translate(0, 0, -D / 2); LM.jaffaGate(B, 0, 0, 0, { clock: s.clock !== false }); B.restore();
    anchors.gate = [-8, 2, -D / 2 + 4]; anchors.breach = [4, 1.6, -D / 2 + 2];
    row("S", W + 40, { floors: 3 });
    // the city inside the walls rising behind them: houses, domes, towers and minarets over the parapet
    for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 240, z = -D / 2 - 16 - r() * 110, hh = 11 + r() * 9 + (z < -D / 2 - 60 ? 6 : 0); B.boxMM("ashlar", x - 4 - r() * 2, 0, z - 4, x + 4 + r() * 2, hh, z + 4, shade(0xc8b48c, 0.8 + r() * 0.25), SKIP.ny); if (r() < 0.35) LM.domeDrum(B, x, hh, z, 2 + r() * 1.5, { drumH: 0.4, domeH: 1.8, color: 0xc8b490, domeRole: "ashlar", lead: 0xc0ac88, windows: 0, finial: false }); }
    LM.domeDrum(B, -40, 18, -D / 2 - 70, 6, { drumH: 3, domeH: 5, color: 0xc8b48c });
    LM.domeDrum(B, 36, 16, -D / 2 - 95, 7, { drumH: 4, domeH: 6, lead: 0x5a6068, color: 0xc0ac88, windows: 8 });
    { const x = -70, z = -D / 2 - 80; B.boxMM("ashlar", x - 4, 0, z - 4, x + 4, 42, z + 4, col(0xc8b490), SKIP.ny); LM.spire(B, x, 42, z, 8, 9, { color: 0x5a6068 }); }
    LM.minaret(B, 70, 12, -D / 2 - 70, 24, { color: 0xc8b490, balconies: 1, r: 1.1 });
    // grime and soot along the foot of the wall, market stalls and awnings outside the gate
    B.boxMM("rubble", -W / 2 - 60, 0, -D / 2 + 0.02, -14 + 0, 2.2, -D / 2 + 0.25, shade(0x8a7a5e, 1), 0);
    B.boxMM("rubble", 10, 0, -D / 2 + 0.02, W / 2 + 60, 2.2, -D / 2 + 0.25, shade(0x8a7a5e, 1), 0);
    for (let i = 0; i < 6; i++) {
      const x = (i < 3 ? -W / 2 + 4 + i * 6 : 14 + (i - 3) * 6), z = -D / 2 + 4;
      B.boxMM("wood", x - 2.2, 0, z - 1, x + 2.2, 0.9, z + 1, shade(0x5a4632, 1), SKIP.ny);
      for (const [px, pz] of [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]]) B.cyl("wood", x + px, 1.2, z + pz, 0.05, 0.05, 2.4, 5, shade(0x3a2a1e, 1));
      B.quadFacing("canvas", [x - 2.4, 2.5, z - 1.6], [x + 2.4, 2.5, z - 1.6], [x + 2.4, 2.1, z + 1.8], [x - 2.4, 2.1, z + 1.8], [0, 1, 0], shade(i % 2 ? 0xc8bca0 : 0x8a7a5a, 1));
      for (let k = 0; k < 4; k++) addBarrel(B, x - 1.5 + k, 0.9, z + (r() - 0.5), 0.5, 0x6a5234);
    }
  } else if (presetName === "townhall") {
    LM.townHall(B, 0, curb, -D / 2, { night, style: "vienna", color: 0xbeb49c });
    anchors.steps = [0, 1.6, -D / 2 + 3];
    row("W", D + 10, { floors: 2 }); row("E", D + 10, { floors: 2 }); row("S", W + 10, { floors: 2, gaps: [[-7, 7]] });
    for (let i = 0; i < 6; i++) addTree(B, -W / 2 + 8 + i * (W - 16) / 5, 0, -D / 2 + 9, { kind: s.winter ? "bare" : "lime", scale: 0.9 });
  } else if (presetName === "ballhausplatz") {
    B.save(); B.translate(0, curb, -D / 2); addBuilding(B, { style: "vienna", w: W + 10, d: 22, floors: 3, seed: 55, night, grand: true, shop: false, color: 0xd8ccb0, roof: "hip", litChance: night ? 0.35 : 0 }); B.restore();
    row("W", D + 10, { floors: 4 }); row("E", D + 10, { floors: 4 }); row("S", W + 10, { floors: 4, gaps: [[-8, 8]] });
  } else if (presetName === "church") {
    LM.church(B, 0, 0, -D / 2 - 26, { rot: 0, len: 26, w: 12, towerH: 22, pinnacles: false });
    row("W", D + 10); row("E", D + 10); row("S", W + 10, { gaps: [[-6, 6]] });
  } else if (presetName === "porte") {
    // the gate of the Grand Vizierate under its broad canopy, the government offices either side
    LM.sublimePorte(B, 0, 0, -D / 2);
    anchors.gate = [0, 2, -D / 2 + 3];
    for (const sx of [-1, 1]) { B.save(); B.translate(sx * 30, curb, -D / 2 - 2); addBuilding(B, { style: "vienna", w: 40, d: 18, floors: 3, seed: 150 + sx, night, grand: true, shop: false, color: 0xd8d0bc, roof: "hip", litChance: night ? 0.4 : 0 }); B.restore(); }
    row("W", D + 6, { floors: 3 }); row("E", D + 6, { floors: 3 }); row("S", W + 6, { floors: 2, gaps: [[-5, 5]] });
  } else if (presetName === "mosque") {
    LM.mosque(B, 0, 0, -D / 2 - 2, { s: 1.2 });
    row("W", D + 6); row("E", D + 6); row("S", W + 6, { gaps: [[-5, 5]] });
  } else {
    const out = row("N", W + 20, { grandAt: [0], floors: STYLES[style]?.floors?.[1] });
    if (sides.includes("W")) row("W", D + 10, { gaps: [[-4, 10]] });
    if (sides.includes("E")) row("E", D + 10, { gaps: [[-10, 4]] });
    if (sides.includes("S")) row("S", W + 20, { gaps: [[-crossW / 2, crossW / 2]] });
  }
  // generic side rows for presets that did not place them
  if (presetName === "odeonsplatz" || presetName === "palace") { /* already dressed */ }
  // perimeter lamps
  if (!["odeonsplatz", "palace", "salonica"].includes(presetName)) {
    for (let i = 0; i < 5; i++) lampAt(-W / 2 + 5 + i * (W - 10) / 4, D / 2 - 5, P.lamps === "wall" ? "plain" : P.lamps);
    for (let i = 0; i < 3; i++) lampAt(-W / 2 + 5, -D / 2 + 10 + i * (D - 20) / 2, P.lamps === "wall" ? "plain" : P.lamps), lampAt(W / 2 - 5, -D / 2 + 10 + i * (D - 20) / 2, P.lamps === "wall" ? "plain" : P.lamps);
  }
  // monument in the square
  const mon = s.monument ?? P.monument;
  if (mon && presetName !== "palace" && presetName !== "odeonsplatz") {
    const mz = presetName === "townhall" || presetName === "church" ? 4 : 0;
    if (mon === "fountain") addFountain(B, 0, 0, mz, {});
    else if (mon === "sadirvan") { B.cyl("ashlar", 0, 1.5, 4, 3.4, 3.4, 3, 8, col(0xc8c0ac)); B.cyl("stone", 0, 3.6, 4, 0.3, 0.3, 1.2, 6, col(0xb8b0a0)); LM.domeDrum(B, 0, 4.2, 4, 4.2, { drumH: 0, domeH: 2.2, color: 0xc8c0ac, lead: 0x5c6268 }); }
    else if (mon === "equestrian") LM.equestrian(B, 0, 0, mz, { rot: Math.PI });
    else if (mon === "obelisk") LM.obelisk(B, 0, 0, mz);
    else LM.columnMonument(B, 0, 0, mz, { h: 16 });
    anchors.monument = [0, 3, mz];
  }
  if (ruin > 0) for (let i = 0; i < Math.round(W * D / 200 * ruin); i++) addRubble(B, (r() - 0.5) * W, 0, (r() - 0.5) * D, 0.7 + r() * 0.8, 70 + i);
  // a few carts and barrels at the edges
  if (s.clutter !== 0 && !["palace", "jaffa"].includes(presetName)) for (let i = 0; i < 3; i++) addCart(B, (r() < 0.5 ? -1 : 1) * (W / 2 - 6), 0, (r() - 0.5) * D * 0.6, r() * 3, { big: r() < 0.5 });
  const g = B.build({ mats: { "uv:signs": atlas.mat, "uv:posters": pa.mat, "uv:wallads": wa.mat }, wet: s.wet ?? (s.weather === "rain" ? 1 : 0) });
  group.add(g);
  // lighting
  townFill(s);
  townFog(s);
  const lowSun = s.time === "dusk" || s.time === "dawn";
  const sunDir = s.sunDir || (!s.time || s.time === "day" ? [0.45, 0.72, 0.55] : lowSun ? [s.time === "dusk" ? 1 : -1, 0.15, 0.5] : undefined);
  const rig = lightRig(group, { ...s, sunDir, moon: s.moon ?? 0.6 }, { shadowSpan: Math.max(60, Math.min(160, Math.max(W, D) * 0.75)), center: [0, 0, -D * 0.15] });
  if (night) rig.hemi.intensity = 0.3;
  townSky(rig, s);
  const atm = townAtmosphere(group, s, rig, U, { rect: [-W / 2 - 10, -D / 2 - 5, W / 2 + 10, D / 2 + 5], focusX: 0, focusZ: 0, curb: 0, kerbZ: 1e9 });
  return finish(group, rig, {
    update(t, c) { const w = group.userData.water; if (w) w.update(t); atm.update(t, c); },
    anchors, shadowCut: s.shadowCut ?? 0.18,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity, lineFar: 500, ...townGrade(s) },
  });
};
