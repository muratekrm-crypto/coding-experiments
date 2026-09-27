// The city, built from real building types at real sizes so aircraft and structures keep true proportions:
//   747: 70.7 m long, 64.4 m span, 19.4 m tail            A320: 37.6 × 35.8 × 11.8 m
//   detached house 10–15 × 8–12 m, 1–2 storeys, 6–10 m to the ridge, on 18–24 × 58 m lots
//   terraced house 5.6–7.2 m wide × 10–13 m deep, 2–4 storeys          courtyard block 13–17 m deep, 5–10 storeys
//   office tower 26–56 m wide, 22–78 storeys at 4 m (95–320 m)          supertalls 380–520 m (+ spires)
//   warehouse 60–110 × 40–100 m, 11–13 m                                  block grid 150 m: 22 m street, 6 m sidewalks
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { reg, GU } from '../core/materials.js';
import { makeLightPoints } from '../render/lights.js';
import { canvasTex } from '../render/textures.js';
import { CITY, cityEdge, cityLimit } from './layout.js';
import { FS, FAC_U, B } from './buildings.js';
import { P, tree } from './props.js';
import { ROADS } from './roads.js';
import { Rng, TAU, DEG, fbm } from '../core/util.js';

export const city = { boxes: new Map(), key: (bx, bz) => (bx + 4096) * 8192 + (bz + 4096), n: { blocks: 0, buildings: 0, houses: 0, terraces: 0, towers: 0 }, streets: [], lights: null };
const Y = { plate: 0.12, block: 0.2, lot: 0.24, drive: 0.28 };

