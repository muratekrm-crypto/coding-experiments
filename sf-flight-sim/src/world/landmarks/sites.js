// Sites: Alcatraz, Ferry Building, City Hall, Palace of Fine Arts, Oracle Park, Port of Oakland cranes.
import * as THREE from 'three';
import { GeoBuilder, roundRect, circlePts } from './lib/geom.js';
import { facadeMaterial, enhance } from './lib/materials.js';
import { WireSet, wireMaterial } from './lib/wires.js';
import { LIGHT_MODE } from './lib/lights.js';
import { feature, frameOf, expandPoly, rectWorld } from './lib/place.js';
import { instanced } from './lib/bridge.js';

export function buildSites(ctx) {
  const out = [];
  for (const fn of [alcatraz, fortPoint, ferryBuilding, cityHall, palaceOfFineArts, oraclePark, portCranes]) {
    try { const r = fn(ctx); if (r) out.push(r); } catch (e) { console.error('[landmarks] site failed', fn.name, e); }
  }
  return out;
}

const place = (g, fr) => g.setFrame(fr.o, fr.ex, fr.ey, fr.ez);
const W = (fr, a, y, c) => fr.o.clone().addScaledVector(fr.ex, a).addScaledVector(fr.ez, c).setY(fr.o.y + y);
function meshes(group, list) {
  for (const [geo, m, n, cast = true] of list) {
    if (!geo || geo.triangleCount === 0) continue;
    const me = new THREE.Mesh(geo.build(), m); me.name = n; me.castShadow = cast; me.receiveShadow = true; me.layers.enable(2); group.add(me);
  }
}
const stone = (hex, key, flood = [0.3, 0.28, 0.24]) => enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.85 }), { key, macro: 0.1, macroScale: 0.05, flood: { color: flood, y0: 0, y1: 120, bottom: 1, top: 0.8 } });
const metal = (hex, key, rough = 0.35, emissiveNight = null) => enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 1 }), { key, macro: 0.05, emissiveNight });

