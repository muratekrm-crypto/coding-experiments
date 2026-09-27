// Golden Gate Bridge (1937): towers on their real piers, stepped cruciform tower legs, Art Deco
// portal struts, X-braced lower towers, stiffening truss deck, catenary main cables,
// suspenders every 50 ft, Fort Point arch, pylons, anchorage housings, approach viaducts,
// railings, lamps, navigation and aviation lights.
//
// Everything is modelled in the bridge frame: s = metres along the axis from mid-span
// (+ toward the north tower), y = metres above mean sea level, t = metres across (+ = east,
// right of northbound traffic). The geometry description (goldenGateGeometry) is pure maths so
// the obstacle tests, traffic paths and visuals all agree exactly.
import * as THREE from 'three';
import { GOLDEN_GATE as G } from './refData.js';
import { Frame, Polyline, pchip, toXZ, groundAt } from './lib/frame.js';
import { MeshBuilder } from './lib/builder.js';
import { ShapeSet, obb, capsule } from './lib/collide.js';

// International Orange is officially sRGB (192, 54, 44); the albedo is nudged warmer so that,
// after ACES tone mapping and sky light, it matches how the paint photographs.
export const GG_ORANGE = 0xc4412b;
const ORANGE_DARK = 0x9c3122;
const ORANGE_SHADE = 0x6e2419; // undersides: fake ambient occlusion baked into the albedo
const CONCRETE_DARK = 0x8f8a80;
const ASPHALT = 0x3a3b3e;
const SIDEWALK = 0xa19d95;
const BARRIER = 0xc9c7bf;

/** Cruciform leg outline (ring in (s, t), CCW seen from +Y) centred at (0, tc). */
function steppedCross(rects, tc) {
  // page coords X = s, Y = -t; build CCW then map back
  const q = [];
  const n = rects.length;
  // right side going up (Y+), from (a1,-b1)
  q.push([rects[0][0], -rects[0][1]]);
  for (let i = 0; i < n; i++) {
    const [a, b] = rects[i];
    if (i === 0) q.push([a, b]);
    else q.push([a, rects[i - 1][1]], [a, b]);
  }
  // top edge to the left: mirror
  for (let i = n - 1; i >= 0; i--) {
    const [a, b] = rects[i];
    q.push([-a, b]);
    if (i > 0) q.push([-a, rects[i - 1][1]]);
  }
  q.push([-rects[0][0], -rects[0][1]]);
  for (let i = 1; i < n; i++) {
    const [a, b] = rects[i];
    q.push([-a, -rects[i - 1][1]], [-a, -b]);
  }
  for (let i = n - 1; i >= 1; i--) {
    const [a, b] = rects[i];
    q.push([a, -b], [a, -rects[i - 1][1]]);
  }
  // map page (X, Y) -> (s, t) = (X, -Y) + centre
  const ring = q.map(([X, Y]) => [X, -Y + tc]);
  // de-duplicate consecutive points
  return ring.filter((p, i) => {
    const r = ring[(i + ring.length - 1) % ring.length];
    return Math.hypot(p[0] - r[0], p[1] - r[1]) > 1e-6;
  });
}

/** Per-edge shade for a stepped-cross ring: recessed faces (not on the outer extents) darker. */
function crossShade(ring, rects, tc) {
  const aMax = rects[0][0];
  const bMax = rects[rects.length - 1][1];
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    const alongFace = Math.abs(p[0] - q[0]) < 1e-6; // edge parallel to t (faces +-s)
    const outer = alongFace ? Math.abs(Math.abs(p[0]) - aMax) < 1e-4 : Math.abs(Math.abs(p[1] - tc) - bMax) < 1e-4;
    out.push(outer ? 1.0 : 0.78);
  }
  return out;
}

/**
 * Pure description of the bridge geometry (frame, deck profile, cable curves, stations).
 * @param {object} [ctx] engine context (terrain used to seat the approach ends)
 */
export function goldenGateGeometry(ctx = null) {
  const S = toXZ(G.towerSouth);
  const N = toXZ(G.towerNorth);
  const frame = Frame.between(S, N);
  const sT = Math.hypot(N.x - S.x, N.z - S.z) / 2; // tower station (≈ 640.3)
  const tLeg = G.legOffset;
  const tCable = G.cableSpacing / 2;

  // --- deck path: average of the two carriageways in (s, t), straight between the towers
  const nb = G.northbound.map((p) => frame.toLocal(toXZ(p).x, toXZ(p).z));
  const sb = G.southbound.map((p) => frame.toLocal(toXZ(p).x, toXZ(p).z)).reverse();
  const tAt = (arr, s) => {
    if (s <= arr[0].s) return arr[0].t;
    for (let i = 0; i < arr.length - 1; i++) {
      if (s <= arr[i + 1].s) {
        const f = (s - arr[i].s) / (arr[i + 1].s - arr[i].s);
        return arr[i].t + (arr[i + 1].t - arr[i].t) * f;
      }
    }
    return arr[arr.length - 1].t;
  };
  const sSouth = -1300;
  const sNorth = Math.min(nb[nb.length - 1].s, sb[sb.length - 1].s) - 2;
  const pathPts = [];
  const pathHalf = [];
  for (let s = sSouth; s <= sNorth + 1e-6; s += 10) {
    const a = tAt(nb, s);
    const b = tAt(sb, s);
    let t = (a + b) / 2;
    if (Math.abs(s) < 1110) t = 0;
    else if (s < 0) t *= THREE.MathUtils.smoothstep(-s, 1110, 1190);
    else t *= THREE.MathUtils.smoothstep(s, 1110, 1190);
    pathPts.push({ s, t });
    pathHalf.push(Math.max(14.4, Math.abs(a - b) / 2 + 7.5));
  }
  if (pathPts[pathPts.length - 1].s < sNorth) pathPts.push({ s: sNorth, t: (tAt(nb, sNorth) + tAt(sb, sNorth)) / 2 });
  const toW = (p) => frame.toWorld(p.s, 0, p.t);
  const path = new Polyline(pathPts.map(toW));

  // --- road-surface profile: parabolic crest over the main span + approach control points
  const prof = G.profile.map((p) => p.slice());
  const seat = (i, S) => {
    if (!ctx?.world?.terrain) return;
    const q = path.at(S);
    const g = groundAt(ctx, q.x, q.z, NaN);
    if (Number.isFinite(g) && g > 20 && g < 110) prof[i][1] = g + 0.4;
  };
  seat(0, 5);
  seat(prof.length - 1, path.length - 5);
  prof[0][0] = Math.min(prof[0][0], sSouth);
  prof[prof.length - 1][0] = Math.max(prof[prof.length - 1][0], sNorth);
  const yMid = 75.4;
  const yTower = 71.4;
  const approach = pchip(prof);
  const roadY = (s) => {
    const a = Math.abs(s);
    if (a <= sT) return yMid - (yMid - yTower) * (s / sT) ** 2;
    return approach(s);
  };

  // --- main cables
  const ySaddle = 224.3; // cable centre over the saddles (tower top 227.4)
  const yLow = ySaddle - G.cableSag; // ≈ 81.0
  const k = (2 * G.cableSag) / (sT * sT); // curvature (same horizontal tension in every span)
  const Ls = Math.abs(G.pylonS2) - sT; // suspended side span length (tower -> pylon)
  const anch = {
    south: { s: -1150, y: 63 },
    north: { s: 1040, y: 64 },
  };
  const sideSlope = (side) => {
    const dA = Math.abs(anch[side].s) - sT;
    return (anch[side].y - ySaddle - (k * Ls * Ls) / 2 - k * Ls * (dA - Ls)) / dA;
  };
  const mS = sideSlope('south');
  const mN = sideSlope('north');
  const cableY = (s) => {
    const a = Math.abs(s);
    if (a <= sT) return yLow + (ySaddle - yLow) * (s / sT) ** 2;
    const m = s < 0 ? mS : mN;
    const d = a - sT;
    if (d <= Ls) return ySaddle + m * d + (k * d * d) / 2;
    return ySaddle + m * Ls + (k * Ls * Ls) / 2 + (m + k * Ls) * (d - Ls);
  };
  /** Cable plane offset |t| (splays outward past the pylons toward the anchorages). */
  const cableT = (s) => {
    const a = Math.abs(s);
    const p = Math.abs(G.pylonN1);
    if (a <= p) return tCable;
    const A = s < 0 ? Math.abs(anch.south.s) : Math.abs(anch.north.s);
    return tCable + (2.6 * (a - p)) / (A - p);
  };

  // --- suspender stations
  const stations = [];
  const sp = G.suspenderSpacing;
  for (let i = -41; i <= 41; i++) stations.push(i * sp);
  for (let i = 1; i <= 22; i++) {
    stations.push(-sT - i * sp);
    stations.push(sT + i * sp);
  }
  stations.sort((a, b) => a - b);

  const deck = {
    halfRoad: G.roadwayWidth / 2, // 9.45
    curb: 9.75,
    sidewalkOuter: 13.15,
    railT: 13.35,
    trussT: tCable,
    edge: 14.4,
    topChord: -0.5, // chord centres relative to the road surface
    bottomChord: -0.5 - G.trussDepth,
    chordH: 1.1,
    chordW: 0.9,
  };

  return {
    frame,
    sT,
    tLeg,
    tCable,
    path,
    pathHalf,
    sSouth,
    sNorth,
    roadY,
    cableY,
    cableT,
    ySaddle,
    yLow,
    stations,
    anch,
    deck,
    pylons: { S1: G.pylonS1, S2: G.pylonS2, N1: G.pylonN1 },
    towerTop: G.towerHeight,
    /** t of the deck centreline at station s (0 on the straight part). */
    tCenter(s) {
      if (s <= pathPts[0].s) return pathPts[0].t;
      const i = Math.min(pathPts.length - 2, Math.floor((s - pathPts[0].s) / 10));
      const a = pathPts[i];
      const b = pathPts[i + 1];
      const f = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
      return a.t + (b.t - a.t) * f;
    },
    /** Inner face |t| of the legs at height y. */
    legInner(y) {
      for (const b of G.legBands) if (y >= b.y0 && y <= b.y1) return tLeg - b.rects[b.rects.length - 1][1];
      return tLeg - 3.77;
    },
  };
}

