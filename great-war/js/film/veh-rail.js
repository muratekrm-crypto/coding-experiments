// Railways: a European 4-6-0 express locomotive (Prussian P8 type) with tender — coupled wheels,
// coupling and connecting rods, crossheads and valve gear all driven by the distance travelled —
// passenger coaches, the Tsar's saloon, the Wagons-Lits dining car (Compiègne, no. 2419 D), goods
// vans, open and flat wagons, an armoured train, whole trains following a path car by car, and track.
// Rail top is at y = 0.31 (the height the sets lay their rails at); pass y to change it.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial, inkMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { PROPS, M, textTexture } from "./props.js";
import {
  VM, Parts, built, G, sideSlab, planSlab, faceSlab, loft, section, wheel, labelPlane, labelMat, rivetRow,
  travel, applyState, stateToWorld, Trail, lamps, bakedFigure, CREW, jitter, DEG, lerp, rng, xform, mergeList,
} from "./veh-kit.js";

const RAIL = 0.31;
// ---------------------------------------------------------------- liveries
const LIVERY = {
  prussian: { body: 0x2c4234, smokebox: 0x141414, frame: 0x5a1c16, wheels: 0x5a1c16, cab: 0x2c4234, lining: 0x9a8a5a, roof: 0x1a1a1a },
  black: { body: 0x16171a, smokebox: 0x121212, frame: 0x16171a, wheels: 0x2a1a16, cab: 0x16171a, lining: 0x6a5a3a, roof: 0x141414 },
  russian: { body: 0x1e2a24, smokebox: 0x121212, frame: 0x4a1814, wheels: 0x4a1814, cab: 0x1e2a24, lining: 0x8a7a4a, roof: 0x161616 },
  french: { body: 0x2a2e30, smokebox: 0x121212, frame: 0x3a2a22, wheels: 0x3a2a22, cab: 0x2a2e30, lining: 0x7a6a4a, roof: 0x161616 },
  ottoman: { body: 0x1c1e1e, smokebox: 0x121212, frame: 0x3a1a16, wheels: 0x3a1a16, cab: 0x1c1e1e, lining: 0x6a5a3a, roof: 0x141414 },
  imperial: { body: 0x1a2438, smokebox: 0x121212, frame: 0x4a1814, wheels: 0x4a1814, cab: 0x1a2438, lining: 0xa08a4a, roof: 0x161616 },
  military: { body: 0x3e4034, smokebox: 0x1a1a1a, frame: 0x2a2a24, wheels: 0x2a2a24, cab: 0x3e4034, lining: 0x5a5a4a, roof: 0x222220 },
};
const liv = (p) => ({ ...(LIVERY[p.livery] || LIVERY.prussian), ...(p.colors || {}) });

// ---------------------------------------------------------------- locomotive wheels
// Spoked driving wheel with tyre and flange, balance weight and crank boss. Axis X; flange toward -X
// (inboard for a left-side wheel). crank: crank-pin radius (0 = none). Returns {tyre, centre} geometries.
function locoWheelGeo(R, spokes = 16, crank = 0.33, o = {}) {
  return cached(`locowheel:${R}|${spokes}|${crank}|${o.weight ?? 1}`, () => {
    const tyreW = 0.14, rimR = R - 0.07;
    const tyre = new THREE.LatheGeometry([[R - 0.08, -tyreW / 2], [R + 0.03, -tyreW / 2], [R + 0.03, -tyreW / 2 + 0.03], [R, -tyreW / 2 + 0.05], [R - 0.005, tyreW / 2], [R - 0.08, tyreW / 2], [R - 0.08, -tyreW / 2]].map(([r, y]) => new THREE.Vector2(r, y)), 40);
    tyre.rotateZ(-Math.PI / 2);
    const parts = [];
    const I = new THREE.Matrix4();
    const ring = new THREE.LatheGeometry([[rimR - 0.05, -0.05], [rimR, -0.05], [rimR, 0.05], [rimR - 0.05, 0.05], [rimR - 0.05, -0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 36);
    ring.rotateZ(-Math.PI / 2);
    parts.push({ geo: ring, matrix: I });
    const hubR = R * 0.22;
    const hub = lathe([[0, -0.1], [hubR, -0.1], [hubR * 1.05, 0], [hubR, 0.12], [hubR * 0.5, 0.16], [0, 0.16]], 16);
    hub.rotateZ(-Math.PI / 2);
    parts.push({ geo: hub, matrix: I });
    const sp = lathe([[0.034, 0], [0.03, 0.5], [0.024, 1]], 6);
    sp.scale(0.7, 1, 1);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(0, Math.cos(a) * hubR * 0.9, Math.sin(a) * hubR * 0.9), q, new THREE.Vector3(1, rimR - hubR * 0.9, 1));
      parts.push({ geo: sp, matrix: m });
    }
    if (crank > 0) {
      // balance weight opposite the crank (crank at +Y)
      const sh = new THREE.Shape();
      const a0 = (180 - 42) * DEG, a1 = (180 + 42) * DEG, r0 = hubR * 1.3, r1 = rimR - 0.03;
      for (let i = 0; i <= 12; i++) { const a = lerp(a0, a1, i / 12); const pz = Math.sin(a) * r1, py = Math.cos(a) * r1; i ? sh.lineTo(pz, py) : sh.moveTo(pz, py); }
      for (let i = 12; i >= 0; i--) { const a = lerp(a0, a1, i / 12); sh.lineTo(Math.sin(a) * r0, Math.cos(a) * r0); }
      const cw = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false });
      cw.translate(0, 0, -0.035); cw.rotateY(-Math.PI / 2);
      parts.push({ geo: cw, matrix: I });
      const boss = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14); boss.rotateZ(Math.PI / 2);
      parts.push({ geo: boss, matrix: new THREE.Matrix4().makeTranslation(0.04, crank, 0) });
      const pin = new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10); pin.rotateZ(Math.PI / 2);
      parts.push({ geo: pin, matrix: new THREE.Matrix4().makeTranslation(0.14, crank, 0) });
    }
    const centre = mergeList(parts);
    tyre.userData.cached = centre.userData.cached = true;
    return { tyre, centre };
  });
}
function locoWheel(R, spokes, crank, mats, side) {
  const { tyre, centre } = locoWheelGeo(R, spokes, crank);
  const g = new THREE.Group();
  const a = new THREE.Mesh(tyre, mats.tyre), b = new THREE.Mesh(centre, mats.centre);
  a.castShadow = b.castShadow = true; a.receiveShadow = b.receiveShadow = true;
  g.add(a, b);
  if (side < 0) g.scale.x = -1;
  return g;
}
// Plain wheelset (two spoked wheels on an axle) for coaches and wagons, one mesh.
function wheelsetGeo(R = 0.5, gauge = 1.5, spokes = 10) {
  return cached(`wheelset:${R}|${gauge}|${spokes}`, () => {
    const parts = [];
    const { tyre, centre } = locoWheelGeo(R, spokes, 0);
    for (const s of [1, -1]) { const m = new THREE.Matrix4().makeTranslation(s * gauge / 2, 0, 0).multiply(new THREE.Matrix4().makeScale(s, 1, 1)); parts.push({ geo: tyre, matrix: m }, { geo: centre, matrix: m }); }
    const ax = new THREE.CylinderGeometry(0.07, 0.07, gauge, 10); ax.rotateZ(Math.PI / 2);
    parts.push({ geo: ax, matrix: new THREE.Matrix4() });
    const g = mergeList(parts); g.userData.cached = true;
    return g;
  });
}

