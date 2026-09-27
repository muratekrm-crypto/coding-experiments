// The other Bay crossings (simpler models): San Mateo–Hayward (orthotropic high-rise + long
// low trestle), Richmond–San Rafael (double-deck truss with two cantilever "humps") and
// Dumbarton (high-rise over the channel + trestle approaches).
import * as THREE from 'three';
import { SAN_MATEO_BRIDGE as SMB, RICHMOND_BRIDGE as RSR, DUMBARTON_BRIDGE as DUM } from './refData.js';
import { Polyline, Frame, pchip, toXZ, groundAt } from './lib/frame.js';
import { MeshBuilder } from './lib/builder.js';
import { PathStrips } from './lib/deck.js';
import { ShapeSet, obb, deckTest } from './lib/collide.js';

const ASPHALT = 0x3c3d40;
const CONCRETE = 0xb1ada3;
const RSR_STEEL = 0x7c8481;
const SM_STEEL = 0x8595a0;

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

function boundsCenter(pl) {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const p of pl.p) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    z0 = Math.min(z0, p.z);
    z1 = Math.max(z1, p.z);
  }
  return { c: new THREE.Vector3((x0 + x1) / 2, 20, (z0 + z1) / 2), r: Math.hypot(x1 - x0, z1 - z0) / 2 };
}

// ==========================================================================================
// San Mateo–Hayward Bridge
// ==========================================================================================
export function sanMateoGeometry() {
  const eb = Polyline.fromLatLon(SMB.eastbound);
  const wb = Polyline.fromLatLon(SMB.westbound).reversed(); // also west -> east
  const hiEnd = 2900;
  const roadY = pchip([
    [0, 5.5],
    [250, 10],
    [900, 36],
    [1500, 45.5],
    [2100, 36],
    [2700, 12],
    [hiEnd, 9.5],
    [10600, 9.5],
    [10916, 6],
  ]);
  return { eb, wb, roadY, hiEnd, clearance: SMB.clearance };
}

export function sanMateoShapes(g) {
  const set = new ShapeSet([], 100);
  for (const pl of [g.eb, g.wb]) {
    // high-rise: deck slab + girder (piers added below); trestle: solid down to the water
    set.addCustom(deckTest(pl.p, 8.5, g.roadY, 4.5, 1.3));
  }
  for (const pr of sanMateoPiers(g)) set.add(obb(pr.x, pr.top / 2 - 6, pr.z, 3, pr.top / 2 + 6, 13, pr.rot));
  // trestle bents (everything below the low deck is solid)
  const tr = new Polyline(g.eb.p);
  set.addCustom(deckTest(tr.p, 24, (S) => (S > g.hiEnd ? g.roadY(S) : -100), g.roadY(5000) + 6, 0.1));
  return set;
}

function sanMateoPiers(g) {
  const out = [];
  const pl = g.eb;
  const wbShift = (q) => ({ x: q.x - q.tz * -6.5, z: q.z + q.tx * -6.5 });
  for (let S = 120; S < g.hiEnd - 60; S += S > 1350 && S < 1650 ? 229 : 91) {
    const q = pl.at(S);
    const c = wbShift(q);
    out.push({ x: c.x, z: c.z, top: g.roadY(S) - 3.6, rot: Math.atan2(-q.tz, q.tx), S });
  }
  return out;
}

