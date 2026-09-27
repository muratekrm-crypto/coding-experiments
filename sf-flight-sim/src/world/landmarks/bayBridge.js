// San Francisco–Oakland Bay Bridge.
//  West crossing (1936): two back-to-back suspension bridges (main spans 704 m) sharing the
//  central anchorage W4; X-braced towers W2, W3, W5, W6; double-deck stiffening truss (upper deck
//  westbound, lower deck eastbound); Rincon Hill approach; Yerba Buena Island tunnel portals;
//  "The Bay Lights" LEDs on the suspenders and necklace lights on the main cables.
//  East span (2013): self-anchored suspension span with a single 160 m white tower and two
//  parallel box-girder decks, then the concrete skyway to the Oakland touchdown.
//
// West span frame: origin at the central anchorage W4, s toward Yerba Buena Island.
import * as THREE from 'three';
import { BAY_BRIDGE as B } from './refData.js';
import { Frame, Polyline, pchip, toXZ, groundAt } from './lib/frame.js';
import { MeshBuilder, roundedRectRing } from './lib/builder.js';
import { PathStrips } from './lib/deck.js';
import { ShapeSet, obb, capsule, deckTest } from './lib/collide.js';
import { LIGHT, createBayLights } from './lib/lights.js';

const STEEL = 0x8c9396; // west span paint (silver grey)
const STEEL_DARK = 0x5f6568;
const STEEL_SHADE = 0x4a4f52;
const CONCRETE = 0xb2ada2;
const WHITE = 0xe3e3dd; // east span
const ASPHALT = 0x3b3c3f;

// ------------------------------------------------------------------------------------------
// Geometry description
// ------------------------------------------------------------------------------------------
export function bayBridgeGeometry(ctx = null) {
  const W2 = toXZ(B.towers.W2);
  const W6 = toXZ(B.towers.W6);
  const frame = Frame.between(W2, W6); // origin ≈ W4
  const st = (ll) => frame.toLocal(toXZ(ll).x, toXZ(ll).z).s;
  const S = {
    anchSF: st(B.anchorageSF),
    W1: st(B.bentW1),
    W2: st(B.towers.W2),
    W3: st(B.towers.W3),
    W4: st(B.centerAnchorage),
    W5: st(B.towers.W5),
    W6: st(B.towers.W6),
    ybi: st(B.anchorageYBI),
    portal: st(B.tunnelWest),
  };
  const midA = (S.W2 + S.W3) / 2;
  const midB = (S.W5 + S.W6) / 2;
  const upper = pchip([
    [S.anchSF, 45],
    [S.W1, 57],
    [S.W2, 68],
    [midA, 77.5],
    [S.W3, 74.5],
    [S.W4, 73],
    [S.W5, 74.5],
    [midB, 77.5],
    [S.W6, 70.5],
    [S.ybi, 63.5],
    [S.portal, 62],
  ]);
  const deckGap = 7.6; // upper road -> lower road
  const truss = { top: -0.3, bottom: -9.6 }; // chord centres relative to the upper road
  const tCable = 10.06; // 66 ft between cable planes
  const ySaddle = 157.5;
  // main-span cables: low point 3.5 m above the upper road at mid-span
  const yLowA = upper(midA) + 3.5;
  const half = (S.W3 - S.W2) / 2;
  const k = (2 * (ySaddle - yLowA)) / (half * half);
  const sideCable = (s0, s1, y1) => {
    // from the saddle at s0 toward s1 (either direction) ending at height y1, curvature k
    const dEnd = Math.abs(s1 - s0);
    const m = (y1 - ySaddle - (k * dEnd * dEnd) / 2) / dEnd;
    return (s) => {
      const d = Math.min(Math.abs(s - s0), dEnd);
      return ySaddle + m * d + (k * d * d) / 2;
    };
  };
  const yW1 = upper(S.W1) + 20;
  const yW4 = 88;
  const yYBI = 72;
  const spans = [
    { a: S.anchSF, b: S.W1, fn: (s) => 43 + ((yW1 - 43) * (s - S.anchSF)) / (S.W1 - S.anchSF), suspended: false },
    { a: S.W1, b: S.W2, fn: sideCable(S.W2, S.W1, yW1), suspended: true },
    { a: S.W2, b: S.W3, fn: (s) => yLowA + k * 0.5 * (s - midA) ** 2, suspended: true },
    { a: S.W3, b: S.W4 - 22, fn: sideCable(S.W3, S.W4 - 22, yW4), suspended: true },
    { a: S.W4 + 22, b: S.W5, fn: sideCable(S.W5, S.W4 + 22, yW4), suspended: true },
    { a: S.W5, b: S.W6, fn: (s) => yLowA + k * 0.5 * (s - midB) ** 2, suspended: true },
    { a: S.W6, b: S.ybi, fn: sideCable(S.W6, S.ybi, yYBI), suspended: true },
  ];
  const cableY = (s) => {
    for (const sp of spans) if (s >= sp.a - 1e-6 && s <= sp.b + 1e-6) return sp.fn(s);
    return NaN;
  };

  // Rincon Hill approach polyline (2nd St -> SF anchorage), elevation 20 -> 45
  const rincon = Polyline.fromLatLon([...B.rinconApproach, B.anchorageSF]);
  const rinconY = (S2) => 20 + (upper(S.anchSF) - 20) * THREE.MathUtils.smoothstep(S2 / rincon.length, 0, 1);

  // --- east span
  const T = toXZ(B.sasTower);
  const eb = new Polyline([toXZ(B.tunnelEast), ...Polyline.fromLatLon(B.eastbound).p]);
  const wb = new Polyline([toXZ(B.tunnelEast), ...Polyline.fromLatLon(B.westbound).reversed().p]);
  const ebTower = eb.project(T.x, T.z);
  const wbTower = wb.project(T.x, T.z);
  const qT = eb.at(ebTower);
  const sas = new Frame(T.x, T.z, qT.tx, qT.tz);
  const sasW = -180; // west end (pier W2, cable loop)
  const sasE = 385; // east end (pier E2, cable anchorage)
  const ySas = 55; // road at the tower
  const eastY = (S2, towerS) => {
    const d = S2 - towerS;
    if (d <= sasW) return pchip([[-towerS, 54.5], [sasW, ySas]])(d) ; // from the tunnel portal
    if (d <= sasE) return ySas - 0.004 * (d - sasW);
    const s0 = sasE;
    const y0 = ySas - 0.004 * (sasE - sasW);
    const end = (S2 - towerS - s0) / (eb.length - towerS - s0);
    return y0 + (7 - y0) * THREE.MathUtils.smoothstep(end, 0, 1.0) * 1.0;
  };
  const ebY = (S2) => eastY(S2, ebTower);
  const wbPortal = pchip([
    [0, 62],
    [wbTower + sasW, ySas],
  ]);
  const wbY = (S2) => (S2 - wbTower <= sasW ? wbPortal(S2) : eastY(S2, wbTower));

  return {
    frame,
    S,
    upper,
    lower: (s) => upper(s) - deckGap,
    deckGap,
    truss,
    tCable,
    ySaddle,
    cableY,
    spans,
    rincon,
    rinconY,
    eb,
    wb,
    ebY,
    wbY,
    ebTower,
    wbTower,
    sas,
    sasW,
    sasE,
    ySas,
    towers: ['W2', 'W3', 'W5', 'W6'].map((k2) => ({ id: k2, s: S[k2], pierTop: k2 === 'W2' || k2 === 'W6' ? 34 : 20.5 })),
    ctx,
  };
}