// ------------------------------------------------------------------------------------------
// Collision
// ------------------------------------------------------------------------------------------

/** Obstacle shape set for the whole bridge (towers, piers, deck, cables, suspenders, approaches). */
export function goldenGateShapes(geo) {
  const f = geo.frame;
  const set = new ShapeSet([], 80);
  const rot = f.rotY;
  const d = geo.deck;
  // towers: leg bands, struts, X bracing, piers, fender, saddles
  for (const sgn of [-1, 1]) {
    const sc = sgn * geo.sT;
    const w = (s, y, t) => f.toWorld(sc + s, y, t);
    for (const band of G.legBands) {
      const aMax = band.rects[0][0];
      const bMax = band.rects[band.rects.length - 1][1];
      for (const side of [-1, 1]) {
        const c = w(0, (band.y0 + band.y1) / 2, side * geo.tLeg);
        set.add(obb(c.x, c.y, c.z, aMax, (band.y1 - band.y0) / 2 + 0.01, bMax, rot));
      }
    }
    for (const [y0, y1] of [...G.strutsAbove, ...G.strutsBelow, [60.5, 62.6]]) {
      const inner = geo.legInner((y0 + y1) / 2) + 0.3;
      const c = w(0, (y0 + y1) / 2, 0);
      set.add(obb(c.x, c.y, c.z, 2.2, (y1 - y0) / 2, inner, rot));
    }
    // X bracing between the lower struts
    const a1 = w(0, 26, -10.1);
    const b1 = w(0, 50, 10.1);
    const a2 = w(0, 26, 10.1);
    const b2 = w(0, 50, -10.1);
    set.add(capsule(a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, 1.0));
    set.add(capsule(a2.x, a2.y, a2.z, b2.x, b2.y, b2.z, 1.0));
    // saddle housings + tower top
    for (const side of [-1, 1]) {
      const c = w(0, 226.2, side * geo.tLeg);
      set.add(obb(c.x, c.y, c.z, 3.4, 1.25, 1.9, rot));
    }
    // pier / pedestal and fender
    const p = w(0, 6.5 - 10, 0);
    set.add(obb(p.x, p.y, p.z, 10.3, 16.5, 21.3, rot));
    if (sgn < 0) {
      const fc = w(0, -8, 0);
      set.add(obb(fc.x, fc.y, fc.z, 22, 12.5, 44, rot));
    } else {
      const fc = w(0, -8, 0);
      set.add(obb(fc.x, fc.y, fc.z, 15, 11, 28, rot));
    }
  }

  // deck (suspended structure + approaches) as a custom analytic test in the bridge frame
  const yBelow = -d.bottomChord + d.chordH / 2 + 0.05; // road -> truss bottom (≈ 8.7 m)
  const yAbove = 1.45; // railings / barrier
  const sMin = geo.sSouth;
  const sMax = geo.sNorth;
  const tmp = {};
  const tc = (s) => (Math.abs(s) < 1110 ? 0 : geo.tCenter(s));
  const deckBounds = (() => {
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (let s = sMin; s <= sMax; s += 20) {
      for (const t of [-40, 40]) {
        const q = f.toWorld(s, 0, tc(s) + t);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        z0 = Math.min(z0, q.z);
        z1 = Math.max(z1, q.z);
      }
    }
    return [x0, 50, z0, x1, 90, z1];
  })();
  // pre-tabulate the curved approach centreline for the query path
  const tcTable = new Float32Array(Math.ceil((sMax - sMin) / 5) + 2);
  for (let i = 0; i < tcTable.length; i++) tcTable[i] = tc(sMin + i * 5);
  const halfTable = geo.pathHalf;
  set.addCustom({
    bounds: deckBounds,
    test(x, y, z, r) {
      f.toLocal(x, z, tmp);
      const s = tmp.s;
      if (s < sMin - r || s > sMax + r) return false;
      const i = Math.min(tcTable.length - 1, Math.max(0, Math.round((s - sMin) / 5)));
      const t = tmp.t - tcTable[i];
      const hw = Math.abs(s) < 1110 ? d.edge : halfTable[Math.min(halfTable.length - 1, Math.max(0, Math.round((s - sMin) / 10)))];
      if (Math.abs(t) > hw + r) return false;
      const ry = geo.roadY(Math.min(Math.max(s, sMin), sMax));
      const below = Math.abs(s) <= Math.abs(G.pylonN1) + 2 ? yBelow : 4.8;
      return y >= ry - below - r && y <= ry + yAbove + r;
    },
  });

  // main cables and suspenders (analytic): per side, the cable is a curve in its plane
  const sA = geo.anch.south.s;
  const sB = geo.anch.north.s;
  const rc = G.cableDiameter / 2;
  const st = geo.stations;
  const stMin = st[0];
  const sp = G.suspenderSpacing;
  set.addCustom({
    bounds: (() => {
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      for (const s of [sA, sB]) {
        for (const t of [-20, 20]) {
          const q = f.toWorld(s, 0, t);
          x0 = Math.min(x0, q.x);
          x1 = Math.max(x1, q.x);
          z0 = Math.min(z0, q.z);
          z1 = Math.max(z1, q.z);
        }
      }
      return [x0, 55, z0, x1, 230, z1];
    })(),
    test(x, y, z, r) {
      f.toLocal(x, z, tmp);
      const s = tmp.s;
      if (s < sA - r || s > sB + r) return false;
      const ss = Math.min(Math.max(s, sA), sB);
      const ct = geo.cableT(ss);
      const dt = Math.abs(Math.abs(tmp.t) - ct);
      if (dt > rc + r + 0.5) return false;
      const cy = geo.cableY(ss);
      // slope-corrected vertical distance to the cable axis
      const slope = (geo.cableY(ss + 0.5) - geo.cableY(ss - 0.5)) / 1.0;
      const dv = Math.abs(y - cy) / Math.sqrt(1 + slope * slope);
      if (dt * dt + dv * dv <= (rc + r) * (rc + r)) return true;
      // suspenders: vertical ropes (pairs 0.56 m apart) from the deck to the cable
      if (Math.abs(ss) > Math.abs(G.pylonN1)) return false;
      const k = Math.round((ss - stMin) / sp);
      const s0 = stMin + k * sp;
      if (Math.abs(ss - s0) > 0.28 + 0.05 + r || dt > 0.1 + r) return false;
      if (Math.abs(Math.abs(s0) - geo.sT) < 5) return false;
      return y <= cy && y >= geo.roadY(s0) - r;
    },
  });

  // Fort Point arch ribs + pylons + anchorage housings + approach bents (coarse boxes)
  for (const [s0, hs, ht] of [
    [G.pylonS1, 6.5, 17.5],
    [G.pylonS2, 6.5, 17.5],
    [G.pylonN1, 6.5, 17.5],
  ]) {
    const top = geo.roadY(s0) + 9.5;
    const c = f.toWorld(s0, top / 2 - 10, tc(s0));
    set.add(obb(c.x, c.y, c.z, hs, top / 2 + 10, ht, rot));
  }
  for (const a of [geo.anch.south, geo.anch.north]) {
    const top = geo.roadY(a.s) - 0.4;
    const c = f.toWorld(a.s, top / 2 - 10, tc(a.s));
    set.add(obb(c.x, c.y, c.z, 32, top / 2 + 10, 22, rot));
  }
  // arch ribs (capsule chain per side)
  const arch = fortPointArch(geo);
  for (const side of [-1, 1]) {
    for (let i = 0; i < arch.length - 1; i++) {
      const a = f.toWorld(arch[i].s, arch[i].y, side * geo.tCable);
      const b = f.toWorld(arch[i + 1].s, arch[i + 1].y, side * geo.tCable);
      set.add(capsule(a.x, a.y, a.z, b.x, b.y, b.z, 1.6));
    }
  }
  return set;
}

