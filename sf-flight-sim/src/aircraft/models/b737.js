// Boeing 737-800 proportions (length 39.5 m, span 35.8 m with blended winglets, CFM56-7 style
// nacelles, conventional tail) in the fictional "SF Bay Air" livery: white over Bay blue with an
// International-Orange cheatline and a Golden Gate tower + cable motif on the tail.
//
// MODEL coordinates: z = station aft of the nose tip, y = up from the fuselage centreline, x = right.
import * as THREE from 'three';
import { ModelBuilder, emitSurface, emitCap, loftFn, revolveFn, profilePath, curve, linspace, powspace, mergeSamples, hinge, pose, patchFn } from '../build/geom.js';
import { Atlas, uvSide, uvTop } from '../build/atlas.js';
import { liftingSurface, skinPanel, wheel, strut, pipe, blade } from '../build/parts.js';

const WHITE = '#f3f4f2';
const BLUE = '#12386b';
const BLUE_D = '#0b2447';
const ORANGE = '#c3402d';
const GOLD = '#e8a93a';
const GREY = '#b9bec4';
const GLASS = '#1a2129';
const PAINT = [1, 0.3, 0];
const GLASS_ORM = [1, 0.06, 0.4];
const DEG = Math.PI / 180;

export const B737 = {
  id: 'b737',
  cg: { z: 17.4, y: -0.3 },
  groundY: -3.46,
  eye: [-0.52, 0.84, 3.0],
  eyeTolerance: 0.8,
  wingspan: 35.8,
  length: 39.5,
  mainGear: { x: 2.86, z: 18.3 },
  noseGear: { x: 0, z: 2.75 },
  flapDetents: [0, 1, 2, 5, 10, 15, 25, 30, 40],
  retractableGear: true,
  maxSteerDeg: 70,
};

// ---------------------------------------------------------------------------------------------
// Fuselage
// ---------------------------------------------------------------------------------------------
const TIP_Y = -0.4;
const noseW = (z) => 0.9 * Math.sqrt(Math.max(z, 0) / 0.8);
const YT = curve([
  [0.8, 0.3], [1.4, 0.47], [1.93, 0.57], [2.3, 0.8], [2.75, 1.1], [3.3, 1.4], [4.2, 1.68], [5.3, 1.86], [6.5, 1.94], [7.5, 1.95],
  [30.0, 1.95], [32, 1.9], [34, 1.72], [36, 1.45], [38, 1.1], [39.0, 0.88], [39.3, 0.8],
]);
const YB = curve([
  [0.8, -1.2], [1.5, -1.5], [2.5, -1.76], [3.5, -1.91], [5.0, -2.02], [6.5, -2.06], [26.5, -2.06], [28, -1.96],
  [30, -1.64], [32, -1.2], [34, -0.74], [36, -0.26], [38, 0.18], [39.0, 0.44], [39.3, 0.52],
]);
const W = curve([
  [0.8, 0.9], [1.5, 1.2], [2.5, 1.49], [3.5, 1.67], [5.0, 1.83], [6.5, 1.88], [27, 1.88], [29, 1.85], [31, 1.72],
  [33, 1.49], [35, 1.16], [37, 0.8], [38.5, 0.48], [39.3, 0.3],
]);
const YC = curve([[0.8, -0.34], [2.0, -0.3], [3.5, -0.16], [6.5, 0], [27, 0], [32, 0.3], [36, 0.55], [39.3, 0.66]]);
const Z_END = 39.36;

function section(z, S) {
  const zc = Math.max(z, 0.8);
  S.w = W(zc);
  S.yt = YT(zc);
  S.yb = YB(zc);
  S.yc = YC(zc);
  S.nt = 2.0;
  S.nb = 2.15;
  S.taper = 0;
  S.btaper = 0;
  S.x = 0;
  // wing-to-body fairing: boxier, slightly deeper belly around the wing root
  const f = Math.max(0, 1 - Math.abs(z - 17.2) / 5.2);
  const ff = f * f * (3 - 2 * f);
  S.nb += 0.9 * ff;
  S.yb -= 0.13 * ff;
  if (z < 0.8) {
    // rounded radome tip
    const k = Math.sqrt(Math.max(z, 0) / 0.8);
    S.w = noseW(z);
    S.yc = TIP_Y + (S.yc - TIP_Y) * k;
    S.yt = S.yc + (YT(0.8) - YC(0.8)) * k;
    S.yb = S.yc + (-1.2 - YC(0.8)) * k;
    S.nt = S.nb = 2;
  }
  if (z > 39.3) {
    const k = Math.sqrt(Math.max(0, 1 - (z - 39.3) / (Z_END - 39.3)));
    S.w *= k;
    S.yt = S.yc + (S.yt - S.yc) * k;
    S.yb = S.yc + (S.yb - S.yc) * k;
  }
  return S;
}
const tmpS = {};
const topAt = (z) => section(z, tmpS).yt;
const botAt = (z) => section(z, tmpS).yb;

// ---- cockpit windows: defined in (station z, angle θ from the top toward +x) so the forward-
// facing windshield maps without distortion; side windows are given as side-view outlines.
const CK = { z0: 1.6, z1: 4.4, t1: 0.28 }; // cylindrical-mapped cockpit band (|θ| < 0.28·360°)

/** Angle θ (radians, from the top) where the section at z reaches height y (upper half). */
export function b737ThetaAt(z, y) {
  const S = section(z, {});
  const k = Math.min(Math.max((y - S.yc) / (S.yt - S.yc), 0), 1);
  return Math.acos(Math.pow(k, S.nt / 2));
}

const SIDE = (pts) => pts.map(([z, y]) => [z, b737ThetaAt(z, y) / (Math.PI * 2)]);
const POST = 2.5 / 360; // centre post half width
/** Cockpit windows as polygons in (z, t = θ/2π) for the RIGHT side (left: t → 1 - t). */
export const B737_WINDOWS = [
  // front pane: centre post → first side post
  [[1.93, POST], [2.78, POST], [2.8, b737ThetaAt(2.8, 1.03) / (Math.PI * 2)], [2.42, b737ThetaAt(2.42, 0.57) / (Math.PI * 2)]],
  SIDE([[2.87, 0.6], [3.3, 0.62], [3.3, 1.28], [2.87, 1.06]]),
  SIDE([[3.37, 0.62], [3.72, 0.63], [3.72, 1.4], [3.37, 1.32]]),
  SIDE([[3.79, 0.65], [4.13, 0.67], [4.11, 1.33], [3.79, 1.42]]),
];

// wing planform (right wing, model coords)
const WING = {
  rootY: -1.5,
  dihedral: 6 * DEG,
  le: (x) => 13.0 + x * Math.tan(27 * DEG),
  te: (x) => (x <= 5.3 ? 20.3 - x * 0.019 : 20.2 + ((x - 5.3) * 2.8) / 11.85),
  tip: 17.15,
};
const wingY = (x) => WING.rootY + x * Math.tan(WING.dihedral);

// ---------------------------------------------------------------------------------------------
// Livery
// ---------------------------------------------------------------------------------------------
function cabinWindows() {
  const list = [];
  for (let z = 6.05; z < 33.2; z += 0.508) {
    if (z > 15.0 && z < 15.35) continue; // between the two overwing exits
    list.push(z);
  }
  return list;
}