// ------------------------------------------------------------------------------------------
// Collision
// ------------------------------------------------------------------------------------------
export function bayBridgeShapes(geo) {
  const f = geo.frame;
  const rot = f.rotY;
  const set = new ShapeSet([], 70);
  const S = geo.S;
  // towers: legs + braced panels (treated as solid), piers
  for (const tw of geo.towers) {
    const c = f.toWorld(tw.s, (tw.pierTop + 160) / 2, 0);
    set.add(obb(c.x, c.y, c.z, 4.6, (160 - tw.pierTop) / 2 + 0.5, 13.4, rot));
    const p = f.toWorld(tw.s, (tw.pierTop - 15) / 2, 0);
    set.add(obb(p.x, p.y, p.z, 8, (tw.pierTop + 15) / 2, 16, rot));
  }
  // central anchorage W4
  const a = f.toWorld(S.W4, 38, 0);
  set.add(obb(a.x, a.y, a.z, 21, 53, 39, rot));
  // W1 bent and YBI anchorage
  for (const s of [S.W1, S.ybi]) {
    const c = f.toWorld(s, geo.upper(s) / 2 + 8, 0);
    set.add(obb(c.x, c.y, c.z, 3, geo.upper(s) / 2 + 12, 13, rot));
  }
  // double deck (west crossing): from the SF anchorage to the tunnel portal
  const line = [f.toWorld(S.anchSF, 0, 0), f.toWorld(S.portal, 0, 0)];
  set.addCustom(
    deckTest(line, 11.2, (s) => geo.upper(S.anchSF + s), 11.0, 1.4),
  );
  // Rincon approach
  set.addCustom(deckTest(geo.rincon.p, 11.0, geo.rinconY, 9.5, 1.4));
  // cables (capsule chains) + suspenders
  for (const side of [-1, 1]) {
    const t = side * geo.tCable;
    for (const sp of geo.spans) {
      const n = Math.max(2, Math.ceil((sp.b - sp.a) / 25));
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const s = sp.a + ((sp.b - sp.a) * i) / n;
        const p = f.toWorld(s, sp.fn(s), t);
        if (prev) set.add(capsule(prev.x, prev.y, prev.z, p.x, p.y, p.z, 0.4));
        prev = p;
      }
      if (!sp.suspended) continue;
      for (const s of suspenderStations(sp)) {
        const p0 = f.toWorld(s, geo.upper(s) + 0.6, t);
        const p1 = f.toWorld(s, sp.fn(s), t);
        if (p1.y - p0.y > 0.5) set.add(capsule(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, 0.08));
      }
    }
  }
  return set;
}

export function bayBridgeEastShapes(geo) {
  const set = new ShapeSet([], 70);
  // east span: SAS tower, decks, cables
  const sf = geo.sas;
  const tc = sf.toWorld(0, 80, 0);
  set.add(obb(tc.x, tc.y, tc.z, 6.5, 82, 7.5, sf.rotY));
  set.addCustom(deckTest(geo.eb.p, 13.0, geo.ebY, 6.0, 1.4));
  set.addCustom(deckTest(geo.wb.p, 13.0, geo.wbY, 6.0, 1.4));
  for (const br of sasCables(geo)) {
    for (let i = 0; i < br.pts.length - 1; i += 1) {
      const p = br.pts[i];
      const q = br.pts[i + 1];
      set.add(capsule(p.x, p.y, p.z, q.x, q.y, q.z, 0.45));
    }
  }
  // skyway piers
  for (const pr of skywayPiers(geo)) {
    const c = { x: pr.x, y: pr.top / 2 - 8, z: pr.z };
    set.add(obb(c.x, c.y, c.z, 4.5, pr.top / 2 + 8, 7, pr.rot));
  }
  return set;
}

function suspenderStations(sp, spacing = 9.14) {
  const out = [];
  const n = Math.floor((sp.b - sp.a) / spacing);
  const off = (sp.b - sp.a - n * spacing) / 2;
  for (let i = 0; i <= n; i++) {
    const s = sp.a + off + i * spacing;
    if (s - sp.a < 6 || sp.b - s < 6) continue;
    out.push(s);
  }
  return out;
}

