// F/A-18 Hornet proportions (length 17.1 m, span 12.3 m, twin 20°-canted tails, LEX, twin
// afterburning nozzles) in a Blue-Angels-INSPIRED "Bay Demo Team" scheme: deep blue with gold
// accents, a stylised bridge-tower crest and the number 5. No real insignia or service markings.
//
// MODEL coordinates: z = station aft of the radome tip, y = up from the wing plane, x = right.
import * as THREE from 'three';
import { ModelBuilder, emitSurface, loftFn, revolveFn, profilePath, curve, linspace, powspace, mergeSamples, hinge, pose, patchFn } from '../build/geom.js';
import { Atlas, uvSide } from '../build/atlas.js';
import { liftingSurface, wheel, strut, pipe } from '../build/parts.js';
import { createAfterburner } from '../effects/afterburner.js';

const BLUE = '#12306e';
const BLUE_D = '#0b1f4a';
const GOLD = '#e7b52a';
const PAINT = [1, 0.28, 0.05];
const GOLD_ORM = [1, 0.3, 0.35];
const DEG = Math.PI / 180;
const _tmp = new THREE.Vector3();

export const FA18 = {
  id: 'fa18',
  cg: { z: 10.1, y: 0.05 },
  groundY: -1.62,
  eye: [0, 1.12, 5.1],
  // the pilot's eye must stay ~0.25 m under the canopy: allow the config's x/z but hardly any y shift
  eyeClamp: [0.1, 0.03, 0.2],
  wingspan: 12.3,
  length: 17.1,
  mainGear: { x: 1.555, z: 10.6 },
  noseGear: { x: 0, z: 5.2 },
  flapDetents: [0, 30, 45],
  retractableGear: true,
  maxSteerDeg: 30,
};

// ---------------------------------------------------------------------------------------------
// Fuselage
// ---------------------------------------------------------------------------------------------
const W = curve([
  [0.9, 0.3], [2.0, 0.44], [3.0, 0.54], [3.8, 0.58], [5.5, 0.6], [6.8, 0.64], [8.0, 0.86], [9.2, 0.95], [12.0, 0.93],
  [14.0, 0.9], [15.3, 0.84], [16.2, 0.74],
]);
const YT = curve([
  [0.9, 0.36], [2.0, 0.55], [3.0, 0.7], [3.8, 0.82], [5.0, 0.86], [6.8, 0.88], [7.6, 1.0], [9.0, 0.92], [11.0, 0.78],
  [13.5, 0.72], [15.0, 0.58], [16.2, 0.42],
]);
const YB = curve([
  [0.9, -0.16], [2.0, -0.28], [3.0, -0.37], [4.0, -0.44], [5.5, -0.5], [7.0, -0.6], [8.5, -0.72], [11.0, -0.72],
  [13.5, -0.6], [15.0, -0.48], [16.2, -0.38],
]);
const YC = curve([[0.9, 0.12], [3.0, 0.18], [5.0, 0.22], [7.0, 0.2], [9.0, 0.12], [13.0, 0.08], [16.2, 0.04]]);
// boxy, flat top around the cockpit so the canopy sits on real sills
const NT = curve([[0.9, 2.0], [3.0, 2.3], [3.9, 4.2], [4.5, 5.5], [6.6, 5.5], [7.6, 3.8], [10.0, 3.6], [14.0, 3.4], [16.2, 3.0]]);
const COCKPIT = { z0: 4.4, z1: 6.5, tOpen: 0.13 }; // opening in the top skin under the canopy
const NB = curve([[0.9, 2.0], [3.0, 2.3], [6.0, 2.6], [9.0, 3.2], [14.0, 3.0], [16.2, 2.8]]);
const Z_END = 16.3;

function section(z, S) {
  const zc = Math.max(z, 0.9);
  S.w = W(zc);
  S.yt = YT(zc);
  S.yb = YB(zc);
  S.yc = YC(zc);
  S.nt = NT(zc);
  S.nb = NB(zc);
  S.taper = 0.08 * (1 - Math.max(0, Math.min(1, (z - 3.6) / 0.8)) * Math.max(0, Math.min(1, (7.4 - z) / 0.8)));
  S.btaper = 0.05;
  S.x = 0;
  if (z < 0.9) {
    const k = Math.pow(Math.max(z, 0) / 0.9, 0.62); // long pointed radome
    const yc0 = 0.08;
    S.yc = yc0 + (S.yc - yc0) * k;
    S.w *= k;
    S.yt = S.yc + (S.yt - S.yc) * k;
    S.yb = S.yc + (S.yb - S.yc) * k;
    S.nt = S.nb = 2;
    S.taper = S.btaper = 0;
  }
  if (z > 16.2) {
    const k = Math.sqrt(Math.max(0, 1 - (z - 16.2) / (Z_END - 16.2)));
    S.w *= k;
    S.yt = S.yc + (S.yt - S.yc) * k;
    S.yb = S.yc + (S.yb - S.yc) * k;
  }
  return S;
}

// ---------------------------------------------------------------------------------------------
// Livery
// ---------------------------------------------------------------------------------------------
function towerCrest(reg, a, b, h, color) {
  const w = h * 0.26;
  const leg = h * 0.05;
  const top = b + h / 2;
  const bot = b - h / 2;
  for (const s of [-1, 1]) {
    reg.poly([[a + s * (w / 2) - leg, bot], [a + s * (w / 2) + leg, bot], [a + s * (w / 2.5) + leg * 0.8, top], [a + s * (w / 2.5) - leg * 0.8, top]], color, GOLD_ORM);
  }
  for (const f of [0.03, 0.32, 0.58, 0.8]) {
    const yy = top - f * h;
    const ww = w / 2.5 + (w / 2 - w / 2.5) * f;
    reg.rect(a - ww, yy - h * 0.028, a + ww, yy + h * 0.022, color, GOLD_ORM);
  }
  // cable arcs
  reg.line([[a - h * 0.75, bot + h * 0.2], [a - w / 2.5, top - h * 0.05]], h * 0.03, color, GOLD_ORM);
  reg.line([[a + h * 0.75, bot + h * 0.2], [a + w / 2.5, top - h * 0.05]], h * 0.03, color, GOLD_ORM);
}