// ------------------------------------------------------------------------------ Alcatraz
function alcatraz(ctx) {
  const isl = ctx.data?.landmarks?.features?.alcatraz;
  const B = ctx.data?.buildings;
  const group = new THREE.Group(); group.name = 'alcatraz';
  const gw = new GeoBuilder(), gr = new GeoBuilder(), gl = new GeoBuilder(), gt = new GeoBuilder();
  // 1) restyle every island building (weathered concrete, barred windows, tar roofs)
  if (isl?.footprint && B?.count) {
    const poly = isl.footprint;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    const light = ctx.data.landmarks.features.alcatrazLighthouse;
    for (let i = 0; i < B.count; i++) {
      const cx = B.cx[i], cz = B.cz[i];
      if (cx < minX || cx > maxX || cz < minZ || cz > maxZ || !pip(cx, cz, poly)) continue;
      if (light && Math.hypot(cx - light.x, cz - light.z) < 4) continue;       // lighthouse: own model
      const s = B.ringStart[i], n = B.ringCount[i], ring = [];
      for (let k = 0; k < n; k++) ring.push([B.verts[2 * (s + k)], B.verts[2 * (s + k) + 1]]);
      let area = 0; for (let k = 0; k < n; k++) { const p = ring[k], q = ring[(k + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; } area = Math.abs(area / 2);
      const nm = B.name?.[i] >= 0 ? B.names[B.name[i]] : '';
      let h = B.height[i]; if (/prison/i.test(nm) || (h < 9 && area > 1500)) h = 13.5;
      const y0 = B.baseY[i] - 2, y1 = B.baseY[i] + h;
      gw.resetFrame(); gr.resetFrame();
      gw.prism(ring.map(([x, z]) => [x, z]), y0, y1, 0);
      gr.cap(ring, 0, y1, 2);
      gr.prism(expandPoly(ring, 0.25), y1, y1 + 0.6, 2);                          // parapet coping
    }
    ctx.addExclusion({ polygon: poly, tag: 'landmark', name: 'Alcatraz' });
  }
  // 2) lighthouse (84 ft), rotating white light every 5 s
  const L = feature(ctx, 'alcatrazLighthouse', { place: [-3729, -11238], heading: 0, height: 26 });
  const lf = frameOf(L.x, Math.max(L.ground, 30), L.z, 1, 0);
  place(gl, lf);
  gl.prism(roundRect(3.4, 3.4, 0.6, 2), -3, 2.2);
  gl.loft([{ b: 2.2, pts: circlePts(0, 0, 2.35, 16) }, { b: 20.5, pts: circlePts(0, 0, 1.75, 16) }], { smooth: true, capTop: true });
  gl.lathe([[2.5, 20.5], [2.5, 21.1]], 16); gl.cap(circlePts(0, 0, 2.5, 16), 20.5, 21.1, 3);
  gl.lathe([[1.45, 21.1], [1.45, 23.4]], 16);                                     // lantern (glazed)
  gl.lathe([[1.7, 23.4], [1.2, 24.4], [0.3, 25.4], [0.05, 26]], 16);
  const lamp = W(lf, 0, 22.3, 0);
  ctx.lights.add(lamp.x, lamp.y, lamp.z, { color: [1, 0.97, 0.88], intensity: 30, size: 2.2, minPx: 2.4, mode: LIGHT_MODE.BEAM, period: 5, day: 0.1 });
  ctx.addExclusion({ x: L.x, z: L.z, radius: 5, tag: 'landmark' });
  ctx.colliders.capsule('Alcatraz lighthouse', W(lf, 0, 0, 0), W(lf, 0, 26, 0), 2.6);
  // 3) water tower (north end) with the 1969 occupation graffiti colours
  const twx = -3905, twz = -11400, tg = ctx.H(twx, twz);
  const tfr = frameOf(twx, tg, twz, 1, 0); place(gt, tfr);
  for (const [a, c] of [[5, 5], [-5, 5], [5, -5], [-5, -5]]) gt.cylinder([a, -1, c], [a * 0.8, 20, c * 0.8], 0.35, 0.3, 6);
  for (const y of [7, 14]) { const k = 1 - (y / 20) * 0.2; for (const [a0, c0, a1, c1] of [[5, 5, -5, 5], [-5, 5, -5, -5], [-5, -5, 5, -5], [5, -5, 5, 5]]) gt.beam([a0 * k, y, c0 * k], [a1 * k, y, c1 * k], 0.25, 0.25); }
  gt.lathe([[5.6, 20], [5.9, 21], [5.9, 28], [4.2, 30.5], [0.4, 31.5]], 24);
  gt.cap(circlePts(0, 0, 5.6, 24), 20, 20, 1);
  ctx.colliders.capsule('Alcatraz water tower', W(tfr, 0, 0, 0), W(tfr, 0, 31, 0), 6);
  const mWall = facadeMaterial({ key: 'alcW', base: '#cbc2ad', rough: 0.92, glass: '#262522', center: [-3785, 30, -11280], pitch: [3.3, 3.7], win: [0.3, 0.22, 0.78], lit: 0.04, litColor: [1, 0.8, 0.5], macro: 0.16, flood: { color: [0.04, 0.04, 0.035], y0: 0, y1: 60, bottom: 1, top: 1 } });
  const mRoof = new THREE.MeshStandardMaterial({ color: new THREE.Color('#57544f'), roughness: 0.95 });
  const mWhite = stone('#ece9e2', 'alcL', [0.12, 0.12, 0.11]);
  const mTank = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#d8d2c4'), roughness: 0.8 }), {
    key: 'alcTank', macro: 0.25, macroScale: 0.4,
    uniforms: { uTC: { value: new THREE.Vector3(twx, tg, twz) } }, fragPars: 'uniform vec3 uTC;',
    fragDiffuse: `{ vec3 d = vLmW - uTC; float ang = atan(d.z, d.x); float y = d.y - 20.0;
      float txt = step(3.0, y) * step(y, 7.2) * step(0.5, fract(ang * 5.0)) * step(0.35, fract(y * 0.9 + ang * 0.3)) * step(-1.2, cos(ang * 2.0 - 0.7));
      float rust = smoothstep(0.55, 0.9, vnoise(vec2(ang * 9.0, y * 1.7)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.2, 0.1), rust * 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.05, 0.04), txt * 0.9); }`,
  });
  meshes(group, [[gw, mWall, 'alc-walls'], [gr, mRoof, 'alc-roofs'], [gl, mWhite, 'alc-lighthouse'], [gt, mTank, 'alc-watertower']]);
  return { key: 'alcatraz', name: 'Alcatraz', group, position: W(lf, 0, 26, 0) };
}

// ------------------------------------------------------------------------------ Fort Point (under the GG arch)
function fortPoint(ctx) {
  const f = ctx.data?.landmarks?.features?.fortPoint, B = ctx.data?.buildings;
  if (!f || !B?.count || !(f.building >= 0) || f.building >= B.count) return null;
  const i = f.building, s = B.ringStart[i], n = B.ringCount[i], ring = [];
  for (let k = 0; k < n; k++) ring.push([B.verts[2 * (s + k)], B.verts[2 * (s + k) + 1]]);
  const y0 = B.baseY[i] - 3, y1 = Math.max(B.baseY[i], 0.5) + 14.5;
  const gw = new GeoBuilder(), gr = new GeoBuilder();
  gw.prism(ring, y0, y1, 0);
  gw.prism(expandPoly(ring, 0.3), y1, y1 + 1.1, 0);
  gr.cap(expandPoly(ring, 0.3), 0, y1 + 1.1, 2);
  const mW = facadeMaterial({ key: 'fortPoint', base: '#8c5a45', rough: 0.95, glass: '#1d1714', center: [f.x, Math.max(B.baseY[i], 0.5), f.z], pitch: [3.4, 3.9], win: [0.33, 0.28, 0.82], lit: 0.05, macro: 0.2 });
  const mR = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6b6259'), roughness: 0.95 });
  const group = new THREE.Group(); group.name = 'fortPoint';
  meshes(group, [[gw, mW, 'fort-walls'], [gr, mR, 'fort-roof']]);
  ctx.addExclusion({ polygon: expandPoly(ring, 1), tag: 'landmark', name: 'Fort Point' });
  ctx.colliders.obbFrame('Fort Point', new THREE.Vector3(f.x, 0, f.z), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), -40, y0, -30, 40, y1 + 1, 30);
  return { key: 'fortPoint', name: 'Fort Point', group, position: new THREE.Vector3(f.x, y1, f.z) };
}