function paintLivery(atlas, R) {
  const { fusL, fusR, belly, wingTop, wingBot, finL, finR, stabTop, stabBot, nacelle, wlL, wlR } = R;
  const sepY = (z) => -0.75 - 0.0 * z; // blue below this line (sweeps up at the tail)
  const blueLine = (z) => (z < 26 ? -0.78 : -0.78 + (z - 26) * 0.14);
  for (const [reg, left] of [
    [fusL, true],
    [fusR, false],
  ]) {
    reg.fill(WHITE, PAINT[1], 0);
    // belly blue with an orange cheatline and a thin gold pinstripe
    const pts = [];
    for (let z = 0; z <= 39.5; z += 0.25) pts.push([z, blueLine(z)]);
    pts.push([39.5, -3], [0, -3]);
    reg.poly(pts, BLUE, PAINT);
    const band = (o0, o1, color) => {
      const p = [];
      for (let z = 1.2; z <= 39.5; z += 0.25) p.push([z, blueLine(z) + o1]);
      for (let z = 39.5; z >= 1.2; z -= 0.25) p.push([z, blueLine(z) + o0]);
      reg.poly(p, color, PAINT);
    };
    band(0.02, 0.2, ORANGE);
    band(0.24, 0.27, GOLD);
    // cabin windows
    for (const z of cabinWindows()) reg.roundRect(z, 0.36, 0.25, 0.34, 0.08, '#20272f', GLASS_ORM);
    // doors (L1/R1 forward, L2/R2 aft, overwing exits) + cargo doors
    const door = (z0, z1, y0, y1) => {
      reg.line([[z0, y0], [z1, y0], [z1, y1], [z0, y1], [z0, y0]], 0.025, 'rgba(90,90,95,0.7)', [0.5, 0.5, 0]);
    };
    door(4.2, 5.05, -0.55, 1.35);
    door(33.3, 34.1, -0.55, 1.35);
    door(15.35 - 0.52, 15.35 - 0.02, -0.05, 0.9);
    door(15.35 + 0.02, 15.35 + 0.52, -0.05, 0.9);
    if (!left) {
      door(7.9, 9.1, -1.95, -1.05);
      door(26.3, 27.5, -1.9, -1.0);
    }
    // panel lines (frames every ~0.5 m are too fine; major joints only) + rivet rows
    for (const z of [6.4, 9.8, 13.2, 20.5, 24.1, 27.6, 31.0, 35.2]) reg.line([[z, -2.2], [z, 2.0]], 0.012, 'rgba(90,95,100,0.22)', [0.75, 0.4, 0]);
    reg.line([[5, 1.12], [33, 1.12]], 0.01, 'rgba(90,95,100,0.18)', null, [0.02, 0.1]);
    reg.line([[5, -0.25], [33, -0.25]], 0.01, 'rgba(90,95,100,0.18)', null, [0.02, 0.1]);
    // titles (fictional airline) — forward upper fuselage
    reg.text('SF BAY AIR', 11.4, 1.08, 0.72, { color: BLUE, italic: true, stretch: 1.05, orm: PAINT });
    reg.text('N737SF', 30.6, -0.5, 0.3, { color: WHITE, orm: PAINT });
    // small Golden Gate tower mark behind the forward door
    towerMark(reg, 6.9, 1.02, 0.34);
    // APU exhaust soot + belly grime
    reg.paint((g) => {
      const x0 = reg.px(36.5);
      const grad = g.createLinearGradient(x0, 0, reg.px(39.4), 0);
      grad.addColorStop(0, 'rgba(30,25,20,0)');
      grad.addColorStop(1, 'rgba(30,25,20,0.55)');
      g.fillStyle = grad;
      reg.path(g, [[36.5, 0.2], [39.5, 0.2], [39.5, 1.5], [36.5, 1.5]]);
      g.fill();
    });
    // static ports / probes marks
    reg.rect(1.6, 0.05, 1.75, 0.12, '#888', [1, 0.3, 1]);
  }
  belly.fill(BLUE, PAINT[1], 0);
  // wheel wells + nose gear bay
  belly.rect(17.55, -1.75, 19.1, 1.75, '#1a1d22', [0.3, 0.8, 0]);
  belly.rect(1.6, -0.32, 3.35, 0.32, '#1a1d22', [0.3, 0.8, 0]);
  belly.text('SF BAY AIR', 24, 0, 0.9, { color: WHITE, orm: PAINT });
  // anti-collision beacon base
  belly.rect(20.8, -0.12, 21.1, 0.12, '#6e1010', [1, 0.3, 0]);

  // wings: grey, bare-metal leading edge, walkway, spoiler outlines
  for (const [reg, top] of [
    [wingTop, true],
    [wingBot, false],
  ]) {
    reg.fill(GREY, 0.42, 0.25);
    const le = [];
    for (let x = 0; x <= 17.6; x += 0.25) le.push([x, -WING.le(Math.min(x, 17.15))]);
    const le2 = [];
    for (let x = 17.6; x >= 0; x -= 0.25) le2.push([x, -WING.le(Math.min(x, 17.15)) - 0.38]);
    reg.poly([...le, ...le2], '#cfd3d6', [1, 0.22, 0.85]);
    // chordwise ribs + spars as faint lines
    for (let x = 2.2; x < 17; x += 0.62) reg.line([[x, -WING.le(x) - 0.4], [x, -WING.te(x) + 0.1]], 0.012, 'rgba(70,75,80,0.18)', null);
    if (top) {
      // walkway (black outline) over the inboard wing
      reg.line([[2.0, -15.4], [5.6, -16.9], [5.6, -18.4], [2.0, -18.9], [2.0, -15.4]], 0.04, '#222', [0.8, 0.5, 0]);
      reg.text('NO STEP', 8.0, -18.2, 0.12, { color: '#333' });
      // fuel filler / vent
      reg.rect(9.5, -19.5, 9.7, -19.3, '#555', [0.8, 0.4, 0.6]);
    }
  }
  // tail fin: Golden Gate motif — sunset sky, tower and cable in International Orange
  for (const reg of [finL, finR]) {
    reg.paint((g, o) => {
      const grad = g.createLinearGradient(0, reg.py(9.2), 0, reg.py(1.6));
      grad.addColorStop(0, BLUE_D);
      grad.addColorStop(0.55, BLUE);
      grad.addColorStop(0.9, '#e0703a');
      grad.addColorStop(1, '#f0a24a');
      g.fillStyle = grad;
      g.fillRect(reg.x, reg.y, reg.w, reg.h);
      o.fillStyle = 'rgb(255,80,0)';
      o.fillRect(reg.x, reg.y, reg.w, reg.h);
    });
    // sun disc
    reg.paint((g) => {
      g.beginPath();
      g.ellipse(reg.px(34.4), reg.py(3.4), reg.pxLen(1.1), reg.pyLen(1.1), 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,205,110,0.9)';
      g.fill();
    });
    // main cable from the fin's leading edge over the tower top and down aft
    const cable = [];
    for (let z = 29.0; z <= 38.6; z += 0.1) {
      const u = (z - 35.2) / 3.4;
      const y = z < 35.2 ? 8.4 - 5.9 * Math.pow((35.2 - z) / 6.2, 1.6) * 0 - 2.3 * (1 - Math.pow(1 - (35.2 - z) / 6.2, 2)) : 8.4 - 3.8 * Math.min(1, u * u);
      cable.push([z, y]);
    }
    reg.line(cable, 0.16, ORANGE, [1, 0.3, 0]);
    // suspenders
    for (let z = 30.0; z < 38.4; z += 0.55) {
      if (Math.abs(z - 35.2) < 0.45) continue;
      const c = cable.reduce((b, p) => (Math.abs(p[0] - z) < Math.abs(b[0] - z) ? p : b));
      reg.line([[z, c[1]], [z, 2.0]], 0.035, 'rgba(195,64,45,0.85)', null);
    }
    towerMark(reg, 35.2, 5.3, 6.4);
    // rudder hinge line
    reg.line([[35.35, 1.6], [37.3, 9.2]], 0.02, 'rgba(0,0,0,0.25)', null);
  }
  for (const reg of [stabTop, stabBot]) {
    reg.fill(GREY, 0.42, 0.25);
    reg.line([[0.6, -35.9], [7.1, -37.8]], 0.02, 'rgba(0,0,0,0.2)', null);
  }
  // nacelles: International Orange with a polished inlet lip and a white band (s along the profile)
  nacelle.fill(ORANGE, 0.33, 0.05);
  nacelle.rect(0, 0, 0.19, 1, '#d7dade', [1, 0.18, 1]);
  nacelle.rect(0.19, 0, 0.21, 1, WHITE, PAINT);
  nacelle.rect(0.62, 0, 0.8, 1, '#8e9398', [1, 0.35, 0.8]);
  nacelle.rect(0.8, 0, 1.0, 1, '#4a4c50', [1, 0.5, 0.8]);
  // tower marks on both sides of the cowl (t = .25 / .75 are the sides)
  for (const tt of [0.25, 0.75]) towerMarkParam(nacelle, 0.42, tt, 0.16);
  // winglets: blue with an orange tower mark
  for (const reg of [wlL, wlR]) {
    reg.fill(BLUE, PAINT[1], 0);
    towerMark(reg, 0.95, 1.25, 1.2);
  }
}

