// Boeing 737-800 — procedural model at real dimensions (length 39.5 m, span 35.8 m with blended
// winglets, height 12.5 m) in the fictional "SF Bay Air" livery (Golden Gate motif on the tail).
// Authentic 737 cues: pointed nose with the classic cockpit window set + eyebrow windows, flattened
// "hamster pouch" CFM56-7 nacelles hung close under the wing, dorsal fin, blended winglets,
// inward-retracting main gear with exposed wheels, forward-retracting nose gear with doors,
// slats + double-slotted flaps, spoilers (speedbrakes), spinning fans with the spiral spinner.
//
// Design frame: x right, y up with the ground at y = 0 (static), z aft from the nose tip.
// Everything is ONE skinned mesh (one draw call) on one generated 2048² atlas.
import * as THREE from 'three';
import { Atlas } from '../atlas.js';
import { buildB737Cockpit } from '../cockpit/b737.js';
import { PartBuilder, loftGeometry, loftMapper, stationTable, lathe, strut, ellipsoid, box, wheel, swatchUV, mirrorX, wingGeometry, lerp, nacaThickness, nacaCamber } from '../geom.js';
import { planform, bodyMaterial, fitToConfig, toBodyFrame, rot, offset, DEG, V3 } from './common.js';

const TAU = Math.PI * 2;
const NO_SURFACES = Object.freeze({ elevator: 0, aileron: 0, rudder: 0 });

export const DESIGN = {
  id: 'b737',
  length: 39.47,
  wingspan: 35.79,
  gearHeight: 2.9,
  cgZ: 18.6,
  mainZ: 19.8,
  wheels: [
    { x: 0, y: 0, z: 4.2, role: 'nose' },
    { x: -2.86, y: 0, z: 19.8, role: 'mainL' },
    { x: 2.86, y: 0, z: 19.8, role: 'mainR' },
  ],
  wheelR: { nose: 0.343, main: 0.565 },
  eye: [-0.55, 4.7, 3.05],
  engineX: 4.9,
  engineY: 1.3,
};

const WHITE = '#f4f5f2';
const NAVY = '#0e2a4f';
const ORANGE = '#c8462c'; // International Orange
const BELLY = '#c5cad0';
const GLASS = '#121b24';

// ------------------------------------------------------------------------------------ fuselage
const FUSE = stationTable({
  top: [[0, 3.2], [0.12, 3.36], [0.35, 3.58], [0.7, 3.84], [1.1, 4.06], [1.5, 4.24], [1.85, 4.4], [2.15, 4.64], [2.5, 4.92], [2.9, 5.15], [3.5, 5.33], [4.3, 5.42], [5.2, 5.45], [6.0, 5.45], [26, 5.45], [30, 5.42], [33, 5.34], [36, 5.22], [38.5, 5.12], [39.47, 5.08]],
  bot: [[0, 3.13], [0.12, 2.98], [0.35, 2.76], [0.7, 2.47], [1.2, 2.16], [1.8, 1.9], [2.6, 1.7], [3.6, 1.56], [4.8, 1.48], [6.0, 1.45], [25.5, 1.45], [27.5, 1.56], [29.5, 1.9], [31.5, 2.45], [33.5, 3.08], [35.5, 3.72], [37.5, 4.32], [39.0, 4.72], [39.47, 4.84]],
  w: [[0, 0.04], [0.12, 0.27], [0.35, 0.5], [0.7, 0.77], [1.2, 1.06], [1.8, 1.33], [2.6, 1.58], [3.6, 1.76], [4.8, 1.86], [6.0, 1.88], [26, 1.88], [29, 1.79], [32, 1.55], [35, 1.15], [37.5, 0.72], [39.0, 0.4], [39.47, 0.26]],
  n: [[0, 2.15], [3, 2.05], [6, 2.0], [26, 2.0], [39.47, 2.0]],
  nBot: [[0, 2.15], [6, 2.2], [26, 2.2], [39.47, 2.1]],
});
function fuseSection(z, o) {
  const s = FUSE(z, o);
  o.cy = (s.top + s.bot) / 2;
  o.hTop = s.top - o.cy;
  o.hBot = o.cy - s.bot;
  return o;
}
const ZSPLIT = 19.75;
const DOOR_TH = 0.16; // nose gear doors: theta extent from the keel line

// nacelle (CFM56-7B with the flattened "hamster pouch" bottom)
const NAC = stationTable({
  hTop: [[12.9, 0.8], [13.0, 0.88], [13.25, 0.97], [13.8, 1.02], [14.8, 1.03], [16.0, 0.98], [17.2, 0.86], [17.95, 0.71]],
  hBot: [[12.9, 0.6], [13.0, 0.68], [13.25, 0.76], [13.8, 0.81], [14.8, 0.83], [16.0, 0.8], [17.2, 0.71], [17.95, 0.62]],
  w: [[12.9, 0.79], [13.0, 0.87], [13.25, 0.96], [13.8, 1.02], [14.8, 1.04], [16.0, 0.99], [17.2, 0.86], [17.95, 0.71]],
});