function pip(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ------------------------------------------------------------------------------ Ferry Building
function ferryBuilding(ctx) {
  const f = feature(ctx, 'ferryBuilding', { place: 'ferryBuilding', heading: 143.7, size: [201.6, 56.2], height: 15 });
  const base = Math.max(f.ground, 0.6);
  const fr = frameOf(f.x, base, f.z, f.ax, f.az);
  // make +c face Market Street (south-west, away from the bay)
  const HL = (f.L || 201.6) / 2, HW = (f.W || 56.2) / 2;
  const sgn = (() => { const p = W(fr, 0, 0, HW + 30); return ctx.H(p.x, p.z) > 0.5 ? 1 : -1; })();   // land side = Market St side
  const g = new GeoBuilder(), gt = new GeoBuilder(), gr = new GeoBuilder(), gm = new GeoBuilder(), gcl = new GeoBuilder();
  place(g, fr); place(gt, fr); place(gr, fr); place(gm, fr); place(gcl, fr);
  g.box(-HL, -3, -HW, HL, 16.5, HW, 8);
  g.box(-HL - 0.4, 16.5, -HW - 0.4, HL + 0.4, 17.6, HW + 0.4);                      // cornice
  // pitched roof over the nave (+ skylight ridge)
  const rh = 23.5, rw = HW - 3;
  gr.quadL([-HL + 3, 17.6, rw], [HL - 3, 17.6, rw], [HL - 8, rh, 0], [-HL + 8, rh, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  gr.quadL([HL - 3, 17.6, -rw], [-HL + 3, 17.6, -rw], [-HL + 8, rh, 0], [HL - 8, rh, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  gr._triL([HL - 3, 17.6, rw], [HL - 3, 17.6, -rw], [HL - 8, rh, 0], [[0, 0], [1, 0], [0.5, 1]]);
  gr._triL([-HL + 3, 17.6, -rw], [-HL + 3, 17.6, rw], [-HL + 8, rh, 0], [[0, 0], [1, 0], [0.5, 1]]);
  gr.box(-HL + 12, rh - 0.4, -2.2, HL - 12, rh + 1.2, 2.2);                          // skylight monitor
  // clock tower (245 ft) on the Market Street side, at mid-length
  const tc = sgn * (HW - 5);
  gt.box(-5.8, -3, tc - 5.8, 5.8, 44, tc + 5.8);
  for (const s of [-1, 1]) { gt.box(s * 5.8 - 0.6, 0, tc - 6.2, s * 5.8 + 0.6, 44, tc + 6.2); gt.box(-6.2, 0, tc + s * 5.8 - 0.6, 6.2, 44, tc + s * 5.8 + 0.6); }
  gt.box(-6.6, 44, tc - 6.6, 6.6, 53.5, tc + 6.6);
  gt.box(-7.1, 53.5, tc - 7.1, 7.1, 54.6, tc + 7.1);
  gt.box(-5.2, 54.6, tc - 5.2, 5.2, 62.5, tc + 5.2);
  for (const s of [-1, 1]) for (const t of [-1, 1]) gt.box(s * 5.2 - 0.7, 54.6, tc + t * 5.2 - 0.7, s * 5.2 + 0.7, 63.2, tc + t * 5.2 + 0.7);
  gt.box(-5.8, 62.5, tc - 5.8, 5.8, 63.6, tc + 5.8);
  gt.lathe([[4.3, 63.6], [4.3, 67.5], [3.9, 68.4], [2.2, 70.6], [0.5, 71.6]], 16, { a: 0, c: tc });
  gt.cylinder([0, 71.6, tc], [0, 75.5, tc], 0.14, 0.08, 6);
  // clock faces (4 x 22 ft)
  for (const [na, nc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const pts = circlePts(0, 0, 3.35, 24);
    for (let k = 0; k < 24; k++) {
      const p = pts[k], q = pts[(k + 1) % 24];
      const P3 = (u, v) => (na ? [na * 6.65, 48.8 + v, tc + u * na] : [u * -nc, 48.8 + v, tc + nc * 6.65]);
      gcl._triL(P3(0, 0), P3(q[0], q[1]), P3(p[0], p[1]), [[0.5, 0.5], [0.5 + q[0] / 6.7, 0.5 + q[1] / 6.7], [0.5 + p[0] / 6.7, 0.5 + p[1] / 6.7]]);
    }
  }
  const C = [fr.o.x, fr.o.y, fr.o.z];
  const mF = facadeMaterial({ key: 'ferry', base: '#dbcfb6', rough: 0.85, glass: '#23262a', center: C, pitch: [6.4, 7.6], win: [0.2, 0.16, 0.86], lit: 0.45, litColor: [0.55, 0.4, 0.24], yRange: [fr.o.y + 0.5, fr.o.y + 16.4], flood: { color: [0.22, 0.2, 0.16], y0: 0, y1: 80, bottom: 1, top: 1 } });
  const mT = facadeMaterial({ key: 'ferryT', base: '#ddd1b8', rough: 0.85, glass: '#24272b', center: C, pitch: [2.2, 5.0], win: [0.3, 0.2, 0.8], lit: 0.0, yRange: [fr.o.y + 55, fr.o.y + 62], flood: { color: [0.5, 0.46, 0.38], y0: 0, y1: 80, bottom: 0.7, top: 1.0 } });
  const mR = new THREE.MeshStandardMaterial({ color: new THREE.Color('#7b817e'), roughness: 0.7, metalness: 0.2 });
  const mClock = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#f1ede2'), roughness: 0.5 }), {
    key: 'clock', macro: 0,
    uniforms: { uCC: { value: new THREE.Vector3(...C) } }, fragPars: 'uniform vec3 uCC;',
    fragDiffuse: `{ vec2 q = vMapUv - 0.5; float r = length(q) * 2.0; float ang = atan(q.y, q.x);
      float ticks = step(0.8, r) * step(r, 0.93) * step(0.82, abs(cos(ang * 6.0)));
      float hands = (step(abs(q.x), 0.018) * step(0.0, q.y) * step(q.y, 0.32)) + (step(abs(q.y), 0.02) * step(0.0, q.x) * step(q.x, 0.4));
      float rim = step(0.95, r);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), clamp(ticks + hands + rim, 0.0, 1.0)); }`,
    emissiveNight: [2.2, 2.1, 1.8],
  });
  mClock.map = null;
  const group = new THREE.Group(); group.name = 'ferryBuilding';
  meshes(group, [[g, mF, 'ferry-main'], [gt, mT, 'ferry-tower'], [gr, mR, 'ferry-roof'], [gcl, mClock, 'ferry-clock', false]]);
  // clock face uvs: vMapUv needs a map; give the material a 1x1 texture so USE_MAP defines vMapUv
  const px = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); px.needsUpdate = true; px.colorSpace = THREE.SRGBColorSpace; mClock.map = px;
  const top = W(fr, 0, 75.8, tc);
  ctx.lights.add(top.x, top.y, top.z, { color: [1, 0.07, 0.03], intensity: 16, size: 0.6, minPx: 1.5 });
  exclude(ctx, f, fr, HL, HW, 'Ferry Building');
  ctx.colliders.obbFrame('Ferry Building', fr.o, fr.ex, fr.ey, fr.ez, -HL, -3, -HW, HL, 24, HW);
  ctx.colliders.obbFrame('Ferry Building tower', fr.o, fr.ex, fr.ey, fr.ez, -7, 0, tc - 7, 7, 75, tc + 7);
  return { key: 'ferryBuilding', name: 'Ferry Building', group, position: top };
}

function exclude(ctx, f, fr, ha, hc, name) {
  ctx.addExclusion({ polygon: f.footprint ? expandPoly(f.footprint, 3) : rectWorld(fr, ha + 3, hc + 3), tag: 'landmark', name });
}

// ------------------------------------------------------------------------------ City Hall
function cityHall(ctx) {
  const f = feature(ctx, 'cityHall', { place: 'cityHall', heading: 171, size: [127, 98], height: 30 });
  const fr = frameOf(f.x, f.ground, f.z, f.ax, f.az);
  const HL = Math.min(70, (f.L || 127) / 2), HW = Math.min(55, (f.W || 98) / 2);
  const g = new GeoBuilder(), gd = new GeoBuilder(), gg = new GeoBuilder(), gs = new GeoBuilder();
  place(g, fr); place(gd, fr); place(gg, fr); place(gs, fr);
  g.box(-HL, -3, -HW, HL, 25, HW, 8);
  g.box(-HL - 0.6, 25, -HW - 0.6, HL + 0.6, 26.4, HW + 0.6);
  g.box(-HL + 1, 26.4, -HW + 1, HL - 1, 28.2, HW - 1);
  // central pavilions (porticos) on the long facades
  for (const s of [-1, 1]) { g.box(-22, -3, s * HW - (s > 0 ? 0 : 3), 22, 30, s * HW + (s > 0 ? 3 : 0)); for (let k = -4; k <= 4; k++) gs.cylinder([k * 4.6, 2, s * (HW + 4.5)], [k * 4.6, 24, s * (HW + 4.5)], 0.85, 0.8, 10); gs.box(-22, 24, s * (HW + 3) - 2.4, 22, 27, s * (HW + 3) + 2.4); }
  // dome: podium, drum, peristyle, attic, dome, lantern
  gs.box(-19, 28.2, -19, 19, 34, 19);
  gs.lathe([[17.2, 34], [17.2, 44]], 40);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; gs.cylinder([Math.cos(a) * 18.6, 44, Math.sin(a) * 18.6], [Math.cos(a) * 18.6, 57.5, Math.sin(a) * 18.6], 0.8, 0.72, 8); }
  gs.lathe([[16.2, 44], [16.2, 57.5]], 40);
  gs.lathe([[19.4, 57.5], [19.4, 59.2], [18.2, 59.2], [18.2, 61.5], [16.6, 61.5]], 40);
  const dome = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * 1.349; dome.push([16.4 * Math.cos(t) + 0.2, 61.5 + 21.5 * Math.sin(t)]); }
  gd.lathe(dome, 48);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (let i = 0; i + 1 < dome.length - 1; i++) { const [r0, y0] = dome[i], [r1, y1] = dome[i + 1]; gg.beam([Math.cos(a) * (r0 + 0.15), y0, Math.sin(a) * (r0 + 0.15)], [Math.cos(a) * (r1 + 0.15), y1, Math.sin(a) * (r1 + 0.15)], 0.5, 0.3); } }
  gs.lathe([[3.8, 82.4], [3.8, 89.2], [4.3, 89.2], [4.3, 89.9]], 20);
  gg.lathe([[4.1, 89.9], [3.2, 91.6], [1.2, 92.8], [0.3, 93.4]], 20);
  gg.cylinder([0, 93.4, 0], [0, 94.8, 0], 0.25, 0.05, 6);
  gg.lathe([[17.3, 41], [17.3, 41.6]], 40);
  const C = [fr.o.x, fr.o.y, fr.o.z];
  const mB = facadeMaterial({ key: 'cityhall', base: '#dcd8ce', rough: 0.8, glass: '#2a2d30', center: C, pitch: [3.6, 6.0], win: [0.26, 0.2, 0.78], lit: 0.22, litColor: [0.45, 0.36, 0.25], yRange: [fr.o.y + 1, fr.o.y + 25], flood: { color: [0.26, 0.25, 0.22], y0: 0, y1: 100, bottom: 1, top: 1 } });
  const mS = stone('#e0dcd2', 'chStone', [0.4, 0.38, 0.34]);
  const mD = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#5b716b'), roughness: 0.45, metalness: 0.55 }), { key: 'chDome', macro: 0.08, macroScale: 0.2, flood: { color: [0.55, 0.55, 0.5], y0: 60, y1: 90, bottom: 1, top: 0.7 } });
  const mG = metal('#e0b458', 'gold', 0.28, [0.5, 0.36, 0.12]);
  const group = new THREE.Group(); group.name = 'cityHall';
  meshes(group, [[g, mB, 'ch-main'], [gs, mS, 'ch-stone'], [gd, mD, 'ch-dome'], [gg, mG, 'ch-gold']]);
  exclude(ctx, f, fr, HL, HW, 'City Hall');
  ctx.colliders.obbFrame('City Hall', fr.o, fr.ex, fr.ey, fr.ez, -HL, -3, -HW, HL, 30, HW);
  ctx.colliders.capsule('City Hall dome', W(fr, 0, 30, 0), W(fr, 0, 72, 0), 18);
  ctx.colliders.capsule('City Hall lantern', W(fr, 0, 72, 0), W(fr, 0, 94.5, 0), 4.5);
  const p = W(fr, 0, 95, 0); ctx.lights.add(p.x, p.y, p.z, { color: [1, 0.07, 0.03], intensity: 14, size: 0.6, minPx: 1.4 });
  return { key: 'cityHall', name: 'City Hall', group, position: p };
}