export function* buildSanMateo(g, mats, lights, ctx) {
  const near = new THREE.Group();
  const far = new THREE.Group();
  const conc = new MeshBuilder();
  const steel = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const fconc = new MeshBuilder();
  for (const [pl, sideOut] of [
    [g.eb, 1],
    [g.wb, -1],
  ]) {
    const strips = new PathStrips(pl, g.roadY, 12);
    const hi = (S) => S < g.hiEnd;
    const lo = (S) => S >= g.hiEnd;
    // high-rise: orthotropic steel box girder (painted), trestle: concrete slab + girders
    strips.girder(steel, hi, -7.6, 7.6, -0.3, 3.4, 1.6, SM_STEEL, { glow: 0.1 });
    strips.box(conc, lo, -6.6, 6.6, -1.4, -0.25, 0xa9a59b, { glow: 0.05 });
    road.lattice(3.6, 2, 0, 0);
    strips.flat(road, null, -6.2, 6.2, 0, ASPHALT, { glow: 0 });
    for (const side of [-1, 1]) {
      const a = side * 6.25;
      const b = side * (hi(0) ? 7.4 : 6.8);
      strips.box(conc, null, Math.min(a, b), Math.max(a, b), 0, 0.95, 0xc9c5bc, { glow: 0.1 });
    }
    // trestle bents every 27 m (two piles + cap)
    for (let S = g.hiEnd + 10; S < pl.length - 10; S += 27.4) {
      const q = pl.at(S);
      const fr = new Frame(q.x, q.z, q.tx, q.tz);
      conc.setMatrix(fr.matrix());
      conc.color(0x9f9b91).glow(0);
      const top = g.roadY(S) - 1.4;
      conc.box(-0.5, -3, -4.8, 0.5, top, -3.8);
      conc.box(-0.5, -3, 3.8, 0.5, top, 4.8);
      conc.box(-0.7, top - 0.9, -6.2, 0.7, top, 6.2);
      conc.setMatrix(null);
    }
    yield;
    // far: one slab per direction
    const fs = new PathStrips(pl, g.roadY, 60);
    fs.box(fconc, null, -7.5, 7.5, -2.5, 0.9, 0x9a978f, { glow: 0.05 });
    if (lights) {
      for (let S = 40; S < pl.length; S += 60) {
        const q = pl.at(S);
        const t = sideOut * 6.8;
        lights.add({ x: q.x - q.tz * t, y: g.roadY(S) + 10, z: q.z + q.tx * t, color: [1.9, 1.0, 0.4], size: 3, day: 0, minPx: 1.2 });
      }
    }
  }
  // high-rise piers (twin columns with a cap under both girders)
  for (const pr of sanMateoPiers(g)) {
    conc.setPlacement(pr.x, 0, pr.z, pr.rot);
    fconc.setPlacement(pr.x, 0, pr.z, pr.rot);
    for (const b of [conc, fconc]) {
      b.color(CONCRETE).glow(0.1);
      b.box(-1.6, -6, -11, 1.6, 2, 11);
      b.box(-1.3, 2, -9.5, 1.3, pr.top - 1.6, -5.5);
      b.box(-1.3, 2, 5.5, 1.3, pr.top - 1.6, 9.5);
      b.box(-1.7, pr.top - 1.6, -12.5, 1.7, pr.top, 12.5);
    }
    conc.setMatrix(null);
    fconc.setMatrix(null);
  }
  add(near, conc, mats.masonry, 'sm-concrete');
  add(near, steel, mats.paint, 'sm-steel');
  add(near, road, mats.road, 'sm-road');
  add(far, fconc, mats.masonry, 'sm-far');
  const bc = boundsCenter(g.eb);
  // the high-rise is the interesting part: centre the LOD on it
  const hq = g.eb.at(1500);
  return { near, far, center: new THREE.Vector3(hq.x, 30, hq.z), radius: 1800, nearDist: 3000, hideDist: 60000, _bc: bc, ctx };
}

// ==========================================================================================
// Richmond–San Rafael Bridge
// ==========================================================================================
export function richmondGeometry() {
  const path = Polyline.fromLatLon(RSR.center);
  const proj = (ll) => {
    const p = toXZ(ll);
    return path.project(p.x, p.z);
  };
  const w = RSR.westCantilever.map(proj);
  const e = RSR.eastCantilever.map(proj);
  const wc = (w[0] + w[1]) / 2;
  const ec = (e[0] + e[1]) / 2;
  const gap = 7.4; // upper -> lower road
  // upper road profile (lower deck clearance 56 m west, 41 m east)
  const upper = pchip([
    [0, 11],
    [600, 20],
    [wc - 900, 30],
    [wc - 330, 58],
    [wc, 66.5],
    [wc + 330, 58],
    [(wc + ec) / 2, 38],
    [ec - 330, 44],
    [ec, 51.5],
    [ec + 330, 44],
    [ec + 900, 26],
    [path.length - 500, 18],
    [path.length, 11],
  ]);
  const humps = [
    { c: wc, piers: w, half: 480 },
    { c: ec, piers: e, half: 480 },
  ];
  return { path, upper, lower: (S) => upper(S) - gap, gap, humps };
}

