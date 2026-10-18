// F/A-18 Hornet — procedural model at real dimensions (length 17.1 m, span 12.3 m over the tip
// rails, height 4.7 m) in a blue-and-gold display-team-STYLE scheme ("Bay Demo Team", fictional:
// no real insignia or branding). Hornet cues: long LEXes from the windscreen to the wing root,
// D-shaped intakes under the LEXes, twin canted fins, all-moving stabilators, bubble canopy,
// tip launch rails, twin afterburning nozzles with flames + shock diamonds. The body is one loft
// whose cross-section morphs from a superellipse (radome, cockpit) into the Hornet's boxy centre
// body (flat belly, intake / nacelle walls, flat shoulder deck under the LEX, narrow dorsal spine).
//
// Design frame: x right, y up with the ground at y = 0 (static), z aft from the nose tip.
// Draw calls: skinned body (1) + canopy glass (1) + afterburner flames (1, only when lit).
import * as THREE from 'three';
import { Atlas } from '../atlas.js';
import { ADDITIVE_FOG_FRAGMENT } from '../glsl.js';
import { buildFA18Cockpit } from '../cockpit/fa18.js';
import { PartBuilder, loftGeometry, loftMapper, stationTable, lathe, strut, ellipsoid, box, roundedBox, wheel, swatchUV, mirrorX, wingGeometry, lerp, superellipsePoint } from '../geom.js';
import { planform, bodyMaterial, glassMaterial, fitToConfig, toBodyFrame, rot, rot2, offset, show, DEG, V3 } from './common.js';

const TAU = Math.PI * 2;
const NO_SURFACES = Object.freeze({ elevator: 0, aileron: 0, rudder: 0 });

export const DESIGN = {
  id: 'fa18',
  length: 17.07,
  wingspan: 12.31,
  gearHeight: 2.0,
  cgZ: 8.8,
  mainZ: 9.6,
  wheels: [
    { x: 0, y: 0, z: 4.2, role: 'nose' },
    { x: -1.55, y: 0, z: 9.6, role: 'mainL' },
    { x: 1.55, y: 0, z: 9.6, role: 'mainR' },
  ],
  wheelR: { nose: 0.29, main: 0.39 },
  eye: [0, 3.36, 4.45],
  nozzleX: 0.56,
  nozzleY: 2.06,
};

const BLUE = '#17306c';
const GOLD = '#f0bf2c';
const DARKBLUE = '#0f2252';

// ---------------------------------------------------------------------------------- body
// The Hornet's body is a superellipse forward (radome, cockpit) that morphs into the boxy centre /
// aft body: flat belly, intake + engine nacelle walls, flat shoulders carrying the LEX, wing roots
// and fins, and a narrow dorsal spine. Forward table (superellipse):
const FWD = stationTable({
  top: [[0, 2.07], [0.3, 2.2], [0.8, 2.37], [1.6, 2.55], [2.5, 2.7], [3.3, 2.79], [4.0, 2.83], [5.4, 2.86], [6.3, 3.06], [6.9, 3.12], [8.0, 3.08], [10, 3.0]],
  bot: [[0, 1.99], [0.3, 1.86], [0.8, 1.68], [1.6, 1.53], [2.5, 1.45], [3.5, 1.41], [5.0, 1.4], [7.0, 1.4], [10, 1.4]],
  w: [[0, 0.03], [0.3, 0.19], [0.8, 0.34], [1.6, 0.46], [2.5, 0.54], [3.5, 0.59], [4.6, 0.61], [5.8, 0.63], [7.0, 0.66], [10, 0.7]],
  n: [[0, 2.0], [2.5, 2.1], [5.0, 2.35], [7.0, 2.6], [10, 2.6]],
  nBot: [[0, 2.0], [2.5, 2.3], [5.0, 2.7], [7.0, 3.0], [10, 3.0]],
});
// centre / aft box (see hornetPoint): yb belly, ys shoulder, ws side half-width, yt spine top,
// wsp spine half-width, rb / rs / rf belly corner, shoulder corner and spine fillet radii, k blend
const AFT = stationTable({
  yb: [[7, 1.4], [9, 1.38], [12, 1.42], [14.5, 1.56], [16.4, 1.63]],
  ys: [[7, 2.64], [8.5, 2.62], [11, 2.6], [14, 2.52], [16.4, 2.45]],
  ws: [[7, 1.38], [8.4, 1.395], [12.5, 1.37], [14.2, 1.22], [15.6, 1.07], [16.4, 1.04]],
  yt: [[6.5, 3.11], [8, 3.07], [10, 2.98], [12, 2.86], [14, 2.73], [15.6, 2.61], [16.4, 2.53]],
  wsp: [[6.5, 0.52], [10, 0.48], [13, 0.42], [16.4, 0.36]],
  rb: [[7, 0.3], [12, 0.32], [14, 0.38], [16.4, 0.4]],
  rs: [[7, 0.12], [16.4, 0.1]],
  rf: [[7, 0.14], [14, 0.1], [16.4, 0.06]],
  k: [[7.35, 0], [7.6, 0.08], [8.1, 0.7], [8.45, 1]],
});
const BODY_Z1 = 16.4;
const NP = 64; // samples per half section

/** Dense right-half outline of the aft box (bottom centre -> top centre), pseudo-arc-length table. */
function aftOutline(a, o) {
  const pts = o._pts ?? (o._pts = new Float64Array(NP * 2));
  const cum = o._cum ?? (o._cum = new Float64Array(NP));
  const raw = o._raw ?? (o._raw = []);
  raw.length = 0;
  const arc = (cx, cy, r, a0, a1, n) => {
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      raw.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    }
  };
  const { yb, ys, ws, yt, wsp, rb, rs, rf } = a;
  raw.push(0, yb);
  arc(ws - rb, yb + rb, rb, -Math.PI / 2, 0, 8); // belly corner
  arc(ws - rs, ys - rs, rs, 0, Math.PI / 2, 6); // shoulder corner
  arc(wsp + rf, ys + rf, rf, -Math.PI / 2, -Math.PI, 5); // spine fillet (concave)
  // spine: elliptic quarter from (wsp, ys + rf) to (0, yt)
  const hy = Math.max(yt - ys - rf, 0.01);
  for (let i = 1; i <= 10; i++) {
    const t = (i / 10) * (Math.PI / 2);
    raw.push(Math.cos(t) * wsp, ys + rf + Math.sin(t) * hy);
  }
  // pseudo arc length: distance + turning, so the corners get their share of the vertices
  const m = raw.length / 2;
  const L = o._L ?? (o._L = []);
  L.length = m;
  L[0] = 0;
  let pdx = 1;
  let pdy = 0;
  for (let i = 1; i < m; i++) {
    const dx = raw[i * 2] - raw[i * 2 - 2];
    const dy = raw[i * 2 + 1] - raw[i * 2 - 1];
    const d = Math.hypot(dx, dy);
    let turn = 0;
    if (d > 1e-6) {
      turn = Math.acos(Math.max(-1, Math.min(1, (dx * pdx + dy * pdy) / d)));
      pdx = dx / d;
      pdy = dy / d;
    }
    L[i] = L[i - 1] + d + turn * 0.22;
  }
  const total = L[m - 1];
  // resample at NP evenly spaced pseudo lengths
  let j = 0;
  for (let i = 0; i < NP; i++) {
    const s = (i / (NP - 1)) * total;
    while (j < m - 2 && L[j + 1] < s) j++;
    const f = L[j + 1] > L[j] ? (s - L[j]) / (L[j + 1] - L[j]) : 0;
    pts[i * 2] = raw[j * 2] + (raw[j * 2 + 2] - raw[j * 2]) * f;
    pts[i * 2 + 1] = raw[j * 2 + 1] + (raw[j * 2 + 3] - raw[j * 2 + 1]) * f;
    cum[i] = s / total;
  }
  // parameter where the side wall ends (top half starts) / the belly corner ends
  const sideTop = L[1 + 9] / total; // after the belly corner + first shoulder-corner sample
  o.botEndAft = (L[9] / total) * Math.PI;
  o.topStartAft = sideTop * Math.PI;
}