// ------------------------------------------------------------------------------ Palace of Fine Arts
function palaceOfFineArts(ctx) {
  const f = feature(ctx, 'palaceOfFineArts', { place: 'palaceFineArts', heading: 0, size: [68, 58], height: 48 });
  // face the lagoon: direction of the most negative coastline SDF within 180 m
  let best = 0, bd = Infinity;
  if (ctx.data?.sampleSdf) for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; let s = 0; for (const r of [70, 110, 150]) s += ctx.data.sampleSdf(f.x + Math.sin(a) * r, f.z - Math.cos(a) * r); if (s < bd) { bd = s; best = a; } }
  else best = Math.PI / 3;
  const fr = frameOf(f.x, Math.max(f.ground, 1), f.z, Math.sin(best), -Math.cos(best));      // +a toward the lagoon
  const g = new GeoBuilder(), gd = new GeoBuilder(); place(g, fr); place(gd, fr);
  const oct = (r, ph = Math.PI / 8) => circlePts(0, 0, r, 8, ph);
  g.prism(oct(22.5), -2, 1.4);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8, ca = Math.cos(a), sa = Math.sin(a);
    for (const [dr, dt] of [[-1.3, -1.3], [-1.3, 1.3], [1.3, -1.3], [1.3, 1.3]]) {
      const x = ca * (19.5 + dr) - sa * dt, z = sa * (19.5 + dr) + ca * dt;
      g.cylinder([x, 1.4, z], [x, 17.5, z], 0.85, 0.72, 10);
    }
    g.box(ca * 19.5 - 2.3, 1.4, sa * 19.5 - 2.3, ca * 19.5 + 2.3, 2.6, sa * 19.5 + 2.3);
  }
  g.lathe([[21.8, 17.5], [21.8, 19.2], [22.6, 19.2], [22.6, 20.4], [18.4, 20.4]], 8, { phase: Math.PI / 8, smooth: false });
  g.lathe([[17.6, 20.4], [17.6, 29.5], [18.5, 29.5], [18.5, 30.6], [17.2, 30.6]], 8, { phase: Math.PI / 8, smooth: false });
  const dome = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * (Math.PI / 2); dome.push([Math.max(0.2, 17.0 * Math.cos(t)), 30.6 + 16.4 * Math.sin(t)]); }
  gd.lathe(dome, 8, { phase: Math.PI / 8, smooth: false });
  gd.cylinder([0, 46.8, 0], [0, 48.4, 0], 0.9, 0.2, 8);
  // curved colonnades (peristyles) north and south of the rotunda, concave toward the lagoon
  const R = 150, cxA = R;
  for (const side of [-1, 1]) {
    let k = 0;
    for (let ang = 0.16; ang < 0.7; ang += 0.045, k++) {
      const a = cxA - Math.cos(ang) * R, c = side * Math.sin(ang) * R;
      g.cylinder([a, -1, c], [a, 15.5, c], 0.75, 0.65, 8);
      const a2 = cxA - Math.cos(ang) * (R + 3.2), c2 = side * Math.sin(ang) * (R + 3.2);
      g.cylinder([a2, -1, c2], [a2, 15.5, c2], 0.75, 0.65, 8);
      const an = ang + 0.045, Rm = R + 1.6, am = cxA - Math.cos(ang) * Rm, cm = side * Math.sin(ang) * Rm, b1 = cxA - Math.cos(an) * Rm, d1 = side * Math.sin(an) * Rm;
      if (an < 0.7) { g.beam([am, 16.4, cm], [b1, 16.4, d1], 5.0, 1.8); }
      if (k % 4 === 0) g.box(a - 2.2, 17.3, c - 2.2, a + 2.2, 21.5, c + 2.2);          // planter boxes (weeping maidens)
    }
  }
  const mS = stone('#c9a47f', 'pfa', [0.42, 0.34, 0.26]);
  const mD = stone('#b98760', 'pfaDome', [0.5, 0.38, 0.28]);
  const group = new THREE.Group(); group.name = 'palaceOfFineArts';
  meshes(group, [[g, mS, 'pfa'], [gd, mD, 'pfa-dome']]);
  exclude(ctx, f, fr, 30, 30, 'Palace of Fine Arts');
  ctx.colliders.capsule('Palace of Fine Arts', W(fr, 0, 0, 0), W(fr, 0, 38, 0), 21);
  return { key: 'palaceOfFineArts', name: 'Palace of Fine Arts', group, position: W(fr, 0, 48, 0) };
}