/** Fort Point arch rib centreline samples between pylons S1 and S2. */
function fortPointArch(geo, n = 16) {
  const s0 = G.pylonS1 + 6.5;
  const s1 = G.pylonS2 - 6.5;
  const ySpring = 24;
  const yCrown = geo.roadY((s0 + s1) / 2) - 9.5;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const s = s0 + (s1 - s0) * f;
    pts.push({ s, y: ySpring + (yCrown - ySpring) * (1 - (2 * f - 1) ** 2) });
  }
  return pts;
}

// ------------------------------------------------------------------------------------------
// Traffic lanes
// ------------------------------------------------------------------------------------------
export function goldenGatePaths(geo) {
  // carriageway centrelines (Overture), trimmed to the modelled deck, at road-surface height
  const mk = (list) =>
    Polyline.fromLatLon(list)
      .sample(25)
      .map((q) => ({ q, s: geo.frame.toLocal(q.x, q.z).s }))
      .filter(({ s }) => s >= geo.sSouth + 3 && s <= geo.sNorth - 3)
      .map(({ q, s }) => ({ x: q.x, y: geo.roadY(s) + 0.02, z: q.z }));
  return { lanes: [mk(G.northbound), mk(G.southbound)], speedKmh: 72, lanesPerDirection: 3 };
}

// ------------------------------------------------------------------------------------------
// Visuals
// ------------------------------------------------------------------------------------------

/**
 * Builds the bridge meshes.
 * @returns {{near: THREE.Group, far: THREE.Group, center: THREE.Vector3, radius: number}}
 */
export function* buildGoldenGate(geo, mats, lights, ctx = null) {
  const f = geo.frame;
  const near = new THREE.Group();
  near.name = 'golden-gate-near';
  const far = new THREE.Group();
  far.name = 'golden-gate-far';

  const paint = new MeshBuilder();
  const masonry = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const lat = new MeshBuilder({ lattice: true });
  const cable = new MeshBuilder({ axis: true });
  const glowB = new MeshBuilder();

  // ---------------------------------------------------------------- towers
  for (const sgn of [-1, 1]) buildTower(geo, sgn, paint, masonry, lat, lights);
  yield;

  // ---------------------------------------------------------------- deck
  yield* buildDeck(geo, paint, masonry, road, lat, ctx);
  yield;

  // ---------------------------------------------------------------- cables
  for (const side of [-1, 1]) {
    cable.color(GG_ORANGE).glow(0.05);
    cable.tube(cablePoints(geo, side, 4), G.cableDiameter / 2, 12);
  }

  yield;
  // ---------------------------------------------------------------- suspenders (instanced ropes)
  const ropes = buildSuspenders(geo, mats.ropeOrange);

  // ---------------------------------------------------------------- lights
  deckLights(geo, lights);

  // ---------------------------------------------------------------- assemble (near)
  yield;
  addMesh(near, paint, mats.paint, 'gg-paint', true);
  addMesh(near, masonry, mats.masonry, 'gg-masonry', true);
  addMesh(near, road, mats.road, 'gg-road');
  addMesh(near, lat, mats.lattice, 'gg-lattice');
  addMesh(near, cable, mats.cable, 'gg-cables');
  addMesh(near, glowB, mats.glow, 'gg-glow');
  near.add(ropes);
  yield;

  // ---------------------------------------------------------------- far LOD
  const fp = new MeshBuilder();
  const fm = new MeshBuilder();
  const fl = new MeshBuilder({ lattice: true });
  const fc = new MeshBuilder({ axis: true });
  for (const sgn of [-1, 1]) buildTower(geo, sgn, fp, fm, fl, null, true);
  buildDeckFar(geo, fp, fm, fl);
  for (const side of [-1, 1]) {
    fc.color(GG_ORANGE).glow(0.05);
    fc.tube(cablePoints(geo, side, 16), G.cableDiameter / 2, 6);
  }
  addMesh(far, fp, mats.paint, 'gg-far-paint');
  addMesh(far, fm, mats.masonry, 'gg-far-masonry');
  addMesh(far, fl, mats.lattice, 'gg-far-lattice');
  addMesh(far, fc, mats.cable, 'gg-far-cables');

  const c = f.toWorld(0, 100, 0);
  return { near, far, center: new THREE.Vector3(c.x, c.y, c.z), radius: 1500, nearDist: 2600 };
}

function addMesh(group, builder, material, name, shadows = false) {
  const g = builder.toGeometry();
  if (!g) return null;
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  group.add(m);
  return m;
}

/** Cable centreline points (world) for one side (-1 west, +1 east). step: sample spacing (m). */
function cablePoints(geo, side, step) {
  const f = geo.frame;
  const pts = [];
  const sA = geo.anch.south.s;
  const sB = geo.anch.north.s;
  const pS = G.pylonS2;
  const pN = G.pylonN1;
  const push = (s) => {
    const q = f.toWorld(s, geo.cableY(s), side * geo.cableT(s));
    pts.push([q.x, q.y, q.z]);
  };
  // anchorage -> pylon (straight + splay), pylon -> tower -> tower -> pylon (curves), pylon -> anchorage
  push(sA);
  for (let s = pS; s < pN; s += step) push(s);
  push(pN);
  push(sB);
  return pts;
}

