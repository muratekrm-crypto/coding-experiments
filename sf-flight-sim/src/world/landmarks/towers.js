// Towers: Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower, Mount Davidson cross.
// Positions/footprint orientation from Overture (refData.SITES_REF); published dimensions:
//   Salesforce Tower 326 m (roof/crown), ≈ 52 m square plan with rounded corners, gentle taper,
//     open crown (top ~30 m) with Jim Campbell's LED installation.
//   Transamerica Pyramid 260 m incl. the 65 m spire, 53 m square base, east/west "wings" from the
//     29th floor up, white quartz precast facade, arcade of slanted legs at the base.
//   Coit Tower 64 m fluted concrete column (Ø ≈ 11 m) on Telegraph Hill.
//   Sutro Tower 298 m three-legged mast (red/white bands), narrow waist near the lower deck,
//     upper cross-arms ≈ 230 m, three prongs to the top.
//   Mount Davidson cross 31.4 m (103 ft) concrete cross on the 282 m summit.

import { Mesher, roundedRect, circleRing } from './mesher.js';
import { LightSet, LIGHT, LIGHT_COLORS } from './lights.js';
import { SITES_REF } from './refData.js';

const S = SITES_REF;
const deg = Math.PI / 180;

/** Mesher in a local frame: origin (site), rotation so local +x runs along `headingDeg`. */
function siteMesher(headingDeg = 90) {
  const h = headingDeg * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  return new Mesher().setFrame([0, 0, 0], [ax, 0, az], [0, 1, 0], [-az, 0, ax]);
}

/** Local (x along heading, z right) -> world xz offset. */
function rot(headingDeg, x, z) {
  const h = headingDeg * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  return [x * ax - z * az, x * az + z * ax];
}

// ---------------------------------------------------------------------------------------------
// Salesforce Tower

export const SALESFORCE = { height: 326, crownBase: 296, half: 26.6, topHalf: 19.5 };