/** SAS cable branches (world points), one per deck, in inclined planes. */
function sasCables(geo) {
  const f = geo.sas;
  const yTop = 157;
  const out = [];
  for (const side of [-1, 1]) {
    const pts = [];
    const deckY = (s) => geo.ySas - 0.004 * (s - geo.sasW);
    const tDeck = side * 9.4;
    const tTop = side * 1.3;
    const push = (s, y) => {
      const frac = (yTop - y) / (yTop - deckY(s));
      const t = tTop + (tDeck - tTop) * Math.min(1, Math.max(0, frac));
      pts.push({ ...f.toWorld(s, y, t), s });
    };
    // west span: tower -> west end (loop at deck level)
    for (let i = 24; i >= 0; i--) {
      const d = i / 24;
      const s = geo.sasW * d;
      const y1 = deckY(geo.sasW) + 1.2;
      push(s, yTop + (y1 - yTop) * d - 10 * 4 * d * (1 - d));
    }
    for (let i = 1; i <= 40; i++) {
      const d = i / 40;
      const s = geo.sasE * d;
      const y1 = deckY(geo.sasE) + 1.5;
      push(s, yTop + (y1 - yTop) * d - 22 * 4 * d * (1 - d));
    }
    out.push({ side, pts });
  }
  return out;
}

