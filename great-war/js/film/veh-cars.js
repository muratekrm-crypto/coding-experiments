// Motor cars and lorries of 1911–1918: the Gräf & Stift double phaeton (Sarajevo), staff tourers,
// limousines, the London taxi, army lorries and a light ambulance. One parametric car builder.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial, inkMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { PROPS, M, flagTexture } from "./props.js";
import {
  VM, Parts, built, G, sideSlab, planSlab, faceSlab, loft, section, sweep, wheel, labelPlane,
  travel, applyState, stateToWorld, Trail, lamps, bakedFigure, CREW, jitter, DEG, lerp,
} from "./veh-kit.js";

// ---------------------------------------------------------------- shared car parts
// Drum lamp facing +Z, centred on its body: radius r, depth d. Lens plane at z = at.z + 0.1 d.
export function drumLamp(parts, mat, at, r, d, o = {}) {
  const g = cached(`drum${r}|${d}`, () => {
    const p = [[0.0, -d], [r * 0.55, -d * 0.98], [r * 0.9, -d * 0.8], [r, -d * 0.55], [r, -d * 0.05], [r * 1.12, 0.0], [r * 1.12, d * 0.08], [r * 0.95, d * 0.1], [r * 0.9, 0.02]];
    const l = lathe(p, 18);
    l.rotateX(Math.PI / 2);
    return l;
  });
  parts.add(mat, g, at);
  if (o.top) parts.add(mat, G.cyl(r * 0.25, r * 0.35, r * 0.4, 8), [at[0], at[1] + r + r * 0.18, at[2] - d * 0.45]);
}
// Mudguard: a shallow crowned section swept along a side-view path of [z, y] points at lateral x.
// The path runs front → rear. Material should be double-sided.
export function wing(parts, mat, x, path, w = 0.26, o = {}) {
  const top = [];
  const n = 7;
  for (let i = 0; i <= n; i++) { const a = lerp(-0.5, 0.5, i / n); top.push([a * w, -Math.pow(Math.abs(a * 2), 2) * (o.curl ?? 0.05)]); }
  const lip = o.lip ?? 0.05, th = 0.012;
  const S = [[-w / 2, -lip], ...top, [w / 2, -lip], [w / 2 - th, -lip], ...top.slice().reverse().map(([u, v]) => [u * (1 - (2 * th) / w), v - th]), [-w / 2 + th, -lip]];
  parts.add(mat, sweep(S, path.map(([z, y]) => [x, y, z]), { closed: true }));
}
// Rounded moulding bar along [x, y, z] points.
export function moulding(parts, mat, pts, r = 0.022) {
  const S = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; S.push([Math.cos(a) * r, Math.sin(a) * r]); }
  parts.add(mat, sweep(S, pts, { closed: true, caps: true }));
}
function bulbHorn(parts, brass, rubber, at) {
  const g = cached("hornbell", () => { const l = lathe([[0.0, 0], [0.02, 0.0], [0.02, 0.25], [0.05, 0.33], [0.09, 0.36], [0.085, 0.37], [0.04, 0.34], [0.012, 0.25], [0.012, 0.0]], 12); l.rotateX(Math.PI / 2); return l; });
  parts.add(brass, g, at);
  parts.add(rubber, G.sphere(0.045, 10, 8), [at[0], at[1], at[2] - 0.05], [0, 0, 0], [1, 1, 1.3]);
}
const radCore = () => M("vradcore", { color: 0x1a1a18, roughness: 0.6, pattern: "tiles", patScale: 9, lineW: 0.3 });

// ---------------------------------------------------------------- the parametric motor car
const STYLE = {
  // Gräf & Stift 28/32 PS "Bois de Boulogne" double phaeton, 1911 (Franz Ferdinand's car at Sarajevo)
  phaeton: { R: 0.45, wb: 3.15, track: 1.42, bonnetL: 1.12, bonnetH: 1.34, bonnetW: 0.74, frontZ: 2.22, dashZ: 0.74, bodyTop: 1.44, rearTop: 1.54, rearZ: -2.3, bodyW: 1.44, frontSeatZ: 0.02, rearSeatZ: -1.28, rearCushion: 1.26, frontCushion: 1.08, backTop: 1.74, sill: 0.74, tyres: 0xb4b0a4, wheelKind: "wood", spokes: 12, levers: true, radiator: "round", radArch: 0.09, body: 0x2c3a31, trim: 0x101212, hood: "down", screen: true, scuttleStep: true, spare: true, lampZ: 0.05 },
  // 1914–18 torpedo tourer / staff car (Mercedes, Daimler, Vauxhall D, Renault)
  tourer: { R: 0.44, wb: 3.3, track: 1.42, bonnetL: 1.4, bonnetH: 1.24, bonnetW: 0.72, frontZ: 2.35, dashZ: 0.8, bodyTop: 1.28, rearTop: 1.32, rearZ: -2.25, bodyW: 1.46, frontSeatZ: 0.05, rearSeatZ: -1.25, rearCushion: 1.1, frontCushion: 1.0, backTop: 1.5, sill: 0.7, tyres: 0x181716, wheelKind: "wood", spokes: 12, levers: false, radiator: "flat", radArch: 0.03, body: 0x4a4e40, trim: 0x16171a, hood: "down", screen: true, scuttleStep: false, spare: true, lampZ: -0.08 },
  // closed limousine (Pierce-Arrow, Delaunay-Belleville, Rolls-Royce)
  limousine: { R: 0.45, wb: 3.4, track: 1.44, bonnetL: 1.4, bonnetH: 1.28, bonnetW: 0.74, frontZ: 2.4, dashZ: 0.82, bodyTop: 1.36, rearTop: 1.4, rearZ: -2.3, bodyW: 1.48, frontSeatZ: 0.12, rearSeatZ: -1.35, rearCushion: 1.12, frontCushion: 1.02, backTop: 1.6, sill: 0.72, tyres: 0x181716, wheelKind: "wood", spokes: 12, levers: false, radiator: "flat", radArch: 0.04, body: 0x1e2024, trim: 0x0c0c0e, hood: "closed", screen: true, scuttleStep: false, spare: true, roofY: 2.12, lampZ: -0.08 },
  // London taxi: Unic 12/16 landaulette, c. 1910–14
  taxi: { R: 0.4, wb: 2.62, track: 1.3, bonnetL: 0.95, bonnetH: 1.3, bonnetW: 0.7, frontZ: 1.95, dashZ: 0.95, bodyTop: 1.4, rearTop: 1.42, rearZ: -1.75, bodyW: 1.36, frontSeatZ: 0.42, rearSeatZ: -0.95, rearCushion: 1.12, frontCushion: 1.06, backTop: 1.62, sill: 0.72, tyres: 0x1a1918, wheelKind: "wood", spokes: 10, levers: true, radiator: "round", radArch: 0.14, body: 0x3a2420, trim: 0x101010, hood: "landaulet", screen: true, scuttleStep: true, spare: false, roofY: 2.22, lampZ: 0.05 },
};
function carSpec(o) {
  const S = { ...(STYLE[o.style] || STYLE.phaeton) };
  if (o.color != null) S.body = o.color;
  for (const k of ["trim", "tyres", "hood", "radiator", "wheelKind"]) if (o[k] != null) S[k] = o[k];
  if (S.hood === "closed" && !S.roofY) S.roofY = S.bodyTop + 0.78;
  const f = S.frontCushion - 0.41, r = S.rearCushion - 0.41;
  S.seats = {
    driver: [-0.33, f, S.frontSeatZ + 0.02], front: [0.33, f, S.frontSeatZ + 0.02],
    rearL: [0.36, r, S.rearSeatZ + 0.06], rearR: [-0.36, r, S.rearSeatZ + 0.06], rearC: [0, r, S.rearSeatZ + 0.06],
    boardL: [S.track / 2 + 0.3, 0.52, S.rearSeatZ + 0.75], boardR: [-(S.track / 2 + 0.3), 0.52, S.rearSeatZ + 0.75],
  };
  S.lamps = [0.5, -0.5].map((x) => ({ at: [x, S.sill + 0.32, S.frontZ + S.lampZ + 0.03], r: S.style === "taxi" ? 0.08 : 0.105 }));
  return S;
}