/** Height of the cantilever top chord above the upper road at S (0 outside the humps). */
function humpHeight(g, S) {
  let h = 0;
  for (const hp of g.humps) {
    const d = Math.abs(S - hp.c);
    if (d > hp.half) continue;
    const pierD = Math.min(Math.abs(S - hp.piers[0]), Math.abs(S - hp.piers[1]));
    // tall over the main piers, shallower toward mid-span and the arm ends
    const k = Math.exp(-(pierD * pierD) / (2 * 95 * 95));
    h = Math.max(h, 7 + 20 * k);
  }
  return h;
}

export function richmondShapes(g) {
  const set = new ShapeSet([], 100);
  // double deck + cantilever through-truss (top chord follows the hump)
  set.addCustom(deckTest(g.path.p, 11, g.upper, g.gap + 2.6, (S) => Math.max(1.3, humpHeight(g, S) + 0.4)));
  // treat the whole cantilever units as solid up to the top chord
  for (const hp of g.humps) {
    for (const S of [hp.piers[0], hp.piers[1]]) {
      const q = g.path.at(S);
      set.add(obb(q.x, g.lower(S) / 2 - 8, q.z, 12, g.lower(S) / 2 + 8, 14, Math.atan2(-q.tz, q.tx)));
    }
  }
  // approach piers (below the deck): solid wall down to the water where the deck is low
  set.addCustom(deckTest(g.path.p, 10, (S) => (humpHeight(g, S) > 0 ? -100 : g.lower(S)), 60, 0.1));
  return set;
}

export function* buildRichmond(g, mats, lights, ctx) {
  const near = new THREE.Group();
  const far = new THREE.Group();
  const steel = new MeshBuilder();
  const lat = new MeshBuilder({ lattice: true });
  const conc = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const fs = new MeshBuilder();
  const fl = new MeshBuilder({ lattice: true });
  const strips = new PathStrips(g.path, g.upper, 9);
  const all = () => true;
  const gap = g.gap;
  road.lattice(3.6, 3, 0, 0);
  strips.flat(road, all, -8.2, 8.2, 0, ASPHALT, { glow: 0 });
  strips.flat(road, all, -8.2, 8.2, -gap, ASPHALT, { glow: 0 });
  strips.flat(conc, all, -9.2, 9.2, -0.35, 0x4c4a47, { down: true });
  strips.flat(conc, all, -9.2, 9.2, -gap - 0.35, 0x4c4a47, { down: true });
  for (const side of [-1, 1]) {
    const tc = side * 9.6;
    // chords
    strips.box(steel, all, tc - 0.45, tc + 0.45, -0.8, 0.2, RSR_STEEL, { glow: 0.2 });
    strips.box(steel, all, tc - 0.45, tc + 0.45, -gap - 2.4, -gap - 1.4, RSR_STEEL, { glow: 0.2 });
    // web between the chords (lattice)
    strips.wall(lat, all, tc + side * 0.4, -gap - 1.9, -0.3, side, RSR_STEEL, { lattice: [8.8, gap + 1.6, 0.8, 0], glow: 0.2 });
    // cantilever humps: through-truss above the upper deck (top chord follows humpHeight)
    const inHump = (S) => humpHeight(g, S) > 0.5;
    strips.wall(lat, inHump, tc + side * 0.4, 0.2, (S) => humpHeight(g, S), side, RSR_STEEL, {
      lattice: [11, 25, 1.25, 3],
      glow: 0.25,
    });
    strips.box(steel, inHump, tc - 0.7, tc + 0.7, (S) => humpHeight(g, S) - 1.5, (S) => humpHeight(g, S), RSR_STEEL, {
      glow: 0.25,
    });
    // far LOD: the same outline, coarse
  }
  yield;
  // piers every 88 m on the approaches, tall twin piers at the cantilevers
  for (let S = 60; S < g.path.length - 40; S += 88) {
    const nearHumpPier = g.humps.some((hp) => hp.piers.some((p) => Math.abs(p - S) < 60));
    if (nearHumpPier) continue;
    const q = g.path.at(S);
    const fr = new Frame(q.x, q.z, q.tx, q.tz);
    const top = g.lower(S) - 2.4;
    const gnd = Math.min(groundAt(ctx, q.x, q.z, -8), 0) - 6;
    conc.setMatrix(fr.matrix());
    conc.color(CONCRETE).glow(0.1);
    conc.box(-2.2, gnd, -9.5, 2.2, 3, 9.5);
    conc.box(-1.5, 3, -8.6, 1.5, top, -5.8);
    conc.box(-1.5, 3, 5.8, 1.5, top, 8.6);
    conc.box(-1.8, top - 1.8, -10.4, 1.8, top, 10.4);
    conc.setMatrix(null);
  }
  for (const hp of g.humps) {
    for (const S of hp.piers) {
      const q = g.path.at(S);
      const fr = new Frame(q.x, q.z, q.tx, q.tz);
      const top = g.lower(S) - 2.4;
      conc.setMatrix(fr.matrix());
      conc.color(CONCRETE).glow(0.2);
      conc.box(-9, -12, -13, 9, 6, 13);
      conc.box(-5, 6, -11.5, 5, top, 11.5);
      conc.setMatrix(null);
    }
  }
  // far LOD
  const ff = new PathStrips(g.path, g.upper, 40);
  ff.box(fs, all, -9.8, 9.8, -gap - 2.4, 0.3, 0x6d7472, { glow: 0.1 });
  for (const side of [-1, 1]) {
    ff.wall(fl, (S) => humpHeight(g, S) > 0.5, side * 9.8, 0.3, (S) => humpHeight(g, S), side, RSR_STEEL, { lattice: [11, 25, 1.5, 3] });
  }
  for (let S = 60; S < g.path.length - 40; S += 176) {
    const q = g.path.at(S);
    const fr = new Frame(q.x, q.z, q.tx, q.tz);
    fs.setMatrix(fr.matrix());
    fs.color(CONCRETE);
    fs.box(-2, -4, -8, 2, g.lower(S) - 2.4, 8);
    fs.setMatrix(null);
  }
  if (lights) {
    for (const hp of g.humps) {
      for (const S of hp.piers) {
        const q = g.path.at(S);
        for (const t of [-9.6, 9.6]) {
          lights.aviation(q.x - q.tz * t, g.upper(S) + humpHeight(g, S) + 1, q.z + q.tx * t, { size: 2.6 });
        }
      }
    }
    for (let S = 50; S < g.path.length; S += 55) {
      const q = g.path.at(S);
      lights.add({ x: q.x, y: g.upper(S) + 9, z: q.z, color: [1.9, 1.0, 0.4], size: 3, day: 0, minPx: 1.2 });
    }
  }
  add(near, steel, mats.paint, 'rsr-steel');
  add(near, lat, mats.lattice, 'rsr-lattice');
  add(near, conc, mats.masonry, 'rsr-concrete');
  add(near, road, mats.road, 'rsr-road');
  add(far, fs, mats.masonry, 'rsr-far');
  add(far, fl, mats.lattice, 'rsr-far-lattice');
  const mid = g.path.at((g.humps[0].c + g.humps[1].c) / 2);
  return { near, far, center: new THREE.Vector3(mid.x, 30, mid.z), radius: 1400, nearDist: 2600, hideDist: 60000 };
}

