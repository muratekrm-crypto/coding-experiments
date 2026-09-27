// Golden Gate Bridge — hero model built procedurally with real dimensions.
//
// Sources: engine.data.landmarks.bridges.goldenGate (Overture deck centreline every 20 m, coastline
// crossings incl. the south-pier patch), Overture 3D building parts of the towers (leg cell
// cross-sections, setback heights 21/74/123/162/195/225 m, strut levels) and published figures:
// main span 1280 m, side spans 343 m, towers 227.4 m above water, 90 ft (27.4 m) between cables,
// cable sag ~143 m, suspenders every 50 ft (15.24 m), 25 ft (7.6 m) deep Warren stiffening truss,
// 67-68 m clearance at mid-span, Fort Point arch (98 m) at the south end.
//
// Local frame: u = metres along the deck from the SOUTH tower (+ north), t = lateral (+ east /
// right of northbound travel), y = metres above sea level.
import * as THREE from 'three';
import { GeoBuilder, beamWorld, cylinderWorld, superEllipse } from './lib/geom.js';
import { WireSet, wireMaterial } from './lib/wires.js';
import { LIGHT_MODE } from './lib/lights.js';
import { roadTexture, railingTexture, enhance, facadeMaterial, concreteTextures } from './lib/materials.js';
import { Path, Axis, hermite } from './lib/path.js';
import { DeckFrame } from './lib/bridge.js';

export const GG_ORANGE = '#c0362c';
const FALLBACK = { south: [-8630.0, -9879.0], heading: 354.69 };
const L = 1280.2, SIDE = 343, Y_T = 74.5, CROWN = 1.5, SLOPE_T = (2 * CROWN) / (L / 2);
const CT = 13.8;                      // cable / stiffening-truss plane offset
const Y_SAD = 221.5;                  // cable centre over the saddles
const SAG_SIDE = 10.3;
const ROAD_HW = 9.45;                 // roadway half width (62 ft curb to curb)
const TRUSS_BOT = -8.1;               // truss bottom below road level (clearance 67.9 m at mid-span)
const SUSP = 15.24;                   // 50 ft
const LAMP = 45.72;                   // 150 ft

// Tower leg cell sections (from the Overture parts): [y0, y1, aHalf central, band1, band2, cHalf central, band1, band2]
const LEG = [
  [13, 21, 7.8, 4.8, 2.75, 2.65, 3.75, 4.8],
  [21, 74, 6.95, 3.7, 1.85, 1.6, 2.7, 3.8],
  [74, 123, 5.85, 3.7, 1.85, 1.6, 2.7, 3.8],
  [123, 162, 4.95, 2.75, 1.85, 1.6, 2.7, 3.8],
  [162, 195, 4.95, 1.85, 0, 1.6, 2.7, 0],
  [195, 225, 3.7, 0, 0, 1.6, 0, 0],
];
const STRUTS = [[114, 123], [151, 161], [185, 193], [215, 223]];
const legHalfC = (y) => { for (const s of LEG) if (y >= s[0] && y <= s[1]) return s[7] || s[6] || s[5]; return 1.6; };

/**
 * @param {object} ctx { engine, kit, lights, colliders, H(x,z), addSurface, addExclusion }
 * @returns {{ group, lods, info }}
 */