function carParts(o, S) {
  const paint = VM.gloss(S.body), black = VM.gloss(S.trim), wingM = VM.gloss(S.trim, { side: THREE.DoubleSide });
  const brass = o.style === "tourer" || o.style === "limousine" ? VM.nickel() : VM.brass();
  const lc = o.leather ?? (o.style === "phaeton" ? 0x3a1e16 : 0x2a1a14);
  const leather = VM.leather(lc), leatherT = M("vleathertuft" + lc, { color: lc, roughness: 0.5, pattern: "tiles", patScale: 2.6, rim: 0.6, lineW: 0.6 });
  const wood = VM.wood(0x4a3020, 5), rubber = VM.rubber(), glass = VM.glass(), dark = VM.dark(), iron = VM.iron(0x161616);
  const hoodM = VM.canvas(o.hoodColor ?? 0x1a1918);
  const W = S.bodyW, hw = W / 2;
  const fz = S.frontZ, dz = S.dashZ, bz = fz - S.bonnetL, rz = S.rearZ;
  const P = new Parts();
  // chassis rails and front cross-member
  P.pair(iron, G.box(0.06, 0.15, fz - rz + 0.1, 0.01), [0.42, S.sill - 0.08, (fz + rz) / 2]);
  P.add(iron, G.box(0.9, 0.06, 0.08), [0, S.sill - 0.12, fz + 0.02]);
  // radiator
  const rw = S.bonnetW - 0.02, ry0 = S.sill - 0.12, ry1 = S.bonnetH + 0.05;
  if (S.radiator === "vee") {
    // Mercedes pointed radiator: two panes meeting in a vertical edge
    for (const sx of [-1, 1]) {
      P.add(brass, G.box(rw / 2 + 0.02, ry1 - ry0, 0.07, 0.01), [sx * rw / 4, (ry0 + ry1) / 2, fz + 0.06], [0, sx * 24, 0]);
      P.add(radCore(), G.box(rw / 2 - 0.06, ry1 - ry0 - 0.12, 0.02), [sx * rw / 4.2, (ry0 + ry1) / 2, fz + 0.095], [0, sx * 24, 0]);
    }
  } else {
    const k = S.radArch;
    const shape = [[-rw / 2, ry0], [rw / 2, ry0]];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; shape.push([Math.cos(a) * rw / 2, ry1 - k + Math.sin(a) * k]); }
    P.add(brass, faceSlab(shape, 0.1, { bevel: 0.012 }), [0, 0, fz + 0.04]);
    const core = [[-rw / 2 + 0.05, ry0 + 0.05], [rw / 2 - 0.05, ry0 + 0.05]];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; core.push([Math.cos(a) * (rw / 2 - 0.05), ry1 - 0.05 - k * 0.8 + Math.sin(a) * k * 0.8]); }
    P.add(radCore(), faceSlab(core, 0.03), [0, 0, fz + 0.095]);
  }
  P.add(brass, G.cyl(0.035, 0.04, 0.06, 10), [0, ry1 + 0.02, fz + 0.03]);
  // bonnet: lofted back from the radiator; hinge strip; louvres
  const bon = [];
  for (let i = 0; i <= 6; i++) { const u = i / 6; const h = lerp(S.bonnetH, S.bonnetH + 0.03, u); bon.push(section(S.bonnetW, h - S.sill + 0.12, { cy: (h + S.sill - 0.12) / 2, n: 28, exp: 5, top: 0.92, z: lerp(fz, bz, u) })); }
  P.add(paint, loft(bon.reverse(), { caps: false }));
  P.add(brass, G.box(0.018, 0.012, S.bonnetL), [0, S.bonnetH + 0.012, (fz + bz) / 2]);
  const louvre = G.box(0.012, 0.022, 0.2, 0.004);
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) P.add(black, louvre, [sx * (S.bonnetW / 2 + 0.002), S.bonnetH - 0.14, bz + 0.18 + i * ((S.bonnetL - 0.36) / 8)], [0, 0, sx * 8]);
  // scuttle: the bonnet section flaring out to the body at the dash
  const scut = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5, e = u * u * (3 - 2 * u);
    const top = lerp(S.bonnetH + 0.03, S.bodyTop + (S.scuttleStep ? 0.03 : 0.0), e);
    const w = lerp(S.bonnetW, W, S.scuttleStep ? Math.pow(u, 0.6) : e);
    scut.push(section(w, top - (S.sill - 0.02), { cy: (top + S.sill - 0.02) / 2, n: 28, exp: lerp(5, 7, u), top: lerp(0.92, 0.97, u), z: lerp(bz, dz, u) }));
  }
  P.add(paint, loft(scut.reverse(), { caps: false }));
  // dash board with gauges
  P.add(wood, G.box(W - 0.12, 0.34, 0.03), [0, S.bodyTop - 0.2, dz - 0.03]);
  for (const x of [-0.25, 0.1]) P.add(brass, G.cylZ(0.045, 0.02, 14), [x, S.bodyTop - 0.18, dz - 0.05]);
  // body sides: profile [z, y]; rounded tonneau rear (plan-view crescent wall)
  const rr = 0.38, rearEnd = rz + rr;
  const closedTop = S.hood === "closed" || S.hood === "landaulet";
  const top = [[dz, S.bodyTop], [S.frontSeatZ - 0.35, S.bodyTop - 0.02], ...(closedTop ? [] : [[S.frontSeatZ - 0.42, S.bodyTop + 0.03]]), [S.rearSeatZ + 0.55, S.rearTop - 0.02], [S.rearSeatZ - 0.2, S.rearTop], [rearEnd, S.rearTop - 0.03]];
  const prof = [...top, [rearEnd, S.sill + 0.02], [dz, S.sill]];
  for (const sx of [-1, 1]) P.add(paint, sideSlab(prof, 0.045, { bevel: 0.01 }), [sx * (hw - 0.022), 0, 0]);
  const arc = (rad, k) => { const out = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); out.push([Math.cos(a) * rad, rearEnd - Math.sin(a) * rr * k]); } return out; };
  const outer = arc(hw, 1), inner = arc(hw - 0.045, (rr - 0.045) / rr);
  P.add(paint, planSlab([...outer, ...inner.slice().reverse()], S.rearTop - 0.03 - S.sill - 0.02, { bevel: 0.008 }), [0, S.sill + 0.02, 0]);
  // waist moulding: left side front → back, round the tonneau, right side back → front
  const mould = [];
  for (const [z, y] of top) mould.push([hw - 0.02, y + 0.012, z]);
  for (let i = 1; i < 14; i++) { const [x, z] = arc(hw - 0.02, 1)[i]; mould.push([x, S.rearTop - 0.018, z]); }
  for (const [z, y] of top.slice().reverse()) mould.push([-(hw - 0.02), y + 0.012, z]);
  moulding(P, closedTop ? black : leather, mould, 0.024);
  // coach line, floor
  for (const sx of [-1, 1]) P.add(black, G.box(0.006, 0.02, dz - rearEnd), [sx * (hw + 0.002), S.sill + 0.2, (dz + rearEnd) / 2]);
  P.add(wood, G.box(W - 0.1, 0.03, dz - rz - 0.2), [0, S.sill + 0.08, (dz + rz) / 2 - 0.05]);
  // doors: shut lines, handles
  const doors = [[S.rearSeatZ + 0.62, S.rearSeatZ + 0.05], [S.frontSeatZ + 0.5, S.frontSeatZ - 0.05]];
  for (const sx of [-1, 1]) for (const [z0, z1] of doors) {
    const yTop = z0 > S.frontSeatZ - 0.3 ? S.bodyTop - 0.02 : S.rearTop - 0.04;
    for (const z of [z0, z1]) P.add(dark, G.box(0.006, yTop - S.sill - 0.08, 0.008), [sx * (hw + 0.003), (yTop + S.sill + 0.06) / 2, z]);
    P.add(dark, G.box(0.006, 0.008, z0 - z1), [sx * (hw + 0.003), S.sill + 0.06, (z0 + z1) / 2]);
    P.add(brass, G.box(0.03, 0.02, 0.09, 0.006), [sx * (hw + 0.02), yTop - 0.12, z1 + 0.1]);
  }
  // seats: tufted leather cushions and backs; the rear back fills the rounded tonneau
  const cw = W - 0.16;
  P.add(leatherT, G.box(cw, 0.2, 0.5, 0.06), [0, S.frontCushion - 0.1, S.frontSeatZ + 0.02]);
  P.add(leatherT, G.box(cw, 0.52, 0.16, 0.07), [0, S.frontCushion + 0.22, S.frontSeatZ - 0.26], [-12, 0, 0]);
  P.add(leatherT, G.box(cw, 0.22, 0.62, 0.07), [0, S.rearCushion - 0.11, S.rearSeatZ]);
  const bo = arc(hw - 0.05, (rr - 0.05) / rr), bi = [];
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); bi.push([Math.cos(a) * (hw - 0.06), S.rearSeatZ - 0.34 - Math.sin(a) * 0.05]); }
  P.add(leatherT, planSlab([...bo, ...bi.reverse()], S.backTop - S.rearCushion + 0.05, { bevel: 0.04 }), [0, S.rearCushion - 0.05, 0]);
  // windscreen
  if (S.screen) {
    const sy0 = S.bodyTop + 0.02, sy1 = closedTop ? S.roofY - 0.05 : sy0 + 0.6, sw = W - 0.24, sz = dz - 0.03;
    for (const sx of [-1, 1]) P.add(brass, G.cyl(0.016, 0.016, sy1 - sy0, 8), [sx * sw / 2, (sy0 + sy1) / 2, sz]);
    for (const y of [sy0 + 0.02, (sy0 + sy1) / 2, sy1]) P.add(brass, G.cylX(0.013, sw, 8), [0, y, sz]);
    P.add(glass, G.box(sw - 0.02, sy1 - sy0 - 0.04, 0.008), [0, (sy0 + sy1) / 2, sz]);
  }
  // steering (right-hand drive) and, on early cars, the external levers and bulb horn
  const drvX = -0.33;
  const c0 = new THREE.Vector3(drvX, S.bodyTop - 0.28, dz - 0.05), c1 = new THREE.Vector3(drvX, S.frontCushion + 0.42, S.frontSeatZ + 0.42);
  const cd = c1.clone().sub(c0);
  P.addM(iron, G.cyl(0.02, 0.02, cd.length(), 8), new THREE.Matrix4().compose(c0.clone().add(c1).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cd.clone().normalize()), new THREE.Vector3(1, 1, 1)));
  const tilt = Math.atan2(cd.z, cd.y) / DEG;
  P.add(wood, G.torus(0.2, 0.016, 6, 24), c1.toArray(), [90 + tilt, 0, 0]);
  P.add(iron, G.box(0.38, 0.015, 0.02), c1.toArray(), [tilt, 0, 0]);
  if (S.levers) {
    P.add(iron, G.box(0.03, 0.62, 0.03), [-(hw + 0.05), S.sill + 0.32, S.frontSeatZ + 0.28], [-8, 0, 0]);
    P.add(iron, G.box(0.03, 0.56, 0.03), [-(hw + 0.09), S.sill + 0.29, S.frontSeatZ + 0.16], [6, 0, 0]);
    P.add(brass, G.box(0.1, 0.12, 0.05, 0.01), [-(hw + 0.07), S.sill + 0.04, S.frontSeatZ + 0.22]);
    bulbHorn(P, brass, rubber, [-(hw + 0.02), S.bodyTop + 0.02, dz + 0.1]);
  }
  // mudguards (front → rear paths) and running boards
  const fa = S.wb / 2, ra = -S.wb / 2, R = S.R, wx = S.track / 2 + 0.05;
  const rbY = 0.5, rbFront = dz + 0.02, rbBack = ra + R + 0.12;
  const fwPts = [[fa + R + 0.2, R + 0.08]];
  for (let i = 0; i <= 14; i++) { const a = lerp(8, 135, i / 14) * DEG; fwPts.push([fa + Math.cos(a) * (R + 0.1), R + Math.sin(a) * (R + 0.08)]); }
  fwPts.push([rbFront + 0.12, rbY + 0.07], [rbFront - 0.03, rbY + 0.01]);
  const rwPts = [[rbBack + 0.03, rbY + 0.01], [rbBack - 0.1, rbY + 0.06]];
  for (let i = 0; i <= 12; i++) { const a = lerp(40, 168, i / 12) * DEG; rwPts.push([ra + Math.cos(a) * (R + 0.08), R + Math.sin(a) * (R + 0.07)]); }
  rwPts.push([ra - R - 0.22, R + 0.02]);
  for (const sx of [-1, 1]) { wing(P, wingM, sx * wx, fwPts, 0.3); wing(P, wingM, sx * wx, rwPts, 0.28); }
  for (const sx of [-1, 1]) {
    P.add(wood, G.box(0.3, 0.03, rbFront - rbBack, 0.008), [sx * (wx + 0.02), rbY, (rbFront + rbBack) / 2]);
    P.add(M("vribbed", { color: 0x2a2826, roughness: 0.8, pattern: "planks", patScale: 12, lineW: 0.3 }), G.box(0.26, 0.012, rbFront - rbBack - 0.1), [sx * (wx + 0.02), rbY + 0.02, (rbFront + rbBack) / 2]);
    P.add(black, G.box(0.012, S.sill - rbY + 0.02, rbFront - rbBack), [sx * (hw + 0.02), (S.sill + rbY) / 2, (rbFront + rbBack) / 2]);
    for (const z of [rbFront - 0.2, rbBack + 0.2]) P.add(iron, G.box(0.3, 0.03, 0.04), [sx * (wx - 0.12), rbY - 0.04, z]);
  }
  // headlamps on posts either side of the radiator; side lamps on the scuttle
  for (const L of S.lamps) {
    const at = [L.at[0], L.at[1], L.at[2] - 0.03];
    drumLamp(P, brass, at, L.r + 0.015, 0.24, { top: true });
    P.add(iron, G.box(0.04, 0.3, 0.04), [at[0], at[1] - 0.22, at[2] - 0.1]);
  }
  for (const sx of [-1, 1]) { const at = [sx * (hw + 0.07), S.bodyTop - 0.1, dz + 0.05]; drumLamp(P, brass, at, 0.07, 0.14, { top: true }); P.add(brass, G.box(0.05, 0.03, 0.06), [at[0] * 0.97, at[1] - 0.02, at[2] - 0.08]); }
  // hood: folded / up / closed saloon / landaulet
  if (S.hood === "down") {
    P.add(hoodM, G.box(W + 0.02, 0.24, 0.42, 0.11), [0, S.rearTop + 0.06, rz + 0.1], [18, 0, 0]);
    for (const sx of [-1, 1]) {
      P.add(iron, G.box(0.03, 0.05, 0.6), [sx * (hw + 0.02), S.rearTop - 0.02, rz + 0.3], [8, 0, 0]);
      P.add(brass, G.cylX(0.03, 0.04, 10), [sx * (hw + 0.035), S.rearTop - 0.04, rz + 0.45]);
    }
  } else if (S.hood === "up") {
    const y1 = S.bodyTop + 0.92, z0 = dz - 0.06, z1 = rz + 0.25;
    const ring = [];
    for (const [z, y, k] of [[z0, S.bodyTop + 0.64, 1], [lerp(z0, z1, 0.3), y1, 1], [lerp(z0, z1, 0.75), y1 + 0.02, 1], [z1, y1 - 0.12, 0.98], [z1 - 0.22, S.rearTop + 0.1, 0.96]]) ring.push(section(W * k, 0.06, { cy: y, n: 20, exp: 8, z }));
    P.add(hoodM, loft(ring.reverse(), { caps: true }));
    for (const sx of [-1, 1]) for (const zz of [lerp(z0, z1, 0.3), lerp(z0, z1, 0.75)]) P.add(iron, G.box(0.03, y1 - S.bodyTop, 0.03), [sx * (hw + 0.01), (y1 + S.bodyTop) / 2, zz]);
  } else if (closedTop) {
    const y0 = S.rearTop - 0.03, y1 = S.roofY, zf = S.frontSeatZ - 0.3, zb = rearEnd - 0.02;
    const pts = [[zf, y0], [zf, y1 - 0.02], [zf - 0.1, y1], [zb + 0.15, y1], [zb, y1 - 0.18], [zb, y0]];
    for (const sx of [-1, 1]) P.add(paint, sideSlab(pts, 0.04), [sx * (hw - 0.02), 0, 0]);
    P.add(black, G.box(W + 0.04, 0.05, zf - zb + 0.35, 0.02), [0, y1 + 0.01, (zf + zb) / 2 + 0.05]);
    P.add(paint, G.box(W - 0.04, y1 - y0, 0.04), [0, (y0 + y1) / 2, zf]);
    const backW = [];
    for (let i = 0; i <= 14; i++) { const [x, z] = arc(hw - 0.02, 1)[i]; backW.push([x, z]); }
    P.add(paint, planSlab([...backW, ...arc(hw - 0.06, (rr - 0.04) / rr).reverse()], y1 - y0 - 0.18), [0, y0, 0]);
    const winM = o.lit ? glowMaterial(0xffc27a, 1.4) : glass;
    const wins = S.hood === "landaulet" ? [[zf - 0.08, zf - 0.55]] : [[zf - 0.08, zf - 0.62], [zf - 0.72, zb + 0.2]];
    for (const sx of [-1, 1]) for (const [a, b] of wins) {
      P.add(winM, G.box(0.01, y1 - y0 - 0.2, a - b), [sx * (hw + 0.002), (y0 + y1) / 2 + 0.02, (a + b) / 2]);
      P.add(brass, G.box(0.012, 0.012, a - b + 0.02), [sx * (hw + 0.006), y0 + 0.07, (a + b) / 2]);
    }
    P.add(winM, G.box(W - 0.3, y1 - y0 - 0.25, 0.012), [0, (y0 + y1) / 2 + 0.02, zf + 0.012]);
    P.add(black, G.box(W + 0.02, 0.04, zf - dz + 0.3, 0.015), [0, y1 - 0.02, (zf + dz) / 2 + 0.05]);
    if (S.hood === "landaulet") {
      const lz0 = zf - 0.62, lz1 = zb;
      const lring = [];
      for (const [z, y, k] of [[lz0, y1, 1], [lerp(lz0, lz1, 0.5), y1 - 0.02, 1], [lz1 + 0.14, y1 - 0.15, 0.99], [lz1 + 0.02, y0 + 0.05, 0.98]]) lring.push(section((W + 0.02) * k, 0.07, { cy: y, n: 20, exp: 8, z }));
      P.add(M("vlandau", { color: 0x16140f, roughness: 0.45, rim: 0.7 }), loft(lring.reverse(), { caps: true }));
      for (const sx of [-1, 1]) {
        const s = [];
        for (let i = 0; i <= 10; i++) { const u = i / 10; s.push([sx * (hw + 0.035), y0 + 0.08 + Math.sin(u * Math.PI) * 0.16 + u * 0.3, lerp(lz1 + 0.1, lz0 + 0.1, u)]); }
        moulding(P, brass, s, 0.014);
        P.add(brass, G.box(0.015, 0.015, zf - lz0 - 0.1), [sx * (hw - 0.05), y1 + 0.08, (zf + lz0) / 2]);
      }
    }
  }
  // spare tyre (left side on cars with external levers)
  if (S.spare) {
    const side = S.levers ? 1 : -1;
    P.add(M("vsparetyre" + S.tyres, { color: S.tyres, roughness: 0.8, rim: 0.4 }), new THREE.TorusGeometry(S.R - 0.06, 0.06, 8, 30), [side * (wx + 0.02), rbY + S.R - 0.02, dz - 0.42], [0, 90, 0]);
    P.add(iron, G.box(0.04, 0.2, 0.04), [side * (wx + 0.02), rbY + 0.08, dz - 0.42]);
  }
  return P;
}