// ==========================================================================================
// Dumbarton Bridge
// ==========================================================================================
export function dumbartonGeometry() {
  const path = Polyline.fromLatLon(DUM.center); // east -> west
  const L = path.length;
  const peak = 1450;
  const roadY = pchip([
    [0, 5.5],
    [300, 8.5],
    [peak - 600, 12],
    [peak - 170, 29.5],
    [peak, 30.5],
    [peak + 170, 29.5],
    [peak + 600, 12],
    [L - 250, 8.5],
    [L, 5.5],
  ]);
  return { path, roadY, peak };
}

export function dumbartonShapes(g) {
  const set = new ShapeSet([], 100);
  set.addCustom(deckTest(g.path.p, 14, g.roadY, 3.6, 1.3));
  set.addCustom(deckTest(g.path.p, 13, (S) => (Math.abs(S - g.peak) < 700 ? -100 : g.roadY(S) - 3.6), 30, 0.1));
  for (let S = g.peak - 650; S <= g.peak + 650; S += 100) {
    if (Math.abs(S - g.peak) < 60) continue;
    const q = g.path.at(S);
    set.add(obb(q.x, g.roadY(S) / 2 - 5, q.z, 2.5, g.roadY(S) / 2 + 5, 12, Math.atan2(-q.tz, q.tx)));
  }
  return set;
}

