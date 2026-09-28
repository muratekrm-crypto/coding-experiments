// Golden Gate Bridge — hero landmark, built procedurally with real dimensions.
//
// Positions: tower centres from Overture/OSM 3D building parts (models/landmarks/refs.json via tools/E/extract_refs.py),
// span 1,280.6 m, heading 354.7 deg; tower leg plans (stepped cell sections) and strut levels from the same parts;
// pylons S2/S1/N1 from Overture bridge supports; carriageway centrelines (NB/SB) from Overture segments.
// Published figures: towers 227.4 m above water, cables 27.4 m (90 ft) apart, 0.92 m diameter, suspenders every
// 15.24 m (50 ft), 7.62 m (25 ft) deep Warren stiffening truss, 67 m (220 ft) clearance at mid-span,
// 18.9 m (62 ft) roadway (6 lanes) + 3 m sidewalks, Fort Point arch (98 m) between S2 and S1.
//
// Local frame: x = u metres along the axis from the SOUTH tower (+ north), z = t lateral (+ east = right of
// northbound traffic), y = metres above sea level. Group placed at the south tower centre.
import * as THREE from 'three';
import { GeoBuilder, V } from './lib/geom.js';
import { Path, pchip, offsetPoint, resample2 } from './lib/path.js';
import { unitCylinder, cylMatrix, patchNight, railingTexture, trussTexture } from './lib/materials.js';
import { MODE } from './lib/lights.js';

export const GG_ORANGE = '#c0362c';
const FALLBACK = {
  S: [-8630.02, -9879.81], N: [-8748.41, -11154.92], span: 1280.59, pylonsU: [-452.0, -345.5, 1627.9], towerParts: null,
};
const CT = 13.72;            // cable / truss plane offset (90 ft between cables)
const Y_TOWER_ROAD = 74.7;   // road level at the towers (OSM tower parts)
const CROWN = 2.1;           // main-span camber
const Y_SAD = 225.3;         // cable centre over the tower saddles
const SAG = 145.0;           // main-span cable sag
const ROAD_HW = 9.45;        // 62 ft curb to curb
const WALK_IN = 9.85, WALK_OUT = 13.05, WALK_Y = 0.22;
const TRUSS_TOP = -0.8, TRUSS_BOT = -8.42; // chord centres relative to the road surface
const PANEL = 7.62;          // 25 ft truss panels
const SUSP = 15.24;          // 50 ft suspender spacing
const LAMP = 45.72;          // lamp post spacing (150 ft)

