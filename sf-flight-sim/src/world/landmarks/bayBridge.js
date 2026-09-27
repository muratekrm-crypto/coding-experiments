// San Francisco–Oakland Bay Bridge.
//
// West crossing (1936): two complete suspension bridges joined at the concrete centre anchorage
// W4 — main spans 704 m, side spans 354 m, four grey steel towers (160 m), double-deck Warren
// truss (upper deck westbound, lower deck eastbound 9 m below), necklace lights on the cables and
// The Bay Lights (LEDs on the ~300 north-side suspender ropes, animated). YBI tunnel portals.
// East span (2013): Self-Anchored Suspension span — single 160 m four-legged white tower, 385 m
// main span, 180 m back span, ONE main cable anchored at the east end in both decks and looped
// under the decks at the west end — then the twin concrete Skyway descending to Oakland.
//
// Sources: engine.data.landmarks.bridges.bayBridgeWest / bayBridgeEast (deck centrelines, deck
// heights incl. lowerDeckOffset), Overture footprints of the towers W2 W3 W5 W6, the centre
// anchorage W4 (69 x 40 m), the SAS tower (19 x 14 m), the SF anchorage block; YBI tunnel from the
// road network (tunnel segments).
import * as THREE from 'three';
import { GeoBuilder, beamWorld, roundRect } from './lib/geom.js';
import { WireSet, wireMaterial } from './lib/wires.js';
import { LIGHT_MODE } from './lib/lights.js';
import { roadTexture, enhance } from './lib/materials.js';
import { Path, smoothstep, lerp } from './lib/path.js';
import { DeckFrame, sweep, boxProfile, panelMatrix, parabola, instanced, meshOf, corridor, deckPhysics } from './lib/bridge.js';

const GREY = '#9ba2a7';
const WT = { W2: [-513, -7298], W3: [-57, -7835], W4: [189, -8123], W5: [434, -8412], W6: [890, -8948], SAS: [1895, -10019], SFA: [-779, -6984] };
const PORTAL_W = [1205, -9318], PORTAL_E = [1318, -9450], LOWER_START = [-914, -6824];
const TOP = 160, SADDLE = 156.2, LEG_C = 12.4, CT = 11.0, TR = 10.1, LOW = -9;
const ROAD = 8.85;

export function buildBayBridge(ctx) {
  const out = [];
  try { out.push(buildWest(ctx)); } catch (e) { console.error('[landmarks] Bay Bridge west failed', e); }
  try { out.push(buildEast(ctx)); } catch (e) { console.error('[landmarks] Bay Bridge east failed', e); }
  return out.filter(Boolean);
}