/** Builds the 737. */
export function build({ config, quality = 'high', renderer, fogUniforms = null } = {}) {
  const tBuild = performance.now();
  const fit = fitToConfig(DESIGN, config);
  const atlas = new Atlas(2048, quality === 'low' ? 2048 : 2048);
  const R = {
    fuseA: atlas.rect(0, 0, 2048, 640),
    fuseB: atlas.rect(0, 640, 2048, 640),
    wing: atlas.rect(0, 1280, 1024, 384),
    fin: atlas.rect(1024, 1280, 1024, 512),
    stab: atlas.rect(0, 1664, 512, 192),
    nac: atlas.rect(512, 1664, 512, 128),
    nacL: atlas.rect(512, 1792, 512, 128),
    winglet: atlas.rect(1024, 1792, 256, 256),
    belly: atlas.rect(0, 1856, 512, 128),
    spinner: atlas.rect(1280, 1792, 256, 128),
    pylon: atlas.rect(1280, 1920, 256, 128),
  };
  atlas.swatchArea(1536, 1792, 512, 256, 16);
  const S = {
    white: atlas.swatch('white', WHITE, 0.32, 0),
    navy: atlas.swatch('navy', NAVY, 0.3, 0),
    orange: atlas.swatch('orange', ORANGE, 0.32, 0),
    belly: atlas.swatch('belly', BELLY, 0.38, 0.05),
    grey: atlas.swatch('grey', '#8e949b', 0.4, 0.3),
    tyre: atlas.swatch('tyre', '#1c1c1d', 0.88, 0),
    hub: atlas.swatch('hub', '#b8bcc2', 0.3, 0.75),
    chrome: atlas.swatch('chrome', '#d9dde2', 0.12, 1),
    steel: atlas.swatch('steel', '#7d8288', 0.35, 0.8),
    gearGrey: atlas.swatch('gearGrey', '#a9adb2', 0.45, 0.25),
    dark: atlas.swatch('dark', '#2a2d31', 0.6, 0.15),
    black: atlas.swatch('black', '#0b0c0e', 0.7, 0),
    duct: atlas.swatch('duct', '#3b3f45', 0.5, 0.4),
    fan: atlas.swatch('fan', '#5c6168', 0.28, 0.85),
    nozzle: atlas.swatch('nozzle', '#6f6a64', 0.45, 0.7),
    hot: atlas.swatch('hot', '#4a4038', 0.55, 0.6),
    well: atlas.swatch('well', '#4b5056', 0.7, 0.2),
    lightR: atlas.swatch('lightR', '#ff2a1a', 0.2, 0),
    lightG: atlas.swatch('lightG', '#18ff5a', 0.2, 0),
    lens: atlas.swatch('lens', '#e9f2ff', 0.05, 0.3),
    antenna: atlas.swatch('antenna', '#e8e9e6', 0.4, 0),
    glass: atlas.swatch('glass', GLASS, 0.05, 0),
  };
  const pb = new PartBuilder();
  const lightsDef = [];
  const anchors = {};

  // ---------------------------------------------------------------- fuselage (two lofts: 2x texel density)
  const zsA = [];
  for (let z = 0; z < 0.6; z += 0.05) zsA.push(z);
  for (let z = 0.6; z < 6.4; z += 0.2) zsA.push(z);
  for (let z = 6.4; z < ZSPLIT; z += 0.9) zsA.push(z);
  zsA.push(ZSPLIT);
  const zsB = [ZSPLIT];
  for (let z = ZSPLIT + 0.75; z < 26; z += 0.95) zsB.push(z);
  for (let z = 26; z < 39.47; z += 0.42) zsB.push(z);
  zsB.push(39.47);
  pb.add(loftGeometry({ zs: zsA, section: fuseSection, radial: 72, uv: R.fuseA }));
  pb.add(loftGeometry({ zs: zsB, section: fuseSection, radial: 72, uv: R.fuseB, capEnd: S.nozzle }));
  const FA = loftMapper(zsA, fuseSection);
  const FB = loftMapper(zsB, fuseSection);
  // APU exhaust
  pb.add(strut([0, 4.96, 39.3], [0, 4.98, 39.62], 0.17, { sw: S.hot, segments: 16, r1: 0.15 }));
  pb.add(strut([0, 4.98, 39.55], [0, 4.985, 39.63], 0.12, { sw: S.black, segments: 16 }));

  // wing-to-body fairing (belly bulge around the wing root + main gear wells)
  const bulge = (z) => Math.sin(Math.PI * Math.min(Math.max((z - 12.6) / (24.8 - 12.6), 0), 1)) ** 0.7;
  const zsF = [];
  for (let z = 12.6; z <= 24.8 + 1e-6; z += 0.4) zsF.push(z);
  const fairSection = (z, o) => fuseSection(z, o);
  const TH = 1.35;
  const fair = loftGeometry({ zs: zsF, section: fairSection, radial: 40, theta: [-TH, TH], uv: R.belly });
  {
    // push the lower fuselage out into a smooth keel bulge that fades to zero at the edges
    const p = fair.attributes.position;
    const cols = 41;
    const sec = {};
    for (let k = 0; k < p.count; k++) {
      const i = k % cols;
      const z = p.getZ(k);
      const th = -TH + (2 * TH * i) / (cols - 1);
      fuseSection(z, sec);
      const g = Math.cos((th / TH) * (Math.PI / 2)) ** 1.6;
      const d = bulge(z) * g * 0.34 - 0.01 * (1 - g);
      const dx = p.getX(k);
      const dy = p.getY(k) - sec.cy;
      const L = Math.hypot(dx, dy) || 1;
      p.setXYZ(k, dx + (dx / L) * d, p.getY(k) + (dy / L) * d * 0.75, z);
    }
    fair.computeVertexNormals();
  }
  pb.add(fair);

  // ---------------------------------------------------------------- wing
  const dih = Math.tan(6 * DEG);
  const wy = 2.05;
  const W = planform([
    { s: 0, le: [0, wy, 14.2], chord: 7.9, t: 0.155, twist: 2.5 * DEG },
    { s: 1.5, le: [1.5, wy + 1.5 * dih, 14.8], chord: 7.3, t: 0.15, twist: 2.2 * DEG },
    { s: 5.6, le: [5.6, wy + 5.6 * dih, 16.95], chord: 4.9, t: 0.13, twist: 1.0 * DEG },
    { s: 16.4, le: [16.4, wy + 16.4 * dih, 22.55], chord: 1.42, t: 0.105, twist: -1.5 * DEG },
  ]);
  const WT = { m: 0.022, p: 0.42, nChord: 18, uv: R.wing };
  // chord fraction of a z position on a station
  const cAt = (z) => (st) => (z - st.le[2]) / st.chord;
  const piece = (sa, sb, o = {}) => {
    const st = W.stations(sa, sb, o.n ?? 4);
    for (const s of st) {
      if (o.c1f) s.c1 = o.c1f(s);
      if (o.c0f) s.c0 = o.c0f(s);
    }
    return wingGeometry({ stations: st, ...WT, capRoot: false, capTip: false, ...o });
  };
  /** upper/lower surface point (design) on the wing at span s, chord fraction c */
  const surf = (s, c, upper = true, pf = W, m = WT.m, p = WT.p) => {
    const st = pf.at(s);
    const [yc] = nacaCamber(c, m, p);
    const th = Math.max(nacaThickness(c, st.t), 0.002);
    const y = (yc + (upper ? th : -th)) * st.chord;
    const tw = st.twist ?? 0;
    // twist rotates about the span axis (x): dir = (0, -sin, cos)·, up = (0, cos, sin)
    const dz = Math.cos(tw);
    const dy = -Math.sin(tw);
    return [st.le[0], st.le[1] + dy * c * st.chord + Math.cos(tw) * y, st.le[2] + dz * c * st.chord + Math.sin(tw) * y];
  };
  const hingeC = { inFlap: 0.72, outFlap: 0.74, ail: 0.765, slat: 0.15, spoil0: 0.57, spoil1: 0.715 };
  const S_ = { root: 0, body: 1.5, inFlap0: 1.9, inFlap1: 5.35, outFlap0: 6.25, outFlap1: 12.15, ail0: 12.25, ail1: 15.55, slat0: 6.35, slat1: 16.2, tip: 16.4 };
  const bones = { flaps: [], slats: [], spoilers: [], ailerons: [] };
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    // inboard wing (root .. inboard flap), TE part inboard of the flap
    pb.add(M(piece(S_.root, S_.inFlap0, { n: 2 })));
    pb.add(M(piece(S_.inFlap0, S_.inFlap1, { c1f: () => hingeC.inFlap - 0.004, n: 3 })));
    // engine gap station: fixed TE
    pb.add(M(piece(S_.inFlap1, S_.outFlap0, { n: 1 })));
    // outboard: slats ahead, flaps / ailerons behind
    pb.add(M(piece(S_.outFlap0, S_.slat0, { c1f: () => hingeC.outFlap - 0.004, n: 1 })));
    pb.add(M(piece(S_.slat0, S_.outFlap1, { c0f: () => hingeC.slat + 0.003, c1f: () => hingeC.outFlap - 0.004, n: 4, roundNose: true })));
    pb.add(M(piece(S_.outFlap1, S_.ail0, { c0f: () => hingeC.slat + 0.003, n: 1, roundNose: true })));
    pb.add(M(piece(S_.ail0, S_.ail1, { c0f: () => hingeC.slat + 0.003, c1f: () => hingeC.ail - 0.004, n: 3, roundNose: true })));
    pb.add(M(piece(S_.ail1, S_.slat1, { c0f: () => hingeC.slat + 0.003, n: 1, roundNose: true })));
    pb.add(M(piece(S_.slat1, S_.tip, { n: 1 })));
    // flaps (double slotted Fowler: aft + down)
    for (const [k, sa, sb, hc] of [[0, S_.inFlap0 + 0.02, S_.inFlap1 - 0.02, hingeC.inFlap], [1, S_.outFlap0 + 0.02, S_.outFlap1 - 0.02, hingeC.outFlap]]) {
      const name = `flap${k}${sfx}`;
      const pa = W.point(sa, hc);
      const pbb = W.point(sb, hc);
      pb.bone(name, 'root', [side * (pa[0] + pbb[0]) * 0.5, (pa[1] + pbb[1]) * 0.5 - 0.05, (pa[2] + pbb[2]) * 0.5]);
      pb.add(M(piece(sa, sb, { c0f: () => hc + 0.004, n: 3, capRoot: true, capTip: true })), name);
      const ax = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
      if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
      const chordDir = new THREE.Vector3(0, -0.12, 1).normalize();
      bones.flaps.push({ name, axis: ax, slide: chordDir, travel: (W.at((sa + sb) / 2).chord * 0.24) });
    }
    // slats: forward + droop
    {
      const name = 'slat' + sfx;
      const pa = W.point(S_.slat0, hingeC.slat);
      const pbb = W.point(S_.slat1, hingeC.slat);
      pb.bone(name, 'root', [side * (pa[0] + pbb[0]) * 0.5, (pa[1] + pbb[1]) * 0.5, (pa[2] + pbb[2]) * 0.5]);
      pb.add(M(piece(S_.slat0 + 0.02, S_.slat1 - 0.02, { c1f: () => hingeC.slat, n: 6, capRoot: true, capTip: true })), name);
      const ax = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
      if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
      bones.slats.push({ name, axis: ax, slide: new THREE.Vector3(0, -0.35, -1).normalize() });
    }
    // aileron
    {
      const name = 'aileron' + sfx;
      const pa = W.point(S_.ail0, hingeC.ail);
      const pbb = W.point(S_.ail1, hingeC.ail);
      pb.bone(name, 'root', [side * (pa[0] + pbb[0]) * 0.5, (pa[1] + pbb[1]) * 0.5, (pa[2] + pbb[2]) * 0.5]);
      pb.add(M(piece(S_.ail0 + 0.02, S_.ail1 - 0.02, { c0f: () => hingeC.ail + 0.004, n: 3, capRoot: true, capTip: true })), name);
      const ax = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
      if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
      bones.ailerons.push({ name, axis: ax, side });
    }
    // spoiler panels (upper surface plates hinged at their front edge)
    const panels = [[2.0, 3.65, true], [3.7, 5.3, true], [6.4, 7.8, false], [7.85, 9.25, false], [9.3, 10.7, false], [10.75, 12.05, false]];
    panels.forEach(([sa, sb, ground], k) => {
      const name = `spoiler${k}${sfx}`;
      const g = surfacePlate(surf, sa, sb, hingeC.spoil0, hingeC.spoil1, 0.025, R.wing, W);
      const fa = surf(sa, hingeC.spoil0);
      const fb = surf(sb, hingeC.spoil0);
      pb.bone(name, 'root', [side * (fa[0] + fb[0]) / 2, (fa[1] + fb[1]) / 2, (fa[2] + fb[2]) / 2]);
      pb.add(M(g), name);
      const ax = new THREE.Vector3(fb[0] - fa[0], fb[1] - fa[1], fb[2] - fa[2]).normalize();
      if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
      bones.spoilers.push({ name, axis: ax, ground, side });
    });
    // flap track fairings ("canoes")
    for (const s of [3.4, 7.0, 9.4, 11.7]) {
      const st = W.at(s);
      const z0 = st.le[2] + st.chord * 0.52;
      const z1 = st.le[2] + st.chord * 1.18;
      const yTop = surf(s, 0.75, false)[1];
      pb.add(M(canoe([s, yTop + 0.06, z0], z1 - z0, 0.12, 0.36, S.white)));
    }
    // winglet (blended): stations curving up from the tip
    const tip = W.at(S_.tip);
    const wl = [];
    const rB = 0.7;
    const nB = 5;
    for (let i = 0; i <= nB + 3; i++) {
      let ang;
      let x;
      let y;
      let z;
      const lean = 0.18; // outward cant from vertical
      if (i <= nB) {
        ang = (i / nB) * (Math.PI / 2 - lean);
        x = S_.tip + Math.sin(ang) * rB;
        y = tip.le[1] + (1 - Math.cos(ang)) * rB;
        z = tip.le[2] + i * 0.1;
      } else {
        ang = Math.PI / 2 - lean;
        const h = ((i - nB) / 3) * 2.05;
        x = S_.tip + Math.sin(ang) * rB + Math.sin(lean) * h;
        y = tip.le[1] + (1 - Math.cos(ang)) * rB + Math.cos(lean) * h;
        z = tip.le[2] + nB * 0.1 + h * 0.62;
      }
      const f = i <= nB ? 0 : (i - nB) / 3;
      const chord = lerp(tip.chord - (i <= nB ? i * 0.06 : nB * 0.06), 0.42, f);
      wl.push({ le: [x, y, z], chord, t: lerp(0.1, 0.08, f), up: [-Math.sin(ang), Math.cos(ang), 0], dir: [0, 0, 1], s: i / (nB + 3) });
    }
    pb.add(M(wingGeometry({ stations: wl, m: 0.0, nChord: 12, uv: R.winglet, capRoot: false, capTip: true })));
    // nav light at the wingtip LE, strobe + white aft position light at the TE
    const tipLE = [side * (S_.tip + 0.05), tip.le[1] + 0.05, tip.le[2] + 0.12];
    pb.add(ellipsoid(tipLE, [0.05, 0.05, 0.1], { sw: side > 0 ? S.lightG : S.lightR, w: 8, h: 6 }));
    lightsDef.push({ type: 'nav', color: side > 0 ? 0x2bff6a : 0xff3322, pos: [tipLE[0] + side * 0.04, tipLE[1], tipLE[2] - 0.08], dir: [side * 0.6, 0, -0.8] });
    lightsDef.push({ type: 'strobe', color: 0xffffff, pos: [side * (S_.tip + 0.1), tip.le[1] + 0.1, tip.le[2] + tip.chord + 0.25] });
    lightsDef.push({ type: 'nav', color: 0xffffff, pos: [side * (S_.tip + 0.08), tip.le[1] + 0.05, tip.le[2] + tip.chord + 0.3], dir: [0, 0, 1] });
    // landing light in the wing root leading edge (fixed, 737NG)
    const ll = W.point(2.6, 0.01);
    pb.add(ellipsoid([side * ll[0], ll[1] - 0.06, ll[2] + 0.05], [0.16, 0.07, 0.03], { sw: S.lens, w: 12, h: 6 }));
    if (side < 0) lightsDef.push({ type: 'landing', color: 0xfff4e0, pos: [-2.6, ll[1] - 0.06, ll[2]], dir: [0, -0.04, -1] });
    lightsDef.push({ type: 'landing', color: 0xfff4e0, pos: [side * 2.6, ll[1] - 0.06, ll[2] - 0.03], dir: [side * 0.05, -0.04, -1], size: 0.9 });
  }

  // ---------------------------------------------------------------- engines
  const EX = DESIGN.engineX;
  const EY = DESIGN.engineY;
  const nacSection = (z, o) => {
    const s = NAC(z, o);
    o.cx = EX;
    o.cy = EY + (s.hTop - s.hBot) * 0.0;
    o.hTop = s.hTop;
    o.hBot = s.hBot;
    o.w = s.w;
    o.n = 2.0;
    o.nBot = 2.9; // flattened bottom
    return o;
  };
  const zsN = [12.9, 12.93, 12.97, 13.02, 13.1, 13.2, 13.35, 13.55, 13.8, 14.2, 14.8, 15.5, 16.2, 16.8, 17.3, 17.7, 17.95];
  const nacG = loftGeometry({ zs: zsN, section: nacSection, radial: 48, uv: R.nac });
  // inlet duct (inward facing) down to the fan face
  const ductSection = (z, o) => {
    const k = (z - 12.9) / 0.85;
    o.cx = EX;
    o.cy = EY - 0.02;
    o.hTop = lerp(0.79, 0.76, k);
    o.hBot = lerp(0.59, 0.72, k);
    o.w = lerp(0.78, 0.76, k);
    o.n = 2.0;
    o.nBot = lerp(2.9, 2.1, k);
    return o;
  };
  const ductG = swatchUV(loftGeometry({ zs: [12.9, 13.1, 13.35, 13.6, 13.75], section: ductSection, radial: 40, flip: true }), S.duct);
  // fan exit (bypass) nozzle inner + core cowl + primary nozzle + plug
  const coreG = lathe([[0.001, 19.25], [0.12, 19.05], [0.3, 18.6], [0.4, 18.15], [0.47, 17.9], [0.58, 17.5], [0.62, 17.2]].map(([r, z]) => [r, -z]), 28);
  const nozG = lathe([[0.42, -18.62], [0.5, -18.2], [0.6, -17.75], [0.65, -17.4]], 28);
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    const ng = nacG.clone();
    if (side < 0) shiftUV(ng, R.nac, R.nacL);
    pb.add(M(ng));
    pb.add(M(ductG.clone()));
    // core cowl (lathe along -y -> rotate to +z)
    const core = coreG.clone();
    core.rotateX(-Math.PI / 2);
    core.translate(EX, EY - 0.02, 0);
    swatchUV(core, S.nozzle);
    pb.add(M(core));
    const noz = nozG.clone();
    noz.rotateX(-Math.PI / 2);
    noz.translate(EX, EY - 0.02, 0);
    swatchUV(noz, S.hot);
    pb.add(M(noz));
    // bypass duct exit (dark ring inside the fan nozzle)
    pb.add(M(swatchUV(loftGeometry({ zs: [17.55, 17.95], section: (z, o) => Object.assign(o, { cx: EX, cy: EY - 0.01, hTop: 0.69, hBot: 0.6, w: 0.69, n: 2, nBot: 2.6 }), radial: 32, flip: true }), S.black)));
    // fan: spinner + 24 wide-chord blades (spins). NOT mirrored: both CFM56s are the same
    // engine turning the same way (clockwise seen from behind), spinner spiral included
    const fanName = 'fan' + sfx;
    pb.bone(fanName, 'root', [side * EX, EY - 0.02, 13.75]);
    const spin = lathe([[0.001, 0], [0.06, 0.05], [0.13, 0.16], [0.2, 0.31], [0.25, 0.46], [0.27, 0.56], [0.27, 0.6]].map(([r, z]) => [r, -z]).reverse(), 32, R.spinner);
    spin.rotateX(-Math.PI / 2);
    spin.translate(side * EX, EY - 0.02, 13.28);
    pb.add(spin, fanName);
    pb.add(fanBlades([side * EX, EY - 0.02, 13.86], 0.27, 0.75, 24, S.fan), fanName);
    // dark disc behind the blades (fan hub / core inlet), facing the intake
    const hubDisc = new THREE.CircleGeometry(0.735, 32);
    hubDisc.rotateY(Math.PI);
    hubDisc.translate(side * EX, EY - 0.02, 13.98);
    pb.add(swatchUV(hubDisc, S.dark), fanName);
    // pylon: from the nacelle top, forward of the wing, faired into the wing underside
    const zsP = [];
    for (let z = 13.7; z <= 20.6; z += 0.35) zsP.push(z);
    const wingLow = (z) => {
      const st = W.at(EX);
      const c = Math.min(Math.max((z - st.le[2]) / st.chord, 0), 1);
      return z < st.le[2] ? st.le[1] + 0.05 : surf(EX, c, false)[1];
    };
    const pylonSection = (z, o) => {
      const nt = z < 17.9 ? EY + NAC(z, {}).hTop - 0.06 : lerp(EY + 0.65, wingLow(20.6) - 0.08, (z - 17.9) / 2.7);
      const top = Math.max(wingLow(z) + 0.25, nt + 0.12);
      const bot = Math.min(nt, top - 0.12);
      const tail = Math.min(Math.max((z - 18.5) / 2.1, 0), 1);
      o.cx = EX;
      o.cy = (top + bot) / 2;
      o.hTop = (top - bot) / 2;
      o.hBot = (top - bot) / 2;
      o.w = lerp(0.2, 0.05, tail) * Math.min(1, (z - 13.6) / 0.6);
      o.n = 3.5;
      return o;
    };
    pb.add(M(loftGeometry({ zs: zsP, section: pylonSection, radial: 20, uv: R.pylon })));
  }
  anchors.exhausts = [[EX, EY - 0.02, 19.2], [-EX, EY - 0.02, 19.2]];

  // ---------------------------------------------------------------- empennage
  // horizontal stabiliser (7° dihedral) + elevators
  const sdih = Math.tan(7 * DEG);
  const sy = 4.25;
  const ST = planform([
    { s: 0, le: [0, sy, 32.6], chord: 4.5, t: 0.1, twist: -1 * DEG },
    { s: 1.3, le: [1.3, sy + 1.3 * sdih, 33.35], chord: 4.0, t: 0.1, twist: -1 * DEG },
    { s: 7.17, le: [7.17, sy + 7.17 * sdih, 37.1], chord: 1.35, t: 0.085, twist: -1 * DEG },
  ]);
  const elevC = 0.7;
  const stabPiece = (sa, sb, o) => {
    const st = ST.stations(sa, sb, 4);
    for (const s of st) {
      if (o.c1 !== undefined) s.c1 = o.c1;
      if (o.c0 !== undefined) s.c0 = o.c0;
    }
    return wingGeometry({ stations: st, m: 0, nChord: 12, uv: R.stab, capRoot: false, ...o });
  };
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    pb.add(M(stabPiece(0, 1.3, {})));
    pb.add(M(stabPiece(1.3, 7.17, { c1: elevC - 0.004, capTip: true })));
    const pa = ST.point(1.35, elevC);
    const pbb = ST.point(6.9, elevC);
    pb.bone('elevator' + sfx, 'root', [side * (pa[0] + pbb[0]) / 2, (pa[1] + pbb[1]) / 2, (pa[2] + pbb[2]) / 2]);
    pb.add(M(stabPiece(1.35, 6.95, { c0: elevC + 0.004, capTip: true, capRoot: true })), 'elevator' + sfx);
    const ax = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
    if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
    bones['elevAxis' + sfx] = ax;
  }
  // vertical fin + rudder + dorsal fin
  const fy0 = 5.2;
  const FIN = planform([
    { s: fy0, le: [0, fy0, 30.3], chord: 7.0, t: 0.11, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 12.5, le: [0, 12.5, 36.55], chord: 2.25, t: 0.09, up: [1, 0, 0], dir: [0, 0, 1] },
  ]);
  const rudC = 0.7;
  const finPiece = (sa, sb, o) => {
    const st = FIN.stations(sa, sb, 5);
    for (const s of st) {
      if (o.c1 !== undefined) s.c1 = o.c1;
      if (o.c0 !== undefined) s.c0 = o.c0;
    }
    return wingGeometry({ stations: st, m: 0, nChord: 14, uv: R.fin, capRoot: false, ...o });
  };
  pb.add(finPiece(fy0, 12.5, { c1: rudC - 0.003, capTip: true }));
  {
    const pa = FIN.point(fy0 + 0.35, rudC);
    const pbb = FIN.point(12.5, rudC);
    pb.bone('rudder', 'root', [0, (pa[1] + pbb[1]) / 2, (pa[2] + pbb[2]) / 2]);
    pb.add(finPiece(fy0 + 0.35, 12.5, { c0: rudC + 0.003, capTip: true, capRoot: true }), 'rudder');
    bones.rudAxis = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
  }
  const DF = planform([
    { s: 5.25, le: [0, 5.25, 26.4], chord: 4.4, t: 0.05, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 5.8, le: [0, 5.8, 29.3], chord: 2.0, t: 0.1, up: [1, 0, 0], dir: [0, 0, 1] },
    { s: 6.4, le: [0, 6.4, 30.9], chord: 0.7, t: 0.16, up: [1, 0, 0], dir: [0, 0, 1] },
  ]);
  pb.add(wingGeometry({ stations: DF.stations(5.25, 6.4, 6), m: 0, nChord: 10, uv: R.fin, capRoot: false, capTip: false }));
  // beacon (top + bottom), tail strobe, antennas, pitot probes
  pb.add(ellipsoid([0, 5.5, 18.8], [0.07, 0.06, 0.12], { sw: S.lightR, w: 8, h: 6 }));
  pb.add(ellipsoid([0, 1.43, 15.6], [0.07, 0.06, 0.12], { sw: S.lightR, w: 8, h: 6 }));
  lightsDef.push({ type: 'beacon', color: 0xff2200, pos: [0, 5.58, 18.8] });
  lightsDef.push({ type: 'beacon', color: 0xff2200, pos: [0, 1.36, 15.6], phase: 0.5 });
  lightsDef.push({ type: 'strobe', color: 0xffffff, pos: [0, 4.95, 39.5], phase: 0.6 });
  pb.add(antennaBlade([0, 5.43, 9.5], 0.45, 0.32, S.antenna));
  pb.add(antennaBlade([0, 5.43, 23.5], 0.4, 0.3, S.antenna));
  pb.add(antennaBlade([0, 1.47, 24.0], -0.3, 0.25, S.antenna));
  pb.add(antennaBlade([0, 1.47, 9.0], -0.25, 0.22, S.antenna));
  for (const side of [1, -1]) {
    pb.add(strut([side * 1.05, 3.65, 1.6], [side * 1.2, 3.62, 1.35], 0.012, { sw: S.chrome, segments: 6 }));
    pb.add(strut([side * 1.05, 3.65, 1.6], [side * 0.98, 3.66, 1.75], 0.02, { sw: S.chrome, segments: 6 }));
  }
  anchors.tail = [0, 4.9, 39.4];
  anchors.belly = [0, 1.4, 18.0];
  anchors.nose = [0, 3.15, 0];

  // ---------------------------------------------------------------- landing gear
  const wheels = fit.wheels;
  const gear = { wheels: [], main: [], nose: null };
  for (let i = 0; i < wheels.length; i++) {
    const w = wheels[i];
    if (w.role === 'nose') {
      const r = DESIGN.wheelR.nose;
      const axle = [0, w.y + r, w.z];
      const pivot = [0, 2.15, w.z + 0.05];
      pb.bone('noseGear', 'root', pivot);
      pb.bone('noseSteer', 'noseGear', [0, 1.2, w.z + 0.05]);
      pb.bone('nosePiston', 'noseSteer', [0, 0.95, w.z + 0.05]);
      pb.bone('noseWheel', 'nosePiston', axle);
      pb.add(strut(pivot, [0, 0.95, w.z + 0.05], 0.085, { sw: S.gearGrey, segments: 12 }), 'noseGear');
      pb.add(strut([0, 1.9, w.z + 0.05], [0, 1.25, w.z - 0.75], 0.04, { sw: S.gearGrey, segments: 8 }), 'noseGear'); // drag brace
      pb.add(strut([0, 1.1, w.z + 0.05], [0, axle[1] + 0.12, w.z + 0.05], 0.06, { sw: S.chrome, segments: 12 }), 'nosePiston');
      pb.add(box([0, axle[1], axle[2]], [0.46, 0.07, 0.08], { sw: S.gearGrey }), 'nosePiston');
      pb.add(strut([0, 1.05, w.z + 0.13], [0, axle[1] + 0.2, w.z + 0.16], 0.02, { sw: S.steel, segments: 5 }), 'nosePiston');
      pb.add(lightBox([0, 1.25, w.z - 0.08]), 'noseGear'); // taxi light on the strut
      for (const dx of [-0.17, 0.17]) pb.add(wheel([dx, axle[1], axle[2]], r, 0.19, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.55, spokes: 6 }), 'noseWheel');
      // gear doors: two long doors hinged along the well edges
      for (const side of [1, -1]) {
        const name = 'noseDoor' + (side > 0 ? 'R' : 'L');
        const zc = w.z - 0.5;
        // hinge on the door's outer edge (the patch spans theta 0.02..TH from the keel)
        const hinge = FA.point(zc, side > 0 ? DOOR_TH : TAU - DOOR_TH);
        pb.bone(name, 'root', [hinge.x, hinge.y + 0.006, zc]);
        pb.add(doorPanel(FA, side, w.z - 1.5, w.z + 0.45, S.white), name);
      }
      gear.nose = { i, r, rest: w.rest ?? 0 };
      gear.wheels.push({ i, role: 'nose', bone: 'noseWheel', r, rest: w.rest ?? 0 });
      lightsDef.push({ type: 'taxi', color: 0xfff6e6, pos: [0, 1.25, w.z - 0.16], dir: [0, -0.08, -1], size: 0.6 });
    } else {
      const side = Math.sign(w.x);
      const sfx = side > 0 ? 'R' : 'L';
      const r = DESIGN.wheelR.main;
      const axle = [w.x, w.y + r, w.z];
      const pivot = [side * 3.05, 2.32, w.z];
      const gName = 'main' + sfx;
      pb.bone(gName, 'root', pivot);
      pb.bone('piston' + sfx, gName, [w.x, 1.3, w.z]);
      pb.bone('mwheel' + sfx, 'piston' + sfx, axle);
      // outer cylinder from the wing pivot down to the oleo
      pb.add(strut(pivot, [w.x, 1.15, w.z], 0.14, { sw: S.gearGrey, segments: 14 }), gName);
      // side brace to the body + strut door (fairing plate on the outboard face)
      pb.add(strut([w.x - side * 0.05, 1.7, w.z - 0.05], [side * 2.55, 2.3, w.z - 0.75], 0.045, { sw: S.gearGrey, segments: 8 }), gName);
      pb.add(strutDoor(pivot, [w.x, 1.35, w.z], side, S.white), gName);
      // piston + axle + torque links
      pb.add(strut([w.x, 1.35, w.z], [w.x, axle[1] + 0.05, w.z], 0.1, { sw: S.chrome, segments: 12 }), 'piston' + sfx);
      pb.add(strut([w.x - 0.5, axle[1], w.z], [w.x + 0.5, axle[1], w.z], 0.07, { sw: S.gearGrey, segments: 10 }), 'piston' + sfx);
      pb.add(strut([w.x, 1.2, w.z - 0.18], [w.x, axle[1] + 0.25, w.z - 0.2], 0.03, { sw: S.steel, segments: 5 }), 'piston' + sfx);
      for (const dx of [-0.43, 0.43]) pb.add(wheel([w.x + dx, axle[1], axle[2]], r, 0.4, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.58, spokes: 8 }), 'mwheel' + sfx);
      gear.main.push({ i, side, r, rest: w.rest ?? 0, gName, pName: 'piston' + sfx });
      gear.wheels.push({ i, role: w.role, bone: 'mwheel' + sfx, r, rest: w.rest ?? 0 });
    }
  }

  // ---------------------------------------------------------------- paint + build
  const tPaint = performance.now();
  paint(atlas, R, { FA, FB, W, ST, FIN });
  const tPainted = performance.now();
  const tex = atlas.textures(renderer);
  const tTex = performance.now();
  const material = bodyMaterial(tex, { bumpScale: 0.45 });
  const { mesh, bones: B } = pb.build(material, { name: 'b737-body' });
  const tSkin = performance.now();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'b737';
  group.add(mesh);
  group.position.set(0, -fit.gearHeight, -fit.cgZ);

  const X = V3(1, 0, 0);
  const Y = V3(0, 1, 0);
  const Z = V3(0, 0, 1);
  const gearState = { spin: new Float32Array(wheels.length), omega: new Float32Array(wheels.length) };
  let fanAngle = 0;
  const tipY = W.at(S_.tip).le[1];
  anchors.wingtipL = [-(S_.tip + 0.2), tipY + 0.3, W.at(S_.tip).le[2] + 1.2];
  anchors.wingtipR = [S_.tip + 0.2, tipY + 0.3, W.at(S_.tip).le[2] + 1.2];
  // flap tips are where the strongest vortices form on approach
  const body = toBodyFrame(fit, { lights: lightsDef, anchors });
  const smooth01 = (a, b, x) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };

  const model = {
    timings: { geometry: Math.round(tPaint - tBuild), paint: Math.round(tPainted - tPaint), textures: Math.round(tTex - tPainted), skin: Math.round(tSkin - tTex) },
    id: 'b737',
    group,
    body: mesh,
    bones: B,
    atlas,
    textures: tex,
    material,
    fit,
    design: DESIGN,
    lights: body.lights,
    anchors: body.anchors,
    wheelContacts: body.wheelContacts,
    debrisColors: [WHITE, WHITE, WHITE, NAVY, ORANGE, BELLY, '#8e949b'],
    gear,
    info: {
      cockpitEye: fit.toBody(DESIGN.eye),
      cockpitFov: 64,
      cockpitPitch: -14 * DEG,
      chase: { distance: 58, height: 11 },
      radius: 21,
      length: DESIGN.length,
      wingspan: DESIGN.wingspan,
    },
    setView() {},
    animate(vs, dt) {
      dt = dt || 0;
      const s = vs.surfaces ?? NO_SURFACES;
      rot(B.elevatorR, bones.elevAxisR, -(s.elevator ?? 0) * 22 * DEG);
      rot(B.elevatorL, bones.elevAxisL, -(s.elevator ?? 0) * 22 * DEG);
      rot(B.rudder, bones.rudAxis, (s.rudder ?? 0) * 22 * DEG);
      const ail = s.aileron ?? 0;
      for (const a of bones.ailerons) rot(B[a.name], a.axis, (a.side > 0 ? -1 : 1) * ail * 18 * DEG);
      // flaps: 0..40 deg; Fowler travel saturates around flaps 15
      const fa = vs.flapsAngle ?? 0;
      const k = Math.min(fa / 15, 1);
      for (const f of bones.flaps) {
        rot(B[f.name], f.axis, Math.min(fa, 40) * 0.9 * DEG);
        offset(B[f.name], f.slide, f.travel * k);
      }
      // slats deploy with any flap setting
      const sk = smooth01(0, 5, fa);
      for (const sl of bones.slats) {
        rot(B[sl.name], sl.axis, -sk * 16 * DEG); // nose droops
        offset(B[sl.name], sl.slide, sk * 0.28);
      }
      // speedbrakes: flight spoilers in the air, all panels on the ground
      const sb = vs.speedbrake ?? 0;
      for (const sp of bones.spoilers) {
        let a = sb * (vs.onGround ? 55 : sp.ground ? 0 : 38);
        // roll spoilers assist the ailerons (up on the down-going wing)
        if (!sp.ground && !vs.onGround) a = Math.max(a, Math.max(0, -sp.side * ail) * 25);
        rot(B[sp.name], sp.axis, -a * DEG);
      }
      // fans: a readable, non-strobing spin speed
      fanAngle = (fanAngle + (1.2 + 6 * (vs.engineRpm ?? 0)) * TAU * dt) % TAU;
      // both turn clockwise seen from behind (same engine, not mirrored)
      if (B.fanR) rot(B.fanR, Z, -fanAngle);
      if (B.fanL) rot(B.fanL, Z, -fanAngle);
      // gear: p = 1 down, 0 up. Doors move first, then the legs swing
      const p = vs.gearPosition ?? 1;
      const leg = smooth01(0.08, 1, p);
      // nose doors: fully open in transit, slightly relaxed once down and locked, closed when up
      const door = p >= 0.999 ? 0.85 : smooth01(0, 0.12, p);
      rot(B.noseGear, X, (1 - leg) * 100 * DEG); // nose gear folds forward
      rot(B.noseDoorR, Z, door * 85 * DEG);
      rot(B.noseDoorL, Z, -door * 85 * DEG);
      for (const m of gear.main) rot(B[m.gName], Z, -m.side * (1 - leg) * 87 * DEG); // mains fold inboard
      // struts follow the wheel compression (only when the gear is down)
      for (const gw of gear.wheels) {
        const comp = p > 0.99 ? vs.gearCompression?.[gw.i] ?? gw.rest : 0;
        const d = Math.max(-0.45, Math.min(0.45, comp - gw.rest));
        if (gw.role === 'nose') {
          offset(B.nosePiston, Y, d);
          rot(B.noseSteer, Y, -(vs.steering ?? 0) * 60 * DEG * Math.min(1, p));
        } else {
          offset(gw.role === 'mainR' ? B.pistonR : B.pistonL, Y, d);
        }
        const om = gearState.omega;
        om[gw.i] = comp > 0.002 && vs.onGround ? (vs.groundSpeed ?? 0) / gw.r : om[gw.i] * Math.exp(-dt * 0.4);
        // spin-down brakes when retracting
        if (p < 0.98 && !vs.onGround) om[gw.i] *= Math.exp(-dt * 3);
        gearState.spin[gw.i] = (gearState.spin[gw.i] + om[gw.i] * dt) % TAU;
        rot(B[gw.bone], X, -gearState.spin[gw.i]);
      }
    },
    buildCockpit(opts) {
      return buildB737Cockpit(model, { ...opts, fuseSection, FA });
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      tex.map?.dispose();
      tex.orm?.dispose();
      mesh.skeleton.dispose();
    },
  };
  return model;
}