/** One tower (sgn -1 south, +1 north). */
function buildTower(geo, sgn, paint, masonry, lat, lights, simple = false) {
  const f = geo.frame;
  const sc = sgn * geo.sT;
  paint.setMatrix(f.matrix(sc));
  masonry.setMatrix(f.matrix(sc));
  lat.setMatrix(f.matrix(sc));
  // floodlights at the piers and at deck level shine upward: brightest just above the deck
  const glowAt = (y) => (y < 70 ? 0.55 + 0.25 * (y / 70) : 0.25 + 0.75 * Math.exp(-(y - 72) / 95));

  // --- pier (concrete pedestal) + fender / base platform
  masonry.color(0x9d998f).glow(0.25);
  masonry.box(-10.15, -12, -21.1, 10.15, G.pierTop, 21.1);
  // pier cap chamfer
  masonry.color(CONCRETE_DARK);
  masonry.box(-10.6, G.pierTop - 1.2, -21.6, 10.6, G.pierTop - 0.4, 21.6, 'b');
  if (sgn < 0) {
    // south tower: elliptical fender ring filled to a platform ~4.6 m above water
    const ring = [];
    const n = simple ? 20 : 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ring.push([23.5 * Math.cos(a), -45.5 * Math.sin(a)]);
    }
    masonry.color(0x8f8b83).glow(0.1);
    masonry.prism(ring, -14, 4.6, { top: true });
    if (!simple) {
      // fender coping and a darker wet band at the waterline
      const ring2 = ring.map(([x, z]) => [x * 1.012, z * 1.006]);
      masonry.color(0x5e5a53);
      masonry.prism(ring2, -1.2, 1.4, { top: false });
    }
  } else {
    masonry.color(0xa39f96).glow(0.1);
    masonry.box(-15, -12, -28, 15, 3.2, 28);
  }

  // --- legs: stepped cruciform prisms
  for (const side of [-1, 1]) {
    for (const band of G.legBands) {
      const rects = simple ? [band.rects[0], band.rects[band.rects.length - 1]] : band.rects;
      const ring = steppedCross(rects, side * geo.tLeg);
      paint.color(GG_ORANGE).glow(glowAt(band.y0));
      paint.prism(ring, band.y0, band.y1, { top: true, shade: crossShade(ring, rects, side * geo.tLeg) });
    }
    // saddle housing on top of the leg (cable passes through)
    paint.color(ORANGE_DARK).glow(0.5);
    paint.box(-3.4, 225, side * geo.tLeg - 1.8, 3.4, 226.4, side * geo.tLeg + 1.8);
    paint.color(GG_ORANGE);
    paint.loft(
      rectRingST(0, side * geo.tLeg, 3.4, 1.8),
      226.4,
      rectRingST(0, side * geo.tLeg, 2.6, 1.0),
      227.4,
      { top: true },
    );
  }

  // --- portal struts above the deck (Art Deco ribbed covers)
  for (const [y0, y1] of G.strutsAbove) {
    const inner = geo.legInner((y0 + y1) / 2) + 0.25;
    paint.color(GG_ORANGE).glow(glowAt(y0));
    paint.box(-1.9, y0, -inner, 1.9, y1, inner);
    if (simple) continue;
    // cornice bands top and bottom
    paint.color(ORANGE_DARK);
    paint.box(-2.25, y1 - 0.75, -inner, 2.25, y1 - 0.05, inner, 'xX');
    paint.box(-2.25, y0 + 0.05, -inner, 2.25, y0 + 0.75, inner, 'xX');
    // vertical ribs (fluting) on both faces
    paint.color(GG_ORANGE);
    const nr = Math.round((inner * 2) / 1.35);
    for (let i = 0; i < nr; i++) {
      const tc = -inner + ((i + 0.5) * (2 * inner)) / nr;
      if (i % 2 === 1) continue;
      paint.box(1.9, y0 + 0.9, tc - 0.32, 2.12, y1 - 0.9, tc + 0.32, 'xtb');
      paint.box(-2.12, y0 + 0.9, tc - 0.32, -1.9, y1 - 0.9, tc + 0.32, 'Xtb');
    }
    // stepped shoulders where the strut meets each leg
    for (const side of [-1, 1]) {
      const tIn = side * inner;
      const t0 = side > 0 ? tIn - 1.6 : tIn;
      const t1 = side > 0 ? tIn : tIn + 1.6;
      paint.box(-2.3, y0 - 0.8, t0, 2.3, y1 + 0.8, t1);
    }
  }

  // --- below the deck: struts + X bracing + deck-support strut
  paint.color(GG_ORANGE).glow(0.7);
  for (const [y0, y1] of [...G.strutsBelow, [60.5, 62.6]]) {
    const inner = geo.legInner((y0 + y1) / 2) + 0.25;
    paint.box(-1.5, y0, -inner, 1.5, y1, inner);
  }
  // X brace in the plane s = 0 (members 1.5 m in-plane, 2.4 m along the bridge)
  paint.beam([0, 26, -10.05], [0, 50, 10.05], 1.5, 2.4, [1, 0, 0]);
  paint.beam([0, 26, 10.05], [0, 50, -10.05], 1.5, 2.4, [1, 0, 0]);

  paint.setMatrix(null);
  masonry.setMatrix(null);
  lat.setMatrix(null);

  // --- lights: aviation lights on the saddles, mid-tower, floodlight glows at the struts
  if (lights) {
    for (const side of [-1, 1]) {
      for (const sOff of [-3.2, 3.2]) {
        const p = f.toWorld(sc + sOff, 228.2, side * geo.tLeg);
        lights.aviation(p.x, p.y, p.z, { phase: sgn > 0 ? 0 : 0.5, size: 3.2 });
      }
      const m = f.toWorld(sc, 150, side * (geo.tLeg + 4.2));
      lights.add({ x: m.x, y: m.y, z: m.z, color: [1.8, 0.1, 0.05], size: 2.2, period: 0, day: 0.15, minPx: 1.8 });
    }
    // navigation: red on the south fender
    if (sgn < 0) {
      for (const s of [-24, 24]) {
        const p = f.toWorld(sc + s, 6.5, 0);
        lights.add({ x: p.x, y: p.y, z: p.z, color: [1.6, 0.08, 0.04], size: 1.6, period: 2.5, duty: 0.5, day: 0.1, minPx: 1.6 });
      }
    }
  }
}

function rectRingST(sc, tc, hs, ht) {
  return [
    [sc - hs, tc + ht],
    [sc + hs, tc + ht],
    [sc + hs, tc - ht],
    [sc - hs, tc - ht],
  ];
}