// ---------------------------------------------------------------- the locomotive
const LOCO = { RD: 0.875, RB: 0.5, drivers: [1.55, -0.35, -2.25], bogie: [4.25, 3.25], cylZ: 3.75, cylY: 0.98, cylX: 1.12, rc: 0.33, rodL: 2.8, front: 5.4, back: -4.5, length: 10.9 };
function locoParts(p, L) {
  const P = new Parts();
  const body = VM.gloss(L.body, { roughness: 0.2, metalness: 0.38 }), smoke = VM.paint(L.smokebox, { roughness: 0.62 }), frame = VM.paint(L.frame, { grime: 0.5 });
  const iron = VM.iron(0x1a1a1a), steel = VM.steel(0x5a5e60), brass = VM.brass(), dark = VM.dark(), cabM = VM.gloss(L.cab, { roughness: 0.2, metalness: 0.38 });
  const roof = VM.paint(L.roof, { roughness: 0.6 }), wood = VM.wood(0x3a2a1c, 5), red = VM.paint(0x5a1c16);
  const armoured = !!p.armoured;
  const armour = VM.paint(p.armourColor ?? 0x3a3c34, { grime: 0.6, roughness: 0.6, metalness: 0.3 });
  // frames and buffer beams
  P.pair(frame, G.box(0.04, 0.8, 9.6), [0.62, 0.95, 0.4]);
  P.add(red, G.box(2.9, 0.42, 0.14, 0.01), [0, 1.08, LOCO.front]);
  for (const sx of [1, -1]) {
    P.add(iron, G.cylZ(0.1, 0.36, 12), [sx * 0.875, 1.06, LOCO.front + 0.25]);
    P.add(iron, G.cylZ(0.19, 0.05, 20), [sx * 0.875, 1.06, LOCO.front + 0.45]);
  }
  P.add(iron, G.box(0.08, 0.12, 0.3), [0, 1.06, LOCO.front + 0.2]);
  P.add(iron, G.box(0.9, 0.05, 0.04), [0, 0.42, LOCO.front - 0.05]);
  // life guards / guard irons
  for (const sx of [1, -1]) P.add(iron, G.box(0.03, 0.5, 0.12), [sx * 0.72, 0.55, LOCO.front - 0.2]);
  // running boards with valances, steps
  for (const sx of [1, -1]) {
    P.add(iron, G.box(0.6, 0.04, 7.8), [sx * 1.2, 1.55, 1.45]);
    P.add(body, G.box(0.03, 0.14, 7.8), [sx * 1.5, 1.5, 1.45]);
    P.add(iron, G.box(0.3, 0.03, 0.2), [sx * 1.35, 0.72, LOCO.front - 0.3]);
    P.add(iron, G.box(0.03, 0.8, 0.03), [sx * 1.45, 1.12, LOCO.front - 0.3]);
  }
  // cylinders with valve chests, slide bars
  for (const sx of [1, -1]) {
    P.add(frame, G.cylZ(0.34, 0.95, 18), [sx * LOCO.cylX, LOCO.cylY, LOCO.cylZ]);
    P.add(steel, G.cylZ(0.36, 0.06, 18), [sx * LOCO.cylX, LOCO.cylY, LOCO.cylZ + 0.5]);
    P.add(steel, G.cylZ(0.36, 0.06, 18), [sx * LOCO.cylX, LOCO.cylY, LOCO.cylZ - 0.5]);
    P.add(frame, G.cylZ(0.2, 0.9, 14), [sx * LOCO.cylX, LOCO.cylY + 0.48, LOCO.cylZ]);
    for (const dy of [0.12, -0.12]) P.add(steel, G.box(0.06, 0.05, 1.3), [sx * (LOCO.cylX + 0.02), LOCO.cylY + dy, LOCO.cylZ - 1.15]);
    P.add(iron, G.box(0.1, 0.34, 0.08), [sx * (LOCO.cylX - 0.02), LOCO.cylY, LOCO.cylZ - 1.82]);
    // expansion link bracket
    P.add(iron, G.box(0.06, 0.5, 0.14), [sx * (LOCO.cylX - 0.05), 1.25, 0.75]);
  }
  // smokebox saddle, smokebox, door
  P.add(smoke, G.box(1.1, 0.9, 1.0), [0, 1.75, 4.35]);
  P.add(smoke, G.cylZ(0.86, 1.3, 32), [0, 2.72, 4.45]);
  P.add(smoke, lathe([[0, 0.06], [0.45, 0.05], [0.7, 0.02], [0.74, 0.0], [0.74, -0.02], [0, -0.02]], 32), [0, 2.72, 5.1], [90, 0, 0]);
  P.add(steel, G.cylZ(0.04, 0.24, 8), [0, 2.72, 5.22]);
  P.add(steel, G.box(0.36, 0.05, 0.03), [0, 2.72, 5.3]);
  for (const dy of [0.35, -0.35]) P.add(steel, G.box(0.9, 0.05, 0.02), [0.2, 2.72 + dy, 5.17]);
  // boiler barrel with bands; Belpaire firebox
  P.add(body, G.cylZ(0.8, 5.1, 32), [0, 2.72, 1.3]);
  for (const z of [3.7, 2.7, 1.7, 0.7, -0.3, -1.25]) P.add(brass, G.cylZ(0.81, 0.05, 32), [0, 2.72, z]);
  P.add(body, G.box(1.66, 1.2, 1.4, 0.18), [0, 2.95, -1.95]);
  P.add(body, G.box(1.2, 0.8, 1.4), [0, 2.0, -1.95]);
  // chimney, domes, safety valves, whistle
  P.add(smoke, lathe([[0.42, 0], [0.3, 0.1], [0.24, 0.22], [0.235, 0.72], [0.3, 0.78], [0.32, 0.86], [0.26, 0.88], [0.2, 0.84]], 24), [0, 3.4, 4.5]);
  P.add(body, lathe([[0.5, 0], [0.42, 0.12], [0.38, 0.35], [0.36, 0.52], [0.25, 0.64], [0, 0.68]], 24), [0, 3.35, 0.55]);
  P.add(body, lathe([[0.36, 0], [0.3, 0.1], [0.27, 0.3], [0.18, 0.4], [0, 0.43]], 20), [0, 3.36, 2.35]);
  for (const x of [0.12, -0.12]) P.add(brass, lathe([[0.07, 0], [0.06, 0.15], [0.08, 0.2], [0, 0.22]], 10), [x, 3.55, -1.7]);
  P.add(brass, lathe([[0.03, 0], [0.03, 0.2], [0.05, 0.22], [0.05, 0.36], [0, 0.4]], 10), [0.3, 3.55, -2.35]);
  // handrails, pipes, air pump, sand boxes
  for (const sx of [1, -1]) {
    P.add(steel, G.cylZ(0.016, 6.9, 6), [sx * 0.9, 2.95, 1.55]);
    for (let z = 4.8; z > -1.7; z -= 1.3) P.add(steel, G.box(0.1, 0.02, 0.02), [sx * 0.85, 2.95, z]);
    P.add(steel, G.cylZ(0.035, 5.2, 8), [sx * 0.78, 2.25, 1.4]);
  }
  P.add(frame, G.cyl(0.19, 0.19, 1.0, 14), [-1.2, 2.2, 1.9]);
  P.add(steel, G.cyl(0.21, 0.21, 0.06, 14), [-1.2, 2.72, 1.9]);
  P.add(body, G.box(0.36, 0.5, 0.6, 0.05), [1.2, 1.82, 0.4]);
  // cab: sides with window openings, spectacle front, curved overhanging roof
  const cz0 = -2.55, cz1 = -4.35, cy0 = 1.55, cy1 = 3.45;
  const cabSide = [[cz0, cy0], [cz0, cy1], [cz1, cy1], [cz1, cy1 - 0.6], [cz1 + 0.4, cy1 - 0.9], [cz1 + 0.4, cy0]];
  for (const sx of [1, -1]) {
    P.add(cabM, sideSlab(cabSide, 0.05), [sx * 1.45, 0, 0]);
    P.add(dark, G.box(0.02, 0.6, 0.6), [sx * 1.475, 2.95, cz0 - 0.55]);
    P.add(steel, G.box(0.03, 0.66, 0.04), [sx * 1.48, 2.95, cz0 - 0.22]);
    P.add(steel, G.box(0.03, 0.66, 0.04), [sx * 1.48, 2.95, cz0 - 0.88]);
    P.add(steel, G.box(0.03, 1.1, 0.03), [sx * 1.5, 2.1, cz1 + 0.35]);
  }
  P.add(cabM, faceSlab([[-1.45, cy0], [1.45, cy0], [1.45, cy1], [-1.45, cy1]], 0.05, { holes: [[[0.35, 2.75], [0.95, 2.75], [0.95, 3.2], [0.35, 3.2]], [[-0.95, 2.75], [-0.35, 2.75], [-0.35, 3.2], [-0.95, 3.2]]] }), [0, 0, cz0]);
  const roofShape = [];
  for (let i = 0; i <= 16; i++) { const a = lerp(20, 160, i / 16) * DEG; roofShape.push([Math.cos(a) * 1.72, 2.93 + Math.sin(a) * 1.28]); }
  for (let i = 16; i >= 0; i--) { const a = lerp(20, 160, i / 16) * DEG; roofShape.push([Math.cos(a) * 1.66, 2.93 + Math.sin(a) * 1.22]); }
  P.add(roof, faceSlab(roofShape, 2.2), [0, 0, (cz0 + cz1) / 2 - 0.05]);
  P.add(wood, G.box(2.8, 0.05, 1.9), [0, cy0, (cz0 + cz1) / 2]);
  // firebox door (glows at night) and back-head gauges
  P.add(steel, G.box(0.9, 0.9, 0.04), [0, 2.45, cz0 - 0.08]);
  for (const x of [-0.3, 0.3]) P.add(brass, G.cylZ(0.06, 0.03, 12), [x, 3.1, cz0 - 0.1]);
  // rear drag beam
  P.add(red, G.box(2.6, 0.36, 0.12), [0, 1.08, LOCO.back]);
  // front lamps (German: two on the buffer beam, one at the chimney)
  for (const x of [0.62, -0.62]) { P.add(dark, G.box(0.2, 0.24, 0.18, 0.02), [x, 1.42, LOCO.front - 0.02]); P.add(iron, G.cyl(0.04, 0.06, 0.08, 8), [x, 1.58, LOCO.front - 0.02]); }
  P.add(dark, G.box(0.2, 0.24, 0.18, 0.02), [0, 3.72, 5.02]);
  if (armoured) {
    // armoured shell over boiler and cab: riveted plates, vision slits
    const shell = [];
    for (const [z, h] of [[5.3, 3.3], [3.6, 3.6], [-1.3, 3.8], [-2.5, 4.0]]) shell.push(section(3.0, h - 1.5, { cy: (h + 1.5) / 2, n: 20, exp: 6, top: 0.72, z }));
    shell.reverse();
    P.add(armour, loft(shell, { caps: true }));
    P.add(armour, G.box(3.1, 2.8, 2.2, 0.05), [0, 2.95, (cz0 + cz1) / 2]);
    for (const sx of [1, -1]) {
      P.add(dark, G.box(0.02, 0.06, 0.5), [sx * 1.56, 3.4, -3.2]);
      P.add(armour, G.box(0.04, 1.0, 9.6), [sx * 1.52, 0.98, 0.4]);
      for (let k = 0; k < 4; k++) rivetRow(P, VM.rivet(0x3a3c34), [sx * 1.56, 3.95 - k * 0.8, -2.35], [sx * 1.56, 3.95 - k * 0.8, -4.3], 8, [sx, 0, 0], 0.022);
      rivetRow(P, VM.rivet(0x3a3c34), [sx * 1.55, 1.45, 5.0], [sx * 1.55, 1.45, -4.2], 26, [sx, 0, 0], 0.022);
    }
  }
  return P;
}
// Rods: coupling rods (per side), connecting rod, piston rod + crosshead, eccentric and radius rods.
function locoRods(mats) {
  const g = new THREE.Group();
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
  const sides = [1, -1].map((sx) => ({
    sx,
    coupling: mk(cached("couprod", () => { const b = new THREE.BoxGeometry(0.07, 0.13, 3.9); return b; }), mats.rod),
    conn: mk(cached("connrod", () => { const b = new THREE.BoxGeometry(0.07, 0.15, 1); return b; }), mats.rod),
    piston: mk(cached("pistonrod", () => { const b = new THREE.CylinderGeometry(0.04, 0.04, 1, 8); b.rotateX(Math.PI / 2); return b; }), mats.rod),
    cross: mk(cached("crosshead", () => new THREE.BoxGeometry(0.16, 0.2, 0.3)), mats.steel),
    ecc: mk(cached("eccrod", () => new THREE.BoxGeometry(0.05, 0.07, 1)), mats.rod),
    radius: mk(cached("radrod", () => new THREE.BoxGeometry(0.05, 0.06, 1)), mats.rod),
    link: mk(cached("explink", () => { const t = new THREE.TorusGeometry(0.22, 0.03, 4, 10, Math.PI * 0.6); t.rotateY(Math.PI / 2); return t; }), mats.steel),
  }));
  const place = (m, x, a, b) => { // rod mesh (unit length along Z) between points a, b in (z, y)
    const dz = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dz, dy);
    m.position.set(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
    m.rotation.set(-Math.atan2(dy, dz), 0, 0);
    m.scale.set(1, 1, len);
  };
  return {
    g,
    update(theta) {
      for (const s of sides) {
        const th = theta + (s.sx > 0 ? 0 : Math.PI / 2);
        const pinZ = (zA) => zA + LOCO.rc * Math.sin(th), pinY = LOCO.RD + LOCO.rc * Math.cos(th);
        const x = s.sx * 1.02, xo = s.sx * 1.1;
        s.coupling.position.set(x, pinY, (LOCO.drivers[0] + LOCO.drivers[2]) / 2 + LOCO.rc * Math.sin(th));
        const pin = [pinZ(LOCO.drivers[1]), pinY];
        const dy = LOCO.cylY - pin[1];
        const chZ = pin[0] + Math.sqrt(Math.max(0.01, LOCO.rodL * LOCO.rodL - dy * dy));
        place(s.conn, xo, pin, [chZ, LOCO.cylY]);
        s.cross.position.set(s.sx * (LOCO.cylX + 0.02), LOCO.cylY, chZ);
        place(s.piston, s.sx * LOCO.cylX, [chZ, LOCO.cylY], [LOCO.cylZ - 0.3, LOCO.cylY]);
        // return crank → eccentric rod → expansion link; radius rod to the valve spindle
        const ret = [pin[0] + 0.2 * Math.sin(th + Math.PI / 2), pin[1] + 0.2 * Math.cos(th + Math.PI / 2)];
        const linkY = 1.25 + 0.14 * Math.sin(th + Math.PI / 2);
        place(s.ecc, s.sx * 1.16, ret, [0.75, linkY]);
        s.link.position.set(s.sx * 1.1, 1.25, 0.75);
        s.link.rotation.x = 0.25 * Math.sin(th + Math.PI / 2);
        place(s.radius, s.sx * 1.14, [0.75, linkY + 0.1], [LOCO.cylZ - 0.55, LOCO.cylY + 0.48]);
      }
    },
  };
}