export function buildGoldenGate(ctx) {
  const R = ctx.refs?.gg || FALLBACK;
  const S = new THREE.Vector2(R.S[0], R.S[1]), Nt = new THREE.Vector2(R.N[0], R.N[1]);
  const L = R.span || S.distanceTo(Nt);
  const d = new THREE.Vector2().subVectors(Nt, S).normalize();
  const rt = new THREE.Vector2(-d.y, d.x);
  const toLocal = (x, z) => [(x - S.x) * d.x + (z - S.y) * d.y, (x - S.x) * rt.x + (z - S.y) * rt.y];
  const toWorld = (u, t) => [S.x + d.x * u + rt.x * t, S.y + d.y * u + rt.y * t];
  const [uS2, uS1, uN1] = R.pylonsU?.length === 3 ? R.pylonsU : FALLBACK.pylonsU;

  const group = ctx.frameGroup('Golden Gate Bridge', S.x, S.y, d.x, d.y);
  const ground = (u, t) => { const [x, z] = toWorld(u, t); return ctx.ground(x, z, demAxis(R, u)); };

  // ------------------------------------------------------------------ centreline path (local 2D)
  const pts2 = [];
  const south = (R.roadSouth || []).map(([x, z]) => toLocal(x, z)).filter(([u]) => u < -482).reverse();
  const north = (R.roadNorth || []).map(([x, z]) => toLocal(x, z)).filter(([u]) => u > 1815);
  for (const p of south) if (p[0] > -673) pts2.push(p);
  if (!south.length) pts2.push([-672, 0]);
  for (let u = -480; u <= 1810; u += 10) pts2.push([u, 0]);
  for (const p of north) if (p[0] < 2047) pts2.push(p);
  if (!north.length) pts2.push([2046, 0]);
  const line = resample2(pts2, 4);
  // arc length offset so that sigma = u on the straight part
  let acc = 0, s0 = 0;
  for (let i = 1; i < line.length; i++) {
    const seg = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (line[i - 1][0] < 0 && line[i][0] >= 0) s0 = acc + seg * (-line[i - 1][0] / (line[i][0] - line[i - 1][0]));
    acc += seg;
  }
  const sigEndS = -s0, sigEndN = acc - s0;
  // elevation profile along sigma
  const gS = ground(line[0][0], line[0][1]), gN = ground(line[line.length - 1][0], line[line.length - 1][1]);
  const yEndS = clamp(Number.isFinite(gS) && ctx.hasTerrain ? gS + 0.8 : 57.5, 54, 62);
  const yEndN = clamp(Number.isFinite(gN) && ctx.hasTerrain ? gN + 0.8 : 75.5, 72, 79);
  const southProf = pchip([[sigEndS, yEndS], [uS2, 63.6], [uS1, 66.8], [0, Y_TOWER_ROAD]]);
  const northProf = pchip([[L, Y_TOWER_ROAD], [uN1, 75.0], [sigEndN, yEndN]]);
  const yRoad = (sg) => sg < 0 ? southProf(sg) : sg <= L ? Y_TOWER_ROAD + 4 * CROWN * (sg / L) * (1 - sg / L) : northProf(sg);
  const pts3 = []; acc = 0;
  for (let i = 0; i < line.length; i++) {
    if (i) acc += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    pts3.push([line[i][0], yRoad(acc - s0), line[i][1]]);
  }
  const path = new Path(pts3);
  const P = (sg) => sg + s0;                         // sigma -> path arc length
  const F = (sg) => path.frame(P(sg), 3);
  const sgMin = sigEndS, sgMax = sigEndN;

  // cable height (centre) at u on side +-1
  const yA_S = yRoad(uS1) + 8, yA_N = yRoad(uN1) + 8;
  const yCable = (u) => {
    if (u >= 0 && u <= L) return Y_SAD - 4 * SAG * (u / L) * (1 - u / L);
    if (u < 0) { const f = (u - uS1) / -uS1; return yA_S + (Y_SAD - yA_S) * f - 4 * 7 * f * (1 - f); }
    const f = (u - L) / (uN1 - L); return Y_SAD + (yA_N - Y_SAD) * f - 4 * 7 * f * (1 - f);
  };

  const M = ggMaterials(ctx, toWorld, L);
  const lod0 = new THREE.Group(), lod1 = new THREE.Group(), lod2 = new THREE.Group(), always = new THREE.Group();
  lod0.name = 'GG-lod0'; lod1.name = 'GG-lod1'; lod2.name = 'GG-lod2'; always.name = 'GG-thin';
  group.add(lod0, lod1, lod2, always);

  const steel = new GeoBuilder(), concrete = new GeoBuilder(), road = new GeoBuilder(), walk = new GeoBuilder(),
    rail = new GeoBuilder(), barrier = new GeoBuilder(), fix = new GeoBuilder(), lattice = new GeoBuilder();
  const steelFar = new GeoBuilder(), concFar = new GeoBuilder(), roadFar = new GeoBuilder();
  const steelSil = new GeoBuilder();
  const towersU = [0, L];
  const nearTower = (sg, m) => towersU.some((tu) => Math.abs(sg - tu) < m);

  // ------------------------------------------------------------------ deck (road, walks, barriers, railings)
  const deckFrames = path.frames(0, path.length, 6, 3);
  const segRanges = splitRanges(sgMin, sgMax, towersU.map((tu) => [tu - 8.6, tu + 8.6]));
  road.sweep([[-ROAD_HW, 0], [ROAD_HW, 0]].reverse(), deckFrames, { uScale: 1 / (2 * ROAD_HW) });
  for (const side of [-1, 1]) {
    for (const [a, b] of segRanges) {
      const fr = path.frames(P(a), P(b), 6, 3);
      // sidewalk slab (top + outer face) and curb
      walk.sweep(side > 0 ? [[WALK_OUT, WALK_Y], [WALK_IN, WALK_Y]] : [[-WALK_IN, WALK_Y], [-WALK_OUT, WALK_Y]], fr);
      steel.sweep(side > 0 ? [[WALK_OUT, -0.5], [WALK_OUT, WALK_Y]] : [[-WALK_OUT, WALK_Y], [-WALK_OUT, -0.5]], fr);
      // inner traffic barrier (steel rail on posts, simplified as a box profile)
      fix.sweep(side > 0 ? [[WALK_IN, WALK_Y], [WALK_IN - 0.02, 0.85], [ROAD_HW + 0.05, 0.85], [ROAD_HW, 0]] : [[-ROAD_HW, 0], [-ROAD_HW - 0.05, 0.85], [-WALK_IN + 0.02, 0.85], [-WALK_IN, WALK_Y]], fr);
      // outer pedestrian railing: textured bar fence (both faces)
      const rs = side * (WALK_OUT - 0.08);
      { const v0 = rail.vertexCount; rail.sweep([[rs, WALK_Y], [rs, WALK_Y + 1.27]], fr, { uScale: 1 / 1.27 }); swapUV(rail, v0); }
      // railing top cap (CCW box section)
      fix.sweep([[rs + 0.08, WALK_Y + 1.27], [rs + 0.08, WALK_Y + 1.36], [rs - 0.08, WALK_Y + 1.36], [rs - 0.08, WALK_Y + 1.27]], fr);
    }
  }
  // median barrier (moveable "zipper" barrier)
  barrier.sweep([[0.3, 0], [0.12, 0.82], [-0.12, 0.82], [-0.3, 0]], deckFrames);
  // deck plate underside + fascia (orange orthotropic deck)
  steel.sweep([[-WALK_OUT, -0.5], [WALK_OUT, -0.5]], deckFrames);

  // sidewalk detours around the tower legs (platforms outside the legs) + railings
  for (const tu of towersU) {
    const f = F(tu), y0 = f.p.y;
    for (const side of [-1, 1]) {
      const tIn = side * 17.45, tOut = side * 21.2;
      const pl = [[-9.9, Math.min(tIn, tOut)], [9.9, Math.min(tIn, tOut)], [9.9, Math.max(tIn, tOut)], [-9.9, Math.max(tIn, tOut)]];
      concrete.prism(pl.map(([a, b]) => [tu + a, b]), y0 - 1.0, y0 + WALK_Y, {});
      steel.box(tu - 9.9, y0 + WALK_Y, side > 0 ? 21.1 : -21.3, tu + 9.9, y0 + WALK_Y + 1.3, side > 0 ? 21.3 : -21.1);
      // connecting walks between the main walk and the detour platform (both ends)
      for (const e of [-1, 1]) {
        const ua = tu + e * 8.6, ub = tu + e * 9.9;
        concrete.box(Math.min(ua, ub), y0 - 0.6, Math.min(side * WALK_IN, tOut), Math.max(ua, ub), y0 + WALK_Y, Math.max(side * WALK_IN, tOut));
      }
    }
  }

  // ------------------------------------------------------------------ stiffening / deck truss, floor system
  const members = { top: [], bot: [] };
  const nPanel = Math.floor((sgMax - sgMin) / PANEL);
  const k0 = Math.ceil(sgMin / PANEL);
  let prev = null;
  for (let k = k0; k * PANEL <= sgMax; k++) {
    const sg = k * PANEL;
    const f = F(sg);
    const nodes = {};
    for (const side of [-1, 1]) {
      nodes[side] = { top: offsetPoint(f, side * CT, TRUSS_TOP), bot: offsetPoint(f, side * CT, TRUSS_BOT) };
    }
    const skip = nearTower(sg, 7.5) || (prev && nearTower(sg - PANEL / 2, 7.5));
    if (!nearTower(sg, 7.5)) {
      for (const side of [-1, 1]) {
        const n = nodes[side];
        steel.beam(n.top, n.bot, 0.55, 0.7, f.th);                                   // vertical
        if (prev && !skip) {
          const p = prev.nodes[side];
          steel.beam(p.top, n.top, 0.95, 1.05, V(0, 1, 0));                          // top chord
          steel.beam(p.bot, n.bot, 0.95, 1.05, V(0, 1, 0));                          // bottom chord
          if (k % 2) steel.beam(p.top, n.bot, 0.5, 0.6, V(0, 1, 0)); else steel.beam(p.bot, n.top, 0.5, 0.6, V(0, 1, 0)); // Warren diagonal
          steelFar.beam(p.top.clone().add(n.top).multiplyScalar(0.5).setY((p.top.y + n.top.y) / 2 + 0.5), p.bot.clone().add(n.bot).multiplyScalar(0.5).setY((p.bot.y + n.bot.y) / 2 - 0.5), 0.6, PANEL, f.th, 1 | 2 | 16 | 32);
        }
      }
      // floor beam across + bottom lateral bracing (X every two panels)
      steel.beam(offsetPoint(f, -CT, -1.35), offsetPoint(f, CT, -1.35), 0.5, 1.5, V(0, 1, 0));
      if (prev && !skip) {
        if (k % 2 === 0) {
          steel.beam(prev.nodes[-1].bot, nodes[1].bot, 0.35, 0.35, V(0, 1, 0));
          steel.beam(prev.nodes[1].bot, nodes[-1].bot, 0.35, 0.35, V(0, 1, 0));
        }
        // stringers under the road (6)
        for (const st of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) steel.beam(offsetPoint(prev.f, st, -0.95), offsetPoint(f, st, -0.95), 0.3, 0.9, V(0, 1, 0));
      }
    }
    prev = { k, f, nodes };
  }
  void nPanel; void members;

  // far deck (lod1/lod2): road slab + truss band as solid boxes
  const farFrames = path.frames(0, path.length, 20, 3);
  roadFar.sweep([[ROAD_HW, 0], [-ROAD_HW, 0]], farFrames, { uScale: 1 / (2 * ROAD_HW) });
  concFar.sweep([[WALK_OUT, WALK_Y], [WALK_IN, WALK_Y]], farFrames);
  concFar.sweep([[-WALK_IN, WALK_Y], [-WALK_OUT, WALK_Y]], farFrames);
  {
    const b = steelSil;
    b.sweep([[CT + 0.5, -8.9], [CT + 0.5, WALK_Y + 1.2], [WALK_OUT - 0.1, WALK_Y + 1.2]], farFrames);
    b.sweep([[-WALK_OUT + 0.1, WALK_Y + 1.2], [-CT - 0.5, WALK_Y + 1.2], [-CT - 0.5, -8.9]], farFrames);
    b.sweep([[-CT - 0.5, -8.9], [CT + 0.5, -8.9]], farFrames);
    // lod1: deck plate + fascia solid, trusses as lattice strips (alpha coverage)
    steelFar.sweep([[-WALK_OUT, -0.5], [WALK_OUT, -0.5]], farFrames);
    steelFar.sweep([[WALK_OUT, -0.5], [WALK_OUT, WALK_Y], [WALK_OUT - 0.1, WALK_Y + 1.25]], farFrames);
    steelFar.sweep([[-WALK_OUT + 0.1, WALK_Y + 1.25], [-WALK_OUT, WALK_Y], [-WALK_OUT, -0.5]], farFrames);
    for (const side of [-1, 1]) {
      const v0 = lattice.vertexCount;
      lattice.sweep([[side * CT, TRUSS_BOT - 0.55], [side * CT, TRUSS_TOP + 0.55]], farFrames, { uScale: 1 / (TRUSS_TOP - TRUSS_BOT + 1.1) });
      swapUV(lattice, v0);
    }
  }
  steelSil.sweep([[ROAD_HW, 0.05], [-ROAD_HW, 0.05]], farFrames);

  // ------------------------------------------------------------------ towers
  const parts = R.towerParts || defaultTowerParts();
  for (const tu of towersU) {
    buildTower(steel, concrete, steelFar, steelSil, parts, tu, tu === 0);
  }

  // ------------------------------------------------------------------ pylons, anchorages, Fort Point arch
  for (const [pu, cables] of [[uS2, false], [uS1, true], [uN1, true]]) {
    const f = F(pu), yr = f.p.y, g0 = Math.min(ground(pu, -16), ground(pu, 16), ground(pu, 0));
    buildPylon(concrete, concFar, f, pu, yr, Math.max(-2, g0 - 2), cables);
  }
  buildFortPointArch(steel, steelFar, F, uS2 + 6.2, uS1 - 6.2, (u) => ground(u, 0));

  // approach viaduct bents (where the deck is well above ground and not suspended / on the arch)
  const bentAt = [];
  for (let sg = uS2 - 30; sg > sgMin + 6; sg -= 36) bentAt.push(sg);
  for (let sg = uN1 + 36; sg < sgMax - 6; sg += 36) bentAt.push(sg);
  for (const sg of bentAt) {
    const f = F(sg); const yb = f.p.y + TRUSS_BOT - 0.6;
    const gl = ground(f.p.x, f.p.z, true), gr = gl;
    void gr;
    const gA = groundAtLocal(ground, offsetPoint(f, -CT, 0)), gB = groundAtLocal(ground, offsetPoint(f, CT, 0));
    if (yb - Math.max(gA, gB) < 2.5) continue;
    buildBent(steel, steelFar, f, yb, gA, gB);
  }

  // ------------------------------------------------------------------ cables, suspenders (instanced thin cylinders)
  const cableM = [], suspM = [];
  const m4 = new THREE.Matrix4();
  const cableSegs = (u0, u1, n) => {
    for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
      const ua = u0 + ((u1 - u0) * k) / n, ub = u0 + ((u1 - u0) * (k + 1)) / n;
      cableM.push(cylMatrix(V(ua, yCable(ua), side * CT), V(ub, yCable(ub), side * CT), 0.46, new THREE.Matrix4()));
    }
  };
  cableSegs(0, L, 180); cableSegs(uS1 + 2, 0, 60); cableSegs(L, uN1 - 2, 60);
  // cable over the saddles and into the anchorages
  const suspAt = [];
  for (let k = 1; k * SUSP < L - 1; k++) suspAt.push(k * SUSP);
  for (let k = 1; k * SUSP < -uS1 - 4; k++) suspAt.push(-k * SUSP);
  for (let k = 1; L + k * SUSP < uN1 - 4; k++) suspAt.push(L + k * SUSP);
  for (const u of suspAt) {
    const f = F(u), yb = f.p.y + TRUSS_TOP + 0.4, yt = yCable(u) - 0.45;
    if (yt - yb < 0.5) continue;
    for (const side of [-1, 1]) for (const dt of [-0.3, 0.3]) {
      const t = side * CT + dt;
      suspM.push(cylMatrix(V(u, yb, t), V(u, yt, t), 0.034, new THREE.Matrix4()));
    }
  }
  always.add(ctx.instanced('GG cables', unitCylinder(12), M.cable, cableM, { cast: true }));
  const susp = ctx.instanced('GG suspenders', unitCylinder(6), M.susp, suspM, { cast: false });
  group.add(susp);
  void m4;

  // ------------------------------------------------------------------ lamp posts
  for (let sg = Math.ceil(sgMin / LAMP) * LAMP + 20; sg < sgMax - 10; sg += LAMP) {
    if (nearTower(sg, 12)) continue;
    const f = F(sg);
    for (const side of [-1, 1]) {
      const base = offsetPoint(f, side * (WALK_OUT - 0.35), WALK_Y);
      const top = offsetPoint(f, side * (WALK_OUT - 0.35), WALK_Y + 7.9);
      fix.cylinder(base, top, 0.17, 0.11, 8, false);
      fix.cylinder(base, offsetPoint(f, side * (WALK_OUT - 0.35), WALK_Y + 1.1), 0.3, 0.24, 8, true);
      const head = offsetPoint(f, side * (WALK_OUT - 1.6), WALK_Y + 8.15);
      fix.beam(top, head, 0.16, 0.16, V(0, 1, 0));
      fix.beam(head.clone().addScaledVector(f.rh, side * 0.35), head.clone().addScaledVector(f.rh, -side * 0.45), 0.45, 0.28, V(0, 1, 0));
      const hw = group.localToWorld(head.clone().setY(head.y - 0.2));
      ctx.lights.add(hw, { color: 0xffb35c, intensity: 3.2, size: 0.55, minPx: 1.4, mode: MODE.NIGHT });
    }
  }

  // ------------------------------------------------------------------ aviation + tower lights
  for (const tu of towersU) {
    for (const side of [-1, 1]) {
      const p = group.localToWorld(V(tu, 228.2, side * 13.6));
      ctx.lights.add(p, { color: 0xff2a14, intensity: 120, size: 0.7, minPx: 2.2, mode: MODE.DUSK, blink: { period: 2.0, duty: 0.55, phase: 0.1 } });
    }
    // mid-level steady obstruction lights on the outer leg faces
    for (const side of [-1, 1]) for (const e of [-1, 1]) {
      const p = group.localToWorld(V(tu + e * 5.0, 152, side * 17.6));
      ctx.lights.add(p, { color: 0xff2a14, intensity: 25, size: 0.5, minPx: 1.4, mode: MODE.DUSK });
    }
  }
  // navigation lights under the main span (green centre, red at piers)
  ctx.lights.add(group.localToWorld(V(L / 2, yRoad(L / 2) - 9.2, 0)), { color: 0x30ff70, intensity: 20, size: 0.6, minPx: 1.4 });

  // ------------------------------------------------------------------ meshes + LOD
  lod0.add(ctx.mesh('GG steel', steel, M.steel, { cast: true, receive: true }));
  lod0.add(ctx.mesh('GG concrete', concrete, M.concrete, { cast: true, receive: true }));
  lod0.add(ctx.mesh('GG road', road, M.road, { receive: true }));
  lod0.add(ctx.mesh('GG walks', walk, M.walk, { receive: true }));
  lod0.add(ctx.mesh('GG barriers', barrier, M.barrier, { receive: true }));
  lod0.add(ctx.mesh('GG railing', rail, M.rail, { cast: false }));
  lod0.add(ctx.mesh('GG fixtures', fix, M.fixture, { cast: true, receive: true }));
  lod1.add(ctx.mesh('GG truss lattice', lattice, M.lattice, { cast: true }));
  lod1.add(ctx.mesh('GG steel far', steelFar, M.steel, { cast: true, receive: true }));
  lod1.add(ctx.mesh('GG road far', roadFar, M.road, { receive: true }));
  lod2.add(ctx.mesh('GG silhouette', steelSil, M.steel, {}));
  const concFarMesh = ctx.mesh('GG concrete far', concFar, M.concrete, { receive: true });
  group.add(concFarMesh);
  const bb = new THREE.Box3().setFromObject(group);
  ctx.lod.add('Golden Gate Bridge', bb, [{ max: 2600, objects: [lod0, susp] }, { max: 11000, objects: [lod1, susp, concFarMesh] }, { max: 90000, objects: [lod2, concFarMesh] }]);

  // ------------------------------------------------------------------ physics / world registry
  const pathW = (sg, t, dy = 0) => group.localToWorld(offsetPoint(F(sg), t, dy));
  ctx.deckSurfaces('Golden Gate Bridge deck', (sg, t) => pathW(sg, t), sgMin, sgMax, -WALK_OUT, WALK_OUT, (sg) => F(sg).p.y);
  const lanes = [];
  for (const [dir, sgn, name] of [[1, 1, 'northbound'], [-1, -1, 'southbound']]) {
    const ls = [];
    for (const off of [1.83, 4.88, 7.93]) {
      const pl = [];
      for (let sg = sgMin; sg <= sgMax + 0.01; sg += 20) { const p = pathW(Math.min(sg, sgMax), sgn * off, 0.05); pl.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]); }
      ls.push(dir > 0 ? pl : pl.reverse());
    }
    lanes.push({ name: 'Golden Gate Bridge ' + name, dir: name === 'northbound' ? 'N' : 'S', heading: name === 'northbound' ? R.heading ?? 354.7 : ((R.heading ?? 354.7) + 180) % 360, lanes: ls, speed: 20 });
  }
  ctx.lanes.push(...lanes);
  // exclusions: towers, pylons (Overture has them as buildings)
  for (const tu of towersU) ctx.excludeRect(toWorld, tu - 30, tu + 30, -45, 45);
  for (const pu of [uS2, uS1, uN1]) ctx.excludeRect(toWorld, pu - 20, pu + 20, -30, 30);
  // colliders: analytic provider in the local frame
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const lp = new THREE.Vector3();
  const box = bb.clone().expandByScalar(5);
  ctx.world.addColliderProvider((c, r) => {
    if (!box.containsPoint(c) && box.distanceToPoint(c) > r) return null;
    lp.copy(c).applyMatrix4(inv);
    const u = lp.x, y = lp.y, t = lp.z;
    // towers
    for (const tu of towersU) {
      if (Math.abs(u - tu) < 8 + r && Math.abs(t) > 8.8 - r && Math.abs(t) < 18.8 + r && y < 227.5 + r) return hit('Golden Gate Bridge tower', group, c, V(tu, Math.min(y, 227), Math.sign(t) * 13.6));
      if (Math.abs(u - tu) < 2 + r && Math.abs(t) < 13.7 && ((y > 110 && y < 122) || (y > 150 && y < 162) || (y > 184 && y < 194) || (y > 214 && y < 224))) return hit('Golden Gate Bridge tower strut', group, c, V(tu, y, t));
      if (Math.abs(u - tu) < 10.2 + r && Math.abs(t) < 21.3 + r && y < 13 + r) return hit('Golden Gate Bridge pier', group, c, V(tu, 13, t));
    }
    if (u < sgMin - 5 || u > sgMax + 5) return null;
    // cables
    const yc = yCable(u);
    if (u > uS1 && u < uN1) for (const side of [-1, 1]) {
      if (Math.abs(t - side * CT) < 0.5 + r && Math.abs(y - yc) < 0.5 + r) return hit('Golden Gate Bridge cable', group, c, V(u, yc, side * CT));
      // suspender curtain (vertical ropes every 15 m)
      const du = Math.abs(((u % SUSP) + SUSP) % SUSP); const dd = Math.min(du, SUSP - du);
      const yr = yRoad(u);
      if (dd < 0.2 + r && Math.abs(t - side * CT) < 0.5 + r && y > yr && y < yc) return hit('Golden Gate Bridge suspender', group, c, V(u, y, side * CT));
    }
    // deck structure (below the road surface) and railings
    const yr = yRoad(u);
    if (Math.abs(t) < 14.2 + r && y < yr - 0.45 + r && y > yr + TRUSS_BOT - 0.6 - r && Math.abs(u) < 2200) return hit('Golden Gate Bridge deck', group, c, V(u, Math.min(y, yr - 0.45), t));
    if (Math.abs(t) > 12.7 - r && Math.abs(t) < 13.2 + r && y > yr && y < yr + 1.5 + r) return hit('Golden Gate Bridge railing', group, c, V(u, y, Math.sign(t) * 13));
    return null;
  });
  return { name: 'Golden Gate Bridge', group, toWorld, path, F, yRoad, L };
}