const _fp = { x: 0, y: 0 };
/** Section point: superellipse forward, blended into the aft box by k. */
function hornetPoint(sec, theta, out) {
  superellipsePoint(sec.fwd, theta, _fp);
  const k = sec.k;
  if (k <= 0) {
    out.x = _fp.x;
    out.y = _fp.y;
    return out;
  }
  const right = theta <= Math.PI;
  const u = (right ? theta : 2 * Math.PI - theta) / Math.PI; // 0 bottom .. 1 top
  const f = u * (NP - 1);
  const i = Math.min(Math.floor(f), NP - 2);
  const t = f - i;
  const P = sec._pts;
  const ax = P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * t;
  const ay = P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * t;
  out.x = lerp(_fp.x, right ? ax : -ax, k);
  out.y = lerp(_fp.y, ay, k);
  return out;
}

function fuseSection(z, o) {
  const f = (o.fwd ??= {});
  const s = FWD(Math.min(z, 10), f);
  f.cy = (s.top + s.bot) / 2;
  f.hTop = s.top - f.cy;
  f.hBot = f.cy - s.bot;
  f.cx = 0;
  const a = AFT(z, o._aft ?? (o._aft = {}));
  const k = z < 7 ? 0 : a.k * a.k * (3 - 2 * a.k);
  o.k = k;
  o.point = hornetPoint;
  if (k > 0) aftOutline(a, o);
  // bounding values (painting helpers use cy / hTop / hBot as the section's vertical extent)
  const top = lerp(s.top, a.yt, k);
  const bot = lerp(s.bot, a.yb, k);
  o.cy = (top + bot) / 2;
  o.hTop = top - o.cy;
  o.hBot = o.cy - bot;
  o.w = lerp(s.w, a.ws, k);
  o.topStart = k > 0 ? Math.max(Math.PI / 2, o.topStartAft) : Math.PI / 2;
  o.botEnd = k > 0 ? Math.min(Math.PI / 2, o.botEndAft) : Math.PI / 2;
  return o;
}
/** Top of the body at z (for parts sitting on it). */
function bodyTop(z) {
  const o = fuseSection(z, {});
  return o.cy + o.hTop;
}

