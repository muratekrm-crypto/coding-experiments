// Railway stations: an iron-and-glass train shed over the platforms, platform canopies, or a small halt.
// Tracks run along X; the main platform is centred on z = 0 (top at y = platformH).
//
// SETS.station options:
//   kind      shed (twin-span iron and glass train shed) | canopy (station building + iron canopies)
//             | halt (small station on open ground)                       (default shed)
//   style     building style: vienna | berlin | belgrade | petrograd | ottoman | hejaz | village | london
//   length    shed / platform length (default 130)      terminus  true: buffer stops and a head building
//   time, weather, seed, snow (snow on the ground), steam (default true), lampsLit
//   train     true | {PROPS.train options}: a train standing at track 1 (z = -5.5, facing +x)
//   (returns railY 0.37: rail-top height used by the vehicles' trains placed as props)
//   clutter   0..1 (luggage, trolleys, benches, clock, name boards)   name  station name board text
//   focusX    where the action is (real lights on the nearest lamps)   cars (with train: true, number of cars)
//   wet (default 1 in rain), fill, shadowCut, sunDir, moon
// anchors: platform (main platform centre), track1 [x, 0, -5.5], track2 [x, 0, 5.5], clock, building, end
import * as THREE from "../vendor/three.module.min.js";
import { SETS } from "./sets.js";
import { PROPS } from "./props.js";
import { rng, lerp, DEG } from "./util.js";
import { lightRig, finish } from "./rig.js";
import { terrain, heightFn } from "./terrain.js";
import { Batch, SKIP, col, shade, instanced } from "./urban-kit.js";
import { addBuilding, addLamp, winQuad } from "./architecture.js";
import { signAtlas, posterAtlas } from "./urban-signs.js";
import { addBench, addBarrel, addCrate, addTelegraphPole, addWire, addTree } from "./urban-dress.js";
import { townAtmosphere, townFill, lampHalos, townSky, townGrade } from "./urban-night.js";

const PH = 0.55; // platform height
const IRON = 0x24282a;

// straight track: rails, sleepers (batched), ballast
function track(B, x0, x1, z, o = {}) {
  const gauge = 1.435;
  B.boxMM("earth", x0, -0.3, z - 1.9, x1, 0.12, z + 1.9, shade(o.ballast ?? 0x4e4a44, 1), SKIP.ny);
  for (let x = x0 + 0.3; x < x1; x += 0.68) B.box("wood", x, 0.17, z, 0.24, 0.13, 2.5, shade(0x3a3026, 0.85 + ((x * 7.3) % 1) * 0.3), SKIP.ny);
  for (const s of [-1, 1]) {
    B.boxMM("iron", x0, 0.23, z + s * gauge / 2 - 0.035, x1, 0.37, z + s * gauge / 2 + 0.035, col(0x4a4c4c), SKIP.ny);
    B.boxMM("iron", x0, 0.23, z + s * gauge / 2 - 0.07, x1, 0.26, z + s * gauge / 2 + 0.07, col(0x2a2c2c), SKIP.ny);
  }
}
function platform(B, x0, x1, z0, z1, c = 0x7a766e) {
  B.boxMM("flags", x0, -0.3, z0, x1, PH, z1, shade(c, 1), SKIP.ny);
  for (const z of [z0, z1]) B.boxMM("ashlar", x0, PH - 0.1, z - 0.25, x1, PH + 0.005, z + 0.25, shade(0xc8c4b8, 1), SKIP.ny);
}
// cast-iron column with capital and base
function column(B, x, y, z, h, c = IRON) {
  B.lathe("iron", [[0.3, 0], [0.26, 0.25], [0.17, 0.4], [0.15, h * 0.85], [0.19, h * 0.9], [0.3, h * 0.97], [0.32, h]], 10, x, y, z, col(c));
}
// curved lattice rib spanning z0..z1 along a circular arc, springing at y0, rise h, at x
function latticeRib(B, x, z0, z1, y0, h, depth = 0.7, c = IRON) {
  const span = z1 - z0, R = (h * h + (span / 2) ** 2) / (2 * h), cz = (z0 + z1) / 2, cy = y0 + h - R;
  const a0 = Math.asin((span / 2) / R);
  const n = 18;
  const P = (a, rr) => [x, cy + Math.cos(a) * rr, cz + Math.sin(a) * rr];
  for (let i = 0; i < n; i++) {
    const a = -a0 + (2 * a0 * i) / n, b = -a0 + (2 * a0 * (i + 1)) / n;
    B.beam("iron", P(a, R), P(b, R), 0.16, col(c), 0.22);
    B.beam("iron", P(a, R - depth), P(b, R - depth), 0.14, col(c), 0.2);
    B.beam("iron", P(i % 2 ? a : b, R), P(i % 2 ? b : a, R - depth), 0.06, col(c), 0.1);
    B.beam("iron", P(a, R), P(a, R - depth), 0.05, col(c), 0.1);
  }
  return { R, cz, cy, a0 };
}