function hit(name, group, c, localPoint) {
  const p = group.localToWorld(localPoint.clone());
  const n = c.clone().sub(p); const dist = n.length();
  return { name, point: p, normal: dist > 1e-6 ? n.divideScalar(dist) : new THREE.Vector3(0, 1, 0), depth: 1 };
}
function groundAtLocal(ground, pLocal) { return ground(pLocal.x, pLocal.z); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function splitRanges(a, b, holes) {
  let out = [[a, b]];
  for (const [h0, h1] of holes) {
    const nx = [];
    for (const [x0, x1] of out) {
      if (h1 <= x0 || h0 >= x1) { nx.push([x0, x1]); continue; }
      if (h0 > x0) nx.push([x0, h0]);
      if (h1 < x1) nx.push([h1, x1]);
    }
    out = nx;
  }
  return out;
}
function demAxis(R, u) {
  const d = R.demAxis; if (!d) return 0;
  const i = (u - d.u0) / d.du; const k = Math.max(0, Math.min(d.h.length - 2, Math.floor(i))); const f = Math.max(0, Math.min(1, i - k));
  return d.h[k] * (1 - f) + d.h[k + 1] * f;
}
/** Sweeps produce uv = (across, arc length); swap to u = along (m), v = across for vertices since v0. */
export function swapUV(b, v0 = 0) {
  for (let k = v0 * 2; k < b.t.length; k += 2) { const a = b.t[k]; b.t[k] = b.t[k + 1]; b.t[k + 1] = a; }
}

function ggMaterials(ctx, toWorld, L) {
  const lib = ctx.mats;
  if (lib.cache.has('gg:steel')) return lib.cache.get('gg:steel');
  const steel = lib.paint('gg', GG_ORANGE, { roughness: 0.58, repeat: 0.25 });
  // tower floodlights (virtual, per pixel): pier-level lights in front of each face + deck-level lights
  const lights = [];
  const col = new THREE.Color(1.0, 0.82, 0.6).multiplyScalar(3200);
  const colDeck = new THREE.Color(1.0, 0.8, 0.55).multiplyScalar(900);
  for (const tu of [0, L]) {
    for (const e of [-1, 1]) {
      const [x, z] = toWorld(tu + e * 34, 0);
      const [tx, tz] = toWorld(tu, 0);
      const dir = new THREE.Vector3(tx - x, 170, tz - z).normalize();
      lights.push({ pos: new THREE.Vector3(x, 16, z), dir, cos: 0.55, color: col });
    }
    for (const side of [-1, 1]) {
      const [x, z] = toWorld(tu, side * 24);
      lights.push({ pos: new THREE.Vector3(x, 76, z), dir: new THREE.Vector3(0, 1, 0), cos: 0.3, color: colDeck });
    }
  }
  patchNight(steel, ctx.engine.sharedUniforms, { flood: { lights } });
  const M = {
    steel,
    concrete: lib.concrete('gg', '#bdb6a8'),
    road: lib.road('gg', {
      width: 18.9, period: 12.19, base: '#3c3c3f',
      wheelPaths: [1.2, 2.5, 4.3, 5.6, 7.3, 8.6, 10.3, 11.6, 13.4, 14.7, 16.4, 17.7],
      lines: [
        { v: 0.25, w: 0.12, color: '#e9e5d6' }, { v: 18.65, w: 0.12, color: '#e9e5d6' },
        { v: 9.45 - 6.4, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] }, { v: 9.45 - 3.35, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] },
        { v: 9.45 + 3.35, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] }, { v: 9.45 + 6.4, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] },
      ],
    }, { spacing: LAMP, offset: 20, radius: 13, color: new THREE.Color(1.0, 0.62, 0.25).multiplyScalar(0.6), across: [0.0, 1.0], falloff: 0.02 }),
    walk: lib.concrete('ggwalk', '#a9a49a', { repeat: 0.3 }),
    barrier: lib.plain('ggbarrier', '#9d978b', 0.7),
    rail: lib.std('ggrail', { color: new THREE.Color(GG_ORANGE), roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.5 }, (m) => {
      m.alphaMap = railingTexture(0.33, 0.05).clone(); m.alphaMap.repeat.set(1, 1); m.alphaMap.needsUpdate = true;
      m.alphaToCoverage = !lib.thinDither;
    }),
    fixture: lib.paint('ggfix', GG_ORANGE, { roughness: 0.55, detail: false }),
    lattice: lib.std('gglattice', { color: new THREE.Color(GG_ORANGE), roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.5 }, (m) => {
      m.alphaMap = trussTexture().clone(); m.alphaMap.repeat.set(1 / (2 * PANEL), 1); m.alphaMap.needsUpdate = true;
      m.alphaToCoverage = !lib.thinDither;
    }),
    cable: lib.thin('ggcable', GG_ORANGE, { roughness: 0.55, minPx: 1.2, gamma: 0.45 }),
    susp: lib.thin('ggsusp', GG_ORANGE, { roughness: 0.6, minPx: 1.0, gamma: 0.5 }),
  };
  lib.cache.set('gg:steel', M);
  return M;
}