// =============================================================================== WEST CROSSING
function buildWest(ctx) {
  const { kit, lights, colliders, H } = ctx;
  const d = ctx.data?.landmarks?.bridges?.bayBridgeWest;
  let path;
  if (d?.deck?.length > 10) path = new Path(d.deck);
  else {
    const a = WT.W2, b = WT.W6, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const pts = []; for (let s = -790; s <= 2530; s += 20) pts.push([a[0] + ux * s, s < -200 ? 57 - Math.min(25, (-200 - s) * 0.045) : 58, a[1] + uz * s]);
    path = new Path(pts);
  }
  const F = new DeckFrame(path);
  const endT = path.tangent(path.length), endP = path.at(path.length);
  const uEnd = path.length + ((PORTAL_W[0] - endP.x) * endT.x + (PORTAL_W[1] - endP.z) * endT.z);
  const U = {}; for (const k of ['W2', 'W3', 'W4', 'W5', 'W6', 'SFA']) U[k] = F.uOf(WT[k][0], WT[k][1]);
  const uSF = U.W2 - 354, uYBI = U.W6 + 354, uA = U.W4 - 34.5, uB = U.W4 + 34.5;
  const yEnd = path.y[path.y.length - 1];
  const yU = (u) => (u <= path.length ? path.dataY(u) : yEnd);
  const yL = (u) => yU(u) + LOW;
  let uStart = 0;
  for (let u = 0; u < uSF; u += 5) { const p = F.W(u, 0, 0); if (H(p.x, p.z) < yU(u) - 3) { uStart = Math.max(0, u - 10); break; } }
  const uLow = Math.max(uStart, d ? F.uOf(LOWER_START[0], LOWER_START[1]) : 170);
  const towersU = [U.W2, U.W3, U.W5, U.W6];

  const group = new THREE.Group(); group.name = 'bayBridgeWest';
  const near = new THREE.Group(), far = new THREE.Group(); group.add(near, far);

  const mTower = kit.paint(GREY, { key: 'bbT', flood: { color: [0.3, 0.3, 0.32], y0: 60, y1: 165, bottom: 0.9, top: 0.45 }, grime: { y0: 5, y1: 50, amount: 0.2 } });
  const mSteel = kit.paint(GREY, { key: 'bbD', flood: { color: [0.08, 0.08, 0.08], y0: 0, y1: 60, bottom: 1, top: 1 }, grime: { y0: 20, y1: 60, amount: 0.1 } });
  const mFar = kit.paint('#6f7478', { key: 'bbF' });
  const mConc = kit.concrete('#aaa69c', { key: 'bbC', grime: { y0: 0, y1: 12, amount: 0.3 }, flood: { color: [0.14, 0.13, 0.12], y0: 0, y1: 90, bottom: 0.4, top: 1 } });
  const rt = roadTexture({ lanes: 5, width: ROAD * 2, median: false, key: 'bbRoad' }).clone(); rt.repeat.set(1, 1 / 12.19); rt.needsUpdate = true;
  const mRoad = enhance(new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9 }), {
    key: 'bbRoad', macro: 0.05,
    fragEmissive: 'totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * 0.035 * uNight;',
  });
  const mCable = wireMaterial({ color: '#8d9499', rough: 0.5 });
  const mLED = wireMaterial({ color: '#7d8388', rough: 0.5, led: { color: [1.0, 0.97, 0.9], intensity: 6, facing: [-F.right(U.W4).x, -F.right(U.W4).z] } });

  // ----------------------------------------------------------------- towers (instanced x4) + piers
  const tGeo = buildWestTower();
  const tMats = towersU.map((u) => new THREE.Matrix4().compose(F.W(u, 0, 0), F.quat(u), new THREE.Vector3(1, 1, 1)));
  const towers = instanced(tGeo, mTower, tMats, 'bb-towers'); towers.layers.enable(2);
  group.add(towers);

  const gc = new GeoBuilder();
  const frameAt = (g, u, t = 0) => { const a = F.tangent(u); g.setFrame(F.W(u, t, 0), a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x)); };
  for (const u of towersU) {
    frameAt(gc, u); const c = F.W(u, 0, 0); const g0 = Math.min(H(c.x, c.z), -2) - 3;
    gc.prism(roundRect(11, 21, 6, 4), g0, 8);
    const q = F.quat(u), ex = F.tangent(u), ez = new THREE.Vector3(-ex.z, 0, ex.x), ey = new THREE.Vector3(0, 1, 0);
    for (const s of [-1, 1]) colliders.obbFrame('Bay Bridge tower', c, ex, ey, ez, -4.9, 8, s * LEG_C - 2.4, 4.9, TOP, s * LEG_C + 2.4);
    for (const [y0, y1] of [[40.5, 45.5], [69, 75], [150, 156]]) colliders.obbFrame('Bay Bridge tower', c, ex, ey, ez, -1.8, y0, -LEG_C, 1.8, y1, LEG_C);
    colliders.obbFrame('Bay Bridge tower', c, ex, ey, ez, -1.2, 75, -LEG_C, 1.2, 150, LEG_C);
    colliders.obbFrame('Bay Bridge pier', c, ex, ey, ez, -11, g0, -21, 11, 8, 21);
    void q;
  }
  // centre anchorage W4
  {
    const u = U.W4, c = F.W(u, 0, 0); frameAt(gc, u); const g0 = Math.min(H(c.x, c.z), -2) - 3;
    gc.loft([{ b: g0, pts: rectPts(36.5, 22) }, { b: 12, pts: rectPts(35.5, 21) }, { b: 45, pts: rectPts(34.5, 20) }], { capTop: true });
    for (const k of [18, 30, 42]) gc.box(-34.9, k, -20.4, 34.9, k + 0.8, 20.4);                 // horizontal bands
    for (const s of [-1, 1]) {
      const c0 = s * 15;
      gc.loft([{ b: 45, pts: rectPts(34.5, 4.2, 0, c0) }, { b: 76, pts: rectPts(31, 3.6, 0, c0) }, { b: 84, pts: rectPts(26, 3.2, 0, c0) }], { capTop: true });
      for (const a of [-24, -12, 0, 12, 24]) gc.box(a - 1.2, 47, c0 + s * 3.6 - 0.35, a + 1.2, 80, c0 + s * 3.6 + 0.35);  // vertical ribs
    }
    gc.box(-24, 78, -19, 24, 86, 19);                                                              // crown beam over the decks
    gc.box(-22, 86, -17, 22, 88.5, 17);
    const ex = F.tangent(u), ez = new THREE.Vector3(-ex.z, 0, ex.x), ey = new THREE.Vector3(0, 1, 0);
    colliders.obbFrame('Bay Bridge anchorage', c, ex, ey, ez, -36, g0, -22, 36, 45, 22);
    for (const s of [-1, 1]) colliders.obbFrame('Bay Bridge anchorage', c, ex, ey, ez, -34.5, 45, s * 15 - 4.2, 34.5, 84, s * 15 + 4.2);
    colliders.obbFrame('Bay Bridge anchorage', c, ex, ey, ez, -24, 78, -19, 24, 88.5, 19);
  }
  // SF anchorage block + cable bent, YBI cable bent + anchorage
  const ySFb = yU(uSF) + 6, yYb = yU(uYBI) + 4;
  const blockAt = (u0, u1, hw, topFn, name) => {
    for (let u = u0; u < u1 - 0.1; u += 10) {
      const ub = Math.min(u1, u + 10), um = (u + ub) / 2, c = F.W(um, 0, 0);
      let g0 = Infinity; for (const t of [-hw, 0, hw]) for (const uu of [u, ub]) { const p = F.W(uu, t, 0); g0 = Math.min(g0, H(p.x, p.z)); }
      const top = topFn(um); if (top - g0 < 1) continue;
      frameAt(gc, um); gc.box(u - um - 0.05, g0 - 3, -hw, ub - um + 0.05, top, hw);
      const ex = F.tangent(um), ez = new THREE.Vector3(-ex.z, 0, ex.x);
      colliders.obbFrame(name, c, ex, new THREE.Vector3(0, 1, 0), ez, u - um, g0 - 3, -hw, ub - um, top, hw);
    }
  };
  blockAt(U.SFA - 23, U.SFA + 23, 29, () => 30, 'Bay Bridge anchorage');
  blockAt(uYBI + 4, uYBI + 50, 24, (u) => yU(u) - 11.5, 'Bay Bridge anchorage');
  for (const [u, top] of [[uSF, ySFb - 1.5], [uYBI, yYb - 1]]) {
    const c = F.W(u, 0, 0); frameAt(gc, u);
    for (const s of [-1, 1]) {
      const p = F.W(u, s * 13, 0), g0 = H(p.x, p.z) - 2;
      gc.box(-2.6, g0, s * 13 - 2.0, 2.6, top, s * 13 + 2.0);
    }
    gc.box(-2.4, yL(u) - 3.2, -13, 2.4, yL(u) - 1.6, 13);
    gc.box(-3.0, top, -15.2, 3.0, top + 1.2, 15.2);
    const ex = F.tangent(u), ez = new THREE.Vector3(-ex.z, 0, ex.x);
    for (const s of [-1, 1]) colliders.obbFrame('Bay Bridge bent', c, ex, new THREE.Vector3(0, 1, 0), ez, -2.6, 0, s * 13 - 2, 2.6, top + 1.2, s * 13 + 2);
  }
  // YBI tunnel west portal facade (+ dark tunnel mouths)
  const gDark = new GeoBuilder();
  tunnelPortal(gc, gDark, F, uEnd - 1.5, yU(uEnd - 1.5), 1, H, lights);
  const concMesh = meshOf(gc.build(), mConc, 'bb-concrete'); concMesh.layers.enable(2);
  group.add(concMesh, meshOf(gDark.build(), darkMaterial(), 'bb-tunnel', false, false));

  // ----------------------------------------------------------------- decks
  const gRoad = new GeoBuilder(), gSteel = new GeoBuilder(), gFar = new GeoBuilder();
  const roadUV = (u, t) => [(ROAD - t) / (2 * ROAD), u];
  const barR = [[ROAD + 0.5, 0], [ROAD + 0.5, 1.05], [ROAD, 1.05], [ROAD, 0]], barL = [[-ROAD, 0], [-ROAD, 1.05], [-ROAD - 0.5, 1.05], [-ROAD - 0.5, 0]];
  const slab = [[ROAD + 0.65, -0.45], [ROAD + 0.65, 0], [ROAD + 0.5, 0]], slabL = [[-ROAD - 0.5, 0], [-ROAD - 0.65, 0], [-ROAD - 0.65, -0.45], [ROAD + 0.65, -0.45]];
  sweep(gRoad, F, yU, 0, uEnd, [[ROAD, 0], [-ROAD, 0]], { uv: roadUV });
  sweep(gRoad, F, yL, uLow, uEnd, [[ROAD, 0], [-ROAD, 0]], { uv: roadUV });
  for (const yf of [yU, yL]) {
    const u0 = yf === yU ? 0 : uLow;
    sweep(gSteel, F, yf, u0, uEnd, barR); sweep(gSteel, F, yf, u0, uEnd, barL);
    sweep(gSteel, F, yf, u0, uEnd, slab); sweep(gSteel, F, yf, u0, uEnd, slabL);
  }
  // single-deck approach girders (upper deck only, before the lower deck begins)
  if (uLow > uStart + 5) { sweep(gSteel, F, yU, uStart, uLow, boxProfile(-6, 0.5, -2.6, -0.45)); sweep(gSteel, F, yU, uStart, uLow, boxProfile(6, 0.5, -2.6, -0.45)); }
  // truss panels (skip the tower portals)
  const P = 18.28, panelGeo = buildWestPanel(P), mats = [];
  const ranges = [];
  let a0 = uLow + 1;
  for (const tu of towersU) { ranges.push([a0, tu - 5.6]); a0 = tu + 5.6; }
  ranges.push([a0, uEnd - 3]);
  for (const [a, b] of ranges) {
    const n = Math.floor((b - a) / P); if (n < 1) continue;
    const off = a + (b - a - n * P) / 2;
    for (let k = 0; k < n; k++) mats.push(panelMatrix(F, yU, off + k * P, off + (k + 1) * P, P));
    sweep(gFar, F, yU, off, off + n * P, [[TR + 0.45, -10.6], [TR + 0.45, 0.3]]); sweep(gFar, F, yU, off, off + n * P, [[-TR - 0.45, 0.3], [-TR - 0.45, -10.6]]);
    sweep(gFar, F, yU, off, off + n * P, [[-TR - 0.45, -10.6], [TR + 0.45, -10.6]]);
  }
  const truss = instanced(panelGeo, mSteel, mats, 'bb-truss'); truss.layers.enable(2);
  near.add(truss);
  far.add(meshOf(gFar.build(), mFar, 'bb-truss-far', true, false));
  // approach bents (steel) on the SF side
  for (let u = uStart + 30; u < U.SFA - 30; u += 40) {
    const bottom = u >= uLow ? yL(u) - 1.7 : yU(u) - 2.7;
    const c = F.W(u, 0, 0), g0 = Math.min(H(F.W(u, -8, 0).x, F.W(u, -8, 0).z), H(F.W(u, 8, 0).x, F.W(u, 8, 0).z));
    if (bottom - g0 < 3) continue;
    const ex = F.tangent(u);
    for (const s of [-1, 1]) beamWorld(gSteel, F.W(u, s * 8.2, g0 - 2), F.W(u, s * 8.0, bottom), 1.3, 1.6, ex);
    beamWorld(gSteel, F.W(u, -10, bottom - 0.8), F.W(u, 10, bottom - 0.8), 1.4, 1.6, ex);
    colliders.obbFrame('Bay Bridge approach', c, ex, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-ex.z, 0, ex.x), -1, g0, -9, 1, bottom, 9);
  }
  const roadMesh = meshOf(gRoad.build(), mRoad, 'bb-road', false, true); roadMesh.layers.enable(2);
  const steelMesh = meshOf(gSteel.build(), mSteel, 'bb-deck'); steelMesh.layers.enable(2);
  group.add(roadMesh, steelMesh);

  // ----------------------------------------------------------------- cables, suspenders, Bay Lights
  const lowY = (ua, ub) => yU((ua + ub) / 2) + 2.6;
  const spans = [
    { a: uSF, b: U.W2, ya: ySFb, yb: SADDLE, sag: 23.6 },
    { a: U.W2, b: U.W3, ya: SADDLE, yb: SADDLE, sag: SADDLE - lowY(U.W2, U.W3) },
    { a: U.W3, b: uA, ya: SADDLE, yb: 76, sag: 22.3 },
    { a: uB, b: U.W5, ya: 76, yb: SADDLE, sag: 22.3 },
    { a: U.W5, b: U.W6, ya: SADDLE, yb: SADDLE, sag: SADDLE - lowY(U.W5, U.W6) },
    { a: U.W6, b: uYBI, ya: SADDLE, yb: yYb, sag: 23.7 },
  ];
  const cableY = (u) => { for (const s of spans) if (u >= s.a && u <= s.b) return parabola((u - s.a) / (s.b - s.a), s.ya, s.yb, s.sag); return null; };
  const wires = new WireSet(), led = new WireSet();
  let rope = 0;
  for (const side of [-1, 1]) {
    for (const [i, s] of spans.entries()) {
      const pts = [];
      const n = Math.max(8, Math.ceil((s.b - s.a) / 8));
      for (let k = 0; k <= n; k++) { const u = s.a + ((s.b - s.a) * k) / n; pts.push(F.W(u, side * CT, parabola(k / n, s.ya, s.yb, s.sag))); }
      if (i === 0) pts.unshift(F.W(U.SFA + 22, side * CT, 29));                 // backstay into the SF anchorage
      if (i === spans.length - 1) pts.push(F.W(uYBI + 26, side * CT, yU(uYBI + 26) - 12.5));
      wires.addPolyline(pts, 0.37, 0);
      for (let k = 0; k + 4 < pts.length; k += 4) colliders.capsule('Bay Bridge cable', pts[k], pts[k + 4], 0.7);
      // necklace lights
      const L = s.b - s.a, m = Math.floor(L / 12.5);
      for (let k = 1; k < m; k++) { const u = s.a + (L * k) / m, p = F.W(u, side * CT, cableY(u) + 0.6); lights.add(p.x, p.y, p.z, { color: [1.0, 0.9, 0.74], intensity: 9, size: 0.6, minPx: 1.5 }); }
      // suspenders every 30 ft
      const ns = Math.floor((L - 12) / 9.14);
      for (let k = 0; k <= ns; k++) {
        const u = s.a + 6 + ((L - 12) * k) / Math.max(1, ns), top = cableY(u) - 0.3, bot = yU(u) + 0.3;
        if (top - bot < 1.5) continue;
        const A = F.W(u, side * TR, bot), B = F.W(u, side * CT, top);
        if (side < 0) led.addPolyline(subdiv(A, B, 20), 0.04, rope++, 0); else wires.addSegment(A, B, 0.04, 1);
        colliders.capsule('Bay Bridge suspender', A, B, 0.25);
      }
    }
  }
  const wMesh = meshOf(wires.build(), mCable, 'bb-cables', false, false); wMesh.layers.enable(2);
  const lMesh = meshOf(led.build(), mLED, 'bb-baylights', false, false); lMesh.layers.enable(2);
  group.add(wMesh, lMesh);

  // ----------------------------------------------------------------- lights: aviation, deck lamps
  for (const u of towersU) for (const s of [-1, 1]) { const p = F.W(u, s * LEG_C, TOP + 0.8); lights.add(p.x, p.y, p.z, { color: [1, 0.05, 0.02], intensity: 30, size: 1.2, minPx: 2.2 }); }
  { const p = F.W(U.W4, 0, 89.5); lights.add(p.x, p.y, p.z, { color: [1, 0.05, 0.02], intensity: 22, size: 1, minPx: 2 }); }
  for (let u = uStart + 20; u < uEnd - 10; u += 42) {
    for (const s of [-1, 1]) { const p = F.W(u, s * (ROAD + 0.3), yU(u) + 9.5); lights.add(p.x, p.y, p.z, { color: [0.95, 0.9, 0.8], intensity: 6.5, size: 0.9, minPx: 1.4 }); }
    if (u > uLow) { const p = F.W(u + 21, 0, yL(u + 21) + 6.4); lights.add(p.x, p.y, p.z, { color: [1.0, 0.7, 0.4], intensity: 5, size: 0.8, minPx: 1.3 }); }
  }
  // lamp posts on the upper deck
  const lampGeo = new GeoBuilder(); lampGeo.cylinder([0, 0, 0], [0, 9.6, 0], 0.14, 0.09, 6); lampGeo.box(-0.2, 9.4, -0.9, 0.2, 9.7, 0.2);
  const lampMats = [];
  for (let u = uStart + 20; u < uEnd - 10; u += 42) for (const s of [-1, 1]) {
    const a = F.tangent(u), yaw = Math.atan2(-a.z, a.x) + (s > 0 ? 0 : Math.PI);
    lampMats.push(new THREE.Matrix4().compose(F.W(u, s * (ROAD + 0.3), yU(u) + 1.05), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
  }
  near.add(instanced(lampGeo.build(), mSteel, lampMats, 'bb-lamps', { cast: false }));

  // ----------------------------------------------------------------- physics, exclusions, LOD
  deckPhysics(ctx, F, yU, uStart, uEnd, { name: 'Bay Bridge', hw: ROAD + 0.6, top: 1.2, bottom: -10.8 });
  for (let u = 0; u < uStart - 0.5; u += 20) { const e = Math.min(uStart, u + 20); ctx.addSurface({ name: 'Bay Bridge', type: 'deck', polygon: [F.W(u, -ROAD, 0), F.W(e, -ROAD, 0), F.W(e, ROAD, 0), F.W(u, ROAD, 0)].map((v) => [v.x, v.z]), height: yU((u + e) / 2) + 0.02 }); }
  deckPhysics(ctx, F, yL, uLow, uEnd, { name: 'Bay Bridge lower deck', hw: ROAD + 0.6, top: 0.3, bottom: -1.2 });
  if (ctx.traffic) {
    const L5 = [-7.08, -3.54, 0, 3.54, 7.08], dens = 24 * (ctx.trafficDensity ?? 1);
    ctx.traffic.addDeck(F, yU, 5, uEnd - 4, L5.map((t) => ({ t, dir: -1 })), { density: dens, speed: 22 });   // upper deck: westbound
    ctx.traffic.addDeck(F, yL, uLow + 5, uEnd - 4, L5.map((t) => ({ t, dir: 1 })), { density: dens, speed: 22 }); // lower deck: eastbound
  }
  ctx.addExclusion({ polygon: corridor(F, uStart - 5, uEnd + 5, 16), tag: 'bridge', name: 'Bay Bridge' });
  for (const u of [...towersU, U.W4]) { const c = F.W(u, 0, 0); ctx.addExclusion({ x: c.x, z: c.z, radius: u === U.W4 ? 45 : 26, tag: 'bridge' }); }
  const segA = F.W(uStart, 0, 0), segB = F.W(uEnd, 0, 0);
  return {
    key: 'bayBridgeWest', name: 'Bay Bridge (West)', group,
    lods: [{ obj: near, maxDist: 2600, seg: [segA, segB] }, { obj: far, minDist: 2600, seg: [segA, segB] }],
    info: { mid: F.W(U.W4, 0, 60), towers: towersU.map((u) => F.W(u, 0, TOP)), frame: F, yU, U },
  };
}

/** Art-deco double-deck tunnel portal facing -u (dir = 1) or +u (dir = -1) at u. */
function tunnelPortal(gc, gDark, F, u, yu, dir, H, lights) {
  const c = F.W(u, 0, 0), a = F.tangent(u).multiplyScalar(dir), up = new THREE.Vector3(0, 1, 0), r = new THREE.Vector3(-a.z, 0, a.x);
  gc.setFrame(c, a, up, r); gDark.setFrame(c, a, up, r);
  const g0 = Math.min(H(c.x, c.z), yu - 14), o = ROAD + 0.6;
  gc.box(-1.5, g0, -24, 1.5, yu + 12, -o); gc.box(-1.5, g0, o, 1.5, yu + 12, 24);
  gc.box(-1.5, yu + 6.4, -o, 1.5, yu + 12, o);
  gc.box(-1.5, yu + LOW + 6.2, -o, 1.5, yu - 0.05, o);
  gc.box(-1.5, g0, -o, 1.5, yu + LOW - 0.05, o);
  gc.box(-2.2, yu + 11, -25, 2.2, yu + 13.5, 25);
  for (const k of [-18, -12, 12, 18]) gc.box(-2.0, g0, k - 1, 2.0, yu + 11, k + 1);
  for (const [y0, y1] of [[yu, yu + 6.4], [yu + LOW, yu + LOW + 6.2]]) {
    gDark.box(1.0, y0 - 0.02, -o, 1.4, y1, o);
    for (const k of [2, 14, 26]) { const p = F.W(u + dir * k, 0, y1 - 0.6); lights.add(p.x, p.y, p.z, { color: [1, 0.6, 0.25], intensity: 5, size: 0.7, minPx: 1.2, day: 0.6 }); }
  }
}

function darkMaterial() {
  return enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#0d0c0b'), roughness: 1 }), { key: 'dark', macro: 0, emissiveNight: [0.05, 0.028, 0.012] });
}

function subdiv(A, B, n) { const out = []; for (let i = 0; i <= n; i++) out.push(new THREE.Vector3().lerpVectors(A, B, i / n)); return out; }
function rectPts(ha, hc, ca = 0, cc = 0) { return [[ca + ha, cc + hc], [ca - ha, cc + hc], [ca - ha, cc - hc], [ca + ha, cc - hc]]; }

// West tower: two tapering cellular legs, X-bracing below and above the decks, portal + top struts.
function buildWestTower() {
  const g = new GeoBuilder();
  const hc = (y) => lerp(2.4, 1.8, (y - 8) / (TOP - 8)), ha = (y) => lerp(4.9, 3.4, (y - 8) / (TOP - 8));
  for (const s of [-1, 1]) {
    const c = s * LEG_C;
    g.loft([{ b: 8, pts: rectPts(ha(8) * 0.62, hc(8), 0, c) }, { b: TOP - 4, pts: rectPts(ha(TOP - 4) * 0.62, hc(TOP - 4), 0, c) }], { capTop: true });   // outer cells
    g.loft([{ b: 8, pts: rectPts(ha(8), hc(8) * 0.5, 0, c) }, { b: TOP - 4, pts: rectPts(ha(TOP - 4), hc(TOP - 4) * 0.5, 0, c) }], { capTop: true });     // central web
    g.box(-3.1, TOP - 4, c - 1.9, 3.1, TOP - 1, c + 1.9);                                  // saddle housing
    g.box(-2.4, TOP - 1, c - 1.5, 2.4, TOP, c + 1.5);
    for (const y of [45.5, 75, 115, 150]) g.box(-ha(y) * 0.62 - 0.25, y, c - hc(y) - 0.25, ha(y) * 0.62 + 0.25, y + 1.0, c + hc(y) + 0.25); // belt courses
  }
  const inner = (y) => LEG_C - hc(y);
  const strut = (y0, y1) => g.box(-1.8, y0, -inner(y0), 1.8, y1, inner(y0));
  strut(40.5, 45.5); strut(69, 75); strut(113.5, 116.5); strut(150, TOP - 1);
  const X = (y0, y1) => { const i0 = inner(y0), i1 = inner(y1); g.beam([0, y0, -i0], [0, y1, i1], 1.1, 2.4, [1, 0, 0]); g.beam([0, y0, i0], [0, y1, -i1], 1.1, 2.4, [1, 0, 0]); };
  X(9, 40.5); X(75, 113.5); X(116.5, 150);
  return g.build();
}

// Double-deck Warren truss panel (two 9.14 m panels), upper road at y = 0, lower road at y = -9.
function buildWestPanel(P) {
  const g = new GeoBuilder(), h = P / 2, yB = -10.6;
  for (const s of [-1, 1]) {
    const c = s * TR;
    g.box(0, -0.9, c - 0.4, P, 0.3, c + 0.4);
    g.box(0, yB, c - 0.4, P, yB + 1.1, c + 0.4);
    for (const a of [0, h]) g.box(a - 0.3, yB + 1.1, c - 0.3, a + 0.3, -0.9, c + 0.3);
    g.beam([0.3, -1.0, c], [h - 0.3, yB + 1.2, c], 0.5, 0.55, [0, 0, 1]);
    g.beam([h + 0.3, yB + 1.2, c], [P - 0.3, -1.0, c], 0.5, 0.55, [0, 0, 1]);
  }
  for (const a of [0, h]) { g.box(a - 0.3, -1.5, -TR, a + 0.3, -0.45, TR); g.box(a - 0.3, LOW - 1.5, -TR, a + 0.3, LOW - 0.45, TR); }
  g.beam([0, yB + 0.35, -TR], [h, yB + 0.35, TR], 0.3, 0.35);
  g.beam([h, yB + 0.35, TR], [P, yB + 0.35, -TR], 0.3, 0.35);
  for (const c of [-5, 0, 5]) { g.box(0, -1.0, c - 0.2, P, -0.45, c + 0.2); g.box(0, LOW - 1.0, c - 0.2, P, LOW - 0.45, c + 0.2); }
  return g.build();
}

// =============================================================================== EAST SPAN (SAS + Skyway)
function buildEast(ctx) {
  const { kit, lights, colliders, H } = ctx;
  const d = ctx.data?.landmarks?.bridges?.bayBridgeEast;
  let pts;
  if (d?.deck?.length > 10) pts = [[PORTAL_E[0], 57, PORTAL_E[1]], ...d.deck];
  else {
    pts = [[PORTAL_E[0], 57, PORTAL_E[1]], [1642, 52, -9829]];
    for (let k = 1; k <= 35; k++) { const a = Math.min(1, k / 8); pts.push([1642 + k * 100 * Math.sin(lerp(54, 80, a) * Math.PI / 180), Math.max(4, 52 - Math.max(0, k - 6) * 1.7), -9829 - k * 100 * Math.cos(lerp(54, 80, a) * Math.PI / 180)]); }
  }
  const path = new Path(pts);
  const F = new DeckFrame(path, { lateral: -5.3 });
  const u0 = path.s[1];                                   // start of the baked east deck
  const uT = F.uOf(WT.SAS[0], WT.SAS[1]), uW2 = uT - 180, uE2 = uT + 385;
  const yD = (u) => (u >= u0 ? path.dataY(u) : 52);
  let uEnd = path.length;
  for (let u = path.length; u > uE2; u -= 5) { const p = F.W(u, 0, 0); if (H(p.x, p.z) < yD(u) - 1.5) { uEnd = u; break; } }
  // two decks: north = westbound (t < 0), south = eastbound (+ bike path). In the YBI transition
  // they start stacked (upper 57 / lower 48 at the tunnel portal) and spread to side by side.
  const tr = (u) => smoothstep(0, u0 - 60, u);
  const decks = [
    { key: 'N', tc: (u) => -20 * tr(u), y: (u) => (u >= u0 ? yD(u) : lerp(57, 52, tr(u))), hwL: 12.5, hwR: 12.5 },
    { key: 'S', tc: (u) => 20 * tr(u), y: (u) => (u >= u0 ? yD(u) : lerp(48, 52, tr(u))), hwL: 12.5, hwR: 17.2 },
  ];

  const group = new THREE.Group(); group.name = 'bayBridgeEast';
  const near = new THREE.Group(); group.add(near);
  const mWhite = kit.paint('#e6e8e6', { key: 'sasT', flood: { color: [0.55, 0.57, 0.62], y0: 40, y1: 165, bottom: 1, top: 0.7 }, macro: 0.05 });
  const mBox = kit.paint('#d4d7d6', { key: 'sasD', flood: { color: [0.1, 0.1, 0.11], y0: 0, y1: 60, bottom: 1, top: 1 }, macro: 0.06 });
  const mConc = kit.concrete('#c6c3bb', { key: 'skyC', grime: { y0: 0, y1: 10, amount: 0.3 }, flood: { color: [0.05, 0.05, 0.05], y0: 0, y1: 60, bottom: 1, top: 1 } });
  const rt = roadTexture({ lanes: 5, width: 23.7, median: false, key: 'sasRoad' }).clone(); rt.repeat.set(1, 1 / 12.19); rt.needsUpdate = true;
  const mRoad = enhance(new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9 }), { key: 'sasRoad', macro: 0.05, fragEmissive: 'totalEmissiveRadiance += vec3(0.9, 0.92, 1.0) * 0.03 * uNight;' });
  const mWalk = kit.concrete('#9f9c95', { key: 'sasW' });
  const mCable = wireMaterial({ color: '#c9ccca', rough: 0.45, glow: [0.02, 0.022, 0.026] });

  const gRoad = new GeoBuilder(), gBox = new GeoBuilder(), gC = new GeoBuilder(), gWalk = new GeoBuilder();
  const inSAS = (u) => u > uW2 - 1 && u < uE2 + 1;
  for (const dk of decks) {
    const yf = dk.y, tcf = dk.tc;
    const rel = (arr) => (u) => arr.map(([t, dy]) => [tcf(u) + t, dy]);
    const uRoadEnd = path.length;
    sweep(gRoad, F, yf, 0, uRoadEnd, rel([[11.85, 0], [-11.85, 0]]), { uv: (u, t) => [(11.85 - (t - tcf(u))) / 23.7, u] });
    sweep(gBox, F, yf, 0, uRoadEnd, rel([[12.5, 0], [12.5, 1.1], [11.85, 1.1], [11.85, 0]]));
    sweep(gBox, F, yf, 0, uRoadEnd, rel([[-11.85, 0], [-11.85, 1.1], [-12.5, 1.1], [-12.5, 0]]));
    if (dk.hwR > 13) { sweep(gWalk, F, yf, u0, uEnd, rel([[17.2, 0.15], [12.5, 0.15]])); sweep(gBox, F, yf, u0, uEnd, rel([[17.2, -0.2], [17.2, 1.4]])); }
    // girders: steel trapezoid boxes on the SAS / YBI part, concrete haunched boxes on the Skyway
    const hwR = dk.hwR;
    const steel = (u) => [[tcf(u) + 8, -5.5], [tcf(u) + hwR, -0.3]];
    const steelL = (u) => [[tcf(u) - 12.5, -0.3], [tcf(u) - 8, -5.5], [tcf(u) + 8, -5.5]];
    sweep(gBox, F, yf, 0, uE2, steel); sweep(gBox, F, yf, 0, uE2, steelL);
    const depth = (u) => 3.4 + 2.5 * Math.pow(Math.abs(Math.cos((Math.PI * (u - uE2)) / 160)), 6);
    const concR = (u) => [[tcf(u) + 7.5, -depth(u)], [tcf(u) + hwR, -0.3]];
    const concL = (u) => [[tcf(u) - 12.5, -0.3], [tcf(u) - 7.5, -depth(u)], [tcf(u) + 7.5, -depth(u)]];
    sweep(gC, F, yf, uE2, uEnd, concR, { step: 10 }); sweep(gC, F, yf, uE2, uEnd, concL, { step: 10 });
    // piers
    let spacing = 160;
    for (let u = uE2 + 160; u < uEnd - 20; u += spacing) {
      const y = yf(u), c = F.W(u, tcf(u), 0), g0 = H(c.x, c.z) - 3, top = y - depth(u) - 0.05;
      spacing = y > 22 ? 160 : 64;
      if (top - g0 < 2) continue;
      const a = F.tangent(u); gC.setFrame(c, a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x));
      gC.loft([{ b: g0, pts: rectPts(3.2, 5) }, { b: Math.max(g0 + 1, top - 7), pts: rectPts(2.8, 4.6) }, { b: top, pts: rectPts(3.6, 8.5) }], { capTop: true });
      colliders.obbFrame('Bay Bridge pier', c, a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x), -3.6, g0, -8.5, 3.6, top, 8.5);
    }
    // YBI transition bents
    for (let u = 20; u < u0 + 60 && u < uW2 - 5; u += 38) {
      const y = yf(u), c = F.W(u, tcf(u), 0), g0 = H(c.x, c.z) - 2, top = y - 5.6;
      if (top - g0 < 3) continue;
      const a = F.tangent(u); gC.setFrame(c, a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x));
      gC.box(-2, g0, -3.5, 2, top, 3.5);
      colliders.obbFrame('Bay Bridge pier', c, a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x), -2, g0, -3.5, 2, top, 3.5);
    }
    // physics
    let uS = 0;
    while (uS < path.length - 0.5) {
      let uE = Math.min(path.length, uS + 24);
      while (uE - uS > 4 && Math.abs(yf(uE) - yf(uS)) > 0.35) uE = uS + (uE - uS) / 2;
      const um = (uS + uE) / 2, tc = tcf(um), hwR2 = um >= u0 ? hwR : 12.5;
      const poly = [F.W(uS, tc - 12.5, 0), F.W(uE, tc - 12.5, 0), F.W(uE, tc + hwR2, 0), F.W(uS, tc + hwR2, 0)].map((v) => [v.x, v.z]);
      ctx.addSurface({ name: 'Bay Bridge', type: 'deck', polygon: poly, height: yf(um) + 0.02, friction: 0.8 });
      const A = F.W(uS, tc, yf(uS)), B = F.W(uE, tc, yf(uE)), ex = B.clone().sub(A).normalize(), r = F.right(um);
      const ey = new THREE.Vector3().crossVectors(r, ex).normalize(), ez = new THREE.Vector3().crossVectors(ex, ey);
      colliders.obbFrame('Bay Bridge deck', A, ex, ey, ez, 0, inSAS(um) || um < uW2 ? -5.6 : -4.5, -13, A.distanceTo(B), 1.2, hwR2 + 0.5);
      uS = uE;
    }
    // lamps (sprites) on the outer edges + median side
    for (let u = 30; u < uEnd - 10; u += 50) for (const t of [-12.2, 12.2]) {
      const p = F.W(u, tcf(u) + t, yf(u) + 10); lights.add(p.x, p.y, p.z, { color: [0.92, 0.94, 1.0], intensity: 6, size: 0.8, minPx: 1.3 });
    }
  }
  // cross beams between the SAS decks
  for (let u = uW2 + 15; u < uE2 - 10; u += 30) beamWorld(gBox, F.W(u, -8, yD(u) - 3.2), F.W(u, 8, yD(u) - 3.2), 2.2, 2.6);

  // ----------------------------------------------------------------- SAS tower + pier
  const tGeo = buildSASTower();
  const tc0 = F.W(uT, 0, 0), tq = F.quat(uT);
  const tower = meshOf(tGeo, mWhite, 'sas-tower'); tower.position.copy(tc0); tower.quaternion.copy(tq); tower.layers.enable(2);
  group.add(tower);
  {
    const a = F.tangent(uT); gC.setFrame(tc0, a, new THREE.Vector3(0, 1, 0), new THREE.Vector3(-a.z, 0, a.x));
    const g0 = Math.min(H(tc0.x, tc0.z), -2) - 3; gC.prism(roundRect(11, 9, 3, 3), g0, 4);
    const ex = a, ez = new THREE.Vector3(-a.z, 0, a.x), ey = new THREE.Vector3(0, 1, 0);
    colliders.obbFrame('SAS tower', tc0, ex, ey, ez, -8, g0, -7.5, 8, TOP, 7.5);
  }
  // ----------------------------------------------------------------- single looping main cable
  const wires = new WireSet();
  const yW2 = yD(uW2), yE2 = yD(uE2);
  const tOutN = -32.5, tOutS = 37.2;
  const cab = (k, back) => (back ? parabola(k, 157.5, yW2 + 0.8, 12) : parabola(k, 157.5, yE2 + 0.8, 34));
  const passPts = (side) => {
    const tOut = side < 0 ? tOutN : tOutS, tTop = side * 1.2, out = [];
    for (let i = 0; i <= 40; i++) { const k = 1 - i / 40, u = lerp(uT, uE2, k); out.push(F.W(u, lerp(tTop, tOut, k), cab(k, false))); }   // E2 -> top
    for (let i = 1; i <= 24; i++) { const k = i / 24, u = lerp(uT, uW2, k); out.push(F.W(u, lerp(tTop, tOut, k), cab(k, true))); }       // top -> W2
    return out;
  };
  const north = passPts(-1), south = passPts(1).reverse();
  const loop = [];
  for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI, t = lerp(tOutN, tOutS, (1 - Math.cos(a)) / 2), y = yW2 + 0.8 - Math.sin(a) * 8.5; loop.push(F.W(uW2 - 3 * Math.sin(a), t, y)); }
  wires.addPolyline([...north, ...loop, ...south], 0.39, 0);
  for (let k = 0; k + 4 < north.length; k += 4) { colliders.capsule('SAS cable', north[k], north[k + 4], 0.7); colliders.capsule('SAS cable', south[south.length - 1 - k], south[south.length - 5 - k], 0.7); }
  // suspenders (inclined, to the deck outer edges) + cable LEDs
  for (const side of [-1, 1]) {
    const tOut = side < 0 ? tOutN : tOutS, tTop = side * 1.2;
    for (const back of [false, true]) {
      const L = back ? uT - uW2 : uE2 - uT, n = Math.floor(L / 10);
      for (let i = 1; i < n; i++) {
        const k = i / n, u = back ? uT - L * k : uT + L * k, yc = cab(k, back), yd = yD(u) + 0.4;
        if (yc - yd < 2) continue;
        const A = F.W(u, lerp(tTop, tOut, k), yc - 0.3), B = F.W(u, tOut, yd);
        wires.addSegment(B, A, 0.045, 1);
        colliders.capsule('SAS suspender', A, B, 0.25);
        const p = F.W(u, lerp(tTop, tOut, k), yc + 0.5); lights.add(p.x, p.y, p.z, { color: [0.9, 0.95, 1.0], intensity: 7, size: 0.5, minPx: 1.3 });
      }
    }
  }
  { const p = F.W(uT, 0, TOP + 1.2); lights.add(p.x, p.y, p.z, { color: [1, 0.05, 0.02], intensity: 34, size: 1.3, minPx: 2.4 }); }
  const cMesh = meshOf(wires.build(), mCable, 'sas-cable', false, false); cMesh.layers.enable(2);
  group.add(cMesh);

  const gDark = new GeoBuilder();
  tunnelPortal(gC, gDark, F, 1.5, 57, -1, H, lights);
  group.add(meshOf(gDark.build(), darkMaterial(), 'east-tunnel', false, false));
  const roadMesh = meshOf(gRoad.build(), mRoad, 'east-road', false, true); roadMesh.layers.enable(2);
  const boxMesh = meshOf(gBox.build(), mBox, 'east-steel'); boxMesh.layers.enable(2);
  const cMesh2 = meshOf(gC.build(), mConc, 'east-concrete'); cMesh2.layers.enable(2);
  group.add(roadMesh, boxMesh, cMesh2);
  near.add(meshOf(gWalk.build(), mWalk, 'east-walk', false, true));

  if (ctx.traffic) for (const dk of decks) {
    ctx.traffic.addDeck(F, dk.y, 5, path.length - 5, [-7.3, -3.65, 0, 3.65, 7.3].map((t) => ({ t, dir: dk.key === 'N' ? -1 : 1 })), { tFn: dk.tc, density: 22 * (ctx.trafficDensity ?? 1), speed: 25 });
  }
  ctx.addExclusion({ polygon: corridor(F, -5, uEnd + 5, 45), tag: 'bridge', name: 'Bay Bridge (East)' });
  const segA = F.W(0, 0, 0), segB = F.W(uEnd, 0, 0);
  return {
    key: 'bayBridgeEast', name: 'Bay Bridge (East, SAS)', group,
    lods: [{ obj: near, maxDist: 2500, seg: [segA, segB] }],
    info: { mid: F.W(uT, 0, 90), frame: F },
  };
}

