// Superstructure parts for the ships: turrets and guns, funnels, tripod / pole / military masts,
// bridges and conning towers, boats on skids and davits, cowl vents, searchlights, casemates,
// anti-torpedo net booms, anchors, cranes and derricks, rails and rigging.
// Every builder takes the ship build context C = { P (Parts), lod, form, pal, meta, turrets }.
// Buckets: paint, paint2 (lighter upperworks / white), dark, deck, canvas, wood, funnel, glow.
import * as THREE from "../vendor/three.module.min.js";
import { Parts, TRS, loft, loftN, ellipsePts, shearX, mergeGeos, hullForm, hullGeometry } from "./naval-geo.js";
import { clamp, lerp, smoothstep, DEG, rng } from "./util.js";

const PI = Math.PI;
const geoCache = new Map();
export function cachedGeo(key, fn) {
  if (!geoCache.has(key)) { const g = fn(); if (g && g.userData) g.userData.cached = true; geoCache.set(key, g); }
  return geoCache.get(key);
}

// ---------------------------------------------------------------- turrets
// styles: british (angular, sloped face), german, hood (pre-dreadnought hooded barbette),
// french (cylindrical, mushroom roof), shield (open mount with a shield), small (light single turret)
const HOUSE = {
  british: { b: [[4.4, -2.9], [4.4, 2.9], [3.3, 4.5], [-5.9, 4.5], [-5.9, -4.5], [3.3, -4.5]], t: [[3.0, -2.7], [3.0, 2.7], [2.2, 4.3], [-5.7, 4.3], [-5.7, -4.3], [2.2, -4.3]], h: 3.0, trun: [2.3, 1.35], sep: 1.35 },
  german: { b: [[4.2, -3.2], [4.2, 3.2], [3.0, 4.4], [-5.2, 4.4], [-5.2, -4.4], [3.0, -4.4]], t: [[2.4, -3.0], [2.4, 3.0], [1.6, 4.0], [-4.9, 4.0], [-4.9, -4.0], [1.6, -4.0]], h: 3.0, trun: [2.0, 1.3], sep: 1.45 },
  hood: { round: [5.2, 5.0, 3.6, 3.5], h: 3.0, trun: [2.2, 1.35], sep: 1.2 },
  french: { round: [3.6, 3.6, 3.8, 3.8], h: 3.0, trun: [1.6, 1.35], sep: 0 },
  small: { b: [[2.2, -1.5], [2.2, 1.5], [1.4, 2.2], [-2.6, 2.2], [-2.6, -2.2], [1.4, -2.2]], t: [[1.5, -1.4], [1.5, 1.4], [0.9, 2.0], [-2.5, 2.0], [-2.5, -2.0], [0.9, -2.0]], h: 2.2, trun: [1.2, 1.0], sep: 0 },
};
function barrelGeo(s, len, lod) {
  return cachedGeo(`barrel${s.toFixed(2)}|${len.toFixed(1)}|${lod}`, () => {
    const prof = lod >= 2 ? [[0.5 * s, -1.2], [0.42 * s, 0], [0.28 * s, len], [0.01, len]]
      : [[0.01, -1.4], [0.56 * s, -1.4], [0.56 * s, 0.2], [0.5 * s, 1.2], [0.42 * s, len * 0.38], [0.33 * s, len * 0.85], [0.3 * s, len * 0.94], [0.36 * s, len * 0.965], [0.35 * s, len], [0.17 * s, len], [0.15 * s, len - 0.4]];
    const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.005), y));
    const g = new THREE.LatheGeometry(pts, lod === 0 ? 14 : 8);
    g.rotateZ(-PI / 2);
    return g;
  });
}
// Build turret meshes description. o: {x, z, level, cal, guns, bearing (deg, 0 fwd), style, deck}
export function turret(C, o) {
  const f = C.form;
  const style = o.style || C.pal.turret || "british";
  const H = HOUSE[style];
  const s = (o.cal ?? 12) / 12 * (o.scale ?? 1);
  const x = o.x, z = o.z ?? 0;
  const dy = o.deck ?? f.deckY(x, z);
  const lvl = o.level ?? 0;
  const P = C.P, lod = C.lod;
  const rb = (style === "small" ? 2.2 : style === "french" ? 3.4 : 4.3) * s;
  // barbette (fixed)
  if (lvl > 0.2 || style === "hood") P.cyl("paint", x, dy - 0.3, z, rb, lvl + 0.35 + (style === "hood" ? 0.6 : 0), lod === 0 ? 28 : 16);
  if (lvl > 0.2 && lod === 0) P.cyl("dark", x, dy + lvl - 0.05, z, rb * 1.01, 0.12, 28);
  const yb = dy + lvl + (style === "hood" ? 0.6 : 0.05);
  // gunhouse geometry (cached per style / size / lod)
  const guns = o.guns ?? (style === "french" || style === "small" || style === "shield" ? 1 : 2);
  const key = `house${style}|${s.toFixed(2)}|${guns}|${lod}`;
  const house = cachedGeo(key, () => {
    const hp = new Parts();
    if (H.round) {
      const [rx0, rz0, rx1, rz1] = H.round.map((v) => v * s);
      const n = lod === 0 ? 22 : 12;
      if (style === "hood") {
        hp.add("paint", loftN([{ y: 0, pts: ellipsePts(rx0, rz0, n, -0.6 * s) }, { y: 1.8 * s, pts: ellipsePts(rx0 * 0.94, rz0 * 0.94, n, -0.6 * s) }, { y: 2.7 * s, pts: ellipsePts(rx1, rz1, n, -0.8 * s) }, { y: 3.0 * s, pts: ellipsePts(rx1 * 0.8, rz1 * 0.8, n, -0.8 * s) }]));
      } else {
        hp.add("paint", loftN([{ y: 0, pts: ellipsePts(rx0, rz0, n) }, { y: 2.3 * s, pts: ellipsePts(rx0, rz0, n) }, { y: 2.5 * s, pts: ellipsePts(rx1 * 1.08, rz1 * 1.08, n) }, { y: 2.9 * s, pts: ellipsePts(rx1 * 0.9, rz1 * 0.9, n) }]));
      }
    } else {
      const b = H.b.map(([a, c]) => [a * s, c * s]), t = H.t.map(([a, c]) => [a * s, c * s]);
      hp.add("paint", loft(b, t, 0, H.h * s, true, false));
      if (lod <= 1) {
        // sighting hoods and rangefinder hood on the roof
        for (const zz of [-2.6, 2.6]) hp.box("paint", 1.2 * s, H.h * s - 0.05, zz * s * (style === "small" ? 0.5 : 1), 1.3 * s, 0.55 * s, 1.0 * s);
        if (style !== "small") hp.box("paint", -4.2 * s, H.h * s - 0.05, 0, 1.2 * s, 0.7 * s, 6.4 * s);
        // gun ports
        for (let i = 0; i < guns; i++) {
          const zz = guns === 1 ? 0 : (i - (guns - 1) / 2) * 2 * H.sep * s;
          hp.box("dark", (H.b ? H.b[0][0] : 3) * s - 0.55 * s, 0.55 * s, zz, 0.9 * s, 1.5 * s, 1.35 * s, 0, 0, 0.35);
        }
      }
      if (lod === 0) {
        // roof hatch, periscope stubs, ladder rungs at the rear
        hp.box("paint", -2.2 * s, H.h * s, 1.8 * s, 1.1 * s, 0.25 * s, 0.9 * s);
        for (const zz of [-1.2, 1.2]) hp.cyl("dark", 2.0 * s, H.h * s, zz * s, 0.12 * s, 0.45 * s, 6);
        for (let k = 0; k < 4; k++) hp.box("dark", (H.b[3][0] - 0.02) * s, 0.4 * s + k * 0.55 * s, 0, 0.06, 0.05, 0.6 * s);
      }
    }
    return hp.build().geos;
  });
  const trunX = H.trun[0] * s, trunY = H.trun[1] * s;
  const len = (o.len ?? (o.cal ?? 12) * 0.0254 * 45 * 0.9) * (o.lenK ?? 1);
  const gunKey = `guns${style}|${s.toFixed(2)}|${guns}|${len.toFixed(1)}|${lod}`;
  const gunG = cachedGeo(gunKey, () => {
    const gp = new Parts();
    for (let i = 0; i < guns; i++) {
      const zz = guns === 1 ? 0 : (i - (guns - 1) / 2) * 2 * H.sep * s;
      gp.add("dark", barrelGeo(s * (o.barrelK ?? 1), len, lod), TRS(0, 0, zz));
      if (lod <= 1 && style !== "shield") {
        const bag = new THREE.CylinderGeometry(0.5 * s, 0.66 * s, 1.0 * s, 10);
        bag.rotateZ(-PI / 2);
        gp.add("canvas", bag, TRS(0.35 * s, 0, zz));
      }
    }
    return gp.build().geos;
  });
  const muzzles = [];
  for (let i = 0; i < guns; i++) muzzles.push([len + 0.3, 0, guns === 1 ? 0 : (i - (guns - 1) / 2) * 2 * H.sep * s]);
  const bearing = o.bearing ?? 0;
  const t = { x, y: yb, z, rot: -bearing * DEG, house, guns: gunG, trun: [trunX, trunY, 0], muzzles, s, style, lvl };
  C.turrets.push(t);
  return t;
}