// Motor-car prop (any style). See PROPS.car for the options.
function carProp(p, ctx, style) {
  const o = { ...p, style };
  const S = carSpec(o);
  const key = "car:" + JSON.stringify([style, p.color, p.trim, p.tyres, p.hood, p.radiator, p.leather, p.hoodColor, p.wheelKind, !!p.lit]);
  const g = new THREE.Group();
  g.add(built(key, () => carParts(o, S)));
  const plate = p.plate ?? (style === "phaeton" ? "A III 118" : null);
  if (plate) {
    const pl = labelPlane(plate, 0.52, 0.14, { bg: "#161616", color: "#d8d2c4", font: "'Special Elite', 'Courier New', monospace", weight: 400, border: "#8a8474" });
    pl.position.set(0, S.sill - 0.03, S.frontZ + 0.1);
    g.add(pl);
    const back = pl.clone(); back.position.set(0.25, S.sill + 0.1, S.rearZ - 0.005); back.rotation.y = Math.PI; g.add(back);
  }
  // wheels (spin about X; the same sense on both sides)
  const wm = { tyre: M("vtyre" + S.tyres, { color: S.tyres, roughness: 0.78, rim: 0.4 }), rim: VM.gloss(S.trim), spokes: VM.gloss(S.body), hub: style === "tourer" || style === "limousine" ? VM.nickel() : VM.brass() };
  const wheels = [];
  for (const [sx, z] of [[1, S.wb / 2], [-1, S.wb / 2], [1, -S.wb / 2], [-1, -S.wb / 2]]) {
    const w = wheel({ r: S.R, w: 0.12, kind: S.wheelKind, spokes: S.spokes, tyre: "pneu" }, wm);
    w.position.set(sx * S.track / 2, S.R, z);
    g.add(w); wheels.push(w);
  }
  // pennant (the heir's standard on the left front wing)
  let flag = null;
  if (p.pennant) {
    const fp = new THREE.Group();
    const pole = new THREE.Mesh(G.cyl(0.008, 0.008, 0.55, 6), VM.nickel()); pole.position.y = 0.27; fp.add(pole);
    const fg = new THREE.PlaneGeometry(0.3, 0.2, 8, 2); fg.translate(0.15, 0, 0);
    // the heir's pennant in the Habsburg black and yellow (or any flag kind from props.js flagTexture)
    const tex = p.pennant === true ? flagTexture("habsburg", ["#141414", "#b8962a"]) : flagTexture(p.pennant);
    flag = new THREE.Mesh(fg, inkMaterial({ color: 0xffffff, map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
    flag.position.set(0, 0.45, 0);
    fp.add(flag);
    fp.position.set(S.track / 2 + 0.05, S.R + 0.52, S.wb / 2 + 0.28);
    g.add(fp);
  }
  const lit = !!p.lit;
  g.add(lamps(S.lamps, { lit, beams: p.beams ?? lit, light: p.light ?? lit, power: p.lampPower ?? 30 }));
  g.add(lamps([{ at: [-0.55, S.sill + 0.22, S.rearZ - 0.03], r: 0.03, red: true, back: true }], { lit, beams: false, light: false }));
  if (p.driver) {
    const d = bakedFigure(typeof p.driver === "object" ? p.driver : CREW[p.driver] || CREW.chauffeur, "sit_car");
    d.position.set(...S.seats.driver);
    g.add(d);
  }
  const root = new THREE.Group(); root.add(g);
  const state = travel(p, ctx, { length: S.wb + 0.6, width: S.track, round: 4 });
  applyState(root, state(0));
  const sc = p.scale ?? 1;
  if (p.scale) root.scale.setScalar(sc);
  let trail = null;
  if (p.dust || p.exhaust) {
    trail = p.dust
      ? new Trail({ n: 36, life: 3.5, rise: 0.5, spread: 2.2, grow: 1.4, size0: 160, size1: 700, color0: 0x8a7a62, color1: 0xb0a288, opacity: 0.35, wind: [0.3, 0, 0], seed: 7 })
      : new Trail({ n: 24, life: 2.5, rise: 0.3, spread: 0.4, size0: 30, size1: 180, color0: 0x3a3836, color1: 0x8a8884, opacity: 0.3, seed: 9 });
    root.add(trail.points);
  }
  return {
    object: root, seatParent: g, focus: [0, 1.3, 0], seats: S.seats, trail,
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      for (const w of wheels) w.rotation.x = s.dist / S.R;
      const run = p.engine !== false;
      g.position.y = (run ? jitter(t, 1, 23) * 0.004 : 0) + (s.moving ? Math.sin(s.dist * 1.7) * 0.01 : 0);
      g.rotation.x = s.moving ? Math.sin(s.dist * 0.9 + 1) * 0.004 : 0;
      if (flag) { flag.rotation.y = Math.PI / 2 + Math.sin(t * 6.3) * 0.25 * (s.moving ? 1 : 0.4); flag.rotation.z = Math.sin(t * 9) * 0.05; }
      if (trail) trail.update(t, c, (tb) => { const st = state(tb, true); if (p.dust && !st.moving) return null; return stateToWorld(st, p.dust ? [0, 0.3, S.rearZ - 0.4] : [0.4, 0.3, S.rearZ - 0.1], sc); });
    },
  };
}

// ---------------------------------------------------------------- props
// Motor car. Options:
//   style: "phaeton" (1911 Gräf & Stift double phaeton, default) | "tourer" | "limousine" | "taxi"
//   color (body), trim (wings/chassis), tyres (hex; the phaeton has pale 1911 rubber), leather, wheelKind
//   hood: "down" | "up" | "closed" | "landaulet"; hoodColor; radiator: "round" | "flat" | "vee" (Mercedes)
//   pennant: true (black-and-yellow Habsburg pennant) | flag kind (see flagTexture); plate: text (phaeton "A III 118")
//   lit: lamps on (glowing lenses, beams, one spot light); beams, light, lampPower
//   driver: true | CREW key ("chauffeur", "officer", "french", "british", "german") | Figure look
//   dust / exhaust: world-space trail; engine: false stops the idle shake
//   motion: at, face | path, speed, start, accel (m/s², eases in and out), round (corner radius, 4),
//           loop, ground (follow the set's ground, default true), tilt [pitch, roll] degrees, scale,
//           offset (metres along the path ahead (+) or behind (−): convoys share one path, e.g. offset −13)
// Seats for actors (attach.seat, pose "sit_car"), also returned as prop.seats — phaeton:
//   driver [-0.33, 0.67, 0.04], front [0.33, 0.67, 0.04], rearL [0.36, 0.85, -1.22], rearR [-0.36, 0.85, -1.22]
PROPS.car = (p, ctx) => carProp(p, ctx, p.style || "phaeton");
PROPS.staffcar = (p, ctx) => carProp(p, ctx, p.style || "tourer");
PROPS.limousine = (p, ctx) => carProp(p, ctx, "limousine");
PROPS.taxi = (p, ctx) => carProp(p, ctx, "taxi");

// ---------------------------------------------------------------- army lorry (Berliet CBA, Thornycroft J, Daimler)
const LORRY = { fz: 2.55, dz: 1.2, sill: 0.95, floorY: 1.18, cz1: -3.45 };
function lorryParts(o) {
  const col = o.color ?? 0x5a5c50, paint = VM.paint(col, { grime: 0.5 }), wingM = VM.paint(col, { grime: 0.5, side: THREE.DoubleSide });
  const iron = VM.iron(0x1c1c1c), wood = VM.wood(o.woodColor ?? 0x5a4a36, 3.5), canvas = VM.canvas(o.tiltColor ?? 0x6e6a54), glass = VM.glass(), dark = VM.dark(), brass = VM.brass();
  const P = new Parts();
  const { fz, dz, sill, floorY, cz1 } = LORRY;
  const bw = 0.78, bh = 1.62;
  P.pair(iron, G.box(0.08, 0.22, 6.2, 0.01), [0.45, 0.82, -0.35]);
  for (const z of [2.4, 0.9, -1.4, -3.2]) P.add(iron, G.box(0.9, 0.08, 0.08), [0, 0.8, z]);
  P.add(paint, faceSlab([[-0.4, 0.75], [0.4, 0.75], [0.4, 1.6], [0.36, 1.68], [-0.36, 1.68], [-0.4, 1.6]], 0.14, { bevel: 0.02 }), [0, 0, fz + 0.05]);
  P.add(radCore(), G.box(0.66, 0.78, 0.03), [0, 1.2, fz + 0.12]);
  const bon = [];
  for (let i = 0; i <= 4; i++) bon.push(section(bw, bh - 0.85, { cy: (bh + 0.85) / 2, n: 24, exp: 6, top: 0.9, z: lerp(fz, dz, i / 4) }));
  P.add(paint, loft(bon.reverse(), { caps: false }));
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) P.add(dark, G.box(0.01, 0.2, 0.03), [sx * (bw / 2 + 0.002), 1.3, dz + 0.2 + i * 0.16]);
  // front wings (front → rear) and steps
  for (const sx of [-1, 1]) {
    const path = [[1.95 + 0.66, 0.52]];
    for (let i = 0; i <= 10; i++) { const a = lerp(5, 150, i / 10) * DEG; path.push([1.95 + Math.cos(a) * 0.6, 0.46 + Math.sin(a) * 0.58]); }
    path.push([1.2, 0.72]);
    wing(P, wingM, sx * 0.82, path, 0.32, { curl: 0.02, lip: 0.06 });
    P.add(iron, G.box(0.32, 0.04, 0.5), [sx * 0.95, 0.62, 0.95]);
  }
  // open cab: dash, bench, canopy roof on posts, windscreen, wheel
  P.add(paint, G.box(1.9, 0.9, 0.06), [0, sill + 0.45, dz]);
  P.add(wood, G.box(1.9, 0.08, 1.2), [0, sill + 0.02, dz - 0.6]);
  P.add(VM.leather(0x2a1c14), G.box(1.6, 0.16, 0.45, 0.04), [0, sill + 0.5, dz - 0.75]);
  P.add(VM.leather(0x2a1c14), G.box(1.6, 0.5, 0.12, 0.04), [0, sill + 0.8, dz - 1.05]);
  for (const sx of [-1, 1]) {
    P.add(paint, G.box(0.05, 0.7, 1.1), [sx * 0.95, sill + 0.35, dz - 0.6]);
    P.add(iron, G.box(0.05, 1.3, 0.05), [sx * 0.93, sill + 1.55, dz + 0.02]);
    P.add(iron, G.box(0.05, 1.3, 0.05), [sx * 0.93, sill + 1.55, dz - 1.15]);
  }
  P.add(M("vcabroof" + (o.roofColor ?? 0x4a4a3e), { color: o.roofColor ?? 0x4a4a3e, roughness: 0.9, pattern: "planks", patScale: 5 }), G.box(2.0, 0.06, 1.5, 0.02), [0, sill + 2.22, dz - 0.55]);
  P.add(glass, G.box(1.7, 0.55, 0.01), [0, sill + 1.2, dz + 0.03]);
  for (const y of [0.92, 1.48]) P.add(iron, G.box(1.8, 0.04, 0.04), [0, sill + y, dz + 0.03]);
  P.add(wood, G.torus(0.22, 0.018, 6, 20), [-0.4, sill + 1.0, dz - 0.35], [60, 0, 0]);
  // cargo body with dropsides and a canvas tilt on hoops
  const cz0 = dz - 1.3, sideH = 0.62, cw = 2.05;
  P.add(wood, G.box(cw, 0.08, cz0 - cz1), [0, floorY, (cz0 + cz1) / 2]);
  for (const sx of [-1, 1]) P.add(wood, G.box(0.05, sideH, cz0 - cz1), [sx * cw / 2, floorY + sideH / 2, (cz0 + cz1) / 2]);
  P.add(wood, G.box(cw, sideH, 0.05), [0, floorY + sideH / 2, cz0]);
  P.add(wood, G.box(cw, sideH, 0.05), [0, floorY + sideH / 2, cz1]);
  for (const sx of [-1, 1]) for (let i = 0; i <= 5; i++) P.add(iron, G.box(0.03, sideH + 0.04, 0.05), [sx * (cw / 2 + 0.03), floorY + sideH / 2, lerp(cz0, cz1, i / 5)]);
  if (o.tilt !== false) {
    const y0 = floorY + sideH, y1 = floorY + 1.85, rad = 0.45;
    const rings = [];
    for (let i = 0; i <= 8; i++) {
      const z = lerp(cz1 + 0.02, cz0 - 0.02, i / 8), sag = i % 2 ? 0.035 : 0;
      const ring = [[-(cw / 2 + 0.01), y0 - 0.05, z]];
      for (let k = 0; k <= 18; k++) { const a = Math.PI * (1 - k / 18); ring.push([Math.cos(a) * (cw / 2 + 0.01), y1 - rad + Math.sin(a) * rad - sag * Math.sin(a), z]); }
      ring.push([cw / 2 + 0.01, y0 - 0.05, z]);
      rings.push(ring);
    }
    const tiltM = VM.canvas(o.tiltColor ?? 0x6e6a54);
    P.add(M("vtilt" + (o.tiltColor ?? 0x6e6a54), { color: o.tiltColor ?? 0x6e6a54, roughness: 0.95, hatch: 1.3, rim: 0.4, lineW: 0.8, side: THREE.DoubleSide }), loft(rings, { closed: false, flip: true }));
    const endShape = [[-cw / 2, y0 - 0.05], [cw / 2, y0 - 0.05]];
    for (let k = 0; k <= 12; k++) { const a = Math.PI * (k / 12); endShape.push([Math.cos(a) * cw / 2, y1 - rad + Math.sin(a) * rad]); }
    P.add(tiltM, faceSlab(endShape, 0.03), [0, 0, cz0 - 0.02]);
    P.add(tiltM, G.box(cw, 0.22, 0.24, 0.1), [0, y1 - 0.12, cz1 - 0.04]);
    for (const sx of [-1, 1]) for (let i = 0; i <= 8; i++) P.add(dark, G.box(0.012, 0.3, 0.012), [sx * (cw / 2 + 0.03), y0 + 0.08, lerp(cz0, cz1, i / 8)]);
  }
  // chain drive, fuel tank, tool box, headlamps
  for (const sx of [-1, 1]) { P.add(iron, G.cylX(0.16, 0.05, 16), [sx * 0.72, 0.7, -0.3]); P.add(iron, G.box(0.04, 0.12, 1.9), [sx * 0.74, 0.62, -1.3], [4, 0, 0]); }
  P.add(paint, G.cylX(0.2, 0.9, 14), [0.62, 0.95, -0.2]);
  P.add(paint, G.box(0.4, 0.3, 0.9), [-0.72, 0.92, -2.4]);
  for (const sx of [-1, 1]) drumLamp(P, brass, [sx * 0.62, 1.35, fz + 0.05], 0.1, 0.18, { top: true });
  return P;
}
// Army lorry. Options: color, tiltColor, roofColor, tilt (false: open load bed), load ("troops" | "crates" | "shells"),
//   troops (CREW key for the load, default "french"), marking (text on the tilt sides), name (radiator badge),
//   lit (headlamps), driver (CREW key / look; false for none), dust / exhaust trails, and PROPS.car's motion options.
PROPS.lorry = (p, ctx) => {
  const { fz, dz, sill, floorY, cz1 } = LORRY;
  const g = new THREE.Group();
  g.add(built("lorry:" + JSON.stringify([p.color, p.tiltColor, p.tilt, p.roofColor, p.woodColor]), () => lorryParts(p)));
  if (p.name) { const nm = labelPlane(p.name, 0.5, 0.08, { color: "#d8d0b8", font: "'Special Elite', monospace", weight: 400 }); nm.position.set(0, 1.63, fz + 0.125); g.add(nm); }
  if (p.marking && p.tilt !== false) for (const sx of [-1, 1]) { const mk = labelPlane(p.marking, 1.3, 0.34, { color: "#1c1c18", font: "'Special Elite', monospace", weight: 400 }); mk.position.set(sx * 1.045, floorY + 1.05, -1.6); mk.rotation.y = sx * Math.PI / 2; g.add(mk); }
  const wm = { tyre: VM.rubber(), rim: VM.iron(0x222222), spokes: VM.paint(p.color ?? 0x5a5c50, { grime: 0.6 }), hub: VM.iron(0x2a2a2a) };
  const wheels = [];
  for (const [x, z, R, w] of [[0.82, 1.95, 0.46, 0.12], [-0.82, 1.95, 0.46, 0.12], [0.8, -1.9, 0.5, 0.13], [-0.8, -1.9, 0.5, 0.13], [0.64, -1.9, 0.5, 0.13], [-0.64, -1.9, 0.5, 0.13]]) {
    const wg = wheel({ r: R, w, kind: "steel", spokes: 10, tyre: "solid", tyreT: 0.075 }, wm);
    wg.position.set(x, R, z); g.add(wg); wheels.push({ g: wg, R });
  }
  if (p.load === "crates" || p.load === "shells") {
    const lp = new Parts();
    if (p.load === "crates") for (let i = 0; i < 12; i++) lp.add(VM.wood(0x6a5634, 4), G.box(0.6, 0.4, 0.5, 0.01), [((i % 3) - 1) * 0.62, floorY + 0.24 + Math.floor(i / 9) * 0.4, -0.2 - (Math.floor(i / 3) % 3) * 0.6 - 0.9]);
    else for (let i = 0; i < 48; i++) lp.add(VM.brass(), G.cyl(0.075, 0.075, 0.55, 10), [((i % 8) - 3.5) * 0.2, floorY + 0.32, -0.3 - Math.floor(i / 8) * 0.45]);
    g.add(built("lorryload:" + p.load, () => lp));
  }
  if (p.load === "troops") {
    const base = CREW[p.troops] || CREW.french;
    const looks = [base, { ...base, mustache: "none" }, { ...base, beard: "short" }];
    for (let i = 0; i < 8; i++) {
      const f = bakedFigure(looks[i % 3], "sit", "far");
      const sx = i % 2 ? 1 : -1;
      f.position.set(sx * 0.62, floorY - 0.02, -0.25 - Math.floor(i / 2) * 0.72);
      f.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(f);
    }
  }
  if (p.driver !== false) { const d = bakedFigure(typeof p.driver === "object" ? p.driver : CREW[p.driver] || CREW[p.troops] || CREW.french, "sit_car"); d.position.set(-0.4, sill + 0.08, dz - 0.72); g.add(d); }
  const lit = !!p.lit;
  g.add(lamps([{ at: [0.62, 1.35, fz + 0.08], r: 0.085 }, { at: [-0.62, 1.35, fz + 0.08], r: 0.085 }], { lit, power: p.lampPower ?? 18, beamAmt: 0.22, beamLen: 12, glow: 5 }));
  g.add(lamps([{ at: [-0.8, 1.0, cz1 - 0.05], r: 0.035, red: true, back: true }], { lit, beams: false, light: false }));
  const root = new THREE.Group(); root.add(g);
  const state = travel(p, ctx, { length: 4.2, width: 1.7, round: 5 });
  applyState(root, state(0));
  const sc = p.scale ?? 1;
  if (p.scale) root.scale.setScalar(sc);
  let trail = null;
  if (p.dust || p.exhaust) {
    trail = p.dust ? new Trail({ n: 40, life: 4, rise: 0.6, spread: 2.6, grow: 1.4, size0: 200, size1: 900, color0: 0x7a6c56, color1: 0xa89a80, opacity: 0.35, seed: 11 })
      : new Trail({ n: 26, life: 2.5, rise: 0.4, spread: 0.5, size0: 40, size1: 220, color0: 0x2a2826, color1: 0x7a7874, opacity: 0.35, seed: 13 });
    root.add(trail.points);
  }
  return {
    object: root, seatParent: g, focus: [0, 1.6, 0], trail,
    seats: { driver: [-0.4, 0.93, 0.48], mate: [0.4, 0.93, 0.48], bed: [0, 1.22, -1.5] },
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      for (const w of wheels) w.g.rotation.x = s.dist / w.R;
      g.position.y = jitter(t, 2, 21) * 0.006 + (s.moving ? Math.abs(Math.sin(s.dist * 1.3)) * 0.015 : 0);
      g.rotation.x = s.moving ? Math.sin(s.dist * 0.7) * 0.006 : 0;
      if (trail) trail.update(t, c, (tb) => { const st = state(tb, true); if (p.dust && !st.moving) return null; return stateToWorld(st, p.dust ? [0, 0.3, -3.6] : [0.7, 0.5, -2.6], sc); });
    },
  };
};

