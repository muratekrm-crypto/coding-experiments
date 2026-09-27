// Cessna 172S Skyhawk — procedural model at real dimensions (span 11.0 m, length 8.28 m,
// prop Ø 1.93 m, track 2.5 m, wheelbase 1.65 m). Classic white with navy/gold stripes.
//
// Built in MODEL coordinates: z = station aft of the spinner tip (m), y = height above the
// thrust line, x = right. The assembly step shifts the model so the CG is at the body origin.
import * as THREE from 'three';
import { ModelBuilder, emitSurface, emitCap, loftFn, revolveFn, profilePath, curve, linspace, cosspace, powspace, mergeSamples, noseFactor, hinge, pose } from '../build/geom.js';
import { Atlas, uvSide, uvTop, uvFin } from '../build/atlas.js';
import { liftingSurface, wheel, strut, pipe, blade } from '../build/parts.js';

const NAVY = '#1f3566';
const GOLD = '#c9a34e';
const RED = '#a8322d';
const WHITE = '#f1f1ec';
const GLASS = '#26313b';
const PAINT = [1, 0.32, 0];
const GLASS_ORM = [1, 0.05, 0.35];

export const C172 = {
  id: 'c172',
  cg: { z: 2.12, y: 0.05 },
  groundY: -1.25, // design ground line (thrust line 1.25 m above ground)
  eye: [-0.27, 0.58, 2.18],
  wingspan: 11.0,
  length: 8.28,
  mainGear: { x: 1.27, z: 2.53 },
  noseGear: { x: 0, z: 0.88 },
  tyre: { main: { r: 0.19, w: 0.15 }, nose: { r: 0.17, w: 0.13 } },
  prop: { z: 0.12, radius: 0.965, blades: 2 },
  maxSteerDeg: 10,
};

// ---------------------------------------------------------------------------------------------
// Fuselage shape
// ---------------------------------------------------------------------------------------------
const W = curve([
  [0.46, 0.44], [0.7, 0.47], [1.05, 0.52], [1.5, 0.55], [1.9, 0.56], [3.2, 0.56], [3.6, 0.54], [4.3, 0.47],
  [5.2, 0.36], [6.4, 0.22], [7.4, 0.125], [7.9, 0.075], [8.0, 0.06],
]);
const YT = curve([
  [0.46, 0.27], [0.8, 0.33], [1.05, 0.4], [1.25, 0.555], [1.5, 0.75], [1.7, 0.895], [1.86, 0.985], [2.0, 1.0],
  [3.45, 1.0], [3.62, 0.95], [3.85, 0.84], [4.3, 0.665], [5.2, 0.525], [6.4, 0.425], [7.4, 0.385], [8.0, 0.37],
]);
const YB = curve([
  [0.46, -0.42], [0.8, -0.47], [1.05, -0.5], [1.5, -0.54], [2.0, -0.555], [3.0, -0.55], [3.45, -0.5],
  [4.3, -0.4], [5.2, -0.25], [6.4, -0.02], [7.4, 0.12], [8.0, 0.19],
]);
const YC = curve([
  [0.46, -0.05], [1.05, 0.0], [1.6, 0.18], [2.0, 0.28], [3.4, 0.28], [4.3, 0.16], [5.2, 0.14], [6.4, 0.2],
  [7.4, 0.255], [8.0, 0.28],
]);
const NT = curve([[0.46, 2.6], [1.05, 2.8], [1.5, 2.6], [1.9, 4.2], [3.45, 4.5], [4.3, 3.0], [6.0, 2.5], [8.0, 2.3]]);
const NB = curve([[0.46, 2.8], [1.05, 3.4], [2.0, 3.4], [3.4, 3.2], [4.3, 2.9], [6.0, 2.5], [8.0, 2.3]]);
const TAPER = curve([[0.46, 0.05], [1.05, 0.08], [1.5, 0.2], [1.9, 0.24], [3.45, 0.24], [4.3, 0.12], [6.0, 0.08], [8.0, 0.05]]);
const NOSE_OPEN = { w: 0.205, yt: 0.205, yb: -0.205, yc: 0, nt: 2, nb: 2, taper: 0 };
const Z_NOSE0 = 0.3;
const Z_NOSE1 = 0.46;
const Z_TAIL = 8.02;

function section(z, S) {
  const zc = Math.max(z, Z_NOSE1);
  S.w = W(zc);
  S.yt = YT(zc);
  S.yb = YB(zc);
  S.yc = YC(zc);
  S.nt = NT(zc);
  S.nb = NB(zc);
  S.taper = TAPER(zc);
  S.btaper = 0.08;
  S.x = 0;
  if (z < Z_NOSE1) {
    const f = noseFactor(z, Z_NOSE0, Z_NOSE1, 2.2);
    S.w = NOSE_OPEN.w + (S.w - NOSE_OPEN.w) * f;
    S.yt = NOSE_OPEN.yt + (S.yt - NOSE_OPEN.yt) * f;
    S.yb = NOSE_OPEN.yb + (S.yb - NOSE_OPEN.yb) * f;
    S.yc = NOSE_OPEN.yc + (S.yc - NOSE_OPEN.yc) * f;
    S.nt = 2 + (S.nt - 2) * f;
    S.nb = 2 + (S.nb - 2) * f;
    S.taper *= f;
    S.btaper *= f;
  }
  if (z > 7.9) {
    // close the tail cone
    const f = Math.sqrt(Math.max(0, 1 - ((z - 7.9) / (Z_TAIL - 7.9)) ** 2));
    const mid = (S.yt + S.yb) / 2;
    S.w *= f;
    S.yt = mid + (S.yt - mid) * f;
    S.yb = mid + (S.yb - mid) * f;
    S.yc = mid + (S.yc - mid) * f;
  }
  return S;
}

