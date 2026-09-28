// San Mateo–Hayward Bridge (visible from SFO): 11 km across the South Bay. West high-rise section (steel box
// girder over the ship channel, ~41 m / 135 ft clearance) + twin low-level concrete trestles to Hayward.
// Carriageways from Overture (models/landmarks/refs.json -> bridges.sanMateo); the ship channel position from
// A1's bathymetry (deepest km 1.2-2.6). Heights are estimates from published clearances.
import * as THREE from 'three';
import { GeoBuilder, V } from './lib/geom.js';
import { Path, pchip, offsetPoint, resample2 } from './lib/path.js';
import { boxGirder, roadTop, pierColumn, lanePolylines } from './lib/bridge.js';

export function buildSanMateo(ctx) {
  const R = ctx.refs?.bridges?.sanMateo;
  if (!R?.eb || R.eb.length < 10) { console.warn('[landmarks] San Mateo Bridge: no centreline data'); return null; }
  const eb = resample2(R.eb, 10);
  const x0 = eb[0][0], z0 = eb[0][1];
  const d = new THREE.Vector2(eb[eb.length - 1][0] - x0, eb[eb.length - 1][1] - z0).normalize();
  const group = ctx.frameGroup('San Mateo Bridge', x0, z0, d.x, d.y);
  const rt = new THREE.Vector2(-d.y, d.x);
  const loc = eb.map(([x, z]) => [(x - x0) * d.x + (z - z0) * d.y, (x - x0) * rt.x + (z - z0) * rt.y]);
  // centreline midway between EB and WB (WB is 12.7 m to the left on the high-rise, 18.5 m on the trestles)
  const s = [0]; for (let i = 1; i < loc.length; i++) s.push(s[i - 1] + Math.hypot(loc[i][0] - loc[i - 1][0], loc[i][1] - loc[i - 1][1]));
  const S0 = 450, S1 = Math.min(11200, s[s.length - 1] - 10), HR0 = 700, HR1 = 3550, PEAK = 2000;
  const prof = pchip([[S0, 4.5], [HR0, 12], [PEAK - 400, 43], [PEAK, 46], [PEAK + 400, 43], [HR1 - 150, 12], [HR1 + 150, 8.5], [S1 - 150, 8.5], [S1, 4.5]]);
  const off = (ss) => (ss < HR1 ? -6.35 : -9.25) * 1;          // shift from the EB line to the centre
  const pts = [];
  for (let i = 0; i < loc.length; i++) {
    if (s[i] < S0 - 20 || s[i] > S1 + 20) continue;
    // lateral shift perpendicular to the local direction
    const a = loc[Math.max(0, i - 1)], b = loc[Math.min(loc.length - 1, i + 1)];
    const tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    pts.push([loc[i][0] - (tz / l) * off(s[i]), prof(s[i]), loc[i][1] + (tx / l) * off(s[i])]);
  }
  const path = new Path(pts);
  const sOf = (ss) => Math.max(0, Math.min(path.length, ss - (S0 - 20)));
  const F = (ss) => path.frame(sOf(ss), 6);
  const conc = new GeoBuilder(), steel = new GeoBuilder(), road = new GeoBuilder(), far = new GeoBuilder(), farRoad = new GeoBuilder();
  const lod0 = new THREE.Group(), lod1 = new THREE.Group(); group.add(lod0, lod1);
  // high-rise: one 29 m steel box girder deck
  const frHR = path.frames(sOf(S0), sOf(HR1), 12, 6), frHRf = path.frames(sOf(S0), sOf(HR1), 40, 6);
  boxGirder(steel, frHR, 29, 4.2, { bevel: 4 }); roadTop(road, frHR, 27.6);
  boxGirder(far, frHRf, 29, 4.2, { bevel: 4, parapet: 0 }); roadTop(farRoad, frHRf, 27.6);
  for (let ss = HR0 - 90; ss < HR1; ss += 92) {
    if (Math.abs(ss - PEAK) < 115) continue;
    const f = F(ss), y1 = f.p.y - 4.2;
    for (const t of [-8, 8]) pierColumn(conc, f, -8, y1, 4.5, 3.5, { t, cap: false });
    conc.obox(V(f.p.x, y1 - 1.2, f.p.z), f.rh, new THREE.Vector3(0, 1, 0), f.th, 12, 1.2, 2.2);
    pierColumn(far, f, -1, y1, 20, 3.5, { cap: false });
  }
  // low-level twin trestles (concrete slab girders on pile bents every 30 m)
  const frT = path.frames(sOf(HR1), sOf(S1), 15, 6), frTf = path.frames(sOf(HR1), sOf(S1), 60, 6);
  for (const t of [-9.25, 9.25]) {
    const shift = (fr) => fr.map((f) => ({ ...f, p: offsetPoint(f, t, 0) }));
    boxGirder(conc, shift(frT), 16.5, 1.6, { bevel: 1.5, parapet: 0.9 }); roadTop(road, shift(frT), 15.4);
    boxGirder(far, shift(frTf), 16.5, 1.6, { bevel: 1.5, parapet: 0 }); roadTop(farRoad, shift(frTf), 15.4);
    for (let ss = HR1 + 20; ss < S1 - 10; ss += 30) {
      const f = F(ss), c = offsetPoint(f, t, 0), yc = f.p.y - 1.6;
      conc.obox(V(c.x, yc - 0.5, c.z), f.rh, new THREE.Vector3(0, 1, 0), f.th, 8.5, 0.5, 0.8);
      for (const k of [-5.5, 0, 5.5]) { const q = offsetPoint(f, t + k, 0); conc.box(q.x - 0.35, -6, q.z - 0.35, q.x + 0.35, yc - 1, q.z + 0.35); }
    }
  }
  const M = {
    conc: ctx.mats.concrete('sanmateo', '#bdb9b0', { repeat: 0.1 }),
    steel: ctx.mats.paint('sanmateo', '#a5aaa9', { roughness: 0.5, metalness: 0.2, detail: false }),
    road: ctx.mats.road('sanmateo', { width: 27.6, period: 12.19, base: '#404043', lines: [{ v: 13.8, w: 0.3, color: '#d9c25a' }, ...[4.6, 9.2, 18.4, 23.0].map((v) => ({ v, w: 0.12, color: '#ecebe3', dash: [3.05, 9.14] }))] }),
  };
  lod0.add(ctx.mesh('San Mateo concrete', conc, M.conc, { cast: true, receive: true }), ctx.mesh('San Mateo steel', steel, M.steel, { cast: true, receive: true }), ctx.mesh('San Mateo road', road, M.road, { receive: true }));
  lod1.add(ctx.mesh('San Mateo far', far, M.conc, {}), ctx.mesh('San Mateo road far', farRoad, M.road, {}));
  ctx.lod.add('San Mateo Bridge', new THREE.Box3().setFromObject(group), [{ max: 3000, objects: [lod0] }, { max: 80000, objects: [lod1] }]);
  // lights: lamp line along the whole bridge (visible from SFO at night)
  for (let ss = S0 + 20; ss < S1; ss += 55) {
    const f = F(ss);
    for (const t of ss < HR1 ? [0] : [-9.25, 9.25]) ctx.lights.add(group.localToWorld(offsetPoint(f, t, 10)), { color: 0xffcf96, intensity: 3.0, size: 0.5, minPx: 1.3 });
  }
  ctx.deckSurfaces('San Mateo Bridge deck', (ss, t) => group.localToWorld(offsetPoint(F(ss), t, 0)), S0, S1, -17.5, 17.5, { maxLen: 150, tol: 0.2 });
  const lanesEB = lanePolylines(group, F, S0, S1, [3.2, 6.6, 10.0], 0.05, 40, 1);
  const lanesWB = lanePolylines(group, F, S0, S1, [-3.2, -6.6, -10.0], 0.05, 40, -1);
  ctx.lanes.push({ name: 'San Mateo Bridge eastbound', dir: 'E', heading: 117, speed: 27, lanes: lanesEB });
  ctx.lanes.push({ name: 'San Mateo Bridge westbound', dir: 'W', heading: 297, speed: 27, lanes: lanesWB });
  return { name: 'San Mateo Bridge', group };
}
