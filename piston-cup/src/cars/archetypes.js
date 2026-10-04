// Body archetypes: side/plan-view profile curves along z that drive a cross-section of 17 control points.
// Car frame: +Z forward, +Y up, +X = LEFT. Sections are defined for the left half (x >= 0) and mirrored.
import { CAR, BODY } from '../data/dims.js';
import { curve, clamp, lerp } from './util.js';

const HALF_WB = CAR.wheelbase / 2;
export const WHEEL = {
  r: CAR.wheelRadius, w: CAR.tireWidth, rim: CAR.rimRadius,
  xF: CAR.trackFront / 2, xR: CAR.trackRear / 2, zF: HALF_WB, zR: -HALF_WB,
};

// Control-point indices of the half section (bottom centre -> roof centre).
export const P = { F0: 0, F1: 1, R0: 2, R1: 3, R2: 4, S0: 5, S1: 6, B: 7, B1: 8, D: 9, G: 10, G1: 11, E0: 12, E: 13, E1: 14, T0: 15, C: 16 };
export const NP = 17;

const K = (arr) => curve(arr);

function make(name, d) {
  const B = BODY[name];
  const zF = HALF_WB + B.frontOverhang, zR = -(HALF_WB + B.rearOverhang);
  const a = { name, dims: B, zF, zR, height: B.height, ...d(zF, zR, B) };
  // wheel arch / flare setup (flare lip must cover the tyre at the dims.js track width)
  const lipF = Math.max(B.width / 2, WHEEL.xF + WHEEL.w / 2 + 0.014);
  const lipR = Math.max(B.width / 2, WHEEL.xR + WHEEL.w / 2 + 0.014);
  a.arch = {
    rz: 0.43, rv: a.archRv || 0.415, yc: WHEEL.r, yLow: 0.175,
    axles: [{ z: WHEEL.zF, lip: lipF }, { z: WHEEL.zR, lip: lipR }],
    flareLen: a.flareLen || 0.32,
  };
  a.xIn = Math.min(WHEEL.xF, WHEEL.xR) - WHEEL.w / 2 - 0.05;
  return a;
}