// ---------------------------------------------------------------- tender
const TENDER = { length: 7.0, axles: [-2.0, 0, 2.0], R: 0.5 };
function tenderParts(p, L) {
  const P = new Parts();
  const body = VM.gloss(L.body, { roughness: 0.2, metalness: 0.38 }), frame = VM.paint(L.frame, { grime: 0.5 }), iron = VM.iron(0x1a1a1a), steel = VM.steel(0x5a5e60), red = VM.paint(0x5a1c16);
  const h = TENDER.length / 2;
  P.pair(frame, G.box(0.05, 0.6, TENDER.length - 0.2), [0.7, 0.95, 0]);
  P.add(body, G.box(2.9, 1.7, TENDER.length - 0.5, 0.06), [0, 2.1, -0.1]);
  P.add(body, G.box(3.0, 0.08, TENDER.length - 0.4), [0, 3.0, -0.1]);
  // coal space: flared top plates, coal heap
  for (const sx of [1, -1]) P.add(body, G.box(0.05, 0.45, TENDER.length - 2.2), [sx * 1.45, 3.2, 0.6], [0, 0, sx * -10]);
  const coal = cached("coalheap", () => {
    const g = new THREE.PlaneGeometry(2.6, TENDER.length - 2.4, 18, 22); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, r = rng(4);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); const edge = Math.max(Math.abs(x) / 1.3, Math.abs(z) / ((TENDER.length - 2.4) / 2)); pos.setY(i, (1 - edge * edge) * 0.45 + (r() - 0.5) * 0.09); }
    g.computeVertexNormals(); return g;
  });
  P.add(M("coal", { color: 0x121214, roughness: 0.4, metalness: 0.3, hatch: 1.6, lineW: 0.5 }), coal, [0, 3.0, 0.6]);
  // front: coal hole, toolboxes, water filler at the back
  P.add(body, G.box(2.9, 1.0, 0.06), [0, 3.3, h - 1.0]);
  for (const sx of [1, -1]) P.add(body, G.box(0.7, 0.35, 0.5, 0.03), [sx * 0.95, 3.2, h - 0.6]);
  P.add(steel, G.cyl(0.25, 0.25, 0.2, 14), [0, 3.12, -h + 1.0]);
  // axle boxes, springs, buffers, lamps, steps and handrails
  for (const z of TENDER.axles) for (const sx of [1, -1]) {
    P.add(iron, G.box(0.18, 0.3, 0.3), [sx * 0.78, TENDER.R + 0.08, z]);
    P.add(steel, G.box(0.1, 0.06, 1.0), [sx * 0.8, TENDER.R + 0.3, z]);
  }
  P.add(red, G.box(2.7, 0.38, 0.12), [0, 1.08, -h]);
  for (const sx of [1, -1]) {
    P.add(iron, G.cylZ(0.1, 0.36, 12), [sx * 0.875, 1.06, -h - 0.2]);
    P.add(iron, G.cylZ(0.19, 0.05, 20), [sx * 0.875, 1.06, -h - 0.4]);
    P.add(steel, G.box(0.03, 1.4, 0.03), [sx * 1.48, 1.9, h - 0.25]);
    P.add(steel, G.box(0.03, 1.4, 0.03), [sx * 1.48, 1.9, -h + 0.3]);
  }
  return P;
}