// ---------------------------------------------------------------------------------------------- towers
function defaultTowerParts() {
  // Fallback when refs.json is missing: simplified legs + struts from the same published levels.
  const legs = [[13, 21, 7.8, 9.6], [21, 74, 6.9, 7.5], [74, 123, 5.85, 7.5], [123, 162, 4.9, 7.5], [162, 195, 4.9, 5.4], [195, 225, 3.7, 3.2]];
  const out = [{ y0: 0, y1: 13, poly: [[-10.1, -21.3], [10.1, -21.3], [10.1, 21.3], [-10.1, 21.3]] }];
  for (const [y0, y1, hu, wt] of legs) for (const s of [-1, 1]) out.push({ y0, y1, poly: [[-hu, s * 13.6 - wt / 2], [hu, s * 13.6 - wt / 2], [hu, s * 13.6 + wt / 2], [-hu, s * 13.6 + wt / 2]] });
  for (const [y0, y1] of [[24, 26], [50, 52], [111, 121], [151, 161], [185, 193], [215, 223]]) out.push({ y0, y1, poly: [[-1.9, -10.1], [1.9, -10.1], [1.9, 10.1], [-1.9, 10.1]] });
  return out;
}

function buildTower(steel, concrete, steelFar, steelSil, parts, tu, isSouth) {
  const struts = [];
  for (const p of parts) {
    const poly = p.poly.map(([u, t]) => [tu + u, t]);
    const us = p.poly.map((q) => q[0]), ts = p.poly.map((q) => q[1]);
    const w = Math.max(...us) - Math.min(...us), tw = Math.max(...ts) - Math.min(...ts);
    const isStrut = w < 4.2 && tw > 15;
    const isPier = p.y0 < 1 && p.y1 <= 14;
    const isPlate = p.y1 - p.y0 < 2.2 && !isStrut;
    if (isPlate) continue;                                   // deck plates (the deck is built separately)
    if (isPier) {
      // concrete pier: from below the water to the part top, plus a plinth
      concrete.prism(poly, -12, p.y1, { caps: 1 });
      continue;
    }
    if (isStrut) { struts.push({ ...p, poly }); continue; }
    steel.prism(poly, p.y0, p.y1, { caps: 1 | 2 });
    // simplified leg for far LODs: bounding box of the part
    const [u0, u1, t0, t1] = [Math.min(...us) + tu, Math.max(...us) + tu, Math.min(...ts), Math.max(...ts)];
    steelFar.box(u0, p.y0, t0, u1, p.y1, t1, 1 | 2 | 4 | 16 | 32);
    steelSil.box(u0, p.y0, t0, u1, p.y1, t1, 1 | 2 | 4 | 16 | 32);
  }
  for (const s of struts) {
    const us = s.poly.map((q) => q[0]), ts = s.poly.map((q) => q[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), t0 = Math.min(...ts), t1 = Math.max(...ts);
    steel.box(u0, s.y0, t0, u1, s.y1, t1, 1 | 2 | 4 | 8);
    steelFar.box(u0, s.y0, t0, u1, s.y1, t1, 1 | 2 | 4 | 8);
    if (s.y1 - s.y0 > 6) steelSil.box(u0, s.y0, t0, u1, s.y1, t1, 1 | 2 | 4 | 8);
    const above = s.y0 > 100;
    if (above) {
      // art-deco portal: vertical ribs on both faces + stepped corbels under the strut at the legs
      const h = s.y1 - s.y0;
      for (const e of [-1, 1]) {
        const uf = e > 0 ? u1 : u0;
        for (let t = t0 + 1.6; t < t1 - 1.2; t += 2.4) steel.box(Math.min(uf, uf + e * 0.35), s.y0 + 0.6, t, Math.max(uf, uf + e * 0.35), s.y1 - 0.6, t + 0.9, 63 ^ (e > 0 ? 2 : 1));
        // horizontal cornice band
        steel.box(Math.min(uf, uf + e * 0.5), s.y1 - 0.8, t0, Math.max(uf, uf + e * 0.5), s.y1, t1, 63 ^ (e > 0 ? 2 : 1));
      }
      for (const side of [-1, 1]) {
        const tl = side > 0 ? t1 : t0;
        for (let k = 0; k < 3; k++) {
          const dh = (k + 1) * h * 0.09, dw = (3 - k) * 0.85;
          steel.box(u0 + 0.2, s.y0 - dh, Math.min(tl, tl - side * dw), u1 - 0.2, s.y0 - dh + h * 0.09, Math.max(tl, tl - side * dw), 63);
        }
      }
    } else {
      // below-deck X bracing panels between the legs (tower plane)
    }
  }
  // south pier fender: oval concrete ring (~60 m along the axis x 80 m across, imagery L7)
  if (isSouth) {
    const N = 56, frames = []; let acc = 0, prevP = null;
    for (let k = N; k >= 0; k--) {
      const a = (k / N) * Math.PI * 2, p = V(tu + Math.cos(a) * 30, 0, Math.sin(a) * 40);
      const r = new THREE.Vector3(Math.cos(a) / 30, 0, Math.sin(a) / 40).normalize();
      if (prevP) acc += p.distanceTo(prevP); prevP = p;
      frames.push({ p, r, u: new THREE.Vector3(0, 1, 0), s: acc });
    }
    concrete.sweep([[-2.2, -12], [2.2, -12], [2.2, 4.2], [-2.2, 4.2], [-2.2, -12]], frames);
  }
  // X bracing below the deck: panels 26-50 and 52-73
  for (const [ya, yb] of [[26, 50], [52, 72.5]]) {
    for (const s of [-1, 1]) {
      steel.beam(V(tu, ya, -9.9 * s), V(tu, yb, 9.9 * s), 1.4, 1.8, V(1, 0, 0));
    }
  }
  // saddle housings on the leg tops (rounded covers) + cable exits
  const topPart = parts.filter((p) => p.y1 >= 224).sort((a, b) => b.y1 - a.y1);
  const yTop = topPart.length ? topPart[0].y1 : 225;
  for (const side of [-1, 1]) {
    const tc = side * 13.62;
    steel.box(tu - 3.9, yTop, tc - 1.75, tu + 3.9, yTop + 0.9, tc + 1.75);
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI;
      const hh = Math.sin(a) * 1.5; const w = Math.cos(a) * 3.6;
      if (k < 6) {
        const a2 = ((k + 1) / 6) * Math.PI, hh2 = Math.sin(a2) * 1.5, w2 = Math.cos(a2) * 3.6;
        steel.quad(V(tu + w, yTop + 0.9 + hh, tc + 1.6), V(tu + w2, yTop + 0.9 + hh2, tc + 1.6), V(tu + w2, yTop + 0.9 + hh2, tc - 1.6), V(tu + w, yTop + 0.9 + hh, tc - 1.6));
      }
    }
    steel.box(tu - 3.6, yTop + 0.9, tc - 1.6, tu + 3.6, yTop + 1.2, tc - 1.55);
    steel.box(tu - 3.6, yTop + 0.9, tc + 1.55, tu + 3.6, yTop + 1.2, tc + 1.6);
  }
  void isSouth;
}

