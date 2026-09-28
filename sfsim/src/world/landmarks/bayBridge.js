// San Francisco–Oakland Bay Bridge.
// West span: two suspension bridges (main spans 704 m, side spans 354 m), four 160 m towers, the centre
// anchorage, SF (Rincon/Embarcadero) and Yerba Buena anchorages; double-deck stiffening truss (upper deck
// westbound, lower deck eastbound, 5 lanes each); The Bay Lights on the north-side suspenders.
// YBI tunnel portals. East span: self-anchored suspension span (385 m main + 180 m back span, single 160 m
// four-legged white tower, one cable looping around the west end) and the twin concrete Skyway to Oakland.
// Positions: tower/anchorage footprints (Overture bridge_structure), deck centrelines per level and the
// east-span carriageways (Overture segments) -> models/landmarks/refs.json. Heights: published tower height
// 160 m; deck elevations estimated (~67 m clearance-class west span, SAS deck ~55 m, Skyway descending).
// Local frame (west span): x = u along the axis from tower W2 toward Yerba Buena (heading 40.4 deg),
// z = t to the right (south-east), y = metres MSL.
import * as THREE from 'three';
import { GeoBuilder, V } from './lib/geom.js';
import { Path, pchip, offsetPoint, resample2 } from './lib/path.js';
import { unitCylinder, cylMatrix, patchNight, trussTexture } from './lib/materials.js';
import { truss, latticeStrips, boxGirder, roadTop, thinChain, pierColumn, bent, lanePolylines } from './lib/bridge.js';
import { MODE } from './lib/lights.js';

const GREY = '#8f969b', WHITE = '#dfe0dc';
const FB = { W2: [-513.36, -7298.02], dir: [0.647916, -0.761712], towersU: [0, 704.4, 1462, 2166.6], anchorU: 1083.6, supportsU: [-640.1, -357.8, 0, 704.4, 1083.6, 1462, 2166.6, 2538.2], sasTower: [1894.91, -10018.65] };
const CT = 10.06;          // cable/truss planes (66 ft apart)
const RW = 17.7;           // roadway width per deck (58 ft)
const DD = 9.5;            // upper-to-lower road surface spacing
const SUSP = 9.14;         // suspender spacing
const Y_SAD = 155.5;       // cable centre at the saddles (towers 160 m)

