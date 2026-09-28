// Towers and sites: Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower, Ferry Building,
// City Hall, Palace of Fine Arts, Alcatraz, Chase Center, 181 Fremont, Millennium Tower, Fort Point.
// Footprints / heights / part levels from Overture (models/landmarks/refs.json -> sites), base heights from the
// terrain (fallback: USGS DEM samples baked in refs.json). Published heights: Salesforce 326 m, Transamerica
// 260 m (spire 65 m, wings from floor 29), Coit 64 m, Sutro 298 m (+254 m hill), City Hall dome 93.7 m,
// Ferry Building clock tower 75 m, Palace of Fine Arts rotunda 49 m.
import * as THREE from 'three';
import { GeoBuilder, V } from './lib/geom.js';
import { Path } from './lib/path.js';
import { facadeTextures, patchNight, unitCylinder, cylMatrix } from './lib/materials.js';
import { MODE } from './lib/lights.js';

const FB = {
  salesforce: { c: [-1492.28, -7189.53], h: 326, base: 4.8 }, transamerica: { c: [-2008.78, -7787.85], h: 260, base: 4.5 },
  coit: { c: [-2277.49, -8587.86], h: 64, base: 88.9, baseC: 91.4 }, sutro: { c: [-6422.65, -3356.52], h: 298, base: 254.4 },
  ferry: { c: [-1184.84, -7828.49], h: 15, base: 1.6 }, cityhall: { c: [-3459.29, -6024.15], h: 30, base: 17.8 },
  pfa: { c: [-6029.81, -8648.27], h: 48, base: 2.1 }, fortpoint: { c: [-8561.09, -9495.71], h: 15, base: 3.7 },
  chase: { c: [-652.04, -4758.63], h: 38.1, base: 2.5 }, fremont181: { c: [-1351.71, -7188.38], h: 244.4, base: 3.7 },
  millennium: { c: [-1427.27, -7259.85], h: 197, base: 2.3 },
  alcatraz: { c: [-3784.8, -11280.1], base: 39.9 },
  oracle: { c: [-880, -5905], base: 3 },
};