// ---------------------------------------------------------------------------------------------- pylons
function buildPylon(concrete, concFar, f, pu, yr, yg, cables) {
  // massive stepped art-deco concrete pylon spanning the deck; road passes between the two upper towers
  const hw = 19.3, du = 5.6;
  concrete.box(pu - du, yg, -hw, pu + du, yr - 1.2, hw, 63 ^ 4);
  concrete.box(pu - du - 1.2, yg, -hw - 1.2, pu + du + 1.2, Math.min(yr - 1.2, yg + 6), hw + 1.2, 63 ^ 8);
  concFar.box(pu - du, yg, -hw, pu + du, yr + 14, hw, 63 ^ 8);
  for (const side of [-1, 1]) {
    const tIn = side * 13.9, tOut = side * hw;
    const a = Math.min(tIn, tOut), b = Math.max(tIn, tOut);
    concrete.box(pu - du, yr - 1.2, a, pu + du, yr + 11.5, b);
    // stepped crown
    concrete.box(pu - du + 0.8, yr + 11.5, a + 0.8, pu + du - 0.8, yr + 13.3, b - 0.8);
    concrete.box(pu - du + 1.8, yr + 13.3, a + 1.8, pu + du - 1.8, yr + 14.6, b - 1.8);
    // vertical fluting (pilasters) on the long faces
    for (const e of [-1, 1]) {
      const uf = e > 0 ? pu + du : pu - du;
      for (let t = a + 0.9; t < b - 0.9; t += 1.5) concrete.box(Math.min(uf, uf + e * 0.3), yg + 6, t, Math.max(uf, uf + e * 0.3), yr + 10.8, t + 0.6, 63 ^ (e > 0 ? 2 : 1));
    }
  }
  if (cables) {
    // anchorage housing behind the pylon (cable splay chamber) under the deck
    void cables;
  }
  void f;
}