export function buildBayBridge(ctx) {
  const R = { ...FB, ...(ctx.refs?.bay || {}) };
  const O = new THREE.Vector2(...R.W2), d = new THREE.Vector2(...R.dir).normalize(), rt = new THREE.Vector2(-d.y, d.x);
  const toLocal = (x, z) => [(x - O.x) * d.x + (z - O.y) * d.y, (x - O.x) * rt.x + (z - O.y) * rt.y];
  const toWorld = (u, t) => [O.x + d.x * u + rt.x * t, O.y + d.y * u + rt.y * t];
  const group = ctx.frameGroup('Bay Bridge', O.x, O.y, d.x, d.y);
  const demU = (u) => { const a = R.demAxis; if (!a) return 0; const i = (u - a.u0) / a.du, k = Math.max(0, Math.min(a.h.length - 2, Math.floor(i))), f = Math.max(0, Math.min(1, i - k)); return a.h[k] * (1 - f) + a.h[k + 1] * f; };
  const ground = (u, t) => { const [x, z] = toWorld(u, t); return ctx.ground(x, z, demU(u)); };
  const [uW2, uW3, uW5, uW6] = R.towersU;
  const uCA = R.anchorU, sup = R.supportsU || FB.supportsU;
  const uW1 = sup.find((u) => u < -300 && u > -420) ?? -357.8, uW7 = sup.find((u) => u > 2400) ?? 2538.2;
  const uEnd0 = -800, uPortalW = 2648, uPortalE = 2825;

  // ---------------------------------------------------------------- west span path + profile (upper deck)
  const prof = pchip([[uEnd0, 42], [uW1, 58], [uW2, 66], [(uW2 + uW3) / 2, 70.5], [uW3, 66], [uCA, 63], [uW5, 66], [(uW5 + uW6) / 2, 70.5], [uW6, 66], [uW7, 55], [uPortalW, 49.5]]);
  const pathW = new Path(Array.from({ length: Math.ceil((uPortalW - uEnd0) / 5) + 1 }, (_, i) => { const u = Math.min(uPortalW, uEnd0 + i * 5); return [u, prof(u), 0]; }));
  const FW = (u) => pathW.frame(u - uEnd0, 3);
  const M = bayMaterials(ctx);
  const lod0 = new THREE.Group(), lod1 = new THREE.Group(), lod2 = new THREE.Group();
  group.add(lod0, lod1, lod2);
  const steel = new GeoBuilder(), conc = new GeoBuilder(), road = new GeoBuilder(), fix = new GeoBuilder();
  const steelFar = new GeoBuilder(), lattice = new GeoBuilder(), roadFar = new GeoBuilder(), sil = new GeoBuilder(), concFar = new GeoBuilder();
  const cables = [], susp = [], bayLights = [];
  const towers = [uW2, uW3, uW5, uW6];
  const nearTower = (u, m) => towers.some((tu) => Math.abs(u - tu) < m);

  // decks: upper (y=0) and lower (y=-DD) road surfaces + edge barriers; truss between
  const fr6 = pathW.frames(0, pathW.length, 6, 3), fr20 = pathW.frames(0, pathW.length, 20, 3);
  for (const y of [0, -DD]) {
    roadTop(road, fr6, RW, y);
    roadTop(roadFar, fr20, RW, y);
    // deck slab underside
    steel.sweep([[-CT, y - 0.6], [CT, y - 0.6]], fr6);
    for (const side of [-1, 1]) fix.sweep(side > 0 ? [[RW / 2 + 0.45, y], [RW / 2 + 0.45, y + 0.85], [RW / 2, y + 0.85], [RW / 2, y]] : [[-RW / 2, y], [-RW / 2, y + 0.85], [-RW / 2 - 0.45, y + 0.85], [-RW / 2 - 0.45, y]], fr6);
  }
  truss(steel, FW, uEnd0 + 2, uPortalW - 2, { t: CT, yTop: -0.3, yBot: -DD - 1.4, panel: SUSP, chord: [0.9, 1.1], web: 0.55, floors: [-1.1, -DD - 1.1], skip: (u) => nearTower(u, 5.5) });
  latticeStrips(lattice, fr20, CT, 0.4, -DD - 2.0);
  steelFar.sweep([[-CT, -0.7], [CT, -0.7]], fr20);
  steelFar.sweep([[-CT, -DD - 0.7], [CT, -DD - 0.7]], fr20);
  sil.sweep([[CT, -DD - 2], [CT, 0.5], [-CT, 0.5], [-CT, -DD - 2], [CT, -DD - 2]], pathW.frames(0, pathW.length, 40, 3));

  // ---------------------------------------------------------------- towers (two tapering braced legs)
  for (const tu of towers) {
    const yDeck = prof(tu);
    conc.box(tu - 16, -14, -29, tu + 16, 8, 29, 63 ^ 8);          // caisson pier
    concFar.box(tu - 16, -2, -29, tu + 16, 8, 29, 63 ^ 8);
    const leg = (y) => { const f = y / 160; return { hu: 4.6 - 1.7 * f, ht: 3.4 - 1.2 * f, t: CT + 0.9 - 0.9 * f }; };
    const levels = [8, 30, 52, yDeck - DD - 3, yDeck + 1, yDeck + 24, yDeck + 46, yDeck + 68, 150, 160];
    for (let i = 0; i < levels.length - 1; i++) {
      const y0 = levels[i], y1 = levels[i + 1], a = leg(y0), b = leg(y1);
      for (const side of [-1, 1]) {
        const pts0 = [[-a.hu, side * a.t - a.ht], [a.hu, side * a.t - a.ht], [a.hu, side * a.t + a.ht], [-a.hu, side * a.t + a.ht]];
        const pts1 = [[-b.hu, side * b.t - b.ht], [b.hu, side * b.t - b.ht], [b.hu, side * b.t + b.ht], [-b.hu, side * b.t + b.ht]];
        loft(steel, pts0.map(([u, t]) => [tu + u, t]), pts1.map(([u, t]) => [tu + u, t]), y0, y1);
        loft(steelFar, pts0.map(([u, t]) => [tu + u, t]), pts1.map(([u, t]) => [tu + u, t]), y0, y1);
        loft(sil, pts0.map(([u, t]) => [tu + u, t]), pts1.map(([u, t]) => [tu + u, t]), y0, y1);
      }
      // horizontal strut + X bracing panel between the legs (skip the deck zone)
      if (y0 >= yDeck - DD - 3 && y1 <= yDeck + 1.5) continue;
      const ta = leg(y0).t - leg(y0).ht, tb = leg(y1).t - leg(y1).ht;
      steel.box(tu - 1.2, y1 - 2.2, -tb, tu + 1.2, y1, tb);
      steelFar.box(tu - 1.2, y1 - 2.2, -tb, tu + 1.2, y1, tb);
      if (y1 - y0 > 6) {
        steel.beam(V(tu, y0 + 1, -ta), V(tu, y1 - 2, tb), 1.1, 1.2, V(1, 0, 0));
        steel.beam(V(tu, y0 + 1, ta), V(tu, y1 - 2, -tb), 1.1, 1.2, V(1, 0, 0));
        steelFar.beam(V(tu, y0 + 1, -ta), V(tu, y1 - 2, tb), 1.1, 1.2, V(1, 0, 0));
        steelFar.beam(V(tu, y0 + 1, ta), V(tu, y1 - 2, -tb), 1.1, 1.2, V(1, 0, 0));
      }
    }
    // tower top cap + saddles
    steel.box(tu - 3.4, 158.5, -CT - 2.8, tu + 3.4, 160.5, CT + 2.8);
    for (const side of [-1, 1]) steel.box(tu - 2.6, 160.5, side * CT - 1.4, tu + 2.6, 162.2, side * CT + 1.4);
    for (const side of [-1, 1]) ctx.lights.add(group.localToWorld(V(tu, 163, side * CT)), { color: 0xff2a14, intensity: 120, size: 0.7, minPx: 2.2, mode: MODE.DUSK, blink: { period: 2.0, duty: 0.55, phase: 0.35 } });
  }

  // ---------------------------------------------------------------- anchorages (W1, centre, W7) + approach bents
  const anchorage = (u, halfLen, yTopBlock, towerTop) => {
    const g = Math.min(ground(u, -20), ground(u, 20), ground(u - halfLen, 0), ground(u + halfLen, 0));
    const y0 = Math.min(g, 0) - 8;
    conc.box(u - halfLen, y0, -22, u + halfLen, yTopBlock, 22, 63 ^ 8);
    concFar.box(u - halfLen, Math.max(y0, -2), -22, u + halfLen, yTopBlock, 22, 63 ^ 8);
    for (const side of [-1, 1]) {
      const a = Math.min(side * 11.2, side * 22), b = Math.max(side * 11.2, side * 22);
      conc.box(u - halfLen * 0.8, yTopBlock, a, u + halfLen * 0.8, towerTop, b);
      conc.box(u - halfLen * 0.8 + 1, towerTop, a + 1, u + halfLen * 0.8 - 1, towerTop + 1.8, b - 1);
      concFar.box(u - halfLen * 0.8, yTopBlock, a, u + halfLen * 0.8, towerTop, b);
      // vertical pilasters
      for (const e of [-1, 1]) for (let t = a + 1; t < b - 1; t += 2.2) conc.box(Math.min(u + e * halfLen * 0.8, u + e * (halfLen * 0.8 + 0.4)), yTopBlock + 2, t, Math.max(u + e * halfLen * 0.8, u + e * (halfLen * 0.8 + 0.4)), towerTop - 1, t + 0.8, 63 ^ (e > 0 ? 2 : 1));
    }
  };
  anchorage(uW1, 14, prof(uW1) - DD - 2.2, prof(uW1) + 9);
  anchorage(uCA, 34, prof(uCA) - DD - 2.2, 67 + 4);
  anchorage(uW7, 12, prof(uW7) - DD - 2.2, prof(uW7) + 9);
  const bentAt = [];
  for (let u = uW1 - 45; u > uEnd0 + 5; u -= 48) bentAt.push(u);
  for (let u = uW7 + 30; u < uPortalW - 10; u += 32) bentAt.push(u);
  for (const u of bentAt) {
    const yTop = prof(u) - DD - 2.4, g0 = ground(u, -CT), g1 = ground(u, CT);
    if (yTop - Math.max(g0, g1) < 2) continue;
    bent(steel, FW(u), yTop, g0, g1, CT, 1.6);
    bent(steelFar, FW(u), yTop, g0, g1, CT, 1.6);
  }
  // west end abutment (the freeway continues as city viaduct)
  { const g = ground(uEnd0, 0); conc.box(uEnd0 - 1.5, g - 2, -CT - 1, uEnd0 + 1.5, prof(uEnd0) - 0.6, CT + 1); }
  // YBI tunnel portals (double-deck openings in a concrete face)
  for (const [pu, e] of [[uPortalW, 1], [uPortalE, -1]]) {
    const yU = e > 0 ? prof(uPortalW) : 49.5, yL = yU - DD;
    const face = pu + (e > 0 ? 0 : 0);
    const g = Math.min(ground(pu, -22), ground(pu, 22));
    conc.box(face - 1.2 * e - 0.6, Math.min(g, yL - 3), -24, face + 0.6, yU + 9, -RW / 2 - 0.6);
    conc.box(face - 1.2 * e - 0.6, Math.min(g, yL - 3), RW / 2 + 0.6, face + 0.6, yU + 9, 24);
    conc.box(face - 1.2 * e - 0.6, yU + 6.2, -RW / 2 - 0.6, face + 0.6, yU + 9, RW / 2 + 0.6);
    conc.box(face - 1.2 * e - 0.6, yL + 5.3, -RW / 2 - 0.6, face + 0.6, yU - 0.7, RW / 2 + 0.6);
    // dark tunnel interior (lined)
    conc.box(face - 30 * e - 0.1, yL - 0.8, -RW / 2 - 0.6, face - 0.6 * e, yL - 0.2, RW / 2 + 0.6);
  }

  // ---------------------------------------------------------------- cables + suspenders (+ The Bay Lights)
  const spans = [
    { a: uW1 + 8, b: uW2, ya: prof(uW1) + 6, yb: Y_SAD, sag: 6 },
    { a: uW2, b: uW3, ya: Y_SAD, yb: Y_SAD, low: prof((uW2 + uW3) / 2) + 3.0 },
    { a: uW3, b: uCA - 26, ya: Y_SAD, yb: 67 + 2, sag: 6 },
    { a: uCA + 26, b: uW5, ya: 67 + 2, yb: Y_SAD, sag: 6 },
    { a: uW5, b: uW6, ya: Y_SAD, yb: Y_SAD, low: prof((uW5 + uW6) / 2) + 3.0 },
    { a: uW6, b: uW7 - 8, ya: Y_SAD, yb: prof(uW7) + 6, sag: 6 },
  ];
  const yCab = (sp, u) => { const f = (u - sp.a) / (sp.b - sp.a); return sp.low !== undefined ? sp.ya - 4 * (sp.ya - sp.low) * f * (1 - f) : sp.ya + (sp.yb - sp.ya) * f - 4 * sp.sag * f * (1 - f); };
  for (const sp of spans) {
    for (const side of [-1, 1]) thinChain(cables, (u) => V(u, yCab(sp, u), side * CT), sp.a, sp.b, Math.ceil((sp.b - sp.a) / 8), 0.37);
    for (let u = sp.a + SUSP; u < sp.b - 3; u += SUSP) {
      if (nearTower(u, 6)) continue;
      const yb = prof(u) + 0.2, yt = yCab(sp, u) - 0.4;
      if (yt - yb < 0.6) continue;
      for (const side of [-1, 1]) (side < 0 ? bayLights : susp).push(cylMatrix(V(u, yb, side * CT), V(u, yt, side * CT), 0.05, new THREE.Matrix4()));
    }
  }
  const cabMesh = ctx.instanced('Bay cables', unitCylinder(10), M.cable, cables, { cast: true });
  const suspMesh = ctx.instanced('Bay suspenders', unitCylinder(6), M.susp, susp);
  const blMesh = ctx.instanced('The Bay Lights', unitCylinder(6), M.bayLights, bayLights);
  group.add(cabMesh, suspMesh, blMesh);

  // lamps on the upper deck edges (and lower deck ceiling lights)
  for (let u = uEnd0 + 30; u < uPortalW - 10; u += 42) {
    if (nearTower(u, 8)) continue;
    const f = FW(u);
    for (const side of [-1, 1]) {
      const base = offsetPoint(f, side * (RW / 2 + 0.25), 0.85), top = offsetPoint(f, side * (RW / 2 + 0.25), 10.5), head = offsetPoint(f, side * (RW / 2 - 1.6), 10.7);
      fix.cylinder(base, top, 0.14, 0.1, 6, false); fix.beam(top, head, 0.14, 0.14, V(0, 1, 0));
      ctx.lights.add(group.localToWorld(head.clone().setY(head.y - 0.25)), { color: 0xffd8a8, intensity: 3.0, size: 0.5, minPx: 1.3 });
      ctx.lights.add(group.localToWorld(offsetPoint(f, side * (RW / 2 - 2), -DD + 5.8)), { color: 0xffc890, intensity: 2.0, size: 0.4, minPx: 1.0 });
    }
  }

  // ---------------------------------------------------------------- meshes, LOD (west span)
  lod0.add(ctx.mesh('Bay steel', steel, M.steel, { cast: true, receive: true }), ctx.mesh('Bay road', road, M.road, { receive: true }), ctx.mesh('Bay fixtures', fix, M.fixture, { receive: true }));
  const concMesh = ctx.mesh('Bay concrete', conc, M.concrete, { cast: true, receive: true });
  lod0.add(concMesh);
  lod1.add(ctx.mesh('Bay steel far', steelFar, M.steel, { cast: true }), ctx.mesh('Bay lattice', lattice, M.lattice, { cast: true }), ctx.mesh('Bay road far', roadFar, M.road, {}), ctx.mesh('Bay concrete far', concFar, M.concrete, {}));
  lod2.add(ctx.mesh('Bay silhouette', sil, M.steel, {}));
  const bbW = new THREE.Box3().setFromObject(group);
  ctx.lod.add('Bay Bridge west', bbW, [{ max: 2400, objects: [lod0, suspMesh] }, { max: 10000, objects: [lod1, suspMesh] }, { max: 90000, objects: [lod2] }]);
  // Bay Lights visible at every distance at night (they are the point); suspenders drawn by the thin shader

  // ---------------------------------------------------------------- east span (SAS + Skyway), world-space paths
  const east = buildEastSpan(ctx, R, M, toWorld, prof(uPortalE) || 49.5);

  // ---------------------------------------------------------------- physics / registry
  const Wpt = (dy) => (u, t) => group.localToWorld(offsetPoint(FW(u), t, dy));
  ctx.deckSurfaces('Bay Bridge upper deck', Wpt(0), uEnd0, uPortalW, -RW / 2, RW / 2, { tol: 0.2, maxLen: 80 });
  ctx.deckSurfaces('Bay Bridge lower deck', Wpt(-DD), uEnd0, uPortalW, -RW / 2, RW / 2, { tol: 0.2, maxLen: 80 });
  const lanesOff = [-7.0, -3.5, 0, 3.5, 7.0];
  const wbWest = lanePolylines(group, FW, uEnd0, uPortalW, [...lanesOff].reverse(), 0.05, 20, -1);   // upper, toward SF
  const ebWest = lanePolylines(group, FW, uEnd0, uPortalW, lanesOff, -DD + 0.05, 20, 1);            // lower, toward YBI
  const tunnel = (yU, rev) => { const a = group.localToWorld(V(uPortalW, yU, 0)), b = group.localToWorld(V(uPortalE, yU, 0)); return rev ? [b, a] : [a, b]; };
  const join = (lists, extra) => lists.map((pl, i) => [...pl, ...(extra ? extra(i) : [])]);
  void tunnel; void join;
  ctx.lanes.push({ name: 'Bay Bridge westbound (upper deck)', dir: 'W', heading: ((R.heading ?? 40.4) + 180) % 360, speed: 22, lanes: [...(east?.wbLanes ? mergeLanes(east.wbLanes, wbWest) : wbWest)] });
  ctx.lanes.push({ name: 'Bay Bridge eastbound (lower deck)', dir: 'E', heading: R.heading ?? 40.4, speed: 22, lanes: [...(east?.ebLanes ? mergeLanes(ebWest, east.ebLanes) : ebWest)] });
  for (const tu of towers) ctx.excludeRect(toWorld, tu - 25, tu + 25, -35, 35);
  for (const u of [uW1, uCA, uW7]) ctx.excludeRect(toWorld, u - 45, u + 45, -30, 30);
  if (R.anchorPoly) ctx.excludePoly(R.anchorPoly, 5);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), lp = new THREE.Vector3(), box = bbW.clone().expandByScalar(5);
  ctx.world.addColliderProvider((c, r) => {
    if (box.distanceToPoint(c) > r) return null;
    lp.copy(c).applyMatrix4(inv);
    const u = lp.x, y = lp.y, t = lp.z;
    for (const tu of towers) if (Math.abs(u - tu) < 5.5 + r && Math.abs(t) < CT + 4 + r && y < 162 + r && (Math.abs(t) > CT - 4 || y > prof(tu) + 1.5 || y < prof(tu) - DD - 3)) return hitL('Bay Bridge tower', group, c, V(tu, y, t));
    for (const [au, hl] of [[uW1, 14], [uCA, 34], [uW7, 12]]) if (Math.abs(u - au) < hl + r && Math.abs(t) < 22 + r && y < (au === uCA ? 71 : prof(au) + 9) + r) return hitL('Bay Bridge anchorage', group, c, V(au, y, t));
    if (u < uEnd0 - 5 || u > uPortalW + 5) return null;
    const yr = prof(u);
    if (Math.abs(t) < CT + 1 + r && y < yr - 0.5 + r && y > yr - DD - 2.5 - r && (y < yr - DD - 0.5 || y > yr - DD + 5.5 || Math.abs(t) > RW / 2)) return hitL('Bay Bridge deck', group, c, V(u, y, t));
    for (const sp of spans) if (u > sp.a && u < sp.b) { const yc = yCab(sp, u); if (Math.abs(Math.abs(t) - CT) < 0.5 + r && Math.abs(y - yc) < 0.5 + r) return hitL('Bay Bridge cable', group, c, V(u, yc, Math.sign(t) * CT)); }
    return null;
  });
  return { name: 'Bay Bridge', group };
}