export function buildGoldenGate(ctx) {
  const { kit, lights, colliders, H } = ctx;
  const d = ctx.data?.landmarks?.bridges?.goldenGate;

  // ------------------------------------------------------------------ path & stations
  let path, sT;
  if (d?.deck?.length > 10) {
    path = new Path(d.deck);
    sT = southTowerStation(path, d);
  } else {
    const ax = new Axis(FALLBACK.south[0], FALLBACK.south[1], FALLBACK.heading);
    const pts = []; for (let u = -840; u <= 2110; u += 20) pts.push([ax.x(u, 0), 55 + 20 * Math.min(1, (u + 840) / 1500), ax.z(u, 0)]);
    path = new Path(pts); sT = 840;
  }
  const pS = path.at(sT), pN = path.at(sT + L);
  const heading = ((Math.atan2(pN.x - pS.x, -(pN.z - pS.z)) * 180) / Math.PI + 360) % 360;
  const axis = new Axis(pS.x, pS.z, heading);

  // deck ends: where the ground comes up to the deck
  const dataY = (u) => path.dataY(sT + u);
  let U0 = -sT, U1 = path.length - sT;
  for (let u = -sT; u < 0; u += 5) { const p = path.at(sT + u); if (H(p.x, p.z) < dataY(u) - 2.5) { U0 = Math.max(-sT, u - 12); break; } }
  for (let u = path.length - sT; u > L; u -= 5) { const p = path.at(sT + u); if (H(p.x, p.z) < dataY(u) - 2.5) { U1 = Math.min(path.length - sT, u + 12); break; } }
  const yA = dataY(U0), mA = clamp((dataY(U0 + 20) - dataY(U0)) / 20, 0, 0.05);
  const yB = dataY(U1), mB = clamp((dataY(U1) - dataY(U1 - 20)) / 20, -0.05, 0.05);
  const R0 = -sT, R1 = path.length - sT;       // full extent of the baked deck (the city skips it all)
  const yRoad = (u) => {
    if (u < U0) return dataY(u);
    if (u > U1) return dataY(u);
    if (u < 0) return hermite(u, U0, yA, mA, 0, Y_T, SLOPE_T);
    if (u <= L) { const k = (u - L / 2) / (L / 2); return Y_T + CROWN * (1 - k * k); }
    return hermite(u, L, Y_T, -SLOPE_T, U1, yB, mB);
  };

  // station helpers --------------------------------------------------------------
  const _p = { x: 0, z: 0 }, _t = { x: 0, z: 0 };
  /** world point on the deck at (u, t, y) */
  const W = (u, t, y, out = new THREE.Vector3()) => {
    if (u >= -SIDE - 20 && u <= L + SIDE + 20) return axis.w(u, y, t, out);   // suspended part: exact straight axis
    path.at(sT + u, _p); path.tangent(sT + u, _t);
    return out.set(_p.x - _t.z * t, y, _p.z + _t.x * t);
  };
  const tangentAt = (u) => { if (u >= -SIDE - 20 && u <= L + SIDE + 20) return new THREE.Vector3(axis.ax, 0, axis.az); path.tangent(sT + u, _t); return new THREE.Vector3(_t.x, 0, _t.z); };

  // cable centre height ---------------------------------------------------------
  const yES = yRoad(-SIDE) + 3.4, yEN = yRoad(L + SIDE) + 1.2;
  const SAG = Y_SAD - (yRoad(L / 2) + 2.0);
  const cableY = (u) => {
    if (u >= 0 && u <= L) { const k = u / L; return Y_SAD - 4 * SAG * k * (1 - k); }
    if (u < 0 && u >= -SIDE) { const k = -u / SIDE; return Y_SAD + (yES - Y_SAD) * k - 4 * SAG_SIDE * k * (1 - k); }
    if (u > L && u <= L + SIDE) { const k = (u - L) / SIDE; return Y_SAD + (yEN - Y_SAD) * k - 4 * SAG_SIDE * k * (1 - k); }
    return 0;
  };

  const group = new THREE.Group(); group.name = 'goldenGate';
  const near = new THREE.Group(); near.name = 'gg-near';
  const far = new THREE.Group(); far.name = 'gg-far';
  group.add(near, far);

  // ------------------------------------------------------------------ materials
  const mTower = kit.paint(GG_ORANGE, { key: 'ggT', flood: { color: [0.62, 0.62, 0.62], y0: 70, y1: 230, bottom: 1.0, top: 0.6 }, grime: { y0: 8, y1: 60, amount: 0.22 } });
  const mDeck = kit.paint(GG_ORANGE, { key: 'ggD', flood: { color: [0.16, 0.16, 0.16], y0: 0, y1: 80, bottom: 0.4, top: 1.0 }, grime: { y0: 20, y1: 70, amount: 0.12 } });
  const mFar = kit.paint('#8d2a22', { key: 'ggF', flood: { color: [0.12, 0.12, 0.12], y0: 0, y1: 80, bottom: 1, top: 1 } });
  const ct = concreteTextures();
  // art-deco concrete: vertical flutes (facade shader 'windows' = recessed darker bands)
  const mConc = facadeMaterial({ key: 'ggC', base: '#b9b2a6', rough: 0.92, map: ct.map, normalMap: ct.normalMap, glass: '#8a8479', glassRough: 0.95, center: [pS.x, 0, pS.z], pitch: [2.4, 4000], win: [0.34, 0.0, 1.0], lit: 0, macro: 0.14, flood: { color: [0.28, 0.24, 0.18], y0: 0, y1: 90, bottom: 0.5, top: 1.0 } });
  const mWalk = kit.concrete('#a9a49b', { key: 'ggW' });
  const roadTex = roadTexture({ lanes: 6, width: ROAD_HW * 2, key: 'ggRoad' }).clone();
  roadTex.repeat.set(1, 1 / 12.19); roadTex.needsUpdate = true;
  const mRoad = enhance(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88, metalness: 0 }), {
    key: 'ggRoad', macro: 0.05,
    fragEmissive: `{ float along = vMapUv.y * 12.19; float pool = 0.5 + 0.5 * cos(6.2831853 * (along - ${(sT % LAMP).toFixed(2)}) / ${LAMP.toFixed(2)}); totalEmissiveRadiance += vec3(1.0, 0.5, 0.17) * (0.02 + 0.05 * pool * pool) * uNight; }`,
  });
  const railTex = railingTexture();
  const mRail = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color(GG_ORANGE), alphaMap: railTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, alphaToCoverage: true }), { key: 'ggR', macro: 0.05 });
  const mCable = wireMaterial({ color: '#b8402f', rough: 0.45, glow: [0.035, 0.012, 0.006] });

  // ------------------------------------------------------------------ towers (instanced x2)
  const towerGeo = buildTowerGeometry();
  const towers = new THREE.InstancedMesh(towerGeo, mTower, 2);
  const tq = axis.quat();
  for (let i = 0; i < 2; i++) {
    const c = W(i * L, 0, 0);
    towers.setMatrixAt(i, new THREE.Matrix4().compose(c, tq, new THREE.Vector3(1, 1, 1)));
  }
  towers.instanceMatrix.needsUpdate = true;
  towers.computeBoundingSphere();
  towers.castShadow = true; towers.receiveShadow = true; towers.layers.enable(2);
  towers.name = 'gg-towers';
  group.add(towers);

  // ------------------------------------------------------------------ concrete: piers, fender, anchorages, pylons
  const gc = new GeoBuilder();
  for (let i = 0; i < 2; i++) {
    const uc = i * L; const c = W(uc, 0, 0);
    gc.setFrame(c, axis.ex, axis.ey, axis.ez);
    const ground = Math.min(H(c.x, c.z), 0) - 3;
    gc.prism(PIER_POLY, ground, 13);
    if (i === 0) {                                     // south tower fender ring
      const outer = superEllipse(23.5, 46, 3.2, 56), inner = superEllipse(21.2, 43.7, 3.2, 56);
      ringWall(gc, outer, inner, ground, 7.0);
    }
  }
  // pylons + anchorages + arch abutments
  const pylon = (u) => {
    for (const s of [-1, 1]) {
      const c = W(u, s * 17.6, 0); const g0 = H(c.x, c.z) - 2; const yr = yRoad(u);
      gc.setFrame(c, axis.ex, axis.ey, axis.ez);
      gc.box(-5, g0, -3.6, 5, yr + 10, 3.6);
      gc.box(-4.2, yr + 10, -3.0, 4.2, yr + 15, 3.0);
      gc.box(-3.3, yr + 15, -2.3, 3.3, yr + 18.2, 2.3);
      gc.box(-2.2, yr + 18.2, -1.5, 2.2, yr + 19.2, 1.5);
      // vertical flutes on the outer faces
      for (const k of [-2.6, 0, 2.6]) gc.box(k - 0.5, yr - 6, Math.min(s * 3.6, s * 3.9), k + 0.5, yr + 9.4, Math.max(s * 3.6, s * 3.9));
      colliders.obbFrame('Golden Gate pylon', c, axis.ex, axis.ey, axis.ez, -5, g0, -3.6, 5, yr + 19.2, 3.6);
    }
  };
  const block = (u0, u1, hw, topOff, name) => {
    const n = Math.max(2, Math.ceil((u1 - u0) / 12));
    for (let k = 0; k < n; k++) {
      const ua = u0 + ((u1 - u0) * k) / n, ub = u0 + ((u1 - u0) * (k + 1)) / n, um = (ua + ub) / 2;
      const c = W(um, 0, 0); let g0 = Infinity;
      for (const tt of [-hw, 0, hw]) for (const uu of [ua, ub]) { const q = W(uu, tt, 0); g0 = Math.min(g0, H(q.x, q.z)); }
      const top = yRoad(um) + topOff; if (top - g0 < 1) continue;
      gc.setFrame(c, axis.ex, axis.ey, axis.ez);
      gc.box(ua - um - 0.05, g0 - 3, -hw, ub - um + 0.05, top, hw);
      colliders.obbFrame(name, c, axis.ex, axis.ey, axis.ez, ua - um, g0 - 3, -hw, ub - um, top, hw);
    }
  };
  pylon(-SIDE); pylon(-441); pylon(L + SIDE);
  block(-527, -447, 22, -0.4, 'Golden Gate south anchorage');
  block(L + SIDE + 6, L + SIDE + 78, 22, -0.4, 'Golden Gate north anchorage');
  // cable housings on the north anchorage
  for (const s of [-1, 1]) {
    const u = L + SIDE + 14, c = W(u, s * CT, 0), yr = yRoad(u);
    gc.setFrame(c, axis.ex, axis.ey, axis.ez); gc.box(-8, yr - 2, -3.2, 8, yr + 4.5, 3.2); gc.box(-6.5, yr + 4.5, -2.6, 6.5, yr + 6, 2.6);
  }
  // Fort Point arch abutments
  for (const u of [-SIDE - 3, -441 + 3]) {
    const c = W(u, 0, 0); gc.setFrame(c, axis.ex, axis.ey, axis.ez);
    gc.box(-5, H(c.x, c.z) - 3, -14, 5, 22, 14);
  }
  const concMesh = mesh(gc.build(), mConc, 'gg-concrete', true);
  concMesh.layers.enable(2);
  group.add(concMesh);

  // ------------------------------------------------------------------ deck (sweeps along the path)
  const sweepRanges = (skipTowers) => {
    const R = [[U0, U1]];
    if (!skipTowers) return R;
    return [[U0, -10.3], [10.3, L - 10.3], [L + 10.3, U1]];
  };
  const gRoad = new GeoBuilder(), gWalk = new GeoBuilder(), gPaint = new GeoBuilder(), gRail = new GeoBuilder();
  const road = [[ROAD_HW, 0], [-ROAD_HW, 0]];
  sweep(gRoad, R0, R1, road, (s, tt) => [(ROAD_HW - tt) / (2 * ROAD_HW), sT + s]);
  // median barrier + traffic barriers (concrete / steel)
  const median = [[0.3, 0], [0.22, 0.25], [0.1, 0.81], [-0.1, 0.81], [-0.22, 0.25], [-0.3, 0]];
  const barR = [[10.0, 0.18], [10.0, 1.05], [9.45, 1.05], [9.45, 0]], barL = [[-9.45, 0], [-9.45, 1.05], [-10.0, 1.05], [-10.0, 0.18]];
  sweep(gWalk, R0, R1, median); sweep(gPaint, R0, R1, barR); sweep(gPaint, R0, R1, barL);
  // sidewalks + outer railing (interrupted at the towers: walkways go around the legs)
  for (const [a, b] of sweepRanges(true)) {
    sweep(gWalk, a, b, [[13.25, 0.18], [10.0, 0.18]]); sweep(gWalk, a, b, [[-10.0, 0.18], [-13.25, 0.18]]);
    sweep(gRail, a, b, [[13.3, 0.18], [13.3, 1.45]], (s, tt, yy) => [s, yy - 0.18]); sweep(gRail, a, b, [[-13.3, 1.45], [-13.3, 0.18]], (s, tt, yy) => [s, yy - 0.18]);
  }
  // slab edges + underside, stringers (orange steel)
  const slab = [[13.45, -0.35], [13.45, 0.18], [13.25, 0.18]], slabL = [[-13.25, 0.18], [-13.45, 0.18], [-13.45, -0.35], [13.45, -0.35]];
  for (const [a, b] of sweepRanges(false)) {
    sweep(gPaint, a, b, slab); sweep(gPaint, a, b, slabL);
    for (const st of [-11.2, -6.8, -2.3, 2.3, 6.8, 11.2]) sweep(gPaint, a, b, boxProfile(st, -1.15, 0.22, -0.35));
  }
  // walkway bulges around the tower legs (+ their railings)
  for (let i = 0; i < 2; i++) {
    const uc = i * L, c = W(uc, 0, 0), yr = yRoad(uc);
    for (const s of [-1, 1]) {
      const poly = BULGE.map(([a, cc]) => [a, cc * s]);
      gWalk.setFrame(c, axis.ex, axis.ey, axis.ez); gWalk.cap(poly, 0, yr + 0.18, 2);
      gPaint.setFrame(c, axis.ex, axis.ey, axis.ez); gPaint.prism(poly, yr - 1.0, yr + 0.17, 1);
      const edge = BULGE_EDGE.map(([a, cc]) => [a, cc * s]);
      for (let k = 0; k + 1 < edge.length; k++) {
        const A = axis.w(uc + edge[k][0], yr + 0.18, edge[k][1]), B = axis.w(uc + edge[k + 1][0], yr + 0.18, edge[k + 1][1]);
        const L0 = A.distanceTo(B);
        gRail.quadW(A, B, B.clone().setY(B.y + 1.27), A.clone().setY(A.y + 1.27), [[0, 0], [L0, 0], [L0, 1.27], [0, 1.27]]);
      }
    }
  }
  // fascia girders where there is no stiffening truss (arch + anchorages)
  for (const [a, b] of [[-447, -SIDE], [L + SIDE, L + SIDE + 80]]) {
    sweep(gPaint, a, b, boxProfile(CT, -2.6, 0.45, -0.3)); sweep(gPaint, a, b, boxProfile(-CT, -2.6, 0.45, -0.3));
  }
  const roadMesh = mesh(gRoad.build(), mRoad, 'gg-road', false, true); roadMesh.layers.enable(2);
  const walkMesh = mesh(gWalk.build(), mWalk, 'gg-walk', true, true);
  const paintMesh = mesh(gPaint.build(), mDeck, 'gg-deck', true, true); paintMesh.layers.enable(2);
  const railMesh = mesh(gRail.build(), mRail, 'gg-rail', false, false);
  group.add(roadMesh, paintMesh); near.add(walkMesh, railMesh);

  // ------------------------------------------------------------------ stiffening truss (instanced 15.24 m panels)
  const trussRanges = [[U0 + 2, -527], [-SIDE, -10.2], [10.2, L - 10.2], [L + 10.2, L + SIDE], [L + SIDE + 80, U1 - 2]];
  const panel = buildTrussPanel();
  const mats = [];
  for (const [a, b] of trussRanges) {
    const n = Math.floor((b - a) / SUSP);
    const off = a + ((b - a) - n * SUSP) / 2;
    for (let k = 0; k < n; k++) mats.push(frameAt(off + k * SUSP, off + (k + 1) * SUSP));
  }
  const truss = new THREE.InstancedMesh(panel, mDeck, mats.length);
  mats.forEach((m, i) => truss.setMatrixAt(i, m));
  truss.instanceMatrix.needsUpdate = true; truss.computeBoundingSphere();
  truss.castShadow = true; truss.receiveShadow = true; truss.name = 'gg-truss'; truss.layers.enable(2);
  near.add(truss);
  // far LOD: solid truss band
  const gFar = new GeoBuilder();
  for (const [a, b] of trussRanges) {
    sweep(gFar, a, b, [[CT + 0.45, TRUSS_BOT], [CT + 0.45, -0.3]]); sweep(gFar, a, b, [[-CT - 0.45, -0.3], [-CT - 0.45, TRUSS_BOT]]);
    sweep(gFar, a, b, [[-CT - 0.45, TRUSS_BOT], [CT + 0.45, TRUSS_BOT]]);
  }
  const farMesh = mesh(gFar.build(), mFar, 'gg-truss-far', true, false); farMesh.layers.enable(2);
  far.add(farMesh);

  function frameAt(ua, ub) {
    const A = W(ua, 0, yRoad(ua)), B = W(ub, 0, yRoad(ub));
    const ex = B.clone().sub(A).normalize(); const t = tangentAt((ua + ub) / 2);
    const ez = new THREE.Vector3(-t.z, 0, t.x); const ey = new THREE.Vector3().crossVectors(ez, ex).normalize();
    const ez2 = new THREE.Vector3().crossVectors(ex, ey).normalize();
    const m = new THREE.Matrix4().makeBasis(ex, ey, ez2); m.setPosition(A);
    const len = A.distanceTo(B); if (Math.abs(len - SUSP) > 0.01) m.scale(new THREE.Vector3(len / SUSP, 1, 1));
    return m;
  }

  // ------------------------------------------------------------------ Fort Point arch (steel)
  {
    const g = gPaint, uc = -392, half = 49, ySpring = 22;
    const crown = yRoad(uc) - 2.6;
    const ribY = (u) => ySpring + (crown - ySpring) * (1 - ((u - uc) / half) ** 2);
    g.resetFrame();
    for (const s of [-1, 1]) {
      const tt = s * 11;
      for (let k = 0; k < 24; k++) {
        const ua = uc - half + (2 * half * k) / 24, ub = uc - half + (2 * half * (k + 1)) / 24;
        beamWorld(g, W(ua, tt, ribY(ua)), W(ub, tt, ribY(ub)), 2.0, 3.2);
      }
      for (let u = uc - half + 7; u < uc + half - 3; u += 7) {
        const y0 = ribY(u) + 1.4, y1 = yRoad(u) - 1.15;
        if (y1 - y0 > 0.5) beamWorld(g, W(u, tt, y0), W(u, tt, y1), 0.8, 0.8, new THREE.Vector3(axis.ax, 0, axis.az));
      }
    }
    for (let u = uc - half + 7; u < uc + half - 3; u += 7) beamWorld(g, W(u, -11, ribY(u)), W(u, 11, ribY(u)), 0.7, 0.9);
  }

  // ------------------------------------------------------------------ approach bents (steel towers)
  const bentAt = (u) => {
    const top = yRoad(u) + TRUSS_BOT, c = W(u, 0, 0); let g0 = Infinity;
    for (const tt of [-12, 12]) { const q = W(u, tt, 0); g0 = Math.min(g0, H(q.x, q.z)); }
    if (top - g0 < 3) return;
    const ex = tangentAt(u), ez = new THREE.Vector3(-ex.z, 0, ex.x), ey = new THREE.Vector3(0, 1, 0);
    const g = gPaint; g.resetFrame();
    for (const s of [-1, 1]) beamWorld(g, W(u, s * 11.5, g0 - 2), W(u, s * 11.2, top), 1.4, 1.8, ex);
    beamWorld(g, W(u, -13.5, top - 0.8), W(u, 13.5, top - 0.8), 1.6, 1.6, ex);
    const panels = Math.max(1, Math.round((top - g0) / 12));
    for (let k = 0; k < panels; k++) {
      const ya = g0 + ((top - g0) * k) / panels, yb = g0 + ((top - g0) * (k + 1)) / panels;
      beamWorld(g, W(u, -11.4, ya), W(u, 11.4, yb), 0.6, 0.8, ex); beamWorld(g, W(u, 11.4, ya), W(u, -11.4, yb), 0.6, 0.8, ex);
      if (k) beamWorld(g, W(u, -11.4, ya), W(u, 11.4, ya), 0.7, 0.9, ex);
    }
    colliders.obbFrame('Golden Gate approach', c, ex, ey, ez, -1, g0, -12.5, 1, top, 12.5);
  };
  for (let u = -527 - 36; u > U0 + 8; u -= 36) bentAt(u);
  for (let u = L + SIDE + 80 + 36; u < U1 - 8; u += 36) bentAt(u);
  // (rebuild the deck paint mesh with the arch + bents appended)
  paintMesh.geometry.dispose(); paintMesh.geometry = gPaint.build();

  // ------------------------------------------------------------------ main cables, suspenders, bands
  const wires = new WireSet();
  const bandMats = [];
  const cablePts = (s) => {
    const pts = [];
    const add = (u) => pts.push(W(u, s * CT, cableY(u)));
    const ancS = W(-447, s * CT, yRoad(-447) - 4), ancN = W(L + SIDE + 7, s * CT, yRoad(L + SIDE + 7) - 3.5);
    pts.push(ancS);
    for (let u = -SIDE; u < -2; u += 8) add(u);
    add(0);
    for (let u = 8; u < L - 4; u += 8) add(u);
    add(L);
    for (let u = L + 8; u < L + SIDE - 2; u += 8) add(u);
    add(L + SIDE); pts.push(ancN);
    return pts;
  };
  for (const s of [-1, 1]) {
    const pts = cablePts(s);
    wires.addPolyline(pts, 0.46, 0);
    for (let k = 0; k + 1 < pts.length; k += 4) colliders.capsule('Golden Gate main cable', pts[k], pts[Math.min(pts.length - 1, k + 4)], 0.8);
  }
  const suspU = [];
  for (let k = 1; k <= 83; k++) suspU.push(k * SUSP);
  for (let k = 1; k <= 22; k++) { suspU.push(-k * SUSP); suspU.push(L + k * SUSP); }
  for (const u of suspU) {
    for (const s of [-1, 1]) {
      const top = cableY(u), bot = yRoad(u) - 0.8;
      if (top - bot < 1.2) continue;
      for (const du of [-0.24, 0.24]) wires.addSegment(W(u + du, s * CT, top - 0.2), W(u + du, s * CT, bot), 0.045, 1);
      colliders.capsule('Golden Gate suspender', W(u, s * CT, top), W(u, s * CT, bot), 0.25);
      // cable band orientation along the local cable slope
      const y0 = cableY(u - 1), y1 = cableY(u + 1);
      const A = W(u - 1, s * CT, y0), B = W(u + 1, s * CT, y1);
      const dir = B.clone().sub(A).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      bandMats.push(new THREE.Matrix4().compose(W(u, s * CT, top), q, new THREE.Vector3(1, 1, 1)));
    }
  }
  const wireMesh = new THREE.Mesh(wires.build(), mCable); wireMesh.name = 'gg-cables'; wireMesh.layers.enable(2);
  group.add(wireMesh);
  const bandGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12, 1);
  const bands = new THREE.InstancedMesh(bandGeo, mDeck, bandMats.length);
  bandMats.forEach((m, i) => bands.setMatrixAt(i, m)); bands.instanceMatrix.needsUpdate = true; bands.computeBoundingSphere();
  bands.name = 'gg-bands'; near.add(bands);

  // ------------------------------------------------------------------ lamp posts + lights
  const lampGeo = buildLampGeometry();
  const lampMats = [];
  const firstLamp = Math.ceil((U0 + 20) / LAMP) * LAMP;
  for (let u = firstLamp; u < U1 - 15; u += LAMP) {
    if (Math.abs(u) < 14 || Math.abs(u - L) < 14) continue;
    const t = tangentAt(u);
    for (const s of [-1, 1]) {
      const base = W(u, s * 9.72, yRoad(u) + 1.05);
      const yaw = Math.atan2(-t.z, t.x) + (s > 0 ? 0 : Math.PI);
      lampMats.push(new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
      const head = W(u, s * (9.72 - 1.75), yRoad(u) + 1.05 + 7.55);
      lights.add(head.x, head.y, head.z, { color: [1.0, 0.56, 0.22], intensity: 7, size: 1.1, minPx: 1.6 });
    }
  }
  const lamps = new THREE.InstancedMesh(lampGeo, mDeck, lampMats.length);
  lampMats.forEach((m, i) => lamps.setMatrixAt(i, m)); lamps.instanceMatrix.needsUpdate = true; lamps.computeBoundingSphere();
  lamps.name = 'gg-lamps'; near.add(lamps);
  // aviation obstruction lights (tower tops, mid-height) + tower-top floods
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
    const p = W(i * L, s * CT, 228.6);
    lights.add(p.x, p.y, p.z, { color: [1, 0.05, 0.02], intensity: 34, size: 1.3, minPx: 2.4, mode: LIGHT_MODE.STEADY });
    const m = W(i * L, s * (CT + 4.2), 158);
    lights.add(m.x, m.y, m.z, { color: [1, 0.05, 0.02], intensity: 18, size: 0.9, minPx: 1.8 });
  }

  // ------------------------------------------------------------------ colliders: towers, piers, deck
  for (let i = 0; i < 2; i++) {
    const c = W(i * L, 0, 0);
    for (const s of [-1, 1]) for (const [y0, y1, a0, , , c0, c1, c2] of LEG) {
      const hc = c2 || c1 || c0;
      colliders.obbFrame('Golden Gate tower', c, axis.ex, axis.ey, axis.ez, -a0, y0, s * CT - hc, a0, y1, s * CT + hc);
    }
    for (const [y0, y1] of STRUTS) { const ic = CT - legHalfC(y0 + 0.5); colliders.obbFrame('Golden Gate tower', c, axis.ex, axis.ey, axis.ez, -1.9, y0 - 2.8, -ic, 1.9, y1, ic); }
    colliders.obbFrame('Golden Gate tower', c, axis.ex, axis.ey, axis.ez, -1.6, 13, -10, 1.6, 72, 10);
    colliders.obbFrame('Golden Gate pier', c, axis.ex, axis.ey, axis.ez, -10.3, -30, -21.2, 10.3, 13, 21.2);
    if (i === 0) for (const [a0, c0, a1, c1] of [[-23.5, -46, 23.5, -41], [-23.5, 41, 23.5, 46], [-23.5, -46, -19, 46], [19, -46, 23.5, 46]]) colliders.obbFrame('Golden Gate fender', c, axis.ex, axis.ey, axis.ez, a0, -20, c0, a1, 7, c1);
  }
  // deck boxes + drivable surfaces
  let uS = U0;
  while (uS < U1 - 0.5) {
    let uE = Math.min(U1, uS + 24);
    while (uE - uS > 4 && Math.abs(yRoad(uE) - yRoad(uS)) > 0.35) uE = uS + (uE - uS) / 2;
    const um = (uS + uE) / 2, yr = yRoad(um);
    const A = W(uS, 0, yRoad(uS)), B = W(uE, 0, yRoad(uE));
    const ex = B.clone().sub(A).normalize(), t = tangentAt(um), ez0 = new THREE.Vector3(-t.z, 0, t.x);
    const ey = new THREE.Vector3().crossVectors(ez0, ex).normalize(), ez = new THREE.Vector3().crossVectors(ex, ey);
    const len = A.distanceTo(B);
    const bottom = (um > -447 && um < -SIDE) || (um > L + SIDE && um < L + SIDE + 80) ? -2.7 : TRUSS_BOT;
    colliders.obbFrame('Golden Gate deck', A, ex, ey, ez, 0, bottom, -14.2, len, 1.3, 14.2);
    const poly = [W(uS, -13.4, 0), W(uE, -13.4, 0), W(uE, 13.4, 0), W(uS, 13.4, 0)].map((v) => [v.x, v.z]);
    ctx.addSurface({ name: 'Golden Gate Bridge', type: 'deck', polygon: poly, height: yr + 0.02, friction: 0.8 });
    uS = uE;
  }
  // ground-level ends of the baked deck: drivable surfaces only
  for (const [a, b] of [[R0, U0], [U1, R1]]) for (let u = a; u < b - 0.5; u += 20) {
    const e = Math.min(b, u + 20), poly = [W(u, -10, 0), W(e, -10, 0), W(e, 10, 0), W(u, 10, 0)].map((v) => [v.x, v.z]);
    ctx.addSurface({ name: 'Golden Gate Bridge', type: 'deck', polygon: poly, height: yRoad((u + e) / 2) + 0.02, friction: 0.8 });
  }
  // traffic: 3 + 3 lanes, northbound on the east side
  if (ctx.traffic) {
    const TF = new DeckFrame(path, { s0: sT }), dens = 22 * (ctx.trafficDensity ?? 1);
    ctx.traffic.addDeck(TF, yRoad, R0 + 5, R1 - 5, [1.83, 4.88, 7.93].map((t) => ({ t, dir: 1 })).concat([-1.83, -4.88, -7.93].map((t) => ({ t, dir: -1 }))), { density: dens, speed: 20 });
  }
  // building exclusion corridor (removes the Overture tower parts; Fort Point stays)
  const left = [], right = [];
  for (let u = U0 - 5; u <= U1 + 5; u += 25) { const a = W(u, -20, 0), b = W(u, 20, 0); left.push([a.x, a.z]); right.push([b.x, b.z]); }
  ctx.addExclusion({ polygon: left.concat(right.reverse()), tag: 'bridge', name: 'Golden Gate Bridge' });
  for (let i = 0; i < 2; i++) { const c = W(i * L, 0, 0); ctx.addExclusion({ x: c.x, z: c.z, radius: 30, tag: 'bridge' }); }

  // LOD bookkeeping: distance to the bridge segment
  const endA = W(U0, 0, 0), endB = W(U1, 0, 0);
  const lods = [
    { obj: near, maxDist: 2800, seg: [endA, endB] },
    { obj: far, minDist: 2800, seg: [endA, endB] },
  ];
  return {
    group, lods,
    info: { axis, sT, U0, U1, heading, yRoad, cableY, towerS: W(0, 0, 0), towerN: W(L, 0, 0), mid: W(L / 2, 0, yRoad(L / 2)) },
  };

  // ---------------------------------------------------------------- local helpers (closures)
  function sweep(g, ua, ub, profile, uvFn = null) {
    const step = 7.62;
    const n = Math.max(1, Math.ceil((ub - ua) / step));
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const u = ua + ((ub - ua) * i) / n, yr = yRoad(u);
      const cur = profile.map(([tt, dy]) => ({ p: W(u, tt, yr + dy), tt, dy, u }));
      if (prev) {
        for (let k = 0; k + 1 < cur.length; k++) {
          const a0 = prev[k], a1 = prev[k + 1], b0 = cur[k], b1 = cur[k + 1];
          let uv;
          if (uvFn) uv = [uvFn(a0.u, a0.tt, a0.dy), uvFn(b0.u, b0.tt, b0.dy), uvFn(b1.u, b1.tt, b1.dy), uvFn(a1.u, a1.tt, a1.dy)];
          else { const w0 = Math.hypot(a1.tt - a0.tt, a1.dy - a0.dy); uv = [[a0.u, 0], [b0.u, 0], [b0.u, w0], [a0.u, w0]]; }
          g.quadW(a0.p, b0.p, b1.p, a1.p, uv);
        }
      }
      prev = cur;
    }
  }
}