// open gun mount with a shield (secondary / destroyer / cruiser guns)
export function shieldGun(C, o) {
  const P = C.P, s = o.s ?? 0.4;
  const x = o.x, z = o.z ?? 0, y = (o.y ?? C.form.deckY(x, z));
  const rot = -(o.bearing ?? 0) * DEG;
  const m = (lx, ly, lz) => { const c = Math.cos(rot), sn = Math.sin(rot); return [x + lx * c + lz * sn, y + ly, z - lx * sn + lz * c]; };
  P.cyl("paint", x, y, z, 0.45 * s * 2, 0.9 * s * 2, 10);
  if (C.lod <= 1) {
    const sh = new THREE.CylinderGeometry(1.6 * s * 2, 1.6 * s * 2, 1.9 * s * 2, 12, 1, true, -0.9, 1.8);
    P.add("paint", sh, TRS(...m(0.2 * s, 1.8 * s, 0), 0, rot + PI / 2, 0));
  }
  const len = o.len ?? 4.5 * s * 2;
  const a = m(0.6 * s, 1.5 * s, 0), b = m(0.6 * s + len, 1.5 * s + len * Math.sin((o.elev ?? 0) * DEG), 0);
  P.rod("dark", a, b, 0.14 * s * 2, 0.1 * s * 2, 8);
  C.meta.muzzles.push(b);
}

