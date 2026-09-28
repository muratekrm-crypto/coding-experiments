// Aircraft and airships: Fokker E.III Eindecker, Fokker Dr.I triplane, Sopwith Camel, Albatros D.III,
// Gotha G.V bomber, Blériot XI, B.E.2c, and a Zeppelin with its gondolas. Airframes are lofted from
// real proportions (fuselage sections, cambered wing sections with raked tips, streamlined struts,
// bracing wires); propellers spin (blades when slow, a blurred disc when fast); aircraft bank into
// turns and pitch with the climb of their path.
import * as THREE from "../vendor/three.module.min.js";
import { glowMaterial, inkMaterial } from "./ink.js";
import { lathe, cached } from "./figures.js";
import { PROPS, M } from "./props.js";
import { crossMaterial } from "./veh-armour.js";
import {
  VM, Parts, built, G, loft, section, wheel, labelPlane, mergeList, xform,
  travel, applyState, stateToWorld, Trail, lamps, bakedFigure, CREW, jitter, DEG, lerp, rng, clamp,
} from "./veh-kit.js";

// ---------------------------------------------------------------- airframe helpers
// Cambered wing section (chord along z, leading edge at +z/2), thickness t (fraction of chord).
function airfoil(chord, t = 0.09, camber = 0.04, n = 14) {
  const up = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const x = (1 - Math.cos((i / n) * Math.PI)) / 2;           // 0 = LE … 1 = TE
    const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    const yc = x < 0.4 ? (camber / 0.16) * (0.8 * x - x * x) : (camber / 0.36) * (0.2 + 0.8 * x - x * x);
    up.push([(0.5 - x) * chord, (yc + yt) * chord]);
    lo.push([(0.5 - x) * chord, (yc - yt) * chord]);
  }
  // closed loop: upper surface LE→TE, lower TE→LE (CCW seen from the +X side after mapping)
  return [...up, ...lo.slice(1, -1).reverse()];
}
// Wing panel, span along X from x0 to x1 (x1 > x0), chord c(x), sweep/dihedral/washout functions.
// o: { chord, t, camber, tipRound (m), rootRound, dihedral (deg), stagger (z offset), y }
function wingGeo(x0, x1, o) {
  const key = "wing:" + JSON.stringify([x0, x1, o]);
  return cached(key, () => {
    const n = o.n ?? 16;
    const rings = [];
    const tipR = o.tipRound ?? 0.35, rootR = o.rootRound ?? 0;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = lerp(x0, x1, u);
      let c = o.chord;
      const dt = x1 - x, dr = x - x0;
      if (tipR > 0 && dt < tipR) c *= Math.sqrt(Math.max(0.02, 1 - ((tipR - dt) / tipR) ** 2));
      if (rootR > 0 && dr < rootR) c *= Math.sqrt(Math.max(0.02, 1 - ((rootR - dr) / rootR) ** 2));
      if (o.taper) c *= lerp(1, o.taper, Math.abs(x) / Math.max(Math.abs(x0), Math.abs(x1)));
      const dy = Math.abs(x) * Math.tan((o.dihedral ?? 0) * DEG) + (o.y ?? 0);
      // raked tip: trailing edge swept in near the tip so the leading edge stays straight
      const zc = (o.z ?? 0) + (o.chord - c) * (o.rake ?? 0.5) * 0.5;
      const sec = airfoil(c, o.t ?? 0.09, o.camber ?? 0.04, 12);
      rings.push(sec.map(([z, y]) => [x, y + dy, z + zc]));
    }
    // ring points go around the airfoil; order them so faces point outward (rings along +X)
    const g = loft(rings.map((r) => r.slice().reverse()), { caps: true });
    g.userData.cached = true;
    return g;
  });
}
// Streamlined strut / tube between two points.
function strut(parts, mat, a, b, r = 0.025, flat = 2.5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const geo = cached(`strut${r}|${flat}`, () => { const g = new THREE.CylinderGeometry(r, r, 1, 8); g.scale(1, 1, flat); return g; });
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  parts.addM(mat, geo, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1)));
}
function wire(parts, mat, a, b) { strut(parts, mat, a, b, 0.004, 1); }
// Fuselage loft through stations [z, width, height, cy, exp] (z from tail to nose).
function fuselage(stations, o = {}) {
  const rings = stations.map(([z, w, h, cy, e]) => section(Math.max(0.01, w), Math.max(0.01, h), { cy, n: o.n ?? 18, exp: e ?? 3, z, top: o.top ?? 1 }));
  return loft(rings, { caps: true });
}
// Rotary engine with open-bottomed cowl (Camel, Dr.I, Eindecker), or bare (Blériot).
function rotary(parts, mats, z, r, o = {}) {
  const cyl = cached("rotcyl", () => { const g = new THREE.CylinderGeometry(0.055, 0.065, 0.24, 8); g.translate(0, 0.12, 0); return g; });
  for (let i = 0; i < (o.cyl ?? 9); i++) { const a = (i / (o.cyl ?? 9)) * Math.PI * 2; parts.add(mats.iron, cyl, [Math.sin(a) * r * 0.25, Math.cos(a) * r * 0.25, z - 0.12], [0, 0, -a / DEG]); }
  if (o.cowl !== false) {
    const cowl = cached(`cowl${r}|${o.open ?? 0.35}`, () => {
      const g = lathe([[r * 0.55, 0.0], [r * 0.92, 0.04], [r, 0.12], [r * 1.0, 0.32], [r * 0.93, 0.42]], 26, 1, 1, Math.PI / 2 + (o.open ?? 0.35), Math.PI * 2 - 2 * (o.open ?? 0.35));
      g.rotateX(Math.PI / 2); return g;
    });
    parts.add(mats.cowl, cowl, [0, 0, z - 0.4]);
  }
}
// Two-blade laminated propeller (for slow / stopped) — axis Z.
function propGeo(d, w = 0.13) {
  return cached(`prop${d}|${w}`, () => {
    const parts = [];
    for (const s of [1, -1]) {
      const rings = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, r = lerp(0.08, d / 2, u);
        const cw = w * (u < 0.15 ? lerp(0.6, 1, u / 0.15) : u > 0.85 ? Math.sqrt(Math.max(0.05, 1 - ((u - 0.85) / 0.15) ** 2)) : 1 - (u - 0.15) * 0.25);
        const tw = lerp(40, 14, u) * DEG;
        const sec = [];
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const cx = Math.cos(a) * cw / 2, cz = Math.sin(a) * cw * 0.09; sec.push([cx * Math.cos(tw) - cz * Math.sin(tw), cx * Math.sin(tw) + cz * Math.cos(tw)]); }
        rings.push(sec.map(([a, b]) => [a * s, r * s, b]));
      }
      parts.push({ geo: loft(rings, { caps: true }), matrix: new THREE.Matrix4() });
    }
    parts.push({ geo: G.cylZ(0.09, 0.2, 12), matrix: new THREE.Matrix4() });
    const g = mergeList(parts); g.userData.cached = true; return g;
  });
}
function propBlur(d) {
  const m = new THREE.Mesh(cached(`propdisc${d}`, () => new THREE.CircleGeometry(d / 2, 32)), new THREE.MeshBasicMaterial({ color: 0x1a1612, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
  m.layers.set(1);
  m.renderOrder = 3;
  return m;
}

// ---------------------------------------------------------------- national markings (flat decals)
function markDecal(kind, size) {
  const key = "airmark:" + kind;
  const mat = cached(key, () => {
    if (kind === "cross") return crossMaterial();
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (kind === "balkenkreuz") { x.fillStyle = "#e8e4d8"; x.fillRect(38, 0, 52, 128); x.fillRect(0, 38, 128, 52); x.fillStyle = "#121212"; x.fillRect(48, 6, 32, 116); x.fillRect(6, 48, 116, 32); }
    else {
      const rings = kind === "cocarde" ? ["#9a1c1a", "#e8e4d8", "#1a2a6a"] : kind === "russian" ? ["#9a1c1a", "#1a2a6a", "#e8e4d8"] : kind === "italian" ? ["#9a1c1a", "#e8e4d8", "#1a6a3a"] : ["#1a2a6a", "#e8e4d8", "#9a1c1a"];
      rings.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(64, 64, 62 - i * 21, 0, Math.PI * 2); x.fill(); });
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
  });
  const m = new THREE.Mesh(cached("decalplane" + size, () => new THREE.PlaneGeometry(size, size)), mat);
  m.castShadow = false;
  return m;
}
function decal(g, kind, size, pos, rot) { const m = markDecal(kind, size); m.position.set(...pos); m.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG); g.add(m); return m; }

// ---------------------------------------------------------------- airframes
// Each builder returns { parts (Parts, merged), wings (Parts, span-local for rib lines), prop: {z, d, rotary},
// pilots: [[x, y, z]], marks: [...], gear: wheel list, attitude (ground pitch, deg), exhaust }.
const MODELS = {};
const fabricM = (c) => M("fabric" + c, { color: c, roughness: 0.8, hatch: 1.1, rim: 0.7, lineW: 0.7, pattern: "planks", patScale: 0.65 });
const skinM = (c) => M("askin" + c, { color: c, roughness: 0.6, rim: 0.7, lineW: 0.8 });

MODELS.camel = (o) => {
  const top = o.color ?? 0x4a4a30, under = o.under ?? 0xb8b098, wood = VM.wood(0x6a4a2a, 6), iron = VM.iron(0x1e1e1e), alu = VM.steel(0x9a9c98);
  const P = new Parts(), W = new Parts();
  const body = skinM(top);
  // fuselage: short and deep, the hump over the guns, cockpit behind the upper wing
  P.add(body, fuselage([[-3.9, 0.04, 0.1, 1.15, 3], [-3.2, 0.28, 0.42, 1.18, 3], [-2.0, 0.58, 0.78, 1.28, 3.5], [-0.6, 0.78, 1.0, 1.38, 4], [0.4, 0.84, 1.08, 1.4, 4], [1.2, 0.86, 1.08, 1.4, 4], [1.6, 0.84, 1.02, 1.4, 4]]));
  P.add(alu, G.cylZ(0.52, 0.5, 26), [0, 1.4, 1.95]);
  rotary(P, { iron, cowl: alu }, 2.45, 0.52, { cyl: 9, open: 0.3 });
  P.add(body, G.box(0.42, 0.26, 1.0, 0.1), [0, 1.98, 0.9]);
  for (const x of [0.1, -0.1]) P.add(iron, G.cylZ(0.035, 1.1, 8), [x, 2.0, 1.2]);
  P.add(VM.leather(0x2a1a10), G.torus(0.28, 0.04, 6, 18), [0, 1.9, -0.25], [90, 0, 0]);
  P.add(VM.dark(), G.box(0.46, 0.05, 0.5), [0, 1.9, -0.25]);
  P.add(VM.glass(), G.box(0.3, 0.2, 0.01), [0, 2.05, 0.08], [-20, 0, 0]);
  // wings: upper (flat, centre cut-out) and lower (5° dihedral), stagger 0.45 m
  const wu = { chord: 1.37, t: 0.075, camber: 0.05, tipRound: 0.5, y: 0, z: 0 };
  W.add(fabricM(top), wingGeo(0.3, 4.26, wu), [0, 2.45, 0.35]);
  W.add(fabricM(top), wingGeo(-4.26, -0.3, { ...wu, tipRound: 0, rootRound: 0.5 }), [0, 2.45, 0.35]);
  W.add(fabricM(top), wingGeo(-0.32, 0.32, { ...wu, tipRound: 0, chord: 1.0 }), [0, 2.45, 0.2]);
  W.add(fabricM(top), wingGeo(0.25, 4.0, { ...wu, dihedral: 5 }), [0, 0.95, -0.1]);
  W.add(fabricM(top), wingGeo(-4.0, -0.25, { ...wu, dihedral: 5, tipRound: 0, rootRound: 0.5 }), [0, 0.95, -0.1]);
  // tail: stabiliser + elevators, fin + rudder
  W.add(fabricM(top), wingGeo(-1.65, 1.65, { chord: 0.9, t: 0.06, camber: 0, tipRound: 0.45, rootRound: 0 }), [0, 1.2, -3.5]);
  P.add(fabricM(top), fuselage([[-4.25, 0.03, 0.62, 1.55, 3], [-3.95, 0.04, 0.82, 1.62, 3], [-3.5, 0.05, 0.62, 1.55, 3], [-3.2, 0.03, 0.2, 1.4, 3]]));
  // struts (one bay each side), cabane, wires
  const sm = VM.wood(0x3a2a1c, 8);
  for (const sx of [1, -1]) {
    for (const dz of [0.55, -0.45]) strut(P, sm, [sx * 2.9, 1.2, dz - 0.08], [sx * 2.9, 2.44, dz + 0.4], 0.028, 2.5);
    strut(P, sm, [sx * 0.3, 1.72, 0.8], [sx * 0.42, 2.44, 0.75], 0.022, 2.2);
    strut(P, sm, [sx * 0.3, 1.72, 0.0], [sx * 0.42, 2.44, 0.1], 0.022, 2.2);
    wire(P, iron, [sx * 0.35, 1.0, 0.4], [sx * 2.9, 2.44, 0.55]);
    wire(P, iron, [sx * 0.35, 1.0, -0.4], [sx * 2.9, 2.44, -0.45]);
    wire(P, iron, [sx * 0.4, 2.44, 0.4], [sx * 2.9, 1.2, 0.3]);
    // undercarriage V struts
    strut(P, iron, [sx * 0.3, 0.9, 0.9], [sx * 0.75, 0.55, 0.62], 0.022, 2);
    strut(P, iron, [sx * 0.3, 0.9, 0.2], [sx * 0.75, 0.55, 0.62], 0.022, 2);
  }
  P.add(iron, G.cylX(0.03, 1.6, 8), [0, 0.55, 0.62]);
  P.add(iron, G.box(0.05, 0.3, 0.06), [0, 1.0, -3.7], [30, 0, 0]);
  return { parts: P, wings: W, prop: { z: 2.72, y: 1.4, d: 2.6, rotary: true }, pilots: [[0, 1.02, -0.3]], wheels: [{ x: 0.78, y: 0.35, z: 0.62, r: 0.35 }], attitude: 11,
    marks: (m) => (m === "roundel" ? [["roundel", 1.1, [3.0, 2.5, 0.35], [-90, 0, 0]], ["roundel", 1.1, [-3.0, 2.5, 0.35], [-90, 0, 0]], ["roundel", 0.7, [0.43, 1.35, -1.9], [0, 90, 0]], ["roundel", 0.7, [-0.43, 1.35, -1.9], [0, -90, 0]]] : []), defaultMarks: "roundel", length: 5.7, span: 8.5 };
};
MODELS.dr1 = (o) => {
  const col = o.color ?? 0x4a5236, under = o.under ?? 0x6a8090, iron = VM.iron(0x1e1e1e), alu = VM.steel(0x6a6c68);
  const P = new Parts(), W = new Parts();
  const body = skinM(col);
  P.add(body, fuselage([[-4.3, 0.04, 0.06, 1.35, 3], [-3.4, 0.2, 0.34, 1.38, 3], [-2.0, 0.55, 0.72, 1.45, 3.4], [-0.6, 0.72, 0.92, 1.52, 4], [0.5, 0.76, 0.98, 1.54, 4], [1.0, 0.76, 0.96, 1.54, 4]]));
  P.add(alu, G.cylZ(0.5, 0.35, 26), [0, 1.54, 1.25]);
  rotary(P, { iron, cowl: alu }, 1.72, 0.5, { cyl: 9, open: 0.28 });
  for (const x of [0.1, -0.1]) P.add(iron, G.cylZ(0.035, 1.1, 8), [x, 2.06, 0.6]);
  P.add(VM.leather(0x2a1a10), G.torus(0.28, 0.04, 6, 18), [0, 2.0, -0.55], [90, 0, 0]);
  P.add(VM.dark(), G.box(0.46, 0.05, 0.5), [0, 2.0, -0.55]);
  // three thick cantilever wings, I-struts; the small axle wing between the wheels
  const wo = { chord: 1.0, t: 0.13, camber: 0.05, tipRound: 0.32 };
  for (const [y, half, z] of [[2.95, 3.6, 0.35], [2.05, 3.12, 0.2], [1.12, 2.87, 0.05]]) {
    W.add(fabricM(col), wingGeo(0.0, half, wo), [0, y, z]);
    W.add(fabricM(col), wingGeo(-half, 0.0, { ...wo, tipRound: 0, rootRound: 0.32 }), [0, y, z]);
  }
  W.add(fabricM(col), wingGeo(-1.1, 1.1, { chord: 0.5, t: 0.12, camber: 0.02, tipRound: 0.1 }), [0, 0.4, 0.75]);
  // tail: triangular stabiliser, comma rudder (no fin)
  W.add(fabricM(col), wingGeo(-1.35, 1.35, { chord: 0.75, t: 0.05, camber: 0, tipRound: 0.2 }), [0, 1.42, -3.95]);
  P.add(fabricM(0xd8d4c8), fuselage([[-4.55, 0.03, 0.55, 1.75, 2.4], [-4.25, 0.04, 0.95, 1.82, 2.6], [-3.95, 0.03, 0.55, 1.62, 2.6]]));
  const sm = VM.wood(0x3a2a1c, 8);
  for (const sx of [1, -1]) {
    strut(P, sm, [sx * 2.75, 1.14, 0.1], [sx * 2.75, 2.95, 0.4], 0.035, 3);
    strut(P, sm, [sx * 0.3, 1.9, 0.9], [sx * 0.35, 2.95, 0.55], 0.02, 2);
    strut(P, sm, [sx * 0.3, 1.9, 0.05], [sx * 0.35, 2.95, 0.3], 0.02, 2);
    strut(P, iron, [sx * 0.3, 1.08, 0.95], [sx * 0.8, 0.42, 0.75], 0.022, 2);
    strut(P, iron, [sx * 0.3, 1.08, 0.3], [sx * 0.8, 0.42, 0.75], 0.022, 2);
  }
  P.add(iron, G.box(0.05, 0.3, 0.06), [0, 1.1, -4.1], [30, 0, 0]);
  return { parts: P, wings: W, prop: { z: 1.98, y: 1.54, d: 2.6, rotary: true }, pilots: [[0, 1.12, -0.6]], wheels: [{ x: 0.8, y: 0.38, z: 0.75, r: 0.38 }], attitude: 13,
    marks: (m) => (m === "cross" || m === "balkenkreuz" ? [[m, 0.9, [2.6, 3.0, 0.35], [-90, 0, 0]], [m, 0.9, [-2.6, 3.0, 0.35], [-90, 0, 0]], [m, 0.6, [0.37, 1.55, -2.4], [0, 90, 0]], [m, 0.6, [-0.37, 1.55, -2.4], [0, -90, 0]], [m, 0.55, [0.035, 1.82, -4.25], [0, 90, 0]]] : []), defaultMarks: "cross", length: 5.8, span: 7.2 };
};
MODELS.eindecker = (o) => {
  const col = o.color ?? 0xb0a88e, iron = VM.iron(0x1e1e1e), alu = VM.steel(0x8a8c88);
  const P = new Parts(), W = new Parts();
  const body = skinM(col);
  P.add(body, fuselage([[-5.0, 0.04, 0.04, 1.3, 3], [-3.5, 0.3, 0.3, 1.3, 3], [-1.8, 0.62, 0.72, 1.32, 3.6], [0.0, 0.78, 0.9, 1.35, 4], [1.2, 0.8, 0.9, 1.35, 4], [1.6, 0.78, 0.86, 1.35, 4]]));
  P.add(alu, G.cylZ(0.46, 0.3, 26), [0, 1.35, 1.8]);
  rotary(P, { iron, cowl: alu }, 2.25, 0.46, { cyl: 7, open: 0.55 });
  P.add(iron, G.cylZ(0.035, 1.1, 8), [0.12, 1.86, 1.1]);
  P.add(VM.leather(0x2a1a10), G.torus(0.27, 0.04, 6, 18), [0, 1.8, -0.1], [90, 0, 0]);
  P.add(VM.dark(), G.box(0.44, 0.05, 0.48), [0, 1.8, -0.1]);
  // shoulder monoplane wing (wing-warping, no ailerons), pylon above and below for the wires
  const wo = { chord: 1.8, t: 0.07, camber: 0.05, tipRound: 0.9, rake: 0.2 };
  W.add(fabricM(col), wingGeo(0.35, 4.76, wo), [0, 1.62, 0.6]);
  W.add(fabricM(col), wingGeo(-4.76, -0.35, { ...wo, tipRound: 0, rootRound: 0.9 }), [0, 1.62, 0.6]);
  const pyl = [0, 2.6, 0.7], low = [0, 0.3, 0.8];
  P.add(iron, G.box(0.04, 1.0, 0.04), [0.25, 2.1, 0.7], [0, 0, -14]);
  P.add(iron, G.box(0.04, 1.0, 0.04), [-0.25, 2.1, 0.7], [0, 0, 14]);
  for (const sx of [1, -1]) for (const x of [1.5, 3.0, 4.3]) { wire(P, iron, pyl, [sx * x, 1.68, 0.9]); wire(P, iron, low, [sx * x, 1.6, 0.9]); wire(P, iron, pyl, [sx * x, 1.68, 0.1]); }
  // comma rudder and balanced elevator (no fixed tail surfaces)
  W.add(fabricM(col), wingGeo(-1.5, 1.5, { chord: 0.85, t: 0.04, camber: 0, tipRound: 0.6 }), [0, 1.32, -4.6]);
  P.add(fabricM(col), fuselage([[-5.3, 0.03, 0.4, 1.9, 2.4], [-5.0, 0.035, 1.1, 1.85, 2.4], [-4.65, 0.03, 0.7, 1.6, 2.4], [-4.4, 0.02, 0.2, 1.4, 2.4]]));
  for (const sx of [1, -1]) { strut(P, iron, [sx * 0.3, 0.95, 1.2], [sx * 0.85, 0.36, 0.95], 0.022, 2); strut(P, iron, [sx * 0.3, 0.95, 0.3], [sx * 0.85, 0.36, 0.95], 0.022, 2); }
  P.add(iron, G.box(0.05, 0.3, 0.06), [0, 1.1, -4.8], [30, 0, 0]);
  return { parts: P, wings: W, prop: { z: 2.45, y: 1.35, d: 2.5, rotary: true }, pilots: [[0, 0.93, -0.15]], wheels: [{ x: 0.86, y: 0.36, z: 0.95, r: 0.36 }], attitude: 12,
    marks: (m) => (m === "cross" || m === "balkenkreuz" ? [[m, 1.0, [3.3, 1.72, 0.55], [-90, 0, 0]], [m, 1.0, [-3.3, 1.72, 0.55], [-90, 0, 0]], [m, 0.6, [0.4, 1.36, -2.3], [0, 90, 0]], [m, 0.6, [-0.4, 1.36, -2.3], [0, -90, 0]], [m, 0.7, [0.04, 1.85, -4.95], [0, 90, 0]]] : []), defaultMarks: "cross", length: 7.2, span: 9.5 };
};
MODELS.albatros = (o) => {
  const col = o.color ?? 0x8a6a42, wingC = o.wingColor ?? 0x4a5236, iron = VM.iron(0x1e1e1e), steel = VM.steel(0x5a5c58);
  const P = new Parts(), W = new Parts();
  const ply = M("plywood" + col, { color: col, roughness: 0.35, metalness: 0.05, rim: 0.8, lineW: 0.8 });
  // semi-monocoque plywood fuselage, oval section, shark-like, with the spinner
  P.add(ply, fuselage([[-5.2, 0.05, 0.1, 1.5, 2], [-4.2, 0.3, 0.46, 1.52, 2.2], [-2.6, 0.62, 0.9, 1.56, 2.4], [-1.0, 0.82, 1.14, 1.6, 2.6], [0.4, 0.88, 1.18, 1.62, 2.6], [1.4, 0.82, 1.02, 1.65, 2.4], [2.0, 0.62, 0.74, 1.66, 2.2]]));
  P.add(ply, lathe([[0.3, 0], [0.28, 0.12], [0.18, 0.3], [0.0, 0.42]], 16), [0, 1.66, 2.05], [90, 0, 0]);
  // exposed cylinder heads of the Mercedes D.III, exhaust stack
  for (let i = 0; i < 6; i++) P.add(steel, G.box(0.14, 0.16, 0.16, 0.02), [0, 2.28, 1.4 - i * 0.19]);
  P.add(iron, G.cylZ(0.05, 1.2, 8), [0.38, 2.12, 0.9]);
  for (const x of [0.1, -0.1]) P.add(iron, G.cylZ(0.035, 1.0, 8), [x, 2.25, 0.3]);
  P.add(VM.leather(0x2a1a10), G.torus(0.28, 0.04, 6, 18), [0, 2.18, -0.9], [90, 0, 0]);
  P.add(VM.dark(), G.box(0.46, 0.05, 0.5), [0, 2.18, -0.9]);
  // sesquiplane wings: big upper, narrow lower, V-struts
  const wu = { chord: 1.7, t: 0.08, camber: 0.05, tipRound: 0.6, rake: 0.1 };
  W.add(fabricM(wingC), wingGeo(0.0, 4.5, wu), [0, 2.85, 0.05]);
  W.add(fabricM(wingC), wingGeo(-4.5, 0.0, { ...wu, tipRound: 0, rootRound: 0.6 }), [0, 2.85, 0.05]);
  const wl = { chord: 1.05, t: 0.07, camber: 0.04, tipRound: 0.4, dihedral: 2 };
  W.add(fabricM(wingC), wingGeo(0.35, 4.05, wl), [0, 1.18, -0.2]);
  W.add(fabricM(wingC), wingGeo(-4.05, -0.35, { ...wl, tipRound: 0, rootRound: 0.4 }), [0, 1.18, -0.2]);
  P.add(M("radiator", { color: 0x2a2a28, roughness: 0.5, pattern: "tiles", patScale: 8 }), G.box(0.5, 0.06, 0.5), [0.6, 2.9, 0.1]);
  W.add(fabricM(col), wingGeo(-1.6, 1.6, { chord: 1.0, t: 0.05, camber: 0, tipRound: 0.4 }), [0, 1.62, -4.6]);
  P.add(ply, fuselage([[-5.6, 0.03, 0.4, 2.0, 2.4], [-5.25, 0.045, 1.1, 1.95, 2.4], [-4.8, 0.04, 0.7, 1.75, 2.4], [-4.4, 0.03, 0.2, 1.6, 2.4]]));
  const sm = VM.wood(0x3a2a1c, 8);
  for (const sx of [1, -1]) {
    strut(P, sm, [sx * 2.65, 1.25, -0.15], [sx * 2.55, 2.85, 0.45], 0.028, 2.5);
    strut(P, sm, [sx * 2.65, 1.25, -0.15], [sx * 2.55, 2.85, -0.45], 0.028, 2.5);
    strut(P, iron, [sx * 0.3, 2.1, 0.5], [sx * 0.55, 2.85, 0.45], 0.02, 2);
    strut(P, iron, [sx * 0.3, 2.1, -0.3], [sx * 0.55, 2.85, -0.3], 0.02, 2);
    wire(P, iron, [sx * 0.35, 1.2, 0.3], [sx * 2.55, 2.85, 0.45]);
    strut(P, iron, [sx * 0.3, 1.05, 1.3], [sx * 0.85, 0.4, 1.0], 0.022, 2);
    strut(P, iron, [sx * 0.3, 1.05, 0.5], [sx * 0.85, 0.4, 1.0], 0.022, 2);
  }
  P.add(iron, G.box(0.05, 0.3, 0.06), [0, 1.3, -5.0], [30, 0, 0]);
  return { parts: P, wings: W, prop: { z: 2.5, y: 1.66, d: 2.75, rotary: false }, pilots: [[0, 1.3, -0.95]], wheels: [{ x: 0.86, y: 0.4, z: 1.0, r: 0.4 }], attitude: 12,
    marks: (m) => (m === "cross" || m === "balkenkreuz" ? [[m, 1.05, [3.3, 2.95, 0.05], [-90, 0, 0]], [m, 1.05, [-3.3, 2.95, 0.05], [-90, 0, 0]], [m, 0.7, [0.44, 1.62, -2.8], [0, 90, 0]], [m, 0.7, [-0.44, 1.62, -2.8], [0, -90, 0]], [m, 0.7, [0.05, 1.95, -5.25], [0, 90, 0]]] : []), defaultMarks: "cross", length: 7.3, span: 9.0 };
};
MODELS.bleriot = (o) => {
  const col = o.color ?? 0xb8ae94, wood = VM.wood(0x6a4a2a, 8), iron = VM.iron(0x1e1e1e), alu = VM.steel(0x8a8c88);
  const P = new Parts(), W = new Parts();
  // covered forward fuselage, uncovered rear truss (longerons and struts)
  P.add(fabricM(col), fuselage([[-1.8, 0.62, 0.62, 1.25, 4], [-0.6, 0.72, 0.7, 1.25, 4], [0.9, 0.74, 0.7, 1.25, 4], [1.3, 0.6, 0.6, 1.25, 4]]));
  const tail = -6.3;
  for (const sx of [1, -1]) for (const sy of [1, -1]) strut(P, wood, [sx * 0.3, 1.25 + sy * 0.3, -1.8], [sx * 0.04, 1.3 + sy * 0.04, tail], 0.016, 1);
  for (let i = 0; i < 6; i++) { const u = (i + 1) / 7, z = lerp(-1.8, tail, u), w = lerp(0.3, 0.04, u); for (const sx of [1, -1]) strut(P, wood, [sx * w, 1.25 - w, z], [sx * w, 1.25 + w, z], 0.012, 1); strut(P, wood, [-w, 1.25 + w, z], [w, 1.25 + w, z], 0.012, 1); }
  rotary(P, { iron, cowl: alu }, 1.72, 0.45, { cyl: 7, cowl: true, open: 1.2 });
  const wo = { chord: 2.0, t: 0.06, camber: 0.06, tipRound: 0.5, rake: 0.3 };
  W.add(fabricM(col), wingGeo(0.4, 4.45, wo), [0, 1.45, 0.4]);
  W.add(fabricM(col), wingGeo(-4.45, -0.4, { ...wo, tipRound: 0, rootRound: 0.5 }), [0, 1.45, 0.4]);
  W.add(fabricM(col), wingGeo(-1.1, 1.1, { chord: 0.7, t: 0.04, camber: 0, tipRound: 0.2 }), [0, 1.3, tail + 0.4]);
  P.add(fabricM(col), fuselage([[tail - 0.25, 0.025, 0.4, 1.55, 2.4], [tail + 0.2, 0.03, 0.75, 1.55, 2.4], [tail + 0.6, 0.02, 0.2, 1.4, 2.4]]));
  // pylon above, tall undercarriage frame below
  P.add(wood, G.box(0.05, 1.1, 0.05), [0.2, 2.1, 0.4], [0, 0, -12]);
  P.add(wood, G.box(0.05, 1.1, 0.05), [-0.2, 2.1, 0.4], [0, 0, 12]);
  for (const sx of [1, -1]) { for (const x of [1.5, 3.0, 4.2]) { wire(P, iron, [0, 2.65, 0.4], [sx * x, 1.5, 0.8]); wire(P, iron, [0, 0.35, 0.6], [sx * x, 1.42, 0.8]); } strut(P, wood, [sx * 0.35, 0.95, 0.9], [sx * 0.65, 0.4, 0.7], 0.022, 1.5); strut(P, wood, [sx * 0.3, 0.95, 1.2], [sx * 0.3, 0.3, 0.9], 0.02, 1.2); }
  return { parts: P, wings: W, prop: { z: 2.05, y: 1.25, d: 2.1, rotary: true }, pilots: [[0, 0.8, -0.95]], wheels: [{ x: 0.7, y: 0.33, z: 0.7, r: 0.33 }], attitude: 10, marks: (m) => (m === "cocarde" ? [["cocarde", 0.9, [3.2, 1.55, 0.4], [-90, 0, 0]], ["cocarde", 0.9, [-3.2, 1.55, 0.4], [-90, 0, 0]]] : []), defaultMarks: "cocarde", length: 8.4, span: 8.9 };
};
MODELS.be2c = (o) => {
  const col = o.color ?? 0xb8b098, iron = VM.iron(0x1e1e1e), steel = VM.steel(0x6a6c68);
  const P = new Parts(), W = new Parts();
  P.add(skinM(col), fuselage([[-5.6, 0.04, 0.08, 1.35, 3], [-4.0, 0.36, 0.5, 1.38, 3], [-1.8, 0.78, 0.98, 1.42, 3.6], [0.4, 0.86, 1.06, 1.45, 4], [1.9, 0.86, 1.0, 1.45, 4], [2.4, 0.76, 0.86, 1.42, 3.6]]));
  // V8 engine and the tall exhaust stack, air scoop
  P.add(steel, G.box(0.6, 0.5, 0.8, 0.05), [0, 1.62, 2.05]);
  P.add(iron, G.cylZ(0.045, 0.3, 8), [0, 1.9, 2.5]);
  P.add(iron, G.cyl(0.045, 0.045, 1.6, 8), [0, 2.55, 1.6]);
  // two cockpits: observer forward under the wing, pilot behind
  for (const z of [0.3, -1.2]) { P.add(VM.leather(0x2a1a10), G.torus(0.28, 0.04, 6, 18), [0, 1.98, z], [90, 0, 0]); P.add(VM.dark(), G.box(0.46, 0.05, 0.5), [0, 1.97, z]); }
  // two-bay wings, heavy stagger, many struts and wires
  const wo = { chord: 1.68, t: 0.07, camber: 0.05, tipRound: 0.55, rake: 0.3 };
  W.add(fabricM(col), wingGeo(0.0, 5.64, wo), [0, 2.85, 0.6]);
  W.add(fabricM(col), wingGeo(-5.64, 0.0, { ...wo, tipRound: 0, rootRound: 0.55 }), [0, 2.85, 0.6]);
  W.add(fabricM(col), wingGeo(0.4, 5.0, { ...wo, dihedral: 3.5 }), [0, 1.05, 0.0]);
  W.add(fabricM(col), wingGeo(-5.0, -0.4, { ...wo, dihedral: 3.5, tipRound: 0, rootRound: 0.55 }), [0, 1.05, 0.0]);
  W.add(fabricM(col), wingGeo(-1.8, 1.8, { chord: 1.1, t: 0.05, camber: 0, tipRound: 0.4 }), [0, 1.45, -5.2]);
  P.add(fabricM(col), fuselage([[-6.0, 0.03, 0.5, 1.95, 2.4], [-5.6, 0.04, 1.05, 1.85, 2.4], [-5.1, 0.03, 0.4, 1.55, 2.4]]));
  const sm = VM.wood(0x3a2a1c, 8);
  for (const sx of [1, -1]) {
    for (const x of [1.9, 4.2]) for (const dz of [0.55, -0.55]) strut(P, sm, [sx * x, 1.12 + x * 0.06, dz - 0.3], [sx * x, 2.85, dz + 0.6], 0.025, 2.5);
    wire(P, iron, [sx * 1.9, 1.3, 0.3], [sx * 4.2, 2.85, 1.1]);
    wire(P, iron, [sx * 0.4, 1.1, 0.3], [sx * 1.9, 2.85, 1.1]);
    strut(P, iron, [sx * 0.35, 0.95, 1.4], [sx * 0.85, 0.36, 1.1], 0.022, 2);
    strut(P, iron, [sx * 0.35, 0.95, 0.4], [sx * 0.85, 0.36, 1.1], 0.022, 2);
  }
  P.add(VM.wood(0x3a2a1c, 8), G.box(0.06, 0.06, 1.6), [0, 0.3, 1.2]);
  P.add(iron, G.box(0.05, 0.3, 0.06), [0, 1.1, -5.4], [30, 0, 0]);
  return { parts: P, wings: W, prop: { z: 2.6, y: 1.55, d: 2.9, rotary: false }, pilots: [[0, 1.12, -1.25], [0, 1.12, 0.25]], wheels: [{ x: 0.86, y: 0.36, z: 1.1, r: 0.36 }], attitude: 10,
    marks: (m) => (m === "roundel" ? [["roundel", 1.2, [4.0, 2.95, 0.6], [-90, 0, 0]], ["roundel", 1.2, [-4.0, 2.95, 0.6], [-90, 0, 0]], ["roundel", 0.8, [0.45, 1.4, -2.9], [0, 90, 0]], ["roundel", 0.8, [-0.45, 1.4, -2.9], [0, -90, 0]]] : []), defaultMarks: "roundel", length: 8.3, span: 11.3 };
};
MODELS.gotha = (o) => {
  const col = o.color ?? 0x6a6e62, iron = VM.iron(0x1e1e1e), steel = VM.steel(0x5a5c58), wood = VM.wood(0x3a2a1c, 8);
  const P = new Parts(), W = new Parts();
  const fab = fabricM(col);
  // slab-sided fuselage with the nose gunner's cockpit
  P.add(skinM(col), fuselage([[-6.5, 0.1, 0.2, 2.4, 3], [-4.0, 0.7, 0.9, 2.3, 3], [-1.0, 1.2, 1.3, 2.2, 4], [2.5, 1.25, 1.35, 2.2, 4], [4.4, 1.0, 1.1, 2.2, 3.4], [5.3, 0.6, 0.7, 2.2, 2.6]]));
  for (const z of [4.6, 2.2, -1.8]) { P.add(VM.leather(0x2a1a10), G.torus(0.3, 0.04, 6, 18), [0, 2.88, z], [90, 0, 0]); P.add(VM.dark(), G.box(0.5, 0.05, 0.54), [0, 2.87, z]); }
  // wings: 23.7 m span, three bays each side; engine nacelles (pushers) between the wings
  const wo = { chord: 2.4, t: 0.08, camber: 0.05, tipRound: 0.6, rake: 0.3 };
  W.add(fab, wingGeo(0.0, 11.85, wo), [0, 4.5, 0.4]);
  W.add(fab, wingGeo(-11.85, 0.0, { ...wo, tipRound: 0, rootRound: 0.6 }), [0, 4.5, 0.4]);
  W.add(fab, wingGeo(0.7, 11.0, { ...wo, dihedral: 2 }), [0, 1.95, 0.4]);
  W.add(fab, wingGeo(-11.0, -0.7, { ...wo, dihedral: 2, tipRound: 0, rootRound: 0.6 }), [0, 1.95, 0.4]);
  W.add(fab, wingGeo(-3.3, 3.3, { chord: 1.6, t: 0.05, camber: 0, tipRound: 0.5 }), [0, 2.6, -6.2]);
  P.add(fab, fuselage([[-7.1, 0.05, 0.8, 3.3, 2.4], [-6.6, 0.06, 2.0, 3.2, 2.4], [-6.0, 0.05, 1.2, 2.8, 2.4]]));
  for (const sx of [1, -1]) {
    P.add(steel, fuselage([[-1.8, 0.2, 0.3, 3.15, 3], [-1.0, 0.8, 1.0, 3.2, 4], [1.6, 0.85, 1.05, 3.2, 4], [2.2, 0.55, 0.7, 3.2, 3]]), [sx * 3.4, 0, 0]);
    for (const x of [3.4, 7.0, 10.2]) for (const dz of [1.1, -0.7]) strut(P, wood, [sx * x, 2.0 + x * 0.035, dz], [sx * x, 4.5, dz], 0.035, 2.5);
    for (const [a, b] of [[3.4, 7.0], [7.0, 10.2]]) { wire(P, iron, [sx * a, 2.1, 0.4], [sx * b, 4.5, 0.4]); wire(P, iron, [sx * a, 4.5, 0.4], [sx * b, 2.1, 0.4]); }
    // undercarriage under each nacelle
    strut(P, iron, [sx * 3.4, 2.7, 1.0], [sx * 3.2, 0.62, 1.3], 0.035, 2);
    strut(P, iron, [sx * 3.4, 2.7, -0.2], [sx * 3.2, 0.62, 1.3], 0.035, 2);
    P.add(iron, G.cylX(0.04, 0.9, 8), [sx * 3.2, 0.62, 1.3]);
  }
  P.add(iron, G.box(0.06, 0.4, 0.08), [0, 1.9, -6.2], [30, 0, 0]);
  return { parts: P, wings: W, props: [{ x: 3.4, z: -2.1, y: 3.2, d: 3.0, back: true }, { x: -3.4, z: -2.1, y: 3.2, d: 3.0, back: true }], pilots: [[0, 1.9, 2.2], [0, 1.9, 4.6]], wheels: [{ x: 3.62, y: 0.62, z: 1.3, r: 0.62 }, { x: 2.78, y: 0.62, z: 1.3, r: 0.62 }], attitude: 5,
    marks: (m) => (m === "cross" || m === "balkenkreuz" ? [[m, 1.8, [8.5, 4.62, 0.4], [-90, 0, 0]], [m, 1.8, [-8.5, 4.62, 0.4], [-90, 0, 0]], [m, 1.1, [0.64, 2.2, -4.2], [0, 90, 0]], [m, 1.1, [-0.64, 2.2, -4.2], [0, -90, 0]], [m, 1.2, [0.06, 3.2, -6.6], [0, 90, 0]]] : []), defaultMarks: "cross", length: 12.4, span: 23.7 };
};

// ---------------------------------------------------------------- the aircraft prop
function aircraftProp(p, ctx, model) {
  const make = MODELS[model] || MODELS.camel;
  const info = make(p);
  const key = "aircraft:" + model + JSON.stringify([p.color, p.wingColor, p.under]);
  const g = new THREE.Group();
  g.add(built(key, () => make(p).parts));
  // wings are built in a frame turned 90° so the fabric pattern lays its lines along the ribs
  const toRib = new THREE.Matrix4().makeRotationY(-Math.PI / 2);
  const wings = built(key + ":wings", () => { const W = make(p).wings; for (const L of W.byMat.values()) for (const it of L) it.matrix = toRib.clone().multiply(it.matrix); return W; });
  wings.rotation.y = Math.PI / 2;
  g.add(wings);
  // wheels
  const wm = { tyre: M("aircrafttyre", { color: 0x1c1b1a, roughness: 0.8 }), rim: VM.iron(0x1e1e1e), spokes: M("wheelcover" + (p.color ?? 0), { color: 0x8a8474, roughness: 0.8 }), hub: VM.iron(0x1e1e1e) };
  const wheels = [];
  for (const w of info.wheels || []) for (const sx of [1, -1]) { const wg = wheel({ r: w.r, w: 0.09, kind: "disc", tyre: "pneu" }, wm); wg.position.set(sx * w.x, w.y, w.z); g.add(wg); wheels.push({ g: wg, r: w.r }); }
  // markings
  const marks = p.markings === "none" ? [] : info.marks(p.markings || info.defaultMarks);
  for (const [k, size, pos, rot] of marks) { decal(g, k, size, pos, rot); if (rot[0] === -90) decal(g, k, size, [pos[0], pos[1] - 0.2, pos[2]], [90, 0, 0]).visible = false; }
  if (p.code) for (const sx of [1, -1]) { const m = labelPlane(p.code, 1.0, 0.36, { color: "#e8e4d8", font: "'Special Elite', monospace", weight: 400 }); m.position.set(sx * 0.46, 1.4, -1.2); m.rotation.y = sx * Math.PI / 2; g.add(m); }
  // pilots (baked, leather helmets), observers
  if (p.crew !== false) for (const [i, at] of (info.pilots || []).entries()) { const f = bakedFigure(typeof p.crew === "object" ? p.crew : { ...CREW.pilot, coat: p.flyingCoat ?? "#3b2a1e", mustache: i ? "full" : "none" }, "sit"); f.position.set(at[0], at[1] - 0.45 + 0.02, at[2]); g.add(f); }
  // propellers
  const props = (info.props || [info.prop]).map((pr) => {
    const hub = new THREE.Group();
    hub.position.set(pr.x ?? 0, pr.y, pr.z);
    if (pr.back) hub.rotation.y = Math.PI;
    const blades = new THREE.Mesh(propGeo(pr.d), M("propwood", { color: 0x5a3a20, roughness: 0.3, pattern: "planks", patScale: 14, rim: 0.8, lineW: 0.6 }));
    blades.castShadow = true;
    const disc = propBlur(pr.d);
    disc.position.z = 0.02;
    hub.add(blades, disc);
    g.add(hub);
    return { hub, blades, disc };
  });
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(g);
  root.add(body);
  const parked = p.parked ?? (!p.path && p.y == null && !(p.at && p.at.length > 2));
  const state = travel({ ...p, y: p.y ?? (parked ? 0 : 60) }, ctx, { length: info.length, width: 2, round: 30, ground: parked, speed: 38 });
  if (p.scale) root.scale.setScalar(p.scale);
  if (parked) {
    // sit on the main wheels, tail down: rotate about the wheels' contact point
    const w0 = (info.wheels || [])[0] || { z: 0.6 };
    const th = -(info.attitude ?? 10) * DEG, W = new THREE.Vector3(0, 0, w0.z);
    body.rotation.x = th;
    body.position.copy(W.clone().sub(W.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), th)));
  }
  const exhaust = p.smoke ? new Trail({ n: 50, life: 5, rise: 0.2, spread: 1.2, grow: 2.2, size0: 60, size1: 600, color0: 0x1a1a1a, color1: 0x5a5856, opacity: 0.65, wind: [0, 0, 0], seed: 17 }) : null;
  if (exhaust) root.add(exhaust.points);
  const g9 = 9.81;
  return {
    object: root, seatParent: g, focus: [0, 1.6, 0],
    update(t, c) {
      const s = state(t);
      applyState(root, s);
      // bank into turns, pitch with the climb, a little turbulence
      if (!parked) {
        const bank = clamp(Math.atan((s.v * s.v * s.bank) / g9), -1.2, 1.2) * (p.bankScale ?? 1) + (p.bank ?? 0);
        root.rotation.set(-(s.climb * 0.9) + noise(t, 1) * 0.02, s.heading, -bank + noise(t, 2) * 0.04 + Math.sin(t * 0.9 + (p.seed ?? 0)) * (p.wobble ?? 0.04), "YXZ");
        root.position.y += noise(t, 3) * 0.3;
      }
      const running = p.engine ?? !parked;
      const rpm = running ? (p.rpm ?? 1150) : 0;
      const ang = (rpm / 60) * 2 * Math.PI * t;
      for (const pr of props) {
        pr.hub.rotation.z = pr.hub.rotation.z = (running ? ang : (p.propAngle ?? 30) * DEG) * (pr.hub.rotation.y ? -1 : 1);
        const blur = running && (p.prop ?? "blur") === "blur";
        pr.disc.visible = blur;
        // as a film camera sees a fast propeller: a blurred disc and slowly drifting ghost blades
        if (blur) { pr.hub.rotation.z = t * 0.7 * (pr.hub.rotation.y ? -1 : 1); pr.blades.scale.set(0.8, 1, 0.4); }
        else pr.blades.scale.set(1, 1, 1);
      }
      for (const w of wheels) w.g.rotation.x = parked ? 0 : s.dist / w.r * (s.y < 1.5 ? 1 : 0);
      if (exhaust) exhaust.update(t, c, (tb) => (tb < (p.smokeFrom ?? -99) ? null : stateToWorld(state(tb, true), [0, 1.2, -1], p.scale ?? 1)));
    },
  };
}
const noise = (t, k) => Math.sin(t * 1.7 + k * 3.1) * 0.6 + Math.sin(t * 3.3 + k * 1.3) * 0.4;
// Aircraft. Options:
//   model: "camel" (Sopwith Camel) | "dr1" (Fokker Dr.I) | "eindecker" (Fokker E.III) | "albatros" (D.III) |
//          "gotha" (G.V bomber) | "bleriot" (Blériot XI) | "be2c" (B.E.2c two-seater)
//   color, wingColor, under; markings: "cross" | "balkenkreuz" | "roundel" | "cocarde" | "russian" | "italian" | "none"
//   code (fuselage letters), crew (false | Figure look), flyingCoat, prop ("blur" | "blades"), rpm, engine (spin when parked)
//   parked (on its wheels, tail down; default when neither path nor altitude is given), propAngle
//   motion: path of [x, y, z] (3D, altitude in y) or [x, z] with y (default 60 m); speed (default 38 m/s), start,
//   loop, round (turn radius); banks into turns (bankScale), bank (extra roll, rad), wobble, seed;
//   smoke (trailing smoke: shot down), smokeFrom (time)
PROPS.aircraft = (p, ctx) => aircraftProp(p, ctx, p.model || "camel");
PROPS.fokker = (p, ctx) => aircraftProp(p, ctx, p.model || "eindecker");
PROPS.triplane = (p, ctx) => aircraftProp(p, ctx, "dr1");
PROPS.sopwith = (p, ctx) => aircraftProp(p, ctx, "camel");
PROPS.albatros = (p, ctx) => aircraftProp(p, ctx, "albatros");
PROPS.gotha = (p, ctx) => aircraftProp(p, ctx, "gotha");
PROPS.bleriot = (p, ctx) => aircraftProp(p, ctx, "bleriot");
PROPS.be2c = (p, ctx) => aircraftProp(p, ctx, "be2c");
// Legacy generic biplane: markings "cross" → Albatros D.III, otherwise Sopwith Camel (or pass model).
PROPS.biplane = (p, ctx) => aircraftProp({ ...p, y: p.y ?? 60, wingColor: p.wingColor }, ctx, p.model || (p.markings === "cross" ? "albatros" : "camel"));