function* buildSalesforce(kit) {
  const site = S.salesforce;
  const g = kit.ground(site.x, site.z, site.ground);
  const head = site.rect.heading;
  const m = siteMesher(head);
  const mid = siteMesher(head);
  const lights = new LightSet();
  const { height, crownBase, half, topHalf } = SALESFORCE;
  // plan half-size as a function of height: straight shaft, then a gentle convex taper
  const hs = (y) => {
    const t = Math.min(1, Math.max(0, (y - 40) / (height - 40)));
    return half - (half - topHalf) * Math.pow(t, 2.2);
  };
  const rc = (y) => 7.5 + 4.5 * Math.min(1, y / height);
  const ys = [];
  for (let y = 0; y <= crownBase; y += 16) ys.push(y);
  if (ys[ys.length - 1] < crownBase) ys.push(crownBase);
  const ring = (y) => roundedRect(0, 0, hs(y), hs(y), rc(y), 5);
  // podium lobby (darker glass, 0-12 m) then the pearl-white curtain wall with lit windows at night
  m.paint(0x5d6670, 0.15, 0.7, 0.05).glow(0.25, 0.22, 0.18);
  m.loft([ring(0), ring(12)], [g, g + 12], { capTop: false });
  const shaft = ys.filter((y) => y >= 12);
  m.paint(0xcdd3d6, 0.28, 0.35, 0.1).glow(0, 0, 0, 0.75);
  m.loft(shaft.map(ring), shaft.map((y) => g + y), { capTop: false });
  yield;
  // vertical mullion fins (mid tier: they read as fine pearly stripes)
  mid.paint(0xe9ebe8, 0.45, 0.3, 0.1).glow(0.02, 0.02, 0.02).thin(0.12);
  for (let k = 0; k < 4; k++) {
    for (let i = -6; i <= 6; i++) {
      const t = i / 6.8;
      const p0 = side(k, t, hs(14) + 0.25), p1 = side(k, t, hs(crownBase) + 0.25);
      mid.beam([p0[0], g + 14, p0[1]], [p1[0], g + crownBase, p1[1]], 0.35, 0.5, true);
    }
  }
  mid.thin(0);
  // open crown: lattice screen (LED installation) around a set-back mechanical core
  const crownRings = [crownBase, crownBase + 10, crownBase + 20, height].map(ring);
  m.paint(0xd4dade, 0.35, 0.45, 0.1).glow(0, 0, 0, 2);
  m.loft(crownRings, [crownBase, crownBase + 10, crownBase + 20, height].map((y) => g + y), { capTop: false });
  // inner face of the crown screen (visible from above) + core roof
  m.paint(0x7a8086, 0.6, 0.4, 0.2).glow(0, 0, 0, 2);
  const inner = (y) => roundedRect(0, 0, hs(y) - 0.8, hs(y) - 0.8, rc(y) - 0.8, 5).slice().reverse();
  m.loft([inner(crownBase), inner(height)], [g + crownBase + 0.01, g + height], { capTop: false });
  m.paint(0x585e64, 0.7, 0.3, 0.3).glow(0.02, 0.02, 0.02);
  m.box(-hs(height) + 0.8, g + crownBase - 0.5, -hs(height) + 0.8, hs(height) - 0.8, g + crownBase + 1.5, hs(height) - 0.8);
  m.box(-9, g + crownBase + 1.5, -9, 9, g + crownBase + 14, 9);
  // top rim
  m.paint(0xeef0ee, 0.4, 0.4, 0.1).glow(0.1, 0.1, 0.1);
  const rim = [ring(height), roundedRect(0, 0, hs(height) - 0.8, hs(height) - 0.8, rc(height) - 0.8, 5)];
  for (let i = 0; i < rim[0].length; i++) {
    const j = (i + 1) % rim[0].length;
    m.quad([rim[0][i][0], g + height, rim[0][i][1]], [rim[0][j][0], g + height, rim[0][j][1]], [rim[1][j][0], g + height, rim[1][j][1]], [rim[1][i][0], g + height, rim[1][i][1]]);
  }
  // obstruction lights at the crown corners
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const [x, z] = rot(head, a * (hs(height) - 4), b * (hs(height) - 4));
    lights.add(site.x + x, g + height + 0.8, site.z + z, LIGHT_COLORS.red, 2.4, LIGHT.BLINK, 2.0, a > 0 ? 0 : 0.5);
  }
  for (const [a, b] of [[1, 0], [-1, 0]]) {
    const [x, z] = rot(head, a * (hs(200) + 0.5), b);
    lights.add(site.x + x, g + 200, site.z + z, LIGHT_COLORS.red, 1.6, LIGHT.OBSTRUCTION);
  }
  return { base: m, mid, lights, origin: [site.x, 0, site.z] };

  function side(k, t, h) {
    // point on side k (0..3) of the square at fraction t (-1..1)
    const ang = (k * Math.PI) / 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    const x = h, z = t * h;
    return [x * c - z * s, x * s + z * c];
  }
}

// ---------------------------------------------------------------------------------------------
// Transamerica Pyramid