// ---------------------------------------------------------------------------------------- parts
/** Moves UVs from rect a to rect b (same size). */
function shiftUV(g, a, b) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) - a.x + b.x, uv.getY(i) - a.y + b.y);
  return g;
}

/** Thin plate following the upper wing surface between span sa..sb and chord c0..c1. */
function surfacePlate(surf, sa, sb, c0, c1, th, uv, W) {
  const ns = 3;
  const nc = 4;
  const pos = [];
  const uvs = [];
  const idx = [];
  const grid = (lift) => {
    const base = pos.length / 3;
    for (let i = 0; i <= ns; i++) {
      const s = lerp(sa, sb, i / ns);
      for (let j = 0; j <= nc; j++) {
        const c = lerp(c0, c1, j / nc);
        const p = surf(s, c, true);
        pos.push(p[0], p[1] + lift, p[2]);
        const st = W.at(s);
        uvs.push(uv.x + st.s * uv.w, uv.y + 0.5 * (1 - c) * uv.h);
      }
    }
    return base;
  };
  const top = grid(0.012);
  const bot = grid(0.012 - th);
  const q = (a, b, c, d) => idx.push(a, b, d, b, c, d);
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nc; j++) {
      const a = i * (nc + 1) + j;
      q(top + a, top + a + 1, top + a + nc + 2, top + a + nc + 1);
      q(bot + a + nc + 1, bot + a + nc + 2, bot + a + 1, bot + a);
    }
  }
  // edges
  for (let i = 0; i < ns; i++) {
    const a = i * (nc + 1);
    q(top + a + nc + 1, bot + a + nc + 1, bot + a, top + a);
    const b = i * (nc + 1) + nc;
    q(top + b, bot + b, bot + b + nc + 1, top + b + nc + 1);
  }
  for (let j = 0; j < nc; j++) {
    q(top + j + 1, bot + j + 1, bot + j, top + j);
    const e = ns * (nc + 1) + j;
    q(top + e, bot + e, bot + e + 1, top + e + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // orientation check: the top must face up
  const n = g.attributes.normal;
  if (n.getY(0) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}

/** Flap track fairing: pointed body hanging under the wing. */
function canoe([x, yTop, z0], len, w, h, sw) {
  const zs = [];
  for (let i = 0; i <= 12; i++) zs.push(z0 + (len * i) / 12);
  const g = loftGeometry({
    zs,
    radial: 14,
    section: (z, o) => {
      const u = (z - z0) / len;
      const f = Math.sin(Math.PI * Math.min(u * 1.25, 1) ** 0.6) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 * 0.85 : 1);
      const hh = h * Math.max(f, 0.05) * (0.7 + 0.3 * u);
      o.cx = x;
      o.cy = yTop - hh / 2;
      o.hTop = hh / 2;
      o.hBot = hh / 2;
      o.w = w * Math.max(f, 0.08);
      o.n = 2.2;
      return o;
    },
  });
  return swatchUV(g, sw);
}

/** Blade antenna (swept), base on the skin; h < 0 hangs below (belly). */
function antennaBlade(base, h, len, sw) {
  const shape = new THREE.Shape();
  const a = Math.abs(h);
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len * 1.05, a);
  shape.lineTo(len * 0.7, a);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2);
  // after rotateY(-90°) shape x runs along +z: the blade sweeps aft; belly antennas hang below
  if (h < 0) g.rotateZ(Math.PI);
  g.translate(base[0], base[1], base[2]);
  return swatchUV(g, sw);
}