/** Builds the Hornet. */
export function build({ config, quality = 'high', renderer, fogUniforms = null } = {}) {
  const tBuild = performance.now();
  const fit = fitToConfig(DESIGN, config);
  const atlas = new Atlas(2048, 2048);
  const R = {
    fuse: atlas.rect(0, 0, 2048, 640),
    wing: atlas.rect(0, 640, 1024, 384),
    lex: atlas.rect(1024, 640, 512, 256),
    finR: atlas.rect(1024, 896, 512, 384),
    finL: atlas.rect(1536, 896, 512, 384),
    stab: atlas.rect(0, 1024, 512, 192),
    intake: atlas.rect(512, 1024, 512, 192),
    rail: atlas.rect(0, 1216, 512, 64),
  };
  atlas.swatchArea(1536, 1536, 512, 512, 16);
  const S = {
    blue: atlas.swatch('blue', BLUE, 0.3, 0.05),
    gold: atlas.swatch('gold', GOLD, 0.3, 0.1),
    dark: atlas.swatch('dark', '#2b2e33', 0.6, 0.1),
    black: atlas.swatch('black', '#0b0c0e', 0.7, 0),
    tyre: atlas.swatch('tyre', '#1c1c1d', 0.88, 0),
    hub: atlas.swatch('hub', '#c3c6cb', 0.3, 0.7),
    chrome: atlas.swatch('chrome', '#d9dde2', 0.12, 1),
    gearWhite: atlas.swatch('gearWhite', '#e9eaea', 0.4, 0.05),
    steel: atlas.swatch('steel', '#7d8288', 0.35, 0.8),
    nozzle: atlas.swatch('nozzle', '#77716a', 0.42, 0.75),
    nozzleIn: atlas.swatch('nozzleIn', '#3a332c', 0.6, 0.6),
    burner: atlas.swatch('burner', '#1d1a17', 0.7, 0.4),
    intake: atlas.swatch('intake', '#d9dadb', 0.5, 0.05),
    tub: atlas.swatch('tub', '#30343a', 0.75, 0.05),
    seat: atlas.swatch('seat', '#3c3f2f', 0.8, 0),
    lightR: atlas.swatch('lightR', '#ff2a1a', 0.2, 0),
    lightG: atlas.swatch('lightG', '#18ff5a', 0.2, 0),
    lens: atlas.swatch('lens', '#e9f2ff', 0.05, 0.3),
    form: atlas.swatch('form', '#b9d8a8', 0.4, 0),
    radome: atlas.swatch('radome', BLUE, 0.35, 0),
    glassHud: atlas.swatch('glassHud', '#4f6b5c', 0.05, 0.4),
    cushion: atlas.swatch('cushion', '#59563f', 0.85, 0),
    suit: atlas.swatch('suit', '#141b2e', 0.9, 0),
    helmet: atlas.swatch('helmet', '#e3b23a', 0.25, 0.15),
    visor: atlas.swatch('visor', '#121418', 0.06, 0.35),
    mask: atlas.swatch('mask', '#585b61', 0.6, 0.1),
  };
  const pb = new PartBuilder();
  const lightsDef = [];
  const anchors = {};
  const bones = {};

  // ---------------------------------------------------------------- fuselage
  const zs = [];
  for (let z = 0; z < 0.5; z += 0.05) zs.push(z);
  for (let z = 0.5; z < 7.3; z += 0.17) zs.push(z);
  for (let z = 7.3; z < 8.6; z += 0.1) zs.push(z); // the morph into the box body needs density
  for (let z = 8.6; z < BODY_Z1; z += 0.3) zs.push(z);
  zs.push(BODY_Z1);
  pb.add(loftGeometry({ zs, section: fuseSection, radial: 88, uv: R.fuse, capEnd: S.burner }));
  const FM = loftMapper(zs, fuseSection);
  // tail "stinger" (arresting hook fairing) between the nozzles
  pb.add(swatchUV(loftGeometry({ zs: [15.8, 16.4, 16.9, 17.07], radial: 12, section: (z, o) => {
    const k = (z - 15.8) / 1.27;
    return Object.assign(o, { cx: 0, cy: 1.95 + k * 0.03, hTop: lerp(0.2, 0.06, k), hBot: lerp(0.22, 0.06, k), w: lerp(0.2, 0.05, k), n: 2.2 });
  }, capEnd: S.dark }), S.blue));
  // gun port (M61 muzzle) on the nose top + AoA probes / pitot stubs
  pb.add(ellipsoid([0, 2.53, 1.55], [0.035, 0.025, 0.07], { sw: S.black, w: 8, h: 6 }));
  for (const sx of [-1, 1]) pb.add(strut([sx * 0.4, 2.2, 2.6], [sx * 0.46, 2.18, 2.36], 0.012, { sw: S.steel, segments: 6 }));

  // ---------------------------------------------------------------- canopy (glass) + cockpit seen through it
  const canopyZ0 = 3.3;
  const canopyZ1 = 6.55;
  const railY = 2.85;
  const canopySection = (z, o) => {
    const u = (z - canopyZ0) / (canopyZ1 - canopyZ0);
    const front = Math.min(u / 0.24, 1);
    const back = 1 - Math.max(0, (u - 0.72) / 0.28);
    const h = 0.8 * Math.sqrt(Math.max(front, 0.0001)) * (0.35 + 0.65 * Math.sqrt(Math.max(back, 0)));
    o.cx = 0;
    o.cy = railY - 0.02;
    o.hTop = Math.max(h, 0.01);
    o.hBot = 0.05;
    o.w = lerp(0.42, 0.5, Math.min(u * 2, 1)) * (0.6 + 0.4 * Math.sqrt(Math.max(front, 0)));
    o.n = 2.1;
    return o;
  };
  const czs = [];
  for (let i = 0; i <= 28; i++) czs.push(lerp(canopyZ0, canopyZ1, i / 28));
  const canopyGeo = loftGeometry({ zs: czs, section: canopySection, radial: 36, theta: [Math.PI / 2 - 0.02, (3 * Math.PI) / 2 + 0.02] });
  // windscreen frame (arch between windscreen and canopy) + canopy sills and aft frame
  const frame = (z0, z1, grow, sw) =>
    swatchUV(loftGeometry({ zs: [z0, (z0 + z1) / 2, z1], radial: 30, theta: [Math.PI / 2 - 0.03, (3 * Math.PI) / 2 + 0.03], section: (z, o) => {
      canopySection(z, o);
      o.hTop += grow;
      o.w += grow;
      return o;
    } }), sw);
  pb.add(frame(3.92, 4.0, 0.018, S.dark));
  pb.add(frame(6.38, 6.5, 0.012, S.dark));
  // canopy sills: rails following the glass edge (narrow at the windscreen, full width aft)
  const sillZs = [];
  for (let i = 0; i <= 16; i++) sillZs.push(lerp(canopyZ0 + 0.04, 6.52, i / 16));
  const sill = loftGeometry({ zs: sillZs, radial: 12, capStart: S.dark, capEnd: S.dark, section: (z, o) => {
    canopySection(z, o);
    const edge = o.w;
    return Object.assign(o, { cx: edge, cy: railY - 0.005, hTop: 0.03, hBot: 0.03, w: 0.026, n: 3.5, nBot: undefined, wTop: undefined });
  } });
  swatchUV(sill, S.dark);
  pb.add(sill);
  pb.add(mirrorX(sill));
  // cockpit seen through the glass (its own bone: hidden from inside, where the interior takes over)
  pb.bone('extCockpit', 'root', [0, railY, 5]);
  const EC = 'extCockpit';
  pb.add(box([0, railY - 0.06, 4.95], [0.86, 0.04, 2.9], { sw: S.tub }), EC);
  pb.add(box([0, 3.13, 3.97], [0.58, 0.08, 0.3], { sw: S.tub }), EC); // coaming (inside the windscreen)
  pb.add(box([0, 3.2, 3.86], [0.2, 0.08, 0.16], { sw: S.black }), EC); // HUD body
  pb.add(box([0, 3.33, 3.88], [0.17, 0.2, 0.012], { sw: S.glassHud, rot: [-0.35, 0, 0] }), EC); // combiner
  for (const side of [1, -1]) pb.add(box([side * 0.39, 2.92, 5.0], [0.1, 0.08, 1.1], { sw: S.tub }), EC); // consoles
  // seat + pilot placed from the design eye; everything stays inside the canopy (model test)
  seatAndPilot(pb, DESIGN.eye, S, EC);

  // ---------------------------------------------------------------- LEX
  // the Hornet's big leading-edge extensions: from the windscreen sides sweeping out (ogee) into
  // the wing root; flat, thin, sharp-edged, sitting just under the body's shoulder deck
  const LEX = planform([
    { s: 0.4, le: [0.4, 2.64, 3.95], chord: 6.25, t: 0.011 },
    { s: 0.8, le: [0.8, 2.62, 4.85], chord: 5.35, t: 0.012 },
    { s: 1.2, le: [1.2, 2.58, 5.95], chord: 4.25, t: 0.014 },
    { s: 1.55, le: [1.55, 2.53, 7.25], chord: 2.95, t: 0.018 },
    { s: 1.8, le: [1.8, 2.47, 8.55], chord: 1.65, t: 0.03 },
    { s: 1.95, le: [1.95, 2.43, 9.4], chord: 0.8, t: 0.05 },
  ]);
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    pb.add(M(wingGeometry({ stations: LEX.stations(0.4, 1.95, 10), m: 0, nChord: 12, uv: R.lex, capRoot: false, capTip: false })));
  }

  // ---------------------------------------------------------------- intakes (under the LEX)
  // D-shaped inlets standing off the forward fuselage (boundary-layer splitter gap), their walls
  // sinking into the box body behind; the ducts are white inside, as on the real jet
  const inX = 1.085;
  const inY = 1.97;
  const IN_Z0 = 6.78;
  const intakeSection = (z, o) => {
    const lip = Math.min(Math.max((z - IN_Z0) / 0.1, 0), 1);
    const sink = Math.min(Math.max((z - 8.1) / 0.6, 0), 1); // converge into the body
    const sc = (0.88 + 0.12 * Math.sqrt(lip)) * (1 - 0.06 * sink);
    o.cx = inX - 0.03 * sink;
    o.cy = inY - 0.02 * sink;
    o.hTop = 0.47 * sc;
    o.hBot = 0.47 * sc;
    o.w = 0.3 * sc;
    o.n = 3.4;
    o.nBot = 3.0;
    o.wTop = 0.3 * sc * 0.92;
    return o;
  };
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const zsI = [IN_Z0, IN_Z0 + 0.025, IN_Z0 + 0.06, IN_Z0 + 0.12, 7.2, 7.7, 8.1, 8.4, 8.7];
    pb.add(M(loftGeometry({ zs: zsI, section: intakeSection, radial: 40, uv: R.intake })));
    // inlet duct (inward facing) closed by a dark compressor face deep inside
    const duct = loftGeometry({ zs: [IN_Z0, 7.0, 7.35], radial: 32, flip: true, capEnd: S.black, section: (z, o) => {
      intakeSection(IN_Z0, o);
      const k = (z - IN_Z0) / 0.57;
      o.hTop *= 1 - 0.08 * k;
      o.hBot *= 1 - 0.08 * k;
      o.w *= 1 - 0.1 * k;
      return o;
    } });
    pb.add(M(swatchUV(duct, S.intake)));
    // boundary layer splitter plate + its struts to the fuselage
    pb.add(M(box([0.7, inY + 0.02, 7.05], [0.025, 0.86, 0.7], { sw: S.blue })));
  }
  bones.intake = { inX, inY, z0: IN_Z0 };

  // ---------------------------------------------------------------- wing
  const anh = Math.tan(-3 * DEG);
  const wy = 2.42; // mid-shoulder: the root meets the shoulder corner of the box body
  const W = planform([
    { s: 0.6, le: [0.6, wy, 8.8], chord: 4.75, t: 0.05, twist: 0 },
    { s: 1.6, le: [1.6, wy + 1.0 * anh, 9.3], chord: 4.05, t: 0.05, twist: 0 },
    { s: 5.72, le: [5.72, wy + 5.12 * anh, 11.37], chord: 1.68, t: 0.04, twist: -3 * DEG },
  ]);
  const WT = { m: 0.012, p: 0.4, nChord: 14, uv: R.wing };
  const piece = (sa, sb, o = {}) => {
    const st = W.stations(sa, sb, o.n ?? 3);
    for (const s of st) {
      if (o.c0 !== undefined) s.c0 = o.c0;
      if (o.c1 !== undefined) s.c1 = o.c1;
    }
    return wingGeometry({ stations: st, ...WT, capRoot: false, capTip: false, ...o });
  };
  const hingeAt = (sa, sb, c, side) => {
    const pa = W.point(sa, c);
    const pbb = W.point(sb, c);
    const ax = new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize();
    if (side < 0) ax.set(-ax.x, ax.y, ax.z).negate();
    return { pivot: [side * (pa[0] + pbb[0]) / 2, (pa[1] + pbb[1]) / 2, (pa[2] + pbb[2]) / 2], axis: ax };
  };
  const C = { lef: 0.16, tef: 0.74, ail: 0.76 };
  const Sx = { root: 0.6, body: 1.6, tef1: 3.55, ail0: 3.62, ail1: 5.55, tip: 5.72 };
  bones.wing = [];
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    pb.add(M(piece(Sx.root, Sx.body, { n: 1 })));
    pb.add(M(piece(Sx.body, Sx.tef1, { c0: C.lef + 0.004, c1: C.tef - 0.004, roundNose: true })));
    pb.add(M(piece(Sx.tef1, Sx.ail0, { c0: C.lef + 0.004, n: 1, roundNose: true })));
    pb.add(M(piece(Sx.ail0, Sx.ail1, { c0: C.lef + 0.004, c1: C.ail - 0.004, roundNose: true })));
    pb.add(M(piece(Sx.ail1, Sx.tip, { c0: C.lef + 0.004, n: 1, roundNose: true, capTip: true })));
    // leading edge flap (full span outboard of the LEX)
    let h = hingeAt(Sx.body, Sx.tip, C.lef, side);
    pb.bone('lef' + sfx, 'root', h.pivot);
    pb.add(M(piece(Sx.body + 0.02, Sx.tip - 0.02, { c1: C.lef, n: 3, capRoot: true, capTip: true })), 'lef' + sfx);
    bones.wing.push({ name: 'lef' + sfx, axis: h.axis, kind: 'lef', side });
    // trailing edge flap
    h = hingeAt(Sx.body + 0.02, Sx.tef1, C.tef, side);
    pb.bone('tef' + sfx, 'root', h.pivot);
    pb.add(M(piece(Sx.body + 0.04, Sx.tef1 - 0.02, { c0: C.tef + 0.004, capRoot: true, capTip: true })), 'tef' + sfx);
    bones.wing.push({ name: 'tef' + sfx, axis: h.axis, kind: 'tef', side });
    // aileron
    h = hingeAt(Sx.ail0 + 0.02, Sx.ail1, C.ail, side);
    pb.bone('ail' + sfx, 'root', h.pivot);
    pb.add(M(piece(Sx.ail0 + 0.03, Sx.ail1 - 0.02, { c0: C.ail + 0.004, capRoot: true, capTip: true })), 'ail' + sfx);
    bones.wing.push({ name: 'ail' + sfx, axis: h.axis, kind: 'ail', side });
    // wingtip launch rail
    const tip = W.at(Sx.tip);
    const ry = tip.le[1] - 0.02;
    pb.add(M(swatchUV(loftGeometry({ zs: [10.6, 10.75, 11.2, 13.2, 13.5], radial: 12, uv: R.rail, section: (z, o) => {
      const k = Math.min((z - 10.6) / 0.6, 1) * Math.min((13.5 - z) / 0.3 + 0.3, 1);
      return Object.assign(o, { cx: Sx.tip + 0.09, cy: ry, hTop: 0.07 * k + 0.005, hBot: 0.09 * k + 0.005, w: 0.075 * k + 0.005, n: 3 });
    } }), S.gold)));
    // nav light on the LEX/wing root edge? Hornet: wingtip nav lights on the rail fairing
    const navP = [side * (Sx.tip + 0.12), ry + 0.06, 10.75];
    pb.add(ellipsoid(navP, [0.03, 0.03, 0.05], { sw: side > 0 ? S.lightG : S.lightR, w: 8, h: 6 }));
    lightsDef.push({ type: 'nav', color: side > 0 ? 0x2bff6a : 0xff3322, pos: [navP[0] + side * 0.02, navP[1], navP[2] - 0.03], dir: [side * 0.6, 0, -0.8] });
    lightsDef.push({ type: 'strobe', color: 0xffffff, pos: [side * (Sx.tip + 0.12), ry + 0.08, 13.4] });
    // formation light strips (electroluminescent, pale green): wingtip, forward fuselage, fin
    pb.add(box([side * 4.6, tip.le[1] + 0.06, 11.0 + 0.5], [0.5, 0.012, 0.05], { sw: S.form }));
    lightsDef.push({ type: 'formation', color: 0x9dff9a, pos: [side * 4.6, tip.le[1] + 0.08, 11.5] });
    pb.add(box([side * 0.62, 2.45, 2.6], [0.012, 0.05, 0.45], { sw: S.form }));
    lightsDef.push({ type: 'formation', color: 0x9dff9a, pos: [side * 0.64, 2.45, 2.6] });
  }
  anchors.wingtipL = [-(Sx.tip + 0.1), 2.2, 12.9];
  anchors.wingtipR = [Sx.tip + 0.1, 2.2, 12.9];
  anchors.lex = [[1.2, 2.66, 6.0], [-1.2, 2.66, 6.0]];

  // ---------------------------------------------------------------- vertical tails (canted 20° out)
  const cant = 20 * DEG;
  const finUp = (side) => [side * Math.sin(cant), Math.cos(cant), 0];
  bones.fins = [];
  for (const side of [1, -1]) {
    const sfx = side > 0 ? 'R' : 'L';
    const u = finUp(side);
    const nrm = [side * Math.cos(cant), -Math.sin(cant), 0]; // outboard face normal
    // fins sit on the shoulder deck outboard of the spine; root embedded a little in the deck
    const base = [side * 0.97, AFT(10.8, {}).ys - 0.04, 10.75];
    const SPAN = 2.25;
    const FIN = planform([
      { s: 0, le: base, chord: 3.05, t: 0.05, up: nrm, dir: [0, 0, 1] },
      { s: SPAN, le: [base[0] + u[0] * SPAN, base[1] + u[1] * SPAN, base[2] + 1.62], chord: 1.12, t: 0.045, up: nrm, dir: [0, 0, 1] },
    ]);
    const rC = 0.68;
    const fp = (sa, sb, o) => {
      const st = FIN.stations(sa, sb, 4);
      for (const s of st) {
        if (o.c0 !== undefined) s.c0 = o.c0;
        if (o.c1 !== undefined) s.c1 = o.c1;
      }
      return wingGeometry({ stations: st, m: 0, nChord: 12, uv: side > 0 ? R.finR : R.finL, capRoot: false, ...o });
    };
    pb.add(fp(0, SPAN, { c1: rC - 0.004, capTip: true }));
    pb.add(fp(1.42, SPAN, { c0: rC + 0.004, capTip: true }));
    const pa = FIN.point(0.12, rC);
    const pbb = FIN.point(1.38, rC);
    pb.bone('rudder' + sfx, 'root', [(pa[0] + pbb[0]) / 2, (pa[1] + pbb[1]) / 2, (pa[2] + pbb[2]) / 2]);
    pb.add(fp(0.12, 1.38, { c0: rC + 0.004, capTip: true, capRoot: true }), 'rudder' + sfx);
    bones.fins.push({ name: 'rudder' + sfx, axis: new THREE.Vector3(pbb[0] - pa[0], pbb[1] - pa[1], pbb[2] - pa[2]).normalize() });
    bones['FIN' + sfx] = FIN;
    // tail position light + fin-top anti-collision
    const top = FIN.point(SPAN - 0.05, 0.6);
    lightsDef.push({ type: 'beacon', color: 0xff3322, pos: [top[0] + side * 0.04, top[1] + 0.03, top[2]], phase: side > 0 ? 0 : 0.5 });
    const fl = FIN.point(1.2, 0.25);
    pb.add(box([fl[0] + side * 0.05, fl[1], fl[2]], [0.012, 0.42, 0.05], { sw: S.form }));
    lightsDef.push({ type: 'formation', color: 0x9dff9a, pos: [fl[0] + side * 0.07, fl[1], fl[2]] });
  }
  lightsDef.push({ type: 'nav', color: 0xffffff, pos: [0, 2.05, 17.1], dir: [0, 0, 1] });

  // ---------------------------------------------------------------- stabilators (all moving)
  bones.stabs = [];
  for (const side of [1, -1]) {
    const M = (g) => (side < 0 ? mirrorX(g) : g);
    const sfx = side > 0 ? 'R' : 'L';
    const sy = 2.12;
    const ST = planform([
      { s: 0.95, le: [0.95, sy, 14.35], chord: 2.55, t: 0.045 },
      { s: 3.29, le: [3.29, sy - 2.34 * Math.tan(2 * DEG), 15.95], chord: 0.95, t: 0.04 },
    ]);
    const piv = ST.point(1.6, 0.35);
    pb.bone('stab' + sfx, 'root', [side * piv[0], piv[1], piv[2]]);
    pb.add(M(wingGeometry({ stations: ST.stations(0.95, 3.29, 4), m: 0, nChord: 12, uv: R.stab, capRoot: true, capTip: true })), 'stab' + sfx);
    bones.stabs.push({ name: 'stab' + sfx, axis: new THREE.Vector3(side, -Math.tan(2 * DEG), 0).normalize().multiplyScalar(side), side });
  }

  // ---------------------------------------------------------------- engines: nozzles (petals open with the burner)
  const NX = DESIGN.nozzleX;
  const NY = DESIGN.nozzleY;
  for (const side of [1, -1]) {
    const sfx = side > 0 ? 'R' : 'L';
    const cx = side * NX;
    // fixed nacelle fairing from the aft body into the nozzle
    pb.add(swatchUV(loftGeometry({ zs: [15.6, 16.0, 16.4], radial: 28, section: (z, o) => Object.assign(o, { cx, cy: NY, hTop: lerp(0.5, 0.47, (z - 15.6) / 0.8), hBot: lerp(0.5, 0.47, (z - 15.6) / 0.8), w: lerp(0.5, 0.47, (z - 15.6) / 0.8), n: 2 }) }), S.nozzle));
    pb.bone('nozzle' + sfx, 'root', [cx, NY, 16.4]);
    // petals: outer cone + inner (flipped) wall + dark burner can deep inside
    const outer = loftGeometry({ zs: [16.4, 16.7, 17.0], radial: 24, section: (z, o) => Object.assign(o, { cx, cy: NY, hTop: lerp(0.47, 0.41, (z - 16.4) / 0.6), hBot: lerp(0.47, 0.41, (z - 16.4) / 0.6), w: lerp(0.47, 0.41, (z - 16.4) / 0.6), n: 2.06 }) });
    pb.add(swatchUV(outer, S.nozzle), 'nozzle' + sfx);
    const inner = loftGeometry({ zs: [16.2, 16.6, 17.0], radial: 24, flip: true, capStart: S.burner, section: (z, o) => Object.assign(o, { cx, cy: NY, hTop: lerp(0.36, 0.385, (z - 16.2) / 0.8), hBot: lerp(0.36, 0.385, (z - 16.2) / 0.8), w: lerp(0.36, 0.385, (z - 16.2) / 0.8), n: 2 }) });
    pb.add(swatchUV(inner, S.nozzleIn), 'nozzle' + sfx);
    pb.add(swatchUV(loftGeometry({ zs: [16.995, 17.0], radial: 24, section: (z, o) => Object.assign(o, { cx, cy: NY, hTop: 0.41, hBot: 0.41, w: 0.41, n: 2.06 }), capStart: false }), S.nozzleIn), 'nozzle' + sfx);
  }
  anchors.exhausts = [[NX, NY, 17.15], [-NX, NY, 17.15]];

  // dorsal speedbrake between the fins (hinged at its front edge, opens up to ~60°)
  {
    const z0 = 10.75;
    const z1 = 12.15;
    const top = (z) => bodyTop(z);
    const sbG = loftGeometry({
      zs: [z0, (z0 + z1) / 2, z1],
      radial: 10,
      theta: [Math.PI - 0.32, Math.PI + 0.32],
      section: (z, o) => {
        fuseSection(z, o);
        o.hTop += 0.012;
        o.w += 0.012;
        return o;
      },
      capStart: false,
    });
    pb.bone('speedbrake', 'root', [0, top(z0) + 0.01, z0]);
    pb.add(swatchUV(sbG, S.blue), 'speedbrake');
    // its underside (seen when open)
    const under = loftGeometry({ zs: [z0, z1], radial: 6, flip: true, theta: [Math.PI - 0.32, Math.PI + 0.32], section: (z, o) => {
      fuseSection(z, o);
      o.hTop -= 0.01;
      return o;
    } });
    pb.add(swatchUV(under, S.dark), 'speedbrake');
  }
  anchors.tail = [0, 2.0, 17.0];
  anchors.belly = [0, 1.42, 9.0];
  anchors.nose = [0, 2.04, 0];

  // ---------------------------------------------------------------- landing gear
  const wheels = fit.wheels;
  const gear = { wheels: [], main: [] };
  for (let i = 0; i < wheels.length; i++) {
    const w = wheels[i];
    if (w.role === 'nose') {
      const r = DESIGN.wheelR.nose;
      const axle = [0, r, w.z];
      const pivot = [0, 1.62, w.z - 0.1];
      pb.bone('noseGear', 'root', pivot);
      pb.bone('noseSteer', 'noseGear', [0, 1.0, w.z]);
      pb.bone('nosePiston', 'noseSteer', [0, 0.85, w.z]);
      pb.bone('noseWheel', 'nosePiston', axle);
      pb.add(strut(pivot, [0, 0.82, w.z], 0.07, { sw: S.gearWhite, segments: 12 }), 'noseGear');
      pb.add(strut([0, 1.5, w.z - 0.1], [0, 1.05, w.z - 0.75], 0.035, { sw: S.gearWhite, segments: 8 }), 'noseGear');
      pb.add(strut([0, 0.95, w.z], [0, axle[1] + 0.1, w.z], 0.05, { sw: S.chrome, segments: 12 }), 'nosePiston');
      pb.add(box([0, axle[1], w.z], [0.36, 0.07, 0.08], { sw: S.gearWhite }), 'nosePiston');
      // launch bar, stowed up against the front of the strut
      pb.add(strut([0, axle[1] + 0.1, w.z - 0.1], [0, axle[1] + 0.62, w.z - 0.2], 0.025, { sw: S.gearWhite, segments: 6 }), 'nosePiston');
      for (const dx of [-0.13, 0.13]) pb.add(wheel([dx, axle[1], w.z], r, 0.16, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.55, spokes: 5 }), 'noseWheel');
      for (const side of [1, -1]) {
        const name = 'noseDoor' + (side > 0 ? 'R' : 'L');
        pb.bone(name, 'root', [side * 0.24, 1.4, w.z - 0.2]);
        // closed doors sit just under the belly skin (no coplanar faces)
        pb.add(box([side * 0.12, 1.388, w.z - 0.2], [0.24, 0.016, 1.0], { sw: S.blue }), name);
      }
      gear.wheels.push({ i, role: 'nose', bone: 'noseWheel', r, rest: w.rest ?? 0 });
      pb.add(ellipsoid([0, 1.05, w.z - 0.1], [0.05, 0.05, 0.04], { sw: S.lens, w: 8, h: 6 }), 'noseGear');
      lightsDef.push({ type: 'landing', color: 0xfff4e0, pos: [0, 1.05, w.z - 0.16], dir: [0, -0.06, -1], size: 0.6 });
    } else {
      const side = Math.sign(w.x);
      const sfx = side > 0 ? 'R' : 'L';
      const r = DESIGN.wheelR.main;
      const axle = [w.x, r, w.z];
      const pivot = [side * 1.2, 1.5, w.z - 0.35];
      const g = 'main' + sfx;
      pb.bone(g, 'root', pivot);
      pb.bone('mpiston' + sfx, g, [w.x - side * 0.12, 0.95, w.z - 0.1]);
      pb.bone('mwheel' + sfx, 'mpiston' + sfx, axle);
      pb.add(strut(pivot, [w.x - side * 0.12, 0.85, w.z - 0.1], 0.08, { sw: S.gearWhite, segments: 12 }), g);
      pb.add(strut([side * 1.12, 1.35, w.z + 0.45], [w.x - side * 0.14, 1.0, w.z - 0.05], 0.04, { sw: S.gearWhite, segments: 8 }), g);
      pb.add(strut([w.x - side * 0.12, 0.95, w.z - 0.1], [w.x - side * 0.17, axle[1] + 0.02, w.z], 0.055, { sw: S.chrome, segments: 10 }), 'mpiston' + sfx);
      pb.add(strut([w.x - side * 0.2, axle[1], w.z], [w.x, axle[1], w.z], 0.05, { sw: S.gearWhite, segments: 8 }), 'mpiston' + sfx);
      pb.add(wheel(axle, r, 0.27, { tyreSw: S.tyre, hubSw: S.hub, rHub: r * 0.55, spokes: 6 }), 'mwheel' + sfx);
      // main gear door on the strut
      pb.add(box([side * 1.3, 1.05, w.z - 0.42], [0.02, 0.8, 0.5], { sw: S.blue, rot: [0, 0, side * 0.3] }), g);
      gear.main.push({ i, side, gName: g, pName: 'mpiston' + sfx });
      gear.wheels.push({ i, role: w.role, bone: 'mwheel' + sfx, r, rest: w.rest ?? 0 });
    }
  }

  // ---------------------------------------------------------------- paint + build
  const tPaint = performance.now();
  paint(atlas, R, { FM, W, FINR: bones.FINR, FINL: bones.FINL });
  const tPainted = performance.now();
  const tex = atlas.textures(renderer);
  const tTex = performance.now();
  const material = bodyMaterial(tex, { bumpScale: 0.4 });
  const { mesh, bones: B } = pb.build(material, { name: 'fa18-body' });
  const tSkin = performance.now();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'fa18';
  group.add(mesh);
  group.position.set(0, -fit.gearHeight, -fit.cgZ);
  // canopy glass
  const glassMat = glassMaterial({ color: 0x8fa3b8, opacity: 0.42, envMapIntensity: 2.2 });
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.name = 'fa18-canopy';
  canopy.renderOrder = 2;
  group.add(canopy);
  // afterburner flames (both engines, one draw call)
  const flames = createFlames([[NX, NY, 17.0], [-NX, NY, 17.0]], fogUniforms);
  group.add(flames.mesh);

  const X = V3(1, 0, 0);
  const Y = V3(0, 1, 0);
  const Z = V3(0, 0, 1);
  const spin = new Float32Array(wheels.length);
  const omega = new Float32Array(wheels.length);
  const sm = (a, b, x) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  };
  let flameT = 0;
  const body = toBodyFrame(fit, { lights: lightsDef, anchors });

  const model = {
    timings: { geometry: Math.round(tPaint - tBuild), paint: Math.round(tPainted - tPaint), textures: Math.round(tTex - tPainted), skin: Math.round(tSkin - tTex) },
    id: 'fa18',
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
    debrisColors: [BLUE, BLUE, BLUE, GOLD, '#2b2e33', '#77716a'],
    gear,
    /** canopy glass section (design frame) — the model test keeps the seat + pilot inside it */
    canopy: { z0: canopyZ0, z1: canopyZ1, section: canopySection },
    info: {
      cockpitEye: fit.toBody(DESIGN.eye),
      cockpitFov: 70,
      cockpitPitch: -9 * DEG,
      chase: { distance: 24, height: 5 },
      radius: 9,
      length: DESIGN.length,
      wingspan: DESIGN.wingspan,
    },
    setView(view) {
      canopy.visible = view !== 'cockpit';
      show(B.extCockpit, view !== 'cockpit');
    },
    animate(vs, dt) {
      dt = dt || 0;
      const s = vs.surfaces ?? NO_SURFACES;
      const el = s.elevator ?? 0;
      const ai = s.aileron ?? 0;
      // stabilators: symmetric pitch + differential roll
      for (const st of bones.stabs) rot(B[st.name], st.axis, (-el * 20 - st.side * ai * 8) * DEG);
      for (const f of bones.fins) rot(B[f.name], f.axis, (s.rudder ?? 0) * 30 * DEG);
      const fa = vs.flapsAngle ?? 0;
      const lefAuto = Math.min(Math.max((vs.aoa ?? 0) - 4, 0) * 1.2, 25) * (vs.onGround ? 0 : 1);
      for (const wb of bones.wing) {
        let a = 0;
        if (wb.kind === 'lef') a = -Math.max(lefAuto, fa > 0 ? 12 : 0); // leading edge droops
        else if (wb.kind === 'tef') a = Math.min(fa, 45);
        else a = -wb.side * ai * 25 + fa * 0.6; // ailerons droop with the flaps
        rot(B[wb.name], wb.axis, a * DEG);
      }
      // gear: doors + legs (nose forward, mains aft with a twist)
      const p = vs.gearPosition ?? 1;
      const leg = sm(0.1, 1, p);
      const door = sm(0, 0.15, p);
      rot(B.noseGear, X, (1 - leg) * 98 * DEG); // folds forward
      rot(B.noseDoorR, Z, door * 80 * DEG);
      rot(B.noseDoorL, Z, -door * 80 * DEG);
      // mains swing aft and twist inboard so the wheels lie inside the nacelle body
      for (const m of gear.main) rot2(B[m.gName], X, -(1 - leg) * 80 * DEG, Y, -m.side * (1 - leg) * 70 * DEG);
      for (const gw of gear.wheels) {
        const comp = p > 0.99 ? vs.gearCompression?.[gw.i] ?? gw.rest : 0;
        const d = Math.max(-0.45, Math.min(0.45, comp - gw.rest));
        if (gw.role === 'nose') {
          offset(B.nosePiston, Y, d);
          rot(B.noseSteer, Y, -(vs.steering ?? 0) * 70 * DEG * p);
        } else offset(gw.role === 'mainR' ? B.mpistonR : B.mpistonL, Y, d);
        omega[gw.i] = comp > 0.002 && vs.onGround ? (vs.groundSpeed ?? 0) / gw.r : omega[gw.i] * Math.exp(-dt * (p < 0.98 ? 3 : 0.4));
        spin[gw.i] = (spin[gw.i] + omega[gw.i] * dt) % TAU;
        rot(B[gw.bone], X, -spin[gw.i]);
      }
      // nozzles open with the burner; flames
      const ab = vs.afterburner ?? 0;
      const rpm = vs.engineRpm ?? 0;
      const ns = 1 + 0.1 * ab - 0.04 * Math.max(0, rpm - 0.7);
      B.nozzleR?.scale.set(ns, ns, 1);
      B.nozzleL?.scale.set(ns, ns, 1);
      flameT += dt;
      flames.update(ab, rpm, flameT);
      rot(B.speedbrake, X, -(vs.speedbrake ?? 0) * 60 * DEG); // aft edge rises
    },
    buildCockpit(opts) {
      return buildFA18Cockpit(model, opts);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      tex.map?.dispose();
      tex.orm?.dispose();
      mesh.skeleton.dispose();
      canopyGeo.dispose();
      glassMat.dispose();
      flames.dispose();
    },
  };
  return model;
}