// ---------------------------------------------------------------------------------------------- Fort Point arch
function buildFortPointArch(steel, steelFar, F, uA, uB, groundFn) {
  const fA = F(uA), fB = F(uB);
  const yDeck = Math.min(fA.p.y, fB.p.y) + TRUSS_BOT - 0.8;
  const ySpring = Math.max(groundFn(uA), groundFn(uB), 3) + 7;
  const span = uB - uA, rise = yDeck - 1.2 - ySpring;
  const yArch = (u) => { const x = (u - uA) / span; return ySpring + rise * 4 * x * (1 - x); };
  const N = 24;
  for (const side of [-1, 1]) {
    const t = side * 9.2;
    for (let k = 0; k < N; k++) {
      const ua = uA + (span * k) / N, ub = uA + (span * (k + 1)) / N;
      steel.beam(V(ua, yArch(ua), t), V(ub, yArch(ub), t), 1.6, 3.2, V(0, 1, 0));
      steelFar.beam(V(ua, yArch(ua), t), V(ub, yArch(ub), t), 1.6, 3.2, V(0, 1, 0));
    }
    // spandrel columns
    for (let k = 1; k < 12; k++) {
      const u = uA + (span * k) / 12, y0 = yArch(u) + 1.4;
      if (yDeck - y0 > 1) steel.beam(V(u, y0, t), V(u, yDeck + 0.5, t), 0.9, 1.2, V(1, 0, 0));
    }
  }
  // lateral bracing between the ribs
  for (let k = 0; k <= N; k += 2) {
    const u = uA + (span * k) / N, y = yArch(u);
    steel.beam(V(u, y, -9.2), V(u, y, 9.2), 0.6, 0.9, V(0, 1, 0));
    if (k < N) { const u2 = uA + (span * (k + 2)) / N, y2 = yArch(u2); steel.beam(V(u, y, -9.2), V(u2, y2, 9.2), 0.4, 0.4, V(0, 1, 0)); }
  }
}