// ---------------------------------------------------------------- coaches and wagons
// Coach kinds: "passenger" (compartment coach, 3rd class, green), "corridor" (corridor coach),
// "saloon" / "imperial" (the Tsar's dark blue saloon with end balconies), "dining" (Wagons-Lits
// 2419 D, teak), "sleeper" (Wagons-Lits teak sleeping car). Goods: "van" (covered, with a brakeman's
// hut), "troop" (French "Hommes 40 Chevaux 8" van), "open", "flat" (+ gun), "tank", "armoured".
const CARS = {
  passenger: { L: 14.0, bogie: 4.8, R: 0.5, h: 3.9, roof: "arc", color: 0x2e3a30, windows: "compartment", ends: "plain" },
  corridor: { L: 18.5, bogie: 6.6, R: 0.5, h: 4.0, roof: "clerestory", color: 0x2e3a30, windows: "corridor", ends: "gangway" },
  saloon: { L: 18.0, bogie: 6.4, R: 0.5, h: 4.05, roof: "clerestory", color: 0x1a2438, windows: "saloon", ends: "balcony", lining: 0xa08a4a },
  imperial: { L: 20.0, bogie: 7.2, R: 0.5, h: 4.1, roof: "clerestory", color: 0x18223a, windows: "saloon", ends: "balcony", lining: 0xb09a52, crest: true },
  dining: { L: 23.45, bogie: 8.1, R: 0.5, h: 4.1, roof: "arc", color: 0x46291a, teak: true, windows: "dining", ends: "gangway", lining: 0xc0a050, wl: true, bogie6: true },
  sleeper: { L: 22.0, bogie: 7.7, R: 0.5, h: 4.1, roof: "arc", color: 0x46291a, teak: true, windows: "sleeper", ends: "gangway", lining: 0xc0a050, wl: true, bogie6: true },
  van: { L: 8.6, axles: [-2.3, 2.3], R: 0.5, h: 3.75, roof: "arc", color: 0x5a3a2a, goods: true, hut: true },
  troop: { L: 8.6, axles: [-2.3, 2.3], R: 0.5, h: 3.75, roof: "arc", color: 0x4a4a42, goods: true },
  open: { L: 8.6, axles: [-2.3, 2.3], R: 0.5, h: 2.35, color: 0x5a3e2a, goods: true, open: true },
  flat: { L: 10.0, axles: [-3.0, 3.0], R: 0.5, h: 1.35, color: 0x3a3028, goods: true, flat: true },
  tank: { L: 8.0, axles: [-2.2, 2.2], R: 0.5, h: 3.5, color: 0x1e1e1e, goods: true, tank: true },
  armoured: { L: 10.5, axles: [-3.2, 3.2], R: 0.5, h: 3.4, color: 0x3a3c34, goods: true, armoured: true },
};
function coachParts(kind, p) {
  const C = CARS[kind];
  const P = new Parts();
  const L = C.L, hl = L / 2 - 0.35, W = 2.9, hw = W / 2;
  const y0 = 1.15, y1 = C.h - 0.55;
  const iron = VM.iron(0x1a1a1a), steel = VM.steel(0x5a5e60), dark = VM.dark(), brass = VM.brass(), red = VM.paint(0x4a1a16);
  const bodyM = C.teak ? VM.teak(p.color ?? C.color) : C.goods ? VM.wood(p.color ?? C.color, 3) : VM.paint(p.color ?? C.color, { roughness: 0.35, metalness: 0.15, pattern: "panels", patScale: 1.6 });
  const roofM = VM.paint(0x2a2a2a, { roughness: 0.75 });
  const lining = VM.paint(C.lining ?? 0x7a6a4a, { roughness: 0.3, metalness: 0.5 });
  const lit = !!p.lit;
  const winM = lit ? glowMaterial(0xffc27a, 1.6) : VM.glass();
  // underframe, headstocks, buffers, couplings, trusses
  P.pair(iron, G.box(0.08, 0.3, L - 0.3), [1.0, 0.98, 0]);
  for (const s of [1, -1]) {
    P.add(C.goods ? iron : red, G.box(2.8, 0.34, 0.12), [0, 1.06, s * (L / 2 - 0.1)]);
    for (const sx of [1, -1]) { P.add(iron, G.cylZ(0.09, 0.34, 12), [sx * 0.875, 1.06, s * (L / 2 + 0.12)]); P.add(iron, G.cylZ(0.18, 0.05, 18), [sx * 0.875, 1.06, s * (L / 2 + 0.3)]); }
    P.add(iron, G.box(0.08, 0.1, 0.3), [0, 1.06, s * (L / 2 + 0.1)]);
  }
  if (!C.goods) for (const sx of [1, -1]) { P.add(iron, G.box(0.04, 0.04, L * 0.5), [sx * 0.7, 0.66, 0]); P.add(iron, G.box(0.04, 0.34, 0.04), [sx * 0.7, 0.83, L * 0.25]); P.add(iron, G.box(0.04, 0.34, 0.04), [sx * 0.7, 0.83, -L * 0.25]); }
  // bogies (frames only; wheelsets are separate meshes) or axle guards
  const bz = C.bogie ? [C.bogie, -C.bogie] : [];
  for (const z of bz) for (const sx of [1, -1]) {
    P.add(iron, G.box(0.08, 0.28, C.bogie6 ? 3.8 : 2.6), [sx * 0.86, 0.72, z]);
    P.add(steel, G.box(0.1, 0.06, 1.2), [sx * 0.9, 0.95, z]);
  }
  if (C.axles) for (const z of C.axles) for (const sx of [1, -1]) { P.add(iron, G.box(0.1, 0.5, 0.5), [sx * 0.86, 0.72, z]); P.add(steel, G.box(0.1, 0.07, 1.4), [sx * 0.9, 1.02, z]); }
  if (C.open || C.flat) {
    P.add(C.flat ? VM.wood(0x4a3a2a, 4) : bodyM, G.box(W, 0.1, L - 0.3), [0, y0, 0]);
    if (C.open) {
      for (const sx of [1, -1]) P.add(bodyM, G.box(0.06, 1.0, L - 0.3), [sx * hw, y0 + 0.5, 0]);
      for (const s of [1, -1]) P.add(bodyM, G.box(W, 1.0, 0.06), [0, y0 + 0.5, s * (L / 2 - 0.18)]);
      for (const sx of [1, -1]) for (let i = 0; i < 7; i++) P.add(iron, G.box(0.03, 1.02, 0.08), [sx * (hw + 0.03), y0 + 0.5, -L / 2 + 0.6 + i * (L - 1.2) / 6]);
      for (const sx of [1, -1]) P.add(iron, G.box(0.03, 1.02, 0.08), [sx * (hw + 0.03), y0 + 0.5, 0]);
    } else for (const sx of [1, -1]) for (let i = 0; i < 5; i++) P.add(iron, G.box(0.06, 0.5, 0.06), [sx * (hw - 0.04), y0 + 0.3, -L / 2 + 1 + i * (L - 2) / 4]);
    return P;
  }
  if (C.tank) {
    P.add(bodyM, G.box(W - 0.2, 0.1, L - 0.4), [0, y0, 0]);
    P.add(VM.paint(p.color ?? C.color, { roughness: 0.5 }), G.cylZ(1.1, L - 1.4, 24), [0, y0 + 1.15, 0]);
    for (const s of [1, -1]) P.add(VM.paint(p.color ?? C.color, { roughness: 0.5 }), G.sphere(1.1, 20, 10), [0, y0 + 1.15, s * (L / 2 - 0.7)], [0, 0, 0], [1, 1, 0.25]);
    P.add(steel, G.cyl(0.35, 0.35, 0.4, 14), [0, y0 + 2.35, 0]);
    return P;
  }
  // body sides / ends / roof
  const bodyH = y1 - y0;
  if (C.armoured) {
    const arm = VM.paint(p.color ?? C.color, { grime: 0.6, roughness: 0.55, metalness: 0.3 });
    const prof = [[-hl, y0], [-hl, y1 - 0.4], [-hl + 0.6, y1], [hl - 0.6, y1], [hl, y1 - 0.4], [hl, y0]];
    P.add(arm, sideSlab(prof, W + 0.1, { bevel: 0.02 }));
    for (const sx of [1, -1]) {
      for (let i = 0; i < 7; i++) P.add(dark, G.box(0.02, 0.08, 0.3), [sx * (hw + 0.06), y0 + 1.2, -hl + 1.0 + i * (2 * hl - 2) / 6]);
      for (let k = 0; k < 3; k++) rivetRow(P, VM.rivet(0x3a3c34), [sx * (hw + 0.07), y0 + 0.25 + k * 0.7, -hl + 0.1], [sx * (hw + 0.07), y0 + 0.25 + k * 0.7, hl - 0.1], 24, [sx, 0, 0], 0.022);
    }
    // gun turret at one end, observation cupola
    P.add(arm, G.cyl(0.95, 1.0, 0.9, 20), [0, y1 + 0.45, hl - 2.2]);
    P.add(arm, G.cyl(0.8, 0.95, 0.25, 20), [0, y1 + 1.0, hl - 2.2]);
    P.add(VM.steel(0x2a2c28), G.cylZ(0.07, 2.1, 10), [0, y1 + 0.55, hl - 0.6]);
    P.add(arm, G.cyl(0.4, 0.45, 0.5, 14), [0, y1 + 0.25, -hl + 2.0]);
    return P;
  }
  const flatTop = C.roof === "clerestory" ? y1 : y1;
  const side = [[-hl, y0], [-hl, flatTop], [hl, flatTop], [hl, y0]];
  const holes = [];
  const wins = [];
  const nW = C.windows;
  if (nW === "compartment") { const n = Math.round((2 * hl - 1) / 1.9); for (let i = 0; i < n; i++) { const zc = -hl + 0.95 + i * ((2 * hl - 1.9) / Math.max(1, n - 1)); wins.push([zc - 0.33, zc + 0.33, y0 + 1.0, y0 + 1.85]); } }
  else if (nW === "corridor") { const n = Math.round((2 * hl - 2.4) / 1.35); for (let i = 0; i < n; i++) { const zc = -hl + 1.6 + i * ((2 * hl - 3.2) / Math.max(1, n - 1)); wins.push([zc - 0.45, zc + 0.45, y0 + 1.05, y0 + 1.9]); } }
  else if (nW === "saloon") { const n = Math.round((2 * hl - 3.2) / 1.5); for (let i = 0; i < n; i++) { const zc = -hl + 2.0 + i * ((2 * hl - 4.0) / Math.max(1, n - 1)); wins.push([zc - 0.5, zc + 0.5, y0 + 1.0, y0 + 1.95]); } }
  else if (nW === "dining") { const n = 10; for (let i = 0; i < n; i++) { const zc = -hl + 3.1 + i * ((2 * hl - 5.4) / (n - 1)); wins.push([zc - 0.58, zc + 0.58, y0 + 0.95, y0 + 2.0]); } wins.push([hl - 1.7, hl - 1.1, y0 + 1.3, y0 + 1.95]); }
  else if (nW === "sleeper") { const n = 11; for (let i = 0; i < n; i++) { const zc = -hl + 2.6 + i * ((2 * hl - 5.2) / (n - 1)); wins.push([zc - 0.4, zc + 0.4, y0 + 1.05, y0 + 1.95]); } }
  if (!C.goods) for (const [a, b, c, d] of wins) holes.push([[a, c], [b, c], [b, d], [a, d]]);
  for (const sx of [1, -1]) {
    const s = new THREE.Shape(); side.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
    for (const h of holes) { const hp = new THREE.Path(); h.forEach(([z, y], i) => (i ? hp.lineTo(z, y) : hp.moveTo(z, y))); s.holes.push(hp); }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 2 });
    g.translate(0, 0, -0.03); g.rotateY(-Math.PI / 2);
    P.add(bodyM, g, [sx * (hw - 0.03), 0, 0]);
    // glazing and window frames, set back in the openings
    for (const [a, b, c, d] of wins) {
      if (C.goods) continue;
      P.add(winM, G.box(0.02, d - c, b - a), [sx * (hw - 0.06), (c + d) / 2, (a + b) / 2]);
      P.add(lining, G.box(0.02, 0.025, b - a + 0.06), [sx * (hw + 0.005), d + 0.02, (a + b) / 2]);
      P.add(lining, G.box(0.02, 0.025, b - a + 0.06), [sx * (hw + 0.005), c - 0.02, (a + b) / 2]);
    }
    // waist and cant lining
    P.add(lining, G.box(0.015, 0.03, 2 * hl), [sx * (hw + 0.005), y0 + 0.85, 0]);
    P.add(lining, G.box(0.015, 0.03, 2 * hl), [sx * (hw + 0.005), y1 - 0.12, 0]);
    // doors: compartment coaches have a door per compartment with a handle and grab rails
    if (nW === "compartment") for (const [a, b] of wins) { P.add(dark, G.box(0.012, bodyH - 0.1, 0.012), [sx * (hw + 0.004), (y0 + y1) / 2, a - 0.1]); P.add(dark, G.box(0.012, bodyH - 0.1, 0.012), [sx * (hw + 0.004), (y0 + y1) / 2, b + 0.1]); P.add(brass, G.box(0.03, 0.02, 0.08), [sx * (hw + 0.02), y0 + 1.1, b]); }
    // footboards
    if (!C.goods) P.add(VM.wood(0x2a2218, 5), G.box(0.25, 0.04, 2 * hl - 0.6), [sx * (hw + 0.1), 0.78, 0]);
    // goods van: vertical planks, diagonal iron bracing, sliding door
    if (C.goods) {
      P.add(iron, G.box(0.04, 0.1, 2 * hl), [sx * (hw + 0.02), y0 + 0.05, 0]);
      P.add(iron, G.box(0.04, 0.08, 2 * hl), [sx * (hw + 0.02), y1 - 0.05, 0]);
      for (const z of [-hl, -hl / 2, hl / 2, hl]) P.add(iron, G.box(0.04, bodyH, 0.1), [sx * (hw + 0.02), (y0 + y1) / 2, z]);
      for (const zc of [-hl * 0.75, hl * 0.75]) P.add(iron, G.box(0.03, Math.hypot(bodyH, hl / 2) * 0.95, 0.08), [sx * (hw + 0.025), (y0 + y1) / 2, zc], [Math.atan2(hl / 2, bodyH) / DEG * (zc > 0 ? 1 : -1), 0, 0]);
      P.add(VM.wood(p.color ?? C.color, 3), G.box(0.05, bodyH - 0.1, 1.9), [sx * (hw + 0.06), (y0 + y1) / 2 + 0.02, 0.0]);
      P.add(iron, G.box(0.05, 0.06, 4.2), [sx * (hw + 0.08), y1 + 0.02, 0]);
      for (const z of [-0.95, 0.95]) P.add(iron, G.box(0.03, bodyH - 0.1, 0.06), [sx * (hw + 0.09), (y0 + y1) / 2, z]);
    }
  }
  // ends: plain, gangway bellows, or open balconies with railings (Russian saloons)
  for (const s of [1, -1]) {
    const endZ = s * hl;
    P.add(bodyM, G.box(W, bodyH, 0.06), [0, (y0 + y1) / 2, endZ]);
    if (C.ends === "gangway") { P.add(M("bellows", { color: 0x1a1a1a, roughness: 0.9, pattern: "planks", patScale: 14 }), G.box(1.1, 2.1, 0.3, 0.03), [0, y0 + 1.1, endZ + s * 0.18]); }
    if (C.ends === "balcony") {
      P.add(VM.wood(0x2a2218, 5), G.box(W - 0.1, 0.06, 0.7), [0, y0 + 0.02, endZ + s * 0.35]);
      for (const x of [-1.3, -0.9, 0.9, 1.3]) P.add(steel, G.box(0.03, 1.0, 0.03), [x, y0 + 0.5, endZ + s * 0.68]);
      P.add(steel, G.box(W - 0.1, 0.04, 0.04), [0, y0 + 1.0, endZ + s * 0.68]);
      P.add(steel, G.box(0.04, 0.04, 0.7), [1.4, y0 + 1.0, endZ + s * 0.35]);
      P.add(steel, G.box(0.04, 0.04, 0.7), [-1.4, y0 + 1.0, endZ + s * 0.35]);
      P.add(dark, G.box(0.85, 1.9, 0.02), [0, y0 + 0.97, endZ + s * 0.04]);
    }
  }
  // roof: plain arc or clerestory; roof lamps / torpedo ventilators; brakeman's hut on vans
  const roofArc = (w, rise, y, z0, z1) => {
    const sh = [];
    for (let i = 0; i <= 16; i++) { const a = lerp(0, 180, i / 16) * DEG; sh.push([Math.cos(a) * w / 2, y + Math.sin(a) * rise]); }
    return faceSlab(sh, z1 - z0);
  };
  const rw = W + 0.1;
  if (C.roof === "clerestory") {
    P.add(roofM, roofArc(rw, 0.22, y1, -hl, hl), [0, 0, 0]);
    P.add(bodyM, G.box(1.3, 0.34, 2 * hl - 1.6), [0, y1 + 0.34, 0]);
    for (let i = 0; i < Math.floor((2 * hl - 2) / 0.9); i++) for (const sx of [1, -1]) P.add(winM, G.box(0.02, 0.18, 0.5), [sx * 0.66, y1 + 0.34, -hl + 1.2 + i * 0.9]);
    P.add(roofM, roofArc(1.5, 0.12, y1 + 0.5, -hl + 0.7, hl - 0.7), [0, 0, 0]);
  } else P.add(roofM, roofArc(rw, C.goods ? 0.28 : 0.42, y1, -hl, hl), [0, 0, 0]);
  if (!C.goods) for (let i = 0; i < Math.floor(L / 2.4); i++) P.add(steel, G.cyl(0.1, 0.13, 0.16, 10), [0, (C.roof === "clerestory" ? y1 + 0.62 : y1 + 0.46), -hl + 1.4 + i * 2.4]);
  if (C.hut) {
    const hz = -hl - 0.1;
    P.add(bodyM, G.box(1.6, 1.3, 1.1), [0.35, y1 + 0.55, hz + 0.6]);
    P.add(roofM, G.box(1.8, 0.08, 1.3), [0.35, y1 + 1.24, hz + 0.6]);
    P.add(dark, G.box(0.5, 0.4, 0.02), [0.35, y1 + 0.7, hz + 1.16]);
  }
  // Wagons-Lits: brass emblem; imperial crest
  if (C.wl || C.crest) for (const sx of [1, -1]) P.add(brass, G.cylX(0.26, 0.03, 20), [sx * (hw + 0.02), y0 + 0.5, 0]);
  return P;
}
// Lettering planes for coaches (Wagons-Lits friezes, "HOMMES 40 CHEVAUX 8", class numerals).
function coachLabels(kind, p) {
  const C = CARS[kind];
  const g = new THREE.Group();
  const hw = 1.45, y0 = 1.15, y1 = C.h - 0.55;
  const add = (text, w, h, y, z, o) => { for (const sx of [1, -1]) { const m = labelPlane(text, w, h, o); m.position.set(sx * (hw + 0.012), y, z); m.rotation.y = sx * Math.PI / 2; g.add(m); } };
  if (C.wl) {
    add("COMPAGNIE INTERNATIONALE DES WAGONS-LITS", 12.5, 0.22, y1 - 0.26, 0, { color: "#d8b860", font: "'IM Fell English', Georgia, serif", weight: 600, tw: 2048, th: 64 });
    add("ET DES GRANDS EXPRESS EUROPÉENS", 9.5, 0.17, y0 + 0.2, 0, { color: "#d8b860", font: "'IM Fell English', Georgia, serif", weight: 600, tw: 2048, th: 64 });
    add(kind === "dining" ? "VOITURE-RESTAURANT" : "VOITURE-LITS", 3.6, 0.18, y0 + 0.74, -5.5, { color: "#d8b860", font: "'IM Fell English', Georgia, serif", weight: 600 });
    add(String(p.number ?? (kind === "dining" ? "2419 D" : "3309")), 1.3, 0.2, y0 + 0.74, 5.5, { color: "#d8b860", font: "'IM Fell English', Georgia, serif", weight: 600 });
  }
  if (kind === "troop") add("HOMMES 40  CHEVAUX 8", 2.8, 0.28, y0 + 1.95, -2.5, { color: "#e0dccc", font: "'Special Elite', monospace", weight: 400 });
  if (kind === "passenger" || kind === "corridor") add(String(p.class ?? "3"), 0.3, 0.3, y0 + 0.6, 0, { color: "#c8b878", font: "'IM Fell English', Georgia, serif" });
  if (p.sign) add(p.sign, Math.min(8, p.sign.length * 0.32 + 1), 0.5, y1 + 0.02 - 0.3, 0, { bg: "#3a2a1a", color: "#d8c080" });
  if (p.marking) add(p.marking, Math.min(6, p.marking.length * 0.26 + 0.6), 0.34, y0 + 1.6, 2.4, { color: "#e0dccc", font: "'Special Elite', monospace", weight: 400 });
  return g;
}

