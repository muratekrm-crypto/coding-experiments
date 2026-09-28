// A street: facades on one or both sides of a road running along X, pavements with kerbs,
// setts, tram rails and wires, telegraph poles, gas lamps, trees and street clutter,
// side streets opening off it, buildings closing the far ends.
//
// streetBlock(o) → Group; group.userData = { lamps:[[x,y,z]], glows:[[x,y,z]], lights:[[x,y,z]], anchors, info }
// options:
//   style        (see architecture.js STYLES)        night, seed, ruin (0..1), closed (shops shuttered)
//   length 140   roadW 14   pavW (3; 5 on boulevards)  sides ["north","south"]
//   shops        true/false/undefined (random by style)  signs [names]  lampEvery 20  lamps true  lampStyle
//   floors       force storeys   crossings  [x,..] | number | false   ends true (buildings closing both ends)
//   tram         true/false (rails + overhead line)      wires true/false (telegraph poles)
//   trees        true/false (boulevard trees)            clutter 0..1 (carts, barrels, columns, kiosks)
//   focusX       x of the action (full detail near it)   wet (0..1: glossy ground)  winter (bare trees)
//   signAt       [{x, name, side}] put a named shop sign on the building at x (e.g. Moritz Schiller's corner)
//   vista        landmark closing the +x end: auto by style | false | stephansdom | admiralty | bigben | stpauls
//                | invalides | cathedral | dome | mosque | minaret | minarets | church | porte | kalemegdan   vistaSide 1 | -1
//   no10         true: Downing Street's No. 10 door with its lamp arch at x = 0 on the north side (downing style)
import * as THREE from "../vendor/three.module.min.js";
import { rng, clamp, lerp, DEG } from "./util.js";
import { Batch, SKIP, col, shade } from "./urban-kit.js";
import { STYLES, addBuilding, addLamp } from "./architecture.js";
import { signAtlas, posterAtlas, wallAdAtlas, SHOP_NAMES, LANG } from "./urban-signs.js";
import * as LM from "./urban-landmarks.js";
import { addTree, addTreeGuard, addWire, addTelegraphPole, addTramRails, addTramWires, addAdColumn, addKiosk, addBench, addBarrel, addCrate, addSack, addCart, addCafe, addPillarBox, addBollard, addHydrant, addTrough, addFountain, addRubble } from "./urban-dress.js";

export const STREET_DEFAULTS = {
  vienna: { width: [15, 24], depth: 15, lamp: "vienna", tram: true, wires: false, trees: false, columns: true, kiosks: true, cafe: true, road: "setts", ground: 0x6e6a62, pave: 0x8e887c },
  sarajevo: { width: [10, 19], depth: 14, lamp: "vienna", tram: true, wires: true, trees: false, columns: true, cafe: true, road: "cobble", ground: 0x76705f, pave: 0x8e887a },
  belgrade: { width: [9, 17], depth: 14, lamp: "vienna", tram: true, wires: true, trees: false, cafe: true, road: "cobble", ground: 0x7a7262, pave: 0x908a7c },
  balkan: { width: [7, 12], depth: 10, lamp: "wall", tram: false, wires: true, gap: [0, 2.5], road: "cobble", ground: 0x7a7060, pave: 0x8a8272 },
  berlin: { width: [16, 24], depth: 16, lamp: "vienna", tram: true, wires: false, trees: false, columns: true, kiosks: true, road: "setts", ground: 0x68665e, pave: 0x8a867c },
  paris: { width: [14, 22], depth: 15, lamp: "paris", tram: false, wires: false, trees: true, columns: true, kiosks: true, benches: true, cafe: true, road: "setts", ground: 0x6c6860, pave: 0x8c8678 },
  london: { width: [6.2, 6.8], depth: 13, lamp: "london", tram: false, wires: false, terrace: true, pillar: true, road: "setts", ground: 0x5e5c58, pave: 0x807c74 },
  downing: { width: [7.5, 9], depth: 13, lamp: "london", tram: false, wires: false, terrace: true, road: "setts", ground: 0x5a5854, pave: 0x7c7870 },
  whitehall: { width: [34, 56], depth: 20, lamp: "london", tram: false, wires: false, pillar: true, road: "setts", ground: 0x62605a, pave: 0x86827a },
  petrograd: { width: [24, 42], depth: 18, lamp: "vienna", tram: true, wires: false, road: "setts", ground: 0x6a6660, pave: 0x8a847a },
  ottoman: { width: [7, 11], depth: 11, lamp: "wall", tram: false, wires: true, gap: [0.4, 2.2], cafe: true, fountain: true, road: "cobble", ground: 0x746c5e, pave: 0x847c6c, narrow: true },
  arab: { width: [6, 12], depth: 11, lamp: "wall", tram: false, wires: false, road: "flags", ground: 0x9a8e78, pave: 0xa4987e, narrow: true, noKerb: true },
  hejaz: { width: [8, 12], depth: 12, lamp: "wall", tram: false, wires: false, road: "earth", ground: 0xa89878, pave: 0xa89878, noKerb: true },
  mudbrick: { width: [6, 10], depth: 10, lamp: "wall", tram: false, wires: false, gap: [0, 1.2], road: "earth", ground: 0x9a8666, pave: 0x9a8666, noKerb: true, palms: true },
  village: { width: [7, 11], depth: 9, lamp: "wall", tram: false, wires: true, gap: [1, 5], trough: true, road: "cobble", ground: 0x746a58, pave: 0x807664, trees: false },
};
const alias = { istanbul: "ottoman", jerusalem: "arab", damascus: "arab", medina: "hejaz", kut: "mudbrick", basra: "mudbrick", munich: "vienna", warsaw: "petrograd", salonica: "belgrade" };