// ---------------------------------------------------------------------------------------------- approach bents
function buildBent(steel, steelFar, f, yTop, gA, gB) {
  const legs = [];
  for (const side of [-1, 1]) {
    const top = offsetPoint(f, side * CT * 0.72, 0).setY(yTop);
    const bot = offsetPoint(f, side * (CT * 0.72 + 0.03 * (yTop - (side < 0 ? gA : gB))), 0).setY((side < 0 ? gA : gB) - 1);
    steel.beam(bot, top, 1.4, 1.8, f.th);
    steelFar.beam(bot, top, 1.4, 1.8, f.th);
    legs.push({ top, bot });
  }
  // cap beam + X bracing panels (~12 m)
  steel.beam(legs[0].top, legs[1].top, 1.4, 1.6, V(0, 1, 0));
  const h = yTop - Math.max(legs[0].bot.y, legs[1].bot.y);
  const n = Math.max(1, Math.round(h / 12));
  for (let k = 0; k < n; k++) {
    const a = k / n, b = (k + 1) / n;
    const pA0 = legs[0].top.clone().lerp(legs[0].bot, a), pA1 = legs[0].top.clone().lerp(legs[0].bot, b);
    const pB0 = legs[1].top.clone().lerp(legs[1].bot, a), pB1 = legs[1].top.clone().lerp(legs[1].bot, b);
    steel.beam(pA0, pB1, 0.5, 0.5, f.th); steel.beam(pB0, pA1, 0.5, 0.5, f.th);
    steel.beam(pA1, pB1, 0.6, 0.7, V(0, 1, 0));
  }
}
