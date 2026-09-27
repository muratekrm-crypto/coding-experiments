// Villages and farmsteads at real size: village houses (8–12 × 7–10 m, 1–2 storeys) on lots along a main street and a
// side street, a church with its tower in the middle, and farmsteads out in the fields (farmhouse, 30–60 m barns,
// silos) — all planted on the terrain height grid.
import * as THREE from 'three';
import { FS, FAC_U, B, Batch } from './buildings.js';
import { P, tree } from './props.js';
import { reg } from '../core/materials.js';
import { LAND, landClass, landBlocked, SURF } from './landuse.js';
import { heightAt } from './terrain.js';
import { VALLEY } from './layout.js';
import { Rng, TAU, DEG } from '../core/util.js';

const silo = new Batch('silos', (() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 24).translate(0, 0.5, 0); return g; })(),
  reg(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.55 })), { cell: 2000, dist: 9000 });
const siloCap = new Batch('silo caps', new THREE.ConeGeometry(0.5, 1, 24, 1, true).translate(0, 0.5, 0), silo.mat, { cell: 2000, dist: 9000 });
export const countryside = { houses: 0, farms: 0, boxes: [] };

export function buildCountryside() {
  const rng = new Rng(5150), C = (r, g, b) => new THREE.Color(r, g, b);
  const SIDING = [C(1, 1, 1), C(1, .96, .86), C(.98, .94, .74), C(.86, .87, .88), C(.92, .86, .76), C(.8, .76, .7), C(1, .9, .8)];
  const ROOFC = [C(.44, .18, .11), C(.13, .13, .14), C(.26, .17, .12), C(.36, .15, .1), C(.32, .29, .25), C(.5, .22, .12)];
  const BARN = [C(.55, .12, .08), C(.42, .1, .07), C(.7, .7, .68), C(.35, .3, .26), C(.5, .52, .5)];
  const CARC = [0xe8eaec, 0xb9bdc1, 0x1c1f23, 0x8a1d18, 0x243e73, 0xc4b27a].map(c => new THREE.Color(c));
  const wallLin = (fac, tint) => { const w = FAC_U.uWall.value[FS[fac].i]; return C(w.x * tint.r, w.y * tint.g, w.z * tint.b); };
  /** a pitched-roof building rotated by ry: walls box + gable (or hip) roof */
  const house = (x, z, ry, w, d, o) => {
    const hs = [heightAt(x, z), heightAt(x + w / 2, z + w / 2), heightAt(x - w / 2, z - w / 2), heightAt(x + w / 2, z - w / 2), heightAt(x - w / 2, z + w / 2)];
    const y = Math.min(...hs) - 0.3, plinth = Math.max(...hs) - y, F = FS[o.fac || 'house_siding'], G = FS[o.gf || 'gf_house_side'], FR = FS[o.frontL || 'gf_house'];
    const gH = o.gH ?? 3.1, h = gH + (o.floors || 0) * F.storey, tint = o.tint || rng.pick(SIDING);
    const bay = len => len / Math.max(1, Math.round(len / (F.tileW / 4)));
    B.small.add(x, y, z, ry, w, h + plinth, d, tint, { aFac: [F.i, G.i, gH + plinth, FS.roof_dark.i], aFac2: [0, rng.int(0, 977), bay(w), bay(d)], aFac3: [o.front ?? 1, FR.i] });
    const rh = d / 2 * Math.tan((o.pitch || rng.range(30, 42)) * DEG), over = o.over ?? 0.45;
    (o.hip ? B.hip : B.gable).add(x, y + h + plinth, z, ry, w + 2 * over, rh, d + 2 * over, o.roof || rng.pick(ROOFC), { aRf: [over, 0, 0, 0], aWall: (o.wallC || wallLin(F.name, tint)).toArray() });
    countryside.boxes.push({ x, z, r: Math.max(w, d) / 2, h: y + plinth + h + rh });
    return y + plinth + h + rh;
  };
  const along = (v, u, s) => [v.x + Math.cos(v.ang) * u - Math.sin(v.ang) * s, v.z + Math.sin(v.ang) * u + Math.cos(v.ang) * s];

  /* ---- villages ---- */
  for (const v of LAND.villages) {
    const len = v.len, side = v.side, ry = -v.ang;
    // (the main street and the side street are terrain-following road ribbons planned in roads.js)
    // church and square
    { const [cx, cz] = along(v, 18, 24); const top = house(cx, cz, ry, 28, 13, { fac: 'office_stone', gf: 'office_stone', frontL: 'office_stone', gH: 0, floors: 2, tint: C(.95, .92, .86), roof: C(.2, .2, .22), pitch: 48, over: 0.3 });
      const [tx, tz] = along(v, 4, 24), ty = heightAt(tx, tz);
      B.small.add(tx, ty, tz, ry, 6.5, 22, 6.5, C(.95, .92, .86), { aFac: [FS.office_stone.i, FS.office_stone.i, 0, FS.roof_dark.i], aFac2: [0.6, 1, 3, 3], aFac3: [0, FS.office_stone.i] });
      B.mast.add(tx, ty + 22, tz, 0, 3.2, 12, 3.2, C(.35, .38, .36)); void top; }
    // houses on lots facing the streets
    const lots = [];
    for (let u = -len / 2 + 14; u < len / 2 - 10; u += rng.range(22, 30)) for (const s of [-1, 1]) if (Math.abs(u - 18) > 26 || s < 0) lots.push([u, s * rng.range(14, 19), s > 0 ? Math.PI : 0]);
    for (let w = -side + 14; w < side - 10; w += rng.range(24, 32)) if (Math.abs(w) > 20) for (const s of [-1, 1]) lots.push([s * rng.range(13, 18), w, s > 0 ? -Math.PI / 2 : Math.PI / 2, true]);
    for (const [u, s, face, cross] of lots) {
      if (rng.chance(0.12)) continue;
      const [x, z] = along(v, u, s); if (landBlocked(x, z, 0)) continue;
      const w = rng.range(9, 13), d = rng.range(7.5, 10);
      // houses face the street: rotate so the local +z face points at it
      house(x, z, ry + (cross ? 0 : face) + (cross ? face : 0), w, d, { floors: rng.chance(0.45) ? 1 : 0, hip: rng.chance(0.25) });
      countryside.houses++;
      if (rng.chance(0.5)) { const [px, pz] = along(v, u + rng.range(-8, 8), s * 0.62); P.car.add(px, heightAt(px, pz) + 0.05, pz, ry + rng.range(-.2, .2), 1, 1, 1, rng.pick(CARC)); }
      for (let t = 0; t < rng.int(1, 3); t++) { const [tx, tz] = along(v, u + rng.range(-12, 12), s * rng.range(1.5, 2.3)); tree(tx, heightAt(tx, tz), tz, rng.range(.8, 1.3), rng); }
    }
  }

  /* ---- farmsteads out in the fields ---- */
  for (let k = 0; k < 900 && countryside.farms < 170; k++) {
    const a = rng.range(0, TAU), r = Math.sqrt(rng.f()) * 25500, x = VALLEY.cx + Math.cos(a) * r, z = VALLEY.cz + Math.sin(a) * r;
    const lc = landClass(x, z);
    if (lc.forest > 0.3 || lc.surf === SURF.WATER || lc.surf === SURF.URBAN || lc.surf === SURF.AIRFIELD || landBlocked(x, z, 150)) continue;
    if (LAND.villages.some(v => Math.hypot(v.x - x, v.z - z) < v.r + 400)) continue;
    const ry = lc.angle + (rng.chance(0.5) ? 0 : Math.PI / 2), c = Math.cos(-ry), s = Math.sin(-ry);
    const at = (u, w) => [x + c * u - s * w, z + s * u + c * w];
    house(...at(-18, -12), ry, 12, 9, { floors: 1 });
    const barnC = rng.pick(BARN), bl = rng.range(30, 60), bw = rng.range(14, 24);
    const [bx, bz] = at(12, 6);
    house(bx, bz, ry, bl, bw, { fac: 'ind_metal', gf: 'ind_metal', frontL: 'gf_dock', gH: rng.range(5, 7), floors: 0, tint: barnC, wallC: barnC.clone().multiplyScalar(0.55), roof: rng.pick([C(.3, .3, .32), C(.45, .2, .12), C(.55, .55, .57)]), pitch: rng.range(18, 26), over: 0.6 });
    if (rng.chance(0.55)) { const [sx, sz] = at(-2, 22), sy = heightAt(sx, sz), sh = rng.range(12, 20), sd = rng.range(5, 7);
      silo.add(sx, sy, sz, 0, sd, sh, sd, C(.85, .86, .86)); siloCap.add(sx, sy + sh, sz, 0, sd, 2.2, sd, C(.6, .62, .62));
      if (rng.chance(0.5)) { silo.add(sx + sd + 1, sy, sz, 0, sd, sh, sd, C(.85, .86, .86)); siloCap.add(sx + sd + 1, sy + sh, sz, 0, sd, 2.2, sd, C(.6, .62, .62)); } }
    for (let t = 0; t < rng.int(3, 8); t++) { const [tx, tz] = at(rng.range(-40, 40), rng.chance(0.5) ? -32 : 32); tree(tx, heightAt(tx, tz), tz, rng.range(.9, 1.4), rng); }
    countryside.farms++;
  }
  return countryside;
}
countryside.hit = (x, y, z) => { for (const b of countryside.boxes) if (y < b.h && Math.hypot(x - b.x, z - b.z) < b.r + 1) return true; return false; };