function* buildTransamerica(kit) {
  const site = S.transamerica;
  const g = kit.ground(site.x, site.z, site.ground);
  const head = site.rect.heading;
  const m = siteMesher(head);
  const near = siteMesher(head);
  const lights = new LightSet();
  const H = 212; // top of the occupied pyramid (spire above)
  const b0 = 26.5; // half base at the top of the arcade
  const bt = 8.6; // half size at the top of the pyramid body
  const half = (y) => b0 + (bt - b0) * Math.min(1, Math.max(0, (y - 16) / (H - 16)));
  const SQ = (h) => {
    const r = [[h, -h], [h, h], [-h, h], [-h, -h]];
    return r;
  };
  // arcade: recessed glass lobby + slanted white legs
  m.paint(0x3f474f, 0.2, 0.6, 0.05).glow(0.35, 0.3, 0.22);
  m.loft([SQ(19), SQ(19)], [g, g + 15], { capTop: false });
  m.paint(0xe8e4da, 0.75, 0, 0.35).glow(0.18, 0.17, 0.15);
  for (const k of [0, 1, 2, 3]) {
    for (let i = -3; i <= 3; i++) {
      const t = i / 3.4;
      const p = rotq(k, 28, t * 28 * 0.95);
      const q = rotq(k, b0, t * b0 * 0.95);
      m.beam([p[0], g, p[1]], [q[0], g + 16, q[1]], 1.6, 1.6);
    }
  }
  // pyramid body: white quartz with window grid
  const ys = [16, 60, 110, 160, H];
  m.paint(0xe9e5dc, 0.7, 0, 0.3).glow(0.04, 0.038, 0.034, 0.65);
  m.loft(ys.map((y) => SQ(half(y))), ys.map((y) => g + y), { smooth: false, capTop: true });
  yield;
  // wings (east elevator shaft / west stair tower): vertical outer faces from the 29th floor
  const wy0 = 125, wy1 = H + 6;
  for (const sd of [-1, 1]) {
    const out = half(wy0) + 0.2; // outer face position (vertical)
    const w = 6.2;
    // the wing is a prism whose inner face follows the sloping pyramid face
    const ysW = [wy0, wy1];
    for (let i = 0; i < 1; i++) {
      const y0 = ysW[0], y1 = ysW[1];
      const inn0 = half(y0) - 1, inn1 = half(y1) - 1;
      const P = (x, y, z) => [sd * x, g + y, z];
      m.paint(0xe9e5dc, 0.7, 0, 0.3).glow(0.04, 0.038, 0.034, 0.25);
      // outer face
      quadS(m, sd, P(out, y0, w), P(out, y0, -w), P(out, y1, -w), P(out, y1, w));
      // side faces (trapezoids from the pyramid face to the outer face)
      quadS(m, sd, P(inn0, y0, w), P(out, y0, w), P(out, y1, w), P(inn1, y1, w));
      quadS(m, sd, P(inn0, y0, -w), P(inn1, y1, -w), P(out, y1, -w), P(out, y0, -w));
      // top + bottom
      quadS(m, sd, P(inn1, y1, w), P(out, y1, w), P(out, y1, -w), P(inn1, y1, -w));
      quadS(m, sd, P(inn0, y0, -w), P(out, y0, -w), P(out, y0, w), P(inn0, y0, w));
    }
  }
  // spire: aluminium-clad hollow spire 212 -> 260 m
  m.paint(0xdedfdc, 0.35, 0.6, 0.2).glow(0.06, 0.06, 0.065);
  m.loft([SQ(bt), SQ(bt * 0.62), SQ(0.35)], [g + H, g + H + 18, g + 260], { smooth: false, capTop: true });
  // the "Crown Jewel" beacon + obstruction lights
  lights.add(site.x, g + 260.5, site.z, LIGHT_COLORS.red, 3.2, LIGHT.BLINK, 2.2, 0.1);
  lights.add(site.x, g + 238, site.z, LIGHT_COLORS.white, 2.0, LIGHT.STEADY);
  for (const sd of [-1, 1]) {
    const [x, z] = rot(head, sd * (half(wy1) + 1.5), 0);
    lights.add(site.x + x, g + wy1 + 0.5, site.z + z, LIGHT_COLORS.red, 1.6, LIGHT.OBSTRUCTION);
  }
  // near: window mullion bands on the body (thin horizontal sills every floor are in the shader)
  near.paint(0xd8d4ca, 0.8, 0, 0.3).thin(0);
  for (const y of [40, 80, 120, 160, 200]) {
    for (let k = 0; k < 4; k++) {
      const h = half(y) + 0.15;
      const a = rotq(k, h, -h), b = rotq(k, h, h);
      near.beam([a[0], g + y, a[1]], [b[0], g + y, b[1]], 0.3, 0.5, true);
    }
  }
  return { base: m, near, lights, origin: [site.x, 0, site.z] };

  function rotq(k, x, z) {
    const a = (k * Math.PI) / 2;
    return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  }
}

/** Quad helper that keeps front faces outward when mirrored (sd = -1 flips winding). */
function quadS(m, sd, a, b, c, d) {
  if (sd > 0) m.quad(a, b, c, d);
  else m.quad(b, a, d, c);
}