// ---------------------------------------------------------------------------------------------------------------
export const ARCHETYPES = {
  stock: make('stock', (zF, zR) => ({
    hw: K([[zR, 0.80], [zR + 0.08, 0.90], [zR + 0.22, 0.95], [zR + 0.5, 0.972], [-1.0, 0.98], [1.0, 0.978], [zF - 0.5, 0.962], [zF - 0.28, 0.925], [zF - 0.12, 0.87], [zF, 0.80]]),
    floor: K([[zR, 0.30], [zR + 0.35, 0.19], [-1.75, 0.115], [-1.3, 0.095], [1.2, 0.095], [zF - 0.3, 0.10], [zF, 0.115]]),
    rk: K([[zR, 0.34], [zR + 0.3, 0.24], [-1.7, 0.215], [1.6, 0.215], [zF - 0.2, 0.20], [zF, 0.19]]),
    mid: K([[zR, 0.56], [zR + 0.4, 0.49], [0, 0.47], [zF - 0.3, 0.44], [zF, 0.40]]),
    belt: K([[zR, 0.91], [zR + 0.3, 0.93], [-1.6, 0.935], [0, 0.89], [1.0, 0.865], [zF - 0.45, 0.80], [zF - 0.15, 0.70], [zF, 0.625]]),
    beltIn: K([[zR, 0.03], [0, 0.035], [zF, 0.04]]),
    deckIn: 0.07, deckRise: 0.018,
    deck: K([[zR, 0.965], [zR + 0.12, 0.995], [-1.75, 1.0], [-1.2, 0.975], [0.0, 0.935], [0.65, 0.93], [1.25, 0.885], [zF - 0.45, 0.815], [zF - 0.18, 0.735], [zF, 0.655]]),
    top: K([[-1.74, 1.0], [-1.52, 1.1], [-1.25, 1.205], [-1.0, 1.272], [-0.72, 1.296], [-0.3, 1.30], [-0.05, 1.29], [0.15, 1.235], [0.4, 1.09], [0.6, 0.97], [0.72, 0.928]]),
    topRange: [-1.75, 0.74],
    ghBase: K([[-1.95, 0.6], [-1.65, 0.75], [-1.0, 0.795], [0.0, 0.80], [0.45, 0.77], [0.78, 0.66]]),
    tumble: 0.42, roofCrown: 0.045, setF: 0.15, setR: 0.08,
    zCowl: 0.70, zHeader: -0.04, zRoofBack: -0.92, zBackBase: -1.72,
    capF: { rz: 0.12, rx: 0.10, ry: 0.09 }, capR: { rz: 0.08, rx: 0.07, ry: 0.06 },
    spoiler: { h: 0.16, ang: 0.95, inset: 0.035 },
    mouth: { y: 0.30, hw: 0.46, hh: 0.05, smile: 0.05 },
    lamps: { head: { x: 0.60, y: 0.50, w: 0.34, h: 0.12, slant: 0.04 }, tail: { x: 0.60, y: 0.80, w: 0.40, h: 0.09 } },
  })),

  stockCoupe: make('stockCoupe', (zF, zR) => ({
    hw: K([[zR, 0.80], [zR + 0.08, 0.90], [zR + 0.22, 0.95], [zR + 0.5, 0.972], [-1.0, 0.98], [1.0, 0.978], [zF - 0.5, 0.96], [zF - 0.28, 0.92], [zF - 0.12, 0.86], [zF, 0.78]]),
    floor: K([[zR, 0.29], [zR + 0.35, 0.18], [-1.75, 0.11], [-1.3, 0.095], [1.2, 0.095], [zF - 0.3, 0.10], [zF, 0.11]]),
    rk: K([[zR, 0.33], [zR + 0.3, 0.235], [-1.7, 0.21], [1.6, 0.21], [zF - 0.2, 0.195], [zF, 0.185]]),
    mid: K([[zR, 0.55], [zR + 0.4, 0.48], [0, 0.46], [zF - 0.3, 0.43], [zF, 0.39]]),
    belt: K([[zR, 0.90], [zR + 0.3, 0.92], [-1.6, 0.92], [0, 0.875], [1.0, 0.85], [zF - 0.45, 0.785], [zF - 0.15, 0.685], [zF, 0.61]]),
    beltIn: K([[zR, 0.03], [0, 0.035], [zF, 0.04]]),
    deckIn: 0.07, deckRise: 0.016,
    deck: K([[zR, 0.95], [zR + 0.12, 0.98], [-1.8, 0.985], [-1.2, 0.96], [0.0, 0.92], [0.65, 0.915], [1.25, 0.87], [zF - 0.45, 0.80], [zF - 0.18, 0.72], [zF, 0.64]]),
    top: K([[-2.12, 0.98], [-1.75, 1.055], [-1.35, 1.14], [-0.95, 1.215], [-0.6, 1.258], [-0.3, 1.27], [-0.05, 1.255], [0.18, 1.18], [0.42, 1.04], [0.62, 0.945], [0.74, 0.915]]),
    topRange: [-2.13, 0.76],
    ghBase: K([[-2.2, 0.56], [-1.85, 0.73], [-1.0, 0.795], [0.0, 0.80], [0.45, 0.77], [0.8, 0.65]]),
    tumble: 0.46, roofCrown: 0.045, setF: 0.16, setR: 0.1,
    zCowl: 0.72, zHeader: -0.06, zRoofBack: -0.5, zBackBase: -2.1,
    capF: { rz: 0.13, rx: 0.11, ry: 0.10 }, capR: { rz: 0.08, rx: 0.07, ry: 0.06 },
    spoiler: { h: 0.15, ang: 1.0, inset: 0.035 },
    mouth: { y: 0.29, hw: 0.46, hh: 0.05, smile: 0.055 },
    lamps: { head: { x: 0.60, y: 0.48, w: 0.36, h: 0.11, slant: 0.06 }, tail: { x: 0.60, y: 0.79, w: 0.40, h: 0.085 } },
  })),

  mcqueen: make('mcqueen', (zF, zR) => ({
    hw: K([[zR, 0.70], [zR + 0.08, 0.85], [zR + 0.25, 0.935], [zR + 0.55, 0.975], [-0.9, 0.97], [0.05, 0.952], [0.8, 0.965], [zF - 0.6, 0.958], [zF - 0.32, 0.905], [zF - 0.14, 0.81], [zF, 0.66]]),
    floor: K([[zR, 0.27], [zR + 0.32, 0.17], [-1.65, 0.105], [-1.25, 0.095], [1.2, 0.095], [zF - 0.25, 0.10], [zF, 0.12]]),
    rk: K([[zR, 0.31], [zR + 0.3, 0.22], [-1.7, 0.20], [1.6, 0.20], [zF - 0.2, 0.20], [zF, 0.20]]),
    mid: K([[zR, 0.52], [zR + 0.4, 0.46], [0, 0.44], [zF - 0.3, 0.42], [zF, 0.38]]),
    belt: K([[zR, 0.80], [zR + 0.25, 0.87], [-1.45, 0.905], [-0.95, 0.865], [-0.35, 0.80], [0.35, 0.785], [1.0, 0.83], [1.45, 0.845], [zF - 0.5, 0.775], [zF - 0.2, 0.62], [zF, 0.49]]),
    beltIn: K([[zR, 0.05], [-1.4, 0.06], [0, 0.045], [1.4, 0.06], [zF, 0.06]]),
    deckIn: 0.09, deckRise: 0.02,
    deck: K([[zR, 0.84], [zR + 0.14, 0.895], [-1.7, 0.912], [-1.2, 0.892], [-0.4, 0.85], [0.3, 0.835], [1.0, 0.8], [zF - 0.6, 0.735], [zF - 0.25, 0.635], [zF, 0.51]]),
    top: K([[-1.62, 0.915], [-1.35, 0.995], [-1.05, 1.085], [-0.75, 1.16], [-0.45, 1.205], [-0.2, 1.22], [0.02, 1.205], [0.25, 1.15], [0.5, 1.055], [0.75, 0.955], [0.92, 0.885], [1.0, 0.86]]),
    topRange: [-1.64, 1.02],
    ghBase: K([[-1.7, 0.52], [-1.35, 0.68], [-0.7, 0.745], [0.2, 0.745], [0.7, 0.71], [1.04, 0.6]]),
    tumble: 0.58, roofCrown: 0.06, setF: 0.17, setR: -0.02,
    zCowl: 0.98, zHeader: 0.14, zRoofBack: -0.42, zBackBase: -1.6,
    capF: { rz: 0.24, rx: 0.3, ry: 0.15 }, capR: { rz: 0.14, rx: 0.2, ry: 0.11 },
    spoiler: { h: 0.11, ang: 1.05, inset: 0.05 },
    archRv: 0.405, flareLen: 0.42,
    mouth: { y: 0.275, hw: 0.45, hh: 0.05, smile: 0.065 },
    lamps: { head: { x: 0.5, y: 0.41, w: 0.28, h: 0.085, slant: 0.06 }, tail: { x: 0.56, y: 0.70, w: 0.30, h: 0.09 } },
  })),

  superbird: make('superbird', (zF, zR) => ({
    hw: K([[zR, 0.80], [zR + 0.08, 0.915], [zR + 0.3, 0.972], [-1.0, 0.98], [1.2, 0.976], [1.72, 0.95], [2.05, 0.84], [2.35, 0.68], [2.6, 0.55], [zF, 0.46]]),
    floor: K([[zR, 0.30], [zR + 0.3, 0.2], [-1.6, 0.115], [-1.2, 0.10], [1.25, 0.10], [1.9, 0.13], [2.45, 0.2], [zF, 0.25]]),
    rk: K([[zR, 0.34], [zR + 0.3, 0.24], [-1.6, 0.22], [1.7, 0.22], [2.1, 0.24], [2.55, 0.27], [zF, 0.285]]),
    mid: K([[zR, 0.56], [zR + 0.4, 0.49], [0, 0.48], [1.8, 0.47], [2.25, 0.40], [2.6, 0.33], [zF, 0.31]]),
    belt: K([[zR, 0.875], [zR + 0.3, 0.90], [-1.0, 0.885], [0.5, 0.86], [1.55, 0.85], [1.95, 0.76], [2.35, 0.575], [2.65, 0.44], [zF, 0.36]]),
    beltIn: K([[zR, 0.03], [0, 0.035], [1.8, 0.04], [zF, 0.05]]),
    deckIn: 0.06, deckRise: 0.014,
    deck: K([[zR, 0.925], [zR + 0.12, 0.96], [-1.7, 0.965], [-1.2, 0.955], [0.0, 0.93], [0.55, 0.928], [1.2, 0.905], [1.75, 0.86], [2.15, 0.725], [2.5, 0.56], [2.72, 0.455], [zF, 0.395]]),
    top: K([[-1.74, 0.965], [-1.5, 1.05], [-1.15, 1.19], [-0.88, 1.315], [-0.6, 1.355], [-0.3, 1.36], [-0.1, 1.345], [0.1, 1.28], [0.3, 1.135], [0.48, 0.995], [0.6, 0.935]]),
    topRange: [-1.76, 0.62],
    ghBase: K([[-1.85, 0.60], [-1.55, 0.74], [-0.8, 0.795], [0.0, 0.80], [0.4, 0.765], [0.65, 0.66]]),
    tumble: 0.36, roofCrown: 0.04, setF: 0.14, setR: 0.18,
    zCowl: 0.6, zHeader: -0.12, zRoofBack: -0.78, zBackBase: -1.74,
    capF: { rz: 0.07, rx: 0.1, ry: 0.045 }, capR: { rz: 0.07, rx: 0.07, ry: 0.06 },
    wing: { z: -2.12, chord: 0.36, span: 1.62, top: BODY.superbird.wingHeight || 1.62 },
    mouth: { y: 0.285, hw: 0.3, hh: 0.026, smile: 0.035 },
    lamps: { head: { x: 0.0, y: 0.0, w: 0, h: 0 }, tail: { x: 0.56, y: 0.78, w: 0.46, h: 0.085 } },
  })),

  hicks: make('hicks', (zF, zR) => ({
    hw: K([[zR, 0.88], [zR + 0.05, 0.945], [zR + 0.16, 0.968], [zR + 0.45, 0.975], [1.2, 0.975], [zF - 0.25, 0.968], [zF - 0.09, 0.945], [zF, 0.90]]),
    floor: K([[zR, 0.28], [zR + 0.25, 0.175], [-1.6, 0.11], [-1.2, 0.095], [1.2, 0.095], [zF - 0.2, 0.10], [zF, 0.11]]),
    rk: K([[zR, 0.32], [zR + 0.3, 0.23], [-1.6, 0.22], [1.6, 0.22], [zF, 0.22]]),
    mid: K([[zR, 0.56], [zR + 0.3, 0.51], [0, 0.50], [zF, 0.48]]),
    belt: K([[zR, 0.905], [zR + 0.3, 0.91], [-1.0, 0.895], [1.0, 0.865], [zF - 0.2, 0.835], [zF, 0.805]]),
    beltIn: K([[zR, 0.022], [zF, 0.022]]),
    deckIn: 0.05, deckRise: 0.012,
    deck: K([[zR, 0.955], [zR + 0.06, 0.982], [-1.55, 0.99], [-1.2, 0.97], [0.0, 0.935], [0.62, 0.925], [1.4, 0.89], [zF - 0.2, 0.868], [zF - 0.05, 0.85], [zF, 0.82]]),
    top: K([[-1.6, 0.99], [-1.42, 1.09], [-1.22, 1.19], [-1.02, 1.262], [-0.82, 1.29], [-0.4, 1.30], [-0.12, 1.292], [0.08, 1.235], [0.32, 1.085], [0.52, 0.965], [0.64, 0.928]]),
    topRange: [-1.62, 0.66],
    ghBase: K([[-1.66, 0.66], [-1.45, 0.775], [-0.8, 0.80], [0.2, 0.80], [0.5, 0.775], [0.68, 0.70]]),
    tumble: 0.30, roofCrown: 0.03, setF: 0.12, setR: 0.04,
    zCowl: 0.64, zHeader: -0.12, zRoofBack: -0.95, zBackBase: -1.6,
    capF: { rz: 0.05, rx: 0.05, ry: 0.04 }, capR: { rz: 0.05, rx: 0.05, ry: 0.04 },
    spoiler: { h: 0.14, ang: 0.9, inset: 0.03 },
    hoodBulge: { z0: 0.75, z1: 2.15, hw: 0.36, h: 0.035 },
    mouth: { y: 0.22, hw: 0.34, hh: 0.035, smile: 0.02 },
    lamps: { head: { x: 0.62, y: 0.62, w: 0.42, h: 0.14, slant: 0.0 }, tail: { x: 0.62, y: 0.82, w: 0.48, h: 0.10 } },
  })),
};