// ---------------------------------------------------------------- car / loco factories (unplaced)
// Each returns { g: Group (origin at rail level under the centre), length, update(t, dist) , wheels }
function makeLoco(p) {
  const L = liv(p);
  const g = new THREE.Group();
  const body = built("loco:" + JSON.stringify([p.livery, p.colors, !!p.armoured, p.armourColor]), () => locoParts(p, L));
  g.add(body);
  const mats = { tyre: VM.steel(0x6a6c6c), centre: VM.paint(L.wheels, { grime: 0.4 }), rod: VM.steel(0x7a7c7a), steel: VM.steel(0x5a5e60) };
  const drivers = [], bogies = [];
  for (const z of LOCO.drivers) for (const sx of [1, -1]) {
    const w = locoWheel(LOCO.RD, 16, z === LOCO.drivers[1] ? LOCO.rc : LOCO.rc, mats, sx);
    w.position.set(sx * 0.75, LOCO.RD, z);
    g.add(w); drivers.push({ w, sx });
  }
  for (const z of LOCO.bogie) for (const sx of [1, -1]) {
    const w = locoWheel(LOCO.RB, 10, 0, mats, sx);
    w.position.set(sx * 0.75, LOCO.RB, z); g.add(w); bogies.push({ w, sx });
  }
  const rods = locoRods(mats);
  g.add(rods.g);
  if (p.number !== false) {
    const n = labelPlane(String(p.number ?? "P8 2419"), 0.62, 0.15, { bg: "#141414", color: "#b8a878", font: "'Special Elite', monospace", weight: 400, border: "#8a7a4a" });
    n.position.set(0, 3.25, 5.15); g.add(n);
  }
  // lamps and firebox glow
  const lit = !!p.lit;
  g.add(lamps([{ at: [0.62, 1.42, LOCO.front + 0.08], r: 0.07 }, { at: [-0.62, 1.42, LOCO.front + 0.08], r: 0.07 }, { at: [0, 3.72, 5.12], r: 0.07, noBeam: true }], { lit, beamLen: 30, beamR: 3.2, beamAmt: 0.28, power: 60, range: 60, glow: 9 }));
  let fire = null;
  if (p.firebox ?? lit) {
    const fb = new THREE.Mesh(G.box(0.5, 0.36, 0.02), glowMaterial(0xff8a3a, 5));
    fb.position.set(0, 2.45, -2.66); fb.rotation.y = Math.PI; fb.layers.set(1); g.add(fb);
    fire = new THREE.PointLight(0xff8a40, 6, 7, 1.6); fire.position.set(0, 2.6, -3.2); g.add(fire);
  }
  if (p.crew !== false) for (const [x, look] of [[0.6, CREW[p.crew] || CREW.chauffeur], [-0.7, { coat: "#2a2a2a", skirt: "jacket", hat: "flatcap", mustache: "full" }]]) { const f = bakedFigure(typeof p.crew === "object" ? p.crew : look, "stand", "far"); f.position.set(x, 1.57, -3.5); f.rotation.y = x > 0 ? 0.6 : -0.6; f.scale.setScalar(0.98); g.add(f); }
  return {
    g, front: LOCO.front + 0.47, back: -LOCO.back + 0.12, halfWheelbase: 3.3, chimney: [0, 4.3, 4.5],
    update(t, dist) {
      const th = dist / LOCO.RD;
      for (const d of drivers) d.w.rotation.x = th + (d.sx < 0 ? Math.PI / 2 : 0);
      const tb = dist / LOCO.RB;
      for (const b of bogies) b.w.rotation.x = tb;
      rods.update(th);
      if (fire) fire.intensity = 6 * (0.8 + 0.2 * Math.sin(t * 13.3) * Math.sin(t * 5.1));
    },
  };
}
function makeTender(p) {
  const L = liv(p);
  const g = new THREE.Group();
  g.add(built("tender:" + JSON.stringify([p.livery, p.colors]), () => tenderParts(p, L)));
  const mats = { tyre: VM.steel(0x6a6c6c), centre: VM.paint(L.wheels, { grime: 0.4 }) };
  const ws = [];
  for (const z of TENDER.axles) { const m = new THREE.Mesh(wheelsetGeo(TENDER.R, 1.5, 10), mats.centre); m.position.set(0, TENDER.R, z); m.castShadow = true; g.add(m); ws.push(m); }
  return { g, front: TENDER.length / 2, back: TENDER.length / 2 + 0.42, halfWheelbase: 2.0, update(t, dist) { for (const w of ws) w.rotation.x = dist / TENDER.R; } };
}
function makeCar(kind, p) {
  const C = CARS[kind] || CARS.passenger;
  const g = new THREE.Group();
  g.add(built("railcar:" + kind + JSON.stringify([p.color, !!p.lit]), () => coachParts(kind, p)));
  g.add(coachLabels(kind, p));
  const mat = VM.paint(0x2a1a16, { grime: 0.4 });
  const ws = [];
  const axles = C.axles || (C.bogie6 ? [C.bogie - 1.4, C.bogie, C.bogie + 1.4, -C.bogie - 1.4, -C.bogie, -C.bogie + 1.4] : [C.bogie - 1.0, C.bogie + 1.0, -C.bogie - 1.0, -C.bogie + 1.0]);
  for (const z of axles) { const m = new THREE.Mesh(wheelsetGeo(C.R, 1.5, 10), mat); m.position.set(0, C.R, z); m.castShadow = true; g.add(m); ws.push(m); }
  // loads on open / flat wagons
  if (C.flat && p.load !== "none") {
    const lp = new Parts();
    const gun = p.load || "gun";
    if (gun === "gun" || gun === "mg") {
      lp.add(M("sandbag", { color: 0x8a7a58, roughness: 1, hatch: 1.3 }), G.box(2.6, 0.5, 0.6, 0.12), [0, 1.65, 3.5]);
      lp.add(M("sandbag", { color: 0x8a7a58, roughness: 1, hatch: 1.3 }), G.box(0.6, 0.5, 2.0, 0.12), [1.1, 1.65, 2.5]);
      lp.add(VM.steel(0x2a2c28), G.cylZ(0.05, 1.2, 8), [0, 1.95, 3.9]);
      lp.add(VM.steel(0x2a2c28), G.box(0.2, 0.25, 0.6), [0, 1.9, 3.2]);
      if (gun === "gun") {
        lp.add(VM.paint(0x4a4c40), G.box(1.4, 1.0, 0.04), [0, 2.0, -1.5]);
        lp.add(VM.steel(0x3a3c38), G.cylZ(0.08, 2.4, 12), [0, 2.1, -0.6]);
        lp.add(VM.paint(0x4a4c40), G.box(0.3, 0.3, 1.8), [0, 1.7, -2.0]);
        for (const sx of [1, -1]) lp.add(VM.wood(0x3a3024, 6), G.torus(0.62, 0.05, 6, 20), [sx * 0.75, 2.0, -1.8], [0, 90, 0]);
      }
    }
    g.add(built("flatload:" + gun, () => lp));
  }
  if (C.open && p.load) {
    const lp = new Parts();
    if (p.load === "coal") { const c = new THREE.PlaneGeometry(2.7, 7.8, 10, 20); c.rotateX(-Math.PI / 2); const pos = c.attributes.position, r = rng(9); for (let i = 0; i < pos.count; i++) pos.setY(i, 0.9 + (r() - 0.5) * 0.12 + Math.sin(pos.getZ(i) * 1.1) * 0.1); c.computeVertexNormals(); lp.add(M("coal", { color: 0x121214, roughness: 0.4, metalness: 0.3, hatch: 1.6, lineW: 0.5 }), c, [0, 1.2, 0]); }
    if (p.load === "crates" || p.load === "shells") for (let i = 0; i < 16; i++) lp.add(VM.wood(0x6a5634, 4), G.box(0.6, 0.45, 0.5, 0.01), [((i % 4) - 1.5) * 0.66, 1.45 + Math.floor(i / 8) * 0.46, ((Math.floor(i / 4) % 2) - 0.5) * 2.6]);
    g.add(built("openload:" + p.load, () => lp));
    if (p.load === "troops") {
      const base = typeof p.troops === "object" ? p.troops : CREW[p.troops] || CREW.german;
      const r = rng(p.seed ?? 3);
      for (let i = 0; i < 14; i++) { const f = bakedFigure({ ...base, mustache: r() < 0.5 ? "full" : "none", skirt: r() < 0.5 ? "greatcoat" : "tunic" }, "stand", "far"); f.position.set((r() - 0.5) * 2.2, 1.2, (r() - 0.5) * 7.2); f.rotation.y = (r() - 0.5) * 2.5; g.add(f); }
    }
  }
  return { g, front: C.L / 2 + 0.32, back: C.L / 2 + 0.32, halfWheelbase: C.bogie ?? Math.abs(C.axles[0]), update(t, dist) { for (const w of ws) w.rotation.x = dist / C.R; } };
}