// ---------------------------------------------------------------- funnels
// o: {x, z, rx (fore-aft radius), rz, top (height of the top above the WL), from (base y), rake (deg),
//     cap (black top band height), pipes, bands:[[y, h, colour bucket]], color (bucket)}
export function funnel(C, o) {
  const P = C.P, lod = C.lod;
  const x = o.x, z = o.z ?? 0;
  const y0 = o.from ?? C.form.deckY(x, z);
  const top = o.top, h = top - y0;
  const rx = o.rx ?? 2.6, rz = o.rz ?? 2.0;
  const k = Math.tan((o.rake ?? 0) * DEG);
  const seg = lod === 0 ? 28 : lod === 1 ? 16 : 10;
  const bucket = o.color || "funnel";
  const g = new THREE.CylinderGeometry(1, 1.04, h, seg, 1, true);
  g.scale(rx, 1, rz); g.translate(0, h / 2, 0);
  shearX(g, -k, 0);
  P.add(bucket, g, TRS(x, y0, z));
  // cap band and lip
  const cap = o.cap ?? Math.min(2.2, h * 0.09);
  if (cap > 0) {
    const cg = new THREE.CylinderGeometry(1.012, 1.012, cap, seg, 1, true);
    cg.scale(rx, 1, rz); cg.translate(0, h - cap / 2, 0); shearX(cg, -k, 0);
    P.add("dark", cg, TRS(x, y0, z));
  }
  if (lod <= 1) {
    const lip = new THREE.CylinderGeometry(1.05, 1.05, 0.28, seg, 1, false);
    lip.scale(rx, 1, rz); lip.translate(-k * h, h, 0);
    P.add("dark", lip, TRS(x, y0, z));
  }
  // smoke hole
  const hole = new THREE.CircleGeometry(1, seg); hole.rotateX(-PI / 2); hole.scale(rx * 0.95, 1, rz * 0.95);
  P.add("dark", hole, TRS(x - k * h, top - 0.6, z));
  for (const [by, bh, bc] of o.bands || []) {
    const bg = new THREE.CylinderGeometry(1.01, 1.01, bh, seg, 1, true);
    bg.scale(rx, 1, rz); bg.translate(0, by - y0 + bh / 2, 0); shearX(bg, -k, 0);
    P.add(bc, bg, TRS(x, y0, z));
  }
  // waste steam pipes up the after side
  if (lod <= 1) for (let i = 0; i < (o.pipes ?? 1); i++) {
    const zz = z + (i - ((o.pipes ?? 1) - 1) / 2) * 0.9;
    P.rod(bucket, [x - rx - 0.35, y0 + h * 0.35, zz], [x - rx - 0.35 - k * h * 1.05, top + 0.9, zz], 0.18, 0.16, 6);
  }
  // casing at the foot
  if (o.casing !== false) P.cyl(bucket, x, y0 - 0.2, z, 1.25, Math.min(2.2, h * 0.12), seg, 1.12, rx, rz);
  C.meta.funnels.push({ x: x - k * h, y: top, z, r: Math.max(rx, rz) });
  return { top: [x - k * h, top, z] };
}

// ---------------------------------------------------------------- masts
// tripod: o {x, h (platform height above the WL), from (foot y), splay (aft), spread, top:{w,d,h}, topmast, yard}
export function tripod(C, o) {
  const P = C.P, lod = C.lod;
  const x = o.x, y0 = o.from ?? C.form.deckY(x, 0), yt = o.h;
  const sp = o.splay ?? 5.5, sd = o.spread ?? 2.6;
  const rr = o.r ?? 0.55;
  P.rod("paint", [x, y0 - 0.5, 0], [x, yt + 0.5, 0], rr, rr * 0.8, lod === 0 ? 10 : 6);
  for (const s of [-1, 1]) P.rod("paint", [x - sp * (o.fwd ? -1 : 1), y0 - 0.5, s * sd], [x - 0.25 * (o.fwd ? -1 : 1), yt - 1.2, s * 0.25], rr * 0.85, rr * 0.7, lod === 0 ? 8 : 6);
  const top = o.top || { w: 4.6, d: 4.2, h: 2.8 };
  if (top) {
    P.box("paint", x - 0.3, yt, 0, top.d + 1.4, 0.3, top.w + 1.4);
    P.box("paint", x - 0.2, yt + 0.3, 0, top.d, top.h, top.w);
    P.box("dark", x - 0.2, yt + 0.3 + top.h * 0.55, 0, top.d + 0.06, top.h * 0.26, top.w + 0.06);
    P.box("paint", x - 0.2, yt + 0.3 + top.h, 0, top.d + 0.3, 0.2, top.w + 0.3);
    if (lod <= 1) P.box("paint", x - 0.3, yt + 0.5 + top.h, 0, 1.4, 1.0, 3.2);
  }
  const tm = o.topmast ?? 12;
  const y1 = yt + (top ? top.h + 0.5 : 0);
  P.rod("paint", [x - 0.3, y1, 0], [x - 0.5, y1 + tm, 0], 0.26, 0.12, 6);
  const yard = o.yard ?? (y1 + tm * 0.45);
  P.rod("paint", [x - 0.35, yard, -5.5], [x - 0.35, yard, 5.5], 0.12, 0.12, 5);
  if (lod <= 1) {
    // searchlight / starfish platform under the top
    P.box("paint", x - 0.4, yt - 5.5, 0, 3.2, 0.22, 4.2);
    C.meta.mastTops.push([x - 0.5, y1 + tm, 0]);
    C.meta.yards.push({ x: x - 0.35, y: yard, half: 5.5 });
  }
  return { top: [x - 0.5, y1 + tm, 0], platform: yt };
}
// pole mast with optional fighting tops. o {x, h (top of lower mast above WL), from, r, tops:[{y, r, h}], topmast, yards:[y], gaff}
export function pole(C, o) {
  const P = C.P, lod = C.lod;
  const x = o.x, y0 = o.from ?? C.form.deckY(x, 0), yt = o.h;
  const r = o.r ?? 0.45, k = Math.tan((o.rake ?? 0) * DEG);
  const X = (y) => x - k * (y - y0);
  P.rod(o.color || "paint", [x, y0 - 0.5, 0], [X(yt), yt, 0], r, r * 0.75, lod === 0 ? 10 : 6);
  for (const tp of o.tops || []) {
    const tr = tp.r ?? 2.0, th = tp.h ?? 1.3;
    P.cyl(o.color || "paint", X(tp.y), tp.y, 0, tr * 0.8, th, lod === 0 ? 18 : 10, tr);
    P.cyl("dark", X(tp.y), tp.y + th - 0.05, 0, tr * 0.93, 0.08, lod === 0 ? 18 : 10);
    if (tp.guns && lod === 0) for (let i = 0; i < tp.guns; i++) { const a = (i / tp.guns) * PI * 2 + 0.4; P.rod("dark", [X(tp.y) + Math.cos(a) * tr * 0.7, tp.y + th * 0.8, Math.sin(a) * tr * 0.7], [X(tp.y) + Math.cos(a) * (tr + 1.2), tp.y + th * 0.8, Math.sin(a) * (tr + 1.2)], 0.06, 0.05, 5); }
  }
  const tm = o.topmast ?? 12;
  P.rod(o.color || "paint", [X(yt - 1.5), yt - 1.5, 0], [X(yt + tm), yt + tm, 0], r * 0.5, r * 0.25, 6);
  for (const [i, yy] of (o.yards || [yt - 2]).entries()) { const half = (o.yardW ?? 6) * (i ? 0.7 : 1); P.rod(o.color || "paint", [X(yy), yy, -half], [X(yy), yy, half], 0.13, 0.13, 5); C.meta.yards.push({ x: X(yy), y: yy, half }); }
  if (o.gaff) P.rod(o.color || "paint", [X(o.gaff), o.gaff, 0], [X(o.gaff) - 5, o.gaff + 1.6, 0], 0.1, 0.08, 5);
  if (o.derrick) {
    // cargo / boat derrick resting against the mast
    const d = o.derrick;
    P.rod(o.color || "paint", [x + (d.dir ?? -1) * 0.8, y0 + 1.5, 0], [x + (d.dir ?? -1) * d.len * Math.cos((d.ang ?? 35) * DEG), y0 + 1.5 + d.len * Math.sin((d.ang ?? 35) * DEG), 0], r * 0.55, r * 0.35, 6);
    P.seg([x, y0 + 1.5 + d.len * 0.9, 0], [x + (d.dir ?? -1) * d.len * Math.cos((d.ang ?? 35) * DEG), y0 + 1.5 + d.len * Math.sin((d.ang ?? 35) * DEG), 0]);
  }
  C.meta.mastTops.push([X(yt + tm), yt + tm, 0]);
  return { top: [X(yt + tm), yt + tm, 0] };
}
// French "military mast": thick tube with enclosed fighting tops
export function militaryMast(C, o) {
  const tops = (o.tops || [o.h - 8, o.h - 2]).map((y, i) => ({ y, r: 2.4 - i * 0.2, h: 1.8, guns: 3 }));
  return pole(C, { ...o, r: o.r ?? 1.0, tops, topmast: o.topmast ?? 10 });
}