/** Small light housing (taxi light on the nose gear). */
function lightBox(c) {
  return ellipsoid(c, [0.07, 0.06, 0.05], { w: 10, h: 6 });
}

/** Nose gear door: a skin patch of the fuselage loft (one side), hinged at its outer edge. */
function doorPanel(FA, side, z0, z1, sw) {
  const zs = [];
  for (let i = 0; i <= 6; i++) zs.push(lerp(z0, z1, i / 6));
  // patch between theta(bottom centre) and theta at x = halfW, slightly outside the skin
  const g = loftGeometry({
    zs,
    radial: 4,
    theta: side > 0 ? [0.02, DOOR_TH] : [TAU - DOOR_TH, TAU - 0.02],
    section: (z, o) => {
      const s = FA.section(z);
      Object.assign(o, s);
      o.w += 0.006;
      o.hBot += 0.006;
      return o;
    },
  });
  return swatchUV(g, sw);
}

/** Main gear strut door: a plate along the strut's outboard face. */
function strutDoor(top, bot, side, sw) {
  const g = box([0, 0, 0], [0.03, 1, 0.62], { sw });
  const A = new THREE.Vector3(...top);
  const B = new THREE.Vector3(...bot);
  const len = A.distanceTo(B);
  g.scale(1, len * 0.9, 1);
  const dir = B.clone().sub(A).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  g.applyQuaternion(q);
  const mid = A.clone().add(B).multiplyScalar(0.5);
  g.translate(mid.x + side * 0.16, mid.y, mid.z + 0.04);
  return g;
}