/** Deck cross-section along the path. */
function* buildDeck(geo, paint, masonry, road, lat, ctx) {
  const f = geo.frame;
  const d = geo.deck;
  const path = geo.path;
  const step = G.suspenderSpacing / 4; // 3.81 m samples (panel points every 2 samples)
  const samples = path.sample(step);
  // station s of each sample
  for (const q of samples) {
    const loc = f.toLocal(q.x, q.z);
    q.s = loc.s;
    q.y = geo.roadY(loc.s);
    q.rx = -q.tz; // right unit vector (world)
    q.rz = q.tx;
  }
  const at = (q, t, dy) => [q.x + q.rx * t, q.y + dy, q.z + q.rz * t];
  const sP = Math.abs(G.pylonN1);
  const inTower = (s) => Math.abs(Math.abs(s) - geo.sT) < 7.4;
  const suspended = (s) => Math.abs(s) <= sP - 6.5 && !inTower(s);
  const onArch = (s) => s > G.pylonS1 + 6.5 && s < G.pylonS2 - 6.5;
  const halfAt = (s) => {
    if (Math.abs(s) < 1110) return d.edge;
    const i = Math.round((s - geo.sSouth) / 10);
    return geo.pathHalf[Math.min(geo.pathHalf.length - 1, Math.max(0, i))];
  };

  // ribbon helper: quad strips between consecutive samples
  const strip = (b, filter, t0, t1, dy0, dy1, color, opts = {}) => {
    b.color(color).glow(opts.glow ?? 0.15);
    if (opts.lattice) b.lattice(...opts.lattice);
    for (let i = 0; i < samples.length - 1; i++) {
      const A = samples[i];
      const B = samples[i + 1];
      if (!filter((A.s + B.s) / 2)) continue;
      const ta0 = typeof t0 === 'function' ? t0(A.s) : t0;
      const ta1 = typeof t1 === 'function' ? t1(A.s) : t1;
      const tb0 = typeof t0 === 'function' ? t0(B.s) : t0;
      const tb1 = typeof t1 === 'function' ? t1(B.s) : t1;
      const uA = opts.uFromS ? A.s + 10668 : A.S;
      const uB = opts.uFromS ? B.s + 10668 : B.S;
      if (opts.vertical) {
        // vertical wall at t0 (t1 ignored), from dy0 to dy1, facing +t (and -t: double-sided lattice)
        const p0 = at(A, ta0, dy0);
        const p1 = at(B, tb0, dy0);
        const p2 = at(B, tb0, dy1);
        const p3 = at(A, ta0, dy1);
        const n = opts.normalSign ?? 1;
        const vi = (p, u, v) => b.vert(p[0], p[1], p[2], A.rx * n, 0, A.rz * n, u, v);
        const vv = opts.v0 ?? 0;
        const a = vi(p0, uA, vv);
        const bb = vi(p1, uB, vv);
        const c = vi(p2, uB, vv + (dy1 - dy0));
        const dd = vi(p3, uA, vv + (dy1 - dy0));
        if (n > 0) b.quadIdx(a, bb, c, dd);
        else b.quadIdx(a, dd, c, bb);
      } else {
        // horizontal surface at dy0 (up) between t0 and t1; uv = (along, lateral)
        const p0 = at(A, ta0, dy0);
        const p1 = at(A, ta1, dy0);
        const p2 = at(B, tb1, dy0);
        const p3 = at(B, tb0, dy0);
        const up = opts.down ? -1 : 1;
        const a = b.vert(p0[0], p0[1], p0[2], 0, up, 0, uA, ta0);
        const bb = b.vert(p1[0], p1[1], p1[2], 0, up, 0, uA, ta1);
        const c = b.vert(p2[0], p2[1], p2[2], 0, up, 0, uB, tb1);
        const dd = b.vert(p3[0], p3[1], p3[2], 0, up, 0, uB, tb0);
        // t increases to the right of travel (+s); seen from above CCW order: p0 -> p1 -> p2 -> p3
        if (up > 0) b.quadIdx(a, bb, c, dd);
        else b.quadIdx(a, dd, c, bb);
      }
    }
  };
  // box-section strip (e.g. chords, curbs): t range x dy range, 4 faces
  const boxStrip = (b, filter, t0, t1, dy0, dy1, color, glow = 0.15) => {
    strip(b, filter, t0, t1, dy1, dy1, color, { glow });
    strip(b, filter, t0, t1, dy0, dy0, color, { glow, down: true });
    strip(b, filter, t1, t1, dy0, dy1, color, { glow, vertical: true, normalSign: 1 });
    strip(b, filter, t0, t0, dy0, dy1, color, { glow, vertical: true, normalSign: -1 });
  };
  const all = () => true;
  const notTower = (s) => !inTower(s);

  // --- road surface (6 lanes, movable median barrier)
  road.lattice(3.15, 3, 2, 50.3);
  strip(road, all, (s) => -Math.min(d.halfRoad, halfAt(s) - 4.9), (s) => Math.min(d.halfRoad, halfAt(s) - 4.9), 0, 0, ASPHALT, {
    glow: 0,
  });
  // on the approaches the carriageways separate: fill the gap as extra paved area
  strip(masonry, (s) => Math.abs(s) >= 1110, (s) => -halfAt(s) + 4.9, (s) => -d.halfRoad, 0, 0, ASPHALT, { glow: 0 });
  strip(masonry, (s) => Math.abs(s) >= 1110, (s) => d.halfRoad, (s) => halfAt(s) - 4.9, 0, 0, ASPHALT, { glow: 0 });
  // deck slab underside
  strip(masonry, notTower, (s) => -halfAt(s) + 0.9, (s) => halfAt(s) - 0.9, -0.4, -0.4, 0x4d4a45, { down: true, glow: 0.05 });
  strip(masonry, inTower, -9.9, 9.9, -0.4, -0.4, 0x4d4a45, { down: true, glow: 0.05 });
  strip(masonry, inTower, -9.9, -9.9, -0.4, 0.0, 0x6f6a62, { vertical: true, normalSign: -1 });
  strip(masonry, inTower, 9.9, 9.9, -0.4, 0.0, 0x6f6a62, { vertical: true, normalSign: 1 });

  yield;
  // --- median barrier, curbs, sidewalks
  boxStrip(masonry, all, -0.3, 0.3, 0, 0.82, BARRIER, 0.2);
  for (const side of [-1, 1]) {
    yield;
    const tIn = (s) => side * Math.min(d.halfRoad, halfAt(s) - 4.9);
    const tOut = (s) => side * (halfAt(s) - 1.25);
    const lo = side > 0 ? tIn : tOut;
    const hi = side > 0 ? tOut : tIn;
    strip(masonry, notTower, lo, hi, 0.2, 0.2, SIDEWALK, { glow: 0.2 });
    // curb face
    strip(masonry, notTower, tIn, tIn, 0, 0.2, 0xb8b3a9, { vertical: true, normalSign: -side, glow: 0.2 });
    // outer edge fascia (deck edge beam)
    strip(paint, notTower, (s) => side * halfAt(s), (s) => side * halfAt(s), -0.4, 0.2, GG_ORANGE, {
      vertical: true,
      normalSign: side,
      glow: 0.3,
    });
    const oa = (s) => side * (halfAt(s) - 1.25);
    const ob = (s) => side * halfAt(s);
    strip(masonry, notTower, side > 0 ? oa : ob, side > 0 ? ob : oa, 0.2, 0.2, SIDEWALK, { glow: 0.2 });
    // railing: see-through slats (lattice pattern 2) + top rail
    strip(lat, notTower, (s) => side * (halfAt(s) - 0.95), 0, 0.2, 1.45, GG_ORANGE, {
      vertical: true,
      normalSign: side,
      lattice: [0.33, 1.25, 0.075, 2],
      glow: 0.35,
    });
    const ra = (s) => side * (halfAt(s) - 1.07);
    const rb = (s) => side * (halfAt(s) - 0.83);
    boxStrip(paint, notTower, side > 0 ? ra : rb, side > 0 ? rb : ra, 1.4, 1.55, GG_ORANGE, 0.35);
  }

  yield;
  // --- stiffening trusses (suspended spans): chords as box strips, web as lattice planes
  for (const side of [-1, 1]) {
    const tc = side * d.trussT;
    const hw = d.chordW / 2;
    const top = d.topChord;
    const bot = d.bottomChord;
    const hh = d.chordH / 2;
    boxStrip(paint, suspended, tc - hw, tc + hw, top - hh, top + hh, GG_ORANGE, 0.14);
    boxStrip(paint, suspended, tc - hw, tc + hw, bot - hh, bot + hh, GG_ORANGE, 0.1);
    for (const face of [-1, 1]) {
      strip(lat, suspended, tc + face * 0.42, 0, bot, top, GG_ORANGE, {
        vertical: true,
        normalSign: face,
        lattice: [7.62, top - bot, 0.62, 0],
        glow: 0.12,
        v0: 0,
        uFromS: true,
      });
    }
  }
  yield;
  // physical suicide-deterrent net (2024): stainless mesh ~6 m below the sidewalks, 6 m wide,
  // on steel support arms every 15.24 m (suspended spans only)
  lat.color(0x9ba1a4).glow(0.05).lattice(0.9, 6.1, 0.07, 1);
  for (let i = 0; i < samples.length - 1; i++) {
    const A = samples[i];
    const B = samples[i + 1];
    if (!suspended((A.s + B.s) / 2)) continue;
    for (const side of [-1, 1]) {
      const pts = [
        [A, 14.6, 0],
        [B, 14.6, 0],
        [B, 20.7, 6.1],
        [A, 20.7, 6.1],
      ].map(([q, t, v]) => ({ p: at(q, side * t, -6.1 - v * 0.08), u: q.s + 10668, v }));
      const ids = pts.map(({ p, u, v }) => lat.vert(p[0], p[1], p[2], 0, 1, 0, u, v));
      if (side > 0) lat.quadIdx(ids[0], ids[3], ids[2], ids[1]);
      else lat.quadIdx(ids[0], ids[1], ids[2], ids[3]);
    }
  }
  paint.color(0x8d9396).glow(0.05);
  for (let i = 0; i < samples.length; i += 4) {
    const q = samples[i];
    if (!suspended(q.s)) continue;
    for (const side of [-1, 1]) {
      paint.beam(at(q, side * 14.2, d.bottomChord + 0.2), at(q, side * 20.8, -6.1 - 0.5), 0.18, 0.25, [0, 1, 0]);
    }
  }
  yield;
  // floor beams + bottom lateral bracing (every panel point / 15.24 m module)
  paint.color(ORANGE_SHADE).glow(0.2);
  for (let i = 0; i < samples.length; i += 2) {
    const q = samples[i];
    if (!suspended(q.s)) continue;
    const a = at(q, -d.trussT + 0.4, -1.3);
    const b = at(q, d.trussT - 0.4, -1.3);
    paint.beam(a, b, 0.55, 1.6, [0, 1, 0]);
  }
  paint.color(ORANGE_DARK);
  for (let i = 0; i + 4 < samples.length; i += 4) {
    const A = samples[i];
    const B = samples[i + 4];
    if (!suspended(A.s) || !suspended(B.s)) continue;
    const yb = d.bottomChord;
    paint.beam(at(A, -d.trussT + 0.5, yb), at(B, d.trussT - 0.5, yb), 0.45, 0.4, [0, 1, 0], true);
    paint.beam(at(A, d.trussT - 0.5, yb), at(B, -d.trussT + 0.5, yb), 0.45, 0.4, [0, 1, 0], true);
  }

  yield;
  // --- Art Deco lamp standards on both curbs (aligned with the road shader's light pools)
  paint.color(GG_ORANGE).glow(0.3);
  for (let S = 50.3; S < path.length - 5; S += 50.3) {
    const q = path.at(S);
    const s = f.toLocal(q.x, q.z).s;
    if (Math.abs(Math.abs(s) - geo.sT) < 12) continue;
    const ry = geo.roadY(s);
    for (const side of [-1, 1]) {
      const fr = new Frame(q.x, q.z, q.tx, q.tz);
      paint.setMatrix(fr.matrix(0, ry, side * 9.62));
      paint.box(-0.35, 0.0, -0.35, 0.35, 0.6, 0.35); // base
      paint.box(-0.12, 0.6, -0.12, 0.12, 7.6, 0.12); // fluted pole
      paint.box(-0.1, 7.45, side > 0 ? -1.3 : -0.1, 0.1, 7.6, side > 0 ? 0.1 : 1.3); // arm over the road
      paint.color(0x2b2b2b).glow(0);
      paint.box(-0.28, 7.25, side > 0 ? -1.55 : 0.85, 0.28, 7.5, side > 0 ? -0.85 : 1.55); // luminaire
      paint.color(GG_ORANGE).glow(0.3);
    }
  }
  paint.setMatrix(null);
  yield;

  // --- walkway around the tower legs (sidewalk detours outside the legs)
  for (const sgn of [-1, 1]) {
    const sc = sgn * geo.sT;
    masonry.setMatrix(f.matrix(sc, geo.roadY(sc)));
    paint.setMatrix(f.matrix(sc, geo.roadY(sc)));
    lat.setMatrix(f.matrix(sc, geo.roadY(sc)));
    for (const side of [-1, 1]) {
      const t0 = side * (geo.tLeg + 4.0);
      const t1 = side * (geo.tLeg + 6.2);
      masonry.color(SIDEWALK).glow(0.3);
      masonry.box(-9.5, -0.6, Math.min(t0, t1), 9.5, 0.2, Math.max(t0, t1));
      // connectors from the regular sidewalk out to the detour
      for (const sEnd of [-9.5, 7.6]) {
        masonry.box(sEnd, -0.6, Math.min(side * 9.8, t1), sEnd + 1.9, 0.2, Math.max(side * 9.8, t1));
      }
      paint.color(GG_ORANGE).glow(0.35);
      paint.box(-9.5, 1.35, side > 0 ? t1 - 0.12 : t1, 9.5, 1.5, side > 0 ? t1 : t1 + 0.12);
      lat.color(GG_ORANGE).lattice(0.33, 1.2, 0.075, 2).glow(0.35);
      lat.quad([-9.5, 0.2, t1], [9.5, 0.2, t1], [9.5, 1.4, t1], [-9.5, 1.4, t1]);
    }
    masonry.setMatrix(null);
    paint.setMatrix(null);
    lat.setMatrix(null);
  }

  // --- pylons S1, S2, N1 (concrete) with Art Deco stepped tops
  for (const [s0, name] of [
    [G.pylonS1, 'S1'],
    [G.pylonS2, 'S2'],
    [G.pylonN1, 'N1'],
  ]) {
    const q = f.toWorld(s0, 0, geo.tCenter(s0));
    const ry = geo.roadY(s0);
    const g0 = Math.min(groundAt(ctx, q.x, q.z, name === 'N1' ? 20 : 8), ry - 20) - 6;
    const tcen = f.toLocal(q.x, q.z).t;
    masonry.setMatrix(f.matrix(s0, 0, tcen));
    masonry.color(0xa39e93).glow(0.18);
    masonry.box(-6.5, g0, -17.5, 6.5, ry - 0.5, 17.5);
    for (const side of [-1, 1]) {
      const tA = side * 14.8;
      const tB = side * 17.8;
      masonry.box(-6.5, ry - 0.5, Math.min(tA, tB), 6.5, ry + 6.5, Math.max(tA, tB));
      masonry.box(-5.3, ry + 6.5, Math.min(tA, tB) + 0.5, 5.3, ry + 8.3, Math.max(tA, tB) - 0.5);
      masonry.box(-3.6, ry + 8.3, Math.min(tA, tB) + 0.9, 3.6, ry + 9.5, Math.max(tA, tB) - 0.9);
      // vertical recessed panels on the pylon faces
      masonry.color(0x958f84);
      for (const sf of [-1, 1]) {
        for (const tt of [-12, -6, 0, 6, 12]) {
          masonry.box(sf * 6.5 - 0.2, g0 + 6, tt - 1.2, sf * 6.5 + 0.2, ry - 4, tt + 1.2, 'tb');
        }
      }
      masonry.color(0xa39e93);
    }
    masonry.setMatrix(null);
  }

  // --- anchorage housings
  for (const a of [geo.anch.south, geo.anch.north]) {
    const q = f.toWorld(a.s, 0, geo.tCenter(a.s));
    const ry = geo.roadY(a.s);
    const g0 = Math.min(groundAt(ctx, q.x, q.z, 25), ry - 12) - 6;
    const tcen = f.toLocal(q.x, q.z).t;
    masonry.setMatrix(f.matrix(a.s, 0, tcen));
    masonry.color(0xa29d92).glow(0.12);
    masonry.box(-32, g0, -22, 32, ry - 0.6, 22);
    // vertical Art Deco pilasters and a weathered base course
    masonry.color(0x938d82);
    for (const sf of [-1, 1]) for (let tt = -18; tt <= 18; tt += 6) masonry.box(sf * 32 - 0.35, g0 + 4, tt - 1, sf * 32 + 0.35, ry - 5, tt + 1, 'tb');
    for (const tf of [-1, 1]) for (let ss = -28; ss <= 28; ss += 7) masonry.box(ss - 1, g0 + 4, tf * 22 - 0.35, ss + 1, ry - 5, tf * 22 + 0.35, 'tb');
    masonry.color(0x7f7a70);
    masonry.box(-32.4, g0, -22.4, 32.4, g0 + 4, 22.4, 'b');
    masonry.color(0x9a9489);
    masonry.box(-33, ry - 4.5, -23, 33, ry - 0.6, 23, 'b');
    // stepped buttresses
    for (const sf of [-1, 1]) {
      masonry.box(sf * 32 - (sf > 0 ? 0 : 3), g0, -18, sf * 32 + (sf > 0 ? 3 : 0), ry - 8, 18);
    }
    masonry.setMatrix(null);
  }

  yield;
  // --- Fort Point arch (steel ribs + spandrel posts)
  const arch = fortPointArch(geo, 24);
  for (const side of [-1, 1]) {
    const tq = side * geo.tCable;
    paint.color(GG_ORANGE).glow(0.6);
    for (let i = 0; i < arch.length - 1; i++) {
      const A = arch[i];
      const B = arch[i + 1];
      const pa = f.toWorld(A.s, A.y, tq + geo.tCenter(A.s));
      const pb = f.toWorld(B.s, B.y, tq + geo.tCenter(B.s));
      paint.beam([pa.x, pa.y, pa.z], [pb.x, pb.y, pb.z], 1.4, 3.0, null);
    }
    // spandrel posts
    for (let s = G.pylonS1 + 12; s < G.pylonS2 - 8; s += 7.62) {
      const fArc = (s - (G.pylonS1 + 6.5)) / (G.pylonS2 - 6.5 - (G.pylonS1 + 6.5));
      const ya = 24 + (geo.roadY(-1040) - 9.5 - 24) * (1 - (2 * fArc - 1) ** 2);
      const top = geo.roadY(s) - 1.2;
      if (top - ya < 1) continue;
      const pa = f.toWorld(s, ya, tq + geo.tCenter(s));
      const pb = f.toWorld(s, top, tq + geo.tCenter(s));
      paint.beam([pa.x, pa.y, pa.z], [pb.x, pb.y, pb.z], 0.7, 0.9, [f.ux, 0, f.uz]);
    }
  }
  // arch-span deck girders (plate girders under the road)
  const archZone = (s) => onArch(s) || (s > G.pylonS1 - 6.5 && s < G.pylonS2 + 6.5);
  for (const side of [-1, 1]) {
    boxStrip(paint, archZone, side * d.trussT - 0.5, side * d.trussT + 0.5, -3.4, -0.4, GG_ORANGE, 0.5);
  }

  yield;
  // --- approach viaducts (south of S1 and north of N1): steel girders on braced steel bents
  const approach = (s) => s < G.pylonS1 - 6.5 || s > G.pylonN1 + 6.5;
  for (const side of [-1, 1]) {
    boxStrip(paint, approach, (s) => side * (halfAt(s) - 3.0) - 0.5, (s) => side * (halfAt(s) - 3.0) + 0.5, -4.2, -0.4, GG_ORANGE, 0.4);
  }
  boxStrip(paint, approach, -0.5, 0.5, -3.6, -0.4, ORANGE_DARK, 0.3);
  yield;
  const bentStations = [];
  // bents every 45 m of path length on the approaches (south of S1, north of the anchorage)
  for (let S = 20; S < path.length - 15; S += 45) {
    const q = path.at(S);
    const s = f.toLocal(q.x, q.z).s;
    if (s < G.pylonS1 - 30 || s > geo.anch.north.s + 55) bentStations.push({ S, s, q });
  }
  for (const { s, q } of bentStations) {
    const ry = geo.roadY(s);
    const hw = halfAt(s) - 3.0;
    const g0 = groundAt(ctx, q.x, q.z, 30);
    const base = Math.min(g0, ry - 6) - 3;
    // bent frame in its own local frame (along the path tangent, t across) at the path point
    const fr = new Frame(q.x, q.z, q.tx, q.tz).matrix();
    paint.setMatrix(fr);
    lat.setMatrix(fr);
    paint.color(GG_ORANGE).glow(0.4);
    for (const side of [-1, 1]) {
      paint.box(-1.2, base, side * hw - 1.2, 1.2, ry - 4.2, side * hw + 1.2);
    }
    paint.box(-1.4, ry - 5.6, -hw - 1.4, 1.4, ry - 4.2, hw + 1.4);
    const hgt = ry - 5.6 - base;
    if (hgt > 8) {
      lat.color(GG_ORANGE).lattice(Math.min(hgt / 2, 16), 2 * hw, 0.7, 1).glow(0.4);
      // X-braced panel between the columns (lattice, plane s = 0); uv u = height, v = across
      const b0 = lat.vert(0, base, -hw, 1, 0, 0, 0, 0);
      const b1 = lat.vert(0, base, hw, 1, 0, 0, 0, 2 * hw);
      const b2 = lat.vert(0, ry - 5.6, hw, 1, 0, 0, hgt, 2 * hw);
      const b3 = lat.vert(0, ry - 5.6, -hw, 1, 0, 0, hgt, 0);
      lat.quadIdx(b0, b3, b2, b1);
    }
    paint.setMatrix(null);
    lat.setMatrix(null);
  }
}