// -------------------------------------------------------------------------------- tower geometry
function buildTowerGeometry() {
  const g = new GeoBuilder();
  for (const side of [-1, 1]) {
    const cc = side * CT;
    for (const [y0, y1, a0, a1, a2, c0, c1, c2] of LEG) {
      g.box(-a0, y0, cc - c0, a0, y1, cc + c0);
      if (a1) { g.box(-a1, y0, cc - c1, a1, y1, cc - c0); g.box(-a1, y0, cc + c0, a1, y1, cc + c1); }
      if (a2) { g.box(-a2, y0, cc - c2, a2, y1, cc - c1); g.box(-a2, y0, cc + c1, a2, y1, cc + c2); }
    }
    // saddle housing + crown caps on the leg tops
    g.box(-4.4, 225, cc - 2.0, 4.4, 226.6, cc + 2.0);
    g.box(-3.4, 226.6, cc - 1.4, 3.4, 227.4, cc + 1.4);
    // small setback caps (art-deco steps) on each section top
    for (const [, y1, a0, , , c0] of LEG) if (y1 < 225) g.box(-a0 + 0.35, y1, cc - c0 + 0.35, a0 - 0.35, y1 + 0.6, cc + c0 - 0.35);
  }
  // portal struts above the deck with recessed vertical panels + stepped corbels
  for (const [y0, y1] of STRUTS) {
    const ic = CT - legHalfC(y0 + 0.5);
    g.box(-1.35, y0, -ic, 1.35, y1, ic);
    const nRib = Math.round((2 * ic) / 1.25);
    for (let k = 0; k < nRib; k++) {
      const c0 = -ic + (2 * ic * k) / nRib + 0.28, c1 = -ic + (2 * ic * (k + 1)) / nRib - 0.28;
      g.box(1.35, y0 + 0.9, c0, 1.85, y1 - 0.9, c1, 1); g.box(-1.85, y0 + 0.9, c0, -1.35, y1 - 0.9, c1, 2);
    }
    g.box(-1.85, y1 - 0.9, -ic, 1.85, y1, ic); g.box(-1.85, y0, -ic, 1.85, y0 + 0.9, ic);
    for (const s of [-1, 1]) {
      const ci = s * ic;
      g.box(-1.85, y0 - 1.4, Math.min(ci, ci - s * 1.8), 1.85, y0, Math.max(ci, ci - s * 1.8));
      g.box(-1.85, y0 - 2.8, Math.min(ci, ci - s * 0.9), 1.85, y0 - 1.4, Math.max(ci, ci - s * 0.9));
    }
  }
  // below-deck bracing: struts + two X panels between the legs
  const ic = CT - 3.8;
  g.box(-2.2, 13, -ic, 2.2, 16.5, ic);
  g.box(-2.0, 41, -ic, 2.0, 44, ic);
  g.box(-2.0, 68, -ic, 2.0, 72.4, ic);
  for (const [ya, yb] of [[16.5, 41], [44, 68]]) {
    g.beam([0, ya, -ic], [0, yb, ic], 1.6, 2.2, [1, 0, 0]);
    g.beam([0, ya, ic], [0, yb, -ic], 1.6, 2.2, [1, 0, 0]);
  }
  return g.build();
}