// ------------------------------------------------------------------------------ Oracle Park
function oraclePark(ctx) {
  const f = feature(ctx, 'oraclePark', { place: 'oraclePark', heading: 45, size: [270, 206], height: 30 });
  const fr = frameOf(f.x, Math.max(f.ground, 1), f.z, f.ax, f.az);   // +a toward centre field (NE)
  const HL = (f.L || 270) / 2;
  const hp = -HL + 42;                                                 // home plate on the local a axis
  const g = new GeoBuilder(), gs = new GeoBuilder(), gf = new GeoBuilder(), gb = new GeoBuilder();
  place(g, fr); place(gs, fr); place(gf, fr); place(gb, fr);
  gf.prism(roundRect(HL - 8, (f.W || 206) / 2 - 8, 30, 4), -1, 0.25, 2);           // playing field ground
  // seating bowl: sector ring around home plate
  const A0 = -2.15, A1 = 2.15, N = 36;
  const P = (ang, r, y) => [hp + Math.cos(ang) * r, y, Math.sin(ang) * r];
  for (let i = 0; i < N; i++) {
    const a0 = A0 + ((A1 - A0) * i) / N, a1 = A0 + ((A1 - A0) * (i + 1)) / N;
    const rin = (a) => 34 + 42 * Math.pow(Math.abs(a) / 2.15, 2.2), rout = (a) => rin(a) + 44 - 16 * Math.pow(Math.abs(a) / 2.15, 2);
    const hin = 3.5, hout = (a) => 36 - 14 * Math.pow(Math.abs(a) / 2.15, 1.5);
    gs.quadL(P(a1, rin(a1), hin), P(a0, rin(a0), hin), P(a0, rout(a0), hout(a0)), P(a1, rout(a1), hout(a1)), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    g.quadL(P(a1, rout(a1), -1), P(a0, rout(a0), -1), P(a0, rout(a0), hout(a0) + 2.5), P(a1, rout(a1), hout(a1) + 2.5), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    g.quadL(P(a0, rin(a0), -1), P(a1, rin(a1), -1), P(a1, rin(a1), hin), P(a0, rin(a0), hin), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    g.quadL(P(a0, rout(a0) - 3, hout(a0) + 2.5), P(a1, rout(a1) - 3, hout(a1) + 2.5), P(a1, rout(a1), hout(a1) + 2.5), P(a0, rout(a0), hout(a0) + 2.5), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (i % 4 === 0) {                                                   // light towers on the rim
      const [x, y, z] = P(a0, rout(a0) - 1.5, hout(a0) + 2.5);
      g.cylinder([x, y, z], [x, 58, z], 0.7, 0.5, 8);
      g.box(x - 1.2, 55, z - 5, x + 1.2, 60, z + 5);
      const w = W(fr, x, 58, z); ctx.lights.add(w.x, w.y, w.z, { color: [0.95, 0.97, 1.0], intensity: 26, size: 4.5, minPx: 2.2 });
    }
  }
  // left-field Coca-Cola bottle + glove
  const bx = hp + 118 * Math.cos(-0.62), bz = 118 * Math.sin(-0.62);
  gb.lathe([[3.2, 0], [3.4, 3], [4.1, 7.5], [3.2, 11.5], [3.5, 14.5], [2.2, 19], [1.4, 22.5], [1.5, 24.4]], 20, { a: bx, c: bz });
  gb.lathe([[0.01, 0], [5.5, 3], [6.5, 7], [5.4, 10.5], [2.5, 12.5], [0.2, 13]], 16, { a: bx + 14, c: bz - 8 });
  const C = [fr.o.x, fr.o.y, fr.o.z];
  const mBrick = facadeMaterial({ key: 'oracle', base: '#8f5a45', rough: 0.9, glass: '#2d2a28', center: C, pitch: [7.5, 9], win: [0.18, 0.1, 0.72], lit: 0.5, litColor: [0.5, 0.42, 0.3], flood: { color: [0.05, 0.05, 0.05], y0: 0, y1: 60, bottom: 1, top: 1 } });
  const mSeats = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#2a4f41'), roughness: 0.75, side: THREE.DoubleSide }), { key: 'seats', macro: 0.25, macroScale: 0.3, fragDiffuse: 'diffuseColor.rgb *= 0.8 + 0.3 * step(0.5, fract(vLmW.y * 1.1));' });
  const mField = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#3f7a35'), roughness: 0.9 }), {
    key: 'field', macro: 0.08, uniforms: { uHP: { value: W(fr, hp, 0, 0) }, uAx: { value: new THREE.Vector2(fr.ex.x, fr.ex.z) } },
    fragPars: 'uniform vec3 uHP; uniform vec2 uAx;',
    fragDiffuse: `{ vec2 d = vLmW.xz - uHP.xz; vec2 q = vec2(dot(d, uAx), dot(d, vec2(-uAx.y, uAx.x)));
      float r = length(q); float ang = atan(q.y, q.x);
      float fair = step(abs(ang), 0.785);
      float stripes = 0.9 + 0.1 * step(0.5, fract((q.x + q.y) / 9.0));
      float infield = step(r, 29.0) * fair * (1.0 - step(abs(abs(ang) - 0.785), 0.012)) ;
      vec2 dq = abs(vec2(q.x - q.y, q.x + q.y) * 0.7071 - vec2(19.4, 0.0));
      float diamond = step(max(abs(q.x * 0.7071 - q.y * 0.7071), abs(q.x * 0.7071 + q.y * 0.7071)), 13.7);
      float dirt = infield * (1.0 - diamond) + step(r, 4.5) + step(length(q - vec2(18.4, 0.0)), 2.7);
      float track = step(abs(r - (106.0 + 12.0 * cos(ang * 2.0))), 4.0) * fair;
      float lines = step(abs(abs(ang) - 0.785), 0.004 * 60.0 / max(r, 20.0)) * step(r, 120.0);
      vec3 col = diffuseColor.rgb * stripes * fair + vec3(0.18, 0.2, 0.16) * (1.0 - fair);
      col = mix(col, vec3(0.52, 0.34, 0.22), clamp(dirt + track, 0.0, 1.0));
      col = mix(col, vec3(0.9), lines);
      diffuseColor.rgb = col; }`,
    emissiveNight: [0.06, 0.08, 0.05],
  });
  const mCoke = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#9b1c1c'), roughness: 0.35 }), { key: 'coke', emissiveNight: [0.25, 0.03, 0.03] });
  const group = new THREE.Group(); group.name = 'oraclePark';
  meshes(group, [[g, mBrick, 'op-shell'], [gs, mSeats, 'op-seats'], [gf, mField, 'op-field', false], [gb, mCoke, 'op-coke']]);
  exclude(ctx, f, fr, HL, (f.W || 206) / 2, 'Oracle Park');
  ctx.colliders.obbFrame('Oracle Park', fr.o, fr.ex, fr.ey, fr.ez, hp - 90, -1, -110, hp + 20, 36, 110);
  return { key: 'oraclePark', name: 'Oracle Park', group, position: W(fr, 0, 40, 0) };
}

// ------------------------------------------------------------------------------ Port of Oakland cranes
// Wharf lines (local x/z) read off the baked coastline; positions snap to the SDF at runtime.
const WHARVES = [
  { a: [4850, -9080], b: [4880, -8260], n: 9 },     // Outer Harbor (faces west)
  { a: [5175, -9570], b: [5560, -10060], n: 6 },    // TraPac / Outer Harbor north
  { a: [5330, -8110], b: [6260, -7790], n: 8 },     // Middle Harbor
  { a: [6500, -7690], b: [7550, -7670], n: 6 },     // Inner Harbor north bank
];
function portCranes(ctx) {
  const sdf = ctx.data?.sampleSdf;
  const lowered = [], raised = [], stays = new WireSet();
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const w of WHARVES) {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    for (let i = 0; i < w.n; i++) {
      const t = (i + 0.5 + (rnd() - 0.5) * 0.35) / w.n;
      let x = w.a[0] + dx * t, z = w.a[1] + dz * t;
      // seaward normal: pick the side with water
      let nx = -uz, nz = ux;
      if (sdf) {
        if (sdf(x + nx * 120, z + nz * 120) > sdf(x - nx * 120, z - nz * 120)) { nx = -nx; nz = -nz; }
        // march to the wharf edge (sdf ~ +4 m inland)
        let s = sdf(x, z), it = 0;
        while (it++ < 60 && Math.abs(s - 4) > 1.5) { const step = Math.max(-25, Math.min(25, s - 4)); x += nx * step; z += nz * step; s = sdf(x, z); }
        if (Math.abs(s - 4) > 6) continue;
      }
      const ground = Math.max(ctx.H(x - nx * 20, z - nz * 20), 1);
      const yaw = Math.atan2(-nz, nx);          // local +x = seaward
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, ground, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
      const up = rnd() < 0.4;
      (up ? raised : lowered).push(m);
      const P = (a, y, c) => new THREE.Vector3(a, y, c).applyMatrix4(m);
      for (const c of [-8.5, 8.5]) {
        if (up) { stays.addSegment(P(-15, 84, c * 0.4), P(10, 118, c), 0.05, 1); }
        else { stays.addSegment(P(-15, 84, c * 0.4), P(64, 52, c), 0.05, 1); stays.addSegment(P(-15, 84, c * 0.4), P(24, 52, c), 0.05, 1); }
        stays.addSegment(P(-15, 84, c * 0.4), P(-46, 50, c), 0.05, 1);
      }
      const tip = up ? P(8, 121, 0) : P(66, 55, 0), apex = P(-15, 86, 0);
      for (const p of [tip, apex]) ctx.lights.add(p.x, p.y, p.z, { color: [1, 0.06, 0.02], intensity: 18, size: 0.8, minPx: 1.6 });
      const fl = P(20, 44, 0); ctx.lights.add(fl.x, fl.y, fl.z, { color: [1, 0.93, 0.8], intensity: 7, size: 1.8, minPx: 1.4 });
      ctx.colliders.obbFrame('container crane', new THREE.Vector3(x, ground, z), new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), -48, 0, -10, up ? 12 : 66, up ? 122 : 88, 10);
    }
  }
  if (!lowered.length && !raised.length) return null;
  const mat = enhance(new THREE.MeshStandardMaterial({ color: new THREE.Color('#dde1e3'), roughness: 0.6, map: null }), { key: 'crane', macro: 0.12, macroScale: 0.1, grime: { y0: 0, y1: 30, amount: 0.15 } });
  const group = new THREE.Group(); group.name = 'portCranes';
  const a = instanced(craneGeometry(false), mat, lowered, 'cranes-down'); a.layers.enable(2);
  const b = instanced(craneGeometry(true), mat, raised, 'cranes-up'); b.layers.enable(2);
  const s = new THREE.Mesh(stays.build(), wireMaterial({ color: '#9aa0a3', rough: 0.6 })); s.name = 'crane-stays';
  group.add(a, b, s);
  const c0 = WHARVES[0].a;
  return { key: 'portCranes', name: 'Port of Oakland', group, position: new THREE.Vector3(c0[0], 60, c0[1]) };
}