export function buildDumbarton(g, mats, lights, ctx) {
  const near = new THREE.Group();
  const far = new THREE.Group();
  const conc = new MeshBuilder();
  const steel = new MeshBuilder();
  const road = new MeshBuilder({ lattice: true });
  const fb = new MeshBuilder();
  const strips = new PathStrips(g.path, g.roadY, 10);
  const hi = (S) => Math.abs(S - g.peak) < 700;
  const lo = (S) => !hi(S);
  strips.girder(steel, hi, -13, 13, -0.3, 3.4, 1.8, 0x9aa4a8, { glow: 0.1 });
  strips.box(conc, lo, -12.5, 12.5, -1.6, -0.3, 0xa9a59b, { glow: 0.05 });
  road.lattice(3.6, 3, 1, 0);
  strips.flat(road, null, -11, 11, 0, ASPHALT, { glow: 0 });
  for (const side of [-1, 1]) {
    const a = side * 11;
    const b = side * 12.6;
    strips.box(conc, null, Math.min(a, b), Math.max(a, b), 0, 1.0, 0xc8c4bb);
  }
  const bentAt = (S, b, big) => {
    const q = g.path.at(S);
    const fr = new Frame(q.x, q.z, q.tx, q.tz);
    const top = g.roadY(S) - (big ? 3.7 : 1.6);
    const gnd = Math.min(groundAt(ctx, q.x, q.z, -5), 0) - 4;
    b.setMatrix(fr.matrix());
    b.color(CONCRETE).glow(0.1);
    if (big) {
      b.box(-2.2, gnd, -8, 2.2, top, -4);
      b.box(-2.2, gnd, 4, 2.2, top, 8);
      b.box(-2.4, top - 2, -11, 2.4, top, 11);
    } else {
      b.box(-0.6, gnd, -9, 0.6, top, -7.8);
      b.box(-0.6, gnd, -0.6, 0.6, top, 0.6);
      b.box(-0.6, gnd, 7.8, 0.6, top, 9);
      b.box(-0.8, top - 1, -12.5, 0.8, top, 12.5);
    }
    b.setMatrix(null);
  };
  for (let S = 20; S < g.path.length - 10; S += 38) if (!hi(S)) bentAt(S, conc, false);
  for (let S = g.peak - 650; S <= g.peak + 650; S += 100) if (Math.abs(S - g.peak) > 60) bentAt(S, conc, true);
  const ff = new PathStrips(g.path, g.roadY, 50);
  ff.box(fb, null, -13, 13, -3.2, 1.0, 0x9c9a92);
  for (let S = g.peak - 650; S <= g.peak + 650; S += 200) if (Math.abs(S - g.peak) > 60) bentAt(S, fb, true);
  if (lights) {
    for (let S = 30; S < g.path.length; S += 55) {
      const q = g.path.at(S);
      lights.add({ x: q.x, y: g.roadY(S) + 10, z: q.z, color: [1.9, 1.0, 0.4], size: 3, day: 0, minPx: 1.2 });
    }
  }
  add(near, conc, mats.masonry, 'dum-concrete');
  add(near, steel, mats.paint, 'dum-steel');
  add(near, road, mats.road, 'dum-road');
  add(far, fb, mats.masonry, 'dum-far');
  const c = g.path.at(g.peak);
  return { near, far, center: new THREE.Vector3(c.x, 20, c.z), radius: 1300, nearDist: 2400, hideDist: 60000 };
}

// ------------------------------------------------------------------------------------------
// Traffic lanes
// ------------------------------------------------------------------------------------------
export function otherBridgePaths(sm, rsr, dum) {
  const lane = (pl, yFn, off, step = 40) =>
    pl.sample(step).map((q) => ({ x: q.x - q.tz * off, y: yFn(q.S), z: q.z + q.tx * off }));
  return {
    sanMateo: { lanes: [lane(sm.eb, sm.roadY, 0), lane(sm.wb, sm.roadY, 0).reverse()], speedKmh: 100, lanesPerDirection: 3 },
    richmond: {
      // upper deck westbound (toward Marin), lower deck eastbound
      lanes: [lane(rsr.path, rsr.lower, 0), lane(rsr.path, rsr.upper, 0).reverse()],
      speedKmh: 88,
      lanesPerDirection: 2,
    },
    dumbarton: { lanes: [lane(dum.path, dum.roadY, 5.4), lane(dum.path, dum.roadY, -5.4).reverse()], speedKmh: 88, lanesPerDirection: 3 },
  };
}

export function bridgeInfo(pl, yFn, S) {
  const q = pl.at(S);
  return { x: q.x, y: 0, z: q.z, height: Math.round(yFn(S)) };
}