export function buildSites(ctx) {
  const S = { ...FB, ...(ctx.refs?.sites || {}) };
  const out = [];
  for (const [key, fn] of Object.entries(BUILDERS)) {
    const site = S[key]; if (!site) continue;
    try { out.push(fn(ctx, site, S)); } catch (err) { console.warn(`[landmarks] site ${key} failed:`, err?.message || err); }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- helpers
function base(ctx, site) {
  if (ctx.hasTerrain && site.poly) { let m = Infinity; for (const [x, z] of site.poly) m = Math.min(m, ctx.ground(x, z, site.base)); m = Math.min(m, ctx.ground(site.c[0], site.c[1], site.base)); return Number.isFinite(m) ? m : site.base; }
  return site.base ?? 0;
}
/** Principal axis angle (radians, rotation about Y such that local +X follows the long axis) of a polygon. */
function axisAngle(poly) {
  let cx = 0, cz = 0; for (const [x, z] of poly) { cx += x; cz += z; } cx /= poly.length; cz /= poly.length;
  let sxx = 0, szz = 0, sxz = 0; for (const [x, z] of poly) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
  const a = 0.5 * Math.atan2(2 * sxz, sxx - szz); // direction (cos a, sin a) in (x, z)
  return -a;
}
/** Minimum-area rectangle (brute force 1 deg): { angle (rotation.y), hx, hz, cx, cz }. */
function minRect(poly) {
  let best = null;
  for (let d = 0; d < 90; d += 1) {
    const a = (d * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of poly) { const u = x * c + z * s, v = -x * s + z * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v); }
    const area = (x1 - x0) * (z1 - z0);
    if (!best || area < best.area) { const uc = (x0 + x1) / 2, vc = (z0 + z1) / 2; best = { area, angle: -a, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, cx: uc * c - vc * s, cz: uc * s + vc * c }; }
  }
  return best;
}
function roundRect(hx, hz, r, seg = 4) {
  const pts = [];
  const cs = [[hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI], [hx - r, -hz + r, (3 * Math.PI) / 2]];
  for (const [cx, cz, a0] of cs) for (let k = 0; k <= seg; k++) { const a = a0 + (k / seg) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
  return pts;
}
function facadeMat(ctx, key, spec, { night = 0.15, roughness = 0.35, metalness = 0.2, repeatM = [1, 1], color = 0xffffff } = {}) {
  return ctx.mats.std('facade:' + key, { color, roughness, metalness }, (m) => {
    const t = facadeTextures(spec);
    m.map = t.map.clone(); m.map.repeat.set(1 / repeatM[0], 1 / repeatM[1]); m.map.needsUpdate = true; m.map.anisotropy = ctx.mats.maxAniso;
    m.emissiveMap = t.emissive.clone(); m.emissiveMap.repeat.copy(m.map.repeat); m.emissiveMap.needsUpdate = true;
    m.emissive = new THREE.Color(1, 1, 1);
    patchNight(m, ctx.engine.sharedUniforms, { emissiveNight: night });
  });
}
function flood(ctx, mat, lights) { patchNight(mat, ctx.engine.sharedUniforms, { flood: { lights } }); return mat; }
const warmFlood = (pos, dir, I, cos = 0.2) => ({ pos, dir: dir.clone().normalize(), cos, color: new THREE.Color(1.0, 0.86, 0.66).multiplyScalar(I) });
function finish(ctx, name, group, parts, lodMax = 30000, farParts = null) {
  const near = new THREE.Group(); near.name = name + ' near';
  for (const [b, m, o] of parts) if (b.vertexCount) near.add(ctx.mesh(name, b, m, o || { cast: true, receive: true }));
  group.add(near);
  const levels = [{ max: farParts ? 4000 : lodMax, objects: [near] }];
  if (farParts) {
    const far = new THREE.Group(); far.name = name + ' far';
    for (const [b, m] of farParts) if (b.vertexCount) far.add(ctx.mesh(name + ' far', b, m, {}));
    group.add(far); levels.push({ max: lodMax, objects: [far] });
  }
  group.updateMatrixWorld(true);
  ctx.lod.add(name, new THREE.Box3().setFromObject(group), levels);
}
const avi = (ctx, p, o = {}) => ctx.lights.add(p, { color: 0xff2a14, intensity: o.i ?? 100, size: 0.7, minPx: 2.0, mode: MODE.DUSK, blink: o.steady ? null : { period: 2.0, duty: 0.55, phase: o.phase ?? 0 } });

// ---------------------------------------------------------------------------------------------- builders
const BUILDERS = {
  salesforce(ctx, site) {
    const y0 = base(ctx, site), H = site.h || 326, rect = site.poly ? minRect(site.poly) : { angle: -Math.PI / 4, hx: 26, hz: 26, cx: 0, cz: 0 };
    const g = ctx.siteGroup('Salesforce Tower', site.c[0], y0, site.c[1], rect.angle);
    const b = new GeoBuilder(), crown = new GeoBuilder(), led = new GeoBuilder(), podium = new GeoBuilder();
    const h0 = Math.min(rect.hx, rect.hz, 27), CROWN = 265 - y0;
    // tapered rounded square in 10 m rings (sheer faces, rounded corners)
    const ring = (y) => { const k = 1 - 0.14 * (y / H); return roundRect(h0 * k, h0 * k, 9 * k, 5); };
    for (let y = 0; y < CROWN - 0.1; y += 10) { const y1 = Math.min(CROWN, y + 10); loftRings(b, ring(y), ring(y1), y, y1); }
    for (let y = CROWN; y < H - 0.1; y += 12) { const y1 = Math.min(H, y + 12); loftRings(crown, ring(y), ring(y1), y, y1); }
    // LED screen inside the crown (Jim Campbell "Day for Night")
    for (let y = CROWN + 3; y < H - 6; y += 10) { const y1 = Math.min(H - 6, y + 10); const s = (p) => p.map(([x, z]) => [x * 0.9, z * 0.9]); loftRings(led, s(ring(y)), s(ring(y1)), y, y1); }
    podium.prism(roundRect(h0 + 4, h0 + 4, 12, 4), -2, 6, {});
    const fac = facadeMat(ctx, 'salesforce', { bays: 6, floors: 6, cellPx: 32, cellPxH: 40, winW: 0.9, winH: 0.72, winY: 0.3, wall: '#e9e7e1', glass: '#8fa3b2', lit: 0.5, seed: 3 }, { repeatM: [1.55 * 6, 4.15 * 6], roughness: 0.28, metalness: 0.35, night: 0.12 });
    const crownMat = ctx.mats.std('sf-crown', { color: 0xe6e5e0, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide, alphaTest: 0.5 }, (m) => {
      const t = facadeTextures({ bays: 4, floors: 4, cellPx: 16, cellPxH: 16, winW: 0.62, winH: 0.62, wall: '#ffffff', glass: '#000000', lit: 0 });
      m.alphaMap = t.map.clone(); m.alphaMap.repeat.set(1 / 6, 1 / 6); m.alphaMap.needsUpdate = true; m.alphaToCoverage = !ctx.mats.thinDither;
    });
    const ledMat = ctx.mats.std('sf-led', { color: 0x202224, roughness: 0.6 }, (m) => patchNight(m, ctx.engine.sharedUniforms, { led: 'salesforce', ledIntensity: 0.9 }));
    finish(ctx, 'Salesforce Tower', g, [[b, fac], [crown, crownMat, { cast: true }], [led, ledMat, {}], [podium, ctx.mats.concrete('podium', '#bdb8ae')]]);
    avi(ctx, g.localToWorld(V(0, H + 1.5, 0)), { phase: 0.2 });
    for (const [x, z] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) avi(ctx, g.localToWorld(V(x * h0 * 0.8, H - 1, z * h0 * 0.8)), { steady: true, i: 30 });
    if (site.poly) ctx.excludePoly(site.poly, 4);
    ctx.boxCollider('Salesforce Tower', site.c[0], y0 + H / 2, site.c[1], h0, H / 2, h0, rect.angle);
    return g;
  },

  transamerica(ctx, site) {
    const y0 = base(ctx, site);
    const g = ctx.siteGroup('Transamerica Pyramid', site.c[0], y0, site.c[1], 0);
    const w = new GeoBuilder(), glass = new GeoBuilder(), spire = new GeoBuilder();
    const half = (y) => 26.4 - (26.4 - 7.2) * (y / 195);
    // base arcade: tapered legs at the corners/mid-faces + recessed lobby
    glass.box(-22, 0, -22, 22, 16, 22);
    for (let k = -3; k <= 3; k++) for (const [ax, sgn] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
      const p = (k / 3) * 24.5, e = sgn * 26.4;
      const a = ax === 'x' ? V(e, 0, p) : V(p, 0, e), bb = ax === 'x' ? V(e * 0.98, 16, p * 0.98) : V(p * 0.98, 16, e * 0.98);
      w.beam(a, bb, 1.6, 1.6, new THREE.Vector3(0, 0, 1));
    }
    // pyramid body (frustum) 16..195 m
    const sq = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]];
    for (let y = 16; y < 195; y += 17.9) { const y1 = Math.min(195, y + 17.9); loftRings(w, sq(half(y)), sq(half(y1)), y, y1); }
    // wings (elevator east, stairs west) from ~ floor 29 to 215 m
    for (const s of [-1, 1]) {
      w.box(Math.min(s * 5, s * 14.2), 105, -5.3, Math.max(s * 5, s * 14.2), 212, 5.3);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI, a2 = ((k + 1) / 6) * Math.PI; w.quad(V(s * 5, 212 + Math.sin(a) * 3, Math.cos(a) * 5.3), V(s * 14.2, 212 + Math.sin(a) * 3, Math.cos(a) * 5.3), V(s * 14.2, 212 + Math.sin(a2) * 3, Math.cos(a2) * 5.3), V(s * 5, 212 + Math.sin(a2) * 3, Math.cos(a2) * 5.3)); }
    }
    // spire 195..260 m (aluminium panels)
    loftRings(spire, sq(7.2), sq(0.3), 195, 260);
    const white = facadeMat(ctx, 'transamerica', { bays: 8, floors: 8, cellPx: 24, cellPxH: 28, winW: 0.55, winH: 0.62, wall: '#ebe7dc', glass: '#3c4a54', lit: 0.45, seed: 9 }, { repeatM: [1.9 * 8, 3.9 * 8], roughness: 0.55, metalness: 0.05, night: 0.12 });
    const spireMat = flood(ctx, ctx.mats.plain('ta-spire', '#d9dad8', 0.4, 0.5), [warmFlood(g.localToWorld(V(0, 190, 0)), new THREE.Vector3(0, 1, 0), 120, -1)]);
    finish(ctx, 'Transamerica Pyramid', g, [[w, white], [glass, ctx.mats.plain('ta-lobby', '#2a3238', 0.2, 0.3)], [spire, spireMat]]);
    avi(ctx, g.localToWorld(V(0, 261, 0)), { phase: 0.5 });
    if (site.poly) ctx.excludePoly(site.poly, 3);
    ctx.boxCollider('Transamerica Pyramid', site.c[0], y0 + 60, site.c[1], 22, 60, 22);
    ctx.boxCollider('Transamerica spire', site.c[0], y0 + 190, site.c[1], 9, 70, 9);
    return g;
  },

  coit(ctx, site) {
    const y0 = ctx.hasTerrain ? ctx.ground(site.c[0], site.c[1], site.baseC ?? site.base) : (site.baseC ?? site.base ?? 90);
    const g = ctx.siteGroup('Coit Tower', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder();
    b.prism(roundRect(11.3, 11.3, 2, 2), -3, 1.2, {});
    b.prism([[-7, -7], [7, -7], [7, 7], [-7, 7]], -2, 11.5, {});
    // fluted shaft: 16 flutes (star profile ring)
    const flute = (r0, n = 32) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = i % 2 ? r0 * 0.93 : r0; return [Math.cos(a) * r, Math.sin(a) * r]; });
    for (let y = 11.5; y < 50; y += 9.6) b.prism(flute(5.6), y, Math.min(50, y + 9.6), { caps: 0 });
    b.prism(flute(5.9), 50, 51.2, {});
    // observation level with arched openings (dark recesses) + crown
    b.prism(flute(5.3), 51.2, 58.5, { caps: 0 });
    b.prism(flute(5.7), 58.5, 60, {});
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.box(Math.cos(a) * 5.0 - 0.45, 60, Math.sin(a) * 5.0 - 0.45, Math.cos(a) * 5.0 + 0.45, 63.4, Math.sin(a) * 5.0 + 0.45); }
    b.prism(flute(4.2, 16), 60, 62.5, { caps: 1 });
    const win = new GeoBuilder(); win.prism(flute(5.25, 16), 52.5, 57.5, { caps: 0 });
    const mat = flood(ctx, ctx.mats.concrete('coit', '#e2d3b6', { repeat: 0.2 }), [0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + 0.4; return warmFlood(g.localToWorld(V(Math.cos(a) * 30, 2, Math.sin(a) * 30)), new THREE.Vector3(-Math.cos(a), 2.2, -Math.sin(a)), 110); }));
    finish(ctx, 'Coit Tower', g, [[b, mat], [win, ctx.mats.plain('coit-win', '#1d2226', 0.3)]]);
    avi(ctx, g.localToWorld(V(0, 64, 0)), { steady: true, i: 25 });
    if (site.poly) ctx.excludePoly(site.poly, 6); else ctx.excludeCircle(site.c[0], site.c[1], 14);
    ctx.boxCollider('Coit Tower', site.c[0], y0 + 32, site.c[1], 6, 32, 6);
    return g;
  },

  sutro(ctx, site) {
    const y0 = base(ctx, site);
    const g = ctx.siteGroup('Sutro Tower', site.c[0], y0, site.c[1], 0);
    const red = new GeoBuilder(), white = new GeoBuilder();
    const legAngles = [Math.PI, Math.PI / 3, -Math.PI / 3];               // west leg + NE/SE legs (Overture parts)
    const legR = (y) => 26.4 - (26.4 - 17.6) * (y / 232);
    const bands = (y) => Math.floor(y / 33) % 2 === 0;                     // aviation red/white bands
    for (const a of legAngles) {
      for (let y = 0; y < 232; y += 11) {
        const y1 = Math.min(232, y + 11), r0 = legR(y), r1 = legR(y1);
        const bb = bands(y + 1) ? red : white;
        bb.beam(V(Math.cos(a) * r0, y, Math.sin(a) * r0), V(Math.cos(a) * r1, y1, Math.sin(a) * r1), 3.0, 3.0, new THREE.Vector3(1, 0, 0));
      }
    }
    // cross arms (triangular frames) + bracing between legs
    for (const [ya, yb] of [[53, 57], [112.5, 116.5], [165.8, 169.8], [196.2, 200.2], [228.2, 232.2]]) {
      const ym = (ya + yb) / 2;
      for (let i = 0; i < 3; i++) {
        const a = legAngles[i], c = legAngles[(i + 1) % 3], r = legR(ym);
        (bands(ym) ? red : white).beam(V(Math.cos(a) * r, ym, Math.sin(a) * r), V(Math.cos(c) * r, ym, Math.sin(c) * r), 1.6, yb - ya, new THREE.Vector3(0, 1, 0));
      }
    }
    for (const [ya, yb] of [[0, 53], [57, 112.5], [116.5, 165.8], [169.8, 196.2], [200.2, 228.2]]) for (let i = 0; i < 3; i++) {
      const a = legAngles[i], c = legAngles[(i + 1) % 3];
      white.beam(V(Math.cos(a) * legR(ya), ya + 2, Math.sin(a) * legR(ya)), V(Math.cos(c) * legR(yb), yb - 2, Math.sin(c) * legR(yb)), 0.7, 0.7, new THREE.Vector3(0, 1, 0));
    }
    // three masts 232..298 m with red/white bands
    const thin = [];
    for (const a of legAngles) {
      const r = 17.6;
      for (let y = 232; y < 298; y += 11) (Math.floor((y - 232) / 11) % 2 ? white : red).cylinder(V(Math.cos(a) * r, y, Math.sin(a) * r), V(Math.cos(a) * r, Math.min(298, y + 11), Math.sin(a) * r), 0.9, 0.9, 8, true);
      avi(ctx, g.localToWorld(V(Math.cos(a) * 17.6, 299, Math.sin(a) * 17.6)), { phase: 0.1, i: 140 });
      for (const y of [120, 200]) avi(ctx, g.localToWorld(V(Math.cos(a) * legR(y), y, Math.sin(a) * legR(y))), { steady: true, i: 35 });
      thin.push(cylMatrix(V(Math.cos(a) * r, 290, Math.sin(a) * r), V(0, 232, 0), 0.08, new THREE.Matrix4()));
    }
    const redM = ctx.mats.paint('sutro-red', '#b8321f', { roughness: 0.6, detail: false });
    const whiteM = ctx.mats.paint('sutro-white', '#e5e3dd', { roughness: 0.6, detail: false });
    finish(ctx, 'Sutro Tower', g, [[red, redM], [white, whiteM]], 60000);
    g.add(ctx.instanced('Sutro guys', unitCylinder(4), ctx.mats.thin('sutro-guy', '#9a9a9a'), thin));
    ctx.excludeCircle(site.c[0], site.c[1], 35);
    for (const a of legAngles) ctx.capsuleCollider('Sutro Tower leg', V(site.c[0] + Math.cos(a) * 26.4, y0, site.c[1] + Math.sin(a) * 26.4), V(site.c[0] + Math.cos(a) * 17.6, y0 + 298, site.c[1] + Math.sin(a) * 17.6), 3.5);
    return g;
  },

  ferry(ctx, site) {
    const y0 = Math.max(1.5, base(ctx, site));
    const g = ctx.siteGroup('Ferry Building', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder(), roof = new GeoBuilder(), tower = new GeoBuilder();
    const poly = site.poly ? site.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]) : roundRect(30, 100, 1, 1);
    b.prism(poly, -2, 14.5, { caps: 0 });
    roof.prism(poly, 14.5, 16.2, {});
    // clock tower (parts: square setbacks, round lantern, dome, flagpole)
    const tc = [-14.6, 9.9];
    const sq = (h, y0_, y1_, bb = tower) => bb.box(tc[0] - h, y0_, tc[1] - h, tc[0] + h, y1_, tc[1] + h);
    sq(8.1, 0, 43.5); sq(7.35, 43.5, 50.5); sq(5.75, 50.5, 54.2); sq(4.4, 54.2, 60.5); sq(3.35, 60.5, 64.5);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) tower.box(tc[0] + x * 7.2 - 0.9, 36, tc[1] + z * 7.2 - 0.9, tc[0] + x * 7.2 + 0.9, 45.5, tc[1] + z * 7.2 + 0.9);
    tower.lathe([[2.1, 64.5], [2.1, 68.2], [2.3, 68.4], [2.0, 69.2], [1.4, 70.5], [0.5, 71.5], [0.3, 74.8], [0.08, 83]], 12, tc[0], 0, tc[1]);
    // clock faces (lit at night)
    const clock = new GeoBuilder();
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cx = tc[0] + nx * 7.4, cz = tc[1] + nz * 7.4; clock.cylinder(V(cx, 47, cz), V(cx + nx * 0.2, 47, cz + nz * 0.2), 2.6, 2.6, 16, true); }
    const wall = facadeMat(ctx, 'ferry', { bays: 6, floors: 3, cellPx: 32, cellPxH: 40, winW: 0.5, winH: 0.55, winY: 0.35, wall: '#d9d0bd', glass: '#39434a', lit: 0.6, seed: 5 }, { repeatM: [5 * 6, 5 * 3], roughness: 0.75, metalness: 0, night: 0.2 });
    const towerMat = flood(ctx, ctx.mats.concrete('ferry-tower', '#ddd5c4', { repeat: 0.2 }), [0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + 0.78; return warmFlood(g.localToWorld(V(tc[0] + Math.cos(a) * 26, 16, tc[1] + Math.sin(a) * 26)), new THREE.Vector3(-Math.cos(a), 2.5, -Math.sin(a)), 60); }));
    const clockMat = ctx.mats.std('ferry-clock', { color: 0xf2efe6, roughness: 0.5, emissive: new THREE.Color(1, 0.95, 0.8) }, (m) => patchNight(m, ctx.engine.sharedUniforms, { emissiveNight: 0.6 }));
    finish(ctx, 'Ferry Building', g, [[b, wall], [roof, ctx.mats.plain('ferry-roof', '#8c8f8d', 0.7)], [tower, towerMat], [clock, clockMat, {}]]);
    // roofline outline lights at night
    for (let k = 0; k < poly.length; k++) { const [x, z] = poly[k]; ctx.lights.add(g.localToWorld(V(x, 16.4, z)), { color: 0xfff0d0, intensity: 1.5, size: 0.3, minPx: 1.0 }); }
    if (site.poly) ctx.excludePoly(site.poly, 3);
    ctx.boxCollider('Ferry Building tower', site.c[0] + tc[0], y0 + 40, site.c[1] + tc[1], 8, 40, 8);
    return g;
  },

  cityhall(ctx, site) {
    const y0 = base(ctx, site);
    const g = ctx.siteGroup('San Francisco City Hall', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder(), dome = new GeoBuilder(), gold = new GeoBuilder();
    const poly = site.poly ? site.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]) : roundRect(52, 68, 1, 1);
    b.prism(poly, -2, 30, {});
    b.box(-22.4, 30, -22.2, 22.4, 32, 22.2);
    b.prism(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * 21, Math.sin(a) * 21]; }), 32, 40, {});
    b.prism(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a) * 17, Math.sin(a) * 17]; }), 40, 46, {});
    // colonnade drum 46..56 (columns around a recessed core)
    b.prism(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a) * 13.8, Math.sin(a) * 13.8]; }), 46, 56, { caps: 0 });
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; b.cylinder(V(Math.cos(a) * 15.3, 46, Math.sin(a) * 15.3), V(Math.cos(a) * 15.3, 56, Math.sin(a) * 15.3), 0.6, 0.55, 8, false); }
    b.prism(Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return [Math.cos(a) * 16.2, Math.sin(a) * 16.2]; }), 56, 58, {});
    // dome (copper patina with gilded ribs), lantern, cupola, spire
    const prof = []; for (let k = 0; k <= 12; k++) { const a = (k / 12) * (Math.PI / 2); prof.push([14.2 * Math.cos(a) + 0.01, 58 + 17 * Math.sin(a)]); }
    dome.lathe(prof, 32, 0, 0, 0);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; for (let k = 0; k < 10; k++) { const a0 = (k / 12) * (Math.PI / 2), a1 = ((k + 1) / 12) * (Math.PI / 2); gold.beam(V(Math.cos(a) * 14.35 * Math.cos(a0), 58 + 17.1 * Math.sin(a0), Math.sin(a) * 14.35 * Math.cos(a0)), V(Math.cos(a) * 14.35 * Math.cos(a1), 58 + 17.1 * Math.sin(a1), Math.sin(a) * 14.35 * Math.cos(a1)), 0.35, 0.25, new THREE.Vector3(0, 1, 0)); } }
    gold.lathe([[5.2, 74], [5.2, 76], [4.4, 76.3], [4.4, 80], [3.2, 80.4], [2.2, 82], [1.6, 86], [0.9, 89], [0.35, 90], [0.1, 93.5]], 16, 0, 0, 0);
    const granite = flood(ctx, facadeMat(ctx, 'cityhall', { bays: 4, floors: 3, cellPx: 32, cellPxH: 40, winW: 0.45, winH: 0.6, wall: '#dcd8cd', glass: '#3a4148', lit: 0.5, seed: 7 }, { repeatM: [4.5 * 4, 6 * 3], roughness: 0.7, metalness: 0, night: 0.1 }),
      [0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + 0.78; return warmFlood(g.localToWorld(V(Math.cos(a) * 60, 32, Math.sin(a) * 60)), new THREE.Vector3(-Math.cos(a), 1.2, -Math.sin(a)), 700, -1); }));
    const domeMat = flood(ctx, ctx.mats.plain('ch-dome', '#5f7c74', 0.55, 0.3), [warmFlood(g.localToWorld(V(0, 20, 60)), new THREE.Vector3(0, 1, -1), 900, -1), warmFlood(g.localToWorld(V(0, 20, -60)), new THREE.Vector3(0, 1, 1), 900, -1)]);
    finish(ctx, 'San Francisco City Hall', g, [[b, granite], [dome, domeMat], [gold, ctx.mats.plain('ch-gold', '#c8a24a', 0.35, 0.9)]]);
    if (site.poly) ctx.excludePoly(site.poly, 2);
    ctx.boxCollider('City Hall dome', site.c[0], y0 + 46, site.c[1], 22, 46, 22);
    return g;
  },

  pfa(ctx, site) {
    const y0 = Math.max(1, base(ctx, site));
    const g = ctx.siteGroup('Palace of Fine Arts', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder(), dome = new GeoBuilder();
    // rotunda: 8 pier groups (r ~ 23 m) carrying the entablature ring, dome 25..49 m
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8, c = V(Math.cos(a) * 22.5, 0, Math.sin(a) * 22.5);
      b.box(c.x - 3.2, 0, c.z - 3.2, c.x + 3.2, 3, c.z + 3.2);
      for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) b.cylinder(V(c.x + dx, 3, c.z + dz), V(c.x + dx, 24, c.z + dz), 0.8, 0.7, 10, false);
      b.box(c.x - 3.4, 24, c.z - 3.4, c.x + 3.4, 31, c.z + 3.4);
      b.box(c.x - 1.6, 31, c.z - 1.6, c.x + 1.6, 36, c.z + 1.6);
    }
    b.lathe([[27, 24], [27.2, 26], [26.8, 27], [26.8, 31], [27.3, 32], [18, 32.2], [18, 35]], 32, 0, 0, 0, { smooth: false });
    const prof = []; for (let k = 0; k <= 10; k++) { const a = (k / 10) * (Math.PI / 2); prof.push([16.5 * Math.cos(a) + 0.01, 35 + 14 * Math.sin(a)]); }
    dome.lathe(prof, 32, 0, 0, 0);
    // colonnades: two arcs of columns with entablature, opening toward the lagoon (east)
    for (const s of [-1, 1]) {
      for (let k = 0; k < 26; k++) {
        const a = s * (0.35 + k * 0.045), R = 120, cx = 105;
        const x = cx - Math.cos(a) * R, z = Math.sin(a) * R;
        b.cylinder(V(x, 0, z), V(x, 14, z), 0.7, 0.6, 8, false);
        if (k % 5 === 0) { b.box(x - 1.4, 14, z - 1.4, x + 1.4, 18, z + 1.4); }
        const a2 = s * (0.35 + (k + 1) * 0.045), x2 = cx - Math.cos(a2) * R, z2 = Math.sin(a2) * R;
        if (k < 25) b.beam(V(x, 15, z), V(x2, 15, z2), 2.2, 2.0, new THREE.Vector3(0, 1, 0));
      }
    }
    const stone = flood(ctx, ctx.mats.concrete('pfa', '#d8b99a', { repeat: 0.15 }), [warmFlood(g.localToWorld(V(60, 3, 0)), new THREE.Vector3(-1, 0.8, 0), 900, -1), warmFlood(g.localToWorld(V(0, 3, 0)), new THREE.Vector3(0, 1, 0), 500, -1)]);
    const domeMat = flood(ctx, ctx.mats.plain('pfa-dome', '#b98a6c', 0.8), [warmFlood(g.localToWorld(V(0, 20, 0)), new THREE.Vector3(0, 1, 0), 900, -1)]);
    finish(ctx, 'Palace of Fine Arts', g, [[b, stone], [dome, domeMat]]);
    ctx.excludeCircle(site.c[0], site.c[1], 32);
    return g;
  },

  fortpoint(ctx, site) {
    const y0 = Math.max(2, base(ctx, site));
    const g = ctx.siteGroup('Fort Point', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder();
    const poly = site.poly ? site.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]) : roundRect(42, 40, 1, 1);
    b.prism(poly, -3, 13.5, { caps: 0 });
    b.prism(poly.map(([x, z]) => [x * 0.62, z * 0.62]), 0, 12.5, { caps: 1 });   // parade ground court (inner walls)
    b.prism(poly, 13.5, 15.2, { caps: 1 });
    const brick = facadeMat(ctx, 'fortpoint', { bays: 4, floors: 3, cellPx: 24, cellPxH: 32, winW: 0.3, winH: 0.45, winY: 0.4, wall: '#9c6a4f', glass: '#231d1a', lit: 0.05, seed: 2 }, { repeatM: [3.5 * 4, 4.6 * 3], roughness: 0.9, metalness: 0, night: 0.05 });
    finish(ctx, 'Fort Point', g, [[b, brick]]);
    if (site.poly) ctx.excludePoly(site.poly, 3);
    return g;
  },

  chase(ctx, site) {
    const y0 = base(ctx, site);
    const g = ctx.siteGroup('Chase Center', site.c[0], y0, site.c[1], 0);
    const b = new GeoBuilder(), roof = new GeoBuilder();
    const poly = site.poly ? site.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]) : roundRect(78, 78, 30, 6);
    b.prism(poly, -1, 30, { caps: 0 });
    roof.prism(poly.map(([x, z]) => [x * 0.97, z * 0.97]), 30, 34, { caps: 1 });
    roof.prism(poly.map(([x, z]) => [x * 0.7, z * 0.7]), 34, 38.1, { caps: 1 });
    const fac = facadeMat(ctx, 'chase', { bays: 8, floors: 4, cellPx: 16, cellPxH: 32, winW: 0.9, winH: 0.4, winY: 0.5, wall: '#e3e4e2', glass: '#56646e', lit: 0.7, seed: 11 }, { repeatM: [2 * 8, 7.5 * 4], roughness: 0.3, metalness: 0.5, night: 0.2 });
    finish(ctx, 'Chase Center', g, [[b, fac], [roof, ctx.mats.plain('chase-roof', '#cfd0cc', 0.5, 0.3)]]);
    if (site.poly) ctx.excludePoly(site.poly, 3);
    return g;
  },

  alcatraz(ctx, site, S) {
    const list = S.alcatrazBuildings || [];
    const g = ctx.siteGroup('Alcatraz', site.c[0], 0, site.c[1], 0);
    const conc = new GeoBuilder(), roof = new GeoBuilder(), rust = new GeoBuilder(), white = new GeoBuilder();
    const H = { 'Main Prison': 14, 'Dining Hall': 11, 'Administration Block': 12, 'New Industries Building': 9, 'Building 64': 12, 'Model Industries Building': 7,
      Powerhouse: 9, Quartermaster: 8, "Post Exchange & Officers' Club": 6, 'Sally Port': 7, "Warden's House": 9 };
    const ruins = new Set(["Post Exchange & Officers' Club", "Warden's House"]);
    for (const bd of list) {
      if (!bd.poly || bd.area < 60) continue;
      const nm = bd.name || '', h = H[nm] ?? Math.max(5, Math.min(10, bd.h || 6));
      const poly = bd.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]);
      let y0 = bd.base ?? 10;
      if (ctx.hasTerrain) { let m = Infinity; for (const [x, z] of bd.poly) m = Math.min(m, ctx.ground(x, z, y0)); y0 = m; }
      conc.prism(poly, y0 - 3, y0 + h, { caps: ruins.has(nm) ? 0 : 0 });
      if (!ruins.has(nm)) roof.prism(poly, y0 + h, y0 + h + 0.6, { caps: 1 });
      if (nm === 'Main Prison') { // clerestory roof monitor over the cell blocks
        const r = minRect(poly); roof.obox(V(r.cx, y0 + h + 1.6, r.cz), new THREE.Vector3(Math.cos(r.angle), 0, -Math.sin(r.angle)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(r.angle), 0, Math.cos(r.angle)), r.hx * 0.8, 1.2, r.hz * 0.3);
      }
      if (nm === 'Powerhouse') { const r = minRect(poly); conc.cylinder(V(r.cx, y0 + h, r.cz), V(r.cx, y0 + h + 17, r.cz), 1.6, 1.2, 10, true); }
    }
    // lighthouse (1909, octagonal, 26 m) with the rotating beam at night
    const Lh = S.alcatrazLight || { c: [-3728.7, -11238.3], base: 41.6 };
    const ly = ctx.hasTerrain ? ctx.ground(Lh.c[0], Lh.c[1], Lh.base) : Lh.base, lx = Lh.c[0] - site.c[0], lz = Lh.c[1] - site.c[1];
    white.prism(Array.from({ length: 8 }, (_, i) => [lx + Math.cos(i * Math.PI / 4) * 2.6, lz + Math.sin(i * Math.PI / 4) * 2.6]), ly - 1, ly + 21, {});
    white.box(lx - 3.2, ly + 21, lz - 3.2, lx + 3.2, ly + 21.6, lz + 3.2);
    white.lathe([[1.9, ly + 21.6], [1.9, ly + 24.2], [2.1, ly + 24.4], [1.2, ly + 25.6], [0.2, ly + 26.2]], 12, lx, 0, lz);
    ctx.lights.add(g.localToWorld(V(lx, ly + 23, lz)), { color: 0xfff4dc, intensity: 120, size: 1.2, minPx: 2.0, mode: MODE.LIGHTHOUSE, blink: { period: 5.0, duty: 0.5, phase: 0 } });
    // water tower (steel tank on a trestle)
    const W = S.alcatrazWater || { c: [-3873.0, -11384.7], base: 24.1 };
    const wy = ctx.hasTerrain ? ctx.ground(W.c[0], W.c[1], W.base) : W.base, wx = W.c[0] - site.c[0], wz = W.c[1] - site.c[1];
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) rust.beam(V(wx + dx * 1.2, wy - 1, wz + dz * 1.2), V(wx + dx * 0.8, wy + 18, wz + dz * 0.8), 0.5, 0.5, new THREE.Vector3(0, 0, 1));
    for (const y of [6, 12]) { rust.box(wx - 4.6, wy + y, wz - 0.2, wx + 4.6, wy + y + 0.4, wz + 0.2); rust.box(wx - 0.2, wy + y, wz - 4.6, wx + 0.2, wy + y + 0.4, wz + 4.6); }
    rust.lathe([[5.2, wy + 18], [5.2, wy + 26], [4.6, wy + 27.5], [0.5, wy + 28.5]], 16, wx, 0, wz);
    finish(ctx, 'Alcatraz', g, [[conc, ctx.mats.concrete('alcatraz', '#c9c0ad', { repeat: 0.15 })], [roof, ctx.mats.plain('alc-roof', '#7d7a73', 0.9)],
      [rust, ctx.mats.plain('alc-rust', '#8a5a3c', 0.8, 0.2)], [white, ctx.mats.plain('alc-white', '#e6e3db', 0.6)]], 40000);
    for (const bd of list) if (bd.poly && bd.area >= 60) ctx.excludePoly(bd.poly, 2);
    ctx.excludeCircle(W.c[0], W.c[1], 8); ctx.excludeCircle(Lh.c[0], Lh.c[1], 6);
    // cellhouse windows / yard lights at night
    for (let k = 0; k < 10; k++) ctx.lights.add(g.localToWorld(V((k - 5) * 9, 55, (k % 3) * 8 - 8)), { color: 0xffe2b0, intensity: 1.5, size: 0.4, minPx: 1.0 });
    return g;
  },

  oracle(ctx, site) {
    // Oracle Park: home plate + orientation from A1 imagery (home plate SW, centre field NE toward McCovey Cove).
    const y0 = ctx.hasTerrain ? ctx.ground(site.c[0], site.c[1], 3) : 3;
    const g = ctx.siteGroup('Oracle Park', site.c[0], y0, site.c[1], -Math.PI / 4);   // local +X = centre field (NE)
    const field = new GeoBuilder(), dirt = new GeoBuilder(), stand = new GeoBuilder(), brick = new GeoBuilder(), roof = new GeoBuilder(), steel = new GeoBuilder();
    // fair territory (quarter disc, radius 112 m), infield dirt, foul territory
    const fan = [[0, 0]]; for (let k = 0; k <= 24; k++) { const a = -Math.PI / 4 + (k / 24) * (Math.PI / 2); fan.push([Math.cos(a) * 112, Math.sin(a) * 112]); }
    field.prism(fan, -0.5, 0.05, { caps: 1 });
    field.prism([[-22, -30], [45, -30], [45, 30], [-22, 30]].map(([x, z]) => [x, z]), -0.6, 0.02, { caps: 1 });
    dirt.prism([[0, 0], [27.4 * Math.SQRT1_2, -27.4 * Math.SQRT1_2], [38.8, 0], [27.4 * Math.SQRT1_2, 27.4 * Math.SQRT1_2]].map(([x, z]) => [x, z]), 0.05, 0.09, { caps: 1 });
    // grandstand: sweep a raked seating section around the foul lines (3B line -> home -> 1B line)
    const pts = [];
    const L3 = [Math.SQRT1_2, -Math.SQRT1_2], L1 = [Math.SQRT1_2, Math.SQRT1_2];     // 3B line (left), 1B line (right)
    for (let d = 100; d >= 12; d -= 8) pts.push([L3[0] * d + L3[1] * 14, 0, L3[1] * d - L3[0] * 14]);
    for (let k = 0; k <= 10; k++) { const a = Math.PI * 1.25 - (k / 10) * (Math.PI / 2); pts.push([Math.cos(a) * 20, 0, Math.sin(a) * 20]); }
    for (let d = 12; d <= 92; d += 8) pts.push([L1[0] * d - L1[1] * 14, 0, L1[1] * d + L1[0] * 14]);
    const path = new Path(pts), frames = path.frames(0, path.length, 6, 4);
    // make 'right' point away from the field (the stands are outside the foul lines)
    const fr = frames;                                                   // path runs 3B -> home -> 1B: right = away from the field
    stand.sweep([[0, 1.5], [18, 11], [20, 12], [38, 25]].reverse(), fr);
    brick.sweep([[38, 25], [40, 25], [40, 0]].reverse().map(([a, b]) => [a, b]), fr);
    brick.sweep([[0, 1.5], [0, 0]], fr);
    roof.sweep([[22, 31.5], [41, 31.5]].reverse(), fr);
    roof.sweep([[22, 31], [41, 31]], fr);
    // light towers on the roof
    for (const k of [0.08, 0.3, 0.5, 0.7, 0.92]) {
      const f = path.frame(path.length * k, 4);
      const b0 = f.p.clone().addScaledVector(f.rh, 40), top = b0.clone().setY(52);
      steel.cylinder(b0.clone().setY(25), top, 0.7, 0.5, 6, false);
      steel.box(top.x - 3, 52, top.z - 3, top.x + 3, 57, top.z + 3);
      ctx.lights.add(g.localToWorld(top.clone().setY(55)), { color: 0xf2f4ff, intensity: 6, size: 5, minPx: 1.8 });
    }
    // outfield wall / arcade along the cove (right field) and bleachers in left
    brick.prism([[112 * Math.SQRT1_2, 112 * Math.SQRT1_2], [120 * Math.SQRT1_2, 120 * Math.SQRT1_2], [0, 128], [0, 118]].map(([x, z]) => [x * 0.95, z * 0.95]), -1, 7.5, {});
    finish(ctx, 'Oracle Park', g, [[field, ctx.mats.plain('op-grass', '#3f7a35', 0.9)], [dirt, ctx.mats.plain('op-dirt', '#9a6a43', 0.95)],
      [stand, ctx.mats.plain('op-seats', '#2d3f55', 0.75)], [brick, ctx.mats.concrete('op-brick', '#9b5a43', { repeat: 0.2 })],
      [roof, ctx.mats.plain('op-roof', '#d9dad6', 0.5, 0.3)], [steel, ctx.mats.plain('op-steel', '#7d8a84', 0.5, 0.5)]], 30000);
    ctx.excludeCircle(site.c[0] + 45, site.c[1] - 45, 120);
    return g;
  },

  fremont181(ctx, site) { return glassTower(ctx, site, '181 Fremont', { color: '#3c4854', frame: '#e7e6e2', spire: 244.4, roofH: 213, bays: 1.5 }); },
  millennium(ctx, site) { return glassTower(ctx, site, 'Millennium Tower', { color: '#6b7f90', frame: '#c9ccd0', roofH: 197, bays: 1.5 }); },
};

