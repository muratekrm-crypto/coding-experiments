// Skyline landmarks: Transamerica Pyramid, Salesforce Tower, Coit Tower, Sutro Tower.
// Positions / footprints / heights from engine.data.landmarks.features (Overture), with
// geo.PLACES fallbacks; the Overture building under each model is excluded from the city.
import * as THREE from 'three';
import { GeoBuilder, roundRect, circlePts } from './lib/geom.js';
import { facadeMaterial, enhance } from './lib/materials.js';
import { WireSet, wireMaterial } from './lib/wires.js';
import { LIGHT_MODE } from './lib/lights.js';
import { feature, frameOf, expandPoly, rectWorld } from './lib/place.js';
import { lerp } from './lib/path.js';

export function buildTowers(ctx) {
  const out = [];
  for (const fn of [transamerica, salesforce, coitTower, sutroTower]) {
    try { const r = fn(ctx); if (r) out.push(r); } catch (e) { console.error('[landmarks] tower failed', fn.name, e); }
  }
  return out;
}

function place(g, fr) { g.setFrame(fr.o, fr.ex, fr.ey, fr.ez); }
function exclude(ctx, f, fr, ha, hc, name) {
  ctx.addExclusion({ polygon: f.footprint ? expandPoly(f.footprint, 3) : rectWorld(fr, ha + 3, hc + 3), tag: 'landmark', name });
}
function stackColliders(ctx, fr, name, y0, y1, halfFn, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n, h = halfFn(a);
    ctx.colliders.obbFrame(name, fr.o, fr.ex, fr.ey, fr.ez, -h, a, -h, h, b, h);
  }
}
const sq = (h, ca = 0, cc = 0) => [[ca + h, cc + h], [ca - h, cc + h], [ca - h, cc - h], [ca + h, cc - h]];