/** Simplified deck for the far LOD. */
function buildDeckFar(geo, paint, masonry, lat) {
  const f = geo.frame;
  const d = geo.deck;
  const samples = geo.path.sample(20);
  for (const q of samples) {
    const loc = f.toLocal(q.x, q.z);
    q.s = loc.s;
    q.y = geo.roadY(loc.s);
    q.rx = -q.tz;
    q.rz = q.tx;
  }
  const at = (q, t, dy) => [q.x + q.rx * t, q.y + dy, q.z + q.rz * t];
  const sP = Math.abs(G.pylonN1);
  for (let i = 0; i < samples.length - 1; i++) {
    const A = samples[i];
    const B = samples[i + 1];
    const susp = Math.abs(A.s) < sP && Math.abs(B.s) < sP;
    const depth = susp ? -d.bottomChord + 0.55 : 4.2;
    // top surface
    masonry.color(0x55565a).glow(0.1);
    const q0 = at(A, -d.edge, 0.2);
    const q1 = at(A, d.edge, 0.2);
    const q2 = at(B, d.edge, 0.2);
    const q3 = at(B, -d.edge, 0.2);
    const a = masonry.vert(...q0, 0, 1, 0);
    const b = masonry.vert(...q1, 0, 1, 0);
    const c = masonry.vert(...q2, 0, 1, 0);
    const dd = masonry.vert(...q3, 0, 1, 0);
    masonry.quadIdx(a, b, c, dd);
    // bottom
    const w0 = at(A, -d.edge, -depth);
    const w1 = at(A, d.edge, -depth);
    const w2 = at(B, d.edge, -depth);
    const w3 = at(B, -d.edge, -depth);
    paint.color(ORANGE_DARK).glow(0.2);
    const e0 = paint.vert(...w0, 0, -1, 0);
    const e1 = paint.vert(...w1, 0, -1, 0);
    const e2 = paint.vert(...w2, 0, -1, 0);
    const e3 = paint.vert(...w3, 0, -1, 0);
    paint.quadIdx(e0, e3, e2, e1);
    // sides: truss as lattice where suspended, solid girder elsewhere
    for (const side of [-1, 1]) {
      const tt = side * d.edge;
      const s0 = at(A, tt, -depth);
      const s1 = at(B, tt, -depth);
      const s2 = at(B, tt, 1.4);
      const s3 = at(A, tt, 1.4);
      const tgt = susp ? lat : paint;
      tgt.color(GG_ORANGE).glow(0.3);
      if (susp) tgt.lattice(7.62, depth + 1.4, 0.62, 0);
      const nx = A.rx * side;
      const nz = A.rz * side;
      const i0 = tgt.vert(...s0, nx, 0, nz, A.S, 0);
      const i1 = tgt.vert(...s1, nx, 0, nz, B.S, 0);
      const i2 = tgt.vert(...s2, nx, 0, nz, B.S, depth + 1.4);
      const i3 = tgt.vert(...s3, nx, 0, nz, A.S, depth + 1.4);
      if (side > 0) tgt.quadIdx(i0, i1, i2, i3);
      else tgt.quadIdx(i0, i3, i2, i1);
    }
  }
  // suspender "curtain": slatted lattice between the deck and the cable (per side)
  for (const side of [-1, 1]) {
    lat.color(GG_ORANGE).glow(0.25).lattice(G.suspenderSpacing, 1e4, 0.16, 2);
    const segs = [];
    for (let s = -geo.sT; s <= geo.sT; s += 15.24) segs.push(s);
    for (let s = -geo.sT - 15.24; s >= G.pylonS2; s -= 15.24) segs.unshift(s);
    for (let s = geo.sT + 15.24; s <= G.pylonN1; s += 15.24) segs.push(s);
    for (let i = 0; i < segs.length - 1; i++) {
      const sa = segs[i];
      const sb = segs[i + 1];
      if (Math.abs(Math.abs((sa + sb) / 2) - geo.sT) < 8) continue;
      const t = side * geo.tCable;
      const ya0 = geo.roadY(sa) + 1.4;
      const yb0 = geo.roadY(sb) + 1.4;
      const ya1 = geo.cableY(sa);
      const yb1 = geo.cableY(sb);
      if (ya1 - ya0 < 0.5 && yb1 - yb0 < 0.5) continue;
      const p0 = f.toWorld(sa, ya0, t);
      const p1 = f.toWorld(sb, yb0, t);
      const p2 = f.toWorld(sb, yb1, t);
      const p3 = f.toWorld(sa, ya1, t);
      const u0 = sa + 7.62 - 0.08; // slats centred on the stations
      const n = [f.rx * side, 0, f.rz * side];
      const a = lat.vert(p0.x, p0.y, p0.z, ...n, u0, 0);
      const b = lat.vert(p1.x, p1.y, p1.z, ...n, u0 + (sb - sa), 0);
      const c = lat.vert(p2.x, p2.y, p2.z, ...n, u0 + (sb - sa), yb1 - yb0);
      const dd = lat.vert(p3.x, p3.y, p3.z, ...n, u0, ya1 - ya0);
      if (side > 0) lat.quadIdx(a, b, c, dd);
      else lat.quadIdx(a, dd, c, b);
    }
  }
}