// ---------------------------------------------------------------- bridge and conning tower
// o: {x, ct:{r, rz, h, dx}, levels:[{y (above deck), w, d, dx, house:{w,d,h,dx}, wings, dodger, sl:[[dx,z]]}], chart}
export function bridge(C, o) {
  const P = C.P, lod = C.lod;
  const x = o.x, dy = C.form.deckY(x, 0);
  if (o.ct) {
    const ct = o.ct, cx = x + (ct.dx ?? 0);
    const n = lod === 0 ? 20 : 12;
    P.add("paint", loftN([{ y: dy - 0.3, pts: ellipsePts(ct.r, ct.rz ?? ct.r * 0.85, n) }, { y: dy + ct.h, pts: ellipsePts(ct.r, ct.rz ?? ct.r * 0.85, n) }, { y: dy + ct.h + 0.45, pts: ellipsePts(ct.r * 0.86, (ct.rz ?? ct.r * 0.85) * 0.86, n) }]), TRS(cx, 0, 0));
    P.add("dark", loftN([{ y: dy + ct.h - 0.75, pts: ellipsePts(ct.r * 1.01, (ct.rz ?? ct.r * 0.85) * 1.01, n) }, { y: dy + ct.h - 0.45, pts: ellipsePts(ct.r * 1.01, (ct.rz ?? ct.r * 0.85) * 1.01, n) }], false), TRS(cx, 0, 0));
    C.meta.spots.ct = [cx, dy + ct.h + 0.45, 0];
  }
  let prevY = dy;
  for (const L of o.levels || []) {
    const ly = dy + L.y, lx = x + (L.dx ?? 0);
    // supporting house or pillars
    if (L.house) {
      const hs = L.house;
      P.box("paint", lx + (hs.dx ?? 0), prevY === dy ? dy - 0.2 : ly - hs.h, 0, hs.d, prevY === dy ? L.y + 0.2 - (hs.lift ?? 0) : hs.h, hs.w);
      if (lod <= 1) {
        // rows of windows / scuttles on the house
        const wy = ly - Math.min(hs.h, 2.6) * 0.55;
        const hx = lx + (hs.dx ?? 0);
        const nz = Math.max(2, Math.round(hs.w / 1.3)), nx = Math.max(2, Math.round(hs.d / 1.3));
        for (let i = 0; i < nz; i++) { const zz = (i - (nz - 1) / 2) * (hs.w / nz); windowPane(C, hx + hs.d / 2 + 0.02, wy, zz, 0.62, 0.55, 0); }
        for (const s2 of [-1, 1]) for (let i = 0; i < nx; i++) { const xx = hx + (i - (nx - 1) / 2) * (hs.d / nx); windowPane(C, xx, wy, s2 * (hs.w / 2 + 0.02), 0.62, 0.55, -s2 * Math.PI / 2); }
        if (lod === 0) for (const s2 of [-1, 1]) P.box("dark", hx - hs.d * 0.25, ly - Math.min(hs.h, 2.6), s2 * (hs.w / 2 + 0.01), 0.8, 1.9, 0.05);
      }
    } else if (lod <= 1) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.rod("paint", [lx + sx * L.d * 0.4, prevY, sz * L.w * 0.35], [lx + sx * L.d * 0.4, ly, sz * L.w * 0.35], 0.14, 0.14, 6);
    }
    // platform with wings
    const W = L.wings ?? L.w;
    P.box("paint", lx, ly, 0, L.d, 0.28, L.w);
    if (W > L.w) P.box("paint", lx + L.d * 0.15, ly, 0, L.d * 0.55, 0.24, W);
    if (lod <= 1) {
      // canvas dodger / bulwark round the front and sides
      if (L.dodger !== false) {
        // bridge screen: steel bulwark, canvas dodger above, wooden capping rail
        const seg = (x0, z0, x1, z1) => {
          const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
          const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
          P.add("paint", new THREE.BoxGeometry(len, 0.62, 0.08), TRS(cxm, ly + 0.26 + 0.31, czm, 0, -ang, 0));
          P.add("canvas", new THREE.BoxGeometry(len, 0.5, 0.05), TRS(cxm, ly + 0.26 + 0.62 + 0.25, czm, 0, -ang, 0));
          if (lod === 0) P.add("wood", new THREE.BoxGeometry(len + 0.1, 0.07, 0.2), TRS(cxm, ly + 0.26 + 1.15, czm, 0, -ang, 0));
        };
        seg(lx + L.d / 2 - 0.05, -L.w / 2, lx + L.d / 2 - 0.05, L.w / 2);
        for (const sz of [-1, 1]) seg(lx - L.d * 0.3, sz * (L.w / 2 - 0.05), lx + L.d / 2 - 0.05, sz * (L.w / 2 - 0.05));
        if (W > L.w) for (const sz of [-1, 1]) { seg(lx + L.d * 0.42, sz * L.w / 2, lx + L.d * 0.42, sz * W / 2); seg(lx - L.d * 0.12, sz * (W / 2 - 0.05), lx + L.d * 0.42, sz * (W / 2 - 0.05)); }
      }
      // chart house at the back of the platform, leaving the open compass platform in front
      const cx = lx - L.d / 2 + (L.cab ? L.cab[0] / 2 : 0) + 0.15;
      if (L.cab) P.box("paint", cx, ly + 0.28, 0, L.cab[0], L.cab[2], L.cab[1]);
      if (L.cab && lod <= 1) {
        const n = Math.max(2, Math.round(L.cab[1] / 0.95)), wy = ly + 0.28 + L.cab[2] * 0.6;
        for (let i = 0; i < n; i++) windowPane(C, cx + L.cab[0] / 2 + 0.02, wy, (i - (n - 1) / 2) * (L.cab[1] / n), L.cab[1] / n * 0.66, L.cab[2] * 0.32, 0);
        for (const s2 of [-1, 1]) { windowPane(C, cx + L.cab[0] * 0.18, wy, s2 * (L.cab[1] / 2 + 0.02), L.cab[0] * 0.36, L.cab[2] * 0.32, -s2 * Math.PI / 2); if (lod === 0) P.box("dark", cx - L.cab[0] * 0.28, ly + 0.3, s2 * (L.cab[1] / 2 + 0.02), 0.7, 1.85, 0.05); }
        P.box("paint", cx + 0.1, ly + 0.28 + L.cab[2], 0, L.cab[0] + 0.5, 0.09, L.cab[1] + 0.4);
      }
      // rail line round the platform
      const W2 = Math.max(W, L.w) / 2;
      P.poly([[lx - L.d / 2, ly + 1.3, -L.w / 2], [lx - L.d / 2, ly + 1.3, L.w / 2]]);
      if (W > L.w) { P.poly([[lx + L.d * 0.15 - L.d * 0.27, ly + 1.2, -W2], [lx + L.d * 0.15 - L.d * 0.27, ly + 1.2, -L.w / 2]]); P.poly([[lx + L.d * 0.15 - L.d * 0.27, ly + 1.2, W2], [lx + L.d * 0.15 - L.d * 0.27, ly + 1.2, L.w / 2]]); }
      // under-platform support beams
      if (lod === 0) for (let k = -2; k <= 2; k++) P.box("paint", lx, ly - 0.3, (k * L.w) / 5, L.d, 0.3, 0.14);
    }
    for (const [dx, zz] of L.sl || []) searchlight(C, lx + dx, ly + 0.28, zz, zz >= 0 ? 90 : -90);
    C.meta.bridges.push({ x: lx, y: ly + 0.28, w: L.w, wings: W, d: L.d, cab: L.cab || null });
    prevY = ly;
  }
}