// ---------------------------------------------------------------------------------------------
// Coit Tower

function* buildCoit(kit) {
  const site = S.coit;
  const g = kit.ground(site.x, site.z, site.ground);
  const m = siteMesher(90);
  const lights = new LightSet();
  const cream = 0xddd5c3;
  // base building (two storeys, flat roof) + the fluted column
  m.paint(cream, 0.85, 0, 0.55).glow(0.55, 0.47, 0.34);
  m.prism([[-13, -13], [13, -13], [13, 13], [-13, 13]], g - 2, g + 7.5, 2);
  m.prism([[-9.5, -9.5], [9.5, -9.5], [9.5, 9.5], [-9.5, 9.5]], g + 7.5, g + 9, 2);
  // fluted shaft: 16 flutes (alternating radii), slight taper
  const flutes = 32;
  const ring = (r) => {
    const out = [];
    for (let k = 0; k < flutes; k++) {
      const a = (k / flutes) * Math.PI * 2;
      const rr = r * (k % 2 === 0 ? 1 : 0.94);
      out.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return out;
  };
  const top = 64;
  m.paint(cream, 0.82, 0, 0.6).glow(0.62, 0.53, 0.38);
  m.loft([ring(5.6), ring(5.45), ring(5.3)], [g + 9, g + 35, g + top - 9], { smooth: false, capTop: false });
  // observation level: arched openings (dark recesses between piers), cornice, crown
  m.paint(0x3a342c, 0.9, 0, 0.3).glow(0.3, 0.22, 0.12);
  m.loft([circleRing(0, 0, 5.0, 16), circleRing(0, 0, 5.0, 16)], [g + top - 9, g + top - 3.5], { capTop: false });
  m.paint(cream, 0.82, 0, 0.6).glow(0.62, 0.53, 0.38);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x = Math.cos(a) * 5.25, z = Math.sin(a) * 5.25;
    m.boxC(x, g + top - 6.2, z, 1.4, 5.6, 1.4);
  }
  m.loft([circleRing(0, 0, 5.9, 24), circleRing(0, 0, 5.9, 24)], [g + top - 3.5, g + top - 2.2], { capTop: true });
  m.loft([circleRing(0, 0, 5.2, 24), circleRing(0, 0, 4.6, 24)], [g + top - 2.2, g + top], { capTop: true });
  lights.add(site.x, g + top + 0.6, site.z, LIGHT_COLORS.red, 1.4, LIGHT.OBSTRUCTION);
  return { base: m, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Sutro Tower

// Geometry: platform levels from the published elevations (Level 2 = 186 ft, Levels 3–5 = 382 /
// 557 / 657 ft, Level 6 = 751 ft; 977 ft / 297.8 m to the top of the antennas). The feet are where
// the Overture footprint puts them (its three splayed arms end ≈ 30 m from the centre); the legs
// pinch to a 60 ft (18.3 m) waist at Level 2 and then lean visibly outwards again up to the wide
// Level 6 antenna deck — the hourglass-and-trident silhouette that identifies the tower.
export const SUTRO = {
  height: 288, // top of the three leg prongs; the antenna masts on them reach 298 m
  waistY: 56.7, // Level 2
  upperY: 229, // Level 6
  levels: [116.4, 169.8, 200.3], // Levels 3–5 (382, 557, 657 ft)
  rBase: 30, // circumradius of the leg triangle at the feet
  rWaist: 18.3 / Math.sqrt(3),
  rTop: 22,
};

function sutroLegPos(i, y, head) {
  // leg i (0..2) radial distance by height: strongly splayed base, narrow waist at Level 2, legs
  // diverging gently to the antenna triangle at Level 6, then vertical prongs to the top
  const { waistY, upperY, rBase, rWaist, rTop } = SUTRO;
  const r = y <= waistY ? rBase + (rWaist - rBase) * (y / waistY) : y <= upperY ? rWaist + (rTop - rWaist) * ((y - waistY) / (upperY - waistY)) : rTop;
  const a = (head + 90 + i * 120) * deg;
  return [Math.sin(a) * r, -Math.cos(a) * r];
}

function* buildSutro(kit) {
  const site = S.sutro;
  const g = kit.ground(site.x, site.z, site.ground);
  const head = site.rect.heading;
  const base = siteMesher(90);
  const mid = siteMesher(90);
  const far = siteMesher(90);
  const lights = new LightSet();
  const RED = 0xc23b22, WHITE = 0xe8e6e0;
  const bandCol = (y) => (Math.floor(y / 21.3) % 2 === 0 ? RED : WHITE);
  // legs: square lattice columns (3 chords look) — base tier = solid core boxes per band
  const ys = [];
  for (let y = 0; y <= SUTRO.height; y += 21.3) ys.push(Math.min(y, SUTRO.height));
  if (ys[ys.length - 1] < SUTRO.height) ys.push(SUTRO.height);
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < ys.length - 1; k++) {
      const y0 = ys[k], y1 = ys[k + 1];
      const p0 = sutroLegPos(i, y0, head), p1 = sutroLegPos(i, y1, head);
      // far tier: a solid leg as wide as the lattice envelope so the red/white bands read at 1–5 km
      const w = y1 > SUTRO.upperY ? 3.6 : 5.4;
      far.paint(bandCol(y0 + 1), 0.6, 0.2, 0.4).glow(0.05, 0.02, 0.015).thin(1.4);
      far.beam([p0[0], g + y0, p0[1]], [p1[0], g + y1, p1[1]], w, w, k > 0);
      // lattice detail (mid tier): corner chords + zig-zag diagonals in this band
      mid.paint(bandCol(y0 + 1), 0.55, 0.3, 0.4).glow(0.05, 0.02, 0.015);
      const n = 4;
      const o = y1 > SUTRO.upperY ? 2.25 : 3.45; // chord offset from the leg axis
      for (let j = 0; j < n; j++) {
        const ya = y0 + ((y1 - y0) * j) / n, yb = y0 + ((y1 - y0) * (j + 1)) / n;
        const pa = sutroLegPos(i, ya, head), pb = sutroLegPos(i, yb, head);
        for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          mid.thin(0.18).beam([pa[0] + dx * o, g + ya, pa[1] + dz * o], [pb[0] + dx * o, g + yb, pb[1] + dz * o], 0.35, 0.35, true);
        }
        mid.thin(0.12).beam([pa[0] - o, g + ya, pa[1] - o], [pb[0] + o, g + yb, pb[1] + o], 0.22, 0.22, true);
        mid.beam([pa[0] + o, g + ya, pa[1] - o], [pb[0] - o, g + yb, pb[1] + o], 0.22, 0.22, true);
      }
      mid.thin(0);
    }
    yield;
  }
  // cross-arms: lower deck (waist) and the big upper deck triangle; antenna platforms
  const arms = [[SUTRO.waistY, 4, 2.6], ...SUTRO.levels.map((y) => [y, 2.2, 1.5]), [SUTRO.upperY, 5, 3.4], [SUTRO.height - 18, 2.5, 1.6]];
  for (const [y, h, wA] of arms) {
    for (let i = 0; i < 3; i++) {
      const a = sutroLegPos(i, y, head), b = sutroLegPos((i + 1) % 3, y, head);
      base.paint(bandCol(y), 0.55, 0.3, 0.4).glow(0.05, 0.02, 0.015).thin(0.8);
      base.beam([a[0], g + y, a[1]], [b[0], g + y, b[1]], wA, h);
      base.thin(0.4).beam([a[0], g + y - h * 2, a[1]], [b[0], g + y - h * 2, b[1]], wA * 0.4, wA * 0.4);
      base.beam([a[0], g + y - h * 2, a[1]], [b[0], g + y, b[1]], wA * 0.4, wA * 0.4);
    }
  }
  base.thin(0);
  // the antenna masts on the three prongs + equipment boxes on the upper deck
  base.paint(0xd8d8d2, 0.5, 0.5, 0.3).glow(0.01, 0.01, 0.01);
  for (let i = 0; i < 3; i++) {
    const p = sutroLegPos(i, SUTRO.height, head);
    base.thin(0.5).beam([p[0], g + SUTRO.height, p[1]], [p[0], g + SUTRO.height + 10, p[1]], 1.3, 1.3);
    lights.add(site.x + p[0], g + SUTRO.height + 10.6, site.z + p[1], LIGHT_COLORS.red, 3.2, LIGHT.BLINK, 1.8, i * 0.13);
    const q = sutroLegPos(i, SUTRO.upperY, head);
    lights.add(site.x + q[0] * 1.08, g + SUTRO.upperY + 3, site.z + q[1] * 1.08, LIGHT_COLORS.red, 2.4, LIGHT.BLINK, 1.8, 0.5 + i * 0.13);
    const w = sutroLegPos(i, SUTRO.waistY, head);
    lights.add(site.x + w[0] * 1.2, g + SUTRO.waistY + 2, site.z + w[1] * 1.2, LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
    for (const y of [120, 175]) {
      const r = sutroLegPos(i, y, head);
      lights.add(site.x + r[0] * 1.12, g + y, site.z + r[1] * 1.12, LIGHT_COLORS.red, 1.8, LIGHT.OBSTRUCTION);
    }
  }
  base.thin(0);
  // concrete footings + equipment building
  base.paint(0xa6a39a, 0.9, 0, 0.7).glow(0.01, 0.01, 0.01);
  for (let i = 0; i < 3; i++) {
    const p = sutroLegPos(i, 0, head);
    base.boxC(p[0], g + 1, p[1], 8, 6, 8);
  }
  base.box(-12, g - 2, -8, 12, g + 9, 8);
  return { base, mid, farOnly: far, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// Mount Davidson cross

function* buildDavidson(kit) {
  const site = S.davidson;
  const g = kit.ground(site.x, site.z, site.ground);
  const m = siteMesher(90);
  const lights = new LightSet();
  m.paint(0xd9d6cc, 0.85, 0, 0.6).glow(0.32, 0.3, 0.26);
  m.box(-4, g - 3, -4, 4, g + 1.5, 4); // plinth
  m.box(-1.6, g + 1.5, -1.6, 1.6, g + 31.4, 1.6); // shaft
  m.box(-1.5, g + 21.5, -6.2, 1.5, g + 24.5, 6.2); // arms
  lights.add(site.x, g + 32, site.z, LIGHT_COLORS.red, 1.2, LIGHT.OBSTRUCTION);
  return { base: m, lights, origin: [site.x, 0, site.z] };
}

// ---------------------------------------------------------------------------------------------
// collision

function salesforceObstacles(set, kit) {
  const site = S.salesforce;
  const g = kit.ground(site.x, site.z, site.ground);
  const h = site.rect.heading * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  set.obb(site.x, g + 150, site.z, SALESFORCE.half, 150, SALESFORCE.half, ax, az);
  set.obb(site.x, g + 313, site.z, SALESFORCE.topHalf + 1.5, 13, SALESFORCE.topHalf + 1.5, ax, az);
  return set;
}

function transamericaObstacles(set, kit) {
  const site = S.transamerica;
  const g = kit.ground(site.x, site.z, site.ground);
  const h = site.rect.heading * deg;
  const ax = Math.sin(h), az = -Math.cos(h);
  // stacked boxes approximating the pyramid + wings + spire
  const half = (y) => 26.5 + (8.6 - 26.5) * Math.min(1, Math.max(0, (y - 16) / 196));
  for (let y = 0; y < 212; y += 24) {
    const hh = half(y);
    set.obb(site.x, g + y + 12, site.z, hh, 12, hh, ax, az);
  }
  set.obb(site.x, g + 170, site.z, half(125) + 0.4, 45, 6.4, ax, az);
  set.capsule(site.x, g + 212, site.z, site.x, g + 260, site.z, 4.5);
  return set;
}

function coitObstacles(set, kit) {
  const site = S.coit;
  const g = kit.ground(site.x, site.z, site.ground);
  set.cyl(site.x, site.z, 6, g - 2, g + 64.5);
  set.obb(site.x, g + 3, site.z, 13, 5, 13, 1, 0);
  return set;
}

function sutroObstacles(set, kit) {
  const site = S.sutro;
  const g = kit.ground(site.x, site.z, site.ground);
  const head = site.rect.heading;
  for (let i = 0; i < 3; i++) {
    const pts = [0, SUTRO.waistY, SUTRO.upperY, SUTRO.height + 10].map((y) => {
      const p = sutroLegPos(i, y, head);
      return [site.x + p[0], g + y, site.z + p[1]];
    });
    set.capsuleChain(pts, 3.2);
    for (const y of [SUTRO.waistY, SUTRO.upperY]) {
      const a = sutroLegPos(i, y, head), b = sutroLegPos((i + 1) % 3, y, head);
      set.capsule(site.x + a[0], g + y, site.z + a[1], site.x + b[0], g + y, site.z + b[1], 3);
    }
  }
  return set;
}

function davidsonObstacles(set, kit) {
  const site = S.davidson;
  const g = kit.ground(site.x, site.z, site.ground);
  set.obb(site.x, g + 15.7, site.z, 1.7, 16, 1.7, 1, 0);
  set.obb(site.x, g + 23, site.z, 1.6, 1.6, 6.3, 1, 0);
  return set;
}

const gY = (site) => site.ground;

export const TOWER_DEFS = [
  {
    id: 'salesforce-tower',
    name: { tr: 'Salesforce Kulesi', en: 'Salesforce Tower' },
    label: 'Salesforce Tower',
    kind: 'tower',
    x: S.salesforce.x,
    z: S.salesforce.z,
    groundY: gY(S.salesforce),
    height: 326,
    radius: 40,
    lod: { near: 1200, mid: 5000, max: 70000 },
    build: buildSalesforce,
    obstacles: salesforceObstacles,
  },
  {
    id: 'transamerica-pyramid',
    name: { tr: 'Transamerica Piramidi', en: 'Transamerica Pyramid' },
    label: 'Transamerica Pyramid',
    kind: 'tower',
    x: S.transamerica.x,
    z: S.transamerica.z,
    groundY: gY(S.transamerica),
    height: 260,
    radius: 40,
    lod: { near: 900, mid: 5000, max: 60000 },
    build: buildTransamerica,
    obstacles: transamericaObstacles,
  },
  {
    id: 'coit-tower',
    name: { tr: 'Coit Kulesi', en: 'Coit Tower' },
    label: 'Coit Tower',
    kind: 'tower',
    x: S.coit.x,
    z: S.coit.z,
    groundY: gY(S.coit),
    height: 64,
    radius: 15,
    lod: { near: 800, mid: 3000, max: 40000 },
    build: buildCoit,
    obstacles: coitObstacles,
  },
  {
    id: 'sutro-tower',
    name: { tr: 'Sutro Kulesi', en: 'Sutro Tower' },
    label: 'Sutro Tower',
    kind: 'tower',
    x: S.sutro.x,
    z: S.sutro.z,
    groundY: gY(S.sutro),
    height: 298,
    radius: 35,
    // the solid banded legs (far tier) take over from the lattice at 2.6 km: beyond that the
    // lattice chords are sub-pixel and the red/white rhythm reads better on solid bands
    lod: { near: 900, mid: 2600, max: 70000 },
    build: buildSutro,
    obstacles: sutroObstacles,
  },
  {
    id: 'mount-davidson-cross',
    name: { tr: 'Mount Davidson Haçı', en: 'Mount Davidson Cross' },
    label: 'Mount Davidson Cross',
    kind: 'monument',
    x: S.davidson.x,
    z: S.davidson.z,
    groundY: gY(S.davidson),
    height: 31.4,
    radius: 8,
    lod: { near: 600, mid: 2500, max: 25000 },
    build: buildDavidson,
    obstacles: davidsonObstacles,
  },
];