/** Tower mark on a parametric (s, t) region, drawn upright around the cowl side. */
function towerMarkParam(reg, s, t, size) {
  reg.paint((g) => {
    g.save();
    g.translate(reg.px(s), reg.py(t));
    const h = reg.pyLen(size);
    const w = h * 0.22;
    g.fillStyle = '#f3f4f2';
    // tower: rotate so the legs run around the cowl (t) — drawn along +x in canvas = along s
    for (const k of [-1, 1]) g.fillRect(-h / 2, k * w * 0.45 - h * 0.025, h, h * 0.05);
    for (const f of [0.05, 0.35, 0.62, 0.86]) g.fillRect(-h / 2 + f * h, -w * 0.5, h * 0.035, w);
    g.restore();
  });
}

/**
 * Cockpit band (cylindrical z × θ mapping): copy the livery from the side regions pixel by pixel
 * (so the seams match exactly), then paint the windows in (z, θ).
 */
function paintCockpitBand(atlas, R) {
  const { g, o } = atlas;
  if (!g) return;
  const S = {};
  for (const [reg, src, left] of [
    [R.ckR, R.fusR, false],
    [R.ckL, R.fusL, true],
  ]) {
    const W = reg.w;
    const H = reg.h;
    const dstC = g.getImageData(reg.x, reg.y, W, H);
    const dstO = o.getImageData(reg.x, reg.y, W, H);
    const srcC = g.getImageData(src.x, src.y, src.w, src.h);
    const srcO = o.getImageData(src.x, src.y, src.w, src.h);
    for (let i = 0; i < W; i++) {
      // one section per column (z is constant down a column)
      const z = reg.a0 + ((i + 0.5) / W) * (reg.a1 - reg.a0);
      section(z, S);
      const sx = Math.min(src.w - 1, Math.max(0, Math.floor(src.px(z) - src.x)));
      const e = 2 / S.nt;
      for (let j = 0; j < H; j++) {
        const t = reg.b1 + ((j + 0.5) / H) * (reg.b0 - reg.b1);
        const c = Math.abs(Math.cos(t * Math.PI * 2));
        const y = S.yc + (S.yt - S.yc) * Math.pow(c, e);
        const sy = Math.min(src.h - 1, Math.max(0, Math.floor(src.py(y) - src.y)));
        const si = (sy * src.w + sx) * 4;
        const di = (j * W + i) * 4;
        for (let k = 0; k < 4; k++) {
          dstC.data[di + k] = srcC.data[si + k];
          dstO.data[di + k] = srcO.data[si + k];
        }
      }
    }
    g.putImageData(dstC, reg.x, reg.y);
    o.putImageData(dstO, reg.x, reg.y);
    // windows + frames
    for (const w of B737_WINDOWS) {
      const pts = left ? w.map(([z, t]) => [z, 1 - t]) : w;
      reg.poly(pts, GLASS, GLASS_ORM);
      // frame width in t units (the band's vertical axis is θ/2π): ~4 cm on a ~1.4 m radius
      reg.line([...pts, pts[0]], 0.0045, '#d9dde0', PAINT);
    }
  }
}