/**
 * 24 wide-chord, twisted fan blades (one geometry) facing forward (-z), turning clockwise seen
 * from behind (CFM56): each leading edge is forward AND ahead in the turning direction, so the
 * fan pushes air aft. Both faces of a blade have their own vertices (a shared, re-wound vertex
 * set made computeVertexNormals cancel the normals into noise: "crumpled foil" shading).
 */
function fanBlades(center, r0, r1, n, sw) {
  const parts = [];
  const steps = 5;
  for (let b = 0; b < n; b++) {
    const a0 = (b / n) * TAU;
    const pos = [];
    for (let i = 0; i <= steps; i++) {
      const r = lerp(r0, r1, i / steps);
      const twist = lerp(55, 25, i / steps) * DEG; // pitch angle from the disc plane
      const chord = lerp(0.2, 0.32, i / steps);
      const half = chord / 2;
      const ca = Math.cos(twist);
      const sa = Math.sin(twist);
      // leading edge (k = 1): forward (-z) and toward decreasing angle (clockwise from behind)
      for (const k of [1, -1]) {
        const ang = a0 - (k * half * ca) / r;
        pos.push(center[0] + Math.cos(ang) * r, center[1] + Math.sin(ang) * r, center[2] - k * half * sa);
      }
    }
    const nv = pos.length / 3;
    pos.push(...pos); // back faces: their own copy of the vertices
    const idx = [];
    for (let i = 0; i < steps; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      idx.push(nv + a, nv + a + 3, nv + a + 1, nv + a, nv + a + 2, nv + a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }
  return swatchUV(mergeAll(parts), sw);
}

function mergeAll(parts) {
  const pos = [];
  const nrm = [];
  const idx = [];
  let base = 0;
  for (const g of parts) {
    const p = g.attributes.position;
    const n = g.attributes.normal ?? (g.computeVertexNormals(), g.attributes.normal);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const ix = g.index ? g.index.array : [...Array(p.count).keys()];
    for (const i of ix) idx.push(i + base);
    base += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------------------------------- livery
/**
 * Cockpit window outlines in loft coordinates [z, theta] for each side (+1 right, -1 left): W1
 * (front, between the sill and the centre post), W2 (side), W3 (aft), two eyebrow windows. Shared
 * by the exterior paint and the flight-deck shell cut-outs.
 */
export function b737Windows(FA) {
  const out = {};
  for (const side of [1, -1]) {
    const toT = (pts, sub = 3) => {
      const res = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (let k = 0; k < sub; k++) {
          const z = lerp(a[0], b[0], k / sub);
          res.push([z, FA.thetaAtY(z, lerp(a[1], b[1], k / sub), side)]);
        }
      }
      return res;
    };
    const w1 = [];
    const N = 8;
    for (let i = 0; i <= N; i++) {
      const z = lerp(1.9, 2.6, i / N);
      w1.push([z, FA.thetaAtY(z, lerp(4.38, 4.45, i / N), side)]);
    }
    for (let i = N; i >= 0; i--) {
      const z = lerp(1.95, 2.64, i / N);
      const t = FA.thetaAtXTop(z, 0.055);
      w1.push([z, side > 0 ? t : TAU - t]);
    }
    const w2 = toT([[2.74, 4.45], [3.38, 4.5], [3.42, 4.98], [2.8, 5.02]]);
    const w3 = toT([[3.52, 4.52], [3.98, 4.55], [3.98, 4.9], [3.56, 4.98]]);
    const e1 = toT([[2.95, 5.1], [3.38, 5.11], [3.38, 5.2], [3.0, 5.2]], 2);
    const e2 = toT([[3.52, 5.12], [3.92, 5.13], [3.92, 5.21], [3.55, 5.21]], 2);
    out[side] = { w1, w2, w3, e1, e2, all: [w1, w2, w3, e1, e2] };
  }
  return out;
}

/** Rounded rectangle polygon (centre z, y; half sizes; corner radius) in side coordinates. */
function roundRect(zc, yc, hw, hh, r) {
  const pts = [];
  const corners = [[hw - r, hh - r, 0], [-(hw - r), hh - r, Math.PI / 2], [-(hw - r), -(hh - r), Math.PI], [hw - r, -(hh - r), 1.5 * Math.PI]];
  for (const [cx, cy, a0] of corners) for (let k = 0; k <= 3; k++) {
    const a = a0 + (k / 3) * (Math.PI / 2);
    pts.push([zc + cx + Math.cos(a) * r, yc + cy + Math.sin(a) * r]);
  }
  return pts;
}

function paint(atlas, R, { FA, FB, W, ST, FIN }) {
  if (!atlas.enabled) return;
  // --- base coats
  atlas.fill(R.fuseA, WHITE, 0.3, 0);
  atlas.fill(R.fuseB, WHITE, 0.3, 0);
  atlas.fill(R.wing, '#c9ced4', 0.42, 0.25);
  atlas.fill(R.stab, '#c9ced4', 0.42, 0.25);
  atlas.fill(R.fin, NAVY, 0.3, 0);
  atlas.fill(R.nac, NAVY, 0.3, 0.05);
  atlas.fill(R.nacL, NAVY, 0.3, 0.05);
  atlas.fill(R.winglet, NAVY, 0.3, 0);
  atlas.fill(R.belly, BELLY, 0.38, 0.05);
  atlas.fill(R.pylon, BELLY, 0.4, 0.1);
  atlas.fill(R.spinner, '#e8e9ea', 0.25, 0.2);

  // fuselage painter: polygon in (z, y) side coords on side ±1, painted in both halves (clipped)
  const halves = [
    [R.fuseA, FA],
    [R.fuseB, FB],
  ];
  // only the fuselage half (texture rect) a shape actually overlaps is painted (paint time)
  const overlaps = (pts, M) => {
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const p of pts) {
      if (p[0] < z0) z0 = p[0];
      if (p[0] > z1) z1 = p[0];
    }
    return z1 >= M.z0 - 0.05 && z0 <= M.z1 + 0.05;
  };
  const sidePoly = (pts, side, style, sub = 4) => {
    for (const [r, M] of halves) {
      if (!overlaps(pts, M)) continue;
      atlas.poly(r, pts, ([z, y]) => [M.a(z), M.b(M.thetaAtY(Math.min(Math.max(z, M.z0), M.z1), y, side))], style, sub);
    }
  };
  const thetaPoly = (pts, style, sub = 4) => {
    for (const [r, M] of halves) atlas.poly(r, pts, ([z, t]) => [M.a(z), M.b(t)], style, sub);
  };
  const sideLine = (pts, side, style, sub = 8) => {
    for (const [r, M] of halves) {
      if (!overlaps(pts, M)) continue;
      atlas.line(r, pts, ([z, y]) => [M.a(z), M.b(M.thetaAtY(Math.min(Math.max(z, M.z0), M.z1), y, side))], style, sub);
    }
  };
  const Mz = (z) => (z <= ZSPLIT ? FA : FB);
  const sec = (z) => Mz(z).section(z);
  const yOf = (z, f) => {
    const s = sec(z);
    return s.cy - s.hBot + f * (s.hTop + s.hBot);
  };

  // --- belly grey below the cheatline, navy + orange separation stripes
  const band = (fLo, fHi, z0, z1, n = 40) => {
    const top = [];
    const bot = [];
    for (let i = 0; i <= n; i++) {
      const z = lerp(z0, z1, i / n);
      top.push([z, yOf(z, fHi(z))]);
      bot.push([z, yOf(z, fLo(z))]);
    }
    return [...top, ...bot.reverse()];
  };
  // cheatline sweeps up at the nose and the tail cone
  const cl = (z) => (z < 6 ? lerp(0.43, 0.3, Math.min(z / 6, 1)) : z > 26 ? lerp(0.3, 0.55, Math.min((z - 26) / 13, 1)) : 0.3);
  for (const side of [1, -1]) {
    sidePoly(band(() => 0, cl, 0.4, 39.47), side, { color: BELLY, rough: 0.38, metal: 0.05 }, 1);
    sidePoly(band((z) => cl(z), (z) => cl(z) + 0.035, 0.4, 39.47), side, { color: NAVY, rough: 0.3, metal: 0 }, 1);
    sidePoly(band((z) => cl(z) + 0.035, (z) => cl(z) + 0.05, 0.4, 39.47), side, { color: ORANGE, rough: 0.3, metal: 0 }, 1);
  }
  // belly centre (bottom strip) grey everywhere
  thetaPoly([[0.3, -0.9], [39.47, -0.9], [39.47, 0.9], [0.3, 0.9]].map(([z, t]) => [z, t < 0 ? TAU + t : t]), { color: BELLY, rough: 0.38, metal: 0.05 }, 1);
  thetaPoly([[0.3, 0], [39.47, 0], [39.47, 0.95], [0.3, 0.95]], { color: BELLY, rough: 0.38, metal: 0.05 }, 1);
  thetaPoly([[0.3, TAU - 0.95], [39.47, TAU - 0.95], [39.47, TAU], [0.3, TAU]], { color: BELLY, rough: 0.38, metal: 0.05 }, 1);
  // navy radome tip
  thetaPoly([[0, 0], [0.55, 0], [0.55, TAU], [0, TAU]], { color: '#dfe2e4', rough: 0.4, metal: 0 }, 2);
  for (const side of [1, -1]) sideLine([[0.55, 2.3], [0.55, 4.0]], side, { color: 'rgba(70,76,86,0.4)', bumpMul: 0.5, stroke: 1.4 }, 8);

  // --- cockpit windows (W1 front, W2 side, W3 aft + eyebrows)
  const glass = { color: GLASS, rough: 0.04, metal: 0.1 };
  const WIN = b737Windows(FA);
  for (const side of [1, -1]) {
    for (const w of WIN[side].all) thetaPoly(w, glass, 2);
    for (const w of [WIN[side].w2, WIN[side].w3]) thetaPoly(w, { color: '#4a4f57', bumpMul: 0.5, stroke: 2.2 }, 2);
  }
  // --- passenger windows (20 in pitch), doors, over-wing exits
  const winY = 3.78;
  const doors = [
    [5.35, 6.2, 'L1'],
    [33.55, 34.35, 'L2'],
  ];
  const exits = [16.05, 16.95];
  for (const side of [1, -1]) {
    for (let z = 7.15; z < 32.6; z += 0.508) {
      if (exits.some((e) => Math.abs(z - e - 0.25) < 0.5)) continue;
      sidePoly(roundRect(z, winY, 0.112, 0.16, 0.075), side, { color: '#1b2530', rough: 0.05, metal: 0.1 }, 1);
      sidePoly(roundRect(z + 0.02, winY + 0.06, 0.06, 0.07, 0.04), side, { color: 'rgba(120,145,170,0.22)' }, 1);
    }
    // doors: outline + window + handle
    const line = { color: 'rgba(60,66,76,0.75)', bumpMul: 0.4, stroke: 2.4 };
    for (const [z0, z1] of doors) {
      sideLine([[z0, 2.32], [z0, 4.12], [z0 + 0.08, 4.2], [z1 - 0.08, 4.2], [z1, 4.12], [z1, 2.32], [z0, 2.32]], side, line, 6);
      sidePoly(roundRect((z0 + z1) / 2, 3.86, 0.1, 0.13, 0.06), side, { color: '#1b2530', rough: 0.05, metal: 0.1 }, 1);
      sidePoly([[z0 + 0.1, 3.2], [z0 + 0.3, 3.2], [z0 + 0.3, 3.25], [z0 + 0.1, 3.25]], side, { color: '#9aa0a6', rough: 0.3, metal: 0.8 }, 1);
    }
    for (const z0 of exits) {
      sideLine([[z0, 3.35], [z0, 4.25], [z0 + 0.52, 4.25], [z0 + 0.52, 3.35], [z0, 3.35]], side, line, 4);
      sidePoly(roundRect(z0 + 0.26, winY, 0.112, 0.16, 0.075), side, { color: '#1b2530', rough: 0.05, metal: 0.1 }, 1);
    }
    // cargo doors
    sideLine([[8.6, 1.95], [8.6, 2.85], [9.85, 2.85], [9.85, 1.95], [8.6, 1.95]], side, line, 4);
    sideLine([[27.3, 2.0], [27.3, 2.82], [28.5, 2.82], [28.5, 2.1], [27.3, 2.0]], side, line, 4);
    // panel lines: circumferential frames every ~2 m, longitudinal lap joints
    const thin = { color: 'rgba(70,76,86,0.28)', bumpMul: 0.65, stroke: 1.2 };
    for (const f of [0.62, 0.78]) {
      const pts = [];
      for (let z = 4.5; z <= 36; z += 1.5) pts.push([z, yOf(z, f)]);
      sideLine(pts, side, thin, 4);
    }
    // titles: SF Bay Air (forward, above the windows)
    for (const [r, M] of halves) {
      const z0 = 8.0;
      const z1 = 15.0;
      if (M.z1 < z0 || M.z0 > z1) continue;
      const a0 = M.a(side > 0 ? z1 : z0);
      const a1 = M.a(side > 0 ? z0 : z1);
      const zm = (z0 + z1) / 2;
      const b0 = M.b(M.thetaAtY(zm, 4.12, side));
      const b1 = M.b(M.thetaAtY(zm, 4.82, side));
      atlas.text(r, 'SF Bay Air', a0, b0, a1, b1, { font: 'italic bold 120px Georgia, "Times New Roman", serif', color: NAVY });
    }
    // registration (fictional) on the rear fuselage
    for (const [r, M] of halves) {
      const z0 = 29.6;
      const z1 = 31.6;
      if (M.z1 < z0) continue;
      const a0 = M.a(side > 0 ? z1 : z0);
      const a1 = M.a(side > 0 ? z0 : z1);
      const b0 = M.b(M.thetaAtY(30.6, 3.95, side));
      const b1 = M.b(M.thetaAtY(30.6, 4.25, side));
      atlas.text(r, 'N738SF', a0, b0, a1, b1, { font: 'bold 110px Arial, Helvetica, sans-serif', color: '#2a2f36' });
    }
  }
  // crown: thin frames on top + static ports
  atlas.noise(R.fuseA, 2.5, 3);
  atlas.noise(R.fuseB, 2.5, 4);

  // --- belly fairing (grey) + main gear wells (dark discs where the wheels sit retracted)
  // main gear wells: the retracted wheels sit flush in the belly (no doors on the 737's wheels)
  const bellyMap = ([z, t]) => [(z - 12.6) / (24.8 - 12.6), (t + 1.35) / 2.7];
  for (const sgn of [1, -1]) {
    const pts = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      pts.push([19.8 + Math.cos(a) * 0.72, sgn * (0.6 + Math.sin(a) * 0.3)]);
    }
    atlas.poly(R.belly, pts, bellyMap, { color: '#262a2f', rough: 0.75, metal: 0.2, bump: 120 }, 1);
    const hub = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      hub.push([19.8 + Math.cos(a) * 0.3, sgn * (0.6 + Math.sin(a) * 0.12)]);
    }
    atlas.poly(R.belly, hub, bellyMap, { color: '#a9adb3', rough: 0.3, metal: 0.8 }, 1);
  }
  // panel lines on the fairing
  for (const z of [14.5, 16.8, 22.6]) atlas.line(R.belly, [[z, -1.3], [z, 1.3]], bellyMap, { color: 'rgba(60,66,76,0.35)', bumpMul: 0.5, stroke: 1.2 }, 6);
  // --- wings: grey with walkway lines, darker LE (slats), panel lines
  const wingMap = ([s, c, up]) => [W.at(s).s, up ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  for (const up of [1, 0]) {
    atlas.poly(R.wing, [[0, -0.02], [16.4, -0.02], [16.4, 0.12], [0, 0.12]].map(([s, c]) => [s, c, up]), wingMap, { color: '#b9bec5', rough: 0.3, metal: 0.55 }, 2);
    for (const c of [0.15, 0.57, 0.72]) atlas.line(R.wing, [[0.2, c, up], [16.4, c, up]], wingMap, { color: 'rgba(60,66,76,0.35)', bumpMul: 0.5, stroke: 1.3 }, 2);
    for (let s = 1.5; s < 16.4; s += 0.9) atlas.line(R.wing, [[s, 0.15, up], [s, 0.57, up]], wingMap, { color: 'rgba(60,66,76,0.12)', bumpMul: 0.8, stroke: 1 }, 2);
  }
  // walkway outline + "no step" area on the inboard upper wing
  atlas.line(R.wing, [[1.6, 0.2, 1], [5.0, 0.22, 1], [5.0, 0.52, 1], [1.6, 0.52, 1], [1.6, 0.2, 1]], wingMap, { color: 'rgba(30,30,30,0.5)', stroke: 1.6 }, 2);
  atlas.noise(R.wing, 3, 5);
  // stabiliser like the wing
  const stMap = ([s, c, up]) => [ST.at(s).s, up ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  for (const up of [1, 0]) atlas.poly(R.stab, [[0, -0.02], [7.2, -0.02], [7.2, 0.1], [0, 0.1]].map(([s, c]) => [s, c, up]), stMap, { color: '#b9bec5', rough: 0.3, metal: 0.55 }, 2);

  // --- tail: navy with the Golden Gate motif (orange towers + cables) over fog
  const finMap = (side) => ([z, y]) => {
    const st = FIN.at(y);
    const c = (z - st.le[2]) / st.chord;
    return [st.s, side > 0 ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  };
  // each side of the fin owns half of the v range: clip so nothing bleeds round the leading edge
  const finHalf = (side) => atlas.rect(R.fin.px, R.fin.py + (side > 0 ? R.fin.ph / 2 : 0), R.fin.pw, R.fin.ph / 2);
  for (const side of [1, -1]) {
    const m = finMap(side);
    const clip = finHalf(side);
    const O = { color: ORANGE, rough: 0.3, metal: 0, clip };
    // crown colours continue up the dorsal fin, then an orange pinstripe
    atlas.poly(R.fin, [[25, 4.9], [42, 4.9], [42, 5.62], [25, 5.62]], m, { color: WHITE, rough: 0.3, metal: 0, clip }, 4);
    atlas.poly(R.fin, [[25, 5.62], [42, 5.62], [42, 5.7], [25, 5.7]], m, O, 4);
    // Karl the Fog rolling under the bridge
    const fog = [[29, 5.7], [42, 5.7], [42, 6.75]];
    for (let i = 0; i <= 14; i++) {
      const z = lerp(41, 29.5, i / 14);
      fog.push([z, 6.55 + 0.28 * Math.sin(i * 1.3) + 0.12 * Math.sin(i * 3.1)]);
    }
    atlas.poly(R.fin, fog, m, { color: 'rgba(236,240,244,0.92)', rough: 0.3, metal: 0, clip }, 3);
    // towers: legs + portal struts, leaning with the fin's sweep
    const towers = [
      { z: 33.35, y0: 6.0, y1: 10.1, lean: 0.5, w: 0.44 },
      { z: 35.75, y0: 6.0, y1: 11.7, lean: 0.41, w: 0.38 },
    ];
    const tops = [];
    for (const t of towers) {
      const zAt = (y) => t.z + t.lean * (y - t.y0);
      const taper = (y) => lerp(1, 0.72, (y - t.y0) / (t.y1 - t.y0));
      for (const sgn of [-1, 1]) {
        const leg = [];
        for (const y of [t.y0, t.y1]) leg.push([zAt(y) + sgn * t.w * 0.5 * taper(y) - 0.07, y]);
        for (const y of [t.y1, t.y0]) leg.push([zAt(y) + sgn * t.w * 0.5 * taper(y) + 0.07, y]);
        atlas.poly(R.fin, leg, m, O, 3);
      }
      for (const f of [0.3, 0.55, 0.77, 0.97]) {
        const y = lerp(t.y0, t.y1, f);
        const hw = t.w * 0.5 * taper(y) + 0.07;
        atlas.poly(R.fin, [[zAt(y) - hw, y - 0.07], [zAt(y) + hw, y - 0.07], [zAt(y + 0.14) + hw, y + 0.07], [zAt(y + 0.14) - hw, y + 0.07]], m, O, 2);
      }
      tops.push([zAt(t.y1), t.y1 - 0.05]);
    }
    // deck
    const deck = (z) => 6.95 + (z - 30) * 0.07;
    atlas.line(R.fin, [[29.5, deck(29.5)], [41.5, deck(41.5)]], m, { ...O, stroke: 6 }, 10);
    // main cable: side span, catenary main span, side span
    const [tA, tB] = tops;
    const cable = [[29.4, deck(29.4) + 0.25], tA];
    for (let i = 1; i < 16; i++) {
      const f = i / 16;
      cable.push([lerp(tA[0], tB[0], f), lerp(tA[1], tB[1], f) - 3.2 * 4 * f * (1 - f) * 0.62]);
    }
    cable.push(tB, [41.5, deck(41.5) + 0.6]);
    atlas.line(R.fin, cable, m, { ...O, stroke: 4 }, 4);
    // suspenders
    for (let i = 1; i < 16; i++) {
      const [z, y] = cable[i + 1];
      atlas.line(R.fin, [[z, y], [z, deck(z)]], m, { ...O, stroke: 1.2 }, 2);
    }
    // rudder hinge line
    atlas.line(R.fin, [[FIN.point(5.6, 0.7)[2], 5.6], [FIN.point(12.3, 0.7)[2], 12.3]], m, { color: 'rgba(0,0,0,0.35)', bumpMul: 0.5, stroke: 1.4, clip }, 4);
  }
  // --- nacelles: navy with a bare-metal lip and an orange band; the duct/lip metal
  for (const [rect, mirrored] of [[R.nac, false], [R.nacL, true]]) {
    const nacMap = ([z, t]) => [(z - 12.9) / (17.95 - 12.9), t / TAU];
    atlas.poly(rect, [[12.85, 0], [13.08, 0], [13.08, TAU], [12.85, TAU]], nacMap, { color: '#c9cdd2', rough: 0.18, metal: 0.95 }, 1);
    atlas.poly(rect, [[13.08, 0], [13.14, 0], [13.14, TAU], [13.08, TAU]], nacMap, { color: ORANGE, rough: 0.3, metal: 0 }, 1);
    atlas.poly(rect, [[17.6, 0], [18.0, 0], [18.0, TAU], [17.6, TAU]], nacMap, { color: '#7a7f86', rough: 0.35, metal: 0.7 }, 1);
    for (const z of [14.55, 16.1]) atlas.line(rect, [[z, 0], [z, TAU]], nacMap, { color: 'rgba(0,0,0,0.4)', bumpMul: 0.5, stroke: 1.5 }, 8);
    // "SF" monogram on both sides; the left engine's UVs are mirrored, so its text is drawn flipped
    for (const t of [Math.PI / 2, (3 * Math.PI) / 2]) {
      const [a, b] = nacMap([14.95, t]);
      const flipV = t > Math.PI;
      const flipH = flipV !== mirrored;
      const du = 0.075;
      const dv = 0.055;
      atlas.text(rect, 'SF', flipH ? a - du : a + du, flipV ? b + dv : b - dv, flipH ? a + du : a - du, flipV ? b - dv : b + dv, { font: 'italic bold 100px Georgia, serif', color: WHITE });
    }
  }
  // --- spinner: white with the black spiral
  atlas.paint((c) => {
    const r = R.spinner;
    for (let k = 0; k < 3; k++) {
      c.moveTo(r.px, r.py + r.ph * (0.9 - k * 0.0));
    }
    c.moveTo(r.px, r.py + r.ph);
    for (let i = 0; i <= 40; i++) {
      const f = i / 40;
      c.lineTo(r.px + r.pw * f * 0.5, r.py + r.ph * (1 - f));
    }
  }, { color: '#111214', stroke: 6, rough: 0.4, metal: 0 });
  // --- winglets: navy with an orange leading stripe
  atlas.paint((c) => c.rect(R.winglet.px, R.winglet.py, R.winglet.pw, R.winglet.ph * 0.08), { color: ORANGE, rough: 0.3, metal: 0 });
  atlas.paint((c) => c.rect(R.winglet.px, R.winglet.py + R.winglet.ph * 0.92, R.winglet.pw, R.winglet.ph * 0.08), { color: ORANGE, rough: 0.3, metal: 0 });
  // pylon: belly grey with a heat-stained aft part
  atlas.grime(R.pylon, 0.6, 0.5, 1, 0.5, 'rgba(70,60,50,0.35)');
}