SETS.station = (s, ctx) => {
  const group = new THREE.Group();
  const kind = s.kind || "shed";
  const night = s.time === "night";
  const style = s.style === "istanbul" ? "ottoman" : s.style || (kind === "halt" ? "village" : "vienna");
  const L = s.length ?? (kind === "halt" ? 90 : 130);
  const r = rng((s.seed ?? 5) * 17 + 3);
  const B = new Batch();
  const U = { lamps: [], glows: [], lights: [] };
  const snow = s.snow ?? s.weather === "snow";
  const gnd = snow ? 0xc8ccd0 : 0x5a5650;
  const anchors = { platform: [0, PH + 1.6, 0], track1: [0, 0.4, -5.5], track2: [0, 0.4, 5.5] };
  const lit = night || s.time === "dusk" || s.lampsLit;
  const pa = posterAtlas(style === "ottoman" || style === "hejaz" ? "tr" : style === "petrograd" ? "ru" : style === "london" ? "en" : "de");
  const nameTxt = s.name || null;
  const atlas = signAtlas(nameTxt ? [nameTxt] : ["WARTESAAL"]);
  // ground
  B.boxMM("earth", -L / 2 - 200, -0.4, -120, L / 2 + 200, -0.02, 120, shade(gnd, 1), SKIP.ny);
  // tracks and platforms
  const tracks = kind === "halt" ? [-5.5, 5.5] : kind === "canopy" ? [-5.5, 5.5, 16.5] : [-16.5, -5.5, 5.5, 16.5];
  for (const z of tracks) track(B, -L / 2 - 150, L / 2 + 150, z, { ballast: snow ? 0x8a8e92 : 0x4e4a44 });
  platform(B, -L / 2, L / 2, -3.3, 3.3);
  if (kind === "shed") { platform(B, -L / 2, L / 2, -14.3, -7.7); platform(B, -L / 2, L / 2, 7.7, 14.3); }
  if (kind === "canopy") { platform(B, -L / 2, L / 2, -14.3, -7.7); platform(B, -L / 2, L / 2, 7.7, 14.3); }
  // ------------------------------------------------ train shed
  if (kind === "shed") {
    const colH = 8.5, rise = 10.5, bay = 9;
    for (const [z0, z1] of [[-22, 0], [0, 22]]) {
      for (let x = -L / 2; x <= L / 2 + 0.01; x += bay) {
        const rib = latticeRib(B, x, z0, z1, colH, rise, 0.75);
        // purlins between ribs
        if (x + bay <= L / 2 + 0.01) for (let k = 0; k <= 10; k++) {
          const a = -rib.a0 + (2 * rib.a0 * k) / 10;
          const yy = rib.cy + Math.cos(a) * rib.R, zz = rib.cz + Math.sin(a) * rib.R;
          B.boxMM("iron", x, yy - 0.12, zz - 0.07, x + bay, yy + 0.02, zz + 0.07, col(IRON), 0);
          // roof covering: glazed in the middle (light falls through), solid slate near the springing
          const a2 = -rib.a0 + (2 * rib.a0 * (k + 1)) / 10;
          if (k < 10) {
            const yy2 = rib.cy + Math.cos(a2) * rib.R, zz2 = rib.cz + Math.sin(a2) * rib.R;
            const solid = k < 2 || k > 7;
            if (solid) { B.quadFacing("slate", [x, yy + 0.03, zz], [x + bay, yy + 0.03, zz], [x + bay, yy2 + 0.03, zz2], [x, yy2 + 0.03, zz2], [0, 1, 0], shade(0x4a4e50, 1)); B.quadFacing("boards", [x, yy - 0.02, zz], [x + bay, yy - 0.02, zz], [x + bay, yy2 - 0.02, zz2], [x, yy2 - 0.02, zz2], [0, -1, 0], shade(0x3a3430, 1)); }
            else for (let gx = x + 0.75; gx < x + bay; gx += 0.75) B.beam("iron", [gx, yy + 0.05, zz], [gx, yy2 + 0.05, zz2], 0.05, col(IRON), 0.08);
          }
        }
        // columns: outer walls get brick piers, the middle row cast-iron columns on the island platform
        for (const zc of [z0, z1]) {
          if (zc === 0) { if (z0 === -22) { column(B, x, PH, 0, colH - PH); B.beam("iron", [x, colH - 1.2, 0], [x, colH, -1.4], 0.12, col(IRON)); B.beam("iron", [x, colH - 1.2, 0], [x, colH, 1.4], 0.12, col(IRON)); } }
          else B.boxMM("brick", x - 0.6, -0.1, zc - (zc < 0 ? 1.2 : 0), x + 0.6, colH + 0.4, zc + (zc > 0 ? 1.2 : 0), shade(0x6a4a3a, 1), SKIP.ny);
        }
        // hanging lamps and a few real lights
        if (x + bay / 2 < L / 2) for (const zl of [-11, 0, 11]) {
          const lx = x + bay / 2;
          B.cyl("iron", lx, colH - 0.6, zl, 0.02, 0.02, 1.4, 4, col(IRON));
          const inf = addLamp(B, lx, colH - 2.4, zl, { style: "hang", lit });
          U.lamps.push(inf.lamp);
        }
      }
      // outer side walls between the brick piers: arched windows, sooty brick
      for (const zc of [z0, z1]) if (zc !== 0) {
        const zz = zc + (zc > 0 ? 0.6 : -0.6);
        B.boxMM("brick", -L / 2, -0.1, zz - 0.3, L / 2, colH, zz + 0.3, shade(0x5e4636, 1), SKIP.ny);
        for (let x = -L / 2 + bay / 2; x < L / 2; x += bay) { B.save(); B.translate(x, 2.2, zz + (zc > 0 ? -0.31 : 0.31)); B.rotateY(zc > 0 ? Math.PI : 0); winQuad(B, 0, 0, 0, 3.4, 3.6, 1.7, { type: "grille", variant: 1, frameC: 0x8a8a84, lit: night, litC: 0xd8a868 }); B.restore(); }
      }
    }
    // smoke vents (clerestory) along each ridge
    for (const zc of [-11, 11]) { B.boxMM("slate", -L / 2, colH + rise - 0.15, zc - 1.2, L / 2, colH + rise + 1.3, zc + 1.2, shade(0x3e4244, 1), SKIP.ny); B.boxMM("zinc", -L / 2 - 0.2, colH + rise + 1.3, zc - 1.6, L / 2 + 0.2, colH + rise + 1.45, zc + 1.6, shade(0x5a6064, 1), 0); }
    // glazed end screens with radial bars, open below for the trains
    for (const xe of [-L / 2, L / 2]) for (const [z0, z1] of [[-22, 0], [0, 22]]) {
      const span = z1 - z0, R = (rise * rise + (span / 2) ** 2) / (2 * rise), cz = (z0 + z1) / 2, cy = colH + rise - R;
      const a0 = Math.asin((span / 2) / R);
      const yb = 6.4;
      B.boxMM("iron", xe - 0.25, yb - 0.3, z0, xe + 0.25, yb, z1, col(IRON), 0);
      for (let k = 0; k <= 12; k++) {
        const a = -a0 + (2 * a0 * k) / 12;
        const top = [xe, cy + Math.cos(a) * R, cz + Math.sin(a) * R];
        B.beam("iron", [xe, yb, lerp(z0, z1, k / 12)], top, 0.08, col(IRON), 0.12);
      }
      for (let yy = yb + 2; yy < colH + rise; yy += 2) { const dz = Math.sqrt(Math.max(0, R * R - (yy - cy) ** 2)); if (dz > 0.5) B.boxMM("iron", xe - 0.04, yy - 0.04, Math.max(z0, cz - dz), xe + 0.04, yy + 0.04, Math.min(z1, cz + dz), col(IRON), 0); }
    }
    anchors.end = [L / 2, 6, 0];
    if (s.terminus) {
      for (const z of tracks) { B.boxMM("wood", -L / 2 + 2, 0.3, z - 1.2, -L / 2 + 2.8, 1.2, z + 1.2, shade(0x5a3a2a, 1), 0); for (const sz of [-0.7, 0.7]) B.cyl("iron", -L / 2 + 3.1, 1.0, z + sz, 0.22, 0.22, 0.3, 10, col(0x1a1a1a)); }
      B.save(); B.translate(-L / 2 - 6, 0, 0); B.rotateY(Math.PI / 2);
      addBuilding(B, { style, w: 56, d: 16, floors: 3, seed: 61, night, grand: true, shop: false, roof: "hip" });
      B.restore();
    }
  }
  // ------------------------------------------------ station building and canopies
  if (kind === "canopy" || kind === "halt") {
    const bw = kind === "halt" ? 22 : 60;
    B.save(); B.translate(0, PH, kind === "halt" ? -11 : -14.3 - 0.5);
    if (kind === "canopy") B.translate(0, 0, -3.7);
    const bInfo = addBuilding(B, { style, w: bw, d: 12, floors: kind === "halt" ? 2 : 2, seed: 33, night, grand: kind !== "halt", shop: false, roof: style === "hejaz" || style === "ottoman" ? "flat" : "hip", litChance: night ? 0.7 : 0 });
    B.restore();
    anchors.building = [0, PH + 1.6, kind === "halt" ? -9 : -16];
    // the platform along the building
    if (kind === "halt") platform(B, -L / 2, L / 2, -11, -7.7);
    else platform(B, -L / 2, L / 2, -18.5, -14.3);
    // iron canopy on columns with a valance (the classic saw-tooth fringe)
    const cz0 = kind === "halt" ? -11 : -18.5, cz1 = kind === "halt" ? -8.2 : -7.9;
    const cL = kind === "halt" ? 30 : L - 10;
    const hC = PH + 4.2;
    for (let x = -cL / 2; x <= cL / 2; x += 6) { column(B, x, PH, cz1 - 1.2, hC - PH); B.beam("iron", [x, hC - 1.2, cz1 - 1.2], [x, hC, cz1 - 0.2], 0.1, col(IRON)); }
    B.quadFacing("zinc", [-cL / 2, hC + 0.9, cz0], [cL / 2, hC + 0.9, cz0], [cL / 2, hC, cz1], [-cL / 2, hC, cz1], [0, 1, 0], shade(0x5a6064, 1));
    B.quadFacing("boards", [-cL / 2, hC + 0.86, cz0], [cL / 2, hC + 0.86, cz0], [cL / 2, hC - 0.04, cz1], [-cL / 2, hC - 0.04, cz1], [0, -1, 0], shade(0x4a403a, 1));
    for (let x = -cL / 2; x <= cL / 2; x += 3) B.beam("iron", [x, hC + 0.8, cz0 + 0.2], [x, hC - 0.02, cz1], 0.1, col(IRON), 0.16);
    for (let x = -cL / 2; x < cL / 2; x += 0.3) B.tri("wood", [x, hC, cz1 + 0.01], [x + 0.3, hC, cz1 + 0.01], [x + 0.15, hC - 0.4, cz1 + 0.01], shade(0xd8d0bc, 0.9));
    B.boxMM("wood", -cL / 2, hC - 0.05, cz1, cL / 2, hC + 0.1, cz1 + 0.05, shade(0xd8d0bc, 0.9), 0);
    for (let x = -cL / 2 + 3; x < cL / 2; x += 12) { const inf = addLamp(B, x, hC - 1.3, cz1 - 0.8, { style: "hang", lit }); U.lamps.push(inf.lamp); B.cyl("iron", x, hC - 0.25, cz1 - 0.8, 0.02, 0.02, 0.5, 4, col(IRON)); }
    // island platform umbrella canopies
    if (kind === "canopy") for (const zc of [0, 11]) {
      for (let x = -L / 2 + 10; x <= L / 2 - 10; x += 8) { column(B, x, PH, zc, 4.4); B.beam("iron", [x, PH + 3.8, zc], [x, PH + 4.5, zc - 2.8], 0.1, col(IRON)); B.beam("iron", [x, PH + 3.8, zc], [x, PH + 4.5, zc + 2.8], 0.1, col(IRON)); }
      for (const sgn of [-1, 1]) {
        B.quadFacing("zinc", [-L / 2 + 8, PH + 4.2, zc], [L / 2 - 8, PH + 4.2, zc], [L / 2 - 8, PH + 4.6, zc + sgn * 3.1], [-L / 2 + 8, PH + 4.6, zc + sgn * 3.1], [0, 1, 0], shade(0x5a6064, 1));
        B.quadFacing("boards", [-L / 2 + 8, PH + 4.16, zc], [L / 2 - 8, PH + 4.16, zc], [L / 2 - 8, PH + 4.56, zc + sgn * 3.1], [-L / 2 + 8, PH + 4.56, zc + sgn * 3.1], [0, -1, 0], shade(0x4a403a, 1));
        B.boxMM("wood", -L / 2 + 8, PH + 4.3, zc + sgn * 3.1 - 0.03, L / 2 - 8, PH + 4.62, zc + sgn * 3.1 + 0.03, shade(0xd8d0bc, 0.85), 0);
        for (let x = -L / 2 + 8; x < L / 2 - 8; x += 0.3) B.tri("wood", [x, PH + 4.3, zc + sgn * 3.13], [x + 0.3, PH + 4.3, zc + sgn * 3.13], [x + 0.15, PH + 4.0, zc + sgn * 3.13], shade(0xd8d0bc, 0.85));
      }
      for (let x = -L / 2 + 14; x < L / 2 - 10; x += 16) { const inf = addLamp(B, x, PH + 3.0, zc, { style: "hang", lit }); U.lamps.push(inf.lamp); }
    }
    // a water tower and sheds for the halt, telegraph line along the tracks
    if (kind === "halt") {
      B.cyl("wood", 34, 4, -22, 2.4, 2.4, 3.6, 12, shade(0x5a4a3a, 1)); B.lathe("slate", [[2.8, 0], [1.2, 1.2], [0.02, 1.8]], 12, 34, 5.8, -22, col(0x3e4244));
      B.boxMM("brick", 31.5, -0.1, -24.5, 36.5, 2.2, -19.5, shade(0x6a4a3a, 1), SKIP.ny);
      B.boxMM("boards", -40, -0.1, -26, -28, 4, -18, shade(0x5a4a3a, 1), SKIP.ny);
      B.prismX("slate", [[4, -17.5], [6, -22], [4, -26.5]], -40.3, -27.7, col(0x3e4244), 3);
      let prev = null;
      for (let x = -L / 2 - 60; x < L / 2 + 80; x += 40) { const pts = addTelegraphPole(B, x, 0, -24, { h: 7.5, arms: 1 }); if (prev) for (let i = 0; i < 4; i++) addWire(B, prev[i], pts[i], 0.5, 0.016); prev = pts; }
      for (let i = 0; i < 12; i++) addTree(B, (r() - 0.5) * 300, 0, -40 - r() * 60, { kind: snow ? "bare" : r() < 0.5 ? "poplar" : "lime", scale: 1.1 });
    }
  }
  // ------------------------------------------------ platform clutter
  const clutter = s.clutter ?? 1;
  if (clutter > 0) {
    for (let i = 0; i < Math.round(8 * clutter); i++) addBench(B, -L / 2 + 10 + r() * (L - 20), PH, (r() < 0.5 ? -2.2 : 2.2), r() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    for (let i = 0; i < Math.round(6 * clutter); i++) {
      const x = -L / 2 + 12 + r() * (L - 24), z = (r() - 0.5) * 3;
      // luggage trolley with trunks and cases
      B.save(); B.translate(x, PH, z); B.rotateY(r() * 0.6 - 0.3);
      B.boxMM("wood", -1.2, 0.35, -0.55, 1.2, 0.45, 0.55, shade(0x5a4632, 1), 0);
      for (const [wx, wz] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) B.cyl("iron", wx, 0.2, wz, 0.2, 0.2, 0.06, 10, col(0x1a1a1a));
      B.beam("iron", [1.2, 0.45, -0.4], [1.9, 1.0, -0.4], 0.04, col(0x1a1a1a)); B.beam("iron", [1.2, 0.45, 0.4], [1.9, 1.0, 0.4], 0.04, col(0x1a1a1a));
      for (let k = 0; k < 3; k++) B.box(r() < 0.5 ? "panel" : "wood", -0.6 + k * 0.6, 0.45 + 0.22 + (k % 2) * 0.05, 0, 0.55, 0.44 + (k % 2) * 0.1, 0.8, shade([0x3a2a1c, 0x4a3020, 0x2a2a30][k % 3], 1), 0);
      B.restore();
    }
    for (let i = 0; i < Math.round(5 * clutter); i++) { const x = -L / 2 + 8 + r() * (L - 16); addCrate(B, x, PH, -2.6 + r() * 0.4, 0.6, r(), 0x6a5234); addCrate(B, x + 0.7, PH, -2.5, 0.55, r(), 0x5a4a34); }
    // double-faced station clock hanging from the shed, name boards on posts
    const clockY = kind === "shed" ? 5.2 : PH + 3.2;
    B.cyl("iron", 6, clockY + 0.9, 0, 0.03, 0.03, kind === "shed" ? 8.5 - clockY : 1.6, 4, col(IRON));
    B.save(); B.translate(6, clockY, 0); B.rotateZ(Math.PI / 2); B.cyl("iron", 0, 0, 0, 0.62, 0.62, 0.3, 20, col(0x1a1e20)); B.restore();
    for (const sx of [-1, 1]) { B.save(); B.translate(6 + sx * 0.16, clockY, 0); B.rotateZ(Math.PI / 2); B.cyl(lit ? "glow:0.9" : "paper", 0, 0, 0, 0.52, 0.52, 0.02, 20, lit ? 0xffe0b0 : 0xe8e0cc); B.restore(); }
    anchors.clock = [6, clockY, 0];
    for (const x of [-L / 2 + 20, L / 2 - 20]) {
      B.cyl("iron", x - 1.3, PH + 1.2, 0, 0.05, 0.05, 2.4, 6, col(IRON)); B.cyl("iron", x + 1.3, PH + 1.2, 0, 0.05, 0.05, 2.4, 6, col(IRON));
      if (nameTxt) { const rc = atlas.rect(nameTxt); B.bucket("uv:signs", true); for (const sz of [0.04, -0.04]) B.quad("uv:signs", sz > 0 ? [x - 1.5, PH + 2.1, sz] : [x + 1.5, PH + 2.1, sz], sz > 0 ? [x + 1.5, PH + 2.1, sz] : [x - 1.5, PH + 2.1, sz], sz > 0 ? [x + 1.5, PH + 2.6, sz] : [x - 1.5, PH + 2.6, sz], sz > 0 ? [x - 1.5, PH + 2.6, sz] : [x + 1.5, PH + 2.6, sz], 0xffffff, [[rc.uv[0], rc.uv[1]], [rc.uv[2], rc.uv[1]], [rc.uv[2], rc.uv[3]], [rc.uv[0], rc.uv[3]]]); }
      else B.box("wood", x, PH + 2.35, 0, 3.0, 0.5, 0.06, shade(0x1c2a22, 1), 0);
    }
    // semaphore signal beyond the platform end
    const sx0 = L / 2 + 25;
    B.cyl("iron", sx0, 4.5, -8, 0.12, 0.08, 9, 6, col(0x3a3a38));
    B.boxRotZ("wood", sx0 + 0.6, 8.2, -8, 1.4, 0.25, 0.05, 0.45, shade(0x8a2a1e, 1), 0);
    B.cyl(lit ? "glow:4" : "glass", sx0 + 0.15, 7.6, -7.92, 0.1, 0.1, 0.05, 10, lit ? 0xff4020 : 0x3a2a2a);
    // water crane at the platform end
    B.cyl("iron", L / 2 + 6, 2, -5.5 - 2.4, 0.2, 0.25, 4, 10, col(IRON)); B.beam("iron", [L / 2 + 6, 3.9, -7.9], [L / 2 + 6, 3.9, -5.6], 0.18, col(IRON)); B.beam("iron", [L / 2 + 6, 3.9, -5.6], [L / 2 + 6, 2.8, -5.5], 0.12, col(IRON));
  }
  const g = B.build({ mats: { "uv:posters": pa.mat, "uv:signs": atlas.mat }, wet: s.weather === "rain" ? 1 : 0 });
  group.add(g);
  // a train standing at track 1 (vehicles: PROPS.train sits on these rails, rail top 0.37 m)
  let trainProp = null;
  if (s.train && (PROPS.train || PROPS.locomotive)) {
    try {
      const spec = { at: [L * 0.15, -5.5], face: s.trainFace ?? 90, y: 0.37, lit: night || s.time === "dusk", ...(typeof s.train === "object" ? s.train : {}) };
      trainProp = PROPS.train ? PROPS.train(spec, ctx) : PROPS.locomotive(spec, ctx);
      group.add(trainProp.object);
    } catch (e) { console.warn("station train", e); }
  }
  // lighting: overcast by default under the glass
  townFill(s);
  const sunDir = s.sunDir || (!s.time || s.time === "day" ? [0.35, 0.8, 0.45] : undefined);
  const rig = lightRig(group, { ...s, sunDir, weather: s.weather ?? (kind === "shed" ? "clear" : "clear"), moon: s.moon ?? 0.5 }, { shadowSpan: 70 });
  if (night) rig.hemi.intensity = 0.25;
  townSky(rig, s);
  const atm = townAtmosphere(group, s, rig, U, { rect: [-L / 2 - 40, -22, L / 2 + 40, 22], focusX: s.focusX ?? 0, maxLights: 8, groundY: PH });
  const fx = [];
  if (s.steam !== false) { fx.push({ type: "steam", at: [L * 0.15 + 6, 4.5, -5.5], n: 40, life: 6, size1: 600, opacity: 0.35, rise: 1.2, spread: 1.2, wind: 0.8 }); fx.push({ type: "steam", at: [L * 0.15 + 2, 0.6, -4.2], n: 30, life: 5, size1: 500, opacity: 0.3, rise: 0.4, spread: 2 }); }
  return finish(group, rig, { update(t, c) { atm.update(t, c); if (trainProp && trainProp.update) trainProp.update(t, c); }, anchors, fx: [...rig.fx, ...(trainProp ? fx.slice(1) : fx)], railY: 0.37, shadowCut: s.shadowCut ?? 0.17, gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity, ...townGrade(s) } });
};