// ---------------------------------------------------------------- light ambulance (Ford Model T, American Field Service)
const AMB = { dz: 0.95, bz0: 0.1, bz1: -2.45, y0: 0.82, y1: 2.35, bw: 1.62 };
function ambulanceParts(o) {
  const col = o.color ?? 0x55553e;
  const black = VM.gloss(0x141414), wingM = VM.gloss(0x141414, { side: THREE.DoubleSide }), canvas = VM.canvas(o.canvasColor ?? 0x6e6a52), wood = VM.wood(0x5a4630, 4), brass = VM.brass(), iron = VM.iron(0x161616), glass = VM.glass();
  const paint = VM.paint(col, { grime: 0.4 });
  const P = new Parts();
  const fz = 1.75, { dz, bz0, bz1, y0, y1, bw } = AMB;
  P.pair(iron, G.box(0.05, 0.1, 4.0, 0.01), [0.38, 0.6, -0.2]);
  P.add(brass, faceSlab([[-0.3, 0.62], [0.3, 0.62], [0.3, 1.2], [0.24, 1.28], [-0.24, 1.28], [-0.3, 1.2]], 0.08, { bevel: 0.012 }), [0, 0, fz + 0.04]);
  P.add(radCore(), G.box(0.48, 0.52, 0.02), [0, 0.93, fz + 0.085]);
  const bon = [];
  for (let i = 0; i <= 3; i++) bon.push(section(0.58, 0.58, { cy: 0.95, n: 20, exp: 4, top: 0.85, z: lerp(fz, dz, i / 3) }));
  P.add(black, loft(bon.reverse(), { caps: false }));
  P.add(black, G.box(1.4, 0.55, 0.05), [0, 1.0, dz]);
  P.add(VM.leather(0x2a1c14), G.box(1.3, 0.14, 0.45, 0.04), [0, 0.98, dz - 0.5]);
  P.add(glass, G.box(1.2, 0.45, 0.01), [0, 1.52, dz + 0.02]);
  P.add(iron, G.box(1.25, 0.03, 0.03), [0, 1.3, dz + 0.02]);
  P.add(wood, G.box(bw, 0.06, bz0 - bz1), [0, y0, (bz0 + bz1) / 2]);
  for (const sx of [-1, 1]) {
    P.add(canvas, G.box(0.03, y1 - y0 - 0.1, bz0 - bz1 - 0.04), [sx * bw / 2, (y0 + y1) / 2, (bz0 + bz1) / 2]);
    for (const z of [bz0, (bz0 + bz1) / 2, bz1]) P.add(wood, G.box(0.06, y1 - y0, 0.06), [sx * (bw / 2 + 0.01), (y0 + y1) / 2, z]);
    P.add(wood, G.box(0.06, 0.06, bz0 - bz1), [sx * (bw / 2 + 0.01), y0 + 0.5, (bz0 + bz1) / 2]);
  }
  P.add(canvas, G.box(bw + 0.08, 0.06, bz0 - bz1 + 1.0, 0.02), [0, y1, (bz0 + bz1) / 2 + 0.5]);
  P.add(canvas, G.box(bw, y1 - y0 - 0.9, 0.03), [0, y1 - 0.45, bz0]);
  P.add(canvas, G.box(bw, 0.35, 0.18, 0.08), [0, y1 - 0.2, bz1 - 0.05]);
  P.add(paint, G.box(bw - 0.1, 0.4, 0.05), [0, y0 + 0.25, bz1 - 0.02]);
  for (const sx of [-1, 1]) {
    const path = [[1.27 + 0.52, 0.42]];
    for (let i = 0; i <= 10; i++) { const a = lerp(8, 150, i / 10) * DEG; path.push([1.27 + Math.cos(a) * 0.46, 0.38 + Math.sin(a) * 0.44]); }
    path.push([0.75, 0.46]);
    wing(P, wingM, sx * 0.72, path, 0.22, { curl: 0.03 });
    P.add(black, G.box(0.24, 0.025, 1.2), [sx * 0.8, 0.44, 0.2]);
  }
  for (const sx of [-1, 1]) drumLamp(P, brass, [sx * 0.42, 1.08, fz + 0.02], 0.085, 0.16, { top: true });
  return P;
}
// Light field ambulance (Ford Model T with a canvas box body and red crosses). Options: color, canvasColor,
//   cross (default true), lit, driver (CREW key / look; false for none), dust, and PROPS.car's motion options.
PROPS.ambulance = (p, ctx) => {
  const { dz, bz0, bz1, bw } = AMB;
  const g = new THREE.Group();
  g.add(built("ambulance:" + JSON.stringify([p.color, p.canvasColor]), () => ambulanceParts(p)));
  if (p.cross !== false) {
    const mat = cached("redcrossmat", () => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#ddd8cc"; x.beginPath(); x.arc(64, 64, 62, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#9a1c1a"; x.fillRect(50, 18, 28, 92); x.fillRect(18, 50, 92, 28);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return inkMaterial({ color: 0xffffff, map: t, transparent: true, roughness: 0.9, hatch: 0.5, lineW: 0.3 });
    });
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat); m.position.set(sx * (bw / 2 + 0.02), 1.65, (bz0 + bz1) / 2); m.rotation.y = sx * Math.PI / 2; g.add(m); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), mat); m.position.set(0, 2.05, bz0 + 0.02); g.add(m);
  }
  const wm = { tyre: VM.rubber(), rim: VM.iron(0x1a1a1a), spokes: VM.wood(0x5a4630, 4), hub: VM.iron(0x2a2a2a) };
  const wheels = [];
  for (const [x, z] of [[0.66, 1.27], [-0.66, 1.27], [0.66, -1.27], [-0.66, -1.27]]) {
    const wg = wheel({ r: 0.38, w: 0.09, kind: "wood", spokes: 12, tyre: "pneu" }, wm);
    wg.position.set(x, 0.38, z); g.add(wg); wheels.push(wg);
  }
  if (p.driver !== false) { const d = bakedFigure(typeof p.driver === "object" ? p.driver : CREW[p.driver] || CREW.british, "sit_car"); d.position.set(-0.3, 0.52, dz - 0.5); g.add(d); }
  g.add(lamps([{ at: [0.42, 1.08, 1.8], r: 0.07 }, { at: [-0.42, 1.08, 1.8], r: 0.07 }], { lit: !!p.lit, power: p.lampPower ?? 14, beamAmt: 0.2, beamLen: 10, glow: 5 }));
  const root = new THREE.Group(); root.add(g);
  const state = travel(p, ctx, { length: 2.6, width: 1.4, round: 4 });
  applyState(root, state(0));
  const sc = p.scale ?? 1;
  if (p.scale) root.scale.setScalar(sc);
  let trail = null;
  if (p.dust) { trail = new Trail({ n: 32, life: 3.5, rise: 0.5, spread: 2.2, grow: 1.4, size0: 160, size1: 700, color0: 0x8a7a62, color1: 0xb0a288, opacity: 0.35, seed: 17 }); root.add(trail.points); }
  return {
    object: root, seatParent: g, focus: [0, 1.4, 0], trail,
    seats: { driver: [-0.3, 0.52, 0.45], mate: [0.3, 0.52, 0.45], box: [0, 0.85, -1.2] },
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      for (const w of wheels) w.rotation.x = s.dist / 0.38;
      g.position.y = jitter(t, 3, 25) * 0.005 + (s.moving ? Math.abs(Math.sin(s.dist * 1.9)) * 0.012 : 0);
      if (trail) trail.update(t, c, (tb) => { const st = state(tb, true); if (!st.moving) return null; return stateToWorld(st, [0, 0.3, -2.6], sc); });
    },
  };
};