export function streetBlock(o = {}) {
  const style = alias[o.style] || o.style || "vienna";
  const st = STYLES[style] || STYLES.vienna;
  const sd = STREET_DEFAULTS[style] || STREET_DEFAULTS.vienna;
  const r = rng((o.seed ?? 7) * 101 + 3);
  const len = o.length ?? 140;
  const narrow = sd.narrow;
  const roadW = o.roadW ?? (narrow ? 7 : 14);
  const pavW = o.pavW ?? (o.trees ?? sd.trees ? 5.2 : narrow ? 1.4 : 3.0);
  const sides = o.sides ?? ["north", "south"];
  const night = !!o.night;
  const curb = sd.noKerb ? 0.04 : 0.15;
  const focusX = o.focusX ?? 0;
  const B = new Batch();
  const lang = LANG[style] || "de";
  const names = [...(o.signs || []), ...(SHOP_NAMES[style] || SHOP_NAMES.vienna)];
  const atlas = signAtlas(names);
  const pa = posterAtlas(lang), wa = wallAdAtlas(lang);
  const out = { lamps: [], glows: [], lights: [], wallLamps: [], anchors: {} };
  const clutter = o.clutter ?? 1;
  const ruin = o.ruin ?? 0;
  const halfW = roadW / 2 + pavW;

  // ------------------------------------------------ plan the rows
  let crossings = o.crossings;
  if (crossings == null) crossings = narrow ? [] : [(r() - 0.5) * len * 0.5];
  if (typeof crossings === "number") crossings = [crossings];
  if (crossings === false) crossings = [];
  const crossW = narrow ? 5 : 11;
  const rows = {};
  const minW = sd.width[0] * 0.8;
  for (const side of sides) {
    const list = [];
    // segments of frontage between side streets
    const cs = crossings.filter((c) => Math.abs(c) < len / 2 - 15).sort((a, b) => a - b);
    const segs = [];
    let a = -len / 2 - 6;
    for (const c of cs) { segs.push([a, c - crossW / 2, segs.length > 0, true]); a = c + crossW / 2; }
    segs.push([a, len / 2 + 6, segs.length > 0, false]);
    let terraceLeft = 0, terraceSeed = 0, terraceFloors = 0, terraceW = 0;
    segs.forEach(([s0, s1, cornerStart, cornerEnd], si) => {
      if (si > 0) list.push({ gap: true, x0: s0 - crossW, x1: s0 });
      let x = s0;
      const seg = [];
      while (x < s1 - 0.5) {
        let w;
        let floors = o.floors ?? r.int(st.floors[0], st.floors[1]);
        let seed = (o.seed ?? 7) * 31 + list.length * 7 + seg.length * 3 + (side === "north" ? 0 : 999);
        if (sd.terrace) {
          if (terraceLeft <= 0) { terraceLeft = 3 + Math.floor(r() * 6); terraceSeed = seed; terraceFloors = floors; terraceW = lerp(sd.width[0], sd.width[1], r()); }
          w = terraceW; seed = terraceSeed; floors = terraceFloors; terraceLeft--;
        } else {
          w = lerp(sd.width[0], sd.width[1], r());
          if (!o.floors && r() < 0.22 && floors > 1) floors -= 1; // an older, lower house
        }
        const gap = sd.gap ? lerp(sd.gap[0], sd.gap[1], r()) : 0.02;
        if (s1 - (x + w) < minW) w = s1 - x; // last one fills the segment
        seg.push({ x0: x, x1: x + w, w, floors, seed });
        x += w + gap;
      }
      if (seg.length) { if (cornerStart) seg[0].cornerL = true; if (cornerEnd) seg[seg.length - 1].cornerR = true; }
      list.push(...seg);
    });
    rows[side] = list;
  }

  // ------------------------------------------------ buildings
  const estH = (floors) => { let h = st.groundH; for (let f = 1; f < floors; f++) h += st.floorH[Math.min(f - 1, st.floorH.length - 1)]; return h; };
  for (const side of sides) {
    const sgn = side === "north" ? -1 : 1;
    const zF = sgn * halfW;
    const list = rows[side].filter((b) => !b.gap);
    list.forEach((b, i) => {
      const xc = (b.x0 + b.x1) / 2;
      const prev = list[i - 1], next = list[i + 1];
      const h = estH(b.floors);
      // exposed firewall where the neighbour is much lower
      let wallAd = 0;
      if (STREET_DEFAULTS[style]?.terrace !== true && st.wallAds !== false && !st.detached) {
        const hl = prev && Math.abs(prev.x1 - b.x0) < 0.5 ? estH(prev.floors) : 0, hr = next && Math.abs(next.x0 - b.x1) < 0.5 ? estH(next.floors) : 0;
        if (h - hr > 6.5 && r() < 0.8) wallAd = 1; else if (h - hl > 6.5 && r() < 0.8) wallAd = -1;
      }
      const cornerW = b.cornerL ? -1 : b.cornerR ? 1 : 0; // world side
      const lod = Math.abs(xc - focusX) > (o.lodDist ?? 55) ? 1 : 0;
      B.save(); B.translate(xc, curb, zF); if (sgn > 0) B.rotateY(Math.PI);
      const local = sgn > 0 ? -1 : 1; // world side → local side
      const named = (o.signAt || []).find((sa) => (sa.side ? sa.side === side : true) && sa.x >= b.x0 - 0.5 && sa.x <= b.x1 + 0.5);
      const inf = addBuilding(B, {
        style, w: b.w, d: sd.depth, floors: b.floors, seed: b.seed, night, shop: named ? true : o.shops, sign: named ? named.name : undefined, closed: o.closed, signs: atlas, lod,
        corner: cornerW ? cornerW * local : 0, ruin: ruin > 0 ? ruin * (0.5 + r() * 0.7) : 0, wallAd: wallAd * local, adAtlas: wa,
        posterCells: pa.cells, litChance: o.litChance, grand: o.grand ? r() < 0.4 : undefined,
        no10: (o.no10 ?? style === "downing") && side === "north" && b.x0 <= 0 && b.x1 > 0, doorBay: (o.no10 ?? style === "downing") && side === "north" && b.x0 <= 0 && b.x1 > 0 ? 1 : undefined,
      });
      for (const L of inf.lamps || []) out.lamps.push(toWorld(L, xc, zF, sgn, curb));
      B.restore();
      for (const g of inf.glows) out.glows.push(toWorld(g, xc, zF, sgn, curb));
      for (const l of inf.lights) out.lights.push(toWorld(l, xc, zF, sgn, curb));
      b.info = inf;
      // corner buildings get a second facade on the side street
      if (cornerW && !st.detached) {
        const xs = cornerW < 0 ? b.x0 : b.x1;
        B.save(); B.translate(xs, curb, zF + sgn * sd.depth / 2); B.rotateY(cornerW < 0 ? -Math.PI / 2 : Math.PI / 2);
        addBuilding(B, { style, w: sd.depth - 0.4, d: Math.min(b.w - 1, 10), floors: b.floors, seed: b.seed, night, shop: false, signs: atlas, lod: 1, posterCells: pa.cells, ruin: ruin > 0 ? ruin * 0.6 : 0 });
        B.restore();
        // the side street continues: a couple more houses along it
        for (let k = 0; k < 2; k++) {
          const zz = zF + sgn * (sd.depth + 1 + k * 13 + 6.5);
          const f2 = Math.max(1, b.floors - (r() < 0.5 ? 1 : 0));
          B.save(); B.translate(xs, curb, zz); B.rotateY(cornerW < 0 ? -Math.PI / 2 : Math.PI / 2);
          addBuilding(B, { style, w: 13, d: 12, floors: f2, seed: b.seed + 50 + k, night, signs: atlas, lod: 1, posterCells: pa.cells, ruin: ruin > 0 ? ruin * 0.6 : 0 });
          B.restore();
        }
      }
    });
    // ground under the facade line + pavement
    const pv = shade(sd.pave, 1), gr = shade(sd.ground, 1);
    if (!sd.noKerb) {
      // pavement with kerb, interrupted at crossings
      const gaps = rows[side].filter((b) => b.gap);
      let x = -len / 2 - 30;
      const segs = [];
      for (const g of gaps) { segs.push([x, g.x0]); x = g.x1; }
      segs.push([x, len / 2 + 30]);
      for (const [a, b2] of segs) {
        if (b2 - a < 0.5) continue;
        const z0 = sgn * (roadW / 2), z1 = sgn * (halfW + 0.6);
        B.boxMM("flags", a, -0.3, Math.min(z0, z1), b2, curb, Math.max(z0, z1), pv, SKIP.ny);
        B.boxMM("rustic", a, -0.3, Math.min(sgn * roadW / 2, sgn * (roadW / 2 + 0.3)), b2, curb + 0.005, Math.max(sgn * roadW / 2, sgn * (roadW / 2 + 0.3)), shade(0x8a867e, 1), SKIP.ny);
        // gutter
        B.boxMM("iron", a, 0.0, Math.min(sgn * (roadW / 2 - 0.25), sgn * roadW / 2), b2, 0.006, Math.max(sgn * (roadW / 2 - 0.25), sgn * roadW / 2), shade(0x2a2a28, 1), SKIP.ny);
      }
      // side street surface through the gap
      for (const g of gaps) {
        B.boxMM(sd.road, g.x0 - 0.3, -0.3, Math.min(sgn * roadW / 2, sgn * (halfW + 45)), g.x1 + 0.3, 0, Math.max(sgn * roadW / 2, sgn * (halfW + 45)), gr, SKIP.ny);
        for (const [xa, xb] of [[g.x0, g.x0 + 1.9], [g.x1 - 1.9, g.x1]]) B.boxMM("flags", xa, -0.3, Math.min(sgn * (halfW), sgn * (halfW + 45)), xb, curb, Math.max(sgn * halfW, sgn * (halfW + 45)), pv, SKIP.ny);
        if (clutter > 0.3 && !narrow) for (const xe of [g.x0 + 0.4, g.x1 - 0.4]) addBollard(B, xe, curb, sgn * (roadW / 2 + 0.4));
      }
    }
  }
  // road
  const roadRole = sd.road;
  B.boxMM(roadRole, -len / 2 - 60, -0.3, -roadW / 2 - (sd.noKerb ? pavW + 1 : 0), len / 2 + 60, 0, roadW / 2 + (sd.noKerb ? pavW + 1 : 0), shade(sd.ground, 1), SKIP.ny);
  if (sides.length === 1 && !sd.noKerb) {
    // the open side: a kerb and a strip of pavement (embankment promenades build on it)
    const sg = sides[0] === "north" ? 1 : -1;
    B.boxMM("flags", -len / 2 - 30, -0.3, Math.min(sg * roadW / 2, sg * (roadW / 2 + 3)), len / 2 + 30, curb, Math.max(sg * roadW / 2, sg * (roadW / 2 + 3)), shade(sd.pave, 1), SKIP.ny);
    B.boxMM("rustic", -len / 2 - 30, -0.3, Math.min(sg * roadW / 2, sg * (roadW / 2 + 0.3)), len / 2 + 30, curb + 0.005, Math.max(sg * roadW / 2, sg * (roadW / 2 + 0.3)), shade(0x8a867e, 1), SKIP.ny);
  }

  // ------------------------------------------------ ends of the street: buildings across a T-junction
  if (o.ends !== false && sides.length === 2) {
    for (const e of [-1, 1]) {
      const xe = e * (len / 2 + 6 + (narrow ? 5 : 12) + 7);
      let z = -halfW - 20;
      let k = 0;
      while (z < halfW + 20) {
        const w = lerp(sd.width[0], sd.width[1], r()) * (sd.terrace ? 3 : 1);
        B.save(); B.translate(xe, curb, z + w / 2); B.rotateY(e > 0 ? -Math.PI / 2 : Math.PI / 2);
        addBuilding(B, { style, w: Math.min(w, 26), d: 12, floors: o.floors ?? r.int(st.floors[0], st.floors[1]), seed: 900 + k * 13 + (e > 0 ? 7 : 0), night, lod: 1, signs: atlas, ruin: ruin > 0 ? ruin * 0.5 : 0 });
        B.restore();
        z += Math.min(w, 26) + 0.05; k++;
      }
    }
  }

  // ------------------------------------------------ a landmark closing the view down the street
  const VISTA = { vienna: "stephansdom", petrograd: "admiralty", whitehall: "bigben", london: "stpauls", paris: "invalides", belgrade: "cathedral", sarajevo: "minarets", balkan: "minarets", ottoman: "mosque", arab: "minaret", hejaz: "minaret", mudbrick: "minaret", village: "church", berlin: "dome", downing: null };
  const vista = o.vista === false ? null : (typeof o.vista === "string" ? o.vista : VISTA[style]);
  if (vista && sides.length === 2) {
    const vx = (o.vistaSide ?? 1) * (len / 2 + ({ church: 34, minaret: 40, minarets: 70, mosque: 80 }[vista] ?? 110));
    const rot = (o.vistaSide ?? 1) > 0 ? -Math.PI / 2 : Math.PI / 2;
    B.save(); B.translate(vx, 0, (o.vistaZ ?? 0)); B.rotateY(rot);
    if (vista === "stephansdom") LM.stephansdom(B, 0, 0, 0, { rot: Math.PI / 2 });
    else if (vista === "admiralty") LM.admiralty(B, 0, 0, 0);
    else if (vista === "bigben") LM.bigBen(B, 0, 0, 0, { night });
    else if (vista === "stpauls") LM.stPauls(B, 0, 0, -60);
    else if (vista === "invalides") LM.invalides(B, 0, 0, -20);
    else if (vista === "cathedral") LM.belgradeCathedral(B, 0, 0, 0);
    else if (vista === "dome") { LM.domeDrum(B, 0, 30, -30, 16, { drumH: 10, domeH: 16, color: 0x9a948a, lead: 0x5a6a62, lantern: true, windows: 12 }); B.boxMM("ashlar", -30, 0, -60, 30, 30, 0, col(0x9a948a), SKIP.ny); }
    else if (vista === "mosque") LM.imperialMosque(B, 0, 0, -40, { minarets: 2, halfDomes: 2, dome: 9, s: 0.8, court: false, minaretH: 56 });
    else if (vista === "minaret") { LM.minaret(B, 0, 0, 0, 26, { color: 0xc8b490, balconies: 1, r: 1.1 }); LM.domeDrum(B, -8, 8, -6, 5, { drumH: 1, domeH: 4.5, color: 0xc8b48c, windows: 0 }); }
    else if (vista === "minarets") { const rr = rng(77); for (let i = 0; i < 4; i++) LM.minaret(B, (rr() - 0.5) * 80, 4 + rr() * 20, -rr() * 80, 26 + rr() * 10, { color: 0xe0d8c8, balconies: 1, r: 1.1 }); }
    else if (vista === "church") LM.church(B, 0, 0, 0, { rot: Math.PI, len: 24, w: 11, towerH: 22 });
    else if (vista === "porte") LM.sublimePorte(B, 0, 0, 0);
    else if (vista === "kalemegdan") { LM.cityWall(B, [[-60, 0], [-20, -8], [20, -8], [60, 0]], 12, { color: 0x6e6456, t: 4, towers: true, role: "rubble", merlons: false }); }
    B.restore();
  }
  // ------------------------------------------------ tram rails and overhead line
  const tram = o.tram ?? (sd.tram && roadW >= 11);
  if (tram) {
    const zs = [-1.55, 1.55];
    addTramRails(B, -len / 2 - 60, len / 2 + 60, zs);
    addTramWires(B, -len / 2 - 20, len / 2 + 20, zs, sides.includes("north") ? -halfW + 0.1 : -roadW / 2 - 0.5, sides.includes("south") ? halfW - 0.1 : roadW / 2 + 0.5, { poles: sides.length < 2 || pavW > 4.5 });
  }

  // ------------------------------------------------ lamps, trees, poles, clutter
  const lampStyle = o.lampStyle || sd.lamp;
  const every = o.lampEvery ?? (narrow ? 16 : 22);
  if (o.lamps !== false) {
    if (lampStyle === "wall") {
      // bracket lamps on the facades
      for (const side of sides) {
        const sgn = side === "north" ? -1 : 1;
        for (let x = -len / 2 + 8 + (side === "south" ? every / 2 : 0); x < len / 2 - 4; x += every) {
          const zl = sgn * (halfW - 0.02);
          B.save(); B.translate(x, curb, zl); if (sgn > 0) B.rotateY(Math.PI);
          addLamp(B, 0, 0, 0, { style: "wall", lit: night });
          B.restore();
          out.lamps.push([x, curb + 3.1, zl - sgn * 0.75]);
        }
      }
    } else {
      for (const side of sides) {
        const sgn = side === "north" ? -1 : 1;
        for (let x = -len / 2 + 6 + (side === "south" ? every / 2 : 0); x < len / 2; x += every) {
          const zl = sgn * (roadW / 2 + 0.55);
          const inf = addLamp(B, x, curb, zl, { style: lampStyle, lit: night, double: lampStyle === "paris" && pavW > 4 });
          out.lamps.push(inf.lamp);
        }
      }
    }
  }
  if (o.trees ?? sd.trees) {
    for (const side of sides) {
      const sgn = side === "north" ? -1 : 1;
      for (let x = -len / 2 + 2; x < len / 2; x += 8.5) {
        if (out.lamps.some((l) => Math.abs(l[0] - x) < 2 && Math.sign(l[2]) === sgn)) continue;
        if (rows[side].some((b) => b.gap && x > b.x0 - 2 && x < b.x1 + 2)) continue;
        addTree(B, x, curb, sgn * (roadW / 2 + 1.5), { kind: o.winter ? "bare" : "plane", scale: 1.05 });
        addTreeGuard(B, x, curb, sgn * (roadW / 2 + 1.5));
      }
    }
  }
  const wires = o.wires ?? sd.wires;
  if (wires && sides.length) {
    const side = sides.includes("south") ? "south" : sides[0];
    const sgn = side === "north" ? -1 : 1;
    let prev = null;
    for (let x = -len / 2 - 10; x < len / 2 + 20; x += 34) {
      const zp = sgn * (roadW / 2 + 0.35);
      const pts = addTelegraphPole(B, x, curb, zp, { h: 8.5 + r() * 1.2, arms: 2 });
      if (prev) for (let i = 0; i < Math.min(pts.length, prev.length); i++) addWire(B, prev[i], pts[i], 0.45 + r() * 0.15, 0.016);
      // a house connection across the street now and then
      if (r() < 0.35 && sides.length === 2) addWire(B, pts[0], [x + 3, 9, -sgn * (halfW - 0.1)], 0.5, 0.016);
      prev = pts;
    }
  }
  // clutter along the kerbs
  if (clutter > 0) {
    const placed = [];
    const free = (x, z, rad) => !placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < rad + pr) && !out.lamps.some((l) => Math.hypot(l[0] - x, l[2] - z) < rad + 0.6);
    const tryPut = (fn, x, z, rad) => { if (Math.abs(x) < len / 2 - 4 && free(x, z, rad)) { fn(); placed.push([x, z, rad]); return true; } return false; };
    for (const side of sides) {
      const sgn = side === "north" ? -1 : 1;
      const n = Math.round((len / 30) * clutter);
      for (let i = 0; i < n; i++) {
        const x = (r() - 0.5) * (len - 12);
        if (rows[side].some((b) => b.gap && x > b.x0 - 3 && x < b.x1 + 3)) continue;
        const k = r();
        const zk = sgn * (roadW / 2 + 0.9), zw = sgn * (halfW - 0.7);
        if (k < 0.18 && sd.columns && pavW >= 2.5) tryPut(() => addAdColumn(B, x, curb, zk + sgn * 0.3, { style: style === "paris" ? "paris" : "vienna", cells: pa.cells }), x, zk, 1.0);
        else if (k < 0.28 && sd.kiosks && pavW >= 3) tryPut(() => addKiosk(B, x, curb, zk + sgn * 0.6, { rot: sgn > 0 ? Math.PI : 0 }), x, zk, 1.4);
        else if (k < 0.45) tryPut(() => addCart(B, x, 0, sgn * (roadW / 2 - 1.1), (r() < 0.5 ? 0 : Math.PI) + Math.PI / 2 + (r() - 0.5) * 0.3, { big: r() < 0.5 }), x, sgn * (roadW / 2 - 1.1), 2.2);
        else if (k < 0.6) tryPut(() => { for (let j = 0; j < 3; j++) addBarrel(B, x + (r() - 0.5) * 1.2, curb, zw + (r() - 0.5) * 0.4, 1, 0x5a4430); }, x, zw, 1.0);
        else if (k < 0.72) tryPut(() => { for (let j = 0; j < 4; j++) addCrate(B, x + (r() - 0.5) * 1.4, curb, zw + (r() - 0.5) * 0.5, 0.5 + r() * 0.2, r(), 0x6a5234); if (r() < 0.6) { addSack(B, x + 0.9, curb, zw, r()); addSack(B, x + 1.3, curb, zw + 0.2, r()); } }, x, zw, 1.2);
        else if (k < 0.82 && sd.cafe && pavW >= 2.5) tryPut(() => addCafe(B, x, curb, zw + sgn * -0.6, 3, 0), x, zw, 2.6);
        else if (k < 0.88 && sd.benches) tryPut(() => addBench(B, x, curb, zk + sgn * 0.5, sgn > 0 ? 0 : Math.PI), x, zk, 1.1);
        else if (k < 0.93 && sd.pillar) tryPut(() => addPillarBox(B, x, curb, zk), x, zk, 0.5);
        else if (k < 0.97 && sd.trough) tryPut(() => addTrough(B, x, curb * 0, sgn * (roadW / 2 - 0.3), 0), x, sgn * roadW / 2, 1.3);
        else if (!sd.noKerb) tryPut(() => addHydrant(B, x, curb, zk), x, zk, 0.3);
      }
    }
    if (ruin > 0) for (let i = 0; i < Math.round(len / 10 * ruin); i++) addRubble(B, (r() - 0.5) * len * 0.9, 0, (r() - 0.5) * roadW * 0.9, 0.6 + r() * 0.8, 40 + i, 0x8a7a66);
    if (sd.palms) for (let i = 0; i < 4; i++) addTree(B, (r() - 0.5) * len, 0, (r() < 0.5 ? -1 : 1) * (halfW + 8 + r() * 10), { kind: "palm" });
  }
  const g = B.build({ mats: { "uv:signs": atlas.mat, "uv:posters": pa.mat, "uv:wallads": wa.mat }, wet: o.wet });
  out.anchors = { street: [0, 1.6, 0], north: [0, curb, -(roadW / 2 + pavW / 2)], south: [0, curb, roadW / 2 + pavW / 2], northFacade: [0, curb, -halfW], southFacade: [0, curb, halfW] };
  out.roadW = roadW; out.pavW = pavW; out.halfW = halfW; out.curb = curb; out.rows = rows; out.tris = B.tris;
  g.userData = { ...g.userData, ...out };
  return g;
}
function toWorld(p, xc, zF, sgn, curb) {
  // building-local (x, y, z) → street coords (building at xc, facade at zF; south side rotated by π)
  return sgn < 0 ? [xc + p[0], p[1] + curb, zF + p[2]] : [xc - p[0], p[1] + curb, zF - p[2]];
}