// ---------------------------------------------------------------- props
// Place a unit (loco, tender or car) on the path: its bogie centres sampled at their own distances.
function railUnit(unit, p, ctx, offset) {
  const root = new THREE.Group(); root.add(unit.g);
  const hb = unit.halfWheelbase;
  // a parked train stands on a straight line through `at` along `face`, so its cars still line up
  let q = p;
  if (!p.path) {
    const at = p.at || [0, 0], x = at[0], z = at.length > 2 ? at[2] : at[1], h = (p.face ?? 0) * DEG;
    q = { ...p, path: [[x - Math.sin(h) * 400, z - Math.cos(h) * 400], [x + Math.sin(h) * 400, z + Math.cos(h) * 400]], speed: 0, start: 0, accel: 0 };
    offset += 400;
    if (at.length > 2 && p.y == null) q.y = at[1];
  }
  const mk = (off) => travel({ ...q, offset: offset + off, y: q.y ?? RAIL, ground: false }, ctx, { length: 2, width: 2 });
  const f = mk(hb), b = mk(-hb), c = mk(0);
  const apply = (t, ext) => {
    const s = c(t, ext), sf = f(t, ext), sb = b(t, ext);
    root.position.set((sf.x + sb.x) / 2, (sf.y + sb.y) / 2, (sf.z + sb.z) / 2);
    root.rotation.set(-Math.atan2(sf.y - sb.y, Math.hypot(sf.x - sb.x, sf.z - sb.z)), Math.atan2(sf.x - sb.x, sf.z - sb.z), 0, "YXZ");
    return s;
  };
  return { root, unit, apply };
}
function trainProp(p, ctx, list) {
  // rail-top height: the set's own (railY), the station set's 0.37 m, or 0.31 m (lands sets, PROPS.railway)
  if (p.y == null) p = { ...p, y: ctx?.set?.railY ?? (ctx?.spec?.set?.type === "station" ? 0.37 : RAIL) };
  const outer = new THREE.Group();
  const units = [];
  let off = 0;
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (i > 0) off -= list[i - 1].back + u.front + 0.05;
    const ru = railUnit(u, p, ctx, off);
    outer.add(ru.root);
    units.push(ru);
  }
  const loco = list[0].chimney ? units[0] : null;
  // smoke trailing from the chimney along the path; steam at the cylinders
  let smoke = null, steam = null;
  if (loco && p.smoke !== false) {
    const dark = p.smoke === "light" ? [0x5a5856, 0x9a9894] : [0x161616, 0x5a5856];
    smoke = new Trail({ n: 60, life: p.smokeLife ?? 7, rise: 2.4, spread: 1.4, grow: 2.6, size0: 160, size1: 1200, color0: dark[0], color1: dark[1], opacity: 0.75, wind: p.wind || [0.8, 0, 0.3], seed: 5 });
    outer.add(smoke.points);
    steam = new Trail({ n: 24, life: 1.6, rise: 0.6, spread: 0.8, grow: 2, size0: 60, size1: 360, color0: 0xd8d6d0, color1: 0x9a9894, opacity: 0.35, wind: [0.3, 0, 0], seed: 9 });
    outer.add(steam.points);
  }
  const main = units[0];
  return {
    object: outer, focus: [0, 2.6, 0], units,
    seatParent: main.root,
    update(t, c) {
      let s0 = null;
      for (const ru of units) { const s = ru.apply(t); if (!s0) s0 = s; ru.unit.update(t, s.dist); }
      const chim = loco ? loco.unit.chimney : null;
      if (smoke) smoke.update(t, c, (tb) => {
        const st = main.apply(tb, true); void st;
        main.root.updateMatrix();
        const v = new THREE.Vector3(...chim).applyMatrix4(main.root.matrix);
        return [v.x, v.y, v.z];
      });
      if (steam) steam.update(t, c, (tb) => {
        const st = main.apply(tb, true);
        if (st.v > 6 || (p.steam === false)) return null;
        main.root.updateMatrix();
        const v = new THREE.Vector3((Math.floor(tb * 3) % 2 ? 1 : -1) * 1.2, 0.8, 3.4).applyMatrix4(main.root.matrix);
        return [v.x, v.y, v.z];
      });
      // restore the current pose after sampling history
      if (smoke || steam) main.apply(t);
      void s0;
    },
  };
}
// Locomotive (with its tender unless tender: false). Options:
//   livery: "prussian" (green, red wheels) | "black" | "russian" | "french" | "ottoman" | "imperial" | "military"; colors {body, frame, …}
//   number (smokebox plate text, false = none), lit (lamps, beams, firebox glow), firebox, crew (false | CREW key | look)
//   smoke (true | false | "light"), smokeLife, wind [x, y, z] m/s, steam (false stops cylinder steam), armoured (plated)
//   motion: at, face | path, speed, start, accel (m/s², pulls away and stops), loop; y = rail top (default: the set's
//           railY, 0.37 in the station set whose tracks run along X at z = ±5.5, else 0.31 as PROPS.railway lays it)
// Returns funnel: [0, 4.3, 4.5] (chimney, local). The locomotive's front buffers are at z = +5.9.
PROPS.locomotive = (p, ctx) => {
  const list = [makeLoco(p)];
  if (p.tender !== false) list.push(makeTender(p));
  const prop = trainProp(p, ctx, list);
  prop.funnel = [0, 4.3, 4.5];
  return prop;
};
// Whole train: locomotive + tender + cars. cars: array of kinds ("passenger", "corridor", "saloon",
//   "imperial", "dining", "sleeper", "van", "troop", "open", "flat", "tank", "armoured") or objects
//   { kind, color, lit, load ("coal" | "crates" | "troops" | "gun" | "mg"), troops (CREW key), sign, marking }.
//   Other options as PROPS.locomotive; lit lights all windows; armoured: true builds an armoured train
//   (plated loco, armoured wagons, gun flats) when cars are not given.
PROPS.train = (p, ctx) => {
  const list = [];
  if (p.loco !== false) { list.push(makeLoco(p)); if (p.tender !== false) list.push(makeTender(p)); }
  const cars = p.cars || (p.armoured ? ["flat", "armoured", "armoured", "flat"] : ["passenger", "passenger", "passenger", "van"]);
  for (const c of cars) { const o = typeof c === "string" ? { kind: c } : c; list.push(makeCar(o.kind, { lit: p.lit, ...o })); }
  if (p.armoured && p.loco !== false) list.unshift(makeCar("flat", { load: "mg" }));
  return trainProp(p, ctx, list);
};
// Single railway carriage / wagon (PROPS.carriage with rail options also lands here).
//   kind (see PROPS.train; default "passenger"), color, lit, sign, marking, load, number, class; motion as PROPS.locomotive.
PROPS.railcar = (p, ctx) => trainProp(p, ctx, [makeCar(p.kind && CARS[p.kind] ? p.kind : "passenger", p)]);
// Armoured train: plated locomotive, gun and machine-gun flats, armoured wagons (military livery).
PROPS.armouredtrain = (p, ctx) => PROPS.train({ livery: "military", armoured: true, smoke: "light", ...p }, ctx);