function mergeLanes(a, b) {
  // concatenate lane polylines of two consecutive carriageways (same lane count, a then b)
  return a.map((pl, i) => [...pl, ...(b[i] || b[b.length - 1])]);
}
function hitL(name, group, c, lpnt) {
  const p = group.localToWorld(lpnt.clone()); const n = c.clone().sub(p); const dd = n.length();
  return { name, point: p, normal: dd > 1e-6 ? n.divideScalar(dd) : new THREE.Vector3(0, 1, 0), depth: 1 };
}
/** Loft between two quads (same vertex count) at y0 / y1 (sides only + top cap). */
function loft(b, p0, p1, y0, y1) {
  const n = p0.length;
  for (let k = 0; k < n; k++) {
    const a0 = p0[k], b0 = p0[(k + 1) % n], a1 = p1[k], b1 = p1[(k + 1) % n];
    b.quad(V(a0[0], y0, a0[1]), V(a1[0], y1, a1[1]), V(b1[0], y1, b1[1]), V(b0[0], y0, b0[1]));
  }
  b.quad(V(p1[0][0], y1, p1[0][1]), V(p1[3][0], y1, p1[3][1]), V(p1[2][0], y1, p1[2][1]), V(p1[1][0], y1, p1[1][1]));
}

function bayMaterials(ctx) {
  const lib = ctx.mats;
  if (lib.cache.has('bay:M')) return lib.cache.get('bay:M');
  const road = lib.road('bay', {
    width: RW, period: 12.19, base: '#3d3d40', wheelPaths: [0.9, 2.4, 4.4, 5.9, 7.9, 9.4, 11.4, 12.9, 14.9, 16.4],
    lines: [{ v: 0.25, w: 0.12, color: '#e8e4d6' }, { v: RW - 0.25, w: 0.12, color: '#e8e4d6' },
      ...[1, 2, 3, 4].map((k) => ({ v: 0.35 + k * 3.4, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] }))],
  }, { spacing: 42, offset: 30 - 800, radius: 12, color: new THREE.Color(1.0, 0.75, 0.45).multiplyScalar(0.55), across: [0, 1], falloff: 0.02 });
  const bl = lib.std('baylights', { color: new THREE.Color(GREY), roughness: 0.5, metalness: 0.3 }, (m) => {
    patchNight(m, ctx.engine.sharedUniforms, { thin: true, thinDither: lib.thinDither, thinMinPx: 1.0, thinGamma: 0.35, led: 'baylights', ledIntensity: 1.6 });
  });
  const M = {
    steel: lib.paint('bay', GREY, { roughness: 0.5, metalness: 0.35, repeat: 0.25 }),
    fixture: lib.paint('bayfix', '#9aa0a4', { roughness: 0.5, detail: false }),
    concrete: lib.concrete('bay', '#b5b0a5'),
    road,
    lattice: lib.std('baylattice', { color: new THREE.Color(GREY), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide, alphaTest: 0.5 }, (m) => {
      m.alphaMap = trussTexture({ chord: 0.1 }).clone(); m.alphaMap.repeat.set(1 / (2 * SUSP), 1); m.alphaMap.needsUpdate = true; m.alphaToCoverage = !lib.thinDither;
    }),
    cable: lib.thin('baycable', '#a3a8ab', { roughness: 0.45, metalness: 0.3, minPx: 1.1, gamma: 0.45 }),
    susp: lib.thin('baysusp', '#a3a8ab', { roughness: 0.5, metalness: 0.3, minPx: 1.0, gamma: 0.5 }),
    bayLights: bl,
    white: lib.paint('sas', WHITE, { roughness: 0.45, detail: false }),
    whiteCable: lib.thin('sascable', '#e6e6e2', { roughness: 0.4, minPx: 1.1, gamma: 0.45 }),
    skyway: lib.concrete('skyway', '#c2beb4', { repeat: 0.08 }),
  };
  // SAS tower floodlit white at night
  lib.cache.set('bay:M', M);
  return M;
}