const secTmp = {};
export function c172TopAt(z) {
  return section(z, secTmp).yt;
}

// Stripe centre line (side view) and window geometry — shared by the painter and the cockpit.
const stripeY = curve([[0.4, 0.06], [1.0, 0.12], [3.3, 0.16], [4.4, 0.2], [5.8, 0.3], [6.7, 0.36], [7.2, 0.4]]);
export const C172_WINDOWS = {
  // the windshield's side edge (A-pillar) slants up to the wing root; the door window's front edge
  // runs parallel to it, one thin post behind
  windshield: [
    [1.0, 0.39], [1.2, 0.41], [1.3, 0.42], [1.855, 0.985], [1.87, 1.3], [0.9, 1.3],
  ],
  door: [[1.41, 0.46], [2.74, 0.45], [2.74, 0.935], [1.935, 0.955]],
  rear: [[2.84, 0.45], [3.38, 0.47], [3.42, 0.9], [2.84, 0.935]],
};

// ---------------------------------------------------------------------------------------------
// Livery
// ---------------------------------------------------------------------------------------------
function paintLivery(atlas, R) {
  const { fusL, fusR, front, wingTop, wingBot, finL, finR, stabTop, stabBot, blade: bladeR, pant } = R;

  for (const [reg, left] of [
    [fusL, true],
    [fusR, false],
  ]) {
    reg.fill(WHITE, PAINT[1], 0);
    // subtle belly shading / grime
    reg.paint((g, o) => {
      const grad = g.createLinearGradient(0, reg.py(-0.2), 0, reg.py(-0.62));
      grad.addColorStop(0, 'rgba(120,110,95,0)');
      grad.addColorStop(1, 'rgba(120,110,95,0.22)');
      g.fillStyle = grad;
      g.fillRect(reg.x, reg.y, reg.w, reg.h);
    });
    // stripes: navy band, gold pinstripe below, thin red above
    const band = (off0, off1, color) => {
      const pts = [];
      for (let z = 0.3; z <= 7.3; z += 0.05) pts.push([z, stripeY(z) + off1 * taperAt(z)]);
      for (let z = 7.3; z >= 0.3; z -= 0.05) pts.push([z, stripeY(z) + off0 * taperAt(z)]);
      reg.poly(pts, color, PAINT);
    };
    const taperAt = (z) => (z < 0.55 ? Math.max(0.15, (z - 0.3) / 0.25) : z > 6.2 ? Math.max(0.35, 1 - (z - 6.2) / 1.6) : 1);
    band(0.0, 0.14, NAVY);
    band(-0.055, -0.025, GOLD);
    band(0.165, 0.185, RED);
    // windows (dark reflective glass)
    for (const w of Object.values(C172_WINDOWS)) reg.poly(w, GLASS, GLASS_ORM);
    // rear "omni-vision" window over the tail cone top
    const top = [];
    for (let z = 3.5; z <= 4.12; z += 0.02) top.push([z, c172TopAt(z) + 0.04]);
    for (let z = 4.12; z >= 3.5; z -= 0.02) top.push([z, c172TopAt(z) - 0.13 - 0.05 * Math.sin(((z - 3.5) / 0.62) * Math.PI)]);
    reg.poly(top, GLASS, GLASS_ORM);
    // occupant silhouette behind the glass (pilot in the left seat; seen fainter from the right)
    reg.paint((g) => {
      const k = left ? 0.55 : 0.28;
      const hx = reg.px(2.27);
      const hy = reg.py(0.63);
      const r = reg.pyLen(0.1);
      g.fillStyle = `rgba(8,10,12,${k})`;
      g.beginPath();
      g.ellipse(hx, hy, r * 0.95, r * 1.12, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(hx + reg.pxLen(0.06) * (left ? 1 : -1), reg.py(0.44), reg.pxLen(0.2), reg.pyLen(0.11), 0, 0, Math.PI * 2);
      g.fill();
      // headset band + ear cup
      g.fillStyle = `rgba(40,40,44,${k})`;
      g.beginPath();
      g.ellipse(hx, hy + r * 0.1, r * 0.35, r * 0.45, 0, 0, Math.PI * 2);
      g.fill();
    });
    for (const w of [C172_WINDOWS.door]) reg.poly(w, 'rgba(38,49,59,0.35)', null);
    // window frames (thin grey seal)
    for (const w of Object.values(C172_WINDOWS)) reg.line([...w, w[0]], 0.012, 'rgba(60,60,60,0.55)', [0.6, 0.5, 0]);
    // panel lines: cowl split, firewall joint, door, baggage door, tail cone frames
    const pl = 'rgba(70,70,70,0.45)';
    const plO = [0.55, 0.45, 0];
    reg.line([[0.5, -0.02], [1.05, -0.02]], 0.006, pl, plO);
    reg.line([[1.05, -0.52], [1.05, 0.41]], 0.006, pl, plO);
    reg.line([[1.38, -0.36], [1.38, 0.43], [1.92, 0.975]], 0.006, pl, plO);
    reg.line([[2.8, -0.36], [2.8, 0.97]], 0.006, pl, plO);
    reg.line([[1.38, -0.36], [2.8, -0.36]], 0.006, pl, plO);
    // door handle
    reg.rect(2.55, 0.33, 2.68, 0.355, '#9a9a9a', [0.8, 0.25, 1]);
    if (left) {
      // baggage door
      reg.line([[3.5, -0.3], [3.98, -0.28], [3.98, 0.2], [3.5, 0.24], [3.5, -0.3]], 0.006, pl, plO);
      reg.rect(3.88, -0.05, 3.94, -0.02, '#9a9a9a', [0.8, 0.25, 1]);
    }
    for (const z of [4.6, 5.1, 5.6, 6.1, 6.6, 7.1, 7.55]) reg.line([[z, -0.5], [z, 0.9]], 0.004, 'rgba(90,90,90,0.28)', [0.7, 0.4, 0]);
    // rivet rows along stringers
    for (const y of [0.35, -0.2]) reg.line([[3.5, y], [7.8, y + (y > 0 ? 0 : 0.25)]], 0.004, 'rgba(90,90,90,0.25)', null, [0.004, 0.03]);
    // registration (fictional)
    reg.text('N172SF', 5.3, 0.03, 0.24, { color: NAVY, orm: PAINT, stretch: 1.0 });
    // cowl vents + exhaust stain on the right lower cowl
    if (!left) {
      reg.paint((g) => {
        const grad = g.createLinearGradient(reg.px(0.95), 0, reg.px(3.2), 0);
        grad.addColorStop(0, 'rgba(40,35,30,0.45)');
        grad.addColorStop(1, 'rgba(40,35,30,0)');
        g.fillStyle = grad;
        reg.path(g, [[0.95, -0.52], [3.2, -0.6], [3.2, -0.4], [0.95, -0.36]]);
        g.fill();
      });
    }
    // step + fuel drain details
    reg.rect(1.7, -0.3, 1.78, -0.26, '#6a6a6a', [0.7, 0.4, 1]);
  }

  // cowl front: air inlets beside the spinner, dark opening around the spinner
  front.fill(WHITE, PAINT[1], 0);
  front.paint((g, o) => {
    for (const sx of [-1, 1]) {
      // oval inlets beside the spinner: dark throat with a soft lip
      const cx = front.px(sx * 0.3);
      const cy = front.py(0.03);
      const rx = front.pxLen(0.1);
      const ry = front.pyLen(0.065);
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
      grad.addColorStop(0, '#050505');
      grad.addColorStop(0.75, '#141414');
      grad.addColorStop(1, '#6b6b6b');
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fillStyle = grad;
      g.fill();
      o.beginPath();
      o.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      o.fillStyle = 'rgb(40,235,0)';
      o.fill();
    }
    // lower cooling-air / induction opening
    g.fillStyle = '#161616';
    g.beginPath();
    g.roundRect(front.px(-0.1), front.py(-0.27), front.pxLen(0.2), front.pyLen(0.055), front.pxLen(0.02));
    g.fill();
    g.beginPath();
    g.arc(front.px(0), front.py(0), front.pxLen(0.205), 0, Math.PI * 2);
    g.fillStyle = '#2a2a2a';
    g.fill();
  });

  // wings
  for (const [reg, top] of [
    [wingTop, true],
    [wingBot, false],
  ]) {
    reg.fill(WHITE, PAINT[1], 0);
    const pl = 'rgba(80,80,80,0.32)';
    // ribs (rivet lines) and spars
    for (let x = 0.7; x < 5.4; x += 0.33) reg.line([[x, -1.84], [x, -3.46]], 0.004, 'rgba(90,90,90,0.22)', null, [0.004, 0.028]);
    for (const c of [0.12, 0.3]) reg.line([[0.4, -(1.84 + c * 1.63)], [5.4, -(1.88 + c * 1.18)]], 0.005, pl, [0.6, 0.45, 0]);
    // navy wing tips + gold pinstripe
    reg.poly([[5.12, -1.7], [5.7, -1.7], [5.7, -3.2], [5.12, -3.2]], NAVY, PAINT);
    reg.poly([[5.04, -1.7], [5.09, -1.7], [5.09, -3.2], [5.04, -3.2]], GOLD, PAINT);
    if (top) {
      // fuel caps
      for (const x of [1.05]) {
        reg.paint((g, o) => {
          for (const c of [g, o]) {
            c.beginPath();
            c.arc(reg.px(x), reg.py(-2.25), reg.pxLen(0.045), 0, Math.PI * 2);
            c.fillStyle = c === g ? '#7a7a7a' : 'rgb(200,80,255)';
            c.fill();
          }
        });
      }
      reg.text('NO STEP', 0.95, -3.1, 0.035, { color: '#444' });
    } else {
      // landing / taxi light lenses in the (left) leading edge — painted on both, only visible on the LE
      reg.poly([[2.72, -1.8], [3.22, -1.8], [3.22, -1.9], [2.72, -1.9]], '#e8eef2', [1, 0.05, 0.8]);
    }
  }
  // fin + rudder
  for (const reg of [finL, finR]) {
    reg.fill(WHITE, PAINT[1], 0);
    // swoosh
    const sw = (y0, y1, color) =>
      reg.poly(
        [
          [5.3, 0.36 + y0],
          [7.1, 0.52 + y0 * 1.3],
          [8.35, 1.15 + y0 * 0.9],
          [8.35, 1.15 + y1 * 0.9],
          [7.1, 0.52 + y1 * 1.3],
          [5.3, 0.36 + y1],
        ],
        color,
        PAINT,
      );
    sw(0.1, 0.26, NAVY);
    sw(0.285, 0.315, GOLD);
    sw(0.04, 0.07, RED);
    reg.line([[7.6, 0.3], [7.97, 1.5]], 0.005, 'rgba(70,70,70,0.4)', [0.6, 0.45, 0]);
    reg.text('172', 6.95, 1.02, 0.1, { color: NAVY, italic: true });
  }
  for (const reg of [stabTop, stabBot]) {
    reg.fill(WHITE, PAINT[1], 0);
    reg.poly([[1.45, -6.9], [1.8, -6.9], [1.8, -8.3], [1.45, -8.3]], NAVY, PAINT);
  }
  // prop blade: satin black with white/red tip bands (s = 0 root … 1 tip)
  bladeR.fill('#262626', 0.55, 0.2);
  bladeR.rect(0.86, 0, 0.92, 1, '#e8e8e8', [1, 0.4, 0]);
  bladeR.rect(0.92, 0, 1.01, 1, '#b3261e', [1, 0.4, 0]);
  pant.fill(WHITE, PAINT[1], 0);
}

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------

/**
 * @param {object} spec  resolved aircraft spec (see models/index.js): gearHeight, wheels…
 * @returns model description consumed by assembleModel()
 */
export function buildC172(spec) {
  const mb = new ModelBuilder();
  const atlas = new Atlas(2048);
  const R = {
    fusL: atlas.region('fusL', 0, 0, 2048, 448, 0.25, 8.1, -0.66, 1.1),
    fusR: atlas.region('fusR', 0, 448, 2048, 448, 8.1, 0.25, -0.66, 1.1),
    wingTop: atlas.region('wingTop', 0, 896, 1400, 440, 0, 5.62, -3.56, -1.72),
    wingBot: atlas.region('wingBot', 0, 1336, 1400, 440, 0, 5.62, -3.56, -1.72),
    front: atlas.region('front', 1400, 896, 480, 440, -0.58, 0.58, -0.6, 0.45),
    finL: atlas.region('finL', 1400, 1336, 648, 220, 5.2, 8.4, 0.25, 1.62),
    finR: atlas.region('finR', 1400, 1556, 648, 220, 8.4, 5.2, 0.25, 1.62),
    stabTop: atlas.region('stabTop', 0, 1776, 700, 240, 0, 1.85, -8.3, -6.85),
    stabBot: atlas.region('stabBot', 700, 1776, 700, 240, 0, 1.85, -8.3, -6.85),
    blade: atlas.region('blade', 1400, 1776, 300, 60, 0, 1, 0, 1),
    pant: atlas.region('pant', 1700, 1776, 120, 60, 0, 1, 0, 1),
  };
  const sw = {
    white: atlas.swatch('white', WHITE, 0.32, 0),
    tyre: atlas.swatch('tyre', '#1b1b1b', 0.92, 0),
    hub: atlas.swatch('hub', '#c9c9c9', 0.35, 0.6),
    steel: atlas.swatch('steel', '#8d9196', 0.3, 1),
    chrome: atlas.swatch('chrome', '#d8dadc', 0.12, 1),
    dark: atlas.swatch('dark', '#2a2a2a', 0.7, 0),
    black: atlas.swatch('black', '#0d0d0d', 0.85, 0),
    exhaust: atlas.swatch('exhaust', '#4a3f38', 0.6, 0.7),
    spinner: atlas.swatch('spinner', WHITE, 0.25, 0),
    navy: atlas.swatch('navy', NAVY, 0.32, 0),
    lens: atlas.swatch('lens', '#dfe7ee', 0.05, 0.8),
    red: atlas.swatch('redlens', '#c0231c', 0.2, 0),
    green: atlas.swatch('greenlens', '#1f9a3a', 0.2, 0),
    antenna: atlas.swatch('antenna', '#1c1c1c', 0.5, 0),
  };
  const tPaint0 = performance.now();
  paintLivery(atlas, R);
  const tPaint = performance.now() - tPaint0;

  // ---- bones ----------------------------------------------------------------------------
  const P = C172.prop;
  mb.addBone('prop', { parent: 'root', pivot: [0, 0, P.z], axis: [0, 0, -1] });
  // flaps: pivot below/forward of the hinge → Fowler-like aft + down travel
  const flapHingeZ = 1.84 + 0.7 * 1.63;
  mb.addBone('flapL', { parent: 'root', pivot: [-1.5, 0.86, flapHingeZ - 0.05], axis: [1, 0, 0] });
  mb.addBone('flapR', { parent: 'root', pivot: [1.5, 0.86, flapHingeZ - 0.05], axis: [1, 0, 0] });
  // ailerons: hinge along the (tapered) hinge line
  const ailRoot = [3.0, 1.1, 1.84 + 0.02 + 0.74 * 1.52];
  const ailTip = [5.25, 1.17, 1.9 + 0.74 * 1.16];
  const ailAxis = new THREE.Vector3(ailTip[0] - ailRoot[0], ailTip[1] - ailRoot[1], ailTip[2] - ailRoot[2]).normalize();
  mb.addBone('ailR', { parent: 'root', pivot: ailRoot, axis: ailAxis.toArray() });
  mb.addBone('ailL', { parent: 'root', pivot: [-ailRoot[0], ailRoot[1], ailRoot[2]], axis: [ailAxis.x, -ailAxis.y, -ailAxis.z] });
  const elevHingeZ = 7.62;
  mb.addBone('elevator', { parent: 'root', pivot: [0, 0.2, elevHingeZ], axis: [1, 0, 0] });
  const rudBot = [0, 0.25, 7.62];
  const rudTop = [0, 1.47, 7.97];
  const rudAxis = new THREE.Vector3(0, rudTop[1] - rudBot[1], rudTop[2] - rudBot[2]).normalize();
  mb.addBone('rudder', { parent: 'root', pivot: rudBot, axis: rudAxis.toArray() });

  // ---- fuselage ---------------------------------------------------------------------------
  const body = mb.buf('body');
  const fus = loftFn(Z_NOSE0, Z_TAIL, section);
  const zs = mergeSamples(
    powspace(10, Z_NOSE0, Z_NOSE1, 0.55),
    linspace(12, Z_NOSE1, 1.05),
    linspace(14, 1.05, 1.9),
    linspace(12, 1.9, 3.45),
    linspace(10, 3.45, 4.3),
    linspace(20, 4.3, 7.9),
    powspace(6, 7.9, Z_TAIL, 0.5),
  );
  const sOf = (z) => (z - Z_NOSE0) / (Z_TAIL - Z_NOSE0);
  const ss = zs.map(sOf);
  const nose = ss.filter((s) => s <= sOf(Z_NOSE1) + 1e-6);
  const rest = ss.filter((s) => s >= sOf(Z_NOSE1) - 1e-6);
  const uvFront = (p, s, t, out) => R.front.uv(p.x, p.y, out);
  const outward = (p) => {
    const S = section(p.z, {});
    return new THREE.Vector3(p.x, p.y - S.yc, 0);
  };
  const expect = { s: 0.5, t: 0.2, dir: outward };
  // right half t ∈ [0, .5], left half [.5, 1]
  emitSurface(body, fus, rest, linspace(25, 0, 0.5), { uv: uvSide(R.fusR), expect });
  emitSurface(body, fus, rest, linspace(25, 0.5, 1), { uv: uvSide(R.fusL), expect: { ...expect, t: 0.7 } });
  emitSurface(body, fus, nose, linspace(49, 0, 1), { uv: uvFront, expect: { s: 0.02, t: 0.2, dir: (p) => new THREE.Vector3(p.x, p.y, -0.3) } });

  // ---- spinner + prop ---------------------------------------------------------------------
  const propBone = mb.boneIndex('prop');
  const spinner = profilePath([
    [0.0, 0.0001], [0.02, 0.065], [0.07, 0.125], [0.15, 0.168], [0.25, 0.188], [0.3, 0.192], [0.33, 0.175],
  ]);
  emitSurface(body, revolveFn(spinner, { center: [0, 0, 0], axis: [0, 0, 1] }), powspace(14, 0, 1, 1.2), linspace(25), {
    uv: sw.spinner,
    bone: 0,
    periodicT: true,
    expect: { s: 0.5, t: 0.1, dir: (p) => new THREE.Vector3(p.x, p.y, 0) },
  });
  const uvBlade = (p, s, t, out) => R.blade.uv(s, t, out);
  for (const k of [0, 1]) {
    const ang = k * Math.PI + 0.35;
    blade(mb, {
      hub: [0, 0, P.z],
      axis: [0, 0, -1],
      radial: [Math.sin(ang), Math.cos(ang), 0],
      rRoot: 0.13,
      rTip: P.radius,
      chord: (u) => 0.1 + 0.07 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.9) - 0.035 * u * u,
      pitch: (u) => (38 - 24 * u) * (Math.PI / 180),
      tc: 0.1,
      bone: propBone,
      uv: uvBlade,
      spanSamples: 9,
      chordSamples: 9,
    });
  }

  // ---- wings ------------------------------------------------------------------------------
  const deg = Math.PI / 180;
  const dih = 1.73 * deg;
  const uvWT = uvTop(R.wingTop);
  const uvWB = uvTop(R.wingBot);
  const wingUV = (p, s, t, out) => (t <= 0.5 ? uvWT(p, s, t, out) : uvWB(p, s, t, out));
  const ctrlUV = (p, s, t, out) => (t <= 0.5 ? uvWT(p, s, t, out) : uvWB(p, s, t, out));
  for (const side of [-1, 1]) {
    const yAt = (x) => 1.07 + Math.abs(x) * Math.tan(dih);
    const st = (x, le, chord, twist, tc = 0.12) => ({ le: [side * x, yAt(x), le], chord, tc, camber: 0.02, twist: twist * deg });
    const stations = [
      st(0.0, 1.84, 1.63, 1.5),
      st(2.55, 1.84, 1.63, 0.6),
      st(5.35, 1.9, 1.16, -1.5, 0.11),
      st(5.5, 1.93, 1.08, -1.5, 0.07),
    ];
    const s = (x) => x / 5.5; // stations are colinear-ish along span: s ≈ x / semi-span
    liftingSurface(mb, {
      stations,
      uv: wingUV,
      uvEdge: sw.white,
      spanSamples: 44,
      chordSamples: 30,
      cuts: [
        { s0: s(0.56), s1: s(2.6), x: 0.7, bone: side < 0 ? 'flapL' : 'flapR', uv: ctrlUV },
        { s0: s(2.98), s1: s(5.24), x: 0.74, bone: side < 0 ? 'ailL' : 'ailR', uv: ctrlUV },
      ],
      capTip: true,
    });
    // tip fairing light housings (nav/strobe) — small lens pods at the tip leading edge
    const lens = side < 0 ? sw.red : sw.green;
    emitSurface(
      body,
      revolveFn(profilePath([[0, 0.0001], [0.03, 0.03], [0.1, 0.035], [0.16, 0.02], [0.18, 0.0001]]), {
        center: [side * 5.52, yAt(5.5) + 0.01, 1.92],
        axis: [0, 0, 1],
      }),
      linspace(6),
      linspace(9),
      { uv: lens, periodicT: true, expect: { s: 0.5, t: 0, dir: [0, 1, 0] } },
    );
    // lift strut (streamlined, chord along the flow)
    strut(mb, [side * 0.5, -0.36, 2.33], [side * 2.62, 0.99, 2.17], [0.06, 0.02], { uv: sw.white, side: [0, 0, 1], segments: 10 });
    // strut fairing cuffs
    strut(mb, [side * 2.55, 0.945, 2.175], [side * 2.66, 1.02, 2.17], [0.08, 0.035], { uv: sw.white, side: [0, 0, 1], segments: 8 });
  }
  // wing root fairing over the cabin roof (fills the gap between the two wing roots)
  // fuel vent tube under the left wing + pitot tube
  pipe(mb, [[-2.1, 0.99, 2.0], [-2.1, 0.86, 1.98], [-2.1, 0.84, 1.8]], 0.008, { uv: sw.steel, segments: 6 });
  pipe(mb, [[-3.5, 0.98, 2.1], [-3.5, 0.9, 2.05], [-3.5, 0.9, 1.72]], 0.012, { uv: sw.steel, segments: 6 });

  // ---- tail -------------------------------------------------------------------------------
  const uvST = uvTop(R.stabTop);
  const uvSB = uvTop(R.stabBot);
  const stabUV = (p, s, t, out) => (t <= 0.5 ? uvST(p, s, t, out) : uvSB(p, s, t, out));
  for (const side of [-1, 1]) {
    liftingSurface(mb, {
      stations: [
        { le: [0, 0.2, 6.95], chord: 1.2, tc: 0.1 },
        { le: [side * 0.3, 0.2, 6.97], chord: 1.18, tc: 0.1 },
        { le: [side * 1.66, 0.2, 7.24], chord: 0.86, tc: 0.09 },
        { le: [side * 1.73, 0.2, 7.3], chord: 0.72, tc: 0.07 },
      ],
      uv: stabUV,
      uvEdge: sw.white,
      spanSamples: 26,
      chordSamples: 22,
      cuts: [{ s0: 0.06, s1: 0.985, x: 0.56, bone: 'elevator', uv: stabUV }],
    });
  }
  // fin + rudder (thickness direction +X)
  const uvFL = uvFin(R.finL);
  const uvFR = uvFin(R.finR);
  const finUV = (p, s, t, out) => (p.x < 0 ? uvFL(p, s, t, out) : uvFR(p, s, t, out));
  liftingSurface(mb, {
    stations: [
      { le: [0, 0.3, 6.5], chord: 1.78, tc: 0.1, up: [1, 0, 0] },
      { le: [0, 0.42, 6.6], chord: 1.68, tc: 0.1, up: [1, 0, 0] },
      { le: [0, 1.42, 7.5], chord: 0.72, tc: 0.09, up: [1, 0, 0] },
      { le: [0, 1.5, 7.62], chord: 0.56, tc: 0.07, up: [1, 0, 0] },
    ],
    uv: finUV,
    uvEdge: sw.white,
    spanSamples: 28,
    chordSamples: 22,
    cuts: [{ s0: 0.1, s1: 0.93, x: 0.62, bone: 'rudder', uv: finUV }],
  });
  // dorsal fin fillet
  liftingSurface(mb, {
    stations: [
      { le: [0, 0.48, 5.35], chord: 1.4, tc: 0.07, up: [1, 0, 0] },
      { le: [0, 0.62, 6.35], chord: 0.6, tc: 0.08, up: [1, 0, 0] },
      { le: [0, 0.7, 6.72], chord: 0.3, tc: 0.08, up: [1, 0, 0] },
    ],
    uv: finUV,
    uvEdge: sw.white,
    spanSamples: 10,
    chordSamples: 14,
  });
  // beacon on the fin tip, tail cone light
  emitSurface(body, revolveFn(profilePath([[0, 0.035], [0.05, 0.03], [0.08, 0.0001]]), { center: [0, 1.5, 7.72], axis: [0, 1, 0], ref: [0, 0, 1] }), linspace(4), linspace(9), {
    uv: sw.red,
    periodicT: true,
    expect: { s: 0.4, t: 0, dir: [0, 1, 0] },
  });
  // antennas: comm whip on the roof (behind the wing root), VOR V on the fin, ELT on the tail cone
  pipe(mb, [[0, 1.07, 3.2], [0, 1.52, 3.55]], (s) => 0.006 * (1 - s * 0.5), { uv: sw.antenna, segments: 5 });
  pipe(mb, [[0, 0.62, 4.6], [0, 1.0, 4.9]], (s) => 0.005, { uv: sw.antenna, segments: 5 });
  for (const sx of [-1, 1]) pipe(mb, [[sx * 0.04, 1.1, 7.2], [sx * 0.55, 1.14, 7.0]], 0.005, { uv: sw.antenna, segments: 5 });
  // exhaust stack (lower right cowl)
  pipe(mb, [[0.2, -0.46, 0.85], [0.22, -0.54, 1.02]], 0.028, { uv: sw.exhaust, segments: 8 });

  // ---- landing gear -----------------------------------------------------------------------
  const gear = buildGear(mb, sw, spec);

  // ---- materials hints / lights / anchors -------------------------------------------------
  const lights = [
    { type: 'nav', color: 0xff2a1a, pos: [-5.55, 1.24, 1.96], dir: [-1, 0, -0.2] },
    { type: 'nav', color: 0x22ff55, pos: [5.55, 1.24, 1.96], dir: [1, 0, -0.2] },
    { type: 'nav', color: 0xffffff, pos: [0, 0.3, 8.05], dir: [0, 0, 1] },
    { type: 'strobe', color: 0xffffff, pos: [-5.56, 1.26, 2.0] },
    { type: 'strobe', color: 0xffffff, pos: [5.56, 1.26, 2.0] },
    { type: 'beacon', color: 0xff1a0a, pos: [0, 1.56, 7.72] },
  ];
  const timings = { paint: tPaint };
  return {
    timings,
    id: 'c172',
    mb,
    atlas,
    lights,
    gear,
    landingLight: { pos: [-3.0, 1.02, 1.82], dir: [0, -0.1, -1] },
    propDiscs: [{ center: [0, 0, P.z + 0.01], axis: [0, 0, -1], radius: P.radius, blades: 2, bone: 'prop', color: [0.1, 0.1, 0.1], tip: true }],
    anchors: {
      wingtips: [[-5.55, 1.2, 2.6], [5.55, 1.2, 2.6]],
      exhausts: [[0.22, -0.54, 1.05]],
      belly: [[0, -0.55, 2.4], [0, -0.3, 4.8], [0, 0.12, 7.4]],
      tail: [0, 0.1, 7.6],
      nose: [0, -0.4, 0.5],
      engines: [[0, 0, 0.3]],
    },
    cg: C172.cg,
    groundY: C172.groundY,
    eye: C172.eye,
    wingspan: C172.wingspan,
    length: C172.length,
    chase: { distance: 17, height: 3.6 },
    propRevPerSec: (rpm) => rpm * 45, // 2700 rpm at full
    cockpitFov: 72,
    flex: { x0: 0.6, span: 5.6, tip: 0.05, zMin: 1.5, zMax: 3.8 }, // strut-braced: barely flexes
    cockpitPitch: -9,
    animate: (bones, v) => animateC172(bones, v, gear),
  };
}