// window with a frame and sill on a wall facing +x (ry rotates it), glass dark (or lit)
export function windowPane(C, x, y, z, w, h, ry = 0, lit = false) {
  const P = C.P;
  const m = (dx, dy, dz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + dx * c + dz * s, y + dy, z - dx * s + dz * c]; };
  P.add(lit ? "glow" : "dark", new THREE.BoxGeometry(0.04, h, w), TRS(...m(0, 0, 0), 0, ry, 0));
  if (C.lod === 0) {
    const fw = 0.07;
    for (const sy of [-1, 1]) P.add("paint", new THREE.BoxGeometry(0.09, fw, w + fw * 2), TRS(...m(0.02, sy * (h / 2 + fw / 2), 0), 0, ry, 0));
    for (const sz of [-1, 1]) P.add("paint", new THREE.BoxGeometry(0.09, h, fw), TRS(...m(0.02, 0, sz * (w / 2 + fw / 2)), 0, ry, 0));
    P.add("paint", new THREE.BoxGeometry(0.09, h, 0.04), TRS(...m(0.03, 0, 0), 0, ry, 0));
    P.add("paint", new THREE.BoxGeometry(0.16, 0.06, w + 0.2), TRS(...m(0.06, -h / 2 - 0.1, 0), 0, ry, 0));
  }
}