// SAS tower: four tapering pentagonal-ish legs joined by shear-link beams, 160 m.
function buildSASTower() {
  const g = new GeoBuilder();
  const leg = (y) => lerp(2.35, 1.7, y / TOP);
  const pos = (y) => [lerp(4.9, 3.6, y / TOP), lerp(4.4, 3.1, y / TOP)];
  for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
    const ring = (y) => { const [pa, pc] = pos(y), r = leg(y); return { b: y, pts: [[sa * pa + r, sc * pc + r * 0.55], [sa * pa + r * 0.55, sc * pc + r], [sa * pa - r, sc * pc + r], [sa * pa - r, sc * pc - r], [sa * pa + r, sc * pc - r]] }; };
    g.loft([ring(0), ring(60), ring(120), ring(TOP - 2)], { capTop: true });
  }
  for (let y = 18; y < TOP - 8; y += 13) {
    const [pa, pc] = pos(y);
    for (const sc of [-1, 1]) g.box(-pa + 1.2, y, sc * pc - 0.9, pa - 1.2, y + 1.8, sc * pc + 0.9);
    for (const sa of [-1, 1]) g.box(sa * pa - 0.9, y + 6, -pc + 1.2, sa * pa + 0.9, y + 7.8, pc - 1.2);
  }
  const [pa, pc] = pos(TOP - 2);
  g.box(-pa - 1.8, TOP - 5, -pc - 1.6, pa + 1.8, TOP - 1, pc + 1.6);            // cable saddle grillage
  g.box(-pa - 1.2, TOP - 1, -pc - 1.0, pa + 1.2, TOP, pc + 1.0);
  return g.build();
}