// Straight railway track: ballast, sleepers and rails (rail top at y = 0.31, standard gauge).
//   Options: at, face, length (60), ballast colour, sleeperColor. Along local Z.
PROPS.railway = (p) => {
  const len = p.length ?? 60;
  const g = new THREE.Group();
  const bal = new THREE.Mesh(cached("ballast" + len, () => { const s = new THREE.Shape(); s.moveTo(-1.8, 0); s.lineTo(1.8, 0); s.lineTo(1.25, 0.2); s.lineTo(-1.25, 0.2); const e = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); e.translate(0, -0.02, -len / 2); return e; }), M("ballast" + (p.ballast ?? 0x5a5650), { color: p.ballast ?? 0x5a5650, roughness: 1, pattern: "plaster", patScale: 4, hatch: 1.3 }));
  bal.receiveShadow = true; g.add(bal);
  const n = Math.floor(len / 0.65);
  const sl = new THREE.InstancedMesh(cached("sleeper26", () => new THREE.BoxGeometry(2.6, 0.13, 0.24)), M("sleeperwood" + (p.sleeperColor ?? 0x3a3026), { color: p.sleeperColor ?? 0x3a3026, roughness: 0.9, pattern: "planks", patScale: 8 }), n);
  const o3 = new THREE.Object3D();
  for (let i = 0; i < n; i++) { o3.position.set(0, 0.185, -len / 2 + 0.3 + i * 0.65); o3.updateMatrix(); sl.setMatrixAt(i, o3.matrix); }
  sl.receiveShadow = true; sl.castShadow = true; g.add(sl);
  const railG = cached("railprof" + len, () => { const s = new THREE.Shape(); s.moveTo(-0.065, 0); s.lineTo(0.065, 0); s.lineTo(0.065, 0.012); s.lineTo(0.008, 0.03); s.lineTo(0.008, 0.08); s.lineTo(0.035, 0.09); s.lineTo(0.035, 0.12); s.lineTo(-0.035, 0.12); s.lineTo(-0.035, 0.09); s.lineTo(-0.008, 0.08); s.lineTo(-0.008, 0.03); s.lineTo(-0.065, 0.012); const e = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); e.translate(0, 0, -len / 2); return e; });
  for (const sx of [1, -1]) { const r = new THREE.Mesh(railG, VM.steel(0x5a5a58)); r.position.set(sx * 0.7175, 0.19, 0); r.castShadow = true; r.receiveShadow = true; g.add(r); }
  const at = p.at || [0, 0];
  g.position.set(at[0], at.length > 2 ? at[1] : 0, at.length > 2 ? at[2] : at[1]);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g, focus: [0, 0.3, 0] };
};