function skywayPiers(geo) {
  const out = [];
  for (const [pl, yFn, towerS] of [
    [geo.eb, geo.ebY, geo.ebTower],
    [geo.wb, geo.wbY, geo.wbTower],
  ]) {
    const start = towerS + geo.sasE;
    for (let S = start; S < pl.length - 40; S += 160) {
      const q = pl.at(S);
      out.push({ x: q.x, z: q.z, top: yFn(S) - 5.5, rot: Math.atan2(-q.tz, q.tx), S });
    }
    // SAS piers W2 / E2 and the transition bents
    for (const S of [towerS + geo.sasW, towerS + geo.sasE]) {
      const q = pl.at(S);
      out.push({ x: q.x, z: q.z, top: yFn(S) - 5.5, rot: Math.atan2(-q.tz, q.tx), S, big: true });
    }
    for (let S = 60; S < towerS + geo.sasW - 20; S += 70) {
      const q = pl.at(S);
      out.push({ x: q.x, z: q.z, top: yFn(S) - 3.5, rot: Math.atan2(-q.tz, q.tx), S, small: true });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------
// Traffic lanes
// ------------------------------------------------------------------------------------------
export function bayBridgePaths(geo) {
  const f = geo.frame;
  const S = geo.S;
  const west = [];
  // lower deck (eastbound): Rincon -> anchorage -> YBI portal, upper deck (westbound) reverse
  const rs = geo.rincon.sample(30);
  const lowerPts = [];
  const upperPts = [];
  for (const q of rs) {
    lowerPts.push({ x: q.x + 0, y: geo.rinconY(q.S) - geo.deckGap, z: q.z });
    upperPts.push({ x: q.x, y: geo.rinconY(q.S), z: q.z });
  }
  for (let s = S.anchSF + 30; s <= S.portal; s += 30) {
    const p = f.toWorld(s, 0, 0);
    lowerPts.push({ x: p.x, y: geo.lower(s), z: p.z });
    upperPts.push({ x: p.x, y: geo.upper(s), z: p.z });
  }
  west.push(lowerPts, upperPts.reverse());
  const east = [];
  const mk = (pl, yFn, rev) => {
    const pts = pl.sample(30).map((q) => ({ x: q.x, y: yFn(q.S), z: q.z }));
    return rev ? pts.reverse() : pts;
  };
  east.push(mk(geo.eb, (S) => geo.ebY(S) + 0.02, false), mk(geo.wb, (S) => geo.wbY(S) + 0.02, true));
  return {
    // lanes[0]: lower deck eastbound, lanes[1]: upper deck westbound
    bayBridgeWest: { lanes: west, speedKmh: 80, lanesPerDirection: 5 },
    bayBridgeEast: { lanes: east, speedKmh: 88, lanesPerDirection: 5 },
  };
}

// ------------------------------------------------------------------------------------------
// Visuals
// ------------------------------------------------------------------------------------------
export function* buildBayBridgeWest(geo, mats, lights, ctx = null) {
  const near = new THREE.Group();
  near.name = 'baybridge-west-near';
  const far = new THREE.Group();
  far.name = 'baybridge-west-far';
  const always = new THREE.Group();

  const paint = new MeshBuilder();
  const masonry = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const lat = new MeshBuilder({ lattice: true });
  const cable = new MeshBuilder({ axis: true });

  buildWestTowers(geo, paint, masonry, lat, lights, false);
  yield;
  buildWestDeck(geo, paint, masonry, road, lat, lights, ctx, false);
  yield;
  buildWestCables(geo, cable, lights, 5, 12);
  const ropes = buildWestSuspenders(geo, mats.ropeGrey);
  buildYBIPortals(geo, masonry, ctx);
  yield;

  add(near, paint, mats.paint, 'bbw-paint');
  add(near, masonry, mats.masonry, 'bbw-masonry');
  add(near, road, mats.road, 'bbw-road');
  add(near, lat, mats.lattice, 'bbw-lattice');
  add(near, cable, mats.cable, 'bbw-cables');
  near.add(ropes);
  yield;

  const fp = new MeshBuilder();
  const fm = new MeshBuilder();
  const fl = new MeshBuilder({ lattice: true });
  const fc = new MeshBuilder({ axis: true });
  buildWestTowers(geo, fp, fm, fl, null, true);
  buildWestDeck(geo, fp, fm, null, fl, null, ctx, true);
  buildWestCables(geo, fc, null, 20, 6);
  buildYBIPortals(geo, fm, ctx);
  add(far, fp, mats.paint, 'bbw-far-paint');
  add(far, fm, mats.masonry, 'bbw-far-masonry');
  add(far, fl, mats.lattice, 'bbw-far-lattice');
  add(far, fc, mats.cable, 'bbw-far-cables');
  yield;

  // The Bay Lights (both sides of the west span) — visible from any distance at night
  const leds = [];
  const f = geo.frame;
  const sMin = geo.S.W1;
  const sMax = geo.S.ybi;
  for (const sp of geo.spans) {
    if (!sp.suspended) continue;
    for (const s of suspenderStations(sp)) {
      const y0 = geo.upper(s) + 1.2;
      const y1 = sp.fn(s) - 0.5;
      if (y1 - y0 < 1) continue;
      for (const side of [-1, 1]) {
        for (let y = y0; y <= y1; y += 1.6) {
          const p = f.toWorld(s, y, side * (geo.tCable + 0.25));
          leds.push({ x: p.x, y: p.y, z: p.z, s: (s - sMin) / (sMax - sMin), h: (y - y0) / Math.max(y1 - y0, 1) });
        }
      }
    }
  }
  const bay = createBayLights(leds);
  always.add(bay);

  const c = f.toWorld(0, 80, 0);
  return {
    near,
    far,
    always,
    center: new THREE.Vector3(c.x, 80, c.z),
    radius: 1900,
    nearDist: 2200,
    update: (ctx2, time) => bay.userData.update(ctx2, time),
    ledCount: leds.length,
  };
}

export function* buildBayBridgeEast(geo, mats, lights, ctx = null) {
  const near = new THREE.Group();
  near.name = 'baybridge-east-near';
  const far = new THREE.Group();
  far.name = 'baybridge-east-far';
  const white = new MeshBuilder();
  const masonry = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const lat = new MeshBuilder({ lattice: true });
  const cable = new MeshBuilder({ axis: true });
  buildEastSpan(geo, white, masonry, road, lat, cable, lights, ctx, false);
  const sasRopes = buildSasSuspenders(geo, mats.ropeWhite);
  yield;
  add(near, white, mats.paint, 'bbe-white');
  add(near, masonry, mats.masonry, 'bbe-masonry');
  add(near, road, mats.road, 'bbe-road');
  add(near, lat, mats.lattice, 'bbe-lattice');
  add(near, cable, mats.cable, 'bbe-cables');
  near.add(sasRopes);
  const fw = new MeshBuilder();
  const fm = new MeshBuilder();
  const fl = new MeshBuilder({ lattice: true });
  const fc = new MeshBuilder({ axis: true });
  buildEastSpan(geo, fw, fm, null, fl, fc, null, ctx, true);
  add(far, fw, mats.paint, 'bbe-far-white');
  add(far, fm, mats.masonry, 'bbe-far-masonry');
  add(far, fc, mats.cable, 'bbe-far-cables');
  const mid = geo.eb.at(geo.eb.length * 0.45);
  return { near, far, center: new THREE.Vector3(mid.x, 40, mid.z), radius: 1700, nearDist: 2000 };
}

function add(group, b, mat, name) {
  const g = b.toGeometry();
  if (!g) return null;
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  group.add(m);
  return m;
}

function buildWestTowers(geo, paint, masonry, lat, lights, simple) {
  const f = geo.frame;
  for (const tw of geo.towers) {
    const m = f.matrix(tw.s);
    paint.setMatrix(m);
    masonry.setMatrix(m);
    lat.setMatrix(m);
    const deck = geo.upper(tw.s);
    // pier: concrete with rounded ends
    masonry.color(CONCRETE).glow(0.2);
    // rounded-rectangle pier (s: +-8, t: +-17)
    masonry.prism(roundedRectRing(8, 17, 7.9, 6), -14, tw.pierTop, { top: true });
    // legs: tapered in 3 bands
    const bands = [
      [tw.pierTop, deck - 12, 4.4, 2.7],
      [deck - 12, 110, 3.9, 2.4],
      [110, 152, 3.4, 2.1],
    ];
    for (const side of [-1, 1]) {
      paint.color(STEEL).glow(0.6);
      for (const [y0, y1, hs, ht] of bands) {
        paint.box(-hs, y0, side * geo.tCable - ht, hs, y1, side * geo.tCable + ht);
        if (!simple) {
          // vertical recessed panel lines (cell joints) on the along-faces
          paint.color(STEEL_DARK);
          paint.box(-hs - 0.12, y0, side * geo.tCable - 0.35, hs + 0.12, y1, side * geo.tCable + 0.35, 'tb');
          paint.color(STEEL);
        }
      }
      // top: saddle housing
      paint.box(-3.6, 152, side * geo.tCable - 2.4, 3.6, 159.2, side * geo.tCable + 2.4);
      paint.color(STEEL_DARK);
      paint.box(-2.4, 159.2, side * geo.tCable - 1.6, 2.4, 160, side * geo.tCable + 1.6);
    }
    // portal strut at the top + struts at panel joints
    paint.color(STEEL).glow(0.6);
    const inner = geo.tCable - 2.1;
    paint.box(-2.2, 146, -inner, 2.2, 153, inner);
    const joints = [deck + 2.5, 105, 128];
    for (const y of joints) paint.box(-1.3, y - 1.1, -inner, 1.3, y + 1.1, inner);
    paint.box(-1.6, deck - 12.5, -inner, 1.6, deck - 10.5, inner); // under the deck
    paint.box(-1.3, tw.pierTop + 3, -inner, 1.3, tw.pierTop + 5, inner);
    // X-braced lattice panels between the legs (two planes)
    const panels = [
      [deck + 3.6, 103.9],
      [106.1, 126.9],
      [129.1, 146],
      [tw.pierTop + 5, deck - 12.5],
    ];
    for (const [y0, y1] of panels) {
      if (y1 - y0 < 4) continue;
      lat.color(STEEL).glow(0.6).lattice(y1 - y0, 2 * inner, 1.2, 1);
      for (const sOff of simple ? [0] : [-1.1, 1.1]) {
        const a = lat.vert(sOff, y0, -inner, 1, 0, 0, 0, 0);
        const b = lat.vert(sOff, y0, inner, 1, 0, 0, 0, 2 * inner);
        const c = lat.vert(sOff, y1, inner, 1, 0, 0, y1 - y0, 2 * inner);
        const d = lat.vert(sOff, y1, -inner, 1, 0, 0, y1 - y0, 0);
        lat.quadIdx(a, d, c, b);
      }
    }
    paint.setMatrix(null);
    masonry.setMatrix(null);
    lat.setMatrix(null);
    if (lights) {
      for (const side of [-1, 1]) {
        const p = f.toWorld(tw.s, 161, side * geo.tCable);
        lights.aviation(p.x, p.y, p.z, { phase: 0.3 * tw.s / 1000, size: 3 });
      }
    }
  }

  // central anchorage W4: concrete block with a portal for the decks and a stepped top
  const s4 = geo.S.W4;
  masonry.setMatrix(f.matrix(s4));
  masonry.color(CONCRETE).glow(0.45);
  const yDeckBot = geo.lower(s4) - 2.2;
  masonry.box(-20, -12, -38, 20, yDeckBot, 38);
  for (const side of [-1, 1]) {
    const t0 = side * 11.4;
    const t1 = side * 30;
    masonry.box(-18, yDeckBot, Math.min(t0, t1), 18, 80, Math.max(t0, t1));
    masonry.box(-15, 80, Math.min(side * 11.4, side * 24), 15, 86, Math.max(side * 11.4, side * 24));
  }
  masonry.box(-18, geo.upper(s4) + 4, -11.4, 18, 80, 11.4); // over the roadway
  masonry.box(-12, 86, -16, 12, 91, 16);
  // pilasters
  masonry.color(0xa29d92);
  for (const sf of [-1, 1]) for (const tt of [-26, -16, 16, 26]) masonry.box(sf * 18 - 0.3, 5, tt - 1.2, sf * 18 + 0.3, 78, tt + 1.2, 'tb');
  masonry.setMatrix(null);
  if (lights) {
    for (const t of [-16, 16]) {
      const p = f.toWorld(s4, 92, t);
      lights.aviation(p.x, p.y, p.z, { phase: 0.7, size: 3 });
    }
  }

  // W1 bent and YBI anchorage bent (steel frames carrying the cables)
  for (const s of [geo.S.W1, geo.S.ybi]) {
    const top = geo.cableY(s) + 0.4;
    paint.setMatrix(f.matrix(s));
    paint.color(STEEL).glow(0.5);
    const base = Math.min(groundAt(geo.ctx, f.toWorld(s, 0, 0).x, f.toWorld(s, 0, 0).z, 0), 0) - 8;
    for (const side of [-1, 1]) paint.box(-2.2, base, side * geo.tCable - 1.6, 2.2, top, side * geo.tCable + 1.6);
    paint.box(-2.4, top - 3, -geo.tCable - 1.6, 2.4, top, geo.tCable + 1.6);
    paint.setMatrix(null);
  }
}

function buildWestDeck(geo, paint, masonry, road, lat, lights, ctx, simple) {
  const f = geo.frame;
  const S = geo.S;
  const line = new Polyline([f.toWorld(S.anchSF, 0, 0), f.toWorld(S.portal, 0, 0)]);
  const sOf = (Sarc) => S.anchSF + Sarc;
  const strips = new PathStrips(line, (Sa) => geo.upper(sOf(Sa)), simple ? 30 : 4.57);
  const inTower = (Sa) => geo.towers.some((tw) => Math.abs(sOf(Sa) - tw.s) < 5.2);
  const inAnch = (Sa) => Math.abs(sOf(Sa) - S.W4) < 20.5;
  const suspended = (Sa) => sOf(Sa) > S.W1 + 3 && sOf(Sa) < S.ybi - 3 && !inTower(Sa) && !inAnch(Sa);
  const all = () => true;
  const dg = geo.deckGap;
  const tr = geo.truss;
  if (!simple) {
    // upper deck (westbound) and lower deck (eastbound) roads
    road.lattice(3.54, 5, 0, 0);
    strips.flat(road, all, -8.85, 8.85, 0, ASPHALT, { glow: 0 });
    strips.flat(road, all, -8.85, 8.85, -dg, ASPHALT, { glow: 0 });
    // slabs undersides + barriers
    strips.flat(masonry, all, -9.6, 9.6, -0.35, 0x4c4a46, { down: true });
    strips.flat(masonry, all, -9.6, 9.6, -dg - 0.35, 0x4c4a46, { down: true });
    for (const side of [-1, 1]) {
      const t = side * 9.2;
      strips.box(masonry, all, Math.min(t, side * 9.7), Math.max(t, side * 9.7), 0, 1.0, 0xb9b5ac, { glow: 0.2 });
      strips.box(masonry, all, Math.min(t, side * 9.7), Math.max(t, side * 9.7), -dg, -dg + 0.9, 0xa8a49b, { glow: 0.2 });
    }
    // lower deck floor beams (visible from below)
    paint.color(STEEL_SHADE).glow(0.2);
    strips.each(2, (q) => {
      if (!suspended(q.S)) return;
      paint.beam(strips.at(q, -9.8, -dg - 1.4), strips.at(q, 9.8, -dg - 1.4), 0.5, 1.6, [0, 1, 0]);
    });
  } else {
    strips.box(masonry, all, -9.8, 9.8, -dg - 1.2, 0, 0x5b5c5e, { glow: 0.2 });
  }
  // stiffening trusses (suspended spans) as chords + lattice web; approach spans solid girders
  for (const side of [-1, 1]) {
    const tc = side * geo.tCable;
    strips.box(paint, suspended, tc - 0.45, tc + 0.45, tr.top - 0.5, tr.top + 0.5, STEEL, { glow: 0.3 });
    strips.box(paint, suspended, tc - 0.45, tc + 0.45, tr.bottom - 0.5, tr.bottom + 0.5, STEEL, { glow: 0.3 });
    for (const face of simple ? [1] : [-1, 1]) {
      strips.wall(lat, suspended, tc + face * 0.4, tr.bottom, tr.top, face, STEEL, {
        lattice: [9.14, tr.top - tr.bottom, 0.55, 0],
        glow: 0.3,
        uOffset: 10000 - ((S.anchSF % 9.14) + 9.14) % 9.14,
      });
    }
    const approach = (Sa) => !suspended(Sa) && !inAnch(Sa) && !inTower(Sa);
    strips.box(paint, approach, tc - 0.5, tc + 0.5, -dg - 2.5, -0.3, STEEL_DARK, { glow: 0.3 });
  }
  // concrete bents under the approach parts (anchorage -> W1, YBI side)
  if (!simple) {
    for (let s = S.anchSF + 40; s < S.W1 - 10; s += 45) bent(masonry, f, s, geo.upper(s) - dg - 2.5, ctx, 9.5);
    bent(masonry, f, S.portal - 40, geo.upper(S.portal - 40) - dg - 2.5, ctx, 9.5);
  }
  // Rincon Hill approach (double-deck viaduct, concrete + steel)
  const rs = new PathStrips(geo.rincon, geo.rinconY, simple ? 40 : 8);
  if (!simple) {
    road.lattice(3.54, 5, 0, 0);
    rs.flat(road, null, -8.85, 8.85, 0, ASPHALT, { glow: 0 });
    rs.flat(road, null, -8.85, 8.85, -dg, ASPHALT, { glow: 0 });
    for (const side of [-1, 1]) {
      rs.box(masonry, null, Math.min(side * 9.2, side * 9.7), Math.max(side * 9.2, side * 9.7), 0, 1.0, 0xb9b5ac);
    }
  }
  rs.box(masonry, null, -9.8, 9.8, -0.9, -0.3, 0x9d998f, { glow: 0.15 });
  rs.box(masonry, null, -9.8, 9.8, -dg - 1.6, -dg - 0.3, 0x9d998f, { glow: 0.15 });
  if (!simple) {
    for (let Sa = 30; Sa < geo.rincon.length - 20; Sa += 40) {
      const q = geo.rincon.at(Sa);
      const fr = new Frame(q.x, q.z, q.tx, q.tz);
      bentFrame(masonry, fr, geo.rinconY(Sa) - dg - 1.6, ctx, 9.0, geo.rinconY(Sa) - 1.0);
    }
  }
  // lights: upper deck lamps, lower deck lights
  if (lights && !simple) {
    for (let s = S.anchSF + 20; s < S.portal; s += 42) {
      for (const side of [-1, 1]) {
        const p = f.toWorld(s, geo.upper(s) + 9, side * 9.3);
        lights.add({ x: p.x, y: p.y, z: p.z, color: LIGHT.sodium, size: 3, day: 0, minPx: 1.3 });
      }
      const q = f.toWorld(s + 21, geo.lower(s + 21) + 5.6, 0);
      lights.add({ x: q.x, y: q.y, z: q.z, color: [1.7, 1.2, 0.7], size: 2.4, day: 0, minPx: 1.1 });
    }
  }
}

/** Two-column concrete bent under a deck at station s of frame f. */
function bent(b, f, s, top, ctx, hw) {
  const p = f.toWorld(s, 0, 0);
  const g = Math.min(groundAt(ctx, p.x, p.z, 0), top - 4) - 4;
  b.setMatrix(f.matrix(s));
  b.color(0xa7a296).glow(0.15);
  for (const side of [-1, 1]) b.box(-1.3, g, side * hw - 1.3, 1.3, top, side * hw + 1.3);
  b.box(-1.5, top - 1.8, -hw - 1.5, 1.5, top, hw + 1.5);
  b.setMatrix(null);
}

function bentFrame(b, fr, top, ctx, hw, top2) {
  const p = fr.toWorld(0, 0, 0);
  const g = Math.min(groundAt(ctx, p.x, p.z, 0), top - 4) - 4;
  b.setMatrix(fr.matrix());
  b.color(0xa7a296).glow(0.15);
  for (const side of [-1, 1]) b.box(-1.2, g, side * hw - 1.2, 1.2, top2 ?? top, side * hw + 1.2);
  b.box(-1.4, top - 1.6, -hw - 1.4, 1.4, top, hw + 1.4);
  b.setMatrix(null);
}

function buildWestCables(geo, cable, lights, step, segs) {
  const f = geo.frame;
  for (const side of [-1, 1]) {
    const pts = [];
    for (const sp of geo.spans) {
      const n = Math.max(1, Math.ceil((sp.b - sp.a) / step));
      for (let i = pts.length ? 1 : 0; i <= n; i++) {
        const s = sp.a + ((sp.b - sp.a) * i) / n;
        const p = f.toWorld(s, sp.fn(s), side * geo.tCable);
        pts.push([p.x, p.y, p.z]);
      }
      // cables pass over the tower tops (saddles): no break
    }
    cable.color(STEEL).glow(0.4);
    // spans between W3|W4 and W4|W5 leave a gap at the anchorage: split into runs
    let run = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
      if (d > step * 3 + 30) {
        cable.tube(run, 0.37, segs);
        run = [];
      }
      run.push(pts[i]);
    }
    if (run.length > 1) cable.tube(run, 0.37, segs);
  }
  // necklace lights along the main cables (white)
  if (lights) {
    for (const sp of geo.spans) {
      if (!sp.suspended) continue;
      for (let s = sp.a + 12; s < sp.b - 6; s += 24) {
        for (const side of [-1, 1]) {
          const p = f.toWorld(s, sp.fn(s) + 0.6, side * geo.tCable);
          lights.add({ x: p.x, y: p.y, z: p.z, color: [1.5, 1.45, 1.3], size: 2.2, day: 0, minPx: 1.4 });
        }
      }
    }
  }
}

function buildWestSuspenders(geo, material) {
  const f = geo.frame;
  const list = [];
  for (const sp of geo.spans) {
    if (!sp.suspended) continue;
    for (const s of suspenderStations(sp)) {
      const y0 = geo.upper(s) + 0.6;
      const y1 = sp.fn(s) - 0.3;
      if (y1 - y0 < 0.3) continue;
      for (const side of [-1, 1]) list.push({ p: f.toWorld(s, y0, side * geo.tCable), h: y1 - y0 });
    }
  }
  return instancedRopes(list, material, 0.05, 'bb-suspenders');
}

function instancedRopes(list, material, radius, name) {
  const geom = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  geom.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geom, material, list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  list.forEach((r, i) => {
    if (r.dir) {
      v.set(r.dir.x, r.dir.y, r.dir.z).normalize();
      q.setFromUnitVectors(up, v);
    } else q.identity();
    m.compose(new THREE.Vector3(r.p.x, r.p.y, r.p.z), q, new THREE.Vector3(radius, r.h, radius));
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  return mesh;
}

/** Yerba Buena Island tunnel portals (Art Deco concrete faces). */
function buildYBIPortals(geo, masonry, ctx) {
  const f = geo.frame;
  const west = f.toWorld(geo.S.portal, 0, 0);
  const east = toXZ(B.tunnelEast);
  const dir = { x: east.x - west.x, z: east.z - west.z };
  for (const [p, sgn] of [
    [west, -1],
    [east, 1],
  ]) {
    const fr = new Frame(p.x, p.z, dir.x * sgn, dir.z * sgn);
    const yRoad = 54.5;
    masonry.setMatrix(fr.matrix());
    masonry.color(0xbab5a9).glow(0.4);
    const g = groundAt(ctx, p.x, p.z, yRoad + 30);
    const top = Math.max(yRoad + 22, g + 2);
    // facade slab with the portal opening (upper and lower decks), opening darkened
    masonry.box(-1.2, yRoad - 6, -17, 2.5, top, -10.2);
    masonry.box(-1.2, yRoad - 6, 10.2, 2.5, top, 17);
    masonry.box(-1.2, yRoad + 17.5, -10.2, 2.5, top, 10.2);
    masonry.color(0x9f9a8f);
    masonry.box(-1.8, top - 2.2, -18, 3, top + 0.8, 18);
    masonry.color(0x16171a).glow(0);
    masonry.box(2.5, yRoad - 1, -10.2, 12, yRoad + 17.5, 10.2, 'x');
    masonry.setMatrix(null);
  }
}

/** East span: SAS (tower, decks, cables) + skyway + YBI transition. */
function buildEastSpan(geo, white, masonry, road, lat, cable, lights, ctx, simple) {
  const f = geo.sas;
  // --- tower: four tapered legs + shear links
  white.setMatrix(f.matrix());
  white.color(WHITE).glow(0.9);
  const legs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  const hs0 = 4.6;
  const hs1 = 2.4;
  const yb = 8;
  const yt = 158;
  for (const [a, b] of legs) {
    const r0 = [a * 3.4, b * 3.4];
    const r1 = [a * 2.2, b * 1.8];
    const ring0 = [
      [r0[0] - hs0 / 2, r0[1] + hs0 / 2],
      [r0[0] + hs0 / 2, r0[1] + hs0 / 2],
      [r0[0] + hs0 / 2, r0[1] - hs0 / 2],
      [r0[0] - hs0 / 2, r0[1] - hs0 / 2],
    ];
    const ring1 = [
      [r1[0] - hs1 / 2, r1[1] + hs1 / 2],
      [r1[0] + hs1 / 2, r1[1] + hs1 / 2],
      [r1[0] + hs1 / 2, r1[1] - hs1 / 2],
      [r1[0] - hs1 / 2, r1[1] - hs1 / 2],
    ];
    white.loft(ring0, yb, ring1, yt, { top: true });
  }
  if (!simple) {
    white.color(0xcfd0cb);
    for (let y = 30; y < 150; y += 11) {
      const k = (y - yb) / (yt - yb);
      const w = 3.4 + (2.0 - 3.4) * k;
      white.box(-w, y, -0.35, w, y + 1.2, 0.35);
      white.box(-0.35, y + 5, -w, 0.35, y + 6.2, w);
    }
  }
  white.color(0xd6d6d0);
  white.box(-3.2, 156, -2.8, 3.2, 161, 2.8);
  masonry.setMatrix(f.matrix());
  masonry.color(CONCRETE).glow(0.2);
  masonry.box(-10, -14, -10, 10, yb, 10);
  masonry.setMatrix(null);
  white.setMatrix(null);
  if (lights) {
    const p = f.toWorld(0, 162, 0);
    lights.aviation(p.x, p.y, p.z, { phase: 0.1, size: 3.5 });
    // tower floodlight glow
    for (const t of [-12, 12]) {
      const q = f.toWorld(0, geo.ySas + 2, t);
      lights.add({ x: q.x, y: q.y, z: q.z, color: [1.3, 1.35, 1.5], size: 5, day: 0, minPx: 1.2 });
    }
  }

  // --- decks (EB, WB) along their paths: streamlined box girders + roads + barriers
  for (const [pl, yFn, towerS, sideSign] of [
    [geo.eb, geo.ebY, geo.ebTower, 1],
    [geo.wb, geo.wbY, geo.wbTower, -1],
  ]) {
    const strips = new PathStrips(pl, yFn, simple ? 40 : 8);
    const isSas = (S) => S > towerS + geo.sasW && S < towerS + geo.sasE;
    const isSkyway = (S) => S >= towerS + geo.sasE;
    const isTrans = (S) => S <= towerS + geo.sasW;
    const all = () => true;
    // path right side is +t; decks 25 m wide, inner edge toward the tower
    const t0 = -12.4;
    const t1 = 12.4;
    white.color(WHITE);
    strips.girder(white, isSas, t0, t1, -0.35, 5.2, 2.8, WHITE, { glow: 0.3 });
    strips.girder(masonry, isSkyway, t0, t1, -0.35, 5.5, 3.2, 0xc3bfb6, { glow: 0.15 });
    strips.girder(masonry, isTrans, -9.5, 9.5, -0.35, 3.2, 1.5, 0xb8b4aa, { glow: 0.15 });
    if (road && !simple) {
      road.lattice(3.6, 5, 0, 0);
      strips.flat(road, all, -9.3, 9.3, 0.02, ASPHALT, { glow: 0 });
      for (const side of [-1, 1]) {
        const a = side * 9.35;
        const b = side * 9.9;
        strips.box(masonry, all, Math.min(a, b), Math.max(a, b), 0, 1.05, 0xd0cdc6, { glow: 0.2 });
      }
      // bike/pedestrian path on the south (outer) side of the westbound deck
      if (sideSign < 0) strips.flat(masonry, isSas, -12.2, -10.0, 0.25, 0x8c8a86);
      if (sideSign < 0) strips.flat(masonry, isSkyway, -12.2, -10.0, 0.25, 0x8c8a86);
      // railing (see-through)
      for (const side of [-1, 1]) {
        strips.wall(lat, (S) => !isTrans(S), side * 12.2, 0.2, 1.4, side, 0xd6d6d0, { lattice: [0.2, 1.2, 0.05, 2], glow: 0.2 });
      }
    }
    // lamps along the deck
    if (lights && !simple) {
      for (let S = 30; S < pl.length - 20; S += 50) {
        const q = pl.at(S);
        for (const tt of [-9.6, 9.6]) {
          lights.add({ x: q.x - q.tz * tt, y: yFn(S) + 10, z: q.z + q.tx * tt, color: [1.6, 1.5, 1.35], size: 3, day: 0, minPx: 1.3 });
        }
      }
    }
  }

  // --- piers: skyway pairs, SAS end piers, transition bents
  for (const pr of skywayPiers(geo)) {
    const g = Math.min(groundAt(ctx, pr.x, pr.z, -10), 0) - 6;
    masonry.setPlacement(pr.x, 0, pr.z, pr.rot);
    masonry.color(pr.big ? 0xbfbab0 : 0xb6b2a8).glow(0.15);
    if (pr.small) {
      masonry.box(-1.4, g, -6, 1.4, pr.top, -3);
      masonry.box(-1.4, g, 3, 1.4, pr.top, 6);
      masonry.box(-1.6, pr.top - 1.5, -8, 1.6, pr.top, 8);
    } else if (pr.big) {
      masonry.box(-6, g, -11, 6, pr.top, 11);
    } else {
      masonry.loft(
        [
          [-3.2, 6],
          [3.2, 6],
          [3.2, -6],
          [-3.2, -6],
        ],
        g,
        [
          [-2.2, 5],
          [2.2, 5],
          [2.2, -5],
          [-2.2, -5],
        ],
        pr.top,
        { top: true },
      );
      masonry.box(-3.5, pr.top - 2.5, -9.5, 3.5, pr.top, 9.5);
    }
    masonry.setMatrix(null);
  }

  // --- SAS main cable branches + suspenders
  if (cable) {
    cable.color(WHITE).glow(0.6);
    for (const br of sasCables(geo)) cable.tube(br.pts.map((p) => [p.x, p.y, p.z]), 0.39, simple ? 6 : 10);
  }
}

function buildSasSuspenders(geo, material) {
  const f = geo.sas;
  const list = [];
  for (const br of sasCables(geo)) {
    const side = br.side;
    for (let i = 1; i < br.pts.length - 1; i++) {
      const p = br.pts[i];
      if (Math.abs(p.s) < 8) continue;
      const deckY = geo.ySas - 0.004 * (p.s - geo.sasW) + 0.3;
      if (p.y - deckY < 1.5) continue;
      const base = f.toWorld(p.s, deckY, side * 9.4);
      list.push({ p: base, h: Math.hypot(p.x - base.x, p.y - base.y, p.z - base.z), dir: { x: p.x - base.x, y: p.y - base.y, z: p.z - base.z } });
    }
  }
  return instancedRopes(list, material, 0.06, 'sas-suspenders');
}

export function bayBridgeInfo(geo) {
  const f = geo.frame;
  const c = f.toWorld(0, 0, 0);
  const axis = ((Math.atan2(f.ux, -f.uz) * 180) / Math.PI + 360) % 360;
  const gate = (s) => {
    const p = f.toWorld(s, 0, 0);
    const bottom = geo.lower(s) - 1.9;
    return { x: p.x, y: Math.round(bottom / 2), z: p.z, headingDeg: (axis + 90) % 360, maxY: bottom, halfWidth: 320 };
  };
  return {
    x: c.x,
    y: 0,
    z: c.z,
    height: 160,
    axisHeadingDeg: axis,
    flyUnder: [gate((geo.S.W2 + geo.S.W3) / 2), gate((geo.S.W5 + geo.S.W6) / 2)],
  };
}

export function bayBridgeEastInfo(geo) {
  const c = geo.sas.toWorld(0, 0, 0);
  return { x: c.x, y: 0, z: c.z, height: 160 };
}