/**
 * NACES-style ejection seat (reclined 17°: pan, back cushion, headbox, side beams) with the pilot
 * (flight suit torso, helmet + dark visor + mask), placed from the design eye point so the
 * exterior pilot sits where the cockpit camera is. Only the parts above the canopy sill show.
 */
function seatAndPilot(pb, eye, S, bone = 'root') {
  const a = 0.3; // seat back recline (rad)
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  // seat reference B0: where the back meets the pan, 0.79 m (sitting eye height) below the eye;
  // the eye sits ~0.10 m ahead of B0 along the body (head centre 0.085 m behind the eye)
  const y0 = eye[1] - 0.79;
  const z0 = eye[2] - 0.104;
  // point along the back (u up the back, n aft of the back plane), design frame
  const P = (u, n) => [0, y0 + u * ca - n * sa, z0 + u * sa + n * ca];
  const rot = [a, 0, 0]; // boxes recline with the back (top goes aft)
  // seat: pan (under the sill), back cushion, structure behind it, headbox, side beams
  pb.add(box([0, y0 - 0.06, z0 - 0.21], [0.46, 0.12, 0.42], { sw: S.cushion }), bone);
  pb.add(box(P(0.32, 0.05), [0.42, 0.64, 0.1], { sw: S.cushion, rot }), bone);
  pb.add(box(P(0.36, 0.15), [0.48, 0.72, 0.1], { sw: S.dark, rot }), bone);
  pb.add(box(P(0.85, 0.08), [0.32, 0.25, 0.24], { sw: S.dark, rot }), bone);
  for (const sx of [-1, 1]) {
    const lo = P(-0.1, 0.13);
    const hi = P(0.92, 0.17);
    pb.add(strut([sx * 0.24, lo[1], lo[2]], [sx * 0.21, hi[1], hi[2]], [0.025, 0.04], { sw: S.steel, segments: 8 }), bone);
  }
  // pilot: torso against the back cushion, neck, helmet with visor and oxygen mask
  pb.add(roundedBox(P(0.3, -0.13), [0.42, 0.56, 0.24], { n: 3.2, radial: 16, sw: S.suit }).applyMatrix4(rotAbout(P(0.3, -0.13), a)), bone);
  pb.add(strut(P(0.56, -0.1), P(0.74, -0.08), 0.055, { sw: S.suit, segments: 10 }), bone);
  const head = [0, eye[1] + 0.025, eye[2] + 0.085];
  pb.add(ellipsoid(head, [0.125, 0.14, 0.145], { sw: S.helmet, w: 14, h: 10 }), bone);
  pb.add(ellipsoid([0, head[1] - 0.015, head[2] - 0.072], [0.112, 0.062, 0.08], { sw: S.visor, w: 12, h: 6 }), bone);
  pb.add(ellipsoid([0, head[1] - 0.105, head[2] - 0.085], [0.05, 0.05, 0.055], { sw: S.mask, w: 8, h: 6 }), bone);
}