// Warren stiffening truss panel (15.24 m) incl. floor trusses and bottom lateral bracing, road level y = 0.
function buildTrussPanel() {
  const g = new GeoBuilder(), P = SUSP, h = P / 2, yT = -0.8, yB = TRUSS_BOT + 0.5;
  for (const s of [-1, 1]) {
    const c = s * CT;
    g.box(0, -1.3, c - 0.45, P, -0.3, c + 0.45);                 // top chord
    g.box(0, TRUSS_BOT, c - 0.45, P, TRUSS_BOT + 1.0, c + 0.45); // bottom chord
    for (const a of [0, h]) g.box(a - 0.3, TRUSS_BOT + 1.0, c - 0.35, a + 0.3, -1.3, c + 0.35); // verticals
    g.beam([0.3, yT - 0.5, c], [h - 0.3, yB, c], 0.55, 0.6, [0, 0, 1]);
    g.beam([h + 0.3, yB, c], [P - 0.3, yT - 0.5, c], 0.55, 0.6, [0, 0, 1]);
  }
  for (const a of [0, h]) {                                       // transverse floor trusses
    g.box(a - 0.25, -1.1, -CT, a + 0.25, -0.45, CT);
    g.box(a - 0.25, TRUSS_BOT + 0.3, -CT, a + 0.25, TRUSS_BOT + 0.9, CT);
    for (const c of [-6.9, 0, 6.9]) g.box(a - 0.2, TRUSS_BOT + 0.9, c - 0.2, a + 0.2, -1.1, c + 0.2);
    for (const [c0, c1, up] of [[-CT, -6.9, 1], [-6.9, 0, 0], [0, 6.9, 1], [6.9, CT, 0]]) {
      g.beam([a, up ? TRUSS_BOT + 0.9 : -1.1, c0], [a, up ? -1.1 : TRUSS_BOT + 0.9, c1], 0.3, 0.35, [1, 0, 0]);
    }
  }
  g.beam([0, TRUSS_BOT + 0.6, -CT], [h, TRUSS_BOT + 0.6, CT], 0.35, 0.4);  // bottom laterals
  g.beam([h, TRUSS_BOT + 0.6, CT], [P, TRUSS_BOT + 0.6, -CT], 0.35, 0.4);
  return g.build();
}