// ------------------------------------------------------------------------------ Transamerica
function transamerica(ctx) {
  const f = feature(ctx, 'transamerica', { place: 'transamerica', heading: 351, size: [53.3, 53.3], height: 260 });
  const fr = frameOf(f.x, f.ground, f.z, f.ax, f.az);
  const H0 = Math.min(f.L, f.W) / 2 || 26.65, APEX = f.height || 260;
  const half = (y) => H0 * (1 - y / APEX);
  const g = new GeoBuilder(), gs = new GeoBuilder(), gd = new GeoBuilder();
  place(g, fr); place(gs, fr); place(gd, fr);
  // recessed glass lobby + the sloped perimeter "legs"
  gd.prism(sq(H0 - 3.2), -4, 8, 2);
  for (const s of [-1, 1]) for (let k = -4; k <= 4; k++) {
    const p = (k / 4.5) * (H0 - 2);
    g.beam([p, -2, s * (H0 - 0.2)], [p * 0.96, 9, s * half(9) * 0.99], 0.9, 1.1, [0, 0, 1]);
    g.beam([s * (H0 - 0.2), -2, p], [s * half(9) * 0.99, 9, p * 0.96], 0.9, 1.1, [1, 0, 0]);
  }
  g.loft([{ b: 8, pts: sq(half(8)) }, { b: 212, pts: sq(half(212)) }], { capTop: false });
  g.prism(sq(half(8) + 0.4), 7.2, 8.6, 1);
  // the two wings (east/west faces = local +-c): vertical outer faces from floor 29 up
  const wy0 = 118, wy1 = 213, wc = half(wy0), wa = 5.8;
  for (const s of [-1, 1]) {
    const c0 = s > 0 ? half(wy1) - 1 : -wc, c1 = s > 0 ? wc : -(half(wy1) - 1);
    g.box(-wa, wy0, c0, wa, wy1, c1);
    // sloped wing top
    const o = s * wc, i = s * (half(wy1) + 0.5);
    g.quadL([-wa, wy1, o], [wa, wy1, o], [wa, wy1 + 7, i], [-wa, wy1 + 7, i], [[0, 0], [1, 0], [1, 1], [0, 1]].map((q) => q));
    g.quadL([wa, wy1, o], [-wa, wy1, o], [-wa, wy1 + 7, i], [wa, wy1 + 7, i], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (const a of [-wa, wa]) { g._triL([a, wy1, o], [a, wy1, i], [a, wy1 + 7, i], [[0, 0], [1, 0], [1, 1]]); g._triL([a, wy1, o], [a, wy1 + 7, i], [a, wy1, i], [[0, 0], [1, 1], [1, 0]]); }
  }
  // aluminium spire
  gs.loft([{ b: 212, pts: sq(half(212)) }, { b: 236, pts: sq(half(236)) }, { b: APEX - 2.5, pts: sq(0.45) }], { capTop: true });
  gs.cylinder([0, APEX - 2.6, 0], [0, APEX, 0], 0.35, 0.08, 6);

  const mFac = facadeMaterial({ key: 'tam', base: '#ece8df', rough: 0.72, glass: '#15191c', center: [fr.o.x, fr.o.y, fr.o.z], pitch: [1.83, 3.92], win: [0.22, 0.2, 0.78], lit: 0.3, yRange: [fr.o.y + 9, fr.o.y + 212], litColor: [0.42, 0.34, 0.24], flood: { color: [0.06, 0.058, 0.052], y0: 0, y1: 212, bottom: 1, top: 0.5 } });
  const mSpire = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#cfd3d6'), metalness: 0.75, roughness: 0.32 }), { key: 'spire', emissiveNight: [0.55, 0.5, 0.42], macro: 0.05 });
  const mDark = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#2a2c2e'), roughness: 0.25, metalness: 0.2 }), { key: 'lobby', emissiveNight: [0.35, 0.3, 0.22] });
  const group = new THREE.Group(); group.name = 'transamerica';
  for (const [geo, m, n] of [[g, mFac, 'tam-body'], [gs, mSpire, 'tam-spire'], [gd, mDark, 'tam-lobby']]) {
    const me = new THREE.Mesh(geo.build(), m); me.name = n; me.castShadow = true; me.receiveShadow = true; me.layers.enable(2); group.add(me);
  }
  const top = fr.o.clone().setY(fr.o.y + APEX + 0.6);
  ctx.lights.add(top.x, top.y, top.z, { color: [1, 0.08, 0.03], intensity: 36, size: 1.2, minPx: 2.4, mode: LIGHT_MODE.BLINK, period: 2.0, duty: 0.6 });
  exclude(ctx, f, fr, H0, H0, 'Transamerica Pyramid');
  stackColliders(ctx, fr, 'Transamerica Pyramid', 0, APEX, (y) => Math.max(1, half(y)), 8);
  return { key: 'transamerica', name: 'Transamerica Pyramid', group, position: top };
}

// ------------------------------------------------------------------------------ Salesforce
function salesforce(ctx) {
  const f = feature(ctx, 'salesforce', { place: 'salesforce', heading: 45, size: [54, 54], height: 326 });
  const fr = frameOf(f.x, f.ground, f.z, f.ax, f.az);
  const TOP = f.height || 326, B = Math.min(f.L, f.W) / 2 || 27;
  const hOf = (y) => (y <= 270 ? lerp(B, B * 0.84, y / 270) : lerp(B * 0.84, B * 0.7, Math.pow((y - 270) / (TOP - 270), 1.6)));
  const rOf = (y) => lerp(9.5, 13, Math.max(0, (y - 240) / (TOP - 240)));
  const ring = (y) => ({ b: y, pts: roundRect(hOf(y), hOf(y), Math.min(rOf(y), hOf(y) - 0.5), 5) });
  const g = new GeoBuilder(), gc = new GeoBuilder(), gr = new GeoBuilder();
  place(g, fr); place(gc, fr); place(gr, fr);
  const ys = [0, 60, 120, 180, 240, 270];
  g.loft(ys.map(ring), { smooth: true, capTop: false });
  const yc = [270, 285, 300, 312, 320, TOP];
  gc.loft(yc.map(ring), { smooth: true, capTop: false });
  gr.prism(roundRect(hOf(272) - 1.5, hOf(272) - 1.5, 8, 4), 268, 272, 3);                  // mechanical roof inside the crown
  gr.prism(roundRect(hOf(TOP) - 0.6, hOf(TOP) - 0.6, 9, 4), TOP - 1.2, TOP, 2);           // crown top ring (open centre look)
  const C = [fr.o.x, fr.o.y, fr.o.z];
  const mFac = facadeMaterial({ key: 'sft', base: '#ebe8e2', rough: 0.45, metal: 0.25, glass: '#96a3ae', glassRough: 0.07, glassMetal: 0.85, center: C, pitch: [1.52, 4.15], win: [0.14, 0.06, 0.97], lit: 0.28, yRange: [fr.o.y + 4, fr.o.y + 270], litColor: [0.42, 0.4, 0.36], flood: { color: [0.05, 0.05, 0.055], y0: 0, y1: 330, bottom: 1, top: 1 } });
  // crown: same fins, open between them (discard), LED light art at night
  const mCrown = facadeMaterial({
    key: 'sftCrown', base: '#efece6', rough: 0.4, metal: 0.25, glass: '#10151a', center: C, pitch: [1.52, 4.15], win: [0.2, 0.0, 1.0], lit: 0, yRange: [270.5 + fr.o.y, 1e5], side: THREE.DoubleSide,
    fragEnd: 'if (fwin > 0.6 && ffar < 0.5) discard;',
    extraEmissive: `{ float yy = vLmW.y - uFacC.y - 270.0; float a = atan(vLmW.z - uFacC.z, vLmW.x - uFacC.x);
      float w = 0.5 + 0.5 * sin(a * 3.0 + uTime * 0.35 + sin(yy * 0.11 - uTime * 0.6) * 1.8);
      float b = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(yy * 0.23 + a * 5.0 - uTime * 0.9));
      float band = smoothstep(0.0, 6.0, yy) * (1.0 - smoothstep(50.0, 56.0, yy));
      totalEmissiveRadiance += vec3(0.95, 0.97, 1.0) * (0.1 + 0.75 * w * w + 0.55 * b) * band * (1.0 - fwin * (1.0 - ffar)) * uNight; }`,
  });
  const mRoof = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5d6164'), roughness: 0.8 });
  const group = new THREE.Group(); group.name = 'salesforce';
  const add = (geo, m, n, shadow = true) => { const me = new THREE.Mesh(geo.build(), m); me.name = n; me.castShadow = shadow; me.receiveShadow = true; me.layers.enable(2); group.add(me); };
  add(g, mFac, 'sft-body'); add(gc, mCrown, 'sft-crown'); add(gr, mRoof, 'sft-roof');
  for (const [a, c] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const h = hOf(TOP) - 3, p = fr.o.clone().addScaledVector(fr.ex, a * h * 0.7).addScaledVector(fr.ez, c * h * 0.7).setY(fr.o.y + TOP + 0.5);
    ctx.lights.add(p.x, p.y, p.z, { color: [1, 0.08, 0.03], intensity: 30, size: 1.0, minPx: 2.2, mode: LIGHT_MODE.BLINK, period: 1.8, duty: 0.55, phase: 0.3 });
  }
  exclude(ctx, f, fr, B, B, 'Salesforce Tower');
  stackColliders(ctx, fr, 'Salesforce Tower', 0, TOP, (y) => hOf(y) * 0.92, 8);
  return { key: 'salesforce', name: 'Salesforce Tower', group, position: fr.o.clone().setY(fr.o.y + TOP) };
}

// ------------------------------------------------------------------------------ Coit Tower
function coitTower(ctx) {
  const f = feature(ctx, 'coitTower', { place: 'coitTower', heading: 0, size: [22, 22], height: 64 });
  const fr = frameOf(f.x, f.ground, f.z, f.ax, f.az);
  const g = new GeoBuilder(), gw = new GeoBuilder();
  place(g, fr); place(gw, fr);
  g.prism(roundRect(11.2, 11.2, 3.5, 3), -4, 8.5);
  g.prism(roundRect(11.8, 11.8, 3.8, 3), 8.5, 9.4);
  const N = 64, FL = 16;
  const fluted = (r, depth) => { const pts = []; for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, k = Math.cos(t * FL); pts.push([Math.cos(t) * (r - depth * Math.max(0, k)), Math.sin(t) * (r - depth * Math.max(0, k))]); } return pts; };
  g.loft([{ b: 9.4, pts: fluted(5.75, 0.32) }, { b: 49.5, pts: fluted(5.55, 0.32) }], { smooth: false, capTop: false });
  g.lathe([[5.95, 49.5], [5.95, 50.3]], 32);
  g.cap(circlePts(0, 0, 5.95, 32), 0, 50.3, 2);
  gw.lathe([[5.7, 50.3], [5.7, 58.2]], 36);                 // loggia with tall arched openings (facade shader)
  g.lathe([[6.45, 58.2], [6.45, 59.6], [5.4, 59.6]], 36);
  g.lathe([[5.2, 59.6], [5.2, 63.2], [4.6, 64]], 36);
  g.cap(circlePts(0, 0, 4.6, 36), 0, 64, 2);
  const mC = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#ddd3bf'), roughness: 0.85 }), { key: 'coit', macro: 0.1, macroScale: 0.08, flood: { color: [0.5, 0.47, 0.42], y0: 0, y1: 64, bottom: 1, top: 0.8 } });
  const mW = facadeMaterial({ key: 'coitW', base: '#ddd3bf', rough: 0.85, glass: '#1c1a17', center: [fr.o.x, fr.o.y, fr.o.z], pitch: [2.95, 8.2], win: [0.28, 0.08, 0.96], lit: 0.0, flood: { color: [0.5, 0.47, 0.42], y0: 0, y1: 64, bottom: 1, top: 0.8 } });
  const group = new THREE.Group(); group.name = 'coitTower';
  for (const [geo, m, n] of [[g, mC, 'coit'], [gw, mW, 'coit-loggia']]) { const me = new THREE.Mesh(geo.build(), m); me.name = n; me.castShadow = true; me.receiveShadow = true; me.layers.enable(2); group.add(me); }
  exclude(ctx, f, fr, 12, 12, 'Coit Tower');
  ctx.colliders.capsule('Coit Tower', fr.o.clone().setY(fr.o.y + 5), fr.o.clone().setY(fr.o.y + 60), 6.3);
  ctx.colliders.obbFrame('Coit Tower', fr.o, fr.ex, fr.ey, fr.ez, -11.2, -4, -11.2, 11.2, 9.4, 11.2);
  return { key: 'coitTower', name: 'Coit Tower', group, position: fr.o.clone().setY(fr.o.y + 64) };
}