// ---------------------------------------------------------------- small fittings
export function searchlight(C, x, y, z, bearing = 0, r = 0.5) {
  const P = C.P;
  P.cyl("paint", x, y, z, 0.18, 0.7, 6);
  const rot = -bearing * DEG;
  const g = new THREE.CylinderGeometry(r, r * 0.9, r * 1.8, C.lod === 0 ? 14 : 8);
  g.rotateZ(-PI / 2);
  P.add("paint", g, TRS(x, y + 0.7 + r, z, 0, rot, 0));
  const f = new THREE.CircleGeometry(r * 0.92, C.lod === 0 ? 14 : 8); f.rotateY(PI / 2);
  P.add("dark", f, TRS(x + Math.cos(rot) * r * 0.93, y + 0.7 + r, z - Math.sin(rot) * r * 0.93, 0, rot, 0));
  C.meta.searchlights.push({ pos: [x, y + 0.7 + r, z], bearing });
}
export function cowl(C, x, y0, z, h = 3, r = 0.5, face = 0) {
  const P = C.P, lod = C.lod;
  if (lod >= 2) return;
  P.cyl("paint", x, y0, z, r, h - r, lod === 0 ? 10 : 6);
  const rot = -face * DEG;
  if (lod === 0) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, r * 1.3, 0), new THREE.Vector3(r * 1.3, r * 1.3, 0));
    const tg = new THREE.TubeGeometry(curve, 6, r, 10, false);
    P.add("paint", tg, TRS(x, y0 + h - r, z, 0, rot, 0));
    const bell = new THREE.CylinderGeometry(r * 1.55, r, r * 0.7, 12, 1, true); bell.rotateZ(-PI / 2); bell.translate(r * 1.3 + r * 0.35, r * 1.3, 0);
    P.add("paint", bell, TRS(x, y0 + h - r, z, 0, rot, 0));
    const hole = new THREE.CircleGeometry(r * 1.45, 12); hole.rotateY(PI / 2); hole.translate(r * 1.3 + r * 0.66, r * 1.3, 0);
    P.add("dark", hole, TRS(x, y0 + h - r, z, 0, rot, 0));
  } else {
    const g = new THREE.CylinderGeometry(r * 1.4, r, r * 1.2, 8); g.rotateZ(-PI / 3);
    P.add("paint", g, TRS(x, y0 + h - r * 0.4, z, 0, rot, 0));
  }
}
export function casemate(C, x, y, side, len = 5.5, r = 0.2, o = {}) {
  const f = C.form;
  const hw = f.halfW(x, y);
  C.meta.casemates.push({ x, y, w: 2.0, h: 1.5 });
  if (C.lod <= 1) {
    const th = (o.train ?? 38) * DEG;
    const a = [x - 0.6, y, side * (hw - 0.9)], b = [a[0] + Math.cos(th) * len * 0.8, y, a[2] + side * Math.sin(th) * len * 0.8];
    C.P.rod("dark", a, b, r * 1.3, r, 8);
    if (C.lod === 0) { C.P.rod("dark", [b[0] - Math.cos(th) * 0.3, y, b[2] - side * Math.sin(th) * 0.3], b, r * 1.25, r * 1.25, 8); C.P.box("paint", x, y - 0.95, side * (hw + 0.1), 2.6, 0.12, 0.5); }
    C.meta.muzzles.push(b);
  }
}
// anti-torpedo net shelf and stowed booms along the side
export function nets(C, x0, x1, n = 9) {
  const f = C.form, P = C.P;
  if (C.lod >= 2) return;
  for (const s of [-1, 1]) {
    const N = 24;
    for (let i = 0; i < N; i++) {
      const xa = lerp(x0, x1, i / N), xb = lerp(x0, x1, (i + 1) / N);
      const ya = f.deckEdgeY(xa) - 1.3, yb = f.deckEdgeY(xb) - 1.3;
      const za = s * (f.halfW(xa, ya) + 0.45), zb = s * (f.halfW(xb, yb) + 0.45);
      P.rod("dark", [xa, ya, za], [xb, yb, zb], 0.26, 0.26, 6, false);
      if (C.lod === 0) P.box("paint", (xa + xb) / 2, (ya + yb) / 2 - 0.34, (za + zb) / 2 - s * 0.1, Math.abs(xb - xa) + 0.02, 0.08, 0.7);
    }
    for (let i = 0; i <= n; i++) {
      const xh = lerp(x0 + 6, x1, i / n), yh = 2.4;
      const xt = xh - 10.5, yt = f.deckEdgeY(xt) - 1.45;
      P.rod("paint", [xh, yh, s * (f.halfW(xh, yh) + 0.08)], [xt, yt, s * (f.halfW(xt, yt) + 0.12)], 0.075, 0.06, 5);
    }
  }
}
export function anchors(C, x, n = [2, 1]) {
  const f = C.form, P = C.P;
  const hawse = [];
  n.forEach((cnt, si) => {
    const s = si === 0 ? 1 : -1;
    for (let i = 0; i < cnt; i++) {
      const xx = x - i * 3.2, yy = f.deckEdgeY(xx) - 2.4 - i * 0.2;
      hawse.push({ x: xx, y: yy });
      if (C.lod <= 1) {
        // stockless anchor housed in the hawse: crown and flukes flat against the plating
        const sc = clamp(f.L / 170, 0.35, 1.2);
        const ya = yy - 1.6 * sc;
        const hw = f.halfW(xx, ya);
        const g = new THREE.BoxGeometry(1.9 * sc, 0.55 * sc, 0.22 * sc);
        P.add("dark", g, TRS(xx, ya - 0.2 * sc, s * (hw + 0.12 * sc)));
        for (const k of [-1, 1]) P.add("dark", new THREE.BoxGeometry(0.5 * sc, 1.25 * sc, 0.2 * sc), TRS(xx + k * 0.72 * sc, ya + 0.25 * sc, s * (hw + 0.12 * sc), 0, 0, k * 0.28));
        P.add("dark", new THREE.CylinderGeometry(0.2 * sc, 0.2 * sc, 1.6 * sc, 6), TRS(xx, ya + 0.6 * sc, s * (hw + 0.08 * sc)));
      }
    }
  });
  C.meta.hawse.push(...hawse);
  // cables across the forecastle to the capstans
  if (C.lod === 0) for (const s of [-1, 1]) {
    const xx = x - 1, y = f.deckY(xx, 0);
    P.box("dark", xx - 6, y, s * 1.6, 12, 0.18, 0.35, 0, s * 0.08, 0);
    P.cyl("paint", xx - 12.5, y, s * 1.6, 0.8, 0.9, 12, 0.7);
  }
}
// ship's boat hull (covered or open), built with the hull generator
export function boatGeo(L, B, kind = "cutter", lod = 1) {
  return cachedGeo(`boat${L}|${B}|${kind}|${lod}`, () => {
    const D = B * 0.42;
    const form = hullForm({ L, B, T: D * 0.4, F: D * 0.6, sheerF: D * 0.35, sheerA: D * 0.25, bow: { type: "straight", rake: 0.3, forefoot: 0.5 }, stern: kind === "whaler" ? { type: "canoe", over: 0.25 } : { type: "transom", over: 0.2, transom: 0.55 }, entry: 0.42, run: kind === "whaler" ? 0.42 : 0.25, flare: 0.25, bilge: 2.2 });
    const hg = hullGeometry(form, 2);
    const parts = [[hg.side, null], [hg.deck, null]];
    if (hg.transom) parts.push([hg.transom, null]);
    return mergeGeos(parts);
  });
}
export function boat(C, o) {
  const P = C.P;
  const L = o.L ?? 9, B = o.B ?? L * 0.27;
  const g = boatGeo(L, B, o.kind || "cutter", 1);
  P.add(o.bucket || "wood", g, TRS(o.x, o.y + B * 0.17, o.z ?? 0, 0, o.rot ?? 0, 0));
  if (C.lod <= 1 && o.cover !== false) P.box("canvas", o.x, o.y + B * 0.42, o.z ?? 0, L * 0.72, 0.08, B * 0.7, 0, o.rot ?? 0, 0);
  if (o.kind === "pinnace" && C.lod <= 1) {
    P.cyl("dark", o.x + L * 0.06, o.y + B * 0.4, o.z ?? 0, B * 0.09, B * 0.8, 8);
    P.box("paint2", o.x - L * 0.22, o.y + B * 0.35, o.z ?? 0, L * 0.25, B * 0.35, B * 0.62);
  }
  if (o.crutch && C.lod === 0) for (const dx of [-L * 0.3, L * 0.3]) P.box("paint", o.x + dx, o.y - 0.4, o.z ?? 0, 0.25, 0.55, B * 0.8);
}
// radial davits with a lifeboat hanging outboard
export function davitBoat(C, x, y, side, L = 8, B = 2.4, bucket = "paint2") {
  const P = C.P;
  const hw = C.form.halfW(x, Math.min(y, C.form.deckEdgeY(x))) + 0.9;
  if (C.lod <= 1) for (const dx of [-L * 0.36, L * 0.36]) {
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x + dx, y, side * (hw - 1.4)), new THREE.Vector3(x + dx, y + 4.2, side * (hw - 1.4)), new THREE.Vector3(x + dx, y + 3.6, side * (hw + 0.1)));
    P.add("paint2", new THREE.TubeGeometry(curve, 6, 0.1, 5, false));
  }
  boat(C, { x, y: y + 1.3, z: side * (hw + 0.1), L, B, kind: "whaler", bucket, cover: C.lod <= 1 });
}
// guard rail along a polyline (lines at distance; geometry in detail mode)
export function rail(C, pts, h = 1.05, geo = false) {
  const P = C.P;
  if (geo) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.round(d / 1.7));
      for (let k = 0; k < n; k++) { const u = k / n; P.box("paint", lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), 0.045, h, 0.045); }
      for (const hh of [h, h * 0.52]) P.rod("paint", [a[0], a[1] + hh, a[2]], [b[0], b[1] + hh, b[2]], 0.022, 0.022, 4, false);
    }
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      P.seg([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]]);
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.round(d / 3.4));
      if (C.lod === 0) for (let k = 0; k < n; k++) { const u = k / n; const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; P.seg(p, [p[0], p[1] + h, p[2]]); }
    }
  }
}
// deck-edge rail following the sheer between x0 and x1 (both sides)
export function edgeRail(C, x0, x1, h = 1.05, geo = false) {
  const f = C.form;
  for (const s of [-1, 1]) {
    const pts = [];
    const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 3));
    for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = f.deckEdgeY(x); pts.push([x, y, s * (f.halfW(x, y) - 0.12)]); }
    rail(C, pts, h, geo);
  }
}
// boat crane (German style) or derrick post
export function crane(C, x, z, h = 12, jib = 14, face = 0) {
  const P = C.P, y0 = C.form.deckY(x, z);
  P.cyl("paint", x, y0, z, 0.7, h, 10, 0.55);
  const rot = -face * DEG;
  const ex = x + Math.cos(rot) * jib * 0.9, ez = z - Math.sin(rot) * jib * 0.9;
  P.rod("paint", [x, y0 + h * 0.55, z], [ex, y0 + h + 3.5, ez], 0.45, 0.25, 6);
  P.rod("paint", [x, y0 + h, z], [ex, y0 + h + 3.5, ez], 0.12, 0.12, 4);
  P.seg([ex, y0 + h + 3.5, ez], [ex, y0 + h - 3, ez]);
}
// ensign / jack staff; returns the flag anchor for the animated flag
export function flagstaff(C, x, y, len = 6, rake = 20, kind = "ensign") {
  const P = C.P;
  const a = [x, y, 0], b = [x + (kind === "ensign" ? -1 : 1) * Math.sin(rake * DEG) * len, y + Math.cos(rake * DEG) * len, 0];
  P.rod("paint", a, b, 0.08, 0.05, 5);
  C.meta.flags.push({ kind, at: b });
}
// ----------------------------------------------------------------- standard rigging
export function rigging(C, fore, main) {
  const P = C.P, f = C.form;
  const bowX = f.stemX(f.deckEdgeY(f.hl)) - 0.5, bowY = f.deckEdgeY(f.hl) + 0.5;
  const sternX = f.sternX(f.deckEdgeY(-f.hl)) + 1, sternY = f.deckEdgeY(-f.hl) + 0.5;
  // light jumper stays to the jack- and ensign-staffs (signal halyards)
  if (fore) P.wire([bowX, bowY + 3, 0], [fore[0], fore[1] * 0.62, 0], 0.5);
  if (main) P.wire([main[0], main[1] * 0.62, 0], [sternX, sternY + 4, 0], 0.5);
  if (fore && main) {
    // wireless aerials between the mastheads
    for (const dz of [-1.5, 0, 1.5]) P.wire([fore[0] - 0.4, fore[1] - 1, dz], [main[0] + 0.4, main[1] - 1, dz], 1.8, 8);
    P.wire(fore, main, 0.3);
  }
  // shrouds from the yards / mastheads to the deck edge
  for (const m of [fore, main]) {
    if (!m) continue;
    const x = m[0], y0 = f.deckEdgeY(x);
    for (const s of [-1, 1]) for (const dx of [-3, -6]) P.seg([m[0], m[1] * 0.72 + y0 * 0.28, 0], [x + dx, y0 + 0.8, s * (f.halfW(x + dx, y0) - 0.3)]);
  }
}