// Art-deco lamp standard: base at the barrier top, arm toward local -z (the road).
function buildLampGeometry() {
  const g = new GeoBuilder();
  g.cylinder([0, 0, 0], [0, 7.3, 0], 0.16, 0.1, 8, true);
  g.box(-0.22, 0, -0.22, 0.22, 0.6, 0.22);
  g.beam([0, 7.1, 0], [0, 7.6, -1.2], 0.12, 0.14);
  g.beam([0, 7.6, -1.2], [0, 7.62, -1.9], 0.12, 0.12);
  g.box(-0.22, 7.45, -2.2, 0.22, 7.7, -1.55);
  return g.build();
}

// South pier outline (tower-local a, c), from the Overture pier part (symmetrised).
const PIER_POLY = [[10.1, 18.6], [4.0, 21.1], [-4.2, 21.1], [-10.2, 18.6], [-10.2, 8.9], [-9.2, 8.9], [-9.2, -8.9], [-10.2, -8.9], [-10.2, -18.6], [-4.2, -21.1], [4.0, -21.1], [10.1, -18.6], [10.1, -8.9], [9.1, -8.9], [9.1, 8.9], [10.1, 8.9]];
// Walkway bulge around a leg (c > 0 side), and its outer railing edge.
const BULGE = [[-10.1, 9.7], [9.9, 9.7], [9.9, 17.5], [6.4, 20.3], [2.0, 21.3], [-2.5, 21.3], [-6.6, 20.3], [-10.1, 17.5]];
const BULGE_EDGE = [[-10.1, 13.3], [-10.1, 17.5], [-6.6, 20.3], [-2.5, 21.3], [2.0, 21.3], [6.4, 20.3], [9.9, 17.5], [9.9, 13.3]];