export function buildCity() {
  const { cx, cz, pitch } = CITY, HALF = 58, rng = new Rng(777);
  const C = (r, g, b) => new THREE.Color(r, g, b), WHITE = C(1, 1, 1);
  const jit = (c, k = 0.06) => C(c.r * (1 + rng.range(-k, k)), c.g * (1 + rng.range(-k, k)), c.b * (1 + rng.range(-k, k)));
  const STONE = [C(1, .98, .94), C(.95, .93, .9), C(1, .96, .88), C(.9, .9, .92), C(.98, .94, .86)];
  const PASTEL = [C(1, .95, .84), C(1, .86, .66), C(1, .8, .72), C(.92, .92, .92), C(.82, .88, .96), C(.86, .93, .82), C(1, 1, 1), C(.96, .9, .78)];
  const SIDING = [C(1, 1, 1), C(1, .96, .86), C(.98, .94, .74), C(.86, .87, .88), C(.72, .8, .88), C(.78, .86, .76), C(.92, .86, .76), C(.8, .76, .7), C(.62, .66, .7)];
  const ROOFC = [C(.44, .18, .11), C(.13, .13, .14), C(.26, .17, .12), C(.17, .19, .22), C(.36, .15, .1), C(.1, .1, .11), C(.32, .29, .25)];
  const CARC = [0xe8eaec, 0xb9bdc1, 0x1c1f23, 0x8a1d18, 0x243e73, 0xc4b27a, 0xf2f2f4, 0x4c555c, 0x2f4d3a].map(c => new THREE.Color(c));
  const LAWN = () => rng.chance(0.12) ? C(.95, .9, .62) : C(rng.range(.8, 1), rng.range(.88, 1.05), rng.range(.75, .92));
  const RES = ['res_brick', 'res_render', 'res_modern', 'res_yellow'];
  const resTint = f => f === 'res_render' ? rng.pick(PASTEL) : jit(WHITE, .07);
  const bayOf = (len, F) => { const b = F.tileW / 4, n = Math.max(1, Math.round(len / b)); return len / n; };
  const collide = (bx, bz, x, z, w, d, top, r = 0) => { const k = city.key(bx, bz); let l = city.boxes.get(k); if (!l) { l = []; city.boxes.set(k, l); } l.push({ x, z, w, d, h: top, r }); };

  /* highway corridors: nothing is built on them */
  const HW = new Map(), hk = (i, j) => i * 65536 + j;
  for (const rd of ROADS) for (const [x, z] of rd.pts) { const k = hk(Math.floor(x / 100), Math.floor(z / 100)); if (!HW.has(k)) HW.set(k, []); HW.get(k).push(x, z, rd.width); }
  const nearHW = (x, z, r) => { const ix = Math.floor(x / 100), iz = Math.floor(z / 100), n = Math.ceil((r + 40) / 100);
    for (let i = ix - n; i <= ix + n; i++) for (let j = iz - n; j <= iz + n; j++) { const L = HW.get(hk(i, j)); if (!L) continue;
      for (let k = 0; k < L.length; k += 3) if (Math.hypot(L[k] - x, L[k + 1] - z) < r + L[k + 2] / 2 + 8) return true; } return false; };

  /* a flat-topped building: height = ground floor + whole storeys + parapet, so windows never get cut off */
  const box = (bx, bz, x, z, w, d, o) => {
    const F = FS[o.fac], G = FS[o.gf || o.fac], RF = FS[o.roof || 'roof_gravel'], FR = FS[o.frontL || o.gf || o.fac];
    const gH = o.gH || 0, par = o.par === undefined ? 1.1 : o.par, y0 = o.y0 || 0, h = gH + (o.floors || 0) * F.storey + par;
    (o.small ? B.small : B.big).add(x, y0, z, 0, w, h, d, o.tint || WHITE, { aFac: [F.i, G.i, gH, RF.i], aFac2: [par, rng.int(0, 977), o.bayX || bayOf(w, F), o.bayZ || bayOf(d, F)], aFac3: [o.front || 0, FR.i] });
    collide(bx, bz, x, z, w, d, y0 + h); city.n.buildings++; return y0 + h;
  };
  /** octagonal (8) or round (20-sided) glass tower tier */
  const prism = (bx, bz, x, z, dia, o, sides) => {
    const F = FS[o.fac], G = FS[o.gf || o.fac], RF = FS[o.roof || 'roof_dark'];
    const gH = o.gH || 0, par = o.par === undefined ? 1.2 : o.par, y0 = o.y0 || 0, h = gH + o.floors * F.storey + par;
    const face = dia * Math.sin(Math.PI / sides), bay = face / Math.max(1, Math.round(face / (F.tileW / 4)));
    (sides === 8 ? B.oct : B.round).add(x, y0, z, 0, dia, h, dia, o.tint || WHITE, { aFac: [F.i, G.i, gH, RF.i], aFac2: [par, rng.int(0, 977), bay, bay], aFac3: [0, G.i] });
    collide(bx, bz, x, z, dia, dia, y0 + h, dia / 2); city.n.buildings++; return y0 + h;
  };
  const plant = (x, z, w, d, top, n) => { for (let i = 0; i < n; i++) { const s = rng.range(1.6, 4.2); B.plant.add(x + rng.range(-.5, .5) * Math.max(0, w - s - 2), top, z + rng.range(-.5, .5) * Math.max(0, d - s - 2), 0, s, rng.range(1.1, 2.6), s * rng.range(.6, 1.4), jit(C(.66, .68, .7), .1)); } };
  const car = (x, z, ry, c) => P.car.add(x, Y.plate, z, ry, 1, 1, 1, c || rng.pick(CARC));
  const lawn = (x, z, w, d, y = Y.block, c) => B.lawn.add(x, y, z, 0, w, 1, d, c || LAWN());
  const paved = (x, z, w, d, y = Y.block, c) => B.pave.add(x, y, z, 0, w, 1, d, c || jit(WHITE, .06));
  const asphalt = (x, z, w, d, y = Y.block) => B.asphalt.add(x, y, z, 0, w, 1, d, jit(C(.85, .85, .85), .05));
  const wallLin = (fac, tint) => { const w = FAC_U.uWall.value[FS[fac].i]; return C(w.x * tint.r, w.y * tint.g, w.z * tint.b); };
  const pitched = (x, top, z, len, dep, ry, deg, roofC, wallC, over = 0.45, hip = false) => {
    const rh = dep / 2 * Math.tan(deg * DEG); (hip ? B.hip : B.gable).add(x, top, z, ry, len + 2 * over, rh, dep + 2 * over, roofC, { aRf: [over, 0, 0, 0], aWall: [wallC.r, wallC.g, wallC.b] }); return top + rh; };
  const spire = (x, y, z, h, w = 2.2) => B.mast.add(x, y, z, 0, w, h, w, WHITE);

  /* ---- downtown ---- */
  const tower = (bx, bz, px, pz, pw, pd, podium) => {
    const shape = rng.weighted([['box', 7], ['oct', 1.3], ['round', 1]]);
    const fac = shape === 'box' ? rng.pick(['cw_blue', 'cw_dark', 'cw_green', 'cw_blue', 'office_ribbon', 'office_grid', 'cw_green', 'cw_bronze']) : rng.pick(['cw_blue', 'cw_green', 'cw_dark', 'cw_bronze']);
    const tint = fac.startsWith('cw') ? jit(WHITE, .05) : rng.pick(STONE);
    if (podium) { const pf = rng.pick(['office_stone', 'office_grid', 'office_ribbon', 'office_stone']);
      const top = box(bx, bz, px, pz, pw - 2, pd - 2, { fac: pf, gf: 'gf_shop', gH: 5.5, floors: 2 + rng.int(0, 2), par: 1.2, tint: rng.pick(STONE) }); plant(px, pz, pw - 2, pd - 2, top, 3); }
    else paved(px, pz, pw, pd, Y.block + .02, C(1.1, 1.08, 1.04));
    let tw = Math.min(Math.max(Math.min(pw, pd) - rng.range(8, 22), 26), 56); const td = Math.min(Math.max(tw * rng.range(.78, 1.12), 24), pd - 6); tw = Math.min(tw, pw - 6);
    const n = 22 + Math.round(56 * Math.pow(rng.f(), 1.7));
    const tiers = n > 44 && rng.chance(0.65) ? [[.58, 1], [.26, .86], [.16, .7]] : n > 30 && rng.chance(0.4) ? [[.72, 1], [.28, .82]] : [[1, 1]];
    let y = 0, left = n;
    tiers.forEach(([share, f], t) => { const cnt = t === tiers.length - 1 ? left : Math.round(n * share); left -= cnt;
      const o = { y0: y, fac, gf: t === 0 ? 'gf_lobby' : fac, gH: t === 0 ? 6 : 0, floors: cnt, par: 1.2, roof: 'roof_dark', tint };
      y = (shape === 'box' ? box(bx, bz, px, pz, tw * f, td * f, o) : prism(bx, bz, px, pz, Math.min(tw, td) * f, o, shape === 'oct' ? 8 : 20)) - 1.2; });
    const f = tiers[tiers.length - 1][1], pen = Math.min(tw, td) * f * rng.range(.45, .62);
    const top = shape === 'box' ? box(bx, bz, px, pz, tw * f * rng.range(.5, .7), td * f * rng.range(.5, .7), { y0: y, fac: 'office_grid', floors: 2, par: .8, tint: rng.pick(STONE) })
      : prism(bx, bz, px, pz, pen, { y0: y, fac: 'office_grid', floors: 2, par: .8, roof: 'roof_gravel', tint: rng.pick(STONE) }, shape === 'oct' ? 8 : 20);
    if (y > 200 && rng.chance(0.35)) spire(px, top, pz, y * rng.range(.08, .16)); else if (rng.chance(0.3)) B.mast.add(px + rng.range(-4, 4), top, pz + rng.range(-4, 4), 0, .9, rng.range(12, 30), .9, WHITE);
    city.n.towers++;
  };
  const landmark = (bx, bz, X, Z, H, shape) => {
    box(bx, bz, X, Z, 112, 112, { fac: 'office_stone', gf: 'gf_shop', gH: 6, floors: 3, par: 1.2, tint: rng.pick(STONE) });
    const fac = rng.pick(['cw_blue', 'cw_green', 'cw_dark']), tint = jit(WHITE, .04), n = Math.round((H - 6) / 4); let y = 0, left = n; const base = rng.range(60, 66);
    [[.56, 1], [.28, .8], [.16, .62]].forEach(([share, f], t) => { const cnt = t === 2 ? left : Math.round(n * share); left -= cnt;
      const o = { y0: y, fac, gf: t === 0 ? 'gf_lobby' : fac, gH: t === 0 ? 6 : 0, floors: cnt, par: 1.4, roof: 'roof_dark', tint };
      y = (shape === 'box' ? box(bx, bz, X, Z, base * f, base * f, o) : prism(bx, bz, X, Z, base * f, o, shape === 'oct' ? 8 : 20)) - 1.4; });
    spire(X, y + 1.4, Z, H * .16, 3); city.n.towers++;
  };
  const midrise = (bx, bz, x, z, w, d, fac, floors, tint) => { const top = box(bx, bz, x, z, w, d, { fac, gf: 'gf_shop', gH: 5, floors, par: 1.2, tint, roof: rng.pick(['roof_gravel', 'roof_dark']) }); plant(x, z, w, d, top, 1 + rng.int(0, 2)); };
  const cbdBlock = (bx, bz, X, Z) => {
    const s = rng.f(), parcels = s < .35 ? [[X, Z, 116, 116]] : s < .75 ? (rng.chance(.5) ? [[X - 29, Z, 58, 116], [X + 29, Z, 58, 116]] : [[X, Z - 29, 116, 58], [X, Z + 29, 116, 58]])
      : [[X - 29, Z - 29, 58, 58], [X + 29, Z - 29, 58, 58], [X - 29, Z + 29, 58, 58], [X + 29, Z + 29, 58, 58]];
    for (const [px, pz, pw, pd] of parcels) { const r = rng.f();
      if (pw >= 50 && pd >= 50 && r < .62) tower(bx, bz, px, pz, pw, pd, rng.chance(.7));
      else if (r < .92) midrise(bx, bz, px, pz, pw - 2, pd - 2, rng.pick(['office_stone', 'office_ribbon', 'office_grid', 'res_brick', 'res_yellow']), 6 + rng.int(0, 12), rng.pick(STONE));
      else { paved(px, pz, pw, pd, Y.block + .02, C(1.12, 1.1, 1.05)); for (let t = 0; t < 4; t++) tree(px + rng.range(-pw / 2 + 5, pw / 2 - 5), Y.block, pz + rng.range(-pd / 2 + 5, pd / 2 - 5), rng.range(.8, 1.05), rng); }
    }
  };
  /* ---- inner city: courtyard blocks of flats with shops on the street ---- */
  const perimeter = (bx, bz, X, Z, d, cross) => {
    const dp = rng.range(13, 17), lo = d < 2200 ? 6 : 5, hi = d < 2200 ? 10 : 8, styles = [rng.pick(RES), rng.pick(RES)], shops = rng.chance(.6);
    const rows = [[X, Z - HALF + dp / 2, HALF * 2, 'x', 2], [X, Z + HALF - dp / 2, HALF * 2, 'x', 1], [X - HALF + dp / 2, Z, HALF * 2 - 2 * dp, 'z', 4], [X + HALF - dp / 2, Z, HALF * 2 - 2 * dp, 'z', 3]];
    for (const [rx, rz, len, ax, front] of rows) { let s = -len / 2;
      while (s < len / 2 - 4) { let seg = Math.min(rng.range(16, 34), len / 2 - s); if (len / 2 - s - seg < 10) seg = len / 2 - s; const c = s + seg / 2; s += seg;
        if (rng.chance(.05)) continue;
        const x = ax === 'x' ? rx + c : rx, z = ax === 'x' ? rz : rz + c, w = ax === 'x' ? seg - .2 : dp, dd = ax === 'x' ? dp : seg - .2;
        if (cross && nearHW(x, z, Math.hypot(w, dd) / 2)) continue;
        const fac = styles[rng.chance(.5) ? 0 : 1], floors = lo + rng.int(0, hi - lo);
        const top = box(bx, bz, x, z, w, dd, { fac, gf: 'gf_res', gH: 3.6, frontL: shops ? 'gf_shop' : 'gf_res', front, floors, par: 1, tint: resTint(fac), roof: rng.pick(['roof_gravel', 'roof_dark', 'roof_gravel']) });
        if (rng.chance(.3)) plant(x, z, w, dd, top, 1 + rng.int(0, 1)); } }
    const inner = HALF * 2 - 2 * dp - 2;
    if (rng.chance(.65)) { lawn(X, Z, inner, inner); for (let t = 0; t < 3 + rng.int(0, 4); t++) tree(X + rng.range(-inner / 2 + 4, inner / 2 - 4), Y.block, Z + rng.range(-inner / 2 + 4, inner / 2 - 4), rng.range(.8, 1.1), rng); }
    else { asphalt(X, Z, inner, inner); for (let k = 0; k < 12; k++) car(X + rng.range(-inner / 2 + 4, inner / 2 - 4), Z + rng.range(-inner / 2 + 4, inner / 2 - 4), rng.chance(.5) ? 0 : Math.PI / 2); }
  };
  const pointTower = (bx, bz, X, Z) => {
    lawn(X, Z, 116, 116); const w = rng.range(24, 32), d = w * rng.range(.8, 1.1), fac = rng.pick(['res_modern', 'res_render', 'res_brick', 'res_modern']);
    box(bx, bz, X + rng.range(-12, 12), Z + rng.range(-12, 12), w, d, { fac, gf: 'gf_res', gH: 4.2, floors: 16 + rng.int(0, 20), par: 1.2, tint: resTint(fac) });
    for (let t = 0; t < 10; t++) { const a = rng.range(0, TAU), r = rng.range(26, 52); tree(X + Math.cos(a) * r, Y.block, Z + Math.sin(a) * r, rng.range(.8, 1.15), rng); } city.n.towers++;
  };
  /* ---- urban ring: terraced houses along the street, gardens behind ---- */
  const terraceBlock = (bx, bz, X, Z, cross) => {
    const sb = rng.range(2.5, 5), dep = rng.range(10, 13), unit = rng.range(5.6, 7.2), storeys = rng.pick([2, 3, 3, 4]), roofed = rng.chance(.55), brickF = rng.chance(.55);
    const fac = brickF ? 'row_brick' : 'row_paint', gf = brickF ? 'gf_row_brick' : 'gf_row_paint', off = HALF - sb - dep / 2;
    const tint = brickF ? jit(WHITE, .08) : rng.pick(PASTEL), roofC = rng.pick(ROOFC), wallC = wallLin(fac, tint);
    lawn(X, Z, 116, 116);
    const rows = [[X, Z - off, HALF * 2 - 2 * sb, 'x', 2], [X, Z + off, HALF * 2 - 2 * sb, 'x', 1], [X - off, Z, HALF * 2 - 2 * (sb + dep) - 8, 'z', 4], [X + off, Z, HALF * 2 - 2 * (sb + dep) - 8, 'z', 3]];
    for (const [rx, rz, len, ax, front] of rows) { let s = -len / 2;
      while (s < len / 2 - 2 * unit) { const walk = rng.chance(.12);
        let units = walk ? 1 : 4 + rng.int(0, 5), L = walk ? rng.range(16, 22) : units * unit;
        if (s + L > len / 2) { units = Math.floor((len / 2 - s) / unit); L = units * unit; if (units < 2) break; }
        const c = s + L / 2; s += L + (rng.chance(.4) ? rng.range(3, 6) : 0);
        const x = ax === 'x' ? rx + c : rx, z = ax === 'x' ? rz : rz + c, w = ax === 'x' ? L : dep, dd = ax === 'x' ? dep : L;
        if (cross && nearHW(x, z, L / 2 + dep)) continue;
        if (walk) { const f = rng.pick(RES); box(bx, bz, x, z, w, dd, { fac: f, gf: 'gf_res', frontL: 'gf_shop', front, gH: 4.2, floors: 3 + rng.int(0, 1), par: 1, tint: resTint(f) }); continue; }
        const bay = unit / 2, top = box(bx, bz, x, z, w, dd, { fac, gf, gH: 3, floors: storeys - 1, par: roofed ? 0 : .9, tint, roof: 'roof_dark', small: true, bayX: bay, bayZ: bay });
        if (roofed) pitched(x, top, z, L, dep, ax === 'x' ? 0 : Math.PI / 2, rng.range(32, 40), roofC, wallC, .3);
        city.n.terraces++; } }
    const g = HALF * 2 - 2 * (sb + dep) - 4; for (let t = 0; t < 4 + rng.int(0, 5); t++) tree(X + rng.range(-g / 2 + 3, g / 2 - 3), Y.block, Z + rng.range(-g / 2 + 3, g / 2 - 3), rng.range(.7, 1.1), rng);
  };
  /* ---- suburbs: detached houses on 18–24 m lots facing the street ---- */
  const suburbBlock = (bx, bz, X, Z, sparse, cross) => {
    const alongX = ((bx * 7 + bz * 3) & 1) === 0, F = rng.range(18, 24) * (sparse ? 1.35 : 1), n = Math.max(3, Math.floor(116 / F)), lotW = 116 / n;
    const Pt = (u, v) => alongX ? [X + u, Z + v] : [X + v, Z + u];
    lawn(X, Z, 116, 116, Y.block, LAWN());
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      if (sparse && rng.chance(.3)) continue;
      const u = -HALF + lotW * (i + .5), [lx, lz] = Pt(u, side * HALF / 2);
      if (cross && nearHW(lx, lz, lotW)) continue;
      if (rng.chance(.5)) lawn(lx, lz, alongX ? lotW - .4 : HALF - .4, alongX ? HALF - .4 : lotW - .4, Y.lot, LAWN());
      const hw = Math.min(lotW - 4.5, rng.range(10, 15)), hd = rng.range(8, 12), sb = rng.range(6, 9), storeys = rng.chance(.55) ? 2 : 1;
      const [hx, hz] = Pt(u + rng.range(-1, 1), side * (HALF - sb - hd / 2));
      const w = alongX ? hw : hd, d = alongX ? hd : hw, front = alongX ? (side > 0 ? 1 : 2) : (side > 0 ? 3 : 4);
      const tint = rng.pick(SIDING), bayF = hw / 4, bayS = hd / Math.max(2, Math.round(hd / 3));
      const top = box(bx, bz, hx, hz, w, d, { fac: 'house_siding', gf: 'gf_house_side', frontL: 'gf_house', front, gH: 3.1, floors: storeys - 1, par: 0, tint, small: true, bayX: alongX ? bayF : bayS, bayZ: alongX ? bayS : bayF });
      pitched(hx, top, hz, hw, hd, alongX ? 0 : Math.PI / 2, rng.range(28, 40), rng.pick(ROOFC), wallLin('house_siding', tint), .45, rng.chance(.3));
      city.n.houses++;
      const gs = rng.chance(.5) ? -1 : 1, gu = u + gs * (hw / 2 + 3.2);
      if (rng.chance(.45) && Math.abs(gu) + 3.1 < HALF) { const [gx, gz] = Pt(gu, side * (HALF - sb - 3.4)), gw = alongX ? 6.2 : 6.6, gd = alongX ? 6.6 : 6.2;
        const gt = box(bx, bz, gx, gz, gw, gd, { fac: 'house_siding', gf: 'gf_house_side', frontL: 'gf_garage', front, gH: 3, floors: 0, par: 0, tint, small: true, bayX: alongX ? 1.55 : 1.65, bayZ: alongX ? 1.65 : 1.55 });
        pitched(gx, gt, gz, 6.6, 6.2, alongX ? Math.PI / 2 : 0, rng.range(22, 30), rng.pick(ROOFC), wallLin('house_siding', tint), .3); }
      const du = Math.abs(gu) + 3.1 < HALF ? gu : u - gs * (hw / 2 + 2), [dx, dz] = Pt(du, side * (HALF - (sb + 6) / 2));
      paved(dx, dz, alongX ? 3.4 : sb + 6, alongX ? sb + 6 : 3.4, Y.drive, C(.95, .95, .94));
      if (rng.chance(.5)) { const [vx, vz] = Pt(du, side * (HALF - 2.8)); P.car.add(vx, Y.drive, vz, alongX ? Math.PI / 2 : 0, 1, 1, 1, rng.pick(CARC)); }
      for (let t = 0; t < rng.int(0, 2); t++) { const [tx, tz] = Pt(u + rng.range(-lotW / 2 + 2, lotW / 2 - 2), side * rng.range(3, HALF - sb - hd - 2)); tree(tx, Y.lot, tz, rng.range(.7, 1.2), rng, rng.chance(.25)); }
    }
  };
  /* ---- industry ---- */
  const industrialBlock = (bx, bz, X, Z, cross) => {
    asphalt(X, Z, 116, 116);
    const list = rng.chance(.5) ? [[X - 29, Z, 52, rng.range(70, 104)], [X + 29, Z, 52, rng.range(60, 100)]] : [[X + rng.range(-6, 6), Z + rng.range(-6, 6), rng.range(64, 104), rng.range(50, 100)]];
    for (const [x, z, w, d] of list) { if (cross && nearHW(x, z, Math.hypot(w, d) / 2)) continue;
      box(bx, bz, x, z, w, d, { fac: 'ind_metal', gf: 'gf_dock', gH: rng.range(4.6, 5.6), floors: 1, par: .7, roof: 'roof_light', tint: rng.pick([C(1, 1, 1), C(.86, .92, 1), C(1, .97, .9), C(.8, .84, .86)]) });
      if (d / 2 + 11 < HALF) for (let t = 0; t < rng.int(0, 3); t++) P.truck.add(x + rng.range(-w / 2 + 10, w / 2 - 10), Y.block, z + (d / 2 + 9) * (rng.chance(.5) ? -1 : 1), 0, 1, 1, 1, rng.pick([C(1, 1, 1), C(.9, .2, .15), C(.2, .35, .7)])); }
    for (let k = 0; k < 10; k++) car(X + rng.range(-50, 50), Z + rng.range(-50, 50), rng.chance(.5) ? 0 : Math.PI / 2);
  };
  const park = (X, Z, big) => { lawn(X, Z, 116, 116, Y.block, C(.95, 1.05, .9)); for (let t = 0; t < (big ? 26 : 14); t++) tree(X + rng.range(-54, 54), Y.block, Z + rng.range(-54, 54), rng.range(.8, 1.4), rng, rng.chance(.2));
    paved(X, Z, 116, 4, Y.lot, C(1.05, 1.02, .95)); paved(X, Z, 4, 116, Y.lot, C(1.05, 1.02, .95)); };
  /* street level: parked cars in the kerb lane, street trees in the sidewalk */
  const streetside = (X, Z, carP, treeGap, cross) => {
    for (const [ax, sgn] of [['x', -1], ['x', 1], ['z', -1], ['z', 1]]) {
      for (let s = -52; s <= 52; s += 5.9) { if (!rng.chance(carP)) continue; const off = sgn * 65.2, x = ax === 'x' ? X + s : X + off, z = ax === 'x' ? Z + off : Z + s;
        if (cross && nearHW(x, z, 3)) continue; car(x, z, ax === 'x' ? Math.PI / 2 : 0); }
      if (treeGap) for (let s = -54 + rng.range(0, treeGap); s <= 54; s += treeGap * rng.range(.85, 1.15)) { const off = sgn * 61, x = ax === 'x' ? X + s : X + off, z = ax === 'x' ? Z + off : Z + s;
        if (cross && nearHW(x, z, 3)) continue; tree(x, Y.plate, z, rng.range(.75, 1.0), rng); }
    }
  };

  const ZONE = { CBD: 0, INNER: 1, URBAN: 2, SUBURB: 3, IND: 4 };
  const landmarks = { '0,0': [520, 'box'], '1,0': [455, 'round'], '-1,1': [420, 'oct'], '2,-1': [380, 'box'], '-2,-1': [405, 'round'] };
  const N = Math.ceil((CITY.r + 1800) / pitch), cells = [];
  for (let bx = -N; bx <= N; bx++) for (let bz = -N; bz <= N; bz++) {
    const X = cx + bx * pitch, Z = cz + bz * pitch, d = Math.hypot(bx, bz) * pitch, a = Math.atan2(bz, bx);
    if (d > cityLimit(a) - 70) continue;
    const edge = cityEdge(a), cross = nearHW(X, Z, HALF * 1.42), n = fbm(bx * .06 + 3, bz * .06 + 11, 3) - .5;
    const zone = d > edge - 60 ? ZONE.SUBURB : d < 1250 + 500 * n ? ZONE.CBD : (d > 2400 && fbm(bx * .05 + 31, bz * .05 + 17, 3) > .64) ? ZONE.IND
      : d < 2900 + 900 * n ? ZONE.INNER : d < Math.min(4900 + 1200 * n, edge - 900) ? ZONE.URBAN : ZONE.SUBURB;
    city.n.blocks++; cells.push(bx, bz);
    const lm = landmarks[bx + ',' + bz]; if (lm) { landmark(bx, bz, X, Z, lm[0], lm[1]); streetside(X, Z, .3, 24, cross); continue; }
    const bigPark = fbm(bx * .11 + 71, bz * .11 + 5, 2) > .72 && zone !== ZONE.CBD && d < edge - 500;
    if (bigPark || rng.chance(zone === ZONE.CBD ? .04 : .05)) { park(X, Z, bigPark); streetside(X, Z, zone === ZONE.SUBURB ? 0 : .2, 18, cross); continue; }
    if (zone === ZONE.CBD) { cbdBlock(bx, bz, X, Z); streetside(X, Z, .45, 22, cross); }
    else if (zone === ZONE.INNER) { if (rng.chance(.12)) pointTower(bx, bz, X, Z); else if (rng.chance(.06)) { asphalt(X, Z, 116, 116); for (let k = 0; k < 70; k++) car(X - 50 + (k % 10) * 11, Z - 44 + Math.floor(k / 10) * 13, 0); } else perimeter(bx, bz, X, Z, d, cross); streetside(X, Z, .4, 15, cross); }
    else if (zone === ZONE.URBAN) { terraceBlock(bx, bz, X, Z, cross); streetside(X, Z, .35, 14, cross); }
    else if (zone === ZONE.IND) { industrialBlock(bx, bz, X, Z, cross); streetside(X, Z, .1, 0, cross); }
    else { suburbBlock(bx, bz, X, Z, d > edge + 400, cross); streetside(X, Z, .06, 20, cross); }
  }

  /* street plate: one 150 m quad per built block, texture coordinates in world metres (street centre lines on the quad edges) */
  const plateTex = canvasTex(1024, 1024, (g, w, h) => {
    const u = w / 150, st = 22 * u, half = st / 2;
    g.fillStyle = '#4a4d51'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v},0.12)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#8f9196'; g.fillRect(half, half, w - st, h - st);                                     // sidewalks
    g.fillStyle = '#6f7275'; g.fillRect(half + 6 * u, half + 6 * u, w - st - 12 * u, h - st - 12 * u);   // lots (mostly covered)
    g.strokeStyle = 'rgba(230,230,220,.8)'; g.setLineDash([3 * u, 6 * u]); g.lineWidth = 2;
    g.beginPath(); for (const p of [0, w]) { g.moveTo(0, p); g.lineTo(w, p); g.moveTo(p, 0); g.lineTo(p, h); } g.stroke();
    g.setLineDash([]); g.fillStyle = 'rgba(235,235,228,.85)';
    for (const [x0, y0] of [[0, 0], [w, 0], [0, h], [w, h]]) for (let k = -3; k <= 3; k++) { g.fillRect(x0 - half * .9, y0 + k * 3 * u - u * .7, half * 1.8, u * 1.4); g.fillRect(x0 + k * 3 * u - u * .7, y0 - half * .9, u * 1.4, half * 1.8); }
  });
  const PP = [], PU = [], PI = [], vid = new Map(), lp = [];
  const V = (i, j) => { const k = (i + 4096) * 8192 + (j + 4096); let v = vid.get(k); if (v === undefined) { v = PP.length / 3; vid.set(k, v); const x = (i - .5) * pitch, z = (j - .5) * pitch; PP.push(x, 0, z); PU.push((x - 75) / pitch, (z - 75) / pitch); lp.push(cx + x, 9, cz + z); } return v; };
  for (let k = 0; k < cells.length; k += 2) { const bx = cells[k], bz = cells[k + 1]; const a = V(bx, bz), b = V(bx + 1, bz), c = V(bx + 1, bz + 1), d = V(bx, bz + 1); PI.push(a, d, c, a, c, b); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3));
  pg.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(PP.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(PU, 2)); pg.setIndex(PI); pg.computeBoundingSphere();
  // at night the street lamps (every 30 m, both kerbs) light the road and sidewalks around them
  const plateMat = reg(new THREE.MeshStandardMaterial({ map: plateTex, roughness: .9, metalness: 0 }), sh => {
    sh.uniforms.uNight = GU.night;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec2 pm = vMapUv * ${pitch.toFixed(1)}; float pool = 0.;
  for (int a = 0; a < 2; a++) { vec2 q = a == 0 ? pm : pm.yx; float across = q.y - floor(q.y / ${pitch.toFixed(1)} + .5) * ${pitch.toFixed(1)};
    float along = q.x - (floor((q.x - 15.) / 30. + .5) * 30. + 15.); float dk = abs(across) - 11.;
    pool += exp(-(along * along + dk * dk) / 55.); }
  pool *= mix(1., .45, smoothstep(4500., 6500., length(pm + 75.)));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .78, .5) * min(pool, 1.2) * uNight * .3; }`);
  }, 'plate');
  const plate = new THREE.Mesh(pg, plateMat);
  plate.position.set(cx, Y.plate, cz); plate.receiveShadow = true; plate.name = 'city-plate'; scene.add(plate);
  /* street lamps: every 30 m along both kerbs of every street, sodium and LED mixed by district */
  { const pos = [], col = [], size = [], seen = new Set();
    for (let k = 0; k < cells.length; k += 2) { const bx = cells[k], bz = cells[k + 1], X = cx + bx * pitch, Z = cz + bz * pitch;
      const warm = fbm(bx * .07 + 40, bz * .07 - 3, 2) > .38, c = warm ? [1.6, .78, .24] : [1.1, 1.1, 1.05];
      for (const [side, key] of [[-1, 'n'], [1, 's'], [-1, 'w'], [1, 'e']]) {
        const id = key === 'n' || key === 's' ? 'h' + (bz + (side > 0 ? 1 : 0)) + ',' + bx : 'v' + (bx + (side > 0 ? 1 : 0)) + ',' + bz; if (seen.has(id)) continue; seen.add(id);
        const sub = Math.hypot(bx, bz) * pitch > 5200;
        for (let s = -60; s <= 60; s += 30) for (const kerb of [-11, 11]) { if (sub && kerb > 0) continue;
          const along = key === 'n' || key === 's', x = along ? X + s : X + side * 75 + kerb, z = along ? Z + side * 75 + kerb : Z + s;
          pos.push(x, 8.5, z); col.push(...c); size.push(0.7); } } }
    city.lights = makeLightPoints('street-lamps', { pos, col, size }, { day: 0, maxPx: 14, minPx: 1.2 }); }
  /* city streets for GPU traffic: every grid line inside the city, clipped to the built area */
  const lines = new Map();
  for (let k = 0; k < cells.length; k += 2) { const bx = cells[k], bz = cells[k + 1];
    for (const [key, a, b] of [['z' + bz, bx, bx], ['x' + bx, bz, bz]]) { const e = lines.get(key); if (!e) lines.set(key, [a, b]); else { e[0] = Math.min(e[0], a); e[1] = Math.max(e[1], b); } } }
  for (const [key, [a, b]] of lines) {
    if (b - a < 3) continue; const idx = +key.slice(1), c0 = (a - .5) * pitch, c1 = (b + .5) * pitch;
    const pts = key[0] === 'z' ? [[cx + c0, cz + (idx - .5) * pitch], [cx + c1, cz + (idx - .5) * pitch]] : [[cx + (idx - .5) * pitch, cz + c0], [cx + (idx - .5) * pitch, cz + c1]];
    city.streets.push({ pts, width: 22, kind: 'street', traffic: 4.5, y: Y.plate + .02 });
  }
  city.count = city.n.buildings;
  return city;
}
city.night = v => { FAC_U.uNight.value = v; };
city.hit = (x, y, z) => {
  const bx = Math.round((x - CITY.cx) / CITY.pitch), bz = Math.round((z - CITY.cz) / CITY.pitch);
  const list = city.boxes.get(city.key(bx, bz)); if (!list) return false;
  for (const b of list) { if (y > b.h + 0.5) continue; if (b.r) { if (Math.hypot(x - b.x, z - b.z) < b.r + 1) return true; } else if (Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1) return true; }
  return false;
};