// ================================================================== East span: SAS + Skyway (+ YBI transition)
function buildEastSpan(ctx, R, M, toWorldW, yPortalU) {
  if (!R.eastEB || !R.eastWB) return null;
  const T = new THREE.Vector2(...R.sasTower);
  // local frame at the SAS tower, x along the EB direction near the tower
  const eb = R.eastEB.map((p) => new THREE.Vector2(p[0], p[1])), wb = R.eastWB.slice().reverse().map((p) => new THREE.Vector2(p[0], p[1]));
  let k = 0, best = Infinity;
  for (let i = 0; i < eb.length; i++) { const dd = eb[i].distanceTo(T); if (dd < best) { best = dd; k = i; } }
  const ax = eb[Math.min(eb.length - 1, k + 3)].clone().sub(eb[Math.max(0, k - 3)]).normalize();
  const group = ctx.frameGroup('Bay Bridge east span', T.x, T.y, ax.x, ax.y);
  const rt = new THREE.Vector2(-ax.y, ax.x);
  const L = (p) => [(p.x - T.x) * ax.x + (p.y - T.y) * ax.y, (p.x - T.x) * rt.x + (p.y - T.y) * rt.y];
  // tunnel east portal (both decks stacked there), connect smoothly into each carriageway
  const [px, pz] = toWorldW(2825, 0), [qx, qz] = toWorldW(2825 + 140, 0);
  const portal = L(new THREE.Vector2(px, pz)), portal2 = L(new THREE.Vector2(qx, qz));
  const mk = (pts, side) => {
    const loc = pts.map(L).filter(([u]) => u > portal2[0] + 60);
    const line = resample2([portal, portal2, ...loc], 6);
    return line;
  };
  const lineEB = mk(eb, 1), lineWB = mk(wb, -1);
  const uW2 = -385, uE2 = 180;
  const groundL = (u, t) => { const x = T.x + ax.x * u + rt.x * t, z = T.y + ax.y * u + rt.y * t; return ctx.ground(x, z, 0); };
  const build = (line, isEB) => {
    // profile along arc length: portal (lower deck for EB, upper for WB) -> SAS 55 m -> Skyway down to Oakland
    const s = [0]; for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const at = (u) => { let j = 0; while (j < line.length - 1 && line[j][0] < u) j++; return s[j]; };
    const sW2 = at(uW2), sE2 = at(uE2), sEnd = s[s.length - 1];
    const gEnd = ctx.hasTerrain ? groundL(line[line.length - 1][0], line[line.length - 1][1]) : 4;
    const yP = isEB ? yPortalU - DD : yPortalU;
    const prof = pchip([[0, yP], [sW2 * 0.55, 52], [sW2, 55], [sE2, 55.5], [sE2 + 700, 44], [sEnd - 380, 14], [sEnd, Math.max(3, gEnd + 1.2)]]);
    const pts = line.map((p, i) => [p[0], prof(s[i]), p[1]]);
    const path = new Path(pts);
    const F = (ss) => path.frame(ss, 4);
    return { path, F, sW2, sE2, sEnd, prof };
  };
  const E = build(lineEB, true), W = build(lineWB, false);
  const DW = 25.6, DEPTH_SAS = 5.6;
  const white = new GeoBuilder(), conc = new GeoBuilder(), road = new GeoBuilder(), concFar = new GeoBuilder(), roadFar = new GeoBuilder(), fix = new GeoBuilder();
  const lod0 = new THREE.Group(), lod1 = new THREE.Group(); group.add(lod0, lod1);
  for (const D of [E, W]) {
    const fr = D.path.frames(0, D.path.length, 8, 4), frF = D.path.frames(0, D.path.length, 30, 4);
    roadTop(road, fr, DW - 1.2); roadTop(roadFar, frF, DW - 1.2);
    const frSAS = D.path.frames(D.sW2, D.sE2, 8, 4), frSky = D.path.frames(D.sE2, D.path.length, 8, 4), frYB = D.path.frames(0, D.sW2, 8, 4);
    boxGirder(white, frSAS, DW, DEPTH_SAS, { bevel: 3.5 });
    boxGirder(conc, frSky, DW, 5.5, { bevel: 5 });
    boxGirder(conc, frYB, DW, 3.5, { bevel: 4 });
    boxGirder(concFar, frF, DW, 5, { bevel: 4, parapet: 0 });
    // Skyway + YBITS piers
    const piers = [];
    for (let ss = D.sE2 + 160; ss < D.sEnd - 60; ss += 160) piers.push([ss, 5.5]);
    for (let ss = 60; ss < D.sW2 - 20; ss += 60) piers.push([ss, 3.5]);
    piers.push([D.sW2, 5.6], [D.sE2, 5.6]);
    for (const [ss, dep] of piers) {
      const f = D.F(ss), g = groundL(f.p.x, f.p.z);
      const y0 = Math.min(g, -2) - 2, y1 = f.p.y - dep;
      if (y1 - y0 < 1.5) continue;
      pierColumn(conc, f, y0, y1, 10, 5, { cap: true });
      pierColumn(concFar, f, Math.max(y0, -2), y1, 10, 5, { cap: false });
    }
    // lamps (tall poles on the median-side barrier)
    for (let ss = 20; ss < D.path.length - 10; ss += 45) {
      const f = D.F(ss);
      const side = D === E ? -1 : 1; // inner edge (toward the other deck)
      const base = offsetPoint(f, side * (DW / 2 - 0.3), 1.0), top = offsetPoint(f, side * (DW / 2 - 0.3), 12), head = offsetPoint(f, side * (DW / 2 - 2.2), 12.2);
      fix.cylinder(base, top, 0.15, 0.1, 6, false); fix.beam(top, head, 0.12, 0.12, V(0, 1, 0));
      ctx.lights.add(group.localToWorld(head.clone().setY(head.y - 0.2)), { color: 0xf4f1ff, intensity: 3.0, size: 0.5, minPx: 1.3 });
    }
  }
  // ---------------------------------------------------------------- SAS tower (4 tapered legs + shear links)
  const TOPY = 160, legC = [[-5.2, -3.8], [5.2, -3.8], [-5.2, 3.8], [5.2, 3.8]];
  for (const [cu, ct] of legC) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const y0 = 4 + ((TOPY - 4) * i) / n, y1 = 4 + ((TOPY - 4) * (i + 1)) / n;
      const w0 = 3.4 - 1.0 * (y0 / TOPY), w1 = 3.4 - 1.0 * (y1 / TOPY);
      const pent = (w) => [[-w, -w * 0.8], [w, -w * 0.8], [w, w * 0.5], [0, w], [-w, w * 0.5]].map(([a, b]) => [cu + a, ct + Math.sign(ct) * b]);
      const p0 = pent(w0), p1 = pent(w1);
      for (let k2 = 0; k2 < 5; k2++) {
        const a0 = p0[k2], b0 = p0[(k2 + 1) % 5], a1 = p1[k2], b1 = p1[(k2 + 1) % 5];
        const q = [V(a0[0], y0, a0[1]), V(b0[0], y0, b0[1]), V(b1[0], y1, b1[1]), V(a1[0], y1, a1[1])];
        const nrm = new THREE.Vector3().subVectors(q[1], q[0]).cross(new THREE.Vector3().subVectors(q[3], q[0]));
        const cen = new THREE.Vector3(cu, (y0 + y1) / 2, ct);
        if (nrm.dot(q[0].clone().sub(cen)) < 0) white.quad(q[0], q[3], q[2], q[1]); else white.quad(q[0], q[1], q[2], q[3]);
      }
    }
  }
  for (let y = 20; y < TOPY - 4; y += 11) {
    white.box(-4.2, y, -4.6, 4.2, y + 1.4, -3.0); white.box(-4.2, y, 3.0, 4.2, y + 1.4, 4.6);
    white.box(-6.0, y + 4, -3.0, -4.4, y + 5.2, 3.0); white.box(4.4, y + 4, -3.0, 6.0, y + 5.2, 3.0);
  }
  white.box(-7.5, TOPY - 2, -5.5, 7.5, TOPY + 1.5, 5.5);
  conc.box(-12, -12, -10, 12, 4, 10, 63 ^ 8);
  concFar.box(-12, -2, -10, 12, 4, 10, 63 ^ 8);
  concFar.box(-5, 4, -4.2, 5, TOPY, 4.2, 63 ^ 8);
  ctx.lights.add(group.localToWorld(V(0, TOPY + 2.5, 0)), { color: 0xff2a14, intensity: 120, size: 0.7, minPx: 2.2, mode: MODE.DUSK, blink: { period: 2.0, duty: 0.55, phase: 0.6 } });
  // SAS tower LED lighting (white glow at night)
  patchNight(M.white, ctx.engine.sharedUniforms, { flood: { lights: [0, 1, 2, 3].map((i) => ({ pos: group.localToWorld(V(i < 2 ? -30 : 30, 40, i % 2 ? -26 : 26)), dir: new THREE.Vector3(0, 1, 0), cos: -1, color: new THREE.Color(0.9, 0.93, 1.0).multiplyScalar(1400) })) } });

  // ---------------------------------------------------------------- SAS cable loop + suspenders
  const cab = [], sus = [];
  const tIn = 2.2;
  // deck centre offsets (+ right) at u from the two paths
  const tDeck = (D, u) => { const ss = D.path.project(u, 0); return D.path.at(ss).z; };
  const yDeck = (D, u) => { const ss = D.path.project(u, 0); return D.path.at(ss).y; };
  for (const [D, side] of [[E, 1], [W, -1]]) {
    const outer = (u) => tDeck(D, u) + side * (DW / 2 - 0.6);
    const yEnd = (u) => yDeck(D, u) + 1.5;
    const cable = (u) => {
      const main = u < 0; const Lh = main ? -uW2 : uE2; const f = Math.min(1, Math.abs(u) / Lh);
      const tt = side * tIn + (outer(u) - side * tIn) * Math.pow(f, 0.85);
      const y = yEnd(u) + (TOPY - 1.5 - yEnd(u)) * Math.pow(1 - f, 2);
      return V(u, y, tt);
    };
    thinChain(cab, cable, uW2 + 4, -3, 70, 0.39); thinChain(cab, cable, 3, uE2 - 4, 36, 0.39);
    for (let u = uW2 + 10; u < uE2 - 8; u += 10) {
      if (Math.abs(u) < 14) continue;
      const c = cable(u), bot = V(u, yDeck(D, u) + 0.3, outer(u));
      if (c.y - bot.y > 1) sus.push(cylMatrix(bot, c, 0.045, new THREE.Matrix4()));
    }
  }
  // west-end loop (deviation saddle) joining the two legs
  thinChain(cab, (a) => { const an = a * Math.PI; const tw = tDeck(E, uW2 + 4) + (DW / 2 - 0.6), tn = tDeck(W, uW2 + 4) - (DW / 2 - 0.6); const tm = (tw + tn) / 2, rr = (tw - tn) / 2; return V(uW2 + 4 - Math.sin(an) * 6, yDeck(E, uW2 + 4) + 1.5, tm + Math.cos(an) * rr); }, 0, 1, 16, 0.39);
  group.add(ctx.instanced('SAS cable', unitCylinder(10), M.whiteCable, cab, { cast: true }), ctx.instanced('SAS suspenders', unitCylinder(6), M.whiteCable, sus));
  lod0.add(ctx.mesh('East span white', white, M.white, { cast: true, receive: true }), ctx.mesh('East span concrete', conc, M.skyway, { cast: true, receive: true }), ctx.mesh('East span road', road, M.road, { receive: true }), ctx.mesh('East span fixtures', fix, M.fixture, {}));
  lod1.add(ctx.mesh('East span far', concFar, M.skyway, { cast: true }), ctx.mesh('East span road far', roadFar, M.road, {}));
  const whiteFar = ctx.mesh('SAS far', white, M.white, {});
  group.add(whiteFar);
  const bb = new THREE.Box3().setFromObject(group);
  ctx.lod.add('Bay Bridge east', bb, [{ max: 2500, objects: [lod0] }, { max: 90000, objects: [lod1, whiteFar] }]);
  whiteFar.visible = false;
  // physics + lanes
  for (const [D, nm] of [[E, 'Bay Bridge east span EB'], [W, 'Bay Bridge east span WB']]) {
    ctx.deckSurfaces(nm, (ss, tt) => group.localToWorld(offsetPoint(D.F(ss), tt, 0)), 0, D.path.length, -DW / 2 + 0.6, DW / 2 - 0.6, { tol: 0.2, maxLen: 80 });
  }
  const offs = [-8.4, -4.2, 0, 4.2, 8.4];
  const ebLanes = lanePolylines(group, E.F, 0, E.path.length, offs, 0.05, 20, 1);
  const wbLanes = lanePolylines(group, W.F, 0, W.path.length, [...offs].reverse(), 0.05, 20, -1);
  ctx.excludeCircle(T.x, T.y, 40);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), lp = new THREE.Vector3(), box = bb.clone().expandByScalar(5);
  ctx.world.addColliderProvider((c, r) => {
    if (box.distanceToPoint(c) > r) return null;
    lp.copy(c).applyMatrix4(inv);
    if (Math.abs(lp.x) < 8 + r && Math.abs(lp.z) < 6 + r && lp.y < TOPY + 2 + r) return hitL('Bay Bridge SAS tower', group, c, V(0, Math.min(lp.y, TOPY), 0));
    for (const D of [E, W]) {
      const ss = D.path.project(lp.x, lp.z); if (ss <= 0.5 || ss >= D.path.length - 0.5) continue;
      const f = D.F(ss); const dz = lp.clone().sub(f.p); const tt = dz.dot(f.rh), yy = dz.y;
      if (Math.abs(tt) < DW / 2 + r && yy < -0.4 + r && yy > -6 - r) return hitL('Bay Bridge east span deck', group, c, f.p.clone().setY(f.p.y - 1));
    }
    return null;
  });
  return { group, ebLanes, wbLanes };
}