// ------------------------------------------------------------------------------ Sutro Tower
function sutroTower(ctx) {
  const f = feature(ctx, 'sutroTower', { place: 'sutroTower', heading: 60, size: [59, 52], height: 298 });
  const fr = frameOf(f.x, f.ground, f.z, f.ax, f.az);
  const TOP = f.height || 298, y0 = -3;
  const R0 = Math.max(26, Math.min(36, (f.L || 59) / Math.sqrt(3))), RW = 8.5, RT = 10;
  const legAng = [90, 210, 330].map((d) => (d * Math.PI) / 180);
  const P = (k, r, y) => [Math.cos(legAng[k]) * r, y, Math.sin(legAng[k]) * r];
  const W = (p) => fr.o.clone().addScaledVector(fr.ex, p[0]).addScaledVector(fr.ez, p[2]).setY(fr.o.y + p[1]);
  const g = new GeoBuilder(); place(g, fr);
  const wires = new WireSet();
  const yWaist = 165, yPlat = 236, yMast = TOP;
  const Rat = (y) => (y <= yWaist ? lerp(R0, RW, (y - y0) / (yWaist - y0)) : lerp(RW, RT, (y - yWaist) / (yPlat - yWaist)));
  for (let k = 0; k < 3; k++) {
    g.cylinder(P(k, R0, y0), P(k, RW, yWaist), 2.4, 1.7, 10, false);
    g.cylinder(P(k, RW, yWaist), P(k, RT, yPlat), 1.7, 1.5, 10, false);
    g.cylinder(P(k, RT, yPlat), P(k, RT, yMast - (k === 0 ? 0 : 14)), 1.3, 0.5, 8, true);
    for (const [ya, yb, r] of [[244, 262, 2.1], [266, 280, 1.8]]) g.cylinder(P(k, RT, ya), P(k, RT, yb - (k === 0 ? 0 : 8)), r, r, 12, true);   // antenna sections
    g.cylinder(P(k, R0, y0 - 1), P(k, R0, 4), 4.2, 4.2, 12, true);                                                                          // footings
  }
  // horizontal rings, X bracing (thin members as AA wires), crossarms
  const levels = [18, 45, 75, 105, 135, yWaist, 200, yPlat];
  for (let i = 0; i < levels.length; i++) {
    const y = levels[i], r = Rat(y);
    for (let k = 0; k < 3; k++) {
      const a = P(k, r, y), b = P((k + 1) % 3, r, y);
      if (y === yWaist || y === yPlat) g.beam(a, b, 1.2, 1.6); else wires.addSegment(W(a), W(b), 0.55, 1);
      if (i > 0) {
        const yp = levels[i - 1], rp = Rat(yp);
        wires.addSegment(W(P(k, rp, yp)), W(P((k + 1) % 3, r, y)), 0.45, 1);
        wires.addSegment(W(P((k + 1) % 3, rp, yp)), W(P(k, r, y)), 0.45, 1);
      }
    }
  }
  for (const [y, ext, w] of [[yWaist, 9, 1.4], [yPlat, 15, 1.8], [yPlat - 5, 13, 1.0]]) {
    for (let k = 0; k < 3; k++) { const r = Rat(y); g.beam(P(k, r - 2, y), P(k, r + ext, y), w, w * 1.2); }
  }
  // red / white aviation bands
  const mS = enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), {
    key: 'sutro', macro: 0.05, uniforms: { uBase: { value: fr.o.y } },
    fragPars: 'uniform float uBase;',
    fragDiffuse: `{ float bnd = step(0.5, fract((vLmW.y - uBase + 3.0) / 42.5)); diffuseColor.rgb *= mix(vec3(0.93, 0.93, 0.91), vec3(0.72, 0.16, 0.08), bnd); }`,
    flood: { color: [0.05, 0.05, 0.05], y0: 0, y1: 1000, bottom: 1, top: 1 },
  });
  const group = new THREE.Group(); group.name = 'sutroTower';
  const me = new THREE.Mesh(g.build(), mS); me.name = 'sutro'; me.castShadow = true; me.receiveShadow = true; me.layers.enable(2);
  const wm = new THREE.Mesh(wires.build(), wireMaterial({ color: '#b8402c', rough: 0.6 })); wm.name = 'sutro-bracing'; wm.layers.enable(2);
  group.add(me, wm);
  // aviation lights: steady red on the legs, flashing at the mast tops
  for (let k = 0; k < 3; k++) {
    for (const y of [60, 120, yWaist + 2, 205, yPlat + 2]) { const p = W(P(k, Rat(Math.min(y, yPlat)) + 1.8, y)); ctx.lights.add(p.x, p.y, p.z, { color: [1, 0.06, 0.02], intensity: 20, size: 1.0, minPx: 1.8 }); }
    const t = W(P(k, RT, yMast - (k === 0 ? 0 : 14) + 1)); ctx.lights.add(t.x, t.y, t.z, { color: [1, 0.06, 0.02], intensity: 45, size: 1.4, minPx: 2.6, mode: LIGHT_MODE.BLINK, period: 1.5, duty: 0.5, phase: k * 0.2 });
  }
  for (let k = 0; k < 3; k++) {
    ctx.colliders.capsule('Sutro Tower', W(P(k, R0, y0)), W(P(k, RW, yWaist)), 3);
    ctx.colliders.capsule('Sutro Tower', W(P(k, RW, yWaist)), W(P(k, RT, yMast)), 3);
    ctx.colliders.capsule('Sutro Tower', W(P(k, Rat(yPlat), yPlat)), W(P(k, Rat(yPlat) + 15, yPlat)), 1.5);
  }
  ctx.colliders.obbFrame('Sutro Tower', fr.o, fr.ex, fr.ey, fr.ez, -RW, 20, -RW, RW, yWaist, RW);
  if (f.footprint) ctx.addExclusion({ polygon: f.footprint, tag: 'landmark', name: 'Sutro Tower' });
  return { key: 'sutroTower', name: 'Sutro Tower', group, position: W([0, TOP, 0]) };
}