export function getArchetype(name) { return ARCHETYPES[name] || ARCHETYPES.stock; }

// ---------------------------------------------------------------------------------------------------------------
// Cross-section of archetype `a` at z.  Writes NP points [x,y] (left half) into `pts` and returns an info object.
export function section(a, z, pts, opts = {}) {
  const arch = a.arch;
  // flare bump around each axle
  let flare = 0, archW = 0, archY = 0, lip = 0, near = null;
  for (const ax of arch.axles) {
    const dz = Math.abs(z - ax.z);
    const f = dz <= arch.rz ? 1 : Math.max(0, 1 - (dz - arch.rz) / arch.flareLen);
    const fs = f * f * (3 - 2 * f);
    if (fs > flare) { flare = fs; near = ax; }
  }
  const hwBase = a.hw(z);
  const lipX = near ? near.lip : hwBase;
  const hw = Math.max(hwBase, lerp(hwBase, lipX, flare));

  // arch opening (forced by station kind: opts.arch = {axle, y} or computed)
  if (opts.archY !== undefined) { archW = 1; archY = opts.archY; lip = opts.lip; }

  let yF = a.floor(z);
  let deckC = a.deck(z);
  if (a.hoodBulge) {
    const hb = a.hoodBulge;
    if (z > hb.z0 && z < hb.z1) deckC += 0; // bulge applied in deckY(x)
  }
  let yBelt = Math.min(a.belt(z), deckC + 0.02);
  const beltIn = a.beltIn(z) + flare * 0.012;
  const xBelt = hw - beltIn;
  const xDE = xBelt - a.deckIn;
  const yDE = yBelt + a.deckRise;
  const crown = deckC - yDE; // may be negative (fender peaks above hood, McQueen)
  const deckY = (x) => {
    let y = deckC - crown * (x / xDE) * (x / xDE);
    if (a.hoodBulge) {
      const hb = a.hoodBulge;
      const tz = clamp(Math.min((z - hb.z0) / 0.25, (hb.z1 - z) / 0.12), 0, 1);
      const tx = clamp((hb.hw - x) / 0.06, 0, 1);
      y += hb.h * tz * tx * tx * (3 - 2 * tx);
    }
    return y;
  };
  const yMid = Math.min(a.mid(z), yBelt - 0.12);
  const yRk = Math.min(a.rk(z), yMid - 0.1);
  yF = Math.min(yF, yRk - 0.04);

  // greenhouse
  const [t0, t1] = a.topRange;
  const ghAt = (zz) => (zz > t0 && zz < t1 ? Math.max(0, a.top(zz) - a.deck(zz)) : 0);
  const gh = ghAt(z);
  const zMid = (a.zHeader + a.zRoofBack) / 2;
  const sb = z > zMid ? a.setF : a.setR;
  const ghE = ghAt(z + sb);
  const kc = clamp(ghE / 0.22, 0, 1);
  const eH = Math.max(0, ghE - a.roofCrown * kc);
  const xGB = Math.min(a.ghBase(z), xDE - 0.04);
  const xRE = Math.max(0.2, xGB - eH * a.tumble);
  const yGB = deckY(xGB);
  const yRE = deckY(xRE) + eH;
  const yRC = deckC + gh;
  const topY = (x) => yRE + (yRC - yRE) * (1 - (x / xRE) * (x / xRE));
  const rr = 0.025 + 0.05 * kc;

  const S = (i, x, y) => { pts[i][0] = x; pts[i][1] = y; };
  S(P.F0, 0, yF);
  const xIn = Math.min(a.xIn, hw - 0.16);
  S(P.F1, xIn, yF);
  S(P.R0, Math.max(xIn + 0.03, hw - 0.1), yF);
  S(P.R1, hw - 0.035, yF + 0.03);
  S(P.R2, hw - 0.012, yRk);
  S(P.S0, hw, yMid);
  if (archW > 0) {
    S(P.R0, a.xIn + 0.02, archY + 0.03);
    S(P.R1, lip - 0.085, archY + 0.032);
    S(P.R2, lip - 0.022, archY - 0.008);
    S(P.S0, lip, archY + 0.004);
  }
  S(P.B, xBelt, yBelt);
  S(P.D, xDE, yDE);
  const sx = pts[P.S0][0], sy = pts[P.S0][1];
  S(P.S1, lerp(xBelt, sx, 0.18), lerp(yBelt, sy, 0.18));
  S(P.B1, lerp(xBelt, xDE, 0.3), lerp(yBelt, yDE, 0.3));
  S(P.G, xGB, yGB);
  S(P.E, xRE, yRE);
  S(P.G1, lerp(xGB, xRE, 0.14), lerp(yGB, yRE, 0.14));
  S(P.E0, lerp(xRE, xGB, 0.12), lerp(yRE, yGB, 0.12));
  const x1 = xRE - rr;
  S(P.E1, x1, topY(x1));
  S(P.T0, xRE * 0.5, topY(xRE * 0.5));
  S(P.C, 0, yRC);
  // keep the deck centre consistent with the hood bulge
  if (a.hoodBulge && gh < 1e-4) { pts[P.T0][1] = Math.max(pts[P.T0][1], deckY(xRE * 0.5)); pts[P.C][1] = deckY(0); pts[P.E1][1] = Math.max(pts[P.E1][1], deckY(x1)); }
  return { hw, yF, yBelt, deckC, gh, eH, xGB, xRE, yRE, yRC, flare, archW };
}

// Arch opening height for |dz| inside the opening (circle above the wheel centre).
export function archHeight(a, dz) {
  const ar = a.arch;
  const t = clamp(Math.abs(dz) / ar.rz, 0, 1);
  return ar.yc + ar.rv * Math.sqrt(Math.max(0, 1 - t * t));
}