// ----------------------------------------------------------------- deckhouses and deck gear
// a steel deckhouse with scuttles, doors and a roof rail; x,z centre, y0 base, d fore-aft, w athwart
export function house(C, x, y0, z, d, h, w, o = {}) {
  const P = C.P, lod = C.lod;
  P.box(o.bucket || "paint", x, y0, z, d, h, w);
  if (lod >= 2) return;
  P.box(o.bucket || "paint", x, y0 + h, z, d + 0.25, 0.12, w + 0.25);
  const sc = new THREE.CylinderGeometry(0.19, 0.19, 0.08, lod === 0 ? 10 : 6);
  sc.rotateX(Math.PI / 2);
  const n = Math.max(1, Math.floor(d / 2.4));
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const xx = x - d / 2 + (i + 0.5) * (d / n);
    if (o.door && i === Math.floor(n / 2)) { P.box("dark", xx, y0 + 0.08, z + s * (w / 2 + 0.01), 0.8, 1.85, 0.05); continue; }
    P.add(o.lit ? "glow" : "dark", sc, TRS(xx, y0 + h * 0.62, z + s * (w / 2 + 0.03)));
  }
  if (lod === 0) {
    for (const s of [-1, 1]) P.box("dark", x + s * (d / 2 + 0.01), y0 + 0.08, z + w * 0.2, 0.05, 1.85, 0.8);
    rail(C, [[x - d / 2, y0 + h, z - w / 2], [x + d / 2, y0 + h, z - w / 2], [x + d / 2, y0 + h, z + w / 2], [x - d / 2, y0 + h, z + w / 2], [x - d / 2, y0 + h, z - w / 2]], 1.0);
  }
}
// bollards, fairleads, mushroom vents, hatches and skylights along the weather decks (LOD 0-1)
export function deckGear(C, x0, x1, avoid = [], seed = 3) {
  const P = C.P, f = C.form, lod = C.lod;
  if (lod >= 2) return;
  const r = rng(seed);
  const free = (x, pad = 0) => !avoid.some(([a, b]) => x > a - pad && x < b + pad) && !C.turrets.some((t) => Math.abs(x - t.x) < t.s * 6 + pad);
  for (let x = x0 + 3; x < x1 - 3; x += 11 + r() * 4) {
    if (!free(x)) continue;
    for (const s of [-1, 1]) {
      const y = f.deckEdgeY(x), hw = f.halfW(x, y) - 1.1;
      const yy = f.deckY(x, s * hw);
      P.cyl("dark", x - 0.35, yy, s * hw, 0.2, 0.55, 8, 0.2);
      P.cyl("dark", x + 0.35, yy, s * hw, 0.2, 0.55, 8, 0.2);
      if (lod === 0) { P.cyl("dark", x - 0.35, yy + 0.55, s * hw, 0.26, 0.06, 8); P.cyl("dark", x + 0.35, yy + 0.55, s * hw, 0.26, 0.06, 8); P.box("dark", x, yy, s * (hw + 0.8), 0.8, 0.35, 0.25); }
    }
  }
  for (let x = x0 + 6; x < x1 - 4; x += 14 + r() * 6) {
    if (!free(x, 2)) continue;
    const kind = r();
    const yc = f.deckY(x, 0);
    if (kind < 0.35) { P.box("paint", x, yc, 0, 2.4, 0.55, 2.0); P.box("dark", x, yc + 0.55, 0, 2.2, 0.05, 1.8); }
    else if (kind < 0.6) { P.box("paint", x, yc, 0, 1.8, 0.7, 1.4); for (const s of [-1, 1]) P.box("dark", x, yc + 0.72, s * 0.35, 1.6, 0.06, 0.6, s * 0.3, 0, 0); }
    else for (const s of [-1, 1]) { const zz = s * f.halfW(x, f.deckEdgeY(x)) * 0.45; const yy = f.deckY(x, zz); P.cyl("paint", x, yy, zz, 0.22, 0.9, 8); P.cyl("paint", x, yy + 0.9, zz, 0.45, 0.3, 10, 0.2); }
  }
}