// ---------------------------------------------------------------- Zeppelin
function zeppelinParts(o) {
  const L = 196, R = 11.95;
  const col = o.color ?? 0x8a8c86, under = o.under ?? (o.black ? 0x141416 : col);
  const P = new Parts();
  const skin = M("zepskin" + col, { color: col, roughness: 0.55, metalness: 0.1, rim: 0.9, lineW: 1.1, flat: true });
  const belly = M("zepbelly" + under, { color: under, roughness: 0.6, rim: 0.6, flat: true });
  // 17-sided hull: long parallel mid-body, blunt nose, long tapering stern
  const prof = (z) => { const u = (z + L / 2) / L; if (u > 0.9) return R * Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2)) * 0.98 + 0.02; if (u < 0.35) return R * Math.pow(Math.sin((u / 0.35) * Math.PI / 2), 0.8); return R; };
  const n = 17, rings = [], ringsB = [];
  const pt = (k, r, z) => { const a = Math.PI / 2 + (k / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let i = 0; i <= 40; i++) {
    const z = lerp(-L / 2, L / 2, i / 40), r = Math.max(0.05, prof(z));
    const ring = [], rb = [];
    for (let k = 11; k <= 23; k++) ring.push(pt(k, r, z));     // upper hull (both sides over the top)
    for (let k = 6; k <= 11; k++) rb.push(pt(k, r, z));        // belly
    rings.push(ring); ringsB.push(rb);
  }
  P.add(skin, loft(rings, { closed: false }));
  P.add(belly, loft(ringsB, { closed: false }));
  // ring frames every 10 m (dark bands)
  const band = M("zepband", { color: 0x2a2a2a, roughness: 0.6 });
  for (let z = -L / 2 + 25; z < L / 2 - 10; z += 10) P.add(band, G.torus(prof(z) + 0.05, 0.12, 4, 17), [0, 0, z], [0, 0, 0]);
  // cruciform tail fins with rudders and elevators
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-26, 0); fin.lineTo(-24, 9.5); fin.lineTo(-12, 9.5); fin.lineTo(0, 1.5);
    const g = new THREE.ExtrudeGeometry(fin, { depth: 0.5, bevelEnabled: false });
    g.translate(0, 0, -0.25); g.rotateY(-Math.PI / 2);
    const m = xform([0, 0, -L / 2 + 30], [0, 0, k * 90]).multiply(xform([0, prof(-L / 2 + 22) - 1.5, 0]));
    P.addM(skin, g, m);
  }
  // control gondola forward, engine gondolas with propellers, keel walkway fairing
  const gm = M("gondola", { color: 0x5a5c58, roughness: 0.5, metalness: 0.3, rim: 0.8 });
  P.add(gm, lathe([[0.1, -8], [1.2, -6.5], [1.3, -2], [1.3, 3], [1.1, 5.5], [0.1, 7]], 16), [0, -R - 3.2, 58], [90, 0, 0]);
  P.add(VM.dark(), G.box(2.3, 0.5, 5.0), [0, -R - 2.5, 60.5]);
  for (const [x, z] of [[0, -40], [7.5, -10], [-7.5, -10], [0, 20]]) {
    P.add(gm, lathe([[0.1, -4], [0.9, -3], [1.0, 0], [0.9, 2.5], [0.1, 3.5]], 14), [x, -R - 2.2 + Math.abs(x) * 0.35, z], [90, 0, 0]);
    for (const sx of [1, -1]) P.add(VM.iron(0x2a2a2a), G.box(0.12, 2.4, 0.12), [x + sx * 0.4, -R - 0.8 + Math.abs(x) * 0.35, z], [0, 0, sx * 12]);
  }
  P.add(VM.iron(0x3a3a3a), G.box(1.4, 1.0, L * 0.7), [0, -R + 0.1, 0]);
  return P;
}
// Zeppelin (R-class, 196 m). Options: color (silver-grey), black (night-raider black underside), under, number (e.g. "L 31"),
//   lit (gondola windows), caught (lit from below by searchlights: caughtFrom [dx, dy, dz] offset, caughtPower),
//   motion as aircraft (path at altitude, speed ~ 25 m/s), scale (default 1 = real size)
PROPS.zeppelin = (p, ctx) => {
  const g = new THREE.Group();
  g.add(built("zeppelin:" + JSON.stringify([p.color, p.black, p.under]), () => zeppelinParts(p)));
  const props = [];
  for (const [x, z] of [[0, -40], [7.5, -10], [-7.5, -10], [0, 20]]) {
    const hub = new THREE.Group(); hub.position.set(x, -11.95 - 2.2 + Math.abs(x) * 0.35, z - 4.2); hub.rotation.y = Math.PI;
    const d = propBlur(3.6); hub.add(d);
    const b = new THREE.Mesh(propGeo(3.4, 0.28), M("propwood", { color: 0x5a3a20, roughness: 0.3 })); hub.add(b);
    g.add(hub); props.push({ hub, b });
  }
  if (p.number) for (const sx of [1, -1]) { const m = labelPlane(p.number, 14, 4, { color: p.black ? "#d8d4c8" : "#1a1a1a", font: "'IM Fell English', Georgia, serif", weight: 600 }); m.position.set(sx * 11.2, -4.5, 55); m.rotation.y = sx * Math.PI / 2; m.rotation.x = 0; g.add(m); }
  if (p.lit) { const w = new THREE.Mesh(G.box(2.35, 0.3, 4.6), glowMaterial(0xffc27a, 2)); w.position.set(0, -11.95 - 2.5, 60.5); w.layers.set(1); g.add(w); }
  // caught in the searchlights: a cold light from below, fixed to the airship (no falloff)
  if (p.caught) {
    const spot = new THREE.SpotLight(0xdde6ff, p.caughtPower ?? 5, 0, 0.18, 0.5, 0);
    const cf = p.caughtFrom || [-150, -800, 100];
    spot.position.set(cf[0], cf[1], cf[2]);
    spot.target.position.set(0, 0, 0);
    g.add(spot, spot.target);
  }
  const root = new THREE.Group(); root.add(g);
  g.scale.setScalar(p.scale ?? 1);
  const state = travel({ ...p, y: p.y ?? 900 }, ctx, { length: 196, width: 24, round: 200, ground: false, speed: 22 });
  return {
    object: root, focus: [0, 0, 0],
    update(t) {
      const s = state(t);
      applyState(root, s);
      root.rotation.z = Math.sin(t * 0.2) * 0.01; root.rotation.x += Math.sin(t * 0.13) * 0.006;
      for (const pr of props) pr.b.rotation.z = t * 0.6;
    },
  };
};