function glassTower(ctx, site, name, o) {
  const y0 = base(ctx, site);
  const g = ctx.siteGroup(name, site.c[0], y0, site.c[1], 0);
  const b = new GeoBuilder(), top = new GeoBuilder();
  const poly = site.poly.map(([x, z]) => [x - site.c[0], z - site.c[1]]);
  b.prism(poly, -2, o.roofH, { caps: 1 });
  if (o.spire) {
    top.prism(poly.map(([x, z]) => [x * 0.55, z * 0.55]), o.roofH, o.roofH + 12, {});
    top.cylinder(V(0, o.roofH + 12, 0), V(0, o.spire, 0), 1.2, 0.2, 8, false);
  }
  const fac = facadeMat(ctx, 'gt:' + name, { bays: 6, floors: 6, cellPx: 24, cellPxH: 32, winW: 0.92, winH: 0.8, wall: o.frame, glass: o.color, lit: 0.45, seed: name.length }, { repeatM: [o.bays * 6, 3.6 * 6], roughness: 0.2, metalness: 0.5, night: 0.12 });
  finish(ctx, name, g, [[b, fac], [top, ctx.mats.plain('gt-top:' + name, '#d8d8d4', 0.4, 0.5)]]);
  avi(ctx, g.localToWorld(V(0, (o.spire || o.roofH) + 1, 0)), { phase: 0.8 });
  ctx.excludePoly(site.poly, 3);
  return g;
}

/** Loft between two closed rings (same count) at y0 / y1 (side faces only). */
function loftRings(b, r0, r1, y0, y1) {
  const n = r0.length;
  // ensure CCW in map view (x, -z) so side normals point out
  const ccw = !THREE.ShapeUtils.isClockWise(r0.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (let k = 0; k < n; k++) {
    const i = ccw ? k : n - 1 - k, j = ccw ? (k + 1) % n : (n - 2 - k + n) % n;
    const a0 = r0[i], b0 = r0[j], a1 = r1[i], b1 = r1[j];
    b.quad(V(a0[0], y0, a0[1]), V(b0[0], y0, b0[1]), V(b1[0], y1, b1[1]), V(a1[0], y1, a1[1]));
  }
}