function paintLivery(atlas, R, wingLE) {
  const { fusL, fusR, top, belly, wingTop, wingBot, finL, finR, stabTop, stabBot, intakeL, intakeR, nozzle } = R;
  for (const [reg, left] of [
    [fusL, true],
    [fusR, false],
  ]) {
    reg.fill(BLUE, PAINT[1], PAINT[2]);
    // gold cheatline along the chine, sweeping up toward the tails
    const line = (z) => (z < 11 ? 0.16 + z * 0.004 : 0.2 + (z - 11) * 0.09);
    const p = [];
    for (let z = 0.6; z <= 15.6; z += 0.1) p.push([z, line(z) + 0.11 * Math.min(1, z / 2.5)]);
    for (let z = 15.6; z >= 0.6; z -= 0.1) p.push([z, line(z) - 0.02]);
    reg.poly(p, GOLD, GOLD_ORM);
    // nose number
    reg.text('5', 2.55, 0.07, 0.3, { color: GOLD, orm: GOLD_ORM, font: '900 {px}px "Arial Black", Arial, sans-serif' });
    // lettering on the intake / forward fuselage side
    reg.text('BAY DEMO TEAM', 9.4, -0.3, 0.2, { color: GOLD, orm: GOLD_ORM, stretch: 0.95 });
    // canopy sill: gold rail
    reg.rect(3.8, 0.8, 7.0, 0.86, GOLD, GOLD_ORM);
    // panel lines
    for (const z of [3.1, 7.1, 9.0, 11.2, 13.4, 15.2]) reg.line([[z, -0.8], [z, 1.0]], 0.006, 'rgba(0,0,0,0.3)', [0.6, 0.4, 0]);
    reg.line([[3.2, -0.2], [15.5, -0.2]], 0.006, 'rgba(0,0,0,0.25)', [0.6, 0.4, 0]);
    // gun port / vents
    if (left) reg.rect(1.9, 0.33, 2.15, 0.39, '#111', [0.5, 0.7, 0]);
    reg.rect(12.4, -0.3, 12.9, -0.22, '#222', [0.5, 0.6, 0.3]);
    // exhaust soot at the tail
    reg.paint((g) => {
      const grad = g.createLinearGradient(reg.px(14.4), 0, reg.px(16.3), 0);
      grad.addColorStop(0, 'rgba(20,18,16,0)');
      grad.addColorStop(1, 'rgba(20,18,16,0.5)');
      g.fillStyle = grad;
      reg.path(g, [[14.4, -0.8], [16.4, -0.8], [16.4, 0.9], [14.4, 0.9]]);
      g.fill();
    });
  }
  top.fill(BLUE, PAINT[1], PAINT[2]);
  // gold spine stripe from the canopy to the tails
  top.rect(7.2, -0.06, 11.8, 0.06, GOLD, GOLD_ORM);
  belly.fill(BLUE, PAINT[1], PAINT[2]);
  belly.text('BAY DEMO TEAM', 9.4, 0, 0.38, { color: GOLD, orm: GOLD_ORM });
  belly.rect(9.9, -0.35, 11.2, 0.35, '#0c1830', [0.3, 0.7, 0.1]); // main gear bay seam
  for (const [reg, isTop] of [
    [wingTop, true],
    [wingBot, false],
  ]) {
    reg.fill(BLUE, PAINT[1], PAINT[2]);
    // gold leading-edge band (wing + LEX) and wing tips
    const le = [];
    const le2 = [];
    for (let x = 0.4; x <= 6.2; x += 0.05) {
      const z = wingLE(x);
      le.push([x, -z]);
      le2.push([x, -z - (x < 1.8 ? 0.18 : 0.32)]);
    }
    reg.poly([...le, ...le2.reverse()], GOLD, GOLD_ORM);
    reg.rect(5.55, -13.2, 6.3, -10.8, GOLD, GOLD_ORM);
    if (isTop) {
      for (let x = 1.2; x < 5.5; x += 0.5) reg.line([[x, -wingLE(x) - 0.3], [x, -12.8]], 0.005, 'rgba(0,0,0,0.25)', null);
    }
  }
  for (const reg of [finL, finR]) {
    reg.fill(BLUE, PAINT[1], PAINT[2]);
    // gold leading edge + tip, big 5, bridge-tower crest
    reg.poly([[11.3, 0], [11.8, 0], [13.4, 2.6], [12.95, 2.6]], GOLD, GOLD_ORM);
    reg.rect(12.9, 2.45, 14.6, 2.7, GOLD, GOLD_ORM);
    reg.text('5', 13.55, 0.72, 0.62, { color: GOLD, orm: GOLD_ORM, font: '900 {px}px "Arial Black", Arial, sans-serif' });
    towerCrest(reg, 13.75, 1.75, 0.78, GOLD);
  }
  for (const reg of [stabTop, stabBot]) {
    reg.fill(BLUE, PAINT[1], PAINT[2]);
    reg.poly([[0.8, -13.7], [3.4, -15.9], [3.4, -16.2], [0.8, -14.0]], GOLD, GOLD_ORM);
  }
  for (const reg of [intakeL, intakeR]) reg.fill(BLUE, PAINT[1], PAINT[2]);
  // nozzles: heat-tinted titanium (s along the nozzle)
  nozzle.paint((g, o) => {
    const grad = g.createLinearGradient(nozzle.px(0), 0, nozzle.px(1), 0);
    grad.addColorStop(0, '#6f6a62');
    grad.addColorStop(0.5, '#8a7a66');
    grad.addColorStop(0.8, '#5b4f60');
    grad.addColorStop(1, '#2d2a2b');
    g.fillStyle = grad;
    g.fillRect(nozzle.x, nozzle.y, nozzle.w, nozzle.h);
    o.fillStyle = 'rgb(255,110,230)';
    o.fillRect(nozzle.x, nozzle.y, nozzle.w, nozzle.h);
    // petal seams
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 1;
    for (let k = 0; k < 18; k++) {
      const y = nozzle.y + (k / 18) * nozzle.h;
      g.beginPath();
      g.moveTo(nozzle.px(0.55), y);
      g.lineTo(nozzle.px(1), y);
      g.stroke();
    }
  });
}

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------
export function buildFA18(spec) {
  const mb = new ModelBuilder();
  const atlas = new Atlas(2048);
  const R = {
    fusL: atlas.region('fusL', 0, 0, 2048, 300, 0, 16.4, -1.0, 1.45),
    fusR: atlas.region('fusR', 0, 300, 2048, 300, 16.4, 0, -1.0, 1.45),
    belly: atlas.region('belly', 0, 600, 2048, 180, 0, 16.4, -1.25, 1.25),
    top: atlas.region('top', 0, 780, 2048, 180, 0, 16.4, -1.25, 1.25),
    wingTop: atlas.region('wingTop', 0, 960, 1024, 480, 0, 6.4, -13.6, -3.4),
    wingBot: atlas.region('wingBot', 1024, 960, 1024, 480, 0, 6.4, -13.6, -3.4),
    finL: atlas.region('finL', 0, 1440, 512, 280, 11.0, 15.2, -0.1, 2.8),
    finR: atlas.region('finR', 512, 1440, 512, 280, 15.2, 11.0, -0.1, 2.8),
    stabTop: atlas.region('stabTop', 1024, 1440, 512, 280, 0.6, 3.6, -17.1, -13.4),
    stabBot: atlas.region('stabBot', 1536, 1440, 512, 280, 0.6, 3.6, -17.1, -13.4),
    intakeL: atlas.region('intakeL', 0, 1720, 256, 128, 0, 1, 0, 1),
    intakeR: atlas.region('intakeR', 256, 1720, 256, 128, 0, 1, 0, 1),
    nozzle: atlas.region('nozzle', 512, 1720, 512, 128, 0, 1, 0, 1),
  };
  const sw = {
    blue: atlas.swatch('blue', BLUE, 0.28, 0.05),
    gold: atlas.swatch('gold', GOLD, 0.3, 0.35),
    tyre: atlas.swatch('tyre', '#1a1a1b', 0.92, 0),
    hub: atlas.swatch('hub', '#c9ccd0', 0.32, 0.7),
    steel: atlas.swatch('steel', '#8c9197', 0.28, 1),
    chrome: atlas.swatch('chrome', '#e2e5e8', 0.1, 1),
    gearWhite: atlas.swatch('gearWhite', '#dcdedf', 0.4, 0.1),
    dark: atlas.swatch('dark', '#1d1f22', 0.6, 0.2),
    black: atlas.swatch('black', '#060708', 0.9, 0),
    well2: atlas.swatch('well2', '#2b2e33', 0.85, 0.05),
    well: atlas.swatch('well', '#c9cccf', 0.6, 0.1),
    seat: atlas.swatch('seat', '#2b2d2a', 0.8, 0.1),
    helmet: atlas.swatch('helmet', '#d9a92a', 0.25, 0.6),
    visor: atlas.swatch('visor', '#2a1c08', 0.05, 0.9),
    suit: atlas.swatch('suit', '#1b2f63', 0.85, 0),
    red: atlas.swatch('red', '#b8231b', 0.25, 0),
    green: atlas.swatch('green', '#1d8f39', 0.25, 0),
    white: atlas.swatch('white', '#e9eaea', 0.3, 0),
    lens: atlas.swatch('lens', '#e8eef2', 0.05, 0.8),
    titanium: atlas.swatch('titanium', '#7b776f', 0.35, 1),
    glare: atlas.swatch('glare', '#0c0d0e', 0.9, 0),
  };
  const wingLE = (x) => (x < 1.75 ? lexLE(x) : 8.9 + (x - 1.0) * Math.tan(26.7 * DEG));
  const tPaint0 = performance.now();
  paintLivery(atlas, R, wingLE);
  const tPaint = performance.now() - tPaint0;

  // ---- bones -------------------------------------------------------------------------------
  const mirror = (v) => [-v[0], v[1], v[2]];
  const neg = (v) => v.map((c) => -c);
  const wingY = (x) => 0.12 - (x - 1.0) * Math.tan(3 * DEG);
  const wLE = (x) => 8.9 + (x - 1.0) * Math.tan(26.7 * DEG);
  const wChord = (x) => 3.9 + ((x - 1.0) / 4.75) * (1.68 - 3.9);
  const hingePts = (x0, x1, f) => {
    const p0 = [x0, wingY(x0), wLE(x0) + f * wChord(x0)];
    const p1 = [x1, wingY(x1), wLE(x1) + f * wChord(x1)];
    const ax = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize().toArray();
    return { p0, ax };
  };
  const pair = (name, x0, x1, f, drop = 0) => {
    const h = hingePts(x0, x1, f);
    const piv = [h.p0[0], h.p0[1] - drop, h.p0[2]];
    mb.addBone(`${name}R`, { parent: 'root', pivot: piv, axis: h.ax });
    mb.addBone(`${name}L`, { parent: 'root', pivot: mirror(piv), axis: neg(mirror(h.ax)) });
  };
  pair('lef', 1.05, 5.6, 0.0);
  pair('tef', 1.05, 3.55, 0.72, 0.05);
  pair('ail', 3.65, 5.55, 0.76);
  // stabilators (all-moving, spindle at ~40 % root chord)
  const stabPiv = [0.95, 0.02, 13.7 + 0.42 * 2.9];
  const stabAx = new THREE.Vector3(1, -Math.tan(2 * DEG), 0).normalize().toArray();
  mb.addBone('stabR', { parent: 'root', pivot: stabPiv, axis: stabAx });
  mb.addBone('stabL', { parent: 'root', pivot: mirror(stabPiv), axis: neg(mirror(stabAx)) });
  // rudders on the canted fins
  const cant = 20 * DEG;
  const finRoot = (side) => [side * 0.55, 0.72, 11.5];
  const finSpan = (side) => [side * Math.sin(cant), Math.cos(cant), 0];
  for (const side of [-1, 1]) {
    const r = finRoot(side);
    const sp = finSpan(side);
    const hz = (hgt) => 11.5 + hgt * Math.tan(35 * DEG) + 0.72 * (3.2 - (hgt / 2.55) * 2.0);
    const p0 = [r[0] + sp[0] * 0.25, r[1] + sp[1] * 0.25, hz(0.25)];
    const p1 = [r[0] + sp[0] * 1.6, r[1] + sp[1] * 1.6, hz(1.6)];
    const ax = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize().toArray();
    mb.addBone(side < 0 ? 'rudL' : 'rudR', { parent: 'root', pivot: p0, axis: ax });
  }
  mb.addBone('speedbrake', { parent: 'root', pivot: [0, 0.73, 12.15], axis: [1, 0, 0] });
  mb.addBone('pilot', { parent: 'root', pivot: [0, 0.7, 5.6] });

  // ---- fuselage -------------------------------------------------------------------------------
  const body = mb.buf('body');
  const fus = loftFn(0, Z_END, section);
  const zs = mergeSamples(powspace(14, 0, 0.9, 1.6), linspace(18, 0.9, 7.0), [COCKPIT.z0, COCKPIT.z1], linspace(26, 7.0, 16.2), linspace(4, 16.2, Z_END));
  const ss = zs.map((z) => z / Z_END);
  const outward = (p) => {
    const S = section(p.z, {});
    return new THREE.Vector3(p.x, p.y - S.yc, 0);
  };
  const uvTopF = (p, s, t, out) => R.top.uv(p.z, p.x, out);
  const uvBelly = (p, s, t, out) => R.belly.uv(p.z, p.x, out);
  const tO = COCKPIT.tOpen;
  const parts = [
    [0, tO, uvTopF, true],
    [tO, 0.38, uvSide(R.fusR)],
    [0.38, 0.5, uvBelly],
    [0.5, 0.62, uvBelly],
    [0.62, 1 - tO, uvSide(R.fusL)],
    [1 - tO, 1.0, uvTopF, true],
  ];
  // the top skin is left open under the canopy (the pilot sits in a cockpit well)
  const sOpen0 = COCKPIT.z0 / Z_END;
  const sOpen1 = COCKPIT.z1 / Z_END;
  const ssFwd = ss.filter((v) => v <= sOpen0 + 1e-9);
  const ssAft = ss.filter((v) => v >= sOpen1 - 1e-9);
  for (const [t0, t1, uv, top] of parts) {
    const ts = linspace(Math.max(4, Math.round((t1 - t0) * 64)), t0, t1);
    for (const part of top ? [ssFwd, ssAft] : [ss]) emitSurface(body, fus, part, ts, { uv, expect: { s: 0.5, t: (t0 + t1) / 2, dir: outward } });
  }
  // cockpit well walls, floor, front and rear bulkheads (dark)
  {
    const S = {};
    const edge = (z) => {
      fus(z / Z_END, tO, _tmp);
      return _tmp.clone();
    };
    const zA = COCKPIT.z0;
    const zB = COCKPIT.z1;
    const floorY = 0.32;
    for (const side of [-1, 1]) {
      const wall = (s2, t, out) => {
        const z = zA + (zB - zA) * s2;
        const e = edge(z);
        const xTop = side * Math.abs(e.x);
        out.set(xTop + (side * 0.45 - xTop) * t, e.y + (floorY - e.y) * t, z);
      };
      emitSurface(body, wall, linspace(6), linspace(2), { uv: sw.well2, expect: { s: 0.5, t: 0.5, dir: [-side, 0, 0] } });
    }
    emitSurface(body, patchFn([-0.45, floorY, zA], [0.45, floorY, zA], [0.45, floorY, zB], [-0.45, floorY, zB]), linspace(2), linspace(2), { uv: sw.well2, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
    for (const [z, dir] of [[zA, 1], [zB, -1]]) {
      const e = edge(z);
      const x = Math.abs(e.x);
      section(z, S);
      emitSurface(body, (s2, t, out) => out.set((t - 0.5) * 2 * (x + (0.45 - x) * (1 - s2)), floorY + (S.yt + 0.01 - floorY) * s2, z), linspace(2), linspace(2), { uv: sw.well2, expect: { s: 0.5, t: 0.5, dir: [0, 0, dir] } });
    }
  }

  // ---- canopy (glass) + frame + cockpit contents ------------------------------------------------
  const glass = mb.buf('glass');
  const cz0 = 3.75;
  const cz1 = 7.4;
  const cW = curve([[3.75, 0.36], [4.25, 0.525], [4.42, 0.55], [6.48, 0.55], [6.9, 0.44], [7.2, 0.3], [7.4, 0.12]]);
  const cT = curve([[3.75, 0.9], [4.3, 1.18], [5.0, 1.36], [5.8, 1.38], [6.6, 1.27], [7.1, 1.1], [7.4, 0.96]]);
  // canopy base sits on the fuselage surface where its width meets the skin
  const sillCache = new Map();
  const sill = (z) => {
    const key = Math.round(z * 1000);
    if (sillCache.has(key)) return sillCache.get(key);
    const w = cW(z);
    let lo = 0;
    let hi = 0.25;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      fus(z / Z_END, mid, _tmp);
      if (Math.abs(_tmp.x) < w) lo = mid;
      else hi = mid;
    }
    fus(z / Z_END, lo, _tmp);
    const y = _tmp.y - 0.005;
    sillCache.set(key, y);
    return y;
  };
  const canopyFn = (s, t, out) => {
    const z = cz0 + (cz1 - cz0) * s;
    const a = (t - 0.5) * Math.PI; // -90° (left sill) … +90° (right sill)
    const w = cW(z);
    const top = cT(z);
    const base = sill(z);
    out.set(Math.sin(a) * w, base + (top - base) * Math.pow(Math.cos(a), 0.7), z);
  };
  const canopyOut = (p) => new THREE.Vector3(p.x, p.y - sill(p.z) + 0.2, 0);
  emitSurface(glass, canopyFn, linspace(24), linspace(21), { uv: sw.white, expect: { s: 0.5, t: 0.5, dir: canopyOut } });
  // windscreen arch + canopy bow frames (thin bands slightly outside the glass)
  for (const zf of [4.33, 6.0]) {
    const s0 = (zf - cz0) / (cz1 - cz0);
    const band = (s, t, out) => {
      canopyFn(s0 + (s - 0.5) * 0.02, t, out);
      out.x *= 1.012;
      out.y += 0.008;
    };
    emitSurface(body, band, linspace(2), linspace(17), { uv: sw.blue, expect: { s: 0.5, t: 0.5, dir: canopyOut } });
  }
  const pilotBone = mb.boneIndex('pilot');
  // ejection seat + pilot (hidden in the cockpit view)
  strut(mb, [0, 0.45, 5.95], [0, 1.25, 6.12], [0.26, 0.12], { uv: sw.seat, side: [1, 0, 0], segments: 8 });
  strut(mb, [0, 0.62, 5.75], [0, 1.02, 5.8], [0.21, 0.14], { bone: pilotBone, uv: sw.suit, side: [1, 0, 0], segments: 10 });
  emitSurface(body, revolveFn(profilePath([[-0.16, 0.0001], [-0.13, 0.1], [0, 0.145], [0.1, 0.12], [0.15, 0.0001]]), { center: [0, 1.15, 5.72], axis: [0, 1, 0], ref: [0, 0, -1] }), linspace(8), linspace(15), {
    uv: sw.helmet,
    bone: pilotBone,
    periodicT: true,
    expect: { s: 0.5, t: 0.25, dir: (p) => new THREE.Vector3(p.x, 0, p.z - 5.72) },
  });
  // visor
  emitSurface(body, (s, t, out) => {
    const a = (t - 0.5) * 2.2;
    const y = 1.1 + s * 0.12;
    out.set(Math.sin(a) * 0.15, y, 5.72 - Math.cos(a) * 0.15);
  }, linspace(3), linspace(9), { uv: sw.visor, bone: pilotBone, expect: { s: 0.5, t: 0.5, dir: [0, 0, -1] } });
  // glareshield + HUD frame
  strut(mb, [0, 0.8, 4.42], [0, 0.84, 4.68], [0.33, 0.05], { uv: sw.glare, side: [1, 0, 0], segments: 8 });
  // (the HUD combiner glass + symbology live in the cockpit interior: cockpit/fa18.js)

  // ---- intakes -------------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    const cx = side * 0.9;
    const cy = -0.33;
    const reg = side < 0 ? R.intakeL : R.intakeR;
    const iz0 = 6.55;
    const iz1 = 10.2;
    const fn = (s, t, out) => {
      const z = iz0 + (iz1 - iz0) * s;
      const th = t * Math.PI * 2;
      const hw = 0.27 - 0.04 * s;
      const hh = 0.36 - 0.02 * s;
      const n = 3.2;
      const sx = Math.sign(Math.sin(th)) * Math.pow(Math.abs(Math.sin(th)), 2 / n);
      const sy = Math.sign(Math.cos(th)) * Math.pow(Math.abs(Math.cos(th)), 2 / n);
      // lip sweep: the lower lip is further forward than the upper one
      const zz = z + (s < 0.02 ? (sy * -0.12) * (1 - s / 0.02) : 0);
      out.set(cx - side * 0.1 * s + sx * hw, cy + sy * hh, zz);
    };
    emitSurface(body, fn, powspace(12, 0, 1, 1.4), linspace(29), {
      uv: (p, s, t, out) => reg.uv(s, t, out),
      periodicT: true,
      expect: { s: 0.5, t: 0.25, dir: (p) => new THREE.Vector3(p.x - cx, p.y - cy, 0) },
    });
    // dark duct interior + end cap
    const inner = (s, t, out) => {
      fn(0, t, out);
      const px = out.x;
      const py = out.y;
      out.set(cx + (px - cx) * 0.92, cy + (py - cy) * 0.92, iz0 + 0.02 + s * 0.9);
    };
    emitSurface(body, inner, linspace(3), linspace(29), { uv: sw.black, periodicT: true, expect: { s: 0.5, t: 0.25, dir: (p) => new THREE.Vector3(cx - p.x, cy - p.y, 0) } });
    emitSurface(body, (s, t, out) => out.set(cx + (t - 0.5) * 0.5, cy + (s - 0.5) * 0.66, iz0 + 0.9), linspace(2), linspace(2), { uv: sw.black, expect: { s: 0.5, t: 0.5, dir: [0, 0, -1] } });
    // boundary-layer splitter plate
    strut(mb, [side * 0.61, cy + 0.3, iz0 - 0.15], [side * 0.61, cy + 0.3, iz0 + 1.0], [0.012, 0.3], { uv: sw.blue, side: [1, 0, 0], segments: 4 });
  }

  // ---- LEX + wings --------------------------------------------------------------------------------
  const uvWT = (p, s, t, out) => R.wingTop.uv(Math.abs(p.x), -p.z, out);
  const uvWB = (p, s, t, out) => R.wingBot.uv(Math.abs(p.x), -p.z, out);
  const wingUV = (p, s, t, out) => (t <= 0.5 ? uvWT(p, s, t, out) : uvWB(p, s, t, out));
  const lexStations = (side) => LEX_PTS.map(([x, z], i) => ({ le: [side * x, 0.24 - i * 0.02, z], chord: 9.35 - z + (i === LEX_PTS.length - 1 ? 0.35 : 0.2), tc: i === 0 ? 0.025 : 0.03 }));
  for (const side of [-1, 1]) {
    const L = side < 0 ? 'L' : 'R';
    liftingSurface(mb, { stations: lexStations(side), uv: wingUV, uvEdge: sw.blue, spanSamples: 30, chordSamples: 20, capTip: false });
    const sOf = (x) => (x - 1.0) / 4.75;
    liftingSurface(mb, {
      stations: [
        { le: [side * 1.0, wingY(1.0), wLE(1.0)], chord: wChord(1.0), tc: 0.05, twist: 0 },
        { le: [side * 5.75, wingY(5.75), wLE(5.75)], chord: wChord(5.75), tc: 0.035, twist: -4 * DEG },
      ],
      uv: wingUV,
      uvEdge: sw.blue,
      spanSamples: 34,
      chordSamples: 26,
      cuts: [
        { s0: sOf(1.05), s1: sOf(5.6), x: 0.18, bone: `lef${L}`, edge: 'le' },
        { s0: sOf(1.05), s1: sOf(3.55), x: 0.72, bone: `tef${L}` },
        { s0: sOf(3.65), s1: sOf(5.55), x: 0.76, bone: `ail${L}` },
      ],
    });
    // wingtip launcher rail
    strut(mb, [side * 5.86, wingY(5.8) - 0.02, 10.95], [side * 5.86, wingY(5.8) - 0.02, 13.0], [0.06, 0.07], { uv: sw.blue, side: [1, 0, 0], segments: 6 });
    // stabilator
    const sb = side < 0 ? 'stabL' : 'stabR';
    liftingSurface(mb, {
      stations: [
        { le: [side * 0.85, 0.02, 13.62], chord: 3.0, tc: 0.045 },
        { le: [side * 3.3, 0.02 - 2.45 * Math.tan(2 * DEG), 15.85], chord: 0.95, tc: 0.035 },
      ],
      bone: sb,
      uv: (p, s, t, out) => (t <= 0.5 ? R.stabTop.uv(Math.abs(p.x), -p.z, out) : R.stabBot.uv(Math.abs(p.x), -p.z, out)),
      uvEdge: sw.blue,
      spanSamples: 20,
      chordSamples: 18,
      capRoot: true,
    });
    // canted vertical tail with a rudder on its lower part
    const r0 = finRoot(side);
    const sp = finSpan(side);
    const upv = [side * Math.cos(cant), -Math.sin(cant), 0];
    const finSt = (h, chord, tc) => ({ le: [r0[0] + sp[0] * h, r0[1] + sp[1] * h, 11.5 + h * Math.tan(35 * DEG)], chord, tc, up: upv });
    // choose the region by which way the face looks (outboard = upper surface, t < .5), so the
    // numbers read correctly on both faces of both fins
    const finUV = (p, s, t, out) => {
      const h = (p.x - r0[0]) * sp[0] + (p.y - r0[1]) * sp[1];
      const facesPlusX = (t <= 0.5 ? side : -side) > 0;
      return (facesPlusX ? R.finR : R.finL).uv(p.z, h, out);
    };
    liftingSurface(mb, {
      stations: [finSt(-0.25, 3.35, 0.06), finSt(0, 3.2, 0.055), finSt(2.45, 1.25, 0.045), finSt(2.55, 1.05, 0.04)],
      uv: finUV,
      uvEdge: sw.blue,
      spanSamples: 26,
      chordSamples: 20,
      cuts: [{ s0: 0.12, s1: 0.66, x: 0.72, bone: side < 0 ? 'rudL' : 'rudR' }],
    });
  }
  // speed brake panel on the upper fuselage between the tails
  {
    const sbI = mb.boneIndex('speedbrake');
    const z0 = 12.15;
    const z1 = 13.35;
    const fn = patchFn([-0.33, YT(z0) + 0.012, z0], [-0.33, YT(z1) + 0.012, z1], [0.33, YT(z1) + 0.012, z1], [0.33, YT(z0) + 0.012, z0]);
    emitSurface(body, fn, linspace(3), linspace(3), { uv: sw.blue, bone: sbI, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
    emitSurface(body, fn, linspace(3), linspace(3), { uv: sw.well, bone: sbI, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
  }

  // ---- nozzles ---------------------------------------------------------------------------------------
  const nozzles = [];
  for (const side of [-1, 1]) {
    const cx = side * 0.47;
    const cy = 0.0;
    const prof = profilePath([[15.4, 0.44], [16.2, 0.43], [16.7, 0.405], [17.05, 0.39], [17.05, 0.35], [16.4, 0.33]]);
    emitSurface(body, revolveFn(prof, { center: [cx, cy, 0], axis: [0, 0, 1] }), linspace(14), linspace(25), {
      uv: (p, s, t, out) => R.nozzle.uv(s, t, out),
      periodicT: true,
      expect: { s: 0.3, t: 0.25, dir: (p) => new THREE.Vector3(p.x - cx, p.y - cy, 0) },
    });
    emitSurface(body, revolveFn(profilePath([[16.4, 0.33], [16.4, 0.0001]]), { center: [cx, cy, 0], axis: [0, 0, 1] }), linspace(2), linspace(25), { uv: sw.black, periodicT: true, expect: { s: 0.5, t: 0.1, dir: [0, 0, 1] } });
    nozzles.push({ center: [cx, cy, 17.0], axis: [0, 0, 1], radius: 0.36, length: 4.2 });
  }
  // tail "stinger" between the nozzles
  emitSurface(body, revolveFn(profilePath([[15.0, 0.2], [16.0, 0.16], [16.7, 0.0001]]), { center: [0, -0.05, 0], axis: [0, 0, 1] }), linspace(6), linspace(13), { uv: sw.blue, periodicT: true, expect: { s: 0.4, t: 0.25, dir: (p) => new THREE.Vector3(p.x, p.y + 0.05, 0) } });

  // antennas / probes
  for (const s of [-1, 1]) pipe(mb, [[s * 0.28, 0.35, 1.4], [s * 0.33, 0.35, 0.95]], 0.018, { uv: sw.steel, segments: 6 });
  emitSurface(body, revolveFn(profilePath([[0, 0.07], [0.05, 0.06], [0.07, 0.0001]]), { center: [0, 0.95, 8.2], axis: [0, 1, 0], ref: [0, 0, 1] }), linspace(3), linspace(9), { uv: sw.red, periodicT: true, expect: { s: 0.4, t: 0, dir: [0, 1, 0] } });

  // ---- landing gear -------------------------------------------------------------------------------------
  const gear = buildGear(mb, sw, spec);

  const ab = createAfterburner(nozzles);
  const tipY = wingY(5.8);
  const lights = [
    { type: 'nav', color: 0xff2a1a, pos: [-5.9, tipY + 0.02, 10.9], dir: [-1, 0, -0.3] },
    { type: 'nav', color: 0x22ff55, pos: [5.9, tipY + 0.02, 10.9], dir: [1, 0, -0.3] },
    { type: 'nav', color: 0xffffff, pos: [0, -0.05, 16.75], dir: [0, 0, 1] },
    { type: 'strobe', color: 0xffffff, pos: [-1.43, 3.12, 13.9] },
    { type: 'strobe', color: 0xffffff, pos: [1.43, 3.12, 13.9] },
    { type: 'beacon', color: 0xff1a0a, pos: [0, 1.0, 8.2] },
  ];
  const timings = { paint: tPaint };
  return {
    timings,
    id: 'fa18',
    mb,
    atlas,
    lights,
    gear,
    glassColor: 0x8a6a2a,
    glassOpacity: 0.3,
    extraMeshes: [ab.mesh],
    afterburner: ab,
    dispose: () => ab.dispose(),
    landingLight: { pos: [0, -1.0, 5.0], dir: [0, -0.1, -1], power: 1.4 },
    propDiscs: [],
    anchors: {
      wingtips: [[-5.95, tipY, 12.6], [5.95, tipY, 12.6]],
      exhausts: [[-0.47, 0, 17.1], [0.47, 0, 17.1]],
      belly: [[0, -0.75, 8], [0, -0.7, 12], [-0.47, -0.4, 16.4], [0.47, -0.4, 16.4]],
      tail: [0, -0.45, 16.6],
      nose: [0, -0.3, 1.5],
      engines: [[-0.47, 0, 12], [0.47, 0, 12]],
      lex: [[-0.8, 0.3, 4.9], [-1.8, 0.24, 8.9], [0.8, 0.3, 4.9], [1.8, 0.24, 8.9]],
    },
    cg: FA18.cg,
    groundY: FA18.groundY,
    eye: FA18.eye,
    wingspan: FA18.wingspan,
    length: FA18.length,
    chase: { distance: 25, height: 5 },
    cockpitFov: 74,
    cockpitPitch: -10,
    propRevPerSec: () => 0,
    animate: (bones, v) => animateFA18(bones, v, gear, ab),
  };
}

// LEX leading edge (x, z): a long convex "cobra hood" from the cockpit to the wing root
const LEX_PTS = [[0.5, 3.7], [0.82, 4.7], [1.12, 5.9], [1.42, 7.1], [1.7, 8.25], [1.95, 9.3]];

function lexLE(x) {
  // piecewise-linear through the LEX stations (x → LE z)
  const pts = LEX_PTS;
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    if (x <= x1) return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}

// Gear: twin-wheel nose leg retracting forward; mains swing aft and twist flat under the intakes.
function buildGear(mb, sw, spec) {
  const out = { wheels: [] };
  const body = mb.buf('body');
  for (const leg of spec.legs) {
    const i = leg.index;
    if (leg.kind === 'nose') {
      const r = Number.isFinite(leg.radius) ? leg.radius : 0.28;
      const cy = leg.y + r;
      const pivot = [0, -0.45, leg.z + 0.35];
      mb.addBone(`nose${i}`, { parent: 'root', pivot, axis: [1, 0, 0] });
      mb.addBone(`steer${i}`, { parent: `nose${i}`, pivot: [leg.x, cy + 0.7, leg.z], axis: [0, 1, 0] });
      mb.addBone(`oleo${i}`, { parent: `steer${i}`, pivot: [leg.x, cy, leg.z], axis: [0, 1, 0] });
      mb.addBone(`wheel${i}`, { parent: `oleo${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      const nb = mb.boneIndex(`nose${i}`);
      const sb = mb.boneIndex(`steer${i}`);
      const ob = mb.boneIndex(`oleo${i}`);
      const wb = mb.boneIndex(`wheel${i}`);
      strut(mb, pivot, [leg.x, cy + 0.66, leg.z + 0.05], 0.07, { bone: nb, uv: sw.gearWhite, segments: 10 });
      strut(mb, [leg.x, cy + 0.72, leg.z + 0.03], [leg.x, cy + 0.08, leg.z], 0.05, { bone: ob, uv: sw.chrome, segments: 10 });
      strut(mb, [leg.x - 0.22, cy, leg.z], [leg.x + 0.22, cy, leg.z], 0.04, { bone: ob, uv: sw.steel, segments: 8 });
      // launch bar
      pipe(mb, [[leg.x, cy + 0.2, leg.z - 0.05], [leg.x, cy + 0.05, leg.z - 0.6]], 0.03, { bone: ob, uv: sw.gearWhite, segments: 6 });
      for (const sx of [-1, 1]) wheel(mb, [leg.x + sx * 0.15, cy, leg.z], { radius: r, width: 0.16, hubRadius: 0.15, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 22 });
      emitSurface(body, revolveFn(profilePath([[0, 0.055], [0.04, 0.05], [0.05, 0.0001]]), { center: [leg.x, cy + 0.55, leg.z - 0.1], axis: [0, 0, -1] }), linspace(3), linspace(9), { uv: sw.lens, bone: sb, periodicT: true, expect: { s: 0.8, t: 0, dir: [0, 0, -1] } });
      // bay doors
      for (const sx of [-1, 1]) {
        const dn = `ndoor${sx < 0 ? 'L' : 'R'}${i}`;
        mb.addBone(dn, { parent: 'root', pivot: [sx * 0.2, YB(leg.z) + 0.02, leg.z], axis: [0, 0, sx] });
        const db = mb.boneIndex(dn);
        const z0 = leg.z - 0.6;
        const z1 = leg.z + 0.55;
        const fn = patchFn([sx * 0.2, YB(z0) + 0.005, z0], [sx * 0.2, YB(z1) + 0.005, z1], [0, YB(z1) - 0.005, z1], [0, YB(z0) - 0.005, z0]);
        emitSurface(body, fn, linspace(3), linspace(2), { uv: sw.blue, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
        emitSurface(body, fn, linspace(3), linspace(2), { uv: sw.well, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
      }
      out.wheels.push({ index: i, kind: 'nose', bone: `wheel${i}`, leg: `nose${i}`, steer: `steer${i}`, oleo: `oleo${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices, doors: [`ndoorL${i}`, `ndoorR${i}`] });
    } else {
      const side = leg.side;
      const r = Number.isFinite(leg.radius) ? leg.radius : 0.38;
      const cy = leg.y + r;
      const pivot = [side * 0.82, -0.5, leg.z - 0.35];
      mb.addBone(`main${i}`, { parent: 'root', pivot, axis: [1, 0, 0] });
      mb.addBone(`twist${i}`, { parent: `main${i}`, pivot: [leg.x, cy + 0.5, leg.z], axis: [leg.x - pivot[0], cy + 0.5 - pivot[1], leg.z - pivot[2]] });
      mb.addBone(`oleo${i}`, { parent: `twist${i}`, pivot: [leg.x, cy, leg.z], axis: [0, 1, 0] });
      mb.addBone(`wheel${i}`, { parent: `oleo${i}`, pivot: [leg.x, cy, leg.z], axis: [1, 0, 0] });
      const lb = mb.boneIndex(`main${i}`);
      const ob = mb.boneIndex(`oleo${i}`);
      const wb = mb.boneIndex(`wheel${i}`);
      const knee = [leg.x - side * 0.12, cy + 0.55, leg.z - 0.05];
      strut(mb, pivot, knee, 0.085, { bone: lb, uv: sw.gearWhite, segments: 10 });
      strut(mb, [knee[0], knee[1] + 0.05, knee[2]], [leg.x - side * 0.12, cy + 0.02, leg.z], 0.06, { bone: ob, uv: sw.chrome, segments: 10 });
      strut(mb, [leg.x - side * 0.2, cy, leg.z], [leg.x, cy, leg.z], 0.045, { bone: ob, uv: sw.steel, segments: 8 });
      pipe(mb, [[side * 0.75, -0.55, leg.z + 0.5], [knee[0], knee[1], knee[2] + 0.02]], 0.04, { bone: lb, uv: sw.gearWhite, segments: 6 });
      wheel(mb, [leg.x, cy, leg.z], { radius: r, width: 0.29, hubRadius: 0.2, bone: wb, uvTyre: sw.tyre, uvHub: sw.hub, segments: 24 });
      // main bay door on the fuselage side
      const dn = `mdoor${i}`;
      mb.addBone(dn, { parent: 'root', pivot: [side * 0.88, -0.62, leg.z], axis: [0, 0, side] });
      const db = mb.boneIndex(dn);
      const fn = patchFn([side * 0.88, -0.62, leg.z - 0.8], [side * 0.88, -0.62, leg.z + 0.6], [side * 0.5, -0.72, leg.z + 0.6], [side * 0.5, -0.72, leg.z - 0.8]);
      emitSurface(body, fn, linspace(3), linspace(2), { uv: sw.blue, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, -1, 0] } });
      emitSurface(body, fn, linspace(3), linspace(2), { uv: sw.well, bone: db, expect: { s: 0.5, t: 0.5, dir: [0, 1, 0] } });
      out.wheels.push({ index: i, kind: 'main', side, bone: `wheel${i}`, leg: `main${i}`, twist: `twist${i}`, oleo: `oleo${i}`, radius: r, center: [leg.x, cy, leg.z], contact: [leg.x, leg.y, leg.z], indices: leg.indices, door: dn });
    }
  }
  return out;
}

const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function animateFA18(b, v, gear, ab) {
  // stabilators: pitch + differential roll (+ angle = trailing edge down)
  const pitch = -v.elevator * 20 * DEG;
  const roll = v.aileron * 8 * DEG;
  hinge(b.stabR, pitch - roll);
  hinge(b.stabL, pitch + roll);
  hinge(b.ailR, -v.aileron * 25 * DEG);
  hinge(b.ailL, v.aileron * 25 * DEG);
  // rudders toe with the pedals (both same direction)
  hinge(b.rudR, v.rudder * 30 * DEG);
  hinge(b.rudL, v.rudder * 30 * DEG);
  // flaps: TEF by flap setting (+ a little drooped-aileron), LEF droop with AoA and on the ground
  const tef = Math.min(45, v.flapDeg);
  hinge(b.tefR, tef * DEG);
  hinge(b.tefL, tef * DEG);
  const lef = v.onGround ? 3 : Math.min(34, Math.max(0, (v.aoa - 2) * 1.4) + (v.flapDeg > 1 ? 12 : 0));
  hinge(b.lefR, lef * DEG);
  hinge(b.lefL, lef * DEG);
  hinge(b.speedbrake, -v.speedbrake * 55 * DEG);
  b.pilot.scale.setScalar(v.cockpitView ? 1e-4 : 1);
  // gear (0 up … 1 down)
  const g = v.gear;
  for (const w of gear.wheels) {
    const comp = Math.min(v.compression[w.index] ?? 0, 0.25);
    const ext = smooth(0.1, 0.95, g);
    if (w.kind === 'nose') {
      hinge(b[w.leg], (1 - ext) * 95 * DEG);
      hinge(b[w.steer], g > 0.99 ? -v.steerDeg * DEG : 0);
      pose(b[w.oleo], b[w.oleo].userData.axis, 0, 0, g > 0.99 ? comp : 0, 0);
      const door = g < 0.02 ? 0 : smooth(0, 0.15, g);
      hinge(b[w.doors[0]], door * 85 * DEG);
      hinge(b[w.doors[1]], door * 85 * DEG);
    } else {
      hinge(b[w.leg], -(1 - ext) * 88 * DEG);
      hinge(b[w.twist], (1 - ext) * 90 * DEG * w.side);
      pose(b[w.oleo], b[w.oleo].userData.axis, 0, 0, g > 0.99 ? comp : (1 - ext) * 0.2, 0);
      const door = g < 0.02 ? 0 : smooth(0, 0.15, g) * (g > 0.97 ? 0.35 : 1);
      hinge(b[w.door], door * 80 * DEG);
    }
    hinge(b[w.bone], v.wheelAngle[w.index] ?? 0);
  }
  ab.update(v.ab, v.rpm, v.dt ?? 0.016);
}

export { section as fa18Section, COCKPIT as FA18_COCKPIT };