/** Instanced suspender ropes (pairs) for the near LOD. */
function buildSuspenders(geo, material) {
  const f = geo.frame;
  const list = [];
  for (const s0 of geo.stations) {
    if (Math.abs(Math.abs(s0) - geo.sT) < 5) continue;
    const yBot = geo.roadY(s0) + 0.9;
    const yTop = geo.cableY(s0) - G.cableDiameter / 2 + 0.05;
    if (yTop - yBot < 0.3) continue;
    for (const side of [-1, 1]) {
      for (const ds of [-0.28, 0.28]) list.push({ s: s0 + ds, t: side * geo.tCable, y0: yBot, y1: yTop });
    }
  }
  const geom = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  geom.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geom, material, list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pos = new THREE.Vector3();
  list.forEach((r, i) => {
    const p = f.toWorld(r.s, r.y0, r.t);
    pos.set(p.x, p.y, p.z);
    sc.set(0.034, r.y1 - r.y0, 0.034);
    m.compose(pos, q, sc);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = 'gg-suspenders';
  mesh.frustumCulled = true;
  return mesh;
}

/** Deck lamps, mid-span navigation lights. */
function deckLights(geo, lights) {
  if (!lights) return;
  const f = geo.frame;
  const path = geo.path;
  for (let S = 50.3; S < path.length - 5; S += 50.3) {
    const q = path.at(S);
    const loc = f.toLocal(q.x, q.z);
    if (Math.abs(Math.abs(loc.s) - geo.sT) < 12) continue;
    const ry = geo.roadY(loc.s);
    for (const side of [-1, 1]) {
      const t = side * 8.4;
      const p = { x: q.x - q.tz * t, z: q.z + q.tx * t };
      lights.add({ x: p.x, y: ry + 7.1, z: p.z, color: [1.9, 1.0, 0.42], size: 3.2, day: 0.0, minPx: 1.4 });
    }
  }
  // mid-span navigation lights under the deck (green centre, white either side)
  const g = f.toWorld(0, geo.roadY(0) - 9.3, 0);
  lights.add({ x: g.x, y: g.y, z: g.z, color: [0.25, 1.6, 0.45], size: 2.2, day: 0.1, minPx: 1.8 });
  for (const t of [-13, 13]) {
    const w = f.toWorld(0, geo.roadY(0) - 9.3, t);
    lights.add({ x: w.x, y: w.y, z: w.z, color: [1.5, 1.45, 1.35], size: 1.8, day: 0.05, minPx: 1.5 });
  }
  // floodlight glows at the tower bases (warm)
  for (const sgn of [-1, 1]) {
    for (const t of [-24, 24]) {
      const p = f.toWorld(sgn * geo.sT + sgn * 12, geo.roadY(sgn * geo.sT) + 1.5, t);
      lights.add({ x: p.x, y: p.y, z: p.z, color: [1.4, 1.0, 0.6], size: 5, day: 0.0, minPx: 1.2 });
    }
  }
}

/** Landmark list entry. */
export function goldenGateInfo(geo) {
  const f = geo.frame;
  const c = f.toWorld(0, 0, 0);
  const axis = ((Math.atan2(f.ux, -f.uz) * 180) / Math.PI + 360) % 360; // bearing S tower -> N tower
  const bottom = geo.roadY(0) + geo.deck.bottomChord - geo.deck.chordH / 2;
  return {
    x: c.x,
    y: 0,
    z: c.z,
    height: G.towerHeight,
    axisHeadingDeg: axis,
    deckY: geo.roadY(0),
    towers: [-1, 1].map((sg) => {
      const p = f.toWorld(sg * geo.sT, 0, 0);
      return { x: p.x, z: p.z, top: G.towerHeight };
    }),
    /** Mission helper: centre of the navigable gap under mid-span; fly through along headingDeg (or its reciprocal). */
    flyUnder: [{ x: c.x, y: Math.round(bottom / 2), z: c.z, headingDeg: (axis + 90) % 360, maxY: bottom, halfWidth: 600 }],
  };
}