/** Rotation by angle (rad, about X) around a design-frame point (for parts built axis-aligned). */
function rotAbout(p, angle) {
  return new THREE.Matrix4().makeTranslation(p[0], p[1], p[2]).multiply(new THREE.Matrix4().makeRotationX(angle)).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
}

// ------------------------------------------------------------------------------------------ flames
/**
 * Afterburner plumes: open cones behind the nozzles with an additive shader (hot blue-white core,
 * orange envelope, shock diamonds). Visible only when the burner is lit; a faint heat glow
 * otherwise stays inside the nozzle. The env fog attenuates them (additive: no fog colour added).
 */
function createFlames(exits, fogUniforms = null) {
  const parts = [];
  for (const [x, y, z] of exits) {
    const g = new THREE.CylinderGeometry(0.06, 0.37, 1, 20, 16, true);
    g.rotateX(Math.PI / 2); // axis along z, top (+y) -> -z
    g.translate(x, y, z + 0.5);
    parts.push(g);
    // core disc glow at the exit
    const d = new THREE.CircleGeometry(0.37, 20);
    d.translate(x, y, z - 0.02);
    // circle faces +z (outward, aft); flag it with uv.y = -1 for the shader
    const uv = d.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, -1 - uv.getY(i) * 0.0);
    parts.push(d);
  }
  const geo = new THREE.BufferGeometry();
  const merged = parts.map((p) => p.toNonIndexed());
  const pos = [];
  const uvs = [];
  for (const m of merged) {
    pos.push(...m.attributes.position.array);
    uvs.push(...m.attributes.uv.array);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingSphere();
  // scale z of the plume per frame through a uniform (length)
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(fogUniforms ?? {}),
    uAB: { value: 0 },
    uLen: { value: 1 },
    uT: { value: 0 },
    uZ0: { value: exits[0][2] },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'afterburner',
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      uniform float uLen, uZ0;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vAxis;
      void main() {
        vec3 p = position;
        vAxis = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        float along = clamp(p.z - uZ0, 0.0, 1.0);
        p.z = uZ0 + along * uLen;
        vUv = vec2(uv.x, uv.y < -0.5 ? -1.0 : along);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        vV = normalize(-mvPosition.xyz);
        vN = normalize(normalMatrix * vec3(p.x - (p.x > 0.0 ? 0.56 : -0.56), p.y - 2.06, 0.0));
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      uniform float uAB, uT, uLen;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vAxis;
      void main() {
        #include <logdepthbuf_fragment>
        if (vUv.y < -0.5) {
          // exit disc: bright core
          gl_FragColor = vec4(vec3(1.0, 0.62, 0.32) * (0.35 + 0.9 * uAB), 1.0);
        } else {
          float t = vUv.y;
          // fresnel-ish edge softening: glow is strongest looking through the plume
          float facing = abs(dot(normalize(vN), normalize(vV)));
          // seen along the jet axis (from behind) every normal is side-on: fall back to a soft glow
          float axial = abs(dot(normalize(vAxis), normalize(vV)));
          float body = max(pow(facing, 1.6), axial * axial * 0.55);
          // shock diamonds: bright bands every ~0.55 m, fading downstream
          float dist = t * uLen;
          float diamonds = pow(0.5 + 0.5 * cos(dist * 11.4 - 0.6), 6.0) * exp(-dist * 0.45);
          float flicker = 0.85 + 0.15 * sin(uT * 61.0 + t * 20.0) * sin(uT * 37.0);
          float fade = (1.0 - t) * (1.0 - t);
          vec3 core = vec3(0.55, 0.7, 1.0);
          vec3 outer = vec3(1.0, 0.5, 0.18);
          vec3 col = mix(core, outer, smoothstep(0.03, 0.45, t)) * body * fade * 0.42 + vec3(1.0, 0.8, 0.55) * diamonds * body * 0.75;
          gl_FragColor = vec4(col * uAB * flicker, 1.0);
        }
        // the fog attenuates the glow (no fog colour added; also without env)
        ${ADDITIVE_FOG_FRAGMENT}
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'afterburner-flames';
  mesh.renderOrder = 6;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(ab, rpm, t) {
      uniforms.uAB.value = ab;
      uniforms.uLen.value = 1.6 + 4.2 * ab;
      uniforms.uT.value = t;
      mesh.visible = ab > 0.02;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

// ------------------------------------------------------------------------------------------ livery
function paint(atlas, R, { FM, W, FINR, FINL }) {
  if (!atlas.enabled) return;
  atlas.fill(R.fuse, BLUE, 0.3, 0.05);
  atlas.fill(R.wing, BLUE, 0.3, 0.05);
  atlas.fill(R.lex, BLUE, 0.3, 0.05);
  atlas.fill(R.finR, BLUE, 0.3, 0.05);
  atlas.fill(R.finL, BLUE, 0.3, 0.05);
  atlas.fill(R.stab, BLUE, 0.3, 0.05);
  atlas.fill(R.intake, BLUE, 0.3, 0.05);
  atlas.fill(R.rail, GOLD, 0.3, 0.1);
  const goldS = { color: GOLD, rough: 0.28, metal: 0.1 };
  const fz = (z) => FM.a(z);
  const fb = (t) => FM.b(t);
  const sideMap = (side) => ([z, y]) => [fz(z), fb(FM.thetaAtY(Math.min(Math.max(z, 0.05), 16.35), y, side))];
  const topMap = ([z, x]) => [fz(z), fb(FM.thetaAtXTop(z, x))];
  const yOf = (z, f) => {
    const s = FM.section(z);
    return s.cy - s.hBot + f * (s.hTop + s.hBot);
  };
  // gold "wings" sweeping from the nose along the fuselage sides to the intakes (both sides)
  for (const side of [1, -1]) {
    const m = sideMap(side);
    const top = [];
    const bot = [];
    for (let i = 0; i <= 30; i++) {
      const z = lerp(1.1, 9.6, i / 30);
      const k = i / 30;
      top.push([z, yOf(z, lerp(0.56, 0.74, Math.sqrt(k)))]);
      bot.push([z, yOf(z, lerp(0.5, 0.6, k) - 0.12 * Math.sin(k * Math.PI))]);
    }
    atlas.poly(R.fuse, [...top, ...bot.reverse()], m, goldS, 1);
    // thin gold pinstripe along the lower fuselage
    const ps = [];
    for (let i = 0; i <= 30; i++) {
      const z = lerp(2.0, 15.8, i / 30);
      ps.push([z, yOf(z, 0.2)]);
    }
    atlas.line(R.fuse, ps, m, { ...goldS, stroke: 3.5 }, 4);
    // "BAY DEMO TEAM" along the aft fuselage side (fictional)
    // (below the wing root, between the main gear and the stabilator)
    const z0 = 10.1;
    const z1 = 14.4;
    const a0 = fz(side > 0 ? z1 : z0);
    const a1 = fz(side > 0 ? z0 : z1);
    const zm = (z0 + z1) / 2;
    atlas.text(R.fuse, 'BAY DEMO TEAM', a0, fb(FM.thetaAtY(zm, yOf(zm, 0.27), side)), a1, fb(FM.thetaAtY(zm, yOf(zm, 0.45), side)), { font: 'bold 110px Arial, Helvetica, sans-serif', color: GOLD });
    // panel lines
    const thin = { color: 'rgba(5,10,25,0.35)', bumpMul: 0.6, stroke: 1.2 };
    for (const z of [2.5, 6.6, 8.9, 11.0, 13.2, 15.2]) atlas.line(R.fuse, [[z, yOf(z, 0.05)], [z, yOf(z, 0.95)]], m, thin, 8);
  }
  // shoulder deck under the LEX planform: gold like the LEX tops, so where the deck shows between
  // the LEX root and the spine the two read as one surface
  for (const sx of [1, -1]) {
    const pts = [[7.4, sx * 0.62], [10.15, sx * 0.62], [10.15, sx * 1.45], [7.4, sx * 1.45]];
    atlas.poly(R.fuse, pts, topMap, goldS, 8);
  }
  // spine: gold stripe along the top behind the canopy, gold nose ring
  atlas.poly(R.fuse, [[6.6, -0.08], [15.6, -0.05], [15.6, 0.05], [6.6, 0.08]], topMap, goldS, 6);
  // radome: slightly different blue + its seam
  atlas.poly(R.fuse, [[0, 0], [2.45, 0], [2.45, TAU], [0, TAU]].map(([z, t]) => [fz(z), fb(t)]), (p) => p, { color: '#1a3577', rough: 0.4, metal: 0 }, 1);
  atlas.line(R.fuse, [[fz(2.45), 0], [fz(2.45), 1]], (p) => p, { color: 'rgba(0,0,0,0.4)', bumpMul: 0.5, stroke: 1.5 }, 2);
  // the cockpit area under the canopy: dark tub colour on top of the fuselage
  atlas.poly(R.fuse, [[3.3, -0.47], [6.5, -0.47], [6.5, 0.47], [3.3, 0.47]], topMap, { color: '#2a2e34', rough: 0.8, metal: 0 }, 6);
  // underside: gold belly stripe
  atlas.poly(R.fuse, [[1.5, 0], [16.3, 0], [16.3, 0.07], [1.5, 0.07]].map(([z, t]) => [fz(z), fb(t)]), (p) => p, goldS, 1);
  atlas.poly(R.fuse, [[1.5, TAU - 0.07], [16.3, TAU - 0.07], [16.3, TAU], [1.5, TAU]].map(([z, t]) => [fz(z), fb(t)]), (p) => p, goldS, 1);
  atlas.noise(R.fuse, 2.5, 7);
  // LEX tops: gold, with a blue border
  atlas.fill(R.lex, GOLD, 0.28, 0.1);
  // lower surface (v 0.5..1 = the top half of the rect on the canvas) stays blue
  atlas.paint((c) => c.rect(R.lex.px, R.lex.py, R.lex.pw, R.lex.ph * 0.49), { color: BLUE, rough: 0.3, metal: 0.05 });
  // wing: gold leading edge root triangle (the "wings" continue from the LEX), gold tips
  const wingMap = ([s, c, up]) => [W.at(s).s, up ? 0.5 * (1 - c) : 0.5 * (1 + c)];
  atlas.poly(R.wing, [[0.6, -0.02, 1], [3.2, -0.02, 1], [1.2, 0.55, 1], [0.6, 0.55, 1]].map((p) => p), (p) => wingMap(p), goldS, 4);
  for (const up of [1, 0]) atlas.poly(R.wing, [[5.3, -0.02, up], [5.75, -0.02, up], [5.75, 1.02, up], [5.3, 1.02, up]], wingMap, goldS, 2);
  for (const up of [1, 0]) for (const c of [0.16, 0.74]) atlas.line(R.wing, [[0.6, c, up], [5.7, c, up]], wingMap, { color: 'rgba(0,0,0,0.3)', bumpMul: 0.5, stroke: 1.2 }, 2);
  atlas.noise(R.wing, 2.5, 8);
  // stabs: gold tips
  atlas.paint((c) => c.rect(R.stab.px + R.stab.pw * 0.85, R.stab.py, R.stab.pw * 0.15, R.stab.ph), goldS);
  // fins: gold tips + big gold number on the outer faces (the left fin's UVs are mirrored)
  for (const [rect, FIN, mirrored] of [[R.finR, FINR, false], [R.finL, FINL, true]]) {
    if (!FIN) continue;
    atlas.paint((c) => c.rect(rect.px + rect.pw * 0.84, rect.py, rect.pw * 0.16, rect.ph), goldS);
    // outer face is the "upper" half (v 0..0.5): number centred at span 0.45, chord 0.45
    const sa = 0.3;
    const sb = 0.68;
    const cv0 = 0.5 * (1 - 0.72);
    const cv1 = 0.5 * (1 - 0.18);
    // on the outer face, the aircraft nose is toward larger v (LE); read the number upright:
    // span (u) runs up the fin, v along the chord -> rotate the glyph 90°.
    drawRotatedText(atlas, rect, '4', sa, sb, cv0, cv1, mirrored);
    // thin gold leading edge stripe
    atlas.paint((c) => c.rect(rect.px, rect.py + rect.ph * 0.47, rect.pw, rect.ph * 0.06), goldS);
  }
  // intakes: gold lips
  atlas.paint((c) => c.rect(R.intake.px, R.intake.py, R.intake.pw * 0.06, R.intake.ph), goldS);
}

/** Text drawn rotated 90° inside region-local box (a0..a1 along u = up the fin, b0..b1 along v). */
function drawRotatedText(atlas, r, str, a0, a1, b0, b1, mirrored) {
  if (!atlas.enabled) return;
  const ctx = atlas.c;
  const [x0, y0] = atlas.P(r, a0, b0);
  const [x1, y1] = atlas.P(r, a1, b1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.px, r.py, r.pw, r.ph);
  ctx.clip();
  ctx.translate((x0 + x1) / 2, (y0 + y1) / 2);
  // u (canvas +x) runs up the fin, so the glyph's up must point to +x: rotate -90°... and the
  // glyph's reading direction must point toward the trailing edge (the viewer's right on the
  // right fin when the nose points left on the screen -> canvas +y on the outer face).
  ctx.rotate(mirrored ? Math.PI / 2 : -Math.PI / 2);
  if (!mirrored) ctx.scale(1, -1);
  ctx.font = 'bold 200px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const h = Math.abs(x1 - x0);
  const w = Math.abs(y1 - y0);
  const m = ctx.measureText(str);
  const sx = w / Math.max(m.width, 1) * 0.6;
  const sy = h / 200 * 0.9;
  ctx.scale(Math.min(sx, sy * 1.2), sy);
  ctx.fillStyle = GOLD;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}