/** Stylised Art-Deco suspension tower (two legs + portal struts) centred at (z, y), height h. */
function towerMark(reg, z, y, h) {
  const w = h * 0.2;
  const leg = h * 0.045;
  const top = y + h / 2;
  const bot = y - h / 2;
  for (const s of [-1, 1]) {
    reg.poly(
      [
        [z + s * (w / 2) - leg, bot],
        [z + s * (w / 2) + leg, bot],
        [z + s * (w / 2.4) + leg * 0.8, top],
        [z + s * (w / 2.4) - leg * 0.8, top],
      ],
      ORANGE,
      [1, 0.3, 0],
    );
  }
  for (const f of [0.02, 0.3, 0.55, 0.78]) {
    const yy = top - f * h;
    const ww = w / 2.4 + (w / 2 - w / 2.4) * f;
    reg.rect(z - ww, yy - h * 0.025, z + ww, yy + h * 0.02, ORANGE, [1, 0.3, 0]);
  }
}

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------
export function buildB737(spec) {
  const mb = new ModelBuilder();
  const atlas = new Atlas(2048);
  const R = {
    fusL: atlas.region('fusL', 0, 0, 2048, 260, 0, 39.45, -2.3, 2.05),
    fusR: atlas.region('fusR', 0, 260, 2048, 260, 39.45, 0, -2.3, 2.05),
    belly: atlas.region('belly', 0, 520, 2048, 110, 0, 39.45, -2.05, 2.05),
    wingTop: atlas.region('wingTop', 0, 630, 1100, 470, 0, 17.7, -24.2, -12.8),
    wingBot: atlas.region('wingBot', 0, 1100, 1100, 470, 0, 17.7, -24.2, -12.8),
    finL: atlas.region('finL', 1100, 630, 470, 470, 26, 39.6, 1.5, 9.4),
    finR: atlas.region('finR', 1570, 630, 470, 470, 39.6, 26, 1.5, 9.4),
    stabTop: atlas.region('stabTop', 1100, 1100, 470, 300, 0, 7.4, -38.8, -32.8),
    stabBot: atlas.region('stabBot', 1570, 1100, 470, 300, 0, 7.4, -38.8, -32.8),
    nacelle: atlas.region('nacelle', 0, 1570, 700, 300, 0, 1, 0, 1),
    wlL: atlas.region('wlL', 700, 1570, 300, 300, 0, 2.2, 0, 2.6),
    wlR: atlas.region('wlR', 1000, 1570, 300, 300, 2.2, 0, 0, 2.6),
    fan: atlas.region('fan', 1300, 1570, 200, 100, 0, 1, 0, 1),
    spin: atlas.region('spin', 1300, 1670, 200, 100, 0, 1, 0, 1),
    ckR: atlas.region('ckR', 1500, 1400, 548, 300, CK.z0, CK.z1, CK.t1, 0),
    ckL: atlas.region('ckL', 1500, 1700, 548, 300, CK.z0, CK.z1, 1 - CK.t1, 1),
  };
  const sw = {
    white: atlas.swatch('white', WHITE, 0.3, 0),
    blue: atlas.swatch('blue', BLUE, 0.3, 0),
    grey: atlas.swatch('grey', GREY, 0.42, 0.25),
    tyre: atlas.swatch('tyre', '#1b1b1c', 0.92, 0),
    hub: atlas.swatch('hub', '#a9adb2', 0.35, 0.8),
    steel: atlas.swatch('steel', '#8b9096', 0.28, 1),
    chrome: atlas.swatch('chrome', '#dfe2e5', 0.1, 1),
    gearWhite: atlas.swatch('gearWhite', '#d9dbdc', 0.45, 0.1),
    dark: atlas.swatch('dark', '#232428', 0.7, 0.2),
    black: atlas.swatch('black', '#08090a', 0.9, 0),
    well: atlas.swatch('well', '#2a2d31', 0.8, 0.1),
    duct: atlas.swatch('duct', '#3a3d41', 0.6, 0.5),
    exhaust: atlas.swatch('exhaust', '#4a4540', 0.55, 0.85),
    red: atlas.swatch('red', '#b8231b', 0.25, 0),
    green: atlas.swatch('green', '#1d8f39', 0.25, 0),
    lens: atlas.swatch('lens', '#e8eef2', 0.05, 0.8),
    antenna: atlas.swatch('antenna', '#e8e8e8', 0.4, 0),
    orange: atlas.swatch('orange', ORANGE, 0.33, 0.05),
  };
  // fan & spinner textures
  R.fan.fill('#2f3236', 0.35, 0.9);
  R.spin.fill('#1c1e21', 0.3, 0.6);
  R.spin.paint((g) => {
    // white spiral "comma" on the spinner (s along the cone, t around)
    g.strokeStyle = '#f0f0f0';
    g.lineWidth = R.spin.pyLen(0.08);
    g.beginPath();
    for (let s = 0.15; s <= 0.95; s += 0.02) {
      const t = 0.1 + s * 0.35;
      const x = R.spin.px(s);
      const y = R.spin.py(t);
      if (s === 0.15) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  });
  const tPaint0 = performance.now();
  paintLivery(atlas, R);
  paintCockpitBand(atlas, R);
  const tPaint = performance.now() - tPaint0;

  // ---- bones ------------------------------------------------------------------------------
  const wingSpanS = (x) => x / WING.tip; // stations are laid out ~ linearly in x
  // control surface hinge helpers (right wing; left mirrored)
  const hingeLine = (x0, x1, frac) => {
    const p0 = new THREE.Vector3(x0, wingY(x0) + 0.03, WING.le(x0) + frac * (WING.te(x0) - WING.le(x0)));
    const p1 = new THREE.Vector3(x1, wingY(x1) + 0.03, WING.le(x1) + frac * (WING.te(x1) - WING.le(x1)));
    return { p0, axis: p1.clone().sub(p0).normalize() };
  };
  const mirror = (v) => new THREE.Vector3(-v.x, v.y, v.z);
  const addPair = (name, x0, x1, frac, pivotDrop = 0, pivotAft = 0) => {
    const h = hingeLine(x0, x1, frac);
    const piv = h.p0.clone().add(new THREE.Vector3(0, -pivotDrop, pivotAft));
    mb.addBone(`${name}R`, { parent: 'root', pivot: piv.toArray(), axis: h.axis.toArray() });
    // mirrored axis negated so that + angle = trailing edge down on both sides
    const ax = mirror(h.axis).negate();
    mb.addBone(`${name}L`, { parent: 'root', pivot: mirror(piv).toArray(), axis: ax.toArray() });
  };
  addPair('ail', 12.9, 16.5, 0.76);
  addPair('flapIn', 1.95, 5.3, 0.7, 1.05, -0.2);
  addPair('flapOut', 5.5, 12.7, 0.7, 0.95, -0.2);
  addPair('slat', 5.6, 16.3, 0.14, 0.35, 0.25);
  // spoilers: hinge at their leading edge (x = .57 chord)
  const spoilerDefs = [
    { name: 'sp0', x0: 2.2, x1: 5.0, ground: true },
    { name: 'sp1', x0: 5.8, x1: 7.5 },
    { name: 'sp2', x0: 7.6, x1: 9.3 },
    { name: 'sp3', x0: 9.4, x1: 11.0 },
    { name: 'sp4', x0: 11.1, x1: 12.6 },
  ];
  for (const sp of spoilerDefs) addPair(sp.name, sp.x0, sp.x1, 0.565, -0.02, 0);
  // tail
  const stabRootLE = 33.6;
  const stabY = 0.62;
  const stabDih = 7 * DEG;
  const stabLE = (x) => stabRootLE + x * Math.tan(34 * DEG);
  const stabChord = (x) => 3.9 - (x / 7.17) * 2.9;
  const eh0 = new THREE.Vector3(1.0, stabY + 1.0 * Math.tan(stabDih), stabLE(1.0) + 0.72 * stabChord(1.0));
  const eh1 = new THREE.Vector3(7.0, stabY + 7.0 * Math.tan(stabDih), stabLE(7.0) + 0.72 * stabChord(7.0));
  const eax = eh1.clone().sub(eh0).normalize();
  mb.addBone('elevR', { parent: 'root', pivot: eh0.toArray(), axis: eax.toArray() });
  mb.addBone('elevL', { parent: 'root', pivot: mirror(eh0).toArray(), axis: mirror(eax).negate().toArray() });
  const finLE = (y) => 31.0 + (y - 1.7) * Math.tan(35 * DEG);
  const finChord = (y) => 6.8 - ((y - 1.7) / 7.3) * 4.6;
  const rh0 = new THREE.Vector3(0, 2.0, finLE(2.0) + 0.68 * finChord(2.0));
  const rh1 = new THREE.Vector3(0, 8.8, finLE(8.8) + 0.68 * finChord(8.8));
  mb.addBone('rudder', { parent: 'root', pivot: rh0.toArray(), axis: rh1.clone().sub(rh0).normalize().toArray() });

  // ---- fuselage ---------------------------------------------------------------------------
  const body = mb.buf('body');
  const fus = loftFn(0, Z_END, section);
  const zs = mergeSamples(powspace(12, 0, 0.8, 1.8), linspace(20, 0.8, 6.5), [CK.z0, CK.z1], linspace(34, 6.5, 27), linspace(26, 27, 39.3), linspace(4, 39.3, Z_END));
  const ssAll = zs.map((z) => z / Z_END);
  const sCk0 = CK.z0 / Z_END;
  const sCk1 = CK.z1 / Z_END;
  const ssCk = ssAll.filter((v) => v >= sCk0 - 1e-9 && v <= sCk1 + 1e-9);
  const ssFwd = ssAll.filter((v) => v <= sCk0 + 1e-9);
  const ssAft = ssAll.filter((v) => v >= sCk1 - 1e-9);
  const ss = ssAll;
  const outward = (p) => {
    const S = section(p.z, {});
    return new THREE.Vector3(p.x, p.y - S.yc, 0);
  };
  const uvBelly = (p, s, t, out) => R.belly.uv(p.z, p.x, out);
  // right: side [0, .38], belly [.38, .5]; left: belly [.5, .62], side [.62, 1]; the cockpit band
  // (z ∈ [1.6, 4.4], |θ| < 100°) uses the cylindrical (z, t) mapping
  const uvCkR = (p, s2, t, out) => R.ckR.uv(p.z, t, out);
  const uvCkL = (p, s2, t, out) => R.ckL.uv(p.z, t, out);
  for (const part of [ssFwd, ssAft]) {
    emitSurface(body, fus, part, linspace(20, 0, 0.38), { uv: uvSide(R.fusR), expect: { s: 0.5, t: 0.2, dir: outward } });
    emitSurface(body, fus, part, linspace(20, 0.62, 1), { uv: uvSide(R.fusL), expect: { s: 0.5, t: 0.8, dir: outward } });
  }
  emitSurface(body, fus, ssCk, linspace(28, 0, CK.t1), { uv: uvCkR, expect: { s: 0.08, t: 0.1, dir: outward } });
  emitSurface(body, fus, ssCk, linspace(6, CK.t1, 0.38), { uv: uvSide(R.fusR), expect: { s: 0.08, t: 0.33, dir: outward } });
  emitSurface(body, fus, ssCk, linspace(6, 0.62, 1 - CK.t1), { uv: uvSide(R.fusL), expect: { s: 0.08, t: 0.67, dir: outward } });
  emitSurface(body, fus, ssCk, linspace(28, 1 - CK.t1, 1), { uv: uvCkL, expect: { s: 0.08, t: 0.9, dir: outward } });
  emitSurface(body, fus, ss, linspace(8, 0.38, 0.5), { uv: uvBelly, expect: { s: 0.5, t: 0.45, dir: outward } });
  emitSurface(body, fus, ss, linspace(8, 0.5, 0.62), { uv: uvBelly, expect: { s: 0.5, t: 0.55, dir: outward } });
  // APU exhaust
  emitSurface(body, revolveFn(profilePath([[0, 0.2], [0.15, 0.19], [0.16, 0.0001]]), { center: [0, YC(39.3), 39.3], axis: [0, 0, 1] }), linspace(4), linspace(17), {
    uv: sw.black,
    periodicT: true,
    expect: { s: 0.2, t: 0.1, dir: (p) => new THREE.Vector3(p.x, p.y - YC(39.3), 0) },
  });

  // ---- wings --------------------------------------------------------------------------------
  const uvWT = uvTop(R.wingTop);
  const uvWB = uvTop(R.wingBot);
  const wingUV = (p, s, t, out) => (t <= 0.5 ? uvWT(p, s, t, out) : uvWB(p, s, t, out));
  const wingSamplers = {};
  for (const side of [-1, 1]) {
    const st = (x, tc, tw) => ({
      le: [side * x, wingY(x), WING.le(x)],
      chord: WING.te(x) - WING.le(x),
      tc,
      camber: 0.02,
      twist: tw * DEG,
      up: [-side * Math.sin(WING.dihedral) * 0, 1, 0],
    });
    const stations = [st(0, 0.15, 3), st(5.3, 0.125, 1.8), st(11, 0.11, 0.4), st(16.9, 0.1, -1.3), st(17.15, 0.09, -1.4)];
    const L = side < 0 ? 'L' : 'R';
    const s = wingSpanS;
    wingSamplers[side] = liftingSurface(mb, {
      stations,
      uv: wingUV,
      uvEdge: sw.grey,
      spanSamples: 60,
      chordSamples: 30,
      capTip: false,
      cuts: [
        { s0: s(1.95), s1: s(5.3), x: 0.7, bone: `flapIn${L}` },
        { s0: s(5.5), s1: s(12.7), x: 0.7, bone: `flapOut${L}` },
        { s0: s(12.9), s1: s(16.5), x: 0.76, bone: `ail${L}` },
        { s0: s(5.6), s1: s(16.3), x: 0.14, bone: `slat${L}`, edge: 'le' },
      ],
    });
    // spoilers on the upper skin ahead of the flaps
    for (const sp of spoilerDefs) {
      skinPanel(mb, wingSamplers[side], { s0: s(sp.x0), s1: s(sp.x1), x0: 0.565, x1: 0.715, side: 1, bone: `${sp.name}${L}`, uv: wingUV, uvInner: sw.grey, lift: 0.01, thickness: 0.03 });
    }
    // blended winglet: curve up from the tip
    const wl = [];
    const N = 6;
    const cant = 12 * DEG; // winglet leans out 12° from vertical
    const blendR = 0.55;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ang = u * (90 * DEG - cant); // blend from horizontal up to the cant angle
      const x = 17.15 + Math.sin(ang) * blendR;
      const y = wingY(17.15) + (1 - Math.cos(ang)) * blendR;
      const z = WING.le(17.15) + u * 0.45;
      // thickness direction: suction side turns to face inboard
      wl.push({ le: [side * x, y, z], chord: 1.25 - 0.3 * u, tc: 0.09 - 0.02 * u, up: [-side * Math.sin(ang), Math.cos(ang), 0] });
    }
    // straight upper part
    const top = wl[wl.length - 1];
    const H = 1.95;
    wl.push({
      le: [top.le[0] + side * Math.sin(cant) * H, top.le[1] + Math.cos(cant) * H, top.le[2] + H * Math.tan(38 * DEG)],
      chord: 0.5,
      tc: 0.07,
      up: [-side * Math.cos(cant), Math.sin(cant), 0],
    });
    const wlReg = side < 0 ? R.wlL : R.wlR;
    const wlOrigin = new THREE.Vector3(side * 17.15, wingY(17.15), 0);
    const wlUV = (p, s2, t, out) => wlReg.uv(p.z - WING.le(17.15), Math.hypot(p.x - wlOrigin.x, p.y - wlOrigin.y), out);
    liftingSurface(mb, { stations: wl, uv: wlUV, uvEdge: sw.blue, spanSamples: 26, chordSamples: 18, capTip: true });
    // flap track fairings (front fixed, rear rides with the flap)
    for (const fx of [3.9, 7.3, 9.6, 11.8]) {
      const x = side * fx;
      const le = WING.le(fx);
      const te = WING.te(fx);
      const c = te - le;
      const y = wingY(fx) - 0.12;
      const flapBone = mb.boneIndex(fx < 5.3 ? `flapIn${L}` : `flapOut${L}`);
      const pod = (z0, z1, r0, bone, tail) => {
        const prof = profilePath(
          tail
            ? [[0, r0], [0.4, r0 * 0.95], [0.75, r0 * 0.65], [1, 0.0001]]
            : [[0, 0.0001], [0.25, r0 * 0.6], [0.6, r0 * 0.95], [1, r0]],
        );
        const len = z1 - z0;
        const fn = revolveFn((s2) => {
          const [a, r] = prof(s2);
          return [z0 + a * len, r];
        }, { center: [x, y - 0.18, 0], axis: [0, 0, 1], radiusScale: (s2, th) => 1 - 0.25 * Math.max(0, Math.cos(th)) });
        emitSurface(body, fn, linspace(9), linspace(13), { uv: sw.grey, bone, periodicT: true, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
      };
      pod(le + 0.45 * c, le + 0.72 * c, 0.26, 0, false);
      pod(le + 0.72 * c, te + 0.85, 0.26, flapBone, true);
    }
  }

  // ---- engines --------------------------------------------------------------------------------
  const engX = 4.9;
  const engY = -2.15;
  const engZ = 10.9;
  const fanBones = [];
  for (const side of [-1, 1]) {
    const cx = side * engX;
    const fb = mb.addBone(`fan${side < 0 ? 'L' : 'R'}`, { parent: 'root', pivot: [cx, engY, engZ], axis: [0, 0, -1] });
    fanBones.push(fb);
    const prof = profilePath([
      [0.95, 0.76], [0.55, 0.78], [0.12, 0.8], [0.0, 0.855], [0.04, 0.93], [0.18, 0.985], [0.7, 1.025], [1.6, 1.03], [3.0, 1.0],
      [4.0, 0.93], [4.32, 0.88], [4.34, 0.64], [4.6, 0.62], [5.4, 0.54], [5.8, 0.48],
    ]);
    const knots = prof.knots;
    const nacUV = (p, s, t, out) => R.nacelle.uv(s, t, out);
    const flat = (s, th) => {
      // flattened lower lip ("hamster pouch") fading out along the cowl
      const b = Math.max(0, -Math.cos(th));
      const along = s < 0.45 ? 1 : Math.max(0, 1 - (s - 0.45) / 0.3);
      return 1 - 0.16 * b * b * along;
    };
    const fn = revolveFn((s) => {
      const [a, r] = prof(s);
      return [engZ + a, r];
    }, { center: [cx, engY, 0], axis: [0, 0, 1], radiusScale: flat });
    const sN = mergeSamples(linspace(40), knots);
    emitSurface(body, fn, sN, linspace(37), {
      uv: nacUV,
      periodicT: true,
      expect: { s: 0.4, t: 0.25, dir: (p) => new THREE.Vector3(p.x - cx, p.y - engY, 0) },
    });
    // nozzle plug
    const plug = profilePath([[5.4, 0.36], [5.9, 0.33], [6.35, 0.18], [6.55, 0.0001]]);
    emitSurface(body, revolveFn((s) => { const [a, r] = plug(s); return [engZ + a, r]; }, { center: [cx, engY, 0], axis: [0, 0, 1] }), linspace(8), linspace(21), {
      uv: sw.exhaust,
      periodicT: true,
      expect: { s: 0.5, t: 0.2, dir: (p) => new THREE.Vector3(p.x - cx, p.y - engY, 0) },
    });
    // core nozzle interior (dark ring so you can't see through)
    emitSurface(body, revolveFn(profilePath([[5.78, 0.47], [5.4, 0.4]]), { center: [cx, engY, engZ], axis: [0, 0, 1] }), linspace(2), linspace(21), { uv: sw.black, periodicT: true, expect: { s: 0.5, t: 0.2, dir: (p) => new THREE.Vector3(cx - p.x, engY - p.y, 0) } });
    // fan: spinner + blades + dark disc (rotate with the fan bone)
    const spin = profilePath([[0.42, 0.0001], [0.5, 0.1], [0.7, 0.2], [0.95, 0.27], [1.05, 0.28]]);
    emitSurface(body, revolveFn((s) => { const [a, r] = spin(s); return [engZ + a, r]; }, { center: [cx, engY, 0], axis: [0, 0, 1] }), linspace(10), linspace(25), {
      uv: (p, s, t, out) => R.spin.uv(s, t, out),
      bone: fb,
      periodicT: true,
      expect: { s: 0.5, t: 0.2, dir: (p) => new THREE.Vector3(p.x - cx, p.y - engY, 0) },
    });
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      blade(mb, {
        hub: [cx, engY, engZ + 0.98],
        axis: [0, 0, -1],
        radial: [Math.sin(a), Math.cos(a), 0],
        rRoot: 0.26,
        rTip: 0.77,
        chord: (u) => 0.3 - 0.08 * u,
        pitch: (u) => (55 - 25 * u) * DEG,
        tc: 0.06,
        bone: fb,
        uv: sw.duct,
        spanSamples: 3,
        chordSamples: 5,
        sweep: (u) => u * 0.06,
      });
    }
    emitSurface(body, revolveFn(profilePath([[1.3, 0.78], [1.3, 0.0001]]), { center: [cx, engY, engZ], axis: [0, 0, 1] }), linspace(2), linspace(25), { uv: sw.black, periodicT: true, expect: { s: 0.5, t: 0.1, dir: [0, 0, -1] } });
    // pylon: thin vertical airfoil from the cowl top up into the wing
    const wy = wingY(engX);
    liftingSurface(mb, {
      stations: [
        { le: [cx, engY + 0.9, engZ + 1.2], chord: 5.2, tc: 0.07, up: [side, 0, 0] },
        { le: [cx, wy - 0.02, engZ + 2.3], chord: 5.6, tc: 0.07, up: [side, 0, 0] },
      ],
      uv: sw.orange,
      uvEdge: sw.orange,
      spanSamples: 4,
      chordSamples: 16,
      capTip: false,
    });
    // aft pylon fairing under the wing trailing edge
    emitSurface(body, revolveFn(profilePath([[0, 0.28], [1.2, 0.25], [2.2, 0.0001]]), { center: [cx, wy - 0.35, WING.le(engX) + 2.4], axis: [0, 0, 1], radiusScale: (s, th) => (Math.cos(th) > 0 ? 1 : 0.55) * (0.6 + 0.4 * Math.abs(Math.cos(th))) }), linspace(6), linspace(13), {
      uv: sw.grey,
      periodicT: true,
      expect: { s: 0.3, t: 0.5, dir: [0, -1, 0] },
    });
  }

  // ---- tail ----------------------------------------------------------------------------------
  const uvST = uvTop(R.stabTop);
  const uvSB = uvTop(R.stabBot);
  const stabUV = (p, s, t, out) => (t <= 0.5 ? uvST(p, s, t, out) : uvSB(p, s, t, out));
  for (const side of [-1, 1]) {
    liftingSurface(mb, {
      stations: [0, 1.0, 7.0, 7.17].map((x) => ({ le: [side * x, stabY + x * Math.tan(stabDih), stabLE(x)], chord: stabChord(x) * (x > 7.05 ? 0.8 : 1), tc: 0.1 - x * 0.004 })),
      uv: stabUV,
      uvEdge: sw.grey,
      spanSamples: 30,
      chordSamples: 22,
      cuts: [{ s0: 0.14, s1: 0.975, x: 0.72, bone: side < 0 ? 'elevL' : 'elevR' }],
    });
  }
  const finUVL = (p, s, t, out) => R.finL.uv(p.z, p.y, out);
  const finUVR = (p, s, t, out) => R.finR.uv(p.z, p.y, out);
  const finUV = (p, s, t, out) => (p.x < 0 ? finUVL(p, s, t, out) : finUVR(p, s, t, out));
  liftingSurface(mb, {
    stations: [1.3, 1.7, 8.8, 9.0].map((y) => ({ le: [0, y, finLE(y)], chord: finChord(y) * (y > 8.9 ? 0.85 : 1), tc: 0.11 - (y - 1.3) * 0.004, up: [1, 0, 0] })),
    uv: finUV,
    uvEdge: sw.blue,
    spanSamples: 30,
    chordSamples: 24,
    cuts: [{ s0: 0.08, s1: 0.96, x: 0.68, bone: 'rudder' }],
  });
  // dorsal fin fillet
  liftingSurface(mb, {
    stations: [
      { le: [0, 1.75, 26.3], chord: 5.4, tc: 0.06, up: [1, 0, 0] },
      { le: [0, 2.45, 30.6], chord: 1.5, tc: 0.08, up: [1, 0, 0] },
      { le: [0, 2.65, 31.4], chord: 0.9, tc: 0.08, up: [1, 0, 0] },
    ],
    uv: finUV,
    uvEdge: sw.blue,
    spanSamples: 8,
    chordSamples: 14,
  });

  // ---- details ------------------------------------------------------------------------------
  // antennas (VHF blades on top/bottom), pitot probes, beacon domes
  for (const [z, y, h, up] of [[9.5, 1.95, 0.45, 1], [21.5, 1.95, 0.35, 1], [13.5, -2.1, 0.3, -1]]) {
    liftingSurface(mb, {
      stations: [
        { le: [0, y - up * 0.05, z], chord: 0.45, tc: 0.12, up: [1, 0, 0] },
        { le: [0, y + up * h, z + 0.28], chord: 0.2, tc: 0.12, up: [1, 0, 0] },
      ],
      uv: sw.antenna,
      spanSamples: 3,
      chordSamples: 8,
    });
  }
  for (const s of [-1, 1]) pipe(mb, [[s * 1.3, 0.35, 1.9], [s * 1.36, 0.33, 1.5]], 0.025, { uv: sw.steel, segments: 6 });
  for (const [z, y] of [[18.5, 2.0], [20.95, -2.2]]) {
    emitSurface(body, revolveFn(profilePath([[0, 0.12], [0.07, 0.1], [0.12, 0.0001]]), { center: [0, y, z], axis: [0, Math.sign(y), 0], ref: [0, 0, 1] }), linspace(4), linspace(11), {
      uv: sw.red,
      periodicT: true,
      expect: { s: 0.4, t: 0, dir: [0, Math.sign(y), 0] },
    });
  }

  // ---- landing gear -----------------------------------------------------------------------------
  const gear = buildGear(mb, sw, spec);

  const lights = [
    { type: 'nav', color: 0xff2a1a, pos: [-17.35, wingY(17.15) + 0.1, WING.le(17.15) + 0.2], dir: [-1, 0, -0.3] },
    { type: 'nav', color: 0x22ff55, pos: [17.35, wingY(17.15) + 0.1, WING.le(17.15) + 0.2], dir: [1, 0, -0.3] },
    { type: 'nav', color: 0xffffff, pos: [0, 0.75, 39.4], dir: [0, 0, 1] },
    { type: 'strobe', color: 0xffffff, pos: [-17.4, wingY(17.15) + 0.12, WING.le(17.15) + 0.6] },
    { type: 'strobe', color: 0xffffff, pos: [17.4, wingY(17.15) + 0.12, WING.le(17.15) + 0.6] },
    { type: 'strobe', color: 0xffffff, pos: [0, 0.85, 39.45] },
    { type: 'beacon', color: 0xff1a0a, pos: [0, 2.12, 18.5] },
    { type: 'beacon', color: 0xff1a0a, pos: [0, -2.33, 20.95] },
  ];
  const timings = { paint: tPaint };
  return {
    timings,
    id: 'b737',
    mb,
    atlas,
    lights,
    gear,
    landingLight: { pos: [-2.4, wingY(2.4) - 0.1, WING.le(2.4) - 0.1], dir: [0, -0.08, -1], power: 2.5 },
    propDiscs: [-1, 1].map((side) => ({ center: [side * engX, engY, engZ + 0.93], axis: [0, 0, -1], radius: 0.77, hub: 0.36, blades: 24, color: [0.05, 0.05, 0.055], opacity: 0.55, cockpitOpacity: 0 })),
    anchors: {
      wingtips: [[-17.95, wingY(17.15) + 2.35, WING.le(17.15) + 2.4], [17.95, wingY(17.15) + 2.35, WING.le(17.15) + 2.4]],
      exhausts: [[-engX, engY, engZ + 6.6], [engX, engY, engZ + 6.6]],
      belly: [[0, -2.15, 10], [0, -2.25, 17], [0, -1.6, 30], [-engX, engY - 0.95, engZ + 1], [engX, engY - 0.95, engZ + 1]],
      tail: [0, -0.3, 36.5],
      nose: [0, -1.3, 1.5],
      engines: [[-engX, engY, engZ], [engX, engY, engZ]],
      lex: [],
    },
    cg: B737.cg,
    groundY: B737.groundY,
    eye: B737.eye,
    wingspan: B737.wingspan,
    length: B737.length,
    chase: { distance: 62, height: 12 },
    cockpitFov: 62,
    flex: { x0: 1.9, span: 18.2, tip: 0.95, zMin: 8, zMax: 27 }, // ~1 m tip deflection per g
    cockpitPitch: -9,
    propRevPerSec: (rpm) => 12 + rpm * 70, // N1 → fan rev/s (for blur)
    animate: (bones, v) => animate737(bones, v, gear, spoilerDefs),
  };
}

// ---------------------------------------------------------------------------------------------
// Landing gear: nose (forward retracting, 2 doors), mains (inboard retracting into the belly)
// ---------------------------------------------------------------------------------------------
function buildGear(mb, sw, spec) {
  const out = { wheels: [] };
  const body = mb.buf('body');
  for (const leg of spec.legs) {
    const i = leg.index;
    if (leg.kind === 'nose') {
      const r = Number.isFinite(leg.radius) ? leg.radius : 0.345;
      const cy = leg.y + r;
      const pivot = [0, -1.3, leg.z + 0.45];
      mb.addBone(`nose${i}`, { parent: 'root', pivot, axis: [1, 0, 0] });
      mb.addBone(`steer${i}`, { parent: `nose${i}`, pivot: [leg.x, cy + 0.9, leg.z], axis: [0, 1, 0] });
      mb.addBone(`oleo${i}`, { parent: `steer${i}`, pivot: [leg.x, cy, leg.z], axis: [0, 1, 0] });
      mb.addBone(`wheel${i}`, { parent: `oleo${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      const nb = mb.boneIndex(`nose${i}`);
      const sb = mb.boneIndex(`steer${i}`);
      const ob = mb.boneIndex(`oleo${i}`);
      const wb = mb.boneIndex(`wheel${i}`);
      strut(mb, pivot, [leg.x, cy + 0.85, leg.z], 0.1, { bone: nb, uv: sw.gearWhite, segments: 12 });
      strut(mb, [leg.x, cy + 0.9, leg.z], [leg.x, cy + 0.12, leg.z], 0.065, { bone: ob, uv: sw.chrome, segments: 12 });
      strut(mb, [leg.x - 0.32, cy, leg.z], [leg.x + 0.32, cy, leg.z], 0.05, { bone: ob, uv: sw.steel, segments: 8 });
      // drag brace
      pipe(mb, [pivot.map((v, k) => (k === 2 ? v - 0.9 : v)), [leg.x, cy + 0.8, leg.z - 0.1]], 0.045, { bone: nb, uv: sw.gearWhite, segments: 8 });
      for (const sx of [-1, 1]) {
        wheel(mb, [leg.x + sx * 0.21, cy, leg.z], { radius: r, width: 0.2, hubRadius: 0.19, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 24 });
      }
      // taxi light on the strut
      emitSurface(body, revolveFn(profilePath([[0, 0.07], [0.05, 0.065], [0.06, 0.0001]]), { center: [leg.x, cy + 0.75, leg.z - 0.12], axis: [0, 0, -1] }), linspace(3), linspace(9), { uv: sw.lens, bone: sb, periodicT: true, expect: { s: 0.8, t: 0, dir: [0, 0, -1] } });
      // doors: two long doors hinged along the well edges
      for (const sx of [-1, 1]) {
        const x = sx * 0.34;
        const dname = `ndoor${sx < 0 ? 'L' : 'R'}${i}`;
        mb.addBone(dname, { parent: 'root', pivot: [x, botAt(leg.z) + 0.1, leg.z], axis: [0, 0, sx] });
        const db = mb.boneIndex(dname);
        const z0 = leg.z - 1.05;
        const z1 = leg.z + 0.65;
        const yb0 = botAt(z0) + 0.02;
        const yb1 = botAt(z1) + 0.01;
        const fn = patchFn([x, yb0, z0], [x, yb1, z1], [0, yb1 - 0.01, z1], [0, yb0 - 0.01, z0]);
        emitSurface(body, fn, linspace(4), linspace(3), { uv: sw.blue, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
        emitSurface(body, fn, linspace(4), linspace(3), { uv: sw.well, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
      }
      out.wheels.push({ index: i, kind: 'nose', bone: `wheel${i}`, leg: `nose${i}`, steer: `steer${i}`, oleo: `oleo${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices, doors: [`ndoorL${i}`, `ndoorR${i}`] });
    } else {
      const side = leg.side;
      const r = Number.isFinite(leg.radius) ? leg.radius : 0.565;
      const cy = leg.y + r;
      const pivot = [side * 2.3, -1.55, leg.z];
      mb.addBone(`main${i}`, { parent: 'root', pivot, axis: [0, 0, -side] }); // + = retract inboard
      mb.addBone(`oleo${i}`, { parent: `main${i}`, pivot: [leg.x, cy, leg.z], axis: [0, 1, 0] });
      mb.addBone(`wheel${i}`, { parent: `oleo${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      const lb = mb.boneIndex(`main${i}`);
      const ob = mb.boneIndex(`oleo${i}`);
      const wb = mb.boneIndex(`wheel${i}`);
      const kneeX = leg.x - side * 0.05;
      strut(mb, pivot, [kneeX, cy + 0.75, leg.z], 0.14, { bone: lb, uv: sw.gearWhite, segments: 12 });
      strut(mb, [kneeX, cy + 0.85, leg.z], [kneeX, cy + 0.05, leg.z], 0.1, { bone: ob, uv: sw.chrome, segments: 12 });
      strut(mb, [leg.x - 0.6, cy, leg.z], [leg.x + 0.6, cy, leg.z], 0.08, { bone: ob, uv: sw.steel, segments: 8 });
      // side brace to the wing
      pipe(mb, [[side * 3.6, -1.35, leg.z + 0.2], [kneeX, cy + 1.05, leg.z]], 0.06, { bone: lb, uv: sw.gearWhite, segments: 8 });
      // strut door fairing on the outboard side of the leg
      const dx = side * 0.16;
      const fn = patchFn([pivot[0] + dx, pivot[1] + 0.05, leg.z - 0.45], [kneeX + dx, cy + 0.95, leg.z - 0.45], [kneeX + dx, cy + 0.95, leg.z + 0.45], [pivot[0] + dx, pivot[1] + 0.05, leg.z + 0.45]);
      emitSurface(body, fn, linspace(3), linspace(3), { uv: sw.blue, bone: lb, expect: { s: 0.5, t: 0.5, dir: [side, 0, 0] } });
      emitSurface(body, fn, linspace(3), linspace(3), { uv: sw.well, bone: lb, expect: { s: 0.5, t: 0.5, dir: [-side, 0, 0] } });
      for (const sx of [-1, 1]) {
        wheel(mb, [leg.x + sx * 0.43, cy, leg.z], { radius: r, width: 0.42, hubRadius: 0.3, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 28 });
      }
      out.wheels.push({ index: i, kind: 'main', side, bone: `wheel${i}`, leg: `main${i}`, oleo: `oleo${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------------------------
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function animate737(b, v, gear, spoilerDefs) {
  // primary controls (+ angle = trailing edge down on both sides)
  hinge(b.ailR, -v.aileron * 20 * DEG);
  hinge(b.ailL, v.aileron * 20 * DEG);
  hinge(b.elevR, -v.elevator * 22 * DEG);
  hinge(b.elevL, -v.elevator * 22 * DEG);
  hinge(b.rudder, v.rudder * 25 * DEG);
  // flaps: Fowler motion (pivot below the wing) + slats / Kruegers out with any flap
  const f = v.flapDeg;
  hinge(b.flapInR, f * DEG);
  hinge(b.flapInL, f * DEG);
  hinge(b.flapOutR, f * DEG);
  hinge(b.flapOutL, f * DEG);
  const slat = smooth(0, 1.5, f) * (f > 12 ? 1 : 0.7);
  for (const s of ['slatR', 'slatL']) pose(b[s], b[s].userData.axis, -slat * 20 * DEG, 0, -slat * 0.12, -slat * 0.2);
  // spoilers: speed brake (all panels) + roll assist (up-going wing) ; ground spoilers on the ground
  const sb = v.speedbrake;
  for (const sp of spoilerDefs) {
    const base = sp.ground ? (v.onGround ? sb : 0) : sb * (v.onGround ? 1 : 0.6);
    const rollR = sp.ground ? 0 : Math.max(0, v.aileron - 0.1) * 0.9;
    const rollL = sp.ground ? 0 : Math.max(0, -v.aileron - 0.1) * 0.9;
    hinge(b[`${sp.name}R`], -Math.min(1, base + rollR) * 55 * DEG);
    hinge(b[`${sp.name}L`], -Math.min(1, base + rollL) * 55 * DEG);
  }
  // fans
  hinge(b.fanR, v.fanAngle);
  hinge(b.fanL, v.fanAngle + 0.7);
  // landing gear: 0 = up, 1 = down
  const g = v.gear;
  for (const w of gear.wheels) {
    const comp = Math.min(v.compression[w.index] ?? 0, 0.35);
    if (w.kind === 'nose') {
      const ext = smooth(0.15, 1, g);
      hinge(b[w.leg], (1 - ext) * 98 * DEG); // swings forward/up into the well
      hinge(b[w.steer], g > 0.99 ? -v.steerDeg * DEG : 0);
      pose(b[w.oleo], b[w.oleo].userData.axis, 0, 0, g > 0.99 ? comp : 0, 0);
      const door = g < 0.02 ? 0 : smooth(0, 0.18, g);
      hinge(b[w.doors[0]], door * 82 * DEG);
      hinge(b[w.doors[1]], door * 82 * DEG);
    } else {
      const ext = smooth(0.0, 0.9, g);
      hinge(b[w.leg], (1 - ext) * 86 * DEG);
      pose(b[w.oleo], b[w.oleo].userData.axis, 0, 0, g > 0.99 ? comp : (1 - ext) * 0.25, 0);
    }
    hinge(b[w.bone], v.wheelAngle[w.index] ?? 0);
  }
}

export { section as b737Section, CK as B737_CK };