function boxProfile(tc, y0, hw, y1) { return [[tc + hw, y0], [tc + hw, y1], [tc - hw, y1], [tc - hw, y0], [tc + hw, y0]]; }

function ringWall(g, outer, inner, y0, y1) {
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, o0 = outer[i], o1 = outer[j], i0 = inner[i], i1 = inner[j];
    g.quadL([o1[0], y0, o1[1]], [o0[0], y0, o0[1]], [o0[0], y1, o0[1]], [o1[0], y1, o1[1]], [[0, y0], [1, y0], [1, y1], [0, y1]]);
    g.quadL([i0[0], y0, i0[1]], [i1[0], y0, i1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]], [[0, y0], [1, y0], [1, y1], [0, y1]]);
    g.quadL([o0[0], y1, o0[1]], [i0[0], y1, i0[1]], [i1[0], y1, i1[1]], [o1[0], y1, o1[1]], [[o0[0], o0[1]], [i0[0], i0[1]], [i1[0], i1[1]], [o1[0], o1[1]]]);
  }
}

function southTowerStation(path, d) {
  const sh = d.shoreAll || d.shore || [];
  const S = sh.map((p) => path.project(p[0], p[1])).sort((a, b) => a - b);
  for (let i = 1; i + 1 < S.length; i++) if (S[i + 1] - S[i] < 80 && S[i] - S[0] > 200 && S[i] - S[0] < 520) return (S[i] + S[i + 1]) / 2;
  if (S.length) return S[0] + 334;
  return path.length * 0.284;
}

function mesh(geo, mat, name, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = receive; return m;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
void cylinderWorld;