// Tricycle fixed gear: nose oleo with steering + speed fairing, spring-steel mains with pants.
// Wheels sit exactly on the resolved legs (config positions), bottoms on the ground line.
function buildGear(mb, sw, spec) {
  const out = { wheels: [] };
  for (const leg of spec.legs) {
    const i = leg.index;
    if (leg.kind === 'nose') {
      const r = clampR(leg.radius, C172.tyre.nose.r);
      const cy = leg.y + r;
      const top = [0, -0.44, Math.min(leg.z - 0.1, 0.9)];
      const steer = mb.addBone(`steer${i}`, { parent: 'root', pivot: top, axis: [0, 1, 0] });
      const slide = mb.addBone(`oleo${i}`, { parent: `steer${i}`, pivot: [leg.x, cy, leg.z], axis: [0, 1, 0] });
      const wb = mb.addBone(`wheel${i}`, { parent: `oleo${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      // upper strut (steering collar), lower chrome piston + fork (oleo)
      strut(mb, top, [leg.x, cy + 0.36, leg.z - 0.05], 0.042, { bone: steer, uv: sw.steel, segments: 10 });
      strut(mb, [leg.x, cy + 0.4, leg.z - 0.05], [leg.x, cy + 0.12, leg.z - 0.02], 0.03, { bone: slide, uv: sw.chrome, segments: 10 });
      for (const sx of [-1, 1]) strut(mb, [leg.x + sx * 0.085, cy + 0.13, leg.z - 0.02], [leg.x + sx * 0.085, cy, leg.z], 0.017, { bone: slide, uv: sw.steel, segments: 6 });
      strut(mb, [leg.x - 0.1, cy + 0.13, leg.z - 0.02], [leg.x + 0.1, cy + 0.13, leg.z - 0.02], 0.02, { bone: slide, uv: sw.steel, segments: 6 });
      pipe(mb, [[leg.x, cy + 0.38, leg.z + 0.02], [leg.x, cy + 0.25, leg.z + 0.1], [leg.x, cy + 0.14, leg.z + 0.02]], 0.012, { bone: slide, uv: sw.steel, segments: 5 });
      wheel(mb, [leg.x, cy, leg.z], { radius: r, width: C172.tyre.nose.w, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 26 });
      nosePant(mb, [leg.x, cy, leg.z], slide, sw.white);
      out.wheels.push({ index: i, kind: 'nose', bone: `wheel${i}`, steer: `steer${i}`, oleo: `oleo${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices });
    } else {
      const side = leg.side;
      const r = clampR(leg.radius, C172.tyre.main.r);
      const cy = leg.y + r;
      const root = [side * 0.42, -0.5, leg.z - 0.08];
      const legBone = mb.addBone(`leg${i}`, { parent: 'root', pivot: root, axis: [0, 0, side] });
      const wb = mb.addBone(`wheel${i}`, { parent: `leg${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      const axle = [leg.x - side * 0.11, cy + 0.02, leg.z];
      strut(mb, root, axle, [0.045, 0.018], { bone: legBone, uv: sw.white, side: [0, 0, 1], segments: 8, taper: 0.75 });
      strut(mb, [leg.x - side * 0.12, cy, leg.z], [leg.x - side * 0.02, cy, leg.z], 0.025, { bone: legBone, uv: sw.steel, segments: 8 });
      // step
      const stepX = side * 0.42 + (leg.x - side * 0.42) * 0.38;
      const stepY = -0.5 + (cy - -0.5) * 0.38;
      strut(mb, [stepX, stepY, leg.z - 0.07], [stepX, stepY, leg.z - 0.24], [0.022, 0.012], { bone: legBone, uv: sw.dark, segments: 6 });
      wheel(mb, [leg.x, cy, leg.z], { radius: r, width: C172.tyre.main.w, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 26 });
      mainPant(mb, [leg.x, cy, leg.z], legBone, sw.white);
      out.wheels.push({ index: i, kind: 'main', side, bone: `wheel${i}`, leg: `leg${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices });
    }
  }
  return out;
}

/** Config tyre radius, kept within ±35 % of the design so fairings still fit. */
function clampR(r, design) {
  return Number.isFinite(r) ? Math.min(Math.max(r, design * 0.8), design * 1.35) : design;
}

function pantProfile(h) {
  // teardrop side profile: half-height as a function of fractional length
  return (u) => h * Math.pow(Math.sin(Math.min(1, u) * Math.PI), 0.62) * (u < 0.35 ? 1 : 1 - 0.35 * ((u - 0.35) / 0.65) ** 1.5);
}

function mainPant(mb, c, bone, uv) {
  const len = 0.86;
  const z0 = c[2] - 0.34;
  const hh = pantProfile(0.24);
  const fn = (s, t, out) => {
    const u = s;
    const z = z0 + u * len;
    const h = hh(u) + 0.0005;
    const w = h * 0.6;
    const th = t * Math.PI * 2;
    // open underneath: t spans the section except a slot at the bottom for the tyre
    out.set(c[0] + Math.sin(th) * w, c[1] + 0.03 + Math.cos(th) * h * (Math.cos(th) < 0 ? 0.62 : 1), z);
  };
  emitSurface(mb.buf('body'), fn, powspace(18, 0, 1, 1), linspace(12, 0.56, 1.44), {
    uv,
    bone,
    expect: { s: 0.4, t: 0.25, dir: (p) => new THREE.Vector3(p.x - c[0], p.y - c[1] - 0.03, 0) },
  });
}

function nosePant(mb, c, bone, uv) {
  const len = 0.62;
  const z0 = c[2] - 0.3;
  const hh = pantProfile(0.2);
  const fn = (s, t, out) => {
    const z = z0 + s * len;
    const h = hh(s) + 0.0005;
    const w = h * 0.55;
    const th = t * Math.PI * 2;
    out.set(c[0] + Math.sin(th) * w, c[1] + 0.03 + Math.cos(th) * h * (Math.cos(th) < 0 ? 0.6 : 1), z);
  };
  emitSurface(mb.buf('body'), fn, powspace(14, 0, 1, 1), linspace(12, 0.58, 1.42), {
    uv,
    bone,
    expect: { s: 0.4, t: 0.25, dir: (p) => new THREE.Vector3(p.x - c[0], p.y - c[1] - 0.03, 0) },
  });
}

// ---------------------------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------------------------
const DEG = Math.PI / 180;
function animateC172(b, v, gear) {
  hinge(b.prop, v.propAngle);
  b.prop.scale.setScalar(v.propBlur > 0.5 ? 1e-4 : 1); // blurred → the disc shows instead
  hinge(b.elevator, -v.elevator * (v.elevator > 0 ? 28 : 23) * DEG);
  hinge(b.rudder, v.rudder * 17 * DEG);
  // right aileron: +roll → trailing edge up
  hinge(b.ailR, -v.aileron * (v.aileron > 0 ? 20 : 15) * DEG);
  hinge(b.ailL, v.aileron * (v.aileron > 0 ? 15 : 20) * DEG);
  const fl = v.flapDeg * DEG;
  hinge(b.flapL, fl);
  hinge(b.flapR, fl);
  for (const w of gear.wheels) {
    const comp = v.compression[w.index] ?? 0;
    if (w.kind === 'nose') {
      hinge(b[w.steer], -v.steerDeg * DEG);
      pose(b[w.oleo], b[w.oleo].userData.axis, 0, 0, Math.min(comp, 0.14), 0);
    } else {
      // spring leg: compression bends the leg up
      hinge(b[w.leg], (Math.min(comp, 0.12) / 0.85) * (w.side > 0 ? 1 : 1));
    }
    hinge(b[w.bone], v.wheelAngle[w.index] ?? 0);
  }
}

export { section as c172Section };