// A row of buildings along local X from -len/2 to len/2, facades on z = 0 facing +z, emitted into B.
// o: { style, len, depth, seed, night, floors, shop, signs (atlas), posterCells, adAtlas, lod, ruin, gaps:[[x0,x1]], grandAt:[x], litChance, closed }
export function addRow(B, o = {}) {
  const style = alias[o.style] || o.style || "vienna";
  const st = STYLES[style] || STYLES.vienna;
  const sd = STREET_DEFAULTS[style] || STREET_DEFAULTS.vienna;
  const r = rng((o.seed ?? 3) * 977 + 11);
  const len = o.len ?? 60;
  const out = { glows: [], lights: [], buildings: [] };
  let x = -len / 2;
  let k = 0;
  const gaps = o.gaps || [];
  while (x < len / 2 - 2) {
    const g = gaps.find((gg) => gg[0] < x + 4 && gg[1] > x);
    if (g) { x = g[1]; continue; }
    let w = o.width ? lerp(o.width[0], o.width[1], r()) : lerp(sd.width[0], sd.width[1], r());
    const nextGap = gaps.filter((gg) => gg[0] >= x).sort((a, b) => a[0] - b[0])[0];
    const limit = nextGap ? nextGap[0] : len / 2;
    if (limit - (x + w) < sd.width[0] * 0.7) w = limit - x;
    if (w < 3) { x += w + 0.1; continue; }
    const floors = o.floors ?? r.int(st.floors[0], st.floors[1]);
    const grand = (o.grandAt || []).some((gx) => gx >= x && gx <= x + w);
    B.save(); B.translate(x + w / 2, o.y ?? 0, 0);
    const inf = addBuilding(B, { style, w, d: o.depth ?? sd.depth, floors: grand ? Math.max(floors, 3) : floors, seed: (o.seed ?? 3) * 53 + k * 17, night: o.night, shop: o.shop, closed: o.closed, signs: o.signs, posterCells: o.posterCells, adAtlas: o.adAtlas, lod: o.lod ?? 0, ruin: o.ruin, grand: grand || undefined, litChance: o.litChance, corner: (x <= -len / 2 + 0.1 && o.cornerL) ? -1 : (x + w >= len / 2 - 0.1 && o.cornerR) ? 1 : 0 });
    B.restore();
    for (const gl of inf.glows) out.glows.push(B.point(gl[0] + x + w / 2, gl[1] + (o.y ?? 0), gl[2]).toArray());
    for (const l of inf.lights) out.lights.push(B.point(l[0] + x + w / 2, l[1] + (o.y ?? 0), l[2]).toArray());
    out.buildings.push({ x0: x, x1: x + w, H: inf.H });
    x += w + (sd.gap ? lerp(sd.gap[0], sd.gap[1], r()) : 0.02);
    k++;
  }
  return out;
}