// Ship-to-shore container crane: local +x seaward, legs at x = 0 (waterside) and x = -30.5 (landside).
function craneGeometry(raised) {
  const g = new GeoBuilder();
  const legs = [[0, -9], [0, 9], [-30.5, -9], [-30.5, 9]];
  for (const [a, c] of legs) g.box(a - 0.9, 0, c - 0.9, a + 0.9, 46, c + 0.9);
  for (const a of [0, -30.5]) { g.box(a - 0.8, 11, -9, a + 0.8, 13, 9); g.box(a - 0.8, 42, -9, a + 0.8, 46, 9); g.beam([a, 13, -9], [a, 42, 9], 0.6, 0.6, [1, 0, 0]); }
  for (const c of [-9, 9]) { g.box(-30.5, 0.2, c - 1.1, 0, 2.2, c + 1.1); g.box(-30.5, 44, c - 0.9, 0, 46.5, c + 0.9); }
  // back girder + machinery house
  for (const c of [-8.5, 8.5]) g.box(-48, 46.5, c - 0.9, 0, 50, c + 0.9);
  g.box(-47, 50, -7.5, -34, 56.5, 7.5);
  // A-frame
  for (const c of [-3.5, 3.5]) { g.beam([0, 50, c * 2.4], [-15, 86, c * 0.4], 1.1, 1.1, [0, 0, 1]); g.beam([-30.5, 50, c * 2.4], [-15, 86, c * 0.4], 1.1, 1.1, [0, 0, 1]); }
  g.box(-16, 84, -3, -14, 87, 3);
  // boom (two box girders + cross ties), lowered: horizontal to x = +66; raised: pivoted up ~80 deg
  const boom = (A, B) => { for (const c of [-8.5, 8.5]) g.beam([A[0], A[1], c], [B[0], B[1], c], 1.8, 3.0); for (let k = 1; k < 8; k++) { const t = k / 8; g.beam([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, -8.5], [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, 8.5], 0.5, 0.6); } };
  if (raised) boom([0, 50], [9, 120]); else { boom([0, 50], [66, 50]); g.box(14, 43, -4, 21, 47.5, 4); g.box(16, 39, -1.6, 20, 43, 1.6); }
  return g.build();
}
